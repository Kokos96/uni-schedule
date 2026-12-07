import { useCallback, useEffect, useRef, useState } from 'react';
import type React from 'react';

export interface BottomSheetSwipeOptions {
  /** Enable swipe-to-dismiss (should be false on desktop dialogs or when closed). */
  enabled: boolean;
  /** Called when swipe passes distance or velocity threshold. */
  onDismiss: () => void;
  /** Optional ref to the scrollable body inside the sheet for scroll-top handover. */
  scrollContainerRef?: React.RefObject<HTMLElement | null>;
  /** Optional ref to the sheet panel for proportional height threshold calculation. */
  panelRef?: React.RefObject<HTMLElement | null>;
  /** Respect user prefers-reduced-motion preference. */
  reducedMotion?: boolean;
}

export interface BottomSheetSwipeResult {
  /** Current live vertical drag offset in px (>= 0). */
  dragOffsetY: number;
  /** True while user is actively dragging the sheet downward. */
  isDragging: boolean;
  /** Style to apply to the draggable sheet container. */
  sheetStyle: React.CSSProperties;
  /** Style to apply to the backdrop scrim for subtle opacity feedback. */
  backdropStyle: React.CSSProperties;
  /** Pointer handlers to spread onto the sheet root element. */
  sheetHandlers: {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => void;
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => void;
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => void;
    onPointerCancel: (e: React.PointerEvent<HTMLElement>) => void;
  };
}

const INTERACTIVE_SELECTOR =
  'button, a, input, textarea, select, option, [contenteditable="true"], [role="button"], [role="switch"], [role="slider"]';

const DRAG_DEADZONE_PX = 8;
const MIN_DISMISS_DISTANCE_PX = 100;
const MAX_DISMISS_DISTANCE_PX = 140;
const VELOCITY_DISMISS_MIN_OFFSET_PX = 36;
const VELOCITY_DISMISS_PX_PER_MS = 0.55;

/** Pure helper for deterministic unit testing of dismiss threshold logic. */
export function shouldDismissBottomSheet(
  offsetY: number,
  velocityPxPerMs: number,
  panelHeightPx: number
): boolean {
  if (offsetY <= 0) return false;
  const proportionalThreshold =
    panelHeightPx > 0
      ? Math.max(MIN_DISMISS_DISTANCE_PX, Math.min(MAX_DISMISS_DISTANCE_PX, panelHeightPx * 0.26))
      : MIN_DISMISS_DISTANCE_PX;
  if (offsetY >= proportionalThreshold) return true;
  if (offsetY >= VELOCITY_DISMISS_MIN_OFFSET_PX && velocityPxPerMs >= VELOCITY_DISMISS_PX_PER_MS) {
    return true;
  }
  return false;
}

/**
 * Reusable native-like swipe-to-dismiss hook for mobile bottom sheets.
 *
 * - Smooth 1:1 downward finger tracking from drag handle, header, or top-of-scroll body.
 * - Never conflicts with vertical scrolling inside long lists (requires scrollTop <= 0).
 * - Cancels cleanly on horizontal gestures, upward drags, button/input taps, or pointer cancel.
 * - Never activates when `enabled` is false (e.g. desktop dialogs).
 */
