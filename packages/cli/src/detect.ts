import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_API_URL,
  DEFAULT_TRACKER_URL,
  isValidPublicKey,
  isValidUuid,
  normalizeApiUrl,
} from './config.js';

export type DetectedFramework =
  | 'nextjs-app'
  | 'nextjs-pages'
  | 'astro'
  | 'nuxt'
  | 'sveltekit'
  | 'remix'
  | 'vite'
  | 'static-html'
  | 'generic';

export interface FrameworkDetectionResult {
  framework: DetectedFramework;
  label: string;
  targetFile: string | null;
  middlewareFile: string | null;
  packageManager: 'pnpm' | 'yarn' | 'bun' | 'npm';
}

export interface TrackerSnippetOptions {
  publicKey: string;
  trackerUrl?: string;
  collectorUrl?: string;
  trackingMode?: 'cookieless' | 'first_party';
  frictionEnabled?: boolean;
  vitalsEnabled?: boolean;
  errorsEnabled?: boolean;
}

export interface InstallPlan {
  detection: FrameworkDetectionResult;
  publicKey: string;
  trackerUrl: string;
  collectorUrl: string;
  scriptTag: string;
  frameworkSnippet: string;
  aiCrawlerPackage: string;
  aiCrawlerSnippet: string | null;
  verifyCommand: string;
}

function isRegularFile(filePath: string): boolean {
  try {
    const stat = fs.lstatSync(filePath);
    return !stat.isSymbolicLink() && stat.isFile();
  } catch {
    return false;
  }
}

function existsAny(root: string, candidates: readonly string[]): string | null {
  for (const rel of candidates) {
    if (isRegularFile(path.join(root, rel))) {
      return rel;
    }
  }
  return null;
}

function readPackageDeps(root: string): Record<string, string> {
  const pkgPath = path.join(root, 'package.json');
  if (!isRegularFile(pkgPath)) return {};
  try {
    const parsed = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    return {
      ...(parsed.dependencies ?? {}),
      ...(parsed.devDependencies ?? {}),
    };
  } catch {
    return {};
  }
}

