import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import worker from '../src/index';
import type { Env } from '../src/types';
import { addDaysIso, getKyivIsoDate } from '../../../src/utils/academicCalendar';

/** Minimal stateful mock D1 for testing valid empty Winter Session cache semantics. */
class WinterCacheMockD1 {
  groups = new Map<string, Record<string, unknown>>();
  entries: Array<Record<string, unknown>> = [];
  syncLogs: Array<Record<string, unknown>> = [];

  prepare(sql: string) {
    const self = this;
    const stmt = {
      sql,
      args: [] as unknown[],
      bind(...args: unknown[]) {
        stmt.args = args;
        return stmt;
      },
      async first<T>() {
        const res = await stmt.all<T>();
        return (res.results[0] as T) ?? null;
      },
      async run() {
        const norm = sql.replace(/\s+/g, ' ').trim();
        if (norm.startsWith('INSERT INTO rate_limit_buckets') || norm.startsWith('UPDATE rate_limit_buckets')) {
          return { success: true, meta: { changes: 1 } };
        }
        if (norm.startsWith('INSERT OR IGNORE INTO university_groups')) {
          const [id, university_id, faculty_id, course, group_code, group_name, created_at] = stmt.args;
          if (!self.groups.has(String(id))) {
            self.groups.set(String(id), {
              id, university_id, faculty_id, course, group_code, group_name, created_at,
              last_synced_at: null, content_hash: null, schedule_source_type: null,
              covered_from: null, covered_to: null,
            });
          }
          return { success: true, meta: { changes: 1 } };
        }
        if (norm.startsWith('UPDATE university_groups SET last_synced_at')) {
          const [last_synced_at, covered_from, covered_to] = stmt.args;
          const id = norm.includes('group_name_norm') ? stmt.args[4] : stmt.args[3];
          const row = self.groups.get(String(id));
          if (row) {
            row.last_synced_at = last_synced_at;
            row.schedule_source_type = 'dated';
            row.covered_from = covered_from;
            row.covered_to = covered_to;
          }
          return { success: true, meta: { changes: row ? 1 : 0 } };
        }
        if (norm.startsWith('DELETE FROM schedule_entries')) {
          const [groupId, fromDate, toDate] = stmt.args;
          self.entries = self.entries.filter(
            (e) =>
              !(
                e.group_id === groupId &&
                typeof e.lesson_date === 'string' &&
                e.lesson_date >= String(fromDate) &&
                e.lesson_date <= String(toDate)
              )
          );
          return { success: true, meta: { changes: 1 } };
        }
        if (norm.startsWith('INSERT INTO schedule_sync_logs')) {
          self.syncLogs.push({ status: stmt.args[2], entries_count: stmt.args[3], error_message: stmt.args[4] });
          return { success: true, meta: { changes: 1 } };
        }
        return { success: true, meta: { changes: 1 } };
      },
      async all<T>() {
        const norm = sql.replace(/\s+/g, ' ').trim();
        if (norm.includes('FROM rate_limit_buckets')) {
          return { results: [{ count: 1, reset_at: Math.floor(Date.now() / 1000) + 60 }] as unknown as T[] };
        }
        if (norm.includes('FROM university_groups') && norm.includes('WHERE id = ?')) {
          const row = self.groups.get(String(stmt.args[0]));
          return { results: (row ? [row] : []) as unknown as T[] };
        }
        if (norm.includes('FROM university_groups')) {
          return { results: Array.from(self.groups.values()) as unknown as T[] };
        }
        if (norm.includes('FROM schedule_entries')) {
          const groupId = String(stmt.args[0]);
          const minDate = stmt.args[1] ? String(stmt.args[1]) : null;
          const matched = self.entries.filter(
            (e) => e.group_id === groupId && (!minDate || e.lesson_date === null || String(e.lesson_date) >= minDate)
          );
          return { results: matched as unknown as T[] };
        }
        return { results: [] as T[] };
      },
    };
    return stmt;
  }

