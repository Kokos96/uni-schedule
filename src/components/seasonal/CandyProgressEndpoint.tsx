import { useSeasonalTheme } from '../../hooks/useSeasonalTheme';

export function CandyProgressEndpoint({ value }: { value: number }) {
  const { isChristmas } = useSeasonalTheme();
  if (!isChristmas) return null;
  const progress = Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;
  return <span aria-hidden="true" data-testid="festive-progress-candy"
    className="festive-progress-candy pointer-events-none absolute top-1/2"
    style={{ left: `clamp(6px, ${progress}%, calc(100% - 6px))` }} />;
}
