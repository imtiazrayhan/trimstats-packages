export interface McpToolAnnotations {
  readOnlyHint: boolean;
  destructiveHint: boolean;
  idempotentHint: boolean;
  openWorldHint: boolean;
}

export interface McpToolDefinition {
  name: TrimStatsToolName;
  description: string;
  inputSchema: Record<string, unknown>;
  outputSchema: Record<string, unknown>;
  annotations: McpToolAnnotations;
}

export type TrimStatsReadToolName =
  | 'list_sites'
  | 'get_site_overview'
  | 'get_live_visitors'
  | 'get_event_properties'
  | 'get_revenue_report'
  | 'get_anomaly_insights'
  | 'get_ui_friction'
  | 'get_web_vitals'
  | 'get_js_errors'
  | 'get_uptime_status'
  | 'list_funnels'
  | 'evaluate_funnel'
  | 'get_retention_cohorts'
  | 'get_ai_crawlers'
  | 'get_ai_referrals'
  | 'get_browser_agents'
  | 'get_annotations'
  | 'list_segments'
  | 'list_goals'
  | 'list_alerts'
  | 'verify_install'
  | 'list_fix_queue'
  | 'get_status_page';

export type TrimStatsWriteToolName =
  | 'create_annotation'
  | 'delete_annotation'
  | 'claim_fix_ticket'
  | 'complete_fix_ticket'
  | 'create_site'
  | 'update_site_settings'
  | 'update_status_page'
  | 'create_uptime_monitor'
  | 'update_uptime_monitor'
  | 'delete_uptime_monitor'
  | 'check_uptime_monitor'
  | 'create_alert'
  | 'update_alert'
  | 'delete_alert'
  | 'create_goal'
  | 'delete_goal'
  | 'create_funnel'
  | 'delete_funnel'
  | 'create_segment'
  | 'delete_segment'
  | 'update_js_error_status';

export type TrimStatsToolName = TrimStatsReadToolName | TrimStatsWriteToolName;

export type McpAnnotationCategory = 'deploy' | 'launch' | 'marketing' | 'incident' | 'other';

export interface McpFunnelStep {
  label: string;
  type: 'pageview' | 'event';
  matchRule: string;
}

export interface McpSegmentFilters {
  segmentId?: string;
  country?: string;
  device?: 'desktop' | 'mobile' | 'tablet';
  browser?: string;
  os?: string;
  pathname?: string;
  source?: string;
  referrer?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmTerm?: string;
  utmContent?: string;
}

export interface McpResponseBudget {
  compact?: boolean;
  limit?: number;
}

export interface OverviewToolInput extends McpSegmentFilters, McpResponseBudget {
  siteId: string;
  from?: string;
  to?: string;
  compare?: boolean;
  excludeAgents?: boolean;
}

export interface EventPropertiesToolInput extends Omit<McpSegmentFilters, 'segmentId'> {
  siteId: string;
  eventName: string;
  from?: string;
  to?: string;
  excludeAgents?: boolean;
}

export interface RevenueToolInput {
  siteId: string;
  from?: string;
  to?: string;
  attribution?: 'first_touch' | 'last_touch';
}

export interface InsightsToolInput {
  siteId: string;
  includeDetails?: boolean;
}

export interface FrictionToolInput {
  siteId: string;
  from?: string;
  to?: string;
}

export interface WebVitalsToolInput extends McpResponseBudget {
  siteId: string;
  from?: string;
  to?: string;
  device?: 'desktop' | 'mobile' | 'tablet';
  pathname?: string;
  browser?: string;
  country?: string;
}

export interface JsErrorsToolInput extends McpResponseBudget {
  siteId: string;
  from?: string;
  to?: string;
  pathname?: string;
  browser?: string;
  device?: 'desktop' | 'mobile' | 'tablet';
  fingerprint?: string;
}

export interface UptimeStatusToolInput {
  siteId: string;
  from?: string;
  to?: string;
  monitorId?: string;
}

export type McpFunnelBreakdownDimension =
  | 'device'
  | 'country'
  | 'referrer'
  | 'utm_source'
  | 'utm_campaign';

export interface EvaluateFunnelToolInput extends McpSegmentFilters {
  siteId: string;
  funnelId?: string;
  steps?: McpFunnelStep[];
  from?: string;
  to?: string;
  windowSeconds?: number;
  excludeAgents?: boolean;
  breakdownBy?: McpFunnelBreakdownDimension;
}

export interface CohortsToolInput extends McpSegmentFilters {
  siteId: string;
  weeks?: number;
}

export interface AiCrawlersToolInput extends McpResponseBudget {
  siteId: string;
  from?: string;
  to?: string;
  category?: 'ai_answers' | 'indexing' | 'training';
  crawler?: string;
  pathname?: string;
  verification?: 'all' | 'verified' | 'likely' | 'unverified' | 'impersonated';
}

export interface AiReferralsToolInput extends McpResponseBudget {
  siteId: string;
  from?: string;
  to?: string;
  provider?: string;
  pathname?: string;
}

export interface BrowserAgentsToolInput extends McpResponseBudget {
  siteId: string;
  from?: string;
  to?: string;
  verdict?: 'all' | 'agent_only' | 'human_and_agent' | 'script_bot';
  agentId?: string;
  pathname?: string;
}

export interface AnnotationsToolInput {
  siteId: string;
  from?: string;
  to?: string;
  limit?: number;
}

export interface CreateAnnotationToolInput {
  siteId: string;
  date: string;
  title: string;
  description?: string | null;
  category?: McpAnnotationCategory;
}

export interface DeleteAnnotationToolInput {
  siteId: string;
  annotationId: string;
}

export type McpFixSourceType =
  | 'js_error'
  | 'web_vital'
  | 'ui_friction'
  | 'citation_readiness';

export type McpFixStatusFilter =
  | 'active'
  | 'verified'
  | 'all'
  | 'open'
  | 'claimed'
  | 'shipped'
  | 'verifying'
  | 'verified_improved'
  | 'verified_no_change'
  | 'verified_regressed'
  | 'dismissed';

export interface ListFixQueueToolInput {
  siteId: string;
  status?: McpFixStatusFilter;
  sourceType?: McpFixSourceType;
  pathname?: string;
  limit?: number;
}

export interface ClaimFixTicketToolInput {
  siteId: string;
  fixId: string;
  claimedBy?: string;
  force?: boolean;
}

export interface CompleteFixTicketToolInput {
  siteId: string;
  fixId: string;
  commitSha?: string;
  prUrl?: string;
  fixSummary?: string;
  shippedAt?: string;
}

export type McpTrackingMode = 'cookieless' | 'first_party' | 'identified';
export type McpAlertChannel = 'email' | 'slack' | 'discord' | 'webhook';
export type McpAlertDigestFrequency = 'none' | 'weekly' | 'monthly';
export type McpAlertRuleType =
  | 'traffic_drop'
  | 'traffic_spike'
  | 'conversion_dip'
  | 'friction_spike'
  | 'agent_spike'
  | 'error_spike'
  | 'vitals_regression'
  | 'search_click_drop'
  | 'ai_referral_spike'
  | 'uptime_down'
  | 'ssl_expiring';
export type McpJsErrorStatus = 'open' | 'resolved' | 'ignored';

export interface CreateSiteToolInput {
  name: string;
  domain: string;
  trackingMode?: McpTrackingMode;
  frictionEnabled?: boolean;
  timezone?: string;
}

export interface UpdateSiteSettingsToolInput {
  siteId: string;
  name?: string;
  trackingMode?: McpTrackingMode;
  frictionEnabled?: boolean;
  timezone?: string;
  allowedDomains?: string[];
}

export interface UpdateStatusPageToolInput {
  siteId: string;
  enabled?: boolean;
  slug?: string | null;
  title?: string | null;
  description?: string | null;
  showUrls?: boolean;
  monitorIds?: string[] | null;
  brandName?: string | null;
  accentColor?: string | null;
  hideTrimStatsBadge?: boolean;
}

export interface CreateUptimeMonitorToolInput {
  siteId: string;
  name: string;
  url: string;
  method?: 'HEAD' | 'GET';
  intervalSeconds?: 60 | 300;
  timeoutMs?: number;
  expectedStatus?: number | null;
  keyword?: string | null;
  enabled?: boolean;
}

export interface UpdateUptimeMonitorToolInput {
  siteId: string;
  monitorId: string;
  name?: string;
  url?: string;
  method?: 'HEAD' | 'GET';
  intervalSeconds?: 60 | 300;
  timeoutMs?: number;
  expectedStatus?: number | null;
  keyword?: string | null;
  enabled?: boolean;
}

export interface DeleteUptimeMonitorToolInput {
  siteId: string;
  monitorId: string;
}

export interface CheckUptimeMonitorToolInput {
  siteId: string;
  monitorId: string;
}

export interface CreateAlertToolInput {
  siteId: string;
  channel?: McpAlertChannel;
  email?: string;
  webhookUrl?: string;
  label?: string;
  enabledTypes: McpAlertRuleType[];
  digestFrequency?: McpAlertDigestFrequency;
}

export interface UpdateAlertToolInput {
  siteId: string;
  alertId: string;
  enabled?: boolean;
  enabledTypes?: McpAlertRuleType[];
  digestFrequency?: McpAlertDigestFrequency;
  label?: string;
}

export interface DeleteAlertToolInput {
  siteId: string;
  alertId: string;
}

export interface CreateGoalToolInput {
  siteId: string;
  name: string;
  type: 'pageview' | 'event';
  matchRule: string;
  defaultValueCents?: number;
}

export interface DeleteGoalToolInput {
  siteId: string;
  goalId: string;
}

export interface CreateFunnelToolInput {
  siteId: string;
  name: string;
  steps: McpFunnelStep[];
}

export interface DeleteFunnelToolInput {
  siteId: string;
  funnelId: string;
}

export interface CreateSegmentToolInput {
  siteId: string;
  name: string;
  description?: string | null;
  filters: Omit<McpSegmentFilters, 'segmentId'>;
}

export interface DeleteSegmentToolInput {
  siteId: string;
  segmentId: string;
}

export interface UpdateJsErrorStatusToolInput {
  siteId: string;
  fingerprint: string;
  status: McpJsErrorStatus;
}

export type ValidatedToolCall =
  | { name: 'list_sites'; args: Record<string, never> }
  | { name: 'get_site_overview'; args: OverviewToolInput }
  | { name: 'get_live_visitors'; args: { siteId: string } }
  | { name: 'get_event_properties'; args: EventPropertiesToolInput }
  | { name: 'get_revenue_report'; args: RevenueToolInput }
  | { name: 'get_anomaly_insights'; args: InsightsToolInput }
  | { name: 'get_ui_friction'; args: FrictionToolInput }
  | { name: 'get_web_vitals'; args: WebVitalsToolInput }
  | { name: 'get_js_errors'; args: JsErrorsToolInput }
  | { name: 'get_uptime_status'; args: UptimeStatusToolInput }
  | { name: 'list_funnels'; args: { siteId: string } }
  | { name: 'evaluate_funnel'; args: EvaluateFunnelToolInput }
  | { name: 'get_retention_cohorts'; args: CohortsToolInput }
  | { name: 'get_ai_crawlers'; args: AiCrawlersToolInput }
  | { name: 'get_ai_referrals'; args: AiReferralsToolInput }
  | { name: 'get_browser_agents'; args: BrowserAgentsToolInput }
  | { name: 'get_annotations'; args: AnnotationsToolInput }
  | { name: 'list_segments'; args: { siteId: string } }
  | { name: 'list_goals'; args: { siteId: string } }
  | { name: 'list_alerts'; args: { siteId: string } }
  | { name: 'verify_install'; args: { siteId: string } }
  | { name: 'list_fix_queue'; args: ListFixQueueToolInput }
  | { name: 'get_status_page'; args: { siteId: string } }
  | { name: 'create_annotation'; args: CreateAnnotationToolInput }
  | { name: 'delete_annotation'; args: DeleteAnnotationToolInput }
  | { name: 'claim_fix_ticket'; args: ClaimFixTicketToolInput }
  | { name: 'complete_fix_ticket'; args: CompleteFixTicketToolInput }
  | { name: 'create_site'; args: CreateSiteToolInput }
  | { name: 'update_site_settings'; args: UpdateSiteSettingsToolInput }
  | { name: 'update_status_page'; args: UpdateStatusPageToolInput }
  | { name: 'create_uptime_monitor'; args: CreateUptimeMonitorToolInput }
  | { name: 'update_uptime_monitor'; args: UpdateUptimeMonitorToolInput }
  | { name: 'delete_uptime_monitor'; args: DeleteUptimeMonitorToolInput }
  | { name: 'check_uptime_monitor'; args: CheckUptimeMonitorToolInput }
  | { name: 'create_alert'; args: CreateAlertToolInput }
  | { name: 'update_alert'; args: UpdateAlertToolInput }
  | { name: 'delete_alert'; args: DeleteAlertToolInput }
  | { name: 'create_goal'; args: CreateGoalToolInput }
  | { name: 'delete_goal'; args: DeleteGoalToolInput }
  | { name: 'create_funnel'; args: CreateFunnelToolInput }
  | { name: 'delete_funnel'; args: DeleteFunnelToolInput }
  | { name: 'create_segment'; args: CreateSegmentToolInput }
  | { name: 'delete_segment'; args: DeleteSegmentToolInput }
  | { name: 'update_js_error_status'; args: UpdateJsErrorStatusToolInput };

const READ_ONLY_ANNOTATIONS: McpToolAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

const CREATE_WRITE_ANNOTATIONS: McpToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
};

const UPDATE_WRITE_ANNOTATIONS: McpToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

const ACTION_WRITE_ANNOTATIONS: McpToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: true,
};

const DELETE_WRITE_ANNOTATIONS: McpToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: true,
  openWorldHint: false,
};

const UUID_PATTERN = '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
const ISO_DATE_PATTERN = '^\\d{4}-\\d{2}-\\d{2}$';
const COUNTRY_CODE_PATTERN = '^[A-Z]{2}$';
const ERROR_FINGERPRINT_PATTERN = '^[0-9a-f]{16}$';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const COUNTRY_CODE_RE = /^[A-Za-z]{2}$/;
const ERROR_FINGERPRINT_RE = /^[0-9a-f]{16}$/;
const DEVICES = new Set(['desktop', 'mobile', 'tablet']);
const ATTRIBUTIONS = new Set(['first_touch', 'last_touch']);
const CRAWLER_CATEGORIES = new Set(['ai_answers', 'indexing', 'training']);
const CRAWLER_VERIFICATIONS = new Set(['all', 'verified', 'likely', 'unverified', 'impersonated']);
const BROWSER_AGENT_VERDICTS = new Set(['all', 'agent_only', 'human_and_agent', 'script_bot']);
const FUNNEL_STEP_TYPES = new Set(['pageview', 'event']);
const FUNNEL_BREAKDOWN_DIMS = new Set(['device', 'country', 'referrer', 'utm_source', 'utm_campaign']);
const ANNOTATION_CATEGORIES = new Set(['deploy', 'launch', 'marketing', 'incident', 'other']);
const TRACKING_MODES = new Set(['cookieless', 'first_party', 'identified']);
const UPTIME_METHODS = new Set(['HEAD', 'GET']);
const ALERT_CHANNELS = new Set(['email', 'slack', 'discord', 'webhook']);
const ALERT_DIGEST_FREQUENCIES = new Set(['none', 'weekly', 'monthly']);
const ALERT_RULE_TYPE_LIST = [
  'traffic_drop',
  'traffic_spike',
  'conversion_dip',
  'friction_spike',
  'agent_spike',
  'error_spike',
  'vitals_regression',
  'search_click_drop',
  'ai_referral_spike',
  'uptime_down',
  'ssl_expiring',
] as const;
const ALERT_RULE_TYPES = new Set<string>(ALERT_RULE_TYPE_LIST);
const JS_ERROR_STATUSES = new Set(['open', 'resolved', 'ignored']);
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SEGMENT_DIMENSION_KEYS = [
  'country',
  'device',
  'browser',
  'os',
  'pathname',
  'source',
  'referrer',
  'utmSource',
  'utmMedium',
  'utmCampaign',
  'utmTerm',
  'utmContent',
] as const;

const SITE_ID_PROP = {
  type: 'string',
  pattern: UUID_PATTERN,
  description: 'TrimStats site UUID (obtain from list_sites).',
};

const SEGMENT_ID_PROP = {
  type: 'string',
  pattern: UUID_PATTERN,
  description:
    'Optional saved segment UUID (from list_segments). Saved segment filters are applied first and can be narrowed by inline filter arguments.',
};

const RESPONSE_BUDGET_PROPS = {
  compact: {
    type: 'boolean',
    default: false,
    description:
      'When true, omits daily timeseries and secondary breakdowns and defaults row lists to top 10 to conserve context tokens.',
  },
  limit: {
    type: 'integer',
    minimum: 1,
    maximum: 25,
    description: 'Maximum rows returned per breakdown array (1 to 25).',
  },
};

