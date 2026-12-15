import type { Readable, Writable } from 'node:stream';
import { CLI_VERSION, TrimStatsApiError, TrimStatsClient } from './client.js';
import {
  clearCliConfig,
  DEFAULT_API_URL,
  getConfigPath,
  isValidApiKey,
  isValidPublicKey,
  isValidUuid,
  maskApiKey,
  normalizeApiUrl,
  readCliConfig,
  resolveAuth,
  writeCliConfig,
} from './config.js';
import { buildInstallPlan } from './detect.js';

export interface RunCliOptions {
  argv: string[];
  env?: NodeJS.ProcessEnv;
  stdin?: Readable;
  stdout?: Writable;
  stderr?: Writable;
  fetchFn?: typeof fetch;
  cwd?: string;
}

interface ParsedArgs {
  positionals: string[];
  flags: Record<string, string | boolean>;
}

const BOOLEAN_FLAGS = new Set([
  'json',
  'help',
  'h',
  'version',
  'v',
  'compact',
  'details',
  'friction',
  'no-friction',
  'vitals',
  'errors',
  'create',
  'no-compare',
  'no-verify',
  'include-agents',
  'api-key-stdin',
  'force',
  'enabled',
  'disabled',
  'enable',
  'disable',
  'show-urls',
  'hide-urls',
  'hide-badge',
  'show-badge',
  'clear-keyword',
  'clear-expected-status',
  'clear-monitors',
  'clear-slug',
]);

const ERROR_FINGERPRINT_RE = /^[0-9a-f]{16}$/;

export function parseArgv(argv: string[]): ParsedArgs {
  const positionals: string[] = [];
  const flags: Record<string, string | boolean> = {};

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i]!;
    if (token === '--') {
      positionals.push(...argv.slice(i + 1));
      break;
    }
    if (token.startsWith('--')) {
      const raw = token.slice(2);
      const eqIdx = raw.indexOf('=');
      if (eqIdx !== -1) {
        flags[raw.slice(0, eqIdx)] = raw.slice(eqIdx + 1);
      } else if (BOOLEAN_FLAGS.has(raw)) {
        flags[raw] = true;
      } else {
        const next = argv[i + 1];
        if (next !== undefined && !next.startsWith('-')) {
          flags[raw] = next;
          i += 1;
        } else {
          flags[raw] = true;
        }
      }
    } else if (token.startsWith('-') && token.length === 2) {
      const short = token.slice(1);
      if (BOOLEAN_FLAGS.has(short)) {
        flags[short] = true;
      } else {
        const next = argv[i + 1];
        if (next !== undefined && !next.startsWith('-')) {
          flags[short] = next;
          i += 1;
        } else {
          flags[short] = true;
        }
      }
    } else {
      positionals.push(token);
    }
  }

  return { positionals, flags };
}

function getStringFlag(flags: Record<string, string | boolean>, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const val = flags[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
  }
  return undefined;
}

function getIntFlag(
  flags: Record<string, string | boolean>,
  key: string,
): number | undefined {
  const raw = getStringFlag(flags, key);
  if (raw === undefined) return undefined;
  const num = Number(raw);
  if (!Number.isInteger(num)) {
    throw new Error(`Flag --${key} must be an integer.`);
  }
  return num;
}

function parseBoolToggle(
  flags: Record<string, string | boolean>,
  onKeys: string[],
  offKeys: string[],
): boolean | undefined {
  for (const key of onKeys) {
    const val = flags[key];
    if (val === true) return true;
    if (typeof val === 'string') {
      const lower = val.trim().toLowerCase();
      if (lower === 'true' || lower === '1' || lower === 'yes') return true;
      if (lower === 'false' || lower === '0' || lower === 'no') return false;
      throw new Error(`Flag --${key} must be true or false.`);
    }
  }
  for (const key of offKeys) {
    if (flags[key] === true) return false;
  }
  return undefined;
}

function splitCsvFlag(raw: string | undefined): string[] | undefined {
  if (raw === undefined) return undefined;
  const items = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return items;
}

const MAX_STDIN_KEY_BYTES = 4096;

function readStreamText(stream: Readable, maxBytes = MAX_STDIN_KEY_BYTES): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = '';
    let byteCount = 0;
    let settled = false;
    stream.setEncoding('utf8');
    const onData = (chunk: string) => {
      if (settled) return;
      byteCount += Buffer.byteLength(chunk, 'utf8');
      if (byteCount > maxBytes) {
        settled = true;
        stream.off('data', onData);
        stream.pause();
        reject(new Error(`Standard input exceeded maximum allowed size (${maxBytes} bytes).`));
        return;
      }
      data += chunk;
    };
    stream.on('data', onData);
    stream.on('end', () => {
      if (!settled) {
        settled = true;
        resolve(data.trim());
      }
    });
    stream.on('error', (err) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    });
  });
}

function printHelp(out: Writable): void {
  out.write(
    [
      `trimstats v${CLI_VERSION}`,
      'Official CLI for TrimStats web analytics. Add --json to any command for machine-readable output.',
      '',
      'Commands:',
      '  auth login      Save a ts_live_ API key (--key/--api-key <key> or --api-key-stdin [--default-site <uuid>] [--no-verify]) to ~/.config/trimstats/config.json',
      '  auth status     Show active credential source, masked key, API URL, and default site',
      '  auth logout     Remove saved local credentials',
      '  sites list      List websites accessible to the API key',
      '  sites create    Create a site (--name <name> --domain <domain> [--mode cookieless|first_party] [--friction] [--timezone <tz>])',
      '  sites update    Update site settings (--site <id> [--name] [--mode cookieless|first_party] [--friction|--no-friction] [--timezone] [--allowed-domains <d1,d2>])',
      '  overview        Query traffic KPIs and breakdowns (--site <id> [--from] [--to] [--no-compare] [--include-agents] [--segment] [--compact] [--limit] [--country] [--device] [--pathname] [--referrer] [--utm-source])',
      '  live            Show unique visitors active in the last 5 minutes (--site <id>)',
      '  verify          Verify tracker beacon delivery in the last 24 hours (--site <id>)',
      '  insights        Show rolling 7-day anomalies across all 9 detectors incl. agent_spike, error_spike, vitals_regression, search_click_drop & ai_referral_spike (--site <id> [--details])',
      '  revenue         Show attributed revenue report (--site <id> [--from] [--to] [--attribution])',
      '  friction        Show rage clicks, dead clicks, and 90% scroll reach (--site <id> [--from] [--to])',
      '  vitals          Show real-user Core Web Vitals for LCP, INP, CLS, FCP, and TTFB (--site <id> [--from] [--to] [--device] [--pathname] [--browser] [--country] [--compact] [--limit])',
      '  errors          Show or triage JS errors: [list] | status <fp> --status open|resolved|ignored | resolve <fp> | ignore <fp> | reopen <fp>',
      '  uptime          Manage & view HTTP(S) uptime monitors: [status] | add | update <id> | delete <id> | check <id>',
      '  status-page     View or update public status page settings: [get] | update (--site <id> [--enable|--disable] [--slug <slug>] [--title] [--description] [--show-urls|--hide-urls] [--monitors <ids>] [--brand-name] [--accent-color] [--hide-badge|--show-badge])',
      '  search          Show Google Search Console queries, landing pages, conversions, and revenue (--site <id> [--from] [--to] [--search] [--compact] [--limit])',
      '  ai-crawlers     Show AI bot fetch analytics (--site <id> [--from] [--to] [--category] [--crawler] [--pathname] [--compact] [--limit])',
      '  ai-referrals    Show human AI referrals and cited passages (--site <id> [--from] [--to] [--provider] [--pathname] [--compact] [--limit])',
      '  browser-agents  Show browser AI agent sessions, attribution, and friction (--site <id> [--from] [--to] [--verdict] [--agent] [--pathname] [--compact] [--limit])',
      '  goals           Manage conversion goals: list | create | delete',
      '  funnels         Manage conversion funnels: list | create | delete',
      '  segments        Manage saved segments: list | create | delete',
      '  annotate        Manage chart annotations: list | add | delete',
      '  fixes           Closed-loop fix queue: list | claim <id> | complete <id> | verify <id> | dismiss <id> | reopen <id> | release <id>',
      '  alerts          Manage anomaly & uptime alert rules: list | add | update <id> | delete <id>',
      '  init            Detect framework in repo and output tracker + AI crawler setup ([--dir] [--domain] [--site] [--public-key] [--create] [--name] [--mode] [--timezone] [--friction] [--vitals] [--errors])',
      '',
      'Global flags:',
      '  --json          Emit strict JSON to stdout (and JSON error envelopes on failure)',
      '  --api-url <url> Override TrimStats collector URL (default https://collect.trimstats.com)',
      '  -v, --version   Print CLI version',
      '  -h, --help      Show help',
      '',
    ].join('\n'),
  );
}

