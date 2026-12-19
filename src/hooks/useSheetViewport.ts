import { useLayoutEffect, useRef } from 'react';

/** Follow the visible window when a keyboard resizes or pans it independently
 * of the layout viewport. Leave pinch zoom and the swipe transform alone. */
export function useSheetViewport(open: boolean) {
  const frame = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = frame.current;
    const viewport = window.visualViewport;
    if (!open || !node || !viewport) return;

    let pending = 0;
    const sync = () => {
      pending = 0;
      const { height, offsetTop, scale } = viewport;
      if (scale > 1.05 || height <= 0) return;
      const top = Math.max(0, offsetTop);
      // Reserve space for at least one option on short landscape viewports.
      node.toggleAttribute('data-sheet-compact', height < 260);
      node.style.top = top + 'px';
      node.style.height = height + 'px';
      node.style.setProperty('--sheet-room',
        `calc(${height}px - max(0px, env(safe-area-inset-top, 0px) - ${top}px))`);
    };
    const schedule = () => {
      if (!pending) pending = requestAnimationFrame(sync);
    };
    sync();
    viewport.addEventListener('resize', schedule);
    viewport.addEventListener('scroll', schedule);
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(pending);
      viewport.removeEventListener('resize', schedule);
      viewport.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [open]);
  return frame;
}
