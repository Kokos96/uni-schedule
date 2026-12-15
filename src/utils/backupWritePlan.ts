import type { UserSettings } from '../types';
import type { BackupPresentSections, UniScheduleBackupData } from '../types/backup';
import { deduplicateAttendanceRecords, mergeAcademicCompletionsMap, mergeByIdWithTimestamp } from './backupMerge';

interface BackupPlanSnapshot {
  records: UniScheduleBackupData['attendance'];
  settings: UserSettings;
  notes: UniScheduleBackupData['notes'];
  deadlines: UniScheduleBackupData['deadlines'];
  completions: NonNullable<UniScheduleBackupData['academicCompletions']>;
  seenReleases: string[];
}

/** Pure portable write planning. Journal persistence, UI state and sync belong to the caller. */
export function prepareBackupWritePlan(
  mode: 'replace' | 'merge', data: UniScheduleBackupData,
  meta: { presentSections?: BackupPresentSections; isPartialAttendanceOnly?: boolean } | undefined,
  { records, settings, notes, deadlines, completions, seenReleases }: BackupPlanSnapshot,
  DEFAULT_SETTINGS: UserSettings,
) {
const present = meta?.presentSections;
const isPartialAttendanceOnly = Boolean(meta?.isPartialAttendanceOnly);

const nextAttendance =
  mode === 'replace'
    ? deduplicateAttendanceRecords(data.attendance)
    : deduplicateAttendanceRecords([...records, ...data.attendance]);

const writes: Record<string, string> = {
  uni_schedule_attendance_v1: JSON.stringify(nextAttendance),
};

let nextSettingsPayload = settings;
let shouldUpdateSettings = false;
let nextNotesPayload = notes;
let shouldUpdateNotes = false;
let nextDeadlinesPayload = deadlines;
let shouldUpdateDeadlines = false;
let nextAcademicCompletions = completions;
let shouldUpdateAcademic = false;
let restoredPushPrefs = false;

if (!isPartialAttendanceOnly) {
  if (!present || present.settings) {
    const incomingSettings = { ...data.settings };
    // V5-048: In 'replace' mode, construct clean settings from DEFAULT_SETTINGS so old optional
    // universityProfile/electives/track/parallelGroups/seasonal never leak into replaced state!
    if (mode === 'merge' && !incomingSettings.seasonal && settings.seasonal) {
      incomingSettings.seasonal = settings.seasonal;
    }
    nextSettingsPayload =
      mode === 'replace'
        ? {
            ...DEFAULT_SETTINGS,
            ...incomingSettings,
            seasonal: incomingSettings.seasonal ?? DEFAULT_SETTINGS.seasonal,
          }
        : {
            ...settings,
            ...incomingSettings,
            seasonal: incomingSettings.seasonal ?? settings.seasonal,
          };
    writes.uni_schedule_settings_v2 = JSON.stringify(nextSettingsPayload);
    shouldUpdateSettings = true;
  }

  if (!present || present.notes) {
    nextNotesPayload =
      mode === 'replace'
        ? [...data.notes]
        : mergeByIdWithTimestamp(notes, data.notes, (note) => note.updatedAt);
    writes.uni_schedule_notes_v1 = JSON.stringify(nextNotesPayload);
    shouldUpdateNotes = true;
  }

  if (!present || present.deadlines) {
    nextDeadlinesPayload =
      mode === 'replace'
        ? [...data.deadlines]
        : mergeByIdWithTimestamp(
            deadlines,
            data.deadlines,
            (deadline) => deadline.updatedAt ?? deadline.createdAt
          );
    writes.uni_schedule_deadlines_v1 = JSON.stringify(nextDeadlinesPayload);
    shouldUpdateDeadlines = true;
  }

  if (
    data.academicCompletions !== undefined &&
    (!present || present.academicCompletions)
  ) {
    nextAcademicCompletions =
      mode === 'replace'
        ? { ...data.academicCompletions }
        : mergeAcademicCompletionsMap(
            completions,
            data.academicCompletions
          );
    writes.uni_schedule_academic_completions_v1 = JSON.stringify(nextAcademicCompletions);
    shouldUpdateAcademic = true;
  }

  if (
    typeof data.statsOnlyMyLessons === 'boolean' &&
    (!present || present.statsOnlyMyLessons)
  ) {
    writes.uni_schedule_stats_only_my_lessons_v1 = JSON.stringify(data.statsOnlyMyLessons);
  }

  if (
    data.notificationPreferences !== undefined &&
    (!present || present.notificationPreferences)
  ) {
    const { releasePushDecision, ...portablePushPrefs } = data.notificationPreferences;
    writes.uni_schedule_push_prefs_v1 = JSON.stringify(portablePushPrefs);
    if (releasePushDecision === 'opt_in' || releasePushDecision === 'opt_out') {
      writes.uni_schedule_release_push_decision_v1 = JSON.stringify(releasePushDecision);
    }
    restoredPushPrefs = true;
  }

  let nextSeenReleases: string[] | null = null;
  if (Array.isArray(data.seenReleases) && (!present || present.seenReleases)) {
    const currentSeen = seenReleases;
    nextSeenReleases =
      mode === 'replace'
        ? data.seenReleases
        : Array.from(new Set([...currentSeen, ...data.seenReleases]));
    writes.uni_schedule_seen_releases_v1 = JSON.stringify(nextSeenReleases);
  }
}

return { writes, nextSettingsPayload, shouldUpdateSettings, shouldUpdateNotes, shouldUpdateDeadlines, shouldUpdateAcademic, restoredPushPrefs };
}
