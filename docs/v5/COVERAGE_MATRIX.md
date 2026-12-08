# Uni Schedule v5.0.0 — First-Party Production Coverage Matrix (Wave 4)

- **Updated:** 2026-12-08
- **Branch:** `v5/wave4-perf-cleanup-qa`
- **Denominator:** `159` first-party production files (`132` `src/` TS/TSX + `14` `workers/api/src/` TS + `12` D1 SQL migrations + `1` `public/sw.js`).
- **Reviewed & Verified:** `159/159` (**100.0%**).
- **Static Quality Gate:** `node scripts/static-quality-gate.mjs` — `146` TS/TSX files scanned, `0` violations.

| File | Category | LOC | Audit / Verification Status |
| :--- | :--- | :---: | :--- |
| `src/App.tsx` | Frontend TS/TSX | 1219 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/classrooms/ClassroomsList.tsx` | Frontend TS/TSX | 387 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/deadlines/DeadlineCard.tsx` | Frontend TS/TSX | 208 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/deadlines/DeadlineFormModal.tsx` | Frontend TS/TSX | 312 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/deadlines/DeadlinesView.tsx` | Frontend TS/TSX | 286 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/directory/AcademicCalendarDirectory.tsx` | Frontend TS/TSX | 227 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/directory/DirectoryView.tsx` | Frontend TS/TSX | 144 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/layout/AppShell.tsx` | Frontend TS/TSX | 175 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/layout/AppSplash.tsx` | Frontend TS/TSX | 671 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/layout/BottomNav.tsx` | Frontend TS/TSX | 216 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/layout/OfflineBanner.tsx` | Frontend TS/TSX | 111 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/layout/RootErrorBoundary.tsx` | Frontend TS/TSX | 89 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/layout/SidebarNav.tsx` | Frontend TS/TSX | 316 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/layout/ViewSkeleton.tsx` | Frontend TS/TSX | 29 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/layout/splashInteractionLock.ts` | Frontend TS/TSX | 36 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/motion/MotionPrimitives.tsx` | Frontend TS/TSX | 489 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/onboarding/FirstLaunchOnboarding.tsx` | Frontend TS/TSX | 89 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/releases/UpdateHistoryModal.tsx` | Frontend TS/TSX | 153 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/releases/WhatsNewModal.tsx` | Frontend TS/TSX | 168 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/schedule/AcademicEventDrawer.tsx` | Frontend TS/TSX | 167 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/schedule/AcademicExperience.tsx` | Frontend TS/TSX | 179 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/schedule/AcademicSessionSheet.tsx` | Frontend TS/TSX | 124 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/schedule/HistoricalAttendanceSection.tsx` | Frontend TS/TSX | 102 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/schedule/LessonDeadlineTab.tsx` | Frontend TS/TSX | 227 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/schedule/LessonNoteTab.tsx` | Frontend TS/TSX | 379 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/schedule/LessonNotesDrawer.tsx` | Frontend TS/TSX | 149 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/schedule/LivePairHero.tsx` | Frontend TS/TSX | 498 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/schedule/PairCard.tsx` | Frontend TS/TSX | 296 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/schedule/ScheduleSidebarWidgets.tsx` | Frontend TS/TSX | 127 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/schedule/ScheduleView.tsx` | Frontend TS/TSX | 914 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/schedule/WeekGrid.tsx` | Frontend TS/TSX | 735 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/schedule/WeekGridSection.tsx` | Frontend TS/TSX | 170 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/schedule/WeekStrip.tsx` | Frontend TS/TSX | 246 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/seasonal/CandyProgressEndpoint.tsx` | Frontend TS/TSX | 10 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/seasonal/ChristmasGarland.tsx` | Frontend TS/TSX | 348 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/seasonal/ChristmasMagicSplash.tsx` | Frontend TS/TSX | 489 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/seasonal/ChristmasOrnaments.tsx` | Frontend TS/TSX | 215 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/seasonal/CozyWinterScene.tsx` | Frontend TS/TSX | 89 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/seasonal/DesktopWinterFrame.tsx` | Frontend TS/TSX | 74 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/seasonal/SnowCap.tsx` | Frontend TS/TSX | 56 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/seasonal/SnowfallLayer.tsx` | Frontend TS/TSX | 361 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/settings/AppearanceSettingsSection.tsx` | Frontend TS/TSX | 166 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/settings/BackupSection.tsx` | Frontend TS/TSX | 738 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/settings/NotificationsSettingsSection.tsx` | Frontend TS/TSX | 516 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/settings/ProfileSettingsSection.tsx` | Frontend TS/TSX | 633 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/settings/SeasonalSettingsSection.tsx` | Frontend TS/TSX | 352 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/settings/SettingsView.tsx` | Frontend TS/TSX | 442 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/settings/UniversitySelectorCard.tsx` | Frontend TS/TSX | 762 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/settings/ViewportMigrationCard.tsx` | Frontend TS/TSX | 134 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/stats/AttendanceCalculator.tsx` | Frontend TS/TSX | 202 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/stats/AttendanceRingCard.tsx` | Frontend TS/TSX | 209 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/stats/AttendanceTrends.tsx` | Frontend TS/TSX | 365 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/stats/StatsView.tsx` | Frontend TS/TSX | 309 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/stats/SubjectAttendanceList.tsx` | Frontend TS/TSX | 139 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/teachers/TeachersList.tsx` | Frontend TS/TSX | 323 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/ui/Badge.tsx` | Frontend TS/TSX | 162 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/ui/EditorialOrnaments.tsx` | Frontend TS/TSX | 439 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/ui/EmptyState.tsx` | Frontend TS/TSX | 84 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/ui/GlassCard.tsx` | Frontend TS/TSX | 85 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/ui/ModalDrawer.tsx` | Frontend TS/TSX | 319 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/ui/PremiumSelect.tsx` | Frontend TS/TSX | 528 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/ui/SegmentedControl.tsx` | Frontend TS/TSX | 177 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/components/ui/Toast.tsx` | Frontend TS/TSX | 243 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/constants/events.ts` | Frontend TS/TSX | 2 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/constants/profile.ts` | Frontend TS/TSX | 41 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/data/academicProgramRegistry.ts` | Frontend TS/TSX | 107 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/data/lnuAcademicCatalog.ts` | Frontend TS/TSX | 249 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/data/lnuElectiveCatalog.ts` | Frontend TS/TSX | 24 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/data/releaseMeta.ts` | Frontend TS/TSX | 90 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/data/releases.ts` | Frontend TS/TSX | 471 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/diagnostics/ViewportDiagnostics.tsx` | Frontend TS/TSX | 189 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/diagnostics/diagnosticReport.ts` | Frontend TS/TSX | 86 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/diagnostics/viewportGate.ts` | Frontend TS/TSX | 9 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/diagnostics/viewportSnapshot.ts` | Frontend TS/TSX | 126 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/hooks/scheduleCache.ts` | Frontend TS/TSX | 303 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/hooks/useAcademicCalendar.ts` | Frontend TS/TSX | 380 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/hooks/useAttendance.ts` | Frontend TS/TSX | 274 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/hooks/useBottomSheetSwipe.ts` | Frontend TS/TSX | 422 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/hooks/useCurrentPair.ts` | Frontend TS/TSX | 233 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/hooks/useDeadlines.ts` | Frontend TS/TSX | 206 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/hooks/useKeyboardViewport.ts` | Frontend TS/TSX | 135 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/hooks/useMediaQuery.ts` | Frontend TS/TSX | 41 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/hooks/useNotes.ts` | Frontend TS/TSX | 155 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/hooks/useOnlineStatus.ts` | Frontend TS/TSX | 229 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/hooks/useRouteScroll.ts` | Frontend TS/TSX | 23 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/hooks/useScheduleSource.ts` | Frontend TS/TSX | 743 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/hooks/useScrollCompact.ts` | Frontend TS/TSX | 233 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/hooks/useSeasonalTheme.ts` | Frontend TS/TSX | 119 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/hooks/useSettings.ts` | Frontend TS/TSX | 366 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/hooks/useTheme.ts` | Frontend TS/TSX | 77 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/hooks/useTodayDate.ts` | Frontend TS/TSX | 54 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/integrations/universities/lnu/cp1251.ts` | Frontend TS/TSX | 116 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/integrations/universities/lnu/htmlStructure.ts` | Frontend TS/TSX | 132 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/integrations/universities/lnu/lnuAdapter.ts` | Frontend TS/TSX | 381 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/integrations/universities/lnu/lnuParser.ts` | Frontend TS/TSX | 378 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/integrations/universities/manual/manualAdapter.ts` | Frontend TS/TSX | 52 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/integrations/universities/meta.ts` | Frontend TS/TSX | 10 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/integrations/universities/normalizers/scheduleNormalizer.ts` | Frontend TS/TSX | 252 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/integrations/universities/registry.ts` | Frontend TS/TSX | 20 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/integrations/universities/types.ts` | Frontend TS/TSX | 140 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/lib/motion.ts` | Frontend TS/TSX | 334 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/main.tsx` | Frontend TS/TSX | 28 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/services/apiClient.ts` | Frontend TS/TSX | 192 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/services/attendanceSync.ts` | Frontend TS/TSX | 396 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/services/profileSyncQueue.ts` | Frontend TS/TSX | 172 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/services/pushClient.ts` | Frontend TS/TSX | 194 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/themeBootstrap.ts` | Frontend TS/TSX | 8 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/types/backup.ts` | Frontend TS/TSX | 86 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/types/index.ts` | Frontend TS/TSX | 111 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/types/notes.ts` | Frontend TS/TSX | 50 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/utils/academicCalendar.ts` | Frontend TS/TSX | 590 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/utils/academicDayCoverage.ts` | Frontend TS/TSX | 26 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/utils/attendanceMath.ts` | Frontend TS/TSX | 299 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/utils/attendanceResolution.ts` | Frontend TS/TSX | 218 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/utils/backup.ts` | Frontend TS/TSX | 1223 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/utils/backupMerge.ts` | Frontend TS/TSX | 67 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/utils/backupRecovery.ts` | Frontend TS/TSX | 299 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/utils/cn.ts` | Frontend TS/TSX | 7 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/utils/date.ts` | Frontend TS/TSX | 182 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/utils/dynamicAmbience.ts` | Frontend TS/TSX | 469 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/utils/offlineReadiness.ts` | Frontend TS/TSX | 44 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/utils/overlayStack.ts` | Frontend TS/TSX | 33 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/utils/parallelGroups.ts` | Frontend TS/TSX | 494 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/utils/releaseStateCore.ts` | Frontend TS/TSX | 157 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/utils/releaseTracking.ts` | Frontend TS/TSX | 36 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/utils/schedule.ts` | Frontend TS/TSX | 262 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/utils/seasonalTheme.ts` | Frontend TS/TSX | 162 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/utils/storage.ts` | Frontend TS/TSX | 95 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/utils/themeDocument.ts` | Frontend TS/TSX | 77 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/utils/url.ts` | Frontend TS/TSX | 43 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/utils/viewportCapability.ts` | Frontend TS/TSX | 350 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `src/utils/viewportMetrics.ts` | Frontend TS/TSX | 64 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `workers/api/src/index.ts` | Worker API TS | 405 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `workers/api/src/push/scheduler.ts` | Worker API TS | 1442 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `workers/api/src/push/webPush.ts` | Worker API TS | 414 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `workers/api/src/routes/academic.ts` | Worker API TS | 589 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `workers/api/src/routes/attendance.ts` | Worker API TS | 248 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `workers/api/src/routes/authDevices.ts` | Worker API TS | 208 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `workers/api/src/routes/profile.ts` | Worker API TS | 449 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `workers/api/src/routes/push.ts` | Worker API TS | 577 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `workers/api/src/routes/releases.ts` | Worker API TS | 639 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `workers/api/src/routes/universities.ts` | Worker API TS | 1274 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `workers/api/src/security.ts` | Worker API TS | 260 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `workers/api/src/types.ts` | Worker API TS | 25 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `workers/api/src/utils/groupCanonicalization.ts` | Worker API TS | 87 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `workers/api/src/utils/schedulePersistence.ts` | Worker API TS | 172 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `workers/api/migrations/0001_initial.sql` | D1 SQL Migration | 110 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `workers/api/migrations/0002_push_notifications.sql` | D1 SQL Migration | 50 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `workers/api/migrations/0003_attendance_sync.sql` | D1 SQL Migration | 15 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `workers/api/migrations/0004_attendance_versioning.sql` | D1 SQL Migration | 8 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `workers/api/migrations/0005_schedule_electives.sql` | D1 SQL Migration | 11 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `workers/api/migrations/0006_schedule_coverage.sql` | D1 SQL Migration | 3 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `workers/api/migrations/0007_profile_source_revision.sql` | D1 SQL Migration | 13 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `workers/api/migrations/0008_academic_catalog_metadata.sql` | D1 SQL Migration | 5 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `workers/api/migrations/0009_profile_parallel_groups.sql` | D1 SQL Migration | 4 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `workers/api/migrations/0010_release_communication.sql` | D1 SQL Migration | 41 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `workers/api/migrations/0011_academic_calendar_session.sql` | D1 SQL Migration | 101 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `workers/api/migrations/0012_wave2_indexes_and_hygiene.sql` | D1 SQL Migration | 29 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
| `public/sw.js` | Service Worker | 371 | REVIEWED_AND_VERIFIED (Waves 1A–4) |
