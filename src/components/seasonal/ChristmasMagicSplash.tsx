import React, { Suspense, lazy, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { useAppReducedMotion } from '../../lib/motion';
import {
  DAY_NAMES_UA_SHORT,
  addDays,
  formatIsoDate,
  getScheduleDayNumber,
  getWeekDates,
} from '../../utils/date';
import { ChristmasGarland } from './ChristmasGarland';

const DesktopWinterFrame = lazy(() =>
  import('./DesktopWinterFrame').then((m) => ({ default: m.DesktopWinterFrame }))
);

// V5-059: Match DesktopWinterFrame's exact responsive media query reactively with full cleanup
export const DESKTOP_WINTER_FRAME_QUERY = '(min-width: 700px) and (min-aspect-ratio: 3/4)';

function subscribeDesktopWinterFrame(callback: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const mq = window.matchMedia(DESKTOP_WINTER_FRAME_QUERY);
  if (typeof mq.addEventListener === 'function') {
    mq.addEventListener('change', callback);
    return () => mq.removeEventListener('change', callback);
  }
  mq.addListener(callback);
  return () => mq.removeListener(callback);
}

function getDesktopWinterFrameSnapshot(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(DESKTOP_WINTER_FRAME_QUERY).matches;
}
import { measureWindowFullViewport } from '../../utils/viewportMetrics';
import {
  ChristmasBrandLogo,
  ChristmasPineBranch,
  ChristmasTreeAccent,
  GoldenRadialStarburst,
} from './ChristmasOrnaments';
import type { LaunchPhase } from '../layout/launchPhase';

export interface ChristmasMagicSplashProps {
  phase: LaunchPhase;
  onPhaseChange: (phase: LaunchPhase) => void;
  onComplete: () => void;
  activeDate?: Date;
}

const TOTAL_MS = 3000;
const REDUCED_MS = 320;
const RING_RADIUS = 92;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const clamp01 = (v: number): number => (v <= 0 ? 0 : v >= 1 ? 1 : v);
const seg = (t: number, start: number, end: number): number =>
  clamp01((t - start) / Math.max(1, end - start));
const easeOutCubic = (t: number): number => 1 - Math.pow(1 - clamp01(t), 3);
const easeInOutCubic = (t: number): number => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

/**
 * Authoritative Magic Christmas Night 3000ms startup animation (Reference A + D):
 * - Single deterministic rAF timeline (zero per-frame React state updates).
 * - Immediate full winter scene from 0ms in the active resolved palette (no blue flash).
 * - Golden circular progress ring + clock ticks + scaling Uni Schedule logo + wordmark + real 5-day tiles.
 * - Center-origin expanding circular aperture (2288ms -> 2715ms) revealing the real interactive app underneath.
 */
export const ChristmasMagicSplash: React.FC<ChristmasMagicSplashProps> = ({
  phase,
  onPhaseChange,
  onComplete,
  activeDate,
}) => {
  const reducedMotion = useAppReducedMotion();
  const onPhaseChangeRef = useRef(onPhaseChange);
  const onCompleteRef = useRef(onComplete);
  onPhaseChangeRef.current = onPhaseChange;
  onCompleteRef.current = onComplete;

  const overlayRef = useRef<HTMLDivElement | null>(null);
  const centerStageRef = useRef<HTMLDivElement | null>(null);
  const ringArcRef = useRef<SVGCircleElement | null>(null);
  const logoRef = useRef<HTMLDivElement | null>(null);
  const wordmarkRef = useRef<HTMLDivElement | null>(null);
  const subtitleRef = useRef<HTMLDivElement | null>(null);
  const tileRefs = useRef<Array<HTMLDivElement | null>>([]);

  // Real current week dates (never hardcoded)
  const launchCalendar = useMemo(() => {
    const base = activeDate ?? new Date();
    const baseIso = formatIsoDate(base);
    const dayNum = getScheduleDayNumber(base);
    const days =
      dayNum <= 5
        ? getWeekDates(base, false)
        : [-2, -1, 0, 1, 2].map((delta) => addDays(base, delta));
    const items = days.map((d) => {
      const iso = formatIsoDate(d);
      const dn = getScheduleDayNumber(d);
      return {
        iso,
        shortDay: DAY_NAMES_UA_SHORT[dn] ?? '',
        dayOfMonth: d.getDate(),
        isActive: iso === baseIso,
      };
    });
    const year = base.getMonth() === 0 ? base.getFullYear() - 1 : base.getFullYear();
    const nextShort = String((year + 1) % 100).padStart(2, '0');
    return { items, seasonLabel: `ЗИМОВА КОЛЕКЦІЯ / ${year}–${nextShort}` };
  }, [activeDate]);

  // Precompute 24 fine perimeter ticks for the central golden ring
  const ringTicks = useMemo(() => {
    const ticks: Array<{ x1: number; y1: number; x2: number; y2: number; major: boolean }> = [];
    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2 - Math.PI / 2;
      const major = i % 6 === 0;
      const rIn = RING_RADIUS - (major ? 8 : 5);
      const rOut = RING_RADIUS - 1.5;
      ticks.push({
        x1: 100 + Math.cos(angle) * rIn,
        y1: 100 + Math.sin(angle) * rIn,
        x2: 100 + Math.cos(angle) * rOut,
        y2: 100 + Math.sin(angle) * rOut,
        major,
      });
    }
    return ticks;
  }, []);

  useEffect(() => {
    if (phase === 'done') return;

    let cancelled = false;
    let rafId = 0;
    let lastPhase: LaunchPhase = 'sunrise';
    const startTs = performance.now();
    overlayRef.current?.setAttribute('data-launch-start-ms', startTs.toFixed(3));
    let viewportRadius = 0;
    const measureViewport = () => {
      const size = measureWindowFullViewport(overlayRef.current);
      viewportRadius = Math.hypot(size.width / 2, size.height / 2) + 42;
    };
    measureViewport();
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' && overlayRef.current
        ? new ResizeObserver(measureViewport)
        : null;
    if (resizeObserver && overlayRef.current) {
      resizeObserver.observe(overlayRef.current);
    }
    window.addEventListener('resize', measureViewport, { passive: true });
    window.visualViewport?.addEventListener('resize', measureViewport, { passive: true });

    const emitPhase = (next: LaunchPhase) => {
      if (cancelled || next === lastPhase) return;
      lastPhase = next;
      if (overlayRef.current) {
        overlayRef.current.setAttribute('data-launch-phase', next);
      }
      onPhaseChangeRef.current(next);
      if (next === 'done') {
        onCompleteRef.current();
      }
    };

    const tick = (now: number) => {
      if (cancelled) return;
      const elapsed = now - startTs;

      if (reducedMotion) {
        const p = clamp01(elapsed / REDUCED_MS);
        if (overlayRef.current) {
          overlayRef.current.style.opacity = String(1 - p);
        }
        if (elapsed >= REDUCED_MS) {
          emitPhase('done');
          return;
        }
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      // The ring finishes with the badge, then holds while dates enter.
      const ringP = easeInOutCubic(seg(elapsed, 180, 1180));
      if (ringArcRef.current) {
        ringArcRef.current.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - ringP));
      }

      // 2. Seasonal treatment of the real brand mark (200ms -> 850ms)
      const logoP = easeOutCubic(seg(elapsed, 200, 850));
      if (logoRef.current) {
        const scale = 0.88 + 0.12 * logoP;
        logoRef.current.style.transform = `scale(${scale.toFixed(4)})`;
        logoRef.current.style.opacity = String(logoP.toFixed(3));
      }

      // 3. Whole glyphs glide in; clipping the line made partial letters visible.
      const wmP = easeOutCubic(seg(elapsed, 750, 1250));
      if (wordmarkRef.current) {
        wordmarkRef.current.style.opacity = String(wmP.toFixed(3));
        wordmarkRef.current.style.transform = `translate3d(0, ${(1 - wmP) * 10}px, 0)`;
      }
      const subP = easeOutCubic(seg(elapsed, 1000, 1380));
      if (subtitleRef.current) {
        subtitleRef.current.style.opacity = String(subP.toFixed(3));
        subtitleRef.current.style.transform = `translate3d(0, ${(1 - subP) * 6}px, 0)`;
      }

      // 4. Each complete tile enters from zero opacity with a small lift.
      for (let i = 0; i < 5; i++) {
        const tileEl = tileRefs.current[i];
        if (!tileEl) continue;
        const tp = easeOutCubic(seg(elapsed, 1340 + i * 70, 1580 + i * 70));
        tileEl.style.visibility = tp > 0 ? 'visible' : 'hidden';
        tileEl.style.opacity = String(tp.toFixed(3));
        tileEl.style.transform = `translate3d(0, ${(1 - tp) * 9}px, 0) scale(${(0.94 + tp * 0.06).toFixed(3)})`;
      }

      // 5. Branding exits as the aperture begins growing, with no dim hold.
      const clearP = easeInOutCubic(seg(elapsed, 2230, 2450));
      if (centerStageRef.current) {
        centerStageRef.current.style.opacity = String((1 - clearP).toFixed(3));
        centerStageRef.current.style.transform = `scale(${(1 - clearP * 0.05).toFixed(4)})`;
      }

      // 6. Center-origin aperture reaches every corner before handoff.
      if (overlayRef.current) {
        if (elapsed >= 2288) {
          const t = seg(elapsed, 2288, 2715);
          // Zero velocity at both ends, with enough early growth to match the 2.45 s reference.
          const revealP = t * t * (6 - 8 * t + 3 * t * t);
          const r = revealP * viewportRadius;
          const mask = `radial-gradient(circle at 50% 50%, transparent ${r.toFixed(1)}px, black ${(r + 2).toFixed(1)}px)`;
          overlayRef.current.style.maskImage = mask;
          overlayRef.current.style.webkitMaskImage = mask;
          overlayRef.current.setAttribute('data-reveal-radius', String(Math.round(r)));
        } else {
          overlayRef.current.style.maskImage = '';
          overlayRef.current.style.webkitMaskImage = '';
        }
      }

      // Phase milestones
      if (elapsed >= 2715) {
        emitPhase('settle');
      } else if (elapsed >= 2288) {
        emitPhase('reveal');
      } else if (elapsed >= 1200) {
        emitPhase('calendar');
      } else if (elapsed >= 600) {
        emitPhase('date');
      }

      if (elapsed >= TOTAL_MS) {
        emitPhase('done');
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      window.removeEventListener('resize', measureViewport);
      window.visualViewport?.removeEventListener('resize', measureViewport);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
    // Single mount-only timeline — never restarts on phase or preference updates
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reducedMotion]);

  if (phase === 'done') return null;

  const isBlocking = phase === 'sunrise' || phase === 'date' || phase === 'calendar';

  const showDesktopWinterFrame = useSyncExternalStore(
    subscribeDesktopWinterFrame,
    getDesktopWinterFrameSnapshot,
    () => false
  );

  return (
    <div
      ref={overlayRef}
      data-launch-phase={phase}
      data-testid="app-splash-christmas-magic"
      data-reveal-mode="circular-aperture"
      aria-hidden="true"
      style={{
        contain: 'layout style paint',
        backgroundColor: 'var(--bg-canvas)',
        willChange: 'mask-image, opacity',
        isolation: 'isolate',
      }}
      className={`christmas-splash-viewport fixed inset-0 z-[120] overflow-hidden select-none ${
        isBlocking ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
    >
      {/* Subtle central atmospheric radial glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 41%, rgba(232, 194, 114, 0.10) 0%, transparent 54%)',
        }}
      />

      <div className="christmas-splash-scene">
      {showDesktopWinterFrame && (
        <Suspense fallback={null}>
          <DesktopWinterFrame seasonLabel={launchCalendar.seasonLabel} />
        </Suspense>
      )}
      {/* UPPER WINTER FRAME: Detailed Snowy Pine Branches + Wide Curved Jewel Garland */}
      <div className="christmas-splash-top pointer-events-none absolute z-10">
        <ChristmasPineBranch
          side="left"
          className="absolute -left-2 top-0 w-[38%] max-w-[155px] h-auto opacity-95"
        />
        <ChristmasPineBranch
          side="right"
          className="absolute -right-2 top-0 w-[38%] max-w-[155px] h-auto opacity-95"
        />
        <ChristmasGarland variant="startup-top" forceShow className="relative z-10 mt-1" />
      </div>

      {/* FOUR LARGE GOLDEN RADIAL STARBURSTS FRAMING THE STAGE */}
      <GoldenRadialStarburst
        size={62}
        className="pointer-events-none absolute left-[calc(11%-31px)] top-[calc(21%-31px)] opacity-90"
      />
      <GoldenRadialStarburst
        size={48}
        className="pointer-events-none absolute left-[calc(88%-24px)] top-[calc(30%-24px)] opacity-85"
      />
      <GoldenRadialStarburst
        size={48}
        className="pointer-events-none absolute left-[calc(17%-24px)] top-[calc(72%-24px)] opacity-85"
      />
      <GoldenRadialStarburst
        size={72}
        className="pointer-events-none absolute left-[calc(84%-36px)] top-[calc(76%-36px)] opacity-90"
      />

      {/* CENTRAL BRANDING STAGE (fades right before the center-origin circular aperture opens) */}
      <div
        ref={centerStageRef}
        className="christmas-splash-center absolute inset-x-0 z-20 flex flex-col items-center px-5"
        style={{ willChange: 'opacity, transform' }}
      >
        {/* Golden Circular Ring (~200px) with clock ticks & animated progress arc */}
        <div className="christmas-splash-ring relative flex aspect-square items-center justify-center">
          <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full -rotate-90" fill="none">
            {/* Subtle base track */}
            <circle
              cx="100"
              cy="100"
              r={RING_RADIUS}
              stroke="rgba(232, 194, 114, 0.42)"
              strokeWidth="1.4"
            />
            {/* 24 clock-like perimeter ticks */}
            {ringTicks.map((t, i) => (
              <line
                key={i}
                x1={t.x1}
                y1={t.y1}
                x2={t.x2}
                y2={t.y2}
                stroke="#E8C272"
                strokeWidth={t.major ? '1.3' : '0.8'}
                opacity={t.major ? '0.72' : '0.38'}
              />
            ))}
            {/* Animated golden progress arc */}
            <circle
              ref={ringArcRef}
              cx="100"
              cy="100"
              r={RING_RADIUS}
              stroke="#F3D68D"
              strokeWidth="1.85"
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={reducedMotion ? 0 : RING_CIRCUMFERENCE}
            />
          </svg>

          {/* Centered Uni Schedule Logo Badge */}
          <div
            ref={logoRef}
            style={{
              opacity: reducedMotion ? 1 : 0,
              transform: reducedMotion ? 'scale(1)' : 'scale(0.88)',
              willChange: 'transform, opacity',
            }}
          >
            <ChristmasBrandLogo className="christmas-splash-logo" size={96} />
          </div>
        </div>

        {/* Serif Wordmark */}
        <div
          ref={wordmarkRef}
          style={{ opacity: reducedMotion ? 1 : 0, transform: reducedMotion ? undefined : 'translateY(10px)', willChange: 'opacity, transform' }}
          className="mt-4 text-center"
        >
          <div className="christmas-splash-wordmark font-serif text-[32px] font-bold tracking-tight leading-none text-ink">
            Uni Schedule
          </div>
        </div>

        {/* Seasonal Subtitles */}
        <div
          ref={subtitleRef}
          style={{ opacity: reducedMotion ? 1 : 0, transform: reducedMotion ? undefined : 'translateY(6px)', willChange: 'opacity, transform' }}
          className="mt-2.5 text-center"
        >
          <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-accent">
            РІЗДВЯНА НІЧ
          </div>
        </div>

        {/* 5 Real Calendar Date Tiles */}
        <div className="christmas-splash-dates mt-6 flex w-full max-w-[280px] items-center justify-center gap-2.5">
          {launchCalendar.items.map((item, idx) => (
            <div
              key={item.iso}
              ref={(el) => {
                tileRefs.current[idx] = el;
              }}
              style={{
                opacity: reducedMotion ? 1 : 0,
                visibility: reducedMotion ? 'visible' : 'hidden',
                transform: reducedMotion ? undefined : 'translateY(9px) scale(0.94)',
                willChange: 'opacity, transform',
              }}
              className={`flex h-[44px] flex-1 flex-col items-center justify-center rounded-xl border transition-colors ${
                item.isActive
                  ? 'border-amber/85 bg-amber-soft/90 text-ink shadow-[0_0_16px_rgba(232,194,114,0.28)]'
                  : 'border-line/70 bg-surface/70 text-ink-secondary'
              }`}
            >
              <span className="font-mono text-[9px] font-semibold uppercase tracking-wider opacity-80">
                {item.shortDay}
              </span>
              <span className="mt-0.5 font-mono text-[15px] font-bold tabular-nums leading-none">
                {item.dayOfMonth}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* LOWER WINTER LANDSCAPE: Grounded Trees + Lower Garland + Snow Banks + Centered Valley Footer */}
      <div className="christmas-splash-landscape pointer-events-none absolute z-10">
        {/* Lower curved jewel garland connecting tree groups */}
        <ChristmasGarland
          variant="startup-bottom"
          forceShow
          className="relative z-20 -mb-14 px-5"
        />

        {/* Four Snow-Covered Christmas Trees seated directly into the sculpted snow banks */}
        <div className="relative z-10 flex items-end justify-between px-2 pb-[11px]">
          <div className="flex items-end -space-x-2">
            <ChristmasTreeAccent size={86} className="christmas-splash-tree" />
            <ChristmasTreeAccent size={48} className="christmas-splash-tree-small mb-0.5" />
          </div>
          <div className="flex items-end -space-x-2">
            <ChristmasTreeAccent size={48} className="christmas-splash-tree-small mb-0.5" />
            <ChristmasTreeAccent size={86} className="christmas-splash-tree" />
          </div>
        </div>

        {/* Two Sculpted Snow Banks anchored flush to the bottom edge, overlapping tree trunks */}
        <svg
          data-testid="christmas-splash-snow-banks"
          viewBox="0 0 390 28"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[28px] w-full block"
          preserveAspectRatio="none"
        >
          {/* Left Snow Bank */}
          <path
            d="M-6 28V15 L5 13 11 10 17 11 Q24 5 32 8 L40 7 48 9 Q53 4 64 6 L73 9 83 8 92 11 99 10 Q107 15 115 14 L128 19 140 20 160 28Z"
            fill="#EFF5FC"
            stroke="#B4CBE6"
            strokeWidth="0.9"
          />
          {/* Right Snow Bank */}
          <path
            d="M230 28 Q245 20 258 20L269 16 280 16Q287 10 299 12L309 8 317 9Q325 4 335 7L344 9 355 7 364 10 371 8Q382 8 385 12L396 11V28Z"
            fill="#EFF5FC"
            stroke="#B4CBE6"
            strokeWidth="0.9"
          />
          <path d="M0 21q16 1 27-5l-8 5 26-2 15-6-7 5 26-1 22 5-34-2-18 3-30 1Z M280 21l19-5 13 1 16-5-8 6 23-2 10 2 21-4-12 5-25 2-17-1-28 4Z" fill="#cadcea"/>
        </svg>

        {/* Footer centered in the open valley between trees, clear of the bottom home indicator */}
        <div className="christmas-splash-footer pointer-events-none absolute inset-x-0 bottom-[max(0.9rem,calc(var(--app-safe-bottom)*0.72))] z-30 text-center font-mono text-[9.5px] font-medium uppercase tracking-[0.18em] text-ink-muted">
          {launchCalendar.seasonLabel}
        </div>
      </div>
      </div>
    </div>
  );
};
