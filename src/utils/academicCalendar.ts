export interface AcademicSemesterBounds {
  id: string;
  label: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
}

export type AcademicEventType =
  | 'lesson'
  | 'credit'
  | 'exam'
  | 'consultation'
  | 'retake'
  | 'practice'
  | 'holiday'
  | 'semester_start'
  | 'semester_end';

export type AcademicEventScope = 'university' | 'faculty' | 'group';

export type AcademicConfirmationStatus = 'confirmed' | 'tentative' | 'cancelled' | 'needs_review';

export type FacultyCoverageStatus =
  | 'VERIFIED'
  | 'PARTIAL'
  | 'NOT_PUBLISHED'
  | 'UNAVAILABLE'
  | 'NEEDS_REVIEW';

export interface AcademicEvent {
  id: string;
  universityId: string;
  scopeType: AcademicEventScope;
  facultyId?: string | null;
  groupId?: string | null;
  applicableGroups?: string[] | null;
  academicYear: string;
  semesterId: string;
  eventType: AcademicEventType;
  subject: string;
  date: string; // YYYY-MM-DD
  endDate?: string | null; // YYYY-MM-DD for multi-day spans (holidays, retakes)
  startTime?: string | null; // HH:MM or null ("Час уточнюється")
  endTime?: string | null;
  teacher?: string | null;
  classroom?: string | null;
  building?: string | null;
  description?: string | null;
  sourceUrl?: string | null;
  sourceHash?: string | null;
  sourcePublishedAt?: string | null;
  lastVerifiedAt: string;
  confirmationStatus: AcademicConfirmationStatus;
}

export interface FacultyAcademicSource {
  id: string;
  universityId: string;
  facultyId: string;
  facultyName: string;
  sourceUrl?: string | null;
  coverageStatus: FacultyCoverageStatus;
  discoveredFilesCount: number;
  coveredGroupsCount: number;
  eventsCount: number;
  changeDetected?: boolean;
  lastCheckedAt: string;
  note?: string | null;
}

export interface AcademicCoverageNotice {
  /** Brief context for a session progress card. */
  short: string;
  /** Source-level context for the Directory academic calendar. */
  detail: string;
}

/** Faculty source coverage and a group's confirmed event list answer different questions. */
export function getAcademicCoverageNotice(
  source: FacultyAcademicSource | null | undefined,
  events: ReadonlyArray<AcademicEvent>,
  groupName?: string
): AcademicCoverageNotice | null {
  if (!source || source.coverageStatus === 'VERIFIED') return null;

  const confirmedGroupItems = events.filter(
    (event) => event.scopeType === 'group' && event.confirmationStatus === 'confirmed' &&
      (event.eventType === 'credit' || event.eventType === 'exam')
  );
  const credits = confirmedGroupItems.filter((event) => event.eventType === 'credit').length;
  const exams = confirmedGroupItems.length - credits;
  const group = groupName ? `Для ${groupName}` : 'Для обраної групи';
  const groupCount = confirmedGroupItems.length
    ? `${group} підтверджено ${credits} заліків і ${exams} іспитів.`
    : `Підтверджених заліків та іспитів для ${groupName ?? 'обраної групи'} поки немає.`;

  if (source.coverageStatus === 'PARTIAL') {
    return {
      short: 'Прогрес охоплює підтверджені події групи; джерела факультету ще перевіряються.',
      detail: `${groupCount} Частина записів у джерелах факультету ще потребує перевірки. Це не доводить, що у вашому плані бракує подій; повноту особистого переліку поки не встановлено.`,
    };
  }
  if (source.coverageStatus === 'NOT_PUBLISHED') {
    return {
      short: 'Деякі офіційні розклади ще не опубліковано; прогрес охоплює відомі події.',
      detail: `${groupCount} Частину офіційних розкладів ще не опубліковано; перелік подій може поповнитися.`,
    };
  }
  if (source.coverageStatus === 'UNAVAILABLE') {
    return {
      short: 'Джерело факультету тимчасово недоступне; перевірте оновлення пізніше.',
      detail: `${groupCount} Офіційне джерело факультету тимчасово недоступне. Збережені підтверджені події залишаються в календарі.`,
    };
  }
  return {
    short: 'Частина офіційних даних потребує перевірки; прогрес охоплює підтверджені події.',
    detail: `${groupCount} Частина офіційних даних потребує перевірки; повноту особистого переліку поки не встановлено.`,
  };
}

