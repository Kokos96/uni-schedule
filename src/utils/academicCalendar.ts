export interface AcademicSemesterBounds {
  id: string;
  label: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
}

export interface HistoryChunk {
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
  label: string;
}

/**
 * Academic calendar registry prepared for future Academic Calendar Engine integration.
 * Each semester defines verified start/end bounds for on-demand historical backfill.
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

export function isDateWithinCurrentSemester(isoDate: string): boolean {
  return (
    isValidIsoDate(isoDate) &&
    isoDate >= CURRENT_ACADEMIC_SEMESTER.startDate &&
    isoDate <= CURRENT_ACADEMIC_SEMESTER.endDate
  );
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
 * clamped to `[semester.startDate, dayBefore(coveredFrom)]` so it never overlaps the active window.
 */
export function resolveHistoryChunkForDate(
  targetIso: string,
  coveredFrom: string | undefined,
  todayIso: string,
  semester: AcademicSemesterBounds = CURRENT_ACADEMIC_SEMESTER
): HistoryChunk | null {
  if (!isValidIsoDate(targetIso)) return null;
  if (targetIso < semester.startDate || targetIso > semester.endDate) return null;
  if (targetIso > todayIso) return null;

  const upperLimit =
    coveredFrom && isValidIsoDate(coveredFrom)
      ? addDaysIso(coveredFrom, -1)
      : todayIso;
  if (targetIso > upperLimit || upperLimit < semester.startDate) {
    return null;
  }

  const [y, m] = targetIso.split('-').map(Number);
  const monthStart = `${y}-${String(m).padStart(2, '0')}-01`;
  const monthEnd = lastDayOfMonthIso(y!, m! - 1);
  const from = monthStart < semester.startDate ? semester.startDate : monthStart;
  const to = monthEnd > upperLimit ? upperLimit : monthEnd;
  if (from > to) return null;

  return {
    from,
    to,
    label: formatMonthLabelUk(from),
  };
}
