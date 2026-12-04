import assert from 'node:assert/strict';
import { it } from 'node:test';
import { formatDiagnosticReport, measureServiceWorker } from '../../src/diagnostics/diagnosticReport';
import type { ViewportSnapshot } from '../../src/diagnostics/viewportSnapshot';
import { prepareInitialScroll } from '../../src/hooks/useRouteScroll';

it('new document starts Schedule at top and pagehide releases retained history restoration', () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const originalHistory = Object.getOwnPropertyDescriptor(globalThis, 'history');
  const historyState = { scrollRestoration: 'auto' };
  const scrollCalls: unknown[] = [];
  let pagehide: (() => void) | undefined;
  try {
    Object.defineProperty(globalThis, 'history', { configurable: true, value: historyState });
    Object.defineProperty(globalThis, 'window', { configurable: true, value: {
      scrollTo: (options: unknown) => scrollCalls.push(options),
      addEventListener: (type: string, callback: () => void, options: unknown) => {
        assert.equal(type, 'pagehide'); assert.deepEqual(options, { once: true }); pagehide = callback;
      },
    } });
    prepareInitialScroll();
    assert.equal(historyState.scrollRestoration, 'manual');
    assert.deepEqual(scrollCalls, [{ top: 0, left: 0, behavior: 'instant' }]);
    assert.ok(pagehide); pagehide();
    assert.equal(historyState.scrollRestoration, 'auto');
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else delete (globalThis as { window?: unknown }).window;
    if (originalHistory) Object.defineProperty(globalThis, 'history', originalHistory);
    else delete (globalThis as { history?: unknown }).history;
  }
});

it('compact export has one device header and retains changing geometry without ancestry noise', () => {
  const snapshot = { label: 'startup-first-visible-frame', htmlBuild: 'test-build', releaseVersion: '4.4.0.1',
    metadata: { viewport: 'width=device-width', statusBar: 'default', themeColor: '#141D33' },
    userAgent: 'test-ua', screen: { width: 440, height: 956 }, launchMode: 'standalone',
    root: { backgroundColor: 'rgb(20,30,52)', ancestors: [] }, body: { backgroundColor: 'rgb(20,30,52)' },
    layoutViewport: { innerWidth: 440, innerHeight: 894, scrollY: 0 },
    safeArea: { top: 0, bottom: 34 }, splash: { phase: 'hold', bounds: { top: 0 },
      topArtwork: { top: 0 }, pines: [], style: { transform: 'none' }, ancestors: ['full-only'] },
  } as unknown as ViewportSnapshot;
  const samples = [snapshot, { ...snapshot, label: 'resume', splash: null }];
  const sw = { status: 'measured-controller', revision: 'v24', ready: true };
  const compact = formatDiagnosticReport(samples, sw, 'compact');
  const full = formatDiagnosticReport(samples, sw, 'full');
  assert.equal((compact.match(/test-ua/g) ?? []).length, 1);
  assert.equal((compact.match(/width=device-width/g) ?? []).length, 1);
  assert.equal(JSON.parse(compact).staticMetadata.statusBar, 'default');
  assert.equal(JSON.parse(compact).samples[0].metadata.themeColor, '#141D33');
  assert.equal(JSON.parse(compact).samples[0].safeArea.bottom, 34);
  assert.equal(JSON.parse(compact).startupCaptured, true);
  assert.equal(JSON.parse(compact).serviceWorker.revision, 'v24');
  assert.ok(!compact.includes('full-only'));
  assert.ok(full.includes('full-only'));
});

it('SW revision comes from the controlling worker response, with bounded failure and no fetch', async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  try {
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { serviceWorker: { controller: {
      postMessage(message: unknown, ports: MessagePort[]) {
        assert.deepEqual(message, { type: 'CHECK_OFFLINE_READY' });
        ports[0].postMessage({ version: 'measured-v99', ready: true });
      },
    } } } });
    assert.deepEqual(await measureServiceWorker(1200), { status: 'measured-controller', revision: 'measured-v99', ready: true });
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { serviceWorker: { controller: { postMessage() {} } } } });
    assert.deepEqual(await measureServiceWorker(10), { status: 'timeout', revision: null });
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {} });
    assert.deepEqual(await measureServiceWorker(10), { status: 'uncontrolled', revision: null });
  } finally {
    if (original) Object.defineProperty(globalThis, 'navigator', original);
    else delete (globalThis as { navigator?: unknown }).navigator;
  }
});
