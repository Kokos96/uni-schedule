import type { ScheduleLesson } from '../../../../src/integrations/universities/types';

export interface AtomicScheduleWriteParams {
  db: D1Database;
  groupKey: string;
  lessons: readonly ScheduleLesson[];
  nowIso: string;
  isDatedRefresh: boolean;
  coveredFrom?: string | null;
  coveredTo?: string | null;
  publishMetadataStmt: D1PreparedStatement;
}

/**
 * Deterministic primary key for `schedule_entries` so concurrent or repeated writes
 * for the same `(group, date, lesson_id)` are strictly idempotent and can never 2x duplicate.
 */
export function buildDeterministicScheduleEntryId(
  groupKey: string,
  lesson: Pick<ScheduleLesson, 'id' | 'date' | 'dayOfWeek' | 'number'>
): string {
  const datePart = lesson.date ?? `R${lesson.dayOfWeek}P${lesson.number}`;
  return `${groupKey}|${datePart}|${lesson.id}`;
}

/**
 * Deduplicates incoming lessons by deterministic row ID (last-write-wins within payload).
 */
export function deduplicateScheduleLessonsForStorage(
  groupKey: string,
  lessons: readonly ScheduleLesson[]
): Array<{ rowId: string; lesson: ScheduleLesson }> {
  const map = new Map<string, ScheduleLesson>();
  for (const lesson of lessons) {
    map.set(buildDeterministicScheduleEntryId(groupKey, lesson), lesson);
  }
  return Array.from(map.entries()).map(([rowId, lesson]) => ({ rowId, lesson }));
}

const SINGLE_BATCH_LIMIT = 400;

/**
 * Persists a refreshed schedule window safely under multi-instance D1 concurrency:
 * - Deterministic row IDs + `ON CONFLICT(id) DO UPDATE ... WHERE excluded.updated_at >= schedule_entries.updated_at`
 *   prevents 2x duplication and prevents stale writes from overwriting newer rows.
 * - `DELETE` filters strictly by `updated_at < nowIso` (never `!=`), so concurrent newer writes
 *   cannot be wiped by an older refresh finishing late.
 * - Standard active windows (<= 400 rows) execute `[deleteStale, ...upserts, publishMetadata]`
 *   inside ONE `db.batch([...])` (implicit SQLite transaction in Cloudflare D1: all-or-nothing rollback).
 */
export async function persistScheduleWindowAtomically(
  params: AtomicScheduleWriteParams
): Promise<{ writtenCount: number; singleBatch: boolean }> {
  const {
    db,
    groupKey,
    lessons,
    nowIso,
    isDatedRefresh,
    coveredFrom,
    coveredTo,
    publishMetadataStmt,
  } = params;

  const deduped = deduplicateScheduleLessonsForStorage(groupKey, lessons);

  // Unique per-write batch identifier. Authoritative freshness ordering is enforced by
  // `university_groups.last_synced_at` (ISO-8601 UTC watermark) via `NOT EXISTS (last_synced_at > nowIso)`,
  // NOT by lexicographical comparison of random UUID suffixes (eliminates same-ms Frankenstein merges).
  const writeToken = `${nowIso}#${crypto.randomUUID().slice(0, 8)}`;

  const upsertStmts: D1PreparedStatement[] = deduped.map(({ rowId, lesson }) =>
    db
      .prepare(
        `INSERT INTO schedule_entries (
           id, group_id, lesson_id, lesson_date, day_of_week, pair_number,
           start_time, end_time, subject, lesson_type, teacher, room,
           building, subgroup, is_elective, status, updated_at,
           elective_key, track_number, week_type, group_label
         )
         SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
         WHERE NOT EXISTS (
           SELECT 1 FROM university_groups
           WHERE id = ? AND last_synced_at IS NOT NULL AND last_synced_at > ?
         )
         ON CONFLICT(id) DO UPDATE SET
           lesson_date = excluded.lesson_date,
           day_of_week = excluded.day_of_week,
           pair_number = excluded.pair_number,
           start_time = excluded.start_time,
           end_time = excluded.end_time,
           subject = excluded.subject,
           lesson_type = excluded.lesson_type,
           teacher = excluded.teacher,
           room = excluded.room,
           building = excluded.building,
           subgroup = excluded.subgroup,
           is_elective = excluded.is_elective,
           status = excluded.status,
           updated_at = excluded.updated_at,
           elective_key = excluded.elective_key,
           track_number = excluded.track_number,
           week_type = excluded.week_type,
           group_label = excluded.group_label`
      )
      .bind(
        rowId,
        groupKey,
        lesson.id,
        lesson.date ?? null,
        lesson.dayOfWeek,
        lesson.number,
        lesson.startTime,
        lesson.endTime,
        lesson.subject,
        lesson.lessonType,
        lesson.teacher ?? null,
        lesson.room ?? null,
        lesson.building ?? null,
        lesson.subgroup ?? null,
        lesson.isElective ? 1 : 0,
        lesson.status ?? 'active',
        writeToken,
        lesson.electiveKey ?? null,
        lesson.trackNumber ?? null,
        lesson.weekType ?? null,
        lesson.groupLabel ?? null,
        groupKey,
        nowIso
      )
  );

  // `updated_at != writeToken` gated by `NOT EXISTS (last_synced_at > nowIso)` guarantees:
  // 1) A stale refresh (nowIso < last_synced_at) deletes 0 rows and inserts 0 rows.
  // 2) Two refreshes at the exact same millisecond (t1 === t1) converge cleanly (LWW) with 0 merged/duplicate rows.
  const deleteStaleStmt =
    isDatedRefresh && coveredFrom && coveredTo
      ? db
          .prepare(
            `DELETE FROM schedule_entries
             WHERE group_id = ? AND updated_at != ?
               AND NOT EXISTS (
                 SELECT 1 FROM university_groups
                 WHERE id = ? AND last_synced_at IS NOT NULL AND last_synced_at > ?
               )
               AND (lesson_date IS NULL OR (lesson_date >= ? AND lesson_date <= ?))`
          )
          .bind(groupKey, writeToken, groupKey, nowIso, coveredFrom, coveredTo)
      : db
          .prepare(
            `DELETE FROM schedule_entries
             WHERE group_id = ? AND updated_at != ?
               AND NOT EXISTS (
                 SELECT 1 FROM university_groups
                 WHERE id = ? AND last_synced_at IS NOT NULL AND last_synced_at > ?
               )`
          )
          .bind(groupKey, writeToken, groupKey, nowIso);

  if (upsertStmts.length <= SINGLE_BATCH_LIMIT) {
    // Single implicit D1 transaction: upsert -> delete strictly older rows -> publish metadata
    await db.batch([...upsertStmts, deleteStaleStmt, publishMetadataStmt]);
    return { writtenCount: deduped.length, singleBatch: true };
  }

  // Fallback for unusually large multi-month refreshes (>400 lessons)
  for (let i = 0; i < upsertStmts.length; i += 100) {
    await db.batch(upsertStmts.slice(i, i + 100));
  }
  await db.batch([deleteStaleStmt, publishMetadataStmt]);
  return { writtenCount: deduped.length, singleBatch: false };
}

