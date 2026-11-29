import type {
  NormalizedSchedule,
  ScheduleDateRange,
  StudentSelection,
} from '../integrations/universities/types';
import { addDaysIso } from '../utils/academicCalendar';
import { normalizeGroupHomoglyphs } from '../integrations/universities/lnu/lnuParser';
import { readStorage, removeStorage, writeStorage } from '../utils/storage';

const CACHE_KEY = 'uni_schedule_cached_group_v3';
const LEGACY_KEYS = ['uni_schedule_cached_group_v2', 'uni_schedule_cached_group_v1'] as const;
const MAX_ENTRIES = 8;
export const SCHEDULE_REFRESH_MS = 6 * 60 * 60 * 1000;

function isIsoDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(`${value}T12:00:00Z`));
}

export function scheduleIdentity(profile: Pick<StudentSelection, 'universityId' | 'facultyId' | 'groupId'>): string {
  return JSON.stringify([
    profile.universityId.trim(),
    profile.facultyId?.trim() ?? '',
    normalizeGroupHomoglyphs(profile.groupId),
  ]);
}

export function isConfirmedEmptySchedule(schedule: Partial<NormalizedSchedule>): boolean {
  return (
    Array.isArray(schedule.lessons) &&
    schedule.lessons.length === 0 &&
    schedule.sourceType === 'dated' &&
    isIsoDate(schedule.coveredFrom) &&
    isIsoDate(schedule.coveredTo) &&
    schedule.coveredFrom <= schedule.coveredTo
  );
}

export function isScheduleCompatibleWithProfile(
  schedule: Pick<NormalizedSchedule, 'universityId' | 'facultyId' | 'groupId'>,
  profile: Pick<StudentSelection, 'universityId' | 'facultyId' | 'groupId'>
): boolean {
  if (schedule.universityId.trim() !== profile.universityId.trim()) return false;
  if (normalizeGroupHomoglyphs(schedule.groupId) !== normalizeGroupHomoglyphs(profile.groupId)) {
    return false;
  }
  const schedFaculty = schedule.facultyId?.trim() ?? '';
  const profFaculty = profile.facultyId?.trim() ?? '';
  if (schedFaculty && profFaculty && schedFaculty !== profFaculty) {
    return false;
  }
  return true;
}

export function isValidCachedSchedule(value: unknown): value is NormalizedSchedule {
  if (!value || typeof value !== 'object') return false;
  const schedule = value as Partial<NormalizedSchedule>;
  if (!schedule.universityId || !schedule.groupId ||
      typeof schedule.universityId !== 'string' || typeof schedule.groupId !== 'string' ||
      (schedule.facultyId !== undefined && typeof schedule.facultyId !== 'string') ||
      typeof schedule.fetchedAt !== 'string' || Number.isNaN(Date.parse(schedule.fetchedAt)) ||
      !Array.isArray(schedule.warnings) || !Array.isArray(schedule.lessons)) return false;
  if (schedule.lessons.length === 0 && !isConfirmedEmptySchedule(schedule)) return false;
  if (schedule.sourceType !== undefined && schedule.sourceType !== 'dated' && schedule.sourceType !== 'recurring') return false;
  if (schedule.coveredFrom !== undefined && !isIsoDate(schedule.coveredFrom)) return false;
  if (schedule.coveredTo !== undefined && !isIsoDate(schedule.coveredTo)) return false;
  if (schedule.coveredFrom && schedule.coveredTo && schedule.coveredFrom > schedule.coveredTo) return false;
  return schedule.lessons.every((lesson) => lesson && typeof lesson === 'object' &&
    typeof lesson.id === 'string' && typeof lesson.subject === 'string' &&
    typeof lesson.startTime === 'string' && typeof lesson.endTime === 'string' &&
    (lesson.date === undefined || isIsoDate(lesson.date)));
}

function readEntries(): Record<string, NormalizedSchedule> {
  const value = readStorage<unknown>(CACHE_KEY, null);
  if (!value || typeof value !== 'object') return {};
  const envelope = value as { schemaVersion?: unknown; entries?: unknown };
  if (envelope.schemaVersion !== 3 || !envelope.entries || typeof envelope.entries !== 'object') return {};
  const entries: Record<string, NormalizedSchedule> = {};
  for (const [key, schedule] of Object.entries(envelope.entries)) {
    if (isValidCachedSchedule(schedule)) {
      const canonicalKey = scheduleIdentity(schedule);
      if (key === canonicalKey || isScheduleCompatibleWithProfile(schedule, schedule)) {
        entries[canonicalKey] = schedule;
      }
    }
  }
  return entries;
}

