import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { describe, it } from 'node:test';
import {
  buildInstallPlan,
  buildScriptTag,
  detectProjectFramework,
  getConfigPath,
  parseArgv,
  runCli,
  writeCliConfig,
} from '../dist/index.js';

const WRITE_KEY = 'ts_live_write0123456789abcdefghijklmnopqrstuvwxyz';
const SITE_ID = '11111111-1111-4111-8111-111111111111';
const GOAL_ID = '22222222-2222-4222-8222-222222222222';
const SEG_ID = '33333333-3333-4333-8333-333333333333';

function captureRun(opts) {
  const stdout = new PassThrough();
  const stderr = new PassThrough();
  const outChunks = [];
  const errChunks = [];
  stdout.on('data', (c) => outChunks.push(c.toString('utf8')));
  stderr.on('data', (c) => errChunks.push(c.toString('utf8')));
  return runCli({ ...opts, stdout, stderr }).then((code) => ({
    code,
    stdout: outChunks.join(''),
    stderr: errChunks.join(''),
  }));
}

describe('parseArgv', () => {
  it('parses flags, equals assignments, booleans, and positionals', () => {
    const parsed = parseArgv([
      'overview',
      '--site',
      SITE_ID,
      '--compact',
      '--limit=5',
      '--json',
    ]);
    assert.deepEqual(parsed.positionals, ['overview']);
    assert.equal(parsed.flags.site, SITE_ID);
    assert.equal(parsed.flags.compact, true);
    assert.equal(parsed.flags.limit, '5');
    assert.equal(parsed.flags.json, true);
  });
});

