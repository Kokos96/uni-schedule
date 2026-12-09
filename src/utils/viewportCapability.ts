import { useEffect, useState } from 'react';
import { isIosDevice, isStandalonePwa } from '../services/pushClient';

/**
 * Capability-based geometric classification of the current viewport.
 *
 * IMPORTANT:
 * - Never claims installation history from a single measurement.
 * - `FULL_VIEWPORT` is strictly a geometric observation, NOT proof of physical OS status-bar coverage.
 * - Non-standalone browsers, desktops, and landscape orientations classify as `UNKNOWN`.
 * - Startup transitions, keyboard, pinch-zoom, and background/foreground resumes classify as `TRANSIENT_VIEWPORT`.
 */
export type ViewportCapabilityStatus =
  | 'FULL_VIEWPORT'
  | 'RESTRICTED_VIEWPORT'
  | 'TRANSIENT_VIEWPORT'
  | 'UNKNOWN';

export interface ViewportCapabilitySample {
  timestampMs: number;
  isStandalone: boolean;
  isIosTouchDevice: boolean;
  isPortrait: boolean;
  screenWidth: number;
  screenHeight: number;
  innerWidth: number;
  innerHeight: number;
  visualWidth: number | null;
  visualHeight: number | null;
  visualScale: number;
  visualOffsetTop: number;
  safeAreaTop: number;
  hasFocusedTextInput: boolean;
  documentVisible: boolean;
}

export interface ViewportCapabilityEvaluation {
  status: ViewportCapabilityStatus;
  reason: string;
  screenDelta: number;
  deltaRatio: number;
}

export const STABILIZATION_MIN_ELAPSED_MS = 1500;
export const STABILIZATION_MIN_SAMPLE_SPAN_MS = 500;
export const STABILIZATION_MAX_HEIGHT_DRIFT_PX = 2;

/**
 * Bounded status-bar-proportion thresholds (device-independent, no hardcoded device heights).
 * - Min 20px and >= 3% of portrait screen height excludes tiny subpixel rounding and non-notched
 *   devices where innerHeight matches screen height.
 * - Max 15% of portrait screen height excludes keyboards, split-screen, and modal viewports.
 */
export const RESTRICTED_MIN_DELTA_PX = 20;
export const RESTRICTED_MIN_DELTA_RATIO = 0.03;
export const RESTRICTED_MAX_DELTA_RATIO = 0.15;
export const FULL_VIEWPORT_MAX_DELTA_PX = 4;

function isTransientSample(sample: ViewportCapabilitySample): string | null {
  if (!sample.documentVisible) return 'document_hidden';
  if (sample.visualScale > 1.01) return 'pinch_zoom_active';
  if (Math.abs(sample.visualOffsetTop) > 1) return 'visual_viewport_offset';
  if (sample.hasFocusedTextInput) return 'text_input_focused';

  if (
    typeof sample.visualHeight === 'number' &&
    sample.visualHeight > 0 &&
    sample.innerHeight > 0
  ) {
    const keyboardShrink = sample.innerHeight - sample.visualHeight;
    if (keyboardShrink > 80 || sample.visualHeight < sample.innerHeight * 0.85) {
      return 'keyboard_or_visual_shrink';
    }
  }
  return null;
}

/**
 * Evaluates a sequence of viewport samples collected since startup or last foreground resume.
 * Pure function — fully unit-testable across keyboard, pinch-zoom, orientation, and startup resize.
 */
