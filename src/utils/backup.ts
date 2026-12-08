import {
  AttendanceRecord,
  AttendanceStatus,
  DepartmentType,
  DesktopScheduleMode,
  ElectiveType,
  ThemeMode,
  UserSettings,
} from '../types';
import {
  BackupPresentSections,
  BackupValidationResult,
  PortableNotificationPreferences,
  ReleasePushDecision,
  UniScheduleBackupData,
  UniScheduleBackupV3,
} from '../types/backup';
import { DeadlineItem, DeadlinePriority, LessonNote } from '../types/notes';
import type { AcademicEventCompletion } from './academicCalendar';
import { DEFAULT_NOTIFICATION_PREFERENCES } from '../services/pushClient';
import { INSTALLED_APP_VERSION } from '../data/releases';
import { formatIsoDate, isValidIsoDate, isValidTimeString } from './date';
import { normalizeSelectedParallelGroups } from './parallelGroups';
import type {
  FestivePaletteMode,
  SeasonalMode,
  SeasonalPreferences,
  SnowfallIntensity,
} from './seasonalTheme';

// V5-003: Single source of truth derived from INSTALLED_APP_VERSION
export const BACKUP_APP_VERSION = INSTALLED_APP_VERSION;
export const BACKUP_SCHEMA_VERSION = 3;

/** Security & memory limits verified against realistic large backups. */
export const MAX_BACKUP_BYTES = 2 * 1024 * 1024; // 2 MiB UTF-8
export const MAX_JSON_DEPTH = 12;
export const MAX_ATTENDANCE_RECORDS = 5000;
export const MAX_NOTES_RECORDS = 2000;
export const MAX_DEADLINES_RECORDS = 2000;
export const MAX_ACADEMIC_COMPLETIONS = 1000;
export const MAX_SEEN_RELEASES = 200;
export const MAX_STRING_LENGTH = 8000;
export const MAX_TITLE_LENGTH = 500;
export const MAX_URL_LENGTH = 2048;

const VALID_ATTENDANCE_STATUSES = new Set<AttendanceStatus>(['present', 'absent', 'excused']);
const VALID_DEPARTMENTS = new Set<DepartmentType>(['sp', 'oit', 'rks', 'rkt']);
const VALID_ELECTIVES = new Set<ElectiveType>(['freelance', 'management', 'space', 'both']);
const VALID_THEMES = new Set<ThemeMode>(['dark', 'light', 'system']);
const VALID_DESKTOP_MODES = new Set<DesktopScheduleMode>(['day', 'week']);
const VALID_PRIORITIES = new Set<DeadlinePriority>(['normal', 'high']);
const VALID_SEASONAL_MODES = new Set<SeasonalMode>(['auto', 'christmas', 'classic']);
const VALID_SEASONAL_PALETTES = new Set<FestivePaletteMode>(['dynamic', 'midnight', 'burgundy']);
const VALID_SNOWFALL = new Set<SnowfallIntensity>(['off', 'light', 'medium', 'strong']);
const VALID_BEFORE_LESSON_MINUTES = new Set([5, 10, 15, 30]);
const VALID_BEFORE_END_MINUTES = new Set([5, 10, 15]);
const VALID_RELEASE_DECISIONS = new Set<ReleasePushDecision>(['opt_in', 'opt_out']);

const PROTOTYPE_POLLUTION_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const FORBIDDEN_SECRET_KEYS = new Set([
  'syncToken',
  'sync_token',
  'uni_schedule_sync_token_v1',
  'authToken',
  'accessToken',
  'refreshToken',
  'sessionToken',
  'pushSubscription',
  'p256dh',
  'vapidPublicKey',
  'vapidPrivateKey',
  'endpoint',
]);

const DEFAULT_BACKUP_SETTINGS: UserSettings = {
  subgroup: 1,
  department: 'sp',
  electiveCourse: 'freelance',
  theme: 'dark',
  attendanceGoal: 80,
  showWeekends: false,
  semesterStartDate: '2026-09-01',
  desktopScheduleMode: 'week',
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function isNonEmptyString(value: unknown, maxLen = MAX_TITLE_LENGTH): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= maxLen;
}

function getUtf8ByteLength(text: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text).length;
  }
  return text.length * 2;
}

/**
 * Validates that a user-supplied link uses an explicit safe web scheme (`http:` or `https:`).
 * Empty strings are treated as absent. Rejects `javascript:`, `data:`, `vbscript:`, `file:`, etc.
 */
export function isSafeHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.length > MAX_URL_LENGTH) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

interface SafeJsonParseResult {
  ok: true;
  value: unknown;
}

interface SafeJsonParseError {
  ok: false;
  reason: 'oversized' | 'invalid_json' | 'prototype_pollution' | 'secret_key' | 'too_deep';
  detail?: string;
}

/**
 * Parses JSON safely with size guard, prototype-pollution key rejection,
 * security-sensitive credential key rejection, and max nesting depth check.
 */
function safeParseBackupJson(rawJson: string): SafeJsonParseResult | SafeJsonParseError {
  if (getUtf8ByteLength(rawJson) > MAX_BACKUP_BYTES) {
    return { ok: false, reason: 'oversized' };
  }

  let pollutedKey: string | null = null;
  let secretKey: string | null = null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson, (key, value) => {
      if (PROTOTYPE_POLLUTION_KEYS.has(key)) {
        pollutedKey = key;
        return undefined;
      }
      if (FORBIDDEN_SECRET_KEYS.has(key)) {
        secretKey = key;
        return undefined;
      }
      return value;
    });
  } catch {
    return { ok: false, reason: 'invalid_json' };
  }

  if (pollutedKey) {
    return { ok: false, reason: 'prototype_pollution', detail: pollutedKey };
  }
  if (secretKey) {
    return { ok: false, reason: 'secret_key', detail: secretKey };
  }

  // Verify nesting depth iteratively/recursively to prevent stack exhaustion
  const checkDepth = (node: unknown, depth: number): boolean => {
    if (depth > MAX_JSON_DEPTH) return false;
    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i += 1) {
        if (!checkDepth(node[i], depth + 1)) return false;
      }
    } else if (typeof node === 'object' && node !== null) {
      for (const v of Object.values(node as Record<string, unknown>)) {
        if (!checkDepth(v, depth + 1)) return false;
      }
    }
    return true;
  };

  if (!checkDepth(parsed, 0)) {
    return { ok: false, reason: 'too_deep' };
  }

  return { ok: true, value: parsed };
}

