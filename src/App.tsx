import React, {Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useState, useRef } from 'react';
import { useRouteScroll } from './hooks/useRouteScroll';
import { AppShell } from './components/layout/AppShell';
import { AppSplash, getInitialLaunchPhase, type LaunchPhase } from './components/layout/AppSplash';
import { BottomNav, type TabType } from './components/layout/BottomNav';
import { OfflineBanner } from './components/layout/OfflineBanner';
import { RootErrorBoundary } from './components/layout/RootErrorBoundary';
import { ViewSkeleton } from './components/layout/ViewSkeleton';
import {
  AppMotionProvider,
  PageTransition,
} from './components/motion/MotionPrimitives';
import { ScheduleView } from './components/schedule/ScheduleView';
import { WeekGridSection } from './components/schedule/WeekGridSection';
import { WeekStrip } from './components/schedule/WeekStrip';
import type { BackupImportMeta } from './components/settings/BackupSection';
import { PUSH_PREFS_UPDATED_EVENT } from './constants/events';
import { ToastProvider, useToast } from './components/ui/Toast';
import { useAcademicCalendar } from './hooks/useAcademicCalendar';
import { useAttendance } from './hooks/useAttendance';
import { useCurrentPair } from './hooks/useCurrentPair';
import { useDeadlines } from './hooks/useDeadlines';
import { useKeyboardViewport } from './hooks/useKeyboardViewport';
import { useNotes } from './hooks/useNotes';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useScheduleSource } from './hooks/useScheduleSource';
import { SeasonalThemeProvider } from './hooks/useSeasonalTheme';
import { DEFAULT_SETTINGS, useSettings } from './hooks/useSettings';
import { useTheme } from './hooks/useTheme';
import { useTodayDate } from './hooks/useTodayDate';
import { resolveActiveSeason } from './utils/seasonalTheme';
import type { AttendanceStatus, Lesson, ThemeMode } from './types';
import type { UniScheduleBackupData } from './types/backup';
import { prepareBackupWritePlan } from './utils/backupWritePlan';
import {
  applyRecoverableStorageWrites,
  consumeStartupRecoveryResult,
  type RecoverableWriteResult,
} from './utils/backupRecovery';
import { clearSyncedAccountDataOnBackend } from './services/apiClient';
import { readStorage } from './utils/storage';
import {
  getHistoricalAttendanceEntriesForDate,
  resolveAttendanceStatusForLesson,
  resolveTargetLessonIdForMutation,
} from './utils/attendanceResolution';
import {
  formatIsoDate,
  getWeekDates,
  getWeekParity,
  isWeekendDate,
  parseIsoDate,
  resolveVisibleScheduleDate,
  shiftWeekVisibleScheduleDate,
  stepVisibleScheduleDate,
} from './utils/date';
import { isDateInConfirmedSessionInterval, isDateWithinCurrentSemester } from './utils/academicCalendar';
import { buildWeekGrid, lessonsMap as builtinLessonsMap } from './utils/schedule';
import { INSTALLED_APP_VERSION } from './data/releaseMeta';

import { useReleaseCommunication } from './hooks/useReleaseCommunication';
import type { StorageErrorCode } from './utils/storage';

const FirstLaunchOnboarding = lazy(() =>
  import('./components/onboarding/FirstLaunchOnboarding').then((m) => ({
    default: m.FirstLaunchOnboarding,
  }))
);
const WhatsNewModal = lazy(() =>
  import('./components/releases/WhatsNewModal').then((m) => ({
    default: m.WhatsNewModal,
  }))
);
const UpdateHistoryModal = lazy(() =>
  import('./components/releases/UpdateHistoryModal').then((m) => ({
    default: m.UpdateHistoryModal,
  }))
);

const LessonNotesDrawer = lazy(() =>
  import('./components/schedule/LessonNotesDrawer').then((m) => ({
    default: m.LessonNotesDrawer,
  }))
);
const DeadlinesView = lazy(() =>
  import('./components/deadlines/DeadlinesView').then((m) => ({
    default: m.DeadlinesView,
  }))
);
const StatsView = lazy(() =>
  import('./components/stats/StatsView').then((m) => ({
    default: m.StatsView,
  }))
);
const DirectoryView = lazy(() =>
  import('./components/directory/DirectoryView').then((m) => ({
    default: m.DirectoryView,
  }))
);
const SettingsView = lazy(() =>
  import('./components/settings/SettingsView').then((m) => ({
    default: m.SettingsView,
  }))
);

const TAB_ORDER: Record<TabType, number> = {
  schedule: 0,
  deadlines: 1,
  stats: 2,
  directory: 3,
  settings: 4,
};

