import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  persistHistorySliceAtomically,
  persistScheduleWindowAtomically,
} from '../src/utils/schedulePersistence';
import { RealSqliteD1 } from './helpers/realSqliteD1';
import type { ScheduleLesson } from '../../../src/integrations/universities/types';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'workers/api/migrations');

function makeLesson(id: string, date: string, pair: number, subject: string): ScheduleLesson {
  return {
    id,
    date,
    dayOfWeek: 1,
    number: pair,
    startTime: '08:30',
    endTime: '09:50',
    subject,
    lessonType: 'lecture',
    status: 'active',
    universityId: 'lnu',
  };
}

function makePublishStmt(
  d1: D1Database,
  groupKey: string,
  contentHash: string,
  nowIso: string,
  coveredFrom: string,
  coveredTo: string
): D1PreparedStatement {
  return d1
    .prepare(
      `UPDATE university_groups
       SET content_hash = ?,
           last_synced_at = ?,
           schedule_source_type = 'dated',
           covered_from = ?,
           covered_to = ?
       WHERE id = ?
         AND (last_synced_at IS NULL OR last_synced_at <= ?)`
    )
    .bind(contentHash, nowIso, coveredFrom, coveredTo, groupKey, nowIso);
}

describe('Wave 5B.2 — V5-025 D1 Snapshot Concurrency on Real SQLite 3', () => {
  it('blocks stale refresh (T1 < T2) from overwriting rows OR regressing metadata watermark', async () => {
    const db = new RealSqliteD1(':memory:');
    try {
      db.applyMigrations(MIGRATIONS_DIR);
      const d1 = db.asD1();
      const groupKey = 'lnu:ФЕП-33с';
      const t1 = '2026-12-09T10:00:00.000Z';
      const t2 = '2026-12-09T10:00:05.000Z';

      db.sqlite.exec(`
        INSERT INTO university_groups (id, university_id, group_code, group_name, created_at)
        VALUES ('${groupKey}', 'lnu', 'ФЕП-33с', 'ФЕП-33с', '${t1}');
      `);

      // Newer refresh T2 commits first
      await persistScheduleWindowAtomically({
        db: d1,
        groupKey,
        lessons: [makeLesson('l-new', '2026-12-10', 1, 'Нова пара T2')],
        nowIso: t2,
        isDatedRefresh: true,
        coveredFrom: '2026-12-09',
        coveredTo: '2026-12-20',
        publishMetadataStmt: makePublishStmt(d1, groupKey, 'hash-t2', t2, '2026-12-09', '2026-12-20'),
      });

      // Older refresh T1 arrives late
      await persistScheduleWindowAtomically({
        db: d1,
        groupKey,
        lessons: [makeLesson('l-old', '2026-12-10', 1, 'Застаріла пара T1')],
        nowIso: t1,
        isDatedRefresh: true,
        coveredFrom: '2026-12-09',
        coveredTo: '2026-12-18',
        publishMetadataStmt: makePublishStmt(d1, groupKey, 'hash-t1', t1, '2026-12-09', '2026-12-18'),
      });

      const rows = db.sqlite
        .prepare(`SELECT lesson_id, subject FROM schedule_entries WHERE group_id = ?`)
        .all(groupKey) as Array<{ lesson_id: string; subject: string }>;
      assert.equal(rows.length, 1);
      assert.equal(rows[0].lesson_id, 'l-new');
      assert.equal(rows[0].subject, 'Нова пара T2');

      const meta = db.sqlite
        .prepare(`SELECT last_synced_at, content_hash, covered_to FROM university_groups WHERE id = ?`)
        .get(groupKey) as { last_synced_at: string; content_hash: string; covered_to: string };
      assert.equal(meta.last_synced_at, t2, 'Metadata watermark must not regress to T1');
      assert.equal(meta.content_hash, 'hash-t2');
      assert.equal(meta.covered_to, '2026-12-20');
    } finally {
      db.close();
    }
  });

  it('converges cleanly on identical-millisecond concurrent snapshots without duplicates or Frankenstein merges', async () => {
    const db = new RealSqliteD1(':memory:');
    try {
      db.applyMigrations(MIGRATIONS_DIR);
      const d1 = db.asD1();
      const groupKey = 'lnu:ФЕП-33с';
      const sameTs = '2026-12-09T12:00:00.000Z';

      db.sqlite.exec(`
        INSERT INTO university_groups (id, university_id, group_code, group_name, created_at)
        VALUES ('${groupKey}', 'lnu', 'ФЕП-33с', 'ФЕП-33с', '${sameTs}');
      `);

      const snapA = [
        makeLesson('l-1', '2026-12-10', 1, 'Snapshot A — 1'),
        makeLesson('l-2', '2026-12-10', 2, 'Snapshot A — 2'),
      ];
      const snapB = [
        makeLesson('l-1', '2026-12-10', 1, 'Snapshot B — 1'),
        makeLesson('l-3', '2026-12-10', 3, 'Snapshot B — 3'),
      ];

      await Promise.all([
        persistScheduleWindowAtomically({
          db: d1,
          groupKey,
          lessons: snapA,
          nowIso: sameTs,
          isDatedRefresh: true,
          coveredFrom: '2026-12-09',
          coveredTo: '2026-12-15',
          publishMetadataStmt: makePublishStmt(d1, groupKey, 'hash-a', sameTs, '2026-12-09', '2026-12-15'),
        }),
        persistScheduleWindowAtomically({
          db: d1,
          groupKey,
          lessons: snapB,
          nowIso: sameTs,
          isDatedRefresh: true,
          coveredFrom: '2026-12-09',
          coveredTo: '2026-12-15',
          publishMetadataStmt: makePublishStmt(d1, groupKey, 'hash-b', sameTs, '2026-12-09', '2026-12-15'),
        }),
      ]);

      const rows = db.sqlite
        .prepare(`SELECT lesson_id, subject FROM schedule_entries WHERE group_id = ? ORDER BY pair_number ASC`)
        .all(groupKey) as Array<{ lesson_id: string; subject: string }>;
      // Must be exact 1x of the winning snapshot (B), never 3 merged rows or 4 duplicates
      assert.equal(rows.length, 2);
      assert.deepEqual(
        rows.map((r) => r.lesson_id),
        ['l-1', 'l-3']
      );
    } finally {
      db.close();
    }
  });

  it('handles >400 schedule entries idempotently and rolls back single-batch failures atomically', async () => {
    const db = new RealSqliteD1(':memory:');
    try {
      db.applyMigrations(MIGRATIONS_DIR);
      const d1 = db.asD1();
      const groupKey = 'lnu:ФЕП-33с';
      const t1 = '2026-12-09T09:00:00.000Z';
      const t2 = '2026-12-09T10:00:00.000Z';

      db.sqlite.exec(`
        INSERT INTO university_groups (id, university_id, group_code, group_name, created_at)
        VALUES ('${groupKey}', 'lnu', 'ФЕП-33с', 'ФЕП-33с', '${t1}');
      `);

      // Seed 1 historical lesson outside window + 1 active lesson
      await persistScheduleWindowAtomically({
        db: d1,
        groupKey,
        lessons: [
          makeLesson('l-hist', '2026-09-15', 1, 'Історична осіння пара'),
          makeLesson('l-orig', '2026-12-10', 1, 'Оригінальна пара'),
        ],
        nowIso: t1,
        isDatedRefresh: true,
        coveredFrom: '2026-09-01',
        coveredTo: '2026-12-15',
        publishMetadataStmt: makePublishStmt(d1, groupKey, 'hash-1', t1, '2026-09-01', '2026-12-15'),
      });

      // Simulated failed single-batch transaction (invalid pair_number 99 violates CHECK 1..12)
      await assert.rejects(async () => {
        await persistScheduleWindowAtomically({
          db: d1,
          groupKey,
          lessons: [
            makeLesson('l-bad-1', '2026-12-10', 2, 'Валідна'),
            makeLesson('l-bad-2', '2026-12-10', 99, 'Невалідна пара'),
          ],
          nowIso: t2,
          isDatedRefresh: true,
          coveredFrom: '2026-12-09',
          coveredTo: '2026-12-15',
          publishMetadataStmt: makePublishStmt(d1, groupKey, 'hash-bad', t2, '2026-12-09', '2026-12-15'),
        });
      });

      // Original rows must remain untouched after rollback
      const afterRollback = db.sqlite
        .prepare(`SELECT lesson_id FROM schedule_entries WHERE group_id = ? ORDER BY lesson_date ASC`)
        .all(groupKey) as Array<{ lesson_id: string }>;
      assert.deepEqual(
        afterRollback.map((r) => r.lesson_id),
        ['l-hist', 'l-orig']
      );

      // Now write 450 lessons (>400 multi-batch fallback) in [2026-10-01..2026-12-20]
      const bigLessons: ScheduleLesson[] = [];
      for (let i = 0; i < 450; i += 1) {
        const dayOffset = Math.floor(i / 6);
        const d = new Date('2026-10-01T00:00:00Z');
        d.setUTCDate(d.getUTCDate() + dayOffset);
        const iso = d.toISOString().slice(0, 10);
        const pair = (i % 6) + 1;
        bigLessons.push(makeLesson(`l-big-${i}`, iso, pair, `Пара #${i}`));
      }

      const res = await persistScheduleWindowAtomically({
        db: d1,
        groupKey,
        lessons: bigLessons,
        nowIso: t2,
        isDatedRefresh: true,
        coveredFrom: '2026-10-01',
        coveredTo: '2026-12-20',
        publishMetadataStmt: makePublishStmt(d1, groupKey, 'hash-450', t2, '2026-10-01', '2026-12-20'),
      });
      assert.equal(res.singleBatch, false);
      assert.equal(res.writtenCount, 450);

      // Repeat same 450-lesson write (retry) -> exact 450 + 1 preserved Sept historical lesson = 451 total
      await persistScheduleWindowAtomically({
        db: d1,
        groupKey,
        lessons: bigLessons,
        nowIso: t2,
        isDatedRefresh: true,
        coveredFrom: '2026-10-01',
        coveredTo: '2026-12-20',
        publishMetadataStmt: makePublishStmt(d1, groupKey, 'hash-450', t2, '2026-10-01', '2026-12-20'),
      });
      const totalRows = db.sqlite
        .prepare(`SELECT COUNT(*) AS c FROM schedule_entries WHERE group_id = ?`)
        .get(groupKey) as { c: number };
      assert.equal(totalRows.c, 451, '450 active lessons + 1 preserved September historical lesson');
    } finally {
      db.close();
    }
  });

  it('eliminates legacy UUID rows and prevents 2x duplication on concurrent history backfills', async () => {
    const db = new RealSqliteD1(':memory:');
    try {
      db.applyMigrations(MIGRATIONS_DIR);
      const d1 = db.asD1();
      const groupKey = 'lnu:ФЕП-33с';
      const ts = '2026-12-09T11:00:00.000Z';

      db.sqlite.exec(`
        INSERT INTO university_groups (id, university_id, group_code, group_name, created_at)
        VALUES ('${groupKey}', 'lnu', 'ФЕП-33с', 'ФЕП-33с', '${ts}');
        INSERT INTO schedule_entries (
          id, group_id, lesson_id, lesson_date, day_of_week, pair_number,
          start_time, end_time, subject, lesson_type, status, updated_at
        ) VALUES (
          'legacy-random-uuid-1111', '${groupKey}', 'l-sep-1', '2026-09-10', 4, 1,
          '08:30', '09:50', 'Стара UUID пара', 'lecture', 'active', '2026-09-10T08:00:00.000Z'
        );
      `);

      const histLessons = [
        makeLesson('l-sep-1', '2026-09-10', 1, 'Вереснева пара 1'),
        makeLesson('l-sep-2', '2026-09-11', 2, 'Вереснева пара 2'),
      ];

      await Promise.all([
        persistHistorySliceAtomically({
          db: d1,
          groupKey,
          lessons: histLessons,
          nowIso: ts,
          from: '2026-09-01',
          to: '2026-09-30',
          postStmts: [],
        }),
        persistHistorySliceAtomically({
          db: d1,
          groupKey,
          lessons: histLessons,
          nowIso: ts,
          from: '2026-09-01',
          to: '2026-09-30',
          postStmts: [],
        }),
      ]);

      const rows = db.sqlite
        .prepare(`SELECT id, lesson_id FROM schedule_entries WHERE group_id = ? ORDER BY lesson_date ASC`)
        .all(groupKey) as Array<{ id: string; lesson_id: string }>;
      assert.equal(rows.length, 2, 'Concurrent history backfills must leave exact 1x rows and prune legacy UUID row');
      assert.ok(rows.every((r) => r.id.startsWith(`${groupKey}|`)), 'Rows must use deterministic PK');
    } finally {
      db.close();
    }
  });
});
