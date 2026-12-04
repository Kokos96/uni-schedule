import { useLayoutEffect, useRef } from 'react';

/** New documents always start on Schedule, including an uncached back/forward load.
 * A real BFCache restore retains this document and does not execute main again;
 * pagehide below releases native restoration for that retained document.
 */
export function prepareInitialScroll(): void {
  history.scrollRestoration = 'manual';
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  // Preserve native back/forward and BFCache restoration when leaving this document.
  window.addEventListener('pagehide', () => { history.scrollRestoration = 'auto'; }, { once: true });
}

export function useRouteScroll(route: string): void {
  const previous = useRef(route);
  useLayoutEffect(() => {
    if (previous.current === route) return;
    previous.current = route;
    // Run after the route DOM commits, outside React's state updater. No reset on
    // Day/Week changes, renders, background resume or BFCache pageshow.
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [route]);
}
