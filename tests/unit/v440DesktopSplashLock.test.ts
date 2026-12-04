import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lockSplashScrolling } from '../../src/components/layout/splashInteractionLock';

function fixture(scrollbar = 15) {
  const style = () => {
    const values = new Map<string, [string, string]>();
    return { getPropertyValue: (key: string) => values.get(key)?.[0] ?? '',
      getPropertyPriority: (key: string) => values.get(key)?.[1] ?? '',
      setProperty: (key: string, value: string, priority = '') => { values.set(key, [value, priority]); },
      removeProperty: (key: string) => { values.delete(key); } };
  };
  const root = { style: style(), clientWidth: 1000 - scrollbar };
  const body = { style: style() };
  const listeners = new Map<string, EventListener>();
  const win = { innerWidth:1000,
    addEventListener: (key: string, listener: EventListener) => listeners.set(key, listener),
    removeEventListener: (key: string) => listeners.delete(key) };
  const release = () => lockSplashScrolling({ documentElement:root, body } as unknown as Document, win as unknown as Window);
  return { root, body, listeners, release };
}

test('splash lock reserves existing scrollbar width and restores exact prior styles after interruption', () => {
  const f = fixture();
  f.body.style.setProperty('overflow', 'auto', 'important');
  const release = f.release();
  assert.equal(f.root.style.getPropertyValue('scrollbar-gutter'), 'stable');
  assert.equal(f.body.style.getPropertyValue('overflow'), 'hidden');
  let prevented = 0;
  f.listeners.get('wheel')!({ preventDefault: () => prevented++ } as unknown as Event);
  f.listeners.get('keydown')!({ key: 'PageDown', preventDefault: () => prevented++ } as unknown as Event);
  assert.equal(prevented, 2);
  release(); release();
  assert.equal(f.body.style.getPropertyValue('overflow'), 'auto');
  assert.equal(f.body.style.getPropertyPriority('overflow'), 'important');
  assert.equal(f.root.style.getPropertyValue('overflow'), '');
  assert.equal(f.root.style.getPropertyValue('scrollbar-gutter'), '');
  assert.equal(f.listeners.size, 0);
});

test('overlay-scrollbar layouts gain no artificial gutter and existing gutter setting survives', () => {
  const f = fixture(0);
  f.root.style.setProperty('scrollbar-gutter', 'auto');
  const release = f.release();
  assert.equal(f.root.style.getPropertyValue('scrollbar-gutter'), 'auto');
  release();
  assert.equal(f.root.style.getPropertyValue('scrollbar-gutter'), 'auto');
});
