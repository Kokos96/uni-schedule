export const VIEWPORT_DIAGNOSTIC_KEY = 'uni_schedule_viewport_diagnostics_v1';

/** No diagnostics, observers or timers unless the owner explicitly opts in. */
export function wantsViewportDiagnostics(): boolean {
  if (typeof window === 'undefined') return false;
  if (new URLSearchParams(window.location.search).get('viewport-diagnostics') === '1') return true;
  try { return localStorage.getItem(VIEWPORT_DIAGNOSTIC_KEY) === '1'; }
  catch { return false; }
}
