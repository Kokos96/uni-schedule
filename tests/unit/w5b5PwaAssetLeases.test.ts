import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

test('W5B5 PWA: old open documents retain lazy chunks, leases expire, private API is untouched', async () => {
  const origin = 'https://app.test';
  let failMetadata = true;
  const stores = new Map<string, Map<string, Response>>();
  const address = (r: string | Request) => new URL(typeof r === 'string' ? r : r.url, origin).href;
  const open = async (name: string) => {
    const data = stores.get(name) ?? new Map<string, Response>(); stores.set(name, data);
    return {
      match: async (r: string | Request) => data.get(address(r))?.clone(),
      put: async (r: string | Request, v: Response) => { if (failMetadata && address(r).endsWith('/__sw_asset_clients__')) throw new DOMException('quota fixture', 'QuotaExceededError'); data.set(address(r), v.clone()); },
      delete: async (r: string | Request) => data.delete(address(r)),
      keys: async () => Array.from(data.keys()).map(url => new Request(url)),
    };
  };
  await (await open('rozklad-shell-v39')).put('/index.html', new Response('current shell'));
  await (await open('rozklad-shell-old')).put('/index.html', new Response('old shell'));
  await (await open('rozklad-assets-old')).put('/assets/old-lazy.js', new Response('old lazy module'));
  await (await open('unrelated-cache')).put('/assets/private.js', new Response('unrelated'));
  let ids = ['old-document']; let claims = 0; let fetches = 0;
  const handlers = new Map<string, (event: unknown) => void>();
  vm.runInNewContext(fs.readFileSync('public/sw.js', 'utf8'), {
    URL, Response, Headers, DOMException, AbortController, setTimeout, clearTimeout,
    self: { location: { origin }, addEventListener: (name: string, cb: (event: unknown) => void) => handlers.set(name, cb), clients: { matchAll: async () => ids.map(id => ({ id })), claim: async () => { claims++; } } },
    caches: { open, keys: async () => [...stores.keys()], delete: async (name: string) => stores.delete(name) },
    fetch: async () => { fetches++; throw Error('offline'); },
  });
  const activate = async () => { let task: Promise<unknown> | undefined; handlers.get('activate')!({ waitUntil: (p: Promise<unknown>) => { task = p; } }); await task; };
  await activate();
  assert.equal(claims, 1); assert.equal(stores.has('rozklad-shell-old'), false);
  assert.equal(stores.has('rozklad-assets-old'), true); assert.equal(stores.has('unrelated-cache'), true);
  let response: Promise<Response> | undefined;
  const request = (url: string) => { response = undefined; handlers.get('fetch')!({ request: { method: 'GET', url, mode: 'cors', destination: 'script', headers: new Headers() }, respondWith: (p: Promise<Response>) => { response = p; } }); };
  request(origin + '/assets/old-lazy.js'); assert.equal(await (await response!)?.text(), 'old lazy module'); assert.equal(fetches, 0);
  request(origin + '/api/private'); assert.equal(response, undefined, 'private API must never be intercepted');
  request('https://foreign.test/assets/old-lazy.js'); assert.equal(response, undefined, 'no cross-origin retained-cache lookup');
  failMetadata = false; await activate();
  assert.equal(claims, 2, 'advisory metadata write failure must not block activation/claim');
  ids = ['new-document']; await activate();
  assert.equal(stores.has('rozklad-assets-old'), false, 'closed old document releases its cache at next activation');
  assert.equal(stores.has('unrelated-cache'), true);
});
