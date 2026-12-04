import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFile } from 'node:fs/promises';
import {
  hasViewportSizeChanged,
  resolveFullViewportSize,
  type FullViewportSize,
} from '../../src/utils/viewportMetrics';
import { applyDocumentTheme } from '../../src/utils/themeDocument';
import { formatDiagnosticReport } from '../../src/diagnostics/diagnosticReport';
import type { ViewportSnapshot } from '../../src/diagnostics/viewportSnapshot';

describe('H01 edge-to-edge viewport & fallback regression suite', () => {
  it('uses full innerHeight/visualViewport height when iOS standalone clientHeight remains inset (956 vs 894)', () => {
    // Reproduces observed physical iPhone standalone black-translucent state:
    // screen.height=956, innerHeight=956, clientHeight=894, visualViewport.height=956, safeAreaTop=62.
    const resolved = resolveFullViewportSize({
      elementRect: { width: 440, height: 894 },
      innerWidth: 440,
      innerHeight: 956,
      visualWidth: 440,
      visualHeight: 956,
    });
    assert.deepEqual(resolved, { width: 440, height: 956 });
  });

  it('adapts cleanly across transient startup viewport collapse and safe-area expansion (0 -> 62)', () => {
    // Mirrors observed startup sequence:
    // static-boot (956, safeTop=0) -> worker-ready (893.98, safeTop=0) -> after-first-paint (956, safeTop=62)
    const boot: FullViewportSize = resolveFullViewportSize({
      elementRect: { width: 440, height: 956 },
      innerWidth: 440,
      innerHeight: 956,
      visualWidth: 440,
      visualHeight: 956,
    });
    const transientCollapse: FullViewportSize = resolveFullViewportSize({
      elementRect: { width: 440, height: 893.984375 },
      innerWidth: 440,
      innerHeight: 894,
      visualWidth: 440,
      visualHeight: 894,
    });
    const settledExpanded: FullViewportSize = resolveFullViewportSize({
      elementRect: { width: 440, height: 956 },
      innerWidth: 440,
      innerHeight: 956,
      visualWidth: 440,
      visualHeight: 956,
    });

    assert.equal(boot.height, 956);
    assert.equal(hasViewportSizeChanged(boot, transientCollapse), true);
    assert.equal(transientCollapse.height, 894);
    assert.equal(hasViewportSizeChanged(transientCollapse, settledExpanded), true);
    assert.equal(settledExpanded.height, 956);
    assert.equal(hasViewportSizeChanged(settledExpanded, { width: 440, height: 956.2 }), false);

    // Keyboard open / pinch-zoom shrinks visualViewport while layout viewport stays full height:
    // decorative full-viewport canvas must NOT reallocate.
    const withKeyboard = resolveFullViewportSize({
      elementRect: { width: 440, height: 956 },
      innerWidth: 440,
      innerHeight: 956,
      visualWidth: 440,
      visualHeight: 560,
    });
    assert.deepEqual(withKeyboard, { width: 440, height: 956 });
    assert.equal(hasViewportSizeChanged(settledExpanded, withKeyboard), false);

    // Orientation change (portrait -> landscape) triggers exactly one resize transition.
    const landscape = resolveFullViewportSize({
      elementRect: { width: 956, height: 440 },
      innerWidth: 956,
      innerHeight: 440,
      visualWidth: 956,
      visualHeight: 440,
    });
    assert.deepEqual(landscape, { width: 956, height: 440 });
    assert.equal(hasViewportSizeChanged(settledExpanded, landscape), true);
  });

  it('contains no hardcoded device dimensions (62, 894, 956) in production viewportMetrics helper', async () => {
    const src = await readFile('src/utils/viewportMetrics.ts', 'utf8');
    const codeOnly = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(codeOnly, /\b(62|894|956)\b/);
  });

  it('synchronizes html, body, and single non-media theme-color meta atomically for fallback parity', () => {
    const origDoc = Object.getOwnPropertyDescriptor(globalThis, 'document');
    const origWin = Object.getOwnPropertyDescriptor(globalThis, 'window');
    try {
      const attrs = new Map<string, string>();
      const props = new Map<string, string>();
      const metaAttrs = new Map<string, string>([['media', '(prefers-color-scheme: dark)']]);
      const meta = {
        content: '#242522',
        hasAttribute: (k: string) => metaAttrs.has(k),
        removeAttribute: (k: string) => metaAttrs.delete(k),
      };
      const root = {
        style: {
          backgroundColor: '',
          colorScheme: '',
          setProperty: (k: string, v: string) => props.set(k, v),
          removeProperty: (k: string) => props.delete(k),
          getPropertyValue: (k: string) => props.get(k) ?? '',
        },
        setAttribute: (k: string, v: string) => attrs.set(k, v),
        getAttribute: (k: string) => attrs.get(k) ?? null,
        removeAttribute: (k: string) => attrs.delete(k),
        classList: { toggle: () => {} },
      };
      const body = { style: { backgroundColor: '' } };
      Object.defineProperty(globalThis, 'document', {
        configurable: true,
        value: { documentElement: root, body, querySelectorAll: () => [meta] },
      });
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: { dispatchEvent: () => {} },
      });

      applyDocumentTheme(
        'light',
        { mode: 'classic', palette: 'dynamic', snowfall: 'off', animatedGarlands: false, festiveAnimations: false },
        null
      );

      assert.equal(root.style.backgroundColor, '#F2F0EB');
      assert.equal(body.style.backgroundColor, '#F2F0EB');
      assert.equal(meta.content, '#F2F0EB');
      assert.equal(metaAttrs.has('media'), false);
    } finally {
      if (origDoc) Object.defineProperty(globalThis, 'document', origDoc);
      else delete (globalThis as { document?: unknown }).document;
      if (origWin) Object.defineProperty(globalThis, 'window', origWin);
      else delete (globalThis as { window?: unknown }).window;
    }
  });

  it('includes owner-entered iOS version, resizeEvents, and firstVisibleFrameMs in compact diagnostic JSON', () => {
    const snap = {
      label: 'startup-first-visible-frame',
      wallTime: '2026-12-05T00:10:00.000Z',
      elapsedMs: 180,
      htmlBuild: 'winter-h01-20261205-c',
      releaseVersion: '4.4.0.1',
      metadata: { viewport: 'width=device-width, initial-scale=1.0, viewport-fit=cover', statusBar: 'black-translucent', themeColor: '#141D33' },
      userAgent: 'test-ua',
      reportedIosVersion: '18.7',
      actualIosVersion: 'Not independently measured; UA may be frozen',
      screen: { width: 440, height: 956 },
      launchMode: 'standalone',
      root: { backgroundColor: 'rgb(20, 29, 51)' },
      body: { backgroundColor: 'rgb(20, 29, 51)' },
      layoutViewport: { innerWidth: 440, innerHeight: 956, clientWidth: 440, clientHeight: 894, scrollWidth: 440 },
      visualViewport: { width: 440, height: 956, offsetTop: 0, offsetLeft: 0, scale: 1 },
      screenViewportDelta: { width: 0, height: 0 },
      safeArea: { top: 62, right: 0, bottom: 34, left: 0 },
      splash: { phase: 'sunrise', bounds: { top: 0, height: 956 }, topArtwork: { top: 0 }, pines: [] },
    } as unknown as ViewportSnapshot;

    const json = JSON.parse(
      formatDiagnosticReport([snap], { status: 'measured-controller', revision: 'v27', ready: true }, 'compact', null, {
        ownerActualIos: 'iOS 18.7',
        resizeEvents: 2,
        firstVisibleFrameMs: 180,
        commitId: 'test-sha',
      })
    );
    assert.equal(json.commitId, 'test-sha');
    assert.equal(json.resizeEvents, 2);
    assert.equal(json.firstVisibleFrameMs, 180);
    assert.equal(json.device.actualIosVersion, 'iOS 18.7');
    assert.equal(json.device.actualIosSource, 'owner-entered, not independently measured');
    assert.equal(json.staticMetadata.statusBar, 'black-translucent');
    assert.equal(json.physicalScreenCoverage, 'DOM bounds cannot establish physical iOS screen coverage');
  });
});
