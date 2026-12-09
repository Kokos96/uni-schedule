import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { computeDeadlineCounts } from '../../src/hooks/useDeadlines';
import { parseJsonBody } from '../../workers/api/src/security';
import { DESKTOP_WINTER_FRAME_QUERY } from '../../src/components/seasonal/ChristmasMagicSplash';
import type { DeadlineItem } from '../../src/types/notes';

test('W5B3-D (V5-042 & V5-051): SW handleNavigation preserves SHELL_CACHE & CHECK_OFFLINE_READY checks actual manifest URLs', async () => {
  const swSource = fs.readFileSync(path.resolve(process.cwd(), 'public/sw.js'), 'utf8');
  // Inject a 2-asset precache manifest into an isolated VM sandbox
  const injectedSw = swSource.replace(
    '/* __PRECACHE_MANIFEST__ */ []',
    JSON.stringify(['/assets/index-abc.js', '/assets/index-abc.css'])
  );

  const listeners = new Map<string, (e: unknown) => void>();
  const shellStore = new Map<string, { ok: boolean; body: string; clone: () => unknown }>([
    ['/index.html', { ok: true, body: 'OLD_SHELL_HTML', clone: () => ({ ok: true, body: 'OLD_SHELL_HTML' }) }],
    ['/', { ok: true, body: 'OLD_SHELL_HTML', clone: () => ({ ok: true, body: 'OLD_SHELL_HTML' }) }],
  ]);
  const assetStore = new Map<string, { ok: boolean }>([
    ['https://app.test/assets/index-abc.js', { ok: true }],
    // Third-party font cached in ASSET_CACHE — must NOT inflate precache readiness!
    ['https://fonts.gstatic.com/s/inter/v18/font.woff2', { ok: true }],
  ]);

  const makeCache = (store: Map<string, unknown>) => ({
    match: async (req: string | { url: string }) => {
      const k = typeof req === 'string' ? req : new URL(req.url).pathname;
      return store.get(k) ?? store.get(typeof req === 'string' ? req : req.url) ?? undefined;
    },
    put: async (req: string | { url: string }, resp: unknown) => {
      const k = typeof req === 'string' ? req : req.url;
      store.set(k, resp);
    },
    keys: async () => Array.from(store.keys()).map((url) => ({ url })),
  });

  const cachesMock = {
    open: async (name: string) =>
      name.includes('shell') ? makeCache(shellStore) : makeCache(assetStore),
  };

  const sandbox = {
    self: {
      location: { origin: 'https://app.test' },
      addEventListener: (type: string, cb: (e: unknown) => void) => listeners.set(type, cb),
      skipWaiting: () => {},
      clients: { claim: async () => {} },
    },
    caches: cachesMock,
    URL,
    Response,
    Headers,
    AbortController,
    setTimeout,
    clearTimeout,
    fetch: async () => ({
      ok: true,
      body: 'NEWER_DEPLOY_HTML',
      clone: () => ({ ok: true, body: 'NEWER_DEPLOY_HTML' }),
    }),
  };

  vm.runInNewContext(injectedSw, sandbox);

  // 1. V5-042: Live navigation returns fresh network HTML WITHOUT overwriting SHELL_CACHE
  const fetchHandler = listeners.get('fetch')!;
  let responded: unknown = null;
  fetchHandler({
    request: {
      method: 'GET',
      url: 'https://app.test/',
      mode: 'navigate',
      destination: 'document',
      headers: new Headers({ accept: 'text/html' }),
    },
    respondWith: (p: Promise<unknown>) => {
      responded = p;
    },
    waitUntil: () => {},
  });
  const navResp = (await responded) as { body: string };
  assert.equal(navResp.body, 'NEWER_DEPLOY_HTML');
  assert.equal(shellStore.get('/index.html')?.body, 'OLD_SHELL_HTML', 'SHELL_CACHE must remain atomic for active SW');

  // 2. V5-051: CHECK_OFFLINE_READY must return ready:false when 1 precache asset is missing,
  // even though a cached Google Font brings assetStore.size to 2!
  const msgHandler = listeners.get('message')!;
  const msgResult1 = await new Promise<{ ready: boolean; cachedAssets: number; expectedAssets: number }>((resolve) => {
    msgHandler({
      data: { type: 'CHECK_OFFLINE_READY' },
      ports: [{ postMessage: (payload: { ready: boolean; cachedAssets: number; expectedAssets: number }) => resolve(payload) }],
    });
  });
  assert.equal(msgResult1.ready, false);
  assert.equal(msgResult1.cachedAssets, 1);
  assert.equal(msgResult1.expectedAssets, 2);

  // Adding the 2nd actual precache asset makes CHECK_OFFLINE_READY return ready:true
  assetStore.set('https://app.test/assets/index-abc.css', { ok: true });
  const msgResult2 = await new Promise<{ ready: boolean; cachedAssets: number; expectedAssets: number }>((resolve) => {
    msgHandler({
      data: { type: 'CHECK_OFFLINE_READY' },
      ports: [{ postMessage: (payload: { ready: boolean; cachedAssets: number; expectedAssets: number }) => resolve(payload) }],
    });
  });
  assert.equal(msgResult2.ready, true);
  assert.equal(msgResult2.cachedAssets, 2);
});

test('W5B3-D (V5-051): readJsonBody enforces UTF-8 byte cap on multibyte Cyrillic payloads', async () => {
  // 20 Cyrillic chars = 40 UTF-8 bytes, but only 20 UTF-16 code units
  const body = JSON.stringify({ s: 'Ї'.repeat(20) });
  assert.ok(body.length < 35, 'UTF-16 length is < 35');
  assert.ok(new TextEncoder().encode(body).byteLength > 40, 'UTF-8 byte length is > 40');

  const req = new Request('https://api.test/x', {
    method: 'POST',
    body,
  });
  const parsed = await parseJsonBody(req, 35);
  assert.equal(parsed.ok, false, 'Must reject multibyte UTF-8 payload exceeding maxBytes');
});

test('W5B3-D (V5-051): computeDeadlineCounts updates overdueCount accurately across midnight rollover', () => {
  const items: DeadlineItem[] = [
    {
      id: 'd1',
      title: 'Лабораторна 1',
      dueDate: '2026-12-09',
      priority: 'high',
      completed: false,
      createdAt: '2026-12-01T10:00:00Z',
      updatedAt: '2026-12-01T10:00:00Z',
    },
  ];
  assert.deepEqual(computeDeadlineCounts(items, '2026-12-09'), { activeCount: 1, overdueCount: 0 });
  assert.deepEqual(computeDeadlineCounts(items, '2026-12-10'), { activeCount: 1, overdueCount: 1 });
});

test('W5B3-D (V5-059): ChristmasMagicSplash uses reactive matchMedia matching DesktopWinterFrame (700px+)', () => {
  assert.equal(DESKTOP_WINTER_FRAME_QUERY, '(min-width: 700px) and (min-aspect-ratio: 3/4)');
  const splashSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/seasonal/ChristmasMagicSplash.tsx'),
    'utf8'
  );
  assert.equal(splashSrc.includes('window.innerWidth >= 1024'), false);
  assert.match(splashSrc, /useSyncExternalStore/);
  assert.match(splashSrc, /removeEventListener\('change', callback\)/);
});
