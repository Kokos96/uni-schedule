const CACHE_VERSION = 'v48';
const SHELL_CACHE = `rozklad-shell-${CACHE_VERSION}`;
const ASSET_CACHE = `rozklad-assets-${CACHE_VERSION}`;
const ACTIVE_CACHES = new Set([SHELL_CACHE, ASSET_CACHE]);
const NAV_NETWORK_TIMEOUT_MS = 2500;
// Local cache metadata only: live document IDs lease older immutable chunks across updates.
const ASSET_CLIENTS_URL = new URL('/__sw_asset_clients__', self.location.origin).href;

const OFFLINE_URL = '/offline.html';
const CRITICAL_SHELL_URLS = ['/', '/index.html', OFFLINE_URL, '/manifest.json'];
const OPTIONAL_SHELL_URLS = [
  '/icons/icon-192.png',
  '/icons/apple-touch-icon.png?v=4',
  '/icons/favicon-32x32.png?v=4',
];
// Populated automatically at build time by vite.config.ts with all Vite JS/CSS chunks (incl. lazy routes)
const BUILD_PRECACHE_URLS = /* __PRECACHE_MANIFEST__ */ [];

const BUILD_HASHES = /* __PRECACHE_HASHES__ */ {};

async function fetchAndCacheStrict(cache, url) {
  // Vercel Preview can inject its toolbar into HTML after hashing.
  // Ask only our QA alias for the original bytes. Keep every integrity check.
  const previewHtml = self.location.origin === 'https://uni-schedule-staging-qa.vercel.app'
    && (url === '/' || url.endsWith('.html'));
  const response = await fetch(url, previewHtml
    ? { cache: 'reload', headers: { 'x-vercel-skip-toolbar': '1' } }
    : { cache: 'reload' });
  if (!response || !response.ok) {
    throw new Error(`Precache failed for ${url}: HTTP ${response ? response.status : 'network'}`);
  }
  await validateBytes(response, url);
  await cache.put(url, response);
  return response;
}

async function validateBytes(response, url) {
  const expected = BUILD_HASHES[url];
  if (!expected || response.redirected || response.status !== 200) {
    throw new Error('Precache failed for ' + url);
  }
  const bytes = await response.clone().arrayBuffer();
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  const actual = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
  if (actual !== expected) throw new Error('Precache failed integrity for ' + url);
}

// The hash covers the body, but module loading also depends on the MIME type.
async function validCached(response, path) {
  if (!response) return false;
  const mime = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (path.endsWith('.js') && !/^(application|text)\/(javascript|ecmascript)$/.test(mime)) return false;
  if (path.endsWith('.css') && mime !== 'text/css') return false;
  if ((path === '/' || path.endsWith('.html')) && mime !== 'text/html') return false;
  try {
    await validateBytes(response, path);
    return true;
  } catch {
    return false;
  }
}

