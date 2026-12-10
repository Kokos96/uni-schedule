# Uni Schedule v5.0.0 — Master Progress Ledger (Post-Wave 5B.3)

- **Updated:** 2026-12-09
- **Current Phase:** **Wave 5B.3 COMPLETED (Local) — Awaiting Owner Gate — Wave 5B.3**
- **Production:** **UNTOUCHED** (`v4.4.2`, `a07777d79de0237aa612c121e30f8ec1362fe118`, SW39, `https://uni-schedule-opal.vercel.app`)

## Checkpoints Ledger
| Checkpoint | Branch / Tag | SHA | Status |
| :--- | :--- | :--- | :--- |
| Production Baseline | `main` / `origin/main` / `v4.4.2` | `a07777d79de0237aa612c121e30f8ec1362fe118` | FROZEN / LIVE |
| Wave 5 Independent Re-Audit | `v5/wave5-independent-reaudit` | `82145a00fb90a11b0516b85cdf201042d6c7f01a` | FROZEN |
| Wave 5B.1 Data Integrity | `v5/wave5b1-data-integrity` | `5d639e150cc3eb5406b079efb0a4cbfffedd94fb` | FROZEN (Cond. Accepted) |
| **Wave 5B.3 Academic/Parser/PWA** | **`v5/wave5b3-academic-parser-pwa`** | *(HEAD after docs commit)* | **OWNER GATE — WAVE 5B.3** |
| Isolated Toolchain Candidate | `v5/toolchain-upgrade-candidate` | `cff096ac6915c18e6c29803548697cd9d254e390` | ISOLATED |

## Global Tally (`64` findings)
- **`VERIFIED_FIXED_LOCAL`:** **`40/64`** (`+5` in Wave 5B.3)
- **`FIXED_LOCAL_AWAITING_REVERIFICATION`:** **`1/64`** (`V5-017` — `31940e3`)
- **`PARTIALLY_FIXED` / `OPEN`:** **`23/64`** (`P0: 0 | P1: 5 | P2: 11 | P3: 7` excluding `V5-017`)
- **Automated Tests:** **`366/366 PASS`** (`294` frontend + `72` backend)
- **Deferred Owner Issue:** **Wave 5C / Notion `U59`** (cross-faculty exams/credits diagnostics)

## Wave 5B.2 — Backend, D1, Cron & Device Integrity (2026-12-09)

- **Status:** COMPLETED LOCALLY — STOPPED AT OWNER GATE
- **Branch:** `v5/wave5b2-backend-d1-cron`
- **Tests:** **382/382 PASS** (`294` frontend + `88` backend); `vite build` `401.63 kB` raw / `117.30 kB` gzip.
- **Canonical Findings (`64` Total):** `VERIFIED_FIXED_LOCAL: 47` | `FIXED_LOCAL_AWAITING_REVERIFICATION: 1 (V5-030)` | `PARTIALLY_FIXED: 10` | `OPEN: 6` | `REOPENED: 0` (`P0: 0 | P1: 2 | P2: 10 | P3: 5`).
- **Contingency Hotfix:** `hotfix/v4.4.3-academic-2027` @ `480868380ad73c6dad6383765b060ac95e6e787a` (verified locally, NOT published).
- **Production:** FROZEN at `v4.4.2` / `SW39` / `a07777d79de0237aa612c121e30f8ec1362fe118`.

## Wave 5B.4 — Security, CI & Toolchain Hardening (2026-12-10)

- **Status:** COMPLETED LOCALLY — STOPPED AT OWNER GATE
- **Branch:** `v5/wave5b4-security-ci-toolchain` (implementation `da8c853`)
- **Tests:** **388/388 PASS** (`300` frontend + `88` backend); `lint:static` `148` files PASS; `vite build` `401.63 kB` raw / `117.30 kB` gzip.
- **Canonical Findings (`64` Total):** `VERIFIED_FIXED_LOCAL: 54` | `FIXED_LOCAL_AWAITING_REVERIFICATION: 0` | `PARTIALLY_FIXED: 9` | `OPEN: 1` | `REOPENED: 0` (`P0: 0 | P1: 1 | P2: 5 | P3: 4`).
- **Isolated Toolchain Candidates (NOT integrated):** `v5/toolchain-backend-wrangler` (`9bb532d`, 0/0) & `v5/toolchain-frontend-vite8` (`29a4eee`, 0/0, `389.22 kB` / `106.82 kB` gz, `2.00s` build).
- **Contingency Hotfix (NOT published):** `hotfix/v4.4.3-academic-2027` @ `b25c37c96575b677b0d26c6544d71150af0c3436`.
- **Production:** FROZEN at `v4.4.2` / `SW39` / `a07777d79de0237aa612c121e30f8ec1362fe118`.


