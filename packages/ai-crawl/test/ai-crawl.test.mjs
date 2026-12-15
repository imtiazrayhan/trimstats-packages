import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, it } from 'node:test';
import {
  classifyAiCrawler,
  createAiCrawlerMiddleware,
  DEFAULT_COLLECTOR_ENDPOINT,
  hasWebBotAuthHeaders,
  isAiCrawler,
  reportAiCrawlerHit,
  trackAiCrawler,
  trackAICrawlerRequest,
} from '../dist/index.mjs';

const require = createRequire(import.meta.url);
const cjs = require('../dist/index.cjs');

describe('@trimstats/ai-crawl exports & classification', () => {
  it('exposes matching ESM and CJS entrypoints', () => {
    assert.equal(typeof cjs.trackAiCrawler, 'function');
    assert.equal(typeof cjs.trackAICrawlerRequest, 'function');
    assert.equal(typeof cjs.createAiCrawlerMiddleware, 'function');
    assert.equal(typeof cjs.reportAiCrawlerHit, 'function');
    assert.equal(trackAICrawlerRequest, trackAiCrawler);
  });

  it('classifies AI answers, indexing, and training bots accurately', () => {
    assert.deepEqual(classifyAiCrawler('ChatGPT-User/1.0'), {
      crawler: 'chatgpt',
      label: 'ChatGPT',
      category: 'ai_answers',
      botName: 'ChatGPT-User',
    });
    assert.equal(classifyAiCrawler('OAI-SearchBot/1.0')?.category, 'indexing');
    assert.equal(classifyAiCrawler('GPTBot/1.2')?.category, 'training');
    assert.equal(classifyAiCrawler('Claude-User/1.0')?.category, 'ai_answers');
    assert.equal(classifyAiCrawler('Applebot-Extended/1.0')?.category, 'training');
    assert.equal(classifyAiCrawler('Applebot/0.3')?.category, 'indexing');
    assert.equal(isAiCrawler('Mozilla/5.0 Chrome/131.0.0.0 Safari/537.36'), false);
    assert.equal(isAiCrawler('PerplexityBot/1.0'), true);
  });
});

describe('trackAiCrawler (edge / Next.js / Cloudflare)', () => {
  it('forwards AI crawler hit via waitUntil with auto-detected country', async () => {
    const sent = [];
    const mockFetch = async (url, init) => {
      sent.push({ url, body: JSON.parse(init.body) });
      return new Response(null, { status: 202 });
    };

    const promises = [];
    const ctx = { waitUntil: (p) => promises.push(p) };
    const req = new Request('https://example.com/pricing', {
      method: 'GET',
      headers: {
        'user-agent': 'Mozilla/5.0; compatible; ChatGPT-User/1.0',
        'x-vercel-ip-country': 'de',
      },
    });

    const tracked = trackAiCrawler(req, ctx, {
      siteKey: 'pk_test_123456',
      fetch: mockFetch,
    });

    assert.equal(tracked, true);
    assert.equal(promises.length, 1);
    await Promise.all(promises);

    assert.equal(sent.length, 1);
    assert.equal(sent[0].url, DEFAULT_COLLECTOR_ENDPOINT);
    assert.deepEqual(sent[0].body, {
      s: 'pk_test_123456',
      u: 'https://example.com/pricing',
      ua: 'Mozilla/5.0; compatible; ChatGPT-User/1.0',
      st: 200,
      c: 'DE',
    });
  });

  it('tracks robots.txt and llms.txt but skips static assets and human browsers', async () => {
    let calls = 0;
    const mockFetch = async () => {
      calls += 1;
      return new Response(null, { status: 202 });
    };

    const promises = [];
    const ctx = { waitUntil: (p) => promises.push(p) };

    const humanReq = new Request('https://example.com/', {
      headers: { 'user-agent': 'Mozilla/5.0 Chrome/131.0.0.0 Safari/537.36' },
    });
    assert.equal(trackAiCrawler(humanReq, ctx, { siteKey: 'pk_test_123456', fetch: mockFetch }), false);

    const pngReq = new Request('https://example.com/logo.png', {
      headers: { 'user-agent': 'GPTBot/1.2' },
    });
    assert.equal(trackAiCrawler(pngReq, ctx, { siteKey: 'pk_test_123456', fetch: mockFetch }), false);

    const postReq = new Request('https://example.com/api/chat', {
      method: 'POST',
      headers: { 'user-agent': 'ChatGPT-User/1.0' },
    });
    assert.equal(trackAiCrawler(postReq, ctx, { siteKey: 'pk_test_123456', fetch: mockFetch }), false);

    const llmsReq = new Request('https://example.com/llms.txt', {
      headers: { 'user-agent': 'Claude-User/1.0' },
    });
    assert.equal(trackAiCrawler(llmsReq, ctx, { siteKey: 'pk_test_123456', fetch: mockFetch }), true);

    const robotsReq = new Request('https://example.com/robots.txt', {
      headers: { 'user-agent': 'OAI-SearchBot/1.0' },
    });
    assert.equal(trackAiCrawler(robotsReq, ctx, { siteKey: 'pk_test_123456', fetch: mockFetch }), true);

    await Promise.all(promises);
    assert.equal(calls, 2);
  });

  it('respects category opt-out flags and swallows fetch errors safely', async () => {
    let errorCount = 0;
    const failingFetch = async () => {
      throw new Error('network down');
    };

    const skipped = await reportAiCrawlerHit({
      siteKey: 'pk_test_123456',
      url: 'https://example.com/blog',
      userAgent: 'GPTBot/1.2',
      disableTraining: true,
      fetch: failingFetch,
    });
    assert.equal(skipped, false);

    const failed = await reportAiCrawlerHit({
      siteKey: 'pk_test_123456',
      url: 'https://example.com/blog',
      userAgent: 'ChatGPT-User/1.0',
      fetch: failingFetch,
      onError: () => {
        errorCount += 1;
        throw new Error('throwing onError must be swallowed');
      },
    });
    assert.equal(failed, false);
    assert.equal(errorCount, 1);
  });

  it('strips query parameters and cancels response body streams (M9)', async () => {
    let bodyCancelled = false;
    const sent = [];
    const mockFetch = async (_url, init) => {
      sent.push(JSON.parse(init.body));
      return {
        ok: true,
        body: {
          cancel: async () => {
            bodyCancelled = true;
          },
        },
      };
    };

    const ok = await reportAiCrawlerHit({
      siteKey: 'pk_test_123456',
      url: 'https://example.com/invite?token=secret&email=a@b.com#frag',
      userAgent: 'ChatGPT-User/1.0',
      fetch: mockFetch,
    });
    assert.equal(ok, true);
    assert.equal(bodyCancelled, true);
    assert.equal(sent[0].u, 'https://example.com/invite');
  });
});