function validateAttendanceRecord(
  entry: unknown,
  index: number,
  errors: string[]
): AttendanceRecord | null {
  if (!isPlainObject(entry)) {
    errors.push(`Запис відвідуваності #${index + 1} має бути об'єктом.`);
    return null;
  }

  const { lessonId, date, status } = entry;
  if (!isNonEmptyString(lessonId, 200)) {
    errors.push(`Запис відвідуваності #${index + 1}: некоректний lessonId.`);
    return null;
  }
  if (typeof date !== 'string' || !isValidIsoDate(date)) {
    errors.push(`Запис відвідуваності #${index + 1}: некоректна дата "${String(date)}".`);
    return null;
  }
  if (typeof status !== 'string' || !VALID_ATTENDANCE_STATUSES.has(status as AttendanceStatus)) {
    errors.push(`Запис відвідуваності #${index + 1}: невідомий статус "${String(status)}".`);
    return null;
  }

  const updatedAt =
    typeof entry.updatedAt === 'string' && !Number.isNaN(Date.parse(entry.updatedAt))
      ? entry.updatedAt
      : undefined;

  // Intentionally omit `serverVersion` (device/server-specific sync state)
  return {
    lessonId: lessonId.trim(),
    date,
    status: status as AttendanceStatus,
    ...(updatedAt ? { updatedAt } : {}),
  };
}

function validateSeasonalPreferences(
  raw: unknown,
  errors: string[]
): SeasonalPreferences | undefined {
  if (raw === undefined) return undefined;
  if (!isPlainObject(raw)) {
    errors.push("Налаштування: поле seasonal має бути об'єктом.");
    return undefined;
  }

  const { mode, palette, snowfall, animatedGarlands, festiveAnimations } = raw;

  if (typeof mode !== 'string' || !VALID_SEASONAL_MODES.has(mode as SeasonalMode)) {
    errors.push(`Налаштування: некоректний сезонний режим "${String(mode)}".`);
    return undefined;
  }
  if (
    palette !== undefined &&
    (typeof palette !== 'string' || !VALID_SEASONAL_PALETTES.has(palette as FestivePaletteMode))
  ) {
    errors.push(`Налаштування: некоректна сезонна палітра "${String(palette)}".`);
    return undefined;
  }
  if (
    snowfall !== undefined &&
    (typeof snowfall !== 'string' || !VALID_SNOWFALL.has(snowfall as SnowfallIntensity))
  ) {
    errors.push(`Налаштування: некоректна інтенсивність снігу "${String(snowfall)}".`);
    return undefined;
  }
  if (animatedGarlands !== undefined && typeof animatedGarlands !== 'boolean') {
    errors.push('Налаштування: animatedGarlands має бути boolean.');
    return undefined;
  }
  if (festiveAnimations !== undefined && typeof festiveAnimations !== 'boolean') {
    errors.push('Налаштування: festiveAnimations має бути boolean.');
    return undefined;
  }

  return {
    mode: mode as SeasonalMode,
    palette: (palette as FestivePaletteMode | undefined) ?? 'dynamic',
    snowfall: (snowfall as SnowfallIntensity | undefined) ?? 'medium',
    animatedGarlands: typeof animatedGarlands === 'boolean' ? animatedGarlands : true,
    festiveAnimations: typeof festiveAnimations === 'boolean' ? festiveAnimations : true,
  };
}

