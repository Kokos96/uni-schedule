import { academicScope, knownFaculty } from '../utils/academicScope';
import { normalizeGroupHomoglyphs } from '../../../../src/integrations/universities/lnu/lnuParser';
import { resolveDepartmentsForLesson } from '../../../../src/data/academicProgramRegistry';
import {
  computeParallelDimensionKey,
  matchesParallelGroupSelection,
  normalizeSelectedParallelGroups,
  parseParallelSubject,
} from '../../../../src/utils/parallelGroups';
import { sendWebPushWithRetry, type PushPayload, type VapidConfig } from './webPush';
import { checkAcademicSourcesFreshness } from '../routes/academic';
import { resolveCanonicalGroupKey } from '../utils/groupCanonicalization';
import type { Env } from '../types';

const WEEKDAY_MAP: Record<string, number> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7,
};

export interface LocalDateTimeParts {
  isoDate: string;
  weekday: number; // 1=Mon .. 7=Sun
  minutesOfDay: number;
}

/**
 * Converts a UTC Date into the user's local calendar date, ISO weekday, and minute-of-day
 * using `Intl.DateTimeFormat` so DST transitions in any IANA timezone are handled accurately.
 */
export function getLocalDateTimeParts(
  nowUtc: Date,
  timeZone: string
): LocalDateTimeParts {
  const safeTz = timeZone || 'Europe/Kyiv';
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(nowUtc);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';

  const year = get('year');
  const month = get('month');
  const day = get('day');
  const weekdayStr = get('weekday');
  const hour = Number.parseInt(get('hour'), 10);
  const minute = Number.parseInt(get('minute'), 10);

  const safeHour = Number.isFinite(hour) ? hour % 24 : 0;
  const safeMin = Number.isFinite(minute) ? minute : 0;

  return {
    isoDate: `${year}-${month}-${day}`,
    weekday: WEEKDAY_MAP[weekdayStr] ?? 1,
    minutesOfDay: safeHour * 60 + safeMin,
  };
}

export function hhmmToMinutes(hhmm: string): number | null {
  const match = hhmm.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function isTimeInCronWindow(
  currentMinutes: number,
  targetMinutes: number,
  windowMinutes: number = 5
): boolean {
  // V5-023: Wrap across midnight so 23:56..23:59 targets match the 00:00 Cron tick
  const diff = (currentMinutes - targetMinutes + 1440) % 1440;
  return diff >= 0 && diff < windowMinutes;
}

function addDaysToIso(isoDate: string, delta: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + delta));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export interface ActiveSubscriptionRow {
  sub_id: string;
  user_id: string;
  device_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  university_id: string;
  faculty_id?: string | null;
  group_id: string;
  subgroup: number;
  timezone: string;
  morning_enabled: number;
  morning_time: string;
  before_lesson_enabled: number;
  before_lesson_minutes: number;
  before_end_enabled: number;
  before_end_minutes: number;
  evening_enabled: number;
  evening_time: string;
  friday_enabled: number;
  friday_time: string;
  exam_24h_enabled?: number;
  exam_1h_enabled?: number;
  credit_eve_enabled?: number;
  consultation_enabled?: number;
  academic_change_enabled?: number;
  department?: string | null;
  elective_course?: string | null;
  selected_electives?: string | null;
  selected_track?: number | null;
  selected_parallel_groups?: string | null;
  revision?: number;
  schedule_source_type?: 'dated' | 'recurring' | null;
  covered_from?: string | null;
  covered_to?: string | null;
}

export interface ScheduledLessonRow {
  lesson_id: string;
  lesson_date: string | null;
  day_of_week: number;
  pair_number: number;
  start_time: string;
  end_time: string;
  subject: string;
  lesson_type: string;
  teacher: string | null;
  room: string | null;
  building: string | null;
  subgroup: number | null;
  is_elective?: number;
  elective_key?: string | null;
  track_number?: number | null;
  week_type?: string | null;
  status?: string;
}

const DEFAULT_SEMESTER_START_DATE = '2026-09-01';
const MS_PER_DAY = 86_400_000;

function getUtcMondayMs(isoDate: string): number {
  const parts = isoDate.split('-').map(Number);
  const y = parts[0]!;
  const m = parts[1]!;
  const d = parts[2]!;
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay(); // 0=Sun, 1=Mon .. 6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  return Date.UTC(y, m - 1, d + diffToMonday);
}

/**
 * Determine week parity ('numerator' | 'denominator') relative to `semesterStartDate`.
 * Mirrors `getWeekParity` in `src/utils/date.ts`.
 */
export function getWeekParityFromIso(
  isoDate: string,
  semesterStartDate: string = DEFAULT_SEMESTER_START_DATE
): 'numerator' | 'denominator' {
  const dateMondayUtc = getUtcMondayMs(isoDate);
  const startMondayUtc = getUtcMondayMs(semesterStartDate);
  const diffWeeks = Math.floor((dateMondayUtc - startMondayUtc) / (7 * MS_PER_DAY));
  const normalizedMod = ((diffWeeks % 2) + 2) % 2;
  return normalizedMod === 0 ? 'numerator' : 'denominator';
}

function parseSelectedElectivesList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0);
    }
  } catch {
    // Ignore malformed JSON
  }
  return [];
}

function parseSelectedParallelGroupsJson(
  raw: string | null | undefined
): Record<string, string> | undefined {
  if (!raw) return undefined;
  try {
    return normalizeSelectedParallelGroups(JSON.parse(raw));
  } catch {
    return undefined;
  }
}

function matchesStudentLessonProfile(
  lesson: {
    subgroup: number | null;
    subject: string;
    teacher?: string | null;
    is_elective?: number;
    elective_key?: string | null;
    track_number?: number | null;
    week_type?: string | null;
    lesson_date?: string | null;
    status?: string;
  },
  row: Pick<
    ActiveSubscriptionRow,
    | 'university_id'
    | 'group_id'
    | 'department'
    | 'subgroup'
    | 'elective_course'
    | 'selected_electives'
    | 'selected_track'
    | 'selected_parallel_groups'
  >,
  weekParity?: 'numerator' | 'denominator'
): boolean {
  if (lesson.subgroup !== null && lesson.subgroup !== row.subgroup) {
    return false;
  }
  if (row.department) {
    const lessonDepts = resolveDepartmentsForLesson(row.university_id, row.group_id, lesson.subject);
    if (lessonDepts && !lessonDepts.includes(row.department as 'sp' | 'oit' | 'rks' | 'rkt')) {
      return false;
    }
  }
  if (lesson.status === 'cancelled') return false;
  if (
    lesson.track_number !== undefined &&
    lesson.track_number !== null &&
    row.selected_track !== undefined &&
    row.selected_track !== null &&
    lesson.track_number !== row.selected_track
  ) {
    return false;
  }
  const selectedParallel = parseSelectedParallelGroupsJson(row.selected_parallel_groups);
  if (selectedParallel) {
    const ok = matchesParallelGroupSelection(
      {
        subject: lesson.subject,
        teacher: lesson.teacher,
        isElective: lesson.is_elective === 1,
        subgroup: lesson.subgroup === 1 || lesson.subgroup === 2 ? lesson.subgroup : null,
        trackNumber: lesson.track_number,
      },
      selectedParallel
    );
    if (!ok) {
      return false;
    }
  }
  if (lesson.is_elective === 1) {
    if (!lesson.elective_key) return false;
    if (lesson.elective_key.startsWith('el_')) {
      const selected = parseSelectedElectivesList(row.selected_electives);
      if (!selected.includes(lesson.elective_key)) {
        return false;
      }
    } else {
      const electiveCourse = row.elective_course ?? 'freelance';
      if (electiveCourse !== 'both' && lesson.elective_key !== electiveCourse) {
        return false;
      }
    }
  }
  if (
    weekParity &&
    !lesson.lesson_date &&
    lesson.week_type &&
    lesson.week_type !== 'both' &&
    lesson.week_type !== weekParity
  ) {
    return false;
  }
  return true;
}

function pluralizePairs(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return 'пара';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'пари';
  return 'пар';
}

interface CandidateNotification {
  type: 'morning' | 'before_lesson' | 'before_end' | 'evening' | 'friday';
  dedupKey: string;
  payload: PushPayload;
}

export interface AttendanceSummaryCounts {
  total: number;
  attended: number;
  absent: number;
  excused: number;
  unmarked: number;
}

export interface UserAttendanceEntry {
  lesson_id: string;
  lesson_date: string;
  status: string;
}

export function computeSummaryCounts(
  lessons: ReadonlyArray<{ lesson_id: string; lesson_date: string | null; day_of_week?: number }>,
  attendance: readonly UserAttendanceEntry[],
  fallbackDateIso: string,
  mondayIso?: string
): AttendanceSummaryCounts {
  const statusMap = new Map<string, string>();
  for (const rec of attendance) {
    statusMap.set(`${rec.lesson_id}:${rec.lesson_date}`, rec.status);
  }

  let attended = 0;
  let absent = 0;
  let excused = 0;
  let unmarked = 0;

  for (const lesson of lessons) {
    const dateKey =
      lesson.lesson_date ??
      (mondayIso && typeof lesson.day_of_week === 'number' && lesson.day_of_week >= 1 && lesson.day_of_week <= 7
        ? addDaysToIso(mondayIso, lesson.day_of_week - 1)
        : fallbackDateIso);
    const status = statusMap.get(`${lesson.lesson_id}:${dateKey}`);
    if (status === 'attended' || status === 'present') {
      attended += 1;
    } else if (status === 'absent') {
      absent += 1;
    } else if (status === 'excused') {
      excused += 1;
    } else {
      // Unmarked or 'unmarked' tombstone is NEVER counted as absent
      unmarked += 1;
    }
  }

  return {
    total: lessons.length,
    attended,
    absent,
    excused,
    unmarked,
  };
}

function formatSummaryLine(counts: AttendanceSummaryCounts): string {
  if (counts.unmarked === counts.total) {
    return `Відміток відвідуваності поки немає (не відмічено: ${counts.unmarked}).`;
  }
  const parts = [`Відвідано: ${counts.attended}`, `пропущено: ${counts.absent}`];
  if (counts.excused > 0) parts.push(`поважна: ${counts.excused}`);
  if (counts.unmarked > 0) parts.push(`не відмічено: ${counts.unmarked}`);
  return parts.join(', ') + '.';
}

export function filterLessonsForPush<
  T extends {
    lesson_id: string;
    lesson_date: string | null;
    day_of_week?: number;
    pair_number?: number;
    subgroup: number | null;
    subject: string;
    lesson_type?: string | null;
    teacher?: string | null;
    room?: string | null;
    is_elective?: number;
    elective_key?: string | null;
    track_number?: number | null;
    week_type?: string | null;
    group_label?: string | null;
    status?: string;
  }