export function useBottomSheetSwipe({
  enabled,
  onDismiss,
  scrollContainerRef,
  panelRef,
  reducedMotion = false,
}: BottomSheetSwipeOptions): BottomSheetSwipeResult {
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  const gestureRef = useRef<{
    pointerId: number | null;
    startX: number;
    startY: number;
    lastY: number;
    lastTime: number;
    velocityY: number;
    startedOnHandle: boolean;
    engaged: boolean;
    cancelled: boolean;
    offsetY: number;
  }>({
    pointerId: null,
    startX: 0,
    startY: 0,
    lastY: 0,
    lastTime: 0,
    velocityY: 0,
    startedOnHandle: false,
    engaged: false,
    cancelled: false,
    offsetY: 0,
  });

  const resetGesture = useCallback(() => {
    gestureRef.current.pointerId = null;
    gestureRef.current.engaged = false;
    gestureRef.current.cancelled = false;
    gestureRef.current.offsetY = 0;
    gestureRef.current.velocityY = 0;
    setIsDragging(false);
    setDragOffsetY(0);
  }, []);

  useEffect(() => {
    if (!enabled) {
      resetGesture();
    }
  }, [enabled, resetGesture]);

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (!enabled) return;
      // Ignore non-primary mouse buttons (allow touch/pen/primary mouse)
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      const target = e.target as HTMLElement | null;
      // Never hijack taps on interactive controls (buttons, inputs, links, selects)
      if (target && target.closest(INTERACTIVE_SELECTOR)) return;

      const startedOnHandle = Boolean(target && target.closest('[data-sheet-drag-handle="true"]'));
      const scrollEl = scrollContainerRef?.current ?? null;
      const startedInsideScroll = Boolean(scrollEl && target && scrollEl.contains(target));

      // If starting inside scrollable content that is already scrolled down, let native scroll own it
      if (!startedOnHandle && startedInsideScroll && scrollEl && scrollEl.scrollTop > 1) {
        return;
      }

      // Keyboard / unsaved-form protection: while a text input/textarea inside this sheet is focused,
      // do not hijack body drags (user can still explicitly dismiss via handle, close button, or Escape).
      if (!startedOnHandle && typeof document !== 'undefined') {
        const active = document.activeElement as HTMLElement | null;
        if (
          active &&
          panelRef?.current?.contains(active) &&
          (active.tagName === 'TEXTAREA' ||
            active.isContentEditable ||
            (active.tagName === 'INPUT' &&
              !['checkbox', 'radio', 'button', 'submit', 'file'].includes(
                (active as HTMLInputElement).type?.toLowerCase() ?? ''
              )))
        ) {
          return;
        }
      }

      // Isolate nested bottom sheets (e.g. PremiumSelect inside DeadlineFormModal)
      e.stopPropagation();

      const now = e.timeStamp || performance.now();
      gestureRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        lastY: e.clientY,
        lastTime: now,
        velocityY: 0,
        startedOnHandle,
        engaged: false,
        cancelled: false,
        offsetY: 0,
      };
    },
    [enabled, scrollContainerRef]
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      const g = gestureRef.current;
      if (!enabled || g.pointerId !== e.pointerId || g.cancelled) return;

      const dx = e.clientX - g.startX;
      const dy = e.clientY - g.startY;

      if (!g.engaged) {
        // Horizontal gesture -> release immediately without interfering
        if (Math.abs(dx) > DRAG_DEADZONE_PX && Math.abs(dx) >= Math.abs(dy)) {
          g.cancelled = true;
          return;
        }
        // Upward drag -> release for normal scrolling
        if (dy < -DRAG_DEADZONE_PX) {
          g.cancelled = true;
          return;
        }
        // Downward threshold check
        if (dy < DRAG_DEADZONE_PX) return;

        // Re-check scrollTop right before engaging handover from scrollable body
        const scrollEl = scrollContainerRef?.current ?? null;
        if (!g.startedOnHandle && scrollEl && scrollEl.scrollTop > 1) {
          g.cancelled = true;
          return;
        }

        g.engaged = true;
        setIsDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Synthetic pointer events in tests may not support capture
        }
      }

      const now = e.timeStamp || performance.now();
      const dt = Math.max(1, now - g.lastTime);
      const instantVelocity = (e.clientY - g.lastY) / dt;
      g.velocityY = g.velocityY * 0.4 + instantVelocity * 0.6;
      g.lastY = e.clientY;
      g.lastTime = now;

      const nextOffset = Math.max(0, dy - DRAG_DEADZONE_PX);
      g.offsetY = nextOffset;
      setDragOffsetY(nextOffset);
    },
    [enabled, scrollContainerRef]
  );

  const finishGesture = useCallback(
    (e: React.PointerEvent<HTMLElement>, wasCancelled: boolean) => {
      const g = gestureRef.current;
      if (g.pointerId !== e.pointerId) return;

      if (g.engaged) {
        try {
          if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        } catch {
          // Ignore capture release errors
        }
      }

      const panelHeight = panelRef?.current?.getBoundingClientRect().height ?? 0;
      const shouldClose =
        !wasCancelled &&
        g.engaged &&
        shouldDismissBottomSheet(g.offsetY, g.velocityY, panelHeight);

      resetGesture();

      if (shouldClose) {
        onDismissRef.current();
      }
    },
    [panelRef, resetGesture]
  );

  const onPointerUp = useCallback(
    (e: React.PointerEvent<HTMLElement>) => finishGesture(e, false),
    [finishGesture]
  );

  const onPointerCancel = useCallback(
    (e: React.PointerEvent<HTMLElement>) => finishGesture(e, true),
    [finishGesture]
  );

  const sheetStyle: React.CSSProperties =
    enabled && (isDragging || dragOffsetY > 0)
      ? {
          transform: `translate3d(0, ${Math.round(dragOffsetY)}px, 0)`,
          transition: isDragging
            ? 'none'
            : reducedMotion
              ? 'none'
              : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
          willChange: 'transform',
        }
      : {};

  const backdropFade = enabled && dragOffsetY > 0 ? Math.max(0.45, 1 - dragOffsetY / 360) : 1;
  const backdropStyle: React.CSSProperties =
    enabled && dragOffsetY > 0
      ? {
          opacity: backdropFade,
          transition: isDragging ? 'none' : 'opacity 200ms ease-out',
        }
      : {};

  return {
    dragOffsetY,
    isDragging,
    sheetStyle,
    backdropStyle,
    sheetHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
    },
  };
}