function validateSettings(
  raw: unknown,
  errors: string[]
): { settings: UserSettings | null; hasSeasonal: boolean } {
  if (!isPlainObject(raw)) {
    errors.push("Поле settings має бути об'єктом.");
    return { settings: null, hasSeasonal: false };
  }

  const {
    subgroup,
    department,
    electiveCourse,
    theme,
    attendanceGoal,
    showWeekends,
    semesterStartDate,
    desktopScheduleMode,
  } = raw;

  if (subgroup !== 1 && subgroup !== 2) {
    errors.push('Налаштування: subgroup має бути 1 або 2.');
  }
  if (typeof department !== 'string' || !VALID_DEPARTMENTS.has(department as DepartmentType)) {
    errors.push(`Налаштування: некоректна кафедра "${String(department)}".`);
  }
  if (typeof electiveCourse !== 'string' || !VALID_ELECTIVES.has(electiveCourse as ElectiveType)) {
    errors.push(`Налаштування: некоректний вибірковий курс "${String(electiveCourse)}".`);
  }
  if (theme !== undefined && (typeof theme !== 'string' || !VALID_THEMES.has(theme as ThemeMode))) {
    errors.push(`Налаштування: некоректна тема "${String(theme)}".`);
  }
  if (
    attendanceGoal !== undefined &&
    (typeof attendanceGoal !== 'number' ||
      !Number.isFinite(attendanceGoal) ||
      attendanceGoal < 50 ||
      attendanceGoal > 100)
  ) {
    errors.push('Налаштування: attendanceGoal має бути числом від 50 до 100.');
  }
  if (showWeekends !== undefined && typeof showWeekends !== 'boolean') {
    errors.push('Налаштування: showWeekends має бути boolean.');
  }
  if (
    semesterStartDate !== undefined &&
    (typeof semesterStartDate !== 'string' || !isValidIsoDate(semesterStartDate))
  ) {
    errors.push('Налаштування: semesterStartDate має бути у форматі YYYY-MM-DD.');
  }
  if (
    desktopScheduleMode !== undefined &&
    (typeof desktopScheduleMode !== 'string' ||
      !VALID_DESKTOP_MODES.has(desktopScheduleMode as DesktopScheduleMode))
  ) {
    errors.push(`Налаштування: некоректний desktopScheduleMode "${String(desktopScheduleMode)}".`);
  }

  const seasonal = validateSeasonalPreferences(raw.seasonal, errors);

  if (errors.length > 0) return { settings: null, hasSeasonal: false };

  const scheduleSourceMode =
    raw.scheduleSourceMode === 'builtin' ||
    raw.scheduleSourceMode === 'live' ||
    raw.scheduleSourceMode === 'manual' ||
    raw.scheduleSourceMode === 'unconfigured'
      ? raw.scheduleSourceMode
      : undefined;
  const selectedElectives = Array.isArray(raw.selectedElectives)
    ? raw.selectedElectives
        .filter((item): item is string => isNonEmptyString(item, 200))
        .slice(0, 50)
    : undefined;
  const selectedTrack =
    typeof raw.selectedTrack === 'number' &&
    Number.isInteger(raw.selectedTrack) &&
    raw.selectedTrack >= 1 &&
    raw.selectedTrack <= 20
      ? raw.selectedTrack
      : undefined;
  const selectedParallelGroups = normalizeSelectedParallelGroups(raw.selectedParallelGroups);

  let universityProfile: UserSettings['universityProfile'];
  if (isPlainObject(raw.universityProfile)) {
    const up = raw.universityProfile;
    if (
      isNonEmptyString(up.universityId, 120) &&
      isNonEmptyString(up.groupId, 120) &&
      isNonEmptyString(up.groupName, 200)
    ) {
      universityProfile = {
        universityId: up.universityId.trim(),
        ...(isNonEmptyString(up.facultyId, 120) ? { facultyId: up.facultyId.trim() } : {}),
        ...(isNonEmptyString(up.facultyName, 240) ? { facultyName: up.facultyName.trim() } : {}),
        ...(isNonEmptyString(up.programId, 120) ? { programId: up.programId.trim() } : {}),
        ...(isNonEmptyString(up.programName, 240) ? { programName: up.programName.trim() } : {}),
        ...(typeof up.course === 'number' &&
        Number.isInteger(up.course) &&
        up.course >= 1 &&
        up.course <= 6
          ? { course: up.course }
          : {}),
        groupId: up.groupId.trim(),
        groupName: up.groupName.trim(),
        ...(up.subgroup === 1 || up.subgroup === 2 ? { subgroup: up.subgroup } : {}),
      };
    }
  }

  return {
    hasSeasonal: seasonal !== undefined,
    settings: {
      subgroup: subgroup as 1 | 2,
      department: department as DepartmentType,
      electiveCourse: electiveCourse as ElectiveType,
      theme: (theme as ThemeMode | undefined) ?? 'dark',
      attendanceGoal: typeof attendanceGoal === 'number' ? Math.round(attendanceGoal) : 80,
      showWeekends: typeof showWeekends === 'boolean' ? showWeekends : false,
      semesterStartDate: typeof semesterStartDate === 'string' ? semesterStartDate : '2026-09-01',
      desktopScheduleMode: (desktopScheduleMode as DesktopScheduleMode | undefined) ?? 'week',
      ...(scheduleSourceMode ? { scheduleSourceMode } : {}),
      ...(universityProfile ? { universityProfile } : {}),
      ...(selectedElectives ? { selectedElectives } : {}),
      ...(selectedTrack !== undefined ? { selectedTrack } : {}),
      ...(selectedParallelGroups ? { selectedParallelGroups } : {}),
      ...(seasonal ? { seasonal } : {}),
    },
  };
}

function validateLessonNote(
  entry: unknown,
  index: number,
  errors: string[]
): LessonNote | null {
  if (!isPlainObject(entry)) {
    errors.push(`Нотатка #${index + 1} має бути об'єктом.`);
    return null;
  }

  const { id, lessonId, date, content, link, deadlineDate, updatedAt } = entry;
  if (!isNonEmptyString(id, 200)) {
    errors.push(`Нотатка #${index + 1}: відсутній коректний id.`);
    return null;
  }
  if (!isNonEmptyString(lessonId, 200)) {
    errors.push(`Нотатка #${index + 1}: відсутній коректний lessonId.`);
    return null;
  }
  if (date !== undefined && (typeof date !== 'string' || !isValidIsoDate(date))) {
    errors.push(`Нотатка #${index + 1}: некоректна дата "${String(date)}".`);
    return null;
  }
  if (typeof content !== 'string' || content.length > MAX_STRING_LENGTH) {
    errors.push(`Нотатка #${index + 1}: content має бути рядком до ${MAX_STRING_LENGTH} символів.`);
    return null;
  }
  if (link !== undefined) {
    if (typeof link !== 'string' || !isSafeHttpUrl(link)) {
      errors.push(`Нотатка #${index + 1}: посилання link має бути безпечним http(s) URL.`);
      return null;
    }
  }
  if (
    deadlineDate !== undefined &&
    (typeof deadlineDate !== 'string' || !isValidIsoDate(deadlineDate))
  ) {
    errors.push(`Нотатка #${index + 1}: некоректна deadlineDate "${String(deadlineDate)}".`);
    return null;
  }
  if (!isNonEmptyString(updatedAt, 100) || Number.isNaN(Date.parse(updatedAt))) {
    errors.push(`Нотатка #${index + 1}: відсутнє або некоректне поле updatedAt.`);
    return null;
  }

  return {
    id: id.trim(),
    lessonId: lessonId.trim(),
    ...(date !== undefined ? { date } : {}),
    content,
    ...(typeof link === 'string' && link.trim().length > 0 ? { link: link.trim() } : {}),
    ...(deadlineDate !== undefined ? { deadlineDate } : {}),
    updatedAt,
  };
}

