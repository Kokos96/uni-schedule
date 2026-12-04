import { useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { VIEWPORT_DIAGNOSTIC_KEY } from './viewportGate';
import { captureViewportSnapshot, type ViewportSnapshot } from './viewportSnapshot';
import { formatDiagnosticReport, measureServiceWorker, type ServiceWorkerMeasurement } from './diagnosticReport';

let session: { close: () => void } | null = null;

/** Loaded only after explicit owner opt-in; independent from app/user-data state. */
export function openViewportDiagnostics(fromBoot = false): void {
  if (session) return;
  try { localStorage.setItem(VIEWPORT_DIAGNOSTIC_KEY, '1'); } catch { /* session-only */ }
  const host = document.createElement('div');
  host.id = 'uni-viewport-diagnostic-root';
  document.body.append(host);
  let root: Root | null = null;
  let disposed = false;
  let frame = 0;
  const timers: number[] = [];
  const samples: ViewportSnapshot[] = [];
  let waitingForLaunch = fromBoot;
  let sawSplash = false;
  let resizeEvents = 0;
  let firstVisibleFrameMs: number | null = null;
  let ownerActualIos = '';
  let themeSelection: Record<string, unknown> | null = null;
  let sw: ServiceWorkerMeasurement = { status: 'pending', revision: null };
  const splashSelector = '[data-testid="app-splash-christmas-magic"],[data-testid="app-splash-hybrid25"]';
  const splashVisible = () => waitingForLaunch || Boolean(document.querySelector(splashSelector));
  let refresh: (() => void) | null = null;
  const add = (label: string) => {
    if (disposed) return;
    const snap = captureViewportSnapshot(label);
    if (label === 'startup-first-visible-frame' && firstVisibleFrameMs === null) {
      firstVisibleFrameMs = snap.elapsedMs;
    }
    samples.push(snap);
    if (samples.length > 16) {
      const removable = samples.findIndex(s =>
        !s.label.startsWith('startup') && s.label !== 'before-app-mount' && s.label !== 'after-startup');
      samples.splice(removable >= 0 ? removable : samples.length - 1, 1);
    }
    refresh?.();
  };
  const queue = () => {
    resizeEvents += 1;
    if (frame || disposed) return;
    frame = requestAnimationFrame(() => { frame = 0; add('viewport-change'); });
  };
  const onVisibility = () => { if (!document.hidden) add('resume'); };
  const onPageShow = (event: PageTransitionEvent) => add(event.persisted ? 'bfcache-resume' : 'pageshow');
  const onTheme = (event: Event) => {
    const detail = (event as CustomEvent<Record<string, unknown>>).detail;
    // Explicit allowlist; never export arbitrary event payloads or settings.
    if (detail) themeSelection = Object.fromEntries(['themePreference', 'seasonalMode', 'palette', 'resolvedPalette', 'theme']
      .filter(key => typeof detail[key] === 'string').map(key => [key, detail[key]]));
    add('theme-applied');
  };
  const onControllerChange = () => { void measureServiceWorker().then(value => { if (!disposed) { sw = value; refresh?.(); } }); };
  onControllerChange();
  const observer = new MutationObserver(() => {
    const present = Boolean(document.querySelector(splashSelector));
    if (present && !sawSplash) { sawSplash = true; add('startup-first-visible-frame'); }
    if (sawSplash && !present && waitingForLaunch) {
      waitingForLaunch = false;
      add('after-startup');
      observer.disconnect();
    }
    refresh?.();
  });
  if (fromBoot || document.querySelector(splashSelector)) {
    waitingForLaunch = true;
    const appRoot = document.getElementById('root');
    if (appRoot) observer.observe(appRoot, { childList: true, subtree: true });
    for (const delay of [250, 1200, 2300, 3600]) {
      timers.push(window.setTimeout(() => add('startup-scheduled-' + delay), delay));
    }
    timers.push(window.setTimeout(() => {
      observer.disconnect();
      waitingForLaunch = Boolean(document.querySelector(splashSelector));
      refresh?.();
    }, 10000));
  }
  window.addEventListener('resize', queue, { passive: true });
  window.visualViewport?.addEventListener('resize', queue, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pageshow', onPageShow);
  window.addEventListener('uni-theme-applied', onTheme);
  navigator.serviceWorker?.addEventListener('controllerchange', onControllerChange);
  const close = () => {
    disposed = true;
    observer.disconnect();
    timers.forEach(clearTimeout);
    if (frame) cancelAnimationFrame(frame);
    window.removeEventListener('resize', queue);
    window.visualViewport?.removeEventListener('resize', queue);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pageshow', onPageShow);
    window.removeEventListener('uni-theme-applied', onTheme);
    navigator.serviceWorker?.removeEventListener('controllerchange', onControllerChange);
    try { localStorage.removeItem(VIEWPORT_DIAGNOSTIC_KEY); } catch { /* no storage */ }
    const url = new URL(location.href);
    url.searchParams.delete('viewport-diagnostics');
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    root?.unmount();
    host.remove();
    session = null;
  };
  session = { close };
  function Panel() {
    const [, update] = useState(0);
    const [expanded, setExpanded] = useState(!fromBoot);
    const [notice, setNotice] = useState('');
    const [manualCopy, setManualCopy] = useState(false);
    const [exportMode, setExportMode] = useState<'compact' | 'full'>('compact');
    const [iosInput, setIosInput] = useState(ownerActualIos);
    refresh = () => update(n => n + 1);
    const current = samples[samples.length - 1];
    const data = () => formatDiagnosticReport(samples, sw, exportMode, themeSelection, {
      ownerActualIos,
      resizeEvents,
      firstVisibleFrameMs,
    });
    const copy = async (mode: 'compact' | 'full') => {
      setExportMode(mode);
      add('copy-request');
      const result = formatDiagnosticReport(samples, sw, mode, themeSelection, {
        ownerActualIos,
        resizeEvents,
        firstVisibleFrameMs,
      });
      try {
        if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable');
        await navigator.clipboard.writeText(result);
        setNotice('Результат скопійовано. Можна надіслати його власнику перевірки.');
      } catch {
        setManualCopy(true);
        setNotice('Виділіть результат нижче й оберіть «Копіювати».');
      }
    };
    // Collection continues behind the splash; no interactive bar or focusable control covers it.
    if (splashVisible()) return null;
    const button = 'min-h-10 rounded-xl border border-line bg-surface-elevated px-3 py-2 text-sm text-ink';
    return <aside data-testid="viewport-diagnostics" aria-label="Діагностика екрана"
      style={{ position: 'fixed', zIndex: 1000, left: 'max(8px, env(safe-area-inset-left))',
        right: 'max(8px, env(safe-area-inset-right))', bottom: 'max(8px, env(safe-area-inset-bottom))',
        maxWidth: 520, marginInline: 'auto', maxHeight: '65dvh', overflowY: 'auto',
        background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)',
        borderRadius: 16, padding: 12, boxShadow: '0 8px 30px #0006' }}>
      <div className="flex items-center justify-between gap-3">
        <button type="button" className="min-h-10 text-left text-sm font-semibold"
          onClick={() => setExpanded(!expanded)}>Діагностика екрана {expanded ? '▾' : '▴'}</button>
        <button type="button" className={button} onClick={close} aria-label="Вимкнути діагностику">Вимкнути</button>
      </div>
      {expanded && <div className="space-y-3 text-xs">
        <p data-testid="diagnostic-build-marker">HTML: {current?.htmlBuild ?? 'Маркер тестової збірки відсутній'}</p>
        <p>Режим: {current?.launchMode ?? '—'}. Стартова сцена: {samples.some(s => s.splash) ? 'виміряна' : 'ще не виміряна'}.</p>
        <p>Лише на цьому пристрої. Особисті дані не збираються. Нічого не надсилається.</p>
        <label className="block space-y-1">
          <span>Фактична версія iOS (опціонально, вручну з Параметрів):</span>
          <input
            type="text"
            value={iosInput}
            onChange={(e) => {
              const next = e.target.value.slice(0, 40);
              ownerActualIos = next;
              setIosInput(next);
            }}
            placeholder="Напр. iOS 18.7"
            className="w-full rounded-lg border border-line bg-canvas px-2.5 py-1.5 text-xs text-ink"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={button} onClick={() => add('manual')}>Зняти показники</button>
          <button type="button" className={button} onClick={() => copy('compact')}>Скопіювати результат</button>
          <button type="button" className={button} onClick={() => copy('full')}>Повний JSON</button>
          <button type="button" className={button} onClick={() => location.reload()}>Записати повторний запуск</button>
        </div>
        <p aria-live="polite">{notice}</p>
        {manualCopy && <textarea readOnly aria-label="Результат діагностики" rows={6}
          className="w-full rounded-lg border border-line bg-canvas p-2 text-ink"
          value={data()} onFocus={e => e.currentTarget.select()} />}
      </div>}
    </aside>;
  }
  add(fromBoot ? 'before-app-mount' : 'opened-in-settings');
  root = createRoot(host);
  root.render(<Panel />);
}
