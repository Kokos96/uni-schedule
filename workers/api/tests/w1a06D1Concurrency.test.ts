import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildDeterministicScheduleEntryId,
  persistScheduleWindowAtomically,
} from '../src/utils/schedulePersistence';
import type { ScheduleLesson } from '../../../src/integrations/universities/types';

interface EntryRow {
  id: string;
  group_id: string;
  lesson_id: string;
  lesson_date: string | null;
  subject: string;
  updated_at: string;
}

/** Transactional in-memory SQLite-like D1 mock for testing concurrent schedule writes. */
class TransactionalScheduleMockD1 {
  rows = new Map<string, EntryRow>();
  metadataUpdatedCount = 0;
  failOnStatementIndex: number | null = null;

  prepare(sql: string) {
    let args: unknown[] = [];
    return {
      sql,
      bind(...b: unknown[]) {
        args = b;
        return this;
      },
      getArgs: () => args,
      async run() {
        return { success: true };
      },
    };
  }

  async batch(stmts: Array<{ sql: string; getArgs: () => unknown[] }>) {
    // Snapshot for atomic rollback on partial failure (models Cloudflare D1 implicit transaction)
    const snapshot = new Map<string, EntryRow>();
    for (const [k, v] of this.rows.entries()) snapshot.set(k, { ...v });
    const prevMeta = this.metadataUpdatedCount;

    try {
      for (let i = 0; i < stmts.length; i += 1) {
        if (this.failOnStatementIndex === i) {
          throw new Error('SIMULATED_D1_WRITE_FAILURE');
        }
        const s = stmts[i]!;
        const norm = s.sql.replace(/\s+/g, ' ').trim();
        const a = s.getArgs();
        if (norm.startsWith('INSERT INTO schedule_entries')) {
          const id = String(a[0]);
          const group_id = String(a[1]);
          const lesson_id = String(a[2]);
          const lesson_date = a[3] === null ? null : String(a[3]);
          const subject = String(a[8]);
          const updated_at = String(a[16]);
          const existing = this.rows.get(id);
          if (!existing || updated_at >= existing.updated_at) {
            this.rows.set(id, { id, group_id, lesson_id, lesson_date, subject, updated_at });
          }
        } else if (norm.startsWith('DELETE FROM schedule_entries')) {
          const groupId = String(a[0]);
          const cutoff = String(a[1]);
          const from = a[2] ? String(a[2]) : null;
          const to = a[3] ? String(a[3]) : null;
          for (const [k, row] of this.rows.entries()) {
            if (row.group_id !== groupId) continue;
            if (!(row.updated_at < cutoff)) continue;
            if (from && to && row.lesson_date !== null && (row.lesson_date < from || row.lesson_date > to)) {
              continue;
            }
            this.rows.delete(k);
          }
        } else if (norm.startsWith('UPDATE university_groups')) {
          this.metadataUpdatedCount += 1;
        }
      }
      return [];
    } catch (err) {
      // Atomic rollback!
      this.rows = snapshot;
      this.metadataUpdatedCount = prevMeta;
      throw err;
    }
  }
}

function makeLesson(id: string, date: string, subject: string): ScheduleLesson {
  return {
    id,
    date,
    dayOfWeek: 1,
    number: 1,
    startTime: '08:30',
    endTime: '09:50',
    subject,
    lessonType: 'lecture',
    status: 'active',
  };
}

