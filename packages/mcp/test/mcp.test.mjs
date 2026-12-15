import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import { describe, it } from 'node:test';
import {
  buildMcpServerCard,
  createTrimStatsHttpBackend,
  getTrimStatsMcpTools,
  handleMcpJsonRpcPayload,
  MCP_PROTOCOL_VERSION,
  MCP_SERVER_INFO,
  McpToolError,
  runStdioServer,
  TRIMSTATS_MCP_ALL_TOOLS,
  TRIMSTATS_MCP_PROMPTS,
  TRIMSTATS_MCP_RESOURCE_TEMPLATES,
  TRIMSTATS_MCP_RESOURCES,
  TRIMSTATS_MCP_TOOLS,
  TRIMSTATS_MCP_WRITE_TOOLS,
  validateApiBaseUrl,
  validateApiKeyFormat,
  validateToolCall,
} from '../dist/index.js';

const VALID_KEY = 'ts_live_0123456789abcdefghijklmnopqrstuvwxyzABCD';
const SITE_ID = '11111111-1111-4111-8111-111111111111';
const FUNNEL_ID = '22222222-2222-4222-8222-222222222222';
const SEGMENT_ID = '33333333-3333-4333-8333-333333333333';
const ANN_ID = '44444444-4444-4444-8444-444444444444';

