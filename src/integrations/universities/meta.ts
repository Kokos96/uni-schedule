/**
 * Lightweight university metadata helpers that avoid pulling the full LNU HTML parser
 * and adapter stack into the initial application startup bundle.
 */

const LIVE_UNIVERSITY_IDS = new Set<string>(['lnu']);

export function isLiveUniversityId(universityId: string): boolean {
  return LIVE_UNIVERSITY_IDS.has(universityId);
}