const SEGMENT_FILTER_PROPS = {
  from: {
    type: 'string',
    pattern: ISO_DATE_PATTERN,
    description: 'Inclusive UTC start date in YYYY-MM-DD format.',
  },
  to: {
    type: 'string',
    pattern: ISO_DATE_PATTERN,
    description: 'Inclusive UTC end date in YYYY-MM-DD format.',
  },
  country: {
    type: 'string',
    minLength: 2,
    maxLength: 2,
    description: 'Two-letter ISO 3166-1 alpha-2 country code (e.g. US, DE, GB).',
  },
  device: {
    type: 'string',
    enum: ['desktop', 'mobile', 'tablet'],
    description: 'Filter by visitor device category.',
  },
  browser: {
    type: 'string',
    maxLength: 64,
    description: 'Exact browser name (e.g. Chrome, Safari, Firefox).',
  },
  os: {
    type: 'string',
    maxLength: 64,
    description: 'Exact operating system name (e.g. macOS, Windows, iOS, Android).',
  },
  pathname: {
    type: 'string',
    maxLength: 512,
    description: 'Exact page pathname starting with / (e.g. /pricing).',
  },
  source: {
    type: 'string',
    maxLength: 256,
    description:
      'Unified session source (referrer domain with utm_source fallback), or empty string "" for direct traffic.',
  },
  referrer: {
    type: 'string',
    maxLength: 256,
    description: 'Referrer hostname (e.g. google.com), or empty string "" for direct traffic.',
  },
  utmSource: {
    type: 'string',
    maxLength: 128,
    description: 'Filter by utm_source parameter.',
  },
  utmMedium: {
    type: 'string',
    maxLength: 128,
    description: 'Filter by utm_medium parameter.',
  },
  utmCampaign: {
    type: 'string',
    maxLength: 128,
    description: 'Filter by utm_campaign parameter.',
  },
  utmTerm: {
    type: 'string',
    maxLength: 128,
    description: 'Filter by utm_term parameter.',
  },
  utmContent: {
    type: 'string',
    maxLength: 128,
    description: 'Filter by utm_content parameter.',
  },
};

const BREAKDOWN_ROW_SCHEMA = {
  type: 'object',
  required: ['label', 'visitors'],
  properties: {
    label: { type: 'string' },
    visitors: { type: 'integer' },
    pageviews: { type: 'integer' },
    extra: { type: 'number' },
  },
};

const DATE_RANGE_SCHEMA = {
  type: 'object',
  required: ['from', 'to'],
  properties: {
    from: { type: 'string' },
    to: { type: 'string' },
  },
};

const ANNOTATION_ITEM_SCHEMA = {
  type: 'object',
  required: ['id', 'siteId', 'date', 'title', 'description', 'category', 'createdAt', 'updatedAt'],
  properties: {
    id: { type: 'string' },
    siteId: { type: 'string' },
    date: { type: 'string' },
    title: { type: 'string' },
    description: { type: ['string', 'null'] },
    category: { type: 'string', enum: ['deploy', 'launch', 'marketing', 'incident', 'other'] },
    createdAt: { type: 'string' },
    updatedAt: { type: 'string' },
  },
};

export const TRIMSTATS_MCP_TOOLS: readonly McpToolDefinition[] = [
  {
    name: 'list_sites',
    description:
      'List websites accessible to the authenticated TrimStats API key. Call this first whenever you need a siteId UUID before calling any site-scoped analytics tool.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['sites'],
      properties: {
        sites: {
          type: 'array',
          items: {
            type: 'object',
            required: ['id', 'name', 'domain', 'publicKey', 'trackingMode', 'frictionEnabled', 'timezone', 'createdAt'],
            properties: {
              id: { type: 'string' },
              name: { type: 'string' },
              domain: { type: 'string' },
              publicKey: { type: 'string' },
              trackingMode: { type: 'string' },
              frictionEnabled: { type: 'boolean' },
              timezone: { type: 'string' },
              allowedDomains: { type: 'array', items: { type: 'string' } },
              createdAt: { type: 'string' },
            },
          },
        },
      },
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: 'get_site_overview',
    description:
      'Get site traffic KPIs (visitors, pageviews, sessions, bounce rate, average active visit duration in ms, views/session), prior-period comparison, daily timeseries, top pages/entry/exit pages, referrers, UTM breakdowns, countries, devices, browsers, OS, custom events, and goal conversions. Supports saved segmentId and compact/limit controls to reduce payload size. Defaults to the last 7 UTC days. Do not use if you only need the current live visitor count (use get_live_visitors).',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        segmentId: SEGMENT_ID_PROP,
        ...SEGMENT_FILTER_PROPS,
        compare: {
          type: 'boolean',
          default: true,
          description: 'Include previous equal-length period totals and timeseries.',
        },
        excludeAgents: {
          type: 'boolean',
          default: true,
          description:
            'Exclude detected agent_only and script_bot sessions (default true; human_and_agent handoffs stay included). Set false to compare raw vs human-only metrics.',
        },
        ...RESPONSE_BUDGET_PROPS,
      },
      required: ['siteId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['range', 'totals', 'previous', 'liveVisitors', 'pages', 'referrers'],
      properties: {
        compact: { type: 'boolean' },
        excludeAgents: { type: 'boolean' },
        excludedAgentSessions: { type: 'integer' },
        range: {
          type: 'object',
          required: ['from', 'to', 'prevFrom', 'prevTo'],
          properties: {
            from: { type: 'string' },
            to: { type: 'string' },
            prevFrom: { type: 'string' },
            prevTo: { type: 'string' },
          },
        },
        totals: { type: 'object', additionalProperties: true },
        previous: { type: 'object', additionalProperties: true },
        liveVisitors: { type: 'integer' },
        series: { type: 'array', items: { type: 'object', additionalProperties: true } },
        pages: { type: 'array', items: BREAKDOWN_ROW_SCHEMA },
        sources: { type: 'array', items: BREAKDOWN_ROW_SCHEMA },
        referrers: { type: 'array', items: BREAKDOWN_ROW_SCHEMA },
        utmSources: { type: 'array', items: BREAKDOWN_ROW_SCHEMA },
        utmCampaigns: { type: 'array', items: BREAKDOWN_ROW_SCHEMA },
        countries: { type: 'array', items: BREAKDOWN_ROW_SCHEMA },
        devices: { type: 'array', items: BREAKDOWN_ROW_SCHEMA },
        events: { type: 'array', items: BREAKDOWN_ROW_SCHEMA },
        goals: { type: 'array', items: { type: 'object', additionalProperties: true } },
      },
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: 'get_live_visitors',
    description:
      'Get the real-time count of unique visitors active on a site during the last 5 minutes. Use for current active traffic checks instead of get_site_overview.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
      },
      required: ['siteId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['liveVisitors'],
      properties: {
        liveVisitors: { type: 'integer', minimum: 0 },
      },
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: 'get_event_properties',
    description:
      'Break down a custom event by its attached JSON property keys and top property values (for example plan, billing_interval, or cta). Use after seeing a custom event name in get_site_overview.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        eventName: {
          type: 'string',
          minLength: 1,
          maxLength: 120,
          description: 'Exact custom event name to inspect (e.g. signup_click).',
        },
        excludeAgents: {
          type: 'boolean',
          default: true,
          description: 'Exclude detected agent_only and script_bot sessions (default true).',
        },
        ...SEGMENT_FILTER_PROPS,
      },
      required: ['siteId', 'eventName'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['eventName', 'range', 'properties'],
      properties: {
        eventName: { type: 'string' },
        range: DATE_RANGE_SCHEMA,
        properties: { type: 'array', items: { type: 'object', additionalProperties: true } },
      },
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: 'get_revenue_report',
    description:
      'Get attributed revenue totals (all currency amounts in USD cents), order count, paying customers, average order value, revenue per visitor, conversion rate, daily revenue series, and breakdowns by referrer, UTM parameters, landing page, and country. Defaults to the last 30 UTC days.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        from: SEGMENT_FILTER_PROPS.from,
        to: SEGMENT_FILTER_PROPS.to,
        attribution: {
          type: 'string',
          enum: ['first_touch', 'last_touch'],
          default: 'first_touch',
          description: 'Attribution model: first_touch (initial landing) or last_touch (most recent visit).',
        },
      },
      required: ['siteId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['range', 'totals', 'series'],
      properties: {
        range: DATE_RANGE_SCHEMA,
        totals: { type: 'object', additionalProperties: true },
        series: { type: 'array', items: { type: 'object', additionalProperties: true } },
        byReferrer: { type: 'array', items: { type: 'object', additionalProperties: true } },
        byLandingPage: { type: 'array', items: { type: 'object', additionalProperties: true } },
        byCountry: { type: 'array', items: { type: 'object', additionalProperties: true } },
      },
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: 'get_anomaly_insights',
    description:
      'Get automated rolling 7-day non-GSC anomaly insights (traffic_drop, traffic_spike, conversion_dip, friction_spike, agent_spike, error_spike, vitals_regression, ai_referral_spike) comparing the last 7 completed UTC days against the prior 7 days. Set includeDetails=true to include 14-day daily trends, top contributing drivers, cross-signal correlations, non-GSC discoveryMix, and 30-day history. Google Search Console anomalies and metrics are excluded under Google Limited Use.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        includeDetails: {
          type: 'boolean',
          default: false,
          description:
            'Include 14-day daily trend arrays, contributing drivers, correlations, non-GSC discoveryMix, and 30-day anomaly history.',
        },
      },
      required: ['siteId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['window', 'anomalies'],
      properties: {
        window: { type: 'object', additionalProperties: true },
        anomalies: { type: 'array', items: { type: 'object', additionalProperties: true } },
        history: { type: 'array', items: { type: 'object', additionalProperties: true } },
        discoveryMix: { type: 'object', additionalProperties: true },
        summary: { type: 'object', additionalProperties: true },
      },
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: 'get_ui_friction',
    description:
      'Get UI click friction analytics for a site: rage clicks, dead clicks, affected visitors, 90% scroll reach rate, top friction pages, and top CSS element selectors causing friction. Defaults to the last 30 UTC days.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        from: SEGMENT_FILTER_PROPS.from,
        to: SEGMENT_FILTER_PROPS.to,
      },
      required: ['siteId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['range', 'totals', 'pages', 'elements'],
      properties: {
        range: DATE_RANGE_SCHEMA,
        totals: { type: 'object', additionalProperties: true },
        pages: { type: 'array', items: { type: 'object', additionalProperties: true } },
        elements: { type: 'array', items: { type: 'object', additionalProperties: true } },
      },
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: 'get_web_vitals',
    description:
      'Get Core Web Vitals real-user monitoring (RUM) analytics for a site: p75 and p50 values, Google Good/Needs Improvement/Poor ratings and sample distributions for LCP, INP, CLS, FCP, and TTFB, plus daily timeseries and breakdowns by page, device, browser, and country. Requires the zero-quota opt-in data-vitals="true" tracker attribute; when hasAnyData is false, vitals tracking is not enabled or has no samples in range. Supports compact=true (omits daily timeseries and caps breakdown arrays to top 10) and limit (1 to 25). Defaults to the last 30 UTC days.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        from: SEGMENT_FILTER_PROPS.from,
        to: SEGMENT_FILTER_PROPS.to,
        device: SEGMENT_FILTER_PROPS.device,
        pathname: SEGMENT_FILTER_PROPS.pathname,
        browser: SEGMENT_FILTER_PROPS.browser,
        country: {
          type: 'string',
          minLength: 2,
          maxLength: 2,
          pattern: COUNTRY_CODE_PATTERN,
          description: 'Two-letter ISO 3166-1 alpha-2 country code (e.g. US, DE, GB).',
        },
        ...RESPONSE_BUDGET_PROPS,
      },
      required: ['siteId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['range', 'totalSamples', 'hasAnyData', 'metrics', 'pages'],
      properties: {
        compact: { type: 'boolean' },
        range: DATE_RANGE_SCHEMA,
        totalSamples: { type: 'integer', minimum: 0 },
        hasAnyData: { type: 'boolean' },
        metrics: {
          type: 'object',
          properties: {
            LCP: { type: 'object', additionalProperties: true },
            INP: { type: 'object', additionalProperties: true },
            CLS: { type: 'object', additionalProperties: true },
            FCP: { type: 'object', additionalProperties: true },
            TTFB: { type: 'object', additionalProperties: true },
          },
          additionalProperties: true,
        },
        timeseries: { type: 'array', items: { type: 'object', additionalProperties: true } },
        pages: { type: 'array', items: { type: 'object', additionalProperties: true } },
        devices: { type: 'array', items: { type: 'object', additionalProperties: true } },
        browsers: { type: 'array', items: { type: 'object', additionalProperties: true } },
        countries: { type: 'array', items: { type: 'object', additionalProperties: true } },
      },
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: 'get_js_errors',
    description:
      'Get grouped frontend JavaScript runtime error analytics for a site (window.onerror and unhandledrejection): total occurrences, unique fingerprinted issues, affected visitors and pages, top grouped issues (errorType, message, sourceFile, line, col, stackTop, status), daily timeseries, and breakdowns by page, browser, and device. Pass fingerprint (16-char lowercase hex) to inspect a single issue. Requires the zero-quota opt-in data-errors="true" tracker attribute; when hasAnyData is false, error tracking is not enabled or no errors were recorded in range. Supports compact=true (omits daily timeseries and caps arrays to top 10) and limit (1 to 25). Defaults to the last 30 UTC days.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        from: SEGMENT_FILTER_PROPS.from,
        to: SEGMENT_FILTER_PROPS.to,
        pathname: SEGMENT_FILTER_PROPS.pathname,
        browser: SEGMENT_FILTER_PROPS.browser,
        device: SEGMENT_FILTER_PROPS.device,
        fingerprint: {
          type: 'string',
          pattern: ERROR_FINGERPRINT_PATTERN,
          description:
            'Optional 16-character lowercase hex error fingerprint to filter timeseries and breakdowns to a single grouped issue.',
        },
        ...RESPONSE_BUDGET_PROPS,
      },
      required: ['siteId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['range', 'hasAnyData', 'totals', 'issues', 'pages'],
      properties: {
        compact: { type: 'boolean' },
        range: DATE_RANGE_SCHEMA,
        hasAnyData: { type: 'boolean' },
        totals: {
          type: 'object',
          required: ['occurrences', 'uniqueIssues', 'affectedVisitors', 'affectedPages'],
          properties: {
            occurrences: { type: 'integer', minimum: 0 },
            uniqueIssues: { type: 'integer', minimum: 0 },
            affectedVisitors: { type: 'integer', minimum: 0 },
            affectedPages: { type: 'integer', minimum: 0 },
          },
          additionalProperties: true,
        },
        timeseries: { type: 'array', items: { type: 'object', additionalProperties: true } },
        issues: { type: 'array', items: { type: 'object', additionalProperties: true } },
        pages: { type: 'array', items: { type: 'object', additionalProperties: true } },
        browsers: { type: 'array', items: { type: 'object', additionalProperties: true } },
        devices: { type: 'array', items: { type: 'object', additionalProperties: true } },
      },
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: 'get_uptime_status',
    description:
      'Get built-in HTTP(S) uptime monitoring status for a site, including monitor availability percentage, average and p95 latency, TLS certificate expiration days, open and recent incidents, and daily availability series. Defaults to the last 30 UTC days (max 366-day span). Optionally filter to a single monitorId.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        from: SEGMENT_FILTER_PROPS.from,
        to: SEGMENT_FILTER_PROPS.to,
        monitorId: {
          type: 'string',
          pattern: UUID_PATTERN,
          description: 'Optional uptime monitor UUID to scope metrics, series, and incidents to one monitor.',
        },
      },
      required: ['siteId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['range', 'planLimits', 'summary', 'monitors', 'incidents'],
      properties: {
        range: DATE_RANGE_SCHEMA,
        planLimits: {
          type: 'object',
          required: ['maxMonitors', 'minIntervalSeconds'],
          properties: {
            maxMonitors: { type: 'integer', minimum: 1 },
            minIntervalSeconds: { type: 'integer', minimum: 60 },
          },
          additionalProperties: true,
        },
        summary: {
          type: 'object',
          required: [
            'totalMonitors',
            'enabledMonitors',
            'upMonitors',
            'downMonitors',
            'pausedMonitors',
            'activeIncidents',
          ],
          properties: {
            totalMonitors: { type: 'integer', minimum: 0 },
            enabledMonitors: { type: 'integer', minimum: 0 },
            upMonitors: { type: 'integer', minimum: 0 },
            downMonitors: { type: 'integer', minimum: 0 },
            pausedMonitors: { type: 'integer', minimum: 0 },
            overallUptimePct: { type: ['number', 'null'] },
            avgResponseTimeMs: { type: ['number', 'null'] },
            activeIncidents: { type: 'integer', minimum: 0 },
            nearestTlsDaysRemaining: { type: ['integer', 'null'] },
          },
          additionalProperties: true,
        },
        monitors: { type: 'array', items: { type: 'object', additionalProperties: true } },
        incidents: { type: 'array', items: { type: 'object', additionalProperties: true } },
      },
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: 'list_funnels',
    description:
      'List saved multi-step conversion funnels configured for a site, returning each funnel ID, name, and ordered step definitions. Call this before evaluate_funnel when querying a saved funnel.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
      },
      required: ['siteId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['funnels'],
      properties: {
        funnels: { type: 'array', items: { type: 'object', additionalProperties: true } },
      },
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: 'evaluate_funnel',
    description:
      'Evaluate ordered multi-step conversion and drop-off rates using ClickHouse windowFunnel(). Provide EITHER funnelId (from list_funnels) OR an ad-hoc steps array (2 to 8 steps), not both. Supports saved segmentId, inline segment filters, and optional breakdownBy. Defaults to the last 30 UTC days (max 90-day span) and an 86400-second (24h) conversion window.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        funnelId: {
          type: 'string',
          pattern: UUID_PATTERN,
          description: 'Saved funnel UUID from list_funnels. Mutually exclusive with steps.',
        },
        steps: {
          type: 'array',
          minItems: 2,
          maxItems: 8,
          description: 'Ad-hoc ordered funnel steps (2 to 8). Mutually exclusive with funnelId.',
          items: {
            type: 'object',
            properties: {
              label: {
                type: 'string',
                minLength: 1,
                maxLength: 80,
                description: 'Human-readable step label.',
              },
              type: {
                type: 'string',
                enum: ['pageview', 'event'],
                description: 'Whether this step matches a pageview pathname or custom event name.',
              },
              matchRule: {
                type: 'string',
                minLength: 1,
                maxLength: 256,
                description: 'Exact pathname (or trailing * prefix for pageview) or custom event name.',
              },
            },
            required: ['label', 'type', 'matchRule'],
            additionalProperties: false,
          },
        },
        segmentId: SEGMENT_ID_PROP,
        from: SEGMENT_FILTER_PROPS.from,
        to: SEGMENT_FILTER_PROPS.to,
        windowSeconds: {
          type: 'integer',
          minimum: 60,
          maximum: 2_592_000,
          default: 86_400,
          description: 'Maximum conversion window in seconds from Step 1 to final step (60 to 2592000).',
        },
        excludeAgents: {
          type: 'boolean',
          default: true,
          description: 'Exclude detected agent_only and script_bot sessions from funnel steps (default true).',
        },
        breakdownBy: {
          type: 'string',
          enum: ['device', 'country', 'referrer', 'utm_source', 'utm_campaign'],
          description: 'Optional dimension to break funnel conversion rates down by (top 8 groups).',
        },
        country: SEGMENT_FILTER_PROPS.country,
        device: SEGMENT_FILTER_PROPS.device,
        browser: SEGMENT_FILTER_PROPS.browser,
        os: SEGMENT_FILTER_PROPS.os,
        pathname: SEGMENT_FILTER_PROPS.pathname,
        source: SEGMENT_FILTER_PROPS.source,
        referrer: SEGMENT_FILTER_PROPS.referrer,
        utmSource: SEGMENT_FILTER_PROPS.utmSource,
        utmMedium: SEGMENT_FILTER_PROPS.utmMedium,
        utmCampaign: SEGMENT_FILTER_PROPS.utmCampaign,
        utmTerm: SEGMENT_FILTER_PROPS.utmTerm,
        utmContent: SEGMENT_FILTER_PROPS.utmContent,
      },
      required: ['siteId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['range', 'windowSeconds', 'overallConversionPct', 'steps'],
      properties: {
        funnel: { type: 'object', additionalProperties: true },
        range: DATE_RANGE_SCHEMA,
        excludeAgents: { type: 'boolean' },
        windowSeconds: { type: 'integer' },
        overallConversionPct: { type: 'number' },
        steps: { type: 'array', items: { type: 'object', additionalProperties: true } },
        breakdownBy: { type: 'string' },
        breakdown: { type: 'array', items: { type: 'object', additionalProperties: true } },
      },
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: 'get_retention_cohorts',
    description:
      'Get weekly visitor retention cohorts (Week 0 through Week +N) for persistent visitors in first-party or identified mode, optionally filtered by a saved segmentId or inline segment filters.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        segmentId: SEGMENT_ID_PROP,
        weeks: {
          type: 'integer',
          minimum: 2,
          maximum: 12,
          default: 8,
          description: 'Number of cohort weeks to include (2 to 12, default 8).',
        },
        country: SEGMENT_FILTER_PROPS.country,
        device: SEGMENT_FILTER_PROPS.device,
        browser: SEGMENT_FILTER_PROPS.browser,
        os: SEGMENT_FILTER_PROPS.os,
        pathname: SEGMENT_FILTER_PROPS.pathname,
        source: SEGMENT_FILTER_PROPS.source,
        referrer: SEGMENT_FILTER_PROPS.referrer,
        utmSource: SEGMENT_FILTER_PROPS.utmSource,
        utmMedium: SEGMENT_FILTER_PROPS.utmMedium,
        utmCampaign: SEGMENT_FILTER_PROPS.utmCampaign,
        utmTerm: SEGMENT_FILTER_PROPS.utmTerm,
        utmContent: SEGMENT_FILTER_PROPS.utmContent,
      },
      required: ['siteId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['weeks', 'persistentVisitors', 'cookielessVisitors', 'cohorts'],
      properties: {
        weeks: { type: 'integer' },
        persistentVisitors: { type: 'integer' },
        cookielessVisitors: { type: 'integer' },
        cohorts: { type: 'array', items: { type: 'object', additionalProperties: true } },
      },
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: 'get_ai_crawlers',
    description:
      'Get AI bot and crawler fetch analytics (ChatGPT-User, ClaudeBot, PerplexityBot, GPTBot, etc.) grouped by category (ai_answers, indexing, training), top crawlers, top crawled pages, and daily series. Supports compact and limit controls. Defaults to the last 30 UTC days.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        from: SEGMENT_FILTER_PROPS.from,
        to: SEGMENT_FILTER_PROPS.to,
        category: {
          type: 'string',
          enum: ['ai_answers', 'indexing', 'training'],
          default: 'ai_answers',
          description: 'Crawler intent category: ai_answers (live user prompts), indexing (search/citation), or training.',
        },
        crawler: {
          type: 'string',
          maxLength: 64,
          description: 'Optional crawler family ID filter (e.g. chatgpt, claude, perplexity).',
        },
        pathname: SEGMENT_FILTER_PROPS.pathname,
        verification: {
          type: 'string',
          enum: ['all', 'verified', 'likely', 'unverified', 'impersonated'],
          default: 'all',
          description:
            'Optional verification status filter: verified (Web Bot Auth or published CIDR), likely (UA match), unverified (Cloudflare/historical), or impersonated (spoofed).',
        },
        ...RESPONSE_BUDGET_PROPS,
      },
      required: ['siteId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['range', 'category', 'totals', 'hasAnyData', 'crawlers', 'pages'],
      properties: {
        compact: { type: 'boolean' },
        range: DATE_RANGE_SCHEMA,
        category: { type: 'string' },
        verification: { type: 'string' },
        totals: { type: 'object', additionalProperties: true },
        verificationTotals: { type: 'object', additionalProperties: true },
        hasAnyData: { type: 'boolean' },
        crawlers: { type: 'array', items: { type: 'object', additionalProperties: true } },
        pages: { type: 'array', items: { type: 'object', additionalProperties: true } },
        series: { type: 'array', items: { type: 'object', additionalProperties: true } },
      },
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: 'get_ai_referrals',
    description:
      'Get human referral traffic, attributed revenue (USD cents), goal conversions, and #:~:text= cited passages arriving from AI assistants (ChatGPT, Perplexity, Claude, Gemini, etc.). Supports compact and limit controls. Defaults to the last 30 UTC days.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        from: SEGMENT_FILTER_PROPS.from,
        to: SEGMENT_FILTER_PROPS.to,
        provider: {
          type: 'string',
          maxLength: 64,
          description: 'Optional AI provider filter (e.g. chatgpt, perplexity, claude, gemini).',
        },
        pathname: SEGMENT_FILTER_PROPS.pathname,
        ...RESPONSE_BUDGET_PROPS,
      },
      required: ['siteId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['range', 'totals', 'providers', 'pages', 'citedPassages', 'goals'],
      properties: {
        compact: { type: 'boolean' },
        range: DATE_RANGE_SCHEMA,
        totals: { type: 'object', additionalProperties: true },
        providers: { type: 'array', items: { type: 'object', additionalProperties: true } },
        pages: { type: 'array', items: { type: 'object', additionalProperties: true } },
        series: { type: 'array', items: { type: 'object', additionalProperties: true } },
        citedPassages: { type: 'array', items: { type: 'object', additionalProperties: true } },
        goals: { type: 'array', items: { type: 'object', additionalProperties: true } },
      },
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: 'get_browser_agents',
    description:
      'Get real-browser AI agent sessions detected by t.js (Claude in Chrome, Browser Use, Stagehand, Perplexity Comet, ChatGPT Agent Extension, Playwright, Puppeteer) grouped by verdict (agent_only, human_and_agent, script_bot), top agents, entry pages, daily series, recent sessions, agent-assisted revenue and goal attribution, and top agent journeys with UI friction stall diagnostics. Supports compact and limit controls. Defaults to the last 30 UTC days.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        from: SEGMENT_FILTER_PROPS.from,
        to: SEGMENT_FILTER_PROPS.to,
        verdict: {
          type: 'string',
          enum: ['all', 'agent_only', 'human_and_agent', 'script_bot'],
          default: 'all',
          description:
            'Optional verdict filter: all, agent_only (autonomous browser AI agent), human_and_agent (hybrid handoff session), or script_bot (headless automation).',
        },
        agentId: {
          type: 'string',
          maxLength: 64,
          description:
            'Optional browser agent ID filter (e.g. claude-chrome, browser-use, stagehand, comet, playwright).',
        },
        pathname: SEGMENT_FILTER_PROPS.pathname,
        ...RESPONSE_BUDGET_PROPS,
      },
      required: ['siteId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: [
        'range',
        'verdict',
        'totals',
        'hasAnyData',
        'agents',
        'pages',
        'recentSessions',
      ],
      properties: {
        compact: { type: 'boolean' },
        range: DATE_RANGE_SCHEMA,
        verdict: { type: 'string' },
        totals: { type: 'object', additionalProperties: true },
        hasAnyData: { type: 'boolean' },
        agents: { type: 'array', items: { type: 'object', additionalProperties: true } },
        pages: { type: 'array', items: { type: 'object', additionalProperties: true } },
        series: { type: 'array', items: { type: 'object', additionalProperties: true } },
        recentSessions: { type: 'array', items: { type: 'object', additionalProperties: true } },
        attribution: { type: 'object', additionalProperties: true },
        diagnostics: { type: 'object', additionalProperties: true },
      },
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: 'get_annotations',
    description:
      'List chart annotations (deploys, launches, marketing campaigns, incidents) recorded for a site to explain traffic or revenue changes.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        from: {
          type: 'string',
          pattern: ISO_DATE_PATTERN,
          description: 'Optional start date (YYYY-MM-DD UTC).',
        },
        to: {
          type: 'string',
          pattern: ISO_DATE_PATTERN,
          description: 'Optional end date (YYYY-MM-DD UTC).',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 500,
          description: 'Optional maximum number of annotations to return (1-500, default 200).',
        },
      },
      required: ['siteId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['annotations'],
      properties: {
        annotations: { type: 'array', items: ANNOTATION_ITEM_SCHEMA },
      },
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: 'list_segments',
    description:
      'List saved filter segments configured for a site (e.g. Paid Search, Mobile US, ChatGPT Referrals) so their segmentId can be passed directly to get_site_overview, evaluate_funnel, and get_retention_cohorts.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
      },
      required: ['siteId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['segments'],
      properties: {
        segments: { type: 'array', items: { type: 'object', additionalProperties: true } },
      },
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: 'list_goals',
    description:
      'List configured conversion goals (pageview path or custom event match rules and optional default USD cents value) for a site.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
      },
      required: ['siteId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['goals'],
      properties: {
        goals: {
          type: 'array',
          items: {
            type: 'object',
            required: ['id', 'name', 'type', 'matchRule', 'defaultValueCents'],
            properties: {
              id: { type: 'string' },
              name: { type: 'string' },
              type: { type: 'string', enum: ['pageview', 'event'] },
              matchRule: { type: 'string' },
              defaultValueCents: { type: 'integer' },
            },
          },
        },
      },
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: 'list_alerts',
    description:
      'List configured anomaly alert rules (channel, masked target label, enabled anomaly types, digest frequency, enabled status) for a site. Webhook URLs and signing secrets are never returned.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
      },
      required: ['siteId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['alerts'],
      properties: {
        alerts: {
          type: 'array',
          items: {
            type: 'object',
            required: ['id', 'channel', 'email', 'targetLabel', 'enabledTypes', 'digestFrequency', 'enabled', 'hasSigningSecret'],
            properties: {
              id: { type: 'string' },
              channel: { type: 'string', enum: ['email', 'slack', 'discord', 'webhook'] },
              email: { type: 'string' },
              targetLabel: { type: 'string' },
              enabledTypes: { type: 'array', items: { type: 'string' } },
              digestFrequency: { type: 'string', enum: ['none', 'weekly', 'monthly'] },
              enabled: { type: 'boolean' },
              hasSigningSecret: { type: 'boolean' },
              createdAt: { type: 'string' },
            },
          },
        },
      },
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: 'verify_install',
    description:
      'Check whether the TrimStats tracker script is actively sending events for a site by reporting verified status, 24-hour event count, and the most recent event timestamp.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
      },
      required: ['siteId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['verified', 'events24h', 'lastEventAt'],
      properties: {
        verified: { type: 'boolean' },
        events24h: { type: 'integer', minimum: 0 },
        lastEventAt: { type: ['string', 'null'] },
      },
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: 'list_fix_queue',
    description:
      'List revenue-weighted closed-loop fix tickets and before/after verification scorecards for a site across JS errors, Core Web Vitals, UI friction selectors, and AI Citation Readiness gaps (strictly non-GSC).',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        status: {
          type: 'string',
          enum: [
            'active',
            'verified',
            'all',
            'open',
            'claimed',
            'shipped',
            'verifying',
            'verified_improved',
            'verified_no_change',
            'verified_regressed',
            'dismissed',
          ],
          default: 'active',
          description: 'Filter by ticket lifecycle status or group (default: active).',
        },
        sourceType: {
          type: 'string',
          enum: ['js_error', 'web_vital', 'ui_friction', 'citation_readiness'],
          description: 'Optional issue source filter.',
        },
        pathname: {
          type: 'string',
          maxLength: 512,
          description: 'Optional normalized page pathname filter (e.g. /pricing).',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          default: 25,
          description: 'Maximum number of tickets to return (1 to 100, default 25).',
        },
      },
      required: ['siteId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['tickets', 'stats', 'planLimits'],
      properties: {
        tickets: { type: 'array', items: { type: 'object', additionalProperties: true } },
        stats: { type: 'object', additionalProperties: true },
        planLimits: { type: 'object', additionalProperties: true },
      },
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: 'get_status_page',
    description:
      'Get the public status page configuration for a site, including enabled state, public URL slug, title, description, displayed monitor IDs, white-label branding settings, and whether white-label options are enabled on the current plan.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
      },
      required: ['siteId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['slug', 'suggestedSlug', 'config', 'whiteLabelAllowed'],
      properties: {
        slug: { type: ['string', 'null'] },
        suggestedSlug: { type: 'string' },
        config: { type: 'object', additionalProperties: true },
        whiteLabelAllowed: { type: 'boolean' },
      },
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
];

