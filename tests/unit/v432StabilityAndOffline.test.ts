import { createHash } from 'node:crypto';

function withPrecacheFixture(template: string) {
  const hash = createHash('sha256').update('fixture').digest('hex');
  const urls = ['/', '/index.html', '/offline.html', '/manifest.json', '/assets/main.js'];
  return template.replace('/* __PRECACHE_MANIFEST__ */ []', '["/assets/main.js"]')
    .replace('/* __PRECACHE_HASHES__ */ {}', JSON.stringify(Object.fromEntries(urls.map(url => [url, hash]))));
}

import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { mergeScheduleHistory } from '../../src/hooks/scheduleCache';
import type { NormalizedSchedule } from '../../src/integrations/universities/types';
import { filterRecordsBySettings } from '../../src/utils/attendanceMath';
import { deduplicateAttendanceRecords, parseAndValidateBackup } from '../../src/utils/backup';
import { lessonsMap } from '../../src/utils/schedule';

test('mergeScheduleHistory preserves past dated lessons across rolling 2-week syncs and updates active window', () => {
  const existing: NormalizedSchedule = {
    universityId: 'lnu',
    universityName: 'ЛНУ',
    facultyId: '1007',
    groupId: 'ФЕП-33с',
    groupName: 'ФЕП-33с',
    fetchedAt: '2026-11-16T08:00:00.000Z',
    sourceType: 'dated',
    coveredFrom: '2026-11-09',
    coveredTo: '2026-11-22',
    lessons: [
      {
        id: 'lnu-past-1',
        date: '2026-11-10',
        dayOfWeek: 2,
        number: 1,
        startTime: '08:30',
        endTime: '09:50',
        subject: 'Цифрова обробка інформації',
        lessonType: 'Лекція',
        universityId: 'lnu',
      },
      {
        id: 'lnu-overlap-1',
        date: '2026-11-23',
        dayOfWeek: 1,
        number: 1,
        startTime: '08:30',
        endTime: '09:50',
        subject: 'Стара версія пари',
        lessonType: 'Лекція',
        universityId: 'lnu',
      },
    ],
    warnings: [],
  };

  const incoming: NormalizedSchedule = {
    ...existing,
    fetchedAt: '2026-11-29T08:00:00.000Z',
    coveredFrom: '2026-11-23',
    coveredTo: '2026-12-06',
    lessons: [
      {
        id: 'lnu-overlap-1',
        date: '2026-11-23',
        dayOfWeek: 1,
        number: 1,
        startTime: '08:30',
        endTime: '09:50',
        subject: 'Оновлена заміна пари',
        lessonType: 'Практична',
        universityId: 'lnu',
      },
    ],
  };

  const merged = mergeScheduleHistory(existing, incoming);
  assert.equal(merged.coveredFrom, '2026-11-09');
  assert.equal(merged.coveredTo, '2026-12-06');
  assert.equal(merged.lessons.length, 2);
  assert.equal(merged.lessons.some((l) => l.id === 'lnu-past-1' && l.date === '2026-11-10'), true);
  assert.equal(
    merged.lessons.find((l) => l.id === 'lnu-overlap-1')?.subject,
    'Оновлена заміна пари',
    'Refreshed window must reflect confirmed substitutions'
  );
});

test('filterRecordsBySettings matches legacy builtin IDs via fallbackLessonsById without dropping history', () => {
  const firstBuiltinId = Array.from(lessonsMap.keys())[0]!;
  const liveOnlyMap = new Map();
  const records = [
    { lessonId: firstBuiltinId, date: '2026-11-05', status: 'present' as const },
  ];
  const matched = filterRecordsBySettings(
    records,
    { department: 'sp', subgroup: 1, electiveCourse: 'both' },
    liveOnlyMap,
    lessonsMap
  );
  assert.equal(matched.length, 1);
});

test('deduplicateAttendanceRecords is idempotent on repeated backup imports and validateBackupJson rejects corrupt payloads', () => {
  const sample = [
    { lessonId: 'l1', date: '2026-11-10', status: 'present' as const, updatedAt: '2026-11-10T10:00:00.000Z' },
    { lessonId: 'l2', date: '2026-11-11', status: 'absent' as const, updatedAt: '2026-11-11T10:00:00.000Z' },
  ];
  const twice = deduplicateAttendanceRecords([...sample, ...sample]);
  assert.equal(twice.length, 2);

  const bad = parseAndValidateBackup('{"schemaVersion": 2, "data": {"attendance": "corrupt"}}');
  assert.equal(bad.valid, false);
});

