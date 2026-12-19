import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const origin = 'https://app.test';
const path = '/assets/main.js';
const html = '<script type="module" src="/assets/main.js"></script>';
const code = 'export default 1';
const digest = (text: string) => createHash('sha256').update(text).digest('hex');
const source = readFileSync('public/sw.js', 'utf8')
  .replace('/* __PRECACHE_MANIFEST__ */ []', JSON.stringify([path]))
  .replace('/* __PRECACHE_HASHES__ */ {}', JSON.stringify({ [path]: digest(code), '/index.html': digest(html) }));
const response = (body: string, mime = 'text/javascript') =>
  new Response(body, { headers: { 'content-type': mime } });

test('OMEGA-011: readiness checks actual entry bytes and MIME. Repair pins current build and tolerates quota errors', async () => {
  const url = origin + path;
  let cached: Response | undefined = response(code);
  let quota = false;
  let downloads = 0;
  let network = response('different version');
  const shell = { match: async () => response(html, 'text/html') };
  const assets = {
    keys: async () => cached ? [{ url }] : [],
    match: async () => cached?.clone(),
    put: async (key: string, res: Response) => {
      assert.equal(key, path);
      if (quota) throw new DOMException('full', 'QuotaExceededError');
      cached = res;
    },
  };
  const listeners = new Map<string, (e: unknown) => void>();
  runInNewContext(source, {
    self: { location: { origin }, addEventListener: (t: string, fn: (e: unknown) => void) => listeners.set(t, fn) },
    URL, Response, crypto: globalThis.crypto,
    caches: { open: async (key: string) => key.startsWith('rozklad-shell-') ? shell : assets },
    fetch: async (key: string) => {
      assert.equal(key, path);
      downloads++;
      return network.clone();
    },
  });
  const ready = () => new Promise<boolean>(resolve => listeners.get('message')!({
    data: { type: 'CHECK_OFFLINE_READY' },
    ports: [{ postMessage: (v: { ready: boolean }) => resolve(v.ready) }],
  }));
  const serve = () => new Promise<Response>(resolve => listeners.get('fetch')!({
    request: new Request(url), respondWith: resolve,
  }));
  assert.equal(await ready(), true);
  assert.equal(await (await serve()).text(), code);
  assert.equal(downloads, 0);
  for (const invalid of [undefined, response(code, 'text/html'), response('broken('), response('old build')]) {
    cached = invalid;
    assert.equal(await ready(), false);
    assert.equal((await serve()).type, 'error');
    assert.equal(cached, invalid);
  }
  quota = true;
  network = response(code);
  assert.equal(await (await serve()).text(), code);
  assert.equal(await ready(), false);
  quota = false;
  assert.equal(await (await serve()).text(), code);
  assert.equal(await ready(), true);
  assert.equal(downloads, 6);
});

test('OMEGA-011: startup recovery listener is allowed by the deployed CSP', () => {
  const html = readFileSync('index.html', 'utf8');
  const listener = html.split('<script>')[1].split('</script>')[0];
  assert.match(listener, /startupError/);
  const digest = createHash('sha256').update(listener).digest('base64');
  assert.ok(readFileSync('vercel.json', 'utf8').includes("'sha256-" + digest + "'"));
});
