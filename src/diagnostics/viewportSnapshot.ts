import { INSTALLED_APP_VERSION } from '../data/releases';

function rect(node: Element | null) {
  if (!node) return null;
  const b = node.getBoundingClientRect();
  return { x: b.x, y: b.y, top: b.top, right: b.right, bottom: b.bottom, left: b.left,
    width: b.width, height: b.height, pageLeft: b.left + scrollX, pageTop: b.top + scrollY };
}
function style(node: Element) {
  const s = getComputedStyle(node);
  return { element: node.tagName.toLowerCase(), id: node.id || null,
    position: s.position, transform: s.transform, filter: s.filter, perspective: s.perspective,
    contain: s.contain, willChange: s.willChange, overflowX: s.overflowX, overflowY: s.overflowY,
    clipPath: s.clipPath, maskImage: s.maskImage, isolation: s.isolation, zIndex: s.zIndex,
    paddingTop: s.paddingTop, paddingBottom: s.paddingBottom, backgroundColor: s.backgroundColor,
    colorScheme: s.colorScheme, bounds: rect(node) };
}
function ancestors(node: Element | null) {
  const list = [];
  for (let n = node?.parentElement; n; n = n.parentElement) list.push(style(n));
  return list;
}
function topSnowPaint(canvas: HTMLCanvasElement, cssHeight: number) {
  try {
    const scale = canvas.height / Math.max(1, cssHeight);
    const height = Math.min(canvas.height, Math.ceil(48 * scale));
    if (!canvas.width || !height) return null;
    const pixels = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, height).data;
    if (!pixels) return null;
    let first = null;
    for (let y = 0; y < height && first === null; y++) {
      for (let x = 0; x < canvas.width; x++) {
        if (pixels[(y * canvas.width + x) * 4 + 3] > 4) { first = y / scale; break; }
      }
    }
    return { sampledCssBand: 48, firstNonTransparentCssY: first,
      note: 'A sparse-snow snapshot is not proof of a permanent gap or physical screen coverage' };
  } catch { return { unavailable: true }; }
}
export function captureViewportSnapshot(label = 'manual') {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;width:0;height:0;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
  document.documentElement.append(probe);
  const s = getComputedStyle(probe);
  const safeArea = { top: parseFloat(s.paddingTop), right: parseFloat(s.paddingRight),
    bottom: parseFloat(s.paddingBottom), left: parseFloat(s.paddingLeft) };
  probe.remove();
  const canvas = document.querySelector<HTMLCanvasElement>('[data-testid="seasonal-snowfall-canvas"]');
  const splash = document.querySelector<HTMLElement>('[data-testid="app-splash-christmas-magic"],[data-testid="app-splash-hybrid25"]');
  const vv = window.visualViewport;
  const canvasBounds = rect(canvas);
  const htmlBuild = document.querySelector<HTMLMetaElement>('meta[name="uni-schedule-test-build"]')?.content ?? null;
  return { label, wallTime: new Date().toISOString(), elapsedMs: Math.round(performance.now()), releaseVersion: INSTALLED_APP_VERSION,
    htmlBuild, theme: document.documentElement.dataset.theme ?? null,
    season: document.documentElement.dataset.season ?? 'classic',
    themePreference: document.documentElement.dataset.themePreference ?? null,
    seasonalMode: document.documentElement.dataset.seasonMode ?? null,
    palette: document.documentElement.dataset.seasonPalette ?? document.documentElement.dataset.palette ?? null,
    systemPreferences: { dark: matchMedia('(prefers-color-scheme: dark)').matches,
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches },
    scrollRestoration: history.scrollRestoration,
    screenViewportDelta: { width: screen.width - innerWidth, height: screen.height - innerHeight }, userAgent: navigator.userAgent,
    // UA version is reported, not asserted as the actual installed OS version.
    reportedIosVersion: navigator.userAgent.match(/OS ([0-9_]+)/)?.[1]?.replace(/_/g, '.') ?? null,
    actualIosVersion: 'Not independently measured; UA may be frozen',
    launchMode: (navigator as Navigator & { standalone?: boolean }).standalone ||
      matchMedia('(display-mode: standalone)').matches ? 'standalone' : 'browser',
    orientation: screen.orientation?.type ?? (innerWidth > innerHeight ? 'landscape' : 'portrait'),
    documentHidden: document.hidden, nativeAppliedStatusStyle: 'Not observable from HTML or JavaScript',
    metadata: { themeColor: document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.content ?? null, viewport: document.querySelector<HTMLMetaElement>('meta[name="viewport"]')?.content ?? null,
      statusBar: document.querySelector<HTMLMetaElement>('meta[name="apple-mobile-web-app-status-bar-style"]')?.content ?? null },
    screen: { width: screen.width, height: screen.height, availWidth: screen.availWidth,
      availHeight: screen.availHeight, devicePixelRatio },
    layoutViewport: { innerWidth, innerHeight, clientWidth: document.documentElement.clientWidth,
      clientHeight: document.documentElement.clientHeight, scrollWidth: document.documentElement.scrollWidth,
      scrollX, scrollY },
    visualViewport: vv ? { width: vv.width, height: vv.height, offsetTop: vv.offsetTop,
      offsetLeft: vv.offsetLeft, scale: vv.scale, pageTop: vv.pageTop, pageLeft: vv.pageLeft } : null,
    safeArea,
    canvas: canvas && canvasBounds ? { bounds: canvasBounds, rasterWidth: canvas.width,
      rasterHeight: canvas.height, rasterToCssX: canvas.width / Math.max(1, canvasBounds.width),
      rasterToCssY: canvas.height / Math.max(1, canvasBounds.height),
      adaptiveScale: canvas.dataset.renderScale ?? null, particleCount: canvas.dataset.particleCount ?? null,
      topPaint: topSnowPaint(canvas, canvasBounds.height), style: style(canvas), ancestors: ancestors(canvas) } : null,
    splash: splash ? { bounds: rect(splash), phase: splash.dataset.launchPhase,
      style: style(splash), ancestors: ancestors(splash),
      topArtwork: rect(splash.querySelector('.christmas-splash-top')),
      pines: [...splash.querySelectorAll<SVGSVGElement>('.christmas-splash-top>svg')].map(n => {
        const b = n.getBBox(), v = n.viewBox.baseVal;
        return { paint: { x: b.x, y: b.y, width: b.width, height: b.height },
          viewBox: { x: v.x, y: v.y, width: v.width, height: v.height }, bounds: rect(n),
          topPaintInsideViewBox: b.y >= v.y && b.y + b.height <= v.y + v.height };
      }) } : null,
    main: document.querySelector('#main-content') ? style(document.querySelector('#main-content')!) : null,
    updateBanner: (() => {
      const bannerEl = document.querySelector<HTMLElement>('[data-testid="update-banner"]');
      const applyBtn = document.querySelector<HTMLElement>('[data-testid="update-banner-apply-btn"]');
      const reg = (window as Window & { __swRegistration?: ServiceWorkerRegistration }).__swRegistration;
      const diag = (window as Window & { __uniUpdateDiag?: Record<string, unknown> }).__uniUpdateDiag ?? null;
      return {
        bannerRect: rect(bannerEl),
        applyButtonRect: rect(applyBtn),
        bannerStyle: bannerEl ? style(bannerEl) : null,
        swRegistration: reg
          ? {
              hasWaiting: Boolean(reg.waiting),
              waitingState: reg.waiting?.state ?? null,
              activeState: reg.active?.state ?? null,
              controllerScript: (() => {
                const raw = navigator.serviceWorker?.controller?.scriptURL;
                if (!raw) return null;
                try {
                  return new URL(raw).pathname;
                } catch {
                  return null;
                }
              })(),
            }
          : null,
        lifecycle: diag,
      };
    })(),
    root: style(document.documentElement), body: style(document.body)
  };
}
export type ViewportSnapshot = ReturnType<typeof captureViewportSnapshot>;
