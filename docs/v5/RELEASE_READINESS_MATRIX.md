# U58 release readiness • 13.12.2026

**BLOCKED** for production. 60/64 measures local remediation only. Status applies to the named scope.

| Area | Status | Evidence or required acceptance |
|---|---|---|
| Code quality / architecture | VERIFIED_LOCAL | a54e39a static 150/0, 939 App LOC, prior runtime cycle scan 0. a54e39a coverage 110/110. App composition and render cost remain. |
| Security / API | VERIFIED_LOCAL | Local origin CSP, token guards, URL validation, Worker tests and dry-run. Audits zero at previous run only. |
| Deployed headers, secrets, bindings and routes | STAGING_REQUIRED | Verify actual CSP and API origin, pepper and VAPID presence without disclosure. |
| Database migrations 0012/0013 | PARTIALLY_VERIFIED | Local SQLite indexes, group normalization, queue schema and synthetic Worker checks. Require staged backup, counts, rollback plan and query plans before migration. |
| Live D1 concurrency | NOT_TESTED | Exercise contention separately when authorized. |
| Push | PARTIALLY_VERIFIED | Synthetic timed delivery and retry budget. Free Tier capacity, TTL expiry, at-least-once delivery and duplicates remain. No provider load or real sends. |
| Backup/Recovery | VERIFIED_LOCAL | Synthetic Merge, Replace, quota fault, pre-mount recovery and retry on D. No interrupted import during worker switch tested. |
| Backup across cutover | RC_REQUIRED | Synthetic notes journal recovered on forward transition. Require full v3 round trips, B client API and interrupted rollback on RC. |
| Performance | RC_REQUIRED | Retain V5-005 partial and apply protocol below. |
| PWA lifecycle | BLOCKED | 5B.6-R isolated install and compatible rollback pass locally. Rollback activated before confirmation in extra offline reload. Raw historical worker unsafe. [Evidence](WAVE5B6R_REPORT.md). |
| Exact historical deployment rollback | STAGING_REQUIRED | Replay actual manifest, origin headers, redirects, old tabs and lazy assets. |
| Real production rollback | NOT_TESTED | Separate authorization only. |
| iPhone installed PWA | PHYSICAL_DEVICE_REQUIRED | Cold, resume, gestures, offline update and retained settings. |
| Native WebKit | NOT_TESTED | Verify on supported Safari and standalone devices. |
| Remote GitHub CI | NOT_TESTED | Require green run against approved candidate after authorization. |
| Academic continuity | PARTIALLY_VERIFIED | Local rollover coverage. Frozen production still exposed on Jan 1. |
| Academic coverage across faculties | BLOCKED | U59 owner authorization and investigation required. |
| Documentation / history | OWNER_DECISION_REQUIRED | Resolve 4.4.0 and 4.4.0.1 catalog discrepancy. |
| Data ownership and device policy | OWNER_DECISION_REQUIRED | See OWNER_DECISION_CARDS.md before finalizing UX and retention. |
| Licensing | NOT_TESTED | Require license and artwork provenance sign-off. |
| Privacy | OWNER_DECISION_REQUIRED | Confirm scope, retention and deletion disclosures. |
| Legal | NOT_TESTED | Separate qualified review before release. |
| Infrastructure | STAGING_REQUIRED | Confirm capacity, monitoring, restore rehearsal, immutable asset availability and rollback authority. |

## RC protocol, deferred

Freeze build hashes, device/OS, profile, API fixture, cache state, motion and network. Compare interleaved paired baseline and RC cold install, controlled warm reload, offline and resume. Preserve distributions, FCP, first accepted input and visible response, long tasks, JS and render commits. Set owner materiality limits before measurement. Maintain entry below 400000 raw and 125000 gzip9. Require no material degradation, blank screens, input stalls or lost animations. Capture React render counts and durations separately from user timings. Measure heap and Cache Storage over multiple updates, old-tab close and subsequent activation, including quota pressure. Require demonstrated reclamation. Repeat on physical iPhone/WebKit in browser and installed PWA. No new performance cycle in U58.

