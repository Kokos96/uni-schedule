import type { AttendanceRecord } from '../types';
import type { AcademicEventCompletion } from './academicCalendar';

function isIncomingTimestampNewer(
  currentIso: string | undefined,
  incomingIso: string | undefined
): boolean {
  const currentTime = currentIso ? Date.parse(currentIso) : Number.NaN;
  const incomingTime = incomingIso ? Date.parse(incomingIso) : Number.NaN;
  // V5-044: Never let an undated legacy v1 record overwrite a dated local attendance record
  if (!Number.isNaN(currentTime) && Number.isNaN(incomingTime)) {
    return false;
  }
  if (Number.isNaN(currentTime)) {
    return true;
  }
  return incomingTime >= currentTime;
}

/** Deduplicate attendance records by `(lessonId, date)` with newer timestamps winning. */
export function deduplicateAttendanceRecords(
  records: readonly AttendanceRecord[]
): AttendanceRecord[] {
  const map = new Map<string, AttendanceRecord>();
  for (const record of records) {
    const key = `${record.lessonId}::${record.date}`;
    const existing = map.get(key);
    if (!existing || isIncomingTimestampNewer(existing.updatedAt, record.updatedAt)) {
      map.set(key, record);
    }
  }
  return Array.from(map.values());
}

/** Merge items keyed by `id` where newer timestamps win on collision. */
export function mergeByIdWithTimestamp<T extends { id: string }>(
  current: readonly T[],
  incoming: readonly T[],
  getTimestamp: (item: T) => string | undefined
): T[] {
  const map = new Map<string, T>();
  for (const item of current) {
    map.set(item.id, item);
  }
  for (const item of incoming) {
    const existing = map.get(item.id);
    if (!existing || isIncomingTimestampNewer(getTimestamp(existing), getTimestamp(item))) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

/** Merge academic completion maps by `eventId` using newer `updatedAt`. */
export function mergeAcademicCompletionsMap(
  current: Readonly<Record<string, AcademicEventCompletion>>,
  incoming: Readonly<Record<string, AcademicEventCompletion>>
): Record<string, AcademicEventCompletion> {
  const merged: Record<string, AcademicEventCompletion> = { ...current };
  for (const [eventId, item] of Object.entries(incoming)) {
    const existing = merged[eventId];
    if (!existing || isIncomingTimestampNewer(existing.updatedAt, item.updatedAt)) {
      merged[eventId] = item;
    }
  }
  return merged;
}
