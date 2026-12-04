import { applyDocumentTheme, resolvePersistedDocumentTheme } from './utils/themeDocument';

// Compiled inline by Vite: runs in the head, before styles/body/React, also offline.
let saved: unknown = null;
try { saved = JSON.parse(localStorage.getItem('uni_schedule_settings_v2') ?? 'null'); } catch { /* Storage can be unavailable; use normal defaults. */ }
const initial = resolvePersistedDocumentTheme(saved, window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true);
document.documentElement.setAttribute('data-theme-preference', initial.themePreference);
applyDocumentTheme(initial.theme, initial.preferences, initial.tokens);