  async batch(stmts: Array<{ run: () => Promise<unknown> }>) {
    const out = [];
    for (const s of stmts) out.push(await s.run());
    return out;
  }
}

describe('W1A-02 (V5-017): Winter Session / Vacation Empty Active Window Cache Stability', () => {
  it('advances covered_to & serves confirmed valid empty active window from cache without upstream stampede', async () => {
    const db = new WinterCacheMockD1();
    const todayIso = getKyivIsoDate();
    const oldCoveredTo = addDaysIso(todayIso, -20);
    db.groups.set('lnu:ФЕП-33с', {
      id: 'lnu:ФЕП-33с',
      university_id: 'lnu',
      faculty_id: '1005',
      course: 3,
      group_code: 'ФЕП-33с',
      group_name: 'ФЕП-33с',
      last_synced_at: '2026-11-01T10:00:00.000Z',
      content_hash: 'oldhash',
      schedule_source_type: 'dated',
      covered_from: '2026-09-01',
      covered_to: oldCoveredTo,
    });
    // Historical lesson from October (must be preserved!)
    db.entries.push({
      id: 'hist-1',
      group_id: 'lnu:ФЕП-33с',
      lesson_id: 'l-oct',
      lesson_date: '2026-10-15',
      day_of_week: 4,
      pair_number: 1,
      start_time: '08:30',
      end_time: '09:50',
      subject: 'Історична пара',
      lesson_type: 'lecture',
      status: 'active',
    });

    const env = {
      DB: db as unknown as D1Database,
      ALLOWED_ORIGINS: 'https://uni-schedule-opal.vercel.app',
      SCHEDULE_CACHE_TTL_SECONDS: '3600',
    } as unknown as Env;

    let upstreamCalls = 0;
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async () => {
      upstreamCalls += 1;
      // Valid empty LNU timetable HTML page (no lessons in current winter session window)
      const html = '<html><body><form name="timetable"><select name="faculty"></select><table class="table"><tbody></tbody></table></form></body></html>';
      return new Response(new TextEncoder().encode(html), {
        status: 200,
        headers: { 'content-type': 'text/html; charset=windows-1251' },
      });
    }) as typeof fetch;

    try {
      // 1st request: cache expired -> fetches upstream once, sees confirmed valid empty window, advances covered_to
      const res1 = await worker.fetch(
        new Request('https://api.test/api/schedule?universityId=lnu&group=%D0%A4%D0%95%D0%9F-33%D1%81'),
        env
      );
      assert.equal(res1.status, 200);
      const body1 = (await res1.json()) as { cacheHit: boolean; stale: boolean; schedule: { lessons: unknown[]; coveredTo: string; coveredFrom: string; historyAvailableFrom?: string } };
      assert.equal(upstreamCalls, 1);
      assert.equal(body1.stale, false);
      assert.equal(body1.schedule.lessons.length, 0);
      assert.equal(body1.schedule.historyAvailableFrom, '2026-09-01');
      assert.ok(body1.schedule.coveredFrom > '2026-10-15', 'empty slice coveredFrom must not cover historical October lesson');
      assert.ok(body1.schedule.coveredTo >= todayIso, 'coveredTo must advance >= todayKyivIso');
      assert.equal(db.entries.length, 1, 'Historical October lesson must remain untouched');

      // 2nd request: must hit cache with 0 upstream calls!
      const res2 = await worker.fetch(
        new Request('https://api.test/api/schedule?universityId=lnu&group=%D0%A4%D0%95%D0%9F-33%D1%81'),
        env
      );
      assert.equal(res2.status, 200);
      const body2 = (await res2.json()) as { cacheHit: boolean; stale: boolean; schedule: { lessons: unknown[] } };
      assert.equal(upstreamCalls, 1, 'Second request MUST hit D1 cache without stampeding upstream');
      assert.equal(body2.cacheHit, true);
      assert.equal(body2.stale, false);
      assert.equal(body2.schedule.lessons.length, 0);
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});
