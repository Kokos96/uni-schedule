import type { FestivePaletteMode } from './dynamicAmbience';

export type { FestivePaletteMode } from './dynamicAmbience';
export type SeasonalMode = 'auto' | 'christmas' | 'classic';
export type SnowfallIntensity = 'off' | 'light' | 'medium' | 'strong';
export type ActiveSeason = 'none' | 'christmas';

export interface SeasonalPreferences {
  mode: SeasonalMode;
  palette: FestivePaletteMode;
  snowfall: SnowfallIntensity;
  animatedGarlands: boolean;
  festiveAnimations: boolean;
}

export interface MonthDay {
  month: number; // 1..12
  day: number;   // 1..31
}

export interface SeasonDefinition {
  id: Exclude<ActiveSeason, 'none'>;
  start: MonthDay;
  end: MonthDay;
  labelUk: string;
}

export const DEFAULT_SEASONAL_PREFERENCES: SeasonalPreferences = {
  mode: 'auto',
  palette: 'dynamic',
  snowfall: 'medium',
  animatedGarlands: true,
  festiveAnimations: true,
};

/**
 * Centralized season registry — extensible for future seasons without rewriting app logic.
 * Christmas active window: December 1 through January 14 inclusive (local calendar time).
 */
export const SEASON_DEFINITIONS: readonly SeasonDefinition[] = [
  {
    id: 'christmas',
    start: { month: 12, day: 1 },
    end: { month: 1, day: 14 },
    labelUk: 'Різдвяно-новорічний сезон (1 грудня — 14 січня)',
  },
] as const;

const VALID_MODES = new Set<SeasonalMode>(['auto', 'christmas', 'classic']);
const VALID_PALETTES = new Set<FestivePaletteMode>(['dynamic', 'midnight', 'burgundy']);
const VALID_SNOWFALL = new Set<SnowfallIntensity>(['off', 'light', 'medium', 'strong']);

export function normalizeSeasonalPreferences(raw: unknown): SeasonalPreferences {
  if (typeof raw !== 'object' || raw === null) {
    return { ...DEFAULT_SEASONAL_PREFERENCES };
  }
  const candidate = raw as Partial<SeasonalPreferences>;
  return {
    mode:
      typeof candidate.mode === 'string' && VALID_MODES.has(candidate.mode as SeasonalMode)
        ? (candidate.mode as SeasonalMode)
        : DEFAULT_SEASONAL_PREFERENCES.mode,
    palette:
      typeof candidate.palette === 'string' &&
      VALID_PALETTES.has(candidate.palette as FestivePaletteMode)
        ? (candidate.palette as FestivePaletteMode)
        : DEFAULT_SEASONAL_PREFERENCES.palette,
    snowfall:
      typeof candidate.snowfall === 'string' &&
      VALID_SNOWFALL.has(candidate.snowfall as SnowfallIntensity)
        ? (candidate.snowfall as SnowfallIntensity)
        : DEFAULT_SEASONAL_PREFERENCES.snowfall,
    animatedGarlands:
      typeof candidate.animatedGarlands === 'boolean'
        ? candidate.animatedGarlands
        : DEFAULT_SEASONAL_PREFERENCES.animatedGarlands,
    festiveAnimations:
      typeof candidate.festiveAnimations === 'boolean'
        ? candidate.festiveAnimations
        : DEFAULT_SEASONAL_PREFERENCES.festiveAnimations,
  };
}

function toMonthDayKey(month: number, day: number): number {
  return month * 100 + day;
}

/**
 * Checks whether `localDate` falls within `[start, end]` inclusive using local calendar date.
 * Handles December-to-January year transitions accurately.
 */
export function isDateInSeasonRange(
  localDate: Date,
  start: MonthDay,
  end: MonthDay
): boolean {
  const currentKey = toMonthDayKey(localDate.getMonth() + 1, localDate.getDate());
  const startKey = toMonthDayKey(start.month, start.day);
  const endKey = toMonthDayKey(end.month, end.day);

  if (startKey <= endKey) {
    return currentKey >= startKey && currentKey <= endKey;
  }
  // Wrap-around across New Year (e.g. Dec 1 -> Jan 14)
  return currentKey >= startKey || currentKey <= endKey;
}

/**
 * Resolves the active visual season from user mode and local calendar date.
 * - 'classic' always disables seasonal presentation.
 * - 'christmas' forces Christmas even outside the automatic window.
 * - 'auto' activates automatically during configured season dates.
 */
export function resolveActiveSeason(
  mode: SeasonalMode,
  localDate: Date = new Date()
): ActiveSeason {
  if (mode === 'classic') return 'none';
  if (mode === 'christmas') return 'christmas';

  for (const season of SEASON_DEFINITIONS) {
    if (isDateInSeasonRange(localDate, season.start, season.end)) {
      return season.id;
    }
  }
  return 'none';
}

export interface EffectiveSeasonalState {
  activeSeason: ActiveSeason;
  isChristmas: boolean;
  snowfall: SnowfallIntensity;
  garlandsVisible: boolean;
  garlandsAnimated: boolean;
  animationsEnabled: boolean;
  isReducedMotionForced: boolean;
  preferences: SeasonalPreferences;
}

export function resolveEffectiveSeasonalState(
  preferences: SeasonalPreferences,
  localDate: Date,
  prefersReducedMotion: boolean
): EffectiveSeasonalState {
  const activeSeason = resolveActiveSeason(preferences.mode, localDate);
  const isChristmas = activeSeason === 'christmas';
  const animationsEnabled = isChristmas && preferences.festiveAnimations && !prefersReducedMotion;
  const continuousMotionAllowed = isChristmas && !prefersReducedMotion;
  const snowfall: SnowfallIntensity = continuousMotionAllowed ? preferences.snowfall : 'off';
  const garlandsAnimated = continuousMotionAllowed && preferences.animatedGarlands;

  return {
    activeSeason,
    isChristmas,
    snowfall,
    garlandsVisible: isChristmas,
    garlandsAnimated,
    animationsEnabled,
    isReducedMotionForced: prefersReducedMotion,
    preferences,
  };
}