>(
  lessons: readonly T[],
  row: Pick<
    ActiveSubscriptionRow,
    | 'university_id'
    | 'group_id'
    | 'department'
    | 'subgroup'
    | 'elective_course'
    | 'selected_electives'
    | 'selected_track'
    | 'selected_parallel_groups'
  >,
  weekParity?: 'numerator' | 'denominator'
): T[] {
  // 1. Apply non-parallel filters first (subgroup, department, cancelled, track, elective, week_type)
  const baseRowWithoutParallel = { ...row, selected_parallel_groups: null };
  const baseFiltered = lessons.filter((l) =>
    matchesStudentLessonProfile(l, baseRowWithoutParallel, weekParity)
  );
  const selectedParallel = parseSelectedParallelGroupsJson(row.selected_parallel_groups);

  // 2. Group potential parallel candidates by (date|dow, pair_number, dimKey)
  const slotGroups = new Map<string, T[]>();
  const slotOrder: Array<{ key: string; single?: T }> = [];
  const seenSlots = new Set<string>();

  for (const lesson of baseFiltered) {
    const isCandidate =
      lesson.is_elective !== 1 &&
      lesson.subgroup === null &&
      (lesson.track_number === undefined || lesson.track_number === null);
    if (!isCandidate || lesson.pair_number === undefined) {
      slotOrder.push({ key: `single:${lesson.lesson_id}:${lesson.lesson_date ?? ''}`, single: lesson });
      continue;
    }
    const dimKey = computeParallelDimensionKey(lesson.subject);
    const normType = (lesson.lesson_type ?? '').trim().toLowerCase();
    const slotKey = `${lesson.lesson_date ?? `d${lesson.day_of_week ?? 0}`}|${lesson.pair_number}|${normType}|${dimKey}`;
    let bucket = slotGroups.get(slotKey);
    if (!bucket) {
      bucket = [];
      slotGroups.set(slotKey, bucket);
    }
    bucket.push(lesson);
    if (!seenSlots.has(slotKey)) {
      seenSlots.add(slotKey);
      slotOrder.push({ key: slotKey });
    }
  }

  // 3. Resolve each slot safely:
  //    - Single lesson in slot: apply selectedParallel only if it belongs to a configured dim AND matches, else keep if general
  //    - Multiple parallel lessons in same slot:
  //      * If user has a valid selection matching >=1 lesson in this slot -> keep ONLY matching lessons
  //      * If user has NO selection or a STALE selection (matches 0 lessons) -> collapse into 1 summary entry
  //        so Push NEVER spams 10+ alternative notifications for unselected/stale subgroups!
  const result: T[] = [];
  for (const entry of slotOrder) {
    if (entry.single) {
      result.push(entry.single);
      continue;
    }
    const bucket = slotGroups.get(entry.key) ?? [];
    if (bucket.length <= 1) {
      const only = bucket[0];
      if (!only) continue;
      if (selectedParallel) {
        const dimKey = computeParallelDimensionKey(only.subject);
        if (selectedParallel[dimKey]) {
          // Only filter out if the same dimKey actually has a matching lesson elsewhere in this day
          const anyMatchInDay = baseFiltered.some((l) =>
            matchesParallelGroupSelection(
              {
                subject: l.subject,
                teacher: l.teacher,
                isElective: l.is_elective === 1,
                subgroup: l.subgroup === 1 || l.subgroup === 2 ? l.subgroup : null,
                trackNumber: l.track_number,
                groupLabel: l.group_label ?? undefined,
              },
              { [dimKey]: selectedParallel[dimKey]! }
            ) && computeParallelDimensionKey(l.subject) === dimKey
          );
          if (
            anyMatchInDay &&
            !matchesParallelGroupSelection(
              {
                subject: only.subject,
                teacher: only.teacher,
                isElective: only.is_elective === 1,
                subgroup: only.subgroup === 1 || only.subgroup === 2 ? only.subgroup : null,
                trackNumber: only.track_number,
                groupLabel: only.group_label ?? undefined,
              },
              selectedParallel
            )
          ) {
            continue;
          }
        }
      }
      result.push(only);
      continue;
    }

    // Multiple parallel lessons in the same (date, pair_number, dimKey) slot
    if (selectedParallel) {
      const matched = bucket.filter((l) =>
        matchesParallelGroupSelection(
          {
            subject: l.subject,
            teacher: l.teacher,
            isElective: l.is_elective === 1,
            subgroup: l.subgroup === 1 || l.subgroup === 2 ? l.subgroup : null,
            trackNumber: l.track_number,
            groupLabel: l.group_label ?? undefined,
          },
          selectedParallel
        )
      );
      if (matched.length > 0 && matched.length < bucket.length) {
        // Specific option or language variant matched cleanly
        if (matched.length > 1) {
          // Language-level ("усі викладачі") still has multiple teachers -> collapse to 1 notification per slot
          const first = matched[0]!;
          result.push({ ...first, teacher: null, room: null });
        } else {
          result.push(...matched);
        }
        continue;
      }
    }

    // Unselected or stale selection on a multi-option parallel slot -> collapse to 1 clean notification
    const rep = bucket[0]!;
    const { baseSubject } = parseParallelSubject(rep.subject);
    result.push({
      ...rep,
      lesson_id: `parallel_${computeParallelDimensionKey(rep.subject)}_p${rep.pair_number}`,
      subject: `${baseSubject} (оберіть підгрупу)`,
      teacher: null,
      room: null,
    });
  }

  return result;
}

export function evaluateNotificationsForUser(
  row: ActiveSubscriptionRow,
  local: LocalDateTimeParts,
  todayLessons: readonly ScheduledLessonRow[],
  weekLessonsCount: number,
  todaySummary?: AttendanceSummaryCounts,
  weekSummary?: AttendanceSummaryCounts,
  queued = false
): CandidateNotification[] {
  const candidates: CandidateNotification[] = [];
  const scheduleScope = `${row.university_id}:${row.group_id}:s${row.subgroup}`;

  // Filter lessons by student's subgroup, track, week parity, selected DVVS electives, and parallel subgroups
  const weekParity = getWeekParityFromIso(local.isoDate);
  const myTodayLessons = filterLessonsForPush(todayLessons, row, weekParity).sort(
    (a, b) => a.pair_number - b.pair_number || a.start_time.localeCompare(b.start_time)
  );

  // 1. Morning digest
  if (row.morning_enabled === 1) {
    const targetMin = hhmmToMinutes(row.morning_time);
    if (targetMin !== null && isTimeInCronWindow(local.minutesOfDay, targetMin)) {
      const first = myTodayLessons[0];
      const body = first
        ? `Сьогодні у тебе ${myTodayLessons.length} ${pluralizePairs(myTodayLessons.length)}\nПерша пара о ${first.start_time} — ${first.subject}. Відкрий розклад для деталей.`
        : 'Сьогодні пар немає\nМожеш спокійно відпочити!';

      candidates.push({
        type: 'morning',
        dedupKey: `${row.sub_id}:${scheduleScope}:morning:${local.isoDate}`,
        payload: {
          title: 'Uni Schedule',
          body,
          tag: `morning-${local.isoDate}`,
          url: `/?date=${local.isoDate}`,
          ttlSeconds: 21600,
          urgency: 'normal',
          actions: [{ action: 'open-schedule', title: 'Відкрити розклад' }],
        },
      });
    }
  }

  // 2. Before lesson & 3. Before lesson end
  for (const lesson of myTodayLessons) {
    const startMin = hhmmToMinutes(lesson.start_time);
    const endMin = hhmmToMinutes(lesson.end_time);

    if (row.before_lesson_enabled === 1 && startMin !== null) {
      const remindAt = startMin - row.before_lesson_minutes;
      if (isTimeInCronWindow(local.minutesOfDay, remindAt)) {
        const roomText = lesson.room ? ` · Аудиторія ${lesson.room}` : '';
        candidates.push({
          type: 'before_lesson',
          dedupKey: `${row.sub_id}:${scheduleScope}:before_lesson:${local.isoDate}:${lesson.lesson_id}@${lesson.start_time}`,
          payload: {
            title: 'Uni Schedule',
            body: `${queued ? "Початок пари" : `Через ${startMin - local.minutesOfDay} хв`} — ${lesson.subject}\n${lesson.start_time}–${lesson.end_time}${roomText}`,
            tag: `before-${lesson.lesson_id}-${local.isoDate}`,
            url: `/?date=${local.isoDate}&lesson=${encodeURIComponent(lesson.lesson_id)}`,
            ttlSeconds: Math.min(15, startMin - local.minutesOfDay) * 60,
            urgency: 'high',
            actions: [{ action: 'open-schedule', title: 'Деталі пари' }],
          },
        });
      }
    }

    if (row.before_end_enabled === 1 && endMin !== null) {
      const remindEndAt = endMin - row.before_end_minutes;
      if (isTimeInCronWindow(local.minutesOfDay, remindEndAt)) {
        candidates.push({
          type: 'before_end',
          dedupKey: `${row.sub_id}:${scheduleScope}:before_end:${local.isoDate}:${lesson.lesson_id}@${lesson.end_time}`,
          payload: {
            title: 'Uni Schedule',
            body: `${queued ? "Завершення пари" : `До завершення пари ${endMin - local.minutesOfDay} хв`} — ${lesson.subject}\nКінець о ${lesson.end_time}. Не забудь відмітити відвідуваність.`,
            tag: `end-${lesson.lesson_id}-${local.isoDate}`,
            url: `/?date=${local.isoDate}&lesson=${encodeURIComponent(lesson.lesson_id)}`,
            ttlSeconds: Math.min(15, endMin - local.minutesOfDay) * 60,
            urgency: 'high',
            actions: [{ action: 'open-schedule', title: 'Відмітити' }],
          },
        });
      }
    }
  }

  // 4. Evening summary (accurate counts from synced attendance_records)
  if (row.evening_enabled === 1 && myTodayLessons.length > 0) {
    const targetMin = hhmmToMinutes(row.evening_time);
    if (targetMin !== null && isTimeInCronWindow(local.minutesOfDay, targetMin)) {
      const counts =
        todaySummary ??
        computeSummaryCounts(myTodayLessons, [], local.isoDate);
      candidates.push({
        type: 'evening',
        dedupKey: `${row.sub_id}:${scheduleScope}:evening:${local.isoDate}`,
        payload: {
          title: 'Uni Schedule',
          body: `Підсумок дня: ${counts.total} ${pluralizePairs(counts.total)}\n${formatSummaryLine(counts)}`,
          tag: `evening-${local.isoDate}`,
          url: '/?tab=stats',
          ttlSeconds: 21600,
          urgency: 'normal',
        },
      });
    }
  }

  // 5. Friday summary (configurable time, only on Fridays with scheduled lessons)
  if (row.friday_enabled === 1 && local.weekday === 5 && weekLessonsCount > 0) {
    const targetMin = hhmmToMinutes(row.friday_time);
    if (targetMin !== null && isTimeInCronWindow(local.minutesOfDay, targetMin)) {
      const counts = weekSummary ?? {
        total: weekLessonsCount,
        attended: 0,
        absent: 0,
        excused: 0,
        unmarked: weekLessonsCount,
      };
      candidates.push({
        type: 'friday',
        dedupKey: `${row.sub_id}:${scheduleScope}:friday:${local.isoDate}`,
        payload: {
          title: 'Uni Schedule',
          body: `Тиждень завершено: ${counts.total} ${pluralizePairs(counts.total)}\n${formatSummaryLine(counts)}`,
          tag: `friday-${local.isoDate}`,
          url: '/?tab=stats',
          ttlSeconds: 21600,
          urgency: 'normal',
        },
      });
    }
  }

  return candidates;
}

export interface CronLatencyMetrics {
  scheduledAt: string;
  cronStartedAt: string;
  cronFinishedAt: string;
  cronLagMs: number;
  processingMs: number;
  pushAvgRttMs: number;
}

export interface CronRunStats {
  checkedSubscriptions: number;
  attempted: number;
  sent: number;
  deduplicated: number;
  expiredDeleted: number;
  failed: number;
  deferredByBudget?: number;
  retried?: number;
  expiredByLateness?: number;
  externalRequests?: number;
  pendingQueueSize?: number;
  eligible?: number;
  latency: CronLatencyMetrics;
}

const MAX_SUBSCRIPTIONS_PER_TICK = 25;
const MAX_CONCURRENT_DELIVERIES = 10;
const MAX_QUEUE_DELIVERY_ATTEMPTS = 3;
const durableQueueSupportByDb = new WeakMap<D1Database, boolean>();

/**
 * Maximum acceptable delivery lateness (in minutes) before a queued notification
 * expires and is dropped instead of arriving hours late (V5-026).
 */
export function getMaxLatenessMinutesForType(type: string): number {
  if (type === 'before_lesson' || type === 'before_end') return 15;
  if (type === 'exam_1h' || type === 'consultation') return 20;
  return 45;
}

export interface ScheduledAcademicEventRow {
  id: string;
  event_type: string;
  subject: string;
  event_date: string;
  start_time: string | null;
  teacher: string | null;
  classroom: string | null;
  confirmation_status: string;
}

export interface AcademicReminderCandidate {
  dedupKey: string;
  type: 'exam_24h' | 'exam_1h' | 'credit_eve' | 'consultation';
  eventId: string;
  eventDate: string;
  payload: PushPayload;
}

/**
 * Evaluates window-bounded academic reminders (exams, credits, consultations) in the user's
 * local timezone (Europe/Kyiv by default).
 *
 * CRITICAL SAFETY INVARIANT:
 * - Never generates a fake `exam_1h` reminder when `start_time` is NULL ("Час уточнюється").
 * - Respects explicit user opt-out flags (`exam_24h_enabled`, `exam_1h_enabled`, `credit_eve_enabled`, `consultation_enabled`).
 */