export function classifyViewportCapability(
  samples: readonly ViewportCapabilitySample[],
  anchorTimestampMs: number
): ViewportCapabilityEvaluation {
  if (samples.length === 0) {
    return { status: 'UNKNOWN', reason: 'no_samples', screenDelta: 0, deltaRatio: 0 };
  }

  const latest = samples[samples.length - 1];

  if (!latest.isStandalone || !latest.isIosTouchDevice) {
    return {
      status: 'UNKNOWN',
      reason: !latest.isStandalone ? 'not_standalone' : 'non_ios_platform',
      screenDelta: 0,
      deltaRatio: 0,
    };
  }

  if (!latest.isPortrait) {
    return { status: 'UNKNOWN', reason: 'landscape_orientation', screenDelta: 0, deltaRatio: 0 };
  }

  const transientReason = isTransientSample(latest);
  if (transientReason) {
    return { status: 'TRANSIENT_VIEWPORT', reason: transientReason, screenDelta: 0, deltaRatio: 0 };
  }

  const portraitScreenHeight = Math.max(latest.screenWidth, latest.screenHeight);
  if (portraitScreenHeight <= 0 || latest.innerHeight <= 0) {
    return { status: 'UNKNOWN', reason: 'invalid_dimensions', screenDelta: 0, deltaRatio: 0 };
  }

  const screenDelta = Math.max(0, portraitScreenHeight - latest.innerHeight);
  const deltaRatio = screenDelta / portraitScreenHeight;

  // Require startup / foreground-resume stabilization before classifying as FULL or RESTRICTED
  const elapsedMs = latest.timestampMs - anchorTimestampMs;
  if (elapsedMs < STABILIZATION_MIN_ELAPSED_MS || samples.length < 2) {
    return {
      status: 'TRANSIENT_VIEWPORT',
      reason: 'startup_stabilizing',
      screenDelta,
      deltaRatio,
    };
  }

  // V5-046: Compare against the most recent non-transient portrait sample at least >= 500ms earlier
  // so rapid tap/focus events within 500ms never falsely flip a stable restricted viewport to TRANSIENT_VIEWPORT.
  let prev: ViewportCapabilitySample | null = null;
  for (let i = samples.length - 2; i >= 0; i -= 1) {
    const candidate = samples[i]!;
    if (latest.timestampMs - candidate.timestampMs >= STABILIZATION_MIN_SAMPLE_SPAN_MS) {
      prev = candidate;
      break;
    }
  }
  if (!prev) {
    return {
      status: 'TRANSIENT_VIEWPORT',
      reason: 'viewport_still_changing',
      screenDelta,
      deltaRatio,
    };
  }
  const prevTransient = isTransientSample(prev);
  const heightDrift = Math.abs(latest.innerHeight - prev.innerHeight);
  const safeAreaDrift = Math.abs(latest.safeAreaTop - prev.safeAreaTop);

  if (
    prevTransient ||
    !prev.isPortrait ||
    heightDrift > STABILIZATION_MAX_HEIGHT_DRIFT_PX ||
    safeAreaDrift > STABILIZATION_MAX_HEIGHT_DRIFT_PX
  ) {
    return {
      status: 'TRANSIENT_VIEWPORT',
      reason: 'viewport_still_changing',
      screenDelta,
      deltaRatio,
    };
  }

  // Geometric full-viewport observation (does NOT claim physical OS coverage proof)
  if (screenDelta <= FULL_VIEWPORT_MAX_DELTA_PX && latest.safeAreaTop > 0) {
    return {
      status: 'FULL_VIEWPORT',
      reason: 'geometric_full_height_with_safe_area',
      screenDelta,
      deltaRatio,
    };
  }

  // Persistent restricted viewport: standalone portrait, zero safe-area-inset-top AND bounded status-bar-proportion height deficit
  if (
    latest.safeAreaTop === 0 &&
    screenDelta >= RESTRICTED_MIN_DELTA_PX &&
    deltaRatio >= RESTRICTED_MIN_DELTA_RATIO &&
    deltaRatio <= RESTRICTED_MAX_DELTA_RATIO
  ) {
    return {
      status: 'RESTRICTED_VIEWPORT',
      reason: 'persistent_inset_deficit_without_safe_area',
      screenDelta,
      deltaRatio,
    };
  }

  return {
    status: 'UNKNOWN',
    reason: 'unclassified_geometry',
    screenDelta,
    deltaRatio,
  };
}