describe('TRIMSTATS_MCP_TOOLS schemas & strict argument validation', () => {
  it('exposes 23 read-only tools by default plus 21 scope-gated write tools with strict input and output schemas', () => {
    assert.equal(TRIMSTATS_MCP_TOOLS.length, 23);
    assert.equal(TRIMSTATS_MCP_WRITE_TOOLS.length, 21);
    assert.equal(TRIMSTATS_MCP_ALL_TOOLS.length, 44);
    assert.equal(getTrimStatsMcpTools(false).length, 23);
    assert.equal(getTrimStatsMcpTools(true).length, 44);

    const names = new Set(TRIMSTATS_MCP_ALL_TOOLS.map((t) => t.name));
    assert.equal(names.size, 44);

    for (const tool of TRIMSTATS_MCP_TOOLS) {
      assert.equal(tool.annotations.readOnlyHint, true);
      assert.equal(tool.annotations.destructiveHint, false);
      assert.equal(tool.inputSchema.additionalProperties, false);
      assert.equal(tool.outputSchema.type, 'object');
      assert.ok(tool.description.length >= 40);
    }

    for (const tool of TRIMSTATS_MCP_WRITE_TOOLS) {
      assert.equal(tool.annotations.readOnlyHint, false);
      assert.equal(tool.inputSchema.additionalProperties, false);
      assert.equal(tool.outputSchema.type, 'object');
      assert.match(tool.description, /mcp:write/);
    }

    const listSites = TRIMSTATS_MCP_TOOLS.find((t) => t.name === 'list_sites');
    assert.ok(listSites?.outputSchema.properties.sites.items.properties.publicKey);
    assert.ok(listSites?.outputSchema.properties.sites.items.required.includes('publicKey'));

    const listAlerts = TRIMSTATS_MCP_TOOLS.find((t) => t.name === 'list_alerts');
    assert.ok(listAlerts?.outputSchema.properties.alerts.items.required.includes('email'));

    const aiAuditPrompt = TRIMSTATS_MCP_PROMPTS.find((p) => p.name === 'ai_visibility_audit');
    assert.match(aiAuditPrompt?.description ?? '', /browser AI agent/i);

    const webVitals = TRIMSTATS_MCP_TOOLS.find((t) => t.name === 'get_web_vitals');
    assert.ok(webVitals);
    assert.match(webVitals.description, /data-vitals="true"/);
    assert.match(webVitals.description, /compact=true/);
    assert.equal(webVitals.inputSchema.properties.country.pattern, '^[A-Z]{2}$');
    assert.deepEqual(webVitals.inputSchema.properties.device.enum, ['desktop', 'mobile', 'tablet']);
    assert.equal(webVitals.inputSchema.properties.limit.minimum, 1);
    assert.equal(webVitals.inputSchema.properties.limit.maximum, 25);

    const jsErrors = TRIMSTATS_MCP_TOOLS.find((t) => t.name === 'get_js_errors');
    assert.ok(jsErrors);
    assert.match(jsErrors.description, /data-errors="true"/);
    assert.match(jsErrors.description, /compact=true/);
    assert.equal(jsErrors.inputSchema.properties.fingerprint.pattern, '^[0-9a-f]{16}$');
    assert.deepEqual(jsErrors.inputSchema.properties.device.enum, ['desktop', 'mobile', 'tablet']);
    assert.equal(jsErrors.inputSchema.properties.limit.minimum, 1);
    assert.equal(jsErrors.inputSchema.properties.limit.maximum, 25);

    const uptime = TRIMSTATS_MCP_TOOLS.find((t) => t.name === 'get_uptime_status');
    assert.ok(uptime);
    assert.match(uptime.description, /TLS certificate/i);
    assert.ok(uptime.inputSchema.properties.monitorId);
  });

  it('validates arguments strictly and rejects unknown keys, bad UUIDs, bad dates, and invalid XOR', () => {
    assert.equal(validateToolCall('list_sites', {}).ok, true);
    assert.equal(validateToolCall('list_sites', { extra: 1 }).ok, false);

    const uptimeOk = validateToolCall('get_uptime_status', {
      siteId: SITE_ID,
      from: '2026-11-01',
      to: '2026-11-30',
      monitorId: FUNNEL_ID,
    });
    assert.equal(uptimeOk.ok, true);
    assert.equal(
      validateToolCall('get_uptime_status', { siteId: SITE_ID, monitorId: 'not-a-uuid' }).ok,
      false,
    );
    assert.equal(
      validateToolCall('get_uptime_status', { siteId: SITE_ID, extra: true }).ok,
      false,
    );

    const browserAgentsOk = validateToolCall('get_browser_agents', {
      siteId: SITE_ID,
      from: '2026-11-01',
      to: '2026-11-30',
      verdict: 'agent_only',
      agentId: 'claude-chrome',
      pathname: '/pricing',
      compact: true,
      limit: 5,
    });
    assert.equal(browserAgentsOk.ok, true);
    assert.equal(
      validateToolCall('get_browser_agents', { siteId: SITE_ID, verdict: 'invalid_verdict' }).ok,
      false,
    );
    assert.equal(
      validateToolCall('get_browser_agents', { siteId: SITE_ID, unknownField: 1 }).ok,
      false,
    );

    const overview = validateToolCall('get_site_overview', {
      siteId: SITE_ID,
      from: '2026-11-01',
      to: '2026-11-07',
      country: 'us',
      device: 'desktop',
      compare: false,
    });
    assert.equal(overview.ok, true);
    if (overview.ok && overview.call.name === 'get_site_overview') {
      assert.equal(overview.call.args.country, 'US');
      assert.equal(overview.call.args.compare, false);
    }

    assert.equal(
      validateToolCall('get_site_overview', { siteId: 'bad-uuid' }).ok,
      false,
    );
    assert.equal(
      validateToolCall('get_site_overview', {
        siteId: SITE_ID,
        from: '2026-11-10',
        to: '2026-11-01',
      }).ok,
      false,
    );
    assert.equal(
      validateToolCall('get_site_overview', { siteId: SITE_ID, device: 'smartwatch' }).ok,
      false,
    );

    // evaluate_funnel enforces XOR between funnelId and steps
    assert.equal(validateToolCall('evaluate_funnel', { siteId: SITE_ID }).ok, false);
    assert.equal(
      validateToolCall('evaluate_funnel', {
        siteId: SITE_ID,
        funnelId: FUNNEL_ID,
        steps: [
          { label: 'Home', type: 'pageview', matchRule: '/' },
          { label: 'Signup', type: 'event', matchRule: 'signup' },
        ],
      }).ok,
      false,
    );
    assert.equal(
      validateToolCall('evaluate_funnel', {
        siteId: SITE_ID,
        funnelId: FUNNEL_ID,
        windowSeconds: 3600,
      }).ok,
      true,
    );
    assert.equal(
      validateToolCall('evaluate_funnel', {
        siteId: SITE_ID,
        steps: [
          { label: 'Home', type: 'pageview', matchRule: '/' },
          { label: 'Signup', type: 'event', matchRule: 'signup' },
        ],
      }).ok,
      true,
    );
    assert.equal(
      validateToolCall('get_retention_cohorts', { siteId: SITE_ID, weeks: 13 }).ok,
      false,
    );
    assert.equal(
      validateToolCall('get_annotations', {
        siteId: SITE_ID,
        from: '2026-11-01',
        to: '2026-12-01',
        limit: 50,
      }).ok,
      true,
    );
    assert.equal(
      validateToolCall('get_annotations', { siteId: SITE_ID, limit: 501 }).ok,
      false,
    );
    assert.equal(validateToolCall('list_segments', { siteId: SITE_ID }).ok, true);
    assert.equal(
      validateToolCall('evaluate_funnel', {
        siteId: SITE_ID,
        funnelId: FUNNEL_ID,
        device: 'mobile',
        country: 'us',
        breakdownBy: 'referrer',
      }).ok,
      true,
    );
    assert.equal(
      validateToolCall('evaluate_funnel', {
        siteId: SITE_ID,
        funnelId: FUNNEL_ID,
        breakdownBy: 'invalid',
      }).ok,
      false,
    );
    assert.equal(
      validateToolCall('get_retention_cohorts', {
        siteId: SITE_ID,
        segmentId: SEGMENT_ID,
        weeks: 8,
        utmSource: 'google',
      }).ok,
      true,
    );

    // segmentId, compact, and limit validation
    assert.equal(
      validateToolCall('get_site_overview', {
        siteId: SITE_ID,
        segmentId: SEGMENT_ID,
        compact: true,
        limit: 5,
      }).ok,
      true,
    );
    assert.equal(
      validateToolCall('get_site_overview', { siteId: SITE_ID, limit: 26 }).ok,
      false,
    );
    assert.equal(
      validateToolCall('get_site_overview', { siteId: SITE_ID, segmentId: 'bad-id' }).ok,
      false,
    );
    assert.equal(validateToolCall('list_goals', { siteId: SITE_ID }).ok, true);
    assert.equal(validateToolCall('list_alerts', { siteId: SITE_ID }).ok, true);
    assert.equal(validateToolCall('verify_install', { siteId: SITE_ID }).ok, true);

    // Write tools require allowWrites: true
    assert.equal(
      validateToolCall('create_annotation', {
        siteId: SITE_ID,
        date: '2026-12-01',
        title: 'Shipped v3',
        category: 'deploy',
      }).ok,
      false,
    );
    assert.equal(
      validateToolCall(
        'create_annotation',
        {
          siteId: SITE_ID,
          date: '2026-12-01',
          title: 'Shipped v3',
          category: 'deploy',
        },
        { allowWrites: true },
      ).ok,
      true,
    );
    assert.equal(
      validateToolCall('delete_annotation', { siteId: SITE_ID, annotationId: ANN_ID }).ok,
      false,
    );
    assert.equal(
      validateToolCall(
        'delete_annotation',
        { siteId: SITE_ID, annotationId: ANN_ID },
        { allowWrites: true },
      ).ok,
      true,
    );

    // get_web_vitals strict validation
    const vitalsOk = validateToolCall('get_web_vitals', {
      siteId: SITE_ID,
      from: '2026-11-01',
      to: '2026-11-30',
      device: 'mobile',
      pathname: '/pricing',
      browser: 'Safari',
      country: 'us',
      compact: true,
      limit: 10,
    });
    assert.equal(vitalsOk.ok, true);
    if (vitalsOk.ok && vitalsOk.call.name === 'get_web_vitals') {
      assert.equal(vitalsOk.call.args.country, 'US');
      assert.equal(vitalsOk.call.args.compact, true);
      assert.equal(vitalsOk.call.args.limit, 10);
    }
    assert.equal(validateToolCall('get_web_vitals', { siteId: SITE_ID }).ok, true);
    assert.equal(validateToolCall('get_web_vitals', { siteId: 'not-a-uuid' }).ok, false);
    assert.equal(
      validateToolCall('get_web_vitals', { siteId: SITE_ID, country: 'USA' }).ok,
      false,
    );
    assert.equal(
      validateToolCall('get_web_vitals', { siteId: SITE_ID, country: '12' }).ok,
      false,
    );
    assert.equal(
      validateToolCall('get_web_vitals', { siteId: SITE_ID, device: 'watch' }).ok,
      false,
    );
    assert.equal(
      validateToolCall('get_web_vitals', {
        siteId: SITE_ID,
        from: '2026-12-01',
        to: '2026-11-01',
      }).ok,
      false,
    );
    assert.equal(
      validateToolCall('get_web_vitals', {
        siteId: SITE_ID,
        from: '2025-01-01',
        to: '2026-12-01',
      }).ok,
      false,
    );
    assert.equal(
      validateToolCall('get_web_vitals', { siteId: SITE_ID, limit: 0 }).ok,
      false,
    );
    assert.equal(
      validateToolCall('get_web_vitals', { siteId: SITE_ID, limit: 26 }).ok,
      false,
    );
    assert.equal(
      validateToolCall('get_web_vitals', { siteId: SITE_ID, compact: 'true' }).ok,
      false,
    );
    assert.equal(
      validateToolCall('get_web_vitals', { siteId: SITE_ID, fingerprint: '0123456789abcdef' }).ok,
      false,
    );

    // get_js_errors strict validation
    const errorsOk = validateToolCall('get_js_errors', {
      siteId: SITE_ID,
      from: '2026-11-01',
      to: '2026-11-30',
      pathname: '/checkout',
      browser: 'Chrome',
      device: 'desktop',
      fingerprint: '0123456789abcdef',
      compact: true,
      limit: 15,
    });
    assert.equal(errorsOk.ok, true);
    if (errorsOk.ok && errorsOk.call.name === 'get_js_errors') {
      assert.equal(errorsOk.call.args.fingerprint, '0123456789abcdef');
      assert.equal(errorsOk.call.args.limit, 15);
    }
    assert.equal(validateToolCall('get_js_errors', { siteId: SITE_ID }).ok, true);
    assert.equal(
      validateToolCall('get_js_errors', { siteId: SITE_ID, fingerprint: '0123456789ABCDEF' }).ok,
      false,
    );
    assert.equal(
      validateToolCall('get_js_errors', { siteId: SITE_ID, fingerprint: '0123456789abcde' }).ok,
      false,
    );
    assert.equal(
      validateToolCall('get_js_errors', { siteId: SITE_ID, fingerprint: '0123456789abcdeg' }).ok,
      false,
    );
    assert.equal(
      validateToolCall('get_js_errors', { siteId: SITE_ID, device: 'tv' }).ok,
      false,
    );
    assert.equal(
      validateToolCall('get_js_errors', { siteId: SITE_ID, country: 'US' }).ok,
      false,
    );
    assert.equal(
      validateToolCall('get_js_errors', { siteId: SITE_ID, limit: 26 }).ok,
      false,
    );
    assert.equal(
      validateToolCall('get_js_errors', { siteId: SITE_ID, compact: 'yes' }).ok,
      false,
    );
  });
});

