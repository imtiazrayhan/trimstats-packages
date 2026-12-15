import { normalizeApiUrl } from './config.js';

export const CLI_VERSION = '0.7.1';
const DEFAULT_TIMEOUT_MS = 20_000;
const MAX_RESPONSE_BYTES = 4 * 1024 * 1024;

export interface ApiErrorIssue {
  path: string;
  message: string;
  code: string;
}

export class TrimStatsApiError extends Error {
  readonly status: number;
  readonly issues?: ApiErrorIssue[];
  readonly retryAfterSeconds?: number;

  constructor(
    message: string,
    status: number,
    options?: { issues?: ApiErrorIssue[]; retryAfterSeconds?: number },
  ) {
    super(message);
    this.name = 'TrimStatsApiError';
    this.status = status;
    this.issues = options?.issues;
    this.retryAfterSeconds = options?.retryAfterSeconds;
  }
}

export interface TrimStatsClientOptions {
  apiKey: string;
  apiUrl?: string;
  timeoutMs?: number;
  fetchFn?: typeof fetch;
}

function buildQuery(params: Record<string, string | number | boolean | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined) {
      sp.set(k, String(v));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

async function readBoundedText(res: Response, maxBytes: number): Promise<string> {
  if (!res.body) return '';
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let text = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new TrimStatsApiError('TrimStats API response exceeded maximum size limit.', 502);
      }
      text += decoder.decode(value, { stream: true });
    }
  }
  text += decoder.decode();
  return text;
}

