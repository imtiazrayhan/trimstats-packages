# TrimStats Public Packages

Official zero-dependency packages, WordPress plugin, and Agent Skill for [TrimStats](https://www.trimstats.com), a privacy-first web analytics platform that tracks human visitors, 45 verified AI crawlers across 19 providers, Search Console, uptime, Core Web Vitals, JS errors, UI friction, and verified Stripe, Paddle, and Polar revenue in a 4.40 KB gzipped EU-hosted script.

[![Live Demo](https://img.shields.io/badge/demo-trimstats.com%2Fdemo-10b981)](https://www.trimstats.com/demo)
[![npm @trimstats/mcp](https://img.shields.io/npm/v/%40trimstats%2Fmcp?label=%40trimstats%2Fmcp)](https://www.npmjs.com/package/@trimstats/mcp)
[![npm @trimstats/cli](https://img.shields.io/npm/v/%40trimstats%2Fcli?label=%40trimstats%2Fcli)](https://www.npmjs.com/package/@trimstats/cli)
[![npm @trimstats/ai-crawl](https://img.shields.io/npm/v/%40trimstats%2Fai-crawl?label=%40trimstats%2Fai-crawl)](https://www.npmjs.com/package/@trimstats/ai-crawl)

## Packages in This Repository

| Package | Version | License | Purpose | Docs |
| :--- | :--- | :--- | :--- | :--- |
| [`@trimstats/mcp`](./packages/mcp) | `0.9.1` | MIT | Official Model Context Protocol (MCP) server exposing 23 read-only analytics tools by default (+ 21 optional write tools), 8 prompts, and `trimstats://` resources over stdio or remote Streamable HTTP with OAuth 2.1 | [MCP Docs](https://www.trimstats.com/docs/mcp-server) |
| [`@trimstats/cli`](./packages/cli) | `0.7.1` | MIT | Zero-dependency CLI with `--json` output, automatic framework detection (`init`), live beacon verification, closed-loop fix handoff, and full site management | [CLI Docs](https://www.trimstats.com/docs/cli-and-agent-skill) |
| [`@trimstats/ai-crawl`](./packages/ai-crawl) | `0.2.1` | MIT | Zero-dependency server and edge middleware (Next.js, Cloudflare Workers, Vercel Edge, Express, Node) detecting 45 AI crawlers across 19 providers with IP CIDR and RFC 9421 Web Bot Auth verification | [AI Crawlers Docs](https://www.trimstats.com/docs/ai-crawlers) |
| [`trimstats-analytics` (WordPress)](./packages/wordpress/trimstats-analytics) | `1.1.0` | GPLv2+ | WordPress plugin injecting `t.js` (4.40 KB gzipped) plus zero-TTFB server-side PHP tracking for 45 AI crawlers and RFC 9421 signed bots | [WordPress Guide](https://www.trimstats.com/integrations/wordpress) |
| [`skills/trimstats`](./skills/trimstats/SKILL.md) | `latest` | MIT | Agent Skill (`SKILL.md`) teaching Claude Code, Codex, Cursor, and Windsurf how to install, verify, and query TrimStats with minimal token usage | [Agent Skill Docs](https://www.trimstats.com/docs/cli-and-agent-skill) |

## Quick Start

### 1. Connect TrimStats MCP to Claude Code, Cursor, Codex, or Windsurf

Remote Streamable HTTP with OAuth 2.1 (no manual API key required):

```bash
claude mcp add --transport http trimstats https://collect.trimstats.com/mcp
```

Or run locally over stdio with a TrimStats API key:

```bash
TRIMSTATS_API_KEY=ts_live_your_api_key npx -y @trimstats/mcp
```

Add `--enable-writes` (with a `read_write` key) to unlock the 21 management write tools (deploy annotations, closed-loop fix tickets, uptime monitors, alerts, goals, funnels, segments, error triage, and site settings).

### 2. Install via CLI

```bash
npx -y @trimstats/cli init --domain example.com --json
```

### 3. Track AI Crawlers at the Edge

```bash
npm install @trimstats/ai-crawl
```

```ts
import { trackAiCrawler } from '@trimstats/ai-crawl';

// Call inside Next.js proxy/middleware, Cloudflare Workers, or Express
await trackAiCrawler(request, {
  siteKey: process.env.TRIMSTATS_SITE_KEY!,
});
```

### 4. Install the TrimStats Agent Skill

```bash
npx skills add imtiazrayhan/trimstats-packages
```

### 5. Build the WordPress Plugin Archive Locally

```bash
node packages/wordpress/build-zip.mjs
# Outputs packages/wordpress/dist/trimstats-analytics.zip
```

## Local Development & Verification

Requires Node.js >= 22 and pnpm >= 11:

```bash
pnpm install
pnpm run build
pnpm run typecheck
pnpm run test
pnpm run wordpress:zip
```

## Links & Free Tools

- **Live Interactive Demo (no signup):** [trimstats.com/demo](https://www.trimstats.com/demo)
- **Documentation & OpenAPI 3.1 (48 `/v1` operations):** [trimstats.com/docs](https://www.trimstats.com/docs)
- **18 Free SEO, GEO & Analytics Tools:** [trimstats.com/tools](https://www.trimstats.com/tools)
- **AI Crawler & Citation Benchmark Study:** [trimstats.com/blog/ai-crawler-citation-study](https://www.trimstats.com/blog/ai-crawler-citation-study)
- **Issues & Bug Reports:** [GitHub Issues](https://github.com/imtiazrayhan/trimstats-packages/issues)

## License

- `packages/mcp`, `packages/cli`, `packages/ai-crawl`, and `skills/trimstats` are licensed under the [MIT License](./LICENSE).
- `packages/wordpress/trimstats-analytics` is licensed under [GPLv2 or later](https://www.gnu.org/licenses/gpl-2.0.html) for WordPress.org compatibility.
