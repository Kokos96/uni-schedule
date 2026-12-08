# Wave 5 — New Findings Discovered During Independent Re-Audit (`V5-052`..`V5-064`)

- **Updated:** 2026-12-08
- **Total New Findings:** **`13`** (`P0: 0 | P1: 2 | P2: 5 | P3: 6`)
- **Audit Freeze Notice:** None of these defects were auto-fixed during Wave 5; all require Owner remediation authorization (recommended **Wave 5B Pre-Staging Remediation Sprint**).

### `V5-052` [P1] — Failed startup crash-recovery rollback boots app on partially wiped localStorage, allows sync/writes, and drops recovery errors
- **Domain:** Safe Migration / Data Integrity | **Baseline:** `wave4-candidate` | **Status:** `OPEN`
- **Files:** `src/utils/backupRecovery.ts:96-114,231-237,277-290`, `src/main.tsx:10-27`, `src/App.tsx:605-612`
- **Evidence:** restoreStorageSnapshot deletes all keys before setItem; if setItem throws (e.g. QuotaExceededError while journal still occupies quota), recoverInterruptedImportIfNeeded retains journal and returns recovered:false, runStartupRecoveryOnce drops errors, main.tsx boots unconditionally, and background sync fires on partially wiped data.
- **Root Cause:** No safe-mode gate or error surface when startup rollback fails, plus deleting all keys before verifying quota headroom.
- **Reproduction:** Seed valid uni_schedule_import_recovery_v1, throw QuotaExceededError on 2nd setItem during reload -> app boots with missing keys, 0 error UI, sync fires, journal stays.
- **Recommended Remediation:** Expose recoveryFailed state from runStartupRecoveryOnce(); block background sync & destructive writes when rollback fails; render dedicated Recovery Safe-Mode banner/retry UI.

### `V5-053` [P1] — Unpinned, undeclared `tsx` invoked via `npx tsx --test` in package scripts and GitHub Actions CI
- **Domain:** CI / Supply Chain | **Baseline:** `both` | **Status:** `OPEN`
- **Files:** `package.json:15-16`, `workers/api/package.json:12`, `.github/workflows/ci.yml:32,36,51,54`
- **Evidence:** tsx is absent from devDependencies in both package.json files; npm run test:unit and test:api execute `npx tsx --test`, fetching unpinned tsx@latest over the network on every clean CI run.
- **Root Cause:** Relying on implicit npx download instead of pinned devDependency.
- **Reproduction:** Inspect package.json & workers/api/package.json devDependencies; run npm run test:unit offline in a clean node_modules.
- **Recommended Remediation:** Add pinned `tsx` to devDependencies in package.json (and workers/api/package.json) and invoke `tsx --test` directly.

### `V5-054` [P2] — Lazy `releases` chunk race breaks early manual 'What's New' click and permanently swallows cold-start `?view=release` deep links
- **Domain:** Frontend / UX | **Baseline:** `wave4-candidate` | **Status:** `OPEN`
- **Files:** `src/App.tsx:221-264,305-332,362-372`
- **Evidence:** If launchPhase==='done' before lazy import('./data/releases') resolves with empty cache, target is null yet App.tsx:326-330 clears pendingDeepLink and strips URL query.
- **Root Cause:** Wave 4 lazy-loading of ./data/releases without waiting for builtinReleasesCatalog hydration before consuming pendingDeepLink.
- **Reproduction:** Cold-load /?view=release&version=4.4.2 with empty localStorage and throttled releases-*.js chunk -> deep link discarded.
- **Recommended Remediation:** Defer pendingDeepLink consumption until releases catalog is hydrated (or await import('./data/releases') on demand in handleOpenWhatsNewManual & deep-link effect).

### `V5-055` [P2] — Concurrent `syncAttendanceWithServer()` calls while sync is in flight launch parallel `runAttendanceSync()` executions
- **Domain:** Frontend / Sync | **Baseline:** `both` | **Status:** `OPEN`
- **Files:** `src/services/attendanceSync.ts:254-275`
- **Evidence:** When activeAttendanceSyncPromise is non-null, multiple callers attach separate .then(() => runAttendanceSync(...)) chains without coalescing into a single follow-up promise.
- **Root Cause:** Missing single-flight follow-up queue flag / promise reassignment.
- **Reproduction:** Throttle /api/attendance/sync and trigger 3 rapid toggles -> 2 parallel runAttendanceSync calls run simultaneously when request #1 settles.
- **Recommended Remediation:** Track a single pendingSyncOptions / follow-up promise so at most 1 follow-up sync runs after the in-flight request completes.

