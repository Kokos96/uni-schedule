import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ACADEMIC_COMPLETION_SYNC_BATCH_SIZE,
  ACADEMIC_PENDING_SYNC_KEY,
  chunkAcademicCompletions,
  coalesceAndPartitionAcademicCompletions,
  flushPendingAcademicCompletions,
} from '../../src/utils/academicCompletionSync';
import type { AcademicEventCompletion } from '../../src/utils/academicCalendar';

const SYNC_TOKEN_STORAGE_KEY = 'uni_schedule_sync_token_v1';

function makeItems(count: number, ts = '2026-12-15T10:00:00.000Z'): AcademicEventCompletion[] {
  return Array.from({ length: count }, (_, i) => ({
    eventId: `ev-${i}`,
    completed: i % 2 === 0,
    updatedAt: ts,
  }));
}

function setupMockEnv() {
  const store = new Map<string, string>();
  const origWindow = globalThis.window;
  const origLS = (globalThis as unknown as { localStorage?: Storage }).localStorage;
  const origFetch = globalThis.fetch;
  const origNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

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
  store.set(SYNC_TOKEN_STORAGE_KEY, JSON.stringify({ userId: 'u-1', deviceId: 'd-1', syncToken: 'tok-1' }));

  const restore = () => {
    globalThis.fetch = origFetch;
    (globalThis as unknown as { window: unknown }).window = origWindow;
    (globalThis as unknown as { localStorage: Storage | undefined }).localStorage = origLS;
    if (origNav) Object.defineProperty(globalThis, 'navigator', origNav);
  };
  return { store, restore };
}