export const TRIMSTATS_MCP_WRITE_TOOLS: readonly McpToolDefinition[] = [
  {
    name: 'create_annotation',
    description:
      'Create a date-pinned chart annotation (deploy, launch, marketing campaign, incident, or other) on a site. Requires a read_write API key or OAuth 2.1 mcp:write token.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        date: {
          type: 'string',
          pattern: ISO_DATE_PATTERN,
          description: 'UTC calendar date in YYYY-MM-DD format.',
        },
        title: {
          type: 'string',
          minLength: 1,
          maxLength: 120,
          description: 'Short annotation title (1 to 120 characters, e.g. Shipped v2.5 pricing).',
        },
        description: {
          type: ['string', 'null'],
          maxLength: 500,
          description: 'Optional longer context note (up to 500 characters).',
        },
        category: {
          type: 'string',
          enum: ['deploy', 'launch', 'marketing', 'incident', 'other'],
          default: 'other',
          description: 'Annotation category.',
        },
      },
      required: ['siteId', 'date', 'title'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['annotation'],
      properties: {
        annotation: ANNOTATION_ITEM_SCHEMA,
      },
    },
    annotations: CREATE_WRITE_ANNOTATIONS,
  },
  {
    name: 'delete_annotation',
    description:
      'Delete an existing chart annotation by ID from a site. Requires a read_write API key or OAuth 2.1 mcp:write token.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        annotationId: {
          type: 'string',
          pattern: UUID_PATTERN,
          description: 'Annotation UUID (obtain from get_annotations).',
        },
      },
      required: ['siteId', 'annotationId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['deleted'],
      properties: {
        deleted: { type: 'boolean', const: true },
      },
    },
    annotations: DELETE_WRITE_ANNOTATIONS,
  },
  {
    name: 'claim_fix_ticket',
    description:
      'Claim an open (or expired-claim) fix ticket for 48 hours and retrieve its locked telemetry baseline, verification criteria, and canonical coding-agent fix prompt. Requires a read_write API key or OAuth 2.1 mcp:write token.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        fixId: {
          type: 'string',
          pattern: UUID_PATTERN,
          description: 'Fix ticket UUID (obtain from list_fix_queue).',
        },
        claimedBy: {
          type: 'string',
          minLength: 1,
          maxLength: 80,
          description: 'Optional agent or runner identifier (e.g. claude-code, cursor, codex).',
        },
        force: {
          type: 'boolean',
          default: false,
          description: 'Set true to take over an active unexpired claim from another runner.',
        },
      },
      required: ['siteId', 'fixId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['ticket', 'agentPrompt', 'verificationCriteria'],
      properties: {
        ticket: { type: 'object', additionalProperties: true },
        agentPrompt: { type: 'string' },
        verificationCriteria: { type: 'string' },
      },
    },
    annotations: CREATE_WRITE_ANNOTATIONS,
  },
  {
    name: 'complete_fix_ticket',
    description:
      'Mark a fix ticket shipped after deploying or merging a fix. Automatically creates a linked deploy annotation, schedules +24h/+7d ClickHouse verification, and runs an immediate Citation Readiness re-audit when applicable. Requires a read_write API key or OAuth 2.1 mcp:write token.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        fixId: {
          type: 'string',
          pattern: UUID_PATTERN,
          description: 'Fix ticket UUID (obtain from list_fix_queue or claim_fix_ticket).',
        },
        commitSha: {
          type: 'string',
          pattern: '^[0-9a-fA-F]{7,40}$',
          description: 'Optional Git commit SHA (7 to 40 hex characters).',
        },
        prUrl: {
          type: 'string',
          maxLength: 512,
          description: 'Optional HTTPS pull request URL (must start with https://).',
        },
        fixSummary: {
          type: 'string',
          maxLength: 500,
          description: 'Optional concise summary of the change shipped (up to 500 characters).',
        },
        shippedAt: {
          type: 'string',
          description: 'Optional ISO 8601 timestamp with timezone when the fix went live.',
        },
      },
      required: ['siteId', 'fixId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['ticket', 'annotationCreated', 'immediateCheck'],
      properties: {
        ticket: { type: 'object', additionalProperties: true },
        annotationCreated: { type: 'boolean' },
        immediateCheck: { type: ['object', 'null'], additionalProperties: true },
      },
    },
    annotations: CREATE_WRITE_ANNOTATIONS,
  },
  {
    name: 'create_site',
    description:
      'Create a new tracked website in the workspace and return its siteId and publicKey. Requires a workspace-wide read_write API key (not locked to a single site) or OAuth 2.1 mcp:write token.',
    inputSchema: {
      type: 'object',
      properties: {
        name: {
          type: 'string',
          minLength: 1,
          maxLength: 80,
          description: 'Display name for the website (1 to 80 characters).',
        },
        domain: {
          type: 'string',
          minLength: 3,
          maxLength: 255,
          description: 'Primary domain name (e.g. example.com).',
        },
        trackingMode: {
          type: 'string',
          enum: ['cookieless', 'first_party', 'identified'],
          default: 'cookieless',
          description: 'Privacy tracking mode (default cookieless).',
        },
        frictionEnabled: {
          type: 'boolean',
          default: false,
          description: 'Enable rage/dead-click UI friction tracking.',
        },
        timezone: {
          type: 'string',
          minLength: 2,
          maxLength: 64,
          default: 'UTC',
          description: 'IANA timezone identifier (default UTC).',
        },
      },
      required: ['name', 'domain'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['site'],
      properties: {
        site: { type: 'object', additionalProperties: true },
      },
    },
    annotations: CREATE_WRITE_ANNOTATIONS,
  },
  {
    name: 'update_site_settings',
    description:
      'Update configuration settings for an existing site (name, trackingMode, frictionEnabled, timezone, or allowedDomains) and immediately invalidate collector config cache. Provide at least one field to update. Requires a read_write API key or OAuth 2.1 mcp:write token.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        name: {
          type: 'string',
          minLength: 1,
          maxLength: 80,
          description: 'Updated site display name (1 to 80 characters).',
        },
        trackingMode: {
          type: 'string',
          enum: ['cookieless', 'first_party', 'identified'],
          description: 'Updated privacy tracking mode.',
        },
        frictionEnabled: {
          type: 'boolean',
          description: 'Enable or disable UI friction (rage/dead click) ingestion.',
        },
        timezone: {
          type: 'string',
          minLength: 2,
          maxLength: 64,
          description: 'Updated IANA timezone identifier (e.g. UTC, America/New_York).',
        },
        allowedDomains: {
          type: 'array',
          maxItems: 20,
          items: { type: 'string', minLength: 1, maxLength: 255 },
          description: 'Replacement list of hostnames permitted to send beacons (up to 20).',
        },
      },
      required: ['siteId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['site'],
      properties: {
        site: { type: 'object', additionalProperties: true },
      },
    },
    annotations: UPDATE_WRITE_ANNOTATIONS,
  },
  {
    name: 'update_status_page',
    description:
      'Update the public status page configuration for a site (enabled, slug, title, description, showUrls, monitorIds, and Growth/Scale white-label branding fields). Provide at least one field to update. Requires a read_write API key or OAuth 2.1 mcp:write token.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        enabled: { type: 'boolean', description: 'Publish or unpublish /status/<slug>.' },
        slug: {
          type: ['string', 'null'],
          maxLength: 64,
          description: 'Public URL slug (3 to 48 lowercase letters, numbers, or single hyphens) or null to clear.',
        },
        title: {
          type: ['string', 'null'],
          maxLength: 120,
          description: 'Custom status page heading (up to 80 visible characters) or null.',
        },
        description: {
          type: ['string', 'null'],
          maxLength: 300,
          description: 'Optional status page subtitle (up to 240 visible characters) or null.',
        },
        showUrls: { type: 'boolean', description: 'Whether to display monitored target URLs publicly.' },
        monitorIds: {
          type: ['array', 'null'],
          maxItems: 20,
          items: { type: 'string', pattern: UUID_PATTERN },
          description: 'Specific uptime monitor UUIDs to display, or null to show all enabled monitors.',
        },
        brandName: {
          type: ['string', 'null'],
          maxLength: 120,
          description: 'White-label brand name (Growth/Scale plans) or null.',
        },
        accentColor: {
          type: ['string', 'null'],
          maxLength: 16,
          description: '6-digit hex accent color like #0f766e (Growth/Scale plans) or null.',
        },
        hideTrimStatsBadge: {
          type: 'boolean',
          description: 'Hide the TrimStats footer badge (Growth/Scale plans).',
        },
      },
      required: ['siteId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['slug', 'suggestedSlug', 'config', 'whiteLabelAllowed'],
      properties: {
        slug: { type: ['string', 'null'] },
        suggestedSlug: { type: 'string' },
        config: { type: 'object', additionalProperties: true },
        whiteLabelAllowed: { type: 'boolean' },
      },
    },
    annotations: UPDATE_WRITE_ANNOTATIONS,
  },
  {
    name: 'create_uptime_monitor',
    description:
      'Create an HTTP(S) uptime and TLS certificate monitor for a site and trigger an initial probe when enabled. Enforces plan monitor quotas and minimum interval limits (60s on Growth/Scale, 300s on Starter) and blocks private/internal SSRF targets. Requires a read_write API key or OAuth 2.1 mcp:write token.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        name: {
          type: 'string',
          minLength: 1,
          maxLength: 80,
          description: 'Human-readable monitor label (e.g. Marketing Homepage, Collector Health).',
        },
        url: {
          type: 'string',
          minLength: 4,
          maxLength: 1000,
          description: 'Public http:// or https:// URL to probe (private IPs and non-standard ports blocked).',
        },
        method: {
          type: 'string',
          enum: ['HEAD', 'GET'],
          default: 'HEAD',
          description: 'HTTP probe method (automatically switches to GET when keyword is set).',
        },
        intervalSeconds: {
          type: 'integer',
          enum: [60, 300],
          default: 300,
          description: 'Check interval in seconds: 60 (Growth/Scale) or 300 (all plans).',
        },
        timeoutMs: {
          type: 'integer',
          minimum: 2000,
          maximum: 15000,
          default: 8000,
          description: 'Request timeout in milliseconds (2000 to 15000, default 8000).',
        },
        expectedStatus: {
          type: ['integer', 'null'],
          minimum: 100,
          maximum: 599,
          description: 'Optional exact HTTP status code to require (default accepts any 2xx/3xx).',
        },
        keyword: {
          type: ['string', 'null'],
          maxLength: 120,
          description: 'Optional case-sensitive substring required in the response body (forces GET).',
        },
        enabled: {
          type: 'boolean',
          default: true,
          description: 'Whether the monitor starts active (default true).',
        },
      },
      required: ['siteId', 'name', 'url'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['monitor'],
      properties: {
        monitor: { type: 'object', additionalProperties: true },
      },
    },
    annotations: CREATE_WRITE_ANNOTATIONS,
  },
  {
    name: 'update_uptime_monitor',
    description:
      'Update settings on an existing uptime monitor (name, url, method, intervalSeconds, timeoutMs, expectedStatus, keyword, or enabled). Provide at least one field to update. Requires a read_write API key or OAuth 2.1 mcp:write token.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        monitorId: {
          type: 'string',
          pattern: UUID_PATTERN,
          description: 'Uptime monitor UUID (obtain from get_uptime_status).',
        },
        name: { type: 'string', minLength: 1, maxLength: 80, description: 'Updated monitor name.' },
        url: { type: 'string', minLength: 4, maxLength: 1000, description: 'Updated public http:// or https:// URL.' },
        method: { type: 'string', enum: ['HEAD', 'GET'], description: 'Updated HTTP method.' },
        intervalSeconds: { type: 'integer', enum: [60, 300], description: 'Updated check interval (60 or 300).' },
        timeoutMs: { type: 'integer', minimum: 2000, maximum: 15000, description: 'Updated timeout in ms.' },
        expectedStatus: {
          type: ['integer', 'null'],
          minimum: 100,
          maximum: 599,
          description: 'Updated exact HTTP status code or null to accept any 2xx/3xx.',
        },
        keyword: {
          type: ['string', 'null'],
          maxLength: 120,
          description: 'Updated required body substring or null to clear.',
        },
        enabled: { type: 'boolean', description: 'Pause (false) or resume (true) monitoring.' },
      },
      required: ['siteId', 'monitorId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['monitor'],
      properties: {
        monitor: { type: 'object', additionalProperties: true },
      },
    },
    annotations: UPDATE_WRITE_ANNOTATIONS,
  },
  {
    name: 'delete_uptime_monitor',
    description:
      'Delete an uptime monitor by ID from a site. Requires a read_write API key or OAuth 2.1 mcp:write token.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        monitorId: {
          type: 'string',
          pattern: UUID_PATTERN,
          description: 'Uptime monitor UUID (obtain from get_uptime_status).',
        },
      },
      required: ['siteId', 'monitorId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['deleted'],
      properties: {
        deleted: { type: 'boolean', const: true },
      },
    },
    annotations: DELETE_WRITE_ANNOTATIONS,
  },
  {
    name: 'check_uptime_monitor',
    description:
      'Trigger an immediate on-demand live HTTP(S) probe for an uptime monitor and return the probe outcome plus updated monitor summary. Rate-limited to 10 manual checks per minute per site. Requires a read_write API key or OAuth 2.1 mcp:write token.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        monitorId: {
          type: 'string',
          pattern: UUID_PATTERN,
          description: 'Uptime monitor UUID (obtain from get_uptime_status).',
        },
      },
      required: ['siteId', 'monitorId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['monitor', 'check'],
      properties: {
        monitor: { type: 'object', additionalProperties: true },
        check: { type: 'object', additionalProperties: true },
      },
    },
    annotations: ACTION_WRITE_ANNOTATIONS,
  },
  {
    name: 'create_alert',
    description:
      'Create an anomaly, uptime, SSL, or digest alert rule for a site. Email recipients must be verified members of the workspace; Slack, Discord, and generic webhook URLs must be public HTTPS endpoints passing SSRF DNS checks. Generic webhook rules return a one-time HMAC signingSecret on creation. Requires a read_write API key or OAuth 2.1 mcp:write token.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        channel: {
          type: 'string',
          enum: ['email', 'slack', 'discord', 'webhook'],
          default: 'email',
          description: 'Notification delivery channel (default email).',
        },
        email: {
          type: 'string',
          maxLength: 254,
          description: 'Verified workspace member email address (required when channel is email).',
        },
        webhookUrl: {
          type: 'string',
          maxLength: 2048,
          description: 'HTTPS webhook URL (required when channel is slack, discord, or webhook).',
        },
        label: {
          type: 'string',
          maxLength: 80,
          description: 'Optional display label for Slack, Discord, or webhook rules.',
        },
        enabledTypes: {
          type: 'array',
          minItems: 1,
          maxItems: ALERT_RULE_TYPE_LIST.length,
          items: { type: 'string', enum: [...ALERT_RULE_TYPE_LIST] },
          description: 'Alert event types that trigger this rule.',
        },
        digestFrequency: {
          type: 'string',
          enum: ['none', 'weekly', 'monthly'],
          default: 'weekly',
          description: 'Scheduled summary digest frequency (default weekly).',
        },
      },
      required: ['siteId', 'enabledTypes'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['alert'],
      properties: {
        alert: { type: 'object', additionalProperties: true },
        signingSecret: { type: 'string' },
      },
    },
    annotations: CREATE_WRITE_ANNOTATIONS,
  },
  {
    name: 'update_alert',
    description:
      'Update an existing alert rule (enable/disable, enabledTypes, digestFrequency, or label for webhook/Slack/Discord rules). Provide at least one field to update. Requires a read_write API key or OAuth 2.1 mcp:write token.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        alertId: {
          type: 'string',
          pattern: UUID_PATTERN,
          description: 'Alert rule UUID (obtain from list_alerts).',
        },
        enabled: { type: 'boolean', description: 'Enable or pause this alert rule.' },
        enabledTypes: {
          type: 'array',
          minItems: 1,
          maxItems: ALERT_RULE_TYPE_LIST.length,
          items: { type: 'string', enum: [...ALERT_RULE_TYPE_LIST] },
          description: 'Updated list of alert event types.',
        },
        digestFrequency: {
          type: 'string',
          enum: ['none', 'weekly', 'monthly'],
          description: 'Updated summary digest cadence.',
        },
        label: {
          type: 'string',
          minLength: 1,
          maxLength: 80,
          description: 'Updated display label (webhook/Slack/Discord rules).',
        },
      },
      required: ['siteId', 'alertId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['alert'],
      properties: {
        alert: { type: 'object', additionalProperties: true },
      },
    },
    annotations: UPDATE_WRITE_ANNOTATIONS,
  },
  {
    name: 'delete_alert',
    description:
      'Delete an alert rule by ID from a site. Requires a read_write API key or OAuth 2.1 mcp:write token.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        alertId: {
          type: 'string',
          pattern: UUID_PATTERN,
          description: 'Alert rule UUID (obtain from list_alerts).',
        },
      },
      required: ['siteId', 'alertId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['deleted'],
      properties: {
        deleted: { type: 'boolean', const: true },
      },
    },
    annotations: DELETE_WRITE_ANNOTATIONS,
  },
  {
    name: 'create_goal',
    description:
      'Create a conversion goal for a site matching either a pageview pathname (exact or trailing * prefix) or custom event name, with optional default revenue value in USD cents. Requires a read_write API key or OAuth 2.1 mcp:write token.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        name: {
          type: 'string',
          minLength: 1,
          maxLength: 120,
          description: 'Goal display name (e.g. Signup Completed, Checkout Started).',
        },
        type: {
          type: 'string',
          enum: ['pageview', 'event'],
          description: 'Match a pageview pathname or a custom event name.',
        },
        matchRule: {
          type: 'string',
          minLength: 1,
          maxLength: 256,
          description: 'Pathname (e.g. /signup or /blog/*) for pageview goals, or exact event name for event goals.',
        },
        defaultValueCents: {
          type: 'integer',
          minimum: 0,
          maximum: 100_000_000,
          default: 0,
          description: 'Optional default conversion value in USD cents (default 0).',
        },
      },
      required: ['siteId', 'name', 'type', 'matchRule'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['goal'],
      properties: {
        goal: { type: 'object', additionalProperties: true },
      },
    },
    annotations: CREATE_WRITE_ANNOTATIONS,
  },
  {
    name: 'delete_goal',
    description:
      'Delete a conversion goal by ID from a site. Requires a read_write API key or OAuth 2.1 mcp:write token.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        goalId: {
          type: 'string',
          pattern: UUID_PATTERN,
          description: 'Goal UUID (obtain from list_goals).',
        },
      },
      required: ['siteId', 'goalId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['deleted'],
      properties: {
        deleted: { type: 'boolean', const: true },
      },
    },
    annotations: DELETE_WRITE_ANNOTATIONS,
  },
  {
    name: 'create_funnel',
    description:
      'Create a saved multi-step conversion funnel (2 to 8 ordered steps) for a site. Requires a read_write API key or OAuth 2.1 mcp:write token.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        name: {
          type: 'string',
          minLength: 1,
          maxLength: 120,
          description: 'Funnel name (1 to 120 characters).',
        },
        steps: {
          type: 'array',
          minItems: 2,
          maxItems: 8,
          description: 'Ordered funnel steps (2 to 8).',
          items: {
            type: 'object',
            properties: {
              label: { type: 'string', minLength: 1, maxLength: 80, description: 'Step display label.' },
              type: { type: 'string', enum: ['pageview', 'event'], description: 'Match type.' },
              matchRule: { type: 'string', minLength: 1, maxLength: 256, description: 'Pathname or event name.' },
            },
            required: ['label', 'type', 'matchRule'],
            additionalProperties: false,
          },
        },
      },
      required: ['siteId', 'name', 'steps'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['funnel'],
      properties: {
        funnel: { type: 'object', additionalProperties: true },
      },
    },
    annotations: CREATE_WRITE_ANNOTATIONS,
  },
  {
    name: 'delete_funnel',
    description:
      'Delete a saved conversion funnel by ID from a site. Requires a read_write API key or OAuth 2.1 mcp:write token.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        funnelId: {
          type: 'string',
          pattern: UUID_PATTERN,
          description: 'Funnel UUID (obtain from list_funnels).',
        },
      },
      required: ['siteId', 'funnelId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['deleted'],
      properties: {
        deleted: { type: 'boolean', const: true },
      },
    },
    annotations: DELETE_WRITE_ANNOTATIONS,
  },
  {
    name: 'create_segment',
    description:
      'Create a reusable saved filter segment for a site with at least one dimension filter (country, device, browser, os, pathname, source, referrer, or UTM parameters). Requires a read_write API key or OAuth 2.1 mcp:write token.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        name: {
          type: 'string',
          minLength: 1,
          maxLength: 80,
          description: 'Segment display name (1 to 80 characters).',
        },
        description: {
          type: ['string', 'null'],
          maxLength: 240,
          description: 'Optional segment description (up to 240 characters).',
        },
        filters: {
          type: 'object',
          description: 'One or more dimension filters defining this segment.',
          properties: {
            country: SEGMENT_FILTER_PROPS.country,
            device: SEGMENT_FILTER_PROPS.device,
            browser: SEGMENT_FILTER_PROPS.browser,
            os: SEGMENT_FILTER_PROPS.os,
            pathname: SEGMENT_FILTER_PROPS.pathname,
            source: SEGMENT_FILTER_PROPS.source,
            referrer: SEGMENT_FILTER_PROPS.referrer,
            utmSource: SEGMENT_FILTER_PROPS.utmSource,
            utmMedium: SEGMENT_FILTER_PROPS.utmMedium,
            utmCampaign: SEGMENT_FILTER_PROPS.utmCampaign,
            utmTerm: SEGMENT_FILTER_PROPS.utmTerm,
            utmContent: SEGMENT_FILTER_PROPS.utmContent,
          },
          additionalProperties: false,
        },
      },
      required: ['siteId', 'name', 'filters'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['segment'],
      properties: {
        segment: { type: 'object', additionalProperties: true },
      },
    },
    annotations: CREATE_WRITE_ANNOTATIONS,
  },
  {
    name: 'delete_segment',
    description:
      'Delete a saved filter segment by ID from a site. Requires a read_write API key or OAuth 2.1 mcp:write token.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        segmentId: {
          type: 'string',
          pattern: UUID_PATTERN,
          description: 'Segment UUID (obtain from list_segments).',
        },
      },
      required: ['siteId', 'segmentId'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['deleted'],
      properties: {
        deleted: { type: 'boolean', const: true },
      },
    },
    annotations: DELETE_WRITE_ANNOTATIONS,
  },
  {
    name: 'update_js_error_status',
    description:
      'Update the triage status of a grouped JavaScript runtime error issue (open, resolved, or ignored) by its 16-character lowercase hex fingerprint. Requires a read_write API key or OAuth 2.1 mcp:write token.',
    inputSchema: {
      type: 'object',
      properties: {
        siteId: SITE_ID_PROP,
        fingerprint: {
          type: 'string',
          pattern: ERROR_FINGERPRINT_PATTERN,
          description: '16-character lowercase hex error fingerprint (obtain from get_js_errors).',
        },
        status: {
          type: 'string',
          enum: ['open', 'resolved', 'ignored'],
          description: 'New triage status for the grouped error issue.',
        },
      },
      required: ['siteId', 'fingerprint', 'status'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      required: ['ok', 'fingerprint', 'status'],
      properties: {
        ok: { type: 'boolean', const: true },
        fingerprint: { type: 'string' },
        status: { type: 'string', enum: ['open', 'resolved', 'ignored'] },
      },
    },
    annotations: UPDATE_WRITE_ANNOTATIONS,
  },
];

