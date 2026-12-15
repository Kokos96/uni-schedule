# Wave5B.5 final local evidence — 2026-12-13

| Finding | Status | Evidence/remediation |
|---|---|---|
| V5-005 | PARTIALLY_FIXED | Bundletargetmet; finalDlaterbatch warm/cold/offline figures cannot establish causal historicalregressionfix. Fullmotionretained; remainsPARTIAL. |
| V5-014 | VERIFIED_FIXED_LOCAL | 48ac987/e0cb1ec integrated; committedlocks, cleanroot/APIci, fouraudits0, core96+browser96PASS. |
| V5-038 | VERIFIED_FIXED_LOCAL | Fourstablehookresults; refserializedcompletiontransactions outsideReactupdater; pureatomicnavigation; targetedStrictMode/liveprofile tests. |
| V5-049 | VERIFIED_FIXED_LOCAL | Confirmedunusedprop/argument/keyframe,16runtimeexports+associatedtypes/import removed; compatibility/dynamiccallers retained; nofile/dependencydeletions. |
| V5-050 | VERIFIED_FIXED_LOCAL | Version-independentmarkercontract, assertionintegrityreview, behavioraldrivers+updatedTESTING; narrowsecurity/styleguardsretained. |
| V5-060 | VERIFIED_FIXED_LOCAL | App1253→939; pure135LOCbackupplanner+cohesivereleaselifecycle; Appretainscomposition, journal-before-stateordering, recoverypre-mount. |
| V5-064 | VERIFIED_FIXED_LOCAL | 108eligibletrackedtests/scripts/configfiles, missing0afterAPIbenchmarkglobfix; fullstrictcompatibletypecheckincheck:all+CI; Node22.23.5/TS5.9.3. |


FullcurrentOwnerGate: [WAVE5B5_REPORT.md](WAVE5B5_REPORT.md); [independentreview](INDEPENDENT_WAVE5B5_REVIEW.md). Oldercontentbelowhistorical, notcurrentstatus.

---

# Uni Schedule v5.0.0 — Findings Traceability Matrix (Post-Wave 5B.3)

- **Updated:** 2026-12-09
- **Canonical Source:** [`defect-registry.json`](./defect-registry.json)
- **Summary:** `40/64 VERIFIED_FIXED_LOCAL` | `1 FIXED_LOCAL_AWAITING_REVERIFICATION` (`V5-017`) | `23 PARTIALLY_FIXED / OPEN`