function validateDeadlineItem(
  entry: unknown,
  index: number,
  errors: string[]
): DeadlineItem | null {
  if (!isPlainObject(entry)) {
    errors.push(`Дедлайн #${index + 1} має бути об'єктом.`);
    return null;
  }

  const {
    id,
    title,
    subjectName,
    lessonId,
    dueDate,
    dueTime,
    priority,
    completed,
    notes,
    link,
    createdAt,
    updatedAt,
  } = entry;

  if (!isNonEmptyString(id, 200)) {
    errors.push(`Дедлайн #${index + 1}: відсутній коректний id.`);
    return null;
  }
  if (!isNonEmptyString(title, MAX_TITLE_LENGTH)) {
    errors.push(`Дедлайн #${index + 1}: відсутня або задовга назва title.`);
    return null;
  }
  if (subjectName !== undefined && (typeof subjectName !== 'string' || subjectName.length > MAX_TITLE_LENGTH)) {
    errors.push(`Дедлайн #${index + 1}: subjectName має бути рядком.`);
    return null;
  }
  if (lessonId !== undefined && (typeof lessonId !== 'string' || lessonId.length > 200)) {
    errors.push(`Дедлайн #${index + 1}: lessonId має бути рядком.`);
    return null;
  }
  if (typeof dueDate !== 'string' || !isValidIsoDate(dueDate)) {
    errors.push(`Дедлайн #${index + 1}: некоректна дата dueDate "${String(dueDate)}".`);
    return null;
  }
  if (dueTime !== undefined && (typeof dueTime !== 'string' || !isValidTimeString(dueTime))) {
    errors.push(`Дедлайн #${index + 1}: некоректний час dueTime "${String(dueTime)}".`);
    return null;
  }
  if (typeof priority !== 'string' || !VALID_PRIORITIES.has(priority as DeadlinePriority)) {
    errors.push(`Дедлайн #${index + 1}: некоректний пріоритет "${String(priority)}".`);
    return null;
  }
  if (typeof completed !== 'boolean') {
    errors.push(`Дедлайн #${index + 1}: поле completed має бути boolean.`);
    return null;
  }
  if (notes !== undefined && (typeof notes !== 'string' || notes.length > MAX_STRING_LENGTH)) {
    errors.push(`Дедлайн #${index + 1}: notes має бути рядком до ${MAX_STRING_LENGTH} символів.`);
    return null;
  }
  if (link !== undefined) {
    if (typeof link !== 'string' || !isSafeHttpUrl(link)) {
      errors.push(`Дедлайн #${index + 1}: посилання link має бути безпечним http(s) URL.`);
      return null;
    }
  }
  if (!isNonEmptyString(createdAt, 100) || Number.isNaN(Date.parse(createdAt))) {
    errors.push(`Дедлайн #${index + 1}: відсутнє або некоректне поле createdAt.`);
    return null;
  }
  if (updatedAt !== undefined && (typeof updatedAt !== 'string' || Number.isNaN(Date.parse(updatedAt)))) {
    errors.push(`Дедлайн #${index + 1}: некоректне поле updatedAt.`);
    return null;
  }

  return {
    id: id.trim(),
    title: title.trim(),
    ...(subjectName !== undefined ? { subjectName } : {}),
    ...(lessonId !== undefined ? { lessonId } : {}),
    dueDate,
    ...(dueTime !== undefined ? { dueTime } : {}),
    priority: priority as DeadlinePriority,
    completed,
    ...(notes !== undefined ? { notes } : {}),
    ...(typeof link === 'string' && link.trim().length > 0 ? { link: link.trim() } : {}),
    createdAt,
    ...(updatedAt !== undefined ? { updatedAt } : {}),
  };
}

function validateAcademicCompletions(
  raw: unknown,
  errors: string[]
): Record<string, AcademicEventCompletion> | undefined {
  if (raw === undefined) return undefined;
  if (!isPlainObject(raw)) {
    errors.push("Поле data.academicCompletions має бути об'єктом.");
    return undefined;
  }

  const entries = Object.entries(raw);
  if (entries.length > MAX_ACADEMIC_COMPLETIONS) {
    errors.push(`Кількість академічних відміток перевищує ліміт (${MAX_ACADEMIC_COMPLETIONS}).`);
    return undefined;
  }

  const result: Record<string, AcademicEventCompletion> = {};
  for (const [key, item] of entries) {
    if (!isNonEmptyString(key, 200) || !isPlainObject(item)) {
      errors.push(`Академічна відмітка "${key}" має некоректний формат.`);
      continue;
    }
    const eventId = isNonEmptyString(item.eventId, 200) ? item.eventId.trim() : key.trim();
    if (PROTOTYPE_POLLUTION_KEYS.has(eventId) || PROTOTYPE_POLLUTION_KEYS.has(key.trim())) {
      errors.push(`Академічна відмітка містить заборонений ідентифікатор "${eventId}".`);
      continue;
    }
    if (typeof item.completed !== 'boolean') {
      errors.push(`Академічна відмітка "${eventId}": completed має бути boolean.`);
      continue;
    }
    if (item.note !== undefined && (typeof item.note !== 'string' || item.note.length > MAX_STRING_LENGTH)) {
      errors.push(`Академічна відмітка "${eventId}": note має бути рядком.`);
      continue;
    }
    if (!isNonEmptyString(item.updatedAt, 100) || Number.isNaN(Date.parse(item.updatedAt))) {
      errors.push(`Академічна відмітка "${eventId}": некоректна дата updatedAt.`);
      continue;
    }
    result[eventId] = {
      eventId,
      completed: item.completed,
      ...(typeof item.note === 'string' ? { note: item.note } : {}),
      updatedAt: item.updatedAt,
    };
  }

  return result;
}

