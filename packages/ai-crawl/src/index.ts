import { classifyAiCrawler, isAiCrawler, type ClassifiedAiCrawler, type CrawlerCategory } from './classify.js';

export { classifyAiCrawler, isAiCrawler, type ClassifiedAiCrawler, type CrawlerCategory };

export const DEFAULT_COLLECTOR_ENDPOINT = 'https://collect.trimstats.com/v1/crawlers';
const DEFAULT_TIMEOUT_MS = 3_000;

// Skips binary/static assets while keeping discovery files like robots.txt, llms.txt, and sitemaps.
const STATIC_ASSET_RE =
  /\.(?:css|js|mjs|cjs|map|png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|otf|eot|mp4|mp3|webm|ogg|wav|pdf|zip|gz)$/i;

export type HeadersInput =
  | Headers
  | Record<string, string | string[] | undefined>;

export interface RequestLike {
  url?: string;
  originalUrl?: string;
  method?: string;
  headers: HeadersInput;
  nextUrl?: { href?: string; pathname?: string };
  cf?: { country?: string };
  ip?: string;
  socket?: { remoteAddress?: string };
}

export interface WaitUntilContext {
  waitUntil: (promise: Promise<unknown>) => void;
}

export interface TrackAiCrawlerOptions {
  /** TrimStats site public key (pk_...). */
  siteKey: string;
  /** Optional TrimStats API key (ts_live_...) sent as Authorization: Bearer to authenticate transient IP verification. */
  apiKey?: string;
  /** Collector endpoint URL. Defaults to https://collect.trimstats.com/v1/crawlers. */
  endpoint?: string;
  /** HTTP response status code (defaults to 200). */
  statusCode?: number;
  /** Optional 2-letter ISO country code. Auto-detected from edge headers if omitted. */
  country?: string;
  /** Optional explicit crawler IP for transient in-memory CIDR verification (never persisted). */
  clientIp?: string;
  /**
   * Trust reverse-proxy IP and host headers (CF-Connecting-IP, X-Forwarded-For, X-Real-IP, etc.).
   * Keep false unless deployed behind a trusted edge/proxy that overwrites these headers on ingress.
   * Defaults to false (uses platform-verified request.cf, Vercel runtime, or socket remoteAddress).
   */
  trustProxyHeaders?: boolean;
  /** Disable forwarding transient crawler IP and RFC 9421 headers for verification. */
  disableVerificationForwarding?: boolean;
  /** Disable reporting for real-time AI answer fetches (ChatGPT-User, Claude-User, etc.). */
  disableAiAnswers?: boolean;
  /** Disable reporting for AI search indexing crawlers (OAI-SearchBot, PerplexityBot, etc.). */
  disableIndexing?: boolean;
  /** Disable reporting for model training crawlers (GPTBot, ClaudeBot, Google-Extended, etc.). */
  disableTraining?: boolean;
  /** Skip common static assets (.js, .css, images, fonts). Defaults to true. */
  ignoreStaticAssets?: boolean;
  /** Only track GET and HEAD requests. Defaults to true. */
  onlyGetAndHead?: boolean;
  /** Background fetch timeout in milliseconds. Defaults to 3000. */
  timeoutMs?: number;
  /** Optional custom fetch implementation (useful for testing or custom runtimes). */
  fetch?: typeof globalThis.fetch;
  /** Optional error callback; errors are swallowed by default so requests are never blocked. */
  onError?: (error: unknown) => void;
}

export interface ReportAiCrawlerHitParams extends TrackAiCrawlerOptions {
  /** Full page URL or pathname (e.g. https://example.com/pricing or /pricing). */
  url: string;
  /** Incoming request User-Agent header. */
  userAgent: string;
  /** Optional ISO timestamp. */
  timestamp?: string;
  /** Optional HTTP request method (for RFC 9421 @method verification). */
  method?: string;
  /** Optional RFC 9421 Signature header. */
  signature?: string;
  /** Optional RFC 9421 Signature-Input header. */
  signatureInput?: string;
  /** Optional RFC 9421 Signature-Agent header. */
  signatureAgent?: string;
}

export interface NodeResponseLike {
  statusCode?: number;
  on?: (event: string, listener: () => void) => void;
}

function coerceHeaderValue(value: unknown): string {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return typeof value[0] === 'string' ? value[0] : '';
  return '';
}

function getHeader(headers: HeadersInput | undefined, name: string): string {
  if (!headers) return '';
  if (typeof (headers as Headers).get === 'function') {
    return (headers as Headers).get(name) ?? '';
  }
  const record = headers as Record<string, string | string[] | undefined>;
  const direct = record[name];
  if (direct !== undefined) return coerceHeaderValue(direct);
  const lower = name.toLowerCase();
  if (lower !== name) {
    const lowerVal = record[lower];
    if (lowerVal !== undefined) return coerceHeaderValue(lowerVal);
  }
  // Zero-allocation scan: skip Object.entries() and compare key lengths before lowercasing.
  const targetLen = lower.length;
  for (const k in record) {
    if (
      k.length === targetLen &&
      Object.prototype.hasOwnProperty.call(record, k) &&
      k.toLowerCase() === lower
    ) {
      return coerceHeaderValue(record[k]);
    }
  }
  return '';
}

