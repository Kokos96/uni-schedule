# UNI SCHEDULE v5.0.0 — UNIFIED DEFECT REGISTRY (`DEFECT_REGISTRY.md`)

- **Updated:** `2026-12-08` (Post-Wave 3 local completion on `v5/wave3-ux-parser-safe-migration`)
- **Total Findings:** `51` (`FIXED_LOCAL`: **44** | `PARTIALLY_FIXED`: **1** | `OPEN`: **6**)
- **Remaining Open/Partial by Severity:** `P0`: **0** | `P1`: **0** | `P2`: **3** | `P3`: **4**

| ID | Status | Wave | Sev | Baseline | Commit | Title |
|---|---|---|---|---|---|---|
| **V5-001** | `FIXED_LOCAL` | Wave 1A (V5.06) | `P1` | `both` | `62cb111` | Backend releases.test.ts fails due to unisolated production RELEASES_CATALOG + 4.4.0/4.4.0.1 left as draft |
| **V5-002** | `FIXED_LOCAL` | Wave 1A (V5.06) | `P2` | `both` | `389a52b` | Missing GitHub Actions CI workflows, root lint script, and workers/api test script |
| **V5-003** | `OPEN` | Wave 4 (V5.09-V5.10) | `P3` | `both` | — | Frontend/backend package version drift (4.4.2 vs 4.4.0.1) and hardcoded /api/health version |
| **V5-004** | `FIXED_LOCAL` | Wave 1A (V5.06) | `P2` | `both` | `5eaf9cf` | Node.js toolchain inconsistency (WSL v18.19.1 vs nvm v22.23.5, no engines/.nvmrc) & undeclared tsx devDependency |
| **V5-005** | `OPEN` | Wave 4 (V5.09-V5.10) | `P2` | `both` | — | Main frontend bundle bloat (527.65 kB on prod) & LazyMotion bypass across 12 components |
| **V5-006** | `OPEN` | Wave 4 (V5.09-V5.10) | `P2` | `safe-migration-candidate (8999fbc)` | — | Safe Migration candidate adds +42.46 kB to eager entry chunk via static App.tsx imports |
| **V5-007** | `FIXED_LOCAL` | Wave 1B (V5.07 Security) | `P1` | `both` | `4152a00` | Blind SSRF, VAPID JWT exposure & cron starvation via denylist-only Web Push endpoint validation and unbounded fetch |
| **V5-008** | `FIXED_LOCAL` | Wave 1B (V5.07 Security) | `P1` | `both` | `f800a31` | Missing HTTP security headers (CSP, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy) on Vercel frontend |
| **V5-009** | `FIXED_LOCAL` | Wave 1B (V5.07 Security) | `P2` | `both` | `074b172` | Missing Cache-Control: no-store on token-issuing and authenticated private Worker API endpoints |
| **V5-010** | `FIXED_LOCAL` | Wave 1B (V5.07 Security) | `P2` | `both` | `e7697ca` | Admin auth uses non-native JS comparison with length leak, 503 config oracle, and no dedicated admin rate-limit |
| **V5-011** | `FIXED_LOCAL` | Wave 1B (V5.07 Security) | `P2` | `both` | `14598b2` | Unvalidated external URLs rendered directly in <a href> across 5 components |
| **V5-012** | `FIXED_LOCAL` | Wave 3 (V5.08 Safe Migration) | `P2` | `production (v4.4.2)` | `e3849c1` | Production v4.4.2 backup import lacks URL validation, prototype-pollution guard, secret exclusion & size/depth caps |
| **V5-013** | `FIXED_LOCAL` | Wave 3 (V5.08 Safe Migration) | `P3` | `safe-migration-candidate (8999fbc)` | `e3849c1` | Backup v3 minor hardening gaps: eventId value-level prototype key injection & unfiltered recovery journal keys |
| **V5-014** | `PARTIALLY_FIXED` | Wave 1A (lockfile) + Wave 2 (dev deps) | `P2` | `both` | `389a52b, b62e376` | Missing workers/api/package-lock.json & 4 dev-dependency npm audit advisories in root lockfile |
| **V5-015** | `FIXED_LOCAL` | Wave 1B (V5.07 Security) | `P3` | `both` | `4f0cae9` | Permissive localhost CORS fallback, workers_dev=true, and diagnostics 'no URLs' claim includes controllerScript origin |
| **V5-016** | `FIXED_LOCAL` | Wave 1A (V5.06) | `P1` | `both` | `a8a4497` | DATE BOMB (2027-01-01): Hardcoded single-semester bounds (2026-09-01..2026-12-31) break history backfill & builtin mode |
| **V5-017** | `FIXED_LOCAL` | Wave 1A (V5.06) | `P1` | `both` | `c5fee22` | Empty active window during Winter Session/Vacation causes D1 cache-miss stampede & infinite frontend refresh loop |
| **V5-018** | `FIXED_LOCAL` | Wave 1A (V5.06) | `P1` | `both` | `2fe9b36` | Cancelled LNU lessons are suppressed in backend Push but silently rendered as active classes on frontend |
| **V5-019** | `FIXED_LOCAL` | Wave 1A (V5.06) | `P1` | `both` | `836b9c1` | Frontend/Backend parity drift in parallel-subgroup & Friday weekly summary filtering |
| **V5-020** | `FIXED_LOCAL` | Wave 1A (V5.06) | `P1` | `both` | `4c4085a, 96121c3` | Missing homoglyph canonicalization in PUT /api/profile, GET /api/academic/calendar & Push Cron |
| **V5-021** | `FIXED_LOCAL` | Wave 1B (V5.07 Security) | `P2` | `both` | `ea2283c` | Untrusted facultyId in handleGetScheduleHistory can poison shared university_groups.faculty_id in D1 |
| **V5-022** | `FIXED_LOCAL` | Wave 3 (V5.08 UX/Parser) | `P2` | `both` | `7aecb09` | LNU HTML parser silently corrupts/drops lessons on literal '<', leading spans, mixed wish_gr_2, 'Підгрупа 1', and '8:30' |
| **V5-023** | `FIXED_LOCAL` | Wave 3 (V5.08 UX/Parser) | `P2` | `both` | `7aecb09` | UTC vs Europe/Kyiv midnight rollover drift in Worker schedule window & unreachable 23:56-23:59 Push times |
| **V5-024** | `FIXED_LOCAL` | Wave 3 (V5.08 UX/Parser) | `P2` | `both` | `7aecb09` | Multi-day academic session events (endDate) truncated to start date in session interval & summary calculations |
| **V5-025** | `FIXED_LOCAL` | Wave 1A (V5.06) | `P1` | `both` | `4e16a3f, b3be8d4, 2312bb4` | Concurrent GET /api/schedule refreshes can wipe or 2x duplicate schedule_entries in D1 |
| **V5-026** | `FIXED_LOCAL` | Wave 2 (V5.07 Backend/D1) | `P1` | `both` | `7b99159, c1329f3` | Cron runNotificationCron exceeds Worker subrequest limits, loses pushes permanently on failure, and runs N+1 D1 queries |
| **V5-027** | `FIXED_LOCAL` | Wave 1B (V5.07 Security) | `P1` | `both` | `3e28782` | Zero AbortSignal.timeout() on all 5 server-side fetch() calls (LNU CGI, Web Push, Academic Monitor) |
| **V5-028** | `FIXED_LOCAL` | Wave 2 (V5.07 Backend/D1) | `P1` | `both` | `7b99159` | Unbounded D1 table growth with zero TTL/retention cleanup across 4 tables (live prod DB already 7.45 MB) |
| **V5-029** | `FIXED_LOCAL` | Wave 2 (V5.07 Backend/D1) | `P2` | `both` | `f030064` | Missing D1 indexes causing full/user-wide scans in attendance sync, academic Cron, and push Cron |
| **V5-030** | `FIXED_LOCAL` | Wave 2 (V5.07 Backend/D1) | `P2` | `both` | `f030064` | Full-table scan of university_groups (up to 5,000 rows) on group search & unknown group lookups + no per-user device cap |
| **V5-031** | `FIXED_LOCAL` | Wave 2 (V5.07 Backend/D1) | `P2` | `both` | `c421bb4` | Backend sync/concurrency gaps: academic completions lack clock-skew clamp; push subscription & prefs TOCTOU races; release cutoff freeze & dispatch batch overflow |
| **V5-032** | `FIXED_LOCAL` | Wave 2 (V5.07 Backend/D1) | `P2` | `both` | `c421bb4` | Every authenticated GET triggers 2 synchronous D1 writes; silent catch{} hides 500s/Cron errors; unwired academic freshness monitor |
| **V5-033** | `FIXED_LOCAL` | Wave 3 (V5.08 UX/Parser) | `P1` | `both` | `2cd3586` | Settings Reset modal promises to keep selected group, but destroys universityProfile and forces builtin ФЕП-33с |
| **V5-034** | `FIXED_LOCAL` | Wave 3 (V5.08 UX/Parser) | `P1` | `both` | `2cd3586` | DeadlinesView hardcodes static ФЕП-33с scheduleData instead of active group schedule |
| **V5-035** | `FIXED_LOCAL` | Wave 3 (V5.08 UX/Parser) | `P1` | `both` | `2cd3586` | W01-B swipe-to-dismiss wasDismissedBySwipeRef exit optimization is dead under AnimatePresence (~400ms phantom exit & touch block) |
| **V5-036** | `FIXED_LOCAL` | Wave 3 (V5.08 UX/Parser) | `P1` | `both` | `2cd3586` | Nested Escape closes outer ModalDrawer instead of inner PremiumSelect + missing focus trap in mobile PremiumSelect |
| **V5-037** | `FIXED_LOCAL` | Wave 3 (V5.08 UX/Parser) | `P2` | `both` | `2cd3586` | 'Clear All Data on Device' omits academicCompletions and fails to clear/tombstone attendance sync (data resurrects) |
| **V5-038** | `FIXED_LOCAL` | Wave 3 (V5.08 UX/Parser) | `P2` | `both` | `2cd3586` | Frontend UX/a11y/arch P2 issues: SidebarNav hardcoded ФЕП-33с badge, ArrowKey leak behind modals, unmemoized hook returns, impure state updaters, <44px touch targets |
| **V5-039** | `FIXED_LOCAL` | Wave 1A (V5.06) | `P1` | `both` | `47abda0` | Update Banner deadlock on first-visit sessions (hadControllerAtMount blocks user-confirmed reload) |
| **V5-040** | `FIXED_LOCAL` | Wave 1A (V5.06) | `P1` | `both` | `5e1b773` | Unchunked attendance sync permanently poisons queue when >500 mutations or lessonId >128 chars |
| **V5-041** | `FIXED_LOCAL` | Wave 1A (V5.06) | `P1` | `both` | `710b356, b3be8d4` | Stale recordsRef.current passed synchronously to syncAttendanceWithServer can wipe newly toggled/imported attendance |
| **V5-042** | `FIXED_LOCAL` | Wave 3 (V5.08 UX/Parser) | `P2` | `both` | `7aecb09` | SW cache bucket mismatch (/manifest.json & /icons/* precached in SHELL_CACHE, fetched from ASSET_CACHE) & network-first HTML split-brain |
| **V5-043** | `FIXED_LOCAL` | Wave 3 (V5.08 UX/Parser) | `P2` | `both` | `7aecb09, e3849c1` | Synchronous URL.revokeObjectURL() right after link.click() breaks JSON download on iOS Safari / WebKit |
| **V5-044** | `FIXED_LOCAL` | Wave 3 (V5.08 Safe Migration) | `P2` | `both` | `e3849c1` | Legacy v1 undated backup records overwrite newer dated local attendance records during Merge |
| **V5-045** | `FIXED_LOCAL` | Wave 3 (V5.08 Safe Migration) | `P1` | `safe-migration-candidate (8999fbc)` | `e3849c1` | Safe Migration crash recovery runs AFTER React hydration without rehydrating state — corrupted state overwrites recovered localStorage |
| **V5-046** | `FIXED_LOCAL` | Wave 3 (V5.08 Safe Migration) | `P1` | `safe-migration-candidate (8999fbc)` | `e3849c1` | ViewportMigrationCard self-unmounts on tap/focus and never recovers due to spanMs < 500ms without follow-up timer |
| **V5-047** | `FIXED_LOCAL` | Wave 3 (V5.08 Safe Migration) | `P1` | `safe-migration-candidate (8999fbc)` | `e3849c1` | False-positive 'Restored from Backup' push banner flashes on every Settings visit & misattributes expired subscriptions |
| **V5-048** | `FIXED_LOCAL` | Wave 3 (V5.08 Safe Migration) | `P2` | `safe-migration-candidate (8999fbc)` | `e3849c1` | Safe Migration P2 edge cases: QuotaExceeded rollback in-place failure, Replace leaks old optional settings, stale seenReleaseIds React state |
| **V5-049** | `OPEN` | Wave 4 (V5.09-V5.10) | `P3` | `both` | — | Dead code & unused dependencies: clsx, tailwind-merge, cn.ts, SessionOverviewCard.tsx, useScrollCompact, duplicate /api/health, unused props/CSS |
| **V5-050** | `OPEN` | Wave 4 (V5.09-V5.10) | `P3` | `both` | — | Brittle source-regex unit tests (8 files) & untested hooks/services + outdated docs/TESTING.md |
| **V5-051** | `OPEN` | Wave 4 (V5.09-V5.10) | `P3` | `both` | — | Minor PWA/API/domain hygiene: CHECK_OFFLINE_READY asset count, offline.html 'ФЕП-33с', BackupSection error hidden behind modal + Share MIME charset, minor Worker/attendance edges |

---

## Detailed Entries

### V5-001 — Backend releases.test.ts fails due to unisolated production RELEASES_CATALOG + 4.4.0/4.4.0.1 left as draft
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 1A (V5.06) | **Commit:** `62cb111`
- **Severity:** `P1` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Backend / QA
- **Affected Files & Lines:** `workers/api/tests/releases.test.ts:373-396`, `workers/api/src/routes/releases.ts:78-111`, `src/data/releases.ts:75-171`
- **Evidence:** resolveMergedReleases() imports live RELEASES_CATALOG with no DI/override. releases.test.ts:384 publishes '4.4.0' and asserts latest==='4.4.0' (and :396 expects '4.3.4.1' after rollback), but actual is '4.4.2' because rel_4_4_1 and rel_4_4_2 are published while 4.4.0/4.4.0.1 remain draft.
- **Reproduction:** Run `npx tsx --test workers/api/tests/releases.test.ts` on main (a07777d) -> fails at line 384 with `'4.4.2' !== '4.4.0'`.
- **Root Cause:** Coupling backend tests to mutable live RELEASES_CATALOG without fixture injection, plus unfinalized draft status of 4.4.0/4.4.0.1.
- **User Impact:** History modal omits 4.4.0/4.4.0.1 while showing 4.4.1/4.4.2; backend test suite fails by default.
- **Security & Data Integrity Impact:** Broken CI signal on release-publishing safety tests.
- **Proposed Remediation:** Inject optional catalog override into resolveMergedReleases/handlers for isolated test fixtures; test GET /api/releases/:version 404->200->404 contract; align 4.4.0/4.4.0.1 catalog status.
- **Dependencies:** V5-002 | **Regression Risk:** Low
- **Acceptance Criteria:** All 34/34 backend tests PASS independent of future RELEASES_CATALOG version additions.
- **Rollback Strategy:** Revert test/catalog commit; zero runtime D1 schema changes.
- **Verification:** workers/api/tests/releases.test.ts (4/4 PASS)

### V5-002 — Missing GitHub Actions CI workflows, root lint script, and workers/api test script
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 1A (V5.06) | **Commit:** `389a52b`
- **Severity:** `P2` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** CI/CD / Governance
- **Affected Files & Lines:** `package.json:6-12`, `workers/api/package.json:6-11`, `tsconfig.json:20`
- **Evidence:** .github/workflows/ does not exist; no ESLint/Biome config; workers/api/package.json has no test script; tsconfig excludes tests/. Vercel Git integration only runs frontend `tsc && vite build`, not unit/API tests.
- **Reproduction:** Inspect repo root and package.json scripts; note V5-001 broke silently across v4.4.1/v4.4.2 merges.
- **Root Cause:** Reliance on manual local verification + Vercel build-only deploys.
- **User Impact:** Indirect — regressions in tests/backend can reach main undetected.
- **Security & Data Integrity Impact:** No automated PR security/audit/typecheck gate.
- **Proposed Remediation:** Add GitHub Actions CI workflow (Node 22, frontend typecheck/lint/test:unit/build, workers/api typecheck/tests, npm audit) and add lint + test:api scripts.
- **Dependencies:** V5-001, V5-004 | **Regression Risk:** Low
- **Acceptance Criteria:** PR CI workflow runs green on Node 22 covering frontend + backend tests and builds.
- **Rollback Strategy:** Disable or revert workflow file.
- **Verification:** .github/workflows/ci.yml + lint:static (137 files, 0 violations)

### V5-003 — Frontend/backend package version drift (4.4.2 vs 4.4.0.1) and hardcoded /api/health version
- **Status:** `OPEN` | **Wave:** Wave 4 (V5.09-V5.10) | **Commit:** `N/A`
- **Severity:** `P3` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Governance / Observability
- **Affected Files & Lines:** `package.json:4`, `workers/api/package.json:4`, `workers/api/src/index.ts:81`, `src/utils/backup.ts:30`
- **Evidence:** package.json & INSTALLED_APP_VERSION are '4.4.2', while workers/api/package.json and runtime /api/health (index.ts:81) hardcode '4.4.0.1'; BACKUP_APP_VERSION duplicates literal '4.4.2'.
- **Reproduction:** Compare version strings across the 4 files.
- **Root Cause:** 5 separate hardcoded version literals without a single source of truth; frontend-only Winter releases did not redeploy Worker.
- **User Impact:** None functional; operational version ambiguity in health checks.
- **Security & Data Integrity Impact:** None.
- **Proposed Remediation:** Derive BACKUP_APP_VERSION and /api/health version from a shared version constant (or align in v5.0.0 release checklist + automated consistency test).
- **Dependencies:** None | **Regression Risk:** Low
- **Acceptance Criteria:** Single source of truth for version verified by unit test; /api/health matches deployed Worker version.
- **Rollback Strategy:** Revert version constant wiring.
- **Verification:** Pending assigned wave

### V5-004 — Node.js toolchain inconsistency (WSL v18.19.1 vs nvm v22.23.5, no engines/.nvmrc) & undeclared tsx devDependency
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 1A (V5.06) | **Commit:** `5eaf9cf`
- **Severity:** `P2` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Toolchain / Reproducibility
- **Affected Files & Lines:** `package.json:10,21-29`, `workers/api/package.json:12-16`, `tests/unit/h01EdgeToEdgeViewport.test.ts:119-128`
- **Evidence:** Non-interactive WSL shell resolves /usr/bin/node v18.19.1 where global CustomEvent is undefined, failing h01EdgeToEdgeViewport.test.ts:124. Neither package.json specifies engines.node, no .nvmrc exists, and `tsx` used in `npm run test:unit` is missing from devDependencies.
- **Reproduction:** Run `npm run test:unit` under Node 18.19.1 -> ReferenceError: CustomEvent is not defined.
- **Root Cause:** Missing Node version pinning and implicit reliance on global/npx-cached tsx.
- **User Impact:** None directly; breaks reproducible local/CI test runs.
- **Security & Data Integrity Impact:** Unpinned npx fetch of tsx is a minor supply-chain hygiene risk.
- **Proposed Remediation:** Add `.nvmrc` (22), `engines.node: >=20.0.0` in both package.json files, declare pinned `tsx` in devDependencies, and polyfill CustomEvent in h01EdgeToEdgeViewport.test.ts.
- **Dependencies:** None | **Regression Risk:** Low
- **Acceptance Criteria:** `npm ci && npm run test:unit` succeeds offline deterministically on Node 22.
- **Rollback Strategy:** Revert package.json/.nvmrc changes.
- **Verification:** .nvmrc (22) + engines in both package.json

### V5-005 — Main frontend bundle bloat (527.65 kB on prod) & LazyMotion bypass across 12 components
- **Status:** `OPEN` | **Wave:** Wave 4 (V5.09-V5.10) | **Commit:** `N/A`
- **Severity:** `P2` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Performance / Frontend
- **Affected Files & Lines:** `vite.config.ts:70-73`, `src/App.tsx:10,65-85,1122-1143`, `src/components/motion/MotionPrimitives.tsx:48-54`
- **Evidence:** dist/assets/index-*.js is 527.65 kB (157.41 kB gzip) on main (>500 kB Vite warning). 84 Phosphor icons bundle all 6 weights (79 duotone maps in entry chunk); WhatsNewModal, UpdateHistoryModal, FirstLaunchOnboarding, releases.ts (38.5 kB) and seasonal components are statically imported; 12 components import `motion` instead of `m`, defeating LazyMotion.
- **Reproduction:** Run `npm run build` on main (a07777d) and inspect dist/assets/ sizes and imports.
- **Root Cause:** Static imports of modal/onboarding/seasonal code in App.tsx and un-enforced LazyMotion without `strict`.
- **User Impact:** Slower cold-start JS parse/execution on mobile devices and larger SW precache.
- **Security & Data Integrity Impact:** None.
- **Proposed Remediation:** Convert WhatsNewModal, UpdateHistoryModal, FirstLaunchOnboarding, and seasonal modules to React.lazy; replace `motion` with `m` + `<LazyMotion strict>`; optimize icon/vendor chunking.
- **Dependencies:** V5-006 | **Regression Risk:** Medium
- **Acceptance Criteria:** Main entry chunk < 400 kB raw (< 125 kB gzip) with zero visual/motion regressions.
- **Rollback Strategy:** Revert lazy-loading/chunking changes.
- **Verification:** Pending assigned wave

### V5-006 — Safe Migration candidate adds +42.46 kB to eager entry chunk via static App.tsx imports
- **Status:** `OPEN` | **Wave:** Wave 4 (V5.09-V5.10) | **Commit:** `N/A`
- **Severity:** `P2` | **Confidence:** `High` | **Baseline:** `safe-migration-candidate (8999fbc)` | **Domain:** Performance / Safe Migration
- **Affected Files & Lines:** `src/App.tsx:23,40-49`, `src/components/settings/NotificationsSettingsSection.tsx`, `src/utils/backup.ts`
- **Evidence:** App.tsx:23 statically imports PUSH_PREFS_UPDATED_EVENT from the 21 kB NotificationsSettingsSection component, and App.tsx:40-49 statically imports merge helpers from the 47.9 kB backup.ts monolith + backupRecovery.ts, growing index-*.js from 527.65 kB to 570.11 kB (+42.46 kB / +11.27 kB gzip).
- **Reproduction:** Compare `npm run build` output on a07777d vs 8999fbc.
- **Root Cause:** Importing a 1-line event constant from a Settings UI component and coupling tiny merge helpers with the full backup serializer/validator.
- **User Impact:** Adds ~42 kB of Settings-only JS to every cold start.
- **Security & Data Integrity Impact:** None.
- **Proposed Remediation:** Move PUSH_PREFS_UPDATED_EVENT to a tiny constants module, split pure merge helpers (~1 kB) out of backup.ts, and dynamically import backupRecovery/backup only when needed.
- **Dependencies:** V5-005 | **Regression Risk:** Low
- **Acceptance Criteria:** Safe Migration adds <= 3 kB to the eager entry chunk.
- **Rollback Strategy:** Revert import split.
- **Verification:** Pending assigned wave

### V5-007 — Blind SSRF, VAPID JWT exposure & cron starvation via denylist-only Web Push endpoint validation and unbounded fetch
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 1B (V5.07 Security) | **Commit:** `N/A` | **Commit:** `4152a00`
- **Severity:** `P1` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Cybersecurity / Backend
- **Affected Files & Lines:** `workers/api/src/routes/push.ts:9-21,189-196`, `workers/api/src/push/webPush.ts:250-260`, `workers/api/src/push/scheduler.ts:1194-1202`
- **Evidence:** isSafePushEndpointUrl() uses a denylist (allows any public HTTPS domain with a dot). sendWebPushOnce() calls fetch() with VAPID Authorization header, default `redirect: 'follow'`, and no AbortSignal timeout.
- **Reproduction:** Register via open POST /api/auth/register, subscribe an arbitrary HTTPS domain -> Worker POSTs VAPID-signed payload and follows redirects.
- **Root Cause:** Denylist hostname check instead of explicit Web Push provider allowlist + missing redirect:'error' and timeout.
- **User Impact:** Tarpit endpoints starve legitimate push deliveries in Cron/release dispatch.
- **Security & Data Integrity Impact:** Outbound SSRF from Cloudflare Worker egress and VAPID JWT/subject leakage to untrusted domains.
- **Proposed Remediation:** Enforce strict suffix/host allowlist of standard Web Push endpoints (FCM, Mozilla, Apple, WNS) in both push.ts and webPush.ts; add `redirect: 'error'` and `AbortSignal.timeout(5000)`.
- **Dependencies:** V5-019 | **Regression Risk:** Low
- **Acceptance Criteria:** Non-allowlisted push endpoints rejected with 400; redirects fail closed; unit tests cover FCM/Apple/Mozilla/WNS.
- **Rollback Strategy:** Revert allowlist change if a valid browser push host is missed (log rejected hostnames in staging first).
- **Verification:** Pending assigned wave

### V5-008 — Missing HTTP security headers (CSP, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy) on Vercel frontend
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 1B (V5.07 Security) | **Commit:** `N/A` | **Commit:** `f800a31`
- **Severity:** `P1` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Cybersecurity / Infrastructure
- **Affected Files & Lines:** `vercel.json:3-57`, `index.html:30-83`, `src/services/apiClient.ts:4,63`
- **Evidence:** Live curl -I https://uni-schedule-opal.vercel.app/ confirms only HSTS is emitted; CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy are absent while syncToken is stored in localStorage.
- **Reproduction:** Run `curl -sS -I https://uni-schedule-opal.vercel.app/` and inspect response headers.
- **Root Cause:** vercel.json only defines cache headers for PWA assets and lacks a global `/(.*)` security header rule.
- **User Impact:** Clickjacking exposure and uncontained blast radius if any XSS vector is ever introduced.
- **Security & Data Integrity Impact:** High blast radius for syncToken & personal notes/deadlines in localStorage.
- **Proposed Remediation:** Add global security headers in vercel.json including CSP (move inline SW script in index.html:30-83 to external file or hash-pin so script-src avoids unsafe-inline).
- **Dependencies:** None | **Regression Risk:** Medium
- **Acceptance Criteria:** All 6 security headers verified on live preview/prod; zero CSP console violations across all tabs, Google Fonts, Worker API, and SW registration.
- **Rollback Strategy:** Revert vercel.json headers.
- **Verification:** Pending assigned wave

### V5-009 — Missing Cache-Control: no-store on token-issuing and authenticated private Worker API endpoints
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 1B (V5.07 Security) | **Commit:** `N/A` | **Commit:** `074b172`
- **Severity:** `P2` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Cybersecurity / Backend
- **Affected Files & Lines:** `workers/api/src/security.ts:90-105`, `workers/api/src/routes/authDevices.ts:44-53,112-121,145-153`, `workers/api/src/routes/attendance.ts:100-107`, `workers/api/src/routes/push.ts:146,312-318`
- **Evidence:** jsonResponse() sets no default Cache-Control. Token-issuing routes (/api/auth/register, /api/devices/link, /api/devices/rotate) and private routes omit Cache-Control: no-store.
- **Reproduction:** Inspect response headers of POST /api/auth/register and GET /api/attendance.
- **Root Cause:** no-store was added ad-hoc per handler rather than as the default in jsonResponse().
- **User Impact:** None directly.
- **Security & Data Integrity Impact:** Risk of heuristic proxy/disk caching of raw syncToken or private student data.
- **Proposed Remediation:** Default `Cache-Control: no-store` in jsonResponse() and explicitly opt in to `public, max-age=...` only on public catalog routes.
- **Dependencies:** None | **Regression Risk:** Low
- **Acceptance Criteria:** All auth/private API responses include `Cache-Control: no-store` verified by backend tests.
- **Rollback Strategy:** Revert security.ts default header.
- **Verification:** Pending assigned wave

### V5-010 — Admin auth uses non-native JS comparison with length leak, 503 config oracle, and no dedicated admin rate-limit
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 1B (V5.07 Security) | **Commit:** `N/A` | **Commit:** `e7697ca`
- **Severity:** `P2` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Cybersecurity / Backend
- **Affected Files & Lines:** `workers/api/src/routes/releases.ts:38-72`, `workers/api/src/index.ts:88-97`
- **Evidence:** timingSafeEqualString() returns false immediately on `a.length !== b.length` and uses a JS loop instead of `crypto.subtle.timingSafeEqual`. authorizeReleaseAdmin() returns 503 ADMIN_DISABLED before auth check. Admin routes share the 20 req/min generic write bucket.
- **Reproduction:** Send unauthenticated POST /api/admin/releases/publish -> distinguishes 503 vs 401 and allows 20 attempts/min.
- **Root Cause:** Hand-rolled string comparison and no separate admin rate-limit bucket.
- **User Impact:** None.
- **Security & Data Integrity Impact:** Weakened defense-in-depth on privileged mass-push / release-publish endpoints.
- **Proposed Remediation:** Hash both tokens with SHA-256 and compare via `crypto.subtle.timingSafeEqual`; add strict `/api/admin/*` rate limit (e.g., 5 req / 15 min per IP).
- **Dependencies:** None | **Regression Risk:** Low
- **Acceptance Criteria:** Admin auth uses native timingSafeEqual and dedicated rate-limit bucket verified in releases.test.ts.
- **Rollback Strategy:** Revert releases.ts / index.ts auth helper.
- **Verification:** Pending assigned wave

### V5-011 — Unvalidated external URLs rendered directly in <a href> across 5 components
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 1B (V5.07 Security) | **Commit:** `N/A` | **Commit:** `14598b2`
- **Severity:** `P2` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Cybersecurity / Frontend
- **Affected Files & Lines:** `src/components/schedule/AcademicEventDrawer.tsx:148-153`, `src/components/schedule/SessionOverviewCard.tsx:196-200`, `src/components/directory/AcademicCalendarDirectory.tsx:207-208`, `src/components/releases/WhatsNewModal.tsx:138-142`, `src/components/releases/UpdateHistoryModal.tsx:62-66`
- **Evidence:** Unlike LessonNoteTab and DeadlineCard (which use normalizeExternalUrl()), these 5 components bind `sourceUrl` and `githubReleaseUrl` directly to `<a href={...}>` without protocol validation.
- **Reproduction:** Inject a `javascript:` URL into cached academic calendar or release payload in localStorage and click the link.
- **Root Cause:** Inconsistent use of normalizeExternalUrl() across external link renderers.
- **User Impact:** Defense-in-depth DOM XSS risk if cached/backend URL is ever poisoned.
- **Security & Data Integrity Impact:** Potential script execution in app origin (with syncToken in localStorage).
- **Proposed Remediation:** Sanitize all external hrefs via normalizeExternalUrl() and validate `https:` protocol on backend.
- **Dependencies:** None | **Regression Risk:** Low
- **Acceptance Criteria:** All external `<a href>` bindings pass through normalizeExternalUrl(); unit test rejects javascript:/data: URLs.
- **Rollback Strategy:** Revert component edits.
- **Verification:** Pending assigned wave

### V5-012 — Production v4.4.2 backup import lacks URL validation, prototype-pollution guard, secret exclusion & size/depth caps
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 3 (V5.08 Safe Migration) | **Commit:** `N/A` | **Commit:** `e3849c1`
- **Severity:** `P2` | **Confidence:** `High` | **Baseline:** `production (v4.4.2)` | **Domain:** Cybersecurity / Backup
- **Affected Files & Lines:** `src/utils/backup.ts:216-217,304-305,360 (on a07777d)`
- **Evidence:** Production v4.4.2 runs raw JSON.parse(rawJson) with no byte/depth/count limits, no __proto__/constructor rejection, no secret-key check, and allows javascript:/data: URLs in notes/deadlines. (Already fixed in safe-migration-candidate 8999fbc.)
- **Reproduction:** Import a backup with `note.link = 'javascript:alert(1)'` or huge JSON on v4.4.2.
- **Root Cause:** Security hardening was only implemented in the unmerged Backup v3 candidate.
- **User Impact:** Client-side DoS or storage of unsafe links on current production.
- **Security & Data Integrity Impact:** Malformed/hostile backup file can exhaust memory or inject unsafe link strings.
- **Proposed Remediation:** Ship hardened Backup v3 parser/validator after resolving Safe Migration residual findings (V5-032..V5-036).
- **Dependencies:** V5-032, V5-033, V5-034, V5-013 | **Regression Risk:** Low
- **Acceptance Criteria:** 18/18 Backup v3 security unit tests PASS in production build.
- **Rollback Strategy:** Revert to v4.4.2 tag.
- **Verification:** Pending assigned wave

### V5-013 — Backup v3 minor hardening gaps: eventId value-level prototype key injection & unfiltered recovery journal keys
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 3 (V5.08 Safe Migration) | **Commit:** `N/A` | **Commit:** `e3849c1`
- **Severity:** `P3` | **Confidence:** `High` | **Baseline:** `safe-migration-candidate (8999fbc)` | **Domain:** Cybersecurity / Safe Migration
- **Affected Files & Lines:** `src/utils/backup.ts:568-593`, `src/utils/backupRecovery.ts:16-26,234-249`, `src/components/settings/BackupSection.tsx:208-247,388-392`
- **Evidence:** validateAcademicCompletions() assigns `result[eventId] = ...` on `{}` where `eventId` is a JSON value (bypasses reviver key filter for '__proto__'). recoverInterruptedImportIfNeeded() restores `parsed.snapshot` without filtering against PORTABLE_STORAGE_KEYS. Backup UI lacks a privacy note when copying/sharing plaintext notes/links.
- **Reproduction:** Pass `{ eventId: '__proto__', completed: true, updatedAt: '...' }` in academicCompletions; or craft a recovery journal containing `uni_schedule_sync_token_v1`.
- **Root Cause:** Value-level key check and recovery-key allowlist were omitted.
- **User Impact:** Low-severity integrity & user privacy guidance gap.
- **Security & Data Integrity Impact:** Object prototype corruption in memory; tampered recovery journal could write non-portable keys.
- **Proposed Remediation:** Reject PROTOTYPE_POLLUTION_KEYS in eventId; filter recovery snapshot strictly to PORTABLE_STORAGE_KEYS with string|null values; add brief privacy note near Share/Copy.
- **Dependencies:** V5-032 | **Regression Risk:** Low
- **Acceptance Criteria:** Unit tests reject `__proto__` eventId and ignore non-portable keys in recovery journal.
- **Rollback Strategy:** Revert helper checks.
- **Verification:** Pending assigned wave

### V5-014 — Missing workers/api/package-lock.json & 4 dev-dependency npm audit advisories in root lockfile
- **Status:** `PARTIALLY_FIXED` | **Wave:** Wave 1A (lockfile) + Wave 2 (dev deps) | **Commit:** `389a52b`
- **Severity:** `P2` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Supply Chain / Dependencies
- **Affected Files & Lines:** `workers/api/package.json`, `package-lock.json`
- **Evidence:** `npm audit` in workers/api fails with ENOLOCK (no workers/api/package-lock.json committed). Root `npm audit` reports 4 dev-toolchain advisories: source-map-js (high, GHSA-68fv-2mgg-jv7q), vite (high/moderate, GHSA-4w7w-66w2-5vf9), esbuild (moderate, GHSA-67mh-4wv8-2f99), postcss-selector-parser (moderate, GHSA-rj75-hqrm-r3gf). None are shipped in the runtime browser bundle.
- **Reproduction:** Run `npm audit` in root and in `workers/api/`.
- **Root Cause:** Backend lockfile never committed; Vite 5.4.21/esbuild/postcss dev toolchain not upgraded.
- **User Impact:** None at runtime in browser; affects dev/CI supply-chain reproducibility.
- **Security & Data Integrity Impact:** Unpinned backend dependency resolution + dev-server/build-time advisories.
- **Proposed Remediation:** Generate and commit `workers/api/package-lock.json`; evaluate Vite/esbuild/postcss-selector-parser upgrade in V5.09/V5.10.
- **Dependencies:** V5-002 | **Regression Risk:** Medium
- **Acceptance Criteria:** Both root and workers/api have committed lockfiles and 0 high/critical runtime advisories.
- **Rollback Strategy:** Revert lockfile/package upgrades.
- **Verification:** workers/api/package-lock.json generated; 4 root dev advisories open

### V5-015 — Permissive localhost CORS fallback, workers_dev=true, and diagnostics 'no URLs' claim includes controllerScript origin
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 1B (V5.07 Security) | **Commit:** `N/A` | **Commit:** `4f0cae9`
- **Severity:** `P3` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Cybersecurity / Privacy
- **Affected Files & Lines:** `workers/api/src/security.ts:3-7,90-105`, `workers/api/wrangler.toml:4`, `src/diagnostics/diagnosticReport.ts:56`, `src/diagnostics/viewportSnapshot.ts:109`
- **Evidence:** DEFAULT_ALLOWED_ORIGINS falls back to localhost if ALLOWED_ORIGINS is omitted; workers_dev=true exposes workers.dev; diagnosticReport claims 'no URLs' while viewportSnapshot emits full `controllerScript` URL.
- **Reproduction:** Inspect security.ts:3-7, wrangler.toml:4, and viewportSnapshot.ts:109.
- **Root Cause:** Dev-friendly fallback defaults and minor privacy-copy mismatch.
- **User Impact:** Minimal.
- **Security & Data Integrity Impact:** Minor defense-in-depth and privacy-statement accuracy gap.
- **Proposed Remediation:** Fail closed on empty ALLOWED_ORIGINS in production; emit pathname-only (`/sw.js`) for controllerScript; add `Referrer-Policy: no-referrer` to Worker JSON responses.
- **Dependencies:** None | **Regression Risk:** Low
- **Acceptance Criteria:** controllerScript contains pathname only; Worker CORS fails closed without explicit ALLOWED_ORIGINS.
- **Rollback Strategy:** Revert helper changes.
- **Verification:** Pending assigned wave

### V5-016 — DATE BOMB (2027-01-01): Hardcoded single-semester bounds (2026-09-01..2026-12-31) break history backfill & builtin mode
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 1A (V5.06) | **Commit:** `a8a4497`
- **Severity:** `P1` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Academic Integrity
- **Affected Files & Lines:** `src/utils/academicCalendar.ts:162-171`, `workers/api/src/routes/universities.ts:897-904`, `src/hooks/useScheduleSource.ts:273,298,306,624-655`, `src/utils/date.ts:3`, `workers/api/src/push/scheduler.ts:147`
- **Evidence:** ACADEMIC_SEMESTERS only contains `2026-autumn` (`2026-09-01`..`2026-12-31`). On 2027-01-01+, `/api/schedule/history` rejects requests with HTTP 400 OUT_OF_SEMESTER_BOUNDS, `loadFullSemesterHistory` aborts on chunk 0, and builtin mode renders completely empty.
- **Reproduction:** Set date to 2027-01-15 and call GET /api/schedule/history?from=2027-01-01&to=2027-01-12 or open builtin schedule.
- **Root Cause:** Frozen single-semester constant with no Spring 2027 entry or dynamic semester resolver.
- **User Impact:** Guaranteed breakage of semester history loading and builtin mode starting January 1, 2027 (24 days away!).
- **Security & Data Integrity Impact:** Loss of schedule history visibility and wrong week-parity anchors in Spring 2027.
- **Proposed Remediation:** Add `2027-spring` and dynamic `resolveAcademicSemester(isoDate)` shared across frontend and Worker; clamp history backfill upper bound to semester endDate.
- **Dependencies:** None | **Regression Risk:** Medium
- **Acceptance Criteria:** Unit + API tests pass for dates in Dec 2026, Jan 2027 (winter session), and Feb–Jun 2027 (Spring semester).
- **Rollback Strategy:** Revert semester resolver commit.
- **Verification:** tests/unit/w1a01AcademicDateBomb.test.ts (4/4 PASS)

### V5-017 — Empty active window during Winter Session/Vacation causes D1 cache-miss stampede & infinite frontend refresh loop
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 1A (V5.06) | **Commit:** `c5fee22`
- **Severity:** `P1` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Academic Integrity / Caching
- **Affected Files & Lines:** `workers/api/src/routes/universities.ts:418,574-591,611-643`, `src/hooks/scheduleCache.ts:297-303`, `src/hooks/useScheduleSource.ts:305-315`
- **Evidence:** handleGetSchedule reads cache without `allowEmpty: true` -> 0 rows triggers cache miss -> upstream returns valid empty schedule -> lines 611-643 log 'skipped', never update covered_to/last_synced_at, and return all historical semester rows with stale:true -> frontend `todayIso > coveredTo` stays permanently true, re-fetching on every open/focus.
- **Reproduction:** Request /api/schedule during an exam/vacation window with 0 regular classes -> hits dekanat.lnu.edu.ua on every request and marks dates 'outside_coverage'.
- **Root Cause:** Conflating a confirmed valid empty LNU page with an upstream outage.
- **User Impact:** Persistent stale-schedule banner, wrong 'outside_coverage' instead of 'free_day', bloated full-semester responses, and upstream hammering.
- **Security & Data Integrity Impact:** Upstream rate-limit/ban risk on dekanat.lnu.edu.ua and excessive D1 reads.
- **Proposed Remediation:** When confirmed valid empty LNU page has valid coveredFrom/coveredTo, update last_synced_at & covered_to, delete stale rows inside [coveredFrom, coveredTo], and pass `allowEmpty: true` when covered_to >= todayIso.
- **Dependencies:** None | **Regression Risk:** Medium
- **Acceptance Criteria:** Empty valid LNU window caches cleanly, advances covered_to, shows 'free_day', and makes 0 repeat upstream requests within TTL.
- **Rollback Strategy:** Revert handleGetSchedule empty-window handling.
- **Verification:** workers/api/tests/w1a02WinterCache.test.ts (1/1 PASS)

### V5-018 — Cancelled LNU lessons are suppressed in backend Push but silently rendered as active classes on frontend
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 1A (V5.06) | **Commit:** `2fe9b36`
- **Severity:** `P1` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Academic Integrity
- **Affected Files & Lines:** `src/integrations/universities/lnu/lnuParser.ts:280-282,312`, `src/integrations/universities/normalizers/scheduleNormalizer.ts:177-200,249-251`, `src/types/index.ts:59-81`, `workers/api/src/push/scheduler.ts:234`
- **Evidence:** lnuParser sets `status: 'cancelled'` and backend Push filters them out, but `isLessonCancelled()` exported at scheduleNormalizer.ts:249 has 0 call sites and `toAppScheduleBundle` drops `status` when constructing `Lesson`.
- **Reproduction:** Parse LNU HTML with `<span class='p_name cancelled'>` -> rendered as active lesson in DayView/WeekGrid/useCurrentPair while Push omits it.
- **Root Cause:** Incomplete plumbing of ScheduleLesson.status into frontend Lesson type.
- **User Impact:** Students attend/track cancelled classes and see wrong live countdowns, contradicting Push notifications.
- **Security & Data Integrity Impact:** Attendance stats polluted by cancelled classes.
- **Proposed Remediation:** Propagate `status?: ScheduleLessonStatus` into `Lesson`, exclude cancelled lessons from live countdown/attendance prompts, and render cancelled badge or filter consistently with backend.
- **Dependencies:** None | **Regression Risk:** Low
- **Acceptance Criteria:** Unit test verifies cancelled LNU lessons are excluded from active countdowns/attendance and match backend Push behavior.
- **Rollback Strategy:** Revert Lesson.status propagation.
- **Verification:** tests/unit/w1a03CancelledLessons.test.ts (1/1 PASS)

### V5-019 — Frontend/Backend parity drift in parallel-subgroup & Friday weekly summary filtering
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 1A (V5.06) | **Commit:** `836b9c1`
- **Severity:** `P1` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Academic Integrity / Push
- **Affected Files & Lines:** `workers/api/src/push/scheduler.ts:411-432,450-482,1018-1025,1058-1084`, `src/utils/parallelGroups.ts:227-229,474-481`
- **Evidence:** scheduler.ts omits `group_label` from SQL (bypassing hasConfirmedParallelLabel safety guard), omits `lesson_type` from slotKey (collapsing Lecture+Practice), omits `pair_number` & `filterLessonsForPush` in Friday summary (inflating multi-teacher counts), and lacks `day_of_week <= 5` on recurring Friday query.
- **Reproduction:** Run Friday summary for a group with unselected parallel language teachers or shared-flow Lecture + subgroup Practice.
- **Root Cause:** Divergent parallel-filtering implementation in scheduler.ts missing columns and Friday filter pass.
- **User Impact:** Inflated Friday unmarked/total counts (e.g. 35 instead of 15) and dropped shared-flow lectures.
- **Security & Data Integrity Impact:** Inaccurate academic attendance notifications.
- **Proposed Remediation:** SELECT group_label, lesson_type, pair_number in both daily and Friday queries; include lesson_type in slotKey; run filterLessonsForPush on weekLessons; filter recurring Friday rows to day_of_week <= 5.
- **Dependencies:** None | **Regression Risk:** Medium
- **Acceptance Criteria:** Unit tests verify exact parity between frontend filterLessons and backend daily + Friday Push summaries.
- **Rollback Strategy:** Revert scheduler.ts query/filter changes.
- **Verification:** workers/api/tests/w1a04PushParity.test.ts (3/3 PASS)

### V5-020 — Missing homoglyph canonicalization in PUT /api/profile, GET /api/academic/calendar & Push Cron
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 1A (V5.06) | **Commit:** `4c4085a, 96121c3`
- **Severity:** `P1` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Academic Integrity
- **Affected Files & Lines:** `workers/api/src/routes/profile.ts:139-144`, `workers/api/src/routes/academic.ts:60-66,144-170`, `workers/api/src/push/scheduler.ts:956,986,997-1025`
- **Evidence:** Only universities.ts resolves Latin/Cyrillic homoglyphs (e.g. 'ФЕП-33c' -> 'ФЕП-33с'). profile.ts stores raw groupId, academic.ts and scheduler.ts query D1 with raw `${university_id}:${group_id}`.
- **Reproduction:** Save profile with Latin `c` ('ФЕП-33c') -> /api/schedule works, but /api/academic/calendar returns 0 exams and Cron sends 0 Push notifications.
- **Root Cause:** Homoglyph resolution not centralized in a shared canonical resolver.
- **User Impact:** Silent total loss of Winter Session exams/credits and Push reminders.
- **Security & Data Integrity Impact:** Profile-to-schedule/calendar key mismatch in D1.
- **Proposed Remediation:** Create shared `resolveCanonicalGroupKey` helper used in profile.ts, academic.ts, and universities.ts; normalize existing student_profiles rows.
- **Dependencies:** None | **Regression Risk:** Low
- **Acceptance Criteria:** Saving Latin-homoglyph groupId resolves to canonical group across schedule, academic calendar, and Push Cron.
- **Rollback Strategy:** Revert profile/academic canonicalization.
- **Verification:** workers/api/tests/w1a05GroupCanonicalization.test.ts (4/4 PASS)

### V5-021 — Untrusted facultyId in handleGetScheduleHistory can poison shared university_groups.faculty_id in D1
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 1B (V5.07 Security) | **Commit:** `N/A` | **Commit:** `ea2283c`
- **Severity:** `P2` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Academic Integrity / Security
- **Affected Files & Lines:** `workers/api/src/routes/universities.ts:969,1051,1118-1125`
- **Evidence:** Unlike handleGetSchedule (line 554, which refuses untrusted facultyId), handleGetScheduleHistory:969 falls back to raw query param `facultyId` and writes it to shared `university_groups.faculty_id`.
- **Reproduction:** Call GET /api/schedule/history?universityId=lnu&group=<UNVERIFIED>&facultyId=1019&from=... -> poisons faculty_id for all users of that group.
- **Root Cause:** Inconsistent validation fallback between handleGetSchedule and handleGetScheduleHistory.
- **User Impact:** Wrong faculty exam/academic calendar shown to all students of an uncatalogued group.
- **Security & Data Integrity Impact:** Unauthenticated shared-catalog data poisoning in D1.
- **Proposed Remediation:** Set `const verifiedFacultyId = validation.verified?.facultyId ?? null;` at universities.ts:969.
- **Dependencies:** None | **Regression Risk:** Low
- **Acceptance Criteria:** Untrusted facultyId query param never mutates university_groups.faculty_id (verified by backend test).
- **Rollback Strategy:** Revert 1-line change.
- **Verification:** Pending assigned wave

### V5-022 — LNU HTML parser silently corrupts/drops lessons on literal '<', leading spans, mixed wish_gr_2, 'Підгрупа 1', and '8:30'
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 3 (V5.08 UX/Parser) | **Commit:** `N/A` | **Commit:** `7aecb09`
- **Severity:** `P2` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Parsers / Academic Integrity
- **Affected Files & Lines:** `src/integrations/universities/lnu/htmlStructure.ts:17-45`, `src/integrations/universities/lnu/lnuParser.ts:156-157,249,255-268`
- **Evidence:** htmlStructure.ts treats literal `<` in subject text (e.g. `n < 10`) as an unclosed tag, skipping `</span>` and absorbing teacher/room into subject. lnuParser merges `wish_gr_2` into `p_name` blocks, misses `підгрупа 1`/`підг. 1`, and rejects single-digit hours (`8:30`).
- **Reproduction:** Pass synthetic LNU HTML with `Алгоритми (n < 10)` or mixed `p_name`+`wish_gr_2` to `parseLnuScheduleHtml`.
- **Root Cause:** Naive `<` scanner without tag-start validation and rigid `p_name`-only splitting.
- **User Impact:** Silent lesson loss or garbled teacher/room/subgroup labels when LNU HTML varies.
- **Security & Data Integrity Impact:** Academic data corruption.
- **Proposed Remediation:** Treat `<` as text unless followed by `[a-zA-Z/!?]`; split on standalone `wish_gr_2`; widen subgroup regex and time regex (`\d{1,2}:\d{2}`).
- **Dependencies:** None | **Regression Risk:** Low
- **Acceptance Criteria:** New parser unit tests pass for all 4 edge cases alongside all existing LNU fixtures.
- **Rollback Strategy:** Revert parser changes.
- **Verification:** Pending assigned wave

### V5-023 — UTC vs Europe/Kyiv midnight rollover drift in Worker schedule window & unreachable 23:56-23:59 Push times
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 3 (V5.08 UX/Parser) | **Commit:** `N/A` | **Commit:** `7aecb09`
- **Severity:** `P2` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Academic Integrity / Timezone
- **Affected Files & Lines:** `src/integrations/universities/lnu/lnuAdapter.ts:327-335`, `workers/api/src/routes/universities.ts:574`, `workers/api/src/push/scheduler.ts:73-79`, `workers/api/src/routes/push.ts:7`
- **Evidence:** Worker uses UTC `new Date()` for rolling schedule window (shifts coveredTo back 1 day during 00:00-02:59 Kyiv time). Push prefs accept 23:56-23:59, which can never match `*/5` cron ticks (`currentMinutes >= target && < target+5`).
- **Reproduction:** Set eveningTime='23:58' -> 0 notifications emitted across all 5-min ticks; fetch /api/schedule at 00:30 Kyiv -> coveredTo off by 1 day.
- **Root Cause:** Missing Europe/Kyiv date helper in Worker routes and non-wrapping midnight cron window.
- **User Impact:** 2-3h nightly rolling-window drift and silent non-delivery for 23:56-23:59 digest times.
- **Security & Data Integrity Impact:** None.
- **Proposed Remediation:** Use Europe/Kyiv local date for LNU rolling windows; cap configurable digest times to <=23:55 or handle midnight wrap in scheduler.ts.
- **Dependencies:** None | **Regression Risk:** Low
- **Acceptance Criteria:** Timezone unit tests verify 00:30 Kyiv window and 23:55/midnight boundary.
- **Rollback Strategy:** Revert timezone helper.
- **Verification:** Pending assigned wave

### V5-024 — Multi-day academic session events (endDate) truncated to start date in session interval & summary calculations
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 3 (V5.08 UX/Parser) | **Commit:** `N/A` | **Commit:** `7aecb09`
- **Severity:** `P2` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Academic Integrity
- **Affected Files & Lines:** `src/utils/academicCalendar.ts:344-354,370-381`
- **Evidence:** isDateInConfirmedSessionInterval() and computeAcademicSessionSummary() ignore `event.endDate`, prematurely flagging active multi-day credit/exam windows as overdue or outside_session.
- **Reproduction:** Evaluate confirmed event `{ date: '2026-12-14', endDate: '2026-12-18' }` on `2026-12-16` -> marked overdue & outside_session.
- **Root Cause:** Comparing against `e.date` instead of `effectiveEnd = e.endDate >= e.date ? e.endDate : e.date`.
- **User Impact:** Ongoing multi-day credits/exams appear overdue.
- **Security & Data Integrity Impact:** Inaccurate session summary state.
- **Proposed Remediation:** Use effectiveEnd in both functions and add unit test coverage.
- **Dependencies:** None | **Regression Risk:** Low
- **Acceptance Criteria:** Multi-day event on middle day is counted as upcoming/active and inside session interval.
- **Rollback Strategy:** Revert academicCalendar.ts.
- **Verification:** Pending assigned wave

### V5-025 — Concurrent GET /api/schedule refreshes can wipe or 2x duplicate schedule_entries in D1
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 1A (V5.06) | **Commit:** `4e16a3f`
- **Severity:** `P1` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Backend / Database
- **Affected Files & Lines:** `workers/api/src/routes/universities.ts:740-797,1059-1139`, `workers/api/migrations/0001_initial.sql:64-83`
- **Evidence:** handleGetSchedule inserts rows with random UUID PKs and `updated_at = now`, then deletes `WHERE updated_at != now`, with no in-flight dedup and no UNIQUE(group_id, lesson_id, lesson_date). Two overlapping refreshes either delete each other's rows (0 rows!) or, if `T1===T2`, permanently double all lessons.
- **Reproduction:** Fire two concurrent `GET /api/schedule?force=1` requests for the same group.
- **Root Cause:** Non-atomic insert-then-delete with random UUID PKs and timestamp equality filter.
- **User Impact:** Empty schedule or doubled lessons in UI and Push notifications.
- **Security & Data Integrity Impact:** D1 schedule cache corruption.
- **Proposed Remediation:** Add deterministic composite key / UNIQUE(group_id, lesson_id, lesson_date) with UPSERT, per-write generation UUID, and isolate-level in-flight deduplication.
- **Dependencies:** None | **Regression Risk:** Medium
- **Acceptance Criteria:** Concurrent refresh integration test leaves exact 1x lesson set in D1.
- **Rollback Strategy:** Revert universities.ts + D1 rollback if migration added.
- **Verification:** workers/api/tests/w1a06D1Concurrency.test.ts (3/3 PASS)

### V5-026 — Cron runNotificationCron exceeds Worker subrequest limits, loses pushes permanently on failure, and runs N+1 D1 queries
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 2 (V5.07 Backend/D1) | **Commit:** `N/A` | **Commit:** `7b99159, c1329f3`
- **Severity:** `P1` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Backend / Cron / Scalability
- **Affected Files & Lines:** `workers/api/src/push/scheduler.ts:686-687,937-962,1096-1126,1153-1187,1258-1265`, `workers/api/src/push/webPush.ts:114-142,250,292-317`
- **Evidence:** MAX_SUBSCRIPTIONS_PER_TICK=25 only chunks batches while processing ALL rows in one tick; dedup_key is committed BEFORE sendWebPushWithRetry (permanent loss if 50/1000 subrequest cap hit); N+1 per-subscription queries (~2,000+ D1 queries at 500 subs); VAPID JWK re-imported per push; res.body never cancelled.
- **Reproduction:** Trigger Cron at 08:00 Kyiv with >50 active subscriptions (Free) or >500 (Paid).
- **Root Cause:** Unbounded single-tick fanout, pre-send dedup commit, missing batch queries and VAPID key caching.
- **User Impact:** Silent permanent loss of morning/evening/lesson push notifications as user base grows.
- **Security & Data Integrity Impact:** High D1/Worker cost and degraded notification reliability.
- **Proposed Remediation:** Cache VAPID CryptoKey + per-origin JWT per tick; batch attendance/profile queries via `IN (...)`; cancel `res.body`; enforce subrequest budget and allow retry on local/transient failures (or Cloudflare Queues).
- **Dependencies:** V5-007, V5-027 | **Regression Risk:** Medium
- **Acceptance Criteria:** Load simulation at 500 users runs in <2s with O(batches) D1 reads, cached VAPID key, and 0 lost deliveries under subrequest cap.
- **Rollback Strategy:** wrangler rollback to previous Worker version.
- **Verification:** Pending assigned wave

### V5-027 — Zero AbortSignal.timeout() on all 5 server-side fetch() calls (LNU CGI, Web Push, Academic Monitor)
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 1B (V5.07 Security) | **Commit:** `N/A` | **Commit:** `3e28782`
- **Severity:** `P1` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Backend / Reliability
- **Affected Files & Lines:** `src/integrations/universities/lnu/lnuAdapter.ts:163,239,346`, `workers/api/src/push/webPush.ts:250`, `workers/api/src/routes/academic.ts:471`
- **Evidence:** All 5 outbound server-side fetch() calls lack AbortSignal.timeout(). A hanging LNU server bypasses stale-cache fallback; a hanging push endpoint stalls sequential release dispatch leaving deliveries stuck in `pending` forever.
- **Reproduction:** Mock a blackhole upstream TCP endpoint -> Worker hangs until edge timeout instead of falling back to cache.
- **Root Cause:** Missing request timeout signals on outbound fetches.
- **User Impact:** App fails to load cached schedule during LNU hangs; release pushes stall.
- **Security & Data Integrity Impact:** Resource exhaustion / Cron & dispatch DoS.
- **Proposed Remediation:** Pass `AbortSignal.timeout(8000)` for LNU fetches and `AbortSignal.timeout(5000)` for Web Push and academic HEAD checks.
- **Dependencies:** None | **Regression Risk:** Low
- **Acceptance Criteria:** Timeout unit tests confirm stale-cache fallback triggers within 8s and slow push aborts within 5s.
- **Rollback Strategy:** Revert signal parameter.
- **Verification:** Pending assigned wave

### V5-028 — Unbounded D1 table growth with zero TTL/retention cleanup across 4 tables (live prod DB already 7.45 MB)
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 2 (V5.07 Backend/D1) | **Commit:** `N/A` | **Commit:** `7b99159`
- **Severity:** `P1` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Database / Cost / Security
- **Affected Files & Lines:** `workers/api/migrations/0001_initial.sql:88-104`, `workers/api/migrations/0002_push_notifications.sql:38-48`, `workers/api/migrations/0011_academic_calendar_session.sql:85-94`
- **Evidence:** Zero DELETE statements exist anywhere in workers/api/src/ for `rate_limit_buckets`, `notification_logs`, `schedule_sync_logs`, or `academic_notification_deliveries`. Live read-only check shows `uni-schedule-db` is already 7.45 MB (7,815,168 bytes).
- **Reproduction:** Grep `DELETE FROM` across `workers/api/src/**` -> only push_subscriptions and schedule_entries are ever deleted.
- **Root Cause:** No scheduled retention/pruning job.
- **User Impact:** Gradual D1 latency degradation and storage/billing exhaustion.
- **Security & Data Integrity Impact:** Distributed IP traffic can grow rate_limit_buckets unboundedly.
- **Proposed Remediation:** Add daily retention cleanup in Cron (preserving `history_backfill:%` markers in schedule_sync_logs) + indexes on reset_at and sent_at.
- **Dependencies:** V5-029 | **Regression Risk:** Low
- **Acceptance Criteria:** Daily cleanup deletes expired rows without touching history_backfill markers; verified on local D1 test.
- **Rollback Strategy:** Disable cleanup branch in Cron.
- **Verification:** Pending assigned wave

### V5-029 — Missing D1 indexes causing full/user-wide scans in attendance sync, academic Cron, and push Cron
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 2 (V5.07 Backend/D1) | **Commit:** `N/A` | **Commit:** `f030064`
- **Severity:** `P2` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Database / Performance
- **Affected Files & Lines:** `workers/api/src/routes/attendance.ts:80-82,224-227`, `workers/api/src/push/scheduler.ts:952-958,998-1003`, `workers/api/migrations/0003_attendance_sync.sql:14-15`, `workers/api/migrations/0011_academic_calendar_session.sql:38-45`
- **Evidence:** attendance_records lacks index on `(user_id, server_updated_at)`; academic_events cron query omits `scope_type = 'group'` so SQLite cannot use `idx_academic_events_group_date(university_id, scope_type, group_id, event_date)`; push_subscriptions lacks `(fail_count, created_at)` index.
- **Reproduction:** Run EXPLAIN QUERY PLAN on the 3 queries in SQLite/D1.
- **Root Cause:** Queries evolved in later migrations without matching composite indexes.
- **User Impact:** Higher D1 latency and row-read consumption at scale.
- **Security & Data Integrity Impact:** D1 quota exhaustion risk.
- **Proposed Remediation:** Add migration `0012_indexes_and_hygiene.sql` with composite indexes and add `AND scope_type = 'group'` to scheduler.ts:1001.
- **Dependencies:** None | **Regression Risk:** Low
- **Acceptance Criteria:** EXPLAIN QUERY PLAN confirms index seeks on all 3 queries; staging D1 migration succeeds.
- **Rollback Strategy:** Drop indexes (zero data impact).
- **Verification:** Pending assigned wave

### V5-030 — Full-table scan of university_groups (up to 5,000 rows) on group search & unknown group lookups + no per-user device cap
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 2 (V5.07 Backend/D1) | **Commit:** `N/A` | **Commit:** `f030064`
- **Severity:** `P2` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Database / Abuse Resistance
- **Affected Files & Lines:** `workers/api/src/routes/universities.ts:280-335,518-535,936-953`, `workers/api/src/routes/authDevices.ts:88-122`
- **Evidence:** handleGetGroups fetches all rows in university_groups with no Cache-Control; unknown group typos in /api/schedule fall back to selecting ALL university_groups rows (~300k D1 row reads/min at 60 req/min); handleLinkDevice imposes no max active devices per user.
- **Reproduction:** Call GET /api/schedule?universityId=lnu&group=INVALID_123 -> scans entire university_groups table.
- **Root Cause:** JS-side homoglyph scanning instead of indexed normalized column + missing device cap.
- **User Impact:** Slower group search and D1 Free-tier quota risk.
- **Security & Data Integrity Impact:** Easy D1 read-quota exhaustion via invalid group queries or unbounded device linking.
- **Proposed Remediation:** Add indexed `group_name_norm` column, push SQL filters & Cache-Control: public, max-age=300 on catalog routes, and cap active devices/user (e.g., 10).
- **Dependencies:** V5-029 | **Regression Risk:** Low
- **Acceptance Criteria:** Unknown group lookup is O(1) indexed; device link #11 returns 429/400.
- **Rollback Strategy:** Revert route changes.
- **Verification:** Pending assigned wave

### V5-031 — Backend sync/concurrency gaps: academic completions lack clock-skew clamp; push subscription & prefs TOCTOU races; release cutoff freeze & dispatch batch overflow
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 2 (V5.07 Backend/D1) | **Commit:** `N/A` | **Commit:** `c421bb4`
- **Severity:** `P2` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Backend / Concurrency
- **Affected Files & Lines:** `workers/api/src/routes/academic.ts:392-405`, `workers/api/src/routes/push.ts:218-256,332-558`, `workers/api/src/routes/releases.ts:12,208-230,355-378,502-547`
- **Evidence:** (1) academic.ts:392 stores raw updatedAt without UTC normalization/clamping (future date permanently locks LWW). (2) push.ts:218-256 checks endpoint ownership in separate SELECT before ON CONFLICT DO UPDATE without `WHERE user_id = excluded.user_id`. (3) push.ts:332-558 overwrites all 19 preference columns on partial PUT. (4) releases.ts:225 freezes eligibility_cutoff_at across unpublish/republish; default dispatch batch=50 overflows 50-subrequest Free limit on 410 failover.
- **Reproduction:** Send future updatedAt to PUT /api/academic/completions; send concurrent PUTs to /api/notifications/preferences; unpublish/republish a release.
- **Root Cause:** Missing shared timestamp clamping, atomic SQL WHERE guards, and subrequest headroom.
- **User Impact:** Stuck academic completions, lost rapid preference toggles, or excluded release-push subscribers.
- **Security & Data Integrity Impact:** Concurrent push endpoint hijack window (TOCTOU) and permanent LWW lockout.
- **Proposed Remediation:** Reuse clampClientTimestamp in academic.ts; add atomic `WHERE push_subscriptions.user_id = excluded.user_id`; use SQL COALESCE on partial pref updates; clear eligibility_cutoff_at on draft and cap dispatch batch to 25.
- **Dependencies:** None | **Regression Risk:** Low
- **Acceptance Criteria:** Backend unit tests cover future-timestamp clamping, atomic endpoint ownership, concurrent partial pref updates, and cutoff reset.
- **Rollback Strategy:** Revert route handlers.
- **Verification:** Pending assigned wave

### V5-032 — Every authenticated GET triggers 2 synchronous D1 writes; silent catch{} hides 500s/Cron errors; unwired academic freshness monitor
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 2 (V5.07 Backend/D1) | **Commit:** `N/A` | **Commit:** `c421bb4`
- **Severity:** `P2` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Backend / Observability / Cost
- **Affected Files & Lines:** `workers/api/src/security.ts:179-184,200-210`, `workers/api/src/index.ts:365-373`, `workers/api/src/push/scheduler.ts:1253-1255`, `workers/api/src/routes/academic.ts:432-509`, `workers/api/src/push/scheduler.ts:857-898`
- **Evidence:** authenticateRequest updates `user_devices.last_seen_at` synchronously on every GET (+ rate_limit write = 2 writes/GET). index.ts:365 & scheduler.ts:1253 swallow errors with bare `catch {}` and zero console.error. checkAcademicSourcesFreshness & evaluateAcademicChangeNotificationsForUser have 0 call sites.
- **Reproduction:** Inspect security.ts:179, index.ts:365, and grep call sites for checkAcademicSourcesFreshness.
- **Root Cause:** Unthrottled last_seen_at writes, missing structured error logging, and incomplete v4.3.3 Cron wiring.
- **User Impact:** 2x faster D1 write-quota burn; blind production debugging; academicChangeEnabled toggle has no live delivery path.
- **Security & Data Integrity Impact:** Blind spots in incident response.
- **Proposed Remediation:** Throttle last_seen_at updates to once per 15 min via `WHERE last_seen_at < ?`; log sanitized error name/message/route with console.error; decide whether to wire or hide academicChangeEnabled.
- **Dependencies:** None | **Regression Risk:** Low
- **Acceptance Criteria:** Repeated GETs within 15 min perform 0 last_seen_at writes; unhandled errors emit sanitized structured logs.
- **Rollback Strategy:** Revert security/index logging edits.
- **Verification:** Pending assigned wave

### V5-033 — Settings Reset modal promises to keep selected group, but destroys universityProfile and forces builtin ФЕП-33с
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 3 (V5.08 UX/Parser) | **Commit:** `N/A` | **Commit:** `2cd3586`
- **Severity:** `P1` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Frontend / UX Bug
- **Affected Files & Lines:** `src/components/settings/SettingsView.tsx:417-420`, `src/hooks/useSettings.ts:328-335`, `src/App.tsx:493-518`
- **Evidence:** Modal copy states 'Обрана група, відвідуваність, нотатки та дедлайни залишаться без змін', but resetSettings() sets `{ ...DEFAULT_SETTINGS, scheduleSourceMode: 'builtin' }`, wiping universityProfile, selectedElectives, selectedTrack, and selectedParallelGroups.
- **Reproduction:** Configure any non-ФЕП-33с live group -> Settings -> Скинути параметри профілю -> confirm -> group is wiped to ФЕП-33с.
- **Root Cause:** resetSettings() does not preserve universityProfile/scheduleSourceMode from settingsRef.current.
- **User Impact:** Non-ФЕП-33с students unexpectedly lose their university/group schedule.
- **Security & Data Integrity Impact:** Unintended loss of user profile configuration.
- **Proposed Remediation:** Preserve scheduleSourceMode, universityProfile, selectedElectives, selectedTrack, and selectedParallelGroups inside resetSettings() to match the modal promise.
- **Dependencies:** None | **Regression Risk:** Low
- **Acceptance Criteria:** Unit test confirms resetSettings() preserves live universityProfile while resetting theme/subgroup/department defaults.
- **Rollback Strategy:** Revert useSettings.ts.
- **Verification:** Pending assigned wave

### V5-034 — DeadlinesView hardcodes static ФЕП-33с scheduleData instead of active group schedule
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 3 (V5.08 UX/Parser) | **Commit:** `N/A` | **Commit:** `2cd3586`
- **Severity:** `P1` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Frontend / Functional Bug
- **Affected Files & Lines:** `src/components/deadlines/DeadlinesView.tsx:10-14,38-46,69-75`, `src/App.tsx:1017-1025`
- **Evidence:** getAllScheduleSubjects() iterates over hardcoded `scheduleData` (ФЕП-33с) and App.tsx never passes `scheduleSource.schedule` to `<DeadlinesView>`.
- **Reproduction:** Select any non-ФЕП-33с group -> open Дедлайни -> Додати дедлайн -> open Дисципліна dropdown -> shows ФЕП-33с subjects.
- **Root Cause:** DeadlinesView was missed during live multi-group migration.
- **User Impact:** All non-ФЕП-33с students see wrong subjects when adding deadlines.
- **Security & Data Integrity Impact:** None.
- **Proposed Remediation:** Pass active `scheduleSource.schedule` (and dated lessons) from App.tsx into DeadlinesView.
- **Dependencies:** None | **Regression Risk:** Low
- **Acceptance Criteria:** Deadlines subject picker lists subjects from active live group; verified by unit test.
- **Rollback Strategy:** Revert DeadlinesView prop.
- **Verification:** Pending assigned wave

### V5-035 — W01-B swipe-to-dismiss wasDismissedBySwipeRef exit optimization is dead under AnimatePresence (~400ms phantom exit & touch block)
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 3 (V5.08 UX/Parser) | **Commit:** `N/A` | **Commit:** `2cd3586`
- **Severity:** `P1` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Frontend / UX / Gestures
- **Affected Files & Lines:** `src/components/ui/ModalDrawer.tsx:205-212`, `src/components/ui/PremiumSelect.tsx:378-388`, `src/hooks/useBottomSheetSwipe.ts:113,356,375`
- **Evidence:** wasDismissedBySwipeRef is mutated without a React render before parent flips `open` to false. AnimatePresence retains the previously rendered element whose `exit` prop is always `panelVariants.exit` (~400ms spring) while fixed inset-0 overlay intercepts taps.
- **Reproduction:** On mobile, swipe down to dismiss ModalDrawer or PremiumSelect and immediately tap a schedule card -> first tap is swallowed for ~400ms.
- **Root Cause:** Reading a mutable ref directly in JSX `exit` prop instead of passing `custom` variant function to AnimatePresence.
- **User Impact:** UI feels unresponsive for ~400ms right after swipe-to-dismiss.
- **Security & Data Integrity Impact:** None.
- **Proposed Remediation:** Use AnimatePresence `custom` with functional `exit` variant + `pointer-events-none` on exiting overlay.
- **Dependencies:** None | **Regression Risk:** Medium
- **Acceptance Criteria:** Swipe-dismiss immediately releases pointer events and exits in <=16ms without replaying spring exit.
- **Rollback Strategy:** Revert ModalDrawer/PremiumSelect exit prop.
- **Verification:** Pending assigned wave

### V5-036 — Nested Escape closes outer ModalDrawer instead of inner PremiumSelect + missing focus trap in mobile PremiumSelect
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 3 (V5.08 UX/Parser) | **Commit:** `N/A` | **Commit:** `2cd3586`
- **Severity:** `P1` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Frontend / Accessibility
- **Affected Files & Lines:** `src/components/ui/ModalDrawer.tsx:119-124,150`, `src/components/ui/PremiumSelect.tsx:154-197,391-399`
- **Evidence:** Both ModalDrawer and PremiumSelect attach document keydown listeners; ModalDrawer registers first and closes the outer modal on Escape. Mobile PremiumSelect `role='dialog' aria-modal='true'` has no initial focus or Tab focus trap.
- **Reproduction:** Open PremiumSelect inside ModalDrawer -> press Escape -> entire ModalDrawer closes.
- **Root Cause:** Uncoordinated document-level keydown listeners without a top-most overlay stack.
- **User Impact:** Keyboard/screen-reader users lose unsaved form state on Escape and tab behind open dialogs.
- **Security & Data Integrity Impact:** None.
- **Proposed Remediation:** Introduce a lightweight shared overlay stack (only top-most overlay handles Escape/scroll-lock) and add focus trap to mobile PremiumSelect.
- **Dependencies:** None | **Regression Risk:** Low
- **Acceptance Criteria:** Escape closes only inner PremiumSelect; Tab stays trapped inside mobile PremiumSelect dialog.
- **Rollback Strategy:** Revert overlay stack.
- **Verification:** Pending assigned wave

### V5-037 — 'Clear All Data on Device' omits academicCompletions and fails to clear/tombstone attendance sync (data resurrects)
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 3 (V5.08 UX/Parser) | **Commit:** `N/A` | **Commit:** `2cd3586`
- **Severity:** `P2` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Frontend / Data Integrity / Sync
- **Affected Files & Lines:** `src/App.tsx:762-766`, `src/hooks/useAttendance.ts:247-249`, `src/services/attendanceSync.ts:26-27`
- **Evidence:** handleClearAll() never clears academicCalendar.completions; clearRecords() calls setRecords([]) without clearing ATTENDANCE_QUEUE_KEY / ATTENDANCE_LAST_SYNC_KEY or enqueueing delete tombstones, so reload pulls server attendance back.
- **Reproduction:** With synced attendance + academic completions -> click 'Очистити всі дані на пристрої' -> reload online -> old attendance reappears and completions remain.
- **Root Cause:** clearRecords bypasses sync queue/metadata cleanup and handleClearAll predates academicCompletions.
- **User Impact:** Cleared user data unexpectedly resurrects on reload.
- **Security & Data Integrity Impact:** Privacy surprise when wiping a shared/old device.
- **Proposed Remediation:** Clear academicCompletions in handleClearAll and either reset local sync keys/token (for local-only device wipe) or enqueue tombstones via replaceRecords([]).
- **Dependencies:** None | **Regression Risk:** Low
- **Acceptance Criteria:** After 'Clear All Data' + online reload, attendance, notes, deadlines, and academic completions remain empty.
- **Rollback Strategy:** Revert handleClearAll/clearRecords.
- **Verification:** Pending assigned wave

### V5-038 — Frontend UX/a11y/arch P2 issues: SidebarNav hardcoded ФЕП-33с badge, ArrowKey leak behind modals, unmemoized hook returns, impure state updaters, <44px touch targets
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 3 (V5.08 UX/Parser) | **Commit:** `N/A` | **Commit:** `2cd3586`
- **Severity:** `P2` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Frontend / UX / Architecture
- **Affected Files & Lines:** `src/components/layout/SidebarNav.tsx:157`, `src/components/schedule/ScheduleView.tsx:237-267`, `src/components/ui/SegmentedControl.tsx:82-88`, `src/hooks/useScheduleSource.ts:700-736`, `src/hooks/useAcademicCalendar.ts:251-379`, `src/App.tsx:520-526`, `src/components/ui/ModalDrawer.tsx:280`, `src/components/layout/AppShell.tsx:151`, `src/components/settings/NotificationsSettingsSection.tsx:271-380`
- **Evidence:** (1) SidebarNav:157 shows 'ФЕП-33с' during onboarding/manual mode. (2) ScheduleView ArrowLeft/Right fires behind open modals and on SegmentedControl radio keys. (3) useScheduleSource & useAcademicCalendar return fresh object literals every render, busting App.tsx memos. (4) setTabDirection/writeStorage called inside setState updaters (double-invoked in StrictMode). (5) Close button (32px), theme toggle (36px), notification checkboxes (16px), ViewportMigrationCard dismiss (28px) are <44px.
- **Reproduction:** Inspect desktop onboarding sidebar; press ArrowRight on Day/Week toggle; measure mobile touch targets.
- **Root Cause:** Accumulated incremental UI/hook drift without strict a11y/memo lint checks.
- **User Impact:** Misleading onboarding label, unexpected date jumps, unnecessary re-renders, and mis-taps on mobile.
- **Security & Data Integrity Impact:** None.
- **Proposed Remediation:** Fix SidebarNav mode branches; guard Arrow keys on modal/radiogroup; memoize hook return objects; move side effects out of setState updaters; expand mobile touch targets to >=44x44px.
- **Dependencies:** None | **Regression Risk:** Low
- **Acceptance Criteria:** All 5 items verified via unit/component tests and Playwright mobile/desktop checks.
- **Rollback Strategy:** Revert individual UI commits.
- **Verification:** Pending assigned wave

### V5-039 — Update Banner deadlock on first-visit sessions (hadControllerAtMount blocks user-confirmed reload)
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 1A (V5.06) | **Commit:** `47abda0`
- **Severity:** `P1` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** PWA / Service Worker
- **Affected Files & Lines:** `src/hooks/useOnlineStatus.ts:105-127,146-159`, `public/sw.js:60-66`
- **Evidence:** handleControllerChange checks `if (!hadControllerAtMount) return;` BEFORE `userRequestedUpdateRef.current`. On a fresh install where SW v39 claims the tab and later v40 arrives, tapping 'Оновити' activates v40, deletes rozklad-assets-v39, and NEVER reloads the page -> lazy routes crash with chunk load errors.
- **Reproduction:** Fresh browser tab (no initial SW) -> v39 claims -> deploy v40 -> tap 'Оновити' -> page does not reload and lazy tabs fail.
- **Root Cause:** Immutable mount-time `hadControllerAtMount` flag takes precedence over explicit `userRequestedUpdateRef.current`.
- **User Impact:** Broken app update on first-install sessions leading to crashed lazy views.
- **Security & Data Integrity Impact:** None.
- **Proposed Remediation:** Check `if (userRequestedUpdateRef.current)` before `!hadControllerAtMount` and add a 2.5s fallback reload timer if controllerchange stalls.
- **Dependencies:** None | **Regression Risk:** Low
- **Acceptance Criteria:** Unit test verifies user-confirmed applyUpdate() reloads even when `hadControllerAtMount === false`.
- **Rollback Strategy:** Revert useOnlineStatus.ts.
- **Verification:** tests/unit/w1a07PwaUpdateLifecycle.test.ts (4/4 PASS)

### V5-040 — Unchunked attendance sync permanently poisons queue when >500 mutations or lessonId >128 chars
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 1A (V5.06) | **Commit:** `5e1b773`
- **Severity:** `P1` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Sync / Offline / Backup
- **Affected Files & Lines:** `src/services/attendanceSync.ts:172-206`, `src/utils/backup.ts:36,198`, `workers/api/src/routes/attendance.ts:7,119,129-136,163-165`
- **Evidence:** attendanceSync sends all queued mutations in 1 unchunked POST /api/attendance/sync and keeps the entire queue on HTTP 400. Backend rejects >500 mutations, >128 KiB body, or lessonId >128 chars, while backup.ts allows 5,000 records and 200-char lessonIds.
- **Reproduction:** Import a backup with 501 attendance records -> sync returns HTTP 400 forever and blocks all subsequent toggles.
- **Root Cause:** No client batch chunking and mismatched client vs server validation limits.
- **User Impact:** Permanent attendance sync failure for heavy users or post-backup restores.
- **Security & Data Integrity Impact:** Unbounded offline queue growth; cross-device sync permanently broken.
- **Proposed Remediation:** Chunk sync requests to <=250 mutations (<96 KiB) advancing queue per chunk; align backup lessonId limit to 128 chars; quarantine permanently invalid 400 items.
- **Dependencies:** None | **Regression Risk:** Low
- **Acceptance Criteria:** Syncing 1,200 queued attendance mutations succeeds in 5 chunks with 0 queue leftovers.
- **Rollback Strategy:** Revert attendanceSync.ts.
- **Verification:** tests/unit/w1a08AttendanceQueue.test.ts (3/3 PASS)

### V5-041 — Stale recordsRef.current passed synchronously to syncAttendanceWithServer can wipe newly toggled/imported attendance
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 1A (V5.06) | **Commit:** `710b356`
- **Severity:** `P1` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Sync / Data Integrity
- **Affected Files & Lines:** `src/hooks/useAttendance.ts:65-83,125-134,162-171,210-242`, `src/services/attendanceSync.ts:149-162,213-231`
- **Evidence:** toggleAttendance/setAttendance/replaceRecords/mergeRecords call setRecords(...) then immediately call triggerSync() synchronously in the same tick, passing pre-update `recordsRef.current`. Also `activeAttendanceSyncPromise` chaining does not update the guard ref on 3+ rapid calls.
- **Reproduction:** Toggle or mergeRecords() while online when sync returns -> setRecords(res.records) merges against pre-update recordsRef.current after sent mutations are stripped from remainingQueue, reverting the local change.
- **Root Cause:** Reading render-time ref before React state commit instead of merging inside functional `setRecords(latest => ...)`.
- **User Impact:** Silent loss/reversion of local attendance toggles or imported records.
- **Security & Data Integrity Impact:** User attendance data loss.
- **Proposed Remediation:** Merge remote records inside functional `setRecords(latest => mergeAttendanceWithRemote(latest, remote, remainingQueue))` and serialize sync with a proper single-flight `pendingResync` flag.
- **Dependencies:** V5-040 | **Regression Risk:** Medium
- **Acceptance Criteria:** Unit test with concurrent toggles + mock async sync proves zero reverted records.
- **Rollback Strategy:** Revert useAttendance.ts / attendanceSync.ts.
- **Verification:** tests/unit/w1a09StaleAttendanceRace.test.ts (2/2 PASS)

### V5-042 — SW cache bucket mismatch (/manifest.json & /icons/* precached in SHELL_CACHE, fetched from ASSET_CACHE) & network-first HTML split-brain
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 3 (V5.08 UX/Parser) | **Commit:** `N/A` | **Commit:** `7aecb09`
- **Severity:** `P2` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** PWA / Offline
- **Affected Files & Lines:** `public/sw.js:8-13,34,40-42,139-156,273-286`
- **Evidence:** install caches /manifest.json and /icons/* into SHELL_CACHE, but fetch routes them to ASSET_CACHE (504 offline if unvisited online). handleNavigation overwrites active SW's SHELL_CACHE HTML from network before new SW activates, causing offline lazy chunk 404s.
- **Reproduction:** Install SW v39, go offline immediately, request /manifest.json or /offline.html icon -> 504.
- **Root Cause:** Mismatched cache name constants and non-atomic HTML cache overwrite.
- **User Impact:** Offline icon/manifest 504s and broken lazy tabs offline during deploy window.
- **Security & Data Integrity Impact:** None.
- **Proposed Remediation:** Align /manifest.json & /icons/* cache bucket in sw.js and serve precached index.html atomically per SW revision (increment SW revision).
- **Dependencies:** None | **Regression Risk:** Medium
- **Acceptance Criteria:** Offline E2E verifies /manifest.json, /icons/icon-192.png, and all lazy tabs load 200 offline immediately after fresh install.
- **Rollback Strategy:** Increment SW revision with reverted fetch handler.
- **Verification:** Pending assigned wave

### V5-043 — Synchronous URL.revokeObjectURL() right after link.click() breaks JSON download on iOS Safari / WebKit
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 3 (V5.08 UX/Parser) | **Commit:** `N/A` | **Commit:** `7aecb09, e3849c1`
- **Severity:** `P2` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** PWA / iOS / Backup
- **Affected Files & Lines:** `src/components/settings/BackupSection.tsx:191-202`
- **Evidence:** handleDownloadJson calls `link.click(); document.body.removeChild(link); URL.revokeObjectURL(url);` synchronously on the same tick. iOS WebKit initiates blob downloads asynchronously after the handler returns.
- **Reproduction:** Tap 'Завантажити JSON' on iOS Safari / standalone PWA -> blob URL revoked before WebKit reads it.
- **Root Cause:** Immediate synchronous object URL revocation.
- **User Impact:** Backup download can fail silently on iOS, breaking the Share Sheet fallback path.
- **Security & Data Integrity Impact:** Impedes user data portability on iOS.
- **Proposed Remediation:** Defer `URL.revokeObjectURL(url)` with `setTimeout(..., 10000)`.
- **Dependencies:** None | **Regression Risk:** Low
- **Acceptance Criteria:** JSON download succeeds reliably on physical iOS Safari & standalone PWA.
- **Rollback Strategy:** Revert 1-line timer.
- **Verification:** Pending assigned wave

### V5-044 — Legacy v1 undated backup records overwrite newer dated local attendance records during Merge
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 3 (V5.08 Safe Migration) | **Commit:** `N/A` | **Commit:** `e3849c1`
- **Severity:** `P2` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Backup / Data Integrity
- **Affected Files & Lines:** `src/utils/backup.ts:1164-1174`
- **Evidence:** `if (Number.isNaN(currentTime) || Number.isNaN(incomingTime)) return true;` causes an incoming v1 record with `updatedAt: undefined` to overwrite a newer local record that has a valid ISO `updatedAt`.
- **Reproduction:** Merge v1 backup `[{lessonId:'L1', date:'2026-11-10', status:'absent'}]` into local `present` record dated `2026-12-01` -> overwritten to `absent`.
- **Root Cause:** Missing incoming timestamp treated as winning over valid current timestamp.
- **User Impact:** Silent attendance regression when merging legacy v1 backups.
- **Security & Data Integrity Impact:** Data integrity regression.
- **Proposed Remediation:** Return `false` when `!Number.isNaN(currentTime) && Number.isNaN(incomingTime)`.
- **Dependencies:** None | **Regression Risk:** Low
- **Acceptance Criteria:** Unit test confirms dated local record wins over undated incoming v1 record.
- **Rollback Strategy:** Revert condition.
- **Verification:** Pending assigned wave

### V5-045 — Safe Migration crash recovery runs AFTER React hydration without rehydrating state — corrupted state overwrites recovered localStorage
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 3 (V5.08 Safe Migration) | **Commit:** `N/A` | **Commit:** `e3849c1`
- **Severity:** `P1` | **Confidence:** `High` | **Baseline:** `safe-migration-candidate (8999fbc)` | **Domain:** Safe Migration / Data Integrity
- **Affected Files & Lines:** `src/main.tsx:10-25`, `src/App.tsx:580-588`, `src/utils/backupRecovery.ts:214-259`
- **Evidence:** recoverInterruptedImportIfNeeded() runs inside a late App.tsx useEffect AFTER useSettings/useAttendance/useNotes/useDeadlines/useAcademicCalendar already hydrated partial localStorage. It shows a reassurance toast without updating React state, so the next state update/sync writes partial data back over recovered localStorage.
- **Reproduction:** Seed `uni_schedule_import_recovery_v1` + half-written attendance in localStorage -> reload -> toast says restored, UI shows partial data, next sync destroys recovered data.
- **Root Cause:** Running crash recovery in post-mount React effect instead of synchronously before React root creation.
- **User Impact:** Crash recovery fails in real interrupted-import scenarios while telling the user data is safe.
- **Security & Data Integrity Impact:** User data loss after mid-import crash.
- **Proposed Remediation:** Invoke `recoverInterruptedImportIfNeeded()` synchronously in `src/main.tsx` before `renderApp()` and pass recovery result via in-memory flag for the post-mount toast.
- **Dependencies:** V5-013 | **Regression Risk:** Low
- **Acceptance Criteria:** E2E test with pre-seeded recovery journal proves UI immediately renders pre-import snapshot and survives subsequent sync.
- **Rollback Strategy:** Keep Safe Migration unmerged until fixed.
- **Verification:** Pending assigned wave

### V5-046 — ViewportMigrationCard self-unmounts on tap/focus and never recovers due to spanMs < 500ms without follow-up timer
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 3 (V5.08 Safe Migration) | **Commit:** `N/A` | **Commit:** `e3849c1`
- **Severity:** `P1` | **Confidence:** `High` | **Baseline:** `safe-migration-candidate (8999fbc)` | **Domain:** Safe Migration / iOS UX
- **Affected Files & Lines:** `src/utils/viewportCapability.ts:129-149,272-304`, `src/components/settings/ViewportMigrationCard.tsx:19-29`
- **Evidence:** useViewportCapability attaches recordSample to focusin/focusout/resize with only two mount-time timers (1600ms, 2300ms). Any tap/focus within 500ms of another sample yields `spanMs < 500`, flipping status to TRANSIENT_VIEWPORT with no follow-up timer -> card unmounts permanently. Also includes iPad Split View via isIosDevice().
- **Reproduction:** On restricted iOS viewport, wait 2.3s for card to render, tap 'Інструкція перенесення' or any two controls within 500ms -> card vanishes permanently.
- **Root Cause:** Comparing only `samples[len-1]` vs `samples[len-2]` without debounced recheck timer.
- **User Impact:** Migration hint disappears mid-tap on the exact target iPhones.
- **Security & Data Integrity Impact:** None.
- **Proposed Remediation:** Only sample focus when isTextInputFocused() changes; schedule +600ms recheck timer on transient samples; compare against most recent sample >=500ms earlier; exclude iPad.
- **Dependencies:** None | **Regression Risk:** Low
- **Acceptance Criteria:** Unit + Playwright tests confirm card stays mounted across rapid taps/focus events and recovers after keyboard close.
- **Rollback Strategy:** Keep Safe Migration unmerged until fixed.
- **Verification:** Pending assigned wave

### V5-047 — False-positive 'Restored from Backup' push banner flashes on every Settings visit & misattributes expired subscriptions
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 3 (V5.08 Safe Migration) | **Commit:** `N/A` | **Commit:** `e3849c1`
- **Severity:** `P1` | **Confidence:** `High` | **Baseline:** `safe-migration-candidate (8999fbc)` | **Domain:** Safe Migration / UX
- **Affected Files & Lines:** `src/components/settings/NotificationsSettingsSection.tsx:36,57-72,163-181`
- **Evidence:** `isSubscribed` initializes to `false` while `getCurrentPushSubscription()` resolves asynchronously; line 163 renders `Параметри сповіщень відновлено з резервної копії` whenever `prefs.enabled && !isSubscribed`.
- **Reproduction:** Enable Push -> navigate away and back to Settings -> backup-restored banner flashes on every visit.
- **Root Cause:** Inferring backup restoration from `prefs.enabled && !isSubscribed` without loading state or explicit backup-import flag.
- **User Impact:** Confusing layout shift and misleading backup message for normal Push users.
- **Security & Data Integrity Impact:** None.
- **Proposed Remediation:** Track `isCheckingSubscription` state and gate backup-specific copy behind an explicit flag set only on backup import.
- **Dependencies:** None | **Regression Risk:** Low
- **Acceptance Criteria:** Normal Push users see 0 flash of backup banner on Settings navigation; imported users see it until re-subscribed.
- **Rollback Strategy:** Keep Safe Migration unmerged until fixed.
- **Verification:** Pending assigned wave

### V5-048 — Safe Migration P2 edge cases: QuotaExceeded rollback in-place failure, Replace leaks old optional settings, stale seenReleaseIds React state
- **Status:** `FIXED_LOCAL` | **Wave:** Wave 3 (V5.08 Safe Migration) | **Commit:** `N/A` | **Commit:** `e3849c1`
- **Severity:** `P2` | **Confidence:** `High` | **Baseline:** `safe-migration-candidate (8999fbc)` | **Domain:** Safe Migration / Data Integrity
- **Affected Files & Lines:** `src/utils/backupRecovery.ts:86-108,179-192`, `src/App.tsx:619-632,690-697,706-731`
- **Evidence:** (1) restoreStorageSnapshot overwrites keys in-place without removing newly grown keys first -> secondary QuotaExceededError during rollback. (2) applyBackupImport spreads `...settings` even in `replace` mode, leaking old universityProfile/electives/track/parallelGroups. (3) applyBackupImport writes `uni_schedule_seen_releases_v1` without calling `setSeenReleaseIds(nextSeen)`.
- **Reproduction:** Simulate tight quota with key size swap; Replace live profile with builtin backup; import seenReleases and check releaseState before reload.
- **Root Cause:** In-place rollback order, shared merge/replace settings spread, and omitted React state setter.
- **User Impact:** Partial rollback failure under tight quota, leaked old profile fields on Replace, stale unread badge.
- **Security & Data Integrity Impact:** Partial data corruption under tight storage quota.
- **Proposed Remediation:** Remove grown touched keys before restoring prevValues; construct clean settings object in replace mode; call setSeenReleaseIds(nextSeen).
- **Dependencies:** V5-045 | **Regression Risk:** Low
- **Acceptance Criteria:** Unit tests cover quota-swap rollback, clean Replace without field leaks, and immediate seenReleaseIds state sync.
- **Rollback Strategy:** Keep Safe Migration unmerged until fixed.
- **Verification:** Pending assigned wave

### V5-049 — Dead code & unused dependencies: clsx, tailwind-merge, cn.ts, SessionOverviewCard.tsx, useScrollCompact, duplicate /api/health, unused props/CSS
- **Status:** `OPEN` | **Wave:** Wave 4 (V5.09-V5.10) | **Commit:** `N/A`
- **Severity:** `P3` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** Architecture / Cleanup
- **Affected Files & Lines:** `package.json:15,19`, `src/utils/cn.ts`, `src/components/schedule/SessionOverviewCard.tsx`, `src/hooks/useScrollCompact.ts:236-239`, `src/components/ui/SegmentedControl.tsx:16`, `src/hooks/useTheme.ts:27`, `src/index.css:268-273,311-332`, `workers/api/src/index.ts:130-136`
- **Evidence:** 0 references across src/ and tests/ for clsx, tailwind-merge, cn.ts, SessionOverviewCard.tsx, useScrollCompact, layoutId prop, _isChristmas param, `@keyframes hybrid25-dome-reveal`, and duplicate `/api/health` route in routes[].
- **Reproduction:** Grep each symbol across repo.
- **Root Cause:** Iterative v4.x feature evolution without post-release pruning.
- **User Impact:** None directly; increases maintenance surface.
- **Security & Data Integrity Impact:** Unnecessary npm dependency footprint.
- **Proposed Remediation:** Remove dead code & unused deps in dedicated cleanup PR after Gate G1.
- **Dependencies:** None | **Regression Risk:** Low
- **Acceptance Criteria:** Typecheck, all unit/API tests, and build pass after pruning.
- **Rollback Strategy:** Revert cleanup PR.
- **Verification:** Pending assigned wave

### V5-050 — Brittle source-regex unit tests (8 files) & untested hooks/services + outdated docs/TESTING.md
- **Status:** `OPEN` | **Wave:** Wave 4 (V5.09-V5.10) | **Commit:** `N/A`
- **Severity:** `P3` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** QA / Testing
- **Affected Files & Lines:** `tests/unit/h01UpdateBannerLifecycle.test.ts:51`, `tests/unit/v442WinterPolish.test.ts:36-55`, `docs/TESTING.md:1-35`
- **Evidence:** h01UpdateBannerLifecycle.test.ts:51 hardcodes exact v4.4.2 build marker string (guaranteed to fail on v5.0.0 bump); 7 other tests regex-match JSX/CSS strings; useAttendance/useDeadlines/useNotes/pushClient lack direct unit tests; docs/TESTING.md still documents manual v3 esbuild one-liners.
- **Reproduction:** Read h01UpdateBannerLifecycle.test.ts:51 and docs/TESTING.md.
- **Root Cause:** Rapid hotfix regression checks written against source strings rather than runtime contracts.
- **User Impact:** None directly; slows refactoring and gives false confidence.
- **Security & Data Integrity Impact:** None.
- **Proposed Remediation:** Convert brittle regex checks to behavioral tests, add direct unit tests for core hooks/pushClient, and rewrite docs/TESTING.md.
- **Dependencies:** V5-002 | **Regression Risk:** Low
- **Acceptance Criteria:** Build marker bump does not break behavioral tests; docs/TESTING.md reflects real commands.
- **Rollback Strategy:** Revert test refactor.
- **Verification:** Pending assigned wave

### V5-051 — Minor PWA/API/domain hygiene: CHECK_OFFLINE_READY asset count, offline.html 'ФЕП-33с', BackupSection error hidden behind modal + Share MIME charset, minor Worker/attendance edges
- **Status:** `OPEN` | **Wave:** Wave 4 (V5.09-V5.10) | **Commit:** `N/A`
- **Severity:** `P3` | **Confidence:** `High` | **Baseline:** `both` | **Domain:** PWA / Backend / Domain
- **Affected Files & Lines:** `public/sw.js:83-95`, `public/offline.html:8,102`, `src/components/settings/BackupSection.tsx:210,307-316`, `workers/api/src/security.ts:133`, `workers/api/src/routes/attendance.ts:226`, `workers/api/src/push/scheduler.ts:228,261`, `src/utils/attendanceResolution.ts:4-7`, `src/hooks/useDeadlines.ts:178-191`
- **Evidence:** CHECK_OFFLINE_READY checks assetCache.keys().length >= expected instead of matching exact BUILD_PRECACHE_URLS; offline.html hardcodes 'Розклад ФЕП-33с'; BackupSection hides rollback error behind open ModalDrawer and appends `;charset=utf-8` to Share File MIME; parseJsonBody checks UTF-16 length; attendance pull `>` misses same-ms write; scheduler NULL department/elective drift; attendanceResolution omits `y->у`; useDeadlines overdueCount stale across midnight.
- **Reproduction:** Inspect listed file:line locations.
- **Root Cause:** Small accumulated edge cases across v4.x releases.
- **User Impact:** Minor UX/edge-case roughness.
- **Security & Data Integrity Impact:** Minimal.
- **Proposed Remediation:** Batch clean fixes during V5.08–V5.10 polish wave.
- **Dependencies:** None | **Regression Risk:** Low
- **Acceptance Criteria:** Each sub-item verified by targeted unit test.
- **Rollback Strategy:** Revert individual small fixes.
- **Verification:** Pending assigned wave