// Only the boot graph linked by trusted HTML is hashed on a readiness probe.
async function bootReady(shell, assets) {
  if (!BUILD_HASHES['/index.html']) return true;
  const index = await shell.match('/index.html');
  if (!(await validCached(index, '/index.html'))) return false;
  const linked = [...(await index.text()).matchAll(/(?:src|href)=["'](\/assets\/[^"'?#]+\.(?:js|css))["']/g)];
  return (await Promise.all(linked.map(async ([, path]) =>
    validCached(await assets.match(path, { ignoreVary: true }), path)
  ))).every(Boolean);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      // An unbuilt template must never write into the historical v39 namespace.
      if (!BUILD_PRECACHE_URLS.length || !BUILD_HASHES['/']) {
        throw new Error('Precache failed: missing build identity');
      }
      const shellCache = await caches.open(SHELL_CACHE);
      const assetCache = await caches.open(ASSET_CACHE);

      // Reuse immutable, same-origin assets only after checking the NEW digest.
      const oldNames = (await caches.keys()).filter(name =>
        name.startsWith('rozklad-assets-') && name !== ASSET_CACHE
      );
      const previous = oldNames.length ? await caches.open(oldNames[oldNames.length - 1]) : null;

      // Atomic strict precache: if ANY critical shell file or Vite JS/CSS chunk fails,
      // reject install so the previous working Service Worker stays active and intact.
      await Promise.all(CRITICAL_SHELL_URLS.map((url) => fetchAndCacheStrict(shellCache, url)));
      if (Array.isArray(BUILD_PRECACHE_URLS) && BUILD_PRECACHE_URLS.length > 0) {
        await Promise.all(BUILD_PRECACHE_URLS.map(async url => {
          if (previous && url.startsWith('/assets/') && BUILD_HASHES[url]) {
            const hit = await previous.match(url, { ignoreVary: true }).catch(() => null);
            if (await validCached(hit, url)) {
              await assetCache.put(url, hit);
              return;
            }
          }
          await fetchAndCacheStrict(assetCache, url);
        }));
      }

      // Optional icons do not abort installation if temporarily unavailable
      await Promise.allSettled(
        OPTIONAL_SHELL_URLS.map((url) => shellCache.add(url))
      );

      // Only skipWaiting on first install (when no previous SW controls the client);
      // for updates with open tabs, wait for explicit SKIP_WAITING to avoid mixing versions.
      if (!self.registration?.active) {
        await self.skipWaiting();
      }
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // Safety guard: never wipe previous caches unless the new shell cache is actually populated
      const shellCache = await caches.open(SHELL_CACHE);
      const hasShell = Boolean(await shellCache.match('/index.html') || (await shellCache.match('/')));
      if (hasShell) {
        await (await caches.open(ASSET_CACHE)).delete(ASSET_CLIENTS_URL);
        const keys = await caches.keys();
        const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        const liveIds = new Set(windows.map((client) => client.id));
        await Promise.all(
          keys
            .filter((key) => key.startsWith('rozklad-') && !ACTIVE_CACHES.has(key))
            .map(async (key) => {
              if (key.startsWith('rozklad-assets-')) {
                const oldAssets = await caches.open(key);
                const metadata = await oldAssets.match(ASSET_CLIENTS_URL);
                let leasedIds = [...liveIds];
                if (metadata) {
                  try {
                    const savedIds = await metadata.json();
                    if (Array.isArray(savedIds) && savedIds.every((id) => typeof id === 'string')) {
                      leasedIds = savedIds.filter((id) => liveIds.has(id));
                    }
                  } catch {
                    // Invalid metadata: conservatively retain for currently open documents.
                  }
                }
                if (leasedIds.length > 0) {
                  try {
                    await oldAssets.put(ASSET_CLIENTS_URL, new Response(JSON.stringify(leasedIds)));
                  } catch {
                    // Advisory metadata must never prevent activation under storage pressure.
                    // Keep the old assets conservatively; retry collection at a later activation.
                  }
                  return;
                }
              }
              await caches.delete(key);
            })
        );
      }
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  if (!event.data) return;
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  if (event.data.type === 'CHECK_OFFLINE_READY') {
    const port = event.ports && event.ports[0];
    if (!port) return;
    const probe = (async () => {
      try {
        const shellCache = await caches.open(SHELL_CACHE);
        const assetCache = await caches.open(ASSET_CACHE);
        const hasIndex = Boolean((await shellCache.match('/index.html')) || (await shellCache.match('/')));
        const assetKeys = await assetCache.keys();
        const expectedList = Array.isArray(BUILD_PRECACHE_URLS) ? BUILD_PRECACHE_URLS : [];
        const expectedAssets = expectedList.length;
        // V5-051: Verify actual precache manifest URLs in ASSET_CACHE rather than total key count
        // (avoids false positives from runtime-cached third-party fonts).
        const cachedPathnames = new Set(
          assetKeys.map((req) => {
            try {
              return new URL(req.url).pathname;
            } catch {
              return req.url;
            }
          })
        );
        const cachedAssets =
          expectedAssets === 0
            ? assetKeys.length
            : expectedList.filter((u) => cachedPathnames.has(u)).length;
        const assetsOk = expectedAssets === 0 ? true : cachedAssets >= expectedAssets;
        port.postMessage({
          ready: hasIndex && assetsOk && await bootReady(shellCache, assetCache),
          version: CACHE_VERSION,
          cachedAssets,
          expectedAssets,
        });
      } catch {
        port.postMessage({ ready: false, version: CACHE_VERSION, cachedAssets: 0, expectedAssets: 0 });
      }
    })();
    event.waitUntil?.(probe);
  }
});