function isVercelRuntime(): boolean {
  try {
    const g = globalThis as { process?: { env?: Record<string, string | undefined> } };
    return g.process?.env?.VERCEL === '1';
  } catch {
    return false;
  }
}

function isPrivateOrLoopbackIp(raw: string): boolean {
  const ip = raw.trim().toLowerCase().replace(/^::ffff:/, '');
  if (!ip) return true;
  if (ip === '::1' || ip === '::' || ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80:')) {
    return ip.includes(':');
  }
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip);
  if (!m) return false;
  const a = Number(m[1]);
  const b = Number(m[2]);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168)
  );
}

function extractRightmostPublicForwardedIp(raw: string): string {
  const parts = raw
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  for (let i = parts.length - 1; i >= 0; i--) {
    if (!isPrivateOrLoopbackIp(parts[i]!)) {
      return parts[i]!;
    }
  }
  return parts[0] ?? '';
}

const SAFE_HOST_HEADER_RE = /^[a-z0-9._:\[\]-]{1,253}$/i;

function sanitizeForwardedHost(raw: string): string {
  if (!raw || /[\r\n\s]/.test(raw)) return '';
  const first = raw.split(',')[0]?.trim() ?? '';
  if (!first || !SAFE_HOST_HEADER_RE.test(first)) return '';
  return first;
}

function sanitizeForwardedProto(raw: string): 'http' | 'https' | '' {
  if (!raw || /[\r\n\s]/.test(raw)) return '';
  const first = (raw.split(',')[0]?.trim() ?? '').toLowerCase();
  if (first === 'http' || first === 'https') return first;
  return '';
}

function extractRequestUrl(request: RequestLike, trustProxyHeaders = false): string {
  if (request.nextUrl?.href) return request.nextUrl.href;
  const raw = request.originalUrl || request.url || '/';
  if (/^https?:\/\//i.test(raw)) return raw;
  const trustForwarded = trustProxyHeaders || Boolean(request.cf) || isVercelRuntime();
  const host =
    (trustForwarded ? sanitizeForwardedHost(getHeader(request.headers, 'x-forwarded-host')) : '') ||
    sanitizeForwardedHost(getHeader(request.headers, 'host'));
  if (host) {
    const proto =
      (trustForwarded
        ? sanitizeForwardedProto(getHeader(request.headers, 'x-forwarded-proto'))
        : '') || 'https';
    const pathPart = raw.startsWith('/') ? raw : `/${raw}`;
    return `${proto}://${host}${pathPart}`;
  }
  return raw;
}

function extractPathname(rawUrl: string): string {
  try {
    return new URL(rawUrl, 'https://placeholder.local').pathname || '/';
  } catch {
    const qIdx = rawUrl.indexOf('?');
    return qIdx >= 0 ? rawUrl.slice(0, qIdx) : rawUrl;
  }
}

/** Strips query parameters and hash fragments so tokens/PII in crawled URLs never leave the host. */
function stripUrlQueryAndHash(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '/';
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      return `${parsed.origin}${parsed.pathname}`;
    } catch {
      // Fall through to index-based strip.
    }
  }
  const cut = trimmed.search(/[?#]/);
  return (cut >= 0 ? trimmed.slice(0, cut) : trimmed) || '/';
}

function safeOnError(onError: ((error: unknown) => void) | undefined, err: unknown): void {
  if (!onError) return;
  try {
    onError(err);
  } catch {
    // Never let a user-supplied error callback throw into request handling.
  }
}

function extractCountry(request: RequestLike, explicit?: string): string {
  const candidate =
    explicit ||
    request.cf?.country ||
    getHeader(request.headers, 'cf-ipcountry') ||
    getHeader(request.headers, 'x-vercel-ip-country') ||
    getHeader(request.headers, 'cloudfront-viewer-country');
  const clean = candidate.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(clean) ? clean : '';
}

function extractClientIp(
  request: RequestLike,
  explicit?: string,
  trustProxyHeaders = false,
): string {
  if (explicit) {
    return (explicit.split(',')[0]?.trim() ?? '').slice(0, 64);
  }

  // Platform-verified sources are always safe to read.
  if (request.cf) {
    const cfIp = getHeader(request.headers, 'cf-connecting-ip').trim();
    if (cfIp) return cfIp.slice(0, 64);
  }
  if (isVercelRuntime()) {
    const vercelIp = getHeader(request.headers, 'x-vercel-forwarded-for');
    if (vercelIp) return (vercelIp.split(',')[0]?.trim() ?? '').slice(0, 64);
  }

  if (trustProxyHeaders) {
    const singleProxyIp =
      getHeader(request.headers, 'cf-connecting-ip') ||
      getHeader(request.headers, 'x-vercel-forwarded-for') ||
      getHeader(request.headers, 'true-client-ip') ||
      getHeader(request.headers, 'x-real-ip');
    if (singleProxyIp) {
      return (singleProxyIp.split(',')[0]?.trim() ?? '').slice(0, 64);
    }
    const xff = getHeader(request.headers, 'x-forwarded-for');
    if (xff) {
      return extractRightmostPublicForwardedIp(xff).slice(0, 64);
    }
  }

  const direct = request.ip || request.socket?.remoteAddress || '';
  return (direct.split(',')[0]?.trim() ?? '').slice(0, 64);
}

/**
 * Returns true when an incoming request carries RFC 9421 Web Bot Auth headers.
 * Agents like Meta Muse and signed ChatGPT browsing sessions may send a standard
 * browser User-Agent and identify solely via Web Bot Auth headers.
 */
export function hasWebBotAuthHeaders(headers: HeadersInput | undefined): boolean {
  if (!headers) return false;
  // Short-circuit on missing `signature` before inspecting `signature-input` or `signature-agent`.
  const sig = getHeader(headers, 'signature').trim();
  if (!sig) return false;
  const sigInput = getHeader(headers, 'signature-input').trim();
  if (!sigInput) return false;
  if (/tag\s*=\s*"web-bot-auth"/i.test(sigInput)) return true;
  return Boolean(getHeader(headers, 'signature-agent').trim());
}

function isCategoryDisabled(category: CrawlerCategory, options: TrackAiCrawlerOptions): boolean {
  if (category === 'ai_answers' && options.disableAiAnswers) return true;
  if (category === 'indexing' && options.disableIndexing) return true;
  if (category === 'training' && options.disableTraining) return true;
  return false;
}

function isWaitUntilContext(value: unknown): value is WaitUntilContext {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as WaitUntilContext).waitUntil === 'function'
  );
}