## Wave 5C.2 / 5C.3 — Academic Remediation Readiness Update (2026-12-15)

- **U59 Cross-Faculty Academic Remediation:** **`VERIFIED_FIXED_LOCAL`** (runtime `cebe0eb`, tests `48ec665`, reviewer `13f7f87a` `ACCEPT_LOCAL`, 396/396 unit/API + 4/4 importer + 5/5 local Wrangler/D1/Cron + 13/13 Chromium browser PASS).
- **Remaining Production Release Blockers (Unchanged):**
  1. `V5-042` (`PARTIALLY_FIXED`): waiting-worker rollback offline reload gate & RC SW cutover (`SW39` frozen).
  2. Free Tier Capacity Testing (next authorized package before staging).
  3. Staging deployment & live remote D1 migration (`0012`/`0013`) + controlled academic backfill rehearsal.
  4. Physical iPhone/WebKit PWA QA (including Safe Migration / Backup v3 — currently `BLOCKED FOR PRODUCTION`).
  5. Owner product decisions: `V5-001` (`4.4.0`/`4.4.0.1` drafts), `V5-005` (warm perf acceptance), `V5-037` (Clear All contract), `V5-063` (device cap `10`).

## Free Tier Capacity & Infrastructure Optimization (`v5/free-tier-capacity-optimization`, 2026-12-15)
- **Local Capacity Verification:** **COMPLETE** (`FREE_TIER_CAPACITY_REPORT.md`, `INFRASTRUCTURE_LIMITS.md`, `LOAD_TESTING_REPORT.md`, `FREE_TIER_OPTIMIZATION_BEFORE_AFTER.md`, `FREE_TIER_CAPACITY_MODEL.json`, `scripts/free-tier-capacity-calculator.mjs`).
- **Runtime Optimizations (`df99213` + post-review fix `0e078fc`):** Hybrid in-isolate read rate limiting (`-100%` D1 writes on read GETs, `503` fail-closed on D1 outage), bounded public GET isolate cache (`-100%` warm D1 reads on shared group stampedes, preserved across user writes), complete public `Cache-Control` headers, and explicit `MAX_PUSH_SUBREQUESTS_PER_TICK = "40"` in `wrangler.toml`.
- **Regression Matrix:** `npm run check:all` PASS (`307/307` FE + `93/93` BE = **`400/400 PASS`**), Python importer **`4/4 PASS`**, `git diff --check` = `0`.
- **Independent Reviewer (`eacc3640`):** **`ACCEPT_LOCAL`** on exact final runtime SHA `0e078fcecb09c83857c5aee62287c5b3e2f138b0` (both prior defects confirmed fixed and re-verified with `400/400 PASS`).
- **Reconciled Free Tier Operating Envelope (`$0/month`, non-commercial Vercel Hobby):**
  - Core App (mixed 31-day month with 2 SW releases + 5% new installs + actual startup `GET /api/profile` sync): **2,693–3,771 DAU** (50%–30% reserve) / **5,387 DAU** max (Vercel Edge Requests `1M/mo`); steady-state without releases: **5,555–7,777 DAU** (`10,752–11,904` max). Cloudflare Workers Free (`8.0 req/day` typical): **6,214–8,714 DAU** (`12,464` max).
  - Push Notifications (separate ceiling): **84–120** (`before_lesson`) / **252–360** (`morning`) simultaneous subscribers.
- **Remaining Staging/Production Blockers:** Unchanged (`NOT READY` for production until staging V8 CPU `10 ms` check, live D1 billing verification, Physical iPhone/WebKit acceptance, `V5-042` SW cutover, `V5-037`/`V5-001` owner decisions, `U59` 2 `.doc` + 105 cells review / prod D1 backfill approval, and Safe Migration physical acceptance).