describe('createAiCrawlerMiddleware (Express / Node HTTP)', () => {
  it('calls next immediately and reports actual statusCode on response finish', async () => {
    const sent = [];
    const mockFetch = async (_url, init) => {
      sent.push(JSON.parse(init.body));
      return new Response(null, { status: 202 });
    };

    const middleware = createAiCrawlerMiddleware({
      siteKey: 'pk_node_123456',
      fetch: mockFetch,
    });

    let nextCalled = false;
    let finishListener = null;
    const req = {
      method: 'GET',
      originalUrl: '/docs/api',
      headers: {
        host: 'docs.example.com',
        'user-agent': 'Perplexity-User/1.0',
      },
    };
    const res = {
      statusCode: 200,
      on: (event, cb) => {
        if (event === 'finish') finishListener = cb;
      },
    };

    middleware(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, true);
    assert.equal(sent.length, 0);

    res.statusCode = 304;
    finishListener();
    await new Promise((r) => setTimeout(r, 15));

    assert.equal(sent.length, 1);
    assert.deepEqual(sent[0], {
      s: 'pk_node_123456',
      u: 'https://docs.example.com/docs/api',
      ua: 'Perplexity-User/1.0',
      st: 304,
    });
  });

  it('forwards transient IP and RFC 9421 Web Bot Auth headers even with standard Chrome UA', async () => {
    const sent = [];
    const mockFetch = async (_url, init) => {
      sent.push(JSON.parse(init.body));
      return new Response(null, { status: 202 });
    };

    const promises = [];
    const ctx = { waitUntil: (p) => promises.push(p) };
    const req = new Request('https://example.com/docs', {
      method: 'GET',
      headers: {
        'user-agent': 'Mozilla/5.0 Chrome/131.0.0.0 Safari/537.36',
        'cf-connecting-ip': '203.0.113.42',
        signature: 'sig1=:dGVzdA==:',
        'signature-input':
          'sig1=("@authority" "signature-agent");created=1735689600;expires=1735689900;keyid="k1";tag="web-bot-auth"',
        'signature-agent': '"https://muse.ai"',
      },
    });

    assert.equal(hasWebBotAuthHeaders(req.headers), true);

    // SEC-H12: untrusted proxy headers (cf-connecting-ip) are ignored unless request.cf or trustProxyHeaders is set
    const untrustedTracked = trackAiCrawler(req, ctx, {
      siteKey: 'pk_test_wba123',
      fetch: mockFetch,
    });
    assert.equal(untrustedTracked, true);
    await Promise.all(promises);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].ip, undefined);
    assert.equal(sent[0].m, 'GET');
    assert.equal(sent[0].sig, 'sig1=:dGVzdA==:');
    assert.equal(sent[0].siga, '"https://muse.ai"');

    // Explicit trustProxyHeaders: true opts into forwarding edge proxy IP headers
    const sentAuth = [];
    const authFetch = async (_url, init) => {
      sentAuth.push({ headers: init.headers, body: JSON.parse(init.body) });
      return new Response(null, { status: 202 });
    };
    const authPromises = [];
    const authCtx = { waitUntil: (p) => authPromises.push(p) };
    const trusted = trackAiCrawler(req, authCtx, {
      siteKey: 'pk_test_wba123',
      apiKey: 'ts_live_secret_token',
      trustProxyHeaders: true,
      fetch: authFetch,
    });
    assert.equal(trusted, true);
    await Promise.all(authPromises);
    assert.equal(sentAuth.length, 1);
    assert.equal(sentAuth[0].body.ip, '203.0.113.42');
    assert.equal(sentAuth[0].headers.authorization, 'Bearer ts_live_secret_token');

    // Cloudflare runtime request.cf trusts cf-connecting-ip automatically, and x-forwarded-for uses rightmost public hop
    const cfPromises = [];
    trackAiCrawler(
      {
        url: 'https://example.com/docs',
        method: 'GET',
        cf: { country: 'US' },
        headers: {
          'user-agent': 'GPTBot/1.2',
          'cf-connecting-ip': '20.171.207.1',
        },
      },
      { waitUntil: (p) => cfPromises.push(p) },
      { siteKey: 'pk_test_wba123', fetch: authFetch },
    );
    trackAiCrawler(
      {
        url: 'https://example.com/docs',
        method: 'GET',
        headers: {
          'user-agent': 'GPTBot/1.2',
          'x-forwarded-for': '20.171.207.1, 198.51.100.77, 10.0.0.5',
        },
      },
      { waitUntil: (p) => cfPromises.push(p) },
      { siteKey: 'pk_test_wba123', trustProxyHeaders: true, fetch: authFetch },
    );
    await Promise.all(cfPromises);
    assert.equal(sentAuth[1].body.ip, '20.171.207.1');
    assert.equal(sentAuth[2].body.ip, '198.51.100.77');

    // Opt-out flag suppresses IP & Web Bot Auth forwarding
    const skipped = trackAiCrawler(req, ctx, {
      siteKey: 'pk_test_wba123',
      disableVerificationForwarding: true,
      fetch: mockFetch,
    });
    assert.equal(skipped, false);
  });

  it('classifies new cloud AI agents including Claude-Agent, OAI-AdsBot, Google-Agent, Manus-User, and Kitesurf', () => {
    assert.equal(classifyAiCrawler('compatible; Claude-Agent/1.0')?.botName, 'Claude-Agent');
    assert.equal(classifyAiCrawler('OAI-AdsBot/1.0')?.botName, 'OAI-AdsBot');
    assert.equal(classifyAiCrawler('Google-Agent/1.0')?.botName, 'Google-Agent');
    assert.equal(classifyAiCrawler('Manus-User/1.0')?.crawler, 'manus');
    assert.equal(classifyAiCrawler('Kitesurf/1.2')?.botName, 'Cloudflare-Browser-Run');
  });

  it('short-circuits Web Bot Auth header checks case-insensitively and shields host apps from throws (MED-P7)', () => {
    assert.equal(hasWebBotAuthHeaders({ 'User-Agent': 'Mozilla/5.0' }), false);
    assert.equal(
      hasWebBotAuthHeaders({
        SIGNATURE: 'sig1=:dGVzdA==:',
        'Signature-Input': 'sig1=("@authority");tag="web-bot-auth"',
      }),
      true,
    );

    const errors = [];
    const hostileReq = {
      method: 'GET',
      get headers() {
        throw new Error('broken host headers getter');
      },
    };
    assert.equal(
      trackAiCrawler(hostileReq, {
        siteKey: 'pk_test_safe',
        onError: (err) => errors.push(err),
      }),
      false,
    );
    assert.equal(errors.length, 1);

    const middleware = createAiCrawlerMiddleware({
      siteKey: 'pk_test_safe',
      onError: (err) => errors.push(err),
    });
    let nextCalled = false;
    let finishCb = null;
    const req = {
      method: 'GET',
      originalUrl: '/docs',
      headers: { host: 'example.com', 'user-agent': 'GPTBot/1.2' },
    };
    const throwingRes = {
      get statusCode() {
        throw new Error('statusCode getter threw');
      },
      on: (ev, cb) => {
        if (ev === 'finish') finishCb = cb;
      },
    };

    middleware(req, throwingRes, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);
    assert.ok(finishCb);
    assert.doesNotThrow(() => finishCb());
    assert.equal(errors.length, 2);
  });
});
