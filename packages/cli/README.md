# @trimstats/cli

Official zero-dependency command-line interface for [TrimStats](https://www.trimstats.com) web analytics, designed for engineers, CI/CD pipelines, and AI coding agents.

Every command supports `--json` for deterministic machine-readable output. Requires **Node.js >= 18**.

## Install or Run

```bash
# Run on demand without installing
npx -y @trimstats/cli --help

# Or install globally to expose the `trimstats` binary
npm install -g @trimstats/cli
trimstats --version
```

## Quick Start

```bash
# Authenticate with a ts_live_ API key (stored at ~/.config/trimstats/config.json with 0600 permissions)
printf '%s' "$TRIMSTATS_API_KEY" | npx -y @trimstats/cli auth login --api-key-stdin

# Or run stateless with an environment variable
export TRIMSTATS_API_KEY=ts_live_your_api_key

# List sites, inspect KPIs, Search Console, Core Web Vitals, JS errors, browser AI agents, and verify tracker installation
npx -y @trimstats/cli sites list --json
npx -y @trimstats/cli overview --site <site_id> --compact --json
npx -y @trimstats/cli search --site <site_id> --compact --limit 10 --json
npx -y @trimstats/cli vitals --site <site_id> --device mobile --compact --json
npx -y @trimstats/cli errors --site <site_id> --compact --limit 10 --json
npx -y @trimstats/cli uptime --site <site_id> --from 2026-11-01 --to 2026-11-30 --json
npx -y @trimstats/cli browser-agents --site <site_id> --verdict agent_only --compact --json
npx -y @trimstats/cli verify --site <site_id> --json
```

## Framework Setup (`trimstats init`)

Detect your project framework (`nextjs-app`, `nextjs-pages`, `astro`, `nuxt`, `sveltekit`, `remix`, `vite`, `static-html`, or `generic`) and output a ready-to-paste tracker snippet. For **Next.js App Router** and **Astro**, `init` also emits an optional `@trimstats/ai-crawl` middleware snippet (`aiCrawlerSnippet` is `null` for other frameworks).

```bash
# Resolve pk_live_ automatically from an existing site
npx -y @trimstats/cli init --domain example.com --json

# Or create the site in TrimStats and output its install plan with friction, Core Web Vitals, and JS error tracking
npx -y @trimstats/cli init --create --name "Acme App" --domain example.com --friction --vitals --errors --json

# Or generate offline without an API key when you already have pk_live_
npx -y @trimstats/cli init --public-key pk_live_0123456789abcdef01234567 --vitals --errors --dir ./apps/web --json
```

## Commands

| Command | Purpose & Key Flags |
| --- | --- |
| `auth login` | Save a `ts_live_` API key (`--key`/`--api-key <key>`, `--api-key-stdin`, or `TRIMSTATS_API_KEY`) to `config.json` (`0600`). Optional `--default-site`/`--site <uuid>` (auto-sets when exactly 1 site is accessible unless `--no-verify` is passed), `--no-verify`, `--api-url <url>`. |
| `auth status` | Show active credential source (`env` \| `config` \| `none`), masked key, API URL, default site, and config path. Exits `1` when unauthenticated. |
| `auth logout` | Remove saved local credentials file. |
| `sites list` | List websites accessible to the API key (`id`, `name`, `domain`, `trackingMode`, `publicKey`, `allowedDomains`). |
| `sites create` | Create a site (`--name`, `--domain`, optional `--mode cookieless\|first_party`, `--friction`, `--timezone`). Requires a workspace-wide `read_write` key. |
| `sites update` | Update site settings (`--site`, optional `--name`, `--mode cookieless\|first_party`, `--friction`/`--no-friction`, `--timezone`, `--allowed-domains <d1,d2>`). |
| `overview` | Traffic KPIs, prior-period comparison, timeseries, breakdowns, custom events, and goals (excludes detected `agent_only`/`script_bot` browser agents by default; pass `--include-agents` to include them; `--site`, `--from`, `--to`, `--no-compare`, `--segment`, `--compact`, `--limit`, `--country`, `--device`, `--pathname`, `--referrer`, `--utm-source`). |
| `live` | Unique visitors active in the last 5 minutes (`--site`). |
| `verify` | Verify tracker beacon delivery in the last 24 hours (`--site`). Exits `0` when verified, `2` when 0 events arrived. |
| `insights` | Rolling 7-day anomaly insights across all 9 detectors including `agent_spike`, `error_spike`, `vitals_regression`, `search_click_drop`, and `ai_referral_spike` (`--site`, optional `--details` for trends, drivers, `searchContext`, `correlations`, `discoveryMix`, `seoOpportunities`, `aiVisibilityGaps`, and 30-day history). |
| `revenue` | Attributed revenue in USD cents, orders, AOV, and breakdowns (`--site`, `--from`, `--to`, `--attribution first_touch\|last_touch`). |
| `friction` | Rage clicks, dead clicks, 90% scroll reach, and top friction selectors (`--site`, `--from`, `--to`). |
| `vitals` | Real-user Core Web Vitals (`LCP`, `INP`, `CLS`, `FCP`, `TTFB`) p75/p50, Good%, ratings, and slowest pages (`--site`, `--from`, `--to`, `--device desktop\|mobile\|tablet`, `--pathname`, `--browser`, `--country`, `--compact`, `--limit`). |
| `errors` | Show or triage grouped JavaScript errors (`[list]` with `--from`, `--to`, `--pathname`, `--browser`, `--device`, `--fingerprint`, `--compact`, `--limit`; `status <fp> --status open\|resolved\|ignored`; `resolve <fp>`; `ignore <fp>`; `reopen <fp>`). |
| `uptime` | View or manage HTTP(S) uptime monitors (`[status]` with `--from`, `--to`, `--monitor <uuid>`; `add --name --url [--method] [--interval 60\|300] [--timeout-ms] [--expected-status] [--keyword] [--disabled]`; `update <id>`; `delete <id>`; `check <id>`). |
| `status-page` | View or update public status page settings (`[get]`; `update [--enable\|--disable] [--slug\|--clear-slug] [--title] [--description] [--show-urls\|--hide-urls] [--monitors <ids>\|--clear-monitors] [--brand-name] [--accent-color] [--hide-badge\|--show-badge]`). |
| `search` | Google Search Console organic clicks, impressions, weighted CTR, average position, top queries, and landing pages joined with TrimStats Google visitors, conversions, and revenue (`--site`, `--from`, `--to`, `--search`, `--compact`, `--limit`). |
| `ai-crawlers` | Server-side AI bot fetch analytics (`--site`, `--from`, `--to`, `--category`, `--crawler`, `--pathname`, `--compact`, `--limit`). |
| `ai-referrals` | Human AI assistant referrals, revenue, goals, and `#:~:text=` cited passages (`--site`, `--from`, `--to`, `--provider`, `--pathname`, `--compact`, `--limit`). |
| `browser-agents` | Real-browser AI agent sessions, agent-assisted revenue/goal attribution, and journey/UI friction stall diagnostics (`--site`, `--from`, `--to`, `--verdict`, `--agent` / `--agent-id`, `--pathname`, `--compact`, `--limit`). |
| `goals list \| create \| delete` | Manage conversion goals (`--name`, `--type pageview\|event`, `--match`/`--match-rule`, optional `--value-cents`; `delete` accepts `--id`, `--goal-id`, or a positional `<uuid>`). |
| `funnels list \| create \| delete` | Manage 2 to 8 step funnels (`--name`, `--steps-json <json_array>`; `delete` accepts `--id`, `--funnel-id`, or a positional `<uuid>`). |
| `segments list \| create \| delete` | Manage saved 12-dimension filter segments (`--name`, `--filters-json <json_object>`, optional `--description`; `delete` accepts `--id`, `--segment-id`, or a positional `<uuid>`). |
| `annotate list \| add \| delete` | Manage date-pinned chart annotations (`list`: `--from`, `--to`, `--limit`; `add` or alias `create`: `--title`, optional `--date` defaulting to today UTC, `--category` defaulting to `deploy` [REST/MCP default `other`], `--description`; `delete` accepts `--id`, `--annotation-id`, or a positional `<uuid>`). |
| `fixes list \| claim \| complete \| verify \| dismiss \| reopen \| release` | Manage the Closed-Loop Fix Queue (`list`: `--status`, `--source`, `--pathname`, `--limit`; `claim <id>`: optional `--by`, `--force`; `complete <id>`: optional `--commit`, `--pr`, `--summary`, `--shipped-at`; `verify`, `dismiss`, `reopen`, or `release` a ticket by positional `<uuid>` or `--id`). |
| `alerts list \| add \| update \| delete` | Manage anomaly & uptime alert rules (`add`: `--channel email\|slack\|discord\|webhook`, `--email` or `--webhook-url`, `--types <t1,t2>`, optional `--digest none\|weekly\|monthly`, `--label`; `update <id>`: `--enable`/`--disable`, `--types`, `--digest`, `--label`; `delete <id>`). |
| `init` | Detect framework in `--dir` (default cwd) and print tracker + AI crawler setup plan (`--domain`, `--site`, `--public-key`, `--create`, `--name`, `--mode`, `--friction`, `--vitals`, `--errors`, `--timezone`). |

## Global Flags & Environment Variables

| Flag / Env Var | Description |
| --- | --- |
| `--site` / `--site-id <uuid>` | Target site UUID for site-scoped commands (optional when `defaultSiteId` is configured; `--segment` also accepts `--segment-id`). |
| `--json` | Emit strict JSON to `stdout` on success and structured JSON errors to `stderr` on failure. |
| `--api-url <url>` | Override collector base URL (HTTPS required; HTTP allowed for localhost only). |
| `-v`, `--version` | Print CLI version (`{"version":"..."}` with `--json`). |
| `-h`, `--help` | Print command help. |
| `TRIMSTATS_API_KEY` | Overrides saved `config.json` API key for stateless or CI runs. |
| `TRIMSTATS_API_URL` | Overrides default collector URL (`https://collect.trimstats.com`). |
| `TRIMSTATS_CONFIG_DIR` | Overrides directory where `config.json` (`0600`) is stored. |
| `XDG_CONFIG_HOME` | Fallback config root (`$XDG_CONFIG_HOME/trimstats/config.json`) when `TRIMSTATS_CONFIG_DIR` is unset. |

## Exit Codes & JSON Error Contract

- `0`: Command succeeded (`verify` received >= 1 event in the last 24 hours; `auth status` has a valid key).
- `1`: General, validation, auth, or API error (`auth status` also exits `1` when unauthenticated).
- `2`: `verify` completed successfully, but `0` tracker events arrived in the last 24 hours.

With `--json`, failures write a structured JSON envelope to `stderr`:

```json
{
  "error": "Invalid overview query parameters",
  "status": 400,
  "issues": [{ "path": "from", "message": "Invalid date", "code": "custom" }],
  "retryAfterSeconds": 60
}
```

(`status`, `issues`, and `retryAfterSeconds` are included when returned by the API.)

## CI Deploy Annotations & Setup CRUD (`read_write` key)

```bash
# Record a deploy annotation
npx -y @trimstats/cli annotate add --site <site_id> --title "Deployed v2.5" --category deploy --json

# Create a conversion goal, funnel, or saved segment
npx -y @trimstats/cli goals create --site <site_id> --name "Signup" --type event --match signup_click --json
npx -y @trimstats/cli funnels create --site <site_id> --name "Onboarding" --steps-json '[{"label":"Pricing","type":"pageview","matchRule":"/pricing"},{"label":"Signup","type":"event","matchRule":"signup_click"}]' --json
npx -y @trimstats/cli segments create --site <site_id> --name "US Mobile" --filters-json '{"country":"US","device":"mobile"}' --json
```

## Programmatic Library Exports (ESM)

`@trimstats/cli` also exports its zero-dependency helpers for Node.js scripts and tests:

- **Client:** `TrimStatsClient`, `TrimStatsApiError`, `CLI_VERSION`
- **CLI runner:** `runCli`, `parseArgv`
- **Config & auth:** `resolveAuth`, `readCliConfig`, `writeCliConfig`, `clearCliConfig`, `getConfigDir`, `getConfigPath`, `normalizeApiUrl`, `isValidApiKey`, `isValidPublicKey`, `isValidUuid`, `maskApiKey`, `DEFAULT_API_URL`, `DEFAULT_TRACKER_URL`
- **Framework detection:** `detectProjectFramework`, `buildInstallPlan`, `buildScriptTag`

## Documentation

Full guide: [https://www.trimstats.com/docs/cli-and-agent-skill](https://www.trimstats.com/docs/cli-and-agent-skill)

## License

MIT
