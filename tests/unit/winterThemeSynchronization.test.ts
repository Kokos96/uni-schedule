import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { buildSync } from 'esbuild';
import { resolveDynamicAmbiencePalette } from '../../src/utils/dynamicAmbience';
import { resolvePersistedDocumentTheme } from '../../src/utils/themeDocument';

// Execute the actual pre-React inline bundle, not a second copy of its algorithm.
const source = buildSync({ entryPoints: ['src/themeBootstrap.ts'], bundle: true, write: false, format: 'iife', target: 'es2020' }).outputFiles[0]!.text;
function bootstrap(saved: unknown, date: Date, systemDark = true, brokenStorage = false) {
  const attributes = new Map<string, string>();
  const properties = new Map<string, string>();
  const classes = new Set<string>();
  const events: { type: string; detail: unknown }[] = [];
  const metas = [{ content: '#242522' }, { content: '#F2F0EB' }];
  const root = {
    style: { backgroundColor: '', colorScheme: '', setProperty: (k: string, v: string) => properties.set(k, v), removeProperty: (k: string) => properties.delete(k), getPropertyValue: (k: string) => properties.get(k) ?? '' },
    setAttribute: (k: string, v: string) => attributes.set(k, v),
    getAttribute: (k: string) => attributes.get(k) ?? null,
    removeAttribute: (k: string) => attributes.delete(k),
    classList: { toggle: (k: string, active: boolean) => active ? classes.add(k) : classes.delete(k) },
  };
  class Clock extends Date { constructor() { super(date.getTime()); } }
  const context = vm.createContext({
    Date: Clock,
    document: { documentElement: root, querySelectorAll: () => metas },
    window: { matchMedia: () => ({ matches: systemDark }), dispatchEvent: (event: typeof events[number]) => events.push(event) },
    localStorage: { getItem: () => { if (brokenStorage) throw Error('denied'); return JSON.stringify(saved); } },
    CustomEvent: class { constructor(public type: string, public init: { detail: unknown }) {} get detail() { return this.init.detail; } },
  });
  vm.runInContext(source, context);
  return { root, attributes, properties, classes, events, metas, context };
}

describe('winter exact theme bootstrap and runtime contract', () => {
  for (const dark of [true, false]) for (const palette of ['dynamic', 'midnight', 'burgundy'] as const) {
    it(`uses exact runtime OKLab tokens before mount: ${dark ? 'dark' : 'light'} / ${palette}`, () => {
      for (const minute of [0, 74.5, 180, 360, 511.5, 600, 840, 1020, 1114.5, 1200, 1380, 1439.5]) {
        const date = new Date(2026, 11, 4, 0, 0, minute * 60);
        const expected = resolveDynamicAmbiencePalette(palette, dark, minute);
        const actual = bootstrap({ theme: dark ? 'dark' : 'light', seasonal: { mode: 'christmas', palette } }, date);
        assert.equal(actual.root.style.backgroundColor, expected.canvas);
        assert.equal(actual.properties.get('--bg-canvas'), expected.canvas);
        assert.equal(actual.properties.get('--bg-surface'), expected.surface);
        assert.equal(actual.root.style.colorScheme, dark ? 'dark' : 'light');
        assert.ok(actual.metas.every(meta => meta.content === expected.canvas));
      }
    });
  }
  it('restores Classic light/dark immediately without seasonal overrides', () => {
    for (const theme of ['light', 'dark']) {
      const actual = bootstrap({ theme, seasonal: { mode: 'classic', palette: 'burgundy' } }, new Date(2026, 11, 4));
      const expected = theme === 'dark' ? '#242522' : '#F2F0EB';
      assert.equal(actual.properties.get('--bg-canvas'), expected);
      assert.equal(actual.properties.has('--bg-surface'), false);
      assert.equal(actual.attributes.has('data-season'), false);
      assert.ok(actual.metas.every(meta => meta.content === expected));
    }
  });
  it('resolves system preference and automatic season boundary consistently', () => {
    for (const date of [new Date(2027, 0, 14), new Date(2027, 0, 15), new Date(2027, 10, 30), new Date(2027, 11, 1)]) {
      const saved = { theme: 'system', seasonal: { mode: 'auto' } };
      const actual = bootstrap(saved, date, false);
      const expected = resolvePersistedDocumentTheme(saved, false, date);
      assert.equal(actual.root.style.backgroundColor, expected.tokens?.canvas ?? '#F2F0EB');
      assert.equal(actual.attributes.get('data-theme-preference'), 'system');
      assert.equal(actual.classes.has('dark'), false);
    }
  });
  it('uses seasonal defaults even when storage is denied', () => {
    const date = new Date(2026, 11, 4, 1, 14, 30);
    const actual = bootstrap(null, date, true, true);
    assert.equal(actual.root.style.backgroundColor, resolveDynamicAmbiencePalette('dynamic', true, 74.5).canvas);
    assert.equal(actual.events.length, 1);
  });
  it('clears stale winter tokens and updates all metas once when returning to Classic', () => {
    const actual = bootstrap({ theme: 'dark', seasonal: { mode: 'christmas', palette: 'burgundy' } }, new Date(2026, 11, 4));
    const runtime = buildSync({ stdin: { contents: "import { applyDocumentTheme } from './src/utils/themeDocument'; globalThis.commitTheme = applyDocumentTheme;", resolveDir: process.cwd() }, bundle: true, write: false, format: 'iife' }).outputFiles[0]!.text;
    vm.runInContext(runtime, actual.context);
    let metadataWrites = 0;
    for (const meta of actual.metas) {
      let value = meta.content;
      Object.defineProperty(meta, 'content', { get: () => value, set: (next: string) => { metadataWrites++; value = next; } });
    }
    vm.runInContext("commitTheme('light', {mode:'classic',palette:'burgundy'}, null)", actual.context);
    assert.equal(actual.root.style.backgroundColor, '#F2F0EB');
    assert.equal(actual.properties.has('--xmas-gold'), false);
    assert.equal(actual.attributes.has('data-season'), false);
    assert.equal(metadataWrites, 2);
    const events = actual.events.length;
    vm.runInContext("commitTheme('light', {mode:'classic',palette:'burgundy'}, null)", actual.context);
    assert.equal(metadataWrites, 2, 'unchanged colors must not force native metadata refreshes');
    assert.equal(actual.events.length, events);
  });
  it('declares black-translucent edge-to-edge status-bar policy and keeps PWA identity untouched', async () => {
    const { readFile } = await import('node:fs/promises');
    const html = await readFile('index.html', 'utf8');
    assert.match(html, /name="apple-mobile-web-app-status-bar-style" content="black-translucent"/);
    assert.match(html, /name="theme-color" content="#242522"\s*\/>/);
    assert.match(html, /__UNI_THEME_BOOTSTRAP__/);
    const css = await readFile('src/index.css', 'utf8');
    assert.doesNotMatch(css, /transition:\s*background-color 600ms/);
  });
});