| ID | Severity | Canonical Status | Assigned Package | Latest Verification Note |
| :--- | :---: | :---: | :--- | :--- |
| `V5-001` | P1 | **PARTIALLY_FIXED** | Wave 5B.3 | Backend catalog DI & tests pass 100%; historical 4.4.0/4.4.0.1 kept as draft per Section 9 ('do not publish or alter historical release records'). Awa |
| `V5-002` | P2 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | CI workflow (.github/workflows/ci.yml), static-quality-gate, workers/api lockfile & test scripts verified. |
| `V5-003` | P3 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | Unified 4.4.2 across package.json, workers/api/package.json, releaseMeta.ts, backup.ts, and /api/health. |
| `V5-004` | P2 | **PARTIALLY_FIXED** | Wave 5B.4 | .nvmrc (22) & engines added, but tsx is undeclared in devDependencies (invoked via unpinned npx tsx) and engines >=20 contradicts node:sqlite (>=22.13 |
| `V5-005` | P2 | **PARTIALLY_FIXED** | Wave 5B.5 | Entry chunk reduced to 395.56 kB / 115.28 kB gz, but 12 components still import full `motion` directly instead of `m`, bypassing LazyMotion. |
| `V5-006` | P2 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | App.tsx uses type-only backup imports, constants/events.ts, and lazy SettingsView; main.tsx imports only backupRecovery.ts. |
| `V5-007` | P1 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | webPush.ts:275-359 & push.ts:179-186 enforce explicit HTTPS allowlist, redirect:'error', 5s timeout, body cancel. |
| `V5-008` | P1 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | vercel.json:7-30 security headers + hash-pinned script-src (0 unsafe-inline); all 3 built-artifact SHA-256 hashes verified byte-for-byte + 0 Playwrigh |
| `V5-009` | P2 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | security.ts:96-116 defaults to Cache-Control: no-store on private/auth endpoints; public catalog explicitly opts into max-age=300. |
| `V5-010` | P2 | **PARTIALLY_FIXED** | Wave 5B.4 | Constant-time comparison & admin rate limit fixed, but 503 ADMIN_DISABLED config oracle remains at workers/api/src/routes/releases.ts:74-81. |
| `V5-011` | P2 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | url.ts:5-24 normalizeExternalUrl enforced across all 6 dynamic href sites; 0 DOM injection sinks in src/. |
| `V5-012` | P2 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | backup.ts enforces 2 MiB byte cap, depth 12, record caps, reviver secret/proto rejection, isSafeHttpUrl, and secret-free export. |
| `V5-013` | P3 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | backup.ts:583-587 rejects __proto__ eventId values; backupRecovery.ts:217,270-276 restricts snapshot keys to PORTABLE_STORAGE_KEYS. |
| `V5-014` | P2 | **PARTIALLY_FIXED** | Wave 5B.4 | 0 production runtime advisories; 2 root dev (vite@5/esbuild) + 6 backend dev-CLI (wrangler@4) advisories remain. Isolated candidate cff096a reaches 0/ |
| `V5-015` | P3 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | security.ts:59-61 fails closed on empty ALLOWED_ORIGINS with REQUIRE_TOKEN_PEPPER=true; Referrer-Policy: no-referrer; pathname-only diagnostics. |
| `V5-016` | P1 | **VERIFIED_FIXED_LOCAL** | Wave 5B.3 | Dynamic getAllowedHistoryBounds(todayIso) + getKyivIsoDate() in academicCalendar.ts:405-438 & useScheduleSource.ts:508,604-609 resolve 2027+ backfill. |
| `V5-017` | P1 | **FIXED_LOCAL_AWAITING_REVERIFICATION** | Wave 5B.3 | Frontend passes {allowEmptySlice:isConfirmedEmpty} (166274c); reviewer e61900ca caught backend universities.ts:724 returning mergedEmptyFrom instead o |
| `V5-018` | P1 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | lnuParser.ts:281-283,313 + scheduleNormalizer.ts:193,250-252 + schedule.ts:138-143 filter cancelled lessons consistently with backend. |
| `V5-019` | P1 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | scheduler.ts:2-7,247-262,1158-1185 shares parallelGroups logic and filters Friday weekly summary through filterLessonsForPush(). |
| `V5-020` | P1 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | groupCanonicalization.ts:15-87 wired into profile.ts, academic.ts, and scheduler.ts. |
| `V5-021` | P2 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | universities.ts:1039-1050 derives verifiedFacultyId exclusively from validation.verified?.facultyId. |
| `V5-022` | P2 | **VERIFIED_FIXED_LOCAL** | Wave 5B.3 | lnuParser.ts:260-271 preserves leading metadata spans before first p_name/wish_gr_2 while keeping mixed blocks distinct. Verified by 20/20 parser test |
| `V5-023` | P2 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | Kyiv timezone rolling window in lnuAdapter.ts:338-343 & universities.ts:625-626; modulo-1440 midnight wrap in scheduler.ts:74-82. |
| `V5-024` | P2 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | academicCalendar.ts:472-521 applies getEffectiveEventEndDate() consistently across interval & summary helpers. |
| `V5-025` | P1 | **PARTIALLY_FIXED** | Wave 5B.2 | persistScheduleWindowAtomically fixed normal path, but publishMetadataStmt (universities.ts:840-859) lacks last_synced_at<=? guard, empty-window path  |
| `V5-026` | P1 | **PARTIALLY_FIXED** | Wave 5B.2 | Batched queries & VAPID cache fixed, but: (1) real */5 Cron drops deferred tail subscribers at diff=5 (scheduler.ts:74-82); (2) retries (up to 3x fetc |
| `V5-027` | P1 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | All 5 backend fetch() calls enforce AbortSignal.timeout (5000-8000ms) and body cancellation. |
| `V5-028` | P1 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | pruneOperationalTables() (scheduler.ts:913-957) runs daily 03:00-03:04 Kyiv using 0012 TTL indexes while preserving history_backfill:% and user data. |
| `V5-029` | P2 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | Real SQLite EXPLAIN QUERY PLAN confirms index SEARCH on 0011/0012 indexes (minor: partial index could avoid temp B-tree on push_subscriptions). |
| `V5-030` | P2 | **PARTIALLY_FIXED** | Wave 5B.2 | 10-device cap implemented, but university_groups.group_name_norm (0012:26-29) has no backfill and zero writers — making the index dead and forcing fal |
| `V5-031` | P2 | **PARTIALLY_FIXED** | Wave 5B.2 | Clock-skew clamp & release dispatch cap fixed, but push.ts:227-256 ignores meta.changes===0 on conflict race (returning 201 subscribed:true) and push. |
| `V5-032` | P2 | **PARTIALLY_FIXED** | Wave 5B.2 | last_seen_at throttle & structured error logging fixed, but checkAcademicSourcesFreshness (academic.ts:430) is still never wired into Cron or index.ts |
| `V5-033` | P1 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | useSettings.ts:27-36,343-350 buildResetSettings preserves universityProfile, scheduleSourceMode, electives, track, parallelGroups. |
| `V5-034` | P1 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | DeadlinesView.tsx:36,64,79-83 & App.tsx:1082 bind active scheduleSource.schedule. |
| `V5-035` | P1 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | ModalDrawer.tsx:186-225 uses custom swipe ref for 0.01s exit & pointerEvents:'none'. |
| `V5-036` | P1 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | ModalDrawer.tsx & PremiumSelect.tsx coordinate via overlayStack.ts LIFO stack + mobile sheet Tab trap. |
| `V5-037` | P2 | **VERIFIED_FIXED_LOCAL** | Wave 5B.1 | handleClearAll() in src/App.tsx:814 calls academicCalendar.replaceCompletions({}) (clearing state & enqueueing delete tombstones) and BackupSection.ts |
| `V5-038` | P2 | **PARTIALLY_FIXED** | Wave 5B.5 | Touch targets & ARIA fixed, but 4 core hooks still return unmemoized fresh objects every render and App.tsx:544-548 / useAcademicCalendar.ts still per |
| `V5-039` | P1 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | useOnlineStatus.ts:61-74,146-150 evaluates userRequestedUpdate before !hadControllerAtMount. |
| `V5-040` | P1 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | attendanceSync.ts:147-231,305-379 quarantines invalid mutations and chunks valid batches (250 items / 96 KiB). |
| `V5-041` | P1 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | useAttendance.ts:74-88,220,251 merges remoteRecords + remainingQueue against latest inside pure setRecords updater. |
| `V5-042` | P2 | **PARTIALLY_FIXED** | Wave 5B.3 | public/sw.js:154-164 no longer overwrites active SHELL_CACHE HTML on navigation (verified in VM sandbox). CACHE_VERSION intentionally kept at 'v39' pe |
| `V5-043` | P2 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | BackupSection.tsx:202 defers URL.revokeObjectURL by 10_000 ms. |
| `V5-044` | P2 | **VERIFIED_FIXED_LOCAL** | Wave 5B.1 | resolveAttendanceMerge() in src/utils/backupMerge.ts + useAttendance.ts:234 resolves full 8-case conflict & tombstone precedence BEFORE stamping nowIs |
| `V5-045` | P1 | **VERIFIED_FIXED_LOCAL** | Wave 5B.1 | runStartupRecoveryOnce() executes synchronously in src/main.tsx:11 before React mount & gates failed rollback via RecoverySafeMode. Verified by unit t |
| `V5-046` | P1 | **VERIFIED_FIXED_LOCAL** | Wave 5B.1 | isEligibleIphonePwaDevice() in src/utils/viewportCapability.ts excludes iPad/iPadOS MacIntel/>=700px tablets; transient polling bounded to MAX_TRANSIE |
| `V5-047` | P1 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | NotificationsSettingsSection.tsx:38-101,192 & App.tsx:741-747 gate push-restored banner strictly behind writeResult.ok & !isSubscribed. |
| `V5-048` | P2 | **VERIFIED_FIXED_LOCAL** | Wave 5B.1 | True Replace semantics via buildReplacedSettings() / replaceSettings() in src/hooks/useSettings.ts + merge-only seasonal fallback in src/App.tsx:648,7 |
| `V5-049` | P3 | **PARTIALLY_FIXED** | Wave 5B.5 | SessionOverviewCard, useScrollCompact wrapper, duplicate /api/health & Gear icon removed (cn.ts preserved); minor dead code remains (SegmentedControl  |
| `V5-050` | P3 | **PARTIALLY_FIXED** | Wave 5B.5 | docs/TESTING.md updated, but brittle source-regex tests remain (h01UpdateBannerLifecycle.test.ts:51 hardcodes v4.4.2 meta build string). |
| `V5-051` | P3 | **VERIFIED_FIXED_LOCAL** | Wave 5B.3 | All 4 residuals fixed: SW CHECK_OFFLINE_READY checks actual BUILD_PRECACHE_URLS, BackupSection shows importError inside modal, security.ts enforces UT |
| `V5-052` | P1 | **VERIFIED_FIXED_LOCAL** | Wave 5B.1 | Fail-safe startup recovery state machine (NO_RECOVERY_REQUIRED/RECOVERY_SUCCESS/RECOVERY_FAILED) + RecoverySafeMode gate in src/main.tsx blocking <App |
| `V5-053` | P1 | **OPEN** | Wave 5B.4 | Discovered in Wave 5 independent Build/CI & Backend audits. |
| `V5-054` | P2 | **VERIFIED_FIXED_LOCAL** | Wave 5B.3 | shouldDeferReleaseDeepLink() + releasesCatalogHydrated in App.tsx defer cold-start deep links until lazy ./data/releases hydrates; manual What's New l |
| `V5-055` | P2 | **VERIFIED_FIXED_LOCAL** | Wave 5B.1 | Single-flight syncAttendanceWithServer() in src/services/attendanceSync.ts coalesces 2/10/100+ concurrent calls into at most 1 active + 1 sequential f |
| `V5-056` | P2 | **OPEN** | Wave 5B.4 | Discovered in Wave 5 independent Build/CI audit. |
| `V5-057` | P2 | **OPEN** | Wave 5B.4 | Discovered in Wave 5 independent Build/CI audit. |
| `V5-058` | P2 | **OPEN** | Wave 5B.2 | Discovered in Wave 5 independent Backend/D1 audit. |
| `V5-059` | P3 | **VERIFIED_FIXED_LOCAL** | Wave 5B.3 | ChristmasMagicSplash.tsx uses reactive useSyncExternalStore + matchMedia('(min-width: 700px) and (min-aspect-ratio: 3/4)') matching DesktopWinterFrame |
| `V5-060` | P3 | **OPEN** | Wave 5B.5 | Discovered in Wave 5 independent Architecture review. |
| `V5-061` | P3 | **OPEN** | Wave 5B.4 | Discovered in Wave 5 independent Security re-audit. |
| `V5-062` | P3 | **OPEN** | Wave 5B.2 | Discovered in Wave 5 independent Security re-audit. |
| `V5-063` | P3 | **OPEN** | Wave 5B.2 | Corroborated by Security and Backend auditors. |
| `V5-064` | P3 | **OPEN** | Wave 5B.4 | Discovered in Wave 5 independent Build/CI audit. |

## Wave 5B.2 Status Snapshot (2026-12-09)

- **Branch:** `v5/wave5b2-backend-d1-cron`
- **Canonical Counts (`64` Total):** `VERIFIED_FIXED_LOCAL: 47` | `FIXED_LOCAL_AWAITING_REVERIFICATION: 1 (V5-030)` | `PARTIALLY_FIXED: 10` | `OPEN: 6` | `REOPENED: 0`
- **Non-Verified by Severity:** `P0: 0 | P1: 2 | P2: 10 | P3: 5` (Total: `17`)
- **Wave 5B.2 Dispositions:** `V5-017, V5-025, V5-026, V5-031, V5-032, V5-058, V5-062, V5-063` -> `VERIFIED_FIXED_LOCAL` (reviewer `c58ea0a3`); `V5-030` -> `FIXED_LOCAL_AWAITING_REVERIFICATION` (post-review commit `c50fefd`); `V5-037` -> adjusted to `PARTIALLY_FIXED` pending Owner decision on Clear All product contract.
- **Deferred Owner Issues:** `V5-001` (4.4.0/4.4.0.1 drafts), `V5-042` (RC SW cutover), `V5-037` (Clear All contract), `V5-063` (`DEVICE_LIMIT_POLICY.md` cap `10`), **Wave 5C / Notion `U59`** (cross-faculty exams/credits FEKT vs Foreign Languages).

## Wave 5B.4 Status Snapshot (2026-12-10)

- **Branch:** `v5/wave5b4-security-ci-toolchain` (audited implementation SHA: `da8c8534dd1d91e3cea16d636794f5157c283112`)
- **Canonical Counts (`64` Total):** `VERIFIED_FIXED_LOCAL: 54` | `FIXED_LOCAL_AWAITING_REVERIFICATION: 0` | `PARTIALLY_FIXED: 9` | `OPEN: 1` | `REOPENED: 0`
- **Remaining Non-Verified (`10`):** `P0: 0 | P1: 1 | P2: 5 | P3: 4` (`V5-001`, `V5-005`, `V5-014`, `V5-037`, `V5-038`, `V5-042`, `V5-049`, `V5-050`, `V5-060`, `V5-064`).
- **Isolated Toolchain Candidates (NOT integrated):** `v5/toolchain-backend-wrangler` (`9bb532d`, 0/0 advisories), `v5/toolchain-frontend-vite8` (`29a4eee`, 0/0 advisories, Vite 8 Rolldown build `2.00s`, Main JS `389.22 kB` / `106.82 kB` gz).
- **Contingency Hotfix (NOT published):** `hotfix/v4.4.3-academic-2027` @ `b25c37c96575b677b0d26c6544d71150af0c3436`.
- **Deferred Owner Decisions & Wave 5C/U59:** Preserved untouched.
