import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const DEFAULT_API_URL = 'https://collect.trimstats.com';
export const DEFAULT_TRACKER_URL = 'https://collect.trimstats.com/t.js';

const API_KEY_RE = /^ts_live_[A-Za-z0-9_-]{32,64}$/;
const PUBLIC_KEY_RE = /^pk_live_[0-9a-f]{24}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UNSAFE_URL_CHAR_RE = /[\u0000-\u001f\u007f\s'"`<>\\]/;

export interface TrimStatsCliConfig {
  apiKey?: string;
  apiUrl?: string;
  defaultSiteId?: string;
}

export function isValidApiKey(value: string | undefined): value is string {
  return typeof value === 'string' && API_KEY_RE.test(value.trim());
}

export function isValidPublicKey(value: string | undefined): value is string {
  return typeof value === 'string' && PUBLIC_KEY_RE.test(value.trim());
}

export function isValidUuid(value: string | undefined): value is string {
  return typeof value === 'string' && UUID_RE.test(value.trim());
}

export function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (trimmed.length <= 16) return 'ts_live_****';
  return `${trimmed.slice(0, 16)}...${trimmed.slice(-4)}`;
}

export function normalizeApiUrl(rawUrl: string | undefined): string {
  const trimmed = (rawUrl?.trim() || DEFAULT_API_URL).replace(/\/+$/, '');
  if (UNSAFE_URL_CHAR_RE.test(trimmed)) {
    throw new Error('Invalid API URL. URL contains disallowed characters.');
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Invalid API URL. Expected a valid HTTPS URL.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('API URL must not include embedded credentials.');
  }
  if (parsed.search || parsed.hash) {
    throw new Error('API URL must not include query strings or fragments.');
  }
  const host = parsed.hostname.toLowerCase();
  const isLoopback = host === '127.0.0.1' || host === 'localhost' || host === '::1' || host === '[::1]';
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLoopback)) {
    throw new Error('API URL must use HTTPS (HTTP is allowed only for localhost).');
  }
  return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
}

export function getConfigDir(env: NodeJS.ProcessEnv = process.env): string {
  const explicit = env.TRIMSTATS_CONFIG_DIR?.trim();
  if (explicit) return path.resolve(explicit);
  const xdg = env.XDG_CONFIG_HOME?.trim();
  if (xdg) return path.join(xdg, 'trimstats');
  return path.join(os.homedir(), '.config', 'trimstats');
}

export function getConfigPath(env: NodeJS.ProcessEnv = process.env): string {
  return path.join(getConfigDir(env), 'config.json');
}

export function readCliConfig(env: NodeJS.ProcessEnv = process.env): TrimStatsCliConfig {
  const filePath = getConfigPath(env);
  try {
    const stat = fs.lstatSync(filePath);
    if (stat.isSymbolicLink() || !stat.isFile()) return {};
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const obj = parsed as Record<string, unknown>;
    return {
      ...(typeof obj.apiKey === 'string' && obj.apiKey.trim() ? { apiKey: obj.apiKey.trim() } : {}),
      ...(typeof obj.apiUrl === 'string' && obj.apiUrl.trim() ? { apiUrl: obj.apiUrl.trim() } : {}),
      ...(typeof obj.defaultSiteId === 'string' && isValidUuid(obj.defaultSiteId)
        ? { defaultSiteId: obj.defaultSiteId.trim() }
        : {}),
    };
  } catch {
    return {};
  }
}

export function writeCliConfig(
  config: TrimStatsCliConfig,
  env: NodeJS.ProcessEnv = process.env,
): string {
  const dir = getConfigDir(env);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const dirStat = fs.lstatSync(dir);
  if (dirStat.isSymbolicLink() || !dirStat.isDirectory()) {
    throw new Error('Refusing to write credentials into a symlinked or non-directory config path.');
  }
  try {
    fs.chmodSync(dir, 0o700);
  } catch {
    // Best-effort on non-POSIX platforms.
  }

  const filePath = path.join(dir, 'config.json');
  try {
    const existing = fs.lstatSync(filePath);
    if (existing.isSymbolicLink() || !existing.isFile()) {
      throw new Error('Refusing to overwrite a symlinked or non-regular config.json file.');
    }
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code !== 'ENOENT') {
      throw err;
    }
  }

  const payload: TrimStatsCliConfig = {
    ...(config.apiKey ? { apiKey: config.apiKey } : {}),
    ...(config.apiUrl ? { apiUrl: config.apiUrl } : {}),
    ...(config.defaultSiteId ? { defaultSiteId: config.defaultSiteId } : {}),
  };
  const serialized = `${JSON.stringify(payload, null, 2)}\n`;
  const tmpPath = path.join(dir, `.config.${process.pid}.${crypto.randomBytes(8).toString('hex')}.tmp`);
  const flags = fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL;
  let fd: number | null = null;
  try {
    fd = fs.openSync(tmpPath, flags, 0o600);
    fs.writeFileSync(fd, serialized, 'utf8');
    try {
      fs.fchmodSync(fd, 0o600);
    } catch {
      // Best-effort on non-POSIX platforms.
    }
    fs.closeSync(fd);
    fd = null;
    fs.renameSync(tmpPath, filePath);
  } catch (err) {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        // Ignore close errors during cleanup.
      }
    }
    try {
      fs.unlinkSync(tmpPath);
    } catch {
      // Ignore cleanup errors.
    }
    throw err;
  }
  return filePath;
}

export function clearCliConfig(env: NodeJS.ProcessEnv = process.env): boolean {
  const filePath = getConfigPath(env);
  try {
    const stat = fs.lstatSync(filePath);
    if (stat.isSymbolicLink() || !stat.isFile()) {
      throw new Error('Refusing to unlink a symlinked or non-regular config.json file.');
    }
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') return false;
    throw err;
  }
  fs.unlinkSync(filePath);
  return true;
}

export interface ResolvedAuth {
  apiKey: string;
  apiUrl: string;
  source: 'env' | 'config';
  defaultSiteId?: string;
}

export function resolveAuth(
  options: { apiUrlOverride?: string; env?: NodeJS.ProcessEnv } = {},
): ResolvedAuth {
  const env = options.env ?? process.env;
  const saved = readCliConfig(env);
  const envKey = env.TRIMSTATS_API_KEY?.trim();
  const apiKey = envKey || saved.apiKey || '';
  const source: 'env' | 'config' = envKey ? 'env' : 'config';

  if (!isValidApiKey(apiKey)) {
    throw new Error(
      'Missing or invalid TrimStats API key. Set TRIMSTATS_API_KEY or run `trimstats auth login`.',
    );
  }

  const apiUrl = normalizeApiUrl(
    options.apiUrlOverride || env.TRIMSTATS_API_URL || saved.apiUrl || DEFAULT_API_URL,
  );

  return {
    apiKey,
    apiUrl,
    source,
    ...(saved.defaultSiteId ? { defaultSiteId: saved.defaultSiteId } : {}),
  };
}
