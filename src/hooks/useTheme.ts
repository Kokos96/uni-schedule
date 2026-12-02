import { useEffect, useState } from 'react';
import { ThemeMode } from '../types';

export type ResolvedTheme = 'dark' | 'light';

const DARK_THEME_COLOR = '#242522';
const LIGHT_THEME_COLOR = '#F2F0EB';
const CHRISTMAS_DARK_THEME_COLOR = '#141D33';
const CHRISTMAS_LIGHT_THEME_COLOR = '#F1F3F9';

function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return true;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function updateThemeColorMeta(
  theme: ThemeMode,
  resolvedTheme: ResolvedTheme,
  isChristmas: boolean
): void {
  if (typeof document === 'undefined') return;

  const darkColor = isChristmas ? CHRISTMAS_DARK_THEME_COLOR : DARK_THEME_COLOR;
  const lightColor = isChristmas ? CHRISTMAS_LIGHT_THEME_COLOR : LIGHT_THEME_COLOR;
  const activeColor = resolvedTheme === 'dark' ? darkColor : lightColor;
  const metaTags = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');

  if (metaTags.length === 0) {
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.content = activeColor;
    document.head.appendChild(meta);
    return;
  }

  metaTags.forEach((meta) => {
    if (theme === 'system') {
      const media = meta.getAttribute('media') ?? '';
      if (media.includes('light')) {
        meta.content = lightColor;
      } else if (media.includes('dark')) {
        meta.content = darkColor;
      } else {
        meta.content = activeColor;
      }
    } else {
      meta.content = activeColor;
    }
  });
}

export interface UseThemeResult {
  theme: ThemeMode;
  resolvedTheme: ResolvedTheme;
  isDark: boolean;
}

/**
 * Sync user theme preference ('dark' | 'light' | 'system') to documentElement
 * (`data-theme`, `.dark` class, `colorScheme`) and `<meta name="theme-color">`.
 */
export const useTheme = (
  theme: ThemeMode = 'dark',
  isChristmas: boolean = false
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

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }

    mediaQuery.addListener(handleChange);
    return () => mediaQuery.removeListener(handleChange);
  }, []);

  const resolvedTheme: ResolvedTheme =
    theme === 'system' ? (systemPrefersDark ? 'dark' : 'light') : theme;

  useEffect(() => {
    if (typeof document === 'undefined') return;

    const root = document.documentElement;
    root.setAttribute('data-theme', resolvedTheme);
    root.classList.toggle('dark', resolvedTheme === 'dark');
    root.style.colorScheme = resolvedTheme;
    // In Christmas mode, index.html (at boot) and SeasonalThemeProvider (at runtime)
    // own the exact OKLab Dynamic Ambience backgroundColor & theme-color so Burgundy/Purple
    // never flash Midnight Blue.
    if (!isChristmas) {
      root.style.backgroundColor =
        resolvedTheme === 'dark' ? DARK_THEME_COLOR : LIGHT_THEME_COLOR;
      updateThemeColorMeta(theme, resolvedTheme, false);
    }
  }, [theme, resolvedTheme, isChristmas]);

  return {
    theme,
    resolvedTheme,
    isDark: resolvedTheme === 'dark',
  };
};
