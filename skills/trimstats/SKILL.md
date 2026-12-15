---
name: trimstats
description: Install, configure, verify, and query TrimStats web analytics (t.js tracker with opt-in Core Web Vitals and JS error tracking, @trimstats/ai-crawl edge middleware, Google Search Console, in-app AI Citation Readiness monitoring, custom events, Stripe/Paddle/Polar/custom HMAC revenue attribution, conversion goals, funnels, segments, deploy annotations, @trimstats/cli, @trimstats/mcp, and in-app Ask AI). Use when setting up TrimStats in a web app, wiring payment webhook attribution, verifying beacons, logging deploy annotations, or querying traffic, Search Console, funnels, UI friction, browser AI agents, AI citations, and citation readiness.
---

# TrimStats Agent Skill

Use this skill to install TrimStats in a codebase, verify live beacon ingestion, manage goals/funnels/segments/annotations, and query analytics with low token overhead.

## Hard Rules

1. Never place `ts_live_...` API keys in browser code, HTML, public env vars (`NEXT_PUBLIC_*`), or URL query strings. Only `pk_live_...` site keys belong in client snippets.
2. Keep tracking cookie-less by default (`<script defer src="https://collect.trimstats.com/t.js" data-site="pk_live_..."></script>`). Add `data-mode="first-party"` only when multi-day retention cohorts or cross-day attribution are requested; add `data-friction="true"` only when rage/dead click tracking is requested; add `data-vitals="true"` for zero-quota Core Web Vitals RUM (LCP, INP, CLS, FCP, TTFB) and `data-errors="true"` for zero-quota JS error tracking when requested.
3. Always guard client tracker calls with optional chaining (`window.trimstats?.(...)`) so blocked scripts never throw.
4. Pass `--json` on CLI calls and `compact: true` (or `--compact`) on overview, vitals, errors, search, AI crawler, AI referral, and browser agent queries unless daily timeseries are explicitly required.

## 1. Detect Framework & Install Tracker

Run the CLI detector in the target repository to get framework-specific placement and snippets:

```bash
# Using an existing TrimStats site (resolves pk_live_ automatically from /v1/sites)
npx -y @trimstats/cli init --domain example.com --json

# Or create the site first (requires a workspace-wide read_write ts_live_ key; add --friction --vitals --errors for opt-in telemetry)
npx -y @trimstats/cli init --create --name "Acme App" --domain example.com --vitals --errors --json

# Or offline when the user already gave you a pk_live_ site key
npx -y @trimstats/cli init --public-key pk_live_0123456789abcdef01234567 --json
```

Apply the returned `frameworkSnippet` to `detection.targetFile`.

### Optional AI Crawler Edge Tracking

When the user wants AI bot tracking (45 bots across 19 providers with IP CIDR and RFC 9421 Web Bot Auth verification; zero monthly event quota cost, separate per-plan fair-use caps of 100k/500k/2.5M hits/mo), install `@trimstats/ai-crawl` and apply `aiCrawlerSnippet` from `init` (or use Cloudflare sync / the TrimStats WordPress plugin):

```ts
import { trackAiCrawler } from '@trimstats/ai-crawl';

trackAiCrawler(request, event, {
  siteKey: 'pk_live_0123456789abcdef01234567',
  apiKey: process.env.TRIMSTATS_API_KEY, // optional: enables IP CIDR verification alongside RFC 9421
  trustProxyHeaders: true, // set only when running behind a trusted reverse proxy outside Cloudflare/Vercel
  endpoint: 'https://collect.trimstats.com/v1/crawlers',
});
```

## 2. Custom Events, Identity & Revenue Attribution

- **Custom events:** flat JSON object (`string | number | boolean | null`, max 20 keys, max 4 KB, event name max 120 chars):

```ts
window.trimstats?.('event', 'signup_click', {
  plan: 'growth',
  billing_interval: 'annual',
});
```

- **Identify logged-in users:** call after authentication (max 128 chars, never pass raw emails unless intentional):

```ts
window.trimstats?.('identify', user.id);
```

- **Server-side revenue attribution (Stripe / Paddle / Polar.sh / custom HMAC webhooks):** attach `window.trimstats?.attribution()` fields (`vid`, `uid`, `ref`, `lp`, `utm_source`, `utm_medium`, `utm_campaign`) into checkout metadata or custom webhook payloads so TrimStats signed payment webhooks attribute orders to the originating channel.

## 3. Manage Sites, Uptime, Status Pages, Alerts, Setup CRUD & Fix Queue

With a `read_write` `TRIMSTATS_API_KEY` set in the environment (`@trimstats/cli` `0.7.0`):