function validateNotificationPreferences(
  raw: unknown,
  errors: string[]
): PortableNotificationPreferences | undefined {
  if (raw === undefined) return undefined;
  if (!isPlainObject(raw)) {
    errors.push("Поле data.notificationPreferences має бути об'єктом.");
    return undefined;
  }

  const d = DEFAULT_NOTIFICATION_PREFERENCES;
  const boolOrDefault = (val: unknown, fallback: boolean, name: string): boolean => {
    if (val === undefined) return fallback;
    if (typeof val !== 'boolean') {
      errors.push(`Налаштування сповіщень: ${name} має бути boolean.`);
      return fallback;
    }
    return val;
  };
  const timeOrDefault = (val: unknown, fallback: string, name: string): string => {
    if (val === undefined) return fallback;
    if (typeof val !== 'string' || !isValidTimeString(val)) {
      errors.push(`Налаштування сповіщень: некоректний час ${name}.`);
      return fallback;
    }
    return val;
  };

  let beforeLessonMinutes = d.beforeLessonMinutes;
  if (raw.beforeLessonMinutes !== undefined) {
    if (
      typeof raw.beforeLessonMinutes !== 'number' ||
      !VALID_BEFORE_LESSON_MINUTES.has(raw.beforeLessonMinutes)
    ) {
      errors.push('Налаштування сповіщень: beforeLessonMinutes має бути 5, 10, 15 або 30.');
    } else {
      beforeLessonMinutes = raw.beforeLessonMinutes as 5 | 10 | 15 | 30;
    }
  }

  let beforeEndMinutes = d.beforeEndMinutes;
  if (raw.beforeEndMinutes !== undefined) {
    if (
      typeof raw.beforeEndMinutes !== 'number' ||
      !VALID_BEFORE_END_MINUTES.has(raw.beforeEndMinutes)
    ) {
      errors.push('Налаштування сповіщень: beforeEndMinutes має бути 5, 10 або 15.');
    } else {
      beforeEndMinutes = raw.beforeEndMinutes as 5 | 10 | 15;
    }
  }

  let releasePushDecision: ReleasePushDecision | null | undefined;
  if (raw.releasePushDecision !== undefined) {
    if (raw.releasePushDecision === null) {
      releasePushDecision = null;
    } else if (
      typeof raw.releasePushDecision === 'string' &&
      VALID_RELEASE_DECISIONS.has(raw.releasePushDecision as ReleasePushDecision)
    ) {
      releasePushDecision = raw.releasePushDecision as ReleasePushDecision;
    } else {
      errors.push('Налаштування сповіщень: некоректне значення releasePushDecision.');
    }
  }

  return {
    enabled: boolOrDefault(raw.enabled, false, 'enabled'),
    morningEnabled: boolOrDefault(raw.morningEnabled, d.morningEnabled, 'morningEnabled'),
    morningTime: timeOrDefault(raw.morningTime, d.morningTime, 'morningTime'),
    beforeLessonEnabled: boolOrDefault(raw.beforeLessonEnabled, d.beforeLessonEnabled, 'beforeLessonEnabled'),
    beforeLessonMinutes,
    beforeEndEnabled: boolOrDefault(raw.beforeEndEnabled, d.beforeEndEnabled, 'beforeEndEnabled'),
    beforeEndMinutes,
    eveningEnabled: boolOrDefault(raw.eveningEnabled, d.eveningEnabled, 'eveningEnabled'),
    eveningTime: timeOrDefault(raw.eveningTime, d.eveningTime, 'eveningTime'),
    fridayEnabled: boolOrDefault(raw.fridayEnabled, d.fridayEnabled, 'fridayEnabled'),
    fridayTime: timeOrDefault(raw.fridayTime, d.fridayTime, 'fridayTime'),
    releaseUpdatesEnabled: boolOrDefault(raw.releaseUpdatesEnabled, false, 'releaseUpdatesEnabled'),
    exam24hEnabled: boolOrDefault(raw.exam24hEnabled, d.exam24hEnabled ?? true, 'exam24hEnabled'),
    exam1hEnabled: boolOrDefault(raw.exam1hEnabled, d.exam1hEnabled ?? true, 'exam1hEnabled'),
    creditEveEnabled: boolOrDefault(raw.creditEveEnabled, d.creditEveEnabled ?? true, 'creditEveEnabled'),
    consultationEnabled: boolOrDefault(raw.consultationEnabled, d.consultationEnabled ?? true, 'consultationEnabled'),
    academicChangeEnabled: boolOrDefault(raw.academicChangeEnabled, d.academicChangeEnabled ?? true, 'academicChangeEnabled'),
    ...(releasePushDecision !== undefined ? { releasePushDecision } : {}),
  };
}

function sanitizeExportSettings(settings: UserSettings): UserSettings {
  const clean: UserSettings = {
    subgroup: settings.subgroup === 2 ? 2 : 1,
    department: settings.department,
    electiveCourse: settings.electiveCourse,
    theme: settings.theme ?? 'dark',
    attendanceGoal: settings.attendanceGoal ?? 80,
    showWeekends: settings.showWeekends ?? false,
    semesterStartDate: settings.semesterStartDate ?? '2026-09-01',
    desktopScheduleMode: settings.desktopScheduleMode ?? 'week',
  };
  if (settings.scheduleSourceMode) clean.scheduleSourceMode = settings.scheduleSourceMode;
  if (settings.universityProfile) {
    const up = settings.universityProfile;
    clean.universityProfile = {
      universityId: up.universityId,
      groupId: up.groupId,
      groupName: up.groupName,
      ...(up.facultyId ? { facultyId: up.facultyId } : {}),
      ...(up.facultyName ? { facultyName: up.facultyName } : {}),
      ...(up.programId ? { programId: up.programId } : {}),
      ...(up.programName ? { programName: up.programName } : {}),
      ...(typeof up.course === 'number' ? { course: up.course } : {}),
      ...(up.subgroup === 1 || up.subgroup === 2 ? { subgroup: up.subgroup } : {}),
    };
  }
  if (Array.isArray(settings.selectedElectives)) {
    clean.selectedElectives = [...settings.selectedElectives];
  }
  if (typeof settings.selectedTrack === 'number') {
    clean.selectedTrack = settings.selectedTrack;
  }
  if (settings.selectedParallelGroups) {
    clean.selectedParallelGroups = { ...settings.selectedParallelGroups };
  }
  if (settings.seasonal) {
    clean.seasonal = {
      mode: settings.seasonal.mode,
      palette: settings.seasonal.palette,
      snowfall: settings.seasonal.snowfall,
      animatedGarlands: settings.seasonal.animatedGarlands,
      festiveAnimations: settings.seasonal.festiveAnimations,
    };
  }
  return clean;
}

