# @trimstats/ai-crawl

Zero-dependency AI crawler tracking helper for [TrimStats](https://www.trimstats.com).

Tracks 45 AI assistant answer fetchers and cloud agents (`ChatGPT-User`, `Claude-Agent`, `Claude-User`, `Google-Agent`, `Gemini-Deep-Research`, `Manus-User`, `Muse`, `Cloudflare-Browser-Run`, `DuckAssistBot`, `Amzn-User`, `Perplexity-User`), AI search indexers (`OAI-SearchBot`, `OAI-AdsBot`, `Claude-SearchBot`, `PerplexityBot`, `GoogleOther`, `Amazonbot`), and model training crawlers (`GPTBot`, `ClaudeBot`, `Google-Extended`, `Meta-ExternalAgent`, `Bytespider`, `CCBot`) without slowing down page responses.

Also forwards transient client IPs and RFC 9421 Web Bot Auth headers (`Signature`, `Signature-Input`, `Signature-Agent`) so TrimStats can cryptographically verify requests (including UA-less signed agents like Meta `Muse`) and detect spoofed crawlers without storing visitor IPs. Query strings and hash fragments are stripped automatically before sending so tokens or PII in URLs never leave your server.

Ships dual **ESM** and **CommonJS** builds with TypeScript declarations. Requires **Node.js >= 18** (or any Web Fetch edge runtime).

## Install

```bash
npm install @trimstats/ai-crawl
```

## Quick Start

### Next.js (`proxy.ts` in Next.js 16+, or `middleware.ts` in Next.js 15 and earlier)

```ts
import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server';
import { trackAiCrawler } from '@trimstats/ai-crawl';

// Rename `proxy` to `middleware` if using Next.js <= 15 (`middleware.ts`).
export function proxy(request: NextRequest, event: NextFetchEvent) {
  trackAiCrawler(request, event, {
    siteKey: 'pk_live_0123456789abcdef01234567',
  });
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
```

### Cloudflare Workers

```ts
import { trackAiCrawler } from '@trimstats/ai-crawl';

export default {
  async fetch(request: Request, _env: unknown, ctx: ExecutionContext) {
    const response = await fetch(request);
    trackAiCrawler(request, ctx, {
      siteKey: 'pk_live_0123456789abcdef01234567',
      statusCode: response.status,
    });
    return response;
  },
};
```

### Astro / Generic Web Request (2-argument overload, no `waitUntil` context)

When your runtime does not pass a `WaitUntilContext`, call the 2-argument overload `trackAiCrawler(request, options)`. It fires asynchronously, swallows network errors by default, and returns `true` if a crawler or Web Bot Auth request was queued (`false` otherwise).

```ts
import { trackAiCrawler } from '@trimstats/ai-crawl';

export const onRequest = async (context, next) => {
  trackAiCrawler(context.request, {
    siteKey: 'pk_live_0123456789abcdef01234567',
  });
  return next();
};
```

### Express / Connect / Node HTTP

```ts
import express from 'express';
import { createAiCrawlerMiddleware } from '@trimstats/ai-crawl';

const app = express();
app.use(createAiCrawlerMiddleware({ siteKey: 'pk_live_0123456789abcdef01234567' }));
```

`createAiCrawlerMiddleware` hooks `res.on('finish', ...)` so it reports the actual HTTP response `statusCode` without adding latency to the response.

## Options (`TrackAiCrawlerOptions`)

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `siteKey` | `string` | required | Your TrimStats site public key (`pk_live_...`, 24 hex chars after prefix). |
| `apiKey` | `string` | `undefined` | Optional TrimStats API key (`ts_live_...`) sent as `Authorization: Bearer` so the collector trusts forwarded `clientIp` for IP CIDR verification (never expose in browser code). |
| `endpoint` | `string` | `https://collect.trimstats.com/v1/crawlers` | Custom collector ingest URL (`DEFAULT_COLLECTOR_ENDPOINT`). |
| `statusCode` | `number` | `200` | HTTP response status code to record. |
| `country` | `string` | auto-detected | 2-letter ISO country code (auto-read from `request.cf.country`, `cf-ipcountry`, `x-vercel-ip-country`, or `cloudfront-viewer-country`). |
| `clientIp` | `string` | auto-detected | Explicit crawler IP for transient in-memory CIDR verification (never stored; requires `apiKey` to be trusted by the collector). |
| `trustProxyHeaders` | `boolean` | `false` | Trust reverse-proxy IP and host headers (`CF-Connecting-IP`, `X-Forwarded-For`, `X-Real-IP`, `X-Forwarded-Host`) outside Workers/Vercel. Keep `false` unless behind a trusted edge proxy that overwrites these headers on ingress. |
| `disableVerificationForwarding` | `boolean` | `false` | Disable forwarding transient crawler IP and RFC 9421 Web Bot Auth headers. |
| `disableAiAnswers` | `boolean` | `false` | Skip live AI answer fetchers (`ai_answers`). |
| `disableIndexing` | `boolean` | `false` | Skip AI search indexers (`indexing`). |
| `disableTraining` | `boolean` | `false` | Skip model training crawlers (`training`). |
| `ignoreStaticAssets` | `boolean` | `true` | Skip static assets (`.css`, `.js`, `.mjs`, `.cjs`, `.map`, `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.avif`, `.svg`, `.ico`, `.woff`, `.woff2`, `.ttf`, `.otf`, `.eot`, `.mp4`, `.mp3`, `.webm`, `.ogg`, `.wav`, `.pdf`, `.zip`, `.gz`) while keeping `robots.txt`, `llms.txt`, and sitemaps. |
| `onlyGetAndHead` | `boolean` | `true` | Only report `GET` and `HEAD` requests. |
| `timeoutMs` | `number` | `3000` | Background fetch timeout in milliseconds (`AbortController`). |
| `fetch` | `typeof fetch` | `globalThis.fetch` | Custom Fetch implementation (useful for testing or custom runtimes). |
| `onError` | `(error: unknown) => void` | `undefined` | Optional error callback; errors are swallowed by default so requests are never blocked. |

## Exported Helpers

| Export | Description |
| --- | --- |
| `trackAiCrawler(request, [context], options)` | Inspects a Web or Node request and asynchronously reports AI crawlers or signed Web Bot Auth agents. Returns `boolean` (`true` if dispatched). |
| `trackAICrawlerRequest` | Alias for `trackAiCrawler`. |
| `createAiCrawlerMiddleware(options)` | Express / Connect / Node HTTP middleware that reports hits on response `finish`. |
| `reportAiCrawlerHit(params)` | Lower-level async function (`Promise<boolean>`) for reporting a single hit with explicit `url`, `userAgent`, optional `timestamp`, `method`, `signature`, `signatureInput`, and `signatureAgent`. |
| `classifyAiCrawler(userAgent)` | Classifies a User-Agent string into `{ crawler, label, botName, category }` or `null`. |
| `isAiCrawler(userAgent)` | Returns `true` if the User-Agent matches a known AI crawler. |
| `hasWebBotAuthHeaders(headers)` | Returns `true` when headers carry RFC 9421 Web Bot Auth signatures (`Signature` + `Signature-Input` with `tag="web-bot-auth"` or `Signature-Agent`). |
| `DEFAULT_COLLECTOR_ENDPOINT` | `'https://collect.trimstats.com/v1/crawlers'`. |

## Documentation

Full guide: [https://www.trimstats.com/docs/ai-crawlers](https://www.trimstats.com/docs/ai-crawlers)

## License

MIT