export const TRIMSTATS_MCP_ALL_TOOLS: readonly McpToolDefinition[] = [
  ...TRIMSTATS_MCP_TOOLS,
  ...TRIMSTATS_MCP_WRITE_TOOLS,
];

export function getTrimStatsMcpTools(allowWrites = false): readonly McpToolDefinition[] {
  return allowWrites ? TRIMSTATS_MCP_ALL_TOOLS : TRIMSTATS_MCP_TOOLS;
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function assertAllowedKeys(obj: Record<string, unknown>, allowed: Set<string>): string | null {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) {
      return `Unknown argument: "${key}".`;
    }
  }
  return null;
}

function parseIsoDateMs(dateStr: string): number | null {
  if (!ISO_DATE_RE.test(dateStr)) return null;
  const [yStr, mStr, dStr] = dateStr.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (y < 2020 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const ms = Date.UTC(y, m - 1, d);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== m - 1 ||
    check.getUTCDate() !== d
  ) {
    return null;
  }
  return ms;
}

function validateDateBounds(
  from: unknown,
  to: unknown,
  maxDays: number,
): { ok: true; from?: string; to?: string } | { ok: false; error: string } {
  if (from !== undefined && (typeof from !== 'string' || parseIsoDateMs(from) === null)) {
    return { ok: false, error: '"from" must be a valid YYYY-MM-DD UTC date.' };
  }
  if (to !== undefined && (typeof to !== 'string' || parseIsoDateMs(to) === null)) {
    return { ok: false, error: '"to" must be a valid YYYY-MM-DD UTC date.' };
  }
  if (typeof from === 'string' && typeof to === 'string') {
    const fMs = parseIsoDateMs(from)!;
    const tMs = parseIsoDateMs(to)!;
    if (fMs > tMs) {
      return { ok: false, error: '"from" must be on or before "to".' };
    }
    const spanDays = Math.floor((tMs - fMs) / 86_400_000) + 1;
    if (spanDays > maxDays) {
      return { ok: false, error: `Date range cannot exceed ${maxDays} days.` };
    }
  }
  return {
    ok: true,
    ...(typeof from === 'string' ? { from } : {}),
    ...(typeof to === 'string' ? { to } : {}),
  };
}