## Staging Deployment & Live Infrastructure Verification (`v5/staging-verification`, 2026-12-15)
- **Staging Frontend (Vercel Preview):** `https://uni-schedule-q8jgokrhv-kokos96.vercel.app` (isolated non-prod preview, `HAS_STAGING_API=1`, `HAS_PROD_API=0`, HSTS + hash-pinned CSP verified).
- **Staging Backend (Cloudflare Worker):** `https://uni-schedule-staging.lev68819.workers.dev` (Version `07a65f09-e2ce-4292-a857-a056f1771c6f`, bound exclusively to `uni-schedule-staging-db` `be373ae1-65ad-4243-96bf-5a7d9cf07aa2`, `crons = []`, `MAX_PUSH_SUBREQUESTS_PER_TICK = "40"`).
- **Live Telemetry (GraphQL Analytics):** `uni-schedule-staging` real V8 **`cpuTimeP50 = 1.825 ms`** (−83.8% vs frozen prod `11.244 ms`, well inside `10 ms` Free limit), `cpuTimeP99 = 54.176 ms` (cold 1,752-group catalog sync), `0` errors; staging D1 `26,262` `rowsRead` (`0.53%` of cap) vs frozen prod `3,421,211` `rowsRead` (`68.4%` of cap). Live `X-Uni-Cache: HIT` confirmed across public endpoints and preserved after `POST /api/attendance/sync`.
- **Staging Catches Fixed / Documented:** `0013` migration shallow 3-UPDATE backfill (`f4c8705`) prevented SQLite parser stack overflow; legacy lowercase `university_groups` duplicates discovered on staging → **mandatory pre-cutover duplicate audit added for production `uni-schedule-db`**.
- **Independent Reviewer (`4ca5da9e`):** **`ACCEPT_WITH_NOTES`**.
- **Remaining Production Release Blockers (`NOT READY`):**
  1. Owner Physical iPhone / WebKit QA (`PHYSICAL_IPHONE_STAGING_CHECKLIST.md`) + `Safe Migration` Backup v3 physical acceptance (`BLOCKED FOR PRODUCTION`).
  2. `V5-042` controlled Service Worker cutover & compatible rollback artifact for RC.
  3. Owner product decisions (`OWNER_DECISION_CARDS.md`): `V5-001`, `V5-037`, `V5-005`, `V5-063`, `U59` (2 `.doc` + 105 cells + prod D1 duplicate audit & backfill approval).
  4. Vercel Hobby non-commercial legal gate.

## Final Pre-Release Preparation (`v5/final-release-preparation`, 2026-12-15)
- **Production D1 Preflight (Read-Only):** `uni-schedule-db` (`7.63 MB`, `1,753` groups) verified **`0` duplicate `group_name_norm` groups** and **`0` NBSP rows** (`1,753` rows read, `0` writes). Pending migrations: `0012` & shallow `0013`. Cutover plan: [`PRODUCTION_DB_CUTOVER_PLAN.md`](./PRODUCTION_DB_CUTOVER_PLAN.md).
- **Academic Quarantine Triage (`U59`):** [`U59_QUARANTINE_TRIAGE.md`](./U59_QUARANTINE_TRIAGE.md) separates `423` confirmed events from `2` course-only `.doc` files (`41` rows) + `64` ambiguous cells (`105` total quarantined; zero invented data).
- **SW Release Safety (`V5-042`):** [`SW_RELEASE_SAFETY_PLAN.md`](./SW_RELEASE_SAFETY_PLAN.md) defines `v39 → v40` RC cutover and Git-reproducible compatible rollback.
- **Documentation (`V5.14`):** Created `README.md`, `CHANGELOG.md`, `THIRD_PARTY_NOTICES.md`, `docs/v5/DOCUMENTATION_INDEX.md`, and updated `docs/KNOWN_ISSUES.md`.
- **Authorship, Licensing, Privacy & Legal:** [`LEGAL_LICENSING_PRIVACY_REPORT.md`](./LEGAL_LICENSING_PRIVACY_REPORT.md) (`100%` sole authorship, `0` copyleft in runtime frontend/Worker, SIL OFL 1.1 fonts, LNU non-affiliation, Privacy/Terms checklist, Vercel Hobby non-commercial restriction).
- **RC Plan (`V5.15`):** [`RC_DEPLOYMENT_PLAN.md`](./RC_DEPLOYMENT_PLAN.md) ready for explicit owner Go/No-Go authorization.
- **Final Real Release Blockers (Before RC / Production):**
  1. **Physical iPhone / WebKit QA + Safe Migration physical acceptance** (`PHYSICAL_IPHONE_STAGING_CHECKLIST.md`).
  2. **5 Owner Product Decisions** (`OWNER_DECISION_CARDS.md`: `V5-001`, `V5-005`, `V5-037`, `V5-063`, `U59` backfill scope) + **Project License & Privacy Policy publication** (`LEGAL_LICENSING_PRIVACY_REPORT.md`).
  3. **`V5-042` SW Cutover (`v39 → v40`) + Remote GitHub Actions CI run** (executed only at authorized RC freeze).
  4. **Vercel Hobby Non-Commercial Legal Constraint** (confirm non-commercial status).

