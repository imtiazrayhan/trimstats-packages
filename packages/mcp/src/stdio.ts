import type { Readable, Writable } from 'node:stream';
import { handleMcpJsonRpcPayload, type TrimStatsMcpBackend } from './protocol.js';
import { TRIMSTATS_MCP_WRITE_TOOLS } from './tools.js';

const MAX_LINE_BYTES = 1024 * 1024; // 1 MB per JSON-RPC message line
const MAX_PENDING_LINES = 64;
const RESUME_PENDING_LINES = 32;
const DEFAULT_MAX_CONCURRENCY = 8;
const MAX_ALLOWED_CONCURRENCY = 16;

const WRITE_TOOL_NAMES: ReadonlySet<string> = new Set(
  TRIMSTATS_MCP_WRITE_TOOLS.map((tool) => tool.name),
);

function isConcurrentSafePayload(parsed: unknown): boolean {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return false;
  const record = parsed as Record<string, unknown>;
  const method = record.method;
  if (method === 'resources/read') return true;
  if (method === 'tools/call') {
    const params = record.params;
    if (!params || typeof params !== 'object' || Array.isArray(params)) return false;
    const name = (params as Record<string, unknown>).name;
    return typeof name === 'string' && !WRITE_TOOL_NAMES.has(name);
  }
  return false;
}

export interface StdioServerOptions {
  backend: TrimStatsMcpBackend;
  allowWrites?: boolean;
  /** Maximum concurrent in-flight read-only JSON-RPC requests (default 8, clamped 1..16). */
  maxConcurrency?: number;
  stdin?: Readable;
  stdout?: Writable;
  stderr?: Writable;
}

type QueuedWork =
  | { kind: 'parsed'; parsed: unknown; barrier: boolean }
  | { kind: 'error'; code: number; message: string; barrier: true };

/**
 * Runs a line-delimited JSON-RPC 2.0 MCP server over stdio.
 * Dispatches independent read-only tool and resource calls concurrently up to
 * `maxConcurrency` while serializing `stdout` frames and treating write tools and
 * lifecycle calls as ordering barriers. Diagnostics go only to `stderr`.
 */
export function runStdioServer(options: StdioServerOptions): Promise<void> {
  const stdin = options.stdin ?? process.stdin;
  const stdout = options.stdout ?? process.stdout;
  const stderr = options.stderr ?? process.stderr;
  const rawConcurrency = options.maxConcurrency ?? DEFAULT_MAX_CONCURRENCY;
  const maxConcurrency = Math.max(
    1,
    Math.min(MAX_ALLOWED_CONCURRENCY, Math.trunc(rawConcurrency) || DEFAULT_MAX_CONCURRENCY),
  );

  return new Promise((resolve) => {
    let buffer = '';
    let writeChain: Promise<void> = Promise.resolve();
    const queue: QueuedWork[] = [];
    let inFlight = 0;
    let barrierActive = false;
    let paused = false;
    let inputClosed = false;
    let resolved = false;

    const writeLine = (payload: unknown): Promise<void> =>
      new Promise((res) => {
        const canContinue = stdout.write(`${JSON.stringify(payload)}\n`);
        if (canContinue) {
          res();
          return;
        }
        const onDone = () => {
          stdout.off('drain', onDone);
          stdout.off('close', onDone);
          stdout.off('error', onDone);
          res();
        };
        stdout.once('drain', onDone);
        stdout.once('close', onDone);
        stdout.once('error', onDone);
      });

    const enqueueWrite = (payload: unknown): Promise<void> => {
      writeChain = writeChain.then(() => writeLine(payload));
      return writeChain;
    };

    const maybePauseStdin = () => {
      if (!paused && queue.length + inFlight >= MAX_PENDING_LINES) {
        paused = true;
        stdin.pause();
      }
    };

    const maybeResumeStdin = () => {
      if (paused && queue.length + inFlight <= RESUME_PENDING_LINES) {
        paused = false;
        stdin.resume();
      }
    };

    const maybeResolve = () => {
      if (resolved || !inputClosed || queue.length > 0 || inFlight > 0) return;
      void writeChain.then(() => {
        if (resolved || !inputClosed || queue.length > 0 || inFlight > 0) return;
        resolved = true;
        resolve();
      });
    };

    const runItem = async (item: QueuedWork) => {
      if (item.kind === 'error') {
        await enqueueWrite({
          jsonrpc: '2.0',
          id: null,
          error: { code: item.code, message: item.message },
        });
        return;
      }

      try {
        const outcome = await handleMcpJsonRpcPayload(item.parsed, options.backend, {
          allowWrites: Boolean(options.allowWrites),
        });
        if (outcome.kind === 'response') {
          await enqueueWrite(outcome.response);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Internal server error';
        stderr.write(`[trimstats-mcp] unexpected error: ${msg}\n`);
      }
    };

    const pump = () => {
      while (queue.length > 0) {
        const next = queue[0]!;
        if (next.barrier) {
          if (inFlight > 0 || barrierActive) return;
          queue.shift();
          barrierActive = true;
          inFlight += 1;
          void runItem(next).finally(() => {
            barrierActive = false;
            inFlight -= 1;
            maybeResumeStdin();
            pump();
            maybeResolve();
          });
          return;
        }

        if (barrierActive || inFlight >= maxConcurrency) return;
        queue.shift();
        inFlight += 1;
        void runItem(next).finally(() => {
          inFlight -= 1;
          maybeResumeStdin();
          pump();
          maybeResolve();
        });
      }
      maybeResolve();
    };

    const enqueueItem = (item: QueuedWork) => {
      queue.push(item);
      maybePauseStdin();
      pump();
    };

    const enqueueLine = (rawLine: string) => {
      const trimmed = rawLine.trim();
      if (!trimmed) return;

      if (Buffer.byteLength(trimmed, 'utf8') > MAX_LINE_BYTES) {
        enqueueItem({
          kind: 'error',
          code: -32600,
          message: 'Message exceeds maximum size limit.',
          barrier: true,
        });
        return;
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        enqueueItem({
          kind: 'error',
          code: -32700,
          message: 'Parse error: invalid JSON.',
          barrier: true,
        });
        return;
      }

      enqueueItem({
        kind: 'parsed',
        parsed,
        barrier: !isConcurrentSafePayload(parsed),
      });
    };

    stdin.setEncoding('utf8');
    stdin.on('data', (chunk: string) => {
      buffer += chunk;
      if (Buffer.byteLength(buffer, 'utf8') > MAX_LINE_BYTES * 2) {
        buffer = '';
        enqueueItem({
          kind: 'error',
          code: -32600,
          message: 'Input buffer exceeded limit.',
          barrier: true,
        });
        return;
      }

      let newlineIdx = buffer.indexOf('\n');
      while (newlineIdx !== -1) {
        const line = buffer.slice(0, newlineIdx);
        buffer = buffer.slice(newlineIdx + 1);
        enqueueLine(line);
        newlineIdx = buffer.indexOf('\n');
      }
    });

    stdin.on('end', () => {
      if (buffer.trim()) {
        const remainder = buffer;
        buffer = '';
        enqueueLine(remainder);
      }
      inputClosed = true;
      maybeResolve();
    });

    stdin.on('error', () => {
      inputClosed = true;
      maybeResolve();
    });
  });
}
