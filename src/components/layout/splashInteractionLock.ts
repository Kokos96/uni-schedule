/** A cold-start-only lock. Every style/listener is restored by the returned cleanup. */
export function lockSplashScrolling(doc: Document, win: Window): () => void {
  const root = doc.documentElement;
  const body = doc.body;
  const saved = [root, body].map(element => ({
    element,
    overflow: element.style.getPropertyValue('overflow'),
    priority: element.style.getPropertyPriority('overflow'),
  }));
  const gutter = root.style.getPropertyValue('scrollbar-gutter');
  const gutterPriority = root.style.getPropertyPriority('scrollbar-gutter');
  // Preserve a classic scrollbar's occupied width while hiding its track; overlay scrollbars reserve none.
  if (win.innerWidth > root.clientWidth) root.style.setProperty('scrollbar-gutter', 'stable');
  for (const { element } of saved) element.style.setProperty('overflow', 'hidden');
  const stopScroll = (event: Event) => event.preventDefault();
  const stopKeys = (event: KeyboardEvent) => {
    if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(event.key)) event.preventDefault();
  };
  win.addEventListener('wheel', stopScroll, { passive: false });
  win.addEventListener('touchmove', stopScroll, { passive: false });
  win.addEventListener('keydown', stopKeys);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    for (const { element, overflow, priority } of saved) {
      if (overflow) element.style.setProperty('overflow', overflow, priority);
      else element.style.removeProperty('overflow');
    }
    if (gutter) root.style.setProperty('scrollbar-gutter', gutter, gutterPriority);
    else root.style.removeProperty('scrollbar-gutter');
    win.removeEventListener('wheel', stopScroll);
    win.removeEventListener('touchmove', stopScroll);
    win.removeEventListener('keydown', stopKeys);
  };
}