export function readCachedSchedule(profile: StudentSelection | undefined): NormalizedSchedule | null {
  if (!profile) return null;
  const entries = readEntries();
  const exactKey = scheduleIdentity(profile);
  const current = entries[exactKey];
  if (current) return current;
  // If profile has a facultyId, allow matching an unverified (faculty-less) cache entry for the same group,
  // but never match a cache entry belonging to a different faculty.
  if (profile.facultyId?.trim()) {
    const unscopedKey = scheduleIdentity({
      universityId: profile.universityId,
      facultyId: undefined,
      groupId: profile.groupId,
    });
    const unscoped = entries[unscopedKey];
    if (unscoped && !unscoped.facultyId) return unscoped;
  }
  for (const legacyKey of LEGACY_KEYS) {
    const value = readStorage<unknown>(legacyKey, null);
    const candidate = legacyKey.endsWith('_v2') && value && typeof value === 'object'
      ? (value as { schemaVersion?: unknown; schedule?: unknown }).schemaVersion === 2
        ? (value as { schedule?: unknown }).schedule : null
      : value;
    if (isValidCachedSchedule(candidate) && isScheduleCompatibleWithProfile(candidate, profile)) {
      // Existing dated entries remain available offline; unknown coverage stays unknown.
      const migrated: NormalizedSchedule = {
        ...candidate,
        sourceType: candidate.sourceType ?? (candidate.lessons.some((lesson) => lesson.date) ? 'dated' : 'recurring'),
      };
      writeCachedSchedule(migrated);
      return migrated;
    }
  }
  return null;
}

function rangesTouchOrOverlap(
  aFrom: string | undefined,
  aTo: string | undefined,
  bFrom: string,
  bTo: string
): boolean {
  if (!aFrom || !aTo) return false;
  return addDaysIso(aTo, 1) >= bFrom && addDaysIso(bTo, 1) >= aFrom;
}

export function normalizeCoveredRanges(
  ranges: ReadonlyArray<ScheduleDateRange>
): ScheduleDateRange[] {
  const valid = ranges
    .filter((r) => Boolean(r.from) && Boolean(r.to) && r.from <= r.to)
    .sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to));
  if (valid.length === 0) return [];
  const merged: ScheduleDateRange[] = [{ ...valid[0]! }];
  for (let i = 1; i < valid.length; i += 1) {
    const prev = merged[merged.length - 1]!;
    const cur = valid[i]!;
    if (addDaysIso(prev.to, 1) >= cur.from) {
      if (cur.to > prev.to) prev.to = cur.to;
    } else {
      merged.push({ ...cur });
    }
  }
  return merged;
}

export function getScheduleCoveredRanges(schedule: NormalizedSchedule | null): ScheduleDateRange[] {
  if (!schedule) return [];
  if (Array.isArray(schedule.coveredRanges) && schedule.coveredRanges.length > 0) {
    return normalizeCoveredRanges(schedule.coveredRanges);
  }
  if (schedule.coveredFrom && schedule.coveredTo) {
    return [{ from: schedule.coveredFrom, to: schedule.coveredTo }];
  }
  return [];
}

export function isDateInScheduleCoverage(
  schedule: NormalizedSchedule | null,
  isoDate: string
): boolean {
  const ranges = getScheduleCoveredRanges(schedule);
  return ranges.some((r) => isoDate >= r.from && isoDate <= r.to);
}

/**
 * Preserves confirmed historical AND future dated lessons outside the refreshed
 * `[incoming.coveredFrom, incoming.coveredTo]` window when a newer rolling-window
 * schedule or an on-demand historical slice arrives for the same compatible group.
 * Inside `[incoming.coveredFrom, incoming.coveredTo]`, `incoming` is authoritative so
 * confirmed substitutions, cancellations, and reschedules are reflected accurately.
 * Disjoint chunks are tracked honestly in `coveredRanges` without faking coverage across gaps.
 */
