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

/**
 * V5-044: Full-flow attendance Merge conflict resolver.
 * Resolves precedence BEFORE stamping `nowIso` onto undated legacy v1 records so
 * dated local records and newer tombstones are NEVER overwritten by undated v1 backups.
 */
export function resolveAttendanceMerge(
  prev: readonly AttendanceRecord[],
  incoming: readonly AttendanceRecord[],
  nowIso: string,
  tombstoneUpdatedAtByKey?: ReadonlyMap<string, string>
): {
  merged: AttendanceRecord[];
  changedWinners: Array<AttendanceRecord & { updatedAt: string }>;
} {
  const prevMap = new Map<string, AttendanceRecord>();
  for (const r of prev) {
    prevMap.set(`${r.lessonId}::${r.date}`, r);
  }

  // Filter incoming records against newer delete tombstones before deduplication
  const filteredIncoming: AttendanceRecord[] = [];
  for (const rec of incoming) {
    const key = `${rec.lessonId}::${rec.date}`;
    const tombstoneIso = tombstoneUpdatedAtByKey?.get(key);
    if (tombstoneIso && !isIncomingTimestampNewer(tombstoneIso, rec.updatedAt)) {
      continue;
    }
    filteredIncoming.push(rec);
  }

  // Deduplicate WITHOUT stamping nowIso onto undated incoming records first
  const rawMerged = deduplicateAttendanceRecords([...prev, ...filteredIncoming]);

  const merged: AttendanceRecord[] = [];
  const changedWinners: Array<AttendanceRecord & { updatedAt: string }> = [];

  for (const rec of rawMerged) {
    const key = `${rec.lessonId}::${rec.date}`;
    const old = prevMap.get(key);
    const hasValidTs = typeof rec.updatedAt === 'string' && !Number.isNaN(Date.parse(rec.updatedAt));
    const oldHasValidTs =
      typeof old?.updatedAt === 'string' && !Number.isNaN(Date.parse(old.updatedAt));

    const isChanged =
      !old ||
      old.status !== rec.status ||
      (hasValidTs && (!oldHasValidTs || Date.parse(rec.updatedAt!) > Date.parse(old!.updatedAt!)));

    if (isChanged) {
      // Only assign nowIso AFTER the record has won conflict resolution
      const finalRecord: AttendanceRecord & { updatedAt: string } = {
        lessonId: rec.lessonId,
        date: rec.date,
        status: rec.status,
        updatedAt: hasValidTs ? rec.updatedAt! : nowIso,
      };
      merged.push(finalRecord);
      changedWinners.push(finalRecord);
    } else {
      merged.push(old);
    }
  }

  return { merged, changedWinners };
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