export function evaluateAcademicRemindersForUser(
  row: ActiveSubscriptionRow,
  local: LocalDateTimeParts,
  academicEvents: ScheduledAcademicEventRow[]
): AcademicReminderCandidate[] {
  const candidates: AcademicReminderCandidate[] = [];
  const tomorrowIso = addDaysToIso(local.isoDate, 1);

  for (const ev of academicEvents) {
    if (ev.confirmation_status !== 'confirmed') continue;
    const roomStr = ev.classroom ? `, ${ev.classroom}` : '';
    const teacherStr = ev.teacher ? ` (${ev.teacher})` : '';

    // 1. Exam 24h before (fires tomorrow's exam at its start_time, or 09:00 if time TBD)
    if (
      ev.event_type === 'exam' &&
      ev.event_date === tomorrowIso &&
      row.exam_24h_enabled !== 0
    ) {
      const targetMin = ev.start_time ? (hhmmToMinutes(ev.start_time) ?? 9 * 60) : 9 * 60;
      if (isTimeInCronWindow(local.minutesOfDay, targetMin)) {
        const timeLabel = ev.start_time ? ` о ${ev.start_time}` : ' (час уточнюється)';
        candidates.push({
          dedupKey: `academic:exam_24h:${ev.id}:${ev.event_date}:${row.sub_id}`,
          type: 'exam_24h',
          eventId: ev.id,
          eventDate: ev.event_date,
          payload: {
            title: `Іспит завтра${timeLabel}`,
            body: `${ev.subject}${roomStr}${teacherStr}`,
            tag: `academic-exam-24h-${ev.id}`,
            url: `/?date=${ev.event_date}`,
          },
        });
      }
    }

    // 2. Exam 1h before — ONLY when official start_time is explicitly known!
    if (
      ev.event_type === 'exam' &&
      ev.event_date === local.isoDate &&
      row.exam_1h_enabled !== 0 &&
      ev.start_time
    ) {
      const startMin = hhmmToMinutes(ev.start_time);
      if (startMin !== null && startMin >= 60 && isTimeInCronWindow(local.minutesOfDay, startMin - 60)) {
        candidates.push({
          dedupKey: `academic:exam_1h:${ev.id}:${ev.event_date}:${row.sub_id}`,
          type: 'exam_1h',
          eventId: ev.id,
          eventDate: ev.event_date,
          payload: {
            title: `Іспит за годину (${ev.start_time})`,
            body: `${ev.subject}${roomStr}${teacherStr}`,
            tag: `academic-exam-1h-${ev.id}`,
            url: `/?date=${ev.event_date}`,
          },
        });
      }
    }

    // 3. Credit eve reminder (18:00 the day before a credit)
    if (
      ev.event_type === 'credit' &&
      ev.event_date === tomorrowIso &&
      row.credit_eve_enabled !== 0
    ) {
      if (isTimeInCronWindow(local.minutesOfDay, 18 * 60)) {
        const timeLabel = ev.start_time ? ` о ${ev.start_time}` : '';
        candidates.push({
          dedupKey: `academic:credit_eve:${ev.id}:${ev.event_date}:${row.sub_id}`,
          type: 'credit_eve',
          eventId: ev.id,
          eventDate: ev.event_date,
          payload: {
            title: `Залік завтра${timeLabel}`,
            body: `${ev.subject}${roomStr}${teacherStr}`,
            tag: `academic-credit-eve-${ev.id}`,
            url: `/?date=${ev.event_date}`,
          },
        });
      }
    }

    // 4. Consultation reminder (1h before if start_time known, else 08:30 on the day)
    if (
      ev.event_type === 'consultation' &&
      ev.event_date === local.isoDate &&
      row.consultation_enabled !== 0
    ) {
      const startMin = ev.start_time ? hhmmToMinutes(ev.start_time) : null;
      const targetMin = startMin !== null && startMin >= 60 ? startMin - 60 : 8 * 60 + 30;
      if (isTimeInCronWindow(local.minutesOfDay, targetMin)) {
        const timeLabel = ev.start_time ? ` о ${ev.start_time}` : '';
        candidates.push({
          dedupKey: `academic:consultation:${ev.id}:${ev.event_date}:${row.sub_id}`,
          type: 'consultation',
          eventId: ev.id,
          eventDate: ev.event_date,
          payload: {
            title: `Консультація сьогодні${timeLabel}`,
            body: `${ev.subject}${roomStr}${teacherStr}`,
            tag: `academic-consultation-${ev.id}`,
            url: `/?date=${ev.event_date}`,
          },
        });
      }
    }
  }

  return candidates;
}

export interface AcademicEventChangeNotice {
  eventId: string;
  eventType: string;
  subject: string;
  changeKind: 'rescheduled' | 'cancelled' | 'updated';
  changeRevision: string; // stable hash/timestamp of this specific change
  eventDate: string;
  previousDate?: string | null;
  startTime?: string | null;
  classroom?: string | null;
}

export interface AcademicChangeCandidate {
  dedupKey: string;
  type: 'academic_change';
  eventId: string;
  eventDate: string;
  reminderType: string;
  payload: PushPayload;
}

/**
 * Evaluates academic_change Push notifications for rescheduled, cancelled, or updated
 * academic events (exams, credits, consultations).
 * Strictly enforces:
 * - explicit user opt-out (`academic_change_enabled === 0`)
 * - atomic per-revision deduplication (`academic:change:<eventId>:<changeRevision>:<subId>`)
 */
export function evaluateAcademicChangeNotificationsForUser(
  row: ActiveSubscriptionRow,
  changes: AcademicEventChangeNotice[]
): AcademicChangeCandidate[] {
  if (row.academic_change_enabled === 0) return [];
  const candidates: AcademicChangeCandidate[] = [];

  for (const ch of changes) {
    const timeStr = ch.startTime ? ` о ${ch.startTime}` : '';
    const roomStr = ch.classroom ? `, ${ch.classroom}` : '';
    let title: string;
    let body: string;

    if (ch.changeKind === 'cancelled') {
      title = `Скасовано подію сесії`;
      body = `${ch.subject} (${ch.eventDate}) позначено як скасовану в офіційному розкладі.`;
    } else if (ch.changeKind === 'rescheduled') {
      const fromStr = ch.previousDate && ch.previousDate !== ch.eventDate ? `з ${ch.previousDate} ` : '';
      title = `Перенесено подію сесії`;
      body = `${ch.subject}: перенесено ${fromStr}на ${ch.eventDate}${timeStr}${roomStr}`;
    } else {
      title = `Оновлення розкладу сесії`;
      body = `${ch.subject} (${ch.eventDate}${timeStr}${roomStr})`;
    }

    candidates.push({
      dedupKey: `academic:change:${ch.eventId}:${ch.changeRevision}:${row.sub_id}`,
      type: 'academic_change',
      eventId: ch.eventId,
      eventDate: ch.eventDate,
      reminderType: `academic_change:${ch.changeRevision}`,
      payload: {
        title,
        body,
        tag: `academic-change-${ch.eventId}-${ch.changeRevision}`,
        url: `/?date=${ch.eventDate}`,
      },
    });
  }

  return candidates;
}

/**
 * Daily D1 operational table TTL retention cleanup (V5-028).
 * Strictly preserves `history_backfill:%` markers in `schedule_sync_logs`.
 */
export async function pruneOperationalTables(
  db: D1Database,
  nowUtc: Date = new Date()
): Promise<{
  rateLimitBucketsDeleted: number;
  notificationLogsDeleted: number;
  scheduleSyncLogsDeleted: number;
  academicDeliveriesDeleted: number;
}> {
  const nowSec = Math.floor(nowUtc.getTime() / 1000);
  const rateLimitCutoffSec = nowSec - 3600; // 1 hour past reset_at
  const notifCutoffIso = new Date(nowUtc.getTime() - 30 * 86400 * 1000).toISOString();
  const syncLogCutoffIso = new Date(nowUtc.getTime() - 30 * 86400 * 1000).toISOString();
  const academicCutoffIso = new Date(nowUtc.getTime() - 180 * 86400 * 1000).toISOString();
  const queueCutoffIso = new Date(nowUtc.getTime() - 7 * 86400 * 1000).toISOString();

  const [r1, r2, r3, r4] = await Promise.all([
    db
      .prepare(`DELETE FROM rate_limit_buckets WHERE reset_at < ?`)
      .bind(rateLimitCutoffSec)
      .run(),
    db
      .prepare(`DELETE FROM notification_logs WHERE sent_at < ?`)
      .bind(notifCutoffIso)
      .run(),
    db
      .prepare(
        `DELETE FROM schedule_sync_logs
         WHERE synced_at < ?
           AND (error_message IS NULL OR error_message NOT LIKE 'history_backfill:%')`
      )
      .bind(syncLogCutoffIso)
      .run(),
    db
      .prepare(`DELETE FROM academic_notification_deliveries WHERE sent_at < ?`)
      .bind(academicCutoffIso)
      .run(),
    db
      .prepare(
        `DELETE FROM notification_delivery_queue
         WHERE status IN ('sent', 'failed', 'expired') AND updated_at < ?`
      )
      .bind(queueCutoffIso)
      .run()
      .catch(() => ({ meta: { changes: 0 } })),
  ]);

  return {
    rateLimitBucketsDeleted: r1.meta?.changes ?? 0,
    notificationLogsDeleted: r2.meta?.changes ?? 0,
    scheduleSyncLogsDeleted: r3.meta?.changes ?? 0,
    academicDeliveriesDeleted: r4.meta?.changes ?? 0,
  };
}