const THEME_CYCLE: Record<ThemeMode, ThemeMode> = {
  dark: 'light',
  light: 'system',
  system: 'dark',
};

const STORAGE_ERROR_MESSAGES: Record<StorageErrorCode, string> = {
  quota_exceeded:
    'Перевищено ліміт локального сховища браузера. Зробіть резервну копію.',
  unavailable:
    'Локальне сховище недоступне — зміни можуть не зберегтися після закриття.',
  unknown: 'Не вдалося зберегти дані у локальне сховище браузера.',
};

const AppContent: React.FC = () => {
  const { toast } = useToast();

  const [launchPhase, setLaunchPhase] = useState<LaunchPhase>(() => getInitialLaunchPhase());
  const [{ activeTab, tabDirection }, setNavigation] = useState<{ activeTab: TabType; tabDirection: number }>({ activeTab: 'schedule', tabDirection: 0 });
  useRouteScroll(activeTab);

  const { todayDate, todayIso, refreshToday } = useTodayDate();
  const [requestedDate, setSelectedDate] = useState<Date>(() => new Date());

  const {
    settings,
    updateSettings,
    replaceSettings,
    resetSettings,
    storageError: settingsStorageError,
    profileSyncStatus,
    profileSyncError,
    confirmProfileOverwrite,
    isHydratingRemoteProfile,
  } = useSettings();
  const activeSeason = useMemo(
    () => resolveActiveSeason(settings.seasonal.mode, todayDate),
    [settings.seasonal.mode, todayDate]
  );
  const { isDark: isDarkTheme } = useTheme(settings.theme);

  const scheduleSource = useScheduleSource(settings);

  const {
    records,
    toggleAttendance,
    replaceRecords,
    mergeRecords,
    clearRecords,
    clearRecordsLocalOnly,
    storageError: attendanceStorageError,
  } = useAttendance();

  const {
    notes,
    saveNote,
    deleteNote,
    getNotesForLesson,
    replaceNotes,
    mergeNotes,
    clearNotes,
    storageError: notesStorageError,
  } = useNotes();

  const {
    deadlines,
    activeCount,
    overdueCount,
    addDeadline,
    toggleDeadline,
    updateDeadline,
    deleteDeadline,
    replaceDeadlines,
    mergeDeadlines,
    clearDeadlines,
    storageError: deadlinesStorageError,
  } = useDeadlines(todayIso);

  const { isOnline, updateAvailable, applyUpdate, dismissUpdate } =
    useOnlineStatus();
  const { isKeyboardOpen } = useKeyboardViewport();

  const [notesDrawerTarget, setNotesDrawerTarget] = useState<{
    lesson: Lesson;
    dateIso: string;
  } | null>(null);
  const [hasOpenedNotesDrawer, setHasOpenedNotesDrawer] = useState(false);

  const closeNotesDrawer = useCallback(() => setNotesDrawerTarget(null), []);
  const { releaseState, publishedReleases, whatsNewRelease, updateHistoryOpen,
    setUpdateHistoryOpen, setSeenReleaseIds, handleCloseWhatsNew,
    handleOpenWhatsNewManual, handleOpenUpdateHistory } = useReleaseCommunication({
    launchPhase, isUnconfigured: settings.scheduleSourceMode === 'unconfigured',
    notesDrawerOpen: notesDrawerTarget !== null, closeNotesDrawer,
  });

  // Surface any localStorage write failures once when they appear
  const activeStorageError =
    settingsStorageError ??
    attendanceStorageError ??
    notesStorageError ??
    deadlinesStorageError;

  useEffect(() => {
    if (!activeStorageError) return;
    toast.warning(STORAGE_ERROR_MESSAGES[activeStorageError], {
      id: `storage-error-${activeStorageError}`,
    });
  }, [activeStorageError, toast]);

  const academicCalendar = useAcademicCalendar({
    universityId: settings.universityProfile?.universityId ?? 'lnu',
    facultyId: settings.universityProfile?.facultyId,
    groupName: settings.universityProfile?.groupName,
    todayIso,
    enabled: settings.scheduleSourceMode !== 'unconfigured',
  });

  const isVisibleDay = useCallback(
    (date: Date) => {
      if (settings.showWeekends || !isWeekendDate(date)) return true;
      return academicCalendar.getEventsForDate(formatIsoDate(date)).some(
        (event) =>
          event.confirmationStatus === 'confirmed' &&
          (event.eventType === 'exam' || event.eventType === 'credit')
      );
    },
    [settings.showWeekends, academicCalendar.getEventsForDate]
  );

  const selectedDate = useMemo(
    () => resolveVisibleScheduleDate(requestedDate, 1, isVisibleDay),
    [requestedDate, isVisibleDay]
  );
  const selectedIso = useMemo(() => formatIsoDate(selectedDate), [selectedDate]);
  const isToday = selectedIso === todayIso;

  const shouldShowOrdinaryDate = useCallback((isoDate: string) => {
    if (settings.scheduleSourceMode !== 'builtin') return true;
    return isDateWithinCurrentSemester(isoDate) &&
      !isDateInConfirmedSessionInterval(academicCalendar.events, isoDate) &&
      !academicCalendar.getEventsForDate(isoDate).some((event) =>
        event.confirmationStatus === 'confirmed' &&
        (event.eventType === 'holiday' || event.eventType === 'retake')
      );
  }, [settings.scheduleSourceMode, academicCalendar.events, academicCalendar.getEventsForDate]);

  const weekDates = useMemo(
    () => getWeekDates(selectedDate, true).filter(isVisibleDay),
    [selectedDate, isVisibleDay]
  );

  const weekParity = useMemo(
    () => getWeekParity(selectedDate, settings.semesterStartDate),
    [selectedDate, settings.semesterStartDate]
  );

  // Real-time today's classes for LivePairHero & Sidebar live status regardless of selectedDate
  const todayLessons = useMemo(() => {
    if (!shouldShowOrdinaryDate(todayIso)) return [];
    const todayParity = getWeekParity(todayDate, settings.semesterStartDate);
    return scheduleSource.getLessonsForDate(todayDate, todayParity);
  }, [todayDate, todayIso, settings.semesterStartDate, scheduleSource, shouldShowOrdinaryDate]);

  // Slow (30s) live status for Sidebar & PairCard list; LivePairHero runs its own 1s countdown
  const currentPair = useCurrentPair(todayLessons, true, {
    liveCountdown: false,
  });

  const selectedDayLessons = useMemo(
    () => shouldShowOrdinaryDate(selectedIso) ? scheduleSource.getLessonsForDate(selectedDate, weekParity) : [],
    [selectedDate, selectedIso, weekParity, scheduleSource, shouldShowOrdinaryDate]
  );

  const selectedDayUnfilteredParallelLessons = useMemo(
    () => shouldShowOrdinaryDate(selectedIso) ? scheduleSource.getUnfilteredParallelLessonsForDate(selectedDate, weekParity) : [],
    [selectedDate, selectedIso, weekParity, scheduleSource, shouldShowOrdinaryDate]
  );

  const weekGrid = useMemo(
    () =>
      buildWeekGrid(
        scheduleSource.schedule,
        {
          ...settings,
          selectedParallelGroups: scheduleSource.effectiveParallelSelections,
        },
        weekDates,
        weekParity,
        scheduleSource.datedLessonsByIso ?? undefined,
        shouldShowOrdinaryDate
      ),
    [
      scheduleSource.schedule,
      scheduleSource.datedLessonsByIso,
      scheduleSource.effectiveParallelSelections,
      settings,
      weekDates,
      weekParity,
      shouldShowOrdinaryDate,
    ]
  );

  const { liveLessonName, liveStatusLabel } = useMemo(() => {
    if (currentPair.status === 'in_lesson' && currentPair.currentLesson) {
      return {
        liveLessonName: currentPair.currentLesson.name,
        liveStatusLabel: `Зараз · до ${currentPair.currentLesson.endTime}`,
      };
    }
    if (currentPair.status === 'break' && currentPair.nextLesson) {
      return {
        liveLessonName: currentPair.nextLesson.name,
        liveStatusLabel: `Перерва · далі о ${currentPair.nextLesson.startTime}`,
      };
    }
    if (currentPair.status === 'before_first' && currentPair.nextLesson) {
      return {
        liveLessonName: currentPair.nextLesson.name,
        liveStatusLabel: `Далі о ${currentPair.nextLesson.startTime}`,
      };
    }
    if (currentPair.status === 'after_last') {
      return {
        liveLessonName: undefined,
        liveStatusLabel: 'Пари завершено',
      };
    }
    return {
      liveLessonName: undefined,
      liveStatusLabel: 'Вільний день',
    };
  }, [currentPair]);


  // Stage D (v4.0.0): Safe backward-compatible migration of legacy builtin users to live ФЕП-33с.
  // Never wipes local data if offline; commits live mode only after live schedule fetch succeeds.
  const legacyMigrationAttemptedRef = useRef(false);
  useEffect(() => {
    if (settings.scheduleSourceMode !== 'builtin' || legacyMigrationAttemptedRef.current) {
      return;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return;
    }
    legacyMigrationAttemptedRef.current = true;
    const LEGACY_FEP33_LIVE_PROFILE = {
      universityId: 'lnu',
      facultyId: '1005',
      facultyName: "Факультет електроніки та комп'ютерних технологій",
      course: 3,
      groupId: 'ФЕП-33с',
      groupName: 'ФЕП-33с',
      subgroup: settings.subgroup,
    } as const;
    void scheduleSource.syncGroupSchedule(LEGACY_FEP33_LIVE_PROFILE).then((ok) => {
      if (ok) {
        updateSettings({
          scheduleSourceMode: 'live',
          universityProfile: LEGACY_FEP33_LIVE_PROFILE,
        });
      }
    });
  }, [settings.scheduleSourceMode, settings.subgroup, scheduleSource, updateSettings]);

  const handleTabChange = useCallback((nextTab: TabType) => {
    setNavigation((previous) => previous.activeTab === nextTab ? previous : {
      activeTab: nextTab,
      tabDirection: TAB_ORDER[nextTab] > TAB_ORDER[previous.activeTab] ? 1 : -1,
    });
  }, []);

  const handleCycleTheme = useCallback(() => {
    updateSettings({ theme: THEME_CYCLE[settings.theme] });
  }, [settings.theme, updateSettings]);

  const handlePrevDay = useCallback(() => {
    setSelectedDate((prev) => stepVisibleScheduleDate(prev, -1, isVisibleDay));
  }, [isVisibleDay]);

  const handleNextDay = useCallback(() => {
    setSelectedDate((prev) => stepVisibleScheduleDate(prev, 1, isVisibleDay));
  }, [isVisibleDay]);

  const handleShiftWeek = useCallback((deltaWeeks: number) => {
    setSelectedDate((prev) => shiftWeekVisibleScheduleDate(prev, deltaWeeks, isVisibleDay));
  }, [isVisibleDay]);

  const handleResetToToday = useCallback(() => {
    const now = refreshToday();
    setSelectedDate(now);
  }, [refreshToday]);

  const handleSelectIsoDate = useCallback((dateIso: string) => {
    const parsed = parseIsoDate(dateIso);
    if (parsed) {
      setSelectedDate(parsed);
    }
  }, []);

  const hasLessonsOnDate = useCallback(
    (date: Date): boolean => {
      if (!shouldShowOrdinaryDate(formatIsoDate(date))) return false;
      const parity = getWeekParity(date, settings.semesterStartDate);
      return scheduleSource.getLessonsForDate(date, parity).length > 0;
    },
    [settings.semesterStartDate, scheduleSource, shouldShowOrdinaryDate]
  );

  const handleOpenNotes = useCallback((lesson: Lesson, dateIso: string) => {
    setHasOpenedNotesDrawer(true);
    setNotesDrawerTarget({ lesson, dateIso });
  }, []);

  const handleCloseNotes = useCallback(() => {
    setNotesDrawerTarget(null);
  }, []);

  const getNoteCountForLesson = useCallback(
    (lessonId: string, dateIso: string): number =>
      getNotesForLesson(lessonId, dateIso).length,
    [getNotesForLesson]
  );

  // V5-045: Crash recovery already ran synchronously in src/main.tsx BEFORE React mounted;
  // here we only consume the result to display the reassurance toast.
  useEffect(() => {
    const recovery = consumeStartupRecoveryResult();
    if (recovery?.recovered) {
      toast.info('Відновлено стан після перерваного імпорту', {
        description: 'Попередні дані збережено без змін. За потреби повторіть імпорт резервної копії.',
      });
    }
  }, [toast]);

  const applyBackupImport = useCallback(
    (
      mode: 'replace' | 'merge',
      data: UniScheduleBackupData,
      meta?: BackupImportMeta
    ): RecoverableWriteResult => {
      const { writes, nextSettingsPayload, shouldUpdateSettings, shouldUpdateNotes,
        shouldUpdateDeadlines, shouldUpdateAcademic, restoredPushPrefs } = prepareBackupWritePlan(
        mode, data, meta,
        { records, settings, notes, deadlines, completions: academicCalendar.completions,
          seenReleases: readStorage<string[]>('uni_schedule_seen_releases_v1', []) },
        DEFAULT_SETTINGS,
      );

      // Apply all portable storage writes with pre-import snapshot, verification, and rollback on failure
      const writeResult = applyRecoverableStorageWrites(writes);
      if (!writeResult.ok) {
        return writeResult;
      }

      // V5-047 & V5-048: Only update push-restored flag & seenReleaseIds AFTER writeResult.ok
      if (restoredPushPrefs && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem('uni_schedule_backup_push_restored_v1', '1');
        } catch {
          // ignore
        }
      }
      if (writes.uni_schedule_seen_releases_v1) {
        try {
          setSeenReleaseIds(JSON.parse(writes.uni_schedule_seen_releases_v1) as string[]);
        } catch {
          // ignore
        }
      }

      // Commit into React state & trigger safe background sync under this installation's own identity
      if (mode === 'replace') {
        replaceRecords(data.attendance);
      } else {
        mergeRecords(data.attendance);
      }

      if (shouldUpdateSettings) {
        if (mode === 'replace') replaceSettings(nextSettingsPayload);
        else updateSettings(nextSettingsPayload);
      }
      if (shouldUpdateNotes) {
        if (mode === 'replace') replaceNotes(data.notes);
        else mergeNotes(data.notes);
      }
      if (shouldUpdateDeadlines) {
        if (mode === 'replace') replaceDeadlines(data.deadlines);
        else mergeDeadlines(data.deadlines);
      }
      if (shouldUpdateAcademic && data.academicCompletions) {
        if (mode === 'replace') academicCalendar.replaceCompletions(data.academicCompletions);
        else academicCalendar.mergeCompletions(data.academicCompletions);
      }
      if (restoredPushPrefs && typeof window !== 'undefined') {
        window.dispatchEvent(new Event(PUSH_PREFS_UPDATED_EVENT));
      }

      return writeResult;
    },
    [
      records,
      settings,
      notes,
      deadlines,
      academicCalendar,
      replaceRecords,
      mergeRecords,
      updateSettings,
      replaceSettings,
      replaceNotes,
      mergeNotes,
      replaceDeadlines,
      mergeDeadlines,
    ]
  );

  const handleImportReplace = useCallback(
    (data: UniScheduleBackupData, meta?: BackupImportMeta): RecoverableWriteResult =>
      applyBackupImport('replace', data, meta),
    [applyBackupImport]
  );

  const handleImportMerge = useCallback(
    (data: UniScheduleBackupData, meta?: BackupImportMeta): RecoverableWriteResult =>
      applyBackupImport('merge', data, meta),
    [applyBackupImport]
  );

  const handleClearLocal = useCallback(() => {
    clearRecordsLocalOnly();
    clearNotes();
    clearDeadlines();
    academicCalendar.clearCompletionsLocalOnly();
  }, [clearRecordsLocalOnly, clearNotes, clearDeadlines, academicCalendar.clearCompletionsLocalOnly]);

  const handleClearAccountSynced = useCallback(async () => {
    const result = await clearSyncedAccountDataOnBackend();
    if (!result.ok) {
      return { ok: false as const, message: result.message };
    }
    clearRecordsLocalOnly();
    academicCalendar.clearCompletionsLocalOnly();
    return { ok: true as const };
  }, [clearRecordsLocalOnly, academicCalendar.clearCompletionsLocalOnly]);

  const handleClearAll = useCallback(() => {
    clearRecords();
    clearNotes();
    clearDeadlines();
    academicCalendar.replaceCompletions({});
  }, [clearRecords, clearNotes, clearDeadlines, academicCalendar.replaceCompletions]);

  const selectedDayAvailability = scheduleSource.getDateAvailability(selectedDate);

  // On-demand semester history backfill when navigating to an uncovered past date
  useEffect(() => {
    if (
      settings.scheduleSourceMode === 'live' &&
      selectedDayAvailability === 'outside_coverage' &&
      selectedIso <= todayIso &&
      isDateWithinCurrentSemester(selectedIso)
    ) {
      void scheduleSource.loadHistoryForDate(selectedIso);
    }
  }, [
    settings.scheduleSourceMode,
    selectedDayAvailability,
    selectedIso,
    todayIso,
    scheduleSource.loadHistoryForDate,
  ]);

  const deadlinesBadgeCount = overdueCount || activeCount;

  const isAcademicPeriodWithoutLessons = selectedDayLessons.length === 0 &&
    academicCalendar.getEventsForDate(selectedIso).some((event) =>
      event.confirmationStatus === 'confirmed'
    );

  const renderedWeekStrip = (
    <WeekStrip
      selectedDate={selectedDate}
      onSelectDate={setSelectedDate}
      onShiftWeek={handleShiftWeek}
      onResetToday={handleResetToToday}
      weekDates={weekDates}
      weekParity={weekParity}
      showWeekParity={!isAcademicPeriodWithoutLessons}
      hasLessonsOnDate={hasLessonsOnDate}
    />
  );

  const needsElectiveSelection = Boolean(
    settings.universityProfile &&
      scheduleSource.availableElectives.length > 0 &&
      (settings.selectedElectives?.length ?? 0) === 0
  );

  const isFep33sProfile =
    settings.scheduleSourceMode === 'builtin' ||
    (settings.scheduleSourceMode === 'live' &&
      settings.universityProfile?.groupName?.replace(/\s+/g, '').toUpperCase() === 'ФЕП-33С');

  const attendanceFallbackMap = useMemo(
    () => (isFep33sProfile ? builtinLessonsMap : new Map<string, Lesson>()),
    [isFep33sProfile]
  );

  const getResolvedAttendanceStatus = useCallback(
    (lessonId: string, dateIso: string): AttendanceStatus | null =>
      resolveAttendanceStatusForLesson(
        records,
        scheduleSource.scheduleMap.get(lessonId),
        lessonId,
        dateIso,
        scheduleSource.scheduleMap,
        attendanceFallbackMap
      ),
    [records, scheduleSource.scheduleMap, attendanceFallbackMap]
  );

  const handleToggleResolvedAttendance = useCallback(
    (lessonId: string, dateIso: string, status: AttendanceStatus) => {
      const targetLessonId = resolveTargetLessonIdForMutation(
        records,
        scheduleSource.scheduleMap.get(lessonId),
        lessonId,
        dateIso,
        scheduleSource.scheduleMap,
        attendanceFallbackMap
      );
      toggleAttendance(targetLessonId, dateIso, status);
    },
    [records, scheduleSource.scheduleMap, attendanceFallbackMap, toggleAttendance]
  );

  const getHistoricalAttendanceForDate = useCallback(
    (dateIso: string, displayedLessons: readonly Lesson[]) =>
      getHistoricalAttendanceEntriesForDate(
        records,
        dateIso,
        displayedLessons,
        scheduleSource.scheduleMap,
        attendanceFallbackMap,
        { builtinGroupVerified: isFep33sProfile, selectedSubgroup: settings.subgroup }
      ),
    [records, scheduleSource.scheduleMap, attendanceFallbackMap, isFep33sProfile, settings.subgroup]
  );

  const renderedWeekGrid = (
    <WeekGridSection
      weekDates={weekDates}
      needsElectiveSelection={needsElectiveSelection}
      onNavigateToSettings={() => handleTabChange('settings')}
      weekGrid={weekGrid}
      weekAvailability={weekDates.every((date) => scheduleSource.getDateAvailability(date) === 'outside_coverage')
        ? 'outside_coverage'
        : weekDates.every((date) => scheduleSource.getDateAvailability(date) === 'not_loaded')
          ? 'not_loaded'
          : 'loaded'}
      sourceMode={settings.scheduleSourceMode}
      teachersMap={scheduleSource.teachersMap}
      classroomsMap={scheduleSource.classroomsMap}
      weekParity={weekParity}
      selectedIso={selectedIso}
      todayIso={todayIso}
      isToday={isToday}
      currentLessonId={
        currentPair.status === 'in_lesson'
          ? currentPair.currentLesson?.id
          : undefined
      }
      onShiftWeek={handleShiftWeek}
      onResetToToday={handleResetToToday}
      onSelectDate={handleSelectIsoDate}
      getAcademicEventsForDate={academicCalendar.getEventsForDate}
      getHistoricalAttendanceEntriesForDate={getHistoricalAttendanceForDate}
      onToggleHistoricalAttendance={toggleAttendance}
      getAttendanceStatus={getResolvedAttendanceStatus}
      onToggleAttendance={handleToggleResolvedAttendance}
      getNoteCountForLesson={getNoteCountForLesson}
      onOpenNotes={handleOpenNotes}
    />
  );

  return (
    <SeasonalThemeProvider preferences={settings.seasonal} todayDate={todayDate} isDark={isDarkTheme}>
      <AppSplash phase={launchPhase} onPhaseChange={setLaunchPhase} activeDate={selectedDate} />
      <AppShell
        launchRevealed={launchPhase === 'reveal' || launchPhase === 'settle' || launchPhase === 'done'}
        launchPhase={launchPhase}
        isDarkTheme={isDarkTheme}
        currentTab={activeTab}
        onTabChange={handleTabChange}
        settings={settings}
        onCycleTheme={handleCycleTheme}
        deadlinesBadgeCount={deadlinesBadgeCount}
        liveLessonName={liveLessonName}
        liveStatusLabel={liveStatusLabel}
        hasBanner={!isOnline || (updateAvailable && launchPhase === 'done')}
        banner={
          <div
            data-testid="interactive-banner-slot"
            className={
              !isOnline || (updateAvailable && launchPhase === 'done')
                ? 'relative z-30 w-full max-w-7xl mx-auto px-3 xs:px-4 lg:px-8 pt-[calc(env(safe-area-inset-top,0px)+0.75rem)] lg:pt-3'
                : undefined
            }
          >
            <OfflineBanner
              isOnline={isOnline}
              updateAvailable={updateAvailable && launchPhase === 'done'}
              onApplyUpdate={applyUpdate}
              onDismissUpdate={dismissUpdate}
            />
          </div>
        }
        bottomNav={
          <BottomNav
            currentTab={activeTab}
            onTabChange={handleTabChange}
            deadlinesBadgeCount={deadlinesBadgeCount}
            visible={(activeSeason === 'christmas' && launchPhase === 'reveal') || launchPhase === 'settle' || launchPhase === 'done'}
            hiddenByKeyboard={isKeyboardOpen}
          />
        }
      >
        <PageTransition pageKey={activeTab} direction={tabDirection}>
          {activeTab === 'schedule' && settings.scheduleSourceMode === 'unconfigured' && (
            isHydratingRemoteProfile ? (
              <ViewSkeleton />
            ) : (
              <Suspense fallback={<ViewSkeleton />}>
                <FirstLaunchOnboarding
                  settings={settings}
                  onUpdate={updateSettings}
                  syncStatus={scheduleSource.syncStatus}
                  lastSyncedAt={scheduleSource.lastSyncedAt}
                  syncError={scheduleSource.syncError}
                  profileSyncStatus={profileSyncStatus}
                  profileSyncError={profileSyncError}
                  onConfirmProfileOverwrite={confirmProfileOverwrite}
                  onActivateGroupSchedule={scheduleSource.activateGroupSchedule}
                  onSyncGroupSchedule={scheduleSource.syncGroupSchedule}
                />
              </Suspense>
            )
          )}

          {activeTab === 'schedule' && settings.scheduleSourceMode !== 'unconfigured' && (
            <ScheduleView
              selectedDate={selectedDate}
              selectedIso={selectedIso}
              todayIso={todayIso}
              isToday={isToday}
              onPrevDay={handlePrevDay}
              onNextDay={handleNextDay}
              onResetToToday={handleResetToToday}
              lessons={selectedDayLessons}
              unfilteredParallelLessons={selectedDayUnfilteredParallelLessons}
              dateAvailability={selectedDayAvailability}
              todayAvailability={scheduleSource.getDateAvailability(todayDate)}
              historyStatus={scheduleSource.historyRequestedIso === selectedIso ? scheduleSource.historyStatus : 'idle'}
              historyProgress={scheduleSource.historyProgress}
              historyError={scheduleSource.historyError}
              onRetryHistory={() => void scheduleSource.loadHistoryForDate(selectedIso, { manual: true })}
              needsElectiveSelection={needsElectiveSelection}
              unconfiguredParallelGroups={scheduleSource.unconfiguredParallelGroups}
              staleParallelGroups={scheduleSource.staleParallelGroups}
              partialParallelGroups={scheduleSource.partialParallelGroups}
              todayLessons={todayLessons}
              currentPair={currentPair}
              settings={settings}
              onUpdateSettings={updateSettings}
              teachersMap={scheduleSource.teachersMap}
              classroomsMap={scheduleSource.classroomsMap}
              getAttendanceStatus={getResolvedAttendanceStatus}
              onToggleAttendance={handleToggleResolvedAttendance}
              notes={notes}
              deadlines={deadlines}
              onOpenNotes={handleOpenNotes}
              onNavigateToDeadlines={() => handleTabChange('deadlines')}
              onNavigateToSettings={() => handleTabChange('settings')}
              isDrawerOpen={notesDrawerTarget !== null}
              academicEvents={academicCalendar.getEventsForDate(selectedIso)}
              allAcademicEvents={academicCalendar.events}
              historicalAttendanceEntries={getHistoricalAttendanceForDate(selectedIso, selectedDayLessons)}
              onToggleHistoricalAttendance={toggleAttendance}
              sessionSummary={academicCalendar.sessionSummary}
              facultySource={academicCalendar.facultySource}
              academicIsLoading={academicCalendar.isLoading}
              academicIsOfflineCached={academicCalendar.isOfflineCached}
              onRetryAcademic={() => void academicCalendar.refresh()}
              isAcademicEventCompleted={academicCalendar.isEventCompleted}
              onToggleAcademicEventCompleted={academicCalendar.toggleEventCompleted}
              onSelectIsoDate={handleSelectIsoDate}
              renderWeekStrip={renderedWeekStrip}
              renderWeekGrid={renderedWeekGrid}
            />
          )}

          {activeTab === 'deadlines' && (
            <Suspense fallback={<ViewSkeleton />}>
              <DeadlinesView
                deadlines={deadlines}
                onAddDeadline={addDeadline}
                onToggleDeadline={toggleDeadline}
                onUpdateDeadline={updateDeadline}
                onDeleteDeadline={deleteDeadline}
                settings={settings}
                schedule={scheduleSource.schedule}
                todayIso={todayIso}
              />
            </Suspense>
          )}

          {activeTab === 'stats' && (
            <Suspense fallback={<ViewSkeleton />}>
              <StatsView
                records={records}
                settings={settings}
                scheduleMap={scheduleSource.scheduleMap}
                onUpdateSettings={updateSettings}
              />
            </Suspense>
          )}

          {activeTab === 'directory' && (
            <Suspense fallback={<ViewSkeleton />}>
              <DirectoryView
                teachers={scheduleSource.teachers}
                classrooms={scheduleSource.classrooms}
                schedule={scheduleSource.schedule}
                teachersMap={scheduleSource.teachersMap}
                classroomsMap={scheduleSource.classroomsMap}
                academicCalendar={academicCalendar}
                academicProfile={settings.universityProfile}
                todayIso={todayIso}
              />
            </Suspense>
          )}

          {activeTab === 'settings' && (
            <Suspense fallback={<ViewSkeleton />}>
              <SettingsView
                settings={settings}
                onUpdate={updateSettings}
                onResetSettings={resetSettings}
                attendanceRecords={records}
                notes={notes}
                deadlines={deadlines}
                academicCompletions={academicCalendar.completions}
                onImportReplace={handleImportReplace}
                onImportMerge={handleImportMerge}
                onClearAll={handleClearAll}
                onClearLocal={handleClearLocal}
                onClearAccountSynced={handleClearAccountSynced}
                syncStatus={scheduleSource.syncStatus}
                lastSyncedAt={scheduleSource.lastSyncedAt}
                syncError={scheduleSource.syncError}
                historyStatus={scheduleSource.historyStatus}
                historyProgress={scheduleSource.historyProgress}
                historyError={scheduleSource.historyError}
                availableHistoryRange={scheduleSource.availableHistoryRange}
                isFullSemesterLoaded={scheduleSource.isFullSemesterLoaded}
                onLoadFullSemesterHistory={scheduleSource.loadFullSemesterHistory}
                profileSyncStatus={profileSyncStatus}
                profileSyncError={profileSyncError}
                onConfirmProfileOverwrite={confirmProfileOverwrite}
                onActivateGroupSchedule={scheduleSource.activateGroupSchedule}
                onSyncGroupSchedule={scheduleSource.syncGroupSchedule}
                onResetBuiltinSchedule={scheduleSource.clearCachedSchedule}
                isUsingCustomGroup={scheduleSource.isUsingCustomGroup}
                availableElectives={scheduleSource.availableElectives}
                availableTracks={scheduleSource.availableTracks}
                availableParallelGroups={scheduleSource.availableParallelGroups}
                hasSubgroups={scheduleSource.hasSubgroups}
                hasDepartments={scheduleSource.hasDepartments}
                hasUnreadRelease={releaseState.hasUnreadInstalledRelease}
                onOpenWhatsNew={handleOpenWhatsNewManual}
                onOpenUpdateHistory={handleOpenUpdateHistory}
              />
            </Suspense>
          )}
        </PageTransition>
      </AppShell>

      {hasOpenedNotesDrawer && (
        <Suspense fallback={null}>
          <LessonNotesDrawer
            open={notesDrawerTarget !== null}
            onClose={handleCloseNotes}
            lesson={notesDrawerTarget?.lesson ?? null}
            dateIso={notesDrawerTarget?.dateIso ?? selectedIso}
            notes={notes}
            onSaveNote={saveNote}
            onDeleteNote={deleteNote}
            onCreateDeadline={addDeadline}
            teacher={
              notesDrawerTarget
                ? scheduleSource.teachersMap.get(notesDrawerTarget.lesson.teacherId)
                : undefined
            }
            classroom={
              notesDrawerTarget
                ? scheduleSource.classroomsMap.get(notesDrawerTarget.lesson.classroomId)
                : undefined
            }
          />
        </Suspense>
      )}
      {whatsNewRelease && (
        <Suspense fallback={null}>
          <WhatsNewModal
            open={whatsNewRelease !== null}
            release={whatsNewRelease}
            installedVersion={INSTALLED_APP_VERSION}
            onClose={handleCloseWhatsNew}
            onOpenHistory={handleOpenUpdateHistory}
          />
        </Suspense>
      )}

      {updateHistoryOpen && (
        <Suspense fallback={null}>
          <UpdateHistoryModal
            open={updateHistoryOpen}
            releases={publishedReleases}
            installedVersion={INSTALLED_APP_VERSION}
            onClose={() => setUpdateHistoryOpen(false)}
          />
        </Suspense>
      )}
    </SeasonalThemeProvider>
  );
};

export const App: React.FC = () => {
  return (
    <RootErrorBoundary>
      <AppMotionProvider>
        <ToastProvider>
          <AppContent />
        </ToastProvider>
      </AppMotionProvider>
    </RootErrorBoundary>
  );
};

export default App;
