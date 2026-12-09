# Uni Schedule v5.0.0 — Defect Registry (Post-Wave 5B.3)

- **Updated:** 2026-12-09
- **Active Branch:** `v5/wave5b3-academic-parser-pwa`
- **Total Findings:** **`64`** (`51` original + `13` Wave 5 new)
- **`VERIFIED_FIXED_LOCAL`:** **`40`** (`28` Wave 5 + `7` Wave 5B.1 + `5` Wave 5B.3)
- **`FIXED_LOCAL_AWAITING_REVERIFICATION`:** **`1`** (`V5-017` — backend empty-slice fix `31940e3` applied post-review)
- **Unresolved Total (Non-Verified):** **`24`** (`PARTIALLY_FIXED`: `14`, `FIXED_LOCAL_AWAITING_REVERIFICATION`: `1`, `OPEN`: `9`)
- **Remaining Non-Verified by Severity:** **`P0: 0 | P1: 5 | P2: 12 | P3: 7`**
- **Deferred Owner Issue:** **Wave 5C / Notion `U59`** (cross-faculty exams/credits diagnostics — deferred until after Wave 5B.1–5B.6).

| ID | Severity | Domain | Canonical Status | Title |
| :--- | :---: | :--- | :---: | :--- |
| `V5-001` | P1 | Backend / QA | **PARTIALLY_FIXED** | Backend releases.test.ts fails due to unisolated production RELEASES_CATALOG + 4.4.0/4.4.0.1 left as draft |
| `V5-002` | P2 | CI/CD / Governance | **VERIFIED_FIXED_LOCAL** | Missing GitHub Actions CI workflows, root lint script, and workers/api test script |
| `V5-003` | P3 | Governance / Observability | **VERIFIED_FIXED_LOCAL** | Frontend/backend package version drift (4.4.2 vs 4.4.0.1) and hardcoded /api/health version |
| `V5-004` | P2 | Toolchain / Reproducibility | **PARTIALLY_FIXED** | Node.js toolchain inconsistency (WSL v18.19.1 vs nvm v22.23.5, no engines/.nvmrc) & undeclared tsx devDependency |
| `V5-005` | P2 | Performance / Frontend | **PARTIALLY_FIXED** | Main frontend bundle bloat (527.65 kB on prod) & LazyMotion bypass across 12 components |
| `V5-006` | P2 | Performance / Safe Migration | **VERIFIED_FIXED_LOCAL** | Safe Migration candidate adds +42.46 kB to eager entry chunk via static App.tsx imports |
| `V5-007` | P1 | Cybersecurity / Backend | **VERIFIED_FIXED_LOCAL** | Blind SSRF, VAPID JWT exposure & cron starvation via denylist-only Web Push endpoint validation and unbounded fetch |
| `V5-008` | P1 | Cybersecurity / Infrastructure | **VERIFIED_FIXED_LOCAL** | Missing HTTP security headers (CSP, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy) on Vercel frontend |
| `V5-009` | P2 | Cybersecurity / Backend | **VERIFIED_FIXED_LOCAL** | Missing Cache-Control: no-store on token-issuing and authenticated private Worker API endpoints |
| `V5-010` | P2 | Cybersecurity / Backend | **PARTIALLY_FIXED** | Admin auth uses non-native JS comparison with length leak, 503 config oracle, and no dedicated admin rate-limit |
| `V5-011` | P2 | Cybersecurity / Frontend | **VERIFIED_FIXED_LOCAL** | Unvalidated external URLs rendered directly in <a href> across 5 components |
| `V5-012` | P2 | Cybersecurity / Backup | **VERIFIED_FIXED_LOCAL** | Production v4.4.2 backup import lacks URL validation, prototype-pollution guard, secret exclusion & size/depth caps |
| `V5-013` | P3 | Cybersecurity / Safe Migration | **VERIFIED_FIXED_LOCAL** | Backup v3 minor hardening gaps: eventId value-level prototype key injection & unfiltered recovery journal keys |
| `V5-014` | P2 | Supply Chain / Dependencies | **PARTIALLY_FIXED** | Missing workers/api/package-lock.json & 4 dev-dependency npm audit advisories in root lockfile |
| `V5-015` | P3 | Cybersecurity / Privacy | **VERIFIED_FIXED_LOCAL** | Permissive localhost CORS fallback, workers_dev=true, and diagnostics 'no URLs' claim includes controllerScript origin |
| `V5-016` | P1 | Academic Integrity | **VERIFIED_FIXED_LOCAL** | DATE BOMB (2027-01-01): Hardcoded single-semester bounds (2026-09-01..2026-12-31) break history backfill & builtin mode |
| `V5-017` | P1 | Academic Integrity / Caching | **FIXED_LOCAL_AWAITING_REVERIFICATION** | Empty active window during Winter Session/Vacation causes D1 cache-miss stampede & infinite frontend refresh loop |
| `V5-018` | P1 | Academic Integrity | **VERIFIED_FIXED_LOCAL** | Cancelled LNU lessons are suppressed in backend Push but silently rendered as active classes on frontend |
| `V5-019` | P1 | Academic Integrity / Push | **VERIFIED_FIXED_LOCAL** | Frontend/Backend parity drift in parallel-subgroup & Friday weekly summary filtering |
| `V5-020` | P1 | Academic Integrity | **VERIFIED_FIXED_LOCAL** | Missing homoglyph canonicalization in PUT /api/profile, GET /api/academic/calendar & Push Cron |
| `V5-021` | P2 | Academic Integrity / Security | **VERIFIED_FIXED_LOCAL** | Untrusted facultyId in handleGetScheduleHistory can poison shared university_groups.faculty_id in D1 |
| `V5-022` | P2 | Parsers / Academic Integrity | **VERIFIED_FIXED_LOCAL** | LNU HTML parser silently corrupts/drops lessons on literal '<', leading spans, mixed wish_gr_2, 'Підгрупа 1', and '8:30' |
| `V5-023` | P2 | Academic Integrity / Timezone | **VERIFIED_FIXED_LOCAL** | UTC vs Europe/Kyiv midnight rollover drift in Worker schedule window & unreachable 23:56-23:59 Push times |
| `V5-024` | P2 | Academic Integrity | **VERIFIED_FIXED_LOCAL** | Multi-day academic session events (endDate) truncated to start date in session interval & summary calculations |
| `V5-025` | P1 | Backend / Database | **PARTIALLY_FIXED** | Concurrent GET /api/schedule refreshes can wipe or 2x duplicate schedule_entries in D1 |
| `V5-026` | P1 | Backend / Cron / Scalability | **PARTIALLY_FIXED** | Cron runNotificationCron exceeds Worker subrequest limits, loses pushes permanently on failure, and runs N+1 D1 queries |
| `V5-027` | P1 | Backend / Reliability | **VERIFIED_FIXED_LOCAL** | Zero AbortSignal.timeout() on all 5 server-side fetch() calls (LNU CGI, Web Push, Academic Monitor) |
| `V5-028` | P1 | Database / Cost / Security | **VERIFIED_FIXED_LOCAL** | Unbounded D1 table growth with zero TTL/retention cleanup across 4 tables (live prod DB already 7.45 MB) |
| `V5-029` | P2 | Database / Performance | **VERIFIED_FIXED_LOCAL** | Missing D1 indexes causing full/user-wide scans in attendance sync, academic Cron, and push Cron |
| `V5-030` | P2 | Database / Abuse Resistance | **PARTIALLY_FIXED** | Full-table scan of university_groups (up to 5,000 rows) on group search & unknown group lookups + no per-user device cap |
| `V5-031` | P2 | Backend / Concurrency | **PARTIALLY_FIXED** | Backend sync/concurrency gaps: academic completions lack clock-skew clamp; push subscription & prefs TOCTOU races; release cutoff freeze & dispatch batch overflow |
| `V5-032` | P2 | Backend / Observability / Cost | **PARTIALLY_FIXED** | Every authenticated GET triggers 2 synchronous D1 writes; silent catch{} hides 500s/Cron errors; unwired academic freshness monitor |
| `V5-033` | P1 | Frontend / UX Bug | **VERIFIED_FIXED_LOCAL** | Settings Reset modal promises to keep selected group, but destroys universityProfile and forces builtin ФЕП-33с |
| `V5-034` | P1 | Frontend / Functional Bug | **VERIFIED_FIXED_LOCAL** | DeadlinesView hardcodes static ФЕП-33с scheduleData instead of active group schedule |
| `V5-035` | P1 | Frontend / UX / Gestures | **VERIFIED_FIXED_LOCAL** | W01-B swipe-to-dismiss wasDismissedBySwipeRef exit optimization is dead under AnimatePresence (~400ms phantom exit & touch block) |
| `V5-036` | P1 | Frontend / Accessibility | **VERIFIED_FIXED_LOCAL** | Nested Escape closes outer ModalDrawer instead of inner PremiumSelect + missing focus trap in mobile PremiumSelect |
| `V5-037` | P2 | Frontend / Data Integrity / Sync | **VERIFIED_FIXED_LOCAL** | 'Clear All Data on Device' omits academicCompletions and fails to clear/tombstone attendance sync (data resurrects) |
| `V5-038` | P2 | Frontend / UX / Architecture | **PARTIALLY_FIXED** | Frontend UX/a11y/arch P2 issues: SidebarNav hardcoded ФЕП-33с badge, ArrowKey leak behind modals, unmemoized hook returns, impure state updaters, <44px touch targets |
| `V5-039` | P1 | PWA / Service Worker | **VERIFIED_FIXED_LOCAL** | Update Banner deadlock on first-visit sessions (hadControllerAtMount blocks user-confirmed reload) |
| `V5-040` | P1 | Sync / Offline / Backup | **VERIFIED_FIXED_LOCAL** | Unchunked attendance sync permanently poisons queue when >500 mutations or lessonId >128 chars |
| `V5-041` | P1 | Sync / Data Integrity | **VERIFIED_FIXED_LOCAL** | Stale recordsRef.current passed synchronously to syncAttendanceWithServer can wipe newly toggled/imported attendance |
| `V5-042` | P2 | PWA / Offline | **PARTIALLY_FIXED** | SW cache bucket mismatch (/manifest.json & /icons/* precached in SHELL_CACHE, fetched from ASSET_CACHE) & network-first HTML split-brain |
| `V5-043` | P2 | PWA / iOS / Backup | **VERIFIED_FIXED_LOCAL** | Synchronous URL.revokeObjectURL() right after link.click() breaks JSON download on iOS Safari / WebKit |
| `V5-044` | P2 | Backup / Data Integrity | **VERIFIED_FIXED_LOCAL** | Legacy v1 undated backup records overwrite newer dated local attendance records during Merge |
| `V5-045` | P1 | Safe Migration / Data Integrity | **VERIFIED_FIXED_LOCAL** | Safe Migration crash recovery runs AFTER React hydration without rehydrating state — corrupted state overwrites recovered localStorage |
| `V5-046` | P1 | Safe Migration / iOS UX | **VERIFIED_FIXED_LOCAL** | ViewportMigrationCard self-unmounts on tap/focus and never recovers due to spanMs < 500ms without follow-up timer |
| `V5-047` | P1 | Safe Migration / UX | **VERIFIED_FIXED_LOCAL** | False-positive 'Restored from Backup' push banner flashes on every Settings visit & misattributes expired subscriptions |
| `V5-048` | P2 | Safe Migration / Data Integrity | **VERIFIED_FIXED_LOCAL** | Safe Migration P2 edge cases: QuotaExceeded rollback in-place failure, Replace leaks old optional settings, stale seenReleaseIds React state |
| `V5-049` | P3 | Architecture / Cleanup | **PARTIALLY_FIXED** | Dead code & unused dependencies: clsx, tailwind-merge, cn.ts, SessionOverviewCard.tsx, useScrollCompact, duplicate /api/health, unused props/CSS |
| `V5-050` | P3 | QA / Testing | **PARTIALLY_FIXED** | Brittle source-regex unit tests (8 files) & untested hooks/services + outdated docs/TESTING.md |
| `V5-051` | P3 | PWA / Backend / Domain | **VERIFIED_FIXED_LOCAL** | Minor PWA/API/domain hygiene: CHECK_OFFLINE_READY asset count, offline.html 'ФЕП-33с', BackupSection error hidden behind modal + Share MIME charset, minor Worker/attendance edges |
| `V5-052` | P1 | Safe Migration / Data Integrity | **VERIFIED_FIXED_LOCAL** | Failed startup crash-recovery rollback boots app on partially wiped localStorage, allows sync/writes, and drops recovery errors |
| `V5-053` | P1 | CI / Supply Chain | **OPEN** | Unpinned, undeclared `tsx` invoked via `npx tsx --test` in package scripts and GitHub Actions CI |
| `V5-054` | P2 | Frontend / UX | **VERIFIED_FIXED_LOCAL** | Lazy `releases` chunk race breaks early manual 'What's New' click and permanently swallows cold-start `?view=release` deep links |
| `V5-055` | P2 | Frontend / Sync | **VERIFIED_FIXED_LOCAL** | Concurrent `syncAttendanceWithServer()` calls while sync is in flight launch parallel `runAttendanceSync()` executions |
| `V5-056` | P2 | Build / QA | **OPEN** | `engines.node` (`>=20.0.0 <23.0.0`) contradicts `node:sqlite` requirement (Node >= 22.13+ unflagged) |
| `V5-057` | P2 | Build / Security QA | **OPEN** | `scripts/static-quality-gate.mjs` excludes `public/sw.js` and misses multi-line SQL template interpolation |
| `V5-058` | P2 | Backend / Reliability | **OPEN** | Broad `catch {}` blocks in `workers/api/src/routes/academic.ts` swallow genuine D1 outages as `200 OK []` |
| `V5-059` | P3 | Frontend / Seasonal UX | **VERIFIED_FIXED_LOCAL** | `ChristmasMagicSplash.tsx` non-reactive `window.innerWidth >= 1024` check breaks resize and blocks 700..1023px tablets |
| `V5-060` | P3 | Architecture / Maintainability | **OPEN** | `src/App.tsx` remains a 1,219-LOC God Component with unmemoized hook return objects |
| `V5-061` | P3 | Security / CSP | **OPEN** | Broad `connect-src https://*.workers.dev` wildcard in `vercel.json` CSP |
| `V5-062` | P3 | Security / Defense-in-Depth | **OPEN** | Unvalidated `row.source_url` outbound `HEAD` fetch with redirects enabled in `checkAcademicSourcesFreshness()` |
| `V5-063` | P3 | Security / Backend | **OPEN** | Non-atomic TOCTOU on `MAX_ACTIVE_DEVICES_PER_USER` (`10`) and revoked-device subscriptions visible in `GET /api/push/subscriptions` |
| `V5-064` | P3 | Build / Configuration Hygiene | **OPEN** | Build/config hygiene: `tsconfig.json` excludes tests/scripts, stale test-build meta tag, legacy staging preview URLs, `.dev.vars.example` drift |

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