function requireSiteId(
  flags: Record<string, string | boolean>,
  defaultSiteId: string | undefined,
): string {
  const siteId = getStringFlag(flags, 'site', 'site-id') ?? defaultSiteId;
  if (!siteId || !isValidUuid(siteId)) {
    throw new Error(
      'A valid --site <site_uuid> is required (or configure defaultSiteId via `trimstats auth login --default-site <uuid>`).',
    );
  }
  return siteId;
}

function formatTable(headers: string[], rows: string[][]): string {
  const widths = headers.map((h, i) =>
    Math.max(h.length, ...rows.map((r) => (r[i] ?? '').length)),
  );
  const pad = (row: string[]) => row.map((cell, i) => (cell ?? '').padEnd(widths[i]!)).join('  ');
  const sep = widths.map((w) => '-'.repeat(w)).join('  ');
  return [pad(headers), sep, ...rows.map(pad)].join('\n');
}

function formatVitalValue(metric: string, value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '-';
  if (metric === 'CLS') return value.toFixed(3);
  return `${Math.round(value)}ms`;
}

function truncateText(text: string, maxLen: number): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxLen) return normalized;
  return `${normalized.slice(0, Math.max(0, maxLen - 3))}...`;
}

function formatVitalsSummary(data: unknown): string {
  const parsed = data as {
    range?: { from?: string; to?: string };
    totalSamples?: number;
    metrics?: Record<
      string,
      {
        p75?: number | null;
        p50?: number | null;
        samples?: number;
        goodPct?: number;
        rating?: string | null;
      }
    >;
    pages?: Array<{
      pathname?: string;
      samples?: number;
      lcpP75?: number | null;
      inpP75?: number | null;
      clsP75?: number | null;
      fcpP75?: number | null;
      ttfbP75?: number | null;
      goodPct?: number;
    }>;
  };

  const rangeLabel =
    parsed.range?.from && parsed.range?.to
      ? ` (${parsed.range.from} to ${parsed.range.to})`
      : '';
  const header = `Core Web Vitals${rangeLabel} | Samples: ${parsed.totalSamples ?? 0}`;

  const metricNames = ['LCP', 'INP', 'CLS', 'FCP', 'TTFB'] as const;
  const metricRows = metricNames.map((name) => {
    const m = parsed.metrics?.[name];
    const samples = m?.samples ?? 0;
    const goodPct = samples > 0 ? `${m?.goodPct ?? 0}%` : '-';
    return [
      name,
      formatVitalValue(name, m?.p75),
      formatVitalValue(name, m?.p50),
      goodPct,
      String(samples),
      m?.rating ?? '-',
    ];
  });

  const sections = [
    header,
    '',
    formatTable(['Metric', 'p75', 'p50', 'Good %', 'Samples', 'Rating'], metricRows),
  ];

  const pages = parsed.pages ?? [];
  if (pages.length > 0) {
    sections.push(
      '',
      'Top Pages:',
      formatTable(
        ['Page', 'Samples', 'LCP p75', 'INP p75', 'CLS p75', 'Good %'],
        pages.map((p) => [
          p.pathname || '/',
          String(p.samples ?? 0),
          formatVitalValue('LCP', p.lcpP75),
          formatVitalValue('INP', p.inpP75),
          formatVitalValue('CLS', p.clsP75),
          `${p.goodPct ?? 0}%`,
        ]),
      ),
    );
  }

  return sections.join('\n');
}

function formatErrorsSummary(data: unknown): string {
  const parsed = data as {
    range?: { from?: string; to?: string };
    totals?: {
      occurrences?: number;
      uniqueIssues?: number;
      affectedVisitors?: number;
      affectedPages?: number;
    };
    issues?: Array<{
      fingerprint?: string;
      status?: string;
      occurrences?: number;
      errorType?: string;
      message?: string;
      sourceFile?: string;
      line?: number;
      topPathname?: string;
    }>;
  };

  const rangeLabel =
    parsed.range?.from && parsed.range?.to
      ? ` (${parsed.range.from} to ${parsed.range.to})`
      : '';
  const totals = parsed.totals ?? {};
  const header = `JS Errors${rangeLabel} | Occurrences: ${totals.occurrences ?? 0} | Unique issues: ${totals.uniqueIssues ?? 0} | Affected visitors: ${totals.affectedVisitors ?? 0} | Affected pages: ${totals.affectedPages ?? 0}`;

  const issues = parsed.issues ?? [];
  if (issues.length === 0) {
    return `${header}\n\nNo JS errors recorded in this period.`;
  }

  const issueRows = issues.map((issue) => {
    const type = (issue.errorType || 'Error').trim();
    const message = (issue.message || '').trim();
    const label = message ? `${type}: ${message}` : type;
    const source = issue.sourceFile
      ? issue.line && issue.line > 0
        ? `${issue.sourceFile}:${issue.line}`
        : issue.sourceFile
      : '-';
    return [
      issue.fingerprint ?? '-',
      issue.status ?? 'open',
      String(issue.occurrences ?? 0),
      truncateText(label, 100),
      source,
      issue.topPathname || '-',
    ];
  });

  return [
    header,
    '',
    formatTable(
      ['Fingerprint', 'Status', 'Occurrences', 'Error', 'Source', 'Top Page'],
      issueRows,
    ),
  ].join('\n');
}

function formatUptimeSummary(data: unknown): string {
  const parsed = data as {
    range?: { from?: string; to?: string };
    summary?: {
      totalMonitors?: number;
      enabledMonitors?: number;
      upMonitors?: number;
      downMonitors?: number;
      pausedMonitors?: number;
      overallUptimePct?: number | null;
      avgResponseTimeMs?: number | null;
      activeIncidents?: number;
      nearestTlsDaysRemaining?: number | null;
    };
    monitors?: Array<{
      name?: string;
      url?: string;
      enabled?: boolean;
      currentStatus?: string;
      uptimePct?: number | null;
      avgResponseTimeMs?: number | null;
      p95ResponseTimeMs?: number | null;
      tlsDaysRemaining?: number | null;
      lastStatusCode?: number | null;
    }>;
    incidents?: Array<{
      monitorName?: string;
      startedAt?: string;
      resolvedAt?: string | null;
      durationSeconds?: number | null;
      causeCode?: string;
      causeDetail?: string | null;
      httpStatusCode?: number | null;
    }>;
  };

  const rangeLabel =
    parsed.range?.from && parsed.range?.to
      ? ` (${parsed.range.from} to ${parsed.range.to})`
      : '';
  const s = parsed.summary ?? {};
  const uptimeLabel =
    typeof s.overallUptimePct === 'number' && Number.isFinite(s.overallUptimePct)
      ? `${s.overallUptimePct.toFixed(2)}%`
      : '-';
  const latencyLabel =
    typeof s.avgResponseTimeMs === 'number' && Number.isFinite(s.avgResponseTimeMs)
      ? `${Math.round(s.avgResponseTimeMs)}ms`
      : '-';
  const tlsLabel =
    typeof s.nearestTlsDaysRemaining === 'number' && Number.isFinite(s.nearestTlsDaysRemaining)
      ? ` | Min TLS: ${s.nearestTlsDaysRemaining}d`
      : '';
  const header = `Uptime${rangeLabel} | Monitors: ${s.totalMonitors ?? 0} (${s.upMonitors ?? 0} up, ${s.downMonitors ?? 0} down, ${s.pausedMonitors ?? 0} paused) | Availability: ${uptimeLabel} | Avg Latency: ${latencyLabel} | Open Incidents: ${s.activeIncidents ?? 0}${tlsLabel}`;

  const monitors = parsed.monitors ?? [];
  if (monitors.length === 0) {
    return `${header}\n\nNo uptime monitors configured for this site.`;
  }

  const monitorRows = monitors.map((m) => [
    truncateText(m.name || '-', 28),
    m.enabled === false ? 'paused' : m.currentStatus || 'unknown',
    typeof m.uptimePct === 'number' && Number.isFinite(m.uptimePct)
      ? `${m.uptimePct.toFixed(2)}%`
      : '-',
    typeof m.avgResponseTimeMs === 'number' && Number.isFinite(m.avgResponseTimeMs)
      ? `${Math.round(m.avgResponseTimeMs)}ms`
      : '-',
    typeof m.tlsDaysRemaining === 'number' && Number.isFinite(m.tlsDaysRemaining)
      ? `${m.tlsDaysRemaining}d`
      : '-',
    truncateText(m.url || '-', 48),
  ]);

  const sections = [
    header,
    '',
    formatTable(['Monitor', 'Status', 'Uptime', 'Avg ms', 'TLS', 'URL'], monitorRows),
  ];

  const openIncidents = (parsed.incidents ?? []).filter((inc) => !inc.resolvedAt);
  if (openIncidents.length > 0) {
    sections.push(
      '',
      'Open Incidents:',
      ...openIncidents.map((inc) => {
        const reason =
          inc.causeDetail ||
          (inc.httpStatusCode ? `HTTP ${inc.httpStatusCode}` : inc.causeCode || 'Down');
        return `  - ${inc.monitorName || 'Monitor'}: ${reason} (since ${inc.startedAt || 'unknown'})`;
      }),
    );
  }

  return sections.join('\n');
}