```bash
# Verify tracker beacons arrived in the last 24 hours (exits 0 if verified, 2 if not)
npx -y @trimstats/cli verify --site <site_id> --json

# Update site settings (trackingMode: cookieless or first_party)
npx -y @trimstats/cli sites update --site <site_id> --mode cookieless --friction --timezone UTC --allowed-domains example.com,www.example.com --json

# Manage HTTP(S) uptime monitors and trigger an immediate probe (10/min per site)
npx -y @trimstats/cli uptime add --site <site_id> --name "Homepage" --url https://example.com/ --interval 60 --json
npx -y @trimstats/cli uptime update <monitor_id> --site <site_id> --disable --json   # or --enable; delete via uptime delete <monitor_id>
npx -y @trimstats/cli uptime check <monitor_id> --site <site_id> --json

# Configure standalone public status page (/status/<slug>)
npx -y @trimstats/cli status-page get --site <site_id> --json
npx -y @trimstats/cli status-page update --site <site_id> --enable --slug acme --title "Acme Status" --show-urls --json

# Manage anomaly & uptime alert rules (email, slack, discord, webhook)
npx -y @trimstats/cli alerts add --site <site_id> --channel email --email owner@example.com --types uptime_down,ssl_expiring,error_spike --digest weekly --json
npx -y @trimstats/cli alerts update <alert_id> --site <site_id> --disable --json     # delete via alerts delete <alert_id>

# Triage grouped JavaScript errors by 16-char hex fingerprint
npx -y @trimstats/cli errors resolve <fingerprint> --site <site_id> --json           # also: ignore <fp>, reopen <fp>, or status <fp> --status open|resolved|ignored

# Create conversion goals, funnels, and saved 12-dimension filter segments
npx -y @trimstats/cli goals create --site <site_id> --name "Signup" --type event --match signup_click --json
npx -y @trimstats/cli funnels create --site <site_id> --name "Onboarding" --steps-json '[{"label":"Pricing","type":"pageview","matchRule":"/pricing"},{"label":"Signup","type":"event","matchRule":"signup_click"}]' --json
npx -y @trimstats/cli segments create --site <site_id> --name "US Mobile" --filters-json '{"country":"US","device":"mobile"}' --json

# Log a deploy annotation after shipping
npx -y @trimstats/cli annotate add --site <site_id> --title "Deployed v2.5" --category deploy --json

# Closed-loop fix queue (pull top issue, claim, ship, verify, or dismiss/reopen/release)
npx -y @trimstats/cli fixes list --site <site_id> --status open --json
npx -y @trimstats/cli fixes claim <fix_id> --site <site_id> --by claude-code --json
npx -y @trimstats/cli fixes complete <fix_id> --site <site_id> --commit <sha> --pr <https_pr_url> --summary "Fixed null checkout state" --json
npx -y @trimstats/cli fixes verify <fix_id> --site <site_id> --json                  # also: fixes dismiss|reopen|release <fix_id>
```

## 4. Query Analytics (CLI or MCP)

### Via CLI (`--json`)

```bash
# Auth & site management
printf '%s' "$TRIMSTATS_API_KEY" | npx -y @trimstats/cli auth login --api-key-stdin --json
npx -y @trimstats/cli auth status --json   # or auth logout --json
npx -y @trimstats/cli sites list --json    # or sites create --name "Acme" --domain acme.com --json / sites update

# Analytics, uptime & operational reports
npx -y @trimstats/cli live --site <site_id> --json
npx -y @trimstats/cli overview --site <site_id> --compact --json       # add --include-agents to include agent_only/script_bot sessions
npx -y @trimstats/cli revenue --site <site_id> --attribution first_touch --json
npx -y @trimstats/cli friction --site <site_id> --json
npx -y @trimstats/cli vitals --site <site_id> --device mobile --compact --json
npx -y @trimstats/cli errors --site <site_id> --compact --limit 10 --json
npx -y @trimstats/cli uptime --site <site_id> --json                   # availability, latency, TLS days, open incidents
npx -y @trimstats/cli search --site <site_id> --compact --limit 10 --json  # Google Search Console (GET /v1/sites/:siteId/search-console) queries & landing-page revenue join
npx -y @trimstats/cli insights --site <site_id> --details --json           # all 9 detectors incl. search_click_drop and ai_referral_spike, plus searchContext, correlations, discoveryMix, seoOpportunities, and aiVisibilityGaps
npx -y @trimstats/cli ai-crawlers --site <site_id> --compact --json
npx -y @trimstats/cli ai-referrals --site <site_id> --compact --json
npx -y @trimstats/cli browser-agents --site <site_id> --compact --json     # includes attribution and journey/friction diagnostics
npx -y @trimstats/cli alerts list --site <site_id> --json                  # delete setup items via goals|funnels|segments|annotate|alerts delete --site <site_id> --id <uuid>
```

