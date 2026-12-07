import type { ViewportSnapshot } from './viewportSnapshot';

export type ServiceWorkerMeasurement = { status: string; revision: string | null; ready?: boolean };

/** Local MessageChannel only. Never fetch a guessed deployment or inspect user caches. */
export function measureServiceWorker(timeoutMs = 1200): Promise<ServiceWorkerMeasurement> {
  const controller = navigator.serviceWorker?.controller;
  if (!controller) return Promise.resolve({ status: 'uncontrolled', revision: null });
  return new Promise(resolve => {
    const channel = new MessageChannel();
    let finished = false;
    const finish = (value: ServiceWorkerMeasurement) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      channel.port1.close(); channel.port2.close();
      resolve(value);
    };
    const timer = setTimeout(() => finish({ status: 'timeout', revision: null }), timeoutMs);
    channel.port1.onmessage = event => {
      const data = event.data;
      if (!data || typeof data.version !== 'string' || data.version.length > 100) return;
      finish({ status: 'measured-controller', revision: data.version, ready: data.ready === true });
    };
    try { controller.postMessage({ type: 'CHECK_OFFLINE_READY' }, [channel.port2]); }
    catch { finish({ status: 'unavailable', revision: null }); }
  });
}

export interface DiagnosticReportExtras {
  ownerActualIos?: string;
  resizeEvents?: number;
  firstVisibleFrameMs?: number | null;
  commitId?: string | null;
}

export function formatDiagnosticReport(
  samples: ViewportSnapshot[],
  sw: ServiceWorkerMeasurement,
  mode: 'compact' | 'full',
  themeSelection: Record<string, unknown> | null = null,
  extras?: DiagnosticReportExtras
) {
  const first = samples[0];
  const trimmedOwnerIos = extras?.ownerActualIos?.trim() ?? '';
  const envCommit =
    typeof import.meta !== 'undefined'
      ? ((import.meta as { env?: Record<string, string | undefined> }).env?.VITE_GIT_SHA ?? null)
      : null;
  const header = { schema: 2, htmlBuild: first?.htmlBuild ?? null, releaseVersion: first?.releaseVersion ?? null,
    commitId: extras?.commitId ?? envCommit,
    staticMetadata: first ? { viewport: first.metadata?.viewport ?? null, statusBar: first.metadata?.statusBar ?? null } : null,
    serviceWorker: sw, startupCaptured: samples.some(s => s.splash !== null),
    firstVisibleFrameMs: extras?.firstVisibleFrameMs ?? (samples.find(s => s.label === 'startup-first-visible-frame')?.elapsedMs ?? null),
    resizeEvents: extras?.resizeEvents ?? samples.filter(s => s.label === 'viewport-change').length,
    privacy: 'Local geometry and appearance only; no personal records, storage contents, URLs or transmission',
    physicalScreenCoverage: 'DOM bounds cannot establish physical iOS screen coverage',
    device: first ? { userAgent: first.userAgent, reportedIosVersion: first.reportedIosVersion,
      actualIosVersion: trimmedOwnerIos || first.actualIosVersion,
      actualIosSource: trimmedOwnerIos ? 'owner-entered, not independently measured' : 'not-entered',
      screen: first.screen, launchMode: first.launchMode,
      nativeAppliedStatusStyle: first.nativeAppliedStatusStyle } : null };
  return JSON.stringify({ ...header, themeSelection, samples: mode === 'full' ? samples : samples.map(s => ({
    label: s.label, wallTime: s.wallTime ?? null, elapsedMs: s.elapsedMs, themePreference: s.themePreference, seasonalMode: s.seasonalMode, theme: s.theme, season: s.season, palette: s.palette,
    systemPreferences: s.systemPreferences, metadata: { themeColor: s.metadata?.themeColor ?? null,
      ...(s.metadata?.viewport !== first?.metadata?.viewport ? { viewport: s.metadata?.viewport } : {}),
      ...(s.metadata?.statusBar !== first?.metadata?.statusBar ? { statusBar: s.metadata?.statusBar } : {}),
    }, documentHidden: s.documentHidden,
    layoutViewport: s.layoutViewport, visualViewport: s.visualViewport, screenViewportDelta: s.screenViewportDelta,
    safeArea: s.safeArea, scrollRestoration: s.scrollRestoration,
    checks: {
      htmlBodyCanvasMatch: s.root.backgroundColor === s.body.backgroundColor,
      horizontalOverflow: s.layoutViewport.scrollWidth > s.layoutViewport.innerWidth,
      canvasFillsAvailableViewport: s.canvas ? Math.abs(s.canvas.bounds.top) < 1 &&
        Math.abs(s.canvas.bounds.height - s.layoutViewport.innerHeight) < 1 : null,
      pinePaintInsideViewBox: s.splash?.pines.length ? s.splash.pines.every(p => p.topPaintInsideViewBox) : null,
      physicalNativeCoverage: 'requires-owner-device-test',
    },
    backgrounds: { html: s.root.backgroundColor, body: s.body.backgroundColor, main: s.main?.backgroundColor },
    canvas: s.canvas ? { bounds: s.canvas.bounds, rasterWidth: s.canvas.rasterWidth, rasterHeight: s.canvas.rasterHeight,
      adaptiveScale: s.canvas.adaptiveScale, particleCount: s.canvas.particleCount, topPaint: s.canvas.topPaint } : null,
    splash: s.splash ? { bounds: s.splash.bounds, phase: s.splash.phase,
      topArtwork: s.splash.topArtwork, pines: s.splash.pines } : null,
    updateBanner: s.updateBanner ?? null,
  })) }, null, mode === 'full' ? 2 : undefined);
}
