# @trimstats/mcp

Official zero-dependency [Model Context Protocol (MCP)](https://modelcontextprotocol.io) server for [TrimStats](https://www.trimstats.com) web analytics.

Connect Claude Desktop, Claude Code, Cursor, Codex, or any MCP client to query your TrimStats traffic, live visitors, custom event properties, attributed revenue, anomaly insights, UI friction, Core Web Vitals, grouped JavaScript errors, HTTP(S) uptime & TLS status, standalone status pages, Closed-Loop Fix Queue, funnels, retention cohorts, AI crawlers, AI referrals, browser AI agents, goals, alerts, install verification, saved segments, and chart annotations.

Requires **Node.js >= 18** when running locally via `npx` or the `trimstats-mcp` binary.

## Prerequisites

- **Remote OAuth 2.1 (recommended):** No manual API key required; connect in one click from **Workspace -> Connect AI** (`/connect-ai`) or point any OAuth-capable MCP client at `https://collect.trimstats.com/mcp`.
- **Local stdio or headless HTTP:** Create an API key (`ts_live_...`) under **Workspace -> API keys** in TrimStats. Keys default to **read-only** (`scope: read`) and can cover all sites in your workspace or be locked to a single site. To enable the 21 opt-in write tools (chart annotations, Fix Queue `claim`/`complete`, site and status-page settings, uptime monitors and live checks, alert rules, goals, funnels, saved segments, and JS error triage), use a `read_write` API key or an OAuth 2.1 `mcp:write` token (owners and admins only).

## Option 1: Local stdio (`npx -y @trimstats/mcp`)

### Claude Code

```bash
claude mcp add trimstats --env TRIMSTATS_API_KEY=ts_live_your_api_key -- npx -y @trimstats/mcp
```

### Codex CLI

```bash
codex mcp add trimstats --env TRIMSTATS_API_KEY=ts_live_your_api_key -- npx -y @trimstats/mcp
```

### Claude Desktop / Cursor (`mcpServers`)

```json
{
  "mcpServers": {
    "trimstats": {
      "command": "npx",
      "args": ["-y", "@trimstats/mcp"],
      "env": {
        "TRIMSTATS_API_KEY": "ts_live_your_api_key"
      }
    }
  }
}
```

### Local CLI Options & Environment Variables

Installing globally (`npm install -g @trimstats/mcp`) exposes the `trimstats-mcp` binary.

| Flag / Env Var | Description |
| --- | --- |
| `--enable-writes` | Enable optional write tools (annotations, fixes, monitors, alerts, goals, funnels, segments, error triage, site/status-page settings) over stdio (requires a `read_write` key). |
| `-v`, `--version` | Print package version and exit. |
| `-h`, `--help` | Print CLI usage help to `stderr` and exit. |
| `TRIMSTATS_API_KEY` | Required for stdio. `ts_live_...` API key from **Workspace -> API keys**. |
| `TRIMSTATS_API_URL` | Optional collector base URL override (default `https://collect.trimstats.com`; HTTPS required, HTTP allowed for localhost only). |
| `TRIMSTATS_MCP_ENABLE_WRITES` | Optional. Set to `1` or `true` to enable write tools over stdio. |

## Option 2: Remote Streamable HTTP (OAuth 2.1 one-click or Bearer API key)

OAuth-capable MCP clients (Claude, Cursor, VS Code, ChatGPT, Claude Code) can connect directly to `https://collect.trimstats.com/mcp` (or launch pre-filled deep links from **Connect AI** at `https://www.trimstats.com/connect-ai`) without creating a manual API key. TrimStats advertises RFC 9728 Protected Resource Metadata (`https://collect.trimstats.com/.well-known/oauth-protected-resource` and `https://collect.trimstats.com/.well-known/oauth-protected-resource/mcp`) and RFC 8414 Authorization Server Metadata (`https://www.trimstats.com/.well-known/oauth-authorization-server`) with RFC 7591 Dynamic Client Registration, mandatory PKCE `S256`, RFC 8707 `resource` binding, and scopes `mcp:read` (default, 23 read-only tools) and optional `mcp:write` (all 21 opt-in write tools for owners/admins: annotations, Fix Queue `claim`/`complete`, site & status-page settings, uptime monitors/checks, alerts, goals, funnels, segments, and JS error triage).

```bash
# Claude Code (remote Streamable HTTP with OAuth 2.1)
claude mcp add --transport http trimstats https://collect.trimstats.com/mcp
```

```json
{
  "mcpServers": {
    "trimstats": {
      "type": "http",
      "url": "https://collect.trimstats.com/mcp"
    }
  }
}
```

For headless scripts or clients without OAuth 2.1 support, pass a `ts_live_...` Bearer API key header:

```json
{
  "mcpServers": {
    "trimstats": {
      "type": "http",
      "url": "https://collect.trimstats.com/mcp",
      "headers": {
        "Authorization": "Bearer ts_live_your_api_key"
      }
    }
  }
}
```

### Remote Transport & Protocol Behavior

- **Supported MCP protocol versions:** `2025-06-18` (default), `2025-03-26`, and `2024-11-05`.
- **Stateless `POST /mcp`:** Requires `Content-Type: application/json` (`415` otherwise). `GET /mcp` and `DELETE /mcp` return `405 Method Not Allowed`.
- **Security guardrails:** Requests carrying an `Origin` header are rejected with `403` (zero wildcard CORS), query-string API keys are rejected with `400`, and JSON-RPC batch arrays are rejected with error code `-32600`.
- **Scope-gated tools:** Remote `/mcp` automatically exposes the 23 read-only tools for `read` keys or `mcp:read` OAuth tokens and adds the 21 write tools when authenticated with a `read_write` key or `mcp:write` OAuth token (never site deletion, billing, team membership, or API key management).
- **Rate limits & OAuth 2.1 guardrails:** Shared Valkey limits enforce `60 req/min` per key (`120/min` workspace) for reads (HTTP `429` with `Retry-After`) and `30 req/min` per key (`60/min` workspace) for write tools (on remote `POST /mcp`, write-limit throttling returns JSON-RPC HTTP `200` with `result.isError: true`). OAuth 2.1 uses `ts_oat_` (1h access), `ts_ort_` (30d rotating refresh with ancestor replay revocation), `ts_oac_` (2m single-use code), and `ts_oc_` client IDs (max `50` active grants/org; `20/hr` DCR, `60/min` token, `30/min` authorize, `60/min` revoke). Approved desktop redirect schemes are `cursor:`, `vscode:`, `vscode-insiders:`, `claude:`, `windsurf:`, `zed:`, `raycast:`, and `chatgpt:`. Demoting a member to `viewer` automatically downgrades `mcp:write` access; viewers can list and revoke their own grants while owners/admins can revoke any workspace grant under **Connect AI** (`/connect-ai`) or **Workspace -> API keys**.
- **Discovery Server Card & AI Catalog:** Published at `https://collect.trimstats.com/.well-known/mcp/server-card.json`, `https://www.trimstats.com/.well-known/mcp/server-card.json`, and `https://www.trimstats.com/.well-known/ai-catalog.json`.

## Test with MCP Inspector

```bash
TRIMSTATS_API_KEY=ts_live_your_api_key npx @modelcontextprotocol/inspector npx -y @trimstats/mcp
```

## Available Read-Only Tools (23 tools, default)

Every tool declares strict `inputSchema` and `outputSchema` JSON Schemas and returns both formatted text and `structuredContent`.

| Tool | Purpose |
| --- | --- |
| `list_sites` | List websites accessible to the API key (call first to obtain `siteId` and `publicKey`) |
| `get_site_overview` | KPIs, period comparison, daily timeseries, breakdowns, custom events, goals (`excludeAgents` defaults to `true` to exclude `agent_only`/`script_bot` browser agents; supports `segmentId`, `compact`, `limit`) |
| `get_live_visitors` | Unique visitors active within the last 5 minutes |
| `get_event_properties` | Property keys and top values for a custom event (supports `excludeAgents`, default `true`) |
| `get_revenue_report` | Attributed revenue (USD cents), orders, AOV, channel/UTM/landing page breakdowns |
| `get_anomaly_insights` | Rolling 7-day non-GSC anomalies (`traffic_drop`, `traffic_spike`, `conversion_dip`, `friction_spike`, `agent_spike`, `error_spike`, `vitals_regression`, `ai_referral_spike`) with optional daily trends, drivers, `correlations`, non-GSC `discoveryMix`, and 30-day history |
| `get_ui_friction` | Rage clicks, dead clicks, 90% scroll reach, top friction pages & CSS selectors |
| `get_web_vitals` | Core Web Vitals RUM (`LCP`, `INP`, `CLS`, `FCP`, `TTFB`) p75/p50, Good/NI/Poor ratings, timeseries, and page/device/browser/country breakdowns (requires zero-quota opt-in `data-vitals="true"`; supports `compact`, `limit`) |
| `get_js_errors` | Grouped JavaScript runtime errors (`window.onerror` / `unhandledrejection`) with 16-char hex `fingerprint` drill-down, stack top, status, and page/browser/device breakdowns (requires zero-quota opt-in `data-errors="true"`; supports `compact`, `limit`) |
| `get_uptime_status` | Built-in HTTP(S) uptime monitors, availability percentage, average/p95 latency, TLS certificate expiration days, open and recent incidents, and daily availability series (supports optional `from`, `to`, `monitorId`) |
| `list_funnels` | Saved funnel definitions for a site |
| `evaluate_funnel` | Step-by-step `windowFunnel()` evaluation with `segmentId`, inline filters, `excludeAgents` (default `true`), and optional `breakdownBy` |
| `get_retention_cohorts` | Weekly visitor retention matrix (2 to 12 weeks), optionally filtered by `segmentId` or inline filters |
| `get_ai_crawlers` | AI bot fetches by category (`ai_answers`, `indexing`, `training`), `verification` (`all`, `verified`, `likely`, `unverified`, `impersonated`), crawler, and page (supports `compact`, `limit`) |
| `get_ai_referrals` | Human AI assistant referrals, revenue, goals, and `#:~:text=` cited passages (supports `compact`, `limit`) |
| `get_browser_agents` | Real-browser AI agent sessions by verdict (`agent_only`, `human_and_agent`, `script_bot`), agent, entry page, recent sessions, agent-assisted revenue/goal `attribution`, and journey/UI friction stall `diagnostics` (supports `compact`, `limit`) |
| `get_annotations` | Date-pinned deploys, launches, marketing events, and incidents overlaid on charts |
| `list_segments` | Saved reusable filter segments configured for a site |
| `list_goals` | Configured pageview and custom-event conversion goals for a site |
| `list_alerts` | Configured anomaly alert rules (safe public fields only; webhook URLs and secrets omitted) |
| `verify_install` | Tracker beacon verification status, 24-hour event count, and most recent event timestamp |
| `list_fix_queue` | Revenue-weighted closed-loop non-GSC fix tickets and before/after verification scorecards |
| `get_status_page` | Public status page settings (`slug`, `enabled`, `title`, `description`, `monitorIds`, white-label fields) |

> **Google Search Console (Limited Use):** In compliance with the Google API Services User Data Policy (Limited Use), external `@trimstats/mcp` clients do not expose a Search Console tool, and `get_anomaly_insights` excludes `search_click_drop`, `seoOpportunities`, `aiVisibilityGaps`, and `discoveryMix.googleSearchClicks`. Query Search Console via `GET /v1/sites/:siteId/search-console`, `@trimstats/cli search`, or in-app Ask AI (`Cmd+K`).

## Optional Write Tools (21 tools, `read_write` key or OAuth 2.1 `mcp:write` token required)

| Tool | Purpose |
| --- | --- |
| `create_annotation` | Record a date-pinned deploy, launch, campaign, or incident annotation on a site |
| `delete_annotation` | Delete a chart annotation by UUID from a site |
| `claim_fix_ticket` | Claim an open fix ticket for 48 hours and retrieve its locked baseline and agent prompt |
| `complete_fix_ticket` | Mark a fix ticket shipped, create a linked deploy annotation, and start verification |
| `create_site` | Create a tracked website (requires a workspace-wide `read_write` key) |
| `update_site_settings` | Update site `name`, `trackingMode`, `frictionEnabled`, `timezone`, or `allowedDomains` |
| `update_status_page` | Update public status page visibility, `slug`, copy, displayed monitors, and Growth/Scale branding |
| `create_uptime_monitor` | Create an HTTP(S) uptime & TLS monitor respecting plan quotas, intervals, and SSRF checks |
| `update_uptime_monitor` | Update an existing uptime monitor configuration or pause/resume monitoring |
| `delete_uptime_monitor` | Delete an uptime monitor by UUID |
| `check_uptime_monitor` | Trigger an immediate live HTTP(S) probe (rate-limited 10/min per site) |
| `create_alert` | Create an email (verified workspace member), Slack, Discord, or SSRF-checked HTTPS webhook alert rule |
| `update_alert` | Update alert rule `enabled`, `enabledTypes`, `digestFrequency`, or `label` |
| `delete_alert` | Delete an alert rule by UUID |
| `create_goal` | Create a pageview or custom-event conversion goal |
| `delete_goal` | Delete a conversion goal by UUID |
| `create_funnel` | Create a saved multi-step conversion funnel (2 to 8 steps) |
| `delete_funnel` | Delete a saved funnel by UUID |
| `create_segment` | Create a reusable saved filter segment |
| `delete_segment` | Delete a saved filter segment by UUID |
| `update_js_error_status` | Update a grouped JS error issue triage status (`open`, `resolved`, or `ignored`) |

## Built-in Prompts (`prompts/list`, `prompts/get`)

| Prompt | Arguments | Workflow |
| --- | --- | --- |
| `weekly_traffic_audit` | `siteId?`, `days?` (`7` to `90`, default `7`) | KPI deltas, top movers, anomalies, and deploy annotation correlation |
| `anomaly_root_cause` | `siteId` (required) | Active 7-day anomaly drivers, annotations, UI friction selectors, Core Web Vitals (`vitals_regression`), and JS errors (`error_spike`) |
| `ai_visibility_audit` | `siteId` (required), `from?`, `to?` (`YYYY-MM-DD`) | AI crawler fetches and browser AI agent sessions (`get_browser_agents`) compared against human AI referrals, cited passages, and revenue |
| `funnel_conversion_audit` | `siteId` (required), `funnelId?`, `breakdownBy?` | Step drop-offs, dimension breakdowns, and page friction, Web Vitals, and JS error checks |
| `install_health_check` | `siteId` (required) | Tracker verification, live visitors, goals, segments, and alert coverage |
| `resolve_top_fix_ticket` | `siteId?`, `sourceType?` (`js_error`, `web_vital`, `ui_friction`, or `citation_readiness`) | Pull the top revenue-weighted open fix ticket, claim it (when writes are enabled), apply a minimal verified code fix, and report completion for before/after impact verification |

## Built-in Resources (`resources/list`, `resources/templates/list`, `resources/read`)

- `trimstats://sites`
- `trimstats://sites/{siteId}/config` (combined verification, goals, funnels, segments, and alerts snapshot)
- `trimstats://sites/{siteId}/goals`
- `trimstats://sites/{siteId}/segments`
- `trimstats://sites/{siteId}/funnels`
- `trimstats://sites/{siteId}/alerts`

## Programmatic Library Exports (ESM)

`@trimstats/mcp` exports its protocol engine, HTTP backend, schemas, prompts, resources, and server-card builder for embedding in custom servers or tests:

- **Protocol & stdio:** `handleMcpJsonRpcPayload`, `runStdioServer`, `McpToolError`, `MCP_PROTOCOL_VERSION`, `MCP_SUPPORTED_VERSIONS`, `MCP_SERVER_INFO`, `MCP_SERVER_INSTRUCTIONS`, `MCP_SERVER_INSTRUCTIONS_READ_WRITE`
- **HTTP backend:** `createTrimStatsHttpBackend`, `validateApiKeyFormat`, `validateApiBaseUrl`, `DEFAULT_TRIMSTATS_API_URL`
- **Tools, prompts, resources & discovery:** `getTrimStatsMcpTools`, `validateToolCall`, `TRIMSTATS_MCP_TOOLS`, `TRIMSTATS_MCP_WRITE_TOOLS`, `TRIMSTATS_MCP_ALL_TOOLS`, `TRIMSTATS_MCP_PROMPTS`, `resolveMcpPrompt`, `TRIMSTATS_MCP_RESOURCES`, `TRIMSTATS_MCP_RESOURCE_TEMPLATES`, `parseTrimStatsResourceUri`, `buildMcpServerCard`

## Documentation

Full guide: [https://www.trimstats.com/docs/mcp-server](https://www.trimstats.com/docs/mcp-server)

## License

MIT
