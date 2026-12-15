#!/usr/bin/env node
import { createTrimStatsHttpBackend } from './http-backend.js';
import { MCP_SERVER_INFO } from './protocol.js';
import { runStdioServer } from './stdio.js';

const args = process.argv.slice(2);

if (args.includes('--version') || args.includes('-v')) {
  process.stdout.write(`${MCP_SERVER_INFO.version}\n`);
  process.exit(0);
}

if (args.includes('--help') || args.includes('-h')) {
  process.stderr.write(
    [
      `${MCP_SERVER_INFO.name} v${MCP_SERVER_INFO.version}`,
      'Official MCP server for TrimStats web analytics (read-only by default).',
      '',
      'Options:',
      '  --enable-writes   Enable write tools (annotations, fixes, monitors, alerts, goals, funnels, segments, settings; requires a read_write API key).',
      '  -v, --version     Print version.',
      '  -h, --help        Show this help.',
      '',
      'Environment variables:',
      '  TRIMSTATS_API_KEY            Required. API key (ts_live_...) from Workspace -> API keys.',
      '  TRIMSTATS_API_URL            Optional. Defaults to https://collect.trimstats.com',
      '  TRIMSTATS_MCP_ENABLE_WRITES  Optional. Set to 1 or true to enable write tools.',
      '',
      'Example:',
      '  TRIMSTATS_API_KEY=ts_live_... npx -y @trimstats/mcp',
      '',
    ].join('\n'),
  );
  process.exit(0);
}

const envWrites = process.env.TRIMSTATS_MCP_ENABLE_WRITES?.trim().toLowerCase();
const allowWrites =
  args.includes('--enable-writes') || envWrites === '1' || envWrites === 'true';

let backend;
try {
  backend = createTrimStatsHttpBackend({
    apiKey: process.env.TRIMSTATS_API_KEY ?? '',
    apiBaseUrl: process.env.TRIMSTATS_API_URL,
  });
} catch (err) {
  const msg = err instanceof Error ? err.message : 'Invalid configuration.';
  process.stderr.write(`[trimstats-mcp] ${msg}\n`);
  process.exit(1);
}

process.on('SIGINT', () => process.exit(0));
process.on('SIGTERM', () => process.exit(0));

await runStdioServer({ backend, allowWrites });