/**
 * Sends a single classified AI crawler or Web Bot Auth signed agent hit to TrimStats.
 * Returns false immediately (with zero network traffic) if neither User-Agent nor
 * Web Bot Auth headers indicate an AI crawler/agent.
 */
export async function reportAiCrawlerHit(params: ReportAiCrawlerHitParams): Promise<boolean> {
  if (!params.siteKey) return false;

  const classified = classifyAiCrawler(params.userAgent);
  const hasSignedHeaders = Boolean(params.signature?.trim() && params.signatureInput?.trim());
  if (!classified && !hasSignedHeaders) return false;
  if (classified && isCategoryDisabled(classified.category, params)) return false;

  const ignoreStaticAssets = params.ignoreStaticAssets ?? true;
  if (ignoreStaticAssets) {
    const pathname = extractPathname(params.url);
    if (STATIC_ASSET_RE.test(pathname)) return false;
  }

  const fetchImpl = params.fetch ?? globalThis.fetch;
  if (typeof fetchImpl !== 'function') return false;

  const endpoint = params.endpoint || DEFAULT_COLLECTOR_ENDPOINT;
  const timeoutMs = params.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const sanitizedUrl = stripUrlQueryAndHash(params.url);
  const payload: Record<string, unknown> = {
    s: params.siteKey,
    u: sanitizedUrl,
    ua: params.userAgent,
    st: params.statusCode ?? 200,
  };
  if (params.country && /^[A-Z]{2}$/i.test(params.country)) {
    payload.c = params.country.toUpperCase();
  }
  if (params.timestamp) {
    payload.ts = params.timestamp;
  }
  if (!params.disableVerificationForwarding) {
    const ip = params.clientIp?.trim();
    if (ip) payload.ip = ip.slice(0, 64);
    if (hasSignedHeaders) {
      payload.sig = params.signature!.trim().slice(0, 1024);
      payload.sigi = params.signatureInput!.trim().slice(0, 1024);
      const siga = params.signatureAgent?.trim();
      if (siga) payload.siga = siga.slice(0, 512);
      const method = params.method?.trim().toUpperCase();
      if (method) payload.m = method.slice(0, 16);
    }
  }

  let controller: AbortController | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    if (timeoutMs > 0 && typeof AbortController !== 'undefined') {
      controller = new AbortController();
      timer = setTimeout(() => controller?.abort(), timeoutMs);
      (timer as { unref?: () => void }).unref?.();
    }

    const headers: Record<string, string> = { 'content-type': 'application/json' };
    const apiKey = params.apiKey?.trim();
    if (apiKey) {
      headers.authorization = `Bearer ${apiKey}`;
    }

    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      ...(controller ? { signal: controller.signal } : {}),
    });

    await res.body?.cancel().catch(() => {});
    return res.ok;
  } catch (err) {
    safeOnError(params.onError, err);
    return false;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/**
 * Inspects an incoming Web Request or Node HTTP request and asynchronously reports
 * recognized AI crawlers to TrimStats. Never blocks or throws into the request lifecycle.
 *
 * Call without `await` inside Next.js middleware/proxy.ts or Cloudflare Workers:
 *   trackAiCrawler(request, event, { siteKey: 'pk_...' });
 */
export function trackAiCrawler(
  request: RequestLike,
  context: WaitUntilContext,
  options: TrackAiCrawlerOptions,
): boolean;
export function trackAiCrawler(
  request: RequestLike,
  options: TrackAiCrawlerOptions,
): boolean;
export function trackAiCrawler(
  request: RequestLike,
  contextOrOptions: WaitUntilContext | TrackAiCrawlerOptions,
  maybeOptions?: TrackAiCrawlerOptions,
): boolean {
  const hasContext = isWaitUntilContext(contextOrOptions);
  const ctx = hasContext ? contextOrOptions : undefined;
  const options = hasContext ? maybeOptions : contextOrOptions;

  if (!options || !options.siteKey || !request) return false;

  try {
    const onlyGetAndHead = options.onlyGetAndHead ?? true;
    const method = (request.method || 'GET').toUpperCase();
    if (onlyGetAndHead && method !== 'GET' && method !== 'HEAD') {
      return false;
    }

    const userAgent = getHeader(request.headers, 'user-agent');
    const webBotAuth = !options.disableVerificationForwarding && hasWebBotAuthHeaders(request.headers);
    const classified = userAgent ? classifyAiCrawler(userAgent) : null;
    if (!classified && !webBotAuth) return false;
    if (classified && isCategoryDisabled(classified.category, options)) return false;

    const trustProxyHeaders = options.trustProxyHeaders === true;
    const url = extractRequestUrl(request, trustProxyHeaders);
    const ignoreStaticAssets = options.ignoreStaticAssets ?? true;
    if (ignoreStaticAssets && STATIC_ASSET_RE.test(extractPathname(url))) {
      return false;
    }

    const country = extractCountry(request, options.country);
    const clientIp = options.disableVerificationForwarding
      ? ''
      : extractClientIp(request, options.clientIp, trustProxyHeaders);
    const signature = webBotAuth ? getHeader(request.headers, 'signature').trim() : '';
    const signatureInput = webBotAuth ? getHeader(request.headers, 'signature-input').trim() : '';
    const signatureAgent = webBotAuth ? getHeader(request.headers, 'signature-agent').trim() : '';

    const task = reportAiCrawlerHit({
      ...options,
      url,
      userAgent,
      country,
      clientIp: clientIp || undefined,
      method: webBotAuth ? method : undefined,
      signature: signature || undefined,
      signatureInput: signatureInput || undefined,
      signatureAgent: signatureAgent || undefined,
    });

    if (ctx) {
      try {
        ctx.waitUntil(task);
      } catch (err) {
        safeOnError(options.onError, err);
      }
    } else {
      void task;
    }

    return true;
  } catch (err) {
    safeOnError(options.onError, err);
    return false;
  }
}

/** Alias matching common edge middleware naming conventions. */
export const trackAICrawlerRequest = trackAiCrawler;

/**
 * Express / Connect / Node HTTP middleware that reports AI crawlers after the response finishes,
 * capturing the actual HTTP status code without delaying the response.
 */
export function createAiCrawlerMiddleware(options: TrackAiCrawlerOptions) {
  return function trimstatsAiCrawlerMiddleware(
    req: RequestLike,
    res: NodeResponseLike,
    next: () => void,
  ): void {
    try {
      const method = (req?.method || 'GET').toUpperCase();
      const onlyGetAndHead = options.onlyGetAndHead ?? true;
      const userAgent = getHeader(req?.headers, 'user-agent');
      const webBotAuth = !options.disableVerificationForwarding && hasWebBotAuthHeaders(req?.headers);

      if (
        options.siteKey &&
        (!onlyGetAndHead || method === 'GET' || method === 'HEAD') &&
        ((userAgent && classifyAiCrawler(userAgent)) || webBotAuth)
      ) {
        if (typeof res?.on === 'function') {
          res.on('finish', () => {
            try {
              trackAiCrawler(req, {
                ...options,
                statusCode: res.statusCode ?? options.statusCode ?? 200,
              });
            } catch (err) {
              safeOnError(options.onError, err);
            }
          });
        } else {
          trackAiCrawler(req, options);
        }
      }
    } catch (err) {
      safeOnError(options.onError, err);
    }

    next();
  };
}