function formatSearchConsoleSummary(data: unknown): string {
  const parsed = data as {
    range?: { from?: string; to?: string };
    connected?: boolean;
    propertyUrl?: string | null;
    summary?: {
      clicks?: number;
      impressions?: number;
      ctr?: number;
      position?: number;
    };
    queries?: Array<{
      query?: string;
      clicks?: number;
      impressions?: number;
      ctr?: number;
      position?: number;
    }>;
    pages?: Array<{
      pathname?: string;
      clicks?: number;
      impressions?: number;
      googleVisitors?: number;
      conversions?: number;
      revenueCents?: number;
    }>;
  };

  if (parsed.connected === false) {
    return 'Google Search Console is not connected for this site. Connect a property in Site Settings.';
  }

  const rangeLabel =
    parsed.range?.from && parsed.range?.to
      ? ` (${parsed.range.from} to ${parsed.range.to})`
      : '';
  const propLabel = parsed.propertyUrl ? ` [${parsed.propertyUrl}]` : '';
  const s = parsed.summary ?? {};
  const header = `Search Console${propLabel}${rangeLabel} | Clicks: ${s.clicks ?? 0} | Impressions: ${s.impressions ?? 0} | CTR: ${(s.ctr ?? 0).toFixed(2)}% | Avg Pos: #${(s.position ?? 0).toFixed(1)}`;

  const sections: string[] = [header];
  const queries = parsed.queries ?? [];
  if (queries.length > 0) {
    sections.push(
      '',
      'Top Queries:',
      formatTable(
        ['Query', 'Clicks', 'Impressions', 'CTR', 'Pos'],
        queries.slice(0, 15).map((q) => [
          truncateText(q.query || '-', 70),
          String(q.clicks ?? 0),
          String(q.impressions ?? 0),
          `${(q.ctr ?? 0).toFixed(2)}%`,
          `#${(q.position ?? 0).toFixed(1)}`,
        ]),
      ),
    );
  }

  const pages = parsed.pages ?? [];
  if (pages.length > 0) {
    sections.push(
      '',
      'Top Pages & Conversions:',
      formatTable(
        ['Landing Page', 'Clicks', 'Impressions', 'Google Visitors', 'Conversions', 'Revenue'],
        pages.slice(0, 15).map((p) => [
          truncateText(p.pathname || '/', 60),
          String(p.clicks ?? 0),
          String(p.impressions ?? 0),
          String(p.googleVisitors ?? 0),
          String(p.conversions ?? 0),
          `$${((p.revenueCents ?? 0) / 100).toFixed(2)}`,
        ]),
      ),
    );
  }

  if (queries.length === 0 && pages.length === 0) {
    sections.push('', 'No Search Console rows recorded in this period.');
  }

  return sections.join('\n');
}