## Codex takeover — 2026-12-10 / Wave 5B.5 IN PROGRESS
Owner master attachment34432d5c authoritative; previous owner gates superseded only within authorized Wave5B.5. Branch v5/wave5b5-architecture-performance-cleanup created from eafee081. Tracked tree clean at takeover; historical untracked progress/icons/diagnostics retained. No in-scope AGENTS.md found (STRUM sibling excluded/untouched). All frozen refs/candidates present; sole worktree. Candidate common ancestor fb6f5d9. eafee081 vs da8c853 changes docs only.
Baseline independently re-run with installed Node22.23.5 (system Node18 NOT used), pinned tsx4.23.15: clean root/API npm ci,300 frontend+88 backend tests,typecheck/test-typecheck/API typecheck/static/build/diff all exit0. Entry401.63kB/117.30gzip. Raw logs and every baseline exit code: docs/v5/benchmarks/w5b5/baseline-*.log +baseline-results.json.
Backend necessary two package/lock files transferred only from9bb532d; local commit48ac987. Clean ci,typecheck,88tests,dry-run all exit0; npm audit JSON0advisories. wrangler.toml/bindings/compatibility/runtime untouched. Backend full matrix/local Workers populatedmigration verification still pending combined acceptance; do not claim independently VERIFIED_FIXED_LOCAL yet.
Frontend only package.json/package-lock.json/vite.config.ts transferred from29a4eee; h01UpdateBannerLifecycle test is already identical to candidate at current baseline, so no test alteration. Negative stale-meta assertion matches prior V5-064 HTML removal and preserves notification/pendingworker/status metadata assertions. Frontend cleanci/typecheck/unit/build currently checking; inspect frontend-*.log before next action.
Remaining: frontend checkpoint; combined exact-SHA audits/typechecks/static/tests/build/dryrun/E2E/migrations/CSP; then architecture map/refactoring/perf A-B-C-D repeated measures/cleanup/full test+script typechecking; final independent read-only review; canonical registry/docs; owner gate. No finding statuses changed (54verified/9partial/1open). Do not treat toolchain alone as full Wave5B.5 acceptance.
Production frozen4.4.2/SW39/a07777d; NO push/deploy/remote migrations/H01/identity/security exploit/STRUM actions. Product decisions V5-037,devicecap10,historicaldrafts,RCcutover andWave5C/U59 remain deferred.


### Toolchain checkpoint — latest status
Backend integration:48ac987. Frontend integration:e0cb1ec8af2dc3e05f5305366b05d539ab33d187. Root/API clean ci and pinned Node22.23.5; backend88tests/types/audit0/dryrun PASS; frontend300tests/types/build/audit0 PASS. Frontend build389.22kB raw/106.82gzip (4.24s single build, NOT performance benchmark). No test assertions changed; candidate h01 test already matches baseline. App.tsx actual baseline1253LOC; root tests actual60 files; test typecheck still only existing5, V5-064 remains unresolved.
Combined verification running on exact implementation e0cb1ec; incremental exits/logs in benchmarks/w5b5/combined-results.json and combined-*.log. Check completed list before rerunning anything. Full browser/migration/CSP acceptance NOT run yet; independent review NOT run yet; findings unchanged. Next exact task: finish combined toolchain acceptance, capture CSP/offline/update/rollback/migrations evidence, then architecture state ownership map before refactoring. No Wave5B.6 or5C start.

Combined core checks COMPLETE on e0cb1ec: clean root/API ci,300FE+88BE,typecheck/API/test-typecheck/static/build/diff all exit0; raw combined-results.json. Full E2E/CSP/migration matrix remains pending. Next: combined behavior acceptance, then architecture refactoring/performance/cleanup/typecheck expansion and independent review.


## Resume from c329359 — 2026-12-10 / Wave5B.5 IN PROGRESS
- Confirmed branch, c329359 ancestry includes48ac987/e0cb1ec; tracked tree clean at resume, all historical untracked retained. Existing combined core raw logs inspected, not rerun. Production/STRUM untouched.
- Integrated toolchain browser evidence at implementation e0cb1ec (runtime identical c329359): actual local CSP served; all three inline script hashes in index/offline match; mobile390x844 +desktop1366x768 installation/controller, offline reload and four lazy routes PASS, page errors0/CSP violations0. Raw integrated-browser-acceptance.json. External API requests intercepted, DNS blocked; existing synthetic returning-user fixture. Not native gestures/physical WebKit, not full Backup/PWA update/recovery/multi-tab acceptance. Browser harness preliminary runs failed due CSP string-eval and release modal intercept; fixed harness to function callbacks and user-visible modal dismissal, no source/CSP weakening.
- Preliminary independent read-only architecture review (wave5b5_review): App baseline1253LOC; release lifecycle222–416, academic derivation435–546, legacy activation549–577, navigation579–637, backup650–835, historical attendance904–953, UI955–1237. Reviewer qualified unmount concerns as risks, not proven findings; existing schedule generation guards preserved.
- First architecture implementation de39dcf: App1144LOC, pure135LOC backupWritePlan module. Pure portable write planning now explicit; React/journal/state/sync/push effects remain ordered after successful journal write. No opaque Godhook, no schemas/keys/contracts changed. Narrow reviewer found no blocking defect (uncommitted identical runtime source review); FINAL exact-SHA review still pending. Return-object coupling remains; no performance claim from LOC change.
- Tests: initial extraction301/303 with2 source-guard location failures, not behavior regressions. Guards now assert App planner call AND original invariant in planner; no assertions removed. Full303/303 +production typecheck PASS; then fourth behavioral test added and targeted4/4 PASS. Full final304 suite NOT RUN yet. New tests cover Replace optional leakage, attendance-only scope, idempotent seen merge, absent sections. Logs backup-plan-tests/types/behavior. Test-typecheck expansion still pending (current test config excludes new w5b5 tests, acknowledged).
- Findings statuses NOT changed:54verified/9partial/1open. V5-005/014/038/049/050/060/064 not fully accepted. Wave5B.5 NOT complete, production readiness NOT READY, Safe Migration BLOCKED FOR PRODUCTION.
- NEXT EXACT ACTION: finish behavioral acceptance (local populated D1 migrations/Cron evidence, PWA update+rollback under frozenSW39 constraints, multiple tabs, Backup/Recovery/attendance/native gesture coverage); continue responsibility decomposition and measured optimization; complete full tests/scripts typecheck and cleanup evidence; final exactimplementationSHA regression and independent review; only then owner gate. Do not repeat toolchain integration, baseline ci/tests or completed browser scenario without changed inputs.
- No push/deploy/remote migrations/production/historical archive deletion/data operations/H01/next waves. Frozen production4.4.2/SW39/a07777d; deferred policy decisions unchanged.