export async function runNotificationCron(
  env: Env,
  nowUtc: Date = new Date(),
  // Synthetic ticks can replay a logical date. Live Cron passes the actual scheduled epoch.
  tickEpochMs: number = Date.now()
): Promise<CronRunStats & { deferredByBudget?: number }> {
  const startedMs = Date.now();
  const scheduledAtIso = nowUtc.toISOString();
  const cronStartedAtIso = new Date(startedMs).toISOString();
  let rttSumMs = 0;
  let rttCount = 0;

  const stats: CronRunStats = {
    checkedSubscriptions: 0,
    attempted: 0,
    sent: 0,
    deduplicated: 0,
    expiredDeleted: 0,
    failed: 0,
    deferredByBudget: 0,
    retried: 0,
    expiredByLateness: 0,
    externalRequests: 0,
    pendingQueueSize: 0,
    eligible: 0,
    latency: {
      scheduledAt: scheduledAtIso,
      cronStartedAt: cronStartedAtIso,
      cronFinishedAt: cronStartedAtIso,
      cronLagMs: Math.max(0, startedMs - nowUtc.getTime()),
      processingMs: 0,
      pushAvgRttMs: 0,
    },
  };

  // V5-028: Run daily D1 retention cleanup once per day at 03:00-03:04 Europe/Kyiv
  const kyivNow = getLocalDateTimeParts(nowUtc, 'Europe/Kyiv');
  if (kyivNow.minutesOfDay >= 180 && kyivNow.minutesOfDay < 185) {
    try {
      await pruneOperationalTables(env.DB, nowUtc);
    } catch (err) {
      console.error(
        JSON.stringify({
          event: 'cron_retention_prune_error',
          error: err instanceof Error ? err.message.slice(0, 160) : 'Unknown prune error',
        })
      );
    }
  }

  // V5-032 & V5-062: Bounded daily academic source freshness check at 03:05-03:09 Europe/Kyiv
  // (at most 3 HTTPS HEAD probes to allowlisted *.lnu.edu.ua sources, redirect:'error', 0 impact on peak push ticks)
  if (kyivNow.minutesOfDay >= 185 && kyivNow.minutesOfDay < 190) {
    try {
      const freshness = await checkAcademicSourcesFreshness(env, nowUtc);
      if (freshness.checked > 0 || freshness.rejectedUrls > 0) {
        console.info(
          JSON.stringify({
            event: 'cron_academic_freshness',
            ...freshness,
          })
        );
      }
    } catch (err) {
      console.error(
        JSON.stringify({
          event: 'cron_academic_freshness_error',
          error: err instanceof Error ? err.message.slice(0, 160) : 'Unknown freshness error',
        })
      );
    }
  }

  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) {
    return stats;
  }

  const parsedBudget = Number(env.MAX_PUSH_SUBREQUESTS_PER_TICK);
  const maxPushSubrequests =
    Number.isSafeInteger(parsedBudget) && parsedBudget > 0 ? parsedBudget : 25;
  let pushSubrequestsUsed = 0;
  const tryReserveSubrequest = (): boolean => {
    if (pushSubrequestsUsed >= maxPushSubrequests) {
      return false;
    }
    pushSubrequestsUsed += 1;
    return true;
  };

  // OMEGA-007: Cache durable queue table presence per DB binding (once true, avoids 288 sqlite_master scans/day)
  let hasDurableQueue = durableQueueSupportByDb.get(env.DB) ?? false;
  if (!hasDurableQueue) {
    // Only a successful empty lookup proves a legacy schema. Never bypass leases on D1 errors.
    const tableCheck = await env.DB.prepare(
      `SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'notification_delivery_queue'`
    ).first<{ name?: string }>();
    hasDurableQueue = tableCheck?.name === 'notification_delivery_queue';
    if (hasDurableQueue) {
      durableQueueSupportByDb.set(env.DB, true);
    }
  }

  const nowIsoTick = nowUtc.toISOString();
  const alreadyPendingKeys = new Set<string>();
  if (hasDurableQueue) {
    const expireRes = await env.DB.prepare(
      `UPDATE notification_delivery_queue
       SET status = 'expired',
           updated_at = ?,
           last_error = 'Expired past max lateness window'
       WHERE status = 'pending' AND expires_at <= ?`
    )
      .bind(nowIsoTick, nowIsoTick)
      .run();
    stats.expiredByLateness = expireRes.meta?.changes ?? 0;

    const existingPendingRes = await env.DB.prepare(
      `SELECT dedup_key FROM notification_delivery_queue WHERE status = 'pending' AND expires_at > ?`
    )
      .bind(nowIsoTick)
      .all<{ dedup_key: string }>();
    for (const r of existingPendingRes.results ?? []) {
      alreadyPendingKeys.add(r.dedup_key);
    }
  }

  const vapid: VapidConfig = {
    publicKey: env.VAPID_PUBLIC_KEY,
    privateKey: env.VAPID_PRIVATE_KEY,
    subject: env.VAPID_SUBJECT ?? 'mailto:admin@uni-schedule.app',
  };

  const subsResult = await env.DB.prepare(
    `SELECT ps.id AS sub_id, ps.user_id, ps.device_id, ps.endpoint, ps.p256dh, ps.auth,
            sp.university_id, sp.faculty_id, sp.group_id, sp.subgroup, sp.timezone,
            np.morning_enabled, np.morning_time,
            np.before_lesson_enabled, np.before_lesson_minutes,
            np.before_end_enabled, np.before_end_minutes,
            np.evening_enabled, np.evening_time,
            np.friday_enabled, np.friday_time,
            COALESCE(np.exam_24h_enabled, 1) AS exam_24h_enabled,
            COALESCE(np.exam_1h_enabled, 1) AS exam_1h_enabled,
            COALESCE(np.credit_eve_enabled, 1) AS credit_eve_enabled,
            COALESCE(np.consultation_enabled, 1) AS consultation_enabled,
            COALESCE(np.academic_change_enabled, 1) AS academic_change_enabled,
            sp.department, sp.elective_course, sp.selected_electives, sp.selected_track,
            sp.selected_parallel_groups, sp.revision, ug.schedule_source_type, ug.covered_from, ug.covered_to
     FROM push_subscriptions ps
     JOIN user_devices ud ON ud.id = ps.device_id AND ud.revoked_at IS NULL
     JOIN student_profiles sp ON sp.user_id = ps.user_id
     JOIN notification_preferences np ON np.user_id = ps.user_id AND np.enabled = 1
     LEFT JOIN university_groups ug ON ug.id = (sp.university_id || ':' || sp.group_id)
     WHERE ps.fail_count < 10 AND sp.source_mode = 'live' AND sp.revision > 0
     ORDER BY ps.created_at ASC`
  ).all<ActiveSubscriptionRow>();

  const rows = subsResult.results ?? [];
  stats.checkedSubscriptions = rows.length;

  // Cache in-flight Promises per (groupKey, date/week) so concurrent Promise.allSettled subscribers
  // in the same Cron tick truly share 1 SQL query per unique group!
  const canonicalGroupCache = new Map<string, Promise<string>>();
  const dayScheduleCache = new Map<string, Promise<ScheduledLessonRow[]>>();
  const academicEventsCache = new Map<string, Promise<ScheduledAcademicEventRow[]>>();

  // OMEGA-002 (A2): Cache getLocalDateTimeParts per unique timezone so Intl.DateTimeFormat
  // is invoked once per timezone (e.g. 1x for Europe/Kyiv) instead of 2x per subscriber.
  const localByTimezone = new Map<string, ReturnType<typeof getLocalDateTimeParts>>();
  const getCachedLocal = (timezone: string): ReturnType<typeof getLocalDateTimeParts> => {
    const key = timezone || 'Europe/Kyiv';
    let cached = localByTimezone.get(key);
    if (!cached) {
      cached = getLocalDateTimeParts(nowUtc, key);
      localByTimezone.set(key, cached);
    }
    return cached;
  };

  // OMEGA-002 (A1): Collect durable queue inserts across all subscribers and flush in bulk
  // via json_each(?) (1 SQL statement per 100 items instead of 100 separate batch/INSERT calls).
  interface PendingEnqueueItem {
    id: string;
    dedupKey: string;
    userId: string;
    deviceId: string;
    subId: string;
    type: string;
    payloadJson: string;
    academicEventId: string | null;
    academicEventDate: string | null;
    expiresAt: string;
  }
  const pendingEnqueueItems: PendingEnqueueItem[] = [];

  // OMEGA-002: Prefetch group directory, academic scope owners, academic events, and daily
  // schedule entries in batched json_each(?) queries instead of N+1 per-group loops.
  const MAX_SQL_BATCH_KEYS = 200;
  if (rows.length > 0) {
    const rawGroupInfos = new Map<
      string,
      { universityId: string; rawGroup: string; stripped: string; fallbackKey: string; norm: string }
    >();
    const rowLocals = new Map<string, ReturnType<typeof getLocalDateTimeParts>>();
    const allTodayDates = new Set<string>();
    const allAcadDates = new Set<string>();
    const allWeekdays = new Set<number>();

    for (const row of rows) {
      const local = getCachedLocal(row.timezone);
      rowLocals.set(row.sub_id, local);
      allTodayDates.add(local.isoDate);
      allAcadDates.add(local.isoDate);
      allAcadDates.add(addDaysToIso(local.isoDate, 1));
      allWeekdays.add(local.weekday);

      const rawKey = `${row.university_id}:${row.group_id}`;
      if (!rawGroupInfos.has(rawKey)) {
        const trimmed = row.group_id.trim();
        const stripped = trimmed.startsWith(`${row.university_id}:`)
          ? trimmed.slice(row.university_id.length + 1).trim()
          : trimmed;
        rawGroupInfos.set(rawKey, {
          universityId: row.university_id,
          rawGroup: row.group_id,
          stripped,
          fallbackKey: `${row.university_id}:${stripped}`,
          norm: normalizeGroupHomoglyphs(stripped),
        });
      }
    }

    // 1. Batched university_groups lookup (OMEGA-007: PK id IN first to use sqlite_autoindex_university_groups_1,
    // falling back to indexed (university_id, group_name_norm) ONLY for unmatched homoglyph labels — eliminates full SCAN university_groups!)
    const dirById = new Map<string, { university_id: string; id: string; group_name: string; faculty_id: string | null }>();
    const dirByUniNorm = new Map<string, Array<{ university_id: string; id: string; group_name: string; faculty_id: string | null }>>();
    const infoList = Array.from(rawGroupInfos.values()).filter((g) => g.stripped && !g.stripped.startsWith('__'));
    let dirBatchOk = true;
    for (let i = 0; i < infoList.length; i += MAX_SQL_BATCH_KEYS) {
      const slice = infoList.slice(i, i + MAX_SQL_BATCH_KEYS);
      const ids = Array.from(new Set(slice.map((g) => g.fallbackKey)));
      try {
        const dirRes = await env.DB.prepare(
          `SELECT university_id, id, group_name, faculty_id
           FROM university_groups
           WHERE id IN (SELECT value FROM json_each(?))`
        )
          .bind(JSON.stringify(ids))
          .all<{ university_id: string; id: string; group_name: string; faculty_id: string | null }>();
        for (const gRow of dirRes.results ?? []) {
          dirById.set(gRow.id, gRow);
          const nKey = `${gRow.university_id}|${normalizeGroupHomoglyphs(gRow.group_name)}`;
          const list = dirByUniNorm.get(nKey) ?? [];
          if (!list.some((x) => x.id === gRow.id)) list.push(gRow);
          dirByUniNorm.set(nKey, list);
        }
        // Only query by (university_id, group_name_norm) for groups NOT found by exact PK id
        const unmatchedItems = slice.filter((g) => !dirById.has(g.fallbackKey));
        const unmatchedUnis = Array.from(new Set(unmatchedItems.map((g) => g.universityId)));
        const unmatchedNorms = Array.from(new Set(unmatchedItems.map((g) => g.norm)));
        if (unmatchedUnis.length > 0 && unmatchedNorms.length > 0) {
          const normRes = await env.DB.prepare(
            `SELECT university_id, id, group_name, faculty_id
             FROM university_groups
             WHERE university_id IN (SELECT value FROM json_each(?))
               AND group_name_norm IN (SELECT value FROM json_each(?))`
          )
            .bind(JSON.stringify(unmatchedUnis), JSON.stringify(unmatchedNorms))
            .all<{ university_id: string; id: string; group_name: string; faculty_id: string | null }>();
          for (const gRow of normRes.results ?? []) {
            dirById.set(gRow.id, gRow);
            const nKey = `${gRow.university_id}|${normalizeGroupHomoglyphs(gRow.group_name)}`;
            const list = dirByUniNorm.get(nKey) ?? [];
            if (!list.some((x) => x.id === gRow.id)) list.push(gRow);
            dirByUniNorm.set(nKey, list);
          }
        }
      } catch {
        dirBatchOk = false;
        break;
      }
    }

    if (dirBatchOk) {
      const resolvedGroupKeyByRaw = new Map<string, string>();
      const lnuCandidatesForScope = new Map<
        string,
        { universityId: string; groupId: string; groupFacultyId: string | null }
      >();

      for (const [rawKey, info] of rawGroupInfos.entries()) {
        if (!info.stripped || info.stripped.startsWith('__')) {
          resolvedGroupKeyByRaw.set(rawKey, info.fallbackKey);
          canonicalGroupCache.set(rawKey, Promise.resolve(info.fallbackKey));
          continue;
        }
        const exact = dirById.get(info.fallbackKey);
        const normMatches = dirByUniNorm.get(`${info.universityId}|${info.norm}`) ?? [];
        let canonical = info.fallbackKey;
        if (exact) {
          canonical = exact.id;
        } else if (normMatches.length === 1 && normMatches[0]) {
          canonical = normMatches[0].id;
        }
        resolvedGroupKeyByRaw.set(rawKey, canonical);
        canonicalGroupCache.set(rawKey, Promise.resolve(canonical));

        // Exact academicScope directory check (matches academicScope.ts lines 11-23)
        const label = info.rawGroup.trim().replace(/^lnu:/, '').trim();
        if (info.universityId === 'lnu' && label && !label.startsWith('__') && !/[|:]/.test(label)) {
          const scopeMatches = new Map<string, { university_id: string; id: string; group_name: string; faculty_id: string | null }>();
          if (exact && exact.university_id === 'lnu') scopeMatches.set(exact.id, exact);
          for (const m of normMatches) scopeMatches.set(m.id, m);
          const matchedList = Array.from(scopeMatches.values());
          if (
            matchedList.length === 1 &&
            matchedList[0] &&
            normalizeGroupHomoglyphs(matchedList[0].group_name) === info.norm
          ) {
            lnuCandidatesForScope.set(rawKey, {
              universityId: 'lnu',
              groupId: matchedList[0].id,
              groupFacultyId: matchedList[0].faculty_id ?? null,
            });
          }
        }
      }

      // 2. Batched academic_events ownership check (replaces per-group academicScope owner query)
      const ownersByUniGroup = new Map<string, Array<string | null>>();
      const scopeUniIds = Array.from(new Set(Array.from(lnuCandidatesForScope.values()).map((c) => c.universityId)));
      const scopeGroupIds = Array.from(new Set(Array.from(lnuCandidatesForScope.values()).map((c) => c.groupId)));
      let ownerBatchOk = true;
      for (let i = 0; i < scopeGroupIds.length; i += MAX_SQL_BATCH_KEYS) {
        const slice = scopeGroupIds.slice(i, i + MAX_SQL_BATCH_KEYS);
        try {
          const ownRes = await env.DB.prepare(
            `SELECT DISTINCT university_id, group_id, faculty_id
             FROM academic_events INDEXED BY idx_academic_events_group_date
             WHERE university_id IN (SELECT value FROM json_each(?))
               AND scope_type = 'group'
               AND confirmation_status != 'cancelled'
               AND group_id IN (SELECT value FROM json_each(?))`
          )
            .bind(JSON.stringify(scopeUniIds), JSON.stringify(slice))
            .all<{ university_id: string; group_id: string; faculty_id: string | null }>();
          for (const o of ownRes.results ?? []) {
            const k = `${o.university_id}|${o.group_id}`;
            const arr = ownersByUniGroup.get(k) ?? [];
            arr.push(o.faculty_id ?? null);
            ownersByUniGroup.set(k, arr);
          }
        } catch {
          ownerBatchOk = false;
          break;
        }
      }

      // 3. Resolve valid academic scopes and batch-fetch confirmed academic_events for today & tomorrow
      if (ownerBatchOk) {
        const validScopedKeys = new Map<string, { universityId: string; groupId: string; facultyId: string; isoDate: string; tomorrowIso: string }>();
        for (const row of rows) {
          const local = rowLocals.get(row.sub_id)!;
          const academicKey = JSON.stringify([row.university_id, row.faculty_id, row.group_id, local.isoDate]);
          if (academicEventsCache.has(academicKey)) continue;

          const faculty = row.faculty_id ?? null;
          if (faculty && !knownFaculty(faculty)) {
            academicEventsCache.set(academicKey, Promise.resolve([]));
            continue;
          }
          const rawKey = `${row.university_id}:${row.group_id}`;
          const cand = lnuCandidatesForScope.get(rawKey);
          if (!cand) {
            academicEventsCache.set(academicKey, Promise.resolve([]));
            continue;
          }
          const owners = ownersByUniGroup.get(`${cand.universityId}|${cand.groupId}`) ?? [];
          if (owners.length > 1) {
            academicEventsCache.set(academicKey, Promise.resolve([]));
            continue;
          }
          const sourceFaculty = owners.length === 1 ? owners[0] : undefined;
          const owner = cand.groupFacultyId || sourceFaculty;
          if (
            !owner ||
            !knownFaculty(owner) ||
            (sourceFaculty !== undefined && sourceFaculty !== owner) ||
            (faculty && owner !== faculty)
          ) {
            academicEventsCache.set(academicKey, Promise.resolve([]));
            continue;
          }
          validScopedKeys.set(academicKey, {
            universityId: cand.universityId,
            groupId: cand.groupId,
            facultyId: owner,
            isoDate: local.isoDate,
            tomorrowIso: addDaysToIso(local.isoDate, 1),
          });
        }

        const validAcadUniIds = Array.from(new Set(Array.from(validScopedKeys.values()).map((v) => v.universityId)));
        const validAcadGroupIds = Array.from(new Set(Array.from(validScopedKeys.values()).map((v) => v.groupId)));
        const acadDateArr = Array.from(allAcadDates);
        const acadByTuple = new Map<string, ScheduledAcademicEventRow[]>();
        let acadBatchOk = true;
        for (let i = 0; i < validAcadGroupIds.length; i += MAX_SQL_BATCH_KEYS) {
          const slice = validAcadGroupIds.slice(i, i + MAX_SQL_BATCH_KEYS);
          try {
            const evRes = await env.DB.prepare(
              `SELECT university_id, faculty_id, group_id, id, event_type, subject, event_date, start_time, teacher, classroom, confirmation_status
               FROM academic_events INDEXED BY idx_academic_events_group_date
               WHERE university_id IN (SELECT value FROM json_each(?))
                 AND scope_type = 'group'
                 AND confirmation_status = 'confirmed'
                 AND group_id IN (SELECT value FROM json_each(?))
                 AND event_date IN (SELECT value FROM json_each(?))`
            )
              .bind(JSON.stringify(validAcadUniIds), JSON.stringify(slice), JSON.stringify(acadDateArr))
              .all<ScheduledAcademicEventRow & { university_id: string; faculty_id: string; group_id: string }>();
            for (const ev of evRes.results ?? []) {
              const tKey = `${ev.university_id}|${ev.faculty_id}|${ev.group_id}|${ev.event_date}`;
              const list = acadByTuple.get(tKey) ?? [];
              list.push({
                id: ev.id,
                event_type: ev.event_type,
                subject: ev.subject,
                event_date: ev.event_date,
                start_time: ev.start_time,
                teacher: ev.teacher,
                classroom: ev.classroom,
                confirmation_status: ev.confirmation_status,
              });
              acadByTuple.set(tKey, list);
            }
          } catch {
            acadBatchOk = false;
            break;
          }
        }
        if (acadBatchOk) {
          for (const [academicKey, meta] of validScopedKeys.entries()) {
            const todayEv = acadByTuple.get(`${meta.universityId}|${meta.facultyId}|${meta.groupId}|${meta.isoDate}`) ?? [];
            const tomEv = acadByTuple.get(`${meta.universityId}|${meta.facultyId}|${meta.groupId}|${meta.tomorrowIso}`) ?? [];
            academicEventsCache.set(academicKey, Promise.resolve([...todayEv, ...tomEv]));
          }
        }
      }

      // 4. Batched schedule_entries lookup for all active groups within coverage
      const neededDayKeys = new Map<string, { groupKey: string; isoDate: string; weekday: number }>();
      for (const row of rows) {
        const local = rowLocals.get(row.sub_id)!;
        const outsideLessonCoverage =
          row.schedule_source_type === 'dated' &&
          ((row.covered_from && local.isoDate < row.covered_from) ||
            (row.covered_to && local.isoDate > row.covered_to));
        if (outsideLessonCoverage) continue;
        const rawKey = `${row.university_id}:${row.group_id}`;
        const groupKey = resolvedGroupKeyByRaw.get(rawKey) ?? rawKey;
        const dayCacheKey = `${groupKey}:${local.isoDate}`;
        if (!neededDayKeys.has(dayCacheKey)) {
          neededDayKeys.set(dayCacheKey, { groupKey, isoDate: local.isoDate, weekday: local.weekday });
        }
      }

      const schedGroupIds = Array.from(new Set(Array.from(neededDayKeys.values()).map((v) => v.groupKey)));
      const todayDateArr = Array.from(allTodayDates);
      const weekdayArr = Array.from(allWeekdays);
      const schedByGroup = new Map<string, ScheduledLessonRow[]>();
      let schedBatchOk = true;
      for (let i = 0; i < schedGroupIds.length; i += MAX_SQL_BATCH_KEYS) {
        const slice = schedGroupIds.slice(i, i + MAX_SQL_BATCH_KEYS);
        try {
          const sRes = await env.DB.prepare(
            `SELECT group_id, lesson_id, lesson_date, day_of_week, pair_number, start_time, end_time,
                    subject, lesson_type, teacher, room, building, subgroup, is_elective, elective_key, track_number, week_type, group_label, status
             FROM schedule_entries
             WHERE group_id IN (SELECT value FROM json_each(?))
               AND (
                 lesson_date IN (SELECT value FROM json_each(?))
                 OR (lesson_date IS NULL AND day_of_week IN (SELECT value FROM json_each(?)))
               )`
          )
            .bind(JSON.stringify(slice), JSON.stringify(todayDateArr), JSON.stringify(weekdayArr))
            .all<ScheduledLessonRow & { group_id: string }>();
          for (const entry of sRes.results ?? []) {
            const list = schedByGroup.get(entry.group_id) ?? [];
            list.push(entry);
            schedByGroup.set(entry.group_id, list);
          }
        } catch {
          schedBatchOk = false;
          break;
        }
      }
      if (schedBatchOk) {
        for (const [dayCacheKey, meta] of neededDayKeys.entries()) {
          const allForGroup = schedByGroup.get(meta.groupKey) ?? [];
          const matched = allForGroup.filter(
            (e) =>
              e.lesson_date === meta.isoDate ||
              (e.lesson_date === null && e.day_of_week === meta.weekday)
          );
          dayScheduleCache.set(dayCacheKey, Promise.resolve(matched));
        }
      }
    }
  }
  const fridayWeekScheduleCache = new Map<string, Promise<Array<{
    lesson_id: string;
    lesson_date: string | null;
    day_of_week?: number;
    pair_number?: number;
    subgroup: number | null;
    subject: string;
    lesson_type?: string | null;
    teacher?: string | null;
    is_elective?: number;
    elective_key?: string | null;
    track_number?: number | null;
    week_type?: string | null;
    group_label?: string | null;
    status?: string;
  }>>>();

  // Lazy per-tick cohorts: start a read only once someone actually needs a summary.
  // Keep dates and users partitioned, including profiles in different timezones.
  const summaryBatches = new Map<string, Promise<Map<string, UserAttendanceEntry[]>>>();
  const summaryEntries = async (userId: string, from: string, to: string) => {
    const key = from + '/' + to;
    let batch = summaryBatches.get(key);
    if (!batch) {
      batch = (async () => {
        const ids = new Set<string>();
        const weekly = from !== to;
        for (const row of rows) {
          if ((weekly ? row.friday_enabled : row.evening_enabled) !== 1) continue;
          const local = getCachedLocal(row.timezone);
          const time = hhmmToMinutes(weekly ? row.friday_time : row.evening_time);
          if (local.isoDate === to && time !== null && isTimeInCronWindow(local.minutesOfDay, time)) {
            ids.add(row.user_id);
          }
        }
        const users = [...ids];
        const grouped = new Map<string, UserAttendanceEntry[]>();
        for (let i = 0; i < users.length; i += MAX_SQL_BATCH_KEYS) {
          const result = await env.DB.prepare(
            `SELECT user_id, lesson_id, lesson_date, status FROM attendance_records
             WHERE user_id IN (SELECT value FROM json_each(?)) AND lesson_date BETWEEN ? AND ?`
          ).bind(JSON.stringify(users.slice(i, i + MAX_SQL_BATCH_KEYS)), from, to)
            .all<UserAttendanceEntry & { user_id: string }>();
          for (const entry of result.results ?? []) {
            const group = grouped.get(entry.user_id);
            if (group) group.push(entry);
            else grouped.set(entry.user_id, [entry]);
          }
        }
        return grouped;
      })();
      summaryBatches.set(key, batch);
    }
    return (await batch).get(userId) ?? [];
  };

  const processSubscription = async (
    row: ActiveSubscriptionRow,
    batchProfileMap: Map<string, { source_mode?: string; revision?: number }>,
    pendingSuccessSubIds: Array<{ subId: string; nowIso: string }>
  ) => {
    try {
      const local = getCachedLocal(row.timezone);
      const todayParity = getWeekParityFromIso(local.isoDate);
      const rawGroupKey = `${row.university_id}:${row.group_id}`;
      let groupKeyPromise = canonicalGroupCache.get(rawGroupKey);
      if (!groupKeyPromise) {
        groupKeyPromise = resolveCanonicalGroupKey(env.DB, row.university_id, row.group_id).then(
          (res) => res.groupKey
        );
        canonicalGroupCache.set(rawGroupKey, groupKeyPromise);
      }
      const groupKey = await groupKeyPromise;
      const dayCacheKey = `${groupKey}:${local.isoDate}`;
      const outsideLessonCoverage =
        row.schedule_source_type === 'dated' &&
        ((row.covered_from && local.isoDate < row.covered_from) ||
          (row.covered_to && local.isoDate > row.covered_to));

      // Share the scope checks and reminder query across matching profiles for this tick.
      const academicKey = JSON.stringify([row.university_id, row.faculty_id, row.group_id, local.isoDate]);
      let acadPromise = academicEventsCache.get(academicKey);
      if (!acadPromise) {
        const tomorrowIso = addDaysToIso(local.isoDate, 1);
        acadPromise = academicScope(env.DB, row.university_id, row.group_id, row.faculty_id ?? null)
          .then(scope => scope?.facultyId ? env.DB.prepare(
          `SELECT id, event_type, subject, event_date, start_time, teacher, classroom, confirmation_status
           FROM academic_events INDEXED BY idx_academic_events_group_date
           WHERE university_id = ?
             AND scope_type = 'group'
             AND group_id = ? AND faculty_id = ?
             AND confirmation_status = 'confirmed'
             AND event_date IN (?, ?)`
        )
          .bind(row.university_id, scope.groupId, scope.facultyId, local.isoDate, tomorrowIso)
          .all<ScheduledAcademicEventRow>()
          .then((r) => r.results ?? []) : [])
          .catch(() => []);
        academicEventsCache.set(academicKey, acadPromise);
      }
      const academicRows = await acadPromise;
      const academicCandidates = evaluateAcademicRemindersForUser(row, local, academicRows);

      let todayLessons: ScheduledLessonRow[] = [];
      if (!outsideLessonCoverage) {
        let todayPromise = dayScheduleCache.get(dayCacheKey);
        if (!todayPromise) {
          todayPromise = env.DB.prepare(
            `SELECT lesson_id, lesson_date, day_of_week, pair_number, start_time, end_time,
                    subject, lesson_type, teacher, room, building, subgroup, is_elective, elective_key, track_number, week_type, group_label, status
             FROM schedule_entries
             WHERE group_id = ? AND (lesson_date = ? OR (lesson_date IS NULL AND day_of_week = ?))`
          )
            .bind(groupKey, local.isoDate, local.weekday)
            .all<ScheduledLessonRow>()
            .then((res) => res.results ?? []);
          dayScheduleCache.set(dayCacheKey, todayPromise);
        }
        todayLessons = await todayPromise;
      }

      // O1 (v4.3.2) + W1A-04 (V5-019): Check Friday time window eligibility BEFORE executing expensive week SQL query,
      // reuse raw group week rows via per-tick Promise cache, exclude weekend recurring rows, and apply filterLessonsForPush!
      let weekLessons: Array<{
        lesson_id: string;
        lesson_date: string | null;
        day_of_week?: number;
        pair_number?: number;
        subgroup: number | null;
        subject: string;
        lesson_type?: string | null;
        teacher?: string | null;
        is_elective?: number;
        elective_key?: string | null;
        track_number?: number | null;
        week_type?: string | null;
        group_label?: string | null;
        status?: string;
      }> = [];
      const fridayMin = hhmmToMinutes(row.friday_time);
      const inFridayWindow =
        local.weekday === 5 &&
        row.friday_enabled === 1 &&
        fridayMin !== null &&
        isTimeInCronWindow(local.minutesOfDay, fridayMin);
      if (inFridayWindow) {
        const mondayIso = addDaysToIso(local.isoDate, -4);
        const weekCacheKey = `${groupKey}:${mondayIso}:${local.isoDate}`;
        let weekPromise = fridayWeekScheduleCache.get(weekCacheKey);
        if (!weekPromise) {
          weekPromise = env.DB.prepare(
            `SELECT lesson_id, lesson_date, day_of_week, pair_number, subgroup, subject, lesson_type, teacher, is_elective, elective_key, track_number, week_type, group_label, status
             FROM schedule_entries
             WHERE group_id = ? AND (lesson_date BETWEEN ? AND ? OR (lesson_date IS NULL AND day_of_week <= 5))`
          )
            .bind(groupKey, mondayIso, local.isoDate)
            .all<{
              lesson_id: string;
              lesson_date: string | null;
              day_of_week?: number;
              pair_number?: number;
              subgroup: number | null;
              subject: string;
              lesson_type?: string | null;
              teacher?: string | null;
              is_elective?: number;
              elective_key?: string | null;
              track_number?: number | null;
              week_type?: string | null;
              group_label?: string | null;
              status?: string;
            }>()
            .then((weekRes) => weekRes.results ?? []);
          fridayWeekScheduleCache.set(weekCacheKey, weekPromise);
        }
        const rawWeekRows = await weekPromise;
        weekLessons = filterLessonsForPush(rawWeekRows, row, todayParity);
      }

      const myTodayLessons = filterLessonsForPush(todayLessons, row, todayParity);

      let todaySummary: AttendanceSummaryCounts | undefined;
      const eveningMin = hhmmToMinutes(row.evening_time);
      if (
        row.evening_enabled === 1 &&
        myTodayLessons.length > 0 &&
        eveningMin !== null &&
        isTimeInCronWindow(local.minutesOfDay, eveningMin)
      ) {
        todaySummary = computeSummaryCounts(
          myTodayLessons,
          await summaryEntries(row.user_id, local.isoDate, local.isoDate),
          local.isoDate
        );
      }

      let weekSummary: AttendanceSummaryCounts | undefined;
      if (inFridayWindow && weekLessons.length > 0) {
        const mondayIso = addDaysToIso(local.isoDate, -4);
        weekSummary = computeSummaryCounts(
          weekLessons,
          await summaryEntries(row.user_id, mondayIso, local.isoDate),
          local.isoDate,
          mondayIso
        );
      }

      const lessonCandidates = outsideLessonCoverage
        ? []
        : evaluateNotificationsForUser(
            row,
            local,
            todayLessons,
            weekLessons.length,
            todaySummary,
            weekSummary,
            hasDurableQueue
          );
      const candidates: Array<{
        dedupKey: string;
        type: string;
        payload: PushPayload;
        academicMeta?: { eventId: string; eventDate: string };
      }> = [
        ...lessonCandidates,
        ...academicCandidates.map((ac) => ({
          dedupKey: ac.dedupKey,
          type: ac.type,
          payload: ac.payload,
          academicMeta: { eventId: ac.eventId, eventDate: ac.eventDate },
        })),
      ];

      if (candidates.length > 0 && typeof row.revision === 'number') {
        const currentProfile = batchProfileMap.get(row.user_id);
        if (
          currentProfile &&
          (currentProfile.source_mode !== 'live' || currentProfile.revision !== row.revision)
        ) {
          return;
        }
      }

      if (candidates.length === 0) {
        return;
      }

      stats.eligible = (stats.eligible ?? 0) + candidates.length;

      if (hasDurableQueue) {
        for (const candidate of candidates) {
          if (alreadyPendingKeys.has(candidate.dedupKey)) {
            continue;
          }
          alreadyPendingKeys.add(candidate.dedupKey);
          const maxLateMin = getMaxLatenessMinutesForType(candidate.type);
          // A reminder must expire before the event even for 5/10-minute preferences.
          const lifetime = Math.min(maxLateMin * 60, candidate.payload.ttlSeconds ?? Infinity);
          const expiresAtIso = new Date(nowUtc.getTime() + lifetime * 1000).toISOString();
          pendingEnqueueItems.push({
            id: crypto.randomUUID(),
            dedupKey: candidate.dedupKey,
            userId: row.user_id,
            deviceId: row.device_id,
            subId: row.sub_id,
            type: candidate.type,
            payloadJson: JSON.stringify(candidate.payload),
            academicEventId: candidate.academicMeta?.eventId ?? null,
            academicEventDate: candidate.academicMeta?.eventDate ?? null,
            expiresAt: expiresAtIso,
          });
        }
        return;
      }

      // Legacy fallback path (when notification_delivery_queue table is absent in mock tests)
      for (const candidate of candidates) {
        if (pushSubrequestsUsed >= maxPushSubrequests) {
          stats.deferredByBudget = (stats.deferredByBudget ?? 0) + 1;
          break;
        }

        stats.attempted += 1;
        const logId = crypto.randomUUID();
        const nowIso = nowUtc.toISOString();

        const claimRes = await env.DB.prepare(
          `INSERT OR IGNORE INTO notification_logs (
             id, user_id, device_id, subscription_id, dedup_key, type, status, error_message, sent_at
           ) VALUES (?, ?, ?, ?, ?, ?, 'sent', NULL, ?)`
        )
          .bind(
            logId,
            row.user_id,
            row.device_id,
            row.sub_id,
            candidate.dedupKey,
            candidate.type,
            nowIso
          )
          .run();

        if (!claimRes.meta.changes) {
          stats.deduplicated += 1;
          continue;
        }

        const sendRes = await sendWebPushWithRetry(
          {
            endpoint: row.endpoint,
            p256dh: row.p256dh,
            auth: row.auth,
          },
          candidate.payload,
          vapid,
          2,
          { tryReserveSubrequest }
        );
        if (sendRes.budgetExhausted && (sendRes.attemptsUsed ?? 0) === 0) {
          stats.attempted -= 1;
          stats.deferredByBudget = (stats.deferredByBudget ?? 0) + 1;
          await env.DB.prepare(`DELETE FROM notification_logs WHERE id = ?`).bind(logId).run().catch(() => {});
          break;
        }
        if (typeof sendRes.rttMs === 'number') {
          rttSumMs += sendRes.rttMs;
          rttCount += 1;
        }

        if (sendRes.ok) {
          stats.sent += 1;
          pendingSuccessSubIds.push({ subId: row.sub_id, nowIso });
          if (candidate.academicMeta) {
            await env.DB.prepare(
              `INSERT OR IGNORE INTO academic_notification_deliveries (
                 id, user_id, event_id, reminder_type, event_date, sent_at
               ) VALUES (?, ?, ?, ?, ?, ?)`
            )
              .bind(
                crypto.randomUUID(),
                row.user_id,
                candidate.academicMeta.eventId,
                candidate.type,
                candidate.academicMeta.eventDate,
                nowIso
              )
              .run()
              .catch(() => {});
          }
        } else if (sendRes.expired) {
          stats.expiredDeleted += 1;
          await env.DB.batch([
            env.DB.prepare(`DELETE FROM push_subscriptions WHERE id = ?`).bind(row.sub_id),
            env.DB.prepare(
              `UPDATE notification_logs SET status = 'expired', error_message = ? WHERE id = ?`
            ).bind(sendRes.errorMessage ?? 'Expired (404/410)', logId),
          ]);
          break;
        } else {
          stats.failed += 1;
          await env.DB.batch([
            env.DB.prepare(
              `UPDATE push_subscriptions SET fail_count = fail_count + 1 WHERE id = ?`
            ).bind(row.sub_id),
            env.DB.prepare(
              `UPDATE notification_logs SET status = 'failed', error_message = ? WHERE id = ?`
            ).bind(sendRes.errorMessage ?? 'Delivery failed', logId),
          ]);
        }
      }
    } catch (err) {
      stats.failed += 1;
      console.error(
        JSON.stringify({
          event: 'cron_subscription_error',
          subId: row.sub_id,
          error: err instanceof Error ? err.message.slice(0, 160) : 'Unknown error',
        })
      );
    }
  };

  // OMEGA-002: Prefetch fresh student_profiles revisions in bounded chunks of 250 unique user_ids
  // instead of querying every 25 subscribers (reduces 1,000 subscribers from 40 queries to 4).
  const tickProfileMap = new Map<string, { source_mode?: string; revision?: number }>();
  const allUniqueUserIds = Array.from(new Set(rows.map((r) => r.user_id)));
  for (let u = 0; u < allUniqueUserIds.length; u += 250) {
    const userSlice = allUniqueUserIds.slice(u, u + 250);
    const profRes = await env.DB.prepare(
      `SELECT user_id, source_mode, revision
       FROM student_profiles
       WHERE user_id IN (SELECT value FROM json_each(?))`
    )
      .bind(JSON.stringify(userSlice))
      .all<{ user_id: string; source_mode?: string; revision?: number }>()
      .catch(() => ({ results: [] as Array<{ user_id: string; source_mode?: string; revision?: number }> }));
    for (const p of profRes.results ?? []) {
      tickProfileMap.set(p.user_id, { source_mode: p.source_mode, revision: p.revision });
    }
  }

  for (let i = 0; i < rows.length; i += MAX_SUBSCRIPTIONS_PER_TICK) {
    if (!hasDurableQueue && pushSubrequestsUsed >= maxPushSubrequests) {
      stats.deferredByBudget = (stats.deferredByBudget ?? 0) + (rows.length - i);
      break;
    }
    const batch = rows.slice(i, i + MAX_SUBSCRIPTIONS_PER_TICK);
    const pendingSuccessSubIds: Array<{ subId: string; nowIso: string }> = [];
    for (let j = 0; j < batch.length; j += MAX_CONCURRENT_DELIVERIES) {
      await Promise.allSettled(
        batch
          .slice(j, j + MAX_CONCURRENT_DELIVERIES)
          .map((row) => processSubscription(row, tickProfileMap, pendingSuccessSubIds))
      );
    }

    // Flush successful subscription timestamps in a single D1 batch per chunk (legacy path)
    if (pendingSuccessSubIds.length > 0) {
      const updateStmts = pendingSuccessSubIds.map(({ subId, nowIso }) =>
        env.DB.prepare(
          `UPDATE push_subscriptions SET last_success_at = ?, fail_count = 0 WHERE id = ?`
        ).bind(nowIso, subId)
      );
      if (typeof env.DB.batch === 'function') {
        await env.DB.batch(updateStmts);
      } else {
        for (const stmt of updateStmts) {
          await stmt.run();
        }
      }
    }
  }

  // OMEGA-002 (A1): Bulk-flush collected durable queue items in chunks of 100 via json_each(?)
  // (1 SQL statement per 100 items instead of 100 individual INSERT/batch calls).
  if (hasDurableQueue && pendingEnqueueItems.length > 0) {
    for (let e = 0; e < pendingEnqueueItems.length; e += 100) {
      const chunk = pendingEnqueueItems.slice(e, e + 100);
      const res = await env.DB.prepare(
        `INSERT OR IGNORE INTO notification_delivery_queue (
           id, dedup_key, user_id, device_id, subscription_id, type, payload_json,
           academic_event_id, academic_event_date, scheduled_at, expires_at,
           status, attempt_count, next_retry_at, created_at, updated_at
         )
         SELECT
           json_extract(j.value, '$.id'),
           json_extract(j.value, '$.dedupKey'),
           json_extract(j.value, '$.userId'),
           json_extract(j.value, '$.deviceId'),
           json_extract(j.value, '$.subId'),
           json_extract(j.value, '$.type'),
           json_extract(j.value, '$.payloadJson'),
           json_extract(j.value, '$.academicEventId'),
           json_extract(j.value, '$.academicEventDate'),
           ?,
           json_extract(j.value, '$.expiresAt'),
           'pending',
           0,
           ?,
           ?,
           ?
         FROM json_each(?) AS j
         WHERE NOT EXISTS (
           SELECT 1 FROM notification_logs nl
           WHERE nl.dedup_key = json_extract(j.value, '$.dedupKey') AND nl.status = 'sent'
         )`
      )
        .bind(nowIsoTick, nowIsoTick, nowIsoTick, nowIsoTick, JSON.stringify(chunk))
        .run();
      const inserted = res.meta?.changes ?? 0;
      if (inserted < chunk.length) {
        stats.deduplicated += chunk.length - inserted;
      }
    }
  }

  // Phase 2 (V5-026 + OMEGA-007): Drain durable pending delivery queue fairly within synchronous subrequest budget.
  // Fast-exit when queue had 0 pending items at tick start AND 0 new items were enqueued this tick.
  if (hasDurableQueue && (alreadyPendingKeys.size > 0 || pendingEnqueueItems.length > 0)) {
    interface QueuedDeliveryRow {
      id: string;
      dedup_key: string;
      user_id: string;
      device_id: string;
      subscription_id: string;
      type: string;
      payload_json: string;
      academic_event_id: string | null;
      academic_event_date: string | null;
      scheduled_at: string;
      expires_at: string;
      attempt_count: number;
      endpoint: string;
      p256dh: string;
      auth: string;
    }

    const QUEUE_CLAIM_LEASE_MS = 4 * 60 * 1000; // 4 min (< 5-min Cron interval for interrupted-tick recovery)
    const staleLeaseCutoffIso = new Date(nowUtc.getTime() - QUEUE_CLAIM_LEASE_MS).toISOString();
    const tickClaimToken = crypto.randomUUID();
    let supportsClaimLease = true;

    let dueRes: D1Result<QueuedDeliveryRow>;
    try {
      dueRes = await env.DB.prepare(
        `SELECT q.id, q.dedup_key, q.user_id, q.device_id, q.subscription_id, q.type,
                q.payload_json, q.academic_event_id, q.academic_event_date,
                q.scheduled_at, q.expires_at, q.attempt_count,
                ps.endpoint, ps.p256dh, ps.auth
         FROM notification_delivery_queue q
         JOIN push_subscriptions ps ON ps.id = q.subscription_id
         JOIN user_devices ud ON ud.id = ps.device_id AND ud.revoked_at IS NULL
         JOIN notification_preferences np ON np.user_id = q.user_id AND np.enabled = 1
         WHERE q.status = 'pending'
           AND q.next_retry_at <= ?
           AND q.expires_at > ?
           AND ps.fail_count < 10
           AND (q.claim_token IS NULL OR q.claimed_at <= ?)
           AND (
             (q.type = 'morning' AND np.morning_enabled = 1)
             OR (q.type = 'before_lesson' AND np.before_lesson_enabled = 1)
             OR (q.type = 'before_end' AND np.before_end_enabled = 1)
             OR (q.type = 'evening' AND np.evening_enabled = 1)
             OR (q.type = 'friday' AND np.friday_enabled = 1)
             OR (q.type = 'exam_24h' AND COALESCE(np.exam_24h_enabled, 1) = 1)
             OR (q.type = 'exam_1h' AND COALESCE(np.exam_1h_enabled, 1) = 1)
             OR (q.type = 'credit_eve' AND COALESCE(np.credit_eve_enabled, 1) = 1)
             OR (q.type = 'consultation' AND COALESCE(np.consultation_enabled, 1) = 1)
             OR (q.type = 'academic_change' AND COALESCE(np.academic_change_enabled, 1) = 1)
             OR (q.type = 'release')
           )
         ORDER BY q.expires_at ASC, q.scheduled_at ASC, q.attempt_count ASC, q.created_at ASC
         LIMIT ?`
      )
        .bind(nowIsoTick, nowIsoTick, staleLeaseCutoffIso, maxPushSubrequests)
        .all<QueuedDeliveryRow>();
    } catch (error) {
      // A transient D1 failure must never bypass active leases.
      if (!/no such column: (?:q\.)?(?:claim_token|claimed_at)\b/i.test(String(error))) throw error;
      // Fallback for pre-0015 schemas without claim_token/claimed_at columns
      supportsClaimLease = false;
      dueRes = await env.DB.prepare(
        `SELECT q.id, q.dedup_key, q.user_id, q.device_id, q.subscription_id, q.type,
                q.payload_json, q.academic_event_id, q.academic_event_date,
                q.scheduled_at, q.expires_at, q.attempt_count,
                ps.endpoint, ps.p256dh, ps.auth
         FROM notification_delivery_queue q
         JOIN push_subscriptions ps ON ps.id = q.subscription_id
         JOIN user_devices ud ON ud.id = ps.device_id AND ud.revoked_at IS NULL
         JOIN notification_preferences np ON np.user_id = q.user_id AND np.enabled = 1
         WHERE q.status = 'pending'
           AND q.next_retry_at <= ?
           AND q.expires_at > ?
           AND ps.fail_count < 10
           AND (
             (q.type = 'morning' AND np.morning_enabled = 1)
             OR (q.type = 'before_lesson' AND np.before_lesson_enabled = 1)
             OR (q.type = 'before_end' AND np.before_end_enabled = 1)
             OR (q.type = 'evening' AND np.evening_enabled = 1)
             OR (q.type = 'friday' AND np.friday_enabled = 1)
             OR (q.type = 'exam_24h' AND COALESCE(np.exam_24h_enabled, 1) = 1)
             OR (q.type = 'exam_1h' AND COALESCE(np.exam_1h_enabled, 1) = 1)
             OR (q.type = 'credit_eve' AND COALESCE(np.credit_eve_enabled, 1) = 1)
             OR (q.type = 'consultation' AND COALESCE(np.consultation_enabled, 1) = 1)
             OR (q.type = 'academic_change' AND COALESCE(np.academic_change_enabled, 1) = 1)
             OR (q.type = 'release')
           )
         ORDER BY q.expires_at ASC, q.scheduled_at ASC, q.attempt_count ASC, q.created_at ASC
         LIMIT ?`
      )
        .bind(nowIsoTick, nowIsoTick, maxPushSubrequests)
        .all<QueuedDeliveryRow>();
    }

    let dueItems = dueRes.results ?? [];

    // OMEGA-004: Atomic lease claim so overlapping Cron ticks never double-select the same rows.
    if (supportsClaimLease && dueItems.length > 0) {
      const candidateIds = dueItems.map((d) => d.id);
      await env.DB.prepare(
        `UPDATE notification_delivery_queue
         SET claim_token = ?, claimed_at = ?, updated_at = ?
         WHERE id IN (SELECT value FROM json_each(?))
           AND status = 'pending'
           AND next_retry_at <= ? AND expires_at > ?
           AND (claim_token IS NULL OR claimed_at <= ?)`
      )
        .bind(tickClaimToken, nowIsoTick, nowIsoTick, JSON.stringify(candidateIds), nowIsoTick, nowIsoTick, staleLeaseCutoffIso)
        .run();

      const claimedRes = await env.DB.prepare(
        `SELECT id FROM notification_delivery_queue
         WHERE claim_token = ? AND status = 'pending'`
      )
        .bind(tickClaimToken)
        .all<{ id: string }>();
      const claimedSet = new Set((claimedRes.results ?? []).map((r) => r.id));
      dueItems = dueItems.filter((item) => claimedSet.has(item.id));
    }

    const deferredClaimIds: string[] = [];
    for (let j = 0; j < dueItems.length; j += MAX_CONCURRENT_DELIVERIES) {
      if (pushSubrequestsUsed >= maxPushSubrequests) {
        for (let rem = j; rem < dueItems.length; rem += 1) {
          deferredClaimIds.push(dueItems[rem]!.id);
        }
        break;
      }
      const chunk = dueItems.slice(j, j + MAX_CONCURRENT_DELIVERIES);
      const chunkSent: Array<{
        id: string;
        logId: string;
        userId: string;
        deviceId: string;
        subId: string;
        dedupKey: string;
        type: string;
        academicEventId: string | null;
        academicEventDate: string | null;
      }> = [];
      const chunkExpired: Array<{
        logId: string;
        userId: string;
        deviceId: string;
        subId: string;
        dedupKey: string;
        type: string;
        errorMessage: string;
      }> = [];
      const chunkRetried: Array<{
        id: string;
        nextAttempts: number;
        nextRetryIso: string;
        errorMessage: string;
      }> = [];
      const chunkFailed: Array<{
        id: string;
        logId: string;
        userId: string;
        deviceId: string;
        subId: string;
        dedupKey: string;
        type: string;
        nextAttempts: number;
        errorMessage: string;
      }> = [];
      const chunkInvalidJsonIds: string[] = [];

      await Promise.allSettled(
        chunk.map(async (item) => {
          let payload: PushPayload;
          try {
            payload = JSON.parse(item.payload_json) as PushPayload;
          } catch {
            stats.failed += 1;
            chunkInvalidJsonIds.push(item.id);
            return;
          }

          const sendRes = await sendWebPushWithRetry(
            {
              endpoint: item.endpoint,
              p256dh: item.p256dh,
              auth: item.auth,
            },
            payload,
            vapid,
            2,
            { tryReserveSubrequest, deadline: tickEpochMs + (Date.parse(item.expires_at) - nowUtc.getTime()) }
          );

          if (sendRes.budgetExhausted && (sendRes.attemptsUsed ?? 0) === 0) {
            deferredClaimIds.push(item.id);
            return; // Release claim below so item stays pending for next Cron tick within expires_at
          }

          stats.attempted += 1;
          if (typeof sendRes.rttMs === 'number') {
            rttSumMs += sendRes.rttMs;
            rttCount += 1;
          }

          if (sendRes.ok) {
            stats.sent += 1;
            chunkSent.push({
              id: item.id,
              logId: crypto.randomUUID(),
              userId: item.user_id,
              deviceId: item.device_id,
              subId: item.subscription_id,
              dedupKey: item.dedup_key,
              type: item.type,
              academicEventId: item.academic_event_id,
              academicEventDate: item.academic_event_date,
            });
          } else if (sendRes.expired) {
            stats.expiredDeleted += 1;
            chunkExpired.push({
              logId: crypto.randomUUID(),
              userId: item.user_id,
              deviceId: item.device_id,
              subId: item.subscription_id,
              dedupKey: item.dedup_key,
              type: item.type,
              errorMessage: sendRes.errorMessage ?? 'Expired (404/410)',
            });
          } else if (sendRes.retryable || sendRes.budgetExhausted) {
            const nextAttempts = item.attempt_count + 1;
            const retryDelaySec = sendRes.retryAfterSeconds ?? 300;
            const elapsedMs = sendRes.retryAfterSeconds ? Math.max(0, Date.now() - tickEpochMs) : 0;
            const nextRetryIso = new Date(nowUtc.getTime() + elapsedMs + retryDelaySec * 1000).toISOString();
            if (nextAttempts < MAX_QUEUE_DELIVERY_ATTEMPTS && nextRetryIso < item.expires_at) {
              stats.retried = (stats.retried ?? 0) + 1;
              chunkRetried.push({
                id: item.id,
                nextAttempts,
                nextRetryIso,
                errorMessage: sendRes.errorMessage ?? 'Retryable delivery error',
              });
            } else {
              stats.failed += 1;
              chunkFailed.push({
                id: item.id,
                logId: crypto.randomUUID(),
                userId: item.user_id,
                deviceId: item.device_id,
                subId: item.subscription_id,
                dedupKey: item.dedup_key,
                type: item.type,
                nextAttempts,
                errorMessage: sendRes.errorMessage ?? 'Retries exhausted',
              });
            }
          } else {
            stats.failed += 1;
            chunkFailed.push({
              id: item.id,
              logId: crypto.randomUUID(),
              userId: item.user_id,
              deviceId: item.device_id,
              subId: item.subscription_id,
              dedupKey: item.dedup_key,
              type: item.type,
              nextAttempts: item.attempt_count + 1,
              errorMessage: sendRes.errorMessage ?? 'Non-retryable delivery error',
            });
          }
        })
      );

      // Wave N.2C (Option H): Flush the entire chunk (up to 10 deliveries) in a single atomic
      // env.DB.batch() using json_each(?) — reduces Phase 2 from 3K SQL / K D1 calls to
      // ~3 SQL / 1 D1 call per chunk, keeping 1,000-subscriber ticks safely under the 50-query Free limit.
      const chunkStmts: D1PreparedStatement[] = [];

      if (chunkInvalidJsonIds.length > 0) {
        chunkStmts.push(
          env.DB.prepare(
            supportsClaimLease
              ? `UPDATE notification_delivery_queue
                 SET status = 'failed', claim_token = NULL, claimed_at = NULL, last_error = 'Invalid payload JSON', updated_at = ?
                 WHERE id IN (SELECT value FROM json_each(?))`
              : `UPDATE notification_delivery_queue
                 SET status = 'failed', last_error = 'Invalid payload JSON', updated_at = ?
                 WHERE id IN (SELECT value FROM json_each(?))`
          ).bind(nowIsoTick, JSON.stringify(chunkInvalidJsonIds))
        );
      }

      if (chunkSent.length > 0) {
        const sentIds = chunkSent.map((x) => x.id);
        const sentSubIds = Array.from(new Set(chunkSent.map((x) => x.subId)));
        chunkStmts.push(
          env.DB.prepare(
            supportsClaimLease
              ? `UPDATE notification_delivery_queue
                 SET status = 'sent', claim_token = NULL, claimed_at = NULL, attempt_count = attempt_count + 1, last_error = NULL, updated_at = ?
                 WHERE id IN (SELECT value FROM json_each(?))`
              : `UPDATE notification_delivery_queue
                 SET status = 'sent', attempt_count = attempt_count + 1, last_error = NULL, updated_at = ?
                 WHERE id IN (SELECT value FROM json_each(?))`
          ).bind(nowIsoTick, JSON.stringify(sentIds)),
          env.DB.prepare(
            `INSERT INTO notification_logs (
               id, user_id, device_id, subscription_id, dedup_key, type, status, error_message, sent_at
             )
             SELECT
               json_extract(j.value, '$.logId'),
               json_extract(j.value, '$.userId'),
               json_extract(j.value, '$.deviceId'),
               json_extract(j.value, '$.subId'),
               json_extract(j.value, '$.dedupKey'),
               json_extract(j.value, '$.type'),
               'sent',
               NULL,
               ?
             FROM json_each(?) AS j
             WHERE true
             ON CONFLICT(dedup_key) DO UPDATE SET
               status = 'sent',
               error_message = NULL,
               sent_at = excluded.sent_at`
          ).bind(nowIsoTick, JSON.stringify(chunkSent)),
          env.DB.prepare(
            `UPDATE push_subscriptions SET last_success_at = ?, fail_count = 0
             WHERE id IN (SELECT value FROM json_each(?))`
          ).bind(nowIsoTick, JSON.stringify(sentSubIds))
        );

        const academicSent = chunkSent
          .filter((x) => x.academicEventId && x.academicEventDate)
          .map((x) => ({
            id: crypto.randomUUID(),
            userId: x.userId,
            eventId: x.academicEventId,
            type: x.type,
            eventDate: x.academicEventDate,
          }));
        if (academicSent.length > 0) {
          chunkStmts.push(
            env.DB.prepare(
              `INSERT OR IGNORE INTO academic_notification_deliveries (
                 id, user_id, event_id, reminder_type, event_date, sent_at
               )
               SELECT
                 json_extract(j.value, '$.id'),
                 json_extract(j.value, '$.userId'),
                 json_extract(j.value, '$.eventId'),
                 json_extract(j.value, '$.type'),
                 json_extract(j.value, '$.eventDate'),
                 ?
               FROM json_each(?) AS j`
            ).bind(nowIsoTick, JSON.stringify(academicSent))
          );
        }
      }

      if (chunkExpired.length > 0) {
        const expiredSubIds = Array.from(new Set(chunkExpired.map((x) => x.subId)));
        chunkStmts.push(
          env.DB.prepare(
            `DELETE FROM push_subscriptions WHERE id IN (SELECT value FROM json_each(?))`
          ).bind(JSON.stringify(expiredSubIds)),
          env.DB.prepare(
            `INSERT INTO notification_logs (
               id, user_id, device_id, subscription_id, dedup_key, type, status, error_message, sent_at
             )
             SELECT
               json_extract(j.value, '$.logId'),
               json_extract(j.value, '$.userId'),
               json_extract(j.value, '$.deviceId'),
               json_extract(j.value, '$.subId'),
               json_extract(j.value, '$.dedupKey'),
               json_extract(j.value, '$.type'),
               'expired',
               json_extract(j.value, '$.errorMessage'),
               ?
             FROM json_each(?) AS j
             WHERE true
             ON CONFLICT(dedup_key) DO UPDATE SET
               status = 'expired',
               error_message = excluded.error_message,
               sent_at = excluded.sent_at`
          ).bind(nowIsoTick, JSON.stringify(chunkExpired))
        );
      }

      if (chunkRetried.length > 0) {
        const retriedJson = JSON.stringify(chunkRetried);
        chunkStmts.push(
          env.DB.prepare(
            supportsClaimLease
              ? `UPDATE notification_delivery_queue
                 SET claim_token = NULL,
                     claimed_at = NULL,
                     attempt_count = (SELECT json_extract(j.value, '$.nextAttempts') FROM json_each(?) AS j WHERE json_extract(j.value, '$.id') = notification_delivery_queue.id),
                     next_retry_at = (SELECT json_extract(j.value, '$.nextRetryIso') FROM json_each(?) AS j WHERE json_extract(j.value, '$.id') = notification_delivery_queue.id),
                     last_error = (SELECT json_extract(j.value, '$.errorMessage') FROM json_each(?) AS j WHERE json_extract(j.value, '$.id') = notification_delivery_queue.id),
                     updated_at = ?
                 WHERE id IN (SELECT json_extract(j.value, '$.id') FROM json_each(?) AS j)`
              : `UPDATE notification_delivery_queue
                 SET attempt_count = (SELECT json_extract(j.value, '$.nextAttempts') FROM json_each(?) AS j WHERE json_extract(j.value, '$.id') = notification_delivery_queue.id),
                     next_retry_at = (SELECT json_extract(j.value, '$.nextRetryIso') FROM json_each(?) AS j WHERE json_extract(j.value, '$.id') = notification_delivery_queue.id),
                     last_error = (SELECT json_extract(j.value, '$.errorMessage') FROM json_each(?) AS j WHERE json_extract(j.value, '$.id') = notification_delivery_queue.id),
                     updated_at = ?
                 WHERE id IN (SELECT json_extract(j.value, '$.id') FROM json_each(?) AS j)`
          ).bind(retriedJson, retriedJson, retriedJson, nowIsoTick, retriedJson)
        );
      }

      if (chunkFailed.length > 0) {
        const failedJson = JSON.stringify(chunkFailed);
        const failCountBySub = new Map<string, number>();
        for (const f of chunkFailed) {
          failCountBySub.set(f.subId, (failCountBySub.get(f.subId) ?? 0) + 1);
        }
        const failIncJson = JSON.stringify(
          Array.from(failCountBySub.entries()).map(([subId, inc]) => ({ subId, inc }))
        );
        chunkStmts.push(
          env.DB.prepare(
            supportsClaimLease
              ? `UPDATE notification_delivery_queue
                 SET status = 'failed',
                     claim_token = NULL,
                     claimed_at = NULL,
                     attempt_count = (SELECT json_extract(j.value, '$.nextAttempts') FROM json_each(?) AS j WHERE json_extract(j.value, '$.id') = notification_delivery_queue.id),
                     last_error = (SELECT json_extract(j.value, '$.errorMessage') FROM json_each(?) AS j WHERE json_extract(j.value, '$.id') = notification_delivery_queue.id),
                     updated_at = ?
                 WHERE id IN (SELECT json_extract(j.value, '$.id') FROM json_each(?) AS j)`
              : `UPDATE notification_delivery_queue
                 SET status = 'failed',
                     attempt_count = (SELECT json_extract(j.value, '$.nextAttempts') FROM json_each(?) AS j WHERE json_extract(j.value, '$.id') = notification_delivery_queue.id),
                     last_error = (SELECT json_extract(j.value, '$.errorMessage') FROM json_each(?) AS j WHERE json_extract(j.value, '$.id') = notification_delivery_queue.id),
                     updated_at = ?
                 WHERE id IN (SELECT json_extract(j.value, '$.id') FROM json_each(?) AS j)`
          ).bind(failedJson, failedJson, nowIsoTick, failedJson),
          env.DB.prepare(
            `UPDATE push_subscriptions
             SET fail_count = fail_count + (SELECT json_extract(j.value, '$.inc') FROM json_each(?) AS j WHERE json_extract(j.value, '$.subId') = push_subscriptions.id)
             WHERE id IN (SELECT json_extract(j.value, '$.subId') FROM json_each(?) AS j)`
          ).bind(failIncJson, failIncJson),
          env.DB.prepare(
            `INSERT INTO notification_logs (
               id, user_id, device_id, subscription_id, dedup_key, type, status, error_message, sent_at
             )
             SELECT
               json_extract(j.value, '$.logId'),
               json_extract(j.value, '$.userId'),
               json_extract(j.value, '$.deviceId'),
               json_extract(j.value, '$.subId'),
               json_extract(j.value, '$.dedupKey'),
               json_extract(j.value, '$.type'),
               'failed',
               json_extract(j.value, '$.errorMessage'),
               ?
             FROM json_each(?) AS j
             WHERE true
             ON CONFLICT(dedup_key) DO UPDATE SET
               status = 'failed',
               error_message = excluded.error_message,
               sent_at = excluded.sent_at`
          ).bind(nowIsoTick, failedJson)
        );
      }

      if (chunkStmts.length > 0) {
        if (typeof env.DB.batch === 'function') {
          await env.DB.batch(chunkStmts);
        } else {
          for (const stmt of chunkStmts) {
            await stmt.run();
          }
        }
      }
    }

    if (supportsClaimLease && deferredClaimIds.length > 0) {
      await env.DB.prepare(
        `UPDATE notification_delivery_queue
         SET claim_token = NULL, claimed_at = NULL, updated_at = ?
         WHERE claim_token = ? AND id IN (SELECT value FROM json_each(?))`
      )
        .bind(nowIsoTick, tickClaimToken, JSON.stringify(deferredClaimIds))
        .run();
    }

    const pendingRow = await env.DB.prepare(
      `SELECT COUNT(*) AS c FROM notification_delivery_queue WHERE status = 'pending' AND expires_at > ?`
    )
      .bind(nowIsoTick)
      .first<{ c: number }>();
    stats.pendingQueueSize = pendingRow?.c ?? 0;
    stats.deferredByBudget = stats.pendingQueueSize;
  }

  stats.externalRequests = pushSubrequestsUsed;

  const finishedMs = Date.now();
  stats.latency = {
    scheduledAt: scheduledAtIso,
    cronStartedAt: cronStartedAtIso,
    cronFinishedAt: new Date(finishedMs).toISOString(),
    cronLagMs: Math.max(0, startedMs - nowUtc.getTime()),
    processingMs: Math.max(0, finishedMs - startedMs),
    pushAvgRttMs: rttCount > 0 ? Math.round(rttSumMs / rttCount) : 0,
  };

  if (stats.checkedSubscriptions > 0 || stats.attempted > 0) {
    console.info(
      JSON.stringify({
        event: 'cron_tick',
        checked: stats.checkedSubscriptions,
        attempted: stats.attempted,
        sent: stats.sent,
        dedup: stats.deduplicated,
        failed: stats.failed,
        processingMs: stats.latency.processingMs,
        pushAvgRttMs: stats.latency.pushAvgRttMs,
      })
    );
  }

  return stats;
}
