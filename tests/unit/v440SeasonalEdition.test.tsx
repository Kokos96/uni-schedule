import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SeasonalThemeProvider } from '../../src/hooks/useSeasonalTheme';
import { DEFAULT_SETTINGS, normalizeSettings } from '../../src/hooks/useSettings';
import { SeasonalSettingsSection } from '../../src/components/settings/SeasonalSettingsSection';
import { ChristmasGarland } from '../../src/components/seasonal/ChristmasGarland';
import { SnowCap } from '../../src/components/seasonal/SnowCap';
import {
  DEFAULT_SEASONAL_PREFERENCES,
  isDateInSeasonRange,
  normalizeSeasonalPreferences,
  resolveActiveSeason,
  resolveEffectiveSeasonalState,
} from '../../src/utils/seasonalTheme';
import {
  interpolateHexOklab,
  resolveDynamicAmbiencePalette,
} from '../../src/utils/dynamicAmbience';

function localDate(year: number, month1: number, day: number, hour = 12): Date {
  return new Date(year, month1 - 1, day, hour, 0, 0);
}

describe('v4.4.0 Christmas Signature Edition — Seasonal Theme Engine & UI', () => {
  it('activates automatically from Dec 1 through Jan 14 inclusive using local calendar date and restores Classic on Jan 15', () => {
    const start = { month: 12, day: 1 };
    const end = { month: 1, day: 14 };

    assert.equal(isDateInSeasonRange(localDate(2026, 11, 30, 23), start, end), false);
    assert.equal(isDateInSeasonRange(localDate(2026, 12, 1, 0), start, end), true);
    assert.equal(isDateInSeasonRange(localDate(2026, 12, 25, 10), start, end), true);
    assert.equal(isDateInSeasonRange(localDate(2026, 12, 31, 23), start, end), true);
    assert.equal(isDateInSeasonRange(localDate(2027, 1, 1, 0), start, end), true);
    assert.equal(isDateInSeasonRange(localDate(2027, 1, 14, 23), start, end), true);
    assert.equal(isDateInSeasonRange(localDate(2027, 1, 15, 0), start, end), false);

    assert.equal(resolveActiveSeason('auto', localDate(2026, 11, 30)), 'none');
    assert.equal(resolveActiveSeason('auto', localDate(2026, 12, 1)), 'christmas');
    assert.equal(resolveActiveSeason('auto', localDate(2027, 1, 14)), 'christmas');
    assert.equal(resolveActiveSeason('auto', localDate(2027, 1, 15)), 'none');
  });

  it('respects manual Christmas and Classic overrides without touching Light/Dark theme setting', () => {
    // Manual christmas works outside automatic season (e.g. July)
    assert.equal(resolveActiveSeason('christmas', localDate(2026, 7, 15)), 'christmas');
    // Manual classic always overrides automatic season (e.g. Dec 25)
    assert.equal(resolveActiveSeason('classic', localDate(2026, 12, 25)), 'none');

    // Settings normalization preserves Light/Dark theme alongside seasonal prefs
    const lightChristmas = normalizeSettings({
      ...DEFAULT_SETTINGS,
      theme: 'light',
      seasonal: { mode: 'christmas', palette: 'burgundy', snowfall: 'strong', animatedGarlands: true, festiveAnimations: true },
    });
    assert.equal(lightChristmas.theme, 'light');
    assert.equal(lightChristmas.seasonal.mode, 'christmas');
    assert.equal(lightChristmas.seasonal.palette, 'burgundy');
    assert.equal(lightChristmas.seasonal.snowfall, 'strong');

    // Legacy settings without `seasonal` migrate cleanly to defaults
    const legacy = normalizeSettings({ subgroup: 2, department: 'oit', electiveCourse: 'space', theme: 'dark' });
    assert.deepEqual(legacy.seasonal, DEFAULT_SEASONAL_PREFERENCES);
    assert.equal(legacy.theme, 'dark');

    // Malformed seasonal values fall back safely
    const malformed = normalizeSeasonalPreferences({ mode: 'invalid', snowfall: 'blizzard', animatedGarlands: 'yes' });
    assert.deepEqual(malformed, DEFAULT_SEASONAL_PREFERENCES);
  });

  it('enforces Reduced Motion while independently controlling other festive motion', () => {
    const prefs = {
      mode: 'christmas' as const,
      palette: 'dynamic' as const,
      snowfall: 'strong' as const,
      animatedGarlands: true,
      festiveAnimations: true,
    };

    const animatedState = resolveEffectiveSeasonalState(prefs, localDate(2026, 12, 20), false);
    assert.equal(animatedState.isChristmas, true);
    assert.equal(animatedState.snowfall, 'strong');
    assert.equal(animatedState.garlandsVisible, true);
    assert.equal(animatedState.garlandsAnimated, true);

    // Reduced Motion overrides animated snow & garlands, keeping static Christmas appearance
    const reducedState = resolveEffectiveSeasonalState(prefs, localDate(2026, 12, 20), true);
    assert.equal(reducedState.isChristmas, true);
    assert.equal(reducedState.snowfall, 'off');
    assert.equal(reducedState.garlandsVisible, true);
    assert.equal(reducedState.garlandsAnimated, false);

    // Hotfix: other festive motion is independent from stored snow and garland controls.
    const staticUserState = resolveEffectiveSeasonalState(
      { ...prefs, festiveAnimations: false },
      localDate(2026, 12, 20),
      false
    );
    assert.equal(staticUserState.isChristmas, true);
    assert.equal(staticUserState.snowfall, 'strong');
    assert.equal(staticUserState.garlandsVisible, true);
    assert.equal(staticUserState.garlandsAnimated, true);
    assert.equal(staticUserState.animationsEnabled, false);

    // Disabling only animatedGarlands keeps snowfall running
    const staticGarlandsOnly = resolveEffectiveSeasonalState(
      { ...prefs, animatedGarlands: false },
      localDate(2026, 12, 20),
      false
    );
    assert.equal(staticGarlandsOnly.snowfall, 'strong');
    assert.equal(staticGarlandsOnly.garlandsAnimated, false);
    assert.equal(staticGarlandsOnly.garlandsVisible, true);
  });

  it('renders accessible non-interactive garland and snow-cap primitives and complete SeasonalSettingsSection', () => {
    const garlandHtml = renderToStaticMarkup(createElement(ChristmasGarland, { variant: 'header', animated: true }));
    assert.match(garlandHtml, /aria-hidden="true"/);
    assert.match(garlandHtml, /pointer-events-none/);
    assert.match(garlandHtml, /xmas-bulb-/);

    const snowCapHtml = renderToStaticMarkup(createElement(SnowCap, { variant: 'full' }));
    assert.match(snowCapHtml, /aria-hidden="true"/);
    assert.match(snowCapHtml, /pointer-events-none/);

    const resolved = normalizeSettings({
      ...DEFAULT_SETTINGS,
      seasonal: { mode: 'christmas', palette: 'dynamic', snowfall: 'medium', animatedGarlands: true, festiveAnimations: true },
    });
    const settingsHtml = renderToStaticMarkup(
      createElement(
        SeasonalThemeProvider,
        { preferences: resolved.seasonal, todayDate: localDate(2026, 12, 20), isDark: true, children: null },
        createElement(SeasonalSettingsSection, { resolved, onUpdate: () => {} })
      )
    );
    assert.match(settingsHtml, /Святкове оформлення/);
    assert.match(settingsHtml, /Святкова палітра/);
    assert.match(settingsHtml, /Динамічна/);
    assert.match(settingsHtml, /Магічна ніч/);
    assert.match(settingsHtml, /Різдвяний вечір/);
    assert.match(settingsHtml, /Повернути класичний дизайн/);
    assert.match(settingsHtml, /Автоматично/);
    assert.match(settingsHtml, /Класичне оформлення/);
    assert.match(settingsHtml, /Вимкнено/);
    assert.match(settingsHtml, /Легкий/);
    assert.match(settingsHtml, /Середній/);
    assert.match(settingsHtml, /Сильний/);
    assert.match(settingsHtml, /Анімовані гірлянди/);
    assert.match(settingsHtml, /Інші святкові анімації/);
  });

  it('interpolates Dynamic Christmas Ambience smoothly across 24h in OKLab with continuous midnight wrap-around', () => {
    // 00:00 and 24:00 (1440m) match seamlessly (zero midnight jump)
    const at0 = resolveDynamicAmbiencePalette('dynamic', true, 0);
    const at24 = resolveDynamicAmbiencePalette('dynamic', true, 1440);
    assert.equal(at0.canvas, '#141D33');
    assert.equal(at24.canvas, at0.canvas);

    // Anchors & intermediate times produce distinct, valid hex colors
    const at1000 = resolveDynamicAmbiencePalette('dynamic', true, 10 * 60);
    const at1530 = resolveDynamicAmbiencePalette('dynamic', true, 15 * 60 + 30);
    const at1700 = resolveDynamicAmbiencePalette('dynamic', true, 17 * 60);
    const at1830 = resolveDynamicAmbiencePalette('dynamic', true, 18 * 60 + 30);
    const at2000 = resolveDynamicAmbiencePalette('dynamic', true, 20 * 60);
    const at2300 = resolveDynamicAmbiencePalette('dynamic', true, 23 * 60);

    assert.equal(at1000.canvas, '#192840');
    assert.equal(at1700.canvas, '#29233F');
    assert.equal(at2000.canvas, '#321B2A');
    assert.notEqual(at1530.canvas, at1000.canvas);
    assert.notEqual(at1530.canvas, at1700.canvas);
    assert.notEqual(at1830.canvas, at1700.canvas);
    assert.notEqual(at1830.canvas, at2000.canvas);
    assert.match(at2300.canvas, /^#[0-9a-f]{6}$/i);

    // Light theme dynamic cycle also interpolates smoothly
    const lightMorning = resolveDynamicAmbiencePalette('dynamic', false, 6 * 60);
    const lightEvening = resolveDynamicAmbiencePalette('dynamic', false, 20 * 60);
    assert.equal(lightMorning.canvas, '#F1F3F9');
    assert.equal(lightEvening.canvas, '#F5EBED');

    // Fixed palettes override time of day
    assert.equal(resolveDynamicAmbiencePalette('midnight', true, 20 * 60).canvas, '#141D33');
    assert.equal(resolveDynamicAmbiencePalette('burgundy', true, 10 * 60).canvas, '#321B2A');
    assert.equal(resolveDynamicAmbiencePalette('burgundy', false, 10 * 60).canvas, '#F5EBED');

    // OKLab endpoints return exact inputs
    assert.equal(interpolateHexOklab('#141D33', '#321B2A', 0), '#141D33');
    assert.equal(interpolateHexOklab('#141D33', '#321B2A', 1), '#321B2A');
  });

  it('preserves PWA identity and SW v46 while excluding unused icons from precache', () => {
    const root = process.cwd();
    const manifest = JSON.parse(fs.readFileSync(path.join(root, 'public/manifest.json'), 'utf8'));
    assert.equal(manifest.id, '/');
    assert.equal(manifest.start_url, '/');
    assert.equal(manifest.scope, '/');

    const sw = fs.readFileSync(path.join(root, 'public/sw.js'), 'utf8');
    assert.match(sw, /CACHE_VERSION = 'v46'/);
    assert.doesNotMatch(sw, /christmas-icon-192\.png/);

    for (const icon of [
      'public/icons/icon-192.png',
    ]) {
      assert.ok(fs.existsSync(path.join(root, icon)), `Missing icon: ${icon}`);
    }
  });
});
