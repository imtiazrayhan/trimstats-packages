=== TrimStats Analytics ===
Contributors: trimstats
Tags: analytics, privacy, ai-crawlers, chatgpt, claude, gdpr
Requires at least: 5.8
Tested up to: 6.7
Requires PHP: 7.4
Stable tag: 1.2.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Privacy-first web analytics (4.46 KB gzipped) plus automatic server-side tracking for 45 AI crawlers across 19 providers.

== Description ==

TrimStats Analytics connects your WordPress site to [TrimStats](https://www.trimstats.com) with zero manual code:

* **Lightweight human analytics (`t.js`):** Injects the deferred TrimStats tracker (4.46 KB gzipped) in `<head>` for privacy-first visitor analytics, real-browser AI agent detection, human AI referrals, `#:~:text=` cited passage tracking, and optional Core Web Vitals RUM (`data-vitals="true"`) and PII-scrubbed JavaScript error tracking (`data-errors="true"`, both zero monthly event quota).
* **Server-side AI crawler & Web Bot Auth tracking:** Detects and reports 45 non-JS AI crawlers across 19 providers (`ChatGPT-User`, `OAI-SearchBot`, `GPTBot`, `Claude-Agent`, `Claude-User`, `Claude-SearchBot`, `ClaudeBot`, `Google-Agent`, `Gemini-Deep-Research`, `Google-Extended`, `Perplexity-User`, `PerplexityBot`, `Meta-ExternalFetcher`, `Muse`, `Applebot`, `DuckAssistBot`, `Amzn-User`, `Amazonbot`, and more) plus RFC 9421 Web Bot Auth signed agents on PHP `shutdown`.
* **Verification & privacy built in:** Forwards RFC 9421 headers (`Signature`, `Signature-Input`, `Signature-Agent`) for in-memory cryptographic Web Bot Auth verification without persisting visitor IPs, strips URL query strings, and anchors URLs to `home_url()`. Add an optional server-side workspace API key (`ts_live_...`) in plugin settings to also verify crawler IPs in memory against 12 published IP CIDR feeds (`Authorization: Bearer`); without an API key, signed crawlers verify via RFC 9421 and unsigned bots classify by User-Agent.
* **Zero added TTFB:** Calls `fastcgi_finish_request()` or `litespeed_finish_request()` when available before sending a non-blocking `0.5s` `wp_safe_remote_post()` request, and automatically skips `wp-admin`, AJAX, cron, REST API requests, non-`GET`/`HEAD` requests, and static assets (`.css`, `.js`, images, fonts, media, archives).
* **Separate crawler fair-use caps:** AI crawler telemetry does not consume your monthly human event quota (subject to separate per-plan crawler fair-use caps: 100k/mo Starter at 100/min, 500k/mo Growth at 300/min, and 2.5M/mo Scale at 1,000/min).
* **Clean single-site & Multisite uninstall:** Deleting the plugin removes `trimstats_analytics_options` across every site in a WordPress Multisite network via `uninstall.php`.

== Settings & Verification ==

Open **Settings -> TrimStats** (`manage_options` capability required) to configure:

1. **Site Public Key (`site_key`):** Your TrimStats site public key (`pk_live_...` from Site Settings).
2. **API Key (`api_key`, optional):** Optional workspace API key (`ts_live_...` from TrimStats API keys), sent strictly server-side as `Authorization: Bearer` to enable 12-feed IP CIDR verification (`verified` vs `impersonated`).
3. **Inject `t.js` (`track_visitors`):** Enable or disable human visitor, AI Referral, and browser AI agent script injection (default: on).
4. **Exclude Administrators (`exclude_admins`):** Skip injecting `t.js` for logged-in WordPress administrators (`manage_options`, default: on).
5. **UI Friction Signals (`friction_enabled`):** Enable opt-in rage click, dead click, and 90% scroll reach tracking (`data-friction="true"`, default: off).
6. **Core Web Vitals RUM (`vitals_enabled`):** Enable opt-in real-user Core Web Vitals (LCP, INP, CLS, FCP, TTFB) via `data-vitals="true"` (zero monthly event quota, default: off).
7. **JavaScript Error Tracking (`errors_enabled`):** Enable opt-in uncaught JS error and unhandled rejection tracking via `data-errors="true"` (PII-scrubbed, 365-day TTL, zero monthly event quota, default: off).
8. **Identity Mode (`tracking_mode`):** Choose `Cookie-less` (daily rotating salt, zero cookies or storage writes, default) or `First-party ID` (`data-mode="first-party"` for multi-day journeys and retention cohorts; requires visitor consent where applicable under EU/UK ePrivacy/GDPR).
9. **AI Crawler Tracking (`track_crawlers`):** Toggle non-blocking server-side PHP crawler reporting (default: on).
10. **Collector URL (`collector_url`):** Defaults to `https://collect.trimstats.com`; change only for self-hosted deployments.

Click **Send Test AI Crawler Hit** on the settings screen to send a synchronous `ChatGPT-User` test hit to `/v1/crawlers` and verify `HTTP 202` delivery immediately.

== Installation ==

1. In WordPress Admin, go to **Plugins -> Add New -> Upload Plugin**.
2. Upload `trimstats-analytics.zip` and click **Install Now**, then **Activate**.
3. Open **Settings -> TrimStats**, paste your Site Public Key (`pk_live_...`), and click **Save TrimStats Settings**.
4. Optionally click **Send Test AI Crawler Hit** to confirm collector connectivity.

== External Services ==

This plugin connects to the TrimStats analytics collector (`https://collect.trimstats.com`, or your custom configured Collector URL) to load the frontend tracking script and report analytics/crawler telemetry:

* **Frontend script (`https://collect.trimstats.com/t.js`):** Loaded when **Human Visitor Tracking** is enabled to send pageviews, referrals, browser AI agent signals, and optional UI friction, Core Web Vitals RUM, and PII-scrubbed JavaScript error telemetry.
* **Server-side crawler endpoint (`https://collect.trimstats.com/v1/crawlers`):** Called asynchronously on matching AI crawler or RFC 9421 signed requests with the site key, query-stripped page URL, User-Agent, HTTP status code, RFC 9421 signature headers when present (used for in-memory cryptographic verification), and `REMOTE_ADDR` (or proxy IP and `CF-IPCountry` / `CloudFront-Viewer-Country` headers only when explicitly enabled via the `trimstats_trust_proxy_headers` filter, which defaults to `false`). Raw IPs are never persisted, and the collector ignores forwarded client IPs unless authenticated with a server-side `ts_live_` API key.

Review the [TrimStats Privacy Policy](https://www.trimstats.com/legal/privacy) and [Terms of Service](https://www.trimstats.com/legal/terms) for full data handling details.

== Changelog ==

= 1.2.0 =
* Added optional server-side workspace **API Key** (`api_key`, sent as `Authorization: Bearer`) under **Settings -> TrimStats** to enable 12-feed in-memory IP CIDR crawler verification (`verified` vs `impersonated`).
* Updated plugin documentation for the `4.46 KB` gzipped `t.js` tracker.

= 1.1.0 =
* Added opt-in **Core Web Vitals RUM** (`vitals_enabled` / `data-vitals="true"`) and **JavaScript Error Tracking** (`errors_enabled` / `data-errors="true"`) checkboxes under **Settings -> TrimStats** (both default off, zero monthly event quota).

= 1.0.0 =
* Initial release with `t.js` injection, dual identity mode, opt-in UI friction, non-blocking server-side AI crawler and RFC 9421 Web Bot Auth reporting, admin test button, and Multisite-aware uninstall cleanup.
