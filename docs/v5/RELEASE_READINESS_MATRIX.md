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