describe('OMEGA-005: Chunked Academic Completion Offline Sync Suite', () => {
  it('flushes 0, 1, 99, 100, 101, 250, and 1,000 records cleanly in <=50-item chunks (never triggers API 100-item 400)', async () => {
    for (const count of [0, 1, 99, 100, 101, 250, 1000]) {
      const { store, restore } = setupMockEnv();
      try {
        store.set(ACADEMIC_PENDING_SYNC_KEY, JSON.stringify(makeItems(count)));
        const chunkSizes: number[] = [];
        globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
          const parsed = JSON.parse(String(init?.body ?? '{}')) as { completions: AcademicEventCompletion[] };
          assert.ok(parsed.completions.length <= 100, 'Never exceed backend MAX_COMPLETIONS_PER_BATCH=100');
          assert.ok(parsed.completions.length <= ACADEMIC_COMPLETION_SYNC_BATCH_SIZE);
          chunkSizes.push(parsed.completions.length);
          return new Response(JSON.stringify({ ok: true }), { status: 200 });
        }) as typeof fetch;

        const res = await flushPendingAcademicCompletions('https://api.local');
        assert.equal(res.flushedCount, count);
        assert.equal(res.remainingCount, 0);
        assert.equal(chunkSizes.reduce((a, b) => a + b, 0), count);

        // Repeated sync is a clean 0-request no-op
        const repeat = await flushPendingAcademicCompletions('https://api.local');
        assert.equal(repeat.batchesSent, 0);
        assert.equal(repeat.stoppedReason, 'empty');
      } finally {
        restore();
      }
    }
  });

  it('handles partial network failure, HTTP 400/429/503, concurrent local edits, account switch, and account-wide deletion', async () => {
    // 1. Network interruption after chunk 1: chunk 1 removed, chunk 2 preserved (101 items -> 50 flushed, 51 left)
    {
      const { store, restore } = setupMockEnv();
      try {
        store.set(ACADEMIC_PENDING_SYNC_KEY, JSON.stringify(makeItems(101)));
        let call = 0;
        globalThis.fetch = (async () => {
          call += 1;
          if (call === 2) throw new Error('Network offline');
          return new Response(JSON.stringify({ ok: true }), { status: 200 });
        }) as typeof fetch;

        const r = await flushPendingAcademicCompletions('https://api.local');
        assert.equal(r.flushedCount, 50);
        assert.equal(r.remainingCount, 51);
        assert.equal(r.stoppedReason, 'network_error');
      } finally {
        restore();
      }
    }

    // 2. HTTP 400 / 429 / 503 stops cleanly without infinite retries
    for (const status of [400, 429, 503]) {
      const { store, restore } = setupMockEnv();
      try {
        store.set(ACADEMIC_PENDING_SYNC_KEY, JSON.stringify(makeItems(120)));
        let calls = 0;
        globalThis.fetch = (async () => {
          calls += 1;
          return new Response(JSON.stringify({ error: 'err' }), { status });
        }) as typeof fetch;

        const r = await flushPendingAcademicCompletions('https://api.local');
        assert.equal(calls, 1, `HTTP ${status} must stop immediately after 1 attempt`);
        assert.equal(r.stoppedReason, 'http_error');
        assert.equal(r.lastHttpStatus, status);
        assert.equal(r.remainingCount, 120);
      } finally {
        restore();
      }
    }

    // 3. Concurrent local edit to ev-0 while chunk 1 is in-flight is PRESERVED
    {
      const { store, restore } = setupMockEnv();
      try {
        store.set(ACADEMIC_PENDING_SYNC_KEY, JSON.stringify(makeItems(55, '2026-12-15T10:00:00.000Z')));
        let call = 0;
        globalThis.fetch = (async () => {
          call += 1;
          if (call === 1) {
            // User toggles ev-0 again while chunk 1 is in-flight!
            const cur = JSON.parse(store.get(ACADEMIC_PENDING_SYNC_KEY)!) as AcademicEventCompletion[];
            cur.push({ eventId: 'ev-0', completed: false, updatedAt: '2026-12-15T10:05:00.000Z' });
            store.set(ACADEMIC_PENDING_SYNC_KEY, JSON.stringify(cur));
          }
          return new Response(JSON.stringify({ ok: true }), { status: 200 });
        }) as typeof fetch;

        const r = await flushPendingAcademicCompletions('https://api.local');
        assert.equal(r.remainingCount, 1, 'Newer concurrent edit to ev-0 must remain queued for next sync');
        const rem = JSON.parse(store.get(ACADEMIC_PENDING_SYNC_KEY)!) as AcademicEventCompletion[];
        assert.equal(rem[0]?.eventId, 'ev-0');
        assert.equal(rem[0]?.updatedAt, '2026-12-15T10:05:00.000Z');
      } finally {
        restore();
      }
    }

    // 4. Account switch / logout mid-flight aborts without mutating new account queue
    {
      const { store, restore } = setupMockEnv();
      try {
        store.set(ACADEMIC_PENDING_SYNC_KEY, JSON.stringify(makeItems(120)));
        globalThis.fetch = (async () => {
          // Logout / switch to user-2 while chunk 1 is in-flight
          store.set(SYNC_TOKEN_STORAGE_KEY, JSON.stringify({ userId: 'u-2', deviceId: 'd-2', syncToken: 'tok-2' }));
          return new Response(JSON.stringify({ ok: true }), { status: 200 });
        }) as typeof fetch;

        const r = await flushPendingAcademicCompletions('https://api.local');
        assert.equal(r.stoppedReason, 'auth_changed');
        assert.equal(r.batchesSent, 1);
      } finally {
        restore();
      }
    }

    // 5. Deduplication + malformed record quarantine + account-wide deletion tombstones (completed: false)
    {
      const { valid, droppedInvalidCount } = coalesceAndPartitionAcademicCompletions([
        { eventId: 'ev-1', completed: true, updatedAt: '2026-12-15T10:00:00.000Z' },
        { eventId: 'ev-1', completed: false, updatedAt: '2026-12-15T10:05:00.000Z' }, // newer tombstone wins
        { eventId: '', completed: true, updatedAt: '2026-12-15T10:00:00.000Z' }, // invalid
        null,
      ]);
      assert.equal(droppedInvalidCount, 2);
      assert.equal(valid.length, 1);
      assert.equal(valid[0]?.completed, false);
      assert.equal(chunkAcademicCompletions(makeItems(101)).length, 3);
    }
  });
});
