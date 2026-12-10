import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';
import type { ScheduleLesson } from '../../../src/integrations/universities/types';
import { persistScheduleWindowAtomically } from '../src/utils/schedulePersistence';
import { RealSqliteD1 } from './helpers/realSqliteD1';

const MIGRATIONS_DIR = path.join(process.cwd(), 'workers/api/migrations');

function makeLesson(id: string, date: string, pairNumber: number, subject: string): ScheduleLesson {
  return {
    id, universityId: 'lnu',
    date,
    dayOfWeek: 1,
    number: pairNumber,
    startTime: '08:30',
    endTime: '09:50',
    subject,
    lessonType: 'lecture',
    teacher: 'Prof. Test',
    room: '101',
    building: 'Main',
    subgroup: undefined,
    isElective: false,
    status: 'active',
  };
}

function makePublishStmt(
  d1: D1Database,
  groupKey: string,
  nowIso: string,
  coveredFrom: string,
  coveredTo: string
): D1PreparedStatement {
  return d1
    .prepare(
      `UPDATE university_groups
       SET last_synced_at = CASE WHEN last_synced_at IS NULL OR last_synced_at <= ? THEN ? ELSE last_synced_at END,
           schedule_source_type = 'dated',
           covered_from = COALESCE(covered_from, ?),
           covered_to = CASE WHEN covered_to IS NULL OR covered_to < ? THEN ? ELSE covered_to END
       WHERE id = ?`
    )
    .bind(nowIso, nowIso, coveredFrom, coveredTo, coveredTo, groupKey);
}

function setupRealDbWithGroup(groupId: string): RealSqliteD1 {
  const db = new RealSqliteD1(':memory:');
  db.applyMigrations(MIGRATIONS_DIR, '0011_academic_calendar_session.sql');
  db.sqlite
    .prepare(
      `INSERT INTO university_groups (id, university_id, faculty_id, course, group_code, group_name, created_at)
       VALUES (?, 'lnu', '1004', 1, ?, ?, '2026-09-01T00:00:00.000Z')`
    )
    .run(groupId, groupId, groupId);
  return db;
}

