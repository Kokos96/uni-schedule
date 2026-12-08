# Uni Schedule v5.0.0 — Findings Traceability Matrix (Post-Wave 4)

- **Updated:** 2026-12-08
- **Status Tally:** `50/51 FIXED_LOCAL`, `1/51 PARTIALLY_FIXED` (`V5-014`), `0 OPEN`

| ID | Severity | Status | Verification / Closure Note |
| :--- | :---: | :---: | :--- |
| `V5-001` | P1 | **FIXED_LOCAL** | Inject optional catalog override into resolveMergedReleases/handlers for isolated test fixtures; test GET /api/releases/:version 404->200->4 |
| `V5-002` | P2 | **FIXED_LOCAL** | Add GitHub Actions CI workflow (Node 22, frontend typecheck/lint/test:unit/build, workers/api typecheck/tests, npm audit) and add lint + tes |
| `V5-003` | P3 | **FIXED_LOCAL** | Wave 4 (b8d6932): Unified BACKUP_APP_VERSION = INSTALLED_APP_VERSION (src/utils/backup.ts), workers/api/package.json version = 4.4.2, and GE |
| `V5-004` | P2 | **FIXED_LOCAL** | Add `.nvmrc` (22), `engines.node: >=20.0.0` in both package.json files, declare pinned `tsx` in devDependencies, and polyfill CustomEvent in |
| `V5-005` | P2 | **FIXED_LOCAL** | Wave 4 (8c82efe): Split startup bundle from 578.07 kB raw (171.36 kB gz) to 395.56 kB raw (115.28 kB gz) (-31.6% raw / -32.7% gz, <400 kB ra |
| `V5-006` | P2 | **FIXED_LOCAL** | Wave 4 (8c82efe): Eliminated eager startup coupling to SettingsView/backup.ts/NotificationsSettingsSection by extracting src/constants/event |
| `V5-007` | P1 | **FIXED_LOCAL** | Enforce strict suffix/host allowlist of standard Web Push endpoints (FCM, Mozilla, Apple, WNS) in both push.ts and webPush.ts; add `redirect |
| `V5-008` | P1 | **FIXED_LOCAL** | Wave 1B + Wave 4 (c9882ae): Removed 'unsafe-inline' from vercel.json Content-Security-Policy script-src via deterministic SHA-256 hashes of  |
| `V5-009` | P2 | **FIXED_LOCAL** | Default `Cache-Control: no-store` in jsonResponse() and explicitly opt in to `public, max-age=...` only on public catalog routes. |
| `V5-010` | P2 | **FIXED_LOCAL** | Hash both tokens with SHA-256 and compare via `crypto.subtle.timingSafeEqual`; add strict `/api/admin/*` rate limit (e.g., 5 req / 15 min pe |
| `V5-011` | P2 | **FIXED_LOCAL** | Sanitize all external hrefs via normalizeExternalUrl() and validate `https:` protocol on backend. |
| `V5-012` | P2 | **FIXED_LOCAL** | Ship hardened Backup v3 parser/validator after resolving Safe Migration residual findings (V5-032..V5-036). |
| `V5-013` | P3 | **FIXED_LOCAL** | Reject PROTOTYPE_POLLUTION_KEYS in eventId; filter recovery snapshot strictly to PORTABLE_STORAGE_KEYS with string|null values; add brief pr |
| `V5-014` | P2 | **PARTIALLY_FIXED** | Wave 1B + Wave 4: Confirmed 0 production runtime npm audit advisories. Remaining 2 root dev advisories (vite@5/esbuild) and 6 workers/api de |
| `V5-015` | P3 | **FIXED_LOCAL** | Fail closed on empty ALLOWED_ORIGINS in production; emit pathname-only (`/sw.js`) for controllerScript; add `Referrer-Policy: no-referrer` t |
| `V5-016` | P1 | **FIXED_LOCAL** | Add `2027-spring` and dynamic `resolveAcademicSemester(isoDate)` shared across frontend and Worker; clamp history backfill upper bound to se |
| `V5-017` | P1 | **FIXED_LOCAL** | When confirmed valid empty LNU page has valid coveredFrom/coveredTo, update last_synced_at & covered_to, delete stale rows inside [coveredFr |
| `V5-018` | P1 | **FIXED_LOCAL** | Propagate `status?: ScheduleLessonStatus` into `Lesson`, exclude cancelled lessons from live countdown/attendance prompts, and render cancel |
| `V5-019` | P1 | **FIXED_LOCAL** | SELECT group_label, lesson_type, pair_number in both daily and Friday queries; include lesson_type in slotKey; run filterLessonsForPush on w |
| `V5-020` | P1 | **FIXED_LOCAL** | Create shared `resolveCanonicalGroupKey` helper used in profile.ts, academic.ts, and universities.ts; normalize existing student_profiles ro |
| `V5-021` | P2 | **FIXED_LOCAL** | Set `const verifiedFacultyId = validation.verified?.facultyId ?? null;` at universities.ts:969. |
| `V5-022` | P2 | **FIXED_LOCAL** | Treat `<` as text unless followed by `[a-zA-Z/!?]`; split on standalone `wish_gr_2`; widen subgroup regex and time regex (`\d{1,2}:\d{2}`). |
| `V5-023` | P2 | **FIXED_LOCAL** | Use Europe/Kyiv local date for LNU rolling windows; cap configurable digest times to <=23:55 or handle midnight wrap in scheduler.ts. |
| `V5-024` | P2 | **FIXED_LOCAL** | Use effectiveEnd in both functions and add unit test coverage. |
| `V5-025` | P1 | **FIXED_LOCAL** | Add deterministic composite key / UNIQUE(group_id, lesson_id, lesson_date) with UPSERT, per-write generation UUID, and isolate-level in-flig |
| `V5-026` | P1 | **FIXED_LOCAL** | Cache VAPID CryptoKey + per-origin JWT per tick; batch attendance/profile queries via `IN (...)`; cancel `res.body`; enforce subrequest budg |
| `V5-027` | P1 | **FIXED_LOCAL** | Pass `AbortSignal.timeout(8000)` for LNU fetches and `AbortSignal.timeout(5000)` for Web Push and academic HEAD checks. |
| `V5-028` | P1 | **FIXED_LOCAL** | Add daily retention cleanup in Cron (preserving `history_backfill:%` markers in schedule_sync_logs) + indexes on reset_at and sent_at. |
| `V5-029` | P2 | **FIXED_LOCAL** | Add migration `0012_indexes_and_hygiene.sql` with composite indexes and add `AND scope_type = 'group'` to scheduler.ts:1001. |
| `V5-030` | P2 | **FIXED_LOCAL** | Add indexed `group_name_norm` column, push SQL filters & Cache-Control: public, max-age=300 on catalog routes, and cap active devices/user ( |
| `V5-031` | P2 | **FIXED_LOCAL** | Reuse clampClientTimestamp in academic.ts; add atomic `WHERE push_subscriptions.user_id = excluded.user_id`; use SQL COALESCE on partial pre |
| `V5-032` | P2 | **FIXED_LOCAL** | Throttle last_seen_at updates to once per 15 min via `WHERE last_seen_at < ?`; log sanitized error name/message/route with console.error; de |
| `V5-033` | P1 | **FIXED_LOCAL** | Preserve scheduleSourceMode, universityProfile, selectedElectives, selectedTrack, and selectedParallelGroups inside resetSettings() to match |
| `V5-034` | P1 | **FIXED_LOCAL** | Pass active `scheduleSource.schedule` (and dated lessons) from App.tsx into DeadlinesView. |
| `V5-035` | P1 | **FIXED_LOCAL** | Use AnimatePresence `custom` with functional `exit` variant + `pointer-events-none` on exiting overlay. |
| `V5-036` | P1 | **FIXED_LOCAL** | Introduce a lightweight shared overlay stack (only top-most overlay handles Escape/scroll-lock) and add focus trap to mobile PremiumSelect. |
| `V5-037` | P2 | **FIXED_LOCAL** | Clear academicCompletions in handleClearAll and either reset local sync keys/token (for local-only device wipe) or enqueue tombstones via re |
| `V5-038` | P2 | **FIXED_LOCAL** | Fix SidebarNav mode branches; guard Arrow keys on modal/radiogroup; memoize hook return objects; move side effects out of setState updaters; |
| `V5-039` | P1 | **FIXED_LOCAL** | Check `if (userRequestedUpdateRef.current)` before `!hadControllerAtMount` and add a 2.5s fallback reload timer if controllerchange stalls. |
| `V5-040` | P1 | **FIXED_LOCAL** | Chunk sync requests to <=250 mutations (<96 KiB) advancing queue per chunk; align backup lessonId limit to 128 chars; quarantine permanently |
| `V5-041` | P1 | **FIXED_LOCAL** | Merge remote records inside functional `setRecords(latest => mergeAttendanceWithRemote(latest, remote, remainingQueue))` and serialize sync  |
| `V5-042` | P2 | **FIXED_LOCAL** | Align /manifest.json & /icons/* cache bucket in sw.js and serve precached index.html atomically per SW revision (increment SW revision). |
| `V5-043` | P2 | **FIXED_LOCAL** | Defer `URL.revokeObjectURL(url)` with `setTimeout(..., 10000)`. |
| `V5-044` | P2 | **FIXED_LOCAL** | Return `false` when `!Number.isNaN(currentTime) && Number.isNaN(incomingTime)`. |
| `V5-045` | P1 | **FIXED_LOCAL** | Invoke `recoverInterruptedImportIfNeeded()` synchronously in `src/main.tsx` before `renderApp()` and pass recovery result via in-memory flag |
| `V5-046` | P1 | **FIXED_LOCAL** | Only sample focus when isTextInputFocused() changes; schedule +600ms recheck timer on transient samples; compare against most recent sample  |
| `V5-047` | P1 | **FIXED_LOCAL** | Track `isCheckingSubscription` state and gate backup-specific copy behind an explicit flag set only on backup import. |
| `V5-048` | P2 | **FIXED_LOCAL** | Remove grown touched keys before restoring prevValues; construct clean settings object in replace mode; call setSeenReleaseIds(nextSeen). |
| `V5-049` | P3 | **FIXED_LOCAL** | Wave 4 (b8d6932, e51187f): Evidence-backed dead-code cleanup removed confirmed unused SessionOverviewCard.tsx (0 callers), unused useScrollC |
| `V5-050` | P3 | **FIXED_LOCAL** | Wave 4 (b8d6932): Rewrote docs/TESTING.md for Node 22 + npm run check:all single-command verification, removing outdated Node 20/manual work |
| `V5-051` | P3 | **FIXED_LOCAL** | Wave 4 (b8d6932): Removed hardcoded group ФЕП-33с from public/offline.html, normalized BackupSection Web Share MIME to clean 'application/js |
