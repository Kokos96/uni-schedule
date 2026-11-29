import type { AttendanceRecord, AttendanceStatus, Lesson } from '../types';
import { lessonsMap } from './schedule';

const LATIN_TO_CYR_SUBJ: Record<string, string> = {
  A: 'А', B: 'В', C: 'С', E: 'Е', H: 'Н', I: 'І', K: 'К', M: 'М', O: 'О', P: 'Р', T: 'Т', X: 'Х',
  a: 'а', b: 'в', c: 'с', e: 'е', h: 'н', i: 'і', k: 'к', m: 'м', o: 'о', p: 'р', t: 'т', x: 'х',
};

/**
 * Normalizes a subject title for deterministic academic identity matching
 * (case, whitespace, punctuation/apostrophes, Latin/Cyrillic homoglyphs like 'C' vs 'С').
 * NEVER performs fuzzy/Levenshtein matching.
 */
export function normalizeSubjectForAttendance(raw: string): string {
  const replaced = (raw || '').replace(/[ABCEHIKMOPTXabcehikmoptx]/g, (ch) => LATIN_TO_CYR_SUBJ[ch] ?? ch);
  return replaced
    .toLowerCase()
    .replace(/[’'`"]/g, '')
    .replace(/[-–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export type AttendanceMatchKind = 'exact_id' | 'academic_identity';

export interface ResolvedAttendanceMatch {
  record: AttendanceRecord;
  matchKind: AttendanceMatchKind;
}

/**
 * Checks whether two Lesson descriptors represent the same stable academic class slot
 * (same normalized subject + same pairNumber or startTime + compatible lesson type + compatible subgroup).
 */
export function isSameAcademicSlot(a: Lesson, b: Lesson): boolean {
  if (normalizeSubjectForAttendance(a.name) !== normalizeSubjectForAttendance(b.name)) {
    return false;
  }

  // Must match on pair order OR exact startTime so two classes of the same subject
  // on the same day (e.g. Pair 1 and Pair 3) NEVER cross-match!
  const samePair =
    typeof a.order === 'number' &&
    typeof b.order === 'number' &&
    a.order === b.order;
  const sameTime = Boolean(a.startTime && b.startTime && a.startTime === b.startTime);
  if (!samePair && !sameTime) {
    return false;
  }

  // Lesson type must match when both are present (Lecture != Lab)
  if (a.type && b.type && a.type !== b.type) {
    return false;
  }

  // Subgroup must not conflict when both specify a concrete subgroup (1 vs 2)
  if (
    typeof a.subgroup === 'number' &&
    typeof b.subgroup === 'number' &&
    a.subgroup !== b.subgroup
  ) {
    return false;
  }

  return true;
}

/**
 * Unified Attendance Resolution Engine (used by DayView, WeekGrid, Lesson Detail Drawer, and Stats).
 *
 * Resolution order:
 * 1. Exact `(lessonId, date)` match.
 * 2. Unambiguous stable academic identity match on the SAME `dateIso`
 *    (comparing against `lessonsById` and `fallbackLessonsById`, e.g. legacy builtin IDs
 *    resolved onto historical live lessons after semester backfill).
 * 3. If >1 candidate matches or metadata is missing/ambiguous -> returns `null`
 *    (record stays preserved for Statistics, never misbound to the wrong lesson).
 */
export function resolveAttendanceRecordForLesson(
  records: readonly AttendanceRecord[],
  lesson: Lesson | undefined,
  lessonId: string,
  dateIso: string,
  lessonsById: Map<string, Lesson> = lessonsMap,
  fallbackLessonsById: Map<string, Lesson> = lessonsMap
): ResolvedAttendanceMatch | null {
  // 1. Exact ID + Date match (fastest path)
  const exact = records.find((r) => r.lessonId === lessonId && r.date === dateIso);
  if (exact) {
    return { record: exact, matchKind: 'exact_id' };
  }

  const targetLesson = lesson ?? lessonsById.get(lessonId) ?? fallbackLessonsById.get(lessonId);
  if (!targetLesson) {
    return null;
  }

  // 2. Same-date records whose lessonId is NOT another exact active lesson in lessonsById
  //    (prevents stealing an exact live record belonging to another class on the same date)
  const sameDateCandidates: AttendanceRecord[] = [];
  for (const r of records) {
    if (r.date !== dateIso) continue;
    if (r.lessonId === lessonId) continue;

    // If this record already belongs to another distinct lesson in the active live schedule,
    // only allow matching if that lesson is NOT a different slot on this date.
    const recLesson = lessonsById.get(r.lessonId) ?? fallbackLessonsById.get(r.lessonId);
    if (!recLesson) continue;

    if (isSameAcademicSlot(targetLesson, recLesson)) {
      sameDateCandidates.push(r);
    }
  }

  // 3. Strictly unambiguous: accept ONLY when exactly 1 candidate matches
  if (sameDateCandidates.length === 1) {
    return { record: sameDateCandidates[0]!, matchKind: 'academic_identity' };
  }

  return null;
}

/**
 * Resolves the effective logical `lessonId` to mutate when toggling/updating attendance
 * for a displayed lesson. If the lesson is currently backed by a matched legacy record,
 * editing updates that existing logical record rather than creating a duplicate row!
 */
export function resolveTargetLessonIdForMutation(
  records: readonly AttendanceRecord[],
  lesson: Lesson | undefined,
  lessonId: string,
  dateIso: string,
  lessonsById: Map<string, Lesson> = lessonsMap,
  fallbackLessonsById: Map<string, Lesson> = lessonsMap
): string {
  const resolved = resolveAttendanceRecordForLesson(
    records,
    lesson,
    lessonId,
    dateIso,
    lessonsById,
    fallbackLessonsById
  );
  return resolved ? resolved.record.lessonId : lessonId;
}

/**
 * Convenience helper returning just the resolved AttendanceStatus for UI components.
 */
export function resolveAttendanceStatusForLesson(
  records: readonly AttendanceRecord[],
  lesson: Lesson | undefined,
  lessonId: string,
  dateIso: string,
  lessonsById: Map<string, Lesson> = lessonsMap,
  fallbackLessonsById: Map<string, Lesson> = lessonsMap
): AttendanceStatus | null {
  const resolved = resolveAttendanceRecordForLesson(
    records,
    lesson,
    lessonId,
    dateIso,
    lessonsById,
    fallbackLessonsById
  );
  return resolved ? resolved.record.status : null;
}