function validateRequiredUuid(obj: Record<string, unknown>, key: string): string | null {
  const val = obj[key];
  if (typeof val !== 'string' || !UUID_RE.test(val)) {
    return null;
  }
  return val;
}

function validateOptionalUuid(
  obj: Record<string, unknown>,
  key: string,
): { ok: true; value?: string } | { ok: false; error: string } {
  const val = obj[key];
  if (val === undefined) return { ok: true };
  if (typeof val !== 'string' || !UUID_RE.test(val)) {
    return { ok: false, error: `"${key}" must be a valid UUID.` };
  }
  return { ok: true, value: val };
}

function validateOptionalString(
  obj: Record<string, unknown>,
  key: string,
  maxLen: number,
  exactLen?: number,
): { ok: true; value?: string } | { ok: false; error: string } {
  const val = obj[key];
  if (val === undefined) return { ok: true };
  if (typeof val !== 'string') {
    return { ok: false, error: `"${key}" must be a string.` };
  }
  if (exactLen !== undefined && val.length !== exactLen) {
    return { ok: false, error: `"${key}" must be exactly ${exactLen} characters.` };
  }
  if (val.length > maxLen) {
    return { ok: false, error: `"${key}" cannot exceed ${maxLen} characters.` };
  }
  return { ok: true, value: val };
}

function validateResponseBudget(
  obj: Record<string, unknown>,
): { ok: true; budget: McpResponseBudget } | { ok: false; error: string } {
  const budget: McpResponseBudget = {};
  if (obj.compact !== undefined) {
    if (typeof obj.compact !== 'boolean') {
      return { ok: false, error: '"compact" must be a boolean.' };
    }
    budget.compact = obj.compact;
  }
  if (obj.limit !== undefined) {
    if (
      typeof obj.limit !== 'number' ||
      !Number.isInteger(obj.limit) ||
      obj.limit < 1 ||
      obj.limit > 25
    ) {
      return { ok: false, error: '"limit" must be an integer between 1 and 25.' };
    }
    budget.limit = obj.limit;
  }
  return { ok: true, budget };
}

function validateSegmentFilters(
  obj: Record<string, unknown>,
  maxDays: number,
  allowSegmentId = false,
): { ok: true; filters: Omit<OverviewToolInput, 'siteId' | 'compare' | 'compact' | 'limit'> } | { ok: false; error: string } {
  const dates = validateDateBounds(obj.from, obj.to, maxDays);
  if (!dates.ok) return dates;

  const filters: Omit<OverviewToolInput, 'siteId' | 'compare' | 'compact' | 'limit'> = {
    ...(dates.from ? { from: dates.from } : {}),
    ...(dates.to ? { to: dates.to } : {}),
  };

  if (allowSegmentId) {
    const segId = validateOptionalUuid(obj, 'segmentId');
    if (!segId.ok) return segId;
    if (segId.value !== undefined) filters.segmentId = segId.value;
  }

  const country = validateOptionalString(obj, 'country', 2, 2);
  if (!country.ok) return country;
  if (country.value !== undefined) filters.country = country.value.toUpperCase();

  if (obj.device !== undefined) {
    if (typeof obj.device !== 'string' || !DEVICES.has(obj.device)) {
      return { ok: false, error: '"device" must be one of desktop, mobile, or tablet.' };
    }
    filters.device = obj.device as 'desktop' | 'mobile' | 'tablet';
  }

  for (const [k, maxLen] of [
    ['browser', 64],
    ['os', 64],
    ['pathname', 512],
    ['source', 256],
    ['referrer', 256],
    ['utmSource', 128],
    ['utmMedium', 128],
    ['utmCampaign', 128],
    ['utmTerm', 128],
    ['utmContent', 128],
  ] as const) {
    const check = validateOptionalString(obj, k, maxLen);
    if (!check.ok) return check;
    if (check.value !== undefined) {
      filters[k] = check.value;
    }
  }

  return { ok: true, filters };
}

const OVERVIEW_KEYS = new Set([
  'siteId',
  'segmentId',
  'from',
  'to',
  'compare',
  'excludeAgents',
  'compact',
  'limit',
  ...SEGMENT_DIMENSION_KEYS,
]);

const EVENT_PROPS_KEYS = new Set([
  'siteId',
  'eventName',
  'from',
  'to',
  'excludeAgents',
  ...SEGMENT_DIMENSION_KEYS,
]);

export interface ValidateToolCallOptions {
  allowWrites?: boolean;
}

