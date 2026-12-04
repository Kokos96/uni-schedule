export interface ViewportRectLike {
  width: number;
  height: number;
}

export interface ViewportMeasurementsInput {
  elementRect?: ViewportRectLike | null;
  innerWidth?: number;
  innerHeight?: number;
  visualWidth?: number | null;
  visualHeight?: number | null;
}

export interface FullViewportSize {
  width: number;
  height: number;
}

function positiveFinite(value: number | null | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

/**
 * Resolves full-viewport dimensions for decorative edge-to-edge layers (snowfall canvas,
 * splash aperture). Intentionally prefers layout innerHeight / visualViewport.height / CSS bounds
 * over documentElement.clientHeight, which on iOS standalone black-translucent can remain
 * inset while innerHeight and visualViewport expand to full screen height.
 */
export function resolveFullViewportSize(input: ViewportMeasurementsInput): FullViewportSize {
  const width = Math.max(
    1,
    positiveFinite(input.elementRect?.width),
    positiveFinite(input.innerWidth),
    positiveFinite(input.visualWidth)
  );
  const height = Math.max(
    1,
    positiveFinite(input.elementRect?.height),
    positiveFinite(input.innerHeight),
    positiveFinite(input.visualHeight)
  );
  return { width, height };
}

export function measureWindowFullViewport(element?: Element | null): FullViewportSize {
  const rect = element ? element.getBoundingClientRect() : null;
  const vv = typeof window !== 'undefined' ? window.visualViewport : null;
  return resolveFullViewportSize({
    elementRect: rect ? { width: rect.width, height: rect.height } : null,
    innerWidth: typeof window !== 'undefined' ? window.innerWidth : 0,
    innerHeight: typeof window !== 'undefined' ? window.innerHeight : 0,
    visualWidth: vv?.width ?? null,
    visualHeight: vv?.height ?? null,
  });
}

export function hasViewportSizeChanged(
  prev: FullViewportSize | null,
  next: FullViewportSize,
  epsilon = 0.5
): boolean {
  if (!prev) return true;
  return Math.abs(prev.width - next.width) >= epsilon || Math.abs(prev.height - next.height) >= epsilon;
}
