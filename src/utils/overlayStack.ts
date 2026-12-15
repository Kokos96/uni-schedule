/**
 * Lightweight LIFO overlay stack so nested overlays (e.g. PremiumSelect inside ModalDrawer)
 * route Escape strictly to the top-most overlay and global shortcuts (ArrowLeft/ArrowRight)
 * never fire behind an open modal (V5-036, V5-038).
 */
const stack: string[] = [];

export function pushOverlay(id: string): void {
  const existingIdx = stack.indexOf(id);
  if (existingIdx !== -1) {
    stack.splice(existingIdx, 1);
  }
  stack.push(id);
}

export function popOverlay(id: string): void {
  const idx = stack.indexOf(id);
  if (idx !== -1) {
    stack.splice(idx, 1);
  }
}

export function isTopOverlay(id: string): boolean {
  return stack.length > 0 && stack[stack.length - 1] === id;
}

export function hasOpenOverlay(): boolean {
  return stack.length > 0;
}

export function clearOverlayStackForTests(): void {
  stack.length = 0;
}
