import assert from 'node:assert/strict';
import test from 'node:test';
import { webcrypto } from 'node:crypto';
import worker from '../src/index';
import type { Env } from '../src/types';

if (!globalThis.crypto) {
  (globalThis as unknown as { crypto: Crypto }).crypto = webcrypto as unknown as Crypto;
}

const ORIGIN = 'https://uni-schedule-opal.vercel.app';

interface GroupRow {
  id: string;
  university_id: string;
  faculty_id: string | null;
  course: number | null;
  group_code: string;
  group_name: string;
  content_hash: string | null;
  last_synced_at: string | null;
  schedule_source_type: 'dated' | 'recurring' | null;
  covered_from: string | null;
  covered_to: string | null;
  created_at: string;
}

interface EntryRow {
  id: string;
  group_id: string;
  lesson_id: string;
  lesson_date: string | null;
  day_of_week: number;
  pair_number: number;
  start_time: string;
  end_time: string;
  subject: string;
  lesson_type: string;
  teacher: string | null;
  room: string | null;
  building: string | null;
  subgroup: number | null;
  is_elective: number;
  status: string;
  updated_at: string;
  elective_key: string | null;
  track_number: number | null;
  week_type: string | null;
  group_label: string | null;
}

class MockHistoryD1 {
  public groups = new Map<string, GroupRow>();
  public entries: EntryRow[] = [];
  public syncLogs: Array<{ group_id: string; status: string; entries_count: number; error_message: string | null }> = [];

  public prepare(sql: string) {
    const self = this;
    const norm = sql.replace(/\s+/g, ' ').trim();
    const makeStmt = (params: unknown[]) => ({
      bind(...args: unknown[]) {
        return makeStmt(args);
      },
      async first<T>() {
        const res = await this.all<T>();
        return res.results[0] ?? null;
      },
      async all<T>() {
        if (norm.startsWith('SELECT') && norm.includes('FROM schedule_sync_logs')) {
          const gid = String(params[0]);
          const marker = String(params[1]);
          const hit = self.syncLogs.some((l) => l.group_id === gid && l.status === 'success' && l.error_message === marker);
          return { results: (hit ? [{ hit: 1 }] : []) as T[] };
        }
        if (norm.startsWith('SELECT') && norm.includes('FROM rate_limits')) {
          return { results: [] as T[] };
        }
        if (norm.startsWith('SELECT') && norm.includes('FROM university_groups')) {
          if (norm.includes('WHERE university_id = ?')) {
            return { results: Array.from(self.groups.values()) as T[] };
          }
          const found = params
            .map((p) => self.groups.get(String(p)))
            .filter((r): r is GroupRow => Boolean(r));
          return { results: found as T[] };
        }
        if (norm.startsWith('SELECT') && norm.includes('FROM schedule_entries')) {
          const gid = String(params[0]);
          let rows = self.entries.filter((e) => e.group_id === gid);
          if (norm.includes('lesson_date >= ? AND lesson_date <= ?')) {
            const minD = String(params[1]);
            const maxD = String(params[2]);
            rows = rows.filter((e) => e.lesson_date !== null && e.lesson_date >= minD && e.lesson_date <= maxD);
          } else if (norm.includes('lesson_date >= ?')) {
            const minD = String(params[1]);
            rows = rows.filter((e) => e.lesson_date === null || e.lesson_date >= minD);
          } else if (norm.includes("lesson_date = '2026-11-26'")) {
            rows = rows.filter((e) => e.lesson_date === '2026-11-26');
          }
          rows.sort((a, b) => (a.lesson_date ?? '').localeCompare(b.lesson_date ?? '') || a.pair_number - b.pair_number);
          return { results: rows as T[] };
        }
        return { results: [] as T[] };
      },
      async run() {
        if (norm.startsWith('INSERT INTO rate_limits') || norm.startsWith('DELETE FROM rate_limits')) {
          return { success: true };
        }
        if (norm.startsWith('INSERT OR IGNORE INTO university_groups') || norm.startsWith('INSERT INTO university_groups')) {
          const id = String(params[0]);
          if (!self.groups.has(id)) {
            self.groups.set(id, {
              id,
              university_id: String(params[1] ?? 'lnu'),
              faculty_id: (params[2] as string | null) ?? null,
              course: (params[3] as number | null) ?? null,
              group_code: String(params[4] ?? ''),
              group_name: String(params[5] ?? ''),
              content_hash: null,
              last_synced_at: null,
              schedule_source_type: 'dated',
              covered_from: null,
              covered_to: null,
              created_at: String(params[6] ?? new Date().toISOString()),
            });
          }
          return { success: true };
        }
        if (norm.startsWith('UPDATE university_groups')) {
          const id = String(params[params.length - 1]);
          const row = self.groups.get(id);
          if (row) {
            if (norm.includes('content_hash')) {
              if (params[0]) row.faculty_id = String(params[0]);
              if (params[1] != null) row.course = Number(params[1]);
              row.content_hash = String(params[2]);
              row.last_synced_at = String(params[3]);
              row.schedule_source_type = params[4] as 'dated' | 'recurring';
              row.covered_from = (params[5] as string | null) ?? row.covered_from;
              row.covered_to = (params[6] as string | null) ?? row.covered_to;
            } else {
              if (params[0]) row.faculty_id = String(params[0]);
              if (params[1] != null) row.course = Number(params[1]);
              if (params[2]) row.covered_from = String(params[2]);
              if (params[3]) row.covered_to = String(params[3]);
            }
          }
          return { success: true };
        }
        if (norm.startsWith('INSERT INTO schedule_entries')) {
          self.entries.push({
            id: String(params[0]),
            group_id: String(params[1]),
            lesson_id: String(params[2]),
            lesson_date: (params[3] as string | null) ?? null,
            day_of_week: Number(params[4]),
            pair_number: Number(params[5]),
            start_time: String(params[6]),
            end_time: String(params[7]),
            subject: String(params[8]),
            lesson_type: String(params[9]),
            teacher: (params[10] as string | null) ?? null,
            room: (params[11] as string | null) ?? null,
            building: (params[12] as string | null) ?? null,
            subgroup: (params[13] as number | null) ?? null,
            is_elective: Number(params[14] ?? 0),
            status: String(params[15] ?? 'active'),
            updated_at: String(params[16]),
            elective_key: (params[17] as string | null) ?? null,
            track_number: (params[18] as number | null) ?? null,
            week_type: (params[19] as string | null) ?? null,
            group_label: (params[20] as string | null) ?? null,
          });
          return { success: true };
        }
        if (norm.startsWith('DELETE FROM schedule_entries')) {
          const gid = String(params[0]);
          const ts = String(params[1]);
          if (norm.includes('lesson_date >= ? AND lesson_date <= ?')) {
            const from = String(params[2]);
            const to = String(params[3]);
            self.entries = self.entries.filter(
              (e) =>
                !(
                  e.group_id === gid &&
                  e.updated_at !== ts &&
                  e.lesson_date !== null &&
                  e.lesson_date >= from &&
                  e.lesson_date <= to
                )
            );
          } else if (norm.includes('updated_at = ?')) {
            self.entries = self.entries.filter((e) => !(e.group_id === gid && e.updated_at === ts));
          }
          return { success: true };
        }
        if (norm.startsWith('INSERT INTO schedule_sync_logs')) {
          self.syncLogs.push({
            group_id: String(params[1]),
            status: norm.includes("'success'") ? 'success' : 'error',
            entries_count: Number(params[2] ?? 0),
            error_message: (params[3] as string | null) ?? null,
          });
          return { success: true };
        }
        return { success: true };
      },
    });
    return makeStmt([]);
  }