export async function runCli(options: RunCliOptions): Promise<number> {
  const env = options.env ?? process.env;
  const stdout = options.stdout ?? process.stdout;
  const stderr = options.stderr ?? process.stderr;
  const stdin = options.stdin ?? process.stdin;
  const cwd = options.cwd ?? process.cwd();

  const { positionals, flags } = parseArgv(options.argv);
  const asJson = Boolean(flags.json);

  if (flags.version || flags.v) {
    stdout.write(asJson ? `${JSON.stringify({ version: CLI_VERSION })}\n` : `${CLI_VERSION}\n`);
    return 0;
  }

  if (flags.help || flags.h || positionals.length === 0) {
    printHelp(stdout);
    return 0;
  }

  const writeResult = (data: unknown, humanText: string) => {
    if (asJson) {
      stdout.write(`${JSON.stringify(data, null, 2)}\n`);
    } else {
      stdout.write(`${humanText}\n`);
    }
  };

  try {
    const cmd = positionals[0];
    const sub = positionals[1];
    const apiUrlOverride = getStringFlag(flags, 'api-url');

    if (cmd === 'auth') {
      if (sub === 'login') {
        let key = getStringFlag(flags, 'key', 'api-key') ?? env.TRIMSTATS_API_KEY?.trim();
        if (flags['api-key-stdin']) {
          key = await readStreamText(stdin);
        }
        if (!isValidApiKey(key)) {
          throw new Error(
            'Provide a valid ts_live_ API key via --key <key>, --api-key-stdin, or TRIMSTATS_API_KEY.',
          );
        }
        const apiUrl = normalizeApiUrl(apiUrlOverride || env.TRIMSTATS_API_URL || DEFAULT_API_URL);
        const defaultSite = getStringFlag(flags, 'default-site', 'site');
        if (defaultSite && !isValidUuid(defaultSite)) {
          throw new Error('--default-site must be a valid UUID.');
        }

        let verifiedSitesCount: number | undefined;
        let autoDefaultSite = defaultSite;
        if (!flags['no-verify']) {
          const client = new TrimStatsClient({ apiKey: key, apiUrl, fetchFn: options.fetchFn });
          const res = await client.listSites();
          verifiedSitesCount = res.sites.length;
          if (!autoDefaultSite && res.sites.length === 1) {
            autoDefaultSite = res.sites[0]?.id;
          }
        }

        const configPath = writeCliConfig(
          {
            apiKey: key,
            apiUrl,
            ...(autoDefaultSite ? { defaultSiteId: autoDefaultSite } : {}),
          },
          env,
        );
        writeResult(
          {
            authenticated: true,
            apiKey: maskApiKey(key),
            apiUrl,
            configPath,
            ...(autoDefaultSite ? { defaultSiteId: autoDefaultSite } : {}),
            ...(verifiedSitesCount !== undefined ? { sitesAccessible: verifiedSitesCount } : {}),
          },
          `Saved TrimStats API key (${maskApiKey(key)}) to ${configPath}${
            verifiedSitesCount !== undefined ? ` (${verifiedSitesCount} site(s) accessible)` : ''
          }.`,
        );
        return 0;
      }

      if (sub === 'status') {
        const saved = readCliConfig(env);
        const envKey = env.TRIMSTATS_API_KEY?.trim();
        const activeKey = envKey || saved.apiKey;
        const status = {
          authenticated: isValidApiKey(activeKey),
          source: envKey ? 'env' : saved.apiKey ? 'config' : 'none',
          apiKey: activeKey ? maskApiKey(activeKey) : null,
          apiUrl: normalizeApiUrl(
            apiUrlOverride || env.TRIMSTATS_API_URL || saved.apiUrl || DEFAULT_API_URL,
          ),
          defaultSiteId: saved.defaultSiteId ?? null,
          configPath: getConfigPath(env),
        };
        writeResult(
          status,
          status.authenticated
            ? `Authenticated via ${status.source} (${status.apiKey}) -> ${status.apiUrl}${
                status.defaultSiteId ? ` [default site: ${status.defaultSiteId}]` : ''
              }`
            : `Not authenticated. Set TRIMSTATS_API_KEY or run \`trimstats auth login\`.`,
        );
        return status.authenticated ? 0 : 1;
      }

      if (sub === 'logout') {
        const removed = clearCliConfig(env);
        writeResult(
          { loggedOut: true, removedConfig: removed },
          removed ? 'Removed local TrimStats credentials.' : 'No local credentials file found.',
        );
        return 0;
      }

      throw new Error('Unknown auth subcommand. Use: auth login | auth status | auth logout.');
    }

    if (cmd === 'init') {
      const targetDir = getStringFlag(flags, 'dir') ?? cwd;
      let publicKey = getStringFlag(flags, 'public-key');
      let siteId = getStringFlag(flags, 'site', 'site-id');
      let trackingMode: 'cookieless' | 'first_party' =
        getStringFlag(flags, 'mode') === 'first_party' ? 'first_party' : 'cookieless';
      let frictionEnabled = Boolean(flags.friction);
      const vitalsEnabled = Boolean(flags.vitals);
      const errorsEnabled = Boolean(flags.errors);
      let apiUrl = normalizeApiUrl(apiUrlOverride || env.TRIMSTATS_API_URL || DEFAULT_API_URL);

      if (publicKey && !isValidPublicKey(publicKey)) {
        throw new Error('Invalid --public-key. Expected format pk_live_<24 hex chars>.');
      }
      if (siteId && !isValidUuid(siteId)) {
        throw new Error('Invalid --site ID. Expected a valid UUID.');
      }

      if (!publicKey) {
        const auth = resolveAuth({ apiUrlOverride, env });
        apiUrl = auth.apiUrl;
        const client = new TrimStatsClient({
          apiKey: auth.apiKey,
          apiUrl: auth.apiUrl,
          fetchFn: options.fetchFn,
        });

        if (flags.create) {
          const name = getStringFlag(flags, 'name');
          const domain = getStringFlag(flags, 'domain');
          if (!name || !domain) {
            throw new Error('--create requires --name <site_name> and --domain <example.com>.');
          }
          const created = await client.createSite({
            name,
            domain,
            trackingMode,
            frictionEnabled,
            timezone: getStringFlag(flags, 'timezone') ?? 'UTC',
          });
          siteId = created.site.id;
          if (!isValidPublicKey(created.site.publicKey)) {
            throw new Error('API response did not include a valid site publicKey.');
          }
          publicKey = created.site.publicKey;
        } else {
          const { sites } = await client.listSites();
          const domainFilter = getStringFlag(flags, 'domain')?.toLowerCase();
          const matched =
            (siteId ? sites.find((s) => s.id === siteId) : undefined) ??
            (domainFilter ? sites.find((s) => s.domain.toLowerCase() === domainFilter) : undefined) ??
            (auth.defaultSiteId ? sites.find((s) => s.id === auth.defaultSiteId) : undefined) ??
            (sites.length === 1 ? sites[0] : undefined);

          if (!matched) {
            throw new Error(
              'Could not select a site automatically. Pass --public-key <pk_live_...>, --site <site_uuid>, --domain <domain>, or --create --name ... --domain ....',
            );
          }
          siteId = matched.id;
          if (!isValidPublicKey(matched.publicKey)) {
            throw new Error('Selected site does not have a valid publicKey.');
          }
          publicKey = matched.publicKey;
          if (!getStringFlag(flags, 'mode') && matched.trackingMode === 'first_party') {
            trackingMode = 'first_party';
          }
          if (!flags.friction && matched.frictionEnabled) {
            frictionEnabled = true;
          }
        }
      }

      const plan = buildInstallPlan(targetDir, {
        publicKey,
        siteId,
        collectorUrl: apiUrl,
        trackerUrl: `${apiUrl}/t.js`,
        trackingMode,
        frictionEnabled,
        vitalsEnabled,
        errorsEnabled,
      });

      writeResult(
        plan,
        [
          `Detected: ${plan.detection.label}${plan.detection.targetFile ? ` (${plan.detection.targetFile})` : ''}`,
          '',
          plan.frameworkSnippet,
          ...(plan.aiCrawlerSnippet ? ['', plan.aiCrawlerSnippet] : []),
          '',
          `Verify after deploy: ${plan.verifyCommand}`,
        ].join('\n'),
      );
      return 0;
    }

    const auth = resolveAuth({ apiUrlOverride, env });
    const client = new TrimStatsClient({
      apiKey: auth.apiKey,
      apiUrl: auth.apiUrl,
      fetchFn: options.fetchFn,
    });

    if (cmd === 'sites') {
      if (!sub || sub === 'list') {
        const res = await client.listSites();
        writeResult(
          res,
          res.sites.length === 0
            ? 'No sites accessible to this API key.'
            : formatTable(
                ['ID', 'Name', 'Domain', 'Mode', 'Public Key'],
                res.sites.map((s) => [s.id, s.name, s.domain, s.trackingMode, s.publicKey ?? '-']),
              ),
        );
        return 0;
      }

      if (sub === 'create') {
        const name = getStringFlag(flags, 'name');
        const domain = getStringFlag(flags, 'domain');
        if (!name || !domain) {
          throw new Error('sites create requires --name <name> and --domain <domain>.');
        }
        const rawMode = getStringFlag(flags, 'mode');
        let trackingMode: 'cookieless' | 'first_party' | 'identified' | undefined;
        if (rawMode !== undefined) {
          if (rawMode !== 'cookieless' && rawMode !== 'first_party' && rawMode !== 'identified') {
            throw new Error('--mode must be cookieless, first_party, or identified.');
          }
          trackingMode = rawMode;
        }
        const res = await client.createSite({
          name,
          domain,
          ...(trackingMode ? { trackingMode } : {}),
          ...(flags.friction ? { frictionEnabled: true } : {}),
          ...(getStringFlag(flags, 'timezone') ? { timezone: getStringFlag(flags, 'timezone') } : {}),
        });
        writeResult(
          res,
          `Created site ${res.site.name} (${res.site.domain}) id=${res.site.id} publicKey=${res.site.publicKey ?? '-'}`,
        );
        return 0;
      }

      if (sub === 'update') {
        const targetSiteId =
          getStringFlag(flags, 'site', 'site-id', 'id') ??
          (positionals[2] && isValidUuid(positionals[2]) ? positionals[2] : undefined) ??
          auth.defaultSiteId;
        if (!targetSiteId || !isValidUuid(targetSiteId)) {
          throw new Error('sites update requires a valid --site <site_uuid>.');
        }
        const name = getStringFlag(flags, 'name');
        const rawMode = getStringFlag(flags, 'mode');
        let trackingMode: 'cookieless' | 'first_party' | 'identified' | undefined;
        if (rawMode !== undefined) {
          if (rawMode !== 'cookieless' && rawMode !== 'first_party' && rawMode !== 'identified') {
            throw new Error('--mode must be cookieless, first_party, or identified.');
          }
          trackingMode = rawMode;
        }
        const frictionEnabled = parseBoolToggle(flags, ['friction'], ['no-friction']);
        const timezone = getStringFlag(flags, 'timezone');
        const allowedDomainsRaw = getStringFlag(flags, 'allowed-domains');
        const allowedDomains = splitCsvFlag(allowedDomainsRaw);
        const body: Parameters<TrimStatsClient['updateSite']>[1] = {
          ...(name !== undefined ? { name } : {}),
          ...(trackingMode !== undefined ? { trackingMode } : {}),
          ...(frictionEnabled !== undefined ? { frictionEnabled } : {}),
          ...(timezone !== undefined ? { timezone } : {}),
          ...(allowedDomains !== undefined ? { allowedDomains } : {}),
        };
        if (Object.keys(body).length === 0) {
          throw new Error(
            'sites update requires at least one setting flag (--name, --mode, --friction/--no-friction, --timezone, or --allowed-domains).',
          );
        }
        const res = await client.updateSite(targetSiteId, body);
        writeResult(
          res,
          `Updated site ${res.site.name} (${res.site.domain}) mode=${res.site.trackingMode} friction=${res.site.frictionEnabled} timezone=${res.site.timezone}`,
        );
        return 0;
      }

      throw new Error('Unknown sites subcommand. Use: sites list | sites create | sites update.');
    }

    const siteId = requireSiteId(flags, auth.defaultSiteId);

    switch (cmd) {
      case 'overview': {
        const data = await client.getOverview(siteId, {
          from: getStringFlag(flags, 'from'),
          to: getStringFlag(flags, 'to'),
          compare: flags['no-compare'] ? false : undefined,
          excludeAgents: flags['include-agents'] ? false : undefined,
          segmentId: getStringFlag(flags, 'segment', 'segment-id'),
          compact: flags.compact ? true : undefined,
          limit: getIntFlag(flags, 'limit'),
          country: getStringFlag(flags, 'country'),
          device: getStringFlag(flags, 'device'),
          pathname: getStringFlag(flags, 'pathname'),
          referrer: getStringFlag(flags, 'referrer'),
          utmSource: getStringFlag(flags, 'utm-source'),
        });
        const overview = data as {
          totals?: Record<string, number>;
          excludedAgentSessions?: number;
        };
        const totals = overview.totals ?? {};
        const filteredNote =
          (overview.excludedAgentSessions ?? 0) > 0
            ? ` | Filtered agents: ${overview.excludedAgentSessions}`
            : '';
        writeResult(
          data,
          `Visitors: ${totals.visitors ?? 0} | Pageviews: ${totals.pageviews ?? 0} | Sessions: ${totals.sessions ?? 0} | Bounce: ${totals.bounceRate ?? 0}%${filteredNote}`,
        );
        return 0;
      }

      case 'live': {
        const data = await client.getLive(siteId);
        writeResult(data, `Live visitors (5m): ${data.liveVisitors}`);
        return 0;
      }

      case 'verify': {
        const data = await client.verifyInstall(siteId);
        writeResult(
          data,
          data.verified
            ? `Verified: ${data.events24h} events in last 24h (latest: ${data.lastEventAt ?? 'unknown'})`
            : 'Not verified: 0 events received in the last 24h.',
        );
        return data.verified ? 0 : 2;
      }

      case 'insights': {
        const data = await client.getInsights(siteId, Boolean(flags.details));
        const anomalyRows = (data as { anomalies?: Array<{ anomalyType?: string }> }).anomalies ?? [];
        const typesSummary =
          anomalyRows.length > 0
            ? ` (${Array.from(new Set(anomalyRows.map((a) => a.anomalyType).filter(Boolean))).join(', ')})`
            : '';
        writeResult(data, `Active 7-day anomalies: ${anomalyRows.length}${typesSummary}`);
        return 0;
      }

      case 'revenue': {
        const data = await client.getRevenue(siteId, {
          from: getStringFlag(flags, 'from'),
          to: getStringFlag(flags, 'to'),
          attribution: getStringFlag(flags, 'attribution'),
        });
        const totals = (data as { totals?: { revenueCents?: number; orders?: number } }).totals ?? {};
        const dollars = ((totals.revenueCents ?? 0) / 100).toFixed(2);
        writeResult(data, `Revenue: $${dollars} across ${totals.orders ?? 0} orders`);
        return 0;
      }

      case 'friction': {
        const data = await client.getFriction(siteId, {
          from: getStringFlag(flags, 'from'),
          to: getStringFlag(flags, 'to'),
        });
        const totals = (data as { totals?: { rageClicks?: number; deadClicks?: number } }).totals ?? {};
        writeResult(
          data,
          `Rage clicks: ${totals.rageClicks ?? 0} | Dead clicks: ${totals.deadClicks ?? 0}`,
        );
        return 0;
      }

      case 'vitals': {
        const data = await client.getWebVitals(siteId, {
          from: getStringFlag(flags, 'from'),
          to: getStringFlag(flags, 'to'),
          device: getStringFlag(flags, 'device'),
          pathname: getStringFlag(flags, 'pathname'),
          browser: getStringFlag(flags, 'browser'),
          country: getStringFlag(flags, 'country'),
          compact: flags.compact ? true : undefined,
          limit: getIntFlag(flags, 'limit'),
        });
        writeResult(data, formatVitalsSummary(data));
        return 0;
      }

      case 'errors': {
        if (sub === 'resolve' || sub === 'ignore' || sub === 'reopen' || sub === 'status') {
          const fingerprint = getStringFlag(flags, 'fingerprint', 'fp') ?? positionals[2];
          if (!fingerprint || !ERROR_FINGERPRINT_RE.test(fingerprint)) {
            throw new Error(
              `errors ${sub} requires a valid 16-character lowercase hex fingerprint (positional or --fingerprint <hex>).`,
            );
          }
          let nextStatus: 'open' | 'resolved' | 'ignored';
          if (sub === 'resolve') nextStatus = 'resolved';
          else if (sub === 'ignore') nextStatus = 'ignored';
          else if (sub === 'reopen') nextStatus = 'open';
          else {
            const rawStatus = getStringFlag(flags, 'status');
            if (rawStatus !== 'open' && rawStatus !== 'resolved' && rawStatus !== 'ignored') {
              throw new Error('errors status requires --status open|resolved|ignored.');
            }
            nextStatus = rawStatus;
          }
          const data = await client.updateJsErrorStatus(siteId, fingerprint, nextStatus);
          writeResult(data, `Updated JS error ${data.fingerprint} -> ${data.status}.`);
          return 0;
        }
        if (sub && sub !== 'list') {
          throw new Error(
            'Unknown errors subcommand. Use: errors [list] | status | resolve | ignore | reopen.',
          );
        }
        const data = await client.getJsErrors(siteId, {
          from: getStringFlag(flags, 'from'),
          to: getStringFlag(flags, 'to'),
          pathname: getStringFlag(flags, 'pathname'),
          browser: getStringFlag(flags, 'browser'),
          device: getStringFlag(flags, 'device'),
          fingerprint: getStringFlag(flags, 'fingerprint'),
          compact: flags.compact ? true : undefined,
          limit: getIntFlag(flags, 'limit'),
        });
        writeResult(data, formatErrorsSummary(data));
        return 0;
      }

      case 'uptime': {
        if (sub === 'add' || sub === 'create') {
          const name = getStringFlag(flags, 'name');
          const url = getStringFlag(flags, 'url');
          if (!name || !url) {
            throw new Error('uptime add requires --name <name> and --url <https://...>.');
          }
          const rawMethod = getStringFlag(flags, 'method')?.toUpperCase();
          if (rawMethod !== undefined && rawMethod !== 'HEAD' && rawMethod !== 'GET') {
            throw new Error('--method must be HEAD or GET.');
          }
          const intervalSeconds = getIntFlag(flags, 'interval');
          if (intervalSeconds !== undefined && intervalSeconds !== 60 && intervalSeconds !== 300) {
            throw new Error('--interval must be 60 or 300.');
          }
          const timeoutMs = getIntFlag(flags, 'timeout-ms');
          const expectedStatus = getIntFlag(flags, 'expected-status');
          const keyword = getStringFlag(flags, 'keyword');
          const enabled = parseBoolToggle(flags, ['enabled', 'enable'], ['disabled', 'disable']);
          const data = await client.createUptimeMonitor(siteId, {
            name,
            url,
            ...(rawMethod ? { method: rawMethod } : {}),
            ...(intervalSeconds !== undefined ? { intervalSeconds } : {}),
            ...(timeoutMs !== undefined ? { timeoutMs } : {}),
            ...(expectedStatus !== undefined ? { expectedStatus } : {}),
            ...(keyword !== undefined ? { keyword } : {}),
            ...(enabled !== undefined ? { enabled } : {}),
          });
          const mon = data.monitor;
          writeResult(
            data,
            `Created uptime monitor "${String(mon.name ?? name)}" (${String(mon.url ?? url)}) id=${String(mon.id ?? '-')}`,
          );
          return 0;
        }

        if (sub === 'update') {
          const monitorId = getStringFlag(flags, 'id', 'monitor', 'monitor-id') ?? positionals[2];
          if (!isValidUuid(monitorId)) {
            throw new Error('uptime update requires a valid <monitor_uuid> (or --id <monitor_uuid>).');
          }
          const name = getStringFlag(flags, 'name');
          const url = getStringFlag(flags, 'url');
          const rawMethod = getStringFlag(flags, 'method')?.toUpperCase();
          if (rawMethod !== undefined && rawMethod !== 'HEAD' && rawMethod !== 'GET') {
            throw new Error('--method must be HEAD or GET.');
          }
          const intervalSeconds = getIntFlag(flags, 'interval');
          if (intervalSeconds !== undefined && intervalSeconds !== 60 && intervalSeconds !== 300) {
            throw new Error('--interval must be 60 or 300.');
          }
          const timeoutMs = getIntFlag(flags, 'timeout-ms');
          const expectedStatus = flags['clear-expected-status']
            ? null
            : getIntFlag(flags, 'expected-status');
          const keyword = flags['clear-keyword'] ? null : getStringFlag(flags, 'keyword');
          const enabled = parseBoolToggle(flags, ['enabled', 'enable'], ['disabled', 'disable']);
          const body: Parameters<TrimStatsClient['updateUptimeMonitor']>[2] = {
            ...(name !== undefined ? { name } : {}),
            ...(url !== undefined ? { url } : {}),
            ...(rawMethod ? { method: rawMethod } : {}),
            ...(intervalSeconds !== undefined ? { intervalSeconds } : {}),
            ...(timeoutMs !== undefined ? { timeoutMs } : {}),
            ...(expectedStatus !== undefined ? { expectedStatus } : {}),
            ...(keyword !== undefined ? { keyword } : {}),
            ...(enabled !== undefined ? { enabled } : {}),
          };
          if (Object.keys(body).length === 0) {
            throw new Error('uptime update requires at least one field flag to change.');
          }
          const data = await client.updateUptimeMonitor(siteId, monitorId, body);
          writeResult(data, `Updated uptime monitor ${monitorId} (${String(data.monitor.name ?? '')}).`);
          return 0;
        }

        if (sub === 'delete' || sub === 'rm') {
          const monitorId = getStringFlag(flags, 'id', 'monitor', 'monitor-id') ?? positionals[2];
          if (!isValidUuid(monitorId)) {
            throw new Error(`uptime ${sub} requires a valid <monitor_uuid> (or --id <monitor_uuid>).`);
          }
          const data = await client.deleteUptimeMonitor(siteId, monitorId);
          writeResult(data, `Deleted uptime monitor ${monitorId}.`);
          return 0;
        }

        if (sub === 'check') {
          const monitorId = getStringFlag(flags, 'id', 'monitor', 'monitor-id') ?? positionals[2];
          if (!isValidUuid(monitorId)) {
            throw new Error('uptime check requires a valid <monitor_uuid> (or --id <monitor_uuid>).');
          }
          const data = await client.checkUptimeMonitor(siteId, monitorId);
          const tlsPart =
            typeof data.check.tlsDaysRemaining === 'number'
              ? ` | TLS: ${data.check.tlsDaysRemaining}d`
              : '';
          const errPart = data.check.errorDetail ? ` | Error: ${data.check.errorDetail}` : '';
          writeResult(
            data,
            `Checked ${String(data.monitor.name ?? monitorId)}: ${data.check.status.toUpperCase()} (HTTP ${data.check.statusCode}, ${data.check.responseTimeMs}ms${tlsPart}${errPart})`,
          );
          return 0;
        }

        if (sub && sub !== 'status' && sub !== 'list') {
          throw new Error(
            'Unknown uptime subcommand. Use: uptime [status] | add | update | delete | check.',
          );
        }

        const monitorId = getStringFlag(flags, 'monitor', 'monitor-id');
        if (monitorId && !isValidUuid(monitorId)) {
          throw new Error('Flag --monitor must be a valid UUID.');
        }
        const data = await client.getUptime(siteId, {
          from: getStringFlag(flags, 'from'),
          to: getStringFlag(flags, 'to'),
          monitorId,
        });
        writeResult(data, formatUptimeSummary(data));
        return 0;
      }

      case 'status-page': {
        if (!sub || sub === 'get') {
          const data = await client.getStatusPage(siteId);
          const state = data.config.enabled ? 'ENABLED' : 'DISABLED';
          const slugText = data.slug ? `/status/${data.slug}` : `(unset; suggested: ${data.suggestedSlug})`;
          writeResult(
            data,
            `Status Page: ${state} | URL: ${slugText} | Show URLs: ${data.config.showUrls} | White-label: ${data.whiteLabelAllowed ? 'allowed' : 'Growth/Scale required'}`,
          );
          return 0;
        }

        if (sub === 'update') {
          const enabled = parseBoolToggle(flags, ['enabled', 'enable'], ['disabled', 'disable']);
          const showUrls = parseBoolToggle(flags, ['show-urls'], ['hide-urls']);
          const hideTrimStatsBadge = parseBoolToggle(flags, ['hide-badge'], ['show-badge']);
          const slug = flags['clear-slug'] ? null : getStringFlag(flags, 'slug');
          const title = getStringFlag(flags, 'title');
          const description = getStringFlag(flags, 'description');
          const brandName = getStringFlag(flags, 'brand-name');
          const accentColor = getStringFlag(flags, 'accent-color');
          let monitorIds: string[] | null | undefined;
          if (flags['clear-monitors']) {
            monitorIds = null;
          } else {
            const rawMonitors = splitCsvFlag(getStringFlag(flags, 'monitors', 'monitor-ids'));
            if (rawMonitors !== undefined) {
              for (const id of rawMonitors) {
                if (!isValidUuid(id)) {
                  throw new Error(`Invalid monitor UUID in --monitors: "${id}".`);
                }
              }
              monitorIds = rawMonitors;
            }
          }

          const body: Parameters<TrimStatsClient['updateStatusPage']>[1] = {
            ...(enabled !== undefined ? { enabled } : {}),
            ...(slug !== undefined ? { slug } : {}),
            ...(title !== undefined ? { title } : {}),
            ...(description !== undefined ? { description } : {}),
            ...(showUrls !== undefined ? { showUrls } : {}),
            ...(monitorIds !== undefined ? { monitorIds } : {}),
            ...(brandName !== undefined ? { brandName } : {}),
            ...(accentColor !== undefined ? { accentColor } : {}),
            ...(hideTrimStatsBadge !== undefined ? { hideTrimStatsBadge } : {}),
          };
          if (Object.keys(body).length === 0) {
            throw new Error('status-page update requires at least one setting flag.');
          }
          const data = await client.updateStatusPage(siteId, body);
          const state = data.config.enabled ? 'ENABLED' : 'DISABLED';
          writeResult(
            data,
            `Updated status page: ${state}${data.slug ? ` (/status/${data.slug})` : ''}`,
          );
          return 0;
        }

        throw new Error('Unknown status-page subcommand. Use: status-page [get] | update.');
      }

      case 'search': {
        const data = await client.getSearchConsole(siteId, {
          from: getStringFlag(flags, 'from'),
          to: getStringFlag(flags, 'to'),
          search: getStringFlag(flags, 'search'),
          compact: flags.compact ? true : undefined,
          limit: getIntFlag(flags, 'limit'),
        });
        writeResult(data, formatSearchConsoleSummary(data));
        return 0;
      }

      case 'ai-crawlers': {
        const data = await client.getAiCrawlers(siteId, {
          from: getStringFlag(flags, 'from'),
          to: getStringFlag(flags, 'to'),
          category: getStringFlag(flags, 'category'),
          crawler: getStringFlag(flags, 'crawler'),
          pathname: getStringFlag(flags, 'pathname'),
          compact: flags.compact ? true : undefined,
          limit: getIntFlag(flags, 'limit'),
        });
        const totals = (data as { totals?: { all?: number } }).totals ?? {};
        writeResult(data, `AI crawler hits: ${totals.all ?? 0}`);
        return 0;
      }

      case 'ai-referrals': {
        const data = await client.getAiReferrals(siteId, {
          from: getStringFlag(flags, 'from'),
          to: getStringFlag(flags, 'to'),
          provider: getStringFlag(flags, 'provider'),
          pathname: getStringFlag(flags, 'pathname'),
          compact: flags.compact ? true : undefined,
          limit: getIntFlag(flags, 'limit'),
        });
        const totals = (data as { totals?: { visitors?: number; citedHits?: number } }).totals ?? {};
        writeResult(
          data,
          `AI referral visitors: ${totals.visitors ?? 0} | Cited passage hits: ${totals.citedHits ?? 0}`,
        );
        return 0;
      }

      case 'browser-agents': {
        const data = await client.getBrowserAgents(siteId, {
          from: getStringFlag(flags, 'from'),
          to: getStringFlag(flags, 'to'),
          verdict: getStringFlag(flags, 'verdict'),
          agentId: getStringFlag(flags, 'agent', 'agent-id', 'agentId'),
          pathname: getStringFlag(flags, 'pathname'),
          compact: flags.compact ? true : undefined,
          limit: getIntFlag(flags, 'limit'),
        });
        const parsed = data as {
          totals?: {
            totalAgentSessions?: number;
            agentOnlySessions?: number;
            humanAndAgentSessions?: number;
            scriptBotSessions?: number;
            agentSharePct?: number;
          };
          attribution?: {
            assistedRevenueCents?: number;
            assistedOrders?: number;
            goalConversions?: number;
          };
          diagnostics?: {
            totalFrictionEvents?: number;
          };
        };
        const totals = parsed.totals ?? {};
        const extraParts: string[] = [];
        if (parsed.attribution) {
          const rev = ((parsed.attribution.assistedRevenueCents ?? 0) / 100).toFixed(2);
          extraParts.push(
            `Assisted rev: $${rev} (${parsed.attribution.assistedOrders ?? 0} orders, ${parsed.attribution.goalConversions ?? 0} goals)`,
          );
        }
        if (parsed.diagnostics) {
          extraParts.push(`Agent friction: ${parsed.diagnostics.totalFrictionEvents ?? 0} clicks`);
        }
        const suffix = extraParts.length > 0 ? ` | ${extraParts.join(' | ')}` : '';
        writeResult(
          data,
          `Browser agent sessions: ${totals.totalAgentSessions ?? 0} (agent only: ${totals.agentOnlySessions ?? 0}, human+agent: ${totals.humanAndAgentSessions ?? 0}, script bot: ${totals.scriptBotSessions ?? 0}, share: ${totals.agentSharePct ?? 0}%)${suffix}`,
        );
        return 0;
      }

      case 'goals': {
        if (!sub || sub === 'list') {
          const data = await client.listGoals(siteId);
          writeResult(data, `Goals (${data.goals.length})`);
          return 0;
        }
        if (sub === 'create') {
          const name = getStringFlag(flags, 'name');
          const type = getStringFlag(flags, 'type');
          const matchRule = getStringFlag(flags, 'match', 'match-rule');
          if (!name || (type !== 'pageview' && type !== 'event') || !matchRule) {
            throw new Error(
              'goals create requires --name <name> --type pageview|event --match <rule>.',
            );
          }
          const valueCents = getIntFlag(flags, 'value-cents');
          const data = await client.createGoal(siteId, {
            name,
            type,
            matchRule,
            ...(valueCents !== undefined ? { defaultValueCents: valueCents } : {}),
          });
          writeResult(data, `Created goal "${name}" (${type}: ${matchRule}).`);
          return 0;
        }
        if (sub === 'delete') {
          const goalId = getStringFlag(flags, 'id', 'goal-id') ?? positionals[2];
          if (!isValidUuid(goalId)) throw new Error('goals delete requires a valid --id <goal_uuid>.');
          const data = await client.deleteGoal(siteId, goalId);
          writeResult(data, `Deleted goal ${goalId}.`);
          return 0;
        }
        throw new Error('Unknown goals subcommand. Use: goals list | create | delete.');
      }

      case 'funnels': {
        if (!sub || sub === 'list') {
          const data = await client.listFunnels(siteId);
          writeResult(data, `Funnels (${data.funnels.length})`);
          return 0;
        }
        if (sub === 'create') {
          const name = getStringFlag(flags, 'name');
          const stepsJson = getStringFlag(flags, 'steps-json');
          if (!name || !stepsJson) {
            throw new Error('funnels create requires --name <name> --steps-json <json_array>.');
          }
          let steps: Array<{ label: string; type: 'pageview' | 'event'; matchRule: string }>;
          try {
            steps = JSON.parse(stepsJson);
          } catch {
            throw new Error('--steps-json must be valid JSON.');
          }
          const data = await client.createFunnel(siteId, { name, steps });
          writeResult(data, `Created funnel "${name}".`);
          return 0;
        }
        if (sub === 'delete') {
          const funnelId = getStringFlag(flags, 'id', 'funnel-id') ?? positionals[2];
          if (!isValidUuid(funnelId)) throw new Error('funnels delete requires a valid --id <funnel_uuid>.');
          const data = await client.deleteFunnel(siteId, funnelId);
          writeResult(data, `Deleted funnel ${funnelId}.`);
          return 0;
        }
        throw new Error('Unknown funnels subcommand. Use: funnels list | create | delete.');
      }

      case 'segments': {
        if (!sub || sub === 'list') {
          const data = await client.listSegments(siteId);
          writeResult(data, `Segments (${data.segments.length})`);
          return 0;
        }
        if (sub === 'create') {
          const name = getStringFlag(flags, 'name');
          const filtersJson = getStringFlag(flags, 'filters-json');
          if (!name || !filtersJson) {
            throw new Error('segments create requires --name <name> --filters-json <json_object>.');
          }
          let filters: Record<string, string>;
          try {
            filters = JSON.parse(filtersJson);
          } catch {
            throw new Error('--filters-json must be valid JSON.');
          }
          const data = await client.createSegment(siteId, {
            name,
            description: getStringFlag(flags, 'description') ?? null,
            filters,
          });
          writeResult(data, `Created segment "${name}".`);
          return 0;
        }
        if (sub === 'delete') {
          const segmentId = getStringFlag(flags, 'id', 'segment-id') ?? positionals[2];
          if (!isValidUuid(segmentId)) throw new Error('segments delete requires a valid --id <segment_uuid>.');
          const data = await client.deleteSegment(siteId, segmentId);
          writeResult(data, `Deleted segment ${segmentId}.`);
          return 0;
        }
        throw new Error('Unknown segments subcommand. Use: segments list | create | delete.');
      }

      case 'annotate': {
        if (!sub || sub === 'list') {
          const data = await client.listAnnotations(siteId, {
            from: getStringFlag(flags, 'from'),
            to: getStringFlag(flags, 'to'),
            limit: getIntFlag(flags, 'limit'),
          });
          writeResult(data, `Annotations (${data.annotations.length})`);
          return 0;
        }
        if (sub === 'add' || sub === 'create') {
          const title = getStringFlag(flags, 'title');
          if (!title) throw new Error('annotate add requires --title <title>.');
          const date = getStringFlag(flags, 'date') ?? new Date().toISOString().slice(0, 10);
          const category = getStringFlag(flags, 'category') ?? 'deploy';
          const description = getStringFlag(flags, 'description');
          const data = await client.createAnnotation(siteId, {
            date,
            title,
            category,
            ...(description !== undefined ? { description } : {}),
          });
          writeResult(data, `Created ${category} annotation on ${date}: ${title}`);
          return 0;
        }
        if (sub === 'delete') {
          const annId = getStringFlag(flags, 'id', 'annotation-id') ?? positionals[2];
          if (!isValidUuid(annId)) {
            throw new Error('annotate delete requires a valid --id <annotation_uuid>.');
          }
          const data = await client.deleteAnnotation(siteId, annId);
          writeResult(data, `Deleted annotation ${annId}.`);
          return 0;
        }
        throw new Error('Unknown annotate subcommand. Use: annotate list | add | delete.');
      }

      case 'alerts': {
        if (!sub || sub === 'list') {
          const data = await client.listAlerts(siteId);
          writeResult(data, `Alerts (${data.alerts.length})`);
          return 0;
        }
        if (sub === 'add' || sub === 'create') {
          const rawChannel = getStringFlag(flags, 'channel') ?? 'email';
          if (
            rawChannel !== 'email' &&
            rawChannel !== 'slack' &&
            rawChannel !== 'discord' &&
            rawChannel !== 'webhook'
          ) {
            throw new Error('--channel must be email, slack, discord, or webhook.');
          }
          const enabledTypes = splitCsvFlag(getStringFlag(flags, 'types', 'enabled-types'));
          if (!enabledTypes || enabledTypes.length === 0) {
            throw new Error(
              'alerts add requires --types <comma_separated_alert_types> (e.g. uptime_down,ssl_expiring,error_spike).',
            );
          }
          const rawDigest = getStringFlag(flags, 'digest', 'digest-frequency');
          if (
            rawDigest !== undefined &&
            rawDigest !== 'none' &&
            rawDigest !== 'weekly' &&
            rawDigest !== 'monthly'
          ) {
            throw new Error('--digest must be none, weekly, or monthly.');
          }
          const email = getStringFlag(flags, 'email');
          const webhookUrl = getStringFlag(flags, 'webhook-url', 'url');
          const label = getStringFlag(flags, 'label');
          if (rawChannel === 'email' && !email) {
            throw new Error('alerts add --channel email requires --email <verified_member_email>.');
          }
          if (rawChannel !== 'email' && !webhookUrl) {
            throw new Error(`alerts add --channel ${rawChannel} requires --webhook-url <https://...>.`);
          }
          const data = await client.createAlert(siteId, {
            channel: rawChannel,
            ...(email ? { email } : {}),
            ...(webhookUrl ? { webhookUrl } : {}),
            ...(label ? { label } : {}),
            enabledTypes,
            ...(rawDigest ? { digestFrequency: rawDigest } : {}),
          });
          const secretNote = data.signingSecret
            ? `\nSigning secret (shown once): ${data.signingSecret}`
            : '';
          writeResult(
            data,
            `Created ${rawChannel} alert rule id=${String(data.alert.id ?? '-')} (${String(data.alert.targetLabel ?? '')})${secretNote}`,
          );
          return 0;
        }
        if (sub === 'update') {
          const alertId = getStringFlag(flags, 'id', 'alert-id') ?? positionals[2];
          if (!isValidUuid(alertId)) {
            throw new Error('alerts update requires a valid <alert_uuid> (or --id <alert_uuid>).');
          }
          const enabled = parseBoolToggle(flags, ['enabled', 'enable'], ['disabled', 'disable']);
          const enabledTypes = splitCsvFlag(getStringFlag(flags, 'types', 'enabled-types'));
          const rawDigest = getStringFlag(flags, 'digest', 'digest-frequency');
          if (
            rawDigest !== undefined &&
            rawDigest !== 'none' &&
            rawDigest !== 'weekly' &&
            rawDigest !== 'monthly'
          ) {
            throw new Error('--digest must be none, weekly, or monthly.');
          }
          const label = getStringFlag(flags, 'label');
          const body: Parameters<TrimStatsClient['updateAlert']>[2] = {
            ...(enabled !== undefined ? { enabled } : {}),
            ...(enabledTypes && enabledTypes.length > 0 ? { enabledTypes } : {}),
            ...(rawDigest !== undefined ? { digestFrequency: rawDigest } : {}),
            ...(label !== undefined ? { label } : {}),
          };
          if (Object.keys(body).length === 0) {
            throw new Error(
              'alerts update requires at least one flag (--enable/--disable, --types, --digest, or --label).',
            );
          }
          const data = await client.updateAlert(siteId, alertId, body);
          writeResult(
            data,
            `Updated alert rule ${alertId} (enabled=${String(data.alert.enabled ?? true)}).`,
          );
          return 0;
        }
        if (sub === 'delete' || sub === 'rm') {
          const alertId = getStringFlag(flags, 'id', 'alert-id') ?? positionals[2];
          if (!isValidUuid(alertId)) {
            throw new Error(`alerts ${sub} requires a valid <alert_uuid> (or --id <alert_uuid>).`);
          }
          const data = await client.deleteAlert(siteId, alertId);
          writeResult(data, `Deleted alert rule ${alertId}.`);
          return 0;
        }
        throw new Error('Unknown alerts subcommand. Use: alerts list | add | update | delete.');
      }

      case 'fixes': {
        if (!sub || sub === 'list') {
          const data = await client.listFixes(siteId, {
            status: getStringFlag(flags, 'status'),
            sourceType: getStringFlag(flags, 'source', 'source-type'),
            pathname: getStringFlag(flags, 'pathname'),
            limit: getIntFlag(flags, 'limit'),
          });
          const rows = data.tickets.map((t) => [
            String(t.id ?? '').slice(0, 8),
            String(t.priorityScore ?? 0),
            String(t.sourceType ?? ''),
            String(t.status ?? ''),
            truncateText(String(t.pathname ?? '/'), 28),
            truncateText(String(t.title ?? ''), 52),
          ]);
          const stats = data.stats ?? {};
          const winRate =
            stats.winRatePct !== null && stats.winRatePct !== undefined
              ? `${stats.winRatePct}%`
              : 'n/a';
          const summary =
            rows.length > 0
              ? `Fix Queue (open: ${stats.openCount ?? 0}, verifying: ${stats.verifyingCount ?? 0}, wins: ${stats.verifiedImprovedCount ?? 0}, win rate: ${winRate})\n\n${formatTable(['ID', 'Score', 'Source', 'Status', 'Path', 'Title'], rows)}`
              : `No fix tickets matched (open: ${stats.openCount ?? 0}, verifying: ${stats.verifyingCount ?? 0}, wins: ${stats.verifiedImprovedCount ?? 0}).`;
          writeResult(data, summary);
          return 0;
        }

        if (sub === 'claim') {
          const fixId = getStringFlag(flags, 'id', 'fix-id') ?? positionals[2];
          if (!isValidUuid(fixId)) {
            throw new Error('fixes claim requires a valid <fix_uuid> (or --id <fix_uuid>).');
          }
          const data = await client.claimFix(siteId, fixId, {
            claimedBy: getStringFlag(flags, 'by', 'claimed-by'),
            force: flags.force === true,
          });
          writeResult(
            data,
            `Claimed fix ticket ${fixId} (${String(data.ticket.title ?? '')}).\n\n${data.agentPrompt}`,
          );
          return 0;
        }

        if (sub === 'complete') {
          const fixId = getStringFlag(flags, 'id', 'fix-id') ?? positionals[2];
          if (!isValidUuid(fixId)) {
            throw new Error('fixes complete requires a valid <fix_uuid> (or --id <fix_uuid>).');
          }
          const data = await client.completeFix(siteId, fixId, {
            commitSha: getStringFlag(flags, 'commit', 'commit-sha'),
            prUrl: getStringFlag(flags, 'pr', 'pr-url'),
            fixSummary: getStringFlag(flags, 'summary', 'fix-summary'),
            shippedAt: getStringFlag(flags, 'shipped-at'),
          });
          const annNote = data.annotationCreated ? ' Deploy annotation created.' : '';
          writeResult(
            data,
            `Marked fix ticket ${fixId} shipped (status: ${String(data.ticket.status ?? 'verifying')}).${annNote}`,
          );
          return 0;
        }

        if (sub === 'verify' || sub === 'dismiss' || sub === 'reopen' || sub === 'release') {
          const fixId = getStringFlag(flags, 'id', 'fix-id') ?? positionals[2];
          if (!isValidUuid(fixId)) {
            throw new Error(`fixes ${sub} requires a valid <fix_uuid> (or --id <fix_uuid>).`);
          }
          const action =
            sub === 'verify'
              ? 'verify_now'
              : sub === 'release'
                ? 'release_claim'
                : sub;
          const data = await client.patchFix(siteId, fixId, action);
          writeResult(
            data,
            `Updated fix ticket ${fixId} (action: ${action}, status: ${String(data.ticket.status ?? '')}).`,
          );
          return 0;
        }

        throw new Error(
          'Unknown fixes subcommand. Use: fixes list | claim | complete | verify | dismiss | reopen | release.',
        );
      }

      default:
        throw new Error(`Unknown command "${cmd}". Run \`trimstats --help\` for available commands.`);
    }
  } catch (err) {
    if (err instanceof TrimStatsApiError) {
      const payload = {
        error: err.message,
        status: err.status,
        ...(err.issues ? { issues: err.issues } : {}),
        ...(err.retryAfterSeconds !== undefined
          ? { retryAfterSeconds: err.retryAfterSeconds }
          : {}),
      };
      if (asJson) {
        stderr.write(`${JSON.stringify(payload, null, 2)}\n`);
      } else {
        const issueSuffix = err.issues?.length
          ? `\n${err.issues.map((i) => `  - ${i.path}: ${i.message}`).join('\n')}`
          : '';
        stderr.write(`Error (${err.status}): ${err.message}${issueSuffix}\n`);
      }
      return 1;
    }

    const message = err instanceof Error ? err.message : 'Unexpected CLI error.';
    if (asJson) {
      stderr.write(`${JSON.stringify({ error: message })}\n`);
    } else {
      stderr.write(`Error: ${message}\n`);
    }
    return 1;
  }
}
