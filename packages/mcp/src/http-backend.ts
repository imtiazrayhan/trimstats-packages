import { McpToolError, type TrimStatsMcpBackend } from './protocol.js';
import type {
  AiCrawlersToolInput,
  AiReferralsToolInput,
  AnnotationsToolInput,
  BrowserAgentsToolInput,
  CheckUptimeMonitorToolInput,
  ClaimFixTicketToolInput,
  CohortsToolInput,
  CompleteFixTicketToolInput,
  CreateAlertToolInput,
  CreateAnnotationToolInput,
  CreateFunnelToolInput,
  CreateGoalToolInput,
  CreateSegmentToolInput,
  CreateSiteToolInput,
  CreateUptimeMonitorToolInput,
  DeleteAlertToolInput,
  DeleteAnnotationToolInput,
  DeleteFunnelToolInput,
  DeleteGoalToolInput,
  DeleteSegmentToolInput,
  DeleteUptimeMonitorToolInput,
  EvaluateFunnelToolInput,
  EventPropertiesToolInput,
  FrictionToolInput,
  InsightsToolInput,
  JsErrorsToolInput,
  ListFixQueueToolInput,
  OverviewToolInput,
  RevenueToolInput,
  UpdateAlertToolInput,
  UpdateJsErrorStatusToolInput,
  UpdateSiteSettingsToolInput,
  UpdateStatusPageToolInput,
  UpdateUptimeMonitorToolInput,
  UptimeStatusToolInput,
  WebVitalsToolInput,
} from './tools.js';

export const DEFAULT_TRIMSTATS_API_URL = 'https://collect.trimstats.com';

const API_KEY_RE = /^ts_live_[A-Za-z0-9_-]{32,64}$/;
const DEFAULT_TIMEOUT_MS = 20_000;
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024; // 2 MB cap

export function validateApiKeyFormat(rawKey: string | undefined): string {
  const key = rawKey?.trim() ?? '';
  if (!API_KEY_RE.test(key)) {
    throw new Error(
      'Invalid or missing TRIMSTATS_API_KEY. Create a ts_live_ key in TrimStats Workspace -> API keys.',
    );
  }
  return key;
}

export function validateApiBaseUrl(rawUrl: string | undefined): string {
  const trimmed = (rawUrl?.trim() || DEFAULT_TRIMSTATS_API_URL).replace(/\/+$/, '');
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Invalid TRIMSTATS_API_URL: must be a valid URL.');
  }

  if (parsed.username || parsed.password) {
    throw new Error('TRIMSTATS_API_URL must not include embedded credentials.');
  }

  const host = parsed.hostname.toLowerCase();
  const isLoopback = host === '127.0.0.1' || host === 'localhost' || host === '::1' || host === '[::1]';
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLoopback)) {
    throw new Error('TRIMSTATS_API_URL must use HTTPS (HTTP is allowed only for localhost).');
  }

  return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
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

export interface HttpBackendOptions {
  apiKey: string;
  apiBaseUrl?: string;
  timeoutMs?: number;
  fetchFn?: typeof fetch;
}

