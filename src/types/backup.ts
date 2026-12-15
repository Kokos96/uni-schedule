import { AttendanceRecord, UserSettings } from './index';
import { DeadlineItem, LessonNote } from './notes';
import type { AcademicEventCompletion } from '../utils/academicCalendar';
import type { NotificationPreferences } from '../services/pushClient';

export type ReleasePushDecision = 'opt_in' | 'opt_out';

/**
 * Portable subset of notification preferences safe to transfer across installations.
 * Explicitly excludes OS-level Notification.permission and PushSubscription credentials
 * (endpoint, p256dh, auth).
 */
export interface PortableNotificationPreferences extends NotificationPreferences {
  releasePushDecision?: ReleasePushDecision | null;
}

export interface UniScheduleBackupData {
  attendance: AttendanceRecord[];
  settings: UserSettings;
  notes: LessonNote[];
  deadlines: DeadlineItem[];
  academicCompletions?: Record<string, AcademicEventCompletion>;
  statsOnlyMyLessons?: boolean;
  notificationPreferences?: PortableNotificationPreferences;
  seenReleases?: string[];
}

export interface UniScheduleBackupV2 {
  schemaVersion: 2;
  exportedAt: string; // ISO-8601
  appVersion: string;
  data: UniScheduleBackupData;
}

export interface UniScheduleBackupV3 {
  schemaVersion: 3;
  exportedAt: string; // ISO-8601
  appVersion: string;
  data: UniScheduleBackupData;
}

export type UniScheduleBackupPayload = UniScheduleBackupV3 | UniScheduleBackupV2;

export type BackupImportMode = 'merge' | 'replace';
export type BackupFormat = 'v3' | 'v2' | 'legacy_attendance_v1';

export interface BackupPresentSections {
  attendance: boolean;
  settings: boolean;
  seasonal: boolean;
  notes: boolean;
  deadlines: boolean;
  academicCompletions: boolean;
  statsOnlyMyLessons: boolean;
  notificationPreferences: boolean;
  seenReleases: boolean;
}

export interface BackupPreviewCounts {
  attendance: number;
  notes: number;
  deadlines: number;
  academicCompletions: number;
  hasSettings: boolean;
  hasSeasonalSettings: boolean;
  hasNotificationPreferences: boolean;
  hasStatsPreferences: boolean;
}

export interface BackupValidationSuccess {
  valid: true;
  format: BackupFormat;
  backup: UniScheduleBackupV3;
  isPartialAttendanceOnly: boolean;
  presentSections: BackupPresentSections;
  counts: BackupPreviewCounts;
  warnings: string[];
}

export interface BackupValidationError {
  valid: false;
  error: string;
  details?: string[];
}

export type BackupValidationResult = BackupValidationSuccess | BackupValidationError;