### `V5-056` [P2] — `engines.node` (`>=20.0.0 <23.0.0`) contradicts `node:sqlite` requirement (Node >= 22.13+ unflagged)
- **Domain:** Build / QA | **Baseline:** `wave4-candidate` | **Status:** `OPEN`
- **Files:** `package.json:6-8`, `workers/api/package.json:6-8`, `workers/api/tests/helpers/realSqliteD1.ts:3`
- **Evidence:** realSqliteD1.ts imports built-in `node:sqlite` (absent in Node 20.x), causing ERR_UNKNOWN_BUILTIN_MODULE on Node 20 despite engines.node >=20.0.0.
- **Root Cause:** engines.node not tightened when Wave 2 introduced node:sqlite test harness.
- **Reproduction:** Run npm run test:api on Node 20.x.
- **Recommended Remediation:** Update engines.node in both package.json files to `>=22.13.0 <23.0.0`.

### `V5-057` [P2] — `scripts/static-quality-gate.mjs` excludes `public/sw.js` and misses multi-line SQL template interpolation
- **Domain:** Build / Security QA | **Baseline:** `wave4-candidate` | **Status:** `OPEN`
- **Files:** `scripts/static-quality-gate.mjs:11,23,45-55`
- **Evidence:** SCAN_DIRS omits public/sw.js; SQL_INTERP_RE matches single lines only, missing multi-line template literals.
- **Root Cause:** Line-by-line regex scanning and incomplete file list.
- **Reproduction:** Place `${x}` on the line after `SELECT * FROM t` -> static-quality-gate exits 0.
- **Recommended Remediation:** Include public/sw.js and scan multi-line template literals for SQL interpolation.

### `V5-058` [P2] — Broad `catch {}` blocks in `workers/api/src/routes/academic.ts` swallow genuine D1 outages as `200 OK []`
- **Domain:** Backend / Reliability | **Baseline:** `both` | **Status:** `OPEN`
- **Files:** `workers/api/src/routes/academic.ts:246-260,290-292,323-325`
- **Evidence:** handleGetAcademicCalendar, handleGetAcademicSources, and handleGetAcademicCompletions catch all DB errors and return HTTP 200 with empty arrays.
- **Root Cause:** Overly broad fallback catch intended only for missing-table tolerance.
- **Reproduction:** Simulate D1 error in academic route -> client receives 200 [] instead of 503.
- **Recommended Remediation:** Distinguish 'no such table' from transient D1 failures and return 503 with structured logging on real DB outages.

### `V5-059` [P3] — `ChristmasMagicSplash.tsx` non-reactive `window.innerWidth >= 1024` check breaks resize and blocks 700..1023px tablets
- **Domain:** Frontend / Seasonal UX | **Baseline:** `wave4-candidate` | **Status:** `OPEN`
- **Files:** `src/components/seasonal/ChristmasMagicSplash.tsx:290-294`, `src/components/seasonal/DesktopWinterFrame.tsx:3`
- **Evidence:** Inline render check `window.innerWidth >= 1024` has no resize listener and contradicts DesktopWinterFrame's own `(min-width:700px) and (min-aspect-ratio:3/4)` query.
- **Root Cause:** Wave 4 lazy-load guard used static >=1024 check instead of shared matchMedia hook.
- **Reproduction:** Open splash at 800x600 or resize 412px -> 1280px -> DesktopWinterFrame never mounts.
- **Recommended Remediation:** Use matchMedia('(min-width:700px) and (min-aspect-ratio:3/4)') via useSyncExternalStore before lazy-mounting DesktopWinterFrame.

