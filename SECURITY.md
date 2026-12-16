# Security Policy

## Reporting a Vulnerability

Please report security issues privately by emailing **contact@trimstats.com** instead of opening a public GitHub issue.

Include:
- Affected package and version (for example `@trimstats/mcp@0.9.1` or `trimstats-analytics 1.2.0`)
- Minimal reproduction steps or proof of concept
- Potential impact

We acknowledge security reports within 2 business days and coordinate fixes before public disclosure.

## Scope Notes

- Never expose `ts_live_...` API keys in browser code, HTML, public env vars, or URLs.
- Only `pk_live_...` site public keys are intended for client-side `t.js` snippets.
