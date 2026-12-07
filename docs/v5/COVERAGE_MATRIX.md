# UNI SCHEDULE v5.0.0 — AUDIT COVERAGE MATRIX

- **Production Baseline Audited:** `v4.4.2` (`a07777d79de0237aa612c121e30f8ec1362fe118`)
- **Safe Migration Candidate Audited Separately:** `v5/phase0-safe-migration-candidate` (`8999fbc`, 12 files changed: 8 modified + 4 added)
- **Honesty Disclosure:** We do **NOT** claim 100% manual line-by-line review of all 312 tracked files. Every tracked file is honestly classified below.

## 1. Coverage Summary (Production Baseline `a07777d` — 312 Tracked Files)

| Classification | Files | % of Tracked Files |
|---|---:|---:|
| `REVIEWED` | 134 | 42.9% |
| `PARTIALLY REVIEWED` | 7 | 2.2% |
| `AUTOMATED SCAN ONLY` | 161 | 51.6% |
| `EXCLUDED WITH REASON` | 10 | 3.2% |
| `NOT REVIEWED` | 0 | 0.0% |

### Production Application Code Coverage (`src/`, `workers/api/src/`, `workers/api/migrations/`, `public/` text, root configs)
- **Total non-binary application/config/migration files:** `157` (38,156 LOC)
- **Manually `REVIEWED` (full read):** `120` files (76.4%)
- **`PARTIALLY REVIEWED`:** `6` files (3.8%)
- **Combined manually inspected LOC:** `32,355 / 38,156` LOC (**84.8%** of production code LOC)
- **Backend (`workers/api/src/**` & `workers/api/migrations/**`):** **23 / 23 files (100.0%) `REVIEWED` in full.**
- **Core Frontend (`App.tsx`, `main.tsx`, `index.css`, all `hooks/`, `services/`, `integrations/`, `diagnostics/`):** **100% `REVIEWED` in full.**
- **Remaining `AUTOMATED SCAN ONLY` in `src/components/`:** smaller presentational/UI/seasonal sub-components scanned via static regex & typecheck.

## 2. Safe Migration Candidate Diff (`a07777d..8999fbc` — 4 Added + 8 Modified Files)

| File | LOC | Status | Notes |
|---|---:|---|---|
| `src/components/settings/ViewportMigrationCard.tsx` | 134 | `REVIEWED` | Safe Migration candidate (8999fbc) — full review by Frontend & PWA auditors |
| `src/utils/backupRecovery.ts` | 259 | `REVIEWED` | Safe Migration candidate (8999fbc) — full review by Security & PWA auditors |
| `src/utils/viewportCapability.ts` | 318 | `REVIEWED` | Safe Migration candidate (8999fbc) — full review by PWA & Lead auditors |
| `tests/unit/h01SafeMigration.test.ts` | 590 | `PARTIALLY REVIEWED` | Safe Migration candidate (8999fbc) — executed 18/18 PASS + targeted review |

*(All 8 modified files in `8999fbc` — `src/App.tsx`, `BackupSection.tsx`, `NotificationsSettingsSection.tsx`, `SettingsView.tsx`, `useAcademicCalendar.ts`, `src/types/backup.ts`, `src/utils/backup.ts`, `tests/unit/domain.test.ts` — were reviewed against both `a07777d` and `8999fbc`.)*

## 3. Excluded / Non-Tracked Directories (Classified Separately)
- `node_modules/`, `workers/api/node_modules/`: `EXCLUDED WITH REASON` (third-party dependencies; root audited via `npm audit`, worker `package-lock.json` missing — logged as finding).
- `dist/`, `.vercel/`, `.wrangler/`: `EXCLUDED WITH REASON` (build/tooling generated outputs; `dist/assets/` bundle sizes measured directly).
- Untracked local workspace files (`22` files): inventoried separately in `CLEANUP_INVENTORY.md`.

## 4. Complete Tracked File Matrix (`a07777d` — All 312 Files)