export class TrimStatsClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: TrimStatsClientOptions) {
    this.apiKey = options.apiKey.trim();
    this.baseUrl = normalizeApiUrl(options.apiUrl);
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetchImpl = options.fetchFn ?? fetch;
  }

  async request<T = Record<string, unknown>>(
    path: string,
    init?: {
      method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
      query?: Record<string, string | number | boolean | undefined>;
      body?: unknown;
    },
  ): Promise<T> {
    const qs = init?.query ? buildQuery(init.query) : '';
    const headers: Record<string, string> = {
      authorization: `Bearer ${this.apiKey}`,
      accept: 'application/json',
      'user-agent': `trimstats-cli/${CLI_VERSION}`,
    };
    if (init?.body !== undefined) {
      headers['content-type'] = 'application/json';
    }

    let res: Response;
    let rawText: string;
    try {
      res = await this.fetchImpl(`${this.baseUrl}${path}${qs}`, {
        method: init?.method ?? 'GET',
        headers,
        body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
        redirect: 'error',
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      rawText = await readBoundedText(res, MAX_RESPONSE_BYTES);
    } catch (err) {
      if (err instanceof TrimStatsApiError) throw err;
      const isTimeout = err instanceof Error && err.name === 'TimeoutError';
      throw new TrimStatsApiError(
        isTimeout ? 'TrimStats API request timed out.' : 'Could not reach TrimStats API.',
        0,
      );
    }
    let parsed: unknown = null;
    if (rawText) {
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = null;
      }
    }

    if (!res.ok) {
      const errObj =
        parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
      const msg =
        typeof errObj?.error === 'string' ? errObj.error : `HTTP ${res.status}`;
      const issues = Array.isArray(errObj?.issues)
        ? (errObj.issues as ApiErrorIssue[])
        : undefined;
      const retryRaw = res.headers.get('retry-after');
      const retryAfterSeconds = retryRaw ? Number(retryRaw) : undefined;
      throw new TrimStatsApiError(msg, res.status, {
        issues,
        retryAfterSeconds: Number.isFinite(retryAfterSeconds) ? retryAfterSeconds : undefined,
      });
    }

    if (parsed === null) {
      throw new TrimStatsApiError('TrimStats API returned an invalid JSON response.', res.status);
    }

    return parsed as T;
  }

  listSites() {
    return this.request<{
      sites: Array<{
        id: string;
        name: string;
        domain: string;
        publicKey?: string;
        trackingMode: string;
        frictionEnabled: boolean;
        timezone: string;
        allowedDomains?: string[];
        createdAt: string;
      }>;
    }>('/v1/sites');
  }

  createSite(body: {
    name: string;
    domain: string;
    trackingMode?: 'cookieless' | 'first_party' | 'identified';
    frictionEnabled?: boolean;
    timezone?: string;
  }) {
    return this.request<{
      site: {
        id: string;
        name: string;
        domain: string;
        publicKey?: string;
        trackingMode: string;
        frictionEnabled: boolean;
        timezone: string;
        allowedDomains?: string[];
        createdAt: string;
      };
    }>('/v1/sites', { method: 'POST', body });
  }

  updateSite(
    siteId: string,
    body: {
      name?: string;
      trackingMode?: 'cookieless' | 'first_party' | 'identified';
      frictionEnabled?: boolean;
      timezone?: string;
      allowedDomains?: string[];
    },
  ) {
    return this.request<{
      site: {
        id: string;
        name: string;
        domain: string;
        publicKey?: string;
        trackingMode: string;
        frictionEnabled: boolean;
        timezone: string;
        allowedDomains?: string[];
        createdAt: string;
      };
    }>(`/v1/sites/${encodeURIComponent(siteId)}`, { method: 'PATCH', body });
  }

  getStatusPage(siteId: string) {
    return this.request<{
      slug: string | null;
      suggestedSlug: string;
      config: {
        enabled: boolean;
        title: string | null;
        description: string | null;
        showUrls: boolean;
        monitorIds: string[] | null;
        brandName: string | null;
        accentColor: string | null;
        hasLogo: boolean;
        hideTrimStatsBadge: boolean;
      };
      whiteLabelAllowed: boolean;
    }>(`/v1/sites/${encodeURIComponent(siteId)}/status-page`);
  }

  updateStatusPage(
    siteId: string,
    body: {
      enabled?: boolean;
      slug?: string | null;
      title?: string | null;
      description?: string | null;
      showUrls?: boolean;
      monitorIds?: string[] | null;
      brandName?: string | null;
      accentColor?: string | null;
      hideTrimStatsBadge?: boolean;
    },
  ) {
    return this.request<{
      slug: string | null;
      suggestedSlug: string;
      config: {
        enabled: boolean;
        title: string | null;
        description: string | null;
        showUrls: boolean;
        monitorIds: string[] | null;
        brandName: string | null;
        accentColor: string | null;
        hasLogo: boolean;
        hideTrimStatsBadge: boolean;
      };
      whiteLabelAllowed: boolean;
    }>(`/v1/sites/${encodeURIComponent(siteId)}/status-page`, { method: 'PATCH', body });
  }

  getOverview(
    siteId: string,
    query?: Record<string, string | number | boolean | undefined>,
  ) {
    return this.request(`/v1/sites/${encodeURIComponent(siteId)}/overview`, { query });
  }

  getLive(siteId: string) {
    return this.request<{ liveVisitors: number }>(
      `/v1/sites/${encodeURIComponent(siteId)}/live`,
    );
  }

  verifyInstall(siteId: string) {
    return this.request<{ verified: boolean; events24h: number; lastEventAt: string | null }>(
      `/v1/sites/${encodeURIComponent(siteId)}/verify`,
    );
  }

  getInsights(siteId: string, includeDetails?: boolean) {
    return this.request(`/v1/sites/${encodeURIComponent(siteId)}/insights`, {
      query: { includeDetails },
    });
  }

  getRevenue(
    siteId: string,
    query?: { from?: string; to?: string; attribution?: string },
  ) {
    return this.request(`/v1/sites/${encodeURIComponent(siteId)}/revenue`, { query });
  }

  getFriction(siteId: string, query?: { from?: string; to?: string }) {
    return this.request(`/v1/sites/${encodeURIComponent(siteId)}/friction`, { query });
  }

  getWebVitals(
    siteId: string,
    query?: {
      from?: string;
      to?: string;
      device?: string;
      pathname?: string;
      browser?: string;
      country?: string;
      compact?: boolean;
      limit?: number;
    },
  ) {
    return this.request(`/v1/sites/${encodeURIComponent(siteId)}/vitals`, { query });
  }

  getJsErrors(
    siteId: string,
    query?: {
      from?: string;
      to?: string;
      pathname?: string;
      browser?: string;
      device?: string;
      fingerprint?: string;
      compact?: boolean;
      limit?: number;
    },
  ) {
    return this.request(`/v1/sites/${encodeURIComponent(siteId)}/errors`, { query });
  }

  updateJsErrorStatus(siteId: string, fingerprint: string, status: 'open' | 'resolved' | 'ignored') {
    return this.request<{ ok: boolean; fingerprint: string; status: string }>(
      `/v1/sites/${encodeURIComponent(siteId)}/errors/${encodeURIComponent(fingerprint)}`,
      { method: 'PATCH', body: { status } },
    );
  }

  getUptime(
    siteId: string,
    query?: {
      from?: string;
      to?: string;
      monitorId?: string;
    },
  ) {
    return this.request(`/v1/sites/${encodeURIComponent(siteId)}/uptime`, { query });
  }

  createUptimeMonitor(
    siteId: string,
    body: {
      name: string;
      url: string;
      method?: 'HEAD' | 'GET';
      intervalSeconds?: 60 | 300;
      timeoutMs?: number;
      expectedStatus?: number | null;
      keyword?: string | null;
      enabled?: boolean;
    },
  ) {
    return this.request<{ monitor: Record<string, unknown> }>(
      `/v1/sites/${encodeURIComponent(siteId)}/uptime/monitors`,
      { method: 'POST', body },
    );
  }

  updateUptimeMonitor(
    siteId: string,
    monitorId: string,
    body: {
      name?: string;
      url?: string;
      method?: 'HEAD' | 'GET';
      intervalSeconds?: 60 | 300;
      timeoutMs?: number;
      expectedStatus?: number | null;
      keyword?: string | null;
      enabled?: boolean;
    },
  ) {
    return this.request<{ monitor: Record<string, unknown> }>(
      `/v1/sites/${encodeURIComponent(siteId)}/uptime/monitors/${encodeURIComponent(monitorId)}`,
      { method: 'PATCH', body },
    );
  }

  deleteUptimeMonitor(siteId: string, monitorId: string) {
    return this.request<{ deleted: boolean }>(
      `/v1/sites/${encodeURIComponent(siteId)}/uptime/monitors/${encodeURIComponent(monitorId)}`,
      { method: 'DELETE' },
    );
  }

  checkUptimeMonitor(siteId: string, monitorId: string) {
    return this.request<{
      monitor: Record<string, unknown>;
      check: {
        checkedAt: string;
        status: string;
        statusCode: number;
        responseTimeMs: number;
        tlsDaysRemaining: number | null;
        errorCode: string;
        errorDetail: string | null;
      };
    }>(
      `/v1/sites/${encodeURIComponent(siteId)}/uptime/monitors/${encodeURIComponent(monitorId)}/check`,
      { method: 'POST' },
    );
  }

  getSearchConsole(
    siteId: string,
    query?: {
      from?: string;
      to?: string;
      search?: string;
      compact?: boolean;
      limit?: number;
    },
  ) {
    return this.request(`/v1/sites/${encodeURIComponent(siteId)}/search-console`, { query });
  }

  getAiCrawlers(
    siteId: string,
    query?: {
      from?: string;
      to?: string;
      category?: string;
      crawler?: string;
      pathname?: string;
      compact?: boolean;
      limit?: number;
    },
  ) {
    return this.request(`/v1/sites/${encodeURIComponent(siteId)}/ai-crawlers`, { query });
  }

  getAiReferrals(
    siteId: string,
    query?: {
      from?: string;
      to?: string;
      provider?: string;
      pathname?: string;
      compact?: boolean;
      limit?: number;
    },
  ) {
    return this.request(`/v1/sites/${encodeURIComponent(siteId)}/ai-referrals`, { query });
  }

  getBrowserAgents(
    siteId: string,
    query?: {
      from?: string;
      to?: string;
      verdict?: string;
      agentId?: string;
      pathname?: string;
      compact?: boolean;
      limit?: number;
    },
  ) {
    return this.request(`/v1/sites/${encodeURIComponent(siteId)}/browser-agents`, { query });
  }

  listGoals(siteId: string) {
    return this.request<{ goals: Array<Record<string, unknown>> }>(
      `/v1/sites/${encodeURIComponent(siteId)}/goals`,
    );
  }

  createGoal(
    siteId: string,
    body: { name: string; type: 'pageview' | 'event'; matchRule: string; defaultValueCents?: number },
  ) {
    return this.request(`/v1/sites/${encodeURIComponent(siteId)}/goals`, {
      method: 'POST',
      body,
    });
  }

  deleteGoal(siteId: string, goalId: string) {
    return this.request(
      `/v1/sites/${encodeURIComponent(siteId)}/goals/${encodeURIComponent(goalId)}`,
      { method: 'DELETE' },
    );
  }

  listFunnels(siteId: string) {
    return this.request<{ funnels: Array<Record<string, unknown>> }>(
      `/v1/sites/${encodeURIComponent(siteId)}/funnels`,
    );
  }

  createFunnel(
    siteId: string,
    body: { name: string; steps: Array<{ label: string; type: 'pageview' | 'event'; matchRule: string }> },
  ) {
    return this.request(`/v1/sites/${encodeURIComponent(siteId)}/funnels`, {
      method: 'POST',
      body,
    });
  }

  deleteFunnel(siteId: string, funnelId: string) {
    return this.request(
      `/v1/sites/${encodeURIComponent(siteId)}/funnels/${encodeURIComponent(funnelId)}`,
      { method: 'DELETE' },
    );
  }

  listSegments(siteId: string) {
    return this.request<{ segments: Array<Record<string, unknown>> }>(
      `/v1/sites/${encodeURIComponent(siteId)}/segments`,
    );
  }

  createSegment(
    siteId: string,
    body: { name: string; description?: string | null; filters: Record<string, string> },
  ) {
    return this.request(`/v1/sites/${encodeURIComponent(siteId)}/segments`, {
      method: 'POST',
      body,
    });
  }

  deleteSegment(siteId: string, segmentId: string) {
    return this.request(
      `/v1/sites/${encodeURIComponent(siteId)}/segments/${encodeURIComponent(segmentId)}`,
      { method: 'DELETE' },
    );
  }

  listAnnotations(siteId: string, query?: { from?: string; to?: string; limit?: number }) {
    return this.request<{ annotations: Array<Record<string, unknown>> }>(
      `/v1/sites/${encodeURIComponent(siteId)}/annotations`,
      { query },
    );
  }

  createAnnotation(
    siteId: string,
    body: { date: string; title: string; description?: string | null; category?: string },
  ) {
    return this.request(`/v1/sites/${encodeURIComponent(siteId)}/annotations`, {
      method: 'POST',
      body,
    });
  }

  deleteAnnotation(siteId: string, annotationId: string) {
    return this.request(
      `/v1/sites/${encodeURIComponent(siteId)}/annotations/${encodeURIComponent(annotationId)}`,
      { method: 'DELETE' },
    );
  }

  listAlerts(siteId: string) {
    return this.request<{ alerts: Array<Record<string, unknown>> }>(
      `/v1/sites/${encodeURIComponent(siteId)}/alerts`,
    );
  }

  createAlert(
    siteId: string,
    body: {
      channel?: 'email' | 'slack' | 'discord' | 'webhook';
      email?: string;
      webhookUrl?: string;
      label?: string;
      enabledTypes: string[];
      digestFrequency?: 'none' | 'weekly' | 'monthly';
    },
  ) {
    return this.request<{ alert: Record<string, unknown>; signingSecret?: string }>(
      `/v1/sites/${encodeURIComponent(siteId)}/alerts`,
      { method: 'POST', body },
    );
  }

  updateAlert(
    siteId: string,
    alertId: string,
    body: {
      enabled?: boolean;
      enabledTypes?: string[];
      digestFrequency?: 'none' | 'weekly' | 'monthly';
      label?: string;
    },
  ) {
    return this.request<{ alert: Record<string, unknown> }>(
      `/v1/sites/${encodeURIComponent(siteId)}/alerts/${encodeURIComponent(alertId)}`,
      { method: 'PATCH', body },
    );
  }

  deleteAlert(siteId: string, alertId: string) {
    return this.request<{ deleted: boolean }>(
      `/v1/sites/${encodeURIComponent(siteId)}/alerts/${encodeURIComponent(alertId)}`,
      { method: 'DELETE' },
    );
  }

  listFixes(
    siteId: string,
    query?: { status?: string; sourceType?: string; pathname?: string; limit?: number },
  ) {
    return this.request<{
      tickets: Array<Record<string, unknown>>;
      stats: Record<string, unknown>;
      planLimits: Record<string, unknown>;
    }>(`/v1/sites/${encodeURIComponent(siteId)}/fixes`, { query });
  }

  claimFix(siteId: string, fixId: string, body?: { claimedBy?: string; force?: boolean }) {
    return this.request<{
      ticket: Record<string, unknown>;
      agentPrompt: string;
      verificationCriteria: string;
    }>(`/v1/sites/${encodeURIComponent(siteId)}/fixes/${encodeURIComponent(fixId)}/claim`, {
      method: 'POST',
      body: body ?? {},
    });
  }

  completeFix(
    siteId: string,
    fixId: string,
    body?: { commitSha?: string; prUrl?: string; fixSummary?: string; shippedAt?: string },
  ) {
    return this.request<{
      ticket: Record<string, unknown>;
      annotationCreated: boolean;
      immediateCheck: Record<string, unknown> | null;
    }>(`/v1/sites/${encodeURIComponent(siteId)}/fixes/${encodeURIComponent(fixId)}/complete`, {
      method: 'POST',
      body: body ?? {},
    });
  }

  patchFix(
    siteId: string,
    fixId: string,
    action: 'dismiss' | 'reopen' | 'release_claim' | 'verify_now',
  ) {
    return this.request<{ ticket: Record<string, unknown> }>(
      `/v1/sites/${encodeURIComponent(siteId)}/fixes/${encodeURIComponent(fixId)}`,
      {
        method: 'PATCH',
        body: { action },
      },
    );
  }
}
