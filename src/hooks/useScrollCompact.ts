import { useEffect, useRef, useState } from 'react';
import { useMotionValue, useSpring, type MotionValue } from 'framer-motion';

export interface ScrollDockOptions {
  /** ScrollY below which the dock is always fully expanded. */
  topThreshold?: number;
  /** ScrollY past which downward scrolling starts compressing the dock. */
  startThreshold?: number;
  /** Downward scroll distance (px) for full 0 -> 1 compression. */
  downDistance?: number;
  /** Upward scroll distance (px) for full 1 -> 0 expansion. */
  upDistance?: number;
  /** Tab key or route key that resets the dock to expanded without flicker. */
  resetKey?: string | number;
  /** When true, scroll updates are paused (e.g. virtual keyboard open). */
  paused?: boolean;
  /** When true, jumps directly without spring lag. */
  reducedMotion?: boolean;
}

export interface ScrollDockMotion {
  /** Smoothly damped 0 (expanded) .. 1 (compact) progress MotionValue (zero per-frame React re-renders). */
  progress: MotionValue<number>;
  /** Low-frequency semantic state for accessibility/diagnostics (uses separate compact/expanded thresholds). */
  dockState: 'expanded' | 'compact';
}

const DOCK_PROGRESS_SPRING = {
  stiffness: 320,
  damping: 34,
  mass: 0.72,
};

export interface DockScrollIntent {
  direction: -1 | 0 | 1;
  pendingDistance: number;
}

/** Requires deliberate travel before accepting a new scroll direction. */
export function advanceDockScrollIntent(
  intent: DockScrollIntent,
  delta: number,
  threshold = 12
): { intent: DockScrollIntent; delta: number } {
  if (!Number.isFinite(delta) || Math.abs(delta) < 0.5) {
    return { intent, delta: 0 };
  }
  const direction = Math.sign(delta) as -1 | 1;
  if (intent.direction === direction) {
    return { intent: { direction, pendingDistance: 0 }, delta };
  }
  const pendingDistance = intent.pendingDistance + delta;
  if (Math.abs(pendingDistance) < threshold) {
    return { intent: { direction: intent.direction, pendingDistance }, delta: 0 };
  }
  return {
    intent: { direction, pendingDistance: 0 },
    delta: pendingDistance,
  };
}

/**
 * Scroll-driven dock geometry with direction hysteresis.
 * Scroll is sampled at most once per frame and never sets React state per frame.
 */
export function useScrollDockProgress({
  topThreshold = 18,
  startThreshold = 26,
  downDistance = 110,
  upDistance = 88,
  resetKey,
  paused = false,
  reducedMotion = false,
}: ScrollDockOptions = {}): ScrollDockMotion {
  const rawProgress = useMotionValue(0);
  const smoothProgress = useSpring(rawProgress, DOCK_PROGRESS_SPRING);
  const [dockState, setDockState] = useState<'expanded' | 'compact'>('expanded');

  const lastYRef = useRef(0);
  const intentRef = useRef<DockScrollIntent>({ direction: 0, pendingDistance: 0 });
  const lastScrollHeightRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const suppressUntilRef = useRef(0);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const setProgress = (next: number) => {
    const clamped = Math.max(0, Math.min(1, next));
    rawProgress.set(clamped);
    if (reducedMotion) {
      smoothProgress.jump(clamped);
    }
    setDockState((previous) => {
      if (clamped >= 0.65) return 'compact';
      if (clamped <= 0.35) return 'expanded';
      return previous;
    });
  };

  useEffect(() => {
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    setProgress(0);
    lastYRef.current = typeof window !== 'undefined' ? Math.max(0, window.scrollY) : 0;
    lastScrollHeightRef.current = typeof document !== 'undefined' ? document.documentElement.scrollHeight : 0;
    intentRef.current = { direction: 0, pendingDistance: 0 };
    // Ignore programmatic scrollTo(0) immediately after tab transitions.
    suppressUntilRef.current = typeof performance !== 'undefined' ? performance.now() + 200 : 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    lastYRef.current = Math.max(0, window.scrollY);
    lastScrollHeightRef.current = document.documentElement.scrollHeight;
    intentRef.current = { direction: 0, pendingDistance: 0 };
    suppressUntilRef.current = performance.now() + 200;
  }, [paused]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const scheduleSettle = () => {
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
      }
      settleTimerRef.current = window.setTimeout(() => {
        settleTimerRef.current = null;
        if (pausedRef.current) return;
        const current = rawProgress.get();
        if (current > 0.04 && current < 0.96) {
          setProgress(current >= 0.5 ? 1 : 0);
        }
      }, 140);
    };

    const evaluate = () => {
      rafRef.current = null;
      if (pausedRef.current) return;

      const now = typeof performance !== 'undefined' ? performance.now() : 0;
      // Ignore synthetic scroll/pan events while user is pinch-zoomed on iOS/mobile
      if (window.visualViewport && window.visualViewport.scale > 1.03) {
        return;
      }

      const rawY = window.scrollY;
      const scrollHeight = document.documentElement.scrollHeight;
      const maxScroll = Math.max(0, scrollHeight - window.innerHeight);
      const y = Math.max(0, Math.min(rawY, maxScroll));

      // Ignore layout-shift scroll clamps (e.g. toggling settings/electives changing page height)
      if (
        lastScrollHeightRef.current > 0 &&
        Math.abs(scrollHeight - lastScrollHeightRef.current) > 4
      ) {
        lastScrollHeightRef.current = scrollHeight;
        lastYRef.current = y;
        intentRef.current = { direction: 0, pendingDistance: 0 };
        if (settleTimerRef.current !== null) {
          window.clearTimeout(settleTimerRef.current);
          settleTimerRef.current = null;
        }
        return;
      }
      lastScrollHeightRef.current = scrollHeight;

      if (now < suppressUntilRef.current) {
        lastYRef.current = y;
        return;
      }

      if (rawY <= topThreshold) {
        if (rawProgress.get() !== 0) setProgress(0);
        lastYRef.current = y;
        intentRef.current = { direction: 0, pendingDistance: 0 };
        return;
      }

      // Ignore iOS bottom rubber-band bounce
      if (maxScroll === 0 || rawY > maxScroll) {
        lastYRef.current = y;
        intentRef.current = { direction: 0, pendingDistance: 0 };
        if (settleTimerRef.current !== null) {
          window.clearTimeout(settleTimerRef.current);
          settleTimerRef.current = null;
        }
        return;
      }

      const delta = y - lastYRef.current;
      lastYRef.current = y;

      const movement = advanceDockScrollIntent(intentRef.current, delta);
      intentRef.current = movement.intent;
      if (movement.delta === 0) return;

      const current = rawProgress.get();
      if (movement.delta > 0 && y >= startThreshold) {
        setProgress(current + movement.delta / downDistance);
        scheduleSettle();
      } else if (movement.delta < 0) {
        setProgress(current + movement.delta / upDistance);
        scheduleSettle();
      }
    };

    const onScroll = () => {
      if (rafRef.current === null) {
        rafRef.current = window.requestAnimationFrame(evaluate);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
      rafRef.current = null;
      settleTimerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topThreshold, startThreshold, downDistance, upDistance, reducedMotion]);

  return { progress: smoothProgress, dockState };
}

/** Backward-compatible boolean helper. */
export function useScrollCompact(options?: { resetKey?: string | number }): boolean {
  const { dockState } = useScrollDockProgress({ resetKey: options?.resetKey });
  return dockState === 'compact';
}