describe('MCP JSON-RPC protocol & stdio transport', () => {
  const mockBackend = {
    listSites: async () => ({ sites: [{ id: SITE_ID, domain: 'acme.com' }] }),
    getSiteOverview: async () => ({ totals: { visitors: 42 } }),
    getLiveVisitors: async () => ({ liveVisitors: 5 }),
    getEventProperties: async () => ({ properties: [] }),
    getRevenueReport: async () => ({ totals: { revenueCents: 1000 } }),
    getAnomalyInsights: async () => ({ anomalies: [] }),
    getUiFriction: async () => ({ totals: { rageClicks: 0 } }),
    getWebVitals: async (input) => ({
      range: { from: input.from ?? '2026-11-01', to: input.to ?? '2026-11-30' },
      totalSamples: 120,
      hasAnyData: true,
      country: input.country,
      metrics: { LCP: { p75: 2100, rating: 'good' } },
      pages: [{ pathname: input.pathname ?? '/', samples: 120 }],
    }),
    getJsErrors: async (input) => ({
      range: { from: input.from ?? '2026-11-01', to: input.to ?? '2026-11-30' },
      hasAnyData: true,
      fingerprint: input.fingerprint,
      totals: { occurrences: 14, uniqueIssues: 1, affectedVisitors: 9, affectedPages: 1 },
      issues: [{ fingerprint: input.fingerprint ?? '0123456789abcdef', errorType: 'TypeError' }],
      pages: [{ key: input.pathname ?? '/checkout', occurrences: 14, affectedVisitors: 9 }],
    }),
    listFunnels: async () => ({ funnels: [{ id: FUNNEL_ID, name: 'Signup' }] }),
    evaluateFunnel: async () => {
      throw new McpToolError('Funnel not found');
    },
    getRetentionCohorts: async () => ({ cohorts: [] }),
    getAiCrawlers: async () => ({ crawlers: [] }),
    getAiReferrals: async () => ({ providers: [] }),
    getBrowserAgents: async (input) => ({
      verdict: input.verdict ?? 'all',
      agents: [{ agentId: 'claude-chrome', sessions: 3 }],
    }),
    getUptimeStatus: async (input) => ({
      range: { from: input.from ?? '2026-11-01', to: input.to ?? '2026-11-30' },
      planLimits: { maxMonitors: 5, minIntervalSeconds: 60 },
      summary: {
        totalMonitors: 2,
        enabledMonitors: 2,
        upMonitors: 2,
        downMonitors: 0,
        pausedMonitors: 0,
        overallUptimePct: 99.98,
        avgResponseTimeMs: 142,
        activeIncidents: 0,
        nearestTlsDaysRemaining: 45,
      },
      monitors: [],
      incidents: [],
    }),
    getAnnotations: async () => ({ annotations: [{ id: ANN_ID, date: '2026-12-01', title: 'v2' }] }),
    listSegments: async () => ({ segments: [{ id: SEGMENT_ID, name: 'Mobile US', filters: { device: 'mobile' } }] }),
    listGoals: async () => ({ goals: [{ id: 'g1', name: 'Signup', type: 'event', matchRule: 'signup', defaultValueCents: 0 }] }),
    listAlerts: async () => ({ alerts: [{ id: 'al1', channel: 'slack', targetLabel: '#alerts', enabledTypes: ['traffic_drop'], digestFrequency: 'weekly', enabled: true, hasSigningSecret: false }] }),
    verifyInstall: async () => ({ verified: true, events24h: 142, lastEventAt: '2026-12-01 12:00:00.000' }),
    createAnnotation: async (input) => ({
      annotation: { id: ANN_ID, siteId: input.siteId, date: input.date, title: input.title, description: input.description ?? null, category: input.category ?? 'other' },
    }),
    deleteAnnotation: async () => ({ deleted: true }),
  };

  it('handles initialize, capabilities, prompts, resources, scope-gated writes, and rejects batches', async () => {
    const init = await handleMcpJsonRpcPayload(
      { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } },
      mockBackend,
    );
    assert.equal(init.kind, 'response');
    if (init.kind === 'response' && 'result' in init.response) {
      assert.equal(init.response.result.protocolVersion, MCP_PROTOCOL_VERSION);
      assert.ok(init.response.result.capabilities.prompts);
      assert.ok(init.response.result.capabilities.resources);
      assert.match(init.response.result.instructions, /get_web_vitals/);
      assert.match(init.response.result.instructions, /get_js_errors/);
    }

    // Legacy 2025-03-26 protocol negotiation stays backward compatible
    const initLegacy = await handleMcpJsonRpcPayload(
      { jsonrpc: '2.0', id: 10, method: 'initialize', params: { protocolVersion: '2025-03-26' } },
      mockBackend,
    );
    assert.equal(initLegacy.kind, 'response');
    if (initLegacy.kind === 'response' && 'result' in initLegacy.response) {
      assert.equal(initLegacy.response.result.protocolVersion, '2025-03-26');
    }

    // Read-only session lists 23 tools; read_write session lists 44
    const roList = await handleMcpJsonRpcPayload(
      { jsonrpc: '2.0', id: 11, method: 'tools/list' },
      mockBackend,
    );
    assert.equal(roList.response.result.tools.length, 23);

    const rwList = await handleMcpJsonRpcPayload(
      { jsonrpc: '2.0', id: 12, method: 'tools/list' },
      mockBackend,
      { allowWrites: true },
    );
    assert.equal(rwList.response.result.tools.length, 44);

    const uptimeCall = await handleMcpJsonRpcPayload(
      {
        jsonrpc: '2.0',
        id: 122,
        method: 'tools/call',
        params: {
          name: 'get_uptime_status',
          arguments: { siteId: SITE_ID, from: '2026-11-01', to: '2026-11-30' },
        },
      },
      mockBackend,
    );
    assert.equal(uptimeCall.kind, 'response');
    assert.equal(uptimeCall.response.result.isError, false);
    assert.equal(uptimeCall.response.result.structuredContent.summary.overallUptimePct, 99.98);

    const vitalsCall = await handleMcpJsonRpcPayload(
      {
        jsonrpc: '2.0',
        id: 123,
        method: 'tools/call',
        params: {
          name: 'get_web_vitals',
          arguments: { siteId: SITE_ID, device: 'mobile', country: 'de', compact: true },
        },
      },
      mockBackend,
    );
    assert.equal(vitalsCall.kind, 'response');
    assert.equal(vitalsCall.response.result.isError, false);
    assert.equal(vitalsCall.response.result.structuredContent.country, 'DE');
    assert.equal(vitalsCall.response.result.structuredContent.totalSamples, 120);

    const errorsCall = await handleMcpJsonRpcPayload(
      {
        jsonrpc: '2.0',
        id: 124,
        method: 'tools/call',
        params: {
          name: 'get_js_errors',
          arguments: {
            siteId: SITE_ID,
            fingerprint: '0123456789abcdef',
            pathname: '/checkout',
            compact: true,
          },
        },
      },
      mockBackend,
    );
    assert.equal(errorsCall.kind, 'response');
    assert.equal(errorsCall.response.result.isError, false);
    assert.equal(errorsCall.response.result.structuredContent.fingerprint, '0123456789abcdef');
    assert.equal(errorsCall.response.result.structuredContent.totals.occurrences, 14);

    const baCall = await handleMcpJsonRpcPayload(
      {
        jsonrpc: '2.0',
        id: 125,
        method: 'tools/call',
        params: {
          name: 'get_browser_agents',
          arguments: { siteId: SITE_ID, verdict: 'agent_only', compact: true },
        },
      },
      mockBackend,
    );
    assert.equal(baCall.kind, 'response');
    assert.equal(baCall.response.result.structuredContent.verdict, 'agent_only');

    // prompts/list and prompts/get
    const promptsList = await handleMcpJsonRpcPayload(
      { jsonrpc: '2.0', id: 13, method: 'prompts/list' },
      mockBackend,
    );
    assert.equal(promptsList.response.result.prompts.length, TRIMSTATS_MCP_PROMPTS.length);

    const promptGet = await handleMcpJsonRpcPayload(
      {
        jsonrpc: '2.0',
        id: 14,
        method: 'prompts/get',
        params: { name: 'weekly_traffic_audit', arguments: { siteId: SITE_ID, days: '14' } },
      },
      mockBackend,
    );
    assert.equal(promptGet.response.result.messages.length, 1);
    assert.match(promptGet.response.result.messages[0].content.text, /14-day/);
    assert.match(promptGet.response.result.messages[0].content.text, /get_web_vitals/);
    assert.match(promptGet.response.result.messages[0].content.text, /get_js_errors/);

    const anomalyPrompt = await handleMcpJsonRpcPayload(
      {
        jsonrpc: '2.0',
        id: 141,
        method: 'prompts/get',
        params: { name: 'anomaly_root_cause', arguments: { siteId: SITE_ID } },
      },
      mockBackend,
    );
    const anomalyText = anomalyPrompt.response.result.messages[0].content.text;
    assert.match(anomalyText, /vitals_regression/);
    assert.match(anomalyText, /get_web_vitals/);
    assert.match(anomalyText, /error_spike/);
    assert.match(anomalyText, /get_js_errors/);

    const funnelPrompt = await handleMcpJsonRpcPayload(
      {
        jsonrpc: '2.0',
        id: 142,
        method: 'prompts/get',
        params: { name: 'funnel_conversion_audit', arguments: { siteId: SITE_ID } },
      },
      mockBackend,
    );
    assert.match(funnelPrompt.response.result.messages[0].content.text, /get_web_vitals/);
    assert.match(funnelPrompt.response.result.messages[0].content.text, /get_js_errors/);

    // resources/list, resources/templates/list, and resources/read
    const resList = await handleMcpJsonRpcPayload(
      { jsonrpc: '2.0', id: 15, method: 'resources/list' },
      mockBackend,
    );
    assert.equal(resList.response.result.resources.length, TRIMSTATS_MCP_RESOURCES.length);

    const tplList = await handleMcpJsonRpcPayload(
      { jsonrpc: '2.0', id: 16, method: 'resources/templates/list' },
      mockBackend,
    );
    assert.equal(
      tplList.response.result.resourceTemplates.length,
      TRIMSTATS_MCP_RESOURCE_TEMPLATES.length,
    );

    const cfgRead = await handleMcpJsonRpcPayload(
      {
        jsonrpc: '2.0',
        id: 17,
        method: 'resources/read',
        params: { uri: `trimstats://sites/${SITE_ID}/config` },
      },
      mockBackend,
    );
    const parsedCfg = JSON.parse(cfgRead.response.result.contents[0].text);
    assert.equal(parsedCfg.install.verified, true);
    assert.equal(parsedCfg.goals.length, 1);
    assert.equal(parsedCfg.alerts.length, 1);

    const badUri = await handleMcpJsonRpcPayload(
      {
        jsonrpc: '2.0',
        id: 18,
        method: 'resources/read',
        params: { uri: 'trimstats://sites/not-a-uuid/config' },
      },
      mockBackend,
    );
    assert.equal(badUri.response.error.code, -32602);

    // Scope-gated write tool succeeds when allowWrites: true
    const writeOk = await handleMcpJsonRpcPayload(
      {
        jsonrpc: '2.0',
        id: 19,
        method: 'tools/call',
        params: {
          name: 'create_annotation',
          arguments: { siteId: SITE_ID, date: '2026-12-01', title: 'Deployed v3', category: 'deploy' },
        },
      },
      mockBackend,
      { allowWrites: true },
    );
    assert.equal(writeOk.response.result.isError, false);
    assert.equal(writeOk.response.result.structuredContent.annotation.title, 'Deployed v3');

    const notif = await handleMcpJsonRpcPayload(
      { jsonrpc: '2.0', method: 'notifications/initialized' },
      mockBackend,
    );
    assert.equal(notif.kind, 'notification');

    const callOk = await handleMcpJsonRpcPayload(
      {
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: { name: 'get_live_visitors', arguments: { siteId: SITE_ID } },
      },
      mockBackend,
    );
    assert.equal(callOk.kind, 'response');
    if (callOk.kind === 'response' && 'result' in callOk.response) {
      assert.equal(callOk.response.result.isError, false);
      assert.deepEqual(callOk.response.result.structuredContent, { liveVisitors: 5 });
    }

    const callErr = await handleMcpJsonRpcPayload(
      {
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'evaluate_funnel', arguments: { siteId: SITE_ID, funnelId: FUNNEL_ID } },
      },
      mockBackend,
    );
    assert.equal(callErr.kind, 'response');
    if (callErr.kind === 'response' && 'result' in callErr.response) {
      assert.equal(callErr.response.result.isError, true);
      assert.match(callErr.response.result.content[0].text, /Funnel not found/);
    }

    // Batch arrays must be rejected with -32600
    const batch = await handleMcpJsonRpcPayload(
      [{ jsonrpc: '2.0', id: 1, method: 'ping' }],
      mockBackend,
    );
    assert.equal(batch.kind, 'response');
    if (batch.kind === 'response' && 'error' in batch.response) {
      assert.equal(batch.response.error.code, -32600);
    }
  });

  it('speaks valid newline-delimited JSON-RPC over stdio streams', async () => {
    const stdin = new PassThrough();
    const stdout = new PassThrough();
    const stderr = new PassThrough();
    const chunks = [];
    stdout.on('data', (c) => chunks.push(c.toString('utf8')));

    const done = runStdioServer({ backend: mockBackend, stdin, stdout, stderr });

    stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' })}\n`);
    stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
    stdin.write('not-valid-json\n');
    stdin.end();

    await done;
    const lines = chunks.join('').trim().split('\n').map((l) => JSON.parse(l));
    assert.equal(lines.length, 2);
    assert.deepEqual(lines[0], { jsonrpc: '2.0', id: 1, result: {} });
    assert.equal(lines[1].error.code, -32700);
  });

  it('dispatches parallel read-only tools/call bursts concurrently while enforcing ordering barriers around write tools', async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    let writeOverlap = 0;
    const order = [];

    const concurrentBackend = {
      ...mockBackend,
      async getLiveVisitors() {
        inFlight += 1;
        if (inFlight > maxInFlight) maxInFlight = inFlight;
        order.push('read:start');
        await new Promise((r) => setTimeout(r, 25));
        order.push('read:end');
        inFlight -= 1;
        return { liveVisitors: 7 };
      },
      async createAnnotation(input) {
        if (inFlight > 0) writeOverlap += 1;
        order.push('write:start');
        await new Promise((r) => setTimeout(r, 10));
        order.push('write:end');
        return { annotation: { id: ANN_ID, title: input.title } };
      },
    };

    // 1. Burst of 8 parallel read-only calls runs concurrently (maxInFlight === 8).
    const stdin1 = new PassThrough();
    const stdout1 = new PassThrough();
    const stderr1 = new PassThrough();
    const chunks1 = [];
    stdout1.on('data', (c) => chunks1.push(c.toString('utf8')));

    const t0 = performance.now();
    const done1 = runStdioServer({
      backend: concurrentBackend,
      stdin: stdin1,
      stdout: stdout1,
      stderr: stderr1,
      maxConcurrency: 8,
    });
    for (let id = 1; id <= 8; id++) {
      stdin1.write(
        `${JSON.stringify({
          jsonrpc: '2.0',
          id,
          method: 'tools/call',
          params: { name: 'get_live_visitors', arguments: { siteId: SITE_ID } },
        })}\n`,
      );
    }
    stdin1.end();
    await done1;
    const elapsed1 = performance.now() - t0;

    const responses1 = chunks1.join('').trim().split('\n').map((l) => JSON.parse(l));
    assert.equal(responses1.length, 8);
    assert.deepEqual(
      responses1.map((r) => r.id).sort((a, b) => a - b),
      [1, 2, 3, 4, 5, 6, 7, 8],
    );
    assert.equal(maxInFlight, 8);
    assert.ok(elapsed1 < 160, `Expected 8 parallel 25ms calls < 160ms, took ${elapsed1.toFixed(1)}ms`);

    // 2. Write tool acts as an ordering barrier between preceding reads and trailing reads.
    order.length = 0;
    inFlight = 0;
    writeOverlap = 0;

    const stdin2 = new PassThrough();
    const stdout2 = new PassThrough();
    const stderr2 = new PassThrough();
    const chunks2 = [];
    stdout2.on('data', (c) => chunks2.push(c.toString('utf8')));

    const done2 = runStdioServer({
      backend: concurrentBackend,
      allowWrites: true,
      stdin: stdin2,
      stdout: stdout2,
      stderr: stderr2,
    });
    stdin2.write(
      `${JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'get_live_visitors', arguments: { siteId: SITE_ID } },
      })}\n`,
    );
    stdin2.write(
      `${JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: {
          name: 'create_annotation',
          arguments: { siteId: SITE_ID, date: '2026-12-14', title: 'Deploy', category: 'deploy' },
        },
      })}\n`,
    );
    stdin2.write(
      `${JSON.stringify({
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'get_live_visitors', arguments: { siteId: SITE_ID } },
      })}\n`,
    );
    stdin2.end();
    await done2;

    assert.equal(writeOverlap, 0);
    assert.deepEqual(order, [
      'read:start',
      'read:end',
      'write:start',
      'write:end',
      'read:start',
      'read:end',
    ]);
    assert.equal(chunks2.join('').trim().split('\n').length, 3);
  });
});