function isNavigationRequest(request) {
  if (request.mode === 'navigate' || request.destination === 'document') {
    return true;
  }
  const accept = request.headers.get('accept') || '';
  return accept.includes('text/html');
}

async function fetchWithTimeout(request, timeoutMs) {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    return await fetch(request, controller ? { signal: controller.signal } : undefined);
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}

async function handleNavigation(request, event) {
  const shellCache = await caches.open(SHELL_CACHE);
  const cachedFallback = async () => {
    const exactMatch = await shellCache.match(request);
    if (exactMatch && await validCached(exactMatch, '/index.html')) return exactMatch;
    const indexMatch = await shellCache.match('/index.html');
    if (await validCached(indexMatch, '/index.html')) return indexMatch;
    const rootMatch = await shellCache.match('/');
    if (await validCached(rootMatch, '/')) return rootMatch;
    const offlineFallback = await shellCache.match(OFFLINE_URL);
    if (offlineFallback) return offlineFallback;
    return new Response('Offline', {
      status: 503,
      statusText: 'Service Unavailable',
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  };

  try {
    const networkResponse = await fetchWithTimeout(request, NAV_NETWORK_TIMEOUT_MS);
    if (networkResponse && networkResponse.ok) {
      // V5-042: Do NOT overwrite active SHELL_CACHE HTML from live network responses before
      // a new SW revision activates — keeps cached HTML & precached chunk hashes atomic.
      return networkResponse;
    }
    return await cachedFallback();
  } catch {
    return await cachedFallback();
  }
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const url = new URL(request.url);
  // Scope ignoreVary and pathname fallback strictly to same-origin static build assets,
  // never to /api/* or third-party URLs where query/Vary semantics matter.
  const isSameOriginStaticAsset =
    url.origin === self.location.origin &&
    url.pathname.startsWith('/assets/') &&
    !url.pathname.startsWith('/api/');

  const cached = isSameOriginStaticAsset
    ? (await cache.match(request, { ignoreVary: true })) ||
      (await cache.match(url.pathname, { ignoreVary: true }))
    : await cache.match(request);
  if (isSameOriginStaticAsset && BUILD_HASHES[url.pathname] && /\.(js|css)$/.test(url.pathname)) {
    // Never serve an invalid module or replace it with bytes from another release.
    if (await validCached(cached, url.pathname)) return cached;
    const repaired = await fetch(url.pathname, { cache: 'reload' });
    if (!(await validCached(repaired, url.pathname))) return Response.error();
    try {
      await cache.put(url.pathname, repaired.clone());
    } catch {
      // Storage pressure must not prevent a verified online launch.
    }
    return repaired;
  }
  if (cached) {
    return cached;
  }
  // A still-open older document may request a lazy chunk after another tab updated.
  // Search only same-origin build-asset caches, never API/shell or cross-origin entries.
  const assetUrl = new URL(request.url);
  if (cacheName === ASSET_CACHE && assetUrl.origin === self.location.origin && assetUrl.pathname.startsWith('/assets/')) {
    for (const name of await caches.keys()) {
      if (name !== ASSET_CACHE && name.startsWith('rozklad-assets-')) {
        const oldAssets = await caches.open(name);
        const retained = (await oldAssets.match(request, { ignoreVary: true })) ||
          (await oldAssets.match(assetUrl.pathname, { ignoreVary: true }));
        if (retained) return retained;
      }
    }
  }
  const networkResponse = await fetch(request);
  if (networkResponse && (networkResponse.ok || networkResponse.type === 'opaque')) {
    await cache.put(request, networkResponse.clone());
  }
  return networkResponse;
}

async function staleWhileRevalidate(request, cacheName, event) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);

  const networkPromise = fetch(request)
    .then(async (networkResponse) => {
      if (networkResponse && (networkResponse.ok || networkResponse.type === 'opaque')) {
        await cache.put(request, networkResponse.clone());
      }
      return networkResponse;
    })
    .catch(() => null);

  if (cached) {
    event.waitUntil(networkPromise);
    return cached;
  }

  const networkResponse = await networkPromise;
  if (networkResponse) {
    return networkResponse;
  }

  return new Response('', { status: 504, statusText: 'Gateway Timeout' });
}