## Final Remediation, Legal & Release Candidate (`v5/release-candidate`, `v5.0.0-rc.1`, 2026-12-15)

- **Branch / Runtime SHA:** `v5/release-candidate` @ `8678c1a48ad1feff4aa9b8208baade22249dbaa3` (`0af6e67` + `d4d4a70` + `8678c1a`).
- **Canonical Registry (`docs/v5/defect-registry.json`):** **`62` `VERIFIED_FIXED_LOCAL`**, **`1` `ACCEPTED_RISK`** (`V5-005`), **`1` `PARTIALLY_FIXED`** (`V5-042`), **`0` open P0/P1**; `U59` **`VERIFIED_FIXED_LOCAL`**.
- **Automated Regression (`8678c1a`):** `npm run check:all` PASS (`311/311` FE + `95/95` BE = `406/406` PASS), `migrationHotfix.test.py` PASS, `npm audit --omit=dev` `0` advisories (root & API), `git diff --check` CLEAN.
- **Legal, IP & Branding:** Proprietary `LICENSE` (`Copyright © 2026 Костянтин Чорний (K96 Labs). All rights reserved.`), `COPYRIGHT.md`, `PRIVACY.md`, `TERMS.md`, `SECURITY.md`, `CONTRIBUTING.md`, `THIRD_PARTY_NOTICES.md`, `README.md`, `CHANGELOG.md`, `AboutLegalSection.tsx`.
- **Production Status:** **`BLOCKED`** — awaiting: (1) isolated staging RC deploy + `OLD → NEW → ROLLBACK` (`SW39 → SW40 → SW41`) & physical iPhone PWA QA (`PHYSICAL_IPHONE_STAGING_CHECKLIST.md`), (2) remote GitHub Actions CI run on `v5/release-candidate`, (3) owner rights confirmation for unverified binary visual assets + optional `K96 Labs` trademark check, (4) explicit owner production cutover Go/No-Go.

## RC Staging Deployment & Remote CI Acceptance (`v5/release-candidate`, 2026-12-15)