test('SW v20 aborts atomic install on failed critical asset and preserves previous caches', async () => {
  const swSource = fs.readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8');
  assert.ok(swSource.includes("const CACHE_VERSION = 'v40';"));

  const listeners = new Map<string, (ev: unknown) => void>();
  const cacheStore = new Map<string, Map<string, unknown>>();
  cacheStore.set('rozklad-shell-v16', new Map([['/', { ok: true }]]));

  const sandbox = {
    URL,
    Response, crypto,
    Promise,
    Set,
    Array,
    Error,
    setTimeout,
    clearTimeout,
    AbortController,
    caches: {
      open: async (name: string) => {
        if (!cacheStore.has(name)) cacheStore.set(name, new Map());
        const m = cacheStore.get(name)!;
        return {
          add: async () => {},
          put: async (k: string, v: unknown) => { m.set(k, v); },
          match: async (k: string) => m.get(k),
          keys: async () => Array.from(m.keys()),
        };
      },
      keys: async () => Array.from(cacheStore.keys()),
      delete: async (k: string) => cacheStore.delete(k),
    },
    fetch: async (url: string) => {
      if (url === '/index.html') return { ok: false, status: 500, clone: () => ({}) };
      return new Response('fixture');
    },
    self: {
      location: { origin: 'https://uni-schedule-opal.vercel.app' },
      registration: { active: {} },
      skipWaiting: async () => {},
      clients: { claim: async () => {}, matchAll: async () => [] },
      addEventListener: (type: string, cb: (ev: unknown) => void) => listeners.set(type, cb),
    },
  };
  vm.runInNewContext(withPrecacheFixture(swSource), sandbox);

  let installPromise: Promise<unknown> | null = null;
  listeners.get('install')!({ waitUntil: (p: Promise<unknown>) => { installPromise = p; } });
  await assert.rejects(installPromise!, /Precache failed for \/index.html: HTTP 500/);
  // Previous v16 cache MUST remain untouched
  assert.equal(cacheStore.has('rozklad-shell-v16'), true);
});

test('mergeScheduleHistory enforces BOTH window bounds, deletes cancelled lessons inside window, preserves future dates, guards empty payloads, and stays honest across gaps', () => {
  const existing: NormalizedSchedule = {
    universityId: 'lnu',
    universityName: 'ЛНУ',
    facultyId: '1007',
    groupId: 'ФЕП-33с',
    groupName: 'ФЕП-33с',
    fetchedAt: '2026-11-23T08:00:00.000Z',
    sourceType: 'dated',
    coveredFrom: '2026-11-09',
    coveredTo: '2026-12-13',
    lessons: [
      {
        id: 'past-1',
        date: '2026-11-10',
        dayOfWeek: 2,
        number: 1,
        startTime: '08:30',
        endTime: '09:50',
        subject: 'Минула пара',
        lessonType: 'Лекція',
        universityId: 'lnu',
      },
      {
        id: 'cancelled-in-window',
        date: '2026-11-25',
        dayOfWeek: 3,
        number: 2,
        startTime: '10:10',
        endTime: '11:30',
        subject: 'Скасована пара',
        lessonType: 'Практична',
        universityId: 'lnu',
      },
      {
        id: 'future-outside-window',
        date: '2026-12-10',
        dayOfWeek: 4,
        number: 3,
        startTime: '11:50',
        endTime: '13:10',
        subject: 'Майбутня пара поза коротким вікном',
        lessonType: 'Лекція',
        universityId: 'lnu',
      },
    ],
    warnings: [],
  };

  // Shorter incoming window [2026-11-23..2026-11-29] removes cancelled-in-window,
  // preserves BOTH past-1 (< coveredFrom) AND future-outside-window (> coveredTo).
  const shorterIncoming: NormalizedSchedule = {
    ...existing,
    fetchedAt: '2026-11-24T08:00:00.000Z',
    coveredFrom: '2026-11-23',
    coveredTo: '2026-11-29',
    lessons: [
      {
        id: 'active-in-window',
        date: '2026-11-24',
        dayOfWeek: 2,
        number: 1,
        startTime: '08:30',
        endTime: '09:50',
        subject: 'Актуальна пара',
        lessonType: 'Лекція',
        universityId: 'lnu',
      },
    ],
  };

  const merged = mergeScheduleHistory(existing, shorterIncoming);
  assert.equal(merged.lessons.some((l) => l.id === 'past-1'), true, 'Past date must be preserved');
  assert.equal(
    merged.lessons.some((l) => l.id === 'future-outside-window'),
    true,
    'Future date outside incoming coveredTo must be preserved'
  );
  assert.equal(
    merged.lessons.some((l) => l.id === 'cancelled-in-window'),
    false,
    'Cancelled lesson inside confirmed [coveredFrom, coveredTo] must be deleted'
  );
  assert.equal(merged.lessons.some((l) => l.id === 'active-in-window'), true);

  // Empty incoming payload must NEVER wipe valid existing history
  const emptyIncoming: NormalizedSchedule = {
    ...shorterIncoming,
    lessons: [],
  };
  const guarded = mergeScheduleHistory(existing, emptyIncoming);
  assert.equal(guarded.lessons.length, existing.lessons.length);

  // Disjoint gap (no touch/overlap): historical lessons kept, but coverage stays honest (no fake coverage over gap)
  const disjointExisting: NormalizedSchedule = {
    ...existing,
    coveredFrom: '2026-10-01',
    coveredTo: '2026-10-14',
    lessons: [
      {
        id: 'oct-1',
        date: '2026-10-05',
        dayOfWeek: 1,
        number: 1,
        startTime: '08:30',
        endTime: '09:50',
        subject: 'Жовтнева пара',
        lessonType: 'Лекція',
        universityId: 'lnu',
      },
    ],
  };
  const gapMerged = mergeScheduleHistory(disjointExisting, shorterIncoming);
  assert.equal(gapMerged.lessons.some((l) => l.id === 'oct-1'), true, 'Historical lesson across gap is kept');
  assert.equal(gapMerged.coveredFrom, '2026-11-23', 'Must not falsely claim coverage across unfetched gap');
  assert.equal(gapMerged.coveredTo, '2026-11-29');
});