  public async batch(stmts: Array<{ run: () => Promise<unknown> }>) {
    const out = [];
    for (const s of stmts) out.push(await s.run());
    return out;
  }
}

function makeEnv(db: MockHistoryD1): Env {
  return {
    DB: db as unknown as D1Database,
    ALLOWED_ORIGINS: ORIGIN,
    SCHEDULE_CACHE_TTL_SECONDS: '21600',
    GROUPS_CACHE_TTL_SECONDS: '86400',
    REQUIRE_TOKEN_PEPPER: 'true',
    TOKEN_PEPPER: 'test-pepper-secret-value-123456',
  };
}

function makeLnuHtml(dateDdMmYyyy: string, subject: string): ArrayBuffer {
  const html = `
    <html><body>
      <h4>${dateDdMmYyyy} <small>Понеділок</small></h4>
      <table>
        <tr><td>1</td><td>08:30<br>09:50</td><td>${subject} (Л)<br>Іваненко І.І.<br>ауд. 101</td></tr>
      </table>
    </body></html>
  `;
  return new TextEncoder().encode(html).buffer;
}

test('v4.3.2.1 /api/schedule/history validates bounds, deduplicates parallel fetches, preserves active window, and keeps /api/schedule slim', async (t) => {
  // The fixture is active through Dec 13. Do not let the host date expire it.
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-05T10:00:00Z') });
  const db = new MockHistoryD1();
  const env = makeEnv(db);
  const nowIso = new Date().toISOString();

  const groupKey = 'lnu:ФЕП-33с';
  db.groups.set(groupKey, {
    id: groupKey,
    university_id: 'lnu',
    faculty_id: '1005',
    course: 3,
    group_code: 'ФЕП-33с',
    group_name: 'ФЕП-33с',
    content_hash: 'h1',
    last_synced_at: nowIso,
    schedule_source_type: 'dated',
    covered_from: '2026-11-23',
    covered_to: '2026-12-13',
    created_at: nowIso,
  });
  db.entries.push({
    id: 'act-1',
    group_id: groupKey,
    lesson_id: 'lnu_active_1',
    lesson_date: '2026-11-26',
    day_of_week: 4,
    pair_number: 1,
    start_time: '08:30',
    end_time: '09:50',
    subject: 'Active Lesson',
    lesson_type: 'Л',
    teacher: null,
    room: null,
    building: null,
    subgroup: null,
    is_elective: 0,
    status: 'active',
    updated_at: nowIso,
    elective_key: null,
    track_number: null,
    week_type: null,
    group_label: null,
  });

  // 1. Validation: out of semester bounds & > 45 days rejected with 400
  const badBoundsRes = await worker.fetch(
    new Request('https://api.example.com/api/schedule/history?universityId=lnu&facultyId=1005&group=%D0%A4%D0%95%D0%9F-33%D1%81&from=2026-08-01&to=2026-08-15', {
      headers: { Origin: ORIGIN },
    }),
    env
  );
  assert.equal(badBoundsRes.status, 400);

  const tooWideRes = await worker.fetch(
    new Request('https://api.example.com/api/schedule/history?universityId=lnu&facultyId=1005&group=%D0%A4%D0%95%D0%9F-33%D1%81&from=2026-09-01&to=2026-11-22', {
      headers: { Origin: ORIGIN },
    }),
    env
  );
  assert.equal(tooWideRes.status, 400);

  // 2. Concurrent parallel backfill requests -> deduplicated into 1 upstream fetch!
  let upstreamCalls = 0;
  let shouldFailUpstream = false;
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    upstreamCalls += 1;
    await new Promise((r) => setTimeout(r, 20));
    if (shouldFailUpstream) {
      return new Response('Upstream error', { status: 503 });
    }
    return new Response(makeLnuHtml('10.11.2026', 'History Nov Subject'), {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=windows-1251' },
    });
  }) as typeof fetch;

  try {
    const novUrl =
      'https://api.example.com/api/schedule/history?universityId=lnu&facultyId=1005&group=%D0%A4%D0%95%D0%9F-33%D1%81&from=2026-11-01&to=2026-11-22';
    const [r1, r2] = await Promise.all([
      worker.fetch(new Request(novUrl, { headers: { Origin: ORIGIN } }), env),
      worker.fetch(new Request(novUrl, { headers: { Origin: ORIGIN } }), env),
    ]);
    assert.equal(r1.status, 200, await r1.clone().text());
    assert.equal(r2.status, 200);
    assert.equal(upstreamCalls, 1, 'Parallel requests for same group+month MUST share 1 upstream call');

    // 3. Repeated request -> D1 cacheHit=true, 0 extra upstream calls!
    const r3 = await worker.fetch(new Request(novUrl, { headers: { Origin: ORIGIN } }), env);
    assert.equal(r3.status, 200);
    const body3 = (await r3.json()) as { cacheHit: boolean; fetchedFromUpstream: boolean };
    assert.equal(body3.cacheHit, true);
    assert.equal(body3.fetchedFromUpstream, false);
    assert.equal(upstreamCalls, 1);

    // 4. Upstream failure for October -> returns 502 and does NOT advance covered_from!
    shouldFailUpstream = true;
    const octUrl =
      'https://api.example.com/api/schedule/history?universityId=lnu&facultyId=1005&group=%D0%A4%D0%95%D0%9F-33%D1%81&from=2026-10-01&to=2026-10-31';
    const rFail = await worker.fetch(new Request(octUrl, { headers: { Origin: ORIGIN } }), env);
    assert.equal(rFail.status, 502);
    assert.equal(db.groups.get(groupKey)?.covered_from, '2026-11-01');

    // 5. Active window preserved + standard /api/schedule returns slim active window with historyAvailableFrom
    assert.equal(db.entries.some((e) => e.lesson_id === 'lnu_active_1' && e.lesson_date === '2026-11-26'), true);
    const stdRes = await worker.fetch(
      new Request('https://api.example.com/api/schedule?universityId=lnu&facultyId=1005&group=%D0%A4%D0%95%D0%9F-33%D1%81', {
        headers: { Origin: ORIGIN },
      }),
      env
    );
    assert.equal(stdRes.status, 200);
    const stdBody = (await stdRes.json()) as {
      schedule: { historyAvailableFrom?: string; lessons: Array<{ date?: string }> };
    };
    assert.equal(stdBody.schedule.historyAvailableFrom, '2026-11-01');
    assert.equal(
      stdBody.schedule.lessons.some((l) => l.date === '2026-11-10'),
      false,
      'Standard /api/schedule must not return old >14d historical lessons on every sync'
    );
  } finally {
    globalThis.fetch = origFetch;
  }
});