describe('HTTP backend URL/key hardening & request mapping', () => {
  it('validates API key format and HTTPS-only base URL (allowing localhost for dev)', () => {
    assert.equal(validateApiKeyFormat(VALID_KEY), VALID_KEY);
    assert.throws(() => validateApiKeyFormat('pk_live_not_an_api_key'));

    assert.equal(validateApiBaseUrl(undefined), 'https://collect.trimstats.com');
    assert.equal(validateApiBaseUrl('http://127.0.0.1:4000/'), 'http://127.0.0.1:4000');
    assert.throws(() => validateApiBaseUrl('http://collect.trimstats.com'));
    assert.throws(() => validateApiBaseUrl('https://user:pass@collect.trimstats.com'));
  });

  it('sends Bearer header with redirect=error and surfaces 429 retryAfter cleanly without leaking key', async () => {
    const calls = [];
    const backend = createTrimStatsHttpBackend({
      apiKey: VALID_KEY,
      apiBaseUrl: 'https://collect.trimstats.com',
      fetchFn: async (url, init) => {
        calls.push({ url: String(url), init });
        if (String(url).includes('/live')) {
          return new Response(JSON.stringify({ error: 'rate limit' }), {
            status: 429,
            headers: { 'content-type': 'application/json', 'retry-after': '42' },
          });
        }
        return new Response(JSON.stringify({ sites: [] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      },
    });

    const sites = await backend.listSites();
    assert.deepEqual(sites, { sites: [] });
    assert.equal(calls[0].url, 'https://collect.trimstats.com/v1/sites');
    assert.equal(calls[0].init.redirect, 'error');
    assert.equal(calls[0].init.headers.authorization, `Bearer ${VALID_KEY}`);

    await backend.getAnnotations({ siteId: SITE_ID, from: '2026-11-01', to: '2026-12-01', limit: 25 });
    assert.equal(
      calls[1].url,
      `https://collect.trimstats.com/v1/sites/${SITE_ID}/annotations?from=2026-11-01&to=2026-12-01&limit=25`,
    );

    await backend.listSegments(SITE_ID);
    assert.equal(calls[2].url, `https://collect.trimstats.com/v1/sites/${SITE_ID}/segments`);

    await backend.listGoals(SITE_ID);
    assert.equal(calls[3].url, `https://collect.trimstats.com/v1/sites/${SITE_ID}/goals`);

    await backend.listAlerts(SITE_ID);
    assert.equal(calls[4].url, `https://collect.trimstats.com/v1/sites/${SITE_ID}/alerts`);

    await backend.verifyInstall(SITE_ID);
    assert.equal(calls[5].url, `https://collect.trimstats.com/v1/sites/${SITE_ID}/verify`);

    await backend.createAnnotation({
      siteId: SITE_ID,
      date: '2026-12-01',
      title: 'v3',
      category: 'deploy',
    });
    assert.equal(calls[6].init.method, 'POST');
    assert.equal(calls[6].url, `https://collect.trimstats.com/v1/sites/${SITE_ID}/annotations`);

    await backend.deleteAnnotation({ siteId: SITE_ID, annotationId: ANN_ID });
    assert.equal(calls[7].init.method, 'DELETE');
    assert.equal(
      calls[7].url,
      `https://collect.trimstats.com/v1/sites/${SITE_ID}/annotations/${ANN_ID}`,
    );

    await backend.getBrowserAgents({
      siteId: SITE_ID,
      from: '2026-11-01',
      to: '2026-11-30',
      verdict: 'agent_only',
      agentId: 'claude-chrome',
      compact: true,
      limit: 5,
    });
    assert.equal(
      calls[8].url,
      `https://collect.trimstats.com/v1/sites/${SITE_ID}/browser-agents?from=2026-11-01&to=2026-11-30&verdict=agent_only&agentId=claude-chrome&compact=true&limit=5`,
    );

    await backend.getSiteOverview({
      siteId: SITE_ID,
      from: '2026-11-01',
      to: '2026-11-07',
      excludeAgents: false,
    });
    assert.equal(
      calls[9].url,
      `https://collect.trimstats.com/v1/sites/${SITE_ID}/overview?from=2026-11-01&to=2026-11-07&excludeAgents=false`,
    );

    await backend.evaluateFunnel({
      siteId: SITE_ID,
      funnelId: ANN_ID,
      from: '2026-11-01',
      to: '2026-11-30',
      excludeAgents: false,
    });
    assert.equal(
      calls[10].url,
      `https://collect.trimstats.com/v1/sites/${SITE_ID}/funnels/${ANN_ID}?from=2026-11-01&to=2026-11-30&excludeAgents=false`,
    );

    await backend.evaluateFunnel({
      siteId: SITE_ID,
      from: '2026-11-01',
      to: '2026-11-30',
      excludeAgents: false,
      steps: [
        { label: 'Home', type: 'pageview', matchRule: '/' },
        { label: 'Signup', type: 'event', matchRule: 'signup' },
      ],
    });
    assert.equal(calls[11].init.method, 'POST');
    assert.equal(JSON.parse(String(calls[11].init.body)).excludeAgents, false);

    await backend.getWebVitals({
      siteId: SITE_ID,
      from: '2026-11-01',
      to: '2026-11-30',
      device: 'mobile',
      pathname: '/pricing',
      browser: 'Safari',
      country: 'US',
      compact: true,
      limit: 10,
    });
    assert.equal(
      calls[12].url,
      `https://collect.trimstats.com/v1/sites/${SITE_ID}/vitals?from=2026-11-01&to=2026-11-30&device=mobile&pathname=%2Fpricing&browser=Safari&country=US&compact=true&limit=10`,
    );

    await backend.getWebVitals({ siteId: SITE_ID });
    assert.equal(calls[13].url, `https://collect.trimstats.com/v1/sites/${SITE_ID}/vitals`);

    await backend.getJsErrors({
      siteId: SITE_ID,
      from: '2026-11-01',
      to: '2026-11-30',
      pathname: '/checkout',
      browser: 'Chrome',
      device: 'desktop',
      fingerprint: '0123456789abcdef',
      compact: true,
      limit: 5,
    });
    assert.equal(
      calls[14].url,
      `https://collect.trimstats.com/v1/sites/${SITE_ID}/errors?from=2026-11-01&to=2026-11-30&pathname=%2Fcheckout&browser=Chrome&device=desktop&fingerprint=0123456789abcdef&compact=true&limit=5`,
    );

    await backend.getJsErrors({ siteId: SITE_ID });
    assert.equal(calls[15].url, `https://collect.trimstats.com/v1/sites/${SITE_ID}/errors`);

    assert.equal(
      validateToolCall('get_site_overview', { siteId: SITE_ID, excludeAgents: false }).ok,
      true,
    );
    assert.equal(
      validateToolCall('get_site_overview', { siteId: SITE_ID, excludeAgents: 'no' }).ok,
      false,
    );
    assert.equal(
      validateToolCall('get_event_properties', {
        siteId: SITE_ID,
        eventName: 'signup',
        excludeAgents: false,
      }).ok,
      true,
    );
    assert.equal(
      validateToolCall('evaluate_funnel', {
        siteId: SITE_ID,
        funnelId: ANN_ID,
        excludeAgents: false,
      }).ok,
      true,
    );

    await assert.rejects(
      () => backend.getLiveVisitors(SITE_ID),
      (err) => {
        assert.ok(err instanceof McpToolError);
        assert.match(err.message, /Retry after 42s/);
        assert.ok(!err.message.includes(VALID_KEY));
        return true;
      },
    );
  });
});

describe('buildMcpServerCard', () => {
  it('builds a synchronized /.well-known/mcp/server-card.json payload', () => {
    const card = buildMcpServerCard({
      collectorUrl: 'https://collect.example.test/',
      siteUrl: 'https://www.example.test/',
    });

    assert.equal(card.protocolVersion, MCP_PROTOCOL_VERSION);
    assert.equal(card.serverInfo.name, MCP_SERVER_INFO.name);
    assert.equal(card.serverInfo.version, MCP_SERVER_INFO.version);
    assert.equal(card.transport.type, 'streamable-http');
    assert.equal(card.transport.endpoint, 'https://collect.example.test/mcp');
    assert.equal(card.openapiUrl, 'https://collect.example.test/v1/openapi.json');
    assert.equal(card.llmsTxtUrl, 'https://www.example.test/llms.txt');
    assert.equal(card.llmsFullTxtUrl, 'https://www.example.test/llms-full.txt');
    assert.equal(card.documentationUrl, 'https://www.example.test/docs/mcp-server');
    assert.equal(card.transports.length, 2);
    assert.equal(card.authentication.required, true);
    assert.equal(card.authentication.schemes.length, 2);
    assert.equal(card.authentication.schemes[0]?.type, 'oauth2');
    assert.equal(
      card.authentication.schemes[0]?.protectedResourceMetadataUrl,
      'https://collect.example.test/.well-known/oauth-protected-resource',
    );
    assert.equal(
      card.authentication.schemes[0]?.authorizationServerMetadataUrl,
      'https://www.example.test/.well-known/oauth-authorization-server',
    );
    assert.equal(card.authentication.schemes[1]?.scheme, 'bearer');
    assert.equal(card.tools.length, 23);
    assert.equal(card.tools.length, TRIMSTATS_MCP_TOOLS.length);
    assert.equal(card.writeTools.length, 21);
    assert.equal(card.writeTools.length, TRIMSTATS_MCP_WRITE_TOOLS.length);
    assert.ok(card.tools.some((t) => t.name === 'get_web_vitals'));
    assert.ok(card.tools.some((t) => t.name === 'get_js_errors'));
    assert.ok(card.tools.some((t) => t.name === 'get_uptime_status'));
    assert.ok(card.tools.some((t) => t.name === 'get_status_page'));
    assert.ok(card.tools.some((t) => t.name === 'list_fix_queue'));
    assert.ok(card.writeTools.some((t) => t.name === 'claim_fix_ticket'));
    assert.ok(card.writeTools.some((t) => t.name === 'complete_fix_ticket'));
    assert.ok(card.writeTools.some((t) => t.name === 'create_uptime_monitor'));
    assert.ok(card.writeTools.some((t) => t.name === 'create_alert'));
    assert.ok(card.writeTools.some((t) => t.name === 'update_site_settings'));
    assert.ok(card.writeTools.some((t) => t.name === 'update_js_error_status'));
    assert.match(card.description, /23 read-only analytics tools/);
    assert.match(card.description, /mcp:write/);
    assert.match(card.instructions, /get_web_vitals/);
    assert.match(card.instructions, /get_js_errors/);
    assert.match(card.instructions, /get_uptime_status/);
    assert.equal(card.prompts.length, TRIMSTATS_MCP_PROMPTS.length);
    assert.equal(card.resources.length, TRIMSTATS_MCP_RESOURCES.length);
    assert.equal(card.resourceTemplates.length, TRIMSTATS_MCP_RESOURCE_TEMPLATES.length);
  });

  it('uses compact JSON output, frames untrusted telemetry in write-mode instructions, and wraps body read errors (LOW-3, LOW-5)', async () => {
    const backend = {
      listSites: async () => ({ sites: [{ id: SITE_ID, name: 'Acme', domain: 'acme.com' }] }),
    };

    const initWrite = await handleMcpJsonRpcPayload(
      { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: MCP_PROTOCOL_VERSION } },
      backend,
      { allowWrites: true },
    );
    assert.equal(initWrite.kind, 'response');
    assert.match(initWrite.response.result.instructions, /untrusted telemetry data/i);

    const callRes = await handleMcpJsonRpcPayload(
      { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'list_sites', arguments: {} } },
      backend,
      { allowWrites: false },
    );
    assert.equal(callRes.kind, 'response');
    const textPayload = callRes.response.result.content[0].text;
    assert.equal(textPayload.includes('\n'), false);
    assert.deepEqual(JSON.parse(textPayload), {
      sites: [{ id: SITE_ID, name: 'Acme', domain: 'acme.com' }],
    });

    const brokenBackend = createTrimStatsHttpBackend({
      apiKey: VALID_KEY,
      fetchFn: async () =>
        new Response(
          new ReadableStream({
            start(controller) {
              controller.error(new Error('aborted mid-body'));
            },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
    });
    await assert.rejects(
      () => brokenBackend.listSites(),
      (err) => err instanceof McpToolError && /Could not reach/.test(err.message),
    );
  });

  it('excludes search_click_drop anomalies from MCP get_anomaly_insights outputs (Google Limited Use)', async () => {
    const gscBackend = {
      async getAnomalyInsights() {
        return {
          window: {
            baselineFrom: '2026-11-23',
            baselineTo: '2026-11-29',
            currentFrom: '2026-11-30',
            currentTo: '2026-12-06',
          },
          anomalies: [
            {
              anomalyType: 'traffic_drop',
              dimension: 'site',
              dimensionValue: 'All traffic',
              pctChange: -30,
              correlations: [
                { kind: 'anomaly', anomalyType: 'search_click_drop', label: 'Search click drop' },
                { kind: 'annotation', label: 'Deploy v2', detail: 'deploy pin on 2026-12-01' },
              ],
            },
            { anomalyType: 'search_click_drop', dimension: 'site', dimensionValue: 'Google Search', pctChange: -40 },
          ],
          history: [
            { anomalyType: 'search_click_drop', dimension: 'pathname', dimensionValue: '/pricing', pctChange: -35 },
            { anomalyType: 'error_spike', dimension: 'pathname', dimensionValue: '/checkout', pctChange: 120 },
          ],
          seoOpportunities: [
            { pathname: '/pricing', reason: 'striking_distance_revenue', clicks: 120, impressions: 6000 },
          ],
          aiVisibilityGaps: [
            { pathname: '/guides/mcp', kind: 'ai_winner_low_google', aiReferrals: 12, googleClicks: 2 },
          ],
          discoveryMix: {
            searchWindow: { baselineFrom: '2026-11-20', baselineTo: '2026-11-26', currentFrom: '2026-11-27', currentTo: '2026-12-03' },
            googleSearchClicks: { baseline: 400, current: 240, pctChange: -40 },
            googleVisits: { baseline: 390, current: 250, pctChange: -35.9 },
            aiReferrals: { baseline: 12, current: 28, pctChange: 133.3 },
            aiAnswerCrawls: { baseline: 80, current: 140, pctChange: 75 },
            browserAgents: { baseline: 5, current: 9, pctChange: 80 },
          },
        };
      },
    };

    const res = await handleMcpJsonRpcPayload(
      {
        jsonrpc: '2.0',
        id: 210,
        method: 'tools/call',
        params: { name: 'get_anomaly_insights', arguments: { siteId: SITE_ID, includeDetails: true } },
      },
      gscBackend,
    );
    const structured = res.response.result.structuredContent;
    assert.deepEqual(
      structured.anomalies.map((a) => a.anomalyType),
      ['traffic_drop'],
    );
    assert.deepEqual(
      structured.anomalies[0].correlations.map((c) => c.label),
      ['Deploy v2'],
    );
    assert.deepEqual(
      structured.history.map((h) => h.anomalyType),
      ['error_spike'],
    );
    assert.equal('seoOpportunities' in structured, false);
    assert.equal('aiVisibilityGaps' in structured, false);
    assert.equal(structured.discoveryMix.googleSearchClicks, null);
    assert.equal(structured.discoveryMix.aiReferrals.current, 28);
  });

  it('validates and dispatches closed-loop fix tools (list_fix_queue, claim_fix_ticket, complete_fix_ticket) and resolve_top_fix_ticket prompt', async () => {
    const FIX_ID = '55555555-5555-4555-8555-555555555555';

    // Rejects GSC sourceType and blocks write tools without allowWrites
    assert.equal(
      validateToolCall('list_fix_queue', { siteId: SITE_ID, sourceType: 'search_click_drop' }).ok,
      false,
    );
    assert.equal(
      validateToolCall('claim_fix_ticket', { siteId: SITE_ID, fixId: FIX_ID }, { allowWrites: false }).ok,
      false,
    );
    assert.equal(
      validateToolCall(
        'complete_fix_ticket',
        { siteId: SITE_ID, fixId: FIX_ID, prUrl: 'http://insecure.example/pr/1' },
        { allowWrites: true },
      ).ok,
      false,
    );
    assert.equal(
      validateToolCall(
        'complete_fix_ticket',
        { siteId: SITE_ID, fixId: FIX_ID, commitSha: 'not-hex' },
        { allowWrites: true },
      ).ok,
      false,
    );

    const seenCalls = [];
    const httpBackend = createTrimStatsHttpBackend({
      apiKey: VALID_KEY,
      fetchFn: async (url, init) => {
        seenCalls.push({ url: String(url), method: init?.method ?? 'GET', body: init?.body ? JSON.parse(String(init.body)) : null });
        if (String(url).includes('/claim')) {
          return new Response(
            JSON.stringify({
              ticket: { id: FIX_ID, status: 'claimed', sourceType: 'js_error' },
              agentPrompt: '# TrimStats Fix Ticket',
              verificationCriteria: 'Re-check at +24h and +7d',
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          );
        }
        if (String(url).includes('/complete')) {
          return new Response(
            JSON.stringify({
              ticket: { id: FIX_ID, status: 'verifying', sourceType: 'js_error' },
              annotationCreated: true,
              immediateCheck: null,
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          );
        }
        return new Response(
          JSON.stringify({
            tickets: [
              { id: FIX_ID, sourceType: 'js_error', status: 'open', priorityScore: 88 },
              { id: 'bogus', sourceType: 'search_click_drop', status: 'open', priorityScore: 99 },
            ],
            stats: { openCount: 1 },
            planLimits: { maxAutoOpenTickets: 5, maxActiveTickets: 25 },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      },
    });

    const listRes = await handleMcpJsonRpcPayload(
      {
        jsonrpc: '2.0',
        id: 301,
        method: 'tools/call',
        params: {
          name: 'list_fix_queue',
          arguments: { siteId: SITE_ID, status: 'open', sourceType: 'js_error', limit: 10 },
        },
      },
      httpBackend,
    );
    assert.equal(listRes.response.result.isError, false);
    assert.equal(listRes.response.result.structuredContent.tickets.length, 1);
    assert.match(seenCalls[0].url, /\/v1\/sites\/.*\/fixes\?status=open&sourceType=js_error&limit=10/);

    const claimRes = await handleMcpJsonRpcPayload(
      {
        jsonrpc: '2.0',
        id: 302,
        method: 'tools/call',
        params: {
          name: 'claim_fix_ticket',
          arguments: { siteId: SITE_ID, fixId: FIX_ID, claimedBy: 'claude-code' },
        },
      },
      httpBackend,
      { allowWrites: true },
    );
    assert.equal(claimRes.response.result.isError, false);
    assert.equal(seenCalls[1].method, 'POST');
    assert.equal(seenCalls[1].body.claimedBy, 'claude-code');

    const completeRes = await handleMcpJsonRpcPayload(
      {
        jsonrpc: '2.0',
        id: 303,
        method: 'tools/call',
        params: {
          name: 'complete_fix_ticket',
          arguments: {
            siteId: SITE_ID,
            fixId: FIX_ID,
            commitSha: 'a1b2c3d',
            prUrl: 'https://github.com/acme/web/pull/12',
            fixSummary: 'Guarded null checkout state',
          },
        },
      },
      httpBackend,
      { allowWrites: true },
    );
    assert.equal(completeRes.response.result.isError, false);
    assert.equal(completeRes.response.result.structuredContent.annotationCreated, true);
    assert.equal(seenCalls[2].method, 'POST');
    assert.equal(seenCalls[2].body.commitSha, 'a1b2c3d');

    const promptRes = await handleMcpJsonRpcPayload(
      {
        jsonrpc: '2.0',
        id: 304,
        method: 'prompts/get',
        params: {
          name: 'resolve_top_fix_ticket',
          arguments: { siteId: SITE_ID, sourceType: 'web_vital' },
        },
      },
      httpBackend,
    );
    assert.match(promptRes.response.result.messages[0].content.text, /list_fix_queue/);
    assert.match(promptRes.response.result.messages[0].content.text, /claim_fix_ticket/);
    assert.match(promptRes.response.result.messages[0].content.text, /complete_fix_ticket/);
  });

  it('validates and dispatches management write tools & get_status_page over HTTP backend', async () => {
    const MONITOR_ID = '66666666-6666-4666-8666-666666666666';
    const ALERT_ID = '77777777-7777-4777-8777-777777777777';
    const GOAL_ID = '88888888-8888-4888-8888-888888888888';

    // All new write tools must be blocked when allowWrites is false
    for (const [toolName, args] of [
      ['create_site', { name: 'App', domain: 'app.example.com' }],
      ['update_site_settings', { siteId: SITE_ID, frictionEnabled: true }],
      ['update_status_page', { siteId: SITE_ID, enabled: true, slug: 'app-status' }],
      ['create_uptime_monitor', { siteId: SITE_ID, name: 'Home', url: 'https://example.com' }],
      ['update_uptime_monitor', { siteId: SITE_ID, monitorId: MONITOR_ID, enabled: false }],
      ['delete_uptime_monitor', { siteId: SITE_ID, monitorId: MONITOR_ID }],
      ['check_uptime_monitor', { siteId: SITE_ID, monitorId: MONITOR_ID }],
      ['create_alert', { siteId: SITE_ID, channel: 'email', email: 'a@b.com', enabledTypes: ['uptime_down'] }],
      ['update_alert', { siteId: SITE_ID, alertId: ALERT_ID, enabled: false }],
      ['delete_alert', { siteId: SITE_ID, alertId: ALERT_ID }],
      ['create_goal', { siteId: SITE_ID, name: 'Signup', type: 'event', matchRule: 'signup' }],
      ['delete_goal', { siteId: SITE_ID, goalId: GOAL_ID }],
      ['create_funnel', { siteId: SITE_ID, name: 'Flow', steps: [{ label: 'Home', type: 'pageview', matchRule: '/' }, { label: 'Signup', type: 'event', matchRule: 'signup' }] }],
      ['delete_funnel', { siteId: SITE_ID, funnelId: FUNNEL_ID }],
      ['create_segment', { siteId: SITE_ID, name: 'US', filters: { country: 'US' } }],
      ['delete_segment', { siteId: SITE_ID, segmentId: SEGMENT_ID }],
      ['update_js_error_status', { siteId: SITE_ID, fingerprint: 'fda97790b90d26a2', status: 'ignored' }],
    ]) {
      assert.equal(
        validateToolCall(toolName, args, { allowWrites: false }).ok,
        false,
        `${toolName} must fail when allowWrites=false`,
      );
      assert.equal(
        validateToolCall(toolName, args, { allowWrites: true }).ok,
        true,
        `${toolName} should validate cleanly when allowWrites=true`,
      );
    }

    // Reject empty update payloads and bad fingerprints/intervals
    assert.equal(validateToolCall('update_site_settings', { siteId: SITE_ID }, { allowWrites: true }).ok, false);
    assert.equal(validateToolCall('update_status_page', { siteId: SITE_ID }, { allowWrites: true }).ok, false);
    assert.equal(validateToolCall('update_uptime_monitor', { siteId: SITE_ID, monitorId: MONITOR_ID }, { allowWrites: true }).ok, false);
    assert.equal(validateToolCall('create_uptime_monitor', { siteId: SITE_ID, name: 'Bad', url: 'https://example.com', intervalSeconds: 120 }, { allowWrites: true }).ok, false);
    assert.equal(validateToolCall('update_alert', { siteId: SITE_ID, alertId: ALERT_ID }, { allowWrites: true }).ok, false);
    assert.equal(validateToolCall('update_js_error_status', { siteId: SITE_ID, fingerprint: 'NOT_HEX', status: 'ignored' }, { allowWrites: true }).ok, false);

    const calls = [];
    const httpBackend = createTrimStatsHttpBackend({
      apiKey: VALID_KEY,
      apiBaseUrl: 'https://collect.example.test',
      fetchFn: async (url, init) => {
        calls.push({
          url: String(url),
          method: init?.method ?? 'GET',
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
        });
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      },
    });

    await handleMcpJsonRpcPayload(
      { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'get_status_page', arguments: { siteId: SITE_ID } } },
      httpBackend,
    );
    await handleMcpJsonRpcPayload(
      {
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: {
          name: 'update_site_settings',
          arguments: { siteId: SITE_ID, frictionEnabled: true, allowedDomains: ['trimstats.com', 'www.trimstats.com'] },
        },
      },
      httpBackend,
      { allowWrites: true },
    );
    await handleMcpJsonRpcPayload(
      {
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: {
          name: 'create_uptime_monitor',
          arguments: { siteId: SITE_ID, name: 'Homepage', url: 'https://www.trimstats.com/', intervalSeconds: 60 },
        },
      },
      httpBackend,
      { allowWrites: true },
    );
    await handleMcpJsonRpcPayload(
      {
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: {
          name: 'check_uptime_monitor',
          arguments: { siteId: SITE_ID, monitorId: MONITOR_ID },
        },
      },
      httpBackend,
      { allowWrites: true },
    );
    await handleMcpJsonRpcPayload(
      {
        jsonrpc: '2.0',
        id: 5,
        method: 'tools/call',
        params: {
          name: 'update_js_error_status',
          arguments: { siteId: SITE_ID, fingerprint: 'fda97790b90d26a2', status: 'ignored' },
        },
      },
      httpBackend,
      { allowWrites: true },
    );

    assert.equal(calls[0].method, 'GET');
    assert.ok(calls[0].url.endsWith(`/v1/sites/${SITE_ID}/status-page`));
    assert.equal(calls[1].method, 'PATCH');
    assert.ok(calls[1].url.endsWith(`/v1/sites/${SITE_ID}`));
    assert.deepEqual(calls[1].body.allowedDomains, ['trimstats.com', 'www.trimstats.com']);
    assert.equal(calls[2].method, 'POST');
    assert.ok(calls[2].url.endsWith(`/v1/sites/${SITE_ID}/uptime/monitors`));
    assert.equal(calls[3].method, 'POST');
    assert.ok(calls[3].url.endsWith(`/v1/sites/${SITE_ID}/uptime/monitors/${MONITOR_ID}/check`));
    assert.equal(calls[4].method, 'PATCH');
    assert.ok(calls[4].url.endsWith(`/v1/sites/${SITE_ID}/errors/fda97790b90d26a2`));
    assert.equal(calls[4].body.status, 'ignored');
  });
});