function measureSafeAreaTopPx(): number {
  if (typeof document === 'undefined' || !document.body) return 0;
  try {
    const probe = document.createElement('div');
    probe.style.position = 'fixed';
    probe.style.top = '0';
    probe.style.left = '0';
    probe.style.width = '0';
    probe.style.height = 'env(safe-area-inset-top, 0px)';
    probe.style.visibility = 'hidden';
    probe.style.pointerEvents = 'none';
    document.body.appendChild(probe);
    const height = probe.getBoundingClientRect().height;
    document.body.removeChild(probe);
    return Number.isFinite(height) ? Math.max(0, Math.round(height)) : 0;
  } catch {
    return 0;
  }
}

function isTextInputFocused(): boolean {
  if (typeof document === 'undefined') return false;
  const active = document.activeElement;
  if (!active || !(active instanceof HTMLElement)) return false;
  const tag = active.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT' || active.isContentEditable) return true;
  if (tag === 'INPUT') {
    const type = (active as HTMLInputElement).type?.toLowerCase();
    return type !== 'checkbox' && type !== 'radio' && type !== 'button' && type !== 'submit' && type !== 'file';
  }
  return false;
}

/**
 * V5-046: Capability + platform check that excludes iPad / iPadOS (including desktop-class
 * MacIntel + touch and tablet-class short-edge >= 700px) so migration card is strictly
 * scoped to iPhone standalone PWA geometry.
 */
export function isEligibleIphonePwaDevice(
  input?: {
    userAgent?: string;
    platform?: string;
    maxTouchPoints?: number;
    screenWidth?: number;
    screenHeight?: number;
  }
): boolean {
  const ua = input?.userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  const platform = input?.platform ?? (typeof navigator !== 'undefined' ? navigator.platform : '');
  const maxTouchPoints =
    input?.maxTouchPoints ?? (typeof navigator !== 'undefined' ? navigator.maxTouchPoints ?? 0 : 0);
  const sw = input?.screenWidth ?? (typeof window !== 'undefined' ? window.screen?.width ?? 0 : 0);
  const sh = input?.screenHeight ?? (typeof window !== 'undefined' ? window.screen?.height ?? 0 : 0);

  // Exclude explicit iPad UA and iPadOS desktop-mode (MacIntel + touch)
  if (/iPad/i.test(ua)) return false;
  if (platform === 'MacIntel' && maxTouchPoints > 1) return false;
  // Geometric capability guard: tablets have short edge >= 700px; iPhones are <= 440px
  const shortEdge = Math.min(sw, sh);
  if (shortEdge >= 700) return false;

  return /iPhone|iPod/i.test(ua);
}

const MAX_TRANSIENT_RECHECKS = 5;

export function captureViewportCapabilitySample(nowMs = performance.now()): ViewportCapabilitySample {
  const vv = typeof window !== 'undefined' ? window.visualViewport : null;
  const innerWidth = typeof window !== 'undefined' ? window.innerWidth : 0;
  const innerHeight = typeof window !== 'undefined' ? window.innerHeight : 0;
  const screenWidth = typeof window !== 'undefined' ? window.screen?.width ?? 0 : 0;
  const screenHeight = typeof window !== 'undefined' ? window.screen?.height ?? 0 : 0;

  return {
    timestampMs: nowMs,
    isStandalone: isStandalonePwa(),
    isIosTouchDevice: isIosDevice() && isEligibleIphonePwaDevice({ screenWidth, screenHeight }),
    isPortrait: innerHeight >= innerWidth,
    screenWidth,
    screenHeight,
    innerWidth,
    innerHeight,
    visualWidth: vv?.width ?? null,
    visualHeight: vv?.height ?? null,
    visualScale: vv?.scale ?? 1,
    visualOffsetTop: vv?.offsetTop ?? 0,
    safeAreaTop: measureSafeAreaTopPx(),
    hasFocusedTextInput: isTextInputFocused(),
    documentVisible: typeof document !== 'undefined' ? document.visibilityState === 'visible' : true,
  };
}

/**
 * Observes viewport stability and returns a capability-based geometric classification.
 * Cleans up all listeners and timers on unmount.
 */