export function createTrimStatsHttpBackend(options: HttpBackendOptions): TrimStatsMcpBackend {
  const apiKey = validateApiKeyFormat(options.apiKey);
  const baseUrl = validateApiBaseUrl(options.apiBaseUrl);
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const fetchImpl = options.fetchFn ?? fetch;

  async function requestJson(
    path: string,
    init?: { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown },
  ): Promise<unknown> {
    const headers: Record<string, string> = {
      authorization: `Bearer ${apiKey}`,
      accept: 'application/json',
      'user-agent': 'trimstats-mcp/0.9.1',
    };
    if (init?.body !== undefined) {
      headers['content-type'] = 'application/json';
    }

    let res: Response;
    let rawText: string;
    try {
      res = await fetchImpl(`${baseUrl}${path}`, {
        method: init?.method ?? 'GET',
        headers,
        body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
        redirect: 'error', // Never forward Bearer token across HTTP redirects.
        signal: AbortSignal.timeout(timeoutMs),
      });
      rawText = await readBoundedText(res, MAX_RESPONSE_BYTES);
    } catch (err) {
      if (err instanceof McpToolError) throw err;
      const isTimeout = err instanceof Error && err.name === 'TimeoutError';
      throw new McpToolError(
        isTimeout
          ? 'TrimStats API request timed out.'
          : 'Could not reach the TrimStats API endpoint.',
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
      const apiErr =
        parsed && typeof parsed === 'object' && typeof (parsed as { error?: unknown }).error === 'string'
          ? (parsed as { error: string }).error
          : `HTTP ${res.status}`;
      if (res.status === 429) {
        const retryAfter = res.headers.get('retry-after');
        throw new McpToolError(
          retryAfter
            ? `TrimStats API rate limit reached. Retry after ${retryAfter}s.`
            : 'TrimStats API rate limit reached. Try again shortly.',
        );
      }
      throw new McpToolError(`TrimStats API error (${res.status}): ${apiErr}`);
    }

    if (parsed === null) {
      throw new McpToolError('TrimStats API returned an invalid JSON response.');
    }
    return parsed;
  }

  return {
    listSites: () => requestJson('/v1/sites'),

    getSiteOverview: (input: OverviewToolInput) => {
      const { siteId, ...rest } = input;
      return requestJson(`/v1/sites/${encodeURIComponent(siteId)}/overview${buildQuery(rest)}`);
    },

    getLiveVisitors: (siteId: string) =>
      requestJson(`/v1/sites/${encodeURIComponent(siteId)}/live`),

    getEventProperties: (input: EventPropertiesToolInput) => {
      const { siteId, ...rest } = input;
      return requestJson(
        `/v1/sites/${encodeURIComponent(siteId)}/events/properties${buildQuery(rest)}`,
      );
    },

    getRevenueReport: (input: RevenueToolInput) => {
      const { siteId, ...rest } = input;
      return requestJson(`/v1/sites/${encodeURIComponent(siteId)}/revenue${buildQuery(rest)}`);
    },

    getAnomalyInsights: (input: InsightsToolInput) => {
      const { siteId, includeDetails } = input;
      return requestJson(
        `/v1/sites/${encodeURIComponent(siteId)}/insights${buildQuery({ includeDetails })}`,
      );
    },

    getUiFriction: (input: FrictionToolInput) => {
      const { siteId, from, to } = input;
      return requestJson(
        `/v1/sites/${encodeURIComponent(siteId)}/friction${buildQuery({ from, to })}`,
      );
    },

    getWebVitals: (input: WebVitalsToolInput) => {
      const { siteId, ...rest } = input;
      return requestJson(`/v1/sites/${encodeURIComponent(siteId)}/vitals${buildQuery(rest)}`);
    },

    getJsErrors: (input: JsErrorsToolInput) => {
      const { siteId, ...rest } = input;
      return requestJson(`/v1/sites/${encodeURIComponent(siteId)}/errors${buildQuery(rest)}`);
    },

    getUptimeStatus: (input: UptimeStatusToolInput) => {
      const { siteId, ...rest } = input;
      return requestJson(`/v1/sites/${encodeURIComponent(siteId)}/uptime${buildQuery(rest)}`);
    },

    listFunnels: (siteId: string) =>
      requestJson(`/v1/sites/${encodeURIComponent(siteId)}/funnels`),

    evaluateFunnel: (input: EvaluateFunnelToolInput) => {
      const {
        siteId,
        funnelId,
        steps,
        from,
        to,
        windowSeconds,
        excludeAgents,
        breakdownBy,
        ...segmentFilters
      } = input;
      if (funnelId) {
        return requestJson(
          `/v1/sites/${encodeURIComponent(siteId)}/funnels/${encodeURIComponent(funnelId)}${buildQuery({
            from,
            to,
            windowSeconds,
            excludeAgents,
            breakdownBy,
            ...segmentFilters,
          })}`,
        );
      }
      const now = new Date();
      const defaultTo = now.toISOString().slice(0, 10);
      const start = new Date(now);
      start.setUTCDate(start.getUTCDate() - 29);
      const defaultFrom = start.toISOString().slice(0, 10);
      return requestJson(`/v1/sites/${encodeURIComponent(siteId)}/funnels/evaluate`, {
        method: 'POST',
        body: {
          from: from ?? defaultFrom,
          to: to ?? defaultTo,
          ...(windowSeconds !== undefined ? { windowSeconds } : {}),
          ...(excludeAgents !== undefined ? { excludeAgents } : {}),
          ...(breakdownBy ? { breakdownBy } : {}),
          ...segmentFilters,
          steps,
        },
      });
    },

    getRetentionCohorts: (input: CohortsToolInput) => {
      const { siteId, weeks, ...segmentFilters } = input;
      return requestJson(
        `/v1/sites/${encodeURIComponent(siteId)}/cohorts${buildQuery({ weeks, ...segmentFilters })}`,
      );
    },

    getAiCrawlers: (input: AiCrawlersToolInput) => {
      const { siteId, ...rest } = input;
      return requestJson(`/v1/sites/${encodeURIComponent(siteId)}/ai-crawlers${buildQuery(rest)}`);
    },

    getAiReferrals: (input: AiReferralsToolInput) => {
      const { siteId, ...rest } = input;
      return requestJson(`/v1/sites/${encodeURIComponent(siteId)}/ai-referrals${buildQuery(rest)}`);
    },

    getBrowserAgents: (input: BrowserAgentsToolInput) => {
      const { siteId, ...rest } = input;
      return requestJson(`/v1/sites/${encodeURIComponent(siteId)}/browser-agents${buildQuery(rest)}`);
    },

    getAnnotations: (input: AnnotationsToolInput) => {
      const { siteId, from, to, limit } = input;
      return requestJson(
        `/v1/sites/${encodeURIComponent(siteId)}/annotations${buildQuery({ from, to, limit })}`,
      );
    },

    listSegments: (siteId: string) =>
      requestJson(`/v1/sites/${encodeURIComponent(siteId)}/segments`),

    listGoals: (siteId: string) =>
      requestJson(`/v1/sites/${encodeURIComponent(siteId)}/goals`),

    listAlerts: (siteId: string) =>
      requestJson(`/v1/sites/${encodeURIComponent(siteId)}/alerts`),

    verifyInstall: (siteId: string) =>
      requestJson(`/v1/sites/${encodeURIComponent(siteId)}/verify`),

    listFixQueue: (input: ListFixQueueToolInput) => {
      const { siteId, status, sourceType, pathname, limit } = input;
      return requestJson(
        `/v1/sites/${encodeURIComponent(siteId)}/fixes${buildQuery({
          status,
          sourceType,
          pathname,
          limit,
        })}`,
      );
    },

    createAnnotation: (input: CreateAnnotationToolInput) => {
      const { siteId, date, title, description, category } = input;
      return requestJson(`/v1/sites/${encodeURIComponent(siteId)}/annotations`, {
        method: 'POST',
        body: {
          date,
          title,
          ...(description !== undefined ? { description } : {}),
          ...(category !== undefined ? { category } : {}),
        },
      });
    },

    deleteAnnotation: (input: DeleteAnnotationToolInput) => {
      const { siteId, annotationId } = input;
      return requestJson(
        `/v1/sites/${encodeURIComponent(siteId)}/annotations/${encodeURIComponent(annotationId)}`,
        { method: 'DELETE' },
      );
    },

    claimFixTicket: (input: ClaimFixTicketToolInput) => {
      const { siteId, fixId, claimedBy, force } = input;
      return requestJson(
        `/v1/sites/${encodeURIComponent(siteId)}/fixes/${encodeURIComponent(fixId)}/claim`,
        {
          method: 'POST',
          body: {
            ...(claimedBy !== undefined ? { claimedBy } : {}),
            ...(force !== undefined ? { force } : {}),
          },
        },
      );
    },

    completeFixTicket: (input: CompleteFixTicketToolInput) => {
      const { siteId, fixId, commitSha, prUrl, fixSummary, shippedAt } = input;
      return requestJson(
        `/v1/sites/${encodeURIComponent(siteId)}/fixes/${encodeURIComponent(fixId)}/complete`,
        {
          method: 'POST',
          body: {
            ...(commitSha !== undefined ? { commitSha } : {}),
            ...(prUrl !== undefined ? { prUrl } : {}),
            ...(fixSummary !== undefined ? { fixSummary } : {}),
            ...(shippedAt !== undefined ? { shippedAt } : {}),
          },
        },
      );
    },

    getStatusPage: (siteId: string) =>
      requestJson(`/v1/sites/${encodeURIComponent(siteId)}/status-page`),

    createSite: (input: CreateSiteToolInput) =>
      requestJson('/v1/sites', { method: 'POST', body: input }),

    updateSiteSettings: (input: UpdateSiteSettingsToolInput) => {
      const { siteId, ...body } = input;
      return requestJson(`/v1/sites/${encodeURIComponent(siteId)}`, {
        method: 'PATCH',
        body,
      });
    },

    updateStatusPage: (input: UpdateStatusPageToolInput) => {
      const { siteId, ...body } = input;
      return requestJson(`/v1/sites/${encodeURIComponent(siteId)}/status-page`, {
        method: 'PATCH',
        body,
      });
    },

    createUptimeMonitor: (input: CreateUptimeMonitorToolInput) => {
      const { siteId, ...body } = input;
      return requestJson(`/v1/sites/${encodeURIComponent(siteId)}/uptime/monitors`, {
        method: 'POST',
        body,
      });
    },

    updateUptimeMonitor: (input: UpdateUptimeMonitorToolInput) => {
      const { siteId, monitorId, ...body } = input;
      return requestJson(
        `/v1/sites/${encodeURIComponent(siteId)}/uptime/monitors/${encodeURIComponent(monitorId)}`,
        { method: 'PATCH', body },
      );
    },

    deleteUptimeMonitor: (input: DeleteUptimeMonitorToolInput) => {
      const { siteId, monitorId } = input;
      return requestJson(
        `/v1/sites/${encodeURIComponent(siteId)}/uptime/monitors/${encodeURIComponent(monitorId)}`,
        { method: 'DELETE' },
      );
    },

    checkUptimeMonitor: (input: CheckUptimeMonitorToolInput) => {
      const { siteId, monitorId } = input;
      return requestJson(
        `/v1/sites/${encodeURIComponent(siteId)}/uptime/monitors/${encodeURIComponent(monitorId)}/check`,
        { method: 'POST' },
      );
    },

    createAlert: (input: CreateAlertToolInput) => {
      const { siteId, ...body } = input;
      return requestJson(`/v1/sites/${encodeURIComponent(siteId)}/alerts`, {
        method: 'POST',
        body,
      });
    },

    updateAlert: (input: UpdateAlertToolInput) => {
      const { siteId, alertId, ...body } = input;
      return requestJson(
        `/v1/sites/${encodeURIComponent(siteId)}/alerts/${encodeURIComponent(alertId)}`,
        { method: 'PATCH', body },
      );
    },

    deleteAlert: (input: DeleteAlertToolInput) => {
      const { siteId, alertId } = input;
      return requestJson(
        `/v1/sites/${encodeURIComponent(siteId)}/alerts/${encodeURIComponent(alertId)}`,
        { method: 'DELETE' },
      );
    },

    createGoal: (input: CreateGoalToolInput) => {
      const { siteId, ...body } = input;
      return requestJson(`/v1/sites/${encodeURIComponent(siteId)}/goals`, {
        method: 'POST',
        body,
      });
    },

    deleteGoal: (input: DeleteGoalToolInput) => {
      const { siteId, goalId } = input;
      return requestJson(
        `/v1/sites/${encodeURIComponent(siteId)}/goals/${encodeURIComponent(goalId)}`,
        { method: 'DELETE' },
      );
    },

    createFunnel: (input: CreateFunnelToolInput) => {
      const { siteId, ...body } = input;
      return requestJson(`/v1/sites/${encodeURIComponent(siteId)}/funnels`, {
        method: 'POST',
        body,
      });
    },

    deleteFunnel: (input: DeleteFunnelToolInput) => {
      const { siteId, funnelId } = input;
      return requestJson(
        `/v1/sites/${encodeURIComponent(siteId)}/funnels/${encodeURIComponent(funnelId)}`,
        { method: 'DELETE' },
      );
    },

    createSegment: (input: CreateSegmentToolInput) => {
      const { siteId, ...body } = input;
      return requestJson(`/v1/sites/${encodeURIComponent(siteId)}/segments`, {
        method: 'POST',
        body,
      });
    },

    deleteSegment: (input: DeleteSegmentToolInput) => {
      const { siteId, segmentId } = input;
      return requestJson(
        `/v1/sites/${encodeURIComponent(siteId)}/segments/${encodeURIComponent(segmentId)}`,
        { method: 'DELETE' },
      );
    },

    updateJsErrorStatus: (input: UpdateJsErrorStatusToolInput) => {
      const { siteId, fingerprint, status } = input;
      return requestJson(
        `/v1/sites/${encodeURIComponent(siteId)}/errors/${encodeURIComponent(fingerprint)}`,
        { method: 'PATCH', body: { status } },
      );
    },
  };
}

async function readBoundedText(res: Response, maxBytes: number): Promise<string> {
  if (!res.body) return '';
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let totalBytes = 0;
  let text = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new McpToolError('TrimStats API response exceeded maximum size limit.');
      }
      text += decoder.decode(value, { stream: true });
    }
  }
  text += decoder.decode();
  return text;
}