export function validateToolCall(
  name: unknown,
  rawArgs: unknown,
  options: ValidateToolCallOptions = {},
): { ok: true; call: ValidatedToolCall } | { ok: false; error: string } {
  if (typeof name !== 'string') {
    return { ok: false, error: 'Tool name must be a string.' };
  }
  const args = rawArgs === undefined ? {} : rawArgs;
  if (!isPlainObject(args)) {
    return { ok: false, error: 'Tool arguments must be a JSON object.' };
  }

  switch (name) {
    case 'list_sites': {
      const unknown = assertAllowedKeys(args, new Set());
      if (unknown) return { ok: false, error: unknown };
      return { ok: true, call: { name: 'list_sites', args: {} } };
    }

    case 'get_live_visitors':
    case 'list_funnels':
    case 'list_segments':
    case 'list_goals':
    case 'list_alerts':
    case 'verify_install':
    case 'get_status_page': {
      const unknown = assertAllowedKeys(args, new Set(['siteId']));
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };
      return { ok: true, call: { name, args: { siteId } } };
    }

    case 'get_site_overview': {
      const unknown = assertAllowedKeys(args, OVERVIEW_KEYS);
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };
      if (args.compare !== undefined && typeof args.compare !== 'boolean') {
        return { ok: false, error: '"compare" must be a boolean.' };
      }
      if (args.excludeAgents !== undefined && typeof args.excludeAgents !== 'boolean') {
        return { ok: false, error: '"excludeAgents" must be a boolean.' };
      }
      const budget = validateResponseBudget(args);
      if (!budget.ok) return budget;
      const seg = validateSegmentFilters(args, 366, true);
      if (!seg.ok) return seg;
      return {
        ok: true,
        call: {
          name: 'get_site_overview',
          args: {
            siteId,
            ...seg.filters,
            ...budget.budget,
            ...(typeof args.compare === 'boolean' ? { compare: args.compare } : {}),
            ...(typeof args.excludeAgents === 'boolean'
              ? { excludeAgents: args.excludeAgents }
              : {}),
          },
        },
      };
    }

    case 'get_event_properties': {
      const unknown = assertAllowedKeys(args, EVENT_PROPS_KEYS);
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };
      if (
        typeof args.eventName !== 'string' ||
        args.eventName.trim().length === 0 ||
        args.eventName.length > 120
      ) {
        return { ok: false, error: '"eventName" is required (1 to 120 characters).' };
      }
      if (args.excludeAgents !== undefined && typeof args.excludeAgents !== 'boolean') {
        return { ok: false, error: '"excludeAgents" must be a boolean.' };
      }
      const seg = validateSegmentFilters(args, 366, false);
      if (!seg.ok) return seg;
      return {
        ok: true,
        call: {
          name: 'get_event_properties',
          args: {
            siteId,
            eventName: args.eventName.trim(),
            ...seg.filters,
            ...(typeof args.excludeAgents === 'boolean'
              ? { excludeAgents: args.excludeAgents }
              : {}),
          },
        },
      };
    }

    case 'get_revenue_report': {
      const unknown = assertAllowedKeys(args, new Set(['siteId', 'from', 'to', 'attribution']));
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };
      const dates = validateDateBounds(args.from, args.to, 366);
      if (!dates.ok) return dates;
      if (args.attribution !== undefined) {
        if (typeof args.attribution !== 'string' || !ATTRIBUTIONS.has(args.attribution)) {
          return { ok: false, error: '"attribution" must be "first_touch" or "last_touch".' };
        }
      }
      return {
        ok: true,
        call: {
          name: 'get_revenue_report',
          args: {
            siteId,
            ...(dates.from ? { from: dates.from } : {}),
            ...(dates.to ? { to: dates.to } : {}),
            ...(typeof args.attribution === 'string'
              ? { attribution: args.attribution as 'first_touch' | 'last_touch' }
              : {}),
          },
        },
      };
    }

    case 'get_anomaly_insights': {
      const unknown = assertAllowedKeys(args, new Set(['siteId', 'includeDetails']));
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };
      if (args.includeDetails !== undefined && typeof args.includeDetails !== 'boolean') {
        return { ok: false, error: '"includeDetails" must be a boolean.' };
      }
      return {
        ok: true,
        call: {
          name: 'get_anomaly_insights',
          args: {
            siteId,
            ...(typeof args.includeDetails === 'boolean'
              ? { includeDetails: args.includeDetails }
              : {}),
          },
        },
      };
    }

    case 'get_ui_friction': {
      const unknown = assertAllowedKeys(args, new Set(['siteId', 'from', 'to']));
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };
      const dates = validateDateBounds(args.from, args.to, 366);
      if (!dates.ok) return dates;
      return {
        ok: true,
        call: {
          name: 'get_ui_friction',
          args: {
            siteId,
            ...(dates.from ? { from: dates.from } : {}),
            ...(dates.to ? { to: dates.to } : {}),
          },
        },
      };
    }

    case 'get_web_vitals': {
      const unknown = assertAllowedKeys(
        args,
        new Set([
          'siteId',
          'from',
          'to',
          'device',
          'pathname',
          'browser',
          'country',
          'compact',
          'limit',
        ]),
      );
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };
      const dates = validateDateBounds(args.from, args.to, 366);
      if (!dates.ok) return dates;
      const budget = validateResponseBudget(args);
      if (!budget.ok) return budget;
      if (args.device !== undefined) {
        if (typeof args.device !== 'string' || !DEVICES.has(args.device)) {
          return { ok: false, error: '"device" must be one of desktop, mobile, or tablet.' };
        }
      }
      const pathname = validateOptionalString(args, 'pathname', 512);
      if (!pathname.ok) return pathname;
      const browser = validateOptionalString(args, 'browser', 64);
      if (!browser.ok) return browser;
      const country = validateOptionalString(args, 'country', 2, 2);
      if (!country.ok) return country;
      if (country.value !== undefined && !COUNTRY_CODE_RE.test(country.value)) {
        return {
          ok: false,
          error: '"country" must be a two-letter ISO 3166-1 alpha-2 country code (e.g. US).',
        };
      }
      return {
        ok: true,
        call: {
          name: 'get_web_vitals',
          args: {
            siteId,
            ...(dates.from ? { from: dates.from } : {}),
            ...(dates.to ? { to: dates.to } : {}),
            ...(typeof args.device === 'string'
              ? { device: args.device as 'desktop' | 'mobile' | 'tablet' }
              : {}),
            ...(pathname.value !== undefined ? { pathname: pathname.value } : {}),
            ...(browser.value !== undefined ? { browser: browser.value } : {}),
            ...(country.value !== undefined ? { country: country.value.toUpperCase() } : {}),
            ...budget.budget,
          },
        },
      };
    }

    case 'get_js_errors': {
      const unknown = assertAllowedKeys(
        args,
        new Set([
          'siteId',
          'from',
          'to',
          'pathname',
          'browser',
          'device',
          'fingerprint',
          'compact',
          'limit',
        ]),
      );
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };
      const dates = validateDateBounds(args.from, args.to, 366);
      if (!dates.ok) return dates;
      const budget = validateResponseBudget(args);
      if (!budget.ok) return budget;
      const pathname = validateOptionalString(args, 'pathname', 512);
      if (!pathname.ok) return pathname;
      const browser = validateOptionalString(args, 'browser', 64);
      if (!browser.ok) return browser;
      if (args.device !== undefined) {
        if (typeof args.device !== 'string' || !DEVICES.has(args.device)) {
          return { ok: false, error: '"device" must be one of desktop, mobile, or tablet.' };
        }
      }
      if (args.fingerprint !== undefined) {
        if (typeof args.fingerprint !== 'string' || !ERROR_FINGERPRINT_RE.test(args.fingerprint)) {
          return {
            ok: false,
            error: '"fingerprint" must be a 16-character lowercase hex string.',
          };
        }
      }
      return {
        ok: true,
        call: {
          name: 'get_js_errors',
          args: {
            siteId,
            ...(dates.from ? { from: dates.from } : {}),
            ...(dates.to ? { to: dates.to } : {}),
            ...(pathname.value !== undefined ? { pathname: pathname.value } : {}),
            ...(browser.value !== undefined ? { browser: browser.value } : {}),
            ...(typeof args.device === 'string'
              ? { device: args.device as 'desktop' | 'mobile' | 'tablet' }
              : {}),
            ...(typeof args.fingerprint === 'string' ? { fingerprint: args.fingerprint } : {}),
            ...budget.budget,
          },
        },
      };
    }

    case 'evaluate_funnel': {
      const unknown = assertAllowedKeys(
        args,
        new Set([
          'siteId',
          'funnelId',
          'steps',
          'segmentId',
          'from',
          'to',
          'windowSeconds',
          'excludeAgents',
          'breakdownBy',
          ...SEGMENT_DIMENSION_KEYS,
        ]),
      );
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };
      if (args.excludeAgents !== undefined && typeof args.excludeAgents !== 'boolean') {
        return { ok: false, error: '"excludeAgents" must be a boolean.' };
      }

      const hasFunnelId = args.funnelId !== undefined;
      const hasSteps = args.steps !== undefined;
      if (hasFunnelId === hasSteps) {
        return {
          ok: false,
          error: 'Provide either "funnelId" or "steps" (mutually exclusive).',
        };
      }

      let funnelId: string | undefined;
      let steps: McpFunnelStep[] | undefined;

      if (hasFunnelId) {
        if (typeof args.funnelId !== 'string' || !UUID_RE.test(args.funnelId)) {
          return { ok: false, error: '"funnelId" must be a valid UUID.' };
        }
        funnelId = args.funnelId;
      } else {
        if (!Array.isArray(args.steps) || args.steps.length < 2 || args.steps.length > 8) {
          return { ok: false, error: '"steps" must be an array of 2 to 8 funnel steps.' };
        }
        steps = [];
        for (let i = 0; i < args.steps.length; i++) {
          const item = args.steps[i];
          if (!isPlainObject(item)) {
            return { ok: false, error: `steps[${i}] must be an object.` };
          }
          const stepUnknown = assertAllowedKeys(item, new Set(['label', 'type', 'matchRule']));
          if (stepUnknown) return { ok: false, error: `steps[${i}]: ${stepUnknown}` };
          const label = typeof item.label === 'string' ? item.label.trim() : '';
          const type = typeof item.type === 'string' ? item.type : '';
          const matchRule = typeof item.matchRule === 'string' ? item.matchRule.trim() : '';
          if (!label || label.length > 80) {
            return { ok: false, error: `steps[${i}].label must be 1 to 80 characters.` };
          }
          if (!FUNNEL_STEP_TYPES.has(type)) {
            return { ok: false, error: `steps[${i}].type must be "pageview" or "event".` };
          }
          if (!matchRule || matchRule.length > 256) {
            return { ok: false, error: `steps[${i}].matchRule must be 1 to 256 characters.` };
          }
          steps.push({ label, type: type as 'pageview' | 'event', matchRule });
        }
      }

      const seg = validateSegmentFilters(args, 90, true);
      if (!seg.ok) return seg;

      let windowSeconds: number | undefined;
      if (args.windowSeconds !== undefined) {
        if (
          typeof args.windowSeconds !== 'number' ||
          !Number.isInteger(args.windowSeconds) ||
          args.windowSeconds < 60 ||
          args.windowSeconds > 2_592_000
        ) {
          return {
            ok: false,
            error: '"windowSeconds" must be an integer between 60 and 2592000.',
          };
        }
        windowSeconds = args.windowSeconds;
      }

      let breakdownBy: McpFunnelBreakdownDimension | undefined;
      if (args.breakdownBy !== undefined) {
        if (typeof args.breakdownBy !== 'string' || !FUNNEL_BREAKDOWN_DIMS.has(args.breakdownBy)) {
          return {
            ok: false,
            error: '"breakdownBy" must be one of device, country, referrer, utm_source, or utm_campaign.',
          };
        }
        breakdownBy = args.breakdownBy as McpFunnelBreakdownDimension;
      }

      return {
        ok: true,
        call: {
          name: 'evaluate_funnel',
          args: {
            siteId,
            ...(funnelId ? { funnelId } : {}),
            ...(steps ? { steps } : {}),
            ...seg.filters,
            ...(windowSeconds !== undefined ? { windowSeconds } : {}),
            ...(typeof args.excludeAgents === 'boolean'
              ? { excludeAgents: args.excludeAgents }
              : {}),
            ...(breakdownBy ? { breakdownBy } : {}),
          },
        },
      };
    }

    case 'get_retention_cohorts': {
      const unknown = assertAllowedKeys(
        args,
        new Set(['siteId', 'segmentId', 'weeks', ...SEGMENT_DIMENSION_KEYS]),
      );
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };
      if (args.weeks !== undefined) {
        if (
          typeof args.weeks !== 'number' ||
          !Number.isInteger(args.weeks) ||
          args.weeks < 2 ||
          args.weeks > 12
        ) {
          return { ok: false, error: '"weeks" must be an integer between 2 and 12.' };
        }
      }
      const seg = validateSegmentFilters(args, 366, true);
      if (!seg.ok) return seg;
      const { from: _f, to: _t, ...segmentFilters } = seg.filters;
      return {
        ok: true,
        call: {
          name: 'get_retention_cohorts',
          args: {
            siteId,
            ...(typeof args.weeks === 'number' ? { weeks: args.weeks } : {}),
            ...segmentFilters,
          },
        },
      };
    }

    case 'get_ai_crawlers': {
      const unknown = assertAllowedKeys(
        args,
        new Set([
          'siteId',
          'from',
          'to',
          'category',
          'crawler',
          'pathname',
          'verification',
          'compact',
          'limit',
        ]),
      );
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };
      const dates = validateDateBounds(args.from, args.to, 366);
      if (!dates.ok) return dates;
      const budget = validateResponseBudget(args);
      if (!budget.ok) return budget;
      if (args.category !== undefined) {
        if (typeof args.category !== 'string' || !CRAWLER_CATEGORIES.has(args.category)) {
          return {
            ok: false,
            error: '"category" must be one of ai_answers, indexing, or training.',
          };
        }
      }
      if (args.verification !== undefined) {
        if (
          typeof args.verification !== 'string' ||
          !CRAWLER_VERIFICATIONS.has(args.verification)
        ) {
          return {
            ok: false,
            error:
              '"verification" must be one of all, verified, likely, unverified, or impersonated.',
          };
        }
      }
      const crawler = validateOptionalString(args, 'crawler', 64);
      if (!crawler.ok) return crawler;
      const pathname = validateOptionalString(args, 'pathname', 512);
      if (!pathname.ok) return pathname;
      return {
        ok: true,
        call: {
          name: 'get_ai_crawlers',
          args: {
            siteId,
            ...(dates.from ? { from: dates.from } : {}),
            ...(dates.to ? { to: dates.to } : {}),
            ...(typeof args.category === 'string'
              ? { category: args.category as 'ai_answers' | 'indexing' | 'training' }
              : {}),
            ...(typeof args.verification === 'string'
              ? {
                  verification: args.verification as
                    | 'all'
                    | 'verified'
                    | 'likely'
                    | 'unverified'
                    | 'impersonated',
                }
              : {}),
            ...(crawler.value !== undefined ? { crawler: crawler.value } : {}),
            ...(pathname.value !== undefined ? { pathname: pathname.value } : {}),
            ...budget.budget,
          },
        },
      };
    }

    case 'get_ai_referrals': {
      const unknown = assertAllowedKeys(
        args,
        new Set(['siteId', 'from', 'to', 'provider', 'pathname', 'compact', 'limit']),
      );
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };
      const dates = validateDateBounds(args.from, args.to, 366);
      if (!dates.ok) return dates;
      const budget = validateResponseBudget(args);
      if (!budget.ok) return budget;
      const provider = validateOptionalString(args, 'provider', 64);
      if (!provider.ok) return provider;
      const pathname = validateOptionalString(args, 'pathname', 512);
      if (!pathname.ok) return pathname;
      return {
        ok: true,
        call: {
          name: 'get_ai_referrals',
          args: {
            siteId,
            ...(dates.from ? { from: dates.from } : {}),
            ...(dates.to ? { to: dates.to } : {}),
            ...(provider.value !== undefined ? { provider: provider.value } : {}),
            ...(pathname.value !== undefined ? { pathname: pathname.value } : {}),
            ...budget.budget,
          },
        },
      };
    }

    case 'get_browser_agents': {
      const unknown = assertAllowedKeys(
        args,
        new Set(['siteId', 'from', 'to', 'verdict', 'agentId', 'pathname', 'compact', 'limit']),
      );
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };
      const dates = validateDateBounds(args.from, args.to, 366);
      if (!dates.ok) return dates;
      const budget = validateResponseBudget(args);
      if (!budget.ok) return budget;
      if (args.verdict !== undefined) {
        if (typeof args.verdict !== 'string' || !BROWSER_AGENT_VERDICTS.has(args.verdict)) {
          return {
            ok: false,
            error: '"verdict" must be one of all, agent_only, human_and_agent, or script_bot.',
          };
        }
      }
      const agentId = validateOptionalString(args, 'agentId', 64);
      if (!agentId.ok) return agentId;
      const pathname = validateOptionalString(args, 'pathname', 512);
      if (!pathname.ok) return pathname;
      return {
        ok: true,
        call: {
          name: 'get_browser_agents',
          args: {
            siteId,
            ...(dates.from ? { from: dates.from } : {}),
            ...(dates.to ? { to: dates.to } : {}),
            ...(typeof args.verdict === 'string'
              ? {
                  verdict: args.verdict as
                    | 'all'
                    | 'agent_only'
                    | 'human_and_agent'
                    | 'script_bot',
                }
              : {}),
            ...(agentId.value !== undefined ? { agentId: agentId.value } : {}),
            ...(pathname.value !== undefined ? { pathname: pathname.value } : {}),
            ...budget.budget,
          },
        },
      };
    }

    case 'get_annotations': {
      const unknown = assertAllowedKeys(args, new Set(['siteId', 'from', 'to', 'limit']));
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };
      const dates = validateDateBounds(args.from, args.to, 3660);
      if (!dates.ok) return dates;
      let limit: number | undefined;
      if (args.limit !== undefined) {
        if (
          typeof args.limit !== 'number' ||
          !Number.isInteger(args.limit) ||
          args.limit < 1 ||
          args.limit > 500
        ) {
          return { ok: false, error: '"limit" must be an integer between 1 and 500.' };
        }
        limit = args.limit;
      }
      return {
        ok: true,
        call: {
          name: 'get_annotations',
          args: {
            siteId,
            ...(dates.from ? { from: dates.from } : {}),
            ...(dates.to ? { to: dates.to } : {}),
            ...(limit !== undefined ? { limit } : {}),
          },
        },
      };
    }

    case 'get_uptime_status': {
      const unknown = assertAllowedKeys(args, new Set(['siteId', 'from', 'to', 'monitorId']));
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };
      const dates = validateDateBounds(args.from, args.to, 366);
      if (!dates.ok) return dates;
      const monitorId = validateOptionalUuid(args, 'monitorId');
      if (!monitorId.ok) return monitorId;
      return {
        ok: true,
        call: {
          name: 'get_uptime_status',
          args: {
            siteId,
            ...(dates.from ? { from: dates.from } : {}),
            ...(dates.to ? { to: dates.to } : {}),
            ...(monitorId.value !== undefined ? { monitorId: monitorId.value } : {}),
          },
        },
      };
    }

    case 'create_annotation': {
      if (!options.allowWrites) {
        return {
          ok: false,
          error:
            'Tool "create_annotation" requires a read_write API key (and --enable-writes or TRIMSTATS_MCP_ENABLE_WRITES=1 in stdio mode).',
        };
      }
      const unknown = assertAllowedKeys(
        args,
        new Set(['siteId', 'date', 'title', 'description', 'category']),
      );
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };
      if (typeof args.date !== 'string' || parseIsoDateMs(args.date) === null) {
        return { ok: false, error: '"date" must be a valid YYYY-MM-DD UTC calendar date.' };
      }
      if (typeof args.title !== 'string') {
        return { ok: false, error: '"title" is required (1 to 120 characters).' };
      }
      const cleanTitle = args.title.replace(/[\u0000-\u001f\u007f]/g, '').trim();
      if (cleanTitle.length === 0 || cleanTitle.length > 120) {
        return { ok: false, error: '"title" must be 1 to 120 characters.' };
      }

      let description: string | null | undefined;
      if (args.description !== undefined) {
        if (args.description === null) {
          description = null;
        } else if (typeof args.description === 'string') {
          const cleaned = args.description.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim();
          if (cleaned.length > 500) {
            return { ok: false, error: '"description" cannot exceed 500 characters.' };
          }
          description = cleaned.length > 0 ? cleaned : null;
        } else {
          return { ok: false, error: '"description" must be a string or null.' };
        }
      }

      let category: McpAnnotationCategory | undefined;
      if (args.category !== undefined) {
        if (typeof args.category !== 'string' || !ANNOTATION_CATEGORIES.has(args.category)) {
          return {
            ok: false,
            error: '"category" must be one of deploy, launch, marketing, incident, or other.',
          };
        }
        category = args.category as McpAnnotationCategory;
      }

      return {
        ok: true,
        call: {
          name: 'create_annotation',
          args: {
            siteId,
            date: args.date,
            title: cleanTitle,
            ...(description !== undefined ? { description } : {}),
            ...(category !== undefined ? { category } : {}),
          },
        },
      };
    }

    case 'delete_annotation': {
      if (!options.allowWrites) {
        return {
          ok: false,
          error:
            'Tool "delete_annotation" requires a read_write API key (and --enable-writes or TRIMSTATS_MCP_ENABLE_WRITES=1 in stdio mode).',
        };
      }
      const unknown = assertAllowedKeys(args, new Set(['siteId', 'annotationId']));
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };
      const annotationId = validateRequiredUuid(args, 'annotationId');
      if (!annotationId) return { ok: false, error: '"annotationId" must be a valid UUID.' };
      return {
        ok: true,
        call: { name: 'delete_annotation', args: { siteId, annotationId } },
      };
    }

    case 'list_fix_queue': {
      const unknown = assertAllowedKeys(
        args,
        new Set(['siteId', 'status', 'sourceType', 'pathname', 'limit']),
      );
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };

      const allowedStatuses = new Set([
        'active',
        'verified',
        'all',
        'open',
        'claimed',
        'shipped',
        'verifying',
        'verified_improved',
        'verified_no_change',
        'verified_regressed',
        'dismissed',
      ]);
      const allowedSources = new Set([
        'js_error',
        'web_vital',
        'ui_friction',
        'citation_readiness',
      ]);

      let status: McpFixStatusFilter | undefined;
      if (args.status !== undefined) {
        if (typeof args.status !== 'string' || !allowedStatuses.has(args.status)) {
          return { ok: false, error: 'Invalid "status" filter for list_fix_queue.' };
        }
        status = args.status as McpFixStatusFilter;
      }

      let sourceType: McpFixSourceType | undefined;
      if (args.sourceType !== undefined) {
        if (typeof args.sourceType !== 'string' || !allowedSources.has(args.sourceType)) {
          return {
            ok: false,
            error:
              '"sourceType" must be one of js_error, web_vital, ui_friction, or citation_readiness.',
          };
        }
        sourceType = args.sourceType as McpFixSourceType;
      }

      let pathname: string | undefined;
      if (args.pathname !== undefined) {
        if (typeof args.pathname !== 'string' || args.pathname.trim().length > 512) {
          return { ok: false, error: '"pathname" must be a string up to 512 characters.' };
        }
        const trimmed = args.pathname.trim();
        if (trimmed) pathname = trimmed;
      }

      let limit: number | undefined;
      if (args.limit !== undefined) {
        if (
          typeof args.limit !== 'number' ||
          !Number.isInteger(args.limit) ||
          args.limit < 1 ||
          args.limit > 100
        ) {
          return { ok: false, error: '"limit" must be an integer between 1 and 100.' };
        }
        limit = args.limit;
      }

      return {
        ok: true,
        call: {
          name: 'list_fix_queue',
          args: {
            siteId,
            ...(status ? { status } : {}),
            ...(sourceType ? { sourceType } : {}),
            ...(pathname ? { pathname } : {}),
            ...(limit !== undefined ? { limit } : {}),
          },
        },
      };
    }

    case 'claim_fix_ticket': {
      if (!options.allowWrites) {
        return {
          ok: false,
          error:
            'Tool "claim_fix_ticket" requires a read_write API key (and --enable-writes or TRIMSTATS_MCP_ENABLE_WRITES=1 in stdio mode).',
        };
      }
      const unknown = assertAllowedKeys(args, new Set(['siteId', 'fixId', 'claimedBy', 'force']));
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };
      const fixId = validateRequiredUuid(args, 'fixId');
      if (!fixId) return { ok: false, error: '"fixId" must be a valid UUID.' };

      let claimedBy: string | undefined;
      if (args.claimedBy !== undefined) {
        if (typeof args.claimedBy !== 'string') {
          return { ok: false, error: '"claimedBy" must be a string up to 80 characters.' };
        }
        const cleaned = args.claimedBy.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
        if (cleaned.length === 0 || cleaned.length > 80) {
          return { ok: false, error: '"claimedBy" must be 1 to 80 characters.' };
        }
        claimedBy = cleaned;
      }

      let force: boolean | undefined;
      if (args.force !== undefined) {
        if (typeof args.force !== 'boolean') {
          return { ok: false, error: '"force" must be a boolean.' };
        }
        force = args.force;
      }

      return {
        ok: true,
        call: {
          name: 'claim_fix_ticket',
          args: {
            siteId,
            fixId,
            ...(claimedBy ? { claimedBy } : {}),
            ...(force !== undefined ? { force } : {}),
          },
        },
      };
    }

    case 'complete_fix_ticket': {
      if (!options.allowWrites) {
        return {
          ok: false,
          error:
            'Tool "complete_fix_ticket" requires a read_write API key (and --enable-writes or TRIMSTATS_MCP_ENABLE_WRITES=1 in stdio mode).',
        };
      }
      const unknown = assertAllowedKeys(
        args,
        new Set(['siteId', 'fixId', 'commitSha', 'prUrl', 'fixSummary', 'shippedAt']),
      );
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };
      const fixId = validateRequiredUuid(args, 'fixId');
      if (!fixId) return { ok: false, error: '"fixId" must be a valid UUID.' };

      let commitSha: string | undefined;
      if (args.commitSha !== undefined) {
        if (typeof args.commitSha !== 'string' || !/^[0-9a-fA-F]{7,40}$/.test(args.commitSha.trim())) {
          return {
            ok: false,
            error: '"commitSha" must be a 7 to 40 character hexadecimal Git SHA.',
          };
        }
        commitSha = args.commitSha.trim();
      }

      let prUrl: string | undefined;
      if (args.prUrl !== undefined) {
        if (typeof args.prUrl !== 'string' || args.prUrl.trim().length > 512) {
          return { ok: false, error: '"prUrl" must be a valid https:// URL up to 512 characters.' };
        }
        const trimmed = args.prUrl.trim();
        let parsedUrl: URL;
        try {
          parsedUrl = new URL(trimmed);
        } catch {
          return { ok: false, error: '"prUrl" must be a valid https:// URL.' };
        }
        if (
          parsedUrl.protocol !== 'https:' ||
          parsedUrl.username ||
          parsedUrl.password ||
          !parsedUrl.hostname.includes('.')
        ) {
          return {
            ok: false,
            error: '"prUrl" must be a valid https:// URL without embedded credentials.',
          };
        }
        prUrl = trimmed;
      }

      let fixSummary: string | undefined;
      if (args.fixSummary !== undefined) {
        if (typeof args.fixSummary !== 'string') {
          return { ok: false, error: '"fixSummary" must be a string up to 500 characters.' };
        }
        const cleaned = args.fixSummary.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
        if (cleaned.length > 500) {
          return { ok: false, error: '"fixSummary" cannot exceed 500 characters.' };
        }
        if (cleaned.length > 0) fixSummary = cleaned;
      }

      let shippedAt: string | undefined;
      if (args.shippedAt !== undefined) {
        if (typeof args.shippedAt !== 'string' || Number.isNaN(Date.parse(args.shippedAt))) {
          return { ok: false, error: '"shippedAt" must be a valid ISO 8601 timestamp.' };
        }
        shippedAt = args.shippedAt.trim();
      }

      return {
        ok: true,
        call: {
          name: 'complete_fix_ticket',
          args: {
            siteId,
            fixId,
            ...(commitSha ? { commitSha } : {}),
            ...(prUrl ? { prUrl } : {}),
            ...(fixSummary ? { fixSummary } : {}),
            ...(shippedAt ? { shippedAt } : {}),
          },
        },
      };
    }

    case 'create_site': {
      if (!options.allowWrites) {
        return {
          ok: false,
          error:
            'Tool "create_site" requires a read_write API key (and --enable-writes or TRIMSTATS_MCP_ENABLE_WRITES=1 in stdio mode).',
        };
      }
      const unknown = assertAllowedKeys(
        args,
        new Set(['name', 'domain', 'trackingMode', 'frictionEnabled', 'timezone']),
      );
      if (unknown) return { ok: false, error: unknown };
      const cleanName =
        typeof args.name === 'string'
          ? args.name.replace(/[\u0000-\u001f\u007f]/g, '').trim()
          : '';
      if (!cleanName || cleanName.length > 80) {
        return { ok: false, error: '"name" is required (1 to 80 characters).' };
      }
      const cleanDomain = typeof args.domain === 'string' ? args.domain.trim() : '';
      if (cleanDomain.length < 3 || cleanDomain.length > 255) {
        return { ok: false, error: '"domain" is required (3 to 255 characters).' };
      }
      let trackingMode: McpTrackingMode | undefined;
      if (args.trackingMode !== undefined) {
        if (typeof args.trackingMode !== 'string' || !TRACKING_MODES.has(args.trackingMode)) {
          return {
            ok: false,
            error: '"trackingMode" must be one of cookieless, first_party, or identified.',
          };
        }
        trackingMode = args.trackingMode as McpTrackingMode;
      }
      if (args.frictionEnabled !== undefined && typeof args.frictionEnabled !== 'boolean') {
        return { ok: false, error: '"frictionEnabled" must be a boolean.' };
      }
      let timezone: string | undefined;
      if (args.timezone !== undefined) {
        if (typeof args.timezone !== 'string') {
          return { ok: false, error: '"timezone" must be a string (2 to 64 characters).' };
        }
        const cleanedTz = args.timezone.replace(/[\u0000-\u001f\u007f]/g, '').trim();
        if (cleanedTz.length < 2 || cleanedTz.length > 64) {
          return { ok: false, error: '"timezone" must be 2 to 64 characters.' };
        }
        timezone = cleanedTz;
      }
      return {
        ok: true,
        call: {
          name: 'create_site',
          args: {
            name: cleanName,
            domain: cleanDomain,
            ...(trackingMode ? { trackingMode } : {}),
            ...(typeof args.frictionEnabled === 'boolean'
              ? { frictionEnabled: args.frictionEnabled }
              : {}),
            ...(timezone ? { timezone } : {}),
          },
        },
      };
    }

    case 'update_site_settings': {
      if (!options.allowWrites) {
        return {
          ok: false,
          error:
            'Tool "update_site_settings" requires a read_write API key (and --enable-writes or TRIMSTATS_MCP_ENABLE_WRITES=1 in stdio mode).',
        };
      }
      const unknown = assertAllowedKeys(
        args,
        new Set(['siteId', 'name', 'trackingMode', 'frictionEnabled', 'timezone', 'allowedDomains']),
      );
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };

      const out: UpdateSiteSettingsToolInput = { siteId };
      let hasField = false;

      if (args.name !== undefined) {
        if (typeof args.name !== 'string') {
          return { ok: false, error: '"name" must be a string (1 to 80 characters).' };
        }
        const cleaned = args.name.replace(/[\u0000-\u001f\u007f]/g, '').trim();
        if (!cleaned || cleaned.length > 80) {
          return { ok: false, error: '"name" must be 1 to 80 characters.' };
        }
        out.name = cleaned;
        hasField = true;
      }
      if (args.trackingMode !== undefined) {
        if (typeof args.trackingMode !== 'string' || !TRACKING_MODES.has(args.trackingMode)) {
          return {
            ok: false,
            error: '"trackingMode" must be one of cookieless, first_party, or identified.',
          };
        }
        out.trackingMode = args.trackingMode as McpTrackingMode;
        hasField = true;
      }
      if (args.frictionEnabled !== undefined) {
        if (typeof args.frictionEnabled !== 'boolean') {
          return { ok: false, error: '"frictionEnabled" must be a boolean.' };
        }
        out.frictionEnabled = args.frictionEnabled;
        hasField = true;
      }
      if (args.timezone !== undefined) {
        if (typeof args.timezone !== 'string') {
          return { ok: false, error: '"timezone" must be a string (2 to 64 characters).' };
        }
        const cleanedTz = args.timezone.replace(/[\u0000-\u001f\u007f]/g, '').trim();
        if (cleanedTz.length < 2 || cleanedTz.length > 64) {
          return { ok: false, error: '"timezone" must be 2 to 64 characters.' };
        }
        out.timezone = cleanedTz;
        hasField = true;
      }
      if (args.allowedDomains !== undefined) {
        if (!Array.isArray(args.allowedDomains) || args.allowedDomains.length > 20) {
          return { ok: false, error: '"allowedDomains" must be an array of at most 20 domains.' };
        }
        const domains: string[] = [];
        for (let i = 0; i < args.allowedDomains.length; i++) {
          const item = args.allowedDomains[i];
          if (typeof item !== 'string' || item.trim().length === 0 || item.trim().length > 255) {
            return { ok: false, error: `allowedDomains[${i}] must be a non-empty domain string.` };
          }
          domains.push(item.trim());
        }
        out.allowedDomains = domains;
        hasField = true;
      }

      if (!hasField) {
        return { ok: false, error: 'Provide at least one site setting to update.' };
      }
      return { ok: true, call: { name: 'update_site_settings', args: out } };
    }

    case 'update_status_page': {
      if (!options.allowWrites) {
        return {
          ok: false,
          error:
            'Tool "update_status_page" requires a read_write API key (and --enable-writes or TRIMSTATS_MCP_ENABLE_WRITES=1 in stdio mode).',
        };
      }
      const unknown = assertAllowedKeys(
        args,
        new Set([
          'siteId',
          'enabled',
          'slug',
          'title',
          'description',
          'showUrls',
          'monitorIds',
          'brandName',
          'accentColor',
          'hideTrimStatsBadge',
        ]),
      );
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };

      const out: UpdateStatusPageToolInput = { siteId };
      let hasField = false;

      for (const boolKey of ['enabled', 'showUrls', 'hideTrimStatsBadge'] as const) {
        if (args[boolKey] !== undefined) {
          if (typeof args[boolKey] !== 'boolean') {
            return { ok: false, error: `"${boolKey}" must be a boolean.` };
          }
          out[boolKey] = args[boolKey];
          hasField = true;
        }
      }

      for (const [strKey, maxLen] of [
        ['slug', 64],
        ['title', 120],
        ['description', 300],
        ['brandName', 120],
      ] as const) {
        if (args[strKey] !== undefined) {
          if (args[strKey] === null) {
            out[strKey] = null;
          } else if (typeof args[strKey] === 'string' && args[strKey].length <= maxLen) {
            out[strKey] = args[strKey];
          } else {
            return { ok: false, error: `"${strKey}" must be a string (max ${maxLen} chars) or null.` };
          }
          hasField = true;
        }
      }

      if (args.accentColor !== undefined) {
        if (args.accentColor === null || args.accentColor === '') {
          out.accentColor = null;
        } else if (typeof args.accentColor === 'string' && HEX_COLOR_RE.test(args.accentColor.trim())) {
          out.accentColor = args.accentColor.trim().toLowerCase();
        } else {
          return { ok: false, error: '"accentColor" must be a 6-digit hex color like #0f766e or null.' };
        }
        hasField = true;
      }

      if (args.monitorIds !== undefined) {
        if (args.monitorIds === null) {
          out.monitorIds = null;
        } else if (Array.isArray(args.monitorIds) && args.monitorIds.length <= 20) {
          const ids: string[] = [];
          for (let i = 0; i < args.monitorIds.length; i++) {
            const id = args.monitorIds[i];
            if (typeof id !== 'string' || !UUID_RE.test(id)) {
              return { ok: false, error: `monitorIds[${i}] must be a valid UUID.` };
            }
            ids.push(id);
          }
          out.monitorIds = ids;
        } else {
          return { ok: false, error: '"monitorIds" must be an array of up to 20 UUIDs or null.' };
        }
        hasField = true;
      }

      if (!hasField) {
        return { ok: false, error: 'Provide at least one status page field to update.' };
      }
      return { ok: true, call: { name: 'update_status_page', args: out } };
    }

    case 'create_uptime_monitor': {
      if (!options.allowWrites) {
        return {
          ok: false,
          error:
            'Tool "create_uptime_monitor" requires a read_write API key (and --enable-writes or TRIMSTATS_MCP_ENABLE_WRITES=1 in stdio mode).',
        };
      }
      const unknown = assertAllowedKeys(
        args,
        new Set([
          'siteId',
          'name',
          'url',
          'method',
          'intervalSeconds',
          'timeoutMs',
          'expectedStatus',
          'keyword',
          'enabled',
        ]),
      );
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };

      const cleanName =
        typeof args.name === 'string'
          ? args.name.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim()
          : '';
      if (!cleanName || cleanName.length > 80) {
        return { ok: false, error: '"name" is required (1 to 80 characters).' };
      }
      const cleanUrl = typeof args.url === 'string' ? args.url.trim() : '';
      if (!cleanUrl || cleanUrl.length > 1000) {
        return { ok: false, error: '"url" is required (public http:// or https:// URL).' };
      }

      const out: CreateUptimeMonitorToolInput = { siteId, name: cleanName, url: cleanUrl };
      if (args.method !== undefined) {
        if (typeof args.method !== 'string' || !UPTIME_METHODS.has(args.method)) {
          return { ok: false, error: '"method" must be "HEAD" or "GET".' };
        }
        out.method = args.method as 'HEAD' | 'GET';
      }
      if (args.intervalSeconds !== undefined) {
        if (args.intervalSeconds !== 60 && args.intervalSeconds !== 300) {
          return { ok: false, error: '"intervalSeconds" must be 60 or 300.' };
        }
        out.intervalSeconds = args.intervalSeconds;
      }
      if (args.timeoutMs !== undefined) {
        if (
          typeof args.timeoutMs !== 'number' ||
          !Number.isInteger(args.timeoutMs) ||
          args.timeoutMs < 2000 ||
          args.timeoutMs > 15000
        ) {
          return { ok: false, error: '"timeoutMs" must be an integer between 2000 and 15000.' };
        }
        out.timeoutMs = args.timeoutMs;
      }
      if (args.expectedStatus !== undefined) {
        if (args.expectedStatus === null) {
          out.expectedStatus = null;
        } else if (
          typeof args.expectedStatus === 'number' &&
          Number.isInteger(args.expectedStatus) &&
          args.expectedStatus >= 100 &&
          args.expectedStatus <= 599
        ) {
          out.expectedStatus = args.expectedStatus;
        } else {
          return { ok: false, error: '"expectedStatus" must be an integer between 100 and 599 or null.' };
        }
      }
      if (args.keyword !== undefined) {
        if (args.keyword === null) {
          out.keyword = null;
        } else if (typeof args.keyword === 'string' && args.keyword.length <= 120) {
          out.keyword = args.keyword;
        } else {
          return { ok: false, error: '"keyword" must be a string up to 120 characters or null.' };
        }
      }
      if (args.enabled !== undefined) {
        if (typeof args.enabled !== 'boolean') {
          return { ok: false, error: '"enabled" must be a boolean.' };
        }
        out.enabled = args.enabled;
      }
      return { ok: true, call: { name: 'create_uptime_monitor', args: out } };
    }

    case 'update_uptime_monitor': {
      if (!options.allowWrites) {
        return {
          ok: false,
          error:
            'Tool "update_uptime_monitor" requires a read_write API key (and --enable-writes or TRIMSTATS_MCP_ENABLE_WRITES=1 in stdio mode).',
        };
      }
      const unknown = assertAllowedKeys(
        args,
        new Set([
          'siteId',
          'monitorId',
          'name',
          'url',
          'method',
          'intervalSeconds',
          'timeoutMs',
          'expectedStatus',
          'keyword',
          'enabled',
        ]),
      );
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };
      const monitorId = validateRequiredUuid(args, 'monitorId');
      if (!monitorId) return { ok: false, error: '"monitorId" must be a valid UUID.' };

      const out: UpdateUptimeMonitorToolInput = { siteId, monitorId };
      let hasField = false;

      if (args.name !== undefined) {
        if (typeof args.name !== 'string') {
          return { ok: false, error: '"name" must be a string (1 to 80 characters).' };
        }
        const cleaned = args.name.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
        if (!cleaned || cleaned.length > 80) {
          return { ok: false, error: '"name" must be 1 to 80 characters.' };
        }
        out.name = cleaned;
        hasField = true;
      }
      if (args.url !== undefined) {
        if (typeof args.url !== 'string' || !args.url.trim() || args.url.trim().length > 1000) {
          return { ok: false, error: '"url" must be a valid public http:// or https:// URL.' };
        }
        out.url = args.url.trim();
        hasField = true;
      }
      if (args.method !== undefined) {
        if (typeof args.method !== 'string' || !UPTIME_METHODS.has(args.method)) {
          return { ok: false, error: '"method" must be "HEAD" or "GET".' };
        }
        out.method = args.method as 'HEAD' | 'GET';
        hasField = true;
      }
      if (args.intervalSeconds !== undefined) {
        if (args.intervalSeconds !== 60 && args.intervalSeconds !== 300) {
          return { ok: false, error: '"intervalSeconds" must be 60 or 300.' };
        }
        out.intervalSeconds = args.intervalSeconds;
        hasField = true;
      }
      if (args.timeoutMs !== undefined) {
        if (
          typeof args.timeoutMs !== 'number' ||
          !Number.isInteger(args.timeoutMs) ||
          args.timeoutMs < 2000 ||
          args.timeoutMs > 15000
        ) {
          return { ok: false, error: '"timeoutMs" must be an integer between 2000 and 15000.' };
        }
        out.timeoutMs = args.timeoutMs;
        hasField = true;
      }
      if (args.expectedStatus !== undefined) {
        if (args.expectedStatus === null) {
          out.expectedStatus = null;
        } else if (
          typeof args.expectedStatus === 'number' &&
          Number.isInteger(args.expectedStatus) &&
          args.expectedStatus >= 100 &&
          args.expectedStatus <= 599
        ) {
          out.expectedStatus = args.expectedStatus;
        } else {
          return { ok: false, error: '"expectedStatus" must be an integer between 100 and 599 or null.' };
        }
        hasField = true;
      }
      if (args.keyword !== undefined) {
        if (args.keyword === null) {
          out.keyword = null;
        } else if (typeof args.keyword === 'string' && args.keyword.length <= 120) {
          out.keyword = args.keyword;
        } else {
          return { ok: false, error: '"keyword" must be a string up to 120 characters or null.' };
        }
        hasField = true;
      }
      if (args.enabled !== undefined) {
        if (typeof args.enabled !== 'boolean') {
          return { ok: false, error: '"enabled" must be a boolean.' };
        }
        out.enabled = args.enabled;
        hasField = true;
      }

      if (!hasField) {
        return { ok: false, error: 'Provide at least one uptime monitor field to update.' };
      }
      return { ok: true, call: { name: 'update_uptime_monitor', args: out } };
    }

    case 'delete_uptime_monitor':
    case 'check_uptime_monitor': {
      if (!options.allowWrites) {
        return {
          ok: false,
          error: `Tool "${name}" requires a read_write API key (and --enable-writes or TRIMSTATS_MCP_ENABLE_WRITES=1 in stdio mode).`,
        };
      }
      const unknown = assertAllowedKeys(args, new Set(['siteId', 'monitorId']));
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };
      const monitorId = validateRequiredUuid(args, 'monitorId');
      if (!monitorId) return { ok: false, error: '"monitorId" must be a valid UUID.' };
      return { ok: true, call: { name, args: { siteId, monitorId } } };
    }

    case 'create_alert': {
      if (!options.allowWrites) {
        return {
          ok: false,
          error:
            'Tool "create_alert" requires a read_write API key (and --enable-writes or TRIMSTATS_MCP_ENABLE_WRITES=1 in stdio mode).',
        };
      }
      const unknown = assertAllowedKeys(
        args,
        new Set(['siteId', 'channel', 'email', 'webhookUrl', 'label', 'enabledTypes', 'digestFrequency']),
      );
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };

      const channelRaw = args.channel ?? 'email';
      if (typeof channelRaw !== 'string' || !ALERT_CHANNELS.has(channelRaw)) {
        return { ok: false, error: '"channel" must be one of email, slack, discord, or webhook.' };
      }
      const channel = channelRaw as McpAlertChannel;

      if (!Array.isArray(args.enabledTypes) || args.enabledTypes.length === 0) {
        return { ok: false, error: '"enabledTypes" must be a non-empty array of alert rule types.' };
      }
      const enabledTypes: McpAlertRuleType[] = [];
      for (let i = 0; i < args.enabledTypes.length; i++) {
        const t = args.enabledTypes[i];
        if (typeof t !== 'string' || !ALERT_RULE_TYPES.has(t)) {
          return { ok: false, error: `Invalid alert type in enabledTypes[${i}]: "${String(t)}".` };
        }
        if (!enabledTypes.includes(t as McpAlertRuleType)) {
          enabledTypes.push(t as McpAlertRuleType);
        }
      }

      let digestFrequency: McpAlertDigestFrequency | undefined;
      if (args.digestFrequency !== undefined) {
        if (typeof args.digestFrequency !== 'string' || !ALERT_DIGEST_FREQUENCIES.has(args.digestFrequency)) {
          return { ok: false, error: '"digestFrequency" must be one of none, weekly, or monthly.' };
        }
        digestFrequency = args.digestFrequency as McpAlertDigestFrequency;
      }

      const out: CreateAlertToolInput = {
        siteId,
        channel,
        enabledTypes,
        ...(digestFrequency ? { digestFrequency } : {}),
      };

      if (channel === 'email') {
        if (
          typeof args.email !== 'string' ||
          args.email.trim().length > 254 ||
          !SIMPLE_EMAIL_RE.test(args.email.trim())
        ) {
          return { ok: false, error: '"email" must be a valid recipient email address for email alerts.' };
        }
        out.email = args.email.trim().toLowerCase();
      } else {
        if (
          typeof args.webhookUrl !== 'string' ||
          args.webhookUrl.trim().length === 0 ||
          args.webhookUrl.trim().length > 2048 ||
          !args.webhookUrl.trim().toLowerCase().startsWith('https://')
        ) {
          return {
            ok: false,
            error: `"webhookUrl" must be a valid https:// URL for ${channel} alerts.`,
          };
        }
        out.webhookUrl = args.webhookUrl.trim();
        if (args.label !== undefined) {
          if (typeof args.label !== 'string') {
            return { ok: false, error: '"label" must be a string up to 80 characters.' };
          }
          const cleanLabel = args.label.replace(/[\u0000-\u001f\u007f]/g, '').trim();
          if (cleanLabel.length > 80) {
            return { ok: false, error: '"label" cannot exceed 80 characters.' };
          }
          if (cleanLabel) out.label = cleanLabel;
        }
      }

      return { ok: true, call: { name: 'create_alert', args: out } };
    }

    case 'update_alert': {
      if (!options.allowWrites) {
        return {
          ok: false,
          error:
            'Tool "update_alert" requires a read_write API key (and --enable-writes or TRIMSTATS_MCP_ENABLE_WRITES=1 in stdio mode).',
        };
      }
      const unknown = assertAllowedKeys(
        args,
        new Set(['siteId', 'alertId', 'enabled', 'enabledTypes', 'digestFrequency', 'label']),
      );
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };
      const alertId = validateRequiredUuid(args, 'alertId');
      if (!alertId) return { ok: false, error: '"alertId" must be a valid UUID.' };

      const out: UpdateAlertToolInput = { siteId, alertId };
      let hasField = false;

      if (args.enabled !== undefined) {
        if (typeof args.enabled !== 'boolean') {
          return { ok: false, error: '"enabled" must be a boolean.' };
        }
        out.enabled = args.enabled;
        hasField = true;
      }
      if (args.enabledTypes !== undefined) {
        if (!Array.isArray(args.enabledTypes) || args.enabledTypes.length === 0) {
          return { ok: false, error: '"enabledTypes" must be a non-empty array of alert rule types.' };
        }
        const types: McpAlertRuleType[] = [];
        for (let i = 0; i < args.enabledTypes.length; i++) {
          const t = args.enabledTypes[i];
          if (typeof t !== 'string' || !ALERT_RULE_TYPES.has(t)) {
            return { ok: false, error: `Invalid alert type in enabledTypes[${i}]: "${String(t)}".` };
          }
          if (!types.includes(t as McpAlertRuleType)) {
            types.push(t as McpAlertRuleType);
          }
        }
        out.enabledTypes = types;
        hasField = true;
      }
      if (args.digestFrequency !== undefined) {
        if (typeof args.digestFrequency !== 'string' || !ALERT_DIGEST_FREQUENCIES.has(args.digestFrequency)) {
          return { ok: false, error: '"digestFrequency" must be one of none, weekly, or monthly.' };
        }
        out.digestFrequency = args.digestFrequency as McpAlertDigestFrequency;
        hasField = true;
      }
      if (args.label !== undefined) {
        if (typeof args.label !== 'string') {
          return { ok: false, error: '"label" must be a string (1 to 80 characters).' };
        }
        const cleaned = args.label.replace(/[\u0000-\u001f\u007f]/g, '').trim();
        if (!cleaned || cleaned.length > 80) {
          return { ok: false, error: '"label" must be 1 to 80 characters.' };
        }
        out.label = cleaned;
        hasField = true;
      }

      if (!hasField) {
        return { ok: false, error: 'Provide at least one alert rule field to update.' };
      }
      return { ok: true, call: { name: 'update_alert', args: out } };
    }

    case 'delete_alert': {
      if (!options.allowWrites) {
        return {
          ok: false,
          error:
            'Tool "delete_alert" requires a read_write API key (and --enable-writes or TRIMSTATS_MCP_ENABLE_WRITES=1 in stdio mode).',
        };
      }
      const unknown = assertAllowedKeys(args, new Set(['siteId', 'alertId']));
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };
      const alertId = validateRequiredUuid(args, 'alertId');
      if (!alertId) return { ok: false, error: '"alertId" must be a valid UUID.' };
      return { ok: true, call: { name: 'delete_alert', args: { siteId, alertId } } };
    }

    case 'create_goal': {
      if (!options.allowWrites) {
        return {
          ok: false,
          error:
            'Tool "create_goal" requires a read_write API key (and --enable-writes or TRIMSTATS_MCP_ENABLE_WRITES=1 in stdio mode).',
        };
      }
      const unknown = assertAllowedKeys(
        args,
        new Set(['siteId', 'name', 'type', 'matchRule', 'defaultValueCents']),
      );
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };
      const cleanName =
        typeof args.name === 'string'
          ? args.name.replace(/[\u0000-\u001f\u007f]/g, '').trim()
          : '';
      if (!cleanName || cleanName.length > 120) {
        return { ok: false, error: '"name" is required (1 to 120 characters).' };
      }
      if (typeof args.type !== 'string' || !FUNNEL_STEP_TYPES.has(args.type)) {
        return { ok: false, error: '"type" must be "pageview" or "event".' };
      }
      const cleanRule =
        typeof args.matchRule === 'string'
          ? args.matchRule.replace(/[\u0000-\u001f\u007f]/g, '').trim()
          : '';
      if (!cleanRule || cleanRule.length > 256) {
        return { ok: false, error: '"matchRule" is required (1 to 256 characters).' };
      }
      let defaultValueCents: number | undefined;
      if (args.defaultValueCents !== undefined) {
        if (
          typeof args.defaultValueCents !== 'number' ||
          !Number.isInteger(args.defaultValueCents) ||
          args.defaultValueCents < 0 ||
          args.defaultValueCents > 100_000_000
        ) {
          return {
            ok: false,
            error: '"defaultValueCents" must be an integer between 0 and 100000000.',
          };
        }
        defaultValueCents = args.defaultValueCents;
      }
      return {
        ok: true,
        call: {
          name: 'create_goal',
          args: {
            siteId,
            name: cleanName,
            type: args.type as 'pageview' | 'event',
            matchRule: cleanRule,
            ...(defaultValueCents !== undefined ? { defaultValueCents } : {}),
          },
        },
      };
    }

    case 'delete_goal': {
      if (!options.allowWrites) {
        return {
          ok: false,
          error:
            'Tool "delete_goal" requires a read_write API key (and --enable-writes or TRIMSTATS_MCP_ENABLE_WRITES=1 in stdio mode).',
        };
      }
      const unknown = assertAllowedKeys(args, new Set(['siteId', 'goalId']));
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };
      const goalId = validateRequiredUuid(args, 'goalId');
      if (!goalId) return { ok: false, error: '"goalId" must be a valid UUID.' };
      return { ok: true, call: { name: 'delete_goal', args: { siteId, goalId } } };
    }

    case 'create_funnel': {
      if (!options.allowWrites) {
        return {
          ok: false,
          error:
            'Tool "create_funnel" requires a read_write API key (and --enable-writes or TRIMSTATS_MCP_ENABLE_WRITES=1 in stdio mode).',
        };
      }
      const unknown = assertAllowedKeys(args, new Set(['siteId', 'name', 'steps']));
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };
      const cleanName =
        typeof args.name === 'string'
          ? args.name.replace(/[\u0000-\u001f\u007f]/g, '').trim()
          : '';
      if (!cleanName || cleanName.length > 120) {
        return { ok: false, error: '"name" is required (1 to 120 characters).' };
      }
      if (!Array.isArray(args.steps) || args.steps.length < 2 || args.steps.length > 8) {
        return { ok: false, error: '"steps" must be an array of 2 to 8 funnel steps.' };
      }
      const steps: McpFunnelStep[] = [];
      for (let i = 0; i < args.steps.length; i++) {
        const item = args.steps[i];
        if (!isPlainObject(item)) {
          return { ok: false, error: `steps[${i}] must be an object.` };
        }
        const stepUnknown = assertAllowedKeys(item, new Set(['label', 'type', 'matchRule']));
        if (stepUnknown) return { ok: false, error: `steps[${i}]: ${stepUnknown}` };
        const label = typeof item.label === 'string' ? item.label.trim() : '';
        const type = typeof item.type === 'string' ? item.type : '';
        const matchRule = typeof item.matchRule === 'string' ? item.matchRule.trim() : '';
        if (!label || label.length > 80) {
          return { ok: false, error: `steps[${i}].label must be 1 to 80 characters.` };
        }
        if (!FUNNEL_STEP_TYPES.has(type)) {
          return { ok: false, error: `steps[${i}].type must be "pageview" or "event".` };
        }
        if (!matchRule || matchRule.length > 256) {
          return { ok: false, error: `steps[${i}].matchRule must be 1 to 256 characters.` };
        }
        steps.push({ label, type: type as 'pageview' | 'event', matchRule });
      }
      return {
        ok: true,
        call: { name: 'create_funnel', args: { siteId, name: cleanName, steps } },
      };
    }

    case 'delete_funnel': {
      if (!options.allowWrites) {
        return {
          ok: false,
          error:
            'Tool "delete_funnel" requires a read_write API key (and --enable-writes or TRIMSTATS_MCP_ENABLE_WRITES=1 in stdio mode).',
        };
      }
      const unknown = assertAllowedKeys(args, new Set(['siteId', 'funnelId']));
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };
      const funnelId = validateRequiredUuid(args, 'funnelId');
      if (!funnelId) return { ok: false, error: '"funnelId" must be a valid UUID.' };
      return { ok: true, call: { name: 'delete_funnel', args: { siteId, funnelId } } };
    }

    case 'create_segment': {
      if (!options.allowWrites) {
        return {
          ok: false,
          error:
            'Tool "create_segment" requires a read_write API key (and --enable-writes or TRIMSTATS_MCP_ENABLE_WRITES=1 in stdio mode).',
        };
      }
      const unknown = assertAllowedKeys(args, new Set(['siteId', 'name', 'description', 'filters']));
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };
      const cleanName =
        typeof args.name === 'string'
          ? args.name.replace(/[\u0000-\u001f\u007f]/g, '').trim()
          : '';
      if (!cleanName || cleanName.length > 80) {
        return { ok: false, error: '"name" is required (1 to 80 characters).' };
      }

      let description: string | null | undefined;
      if (args.description !== undefined) {
        if (args.description === null) {
          description = null;
        } else if (typeof args.description === 'string') {
          const cleaned = args.description
            .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
            .trim();
          if (cleaned.length > 240) {
            return { ok: false, error: '"description" cannot exceed 240 characters.' };
          }
          description = cleaned.length > 0 ? cleaned : null;
        } else {
          return { ok: false, error: '"description" must be a string or null.' };
        }
      }

      if (!isPlainObject(args.filters)) {
        return { ok: false, error: '"filters" must be an object with at least one dimension filter.' };
      }
      const filterUnknown = assertAllowedKeys(args.filters, new Set(SEGMENT_DIMENSION_KEYS));
      if (filterUnknown) return { ok: false, error: `filters: ${filterUnknown}` };
      const seg = validateSegmentFilters(args.filters, 366, false);
      if (!seg.ok) return seg;
      const { from: _f, to: _t, ...cleanFilters } = seg.filters;
      if (Object.keys(cleanFilters).length === 0) {
        return { ok: false, error: '"filters" must include at least one segment filter.' };
      }

      return {
        ok: true,
        call: {
          name: 'create_segment',
          args: {
            siteId,
            name: cleanName,
            ...(description !== undefined ? { description } : {}),
            filters: cleanFilters,
          },
        },
      };
    }

    case 'delete_segment': {
      if (!options.allowWrites) {
        return {
          ok: false,
          error:
            'Tool "delete_segment" requires a read_write API key (and --enable-writes or TRIMSTATS_MCP_ENABLE_WRITES=1 in stdio mode).',
        };
      }
      const unknown = assertAllowedKeys(args, new Set(['siteId', 'segmentId']));
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };
      const segmentId = validateRequiredUuid(args, 'segmentId');
      if (!segmentId) return { ok: false, error: '"segmentId" must be a valid UUID.' };
      return { ok: true, call: { name: 'delete_segment', args: { siteId, segmentId } } };
    }

    case 'update_js_error_status': {
      if (!options.allowWrites) {
        return {
          ok: false,
          error:
            'Tool "update_js_error_status" requires a read_write API key (and --enable-writes or TRIMSTATS_MCP_ENABLE_WRITES=1 in stdio mode).',
        };
      }
      const unknown = assertAllowedKeys(args, new Set(['siteId', 'fingerprint', 'status']));
      if (unknown) return { ok: false, error: unknown };
      const siteId = validateRequiredUuid(args, 'siteId');
      if (!siteId) return { ok: false, error: '"siteId" must be a valid UUID.' };
      if (typeof args.fingerprint !== 'string' || !ERROR_FINGERPRINT_RE.test(args.fingerprint)) {
        return { ok: false, error: '"fingerprint" must be a 16-character lowercase hex string.' };
      }
      if (typeof args.status !== 'string' || !JS_ERROR_STATUSES.has(args.status)) {
        return { ok: false, error: '"status" must be one of open, resolved, or ignored.' };
      }
      return {
        ok: true,
        call: {
          name: 'update_js_error_status',
          args: {
            siteId,
            fingerprint: args.fingerprint,
            status: args.status as McpJsErrorStatus,
          },
        },
      };
    }

    default:
      return { ok: false, error: `Unknown tool: "${name}".` };
  }
}
