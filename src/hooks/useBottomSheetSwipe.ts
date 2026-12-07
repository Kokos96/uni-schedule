import { useCallback, useEffect, useRef } from 'react';
import type React from 'react';
import {
  animate,
  useMotionValue,
  useTransform,
  type AnimationPlaybackControls,
  type MotionValue,
} from 'framer-motion';

export interface BottomSheetSwipeOptions {
  /** Enable direct-manipulation drag (false on desktop dialogs or when closed). */
  enabled: boolean;
  /** Called once the continuous exit slide completes (or immediately under reducedMotion). */
  onDismiss: () => void;
  /** Optional ref to the scrollable body inside the sheet for scroll-top handover. */
  scrollContainerRef?: React.RefObject<HTMLElement | null>;
  /** Ref to the draggable sheet surface (used for height measurement & iOS touchmove guard). */
  panelRef: React.RefObject<HTMLElement | null>;
  /** Respect user prefers-reduced-motion preference. */
  reducedMotion?: boolean;
}

export interface BottomSheetSwipeResult {
  /** Live GPU MotionValue driving `transform: translateY(...)` with zero React re-renders. */
  y: MotionValue<number>;
  /** Continuous backdrop opacity multiplier (1 at rest -> 0.2 as sheet drags down). */
  backdropOpacity: MotionValue<number>;
  /** True after a swipe-dismiss completed so outer AnimatePresence does not replay a jump-back exit. */
  wasDismissedBySwipeRef: React.RefObject<boolean>;
  /** Pointer handlers to spread onto the draggable sheet container. */
  sheetHandlers: {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => void;
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => void;
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => void;
    onPointerCancel: (e: React.PointerEvent<HTMLElement>) => void;
  };
}

const INTERACTIVE_SELECTOR =
  'button, a, input, textarea, select, option, [contenteditable="true"], [role="button"], [role="switch"], [role="slider"]';

const BODY_DRAG_DEADZONE_PX = 6;
const MIN_DISMISS_DISTANCE_PX = 96;
const MAX_DISMISS_DISTANCE_PX = 140;
const VELOCITY_DISMISS_MIN_OFFSET_PX = 32;
const VELOCITY_DISMISS_PX_PER_MS = 0.42;
const UPWARD_RUBBER_BAND_FACTOR = 0.12;
const UPWARD_RUBBER_BAND_MAX_PX = -14;

/** Pure helper for deterministic unit testing of direct-manipulation displacement. */
export function computeSheetDragY(dy: number, allowUpwardResistance: boolean): number {
  if (dy >= 0) return dy;
  if (!allowUpwardResistance) return 0;
  return Math.max(UPWARD_RUBBER_BAND_MAX_PX, dy * UPWARD_RUBBER_BAND_FACTOR);
}

/** Pure helper for deterministic unit testing of dismiss threshold logic. */
export function shouldDismissBottomSheet(
  offsetY: number,
  velocityPxPerMs: number,
  panelHeightPx: number
): boolean {
  if (offsetY <= 0) return false;
  const proportionalThreshold =
    panelHeightPx > 0
      ? Math.max(MIN_DISMISS_DISTANCE_PX, Math.min(MAX_DISMISS_DISTANCE_PX, panelHeightPx * 0.25))
      : MIN_DISMISS_DISTANCE_PX;
  if (offsetY >= proportionalThreshold) return true;
  if (offsetY >= VELOCITY_DISMISS_MIN_OFFSET_PX && velocityPxPerMs >= VELOCITY_DISMISS_PX_PER_MS) {
    return true;
  }
  return false;
}

function hasFocusedTextInputInside(container: HTMLElement | null): boolean {
  if (typeof document === 'undefined' || !container) return false;
  const active = document.activeElement as HTMLElement | null;
  if (!active || !container.contains(active)) return false;
  if (active.tagName === 'TEXTAREA' || active.isContentEditable) return true;
  if (active.tagName === 'INPUT') {
    const type = (active as HTMLInputElement).type?.toLowerCase() ?? '';
    return !['checkbox', 'radio', 'button', 'submit', 'file'].includes(type);
  }
  return false;
}

/**
 * Native-like direct-manipulation bottom sheet swipe engine (W01-B).
 *
 * - Drives Framer Motion `MotionValue` (`y`) directly on the GPU compositor: ZERO React re-renders
 *   during drag, ZERO CSS transitions fighting finger movement.
 * - Continuous backdrop fade via `useTransform(y, ...)`.
 * - Smooth velocity-aware spring snap-back on short drag or pointer cancel.
 * - Continuous exit slide FROM exact current `y` position without pause or animation restart.
 * - Non-passive iOS Safari `touchmove` guard prevents native scroll/bounce hijack while
 *   preserving normal vertical scrolling whenever `scrollTop > 0` or dragging upward.
 */