- Direct REST access to synced Google Search Console reports uses `GET https://collect.trimstats.com/v1/sites/:siteId/search-console` (`from`, `to`, optional `search`, `compact`, `limit`, OpenAPI operation `getSiteSearchConsole`). Search Console data, `search_click_drop` anomalies, `seoOpportunities`, `aiVisibilityGaps`, and `discoveryMix.googleSearchClicks` are excluded from external `@trimstats/mcp` tool outputs to comply with Google API Services User Data Policy (Limited Use).

### Via MCP (`@trimstats/mcp` or remote `POST https://collect.trimstats.com/mcp`)

- Remote Streamable HTTP (`POST https://collect.trimstats.com/mcp`): supports one-click OAuth 2.1 via **Connect AI** (`https://www.trimstats.com/connect-ai`, PKCE `S256`, RFC 7591 DCR, `mcp:read` default for 23 read-only tools and opt-in `mcp:write` for all 21 write tools for owners/admins) or `Authorization: Bearer ts_live_...` API keys.
- Local stdio (`@trimstats/mcp` `0.9.0`, **23 read-only tools** by default, including `get_web_vitals`, `get_js_errors`, `get_uptime_status`, `get_status_page`, `list_fix_queue`, `excludeAgents` on `get_site_overview`/`get_event_properties`/`evaluate_funnel`, `agent_spike`/`error_spike`/`vitals_regression`/`ai_referral_spike`, `correlations`, and non-GSC `discoveryMix` on `get_anomaly_insights`, `attribution` & `diagnostics` on `get_browser_agents`, and `verification` filtering on `get_ai_crawlers`; add `--enable-writes` or `TRIMSTATS_MCP_ENABLE_WRITES=1` / `true` with a `read_write` key for **21 optional write tools** [44 total] covering annotations, Fix Queue `claim`/`complete`, site & status-page settings, uptime monitors & live checks, alerts, goals, funnels, segments, and JS error triage):
  `TRIMSTATS_API_KEY=ts_live_... npx -y @trimstats/mcp`
- Call `list_sites` (or read `trimstats://sites`) first to discover `siteId`.
- Read `trimstats://sites/{siteId}/config` to fetch install verification, goals, funnels, segments, and alerts in one call.
- Use built-in audit and fix prompts via `prompts/list`: `weekly_traffic_audit`, `anomaly_root_cause`, `ai_visibility_audit`, `funnel_conversion_audit`, `install_health_check`, `resolve_top_fix_ticket`.
- For zero-setup natural-language Q&A directly inside the dashboard (using **19 strictly read-only tools** covering traffic, Google Search Console, cross-channel page diagnostics, discovery mix, revenue, Core Web Vitals, grouped JS errors, HTTP(S) uptime & TLS status via `get_uptime_status`, anomalies, funnels, cohorts, AI traffic, and AI citation readiness), users can open in-app **Ask AI (`Cmd+K`)** backed by Paid Tier Google Gemini (`50`/`250`/`1,000` monthly queries on Starter/Growth/Scale, zero model training).
- In-app **AI Citation Readiness** monitoring (4th tab under AI Traffic) runs automated weekly 100-point 6-pillar GEO scans (`10`/`25`/`50` monitored URLs/site on Starter/Growth/Scale) and on-demand page audits at zero event quota cost, surfaced via `get_citation_readiness` in Ask AI and one-click audit links in Automated Insights.

## 5. Machine-Readable Reference Endpoints

- Concise index: `https://www.trimstats.com/llms.txt`
- Full Markdown docs corpus: `https://www.trimstats.com/llms-full.txt`
- Markdown docs catalog: `https://www.trimstats.com/docs.md`
- Individual doc pages in Markdown: `https://www.trimstats.com/docs/{slug}.md` (or send `Accept: text/markdown` to `/docs/{slug}`)
- OpenAPI 3.1.0 spec (48 `/v1` operations): `https://collect.trimstats.com/v1/openapi.json` (and `https://www.trimstats.com/openapi.json`)
- MCP Server Card: `https://collect.trimstats.com/.well-known/mcp/server-card.json` (and `https://www.trimstats.com/.well-known/mcp/server-card.json`)
- AI Resource Catalog (ARD 1.0): `https://www.trimstats.com/.well-known/ai-catalog.json`
- OAuth 2.1 Discovery: `https://www.trimstats.com/.well-known/oauth-authorization-server` (RFC 8414) and `https://collect.trimstats.com/.well-known/oauth-protected-resource` (plus `/mcp` subpath, RFC 9728)