async function networkFirstWithCache(request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const networkResponse = await fetchWithTimeout(request, NAV_NETWORK_TIMEOUT_MS);
    if (networkResponse && networkResponse.ok) {
      await cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch {
    const cached = await cache.match(request);
    if (cached) {
      return cached;
    }
    throw new Error('Network and cache unavailable');
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return;
  }

  // Handle Google Fonts for smooth offline typography
  if (url.origin === 'https://fonts.gstatic.com') {
    event.respondWith(cacheFirst(request, ASSET_CACHE));
    return;
  }
  if (url.origin === 'https://fonts.googleapis.com') {
    event.respondWith(staleWhileRevalidate(request, ASSET_CACHE, event));
    return;
  }

  // Leave other cross-origin requests untouched
  if (url.origin !== self.location.origin) {
    return;
  }

  // Never cache private API calls in Service Worker
  if (url.pathname.startsWith('/api/')) {
    return;
  }

  // Never intercept sw.js itself
  if (url.pathname === '/sw.js') {
    return;
  }

  // Network-first with fast timeout fallback for HTML / SPA navigation
  if (isNavigationRequest(request)) {
    event.respondWith(handleNavigation(request, event));
    return;
  }

  // Cache-first for Vite content-hashed build assets (precached on install)
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request, ASSET_CACHE));
    return;
  }

  // Keep manifest pinned to the installed shell until its successor activates.
  if (url.pathname === '/manifest.json') {
    event.respondWith(caches.open(SHELL_CACHE).then(cache => cache.match('/manifest.json')).then(hit => hit || fetch(request)));
    return;
  }

  // V5-042: Icons, favicons, and manifest are precached in SHELL_CACHE -> serve from SHELL_CACHE
  if (
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/favicon.ico'
  ) {
    event.respondWith(staleWhileRevalidate(request, SHELL_CACHE, event));
    return;
  }

  // Network-first with cache fallback for any remaining same-origin GET requests
  event.respondWith(networkFirstWithCache(request, ASSET_CACHE));
});

// Web Push Notifications (Stage 4)
self.addEventListener('push', (event) => {
  let payload = {
    title: 'Uni Schedule',
    body: 'Нове сповіщення про розклад',
    tag: 'uni-schedule-notification',
    url: '/',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        payload = {
          title: typeof parsed.title === 'string' && parsed.title ? parsed.title : payload.title,
          body: typeof parsed.body === 'string' && parsed.body ? parsed.body : payload.body,
          tag: typeof parsed.tag === 'string' && parsed.tag ? parsed.tag : payload.tag,
          url: typeof parsed.url === 'string' && parsed.url ? parsed.url : payload.url,
          actions: Array.isArray(parsed.actions) ? parsed.actions.slice(0, 2) : undefined,
        };
      }
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/icons/icon-192.png',
      badge: '/icons/favicon-32x32.png?v=4',
      tag: payload.tag,
      ...(payload.actions ? { actions: payload.actions } : {}),
      data: { url: payload.url },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const rawUrl =
    (event.notification.data && typeof event.notification.data.url === 'string'
      ? event.notification.data.url
      : '/') || '/';
  let targetUrl = '/';
  try {
    const resolved = new URL(rawUrl, self.location.origin);
    if (resolved.origin === self.location.origin) {
      targetUrl = resolved.pathname + resolved.search + resolved.hash;
    }
  } catch {
    targetUrl = '/';
  }

  event.waitUntil(
    (async () => {
      const allClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      for (const client of allClients) {
        if ('focus' in client) {
          await client.focus();
          if (targetUrl !== '/') {
            if (typeof client.postMessage === 'function') {
              client.postMessage({ type: 'OPEN_DEEP_LINK', url: targetUrl });
            } else if ('navigate' in client) {
              await client.navigate(targetUrl);
            }
          }
          return;
        }
      }
      if (self.clients.openWindow) {
        await self.clients.openWindow(targetUrl);
      }
    })()
  );
});