- **Remote GitHub Actions CI:** **PASS (`success`)** — Run [`49528671851`](https://github.com/Kokos96/uni-schedule/actions/runs/49528671851) (`c9208ee`).
- **Live RC Staging Frontend:** `https://uni-schedule-8nonw25a3-kokos96.vercel.app` (`v40-e3c1b0f1af5e18639512d4bea8ba6368960b23a2d7d1e6916b2ccfbe460243ee`, CSP SHA-256 verified, HSTS, `X-Frame-Options: DENY`).
- **Live RC Staging Worker:** `https://uni-schedule-staging.lev68819.workers.dev` (Version ID `86abc317-dd7e-4d54-9e36-39f785ccd3a8`, `uni-schedule-staging-db`, `crons = []`).
- **Live Functional Smoke:** Health + CORS PASS, Releases (`V5-001` Option B) PASS, Academic Calendar + Cross-Faculty Isolation (`10`/`14`/`0`) PASS, Synthetic E2E `POST /api/account/clear-synced-data` (`V5-037` Option C) PASS.
- **Production Release Plan:** [`FINAL_PRODUCTION_RELEASE_PLAN.md`](./FINAL_PRODUCTION_RELEASE_PLAN.md) ready (NOT AUTHORIZED).
- **Remaining Production Blockers:** (1) Physical iPhone QA + `OLD SW39 → RC SW40 → Rollback SW41` on staging (`PHYSICAL_IPHONE_STAGING_CHECKLIST.md`), (2) Owner asset ownership & legal/trademark sign-off, (3) Explicit Owner Go/No-Go for production cutover.

## Physical iPhone QA Acceptance (`SW39 → SW40 → SW41` PASS & `SW42` Ready, 2026-12-15)

- **Physical iPhone QA (Single Staging-Origin `uni-schedule-staging-qa.vercel.app`):**
  - Phase A (`OLD SW39` / `v4.4.2`): **PASS**
  - Phase B (`NEW SW40` / `v5.0.0-rc.1` + Safe Migration / Backup v3): **PASS**
  - Phase C (`ROLLBACK SW41` / `v4.4.2` UI): **PASS**
  - Unverified sub-scenarios (kept `NOT_VERIFIED`, not marked PASS): post-rollback forward re-upgrade `SW41 → SW42` (now live on `uni-schedule-staging-qa.vercel.app`), multi-device concurrent account-wide delete.
- **`V5-042` (Service Worker Cutover):** Closed (`VERIFIED_FIXED_LOCAL` + physical iPhone `SW39 → SW40 → SW41` PASS); RC cutover bumped to `SW42` (`v42-34b945f59d111d7cf48602298fec2185a3d5c59ec5cf3c225f6d5287f0cbc2b6`).
- **Preserved Rollback Artifact:** `https://uni-schedule-aqhlvp0xg-kokos96.vercel.app` (`v4.4.2` UI + `SW41`).
- **Canonical Registry:** **`63 VERIFIED_FIXED_LOCAL`**, **`1 ACCEPTED_RISK`** (`V5-005`), **`0 PARTIALLY_FIXED`**, **`0 OPEN`**; `U59 VERIFIED_FIXED_LOCAL`.
- **Production Readiness:** **`READY_FOR_OWNER_GO_NO_GO`** (remaining non-technical gates: owner sign-off on legal docs, binary visual asset rights, and explicit GO for `FINAL_PRODUCTION_RELEASE_PLAN.md`).

## Final Production Release (`v5.0.0` STABLE, 2026-12-15)

- **Status:** **`PRODUCTION_RELEASED_AND_VERIFIED`**
- **Tag / Stable SHA:** `v5.0.0` @ `7f3434b8ee7fe4d5bf28b0942a3317bb7fdad220`
- **GitHub Release:** https://github.com/Kokos96/uni-schedule/releases/tag/v5.0.0
- **Production Frontend:** https://uni-schedule-opal.vercel.app (`SW43`: `v43-09a61575496a564b93398d193b29a231ea75eb0bda00ecdc3e8248c4d2fba9e5`)
- **Production API:** https://uni-schedule-api.lev68819.workers.dev (`89ae4c76-3aad-4579-917c-9b928643e489`)
- **Production D1:** `uni-schedule-db` (`0012`+`0013` applied, `+423` U59 events = `3,657` total, `8.50 MB`, backup & Time Travel bookmark verified)
- **Cost:** `$0/month` (Free Tier quotas healthy).
