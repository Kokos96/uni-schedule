import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { resolveEffectiveSeasonalState, normalizeSeasonalPreferences } from '../../src/utils/seasonalTheme';
import { DEFAULT_SETTINGS, normalizeSettings } from '../../src/hooks/useSettings';
import { profileSignature } from '../../src/services/profileSyncQueue';

describe('v4.4.0.1 independent effect preferences', () => {
  for (const snowfall of ['off', 'medium'] as const) {
    for (const animatedGarlands of [false, true]) {
      for (const festiveAnimations of [false, true]) {
        it(`snow=${snowfall}, garlands=${animatedGarlands}, others=${festiveAnimations}`, () => {
          const prefs = { mode: 'christmas' as const, palette: 'midnight' as const, snowfall, animatedGarlands, festiveAnimations };
          const saved = JSON.stringify(prefs);
          const state = resolveEffectiveSeasonalState(prefs, new Date(2026, 11, 3), false);
          assert.equal(state.snowfall, snowfall);
          assert.equal(state.garlandsAnimated, animatedGarlands);
          assert.equal(state.animationsEnabled, festiveAnimations);
          assert.equal(state.garlandsVisible, true);
          const reduced = resolveEffectiveSeasonalState(prefs, new Date(2026, 11, 3), true);
          assert.equal(reduced.snowfall, 'off');
          assert.equal(reduced.garlandsAnimated, false);
          assert.equal(reduced.animationsEnabled, false);
          assert.equal(reduced.isChristmas, true);
          assert.equal(JSON.stringify(prefs), saved);
          assert.deepEqual(normalizeSeasonalPreferences(JSON.parse(saved)), prefs);
          const restored = resolveEffectiveSeasonalState(prefs, new Date(2026, 11, 3), false);
          assert.deepEqual(restored, state);
        });
      }
    }
  }
  it('keeps legacy boolean preferences and excludes them from profile synchronization', () => {
    const legacy = normalizeSettings({ ...DEFAULT_SETTINGS, seasonal: { mode: 'christmas', snowfall: 'strong', animatedGarlands: true, festiveAnimations: false } });
    assert.equal(legacy.seasonal.festiveAnimations, false);
    assert.equal(legacy.seasonal.snowfall, 'strong');
    assert.equal(profileSignature(legacy), profileSignature({ ...legacy, seasonal: { ...legacy.seasonal, snowfall: 'off', animatedGarlands: false, festiveAnimations: true } }));
  });
  it('Classic suppresses all seasonal effects without modifying preferences', () => {
    const prefs = normalizeSeasonalPreferences({ mode: 'classic', snowfall: 'strong', animatedGarlands: true, festiveAnimations: true });
    const state = resolveEffectiveSeasonalState(prefs, new Date(2026, 11, 3), false);
    assert.equal(state.isChristmas, false);
    assert.equal(state.snowfall, 'off');
    assert.equal(state.garlandsAnimated, false);
    assert.equal(state.animationsEnabled, false);
  });
});