export function useViewportCapability(): ViewportCapabilityEvaluation {
  const [evaluation, setEvaluation] = useState<ViewportCapabilityEvaluation>({
    status: 'UNKNOWN',
    reason: 'initializing',
    screenDelta: 0,
    deltaRatio: 0,
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!isStandalonePwa() || !isIosDevice() || !isEligibleIphonePwaDevice()) {
      setEvaluation({
        status: 'UNKNOWN',
        reason: !isStandalonePwa()
          ? 'not_standalone'
          : !isIosDevice()
            ? 'non_ios_platform'
            : 'ipad_or_tablet_excluded',
        screenDelta: 0,
        deltaRatio: 0,
      });
      return;
    }

    let anchorMs = performance.now();
    let samples: ViewportCapabilitySample[] = [];
    let timer1: ReturnType<typeof setTimeout> | null = null;
    let timer2: ReturnType<typeof setTimeout> | null = null;
    let transientRecheckTimer: ReturnType<typeof setTimeout> | null = null;
    let transientRecheckCount = 0;
    let lastInputFocused = isTextInputFocused();

    const clearAllTimers = () => {
      if (timer1) {
        clearTimeout(timer1);
        timer1 = null;
      }
      if (timer2) {
        clearTimeout(timer2);
        timer2 = null;
      }
      if (transientRecheckTimer) {
        clearTimeout(transientRecheckTimer);
        transientRecheckTimer = null;
      }
    };

    const recordSample = () => {
      const sample = captureViewportCapabilitySample(performance.now());
      samples = [...samples.slice(-11), sample];
      const nextEval = classifyViewportCapability(samples, anchorMs);
      setEvaluation(nextEval);

      // V5-046: Never poll while document is hidden or a text input has focus (event listeners
      // resume evaluation on visibilitychange / focusout), and bound retries to MAX_TRANSIENT_RECHECKS.
      if (transientRecheckTimer) {
        clearTimeout(transientRecheckTimer);
        transientRecheckTimer = null;
      }
      if (
        nextEval.status === 'TRANSIENT_VIEWPORT' &&
        sample.documentVisible &&
        !sample.hasFocusedTextInput &&
        transientRecheckCount < MAX_TRANSIENT_RECHECKS
      ) {
        transientRecheckCount += 1;
        transientRecheckTimer = setTimeout(recordSample, 600);
      } else if (nextEval.status !== 'TRANSIENT_VIEWPORT') {
        transientRecheckCount = 0;
      }
    };

    const onFocusChange = () => {
      const focusedNow = isTextInputFocused();
      if (focusedNow !== lastInputFocused) {
        lastInputFocused = focusedNow;
        transientRecheckCount = 0;
        recordSample();
      }
    };

    const scheduleStabilizationChecks = () => {
      clearAllTimers();
      transientRecheckCount = 0;
      anchorMs = performance.now();
      samples = [];
      recordSample();
      timer1 = setTimeout(recordSample, 1600);
      timer2 = setTimeout(recordSample, 2300);
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        scheduleStabilizationChecks();
      } else {
        clearAllTimers();
      }
    };

    scheduleStabilizationChecks();

    window.addEventListener('resize', recordSample, { passive: true });
    window.addEventListener('orientationchange', scheduleStabilizationChecks, { passive: true });
    window.visualViewport?.addEventListener('resize', recordSample, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);
    document.addEventListener('focusin', onFocusChange, true);
    document.addEventListener('focusout', onFocusChange, true);

    return () => {
      if (timer1) clearTimeout(timer1);
      if (timer2) clearTimeout(timer2);
      if (transientRecheckTimer) clearTimeout(transientRecheckTimer);
      window.removeEventListener('resize', recordSample);
      window.removeEventListener('orientationchange', scheduleStabilizationChecks);
      window.visualViewport?.removeEventListener('resize', recordSample);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      document.removeEventListener('focusin', onFocusChange, true);
      document.removeEventListener('focusout', onFocusChange, true);
    };
  }, []);

  return evaluation;
}