### `V5-060` [P3] — `src/App.tsx` remains a 1,219-LOC God Component with unmemoized hook return objects
- **Domain:** Architecture / Maintainability | **Baseline:** `both` | **Status:** `OPEN`
- **Files:** `src/App.tsx:1-1219`, `src/hooks/useScheduleSource.ts:706-742`, `src/hooks/useAcademicCalendar.ts:366-379`
- **Evidence:** App.tsx orchestrates 12+ hooks, 185-LOC applyBackupImport, release hydration, attendance resolution, and all 5 views; unmemoized hook return objects invalidate downstream memos every render.
- **Root Cause:** Wave 4 focused on bundle code-splitting without extracting App.tsx orchestration hooks.
- **Reproduction:** Inspect src/App.tsx LOC and return objects of useScheduleSource, useAcademicCalendar, useAttendance, useSettings.
- **Recommended Remediation:** Extract useBackupImportController & useReleaseCatalog hooks and wrap core hook return objects in useMemo (post-audit refactor).

### `V5-061` [P3] — Broad `connect-src https://*.workers.dev` wildcard in `vercel.json` CSP
- **Domain:** Security / CSP | **Baseline:** `both` | **Status:** `OPEN`
- **Files:** `vercel.json:29`
- **Evidence:** connect-src allows any *.workers.dev subdomain rather than pinning the exact production API Worker origin.
- **Root Cause:** Generic wildcard used during multi-environment setup.
- **Reproduction:** Inspect vercel.json line 29.
- **Recommended Remediation:** Pin connect-src to the exact production Worker origin (or custom API domain) when finalizing production config.

### `V5-062` [P3] — Unvalidated `row.source_url` outbound `HEAD` fetch with redirects enabled in `checkAcademicSourcesFreshness()`
- **Domain:** Security / Defense-in-Depth | **Baseline:** `both` | **Status:** `OPEN`
- **Files:** `workers/api/src/routes/academic.ts:469-473`
- **Evidence:** HEAD fetch lacks https:/domain allowlist check and redirect:'error' (low risk while operator-seeded, defense-in-depth gap).
- **Root Cause:** Missing URL allowlist & redirect:'error' on freshness probe.
- **Reproduction:** Inspect academic.ts:469-473.
- **Recommended Remediation:** Validate https: + trusted LNU domain allowlist and pass redirect:'error' before wiring freshness cron.

### `V5-063` [P3] — Non-atomic TOCTOU on `MAX_ACTIVE_DEVICES_PER_USER` (`10`) and revoked-device subscriptions visible in `GET /api/push/subscriptions`
- **Domain:** Security / Backend | **Baseline:** `wave4-candidate` | **Status:** `OPEN`
- **Files:** `workers/api/src/routes/authDevices.ts:101-129`, `workers/api/src/routes/push.ts:102-107`
- **Evidence:** Separate SELECT COUNT(*) and INSERT allow concurrent link requests to exceed 10; GET /api/push/subscriptions does not filter out revoked devices.
- **Root Cause:** Check-then-insert pattern and missing revoked_at IS NULL join on list endpoint.
- **Reproduction:** Inspect authDevices.ts:101-129 and push.ts:102-107.
- **Recommended Remediation:** Use atomic conditional INSERT ... SELECT ... WHERE COUNT(*) < ? and filter revoked devices in GET /api/push/subscriptions.

### `V5-064` [P3] — Build/config hygiene: `tsconfig.json` excludes tests/scripts, stale test-build meta tag, legacy staging preview URLs, `.dev.vars.example` drift
- **Domain:** Build / Configuration Hygiene | **Baseline:** `both` | **Status:** `OPEN`
- **Files:** `tsconfig.json:20`, `workers/api/tsconfig.json:15`, `index.html:11`, `workers/api/wrangler.toml:27`, `workers/api/.dev.vars.example:4`
- **Evidence:** Tests/scripts excluded from tsc; index.html:11 has stale v4.4.2 test-build meta; wrangler.toml:27 has 3 legacy preview URLs; .dev.vars.example marks TOKEN_PEPPER optional despite REQUIRE_TOKEN_PEPPER=true.
- **Root Cause:** Accumulated configuration drift across v4.x releases.
- **Reproduction:** Inspect listed files and lines.
- **Recommended Remediation:** Clean up metadata/env docs and add tsconfig.test.json check in CI during pre-release polish.
