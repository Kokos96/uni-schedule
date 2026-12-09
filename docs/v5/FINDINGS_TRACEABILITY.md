# Uni Schedule v5.0.0 — Findings Traceability Matrix (Canonical Sync)

- **Updated:** 2026-12-09
- **Canonical Source:** [`defect-registry.json`](./defect-registry.json)
- **Tally:** `64` total (`28 VERIFIED_FIXED_LOCAL` | `22 PARTIALLY_FIXED` | `1 REOPENED` (`V5-044`) | `13 OPEN`)
- **Unresolved:** `36/36` assigned across `Wave 5B.1`–`Wave 5B.5` (`0` duplicates, `0` omissions).

| ID | Severity | Canonical Status | Assigned Package | Latest Evidence / Note |
| :--- | :---: | :---: | :--- | :--- |
| `V5-001` | P1 | **PARTIALLY_FIXED** | Wave 5B.3 | Backend releases.test.ts catalog isolation is fixed, but 4.4.0 & 4.4.0.1 remain publicationStatus:'draft' in src/data/releases.ts:85-101. |
| `V5-002` | P2 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | CI workflow (.github/workflows/ci.yml), static-quality-gate, workers/api lockfile & test scripts verified. |
| `V5-003` | P3 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | Unified 4.4.2 across package.json, workers/api/package.json, releaseMeta.ts, backup.ts, and /api/health. |
| `V5-004` | P2 | **PARTIALLY_FIXED** | Wave 5B.4 | .nvmrc (22) & engines added, but tsx is undeclared in devDependencies (invoked via unpinned npx tsx) and engines >=20 contradicts node:sqlit |
| `V5-005` | P2 | **PARTIALLY_FIXED** | Wave 5B.5 | Entry chunk reduced to 395.56 kB / 115.28 kB gz, but 12 components still import full `motion` directly instead of `m`, bypassing LazyMotion. |
| `V5-006` | P2 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | App.tsx uses type-only backup imports, constants/events.ts, and lazy SettingsView; main.tsx imports only backupRecovery.ts. |
| `V5-007` | P1 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | webPush.ts:275-359 & push.ts:179-186 enforce explicit HTTPS allowlist, redirect:'error', 5s timeout, body cancel. |
| `V5-008` | P1 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | vercel.json:7-30 security headers + hash-pinned script-src (0 unsafe-inline); all 3 built-artifact SHA-256 hashes verified byte-for-byte + 0 |
| `V5-009` | P2 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | security.ts:96-116 defaults to Cache-Control: no-store on private/auth endpoints; public catalog explicitly opts into max-age=300. |
| `V5-010` | P2 | **PARTIALLY_FIXED** | Wave 5B.4 | Constant-time comparison & admin rate limit fixed, but 503 ADMIN_DISABLED config oracle remains at workers/api/src/routes/releases.ts:74-81. |
| `V5-011` | P2 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | url.ts:5-24 normalizeExternalUrl enforced across all 6 dynamic href sites; 0 DOM injection sinks in src/. |
| `V5-012` | P2 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | backup.ts enforces 2 MiB byte cap, depth 12, record caps, reviver secret/proto rejection, isSafeHttpUrl, and secret-free export. |
| `V5-013` | P3 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | backup.ts:583-587 rejects __proto__ eventId values; backupRecovery.ts:217,270-276 restricts snapshot keys to PORTABLE_STORAGE_KEYS. |
| `V5-014` | P2 | **PARTIALLY_FIXED** | Wave 5B.4 | 0 production runtime advisories; 2 root dev (vite@5/esbuild) + 6 backend dev-CLI (wrangler@4) advisories remain. Isolated candidate cff096a  |
| `V5-015` | P3 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | security.ts:59-61 fails closed on empty ALLOWED_ORIGINS with REQUIRE_TOKEN_PEPPER=true; Referrer-Policy: no-referrer; pathname-only diagnost |
| `V5-016` | P1 | **PARTIALLY_FIXED** | Wave 5B.3 | Backend & getAllowedHistoryBounds handle 2027, but frontend useScheduleSource.ts:600-607 still passes CURRENT_ACADEMIC_SEMESTER (endDate:'20 |
| `V5-017` | P1 | **PARTIALLY_FIXED** | Wave 5B.3 | Backend caches empty windows, but frontend useScheduleSource.ts:410 calls writeCachedSchedule(received) without {allowEmptySlice:true}, so s |
| `V5-018` | P1 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | lnuParser.ts:281-283,313 + scheduleNormalizer.ts:193,250-252 + schedule.ts:138-143 filter cancelled lessons consistently with backend. |
| `V5-019` | P1 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | scheduler.ts:2-7,247-262,1158-1185 shares parallelGroups logic and filters Friday weekly summary through filterLessonsForPush(). |
| `V5-020` | P1 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | groupCanonicalization.ts:15-87 wired into profile.ts, academic.ts, and scheduler.ts. |
| `V5-021` | P2 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | universities.ts:1039-1050 derives verifiedFacultyId exclusively from validation.verified?.facultyId. |
| `V5-022` | P2 | **PARTIALLY_FIXED** | Wave 5B.3 | 4 of 5 parser sub-issues fixed, but lnuParser.ts:258-262 still drops metadata spans preceding p_name/wish_gr_2 and splits mixed p_name+wish_ |
| `V5-023` | P2 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | Kyiv timezone rolling window in lnuAdapter.ts:338-343 & universities.ts:625-626; modulo-1440 midnight wrap in scheduler.ts:74-82. |
| `V5-024` | P2 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | academicCalendar.ts:472-521 applies getEffectiveEventEndDate() consistently across interval & summary helpers. |
| `V5-025` | P1 | **PARTIALLY_FIXED** | Wave 5B.2 | persistScheduleWindowAtomically fixed normal path, but publishMetadataStmt (universities.ts:840-859) lacks last_synced_at<=? guard, empty-wi |
| `V5-026` | P1 | **PARTIALLY_FIXED** | Wave 5B.2 | Batched queries & VAPID cache fixed, but: (1) real */5 Cron drops deferred tail subscribers at diff=5 (scheduler.ts:74-82); (2) retries (up  |
| `V5-027` | P1 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | All 5 backend fetch() calls enforce AbortSignal.timeout (5000-8000ms) and body cancellation. |
| `V5-028` | P1 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | pruneOperationalTables() (scheduler.ts:913-957) runs daily 03:00-03:04 Kyiv using 0012 TTL indexes while preserving history_backfill:% and u |
| `V5-029` | P2 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | Real SQLite EXPLAIN QUERY PLAN confirms index SEARCH on 0011/0012 indexes (minor: partial index could avoid temp B-tree on push_subscription |
| `V5-030` | P2 | **PARTIALLY_FIXED** | Wave 5B.2 | 10-device cap implemented, but university_groups.group_name_norm (0012:26-29) has no backfill and zero writers — making the index dead and f |
| `V5-031` | P2 | **PARTIALLY_FIXED** | Wave 5B.2 | Clock-skew clamp & release dispatch cap fixed, but push.ts:227-256 ignores meta.changes===0 on conflict race (returning 201 subscribed:true) |
| `V5-032` | P2 | **PARTIALLY_FIXED** | Wave 5B.2 | last_seen_at throttle & structured error logging fixed, but checkAcademicSourcesFreshness (academic.ts:430) is still never wired into Cron o |
| `V5-033` | P1 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | useSettings.ts:27-36,343-350 buildResetSettings preserves universityProfile, scheduleSourceMode, electives, track, parallelGroups. |
| `V5-034` | P1 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | DeadlinesView.tsx:36,64,79-83 & App.tsx:1082 bind active scheduleSource.schedule. |
| `V5-035` | P1 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | ModalDrawer.tsx:186-225 uses custom swipe ref for 0.01s exit & pointerEvents:'none'. |
| `V5-036` | P1 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | ModalDrawer.tsx & PremiumSelect.tsx coordinate via overlayStack.ts LIFO stack + mobile sheet Tab trap. |
| `V5-037` | P2 | **PARTIALLY_FIXED** | Wave 5B.1 | Attendance Clear All enqueues tombstones, but App.tsx:812-822 only removes localStorage key for academic completions instead of calling acad |
| `V5-038` | P2 | **PARTIALLY_FIXED** | Wave 5B.5 | Touch targets & ARIA fixed, but 4 core hooks still return unmemoized fresh objects every render and App.tsx:544-548 / useAcademicCalendar.ts |
| `V5-039` | P1 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | useOnlineStatus.ts:61-74,146-150 evaluates userRequestedUpdate before !hadControllerAtMount. |
| `V5-040` | P1 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | attendanceSync.ts:147-231,305-379 quarantines invalid mutations and chunks valid batches (250 items / 96 KiB). |
| `V5-041` | P1 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | useAttendance.ts:74-88,220,251 merges remoteRecords + remainingQueue against latest inside pure setRecords updater. |
| `V5-042` | P2 | **PARTIALLY_FIXED** | Wave 5B.3 | Manifest/icons moved to SHELL_CACHE, but CACHE_VERSION remains v39 and handleNavigation (sw.js:139-156) still overwrites active SHELL_CACHE  |
| `V5-043` | P2 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | BackupSection.tsx:202 defers URL.revokeObjectURL by 10_000 ms. |
| `V5-044` | P2 | **REOPENED** | Wave 5B.1 | Live Merge STILL overwrites dated local attendance with undated v1 records: App.tsx:760 -> useAttendance.ts:232-239 stamps updatedAt: r.upda |
| `V5-045` | P1 | **PARTIALLY_FIXED** | Wave 5B.1 | Synchronous happy-path recovery before createRoot() is fixed, but failed rollback (restored.ok===false) silently boots app on partially wipe |
| `V5-046` | P1 | **PARTIALLY_FIXED** | Wave 5B.1 | Rapid-tap self-unmount fixed, but iPad is still matched via isIosDevice() and setTimeout(recordSample, 600) polls indefinitely while hidden/ |
| `V5-047` | P1 | **VERIFIED_FIXED_LOCAL** | VERIFIED_FIXED_LOCAL (Wave 5) | NotificationsSettingsSection.tsx:38-101,192 & App.tsx:741-747 gate push-restored banner strictly behind writeResult.ok & !isSubscribed. |
| `V5-048` | P2 | **PARTIALLY_FIXED** | Wave 5B.1 | Quota-safe rollback & seenReleaseIds sync fixed, but Replace mode still leaks old optional settings via App.tsx:764 -> useSettings.ts:327-33 |
| `V5-049` | P3 | **PARTIALLY_FIXED** | Wave 5B.5 | SessionOverviewCard, useScrollCompact wrapper, duplicate /api/health & Gear icon removed (cn.ts preserved); minor dead code remains (Segment |
| `V5-050` | P3 | **PARTIALLY_FIXED** | Wave 5B.5 | docs/TESTING.md updated, but brittle source-regex tests remain (h01UpdateBannerLifecycle.test.ts:51 hardcodes v4.4.2 meta build string). |
| `V5-051` | P3 | **PARTIALLY_FIXED** | Wave 5B.3 | offline.html, Share MIME, and y->у homoglyph fixed; minor residuals remain (sw.js:86-90 CHECK_OFFLINE_READY count, BackupSection importError |
| `V5-052` | P1 | **OPEN** | Wave 5B.1 | Discovered in Wave 5 independent PWA/Safe Migration re-audit. |
| `V5-053` | P1 | **OPEN** | Wave 5B.4 | Discovered in Wave 5 independent Build/CI & Backend audits. |
| `V5-054` | P2 | **OPEN** | Wave 5B.3 | Discovered in Wave 5 independent Frontend re-audit. |
| `V5-055` | P2 | **OPEN** | Wave 5B.1 | Corroborated independently by both Frontend and PWA/Sync auditors. |
| `V5-056` | P2 | **OPEN** | Wave 5B.4 | Discovered in Wave 5 independent Build/CI audit. |
| `V5-057` | P2 | **OPEN** | Wave 5B.4 | Discovered in Wave 5 independent Build/CI audit. |
| `V5-058` | P2 | **OPEN** | Wave 5B.2 | Discovered in Wave 5 independent Backend/D1 audit. |
| `V5-059` | P3 | **OPEN** | Wave 5B.3 | Discovered in Wave 5 independent Frontend re-audit. |
| `V5-060` | P3 | **OPEN** | Wave 5B.5 | Discovered in Wave 5 independent Architecture review. |
| `V5-061` | P3 | **OPEN** | Wave 5B.4 | Discovered in Wave 5 independent Security re-audit. |
| `V5-062` | P3 | **OPEN** | Wave 5B.2 | Discovered in Wave 5 independent Security re-audit. |
| `V5-063` | P3 | **OPEN** | Wave 5B.2 | Corroborated by Security and Backend auditors. |
| `V5-064` | P3 | **OPEN** | Wave 5B.4 | Discovered in Wave 5 independent Build/CI audit. |