describe('W1A-06 (V5-025): Concurrent D1 Schedule Writes & Atomic Replacement', () => {
  it('handles simultaneous refreshes (same-ms and staggered) with zero wiping and zero 2x duplication', async () => {
    const db = new TransactionalScheduleMockD1();
    const lessons = [
      makeLesson('l1', '2026-12-08', 'Алгоритми'),
      makeLesson('l2', '2026-12-09', 'Бази даних'),
    ];
    const pub = db.prepare('UPDATE university_groups SET last_synced_at = ? WHERE id = ?').bind('T', 'lnu:ФЕП-33с');

    // Same-ms concurrent writes
    await Promise.all([
      persistScheduleWindowAtomically({
        db: db as unknown as D1Database,
        groupKey: 'lnu:ФЕП-33с',
        lessons,
        nowIso: '2026-12-08T10:00:00.000Z',
        isDatedRefresh: true,
        coveredFrom: '2026-12-05',
        coveredTo: '2026-12-20',
        publishMetadataStmt: pub as unknown as D1PreparedStatement,
      }),
      persistScheduleWindowAtomically({
        db: db as unknown as D1Database,
        groupKey: 'lnu:ФЕП-33с',
        lessons,
        nowIso: '2026-12-08T10:00:00.000Z',
        isDatedRefresh: true,
        coveredFrom: '2026-12-05',
        coveredTo: '2026-12-20',
        publishMetadataStmt: pub as unknown as D1PreparedStatement,
      }),
    ]);

    assert.equal(db.rows.size, 2, 'Same-ms concurrent writes must produce exact 1x rows (no 2x duplication)');
  });

  it('prevents a stale refresh finishing AFTER a newer refresh from wiping or overwriting newer rows', async () => {
    const db = new TransactionalScheduleMockD1();
    const pub = db.prepare('UPDATE university_groups SET last_synced_at = ? WHERE id = ?').bind('T', 'lnu:ФЕП-33с');

    // Newer refresh (T2) commits first with updated subject + new lesson l3
    await persistScheduleWindowAtomically({
      db: db as unknown as D1Database,
      groupKey: 'lnu:ФЕП-33с',
      lessons: [
        makeLesson('l1', '2026-12-08', 'Алгоритми (оновлено T2)'),
        makeLesson('l3', '2026-12-10', 'Нова пара T2'),
      ],
      nowIso: '2026-12-08T10:00:05.000Z',
      isDatedRefresh: true,
      coveredFrom: '2026-12-05',
      coveredTo: '2026-12-20',
      publishMetadataStmt: pub as unknown as D1PreparedStatement,
    });

    // Stale refresh (T1 < T2) arrives late with old subject and without l3
    await persistScheduleWindowAtomically({
      db: db as unknown as D1Database,
      groupKey: 'lnu:ФЕП-33с',
      lessons: [makeLesson('l1', '2026-12-08', 'Алгоритми (стара T1)')],
      nowIso: '2026-12-08T10:00:01.000Z',
      isDatedRefresh: true,
      coveredFrom: '2026-12-05',
      coveredTo: '2026-12-20',
      publishMetadataStmt: pub as unknown as D1PreparedStatement,
    });

    assert.equal(db.rows.size, 2, 'Stale T1 refresh must NOT delete T2 lesson l3');
    const l1Key = buildDeterministicScheduleEntryId('lnu:ФЕП-33с', makeLesson('l1', '2026-12-08', ''));
    assert.equal(db.rows.get(l1Key)?.subject, 'Алгоритми (оновлено T2)', 'Stale T1 must NOT overwrite newer T2 row');
  });

  it('rolls back atomically on partial write failure without losing prior valid snapshot', async () => {
    const db = new TransactionalScheduleMockD1();
    const pub = db.prepare('UPDATE university_groups SET last_synced_at = ? WHERE id = ?').bind('T', 'lnu:ФЕП-33с');

    await persistScheduleWindowAtomically({
      db: db as unknown as D1Database,
      groupKey: 'lnu:ФЕП-33с',
      lessons: [makeLesson('l1', '2026-12-08', 'Стабільна пара')],
      nowIso: '2026-12-08T10:00:00.000Z',
      isDatedRefresh: true,
      coveredFrom: '2026-12-05',
      coveredTo: '2026-12-20',
      publishMetadataStmt: pub as unknown as D1PreparedStatement,
    });

    db.failOnStatementIndex = 1; // Fail mid-batch
    await assert.rejects(
      () =>
        persistScheduleWindowAtomically({
          db: db as unknown as D1Database,
          groupKey: 'lnu:ФЕП-33с',
          lessons: [
            makeLesson('l1', '2026-12-08', 'Часткова пара'),
            makeLesson('l2', '2026-12-09', 'Інша пара'),
          ],
          nowIso: '2026-12-08T10:05:00.000Z',
          isDatedRefresh: true,
          coveredFrom: '2026-12-05',
          coveredTo: '2026-12-20',
          publishMetadataStmt: pub as unknown as D1PreparedStatement,
        }),
      /SIMULATED_D1_WRITE_FAILURE/
    );

    assert.equal(db.rows.size, 1, 'Failed batch must roll back completely');
    const l1Key = buildDeterministicScheduleEntryId('lnu:ФЕП-33с', makeLesson('l1', '2026-12-08', ''));
    assert.equal(db.rows.get(l1Key)?.subject, 'Стабільна пара', 'Prior valid snapshot preserved');
  });
});