export interface AcademicEventCompletion {
  eventId: string;
  completed: boolean;
  note?: string | null;
  updatedAt: string;
}

export type AcademicPeriodKind =
  | 'classes'
  | 'credits'
  | 'exams'
  | 'holiday_break'
  | 'winter_vacation'
  | 'retakes'
  | 'practice'
  | 'next_semester';

export interface AcademicSessionSummary {
  currentPeriod: AcademicPeriodKind;
  currentPeriodLabel: string;
  upcomingExamsCount: number;
  upcomingCreditsCount: number;
  completedSessionItems: number;
  totalSessionItems: number;
  nextEvent: AcademicEvent | null;
  daysUntilNextEvent: number | null;
  daysUntilSessionStart: number | null;
  activeSimultaneousPeriods: string[];
  overdueUnfinishedEvent: AcademicEvent | null;
}

export interface HistoryChunk {
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
  label: string;
}

export type ResolvedAcademicPeriodKind = 'semester' | 'winter_session_or_break' | 'vacation';
export type AcademicPeriodPublicationStatus = 'verified' | 'unverified_period';

export interface AcademicPeriodResolution {
  id: string;
  label: string;
  kind: ResolvedAcademicPeriodKind;
  publicationStatus: AcademicPeriodPublicationStatus;
  startDate: string;
  endDate: string;
  academicYearStart: string;
}

export interface AcademicHistoryBounds {
  minDate: string;
  maxDate: string;
}

/**
 * Academic calendar registry holding ONLY officially verified semesters.
 * Never invent unpublished university semester dates here; future periods
 * are resolved dynamically as `unverified_period` via `resolveAcademicPeriodForDate`.
 */
export const ACADEMIC_SEMESTERS: ReadonlyArray<AcademicSemesterBounds> = [
  {
    id: '2026-autumn',
    label: 'Осінній семестр 2026',
    startDate: '2026-09-01',
    endDate: '2026-12-31',
  },
];

export const CURRENT_ACADEMIC_SEMESTER: AcademicSemesterBounds = ACADEMIC_SEMESTERS[0]!;

/** Hard upper bound for a single history backfill request (keeps Worker CPU & D1 batches low). */
export const MAX_HISTORY_CHUNK_DAYS = 45;

/** Default forward rolling buffer (days) permitted beyond the reference Kyiv date. */
export const HISTORY_FORWARD_BUFFER_DAYS = 14;

/**
 * Returns the local YYYY-MM-DD date in Europe/Kyiv for an injected clock.
 * Deterministic and timezone-safe across UTC Cloudflare Workers and browser timezones.
 */
export function getKyivIsoDate(now: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Kyiv',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fallback below if Intl timeZone data is unavailable
  }
  return now.toISOString().slice(0, 10);
}

const UK_MONTH_NAMES = [
  'Січень',
  'Лютий',
  'Березень',
  'Квітень',
  'Травень',
  'Червень',
  'Липень',
  'Серпень',
  'Вересень',
  'Жовтень',
  'Листопад',
  'Грудень',
] as const;

export function isValidIsoDate(value: string | null | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d!));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m! - 1 &&
    dt.getUTCDate() === d
  );
}

