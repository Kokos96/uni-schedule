import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useAppReducedMotion } from '../lib/motion';
import {
  applyDynamicAmbienceTokens,
  clearDynamicAmbienceTokens,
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
  const [minuteTick, setMinuteTick] = useState<number>(() => Math.floor(getLocalMinutes()));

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
    return () => {
      document.removeEventListener('visibilitychange', onVisChange);
      window.removeEventListener('uni-ambience-tick', onTestTick);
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

  // Apply or completely clear seasonal root attributes & dynamic CSS variables
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (baseState.isChristmas && ambienceTokens) {
      root.setAttribute('data-season', baseState.activeSeason);
      root.setAttribute('data-season-palette', preferences.palette);
      root.setAttribute(
        'data-season-motion',
        baseState.animationsEnabled && !isDocHidden ? 'animated' : 'static'
      );
      root.setAttribute('data-garland-motion', baseState.garlandsAnimated && !isDocHidden ? 'animated' : 'static');
      applyDynamicAmbienceTokens(root, ambienceTokens, isDark);
      root.style.backgroundColor = ambienceTokens.canvas;
      document
        .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
        .forEach((meta) => {
          meta.content = ambienceTokens.canvas;
        });
    } else {
      root.removeAttribute('data-season');
      root.removeAttribute('data-season-palette');
      root.removeAttribute('data-season-motion');
      root.removeAttribute('data-garland-motion');
      clearDynamicAmbienceTokens(root);
      const classicBg = isDark ? '#242522' : '#F2F0EB';
      root.style.backgroundColor = classicBg;
      document
        .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
        .forEach((meta) => {
          meta.content = classicBg;
        });
    }
  }, [
    baseState.activeSeason,
    baseState.isChristmas,
    baseState.garlandsAnimated,
    baseState.animationsEnabled,
    preferences.palette,
    ambienceTokens,
    isDark,
    isDocHidden,
  ]);

  const contextValue = useMemo<SeasonalThemeContextValue>(
    () => ({
      ...baseState,
      ambienceTokens,
    }),
    [baseState, ambienceTokens]
  );

  return React.createElement(SeasonalContext.Provider, { value: contextValue }, children);
};
