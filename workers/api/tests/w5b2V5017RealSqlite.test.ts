import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';
import { handleGetSchedule } from '../src/routes/universities';
import type { Env } from '../src/types';
import { RealSqliteD1 } from './helpers/realSqliteD1';
import { addDaysIso, getKyivIsoDate } from '../../../src/utils/academicCalendar';
import { mergeScheduleHistory } from '../../../src/hooks/scheduleCache';
import type { NormalizedSchedule } from '../../../src/integrations/universities/types';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'workers/api/migrations');

describe('Wave 5B.2 — V5-017 Independent Re-Verification on Real SQLite 3', () => {
  it('preserves autumn history, prevents stampede, preserves backfill markers & attendance, and rejects parser failures', async () => {
    const db = new RealSqliteD1(':memory:');
    try {
      db.applyMigrations(MIGRATIONS_DIR);

      const groupName = 'ФЕП-33с';
      const groupKey = `lnu:${groupName}`;
      const todayIso = getKyivIsoDate();
      const autumnDate = '2026-10-15';
      const oldSyncIso = new Date(Date.now() - 48 * 3600 * 1000).toISOString();

      // Seed university_groups + autumn lesson + history_backfill marker + user attendance
      db.sqlite.exec(`
        INSERT INTO university_groups (
          id, university_id, faculty_id, course, group_code, group_name, group_name_norm,
          last_synced_at, content_hash, schedule_source_type, covered_from, covered_to, created_at
        ) VALUES (
          '${groupKey}', 'lnu', '1005', 3, '${groupName}', '${groupName}', 'феп-33с',
          '${oldSyncIso}', 'old-autumn-hash', 'dated', '2026-09-01', '2026-11-30', '${oldSyncIso}'
        );
        INSERT INTO schedule_entries (
          id, group_id, lesson_id, lesson_date, day_of_week, pair_number,
          start_time, end_time, subject, lesson_type, teacher, room,
          building, subgroup, is_elective, status, updated_at
        ) VALUES (
          '${groupKey}|${autumnDate}|l-autumn-1', '${groupKey}', 'l-autumn-1', '${autumnDate}', 4, 2,
          '10:10', '11:30', 'Алгоритми та структури даних', 'Лекція', 'Проф. Іваненко', '111',
          NULL, NULL, 0, 'active', '${oldSyncIso}'
        );
        INSERT INTO schedule_sync_logs (id, group_id, status, entries_count, error_message, synced_at)
        VALUES ('log-backfill-1', '${groupKey}', 'success', 42, 'history_backfill:2026-09-01..2026-09-30', '${oldSyncIso}');
        INSERT INTO users (id, created_at, updated_at)
        VALUES ('u-v5017', '${oldSyncIso}', '${oldSyncIso}');
        INSERT INTO attendance_records (user_id, lesson_id, lesson_date, status, updated_at, device_id)
        VALUES ('u-v5017', 'l-autumn-1', '${autumnDate}', 'present', '${oldSyncIso}', 'dev-1');
      `);

      // Existing frontend cached autumn schedule
      const frontendCachedAutumn: NormalizedSchedule = {
        universityId: 'lnu',
        universityName: 'ЛНУ ім. Івана Франка',
        facultyId: '1005',
        groupId: groupName,
        groupName,
        fetchedAt: oldSyncIso,
        sourceType: 'dated',
        coveredFrom: '2026-09-01',
        coveredTo: '2026-11-30',
        historyAvailableFrom: '2026-09-01',
        lessons: [
          {
            id: 'l-autumn-1',
            date: autumnDate,
            dayOfWeek: 4,
            number: 2,
            startTime: '10:10',
            endTime: '11:30',
            subject: 'Алгоритми та структури даних',
            lessonType: 'Лекція',
            status: 'active',
            universityId: 'lnu',
          },
        ],
        warnings: [],
      };

      const env: Env = {
        DB: db.asD1(),
        SCHEDULE_CACHE_TTL_SECONDS: '21600',
        GROUPS_CACHE_TTL_SECONDS: '86400',
      };

      let upstreamCalls = 0;
      let upstreamMode: 'valid_empty' | 'parser_failure_html' = 'valid_empty';
      const origFetch = globalThis.fetch;

      globalThis.fetch = (async () => {
        upstreamCalls += 1;
        if (upstreamMode === 'parser_failure_html') {
          return new Response('<html><body><h1>502 Bad Gateway</h1></body></html>', {
            status: 502,
            headers: { 'Content-Type': 'text/html; charset=utf-8' },
          });
        }
        // Valid LNU timetable HTML page with no lessons in current active window
        const html =
          '<html><body><form name="timetable"><select name="faculty"></select><table class="table"><tbody></tbody></table></form></body></html>';
        return new Response(new TextEncoder().encode(html), {
          status: 200,
          headers: { 'content-type': 'text/html; charset=windows-1251' },
        });
      }) as typeof fetch;

      try {
        // 1. First request (stale cache) -> upstream returns confirmed valid empty winter window
        const res1 = await handleGetSchedule(
          new URL(`https://api.example/api/schedule?universityId=lnu&group=${encodeURIComponent(groupName)}`),
          env,
          {}
        );
        assert.equal(res1.status, 200);
        const body1 = (await res1.json()) as {
          cacheHit: boolean;
          stale: boolean;
          schedule: NormalizedSchedule;
        };
        assert.equal(upstreamCalls, 1);
        assert.equal(body1.cacheHit, false);
        assert.equal(body1.stale, false);
        assert.equal(body1.schedule.lessons.length, 0);
        assert.equal(body1.schedule.historyAvailableFrom, '2026-09-01');
        assert.ok(
          body1.schedule.coveredFrom && body1.schedule.coveredFrom > autumnDate,
          `Expected empty slice coveredFrom (${body1.schedule.coveredFrom}) > ${autumnDate}`
        );
        assert.ok(
          body1.schedule.coveredTo && body1.schedule.coveredTo >= todayIso,
          `Expected coveredTo (${body1.schedule.coveredTo}) >= ${todayIso}`
        );

        // Frontend merge with allowEmptySlice: true MUST preserve autumn lesson!
        const mergedAfterMiss = mergeScheduleHistory(frontendCachedAutumn, body1.schedule, {
          allowEmptySlice: true,
        });
        assert.equal(mergedAfterMiss.lessons.length, 1, 'Autumn lesson must survive empty winter slice merge');
        assert.equal(mergedAfterMiss.lessons[0].id, 'l-autumn-1');
        assert.equal(mergedAfterMiss.historyAvailableFrom, '2026-09-01');
        assert.ok(
          mergedAfterMiss.coveredRanges?.some((r) => r.from === '2026-09-01' && r.to === '2026-11-30'),
          'Disjoint autumn covered range must be preserved without falsely bridging unfetched gap'
        );
        assert.ok(mergedAfterMiss.coveredTo && mergedAfterMiss.coveredTo >= todayIso);

        // 2. Second request within TTL -> MUST hit D1 cache with 0 upstream calls (no stampede)
        const res2 = await handleGetSchedule(
          new URL(`https://api.example/api/schedule?universityId=lnu&group=${encodeURIComponent(groupName)}`),
          env,
          {}
        );
        assert.equal(res2.status, 200);
        const body2 = (await res2.json()) as {
          cacheHit: boolean;
          stale: boolean;
          schedule: NormalizedSchedule;
        };
        assert.equal(upstreamCalls, 1, 'Cache hit must not trigger upstream stampede');
        assert.equal(body2.cacheHit, true);
        assert.equal(body2.stale, false);
        assert.equal(body2.schedule.lessons.length, 0);
        // Because there was an unfetched gap (2026-11-30 .. 2026-12-06), D1 university_groups.covered_from
        // must NOT falsely bridge across the gap (reviewer V5-017 gap-guard invariant).
        assert.ok(
          body2.schedule.coveredFrom && body2.schedule.coveredFrom > autumnDate,
          `Cache-hit empty slice coveredFrom (${body2.schedule.coveredFrom}) must stay > ${autumnDate}`
        );
        const persistedMeta = db.sqlite
          .prepare(`SELECT covered_from, covered_to FROM university_groups WHERE id = ?`)
          .get(groupKey) as { covered_from: string; covered_to: string };
        assert.equal(
          persistedMeta.covered_from,
          body1.schedule.coveredFrom,
          'Disjoint empty winter window must not falsely claim contiguous coverage across unfetched gap'
        );

        // Frontend merge on cache hit MUST ALSO preserve autumn lesson!
        const mergedAfterHit = mergeScheduleHistory(mergedAfterMiss, body2.schedule, {
          allowEmptySlice: true,
        });
        assert.equal(mergedAfterHit.lessons.length, 1, 'Autumn lesson must survive cache-hit empty slice merge');
        assert.equal(mergedAfterHit.lessons[0].id, 'l-autumn-1');

        // 3. Verify SQLite database still holds autumn lesson, backfill marker, and attendance
        const entryCount = db.sqlite
          .prepare(`SELECT COUNT(*) AS c FROM schedule_entries WHERE group_id = ? AND lesson_date = ?`)
          .get(groupKey, autumnDate) as { c: number };
        assert.equal(entryCount.c, 1);

        const backfillMarker = db.sqlite
          .prepare(`SELECT COUNT(*) AS c FROM schedule_sync_logs WHERE group_id = ? AND error_message = 'history_backfill:2026-09-01..2026-09-30'`)
          .get(groupKey) as { c: number };
        assert.equal(backfillMarker.c, 1);

        const attendanceRow = db.sqlite
          .prepare(`SELECT status FROM attendance_records WHERE user_id = 'u-v5017' AND lesson_id = 'l-autumn-1'`)
          .get() as { status: string } | undefined;
        assert.equal(attendanceRow?.status, 'present');

        // 4. Parser / upstream failure on force=1 must NEVER be treated as valid empty or wipe autumn rows
        upstreamMode = 'parser_failure_html';
        const res3 = await handleGetSchedule(
          new URL(`https://api.example/api/schedule?universityId=lnu&group=${encodeURIComponent(groupName)}&force=1`),
          env,
          {}
        );
        assert.equal(upstreamCalls, 2);
        // Either 502 (no active rows in stale cache) or 200 stale:true, NEVER 200 stale:false valid empty
        if (res3.status === 200) {
          const body3 = (await res3.json()) as { stale: boolean };
          assert.equal(body3.stale, true, 'Upstream error must never return stale: false');
        } else {
          assert.equal(res3.status, 502);
        }
        const entryCountAfterErr = db.sqlite
          .prepare(`SELECT COUNT(*) AS c FROM schedule_entries WHERE group_id = ? AND lesson_date = ?`)
          .get(groupKey, autumnDate) as { c: number };
        assert.equal(entryCountAfterErr.c, 1, 'Upstream failure must never wipe autumn lessons');
      } finally {
        globalThis.fetch = origFetch;
      }
    } finally {
      db.close();
    }
  });
});