/**
 * Build a schema-versioned (v3) backup payload using an explicit field allowlist.
 * Never exports sync tokens, auth credentials, push subscriptions, or sync queues.
 */
export function buildBackupPayload(data: UniScheduleBackupData): UniScheduleBackupV3 {
  const attendance: AttendanceRecord[] = data.attendance.map((rec) => ({
    lessonId: rec.lessonId,
    date: rec.date,
    status: rec.status,
    ...(rec.updatedAt ? { updatedAt: rec.updatedAt } : {}),
  }));

  const notes: LessonNote[] = data.notes.map((n) => ({
    id: n.id,
    lessonId: n.lessonId,
    ...(n.date ? { date: n.date } : {}),
    content: n.content,
    ...(n.link && isSafeHttpUrl(n.link) ? { link: n.link } : {}),
    ...(n.deadlineDate ? { deadlineDate: n.deadlineDate } : {}),
    updatedAt: n.updatedAt,
  }));

  const deadlines: DeadlineItem[] = data.deadlines.map((d) => ({
    id: d.id,
    title: d.title,
    ...(d.subjectName !== undefined ? { subjectName: d.subjectName } : {}),
    ...(d.lessonId !== undefined ? { lessonId: d.lessonId } : {}),
    dueDate: d.dueDate,
    ...(d.dueTime !== undefined ? { dueTime: d.dueTime } : {}),
    priority: d.priority,
    completed: d.completed,
    ...(d.notes !== undefined ? { notes: d.notes } : {}),
    ...(d.link && isSafeHttpUrl(d.link) ? { link: d.link } : {}),
    createdAt: d.createdAt,
    ...(d.updatedAt !== undefined ? { updatedAt: d.updatedAt } : {}),
  }));

  const academicCompletions = data.academicCompletions
    ? Object.fromEntries(
        Object.entries(data.academicCompletions).map(([k, v]) => [
          k,
          {
            eventId: v.eventId,
            completed: Boolean(v.completed),
            ...(typeof v.note === 'string' ? { note: v.note } : {}),
            updatedAt: v.updatedAt,
          },
        ])
      )
    : undefined;

  const notificationPreferences: PortableNotificationPreferences | undefined =
    data.notificationPreferences
      ? {
          enabled: Boolean(data.notificationPreferences.enabled),
          morningEnabled: Boolean(data.notificationPreferences.morningEnabled),
          morningTime: data.notificationPreferences.morningTime,
          beforeLessonEnabled: Boolean(data.notificationPreferences.beforeLessonEnabled),
          beforeLessonMinutes: data.notificationPreferences.beforeLessonMinutes,
          beforeEndEnabled: Boolean(data.notificationPreferences.beforeEndEnabled),
          beforeEndMinutes: data.notificationPreferences.beforeEndMinutes,
          eveningEnabled: Boolean(data.notificationPreferences.eveningEnabled),
          eveningTime: data.notificationPreferences.eveningTime,
          fridayEnabled: Boolean(data.notificationPreferences.fridayEnabled),
          fridayTime: data.notificationPreferences.fridayTime,
          releaseUpdatesEnabled: Boolean(data.notificationPreferences.releaseUpdatesEnabled),
          exam24hEnabled: data.notificationPreferences.exam24hEnabled,
          exam1hEnabled: data.notificationPreferences.exam1hEnabled,
          creditEveEnabled: data.notificationPreferences.creditEveEnabled,
          consultationEnabled: data.notificationPreferences.consultationEnabled,
          academicChangeEnabled: data.notificationPreferences.academicChangeEnabled,
          ...(data.notificationPreferences.releasePushDecision !== undefined
            ? { releasePushDecision: data.notificationPreferences.releasePushDecision }
            : {}),
        }
      : undefined;

  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    appVersion: BACKUP_APP_VERSION,
    data: {
      attendance,
      settings: sanitizeExportSettings(data.settings),
      notes,
      deadlines,
      ...(academicCompletions !== undefined ? { academicCompletions } : {}),
      ...(typeof data.statsOnlyMyLessons === 'boolean'
        ? { statsOnlyMyLessons: data.statsOnlyMyLessons }
        : {}),
      ...(notificationPreferences !== undefined ? { notificationPreferences } : {}),
      ...(Array.isArray(data.seenReleases)
        ? { seenReleases: data.seenReleases.filter((s) => typeof s === 'string').slice(0, MAX_SEEN_RELEASES) }
        : {}),
    },
  };
}

/** Build the default download filename `uni-schedule-backup-YYYY-MM-DD.json`. */
export function formatBackupFilename(date: Date = new Date()): string {
  return `uni-schedule-backup-${formatIsoDate(date)}.json`;
}

/**
 * Parse and strictly validate a JSON backup string.
 * Supports v3, v2 `UniScheduleBackup`, and legacy raw `AttendanceRecord[]` v1 arrays.
 */