describe('framework detection & install plan', () => {
  it('detects Next.js App Router and Astro layouts cleanly', () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'trimstats-cli-detect-'));
    try {
      const nextDir = path.join(tmpRoot, 'next-app');
      fs.mkdirSync(path.join(nextDir, 'app'), { recursive: true });
      fs.writeFileSync(path.join(nextDir, 'package.json'), JSON.stringify({ dependencies: { next: '16.0.0' } }));
      fs.writeFileSync(path.join(nextDir, 'pnpm-lock.yaml'), '');
      fs.writeFileSync(path.join(nextDir, 'app/layout.tsx'), 'export default function RootLayout() {}');

      const nextPlan = buildInstallPlan(nextDir, {
        publicKey: 'pk_live_abc123def456789012345678',
        siteId: SITE_ID,
        trackingMode: 'first_party',
        frictionEnabled: true,
      });
      assert.equal(nextPlan.detection.framework, 'nextjs-app');
      assert.equal(nextPlan.detection.targetFile, 'app/layout.tsx');
      assert.equal(nextPlan.detection.packageManager, 'pnpm');
      assert.ok(nextPlan.frameworkSnippet.includes('data-mode="first-party"'));
      assert.ok(nextPlan.frameworkSnippet.includes('data-friction="true"'));
      assert.ok(nextPlan.aiCrawlerSnippet?.includes('@trimstats/ai-crawl'));

      const astroDir = path.join(tmpRoot, 'astro-site');
      fs.mkdirSync(path.join(astroDir, 'src/layouts'), { recursive: true });
      fs.writeFileSync(path.join(astroDir, 'package.json'), JSON.stringify({ dependencies: { astro: '5.0.0' } }));
      fs.writeFileSync(path.join(astroDir, 'src/layouts/Layout.astro'), '<html></html>');
      const astroDet = detectProjectFramework(astroDir);
      assert.equal(astroDet.framework, 'astro');
      assert.equal(astroDet.targetFile, 'src/layouts/Layout.astro');

      const astroPlan = buildInstallPlan(astroDir, {
        publicKey: 'pk_live_abc123def456789012345678',
        siteId: SITE_ID,
      });
      assert.ok(astroPlan.frameworkSnippet.includes('<script is:inline defer '));
      assert.ok(
        astroPlan.aiCrawlerSnippet?.includes(
          'trackAiCrawler(context.request, { siteKey: "pk_live_abc123def456789012345678"',
        ),
      );
      assert.equal(astroPlan.aiCrawlerSnippet?.includes(', undefined,'), false);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('emits data-vitals and data-errors in buildScriptTag and buildInstallPlan across Next.js App Router, Nuxt, Astro, and Static HTML', () => {
    const publicKey = 'pk_live_abc123def456789012345678';

    const baseTag = buildScriptTag({ publicKey });
    assert.equal(baseTag.includes('data-vitals'), false);
    assert.equal(baseTag.includes('data-errors'), false);

    const vitalsOnlyTag = buildScriptTag({ publicKey, vitalsEnabled: true });
    assert.ok(vitalsOnlyTag.includes('data-vitals="true"'));
    assert.equal(vitalsOnlyTag.includes('data-errors'), false);

    const errorsOnlyTag = buildScriptTag({ publicKey, errorsEnabled: true });
    assert.equal(errorsOnlyTag.includes('data-vitals'), false);
    assert.ok(errorsOnlyTag.includes('data-errors="true"'));

    const fullTag = buildScriptTag({
      publicKey,
      trackingMode: 'first_party',
      frictionEnabled: true,
      vitalsEnabled: true,
      errorsEnabled: true,
    });
    assert.ok(fullTag.includes('data-mode="first-party"'));
    assert.ok(fullTag.includes('data-friction="true"'));
    assert.ok(fullTag.includes('data-vitals="true"'));
    assert.ok(fullTag.includes('data-errors="true"'));

    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'trimstats-cli-vitals-errors-'));
    try {
      // Next.js App Router
      const nextDir = path.join(tmpRoot, 'next-app');
      fs.mkdirSync(path.join(nextDir, 'app'), { recursive: true });
      fs.writeFileSync(path.join(nextDir, 'package.json'), JSON.stringify({ dependencies: { next: '16.0.0' } }));
      fs.writeFileSync(path.join(nextDir, 'app/layout.tsx'), 'export default function RootLayout() {}');
      const nextPlan = buildInstallPlan(nextDir, {
        publicKey,
        siteId: SITE_ID,
        vitalsEnabled: true,
        errorsEnabled: true,
      });
      assert.equal(nextPlan.detection.framework, 'nextjs-app');
      assert.ok(nextPlan.scriptTag.includes('data-vitals="true"'));
      assert.ok(nextPlan.scriptTag.includes('data-errors="true"'));
      assert.ok(nextPlan.frameworkSnippet.includes('  data-vitals="true"'));
      assert.ok(nextPlan.frameworkSnippet.includes('  data-errors="true"'));

      // Nuxt
      const nuxtDir = path.join(tmpRoot, 'nuxt-app');
      fs.mkdirSync(nuxtDir, { recursive: true });
      fs.writeFileSync(path.join(nuxtDir, 'package.json'), JSON.stringify({ dependencies: { nuxt: '3.15.0' } }));
      fs.writeFileSync(path.join(nuxtDir, 'nuxt.config.ts'), 'export default defineNuxtConfig({})');
      const nuxtPlan = buildInstallPlan(nuxtDir, {
        publicKey,
        siteId: SITE_ID,
        vitalsEnabled: true,
        errorsEnabled: true,
      });
      assert.equal(nuxtPlan.detection.framework, 'nuxt');
      assert.ok(nuxtPlan.frameworkSnippet.includes('"data-vitals":"true"'));
      assert.ok(nuxtPlan.frameworkSnippet.includes('"data-errors":"true"'));

      // Astro
      const astroDir = path.join(tmpRoot, 'astro-app');
      fs.mkdirSync(path.join(astroDir, 'src/layouts'), { recursive: true });
      fs.writeFileSync(path.join(astroDir, 'package.json'), JSON.stringify({ dependencies: { astro: '5.0.0' } }));
      fs.writeFileSync(path.join(astroDir, 'src/layouts/Layout.astro'), '<html></html>');
      const astroPlan = buildInstallPlan(astroDir, {
        publicKey,
        siteId: SITE_ID,
        vitalsEnabled: true,
        errorsEnabled: true,
      });
      assert.equal(astroPlan.detection.framework, 'astro');
      assert.ok(astroPlan.frameworkSnippet.includes('<script is:inline defer '));
      assert.ok(astroPlan.frameworkSnippet.includes('data-vitals="true"'));
      assert.ok(astroPlan.frameworkSnippet.includes('data-errors="true"'));

      // Static HTML (default branch)
      const staticDir = path.join(tmpRoot, 'static-app');
      fs.mkdirSync(staticDir, { recursive: true });
      fs.writeFileSync(path.join(staticDir, 'index.html'), '<!doctype html><html></html>');
      const staticPlan = buildInstallPlan(staticDir, {
        publicKey,
        siteId: SITE_ID,
        vitalsEnabled: true,
        errorsEnabled: true,
      });
      assert.equal(staticPlan.detection.framework, 'static-html');
      assert.ok(staticPlan.frameworkSnippet.includes('data-vitals="true"'));
      assert.ok(staticPlan.frameworkSnippet.includes('data-errors="true"'));
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});

describe('trimstats CLI end-to-end flows', () => {
  it('handles auth login/status/logout with 0600 permissions, CRUD commands, init, verify, and JSON errors', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'trimstats-cli-test-'));
    const env = { TRIMSTATS_CONFIG_DIR: tmpDir };
    const calls = [];

    const mockFetch = async (url, init) => {
      const urlStr = String(url);
      calls.push({ url: urlStr, method: init?.method ?? 'GET', body: init?.body });

      if (urlStr.endsWith('/v1/sites') && (init?.method ?? 'GET') === 'GET') {
        return new Response(
          JSON.stringify({
            sites: [
              {
                id: SITE_ID,
                name: 'Acme',
                domain: 'acme.com',
                publicKey: 'pk_live_00112233445566778899aabb',
                trackingMode: 'cookieless',
                frictionEnabled: false,
                timezone: 'UTC',
                createdAt: '2026-12-01T00:00:00.000Z',
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }

      if (urlStr.endsWith('/v1/sites') && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            site: {
              id: SITE_ID,
              name: 'New App',
              domain: 'newapp.dev',
              publicKey: 'pk_live_fedcba987654321001234567',
              trackingMode: 'cookieless',
              frictionEnabled: true,
              timezone: 'UTC',
              createdAt: '2026-12-02T00:00:00.000Z',
            },
          }),
          { status: 201, headers: { 'content-type': 'application/json' } },
        );
      }

      if (urlStr.includes('/overview')) {
        if (urlStr.includes('limit=99')) {
          return new Response(
            JSON.stringify({
              error: 'Invalid response budget query parameters',
              issues: [{ path: 'limit', message: 'Too big', code: 'too_big' }],
            }),
            { status: 400, headers: { 'content-type': 'application/json' } },
          );
        }
        return new Response(
          JSON.stringify({
            compact: true,
            totals: { visitors: 320, pageviews: 910, sessions: 400, bounceRate: 38 },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }

      if (urlStr.endsWith('/verify')) {
        return new Response(
          JSON.stringify({ verified: true, events24h: 88, lastEventAt: '2026-12-02 01:00:00.000' }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }

      if (urlStr.includes('/browser-agents')) {
        return new Response(
          JSON.stringify({
            compact: true,
            verdict: 'agent_only',
            totals: {
              humanSessions: 1200,
              agentOnlySessions: 42,
              humanAndAgentSessions: 11,
              scriptBotSessions: 7,
              totalAgentSessions: 60,
              agentSharePct: 4.8,
            },
            agents: [{ agentId: 'claude-chrome', agentName: 'Claude in Chrome', sessions: 42 }],
            pages: [{ pathname: '/pricing', sessions: 19 }],
            recentSessions: [],
            attribution: {
              assistedRevenueCents: 14900,
              assistedOrders: 3,
              assistedCustomers: 3,
              goalConversions: 9,
              convertingVisitors: 7,
              byAgent: [],
              goals: [],
            },
            diagnostics: {
              totalFrictionEvents: 11,
              rageClicks: 4,
              deadClicks: 7,
              affectedSessions: 5,
              journeys: [],
              frictionElements: [],
            },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }

      if (urlStr.endsWith('/goals') && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            goal: { id: GOAL_ID, name: 'Signup', type: 'event', matchRule: 'signup', defaultValueCents: 0 },
          }),
          { status: 201, headers: { 'content-type': 'application/json' } },
        );
      }

      if (urlStr.endsWith(`/goals/${GOAL_ID}`) && init?.method === 'DELETE') {
        return new Response(JSON.stringify({ deleted: true }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }

      if (urlStr.endsWith('/segments') && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            segment: { id: SEG_ID, siteId: SITE_ID, name: 'US Mobile', filters: { country: 'US', device: 'mobile' } },
          }),
          { status: 201, headers: { 'content-type': 'application/json' } },
        );
      }

      if (urlStr.endsWith('/annotations') && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            annotation: { id: '44444444-4444-4444-8444-444444444444', date: '2026-12-02', title: 'v2.5', category: 'deploy' },
          }),
          { status: 201, headers: { 'content-type': 'application/json' } },
        );
      }

      return new Response(JSON.stringify({ error: 'Not found' }), {
        status: 404,
        headers: { 'content-type': 'application/json' },
      });
    };

    try {
      // Login via stdin avoids shell history exposure and sets defaultSiteId automatically for single-site workspaces
      const stdin = new PassThrough();
      stdin.end(`${WRITE_KEY}\n`);
      const loginRes = await captureRun({
        argv: ['auth', 'login', '--api-key-stdin', '--json'],
        env,
        stdin,
        fetchFn: mockFetch,
      });
      assert.equal(loginRes.code, 0);
      const loginJson = JSON.parse(loginRes.stdout);
      assert.equal(loginJson.authenticated, true);
      assert.equal(loginJson.defaultSiteId, SITE_ID);
      assert.equal(loginRes.stdout.includes(WRITE_KEY), false);

      // Verify file permissions are 0600 on POSIX
      const cfgPath = getConfigPath(env);
      assert.equal(fs.statSync(cfgPath).mode & 0o777, 0o600);

      // auth status masks key and reports defaultSiteId
      const statusRes = await captureRun({ argv: ['auth', 'status', '--json'], env });
      assert.equal(statusRes.code, 0);
      assert.equal(JSON.parse(statusRes.stdout).defaultSiteId, SITE_ID);
      assert.equal(statusRes.stdout.includes(WRITE_KEY), false);

      // overview uses defaultSiteId and passes compact, limit, and --include-agents -> excludeAgents=false
      const ovRes = await captureRun({
        argv: ['overview', '--compact', '--limit', '5', '--include-agents', '--json'],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(ovRes.code, 0);
      assert.equal(JSON.parse(ovRes.stdout).totals.visitors, 320);
      const ovCall = calls.find((c) => c.url.includes('/overview'));
      assert.ok(ovCall && ovCall.url.includes('excludeAgents=false'));

      // 400 validation issues emit structured JSON error envelope to stderr
      const badOvRes = await captureRun({
        argv: ['overview', '--limit', '99', '--json'],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(badOvRes.code, 1);
      const errJson = JSON.parse(badOvRes.stderr);
      assert.equal(errJson.status, 400);
      assert.equal(errJson.issues[0].path, 'limit');

      // verify exits 0 when verified
      const verifyRes = await captureRun({ argv: ['verify', '--json'], env, fetchFn: mockFetch });
      assert.equal(verifyRes.code, 0);
      assert.equal(JSON.parse(verifyRes.stdout).events24h, 88);

      // browser-agents forwards verdict, agentId, pathname, compact, and limit and formats human summary
      const baJsonRes = await captureRun({
        argv: [
          'browser-agents',
          '--from',
          '2026-11-01',
          '--to',
          '2026-11-30',
          '--verdict',
          'agent_only',
          '--agent',
          'claude-chrome',
          '--pathname',
          '/pricing',
          '--compact',
          '--limit',
          '5',
          '--json',
        ],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(baJsonRes.code, 0);
      assert.equal(JSON.parse(baJsonRes.stdout).totals.totalAgentSessions, 60);
      const baCall = calls.find((c) => c.url.includes('/browser-agents'));
      assert.ok(baCall);
      assert.equal(
        baCall.url,
        `https://collect.trimstats.com/v1/sites/${SITE_ID}/browser-agents?from=2026-11-01&to=2026-11-30&verdict=agent_only&agentId=claude-chrome&pathname=%2Fpricing&compact=true&limit=5`,
      );

      const baTextRes = await captureRun({
        argv: ['browser-agents'],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(baTextRes.code, 0);
      assert.match(baTextRes.stdout, /Browser agent sessions: 60 \(agent only: 42, human\+agent: 11, script bot: 7, share: 4\.8%\)/);
      assert.match(baTextRes.stdout, /Assisted rev: \$149\.00 \(3 orders, 9 goals\)/);
      assert.match(baTextRes.stdout, /Agent friction: 11 clicks/);

      // goals create/delete, segments create, annotate add
      const goalAdd = await captureRun({
        argv: ['goals', 'create', '--name', 'Signup', '--type', 'event', '--match', 'signup', '--json'],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(goalAdd.code, 0);

      const goalDel = await captureRun({
        argv: ['goals', 'delete', '--id', GOAL_ID, '--json'],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(goalDel.code, 0);

      const segAdd = await captureRun({
        argv: ['segments', 'create', '--name', 'US Mobile', '--filters-json', '{"country":"US","device":"mobile"}', '--json'],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(segAdd.code, 0);

      const annAdd = await captureRun({
        argv: ['annotate', 'add', '--title', 'v2.5', '--date', '2026-12-02', '--json'],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(annAdd.code, 0);

      // init --create creates site and builds install plan
      const projectDir = path.join(tmpDir, 'proj');
      fs.mkdirSync(projectDir, { recursive: true });
      fs.writeFileSync(path.join(projectDir, 'index.html'), '<html></html>');
      const initRes = await captureRun({
        argv: ['init', '--dir', projectDir, '--create', '--name', 'New App', '--domain', 'newapp.dev', '--friction', '--json'],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(initRes.code, 0);
      const plan = JSON.parse(initRes.stdout);
      assert.equal(plan.detection.framework, 'static-html');
      assert.equal(plan.publicKey, 'pk_live_fedcba987654321001234567');
      assert.ok(plan.scriptTag.includes('data-friction="true"'));

      // logout removes saved config
      const logoutRes = await captureRun({ argv: ['auth', 'logout', '--json'], env });
      assert.equal(logoutRes.code, 0);
      assert.equal(fs.existsSync(cfgPath), false);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('validates init publicKey/siteId/URLs and refuses symlinked config paths (MED-S11)', () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'trimstats-cli-sec-'));
    try {
      assert.throws(() => buildInstallPlan(tmpRoot, { publicKey: "pk_live_' + alert(1) + '" }));
      assert.throws(() =>
        buildInstallPlan(tmpRoot, {
          publicKey: 'pk_live_abc123def456789012345678',
          siteId: '; rm -rf /',
        }),
      );
      assert.throws(() =>
        buildInstallPlan(tmpRoot, {
          publicKey: 'pk_live_abc123def456789012345678',
          collectorUrl: "https://evil.test/' + evil()",
        }),
      );

      // Symlink refusal on config.json
      const cfgDir = path.join(tmpRoot, 'cfg');
      fs.mkdirSync(cfgDir, { recursive: true });
      const targetFile = path.join(tmpRoot, 'outside.txt');
      fs.writeFileSync(targetFile, 'do-not-overwrite');
      fs.symlinkSync(targetFile, path.join(cfgDir, 'config.json'));
      assert.throws(() =>
        writeCliConfig(
          { apiKey: 'ts_live_0123456789abcdef0123456789abcdef0123' },
          { TRIMSTATS_CONFIG_DIR: cfgDir },
        ),
      );
      assert.equal(fs.readFileSync(targetFile, 'utf8'), 'do-not-overwrite');
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('treats --include-agents as boolean flag, bounds --api-key-stdin, and wraps stream body errors (LOW-3)', async () => {
    const parsed = parseArgv(['overview', '--include-agents', '11111111-1111-4111-8111-111111111111']);
    assert.equal(parsed.flags['include-agents'], true);
    assert.deepEqual(parsed.positionals, ['overview', '11111111-1111-4111-8111-111111111111']);

    const hugeStdin = new PassThrough();
    hugeStdin.end('x'.repeat(5000));
    const stdinRes = await captureRun({
      argv: ['auth', 'login', '--api-key-stdin', '--json'],
      env: { TRIMSTATS_CONFIG_DIR: os.tmpdir() },
      stdin: hugeStdin,
    });
    assert.equal(stdinRes.code, 1);
    assert.match(stdinRes.stderr, /maximum allowed size/);

    // Body stream abort inside readBoundedText surfaces cleanly as structured CLI error (not uncaught crash)
    const brokenBodyFetch = async () =>
      new Response(
        new ReadableStream({
          start(controller) {
            controller.error(new Error('socket reset'));
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    const bodyErrRes = await captureRun({
      argv: ['sites', 'list', '--json'],
      env: { TRIMSTATS_API_KEY: 'ts_live_0123456789abcdefghijklmnopqrstuvwxyzABCD' },
      fetchFn: brokenBodyFetch,
    });
    assert.equal(bodyErrRes.code, 1);
    assert.match(bodyErrRes.stderr, /Could not reach TrimStats API/);
  });

  it('supports init --vitals --errors, vitals, errors, and updated --help output', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'trimstats-cli-ve-'));
    const env = {
      TRIMSTATS_API_KEY: WRITE_KEY,
      TRIMSTATS_CONFIG_DIR: tmpDir,
    };
    const calls = [];

    const vitalsPayload = {
      compact: true,
      range: { from: '2026-11-01', to: '2026-11-30' },
      totalSamples: 12450,
      hasAnyData: true,
      metrics: {
        LCP: { p75: 1820, p50: 1410, samples: 2500, good: 2105, needsImprovement: 295, poor: 100, goodPct: 84.2, needsImprovementPct: 11.8, poorPct: 4.0, rating: 'good' },
        INP: { p75: 230, p50: 140, samples: 2400, good: 1704, needsImprovement: 528, poor: 168, goodPct: 71.0, needsImprovementPct: 22.0, poorPct: 7.0, rating: 'needs_improvement' },
        CLS: { p75: 0.042, p50: 0.015, samples: 2550, good: 2410, needsImprovement: 102, poor: 38, goodPct: 94.5, needsImprovementPct: 4.0, poorPct: 1.5, rating: 'good' },
        FCP: { p75: 1210, p50: 920, samples: 2500, good: 2203, needsImprovement: 212, poor: 85, goodPct: 88.1, needsImprovementPct: 8.5, poorPct: 3.4, rating: 'good' },
        TTFB: { p75: 410, p50: 280, samples: 2500, good: 2310, needsImprovement: 140, poor: 50, goodPct: 92.4, needsImprovementPct: 5.6, poorPct: 2.0, rating: 'good' },
      },
      pages: [
        { pathname: '/', samples: 6200, lcpP75: 1650, inpP75: 120, clsP75: 0.031, fcpP75: 1050, ttfbP75: 320, goodPct: 89.5 },
        { pathname: '/pricing', samples: 3100, lcpP75: 2680, inpP75: 230, clsP75: 0.112, fcpP75: 1450, ttfbP75: 490, goodPct: 71.2 },
      ],
      devices: [],
      browsers: [],
      countries: [],
    };

    const errorsPayload = {
      compact: true,
      range: { from: '2026-11-01', to: '2026-11-30' },
      hasAnyData: true,
      totals: {
        occurrences: 342,
        uniqueIssues: 2,
        affectedVisitors: 128,
        affectedPages: 4,
      },
      issues: [
        {
          fingerprint: 'a1b2c3d4e5f60708',
          errorType: 'TypeError',
          message: "Cannot read properties of undefined (reading 'id')",
          sourceFile: '/assets/app.js',
          line: 42,
          col: 11,
          stackTop: 'at checkout (/assets/app.js:42:11)',
          occurrences: 215,
          affectedVisitors: 91,
          firstSeen: '2026-11-02 10:00:00',
          lastSeen: '2026-11-30 14:22:00',
          topPathname: '/checkout',
          topBrowser: 'Chrome',
          topDevice: 'mobile',
          status: 'open',
        },
        {
          fingerprint: '9988776655443322',
          errorType: 'ReferenceError',
          message: 'stripe is not defined',
          sourceFile: '/assets/pay.js',
          line: 18,
          col: 4,
          stackTop: 'at initPay (/assets/pay.js:18:4)',
          occurrences: 127,
          affectedVisitors: 44,
          firstSeen: '2026-11-05 08:15:00',
          lastSeen: '2026-11-29 19:05:00',
          topPathname: '/pricing',
          topBrowser: 'Safari',
          topDevice: 'desktop',
          status: 'resolved',
        },
      ],
      pages: [],
      browsers: [],
      devices: [],
    };

    const mockFetch = async (url, init) => {
      const urlStr = String(url);
      calls.push({ url: urlStr, method: init?.method ?? 'GET' });
      if (urlStr.includes('/vitals')) {
        return new Response(JSON.stringify(vitalsPayload), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (urlStr.includes('/errors')) {
        if (urlStr.includes('fingerprint=0000000000000000')) {
          return new Response(
            JSON.stringify({
              range: { from: '2026-11-01', to: '2026-11-30' },
              hasAnyData: false,
              totals: { occurrences: 0, uniqueIssues: 0, affectedVisitors: 0, affectedPages: 0 },
              issues: [],
              pages: [],
              browsers: [],
              devices: [],
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          );
        }
        return new Response(JSON.stringify(errorsPayload), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ error: 'Not found' }), {
        status: 404,
        headers: { 'content-type': 'application/json' },
      });
    };

    try {
      // Boolean flag parsing ensures --vitals and --errors do not consume following positionals
      const parsedFlags = parseArgv(['init', '--vitals', '--errors', 'extra']);
      assert.equal(parsedFlags.flags.vitals, true);
      assert.equal(parsedFlags.flags.errors, true);
      assert.deepEqual(parsedFlags.positionals, ['init', 'extra']);

      // --help mentions vitals, errors, and init [--vitals] [--errors]
      const helpRes = await captureRun({ argv: ['--help'], env });
      assert.equal(helpRes.code, 0);
      assert.match(helpRes.stdout, /\bvitals\b/);
      assert.match(helpRes.stdout, /\berrors\b/);
      assert.match(helpRes.stdout, /init.*\[--vitals\].*\[--errors\]/);

      // init --vitals --errors --public-key ... --json (offline)
      const projDir = path.join(tmpDir, 'next-proj');
      fs.mkdirSync(path.join(projDir, 'app'), { recursive: true });
      fs.writeFileSync(path.join(projDir, 'package.json'), JSON.stringify({ dependencies: { next: '16.0.0' } }));
      fs.writeFileSync(path.join(projDir, 'app/layout.tsx'), 'export default function Layout() {}');

      const initRes = await captureRun({
        argv: [
          'init',
          '--dir',
          projDir,
          '--public-key',
          'pk_live_0123456789abcdef01234567',
          '--vitals',
          '--errors',
          '--json',
        ],
        env,
      });
      assert.equal(initRes.code, 0);
      const initPlan = JSON.parse(initRes.stdout);
      assert.equal(initPlan.detection.framework, 'nextjs-app');
      assert.ok(initPlan.scriptTag.includes('data-vitals="true"'));
      assert.ok(initPlan.scriptTag.includes('data-errors="true"'));
      assert.ok(initPlan.frameworkSnippet.includes('data-vitals="true"'));
      assert.ok(initPlan.frameworkSnippet.includes('data-errors="true"'));

      // vitals --json forwards all query params
      const vitalsJsonRes = await captureRun({
        argv: [
          'vitals',
          '--site',
          SITE_ID,
          '--from',
          '2026-11-01',
          '--to',
          '2026-11-30',
          '--device',
          'mobile',
          '--pathname',
          '/pricing',
          '--browser',
          'Chrome',
          '--country',
          'US',
          '--compact',
          '--limit',
          '5',
          '--json',
        ],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(vitalsJsonRes.code, 0);
      assert.deepEqual(JSON.parse(vitalsJsonRes.stdout), vitalsPayload);
      const vitalsCall = calls.find((c) => c.url.includes('/vitals'));
      assert.ok(vitalsCall);
      assert.equal(
        vitalsCall.url,
        `https://collect.trimstats.com/v1/sites/${SITE_ID}/vitals?from=2026-11-01&to=2026-11-30&device=mobile&pathname=%2Fpricing&browser=Chrome&country=US&compact=true&limit=5`,
      );

      // vitals human output renders range, samples, all 5 CWV metrics, and top pages
      const vitalsTextRes = await captureRun({
        argv: ['vitals', '--site', SITE_ID],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(vitalsTextRes.code, 0);
      assert.match(vitalsTextRes.stdout, /Core Web Vitals \(2026-11-01 to 2026-11-30\) \| Samples: 12450/);
      assert.match(vitalsTextRes.stdout, /LCP\s+1820ms\s+1410ms\s+84\.2%\s+2500\s+good/);
      assert.match(vitalsTextRes.stdout, /INP\s+230ms\s+140ms\s+71%\s+2400\s+needs_improvement/);
      assert.match(vitalsTextRes.stdout, /CLS\s+0\.042\s+0\.015\s+94\.5%\s+2550\s+good/);
      assert.match(vitalsTextRes.stdout, /FCP\s+1210ms\s+920ms\s+88\.1%\s+2500\s+good/);
      assert.match(vitalsTextRes.stdout, /TTFB\s+410ms\s+280ms\s+92\.4%\s+2500\s+good/);
      assert.match(vitalsTextRes.stdout, /Top Pages:/);
      assert.match(vitalsTextRes.stdout, /\/pricing\s+3100\s+2680ms\s+230ms\s+0\.112\s+71\.2%/);

      // errors --json forwards all query params including --fingerprint
      const errorsJsonRes = await captureRun({
        argv: [
          'errors',
          '--site',
          SITE_ID,
          '--from',
          '2026-11-01',
          '--to',
          '2026-11-30',
          '--pathname',
          '/checkout',
          '--browser',
          'Chrome',
          '--device',
          'mobile',
          '--fingerprint',
          'a1b2c3d4e5f60708',
          '--compact',
          '--limit',
          '10',
          '--json',
        ],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(errorsJsonRes.code, 0);
      assert.deepEqual(JSON.parse(errorsJsonRes.stdout), errorsPayload);
      const errorsCall = calls.find((c) => c.url.includes('/errors'));
      assert.ok(errorsCall);
      assert.equal(
        errorsCall.url,
        `https://collect.trimstats.com/v1/sites/${SITE_ID}/errors?from=2026-11-01&to=2026-11-30&pathname=%2Fcheckout&browser=Chrome&device=mobile&fingerprint=a1b2c3d4e5f60708&compact=true&limit=10`,
      );

      // errors human output renders totals and grouped issues
      const errorsTextRes = await captureRun({
        argv: ['errors', '--site', SITE_ID],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(errorsTextRes.code, 0);
      assert.match(
        errorsTextRes.stdout,
        /JS Errors \(2026-11-01 to 2026-11-30\) \| Occurrences: 342 \| Unique issues: 2 \| Affected visitors: 128 \| Affected pages: 4/,
      );
      assert.match(errorsTextRes.stdout, /a1b2c3d4e5f60708\s+open\s+215\s+TypeError: Cannot read properties of undefined \(reading 'id'\)\s+\/assets\/app\.js:42\s+\/checkout/);
      assert.match(errorsTextRes.stdout, /9988776655443322\s+resolved\s+127\s+ReferenceError: stripe is not defined\s+\/assets\/pay\.js:18\s+\/pricing/);

      // errors human output handles zero-error periods cleanly
      const emptyErrorsRes = await captureRun({
        argv: ['errors', '--site', SITE_ID, '--fingerprint', '0000000000000000'],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(emptyErrorsRes.code, 0);
      assert.match(emptyErrorsRes.stdout, /No JS errors recorded in this period\./);

      // vitals and errors fall back to saved defaultSiteId when --site is omitted
      writeCliConfig({ apiKey: WRITE_KEY, defaultSiteId: SITE_ID }, env);
      const envConfigOnly = { TRIMSTATS_CONFIG_DIR: tmpDir };
      const defaultVitalsRes = await captureRun({
        argv: ['vitals', '--json'],
        env: envConfigOnly,
        fetchFn: mockFetch,
      });
      assert.equal(defaultVitalsRes.code, 0);
      assert.equal(JSON.parse(defaultVitalsRes.stdout).totalSamples, 12450);

      const defaultErrorsRes = await captureRun({
        argv: ['errors', '--json'],
        env: envConfigOnly,
        fetchFn: mockFetch,
      });
      assert.equal(defaultErrorsRes.code, 0);
      assert.equal(JSON.parse(defaultErrorsRes.stdout).totals.occurrences, 342);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('queries /v1/sites/:siteId/search-console via trimstats search in text and --json modes', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'trimstats-cli-search-'));
    const env = {
      TRIMSTATS_API_KEY: WRITE_KEY,
      TRIMSTATS_CONFIG_DIR: tmpDir,
    };
    const seenUrls = [];
    const searchPayload = {
      compact: true,
      range: { from: '2026-11-01', to: '2026-11-30' },
      connected: true,
      hasAnyData: true,
      propertyUrl: 'sc-domain:trimstats.com',
      propertyType: 'domain',
      googleEmail: 'founder@trimstats.com',
      lastSyncedAt: '2026-12-06T08:00:00.000Z',
      lastSyncedDate: '2026-12-05',
      lastError: null,
      accountRevoked: false,
      summary: {
        clicks: 420,
        impressions: 12000,
        ctr: 3.5,
        position: 6.4,
        prevClicks: 350,
        prevImpressions: 10000,
        prevCtr: 3.5,
        prevPosition: 7.1,
      },
      queries: [
        { query: 'privacy analytics', clicks: 120, impressions: 2400, ctr: 5.0, position: 3.2 },
      ],
      pages: [
        {
          pathname: '/pricing',
          clicks: 150,
          impressions: 3000,
          ctr: 5.0,
          position: 3.1,
          googleVisitors: 140,
          conversions: 8,
          revenueCents: 44000,
        },
      ],
      countries: [],
      devices: [],
    };
    const mockFetch = async (url) => {
      seenUrls.push(String(url));
      return new Response(JSON.stringify(searchPayload), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    };

    try {
      const jsonRes = await captureRun({
        argv: [
          'search',
          '--site',
          SITE_ID,
          '--from',
          '2026-11-01',
          '--to',
          '2026-11-30',
          '--search',
          'privacy',
          '--compact',
          '--limit',
          '5',
          '--json',
        ],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(jsonRes.code, 0);
      assert.equal(JSON.parse(jsonRes.stdout).summary.clicks, 420);
      assert.match(seenUrls[0], /\/v1\/sites\/.*\/search-console\?/);
      assert.match(seenUrls[0], /search=privacy/);
      assert.match(seenUrls[0], /compact=true/);
      assert.match(seenUrls[0], /limit=5/);

      const textRes = await captureRun({
        argv: ['search', '--site', SITE_ID],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(textRes.code, 0);
      assert.match(
        textRes.stdout,
        /Search Console \[sc-domain:trimstats\.com\] \(2026-11-01 to 2026-11-30\) \| Clicks: 420 \| Impressions: 12000 \| CTR: 3\.50% \| Avg Pos: #6\.4/,
      );
      assert.match(textRes.stdout, /privacy analytics/);
      assert.match(textRes.stdout, /\/pricing/);
      assert.match(textRes.stdout, /\$440\.00/);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('supports `trimstats uptime` in both --json and formatted table modes', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'trimstats-cli-uptime-'));
    const env = { XDG_CONFIG_HOME: tmpDir, TRIMSTATS_API_KEY: WRITE_KEY };
    const seenUrls = [];
    const uptimePayload = {
      range: { from: '2026-11-01', to: '2026-11-30' },
      planLimits: { maxMonitors: 5, minIntervalSeconds: 60 },
      summary: {
        totalMonitors: 2,
        enabledMonitors: 2,
        upMonitors: 1,
        downMonitors: 1,
        pausedMonitors: 0,
        overallUptimePct: 99.42,
        avgResponseTimeMs: 138,
        activeIncidents: 1,
        nearestTlsDaysRemaining: 19,
      },
      monitors: [
        {
          id: GOAL_ID,
          name: 'Marketing Site',
          url: 'https://example.com',
          enabled: true,
          currentStatus: 'up',
          uptimePct: 100,
          avgResponseTimeMs: 110,
          p95ResponseTimeMs: 210,
          tlsDaysRemaining: 62,
          lastStatusCode: 200,
        },
        {
          id: SEG_ID,
          name: 'API Gateway',
          url: 'https://api.example.com/health',
          enabled: true,
          currentStatus: 'down',
          uptimePct: 98.84,
          avgResponseTimeMs: 166,
          p95ResponseTimeMs: 380,
          tlsDaysRemaining: 19,
          lastStatusCode: 503,
        },
      ],
      incidents: [
        {
          monitorName: 'API Gateway',
          startedAt: '2026-11-30T10:15:00.000Z',
          resolvedAt: null,
          durationSeconds: null,
          causeCode: 'http_status',
          causeDetail: 'HTTP 503 Service Unavailable',
          httpStatusCode: 503,
        },
      ],
    };
    const mockFetch = async (url) => {
      seenUrls.push(String(url));
      return new Response(JSON.stringify(uptimePayload), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    };

    try {
      const jsonRes = await captureRun({
        argv: [
          'uptime',
          '--site',
          SITE_ID,
          '--from',
          '2026-11-01',
          '--to',
          '2026-11-30',
          '--monitor',
          GOAL_ID,
          '--json',
        ],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(jsonRes.code, 0);
      assert.equal(JSON.parse(jsonRes.stdout).summary.overallUptimePct, 99.42);
      assert.match(seenUrls[0], /\/v1\/sites\/.*\/uptime\?/);
      assert.match(seenUrls[0], new RegExp(`monitorId=${GOAL_ID}`));

      const textRes = await captureRun({
        argv: ['uptime', '--site', SITE_ID],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(textRes.code, 0);
      assert.match(textRes.stdout, /Monitors: 2 \(1 up, 1 down, 0 paused\)/);
      assert.match(textRes.stdout, /Availability: 99\.42%/);
      assert.match(textRes.stdout, /Min TLS: 19d/);
      assert.match(textRes.stdout, /API Gateway/);
      assert.match(textRes.stdout, /HTTP 503 Service Unavailable/);

      const badMonitorRes = await captureRun({
        argv: ['uptime', '--site', SITE_ID, '--monitor', 'invalid-id'],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(badMonitorRes.code, 1);
      assert.match(badMonitorRes.stderr, /valid UUID/);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('runs closed-loop fixes list, claim, complete, verify, and dismiss commands cleanly', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'trimstats-cli-fixes-'));
    const env = { XDG_CONFIG_HOME: tmpDir, TRIMSTATS_API_KEY: WRITE_KEY };
    const FIX_ID = '55555555-5555-4555-8555-555555555555';
    const seen = [];

    const mockFetch = async (url, init) => {
      const u = String(url);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : null;
      seen.push({ url: u, method, body });

      if (u.includes('/claim')) {
        return new Response(
          JSON.stringify({
            ticket: { id: FIX_ID, title: 'Fix LCP on /pricing', status: 'claimed' },
            agentPrompt: '# TrimStats Fix Ticket\nOptimize LCP on /pricing',
            verificationCriteria: 'Re-check at +48h and +7d',
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      if (u.includes('/complete')) {
        return new Response(
          JSON.stringify({
            ticket: { id: FIX_ID, status: 'verifying' },
            annotationCreated: true,
            immediateCheck: null,
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      if (method === 'PATCH') {
        return new Response(
          JSON.stringify({
            ticket: { id: FIX_ID, status: body.action === 'dismiss' ? 'dismissed' : 'verifying' },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      return new Response(
        JSON.stringify({
          tickets: [
            {
              id: FIX_ID,
              priorityScore: 86,
              sourceType: 'web_vital',
              status: 'open',
              pathname: '/pricing',
              title: 'Optimize LCP on /pricing',
            },
          ],
          stats: { openCount: 1, verifyingCount: 0, verifiedImprovedCount: 2, winRatePct: 100 },
          planLimits: { maxAutoOpenTickets: 5, maxActiveTickets: 25 },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    };

    try {
      const listText = await captureRun({
        argv: ['fixes', 'list', '--site', SITE_ID, '--status', 'open', '--source', 'web_vital'],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(listText.code, 0);
      assert.match(listText.stdout, /Fix Queue \(open: 1, verifying: 0, wins: 2, win rate: 100%\)/);
      assert.match(listText.stdout, /Optimize LCP on \/pricing/);
      assert.match(seen[0].url, /\/v1\/sites\/.*\/fixes\?status=open&sourceType=web_vital/);

      const claimJson = await captureRun({
        argv: ['fixes', 'claim', FIX_ID, '--site', SITE_ID, '--by', 'claude-code', '--force', '--json'],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(claimJson.code, 0);
      assert.equal(JSON.parse(claimJson.stdout).ticket.status, 'claimed');
      assert.equal(seen[1].method, 'POST');
      assert.equal(seen[1].body.claimedBy, 'claude-code');
      assert.equal(seen[1].body.force, true);

      const completeText = await captureRun({
        argv: [
          'fixes',
          'complete',
          FIX_ID,
          '--site',
          SITE_ID,
          '--commit',
          'a1b2c3d',
          '--pr',
          'https://github.com/acme/web/pull/42',
          '--summary',
          'Preloaded hero image',
        ],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(completeText.code, 0);
      assert.match(completeText.stdout, /Deploy annotation created/);
      assert.equal(seen[2].body.commitSha, 'a1b2c3d');

      const verifyRes = await captureRun({
        argv: ['fixes', 'verify', FIX_ID, '--site', SITE_ID, '--json'],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(verifyRes.code, 0);
      assert.equal(seen[3].method, 'PATCH');
      assert.equal(seen[3].body.action, 'verify_now');

      const dismissRes = await captureRun({
        argv: ['fixes', 'dismiss', FIX_ID, '--site', SITE_ID],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(dismissRes.code, 0);
      assert.equal(seen[4].body.action, 'dismiss');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('supports sites update, status-page, uptime CRUD/check, alerts CRUD, and JS error triage commands', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'trimstats-cli-ops-'));
    const env = { TRIMSTATS_CONFIG_DIR: tmpDir, TRIMSTATS_API_KEY: WRITE_KEY };
    const MONITOR_ID = '55555555-5555-4555-8555-555555555555';
    const ALERT_ID = '66666666-6666-4666-8666-666666666666';
    const FP = 'fda97790b90d26a2';
    const seen = [];

    const mockFetch = async (url, init) => {
      const urlStr = String(url);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      seen.push({ url: urlStr, method, body });

      if (urlStr.endsWith(`/v1/sites/${SITE_ID}`) && method === 'PATCH') {
        return new Response(
          JSON.stringify({
            site: {
              id: SITE_ID,
              name: 'TrimStats',
              domain: 'trimstats.com',
              trackingMode: 'cookieless',
              frictionEnabled: true,
              timezone: 'America/New_York',
              allowedDomains: ['trimstats.com', 'www.trimstats.com'],
              createdAt: '2026-12-01T00:00:00.000Z',
            },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      if (urlStr.endsWith('/status-page')) {
        return new Response(
          JSON.stringify({
            slug: 'trimstats',
            suggestedSlug: 'trimstats-com',
            config: {
              enabled: true,
              title: 'TrimStats Status',
              description: null,
              showUrls: true,
              monitorIds: [MONITOR_ID],
              brandName: null,
              accentColor: null,
              hasLogo: false,
              hideTrimStatsBadge: false,
            },
            whiteLabelAllowed: true,
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      if (urlStr.endsWith('/uptime/monitors') && method === 'POST') {
        return new Response(
          JSON.stringify({ monitor: { id: MONITOR_ID, name: body.name, url: body.url } }),
          { status: 201, headers: { 'content-type': 'application/json' } },
        );
      }
      if (urlStr.endsWith(`/uptime/monitors/${MONITOR_ID}`) && method === 'PATCH') {
        return new Response(
          JSON.stringify({ monitor: { id: MONITOR_ID, name: 'Homepage', enabled: false } }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      if (urlStr.endsWith(`/uptime/monitors/${MONITOR_ID}/check`) && method === 'POST') {
        return new Response(
          JSON.stringify({
            monitor: { id: MONITOR_ID, name: 'Homepage' },
            check: {
              checkedAt: '2026-12-14T12:00:00.000Z',
              status: 'up',
              statusCode: 200,
              responseTimeMs: 92,
              tlsDaysRemaining: 74,
              errorCode: 'ok',
              errorDetail: null,
            },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      if (urlStr.endsWith(`/uptime/monitors/${MONITOR_ID}`) && method === 'DELETE') {
        return new Response(JSON.stringify({ deleted: true }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (urlStr.endsWith('/alerts') && method === 'POST') {
        return new Response(
          JSON.stringify({
            alert: { id: ALERT_ID, channel: body.channel, targetLabel: body.email ?? 'Ops Hook' },
          }),
          { status: 201, headers: { 'content-type': 'application/json' } },
        );
      }
      if (urlStr.endsWith(`/alerts/${ALERT_ID}`) && method === 'PATCH') {
        return new Response(
          JSON.stringify({ alert: { id: ALERT_ID, enabled: false } }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      if (urlStr.endsWith(`/alerts/${ALERT_ID}`) && method === 'DELETE') {
        return new Response(JSON.stringify({ deleted: true }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (urlStr.endsWith(`/errors/${FP}`) && method === 'PATCH') {
        return new Response(
          JSON.stringify({ ok: true, fingerprint: FP, status: body.status }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify({ error: 'Not found' }), {
        status: 404,
        headers: { 'content-type': 'application/json' },
      });
    };

    try {
      const siteUpd = await captureRun({
        argv: [
          'sites',
          'update',
          '--site',
          SITE_ID,
          '--friction',
          '--timezone',
          'America/New_York',
          '--allowed-domains',
          'trimstats.com,www.trimstats.com',
        ],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(siteUpd.code, 0);
      assert.equal(seen[0].method, 'PATCH');
      assert.deepEqual(seen[0].body.allowedDomains, ['trimstats.com', 'www.trimstats.com']);

      const spGet = await captureRun({
        argv: ['status-page', '--site', SITE_ID],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(spGet.code, 0);
      assert.match(spGet.stdout, /Status Page: ENABLED/);

      const spUpd = await captureRun({
        argv: [
          'status-page',
          'update',
          '--site',
          SITE_ID,
          '--enable',
          '--slug',
          'trimstats',
          '--show-urls',
          '--monitors',
          MONITOR_ID,
        ],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(spUpd.code, 0);
      assert.equal(seen[2].method, 'PATCH');
      assert.equal(seen[2].body.enabled, true);
      assert.deepEqual(seen[2].body.monitorIds, [MONITOR_ID]);

      const monAdd = await captureRun({
        argv: [
          'uptime',
          'add',
          '--site',
          SITE_ID,
          '--name',
          'Homepage',
          '--url',
          'https://www.trimstats.com/',
          '--interval',
          '60',
        ],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(monAdd.code, 0);
      assert.equal(seen[3].method, 'POST');
      assert.equal(seen[3].body.intervalSeconds, 60);

      const monUpd = await captureRun({
        argv: ['uptime', 'update', MONITOR_ID, '--site', SITE_ID, '--disable'],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(monUpd.code, 0);
      assert.equal(seen[4].body.enabled, false);

      const monCheck = await captureRun({
        argv: ['uptime', 'check', MONITOR_ID, '--site', SITE_ID],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(monCheck.code, 0);
      assert.match(monCheck.stdout, /UP \(HTTP 200, 92ms \| TLS: 74d\)/);

      const monDel = await captureRun({
        argv: ['uptime', 'delete', MONITOR_ID, '--site', SITE_ID],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(monDel.code, 0);

      const alertAdd = await captureRun({
        argv: [
          'alerts',
          'add',
          '--site',
          SITE_ID,
          '--channel',
          'email',
          '--email',
          'owner@trimstats.com',
          '--types',
          'uptime_down,ssl_expiring',
          '--digest',
          'weekly',
        ],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(alertAdd.code, 0);
      assert.deepEqual(seen[7].body.enabledTypes, ['uptime_down', 'ssl_expiring']);

      const alertUpd = await captureRun({
        argv: ['alerts', 'update', ALERT_ID, '--site', SITE_ID, '--disable'],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(alertUpd.code, 0);
      assert.equal(seen[8].body.enabled, false);

      const alertDel = await captureRun({
        argv: ['alerts', 'rm', ALERT_ID, '--site', SITE_ID],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(alertDel.code, 0);

      const errIgnore = await captureRun({
        argv: ['errors', 'ignore', FP, '--site', SITE_ID],
        env,
        fetchFn: mockFetch,
      });
      assert.equal(errIgnore.code, 0);
      assert.equal(seen[10].method, 'PATCH');
      assert.equal(seen[10].body.status, 'ignored');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
