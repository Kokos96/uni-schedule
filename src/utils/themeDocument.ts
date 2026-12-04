import { applyDynamicAmbienceTokens, clearDynamicAmbienceTokens, getLocalMinutes, resolveDynamicAmbiencePalette, type AmbiencePaletteTokens } from './dynamicAmbience';
import { normalizeSeasonalPreferences, resolveActiveSeason, type SeasonalPreferences } from './seasonalTheme';

export type DocumentTheme = 'dark' | 'light';
export const CLASSIC_CANVAS = { dark: '#242522', light: '#F2F0EB' } as const;

export function resolvePersistedDocumentTheme(raw: unknown, systemDark: boolean, now = new Date()) {
  const saved = raw && typeof raw === 'object' ? raw as { theme?: unknown; seasonal?: unknown } : {};
  const theme: DocumentTheme = saved.theme === 'system' ? (systemDark ? 'dark' : 'light') : saved.theme === 'light' ? 'light' : 'dark';
  const preferences = normalizeSeasonalPreferences(saved.seasonal);
  const tokens = resolveActiveSeason(preferences.mode, now) === 'christmas'
    ? resolveDynamicAmbiencePalette(preferences.palette, theme === 'dark', getLocalMinutes(now)) : null;
  const themePreference = saved.theme === 'system' || saved.theme === 'light' ? saved.theme : 'dark';
  return { theme, themePreference, preferences, tokens };
}

/** One synchronous commit for the browser-owned background and matching metadata.
 * Native Home Screen chrome can cache its own color; this does not claim to control it.
 */
export function applyDocumentTheme(theme: DocumentTheme, preferences: SeasonalPreferences, tokens: AmbiencePaletteTokens | null): void {
  const root = document.documentElement;
  const canvas = tokens?.canvas ?? CLASSIC_CANVAS[theme];
  const previous = root.getAttribute('data-theme-applied');
  root.setAttribute('data-theme', theme);
  root.setAttribute('data-season-mode', preferences.mode);
  root.setAttribute('data-resolved-palette', tokens?.phaseLabelUk ?? 'classic');
  root.classList.toggle('dark', theme === 'dark');
  root.style.colorScheme = theme;
  if (tokens) {
    root.setAttribute('data-season', 'christmas');
    root.setAttribute('data-season-palette', preferences.palette);
    applyDynamicAmbienceTokens(root, tokens, theme === 'dark');
  } else {
    root.removeAttribute('data-season');
    root.removeAttribute('data-season-palette');
    root.removeAttribute('data-season-motion');
    root.removeAttribute('data-garland-motion');
    clearDynamicAmbienceTokens(root);
  }
  // Keep Classic and seasonal palettes synchronized across html, body, and a single
  // non-media theme-color meta tag (matching proven iOS standalone A/B/C fallback sync).
  root.style.setProperty('--bg-canvas', canvas);
  root.style.backgroundColor = canvas;
  if (document.body) {
    document.body.style.backgroundColor = canvas;
  }
  const metas = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');
  if (!metas.length) {
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.content = canvas;
    document.head.appendChild(meta);
  } else {
    metas.forEach(meta => {
      if (typeof meta.removeAttribute === 'function' && meta.hasAttribute?.('media')) {
        meta.removeAttribute('media');
      }
      if (meta.content !== canvas) meta.content = canvas;
    });
  }
  const applied = `${theme}:${preferences.mode}:${tokens ? preferences.palette : 'classic'}:${canvas}:${tokens?.phaseLabelUk ?? ''}`;
  root.setAttribute('data-theme-applied', applied);
  if (previous !== applied) notifyDocumentThemeApplied();
}

/** Diagnostics-only observers may subscribe; no storage reads or network delivery. */
export function notifyDocumentThemeApplied(): void {
  const root = document.documentElement;
  window.dispatchEvent(new CustomEvent('uni-theme-applied', { detail: {
    themePreference: root.getAttribute('data-theme-preference'),
    seasonalMode: root.getAttribute('data-season-mode'),
    theme: root.getAttribute('data-theme'),
    palette: root.getAttribute('data-season-palette') ?? 'classic',
    resolvedPalette: root.getAttribute('data-resolved-palette'),
    canvas: root.style.getPropertyValue('--bg-canvas'),
  } }));
}