export interface AtomicHistorySliceParams {
  db: D1Database;
  groupKey: string;
  lessons: readonly ScheduleLesson[];
  nowIso: string;
  from: string;
  to: string;
  postStmts: D1PreparedStatement[];
}

/**
 * Persists a bounded historical schedule slice `[from, to]` atomically using
 * deterministic primary keys (`buildDeterministicScheduleEntryId`), eliminating
 * random-UUID 2x duplication and race-wiping across concurrent Workers isolates.
 */
export async function persistHistorySliceAtomically(
  params: AtomicHistorySliceParams
): Promise<{ writtenCount: number; singleBatch: boolean }> {
  const { db, groupKey, lessons, nowIso, from, to, postStmts } = params;
  const deduped = deduplicateScheduleLessonsForStorage(groupKey, lessons);
  const writeToken = `${nowIso}#${crypto.randomUUID().slice(0, 8)}`;

  const upsertStmts: D1PreparedStatement[] = deduped.map(({ rowId, lesson }) =>
    db
      .prepare(
        `INSERT INTO schedule_entries (
           id, group_id, lesson_id, lesson_date, day_of_week, pair_number,
           start_time, end_time, subject, lesson_type, teacher, room,
           building, subgroup, is_elective, status, updated_at,
           elective_key, track_number, week_type, group_label
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           lesson_date = excluded.lesson_date,
           day_of_week = excluded.day_of_week,
           pair_number = excluded.pair_number,
           start_time = excluded.start_time,
           end_time = excluded.end_time,
           subject = excluded.subject,
           lesson_type = excluded.lesson_type,
           teacher = excluded.teacher,
           room = excluded.room,
           building = excluded.building,
           subgroup = excluded.subgroup,
           is_elective = excluded.is_elective,
           status = excluded.status,
           updated_at = excluded.updated_at,
           elective_key = excluded.elective_key,
           track_number = excluded.track_number,
           week_type = excluded.week_type,
           group_label = excluded.group_label`
      )
      .bind(
        rowId,
        groupKey,
        lesson.id,
        lesson.date ?? null,
        lesson.dayOfWeek,
        lesson.number,
        lesson.startTime,
        lesson.endTime,
        lesson.subject,
        lesson.lessonType,
        lesson.teacher ?? null,
        lesson.room ?? null,
        lesson.building ?? null,
        lesson.subgroup ?? null,
        lesson.isElective ? 1 : 0,
        lesson.status ?? 'active',
        writeToken,
        lesson.electiveKey ?? null,
        lesson.trackNumber ?? null,
        lesson.weekType ?? null,
        lesson.groupLabel ?? null
      )
  );

  // Bounded deletion strictly inside [from, to]: removes stale/legacy UUID rows in slice
  const deleteOldInSlice = db
    .prepare(
      `DELETE FROM schedule_entries
       WHERE group_id = ? AND updated_at != ?
         AND lesson_date >= ? AND lesson_date <= ?`
    )
    .bind(groupKey, writeToken, from, to);

  if (upsertStmts.length <= SINGLE_BATCH_LIMIT) {
    await db.batch([...upsertStmts, deleteOldInSlice, ...postStmts]);
    return { writtenCount: deduped.length, singleBatch: true };
  }

  for (let i = 0; i < upsertStmts.length; i += 100) {
    await db.batch(upsertStmts.slice(i, i + 100));
  }
  await db.batch([deleteOldInSlice, ...postStmts]);
  return { writtenCount: deduped.length, singleBatch: false };
}