export function mergeScheduleHistory(
  existing: NormalizedSchedule | null,
  incoming: NormalizedSchedule,
  options?: { allowEmptySlice?: boolean }
): NormalizedSchedule {
  if (!existing || !isScheduleCompatibleWithProfile(existing, incoming)) {
    const initialRanges =
      incoming.coveredFrom && incoming.coveredTo
        ? [{ from: incoming.coveredFrom, to: incoming.coveredTo }]
        : undefined;
    return initialRanges ? { ...incoming, coveredRanges: initialRanges } : incoming;
  }
  const incomingIsDated =
    incoming.sourceType === 'dated' || incoming.lessons.some((l) => Boolean(l.date));
  if (!incomingIsDated || !incoming.coveredFrom || !incoming.coveredTo) {
    return incoming;
  }

  // Never allow an empty/partial standard sync payload to wipe valid existing history
  if (!options?.allowEmptySlice && incoming.lessons.length === 0 && existing.lessons.length > 0) {
    return existing;
  }

  const windowFrom = incoming.coveredFrom;
  const windowTo = incoming.coveredTo;
  const preservedOutsideWindow = existing.lessons.filter(
    (l) => typeof l.date === 'string' && (l.date < windowFrom || l.date > windowTo)
  );

  const seenKeys = new Set<string>();
  const mergedLessons = [];
  for (const lesson of preservedOutsideWindow) {
    const k = `${lesson.date ?? ''}::${lesson.id}`;
    if (!seenKeys.has(k)) {
      seenKeys.add(k);
      mergedLessons.push(lesson);
    }
  }
  for (const lesson of incoming.lessons) {
    const k = `${lesson.date ?? ''}::${lesson.id}`;
    if (!seenKeys.has(k)) {
      seenKeys.add(k);
      mergedLessons.push(lesson);
    }
  }
  mergedLessons.sort((a, b) => {
    const dateCmp = (a.date ?? '').localeCompare(b.date ?? '');
    if (dateCmp !== 0) return dateCmp;
    return a.number - b.number;
  });

  const mergedRanges = normalizeCoveredRanges([
    ...getScheduleCoveredRanges(existing),
    { from: windowFrom, to: windowTo },
  ]);

  // Primary contiguous window containing the latest active end date
  const latestRange = mergedRanges[mergedRanges.length - 1] ?? { from: windowFrom, to: windowTo };
  const contiguous = rangesTouchOrOverlap(
    existing.coveredFrom,
    existing.coveredTo,
    windowFrom,
    windowTo
  );
  const coveredFrom =
    mergedRanges.length === 1
      ? mergedRanges[0]!.from
      : contiguous && existing.coveredFrom && existing.coveredFrom < windowFrom
        ? existing.coveredFrom
        : latestRange.from;
  const coveredTo =
    mergedRanges.length === 1
      ? mergedRanges[0]!.to
      : latestRange.to;

  const historyAvailableFrom = [
    existing.historyAvailableFrom,
    incoming.historyAvailableFrom,
    mergedRanges[0]?.from,
  ]
    .filter((v): v is string => Boolean(v))
    .sort()[0];

  return {
    ...incoming,
    coveredFrom,
    coveredTo,
    coveredRanges: mergedRanges,
    ...(historyAvailableFrom ? { historyAvailableFrom } : {}),
    lessons: mergedLessons,
  };
}

export function writeCachedSchedule(
  schedule: NormalizedSchedule,
  options?: { allowEmptySlice?: boolean }
): boolean {
  if (!isValidCachedSchedule(schedule)) return false;
  const entries = readEntries();
  const key = scheduleIdentity(schedule);
  const existing = entries[key] ?? null;
  entries[key] = mergeScheduleHistory(existing, schedule, options);
  const bounded = Object.fromEntries(Object.entries(entries)
    .sort((a, b) => Date.parse(b[1].fetchedAt) - Date.parse(a[1].fetchedAt))
    .slice(0, MAX_ENTRIES));
  return writeStorage(CACHE_KEY, { schemaVersion: 3, entries: bounded }).ok;
}

export function clearCachedSchedules(): void {
  removeStorage(CACHE_KEY);
  for (const key of LEGACY_KEYS) removeStorage(key);
}

export function shouldRefreshSchedule(schedule: NormalizedSchedule | null, todayIso: string, now = Date.now()): boolean {
  if (!schedule) return true;
  if (now - Date.parse(schedule.fetchedAt) >= SCHEDULE_REFRESH_MS) return true;
  const isDated = schedule.sourceType === 'dated' || schedule.lessons.some((lesson) => lesson.date);
  return isDated && (!schedule.coveredFrom || !schedule.coveredTo ||
    todayIso < schedule.coveredFrom || todayIso > schedule.coveredTo);
}