export function addDaysIso(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export function daysBetweenIso(fromIso: string, toIso: string): number {
  const a = Date.parse(`${fromIso}T00:00:00Z`);
  const b = Date.parse(`${toIso}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

export function getAcademicSemesterForDate(isoDate: string): AcademicSemesterBounds | null {
  if (!isValidIsoDate(isoDate)) return null;
  for (const semester of ACADEMIC_SEMESTERS) {
    if (isoDate >= semester.startDate && isoDate <= semester.endDate) {
      return semester;
    }
  }
  return null;
}

/**
 * Resolves any valid ISO date into either an officially verified semester
 * or an explicit calendar-year-safe `unverified_period` (winter session/break,
 * spring/autumn semester, or summer vacation) without fabricating unpublished schedules.
 */
export function resolveAcademicPeriodForDate(isoDate: string): AcademicPeriodResolution | null {
  if (!isValidIsoDate(isoDate)) return null;
  const verified = getAcademicSemesterForDate(isoDate);
  if (verified) {
    const [y, m] = verified.startDate.split('-').map(Number);
    const acadStartYear = (m ?? 9) >= 9 ? y! : y! - 1;
    return {
      ...verified,
      kind: 'semester',
      publicationStatus: 'verified',
      academicYearStart: `${acadStartYear}-09-01`,
    };
  }

  const [year, month] = isoDate.split('-').map(Number);
  const y = year!;
  const m = month!;

  if (m === 1) {
    return {
      id: `${y}-winter-break`,
      label: `Зимова сесія / канікули ${y}`,
      kind: 'winter_session_or_break',
      publicationStatus: 'unverified_period',
      startDate: `${y}-01-01`,
      endDate: `${y}-01-31`,
      academicYearStart: `${y - 1}-09-01`,
    };
  }
  if (m >= 2 && m <= 6) {
    return {
      id: `${y}-spring`,
      label: `Весняний семестр ${y} (дати не опубліковано)`,
      kind: 'semester',
      publicationStatus: 'unverified_period',
      startDate: `${y}-02-01`,
      endDate: `${y}-06-30`,
      academicYearStart: `${y - 1}-09-01`,
    };
  }
  if (m >= 7 && m <= 8) {
    return {
      id: `${y}-summer-break`,
      label: `Літні канікули ${y}`,
      kind: 'vacation',
      publicationStatus: 'unverified_period',
      startDate: `${y}-07-01`,
      endDate: `${y}-08-31`,
      academicYearStart: `${y - 1}-09-01`,
    };
  }
  return {
    id: `${y}-autumn`,
    label: `Осінній семестр ${y} (дати не опубліковано)`,
    kind: 'semester',
    publicationStatus: 'unverified_period',
    startDate: `${y}-09-01`,
    endDate: `${y}-12-31`,
    academicYearStart: `${y}-09-01`,
  };
}

/**
 * Returns allowed historical schedule backfill bounds relative to `referenceIso`
 * (defaults to current Europe/Kyiv date). Preserves all historical data back to
 * the earliest verified semester (`2026-09-01`) and never breaks on Jan 1 rollover.
 */
export function getAllowedHistoryBounds(referenceIso?: string): AcademicHistoryBounds {
  const ref = referenceIso && isValidIsoDate(referenceIso) ? referenceIso : getKyivIsoDate();
  const minDate = ACADEMIC_SEMESTERS.reduce(
    (earliest, sem) => (sem.startDate < earliest ? sem.startDate : earliest),
    CURRENT_ACADEMIC_SEMESTER.startDate
  );
  const forwardCap = addDaysIso(ref, HISTORY_FORWARD_BUFFER_DAYS);
  const maxDate =
    forwardCap > CURRENT_ACADEMIC_SEMESTER.endDate
      ? forwardCap
      : CURRENT_ACADEMIC_SEMESTER.endDate;
  return { minDate, maxDate };
}

export function isDateWithinCurrentSemester(isoDate: string, referenceIso?: string): boolean {
  if (!isValidIsoDate(isoDate)) return false;
  const bounds = getAllowedHistoryBounds(referenceIso);
  return isoDate >= bounds.minDate && isoDate <= bounds.maxDate;
}

export function formatMonthLabelUk(isoDate: string): string {
  const [y, m] = isoDate.split('-').map(Number);
  const name = UK_MONTH_NAMES[(m ?? 1) - 1] ?? '';
  return `${name} ${y}`;
}

function lastDayOfMonthIso(year: number, monthIndex0: number): string {
  const dt = new Date(Date.UTC(year, monthIndex0 + 1, 0));
  return dt.toISOString().slice(0, 10);
}

/**
 * Splits `[semesterStart, upToIso]` into calendar-month chunks ordered newest -> oldest,
 * so progressive semester backfill extends `coveredFrom` contiguously backwards without gaps.
 */
export function getMonthlyHistoryChunks(
  semesterStart: string,
  upToIso: string
): HistoryChunk[] {
  if (!isValidIsoDate(semesterStart) || !isValidIsoDate(upToIso) || semesterStart > upToIso) {
    return [];
  }

  const chunks: HistoryChunk[] = [];
  let cursor = upToIso;
  while (cursor >= semesterStart) {
    const [y, m] = cursor.split('-').map(Number);
    const monthStart = `${y}-${String(m).padStart(2, '0')}-01`;
    const from = monthStart < semesterStart ? semesterStart : monthStart;
    const to = cursor;
    chunks.push({
      from,
      to,
      label: formatMonthLabelUk(from),
    });
    cursor = addDaysIso(from, -1);
  }
  return chunks;
}

/**
 * Resolves the single calendar-month chunk containing `targetIso` for on-demand backfill,
 * clamped to `[bounds.minDate, dayBefore(coveredFrom)]` so it never overlaps the active window
 * and works seamlessly across calendar-year rollovers (2026 -> 2027+) and unknown future semesters (V5-016).
 */
export function resolveHistoryChunkForDate(
  targetIso: string,
  coveredFrom: string | undefined,
  todayIso: string,
  semester?: AcademicSemesterBounds
): HistoryChunk | null {
  if (!isValidIsoDate(targetIso) || !isValidIsoDate(todayIso)) return null;
  const dynamicBounds = getAllowedHistoryBounds(todayIso);
  const minStart = semester ? semester.startDate : dynamicBounds.minDate;
  const maxEnd = semester ? semester.endDate : dynamicBounds.maxDate;
  if (targetIso < minStart || targetIso > maxEnd) return null;
  if (targetIso > todayIso) return null;

  const upperLimit =
    coveredFrom && isValidIsoDate(coveredFrom)
      ? addDaysIso(coveredFrom, -1)
      : todayIso;
  if (targetIso > upperLimit || upperLimit < minStart) {
    return null;
  }

  const [y, m] = targetIso.split('-').map(Number);
  const monthStart = `${y}-${String(m).padStart(2, '0')}-01`;
  const monthEnd = lastDayOfMonthIso(y!, m! - 1);
  const from = monthStart < minStart ? minStart : monthStart;
  const to = monthEnd > upperLimit ? upperLimit : monthEnd;
  if (from > to) return null;

  return {
    from,
    to,
    label: formatMonthLabelUk(from),
  };
}

/** Checks whether an academic event (single-day or multi-day span) occurs on `isoDate`. */
export function doesAcademicEventOccurOnDate(event: AcademicEvent, isoDate: string): boolean {
  if (event.confirmationStatus === 'cancelled') return false;
  const end = event.endDate && event.endDate >= event.date ? event.endDate : event.date;
  return isoDate >= event.date && isoDate <= end;
}

/** Filters academic events occurring on a specific calendar date. */
export function getAcademicEventsForDate(
  events: ReadonlyArray<AcademicEvent>,
  isoDate: string
): AcademicEvent[] {
  return events
    .filter((ev) => doesAcademicEventOccurOnDate(ev, isoDate))
    .sort((a, b) => {
      const order: Record<AcademicEventType, number> = {
        exam: 0,
        credit: 1,
        retake: 2,
        consultation: 3,
        practice: 4,
        semester_start: 5,
        semester_end: 6,
        holiday: 7,
        lesson: 8,
      };
      const typeCmp = order[a.eventType] - order[b.eventType];
      if (typeCmp !== 0) return typeCmp;
      return (a.startTime ?? '99:99').localeCompare(b.startTime ?? '99:99');
    });
}

/** A profile's confirmed credit/exam span; used only to avoid presenting a
 * recurring builtin template as official dated lessons during its session.
 * The caller still decides whether its lesson source is an undated template.
 */
function getEffectiveEventEndDate(event: AcademicEvent): string {
  return event.endDate && event.endDate >= event.date ? event.endDate : event.date;
}

export function isDateInConfirmedSessionInterval(
  events: ReadonlyArray<AcademicEvent>,
  isoDate: string
): boolean {
  const confirmed = events.filter(
    (event) =>
      event.confirmationStatus === 'confirmed' &&
      (event.eventType === 'credit' || event.eventType === 'exam')
  );
  if (confirmed.length === 0) return false;
  const start = confirmed.map((e) => e.date).sort()[0]!;
  const end = confirmed.map((e) => getEffectiveEventEndDate(e)).sort().slice(-1)[0]!;
  return isoDate >= start && isoDate <= end;
}

/**
 * Computes the student's current academic period, countdowns, simultaneous periods
 * (e.g. retakes during winter vacation), and completion progress from confirmed events.
 * Purely data-driven — never hardcodes FEKT dates onto other faculties.
 */
export function computeAcademicSessionSummary(
  events: ReadonlyArray<AcademicEvent>,
  todayIso: string,
  completionsById: Readonly<Record<string, AcademicEventCompletion>> = {}
): AcademicSessionSummary {
  const activeEvents = events.filter((e) => e.confirmationStatus !== 'cancelled');
  const sessionItems = activeEvents.filter(
    (e) => e.confirmationStatus === 'confirmed' && (e.eventType === 'exam' || e.eventType === 'credit')
  );
  const upcomingExams = sessionItems.filter(
    (e) => e.eventType === 'exam' && getEffectiveEventEndDate(e) >= todayIso
  );
  const upcomingCredits = sessionItems.filter(
    (e) => e.eventType === 'credit' && getEffectiveEventEndDate(e) >= todayIso
  );

  const completedSessionItems = sessionItems.filter((e) => Boolean(completionsById[e.id]?.completed)).length;

  const upcomingActionable = sessionItems
    .filter((e) => getEffectiveEventEndDate(e) >= todayIso && !completionsById[e.id]?.completed)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.startTime ?? '99:99').localeCompare(b.startTime ?? '99:99'));
  const nextEvent = upcomingActionable[0] ?? null;
  const overdueUnfinishedEvent = sessionItems
    .filter((e) => getEffectiveEventEndDate(e) < todayIso && !completionsById[e.id]?.completed)
    .sort((a, b) => getEffectiveEventEndDate(b).localeCompare(getEffectiveEventEndDate(a)))[0] ?? null;
  const daysUntilNextEvent = nextEvent ? daysBetweenIso(todayIso, nextEvent.date) : null;

  const earliestSessionDate = sessionItems.map((e) => e.date).sort()[0] ?? null;
  const daysUntilSessionStart =
    earliestSessionDate && todayIso < earliestSessionDate
      ? daysBetweenIso(todayIso, earliestSessionDate)
      : null;

  const todayEvents = getAcademicEventsForDate(activeEvents, todayIso);
  const simultaneous: string[] = [];
  if (todayEvents.some((e) => e.eventType === 'retake')) simultaneous.push('Перескладання');
  if (todayEvents.some((e) => e.eventType === 'holiday')) simultaneous.push('Канікули / святкова перерва');
  if (todayEvents.some((e) => e.eventType === 'practice')) simultaneous.push('Практика');

  let currentPeriod: AcademicPeriodKind = 'classes';
  let currentPeriodLabel = 'Навчальний семестр';

  if (todayEvents.some((e) => e.eventType === 'semester_start')) {
    currentPeriod = 'next_semester';
    currentPeriodLabel = 'Початок нового семестру';
  } else if (todayEvents.some((e) => e.eventType === 'retake')) {
    currentPeriod = 'retakes';
    currentPeriodLabel = 'Період перескладань';
  } else if (todayEvents.some((e) => e.eventType === 'holiday')) {
    const hol = todayEvents.find((e) => e.eventType === 'holiday');
    if (hol?.subject.toLowerCase().includes('святков')) {
      currentPeriod = 'holiday_break';
      currentPeriodLabel = 'Святкова перерва';
    } else {
      currentPeriod = 'winter_vacation';
      currentPeriodLabel = 'Зимові канікули';
    }
  } else if (todayEvents.some((e) => e.eventType === 'exam')) {
    currentPeriod = 'exams';
    currentPeriodLabel = 'Екзаменаційна сесія';
  } else if (todayEvents.some((e) => e.eventType === 'credit')) {
    currentPeriod = 'credits';
    currentPeriodLabel = 'Заліковий тиждень';
  } else if (
    sessionItems.length > 0 &&
    earliestSessionDate &&
    todayIso >= earliestSessionDate &&
    upcomingExams.length > 0
  ) {
    currentPeriod = 'exams';
    currentPeriodLabel = 'Екзаменаційна сесія';
  } else if (
    sessionItems.length > 0 &&
    earliestSessionDate &&
    todayIso >= earliestSessionDate &&
    upcomingCredits.length > 0
  ) {
    currentPeriod = 'credits';
    currentPeriodLabel = 'Заліковий тиждень';
  }

  return {
    currentPeriod,
    currentPeriodLabel,
    upcomingExamsCount: upcomingExams.length,
    upcomingCreditsCount: upcomingCredits.length,
    completedSessionItems,
    totalSessionItems: sessionItems.length,
    nextEvent,
    daysUntilNextEvent,
    daysUntilSessionStart,
    activeSimultaneousPeriods: simultaneous,
    overdueUnfinishedEvent,
  };
}