export function parseAndValidateBackup(rawJson: string): BackupValidationResult {
  const safeParsed = safeParseBackupJson(rawJson);
  if (!safeParsed.ok) {
    if (safeParsed.reason === 'oversized') {
      return {
        valid: false,
        error: `Розмір резервної копії перевищує дозволений ліміт (${Math.round(MAX_BACKUP_BYTES / (1024 * 1024))} МБ).`,
      };
    }
    if (safeParsed.reason === 'prototype_pollution') {
      return {
        valid: false,
        error: `Файл резервної копії відхилено: виявлено заборонений ключ "${safeParsed.detail ?? '__proto__'}".`,
      };
    }
    if (safeParsed.reason === 'secret_key') {
      return {
        valid: false,
        error: `Файл містить заборонене конфіденційне поле "${safeParsed.detail ?? 'secret'}". Імпорт облікових даних не підтримується.`,
      };
    }
    if (safeParsed.reason === 'too_deep') {
      return {
        valid: false,
        error: 'Структура JSON надто глибоко вкладена та відхилена з міркувань безпеки.',
      };
    }
    return {
      valid: false,
      error: 'Файл не є коректним JSON. Перевірте формат файлу.',
    };
  }

  const parsed = safeParsed.value;

  // Legacy raw AttendanceRecord[] (v1) support
  if (Array.isArray(parsed)) {
    if (parsed.length > MAX_ATTENDANCE_RECORDS) {
      return {
        valid: false,
        error: `Кількість записів відвідуваності перевищує ліміт (${MAX_ATTENDANCE_RECORDS}).`,
      };
    }

    const errors: string[] = [];
    const attendance: AttendanceRecord[] = [];
    parsed.forEach((item, index) => {
      const validItem = validateAttendanceRecord(item, index, errors);
      if (validItem) attendance.push(validItem);
    });

    if (errors.length > 0) {
      return {
        valid: false,
        error: 'Масив відвідуваності містить некоректні записи.',
        details: errors.slice(0, 10),
      };
    }

    const backup: UniScheduleBackupV3 = {
      schemaVersion: BACKUP_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      appVersion: '1.x',
      data: {
        attendance,
        settings: { ...DEFAULT_BACKUP_SETTINGS },
        notes: [],
        deadlines: [],
      },
    };

    const presentSections: BackupPresentSections = {
      attendance: true,
      settings: false,
      seasonal: false,
      notes: false,
      deadlines: false,
      academicCompletions: false,
      statsOnlyMyLessons: false,
      notificationPreferences: false,
      seenReleases: false,
    };

    return {
      valid: true,
      format: 'legacy_attendance_v1',
      backup,
      isPartialAttendanceOnly: true,
      presentSections,
      counts: {
        attendance: attendance.length,
        notes: 0,
        deadlines: 0,
        academicCompletions: 0,
        hasSettings: false,
        hasSeasonalSettings: false,
        hasNotificationPreferences: false,
        hasStatsPreferences: false,
      },
      warnings: [
        'Виявлено застарілий формат v1 (лише відвідуваність). Налаштування, нотатки, дедлайни, академічні відмітки та сповіщення на цьому пристрої збережуться без змін.',
      ],
    };
  }

  if (!isPlainObject(parsed)) {
    return {
      valid: false,
      error: "Очікувався JSON-об'єкт резервної копії або масив записів відвідуваності.",
    };
  }

  if (typeof parsed.schemaVersion !== 'number' || !Number.isInteger(parsed.schemaVersion)) {
    return {
      valid: false,
      error: 'Відсутнє або некоректне поле schemaVersion.',
    };
  }

  if (parsed.schemaVersion > BACKUP_SCHEMA_VERSION) {
    return {
      valid: false,
      error: `Версія схеми (v${parsed.schemaVersion}) новіша за підтримувану (v${BACKUP_SCHEMA_VERSION}). Оновіть застосунок.`,
    };
  }

  if (parsed.schemaVersion !== 2 && parsed.schemaVersion !== 3) {
    return {
      valid: false,
      error: `Непідтримувана версія схеми резервної копії: v${parsed.schemaVersion}.`,
    };
  }

  if (!isPlainObject(parsed.data)) {
    return {
      valid: false,
      error: 'Відсутній або пошкоджений блок data у резервній копії.',
    };
  }

  const rawData = parsed.data;
  const errors: string[] = [];

  if (!Array.isArray(rawData.attendance)) {
    errors.push('Поле data.attendance має бути масивом.');
  } else if (rawData.attendance.length > MAX_ATTENDANCE_RECORDS) {
    errors.push(`Кількість записів відвідуваності перевищує ліміт (${MAX_ATTENDANCE_RECORDS}).`);
  }

  if (!Array.isArray(rawData.notes)) {
    errors.push('Поле data.notes має бути масивом.');
  } else if (rawData.notes.length > MAX_NOTES_RECORDS) {
    errors.push(`Кількість нотаток перевищує ліміт (${MAX_NOTES_RECORDS}).`);
  }

  if (!Array.isArray(rawData.deadlines)) {
    errors.push('Поле data.deadlines має бути масивом.');
  } else if (rawData.deadlines.length > MAX_DEADLINES_RECORDS) {
    errors.push(`Кількість дедлайнів перевищує ліміт (${MAX_DEADLINES_RECORDS}).`);
  }

  const settingsErrors: string[] = [];
  const { settings: validatedSettings, hasSeasonal } = validateSettings(
    rawData.settings,
    settingsErrors
  );
  errors.push(...settingsErrors);

  if (
    errors.length > 0 &&
    (!Array.isArray(rawData.attendance) ||
      !Array.isArray(rawData.notes) ||
      !Array.isArray(rawData.deadlines))
  ) {
    return {
      valid: false,
      error: 'Структура резервної копії пошкоджена.',
      details: errors.slice(0, 10),
    };
  }

  const attendance: AttendanceRecord[] = [];
  (rawData.attendance as unknown[]).forEach((item, index) => {
    const validItem = validateAttendanceRecord(item, index, errors);
    if (validItem) attendance.push(validItem);
  });

  const notes: LessonNote[] = [];
  (rawData.notes as unknown[]).forEach((item, index) => {
    const validItem = validateLessonNote(item, index, errors);
    if (validItem) notes.push(validItem);
  });

  const deadlines: DeadlineItem[] = [];
  (rawData.deadlines as unknown[]).forEach((item, index) => {
    const validItem = validateDeadlineItem(item, index, errors);
    if (validItem) deadlines.push(validItem);
  });

  const academicCompletions = validateAcademicCompletions(rawData.academicCompletions, errors);
  const notificationPreferences = validateNotificationPreferences(
    rawData.notificationPreferences,
    errors
  );

  let statsOnlyMyLessons: boolean | undefined;
  if (rawData.statsOnlyMyLessons !== undefined) {
    if (typeof rawData.statsOnlyMyLessons !== 'boolean') {
      errors.push('Поле data.statsOnlyMyLessons має бути boolean.');
    } else {
      statsOnlyMyLessons = rawData.statsOnlyMyLessons;
    }
  }

  let seenReleases: string[] | undefined;
  if (rawData.seenReleases !== undefined) {
    if (!Array.isArray(rawData.seenReleases) || rawData.seenReleases.length > MAX_SEEN_RELEASES) {
      errors.push(`Поле data.seenReleases має бути масивом до ${MAX_SEEN_RELEASES} елементів.`);
    } else {
      const validIds = rawData.seenReleases.filter((item): item is string =>
        isNonEmptyString(item, 60)
      );
      if (validIds.length !== rawData.seenReleases.length) {
        errors.push('Поле data.seenReleases містить некоректні ідентифікатори релізів.');
      } else {
        seenReleases = Array.from(new Set(validIds));
      }
    }
  }

  if (errors.length > 0 || !validatedSettings) {
    return {
      valid: false,
      error: 'Резервна копія містить пошкоджені або невалідні записи.',
      details: errors.slice(0, 10),
    };
  }

  const format = parsed.schemaVersion === 3 ? 'v3' : 'v2';
  const presentSections: BackupPresentSections = {
    attendance: true,
    settings: true,
    seasonal: hasSeasonal,
    notes: true,
    deadlines: true,
    academicCompletions: academicCompletions !== undefined,
    statsOnlyMyLessons: statsOnlyMyLessons !== undefined,
    notificationPreferences: notificationPreferences !== undefined,
    seenReleases: seenReleases !== undefined,
  };

  const warnings: string[] = [];
  if (format === 'v2') {
    const missingParts: string[] = [];
    if (!presentSections.academicCompletions) missingParts.push('академічні відмітки');
    if (!presentSections.seasonal) missingParts.push('сезонні налаштування');
    if (!presentSections.notificationPreferences) missingParts.push('налаштування сповіщень');
    if (missingParts.length > 0) {
      warnings.push(
        `Формат v2 не містить: ${missingParts.join(', ')}. Наявні значення цих полів на пристрої залишаться без змін.`
      );
    }
  }
  if (notificationPreferences?.enabled) {
    warnings.push(
      'Налаштування розкладу сповіщень будуть відновлені, але дозвіл iOS/браузера на push-сповіщення потрібно увімкнути окремо на новій іконці.'
    );
  }

  const backup: UniScheduleBackupV3 = {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: isNonEmptyString(parsed.exportedAt, 100)
      ? parsed.exportedAt
      : new Date().toISOString(),
    appVersion: isNonEmptyString(parsed.appVersion, 40)
      ? parsed.appVersion
      : BACKUP_APP_VERSION,
    data: {
      attendance,
      settings: validatedSettings,
      notes,
      deadlines,
      ...(academicCompletions !== undefined ? { academicCompletions } : {}),
      ...(statsOnlyMyLessons !== undefined ? { statsOnlyMyLessons } : {}),
      ...(notificationPreferences !== undefined ? { notificationPreferences } : {}),
      ...(seenReleases !== undefined ? { seenReleases } : {}),
    },
  };

  return {
    valid: true,
    format,
    backup,
    isPartialAttendanceOnly: false,
    presentSections,
    counts: {
      attendance: attendance.length,
      notes: notes.length,
      deadlines: deadlines.length,
      academicCompletions: academicCompletions ? Object.keys(academicCompletions).length : 0,
      hasSettings: true,
      hasSeasonalSettings: hasSeasonal,
      hasNotificationPreferences: notificationPreferences !== undefined,
      hasStatsPreferences: statsOnlyMyLessons !== undefined,
    },
    warnings,
  };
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

/**
 * Safely merge an incoming validated backup into current user data:
 * - Attendance deduplicated by `(lessonId, date)` (newer timestamp wins)
 * - Notes & Deadlines deduplicated by `id` (newer timestamp wins)
 * - Academic completions merged by `eventId` (newer timestamp wins)
 * - Settings merged when `mergeSettings` is true (preserving existing seasonal if absent in incoming)
 */
export function mergeBackups(
  current: UniScheduleBackupData,
  incoming: UniScheduleBackupData,
  options: { mergeSettings?: boolean } = {}
): UniScheduleBackupData {
  const { mergeSettings = true } = options;

  const mergedSettings: UserSettings = mergeSettings
    ? {
        ...current.settings,
        ...incoming.settings,
        ...(incoming.settings.seasonal
          ? { seasonal: incoming.settings.seasonal }
          : current.settings.seasonal
            ? { seasonal: current.settings.seasonal }
            : {}),
      }
    : { ...current.settings };

  return {
    attendance: deduplicateAttendanceRecords([...current.attendance, ...incoming.attendance]),
    settings: mergedSettings,
    notes: mergeByIdWithTimestamp(current.notes, incoming.notes, (note) => note.updatedAt),
    deadlines: mergeByIdWithTimestamp(
      current.deadlines,
      incoming.deadlines,
      (deadline) => deadline.updatedAt ?? deadline.createdAt
    ),
    ...(current.academicCompletions || incoming.academicCompletions
      ? {
          academicCompletions: mergeAcademicCompletionsMap(
            current.academicCompletions ?? {},
            incoming.academicCompletions ?? {}
          ),
        }
      : {}),
    ...(incoming.statsOnlyMyLessons !== undefined
      ? { statsOnlyMyLessons: incoming.statsOnlyMyLessons }
      : current.statsOnlyMyLessons !== undefined
        ? { statsOnlyMyLessons: current.statsOnlyMyLessons }
        : {}),
    ...(incoming.notificationPreferences !== undefined
      ? { notificationPreferences: incoming.notificationPreferences }
      : current.notificationPreferences !== undefined
        ? { notificationPreferences: current.notificationPreferences }
        : {}),
    ...(current.seenReleases || incoming.seenReleases
      ? {
          seenReleases: Array.from(
            new Set([...(current.seenReleases ?? []), ...(incoming.seenReleases ?? [])])
          ),
        }
      : {}),
  };
}
