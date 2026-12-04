import { useEffect, useLayoutEffect, useState } from 'react';
import { ThemeMode } from '../types';
import { notifyDocumentThemeApplied } from '../utils/themeDocument';

const useDocumentLayoutEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect;

export type ResolvedTheme = 'dark' | 'light';

function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return true;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export interface UseThemeResult {
  theme: ThemeMode;
  resolvedTheme: ResolvedTheme;
  isDark: boolean;
}

/**
 * Resolve the user preference; SeasonalThemeProvider commits the complete palette atomically.
 */
export const useTheme = (
  theme: ThemeMode = 'dark',
  _isChristmas: boolean = false
): UseThemeResult => {
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(getSystemPrefersDark);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemPrefersDark(mediaQuery.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      setSystemPrefersDark(event.matches);
    };

    const refresh = () => setSystemPrefersDark(mediaQuery.matches);
    const onVisible = () => { if (document.visibilityState !== 'hidden') refresh(); };
    window.addEventListener('pageshow', refresh);
    document.addEventListener('visibilitychange', onVisible);
    const cleanupResume = () => {
      window.removeEventListener('pageshow', refresh);
      document.removeEventListener('visibilitychange', onVisible);
    };

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
      return () => { mediaQuery.removeEventListener('change', handleChange); cleanupResume(); };
    }

    mediaQuery.addListener(handleChange);
    return () => { mediaQuery.removeListener(handleChange); cleanupResume(); };
  }, []);

  const resolvedTheme: ResolvedTheme =
    theme === 'system' ? (systemPrefersDark ? 'dark' : 'light') : theme;

  useDocumentLayoutEffect(() => {
    const root = document.documentElement;
    if (root.getAttribute('data-theme-preference') !== theme) {
      root.setAttribute('data-theme-preference', theme);
      notifyDocumentThemeApplied();
    }
  }, [theme]);

  return {
    theme,
    resolvedTheme,
    isDark: resolvedTheme === 'dark',
  };
};