describe('Wave 1A/1B Follow-Up (V5-025): Real SQLite 3 D1 concurrency & batch semantics', () => {
  it('converges to exact 1x snapshot under identical timestamps, stale refresh, valid empty snapshot, legacy rows, >400 lessons, and batch rollback', async () => {
    const groupId = 'lnu:TEST-11';
    const db = setupRealDbWithGroup(groupId);
    const d1 = db.asD1();

    try {
      // 1. Seed legacy random-UUID row before deterministic IDs
      db.sqlite
        .prepare(
          `INSERT INTO schedule_entries (
             id, group_id, lesson_id, lesson_date, day_of_week, pair_number,
             start_time, end_time, subject, lesson_type, is_elective, status, updated_at
           ) VALUES ('legacy-random-uuid', ?, 'l_legacy', '2026-12-08', 2, 1, '08:30', '09:50', 'Legacy', 'lecture', 0, 'active', '2026-12-01T00:00:00.000Z')`
        )
        .run(groupId);

      // 2. Identical timestamp (t1) with two different snapshots -> LWW converges cleanly with 0 duplicates
      const t1 = '2026-12-08T10:00:00.000Z';
      const snapA = [makeLesson('l1', '2026-12-08', 1, 'Math A'), makeLesson('l2', '2026-12-08', 2, 'Algo A')];
      const snapB = [makeLesson('l1', '2026-12-08', 1, 'Math B'), makeLesson('l3', '2026-12-08', 3, 'Phys B')];

      await persistScheduleWindowAtomically({
        db: d1,
        groupKey: groupId,
        lessons: snapA,
        nowIso: t1,
        isDatedRefresh: true,
        coveredFrom: '2026-12-05',
        coveredTo: '2026-12-22',
        publishMetadataStmt: makePublishStmt(d1, groupId, t1, '2026-12-05', '2026-12-22'),
      });
      await persistScheduleWindowAtomically({
        db: d1,
        groupKey: groupId,
        lessons: snapB,
        nowIso: t1,
        isDatedRefresh: true,
        coveredFrom: '2026-12-05',
        coveredTo: '2026-12-22',
        publishMetadataStmt: makePublishStmt(d1, groupId, t1, '2026-12-05', '2026-12-22'),
      });

      const afterSameMs = db.sqlite
        .prepare(`SELECT lesson_id, subject FROM schedule_entries WHERE group_id = ? ORDER BY lesson_id`)
        .all(groupId) as Array<{ lesson_id: string; subject: string }>;
      assert.deepEqual(
        afterSameMs.map((r) => `${r.lesson_id}:${r.subject}`),
        ['l1:Math B', 'l3:Phys B'],
        'Identical-ms second snapshot must replace first cleanly and sweep legacy row'
      );

      // 3. Newer refresh (t2) deletes l3; stale refresh (t0 < t2) MUST NOT resurrect l3 or overwrite t2!
      const t2 = '2026-12-08T10:05:00.000Z';
      await persistScheduleWindowAtomically({
        db: d1,
        groupKey: groupId,
        lessons: [makeLesson('l1', '2026-12-08', 1, 'Math T2')],
        nowIso: t2,
        isDatedRefresh: true,
        coveredFrom: '2026-12-05',
        coveredTo: '2026-12-22',
        publishMetadataStmt: makePublishStmt(d1, groupId, t2, '2026-12-05', '2026-12-22'),
      });

      const t0 = '2026-12-08T10:01:00.000Z';
      await persistScheduleWindowAtomically({
        db: d1,
        groupKey: groupId,
        lessons: [makeLesson('l1', '2026-12-08', 1, 'Math Stale'), makeLesson('l3', '2026-12-08', 3, 'Resurrected!')],
        nowIso: t0,
        isDatedRefresh: true,
        coveredFrom: '2026-12-05',
        coveredTo: '2026-12-22',
        publishMetadataStmt: makePublishStmt(d1, groupId, t0, '2026-12-05', '2026-12-22'),
      });

      const afterStale = db.sqlite
        .prepare(`SELECT lesson_id, subject FROM schedule_entries WHERE group_id = ? ORDER BY lesson_id`)
        .all(groupId) as Array<{ lesson_id: string; subject: string }>;
      assert.deepEqual(
        afterStale.map((r) => `${r.lesson_id}:${r.subject}`),
        ['l1:Math T2'],
        'Stale refresh t0 < t2 must NOT resurrect deleted row l3 or overwrite Math T2'
      );

      // 4. Valid empty snapshot (t3 > t2) clears active window cleanly and updates last_synced_at
      const t3 = '2026-12-08T10:10:00.000Z';
      await persistScheduleWindowAtomically({
        db: d1,
        groupKey: groupId,
        lessons: [],
        nowIso: t3,
        isDatedRefresh: true,
        coveredFrom: '2026-12-05',
        coveredTo: '2027-01-05',
        publishMetadataStmt: makePublishStmt(d1, groupId, t3, '2026-12-05', '2027-01-05'),
      });
      const countAfterEmpty = (
        db.sqlite.prepare(`SELECT COUNT(*) AS c FROM schedule_entries WHERE group_id = ?`).get(groupId) as { c: number }
      ).c;
      assert.equal(countAfterEmpty, 0, 'Valid empty snapshot must clear old active window rows');
      const meta = db.sqlite
        .prepare(`SELECT last_synced_at, covered_from, covered_to FROM university_groups WHERE id = ?`)
        .get(groupId) as { last_synced_at: string; covered_from: string; covered_to: string };
      assert.equal(meta.last_synced_at, t3);
      assert.equal(meta.covered_to, '2027-01-05');

      // 5. >400 lessons window (420 lessons across multiple D1 batches)
      const t4 = '2026-12-08T10:15:00.000Z';
      const bigWindow: ScheduleLesson[] = [];
      for (let i = 0; i < 420; i += 1) {
        const day = String((i % 28) + 1).padStart(2, '0');
        bigWindow.push(makeLesson(`big_${i}`, `2027-02-${day}`, (i % 6) + 1, `Subject ${i}`));
      }
      const bigRes = await persistScheduleWindowAtomically({
        db: d1,
        groupKey: groupId,
        lessons: bigWindow,
        nowIso: t4,
        isDatedRefresh: true,
        coveredFrom: '2027-02-01',
        coveredTo: '2027-02-28',
        publishMetadataStmt: makePublishStmt(d1, groupId, t4, '2027-02-01', '2027-02-28'),
      });
      assert.equal(bigRes.writtenCount, 420);
      assert.equal(bigRes.singleBatch, false);
      const bigCount = (
        db.sqlite.prepare(`SELECT COUNT(*) AS c FROM schedule_entries WHERE group_id = ?`).get(groupId) as { c: number }
      ).c;
      assert.equal(bigCount, 420, 'Must persist exact 420 lessons across chunked D1 batches');

      // 6. Partial write failure inside single-batch transaction rolls back atomically (0 corrupted rows)
      const t5 = '2026-12-08T10:20:00.000Z';
      await assert.rejects(() =>
        persistScheduleWindowAtomically({
          db: d1,
          groupKey: groupId,
          lessons: [makeLesson('l_fail', '2027-02-01', 1, 'Should Rollback')],
          nowIso: t5,
          isDatedRefresh: true,
          coveredFrom: '2027-02-01',
          coveredTo: '2027-02-28',
          // Invalid SQL in publishMetadataStmt triggers SQLite transaction rollback
          publishMetadataStmt: d1.prepare(`UPDATE nonexistent_table SET x = 1`),
        })
      );
      const countAfterRollback = (
        db.sqlite.prepare(`SELECT COUNT(*) AS c FROM schedule_entries WHERE group_id = ?`).get(groupId) as { c: number }
      ).c;
      assert.equal(countAfterRollback, 420, 'Failed single-batch transaction must roll back cleanly');
    } finally {
      db.close();
    }
  });
});