function detectPackageManager(root: string): 'pnpm' | 'yarn' | 'bun' | 'npm' {
  let dir = root;
  for (let depth = 0; depth < 3; depth += 1) {
    if (isRegularFile(path.join(dir, 'pnpm-lock.yaml'))) return 'pnpm';
    if (isRegularFile(path.join(dir, 'yarn.lock'))) return 'yarn';
    if (isRegularFile(path.join(dir, 'bun.lock')) || isRegularFile(path.join(dir, 'bun.lockb'))) {
      return 'bun';
    }
    if (isRegularFile(path.join(dir, 'package-lock.json'))) return 'npm';
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return 'npm';
}

function formatAddCommand(pm: 'pnpm' | 'yarn' | 'bun' | 'npm', pkg: string): string {
  return pm === 'npm' ? `npm install ${pkg}` : `${pm} add ${pkg}`;
}

export function detectProjectFramework(projectDir: string): FrameworkDetectionResult {
  const root = path.resolve(projectDir);
  const deps = readPackageDeps(root);
  const packageManager = detectPackageManager(root);

  if (deps.next || existsAny(root, ['next.config.ts', 'next.config.mjs', 'next.config.js'])) {
    const appLayout = existsAny(root, [
      'src/app/layout.tsx',
      'src/app/layout.jsx',
      'app/layout.tsx',
      'app/layout.jsx',
    ]);
    const middlewareFile = existsAny(root, [
      'proxy.ts',
      'src/proxy.ts',
      'middleware.ts',
      'src/middleware.ts',
    ]);
    if (appLayout) {
      return {
        framework: 'nextjs-app',
        label: 'Next.js (App Router)',
        targetFile: appLayout,
        middlewareFile: middlewareFile ?? 'proxy.ts',
        packageManager,
      };
    }
    const pagesDoc = existsAny(root, [
      'src/pages/_document.tsx',
      'src/pages/_document.jsx',
      'pages/_document.tsx',
      'pages/_document.jsx',
    ]);
    return {
      framework: 'nextjs-pages',
      label: 'Next.js (Pages Router)',
      targetFile: pagesDoc ?? 'pages/_document.tsx',
      middlewareFile: middlewareFile ?? 'middleware.ts',
      packageManager,
    };
  }

  if (deps.astro || existsAny(root, ['astro.config.mjs', 'astro.config.ts'])) {
    const layout = existsAny(root, [
      'src/layouts/Layout.astro',
      'src/layouts/BaseLayout.astro',
      'src/pages/index.astro',
    ]);
    return {
      framework: 'astro',
      label: 'Astro',
      targetFile: layout ?? 'src/layouts/Layout.astro',
      middlewareFile: existsAny(root, ['src/middleware.ts', 'src/middleware.js']) ?? 'src/middleware.ts',
      packageManager,
    };
  }

  if (deps.nuxt || existsAny(root, ['nuxt.config.ts', 'nuxt.config.js'])) {
    return {
      framework: 'nuxt',
      label: 'Nuxt',
      targetFile: existsAny(root, ['nuxt.config.ts', 'nuxt.config.js']) ?? 'nuxt.config.ts',
      middlewareFile: null,
      packageManager,
    };
  }

  if (deps['@sveltejs/kit'] || existsAny(root, ['svelte.config.js', 'svelte.config.ts'])) {
    return {
      framework: 'sveltekit',
      label: 'SvelteKit',
      targetFile: existsAny(root, ['src/app.html']) ?? 'src/app.html',
      middlewareFile: existsAny(root, ['src/hooks.server.ts']) ?? 'src/hooks.server.ts',
      packageManager,
    };
  }

  if (deps['@remix-run/react'] || deps['react-router']) {
    return {
      framework: 'remix',
      label: 'Remix / React Router',
      targetFile: existsAny(root, ['app/root.tsx', 'app/root.jsx']) ?? 'app/root.tsx',
      middlewareFile: null,
      packageManager,
    };
  }

  if (deps.vite || existsAny(root, ['vite.config.ts', 'vite.config.js', 'vite.config.mjs'])) {
    return {
      framework: 'vite',
      label: 'Vite',
      targetFile: existsAny(root, ['index.html', 'public/index.html']) ?? 'index.html',
      middlewareFile: null,
      packageManager,
    };
  }

  const staticHtml = existsAny(root, ['index.html', 'public/index.html', 'src/index.html']);
  if (staticHtml) {
    return {
      framework: 'static-html',
      label: 'Static HTML',
      targetFile: staticHtml,
      middlewareFile: null,
      packageManager,
    };
  }

  return {
    framework: 'generic',
    label: 'Generic Web Project',
    targetFile: null,
    middlewareFile: null,
    packageManager,
  };
}

export function buildScriptTag(options: TrackerSnippetOptions): string {
  const publicKey = options.publicKey.trim();
  if (!isValidPublicKey(publicKey)) {
    throw new Error('Invalid site public key. Expected format pk_live_<24 hex chars>.');
  }
  const trackerUrl = normalizeApiUrl(options.trackerUrl?.trim() || DEFAULT_TRACKER_URL);
  const attrs = [
    'defer',
    `src="${trackerUrl}"`,
    `data-site="${publicKey}"`,
  ];
  if (options.trackingMode === 'first_party') {
    attrs.push('data-mode="first-party"');
  }
  if (options.frictionEnabled) {
    attrs.push('data-friction="true"');
  }
  if (options.vitalsEnabled) {
    attrs.push('data-vitals="true"');
  }
  if (options.errorsEnabled) {
    attrs.push('data-errors="true"');
  }
  return `<script ${attrs.join(' ')}></script>`;
}

export function buildInstallPlan(
  projectDir: string,
  options: TrackerSnippetOptions & { siteId?: string },
): InstallPlan {
  const publicKey = options.publicKey.trim();
  if (!isValidPublicKey(publicKey)) {
    throw new Error('Invalid site public key. Expected format pk_live_<24 hex chars>.');
  }
  const siteId = options.siteId?.trim();
  if (siteId && !isValidUuid(siteId)) {
    throw new Error('Invalid site ID. Expected a valid UUID.');
  }

  const detection = detectProjectFramework(projectDir);
  const trackerUrl = normalizeApiUrl(options.trackerUrl?.trim() || DEFAULT_TRACKER_URL);
  const collectorUrl = normalizeApiUrl(options.collectorUrl?.trim() || DEFAULT_API_URL);
  const scriptTag = buildScriptTag({ ...options, publicKey, trackerUrl, collectorUrl });
  const serializedPublicKey = JSON.stringify(publicKey);
  const serializedCrawlerEndpoint = JSON.stringify(`${collectorUrl}/v1/crawlers`);

  let frameworkSnippet = scriptTag;
  let aiCrawlerSnippet: string | null = null;

  switch (detection.framework) {
    case 'nextjs-app': {
      const extraProps = [
        options.trackingMode === 'first_party' ? '  data-mode="first-party"' : null,
        options.frictionEnabled ? '  data-friction="true"' : null,
        options.vitalsEnabled ? '  data-vitals="true"' : null,
        options.errorsEnabled ? '  data-errors="true"' : null,
      ].filter(Boolean);
      frameworkSnippet = [
        `// Add inside <head> or <body> in ${detection.targetFile ?? 'app/layout.tsx'}`,
        `<script`,
        `  defer`,
        `  src="${trackerUrl}"`,
        `  data-site="${publicKey}"`,
        ...extraProps,
        `/>`,
      ].join('\n');
      aiCrawlerSnippet = [
        `// Optional: track AI crawlers in ${detection.middlewareFile ?? 'proxy.ts'} (${formatAddCommand(detection.packageManager, '@trimstats/ai-crawl')})`,
        `import { trackAiCrawler } from '@trimstats/ai-crawl';`,
        `import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server';`,
        ``,
        `export function proxy(request: NextRequest, event: NextFetchEvent) {`,
        `  trackAiCrawler(request, event, {`,
        `    siteKey: ${serializedPublicKey},`,
        `    endpoint: ${serializedCrawlerEndpoint},`,
        `  });`,
        `  return NextResponse.next();`,
        `}`,
      ].join('\n');
      break;
    }

    case 'nuxt': {
      const scriptEntry: Record<string, unknown> = {
        src: trackerUrl,
        defer: true,
        'data-site': publicKey,
        ...(options.trackingMode === 'first_party' ? { 'data-mode': 'first-party' } : {}),
        ...(options.frictionEnabled ? { 'data-friction': 'true' } : {}),
        ...(options.vitalsEnabled ? { 'data-vitals': 'true' } : {}),
        ...(options.errorsEnabled ? { 'data-errors': 'true' } : {}),
      };
      frameworkSnippet = [
        `// Add inside defineNuxtConfig() in ${detection.targetFile ?? 'nuxt.config.ts'}`,
        `app: {`,
        `  head: {`,
        `    script: [${JSON.stringify(scriptEntry)}],`,
        `  },`,
        `}`,
      ].join('\n');
      break;
    }

    case 'astro': {
      const astroScriptTag = scriptTag.replace('<script ', '<script is:inline ');
      frameworkSnippet = `<!-- Add inside <head> in ${detection.targetFile ?? 'src/layouts/Layout.astro'} -->\n${astroScriptTag}`;
      aiCrawlerSnippet = [
        `// Optional: track AI crawlers in ${detection.middlewareFile ?? 'src/middleware.ts'} (${formatAddCommand(detection.packageManager, '@trimstats/ai-crawl')})`,
        `import { trackAiCrawler } from '@trimstats/ai-crawl';`,
        `export const onRequest = async (context, next) => {`,
        `  trackAiCrawler(context.request, { siteKey: ${serializedPublicKey}, endpoint: ${serializedCrawlerEndpoint} });`,
        `  return next();`,
        `};`,
      ].join('\n');
      break;
    }

    default:
      frameworkSnippet = detection.targetFile
        ? `<!-- Add inside <head> in ${detection.targetFile} -->\n${scriptTag}`
        : scriptTag;
      break;
  }

  const verifyCommand = siteId
    ? `trimstats verify --site ${siteId} --json`
    : 'trimstats verify --site <site_id> --json';

  return {
    detection,
    publicKey,
    trackerUrl,
    collectorUrl,
    scriptTag,
    frameworkSnippet,
    aiCrawlerPackage: '@trimstats/ai-crawl',
    aiCrawlerSnippet,
    verifyCommand,
  };
}
