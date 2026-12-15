import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  ATTENDANCE_LAST_SYNC_KEY,
  ATTENDANCE_SYNC_CURSOR_KEY,
  coalesceMutation,
  mergeAttendanceWithRemote,
  syncAttendanceWithServer,
  toLocalStatus,
  toSyncStatus,
  type AttendanceMutation,
} from '../../src/services/attendanceSync';
import type { AttendanceRecord } from '../../src/types';

const SYNC_TOKEN_STORAGE_KEY = 'uni_schedule_sync_token_v1';

describe('services/attendanceSync (frontend offline-first LWW)', () => {
  it('coalesces repeated offline edits to the same lesson+date keeping latest timestamp', () => {
    const q1 = coalesceMutation([], {
      lessonId: 'mon_1_sp',
      lessonDate: '2026-11-18',
      status: 'attended',
      updatedAt: '2026-11-18T08:30:00.000Z',
    });
    const q2 = coalesceMutation(q1, {
      lessonId: 'mon_1_sp',
      lessonDate: '2026-11-18',
      status: 'absent',
      updatedAt: '2026-11-18T08:35:00.000Z',
    });
    // Older timestamp arriving out-of-order must not overwrite newer one
    const q3 = coalesceMutation(q2, {
      lessonId: 'mon_1_sp',
      lessonDate: '2026-11-18',
      status: 'excused',
      updatedAt: '2026-11-18T08:20:00.000Z',
    });

    assert.equal(q3.length, 1);
    assert.equal(q3[0]?.status, 'absent');
    assert.equal(toLocalStatus('attended'), 'present');
    assert.equal(toSyncStatus('present'), 'attended');
    assert.equal(toSyncStatus(null), 'unmarked');
  });

  it('migrates legacy uni_schedule_attendance_v1 records without updatedAt and applies remote tombstones', () => {
    // Legacy v1 record has no updatedAt
    const legacyLocal: AttendanceRecord[] = [
      { lessonId: 'mon_1_sp', date: '2026-11-16', status: 'present' },
      { lessonId: 'tue_2_sp', date: '2026-11-17', status: 'absent' },
    ];

    const remote = [
      {
        lessonId: 'mon_1_sp',
        lessonDate: '2026-11-16',
        status: 'unmarked' as const, // Deleted on another device
        updatedAt: '2026-11-18T10:00:00.000Z',
      },
      {
        lessonId: 'wed_1_sp',
        lessonDate: '2026-11-18',
        status: 'excused' as const,
        updatedAt: '2026-11-18T10:05:00.000Z',
      },
    ];

    const pendingOffline: AttendanceMutation[] = [
      {
        lessonId: 'tue_2_sp',
        lessonDate: '2026-11-17',
        status: 'attended',
        updatedAt: '2026-11-18T11:00:00.000Z',
      },
    ];

    const merged = mergeAttendanceWithRemote(legacyLocal, remote, pendingOffline);
    assert.equal(merged.length, 2);
    assert.equal(merged.find((r) => r.lessonId === 'mon_1_sp'), undefined); // Tombstone applied!
    assert.equal(merged.find((r) => r.lessonId === 'tue_2_sp')?.status, 'present'); // Pending offline edit preserved!
    assert.equal(merged.find((r) => r.lessonId === 'wed_1_sp')?.status, 'excused');
  });

  it('resets userId-scoped syncCursor on account switch/re-bind and works with legacy v5.0.0 Worker', async () => {
    const store = new Map<string, string>();
    const origWindow = globalThis.window;
    const origLocalStorage = (globalThis as unknown as { localStorage?: Storage }).localStorage;
    const origFetch = globalThis.fetch;
    const origNavigatorDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

    const mockStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
      clear: () => { store.clear(); },
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      get length() { return store.size; },
    } as Storage;

    (globalThis as unknown as { window: unknown }).window = { localStorage: mockStorage };
    (globalThis as unknown as { localStorage: Storage }).localStorage = mockStorage;
    Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });

    try {
      // Seed Account A cursor (seq = 42) and switch stored auth to Account B
      store.set(ATTENDANCE_SYNC_CURSOR_KEY, JSON.stringify({ userId: 'user-A', seq: 42 }));
      store.set(ATTENDANCE_LAST_SYNC_KEY, JSON.stringify('2026-12-15T10:00:00.000Z'));
      store.set(
        SYNC_TOKEN_STORAGE_KEY,
        JSON.stringify({ userId: 'user-B', deviceId: 'dev-B', syncToken: 'tok-B' })
      );

      const seenBodies: Array<Record<string, unknown>> = [];
      // 1. Old v5.0.0 Worker response (NO syncCursor field)
      globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
        seenBodies.push(JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>);
        return new Response(
          JSON.stringify({
            applied: 0,
            skippedOlder: 0,
            serverTime: '2026-12-15T12:00:00.000Z',
            records: [{ lessonId: 'L-B', lessonDate: '2026-12-15', status: 'attended', updatedAt: '2026-12-15T11:00:00.000Z' }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch;

      const resOld = await syncAttendanceWithServer([], 'https://api.local');
      assert.equal(resOld.synced, true);
      assert.equal(resOld.records.length, 1);
      // Account switch must have cleared Account A's cursor AND lastSyncAt -> full sync!
      assert.equal(seenBodies[0]?.lastSyncSeq, undefined);
      assert.equal(seenBodies[0]?.lastSyncAt, null);
      // Old Worker omitted syncCursor -> client cleared old account's cursor and stays on lastSyncAt without crashing
      assert.equal(JSON.parse(store.get(ATTENDANCE_SYNC_CURSOR_KEY) ?? 'null'), null);
      assert.equal(JSON.parse(store.get(ATTENDANCE_LAST_SYNC_KEY)!), '2026-12-15T12:00:00.000Z');

      // 2. Now Worker upgrades to v5.1.0 returning syncCursor: 7 -> client persists scoped { userId: 'user-B', seq: 7 }
      globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
        seenBodies.push(JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>);
        return new Response(
          JSON.stringify({
            applied: 0,
            skippedOlder: 0,
            serverTime: '2026-12-15T12:05:00.000Z',
            syncCursor: 7,
            records: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch;

      const resNew = await syncAttendanceWithServer(resOld.records, 'https://api.local');
      assert.equal(resNew.synced, true);
      assert.deepEqual(JSON.parse(store.get(ATTENDANCE_SYNC_CURSOR_KEY)!), { userId: 'user-B', seq: 7 });
    } finally {
      globalThis.fetch = origFetch;
      (globalThis as unknown as { window: unknown }).window = origWindow;
      (globalThis as unknown as { localStorage: Storage | undefined }).localStorage = origLocalStorage;
      if (origNavigatorDesc) Object.defineProperty(globalThis, 'navigator', origNavigatorDesc);
    }
  });
});