export function useBottomSheetSwipe({
  enabled,
  onDismiss,
  scrollContainerRef,
  panelRef,
  reducedMotion = false,
}: BottomSheetSwipeOptions): BottomSheetSwipeResult {
  const y = useMotionValue(0);
  const backdropOpacity = useTransform(y, [0, 320], [1, 0.2]);

  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  const animRef = useRef<AnimationPlaybackControls | null>(null);
  const wasDismissedBySwipeRef = useRef<boolean>(false);
  const isDismissingRef = useRef<boolean>(false);

  const gestureRef = useRef<{
    pointerId: number | null;
    startX: number;
    startY: number;
    startTime: number;
    lastY: number;
    lastTime: number;
    velocityY: number;
    startedOnHandle: boolean;
    engaged: boolean;
    cancelled: boolean;
    originY: number;
  }>({
    pointerId: null,
    startX: 0,
    startY: 0,
    startTime: 0,
    lastY: 0,
    lastTime: 0,
    velocityY: 0,
    startedOnHandle: false,
    engaged: false,
    cancelled: false,
    originY: 0,
  });

  const stopAnimation = useCallback(() => {
    if (animRef.current) {
      animRef.current.stop();
      animRef.current = null;
    }
  }, []);

  const clearDragAttr = useCallback(() => {
    panelRef.current?.removeAttribute('data-sheet-dragging');
  }, [panelRef]);

  const resetImmediate = useCallback(() => {
    stopAnimation();
    gestureRef.current.pointerId = null;
    gestureRef.current.engaged = false;
    gestureRef.current.cancelled = false;
    gestureRef.current.velocityY = 0;
    isDismissingRef.current = false;
    wasDismissedBySwipeRef.current = false;
    clearDragAttr();
    y.set(0);
  }, [clearDragAttr, stopAnimation, y]);

  useEffect(() => {
    if (enabled) {
      // Fresh open: ensure clean start at y = 0
      resetImmediate();
    } else {
      stopAnimation();
      gestureRef.current.pointerId = null;
      gestureRef.current.engaged = false;
      clearDragAttr();
      if (!wasDismissedBySwipeRef.current) {
        y.set(0);
      }
    }
  }, [clearDragAttr, enabled, resetImmediate, stopAnimation, y]);

  useEffect(() => () => stopAnimation(), [stopAnimation]);

  // iOS Safari non-passive touchmove guard: prevents native rubber-band scroll from cancelling
  // an active downward sheet drag while leaving normal scrolling untouched.
  useEffect(() => {
    const el = panelRef.current;
    if (!enabled || !el) return;

    const onTouchMove = (ev: TouchEvent) => {
      const g = gestureRef.current;
      if (g.pointerId === null || g.cancelled) return;
      const touch = ev.touches[0];
      if (!touch) return;
      const dy = touch.clientY - g.startY;
      const dx = touch.clientX - g.startX;
      if (g.engaged) {
        if (ev.cancelable) ev.preventDefault();
        return;
      }
      const scrollEl = scrollContainerRef?.current ?? null;
      const atScrollTop = !scrollEl || scrollEl.scrollTop <= 1;
      if ((g.startedOnHandle || atScrollTop) && dy > 2 && Math.abs(dy) > Math.abs(dx)) {
        if (ev.cancelable) ev.preventDefault();
      }
    };

    el.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => el.removeEventListener('touchmove', onTouchMove);
  }, [enabled, panelRef, scrollContainerRef]);

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (!enabled || isDismissingRef.current) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      const target = e.target as HTMLElement | null;
      if (target && target.closest(INTERACTIVE_SELECTOR)) return;

      const startedOnHandle = Boolean(target && target.closest('[data-sheet-drag-handle="true"]'));
      const scrollEl = scrollContainerRef?.current ?? null;
      const startedInsideScroll = Boolean(scrollEl && target && scrollEl.contains(target));

      // Long-list scroll protection: when body is scrolled, let native scroll own the gesture
      if (!startedOnHandle && startedInsideScroll && scrollEl && scrollEl.scrollTop > 1) {
        return;
      }

      // Keyboard / unsaved-form protection: ignore body drags while an input/textarea is focused
      if (!startedOnHandle && hasFocusedTextInputInside(panelRef.current)) {
        return;
      }

      // Isolate nested bottom sheets (e.g. PremiumSelect inside DeadlineFormModal)
      e.stopPropagation();

      // Interrupt any in-flight snap-back spring cleanly so the finger grabs at current position
      stopAnimation();
      const currentY = y.get();
      const now = e.timeStamp || performance.now();

      gestureRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        startTime: now,
        lastY: e.clientY,
        lastTime: now,
        velocityY: 0,
        startedOnHandle,
        engaged: startedOnHandle,
        cancelled: false,
        originY: currentY,
      };

      if (startedOnHandle) {
        panelRef.current?.setAttribute('data-sheet-dragging', 'true');
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Synthetic pointer events in tests may not support capture
        }
      }
    },
    [enabled, panelRef, scrollContainerRef, stopAnimation, y]
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      const g = gestureRef.current;
      if (!enabled || isDismissingRef.current || g.pointerId !== e.pointerId || g.cancelled) return;

      const dx = e.clientX - g.startX;
      const dy = e.clientY - g.startY;

      if (!g.engaged) {
        // Horizontal gesture -> release immediately without interfering
        if (Math.abs(dx) > BODY_DRAG_DEADZONE_PX && Math.abs(dx) >= Math.abs(dy)) {
          g.cancelled = true;
          return;
        }
        // Upward drag inside scrollable body -> let native scroll handle it
        if (dy < -BODY_DRAG_DEADZONE_PX) {
          g.cancelled = true;
          return;
        }
        if (dy < BODY_DRAG_DEADZONE_PX) return;

        // Re-check scrollTop right before engaging body handover
        const scrollEl = scrollContainerRef?.current ?? null;
        if (scrollEl && scrollEl.scrollTop > 1) {
          g.cancelled = true;
          return;
        }

        g.engaged = true;
        // Re-anchor startY at engagement point so there is zero jump when body handover begins
        g.startY = e.clientY;
        g.lastY = e.clientY;
        g.lastTime = e.timeStamp || performance.now();
        panelRef.current?.setAttribute('data-sheet-dragging', 'true');
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic capture errors
        }
      }

      const now = e.timeStamp || performance.now();
      const dt = Math.max(1, now - g.lastTime);
      const instantVelocity = (e.clientY - g.lastY) / dt;
      g.velocityY = g.velocityY * 0.35 + instantVelocity * 0.65;
      g.lastY = e.clientY;
      g.lastTime = now;

      const rawDelta = g.originY + (e.clientY - g.startY);
      const nextY = computeSheetDragY(rawDelta, g.startedOnHandle);
      y.set(nextY);
    },
    [enabled, panelRef, scrollContainerRef, y]
  );

  const finishGesture = useCallback(
    (e: React.PointerEvent<HTMLElement>, wasCancelled: boolean) => {
      const g = gestureRef.current;
      if (g.pointerId !== e.pointerId) return;

      const wasEngaged = g.engaged;
      const now = e.timeStamp || performance.now();
      const totalElapsed = Math.max(1, now - g.startTime);
      const currentY = y.get();
      const avgFlickVelocity =
        totalElapsed <= 280 ? (currentY - g.originY) / totalElapsed : 0;
      const releaseVelocityMs = Math.max(g.velocityY, avgFlickVelocity);
      g.pointerId = null;
      g.engaged = false;
      g.cancelled = false;
      clearDragAttr();

      if (wasEngaged) {
        try {
          if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        } catch {
          // Ignore capture release errors
        }
      }

      if (!wasEngaged) return;

      const panelHeight = panelRef.current?.getBoundingClientRect().height ?? 0;
      const shouldClose =
        !wasCancelled && shouldDismissBottomSheet(currentY, releaseVelocityMs, panelHeight);

      if (shouldClose) {
        isDismissingRef.current = true;
        wasDismissedBySwipeRef.current = true;

        if (reducedMotion) {
          onDismissRef.current();
          return;
        }

        const targetY = Math.max(panelHeight + 48, currentY + 180, 420);
        const remaining = Math.max(1, targetY - currentY);
        const releaseVelocitySec = Math.max(1100, releaseVelocityMs * 1000);
        const duration = Math.max(0.11, Math.min(0.22, remaining / releaseVelocitySec));

        stopAnimation();
        animRef.current = animate(y, targetY, {
          type: 'tween',
          duration,
          ease: [0.22, 1, 0.36, 1],
          onComplete: () => {
            animRef.current = null;
            onDismissRef.current();
          },
        });
        return;
      }

      // Smooth velocity-aware spring snap-back to rest (y = 0)
      stopAnimation();
      if (reducedMotion) {
        y.set(0);
      } else {
        animRef.current = animate(y, 0, {
          type: 'spring',
          stiffness: 480,
          damping: 38,
          mass: 0.8,
          velocity: releaseVelocityMs * 1000,
          onComplete: () => {
            animRef.current = null;
          },
        });
      }
    },
    [clearDragAttr, panelRef, reducedMotion, stopAnimation, y]
  );

  const onPointerUp = useCallback(
    (e: React.PointerEvent<HTMLElement>) => finishGesture(e, false),
    [finishGesture]
  );

  const onPointerCancel = useCallback(
    (e: React.PointerEvent<HTMLElement>) => finishGesture(e, true),
    [finishGesture]
  );

  return {
    y,
    backdropOpacity,
    wasDismissedBySwipeRef,
    sheetHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
    },
  };
}