test('filterRecordsBySettings preserves historical builtin + live IDs and NEVER fuzzy-matches unknown or renamed IDs', () => {
  const firstBuiltinId = Array.from(lessonsMap.keys())[0]!;
  const liveMap = new Map([
    [
      'lnu_fep33s_d1_p1',
      {
        id: 'lnu_fep33s_d1_p1',
        name: 'Цифрова обробка інформації',
        type: 'Лекція' as const,
        order: 1,
        day: 1,
        number: 1,
        startTime: '08:30',
        endTime: '09:50',
        weekType: 'both' as const,
        teacherId: 't_live',
        classroomId: 'c_live',
      },
    ],
  ]);
  const records = [
    { lessonId: firstBuiltinId, date: '2026-10-01', status: 'present' as const },
    { lessonId: 'lnu_fep33s_d1_p1', date: '2026-11-24', status: 'present' as const },
    { lessonId: 'unknown_fep33_similar_name_id', date: '2026-09-20', status: 'absent' as const },
  ];

  const matched = filterRecordsBySettings(
    records,
    { department: 'sp', subgroup: 1, electiveCourse: 'both' },
    liveMap,
    lessonsMap
  );
  // Builtin legacy ID + live ID match; ambiguous unknown ID is NOT fuzzy-matched
  assert.equal(matched.length, 2);
  assert.equal(matched.some((r) => r.lessonId === 'unknown_fep33_similar_name_id'), false);
});

test('SW v20 scopes ignoreVary/pathname fallback to /assets/* only and does not force skipWaiting on active clients', async () => {
  const swSource = fs.readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8');
  assert.ok(swSource.includes("url.pathname.startsWith('/assets/')"));
  assert.ok(swSource.includes("!url.pathname.startsWith('/api/')"));

  // Verify install does NOT call skipWaiting when a previous SW is already active (multi-client safety)
  let skipWaitingCalled = false;
  const listeners = new Map<string, (ev: unknown) => void>();
  const cacheStore = new Map<string, Map<string, unknown>>();
  const sandbox = {
    URL,
    Response, crypto,
    Promise,
    Set,
    Array,
    Error,
    setTimeout,
    clearTimeout,
    AbortController,
    caches: {
      open: async (name: string) => {
        if (!cacheStore.has(name)) cacheStore.set(name, new Map());
        const m = cacheStore.get(name)!;
        return {
          add: async () => {},
          put: async (k: string, v: unknown) => { m.set(k, v); },
          match: async (k: string) => m.get(k),
          keys: async () => Array.from(m.keys()),
        };
      },
      keys: async () => Array.from(cacheStore.keys()),
      delete: async (k: string) => cacheStore.delete(k),
    },
    fetch: async () => new Response('fixture'),
    self: {
      location: { origin: 'https://uni-schedule-opal.vercel.app' },
      registration: { active: { state: 'activated' } },
      skipWaiting: async () => { skipWaitingCalled = true; },
      clients: { claim: async () => {}, matchAll: async () => [] },
      addEventListener: (type: string, cb: (ev: unknown) => void) => listeners.set(type, cb),
    },
  };
  vm.runInNewContext(withPrecacheFixture(swSource), sandbox);

  let installPromise: Promise<unknown> | null = null;
  listeners.get('install')!({ waitUntil: (p: Promise<unknown>) => { installPromise = p; } });
  await installPromise!;
  assert.equal(skipWaitingCalled, false, 'Updating SW v16 -> v17 must not force skipWaiting over active clients');
});
