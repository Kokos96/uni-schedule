import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { LnuAdapter } from '../../../src/integrations/universities/lnu/lnuAdapter';
import { checkAcademicSourcesFreshness } from '../src/routes/academic';
import type { Env } from '../src/types';

describe('W1B-03 (V5-027): Server-side outbound fetch timeout hardening', () => {
  it('attaches AbortSignal to all direct LnuAdapter fetch calls and rejects cleanly on timeout', async () => {
    const capturedSignals: Array<AbortSignal | undefined> = [];
    const originalFetch = globalThis.fetch;

    try {
      globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
        capturedSignals.push(init?.signal ?? undefined);
        const err = new Error('The operation was aborted due to timeout');
        err.name = 'TimeoutError';
        throw err;
      }) as typeof fetch;

      const adapter = new LnuAdapter({ proxyBaseUrl: '' });

      // 1. getFaculties falls back to verified default list on timeout
      const faculties = await adapter.getFaculties();
      assert.ok(faculties.length > 0, 'getFaculties should fall back to defaults on timeout');

      // 2. getGroups rejects cleanly on timeout (never returns fake empty success)
      await assert.rejects(() => adapter.getGroups(undefined, { forceRefresh: true }), /timeout/i);

      // 3. fetchSchedule rejects cleanly on timeout (never returns empty schedule)
      await assert.rejects(
        () =>
          adapter.fetchSchedule({
            universityId: 'lnu',
            facultyId: '1004',
            programId: 'lnu_1004_ekonomika',
            course: 1,
            groupId: 'lnu:ЕкЕ-11с',
            groupName: 'ЕкЕ-11с',
          }),
        /timeout/i
      );

      assert.equal(capturedSignals.length, 3);
      for (const sig of capturedSignals) {
        assert.ok(sig instanceof AbortSignal, 'Every direct LNU fetch must receive an AbortSignal');
      }
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('attaches AbortSignal to academic source HEAD monitor and survives timeout without crashing', async () => {
    let capturedSignal: AbortSignal | undefined;
    let updatedLastChecked = 0;

    const fakeDb = {
      prepare(sql: string) {
        return {
          bind() {
            return this;
          },
          async all() {
            if (sql.includes('FROM academic_sources')) {
              return {
                results: [
                  {
                    id: 'src_1',
                    source_url: 'https://lnu.edu.ua/calendar.pdf',
                    etag: '"v1"',
                    last_modified: null,
                  },
                ],
              };
            }
            return { results: [] };
          },
          async run() {
            if (sql.includes('UPDATE academic_sources SET last_checked_at')) {
              updatedLastChecked += 1;
            }
            return { success: true };
          },
        };
      },
    };

    const mockFetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      capturedSignal = init?.signal ?? undefined;
      const err = new Error('The operation was aborted due to timeout');
      err.name = 'TimeoutError';
      throw err;
    }) as typeof fetch;

    const result = await checkAcademicSourcesFreshness(
      { DB: fakeDb as unknown as D1Database } as unknown as Env,
      new Date('2026-12-08T12:00:00.000Z'),
      mockFetch
    );

    assert.ok(capturedSignal instanceof AbortSignal, 'Academic monitor HEAD fetch must pass AbortSignal');
    assert.equal(result.checked, 1);
    assert.equal(result.changesDetected, 0);
    assert.equal(updatedLastChecked, 1, 'Timed-out source should still record last_checked_at');
  });
});
