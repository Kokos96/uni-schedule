import React, { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { useAppReducedMotion } from '../lib/motion';
import { applyDocumentTheme } from '../utils/themeDocument';
import {
  getLocalMinutes,
  resolveDynamicAmbiencePalette,
  type AmbiencePaletteTokens,
} from '../utils/dynamicAmbience';
import {
  DEFAULT_SEASONAL_PREFERENCES,
  resolveEffectiveSeasonalState,
  type EffectiveSeasonalState,
  type SeasonalPreferences,
} from '../utils/seasonalTheme';

const useDocumentLayoutEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect;

export interface SeasonalThemeContextValue extends EffectiveSeasonalState {
  ambienceTokens: AmbiencePaletteTokens | null;
}

const DEFAULT_STATE: SeasonalThemeContextValue = {
  ...resolveEffectiveSeasonalState(DEFAULT_SEASONAL_PREFERENCES, new Date(), false),
  ambienceTokens: null,
};

const SeasonalContext = createContext<SeasonalThemeContextValue>(DEFAULT_STATE);

export function useSeasonalTheme(): SeasonalThemeContextValue {
  return useContext(SeasonalContext);
}

export interface SeasonalThemeProviderProps {
  preferences: SeasonalPreferences;
  todayDate: Date;
  isDark?: boolean;
  children: React.ReactNode;
}

const DYNAMIC_REFRESH_INTERVAL_MS = 45_000;

export const SeasonalThemeProvider: React.FC<SeasonalThemeProviderProps> = ({
  preferences,
  todayDate,
  isDark = true,
  children,
}) => {
  const reducedMotion = useAppReducedMotion();
  const [isDocHidden, setIsDocHidden] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.visibilityState === 'hidden' : false
  );
  const [minuteTick, setMinuteTick] = useState<number>(() => getLocalMinutes());

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisChange = () => {
      const hidden = document.visibilityState === 'hidden';
      setIsDocHidden(hidden);
      document.documentElement.setAttribute('data-doc-hidden', hidden ? 'true' : 'false');
      if (!hidden) {
        setMinuteTick(getLocalMinutes());
      }
    };
    const onTestTick = () => {
      setMinuteTick(getLocalMinutes());
    };
    onVisChange();
    document.addEventListener('visibilitychange', onVisChange);
    window.addEventListener('uni-ambience-tick', onTestTick);
    window.addEventListener('pageshow', onVisChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisChange);
      window.removeEventListener('uni-ambience-tick', onTestTick);
      window.removeEventListener('pageshow', onVisChange);
    };
  }, []);

  const baseState = useMemo<EffectiveSeasonalState>(
    () => resolveEffectiveSeasonalState(preferences, todayDate, reducedMotion),
    [preferences, todayDate, reducedMotion]
  );

  // Lightweight 45s timer ONLY when Christmas + Dynamic palette + visible (zero timers in Classic!)
  useEffect(() => {
    if (!baseState.isChristmas || preferences.palette !== 'dynamic' || isDocHidden) {
      return;
    }
    setMinuteTick(getLocalMinutes());
    const id = window.setInterval(() => {
      setMinuteTick(getLocalMinutes());
    }, DYNAMIC_REFRESH_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [baseState.isChristmas, preferences.palette, isDocHidden]);

  const ambienceTokens = useMemo<AmbiencePaletteTokens | null>(() => {
    if (!baseState.isChristmas) return null;
    return resolveDynamicAmbiencePalette(preferences.palette, isDark, minuteTick);
  }, [baseState.isChristmas, preferences.palette, isDark, minuteTick]);

  // Layout effect avoids a frame with runtime content and stale bootstrap colors.
  useDocumentLayoutEffect(() => {
    applyDocumentTheme(isDark ? 'dark' : 'light', preferences, ambienceTokens);
    const root = document.documentElement;
    if (baseState.isChristmas) {
      root.setAttribute('data-season-motion', baseState.animationsEnabled && !isDocHidden ? 'animated' : 'static');
      root.setAttribute('data-garland-motion', baseState.garlandsAnimated && !isDocHidden ? 'animated' : 'static');
    }
  }, [baseState.isChristmas, baseState.animationsEnabled, baseState.garlandsAnimated, preferences, ambienceTokens, isDark, isDocHidden]);

  const contextValue = useMemo<SeasonalThemeContextValue>(
    () => ({
      ...baseState,
      ambienceTokens,
    }),
    [baseState, ambienceTokens]
  );

  return React.createElement(SeasonalContext.Provider, { value: contextValue }, children);
};
