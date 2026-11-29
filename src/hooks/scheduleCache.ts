import type { NormalizedSchedule, StudentSelection } from '../integrations/universities/types';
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
  const addOneDay = (iso: string): string => {
    const d = new Date(`${iso}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 1);
    return d.toISOString().slice(0, 10);
  };
  return addOneDay(aTo) >= bFrom && addOneDay(bTo) >= aFrom;
}

/**
 * Preserves confirmed historical AND future dated lessons outside the refreshed
 * `[incoming.coveredFrom, incoming.coveredTo]` window when a newer rolling-window
 * schedule arrives for the same compatible group.
 * Inside `[incoming.coveredFrom, incoming.coveredTo]`, `incoming` is authoritative so
 * confirmed substitutions, cancellations, and reschedules are reflected accurately.
 * Coverage bounds are extended only when the old and new windows touch or overlap;
 * if there is an unfetched gap, coverage stays honest (`incoming.coveredFrom..coveredTo`).
 */
export function mergeScheduleHistory(
  existing: NormalizedSchedule | null,
  incoming: NormalizedSchedule
): NormalizedSchedule {
  if (!existing || !isScheduleCompatibleWithProfile(existing, incoming)) {
    return incoming;
  }
  const incomingIsDated =
    incoming.sourceType === 'dated' || incoming.lessons.some((l) => Boolean(l.date));
  if (!incomingIsDated || !incoming.coveredFrom || !incoming.coveredTo) {
    return incoming;
  }

  // Never allow an empty/partial incoming payload to wipe valid existing history
  if (incoming.lessons.length === 0 && existing.lessons.length > 0) {
    return existing;
  }

  const windowFrom = incoming.coveredFrom;
  const windowTo = incoming.coveredTo;
  const preservedOutsideWindow = existing.lessons.filter(
    (l) => typeof l.date === 'string' && (l.date < windowFrom || l.date > windowTo)
  );
  if (preservedOutsideWindow.length === 0) {
    return incoming;
  }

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

  const contiguous = rangesTouchOrOverlap(
    existing.coveredFrom,
    existing.coveredTo,
    windowFrom,
    windowTo
  );
  const coveredFrom =
    contiguous && existing.coveredFrom && existing.coveredFrom < windowFrom
      ? existing.coveredFrom
      : windowFrom;
  const coveredTo =
    contiguous && existing.coveredTo && existing.coveredTo > windowTo
      ? existing.coveredTo
      : windowTo;

  return {
    ...incoming,
    coveredFrom,
    coveredTo,
    lessons: mergedLessons,
  };
}

export function writeCachedSchedule(schedule: NormalizedSchedule): boolean {
  if (!isValidCachedSchedule(schedule)) return false;
  const entries = readEntries();
  const key = scheduleIdentity(schedule);
  const existing = entries[key] ?? null;
  entries[key] = mergeScheduleHistory(existing, schedule);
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