| File | LOC | Status | Notes |
|---|---:|---|---|
| `.gitignore` | 22 | `REVIEWED` | Full line-by-line review by domain auditor |
| `docs/ARCHITECTURE.md` | 59 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/ATTENDANCE_SYNC.md` | 37 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/BACKEND_CLOUDFLARE.md` | 54 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/BACKUP_AND_RECOVERY.md` | 164 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/DEPLOYMENT.md` | 89 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/DESIGN_SYSTEM.md` | 580 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/ELECTIVES_AND_DEPARTMENTS_MODEL.md` | 57 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/IMPLEMENTATION_PLAN.md` | 187 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/KNOWN_ISSUES.md` | 40 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/NOTIFICATIONS_AND_SCHEDULE_AUDIT.md` | 210 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/PERF_A11Y_REPORT.md` | 236 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/PHASE_E_FINAL_REPORT.md` | 10 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/PHASE_E_PREVIEW_DEPLOYMENT.md` | 12 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/PHASE_E_PROFILE_ELECTIVES_QA.md` | 7 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/PHASE_E_PUSH_QA.md` | 7 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/PHASE_E_REGRESSION_RESULTS.md` | 9 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/PHASE_E_REPOSITORY_AUDIT.md` | 21 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/PHASE_E_SCHEDULE_QA.md` | 10 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/PHASE_E_SECURITY_AUDIT.md` | 14 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/PHASE_E_UX_AUDIT.md` | 7 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/PRE_PRODUCTION_REPORT.md` | 88 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/PRODUCTION_READINESS_CHECKLIST.md` | 20 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/PRODUCTION_RELEASE_CHECKLIST.md` | 78 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/PRODUCT_READINESS_REPORT.md` | 38 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/PROJECT_AUDIT.md` | 133 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/PROJECT_READINESS_REPORT.md` | 93 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/PUSH_NOTIFICATIONS.md` | 46 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/PUSH_NOTIFICATION_AUDIT.md` | 57 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/RELEASE_NOTES.md` | 158 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/RELEASE_V3.0.0_CLOUDFLARE.md` | 10 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/RELEASE_V3.0.0_DATABASE.md` | 6 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/RELEASE_V3.0.0_FINAL_REPORT.md` | 12 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/RELEASE_V3.0.0_GITHUB.md` | 9 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/RELEASE_V3.0.0_REPOSITORY_AUDIT.md` | 9 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/RELEASE_V3.0.0_SECURITY.md` | 7 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/RELEASE_V3.0.0_SMOKE_TESTS.md` | 16 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/RELEASE_V3.0.0_VERCEL.md` | 9 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/ROLLBACK.md` | 203 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/SCHEDULE_ENGINE_AUDIT.md` | 72 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/SCHEDULE_INTEGRATION.md` | 47 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/SCHEDULE_REGRESSION_RESULTS.md` | 58 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/SECURITY.md` | 26 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/STAGING_APPROVAL_REPORT.md` | 101 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/STAGING_DEPLOYMENT_PLAN.md` | 47 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/STAGING_DEPLOYMENT_REPORT.md` | 78 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/STAGING_ENVIRONMENT.md` | 31 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/STAGING_ROLLBACK_PLAN.md` | 29 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/STAGING_SMOKE_TEST_CHECKLIST.md` | 40 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/STAGING_SMOKE_TEST_RESULTS.md` | 79 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/TESTING.md` | 36 | `REVIEWED` | Full line-by-line review by domain auditor |
| `docs/migrations/v4.1.1-repair-university-groups.sql` | 44 | `REVIEWED` | Full line-by-line review by domain auditor |
| `docs/releases/v3.5.0.md` | 43 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/releases/v3.5.1.md` | 16 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/releases/v3.5.2.md` | 5 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/releases/v3.6.0.md` | 34 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/releases/v4.0.0.md` | 44 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/releases/v4.1.0.md` | 25 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/releases/v4.1.1.md` | 33 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/releases/v4.2.0.md` | 27 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/releases/v4.2.1.md` | 42 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/releases/v4.3.0.md` | 55 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/releases/v4.3.1.md` | 22 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/releases/v4.3.2.1.md` | 25 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/releases/v4.3.2.md` | 30 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/releases/v4.3.3.md` | 51 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/releases/v4.3.4.1.md` | 23 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/releases/v4.3.4.md` | 23 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/releases/v4.4.0.1.md` | 17 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/releases/v4.4.0.md` | 32 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/releases/v4.4.1.md` | 27 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `docs/releases/v4.4.2.md` | 17 | `AUTOMATED SCAN ONLY` | Documentation/historical report (inventory & staleness scan) |
| `index.html` | 86 | `REVIEWED` | Full line-by-line review by domain auditor |
| `package-lock.json` | 2583 | `AUTOMATED SCAN ONLY` | Generated npm lockfile (scanned via npm audit) |
| `package.json` | 32 | `REVIEWED` | Full line-by-line review by domain auditor |
| `postcss.config.js` | 7 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `public/favicon.ico` | 0 | `EXCLUDED WITH REASON` | Binary media/icon asset (verified presence & precache match) |
| `public/icons/apple-touch-icon.png` | 0 | `EXCLUDED WITH REASON` | Binary media/icon asset (verified presence & precache match) |
| `public/icons/favicon-32x32.png` | 0 | `EXCLUDED WITH REASON` | Binary media/icon asset (verified presence & precache match) |
| `public/icons/favicon.ico` | 0 | `EXCLUDED WITH REASON` | Binary media/icon asset (verified presence & precache match) |
| `public/icons/icon-1024.png` | 0 | `EXCLUDED WITH REASON` | Binary media/icon asset (verified presence & precache match) |
| `public/icons/icon-192.png` | 0 | `EXCLUDED WITH REASON` | Binary media/icon asset (verified presence & precache match) |
| `public/icons/icon-512.png` | 0 | `EXCLUDED WITH REASON` | Binary media/icon asset (verified presence & precache match) |
| `public/icons/icon-maskable-512.png` | 0 | `EXCLUDED WITH REASON` | Binary media/icon asset (verified presence & precache match) |
| `public/manifest.json` | 41 | `REVIEWED` | Full line-by-line review by domain auditor |
| `public/offline.html` | 119 | `REVIEWED` | Full line-by-line review by domain auditor |
| `public/sw.js` | 372 | `REVIEWED` | Full line-by-line review by domain auditor |
| `scripts/publish-release.ts` | 135 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/App.tsx` | 990 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/classrooms/ClassroomsList.tsx` | 388 | `PARTIALLY REVIEWED` | Targeted line-range review + automated scan |
| `src/components/deadlines/DeadlineCard.tsx` | 209 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/deadlines/DeadlineFormModal.tsx` | 313 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/deadlines/DeadlinesView.tsx` | 279 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/directory/AcademicCalendarDirectory.tsx` | 219 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/directory/DirectoryView.tsx` | 145 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/layout/AppShell.tsx` | 171 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/layout/AppSplash.tsx` | 672 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/layout/BottomNav.tsx` | 217 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/layout/OfflineBanner.tsx` | 112 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/layout/RootErrorBoundary.tsx` | 90 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/layout/SidebarNav.tsx` | 311 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/layout/ViewSkeleton.tsx` | 30 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/components/layout/splashInteractionLock.ts` | 37 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/components/motion/MotionPrimitives.tsx` | 490 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/onboarding/FirstLaunchOnboarding.tsx` | 90 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/releases/UpdateHistoryModal.tsx` | 148 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/releases/WhatsNewModal.tsx` | 163 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/schedule/AcademicEventDrawer.tsx` | 164 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/schedule/AcademicExperience.tsx` | 226 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/components/schedule/HistoricalAttendanceSection.tsx` | 103 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/components/schedule/LessonDeadlineTab.tsx` | 228 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/components/schedule/LessonNoteTab.tsx` | 380 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/schedule/LessonNotesDrawer.tsx` | 150 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/schedule/LivePairHero.tsx` | 499 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/schedule/PairCard.tsx` | 297 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/schedule/ScheduleSidebarWidgets.tsx` | 128 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/components/schedule/ScheduleView.tsx` | 896 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/schedule/SessionOverviewCard.tsx` | 213 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/schedule/WeekGrid.tsx` | 736 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/schedule/WeekGridSection.tsx` | 171 | `PARTIALLY REVIEWED` | Targeted line-range review + automated scan |
| `src/components/schedule/WeekStrip.tsx` | 247 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/seasonal/CandyProgressEndpoint.tsx` | 11 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/components/seasonal/ChristmasGarland.tsx` | 349 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/components/seasonal/ChristmasMagicSplash.tsx` | 483 | `PARTIALLY REVIEWED` | Targeted line-range review + automated scan |
| `src/components/seasonal/ChristmasOrnaments.tsx` | 216 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/components/seasonal/CozyWinterScene.tsx` | 90 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/components/seasonal/DesktopWinterFrame.tsx` | 75 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/components/seasonal/SnowCap.tsx` | 57 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/components/seasonal/SnowfallLayer.tsx` | 362 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/components/seasonal/assets/cozy-room.webp` | 0 | `EXCLUDED WITH REASON` | Binary media/icon asset (verified presence & precache match) |
| `src/components/seasonal/assets/cozy-santa.webp` | 0 | `EXCLUDED WITH REASON` | Binary media/icon asset (verified presence & precache match) |
| `src/components/seasonal/desktopWinterFrame.css` | 78 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/components/settings/AppearanceSettingsSection.tsx` | 167 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/components/settings/BackupSection.tsx` | 530 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/settings/NotificationsSettingsSection.tsx` | 454 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/settings/ProfileSettingsSection.tsx` | 634 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/components/settings/SeasonalSettingsSection.tsx` | 353 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/components/settings/SettingsView.tsx` | 429 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/settings/UniversitySelectorCard.tsx` | 763 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/components/stats/AttendanceCalculator.tsx` | 203 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/components/stats/AttendanceRingCard.tsx` | 210 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/components/stats/AttendanceTrends.tsx` | 366 | `PARTIALLY REVIEWED` | Targeted line-range review + automated scan |
| `src/components/stats/StatsView.tsx` | 310 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/stats/SubjectAttendanceList.tsx` | 140 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/components/teachers/TeachersList.tsx` | 324 | `PARTIALLY REVIEWED` | Targeted line-range review + automated scan |
| `src/components/ui/Badge.tsx` | 163 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/components/ui/EditorialOrnaments.tsx` | 440 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/components/ui/EmptyState.tsx` | 85 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/components/ui/GlassCard.tsx` | 86 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/components/ui/ModalDrawer.tsx` | 307 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/ui/PremiumSelect.tsx` | 500 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/ui/SegmentedControl.tsx` | 178 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/components/ui/Toast.tsx` | 244 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/constants/profile.ts` | 42 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/data/academicProgramRegistry.ts` | 108 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/data/classrooms.json` | 16 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/data/lnuAcademicCatalog.ts` | 250 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/data/lnuElectiveCatalog.ts` | 25 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/data/releases.ts` | 515 | `PARTIALLY REVIEWED` | Targeted line-range review + automated scan |
| `src/data/schedule.json` | 308 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/data/teachers.json` | 15 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/diagnostics/ViewportDiagnostics.tsx` | 190 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/diagnostics/diagnosticReport.ts` | 87 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/diagnostics/viewportGate.ts` | 10 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/diagnostics/viewportSnapshot.ts` | 119 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/hooks/scheduleCache.ts` | 304 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/hooks/useAcademicCalendar.ts` | 303 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/hooks/useAttendance.ts` | 262 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/hooks/useBottomSheetSwipe.ts` | 423 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/hooks/useCurrentPair.ts` | 234 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/hooks/useDeadlines.ts` | 207 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/hooks/useKeyboardViewport.ts` | 136 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/hooks/useMediaQuery.ts` | 42 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/hooks/useNotes.ts` | 156 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/hooks/useOnlineStatus.ts` | 178 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/hooks/useRouteScroll.ts` | 24 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/hooks/useScheduleSource.ts` | 738 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/hooks/useScrollCompact.ts` | 240 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/hooks/useSeasonalTheme.ts` | 120 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/hooks/useSettings.ts` | 352 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/hooks/useTheme.ts` | 78 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/hooks/useTodayDate.ts` | 55 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/index.css` | 745 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/integrations/universities/lnu/cp1251.ts` | 117 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/integrations/universities/lnu/htmlStructure.ts` | 126 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/integrations/universities/lnu/lnuAdapter.ts` | 366 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/integrations/universities/lnu/lnuParser.ts` | 378 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/integrations/universities/manual/manualAdapter.ts` | 53 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/integrations/universities/normalizers/scheduleNormalizer.ts` | 252 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/integrations/universities/registry.ts` | 21 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/integrations/universities/types.ts` | 141 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/lib/motion.ts` | 335 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/main.tsx` | 26 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/services/apiClient.ts` | 193 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/services/attendanceSync.ts` | 233 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/services/profileSyncQueue.ts` | 173 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/services/pushClient.ts` | 195 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/themeBootstrap.ts` | 9 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/types/backup.ts` | 44 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/types/index.ts` | 110 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/types/notes.ts` | 51 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/utils/academicCalendar.ts` | 452 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/utils/academicDayCoverage.ts` | 27 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/utils/attendanceMath.ts` | 300 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/utils/attendanceResolution.ts` | 219 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/utils/backup.ts` | 603 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/utils/cn.ts` | 8 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/utils/date.ts` | 183 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/utils/dynamicAmbience.ts` | 470 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/utils/offlineReadiness.ts` | 45 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/utils/parallelGroups.ts` | 495 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/utils/releaseTracking.ts` | 177 | `AUTOMATED SCAN ONLY` | Static regex/security/import scan (no manual line-by-line read) |
| `src/utils/schedule.ts` | 258 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/utils/seasonalTheme.ts` | 163 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/utils/storage.ts` | 96 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/utils/themeDocument.ts` | 78 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/utils/url.ts` | 44 | `REVIEWED` | Full line-by-line review by domain auditor |
| `src/utils/viewportMetrics.ts` | 65 | `REVIEWED` | Full line-by-line review by domain auditor |
| `tailwind.config.js` | 71 | `REVIEWED` | Full line-by-line review by domain auditor |
| `tests/e2e/verify_app.py` | 735 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/e2e/verify_attendance_sync.py` | 325 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/e2e/verify_v410_motion.py` | 124 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/e2e/verify_v411_release.py` | 391 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/e2e/verify_v420_experience.py` | 361 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/e2e/verify_v421_schedule_integrity.py` | 533 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/e2e/verify_v430_experience_communication.py` | 284 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/e2e/verify_v430_launch_animation.py` | 217 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/e2e/verify_v432_offline_recovery.py` | 164 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/e2e/verify_v433_academic_calendar.py` | 297 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/e2e/verify_v434_local.py` | 207 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/fixtures/lnu-fep33s-2026-11-23-live.html` | 296 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/fixtures/lnu-groups.json` | 13 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/fixtures/lnu-ina35s-2026-11-26-live.html` | 412 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/fixtures/lnu-timetable.html` | 69 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/academicProgramRegistry.test.ts` | 55 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/academicSelectionAndDirectory.test.ts` | 423 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/attendanceSyncClient.test.ts` | 80 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/dateSource.test.ts` | 67 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/domain.test.ts` | 541 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/h01EdgeToEdgeViewport.test.ts` | 181 | `PARTIALLY REVIEWED` | Targeted line-range review + automated scan |
| `tests/unit/h01UpdateBannerLifecycle.test.ts` | 55 | `REVIEWED` | Full line-by-line review by domain auditor |
| `tests/unit/hotfixUiStatus.test.ts` | 111 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/lnuParser.test.ts` | 315 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/parallelGroupsAndIntegrity.test.ts` | 534 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/parallelLessonIdentity.test.ts` | 49 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/profileMode.test.ts` | 39 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/profileSettings.test.tsx` | 164 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/profileSyncQueue.test.ts` | 126 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/releaseCommunication.test.ts` | 234 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/scheduleCache.test.ts` | 80 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/scheduleEngineOverhaul.test.ts` | 165 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/stageCAttendanceRecovery.test.ts` | 99 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/v4321SemesterHistory.test.ts` | 219 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/v432StabilityAndOffline.test.ts` | 362 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/v433AcademicCalendar.test.ts` | 165 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/v433HistoricalAttendance.test.ts` | 203 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/v4341AcademicCoverage.test.ts` | 48 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/v4341AcademicEmptyDays.test.tsx` | 203 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/v4341AcademicExperience.test.tsx` | 192 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/v434AcademicExperience.test.ts` | 71 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/v434HistoricalAttendance.test.ts` | 80 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/v434SessionBoundary.test.ts` | 31 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/v4401CurrentPairClock.test.ts` | 207 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/v4401DockHysteresis.test.ts` | 65 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/v4401SeasonalControls.test.ts` | 47 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/v440DesktopSplashLock.test.ts` | 49 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/v440SeasonalEdition.test.tsx` | 214 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/v442WinterPolish.test.ts` | 57 | `REVIEWED` | Full line-by-line review by domain auditor |
| `tests/unit/weekGridMetadata.test.ts` | 112 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/winterDiagnostics.test.ts` | 77 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tests/unit/winterThemeSynchronization.test.ts` | 105 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `tsconfig.json` | 22 | `REVIEWED` | Full line-by-line review by domain auditor |
| `vercel.json` | 65 | `REVIEWED` | Full line-by-line review by domain auditor |
| `vite.config.ts` | 78 | `REVIEWED` | Full line-by-line review by domain auditor |
| `workers/api/.dev.vars.example` | 14 | `REVIEWED` | Full line-by-line review by domain auditor |
| `workers/api/migrations/0001_initial.sql` | 111 | `REVIEWED` | Full line-by-line review by domain auditor |
| `workers/api/migrations/0002_push_notifications.sql` | 51 | `REVIEWED` | Full line-by-line review by domain auditor |
| `workers/api/migrations/0003_attendance_sync.sql` | 16 | `REVIEWED` | Full line-by-line review by domain auditor |
| `workers/api/migrations/0004_attendance_versioning.sql` | 9 | `REVIEWED` | Full line-by-line review by domain auditor |
| `workers/api/migrations/0005_schedule_electives.sql` | 12 | `REVIEWED` | Full line-by-line review by domain auditor |
| `workers/api/migrations/0006_schedule_coverage.sql` | 4 | `REVIEWED` | Full line-by-line review by domain auditor |
| `workers/api/migrations/0007_profile_source_revision.sql` | 14 | `REVIEWED` | Full line-by-line review by domain auditor |
| `workers/api/migrations/0008_academic_catalog_metadata.sql` | 6 | `REVIEWED` | Full line-by-line review by domain auditor |
| `workers/api/migrations/0009_profile_parallel_groups.sql` | 5 | `REVIEWED` | Full line-by-line review by domain auditor |
| `workers/api/migrations/0010_release_communication.sql` | 42 | `REVIEWED` | Full line-by-line review by domain auditor |
| `workers/api/migrations/0011_academic_calendar_session.sql` | 102 | `REVIEWED` | Full line-by-line review by domain auditor |
| `workers/api/package.json` | 18 | `REVIEWED` | Full line-by-line review by domain auditor |
| `workers/api/src/index.ts` | 385 | `REVIEWED` | Full line-by-line review by domain auditor |
| `workers/api/src/push/scheduler.ts` | 1294 | `REVIEWED` | Full line-by-line review by domain auditor |
| `workers/api/src/push/webPush.ts` | 318 | `REVIEWED` | Full line-by-line review by domain auditor |
| `workers/api/src/routes/academic.ts` | 587 | `REVIEWED` | Full line-by-line review by domain auditor |
| `workers/api/src/routes/attendance.ts` | 249 | `REVIEWED` | Full line-by-line review by domain auditor |
| `workers/api/src/routes/authDevices.ts` | 190 | `REVIEWED` | Full line-by-line review by domain auditor |
| `workers/api/src/routes/profile.ts` | 440 | `REVIEWED` | Full line-by-line review by domain auditor |
| `workers/api/src/routes/push.ts` | 588 | `REVIEWED` | Full line-by-line review by domain auditor |
| `workers/api/src/routes/releases.ts` | 614 | `REVIEWED` | Full line-by-line review by domain auditor |
| `workers/api/src/routes/universities.ts` | 1195 | `REVIEWED` | Full line-by-line review by domain auditor |
| `workers/api/src/security.ts` | 231 | `REVIEWED` | Full line-by-line review by domain auditor |
| `workers/api/src/types.ts` | 25 | `REVIEWED` | Full line-by-line review by domain auditor |
| `workers/api/tests/api.test.ts` | 1311 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `workers/api/tests/attendanceSync.test.ts` | 466 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `workers/api/tests/loadSimulation.test.ts` | 178 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `workers/api/tests/localApiMatrix.test.mjs` | 746 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `workers/api/tests/localD1ConstraintsAndCron.test.mjs` | 593 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `workers/api/tests/migrationHotfix.test.py` | 60 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `workers/api/tests/push.test.ts` | 834 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `workers/api/tests/releases.test.ts` | 781 | `REVIEWED` | Full line-by-line review by domain auditor |
| `workers/api/tests/v4321ScheduleHistory.test.ts` | 369 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `workers/api/tests/v432FridayScheduler.test.ts` | 119 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `workers/api/tests/v433AcademicSession.test.ts` | 327 | `AUTOMATED SCAN ONLY` | Test file (executed in test suite + regex/brittleness scan) |
| `workers/api/tsconfig.json` | 17 | `REVIEWED` | Full line-by-line review by domain auditor |
| `workers/api/wrangler.toml` | 41 | `REVIEWED` | Full line-by-line review by domain auditor |
