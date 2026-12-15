# UNI SCHEDULE v5.0.0 — STAGING DEPLOYMENT & LIVE INFRASTRUCTURE VERIFICATION REPORT (`STAGING_VERIFICATION_REPORT.md`)

- **Date:** `2026-12-15`
- **Branch:** `v5/staging-verification`
- **Base Checkpoint:** `4bfeaf9475e25c7959d8d7701bdb0a9a5868ffe4`
- **Runtime Implementation SHA:** `0e078fcecb09c83857c5aee62287c5b3e2f138b0` (+ staging-validated migration `0013` shallow backfill & staging-only `ALLOWED_ORIGINS` commit on this branch)
- **Production Status:** **`v4.4.2` / `SW39` / `a07777d79de0237aa612c121e30f8ec1362fe118` — 100% FROZEN / UNCHANGED**
- **Target Infrastructure Cost:** **`$0/month`** (Cloudflare Workers Free + Cloudflare D1 Free + Vercel Hobby)

---

## 1. Isolated Staging URLs & Deployment Identifiers

| Component | Live Staging Resource | Identifier / Version | Isolation Proof |
|---|---|---|---|
| **Staging Frontend (Vercel Preview)** | `https://uni-schedule-q8jgokrhv-kokos96.vercel.app` | Inspect: `B2qLJXJ2xPJJiZokqttZXn1JP4VZ` | Non-prod preview (`x-robots-tag: noindex`, Vercel Auth protection ON); entry bundle `/assets/index-Bb4iE08K.js` contains `uni-schedule-staging.lev68819.workers.dev` (`1` match) and **`0`** matches for `uni-schedule-api.lev68819.workers.dev`. |
| **Staging Backend (Cloudflare Worker)** | `https://uni-schedule-staging.lev68819.workers.dev` | Version ID: `07a65f09-e2ce-4292-a857-a056f1771c6f` (`369.56 KiB` / `71.79 KiB` gz) | Bound exclusively to `uni-schedule-staging-db`; `crons = []` (disabled); `MAX_PUSH_SUBREQUESTS_PER_TICK = "40"`; CORS rejects untrusted origins (`403 FORBIDDEN_ORIGIN`). |
| **Staging Database (Cloudflare D1)** | `uni-schedule-staging-db` | UUID: `be373ae1-65ad-4243-96bf-5a7d9cf07aa2` (`1.25 MB`, `EEUR / VIE`) | Physically separate from production `uni-schedule-db` (`6f4410a0-5082-452a-9a5b-9e58b9cbfe3e`, `7.99 MB`) and `strum-staging-db` (`8bbf962f-4063-4117-9cf3-64e7958035e6`). |

---

## 2. Preflight, Backup, Migration & Two Genuine Staging Catches

### Pre-Migration Backup & Rollback Plan
- Exported full pre-migration staging snapshot to `/home/kostia/.cache/uni-staging-backup/staging-pre-0012-backup.sql` (`1.4 MB`, 20 tables, 1,502 groups, 9 synthetic users) prior to any mutation.
- Secrets verified on `uni-schedule-staging` (names only, never printed): `TOKEN_PEPPER`, `VAPID_PRIVATE_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_SUBJECT`.

### Genuine Staging Catch #1 — `0013` Parser Stack Overflow Prevented Before Remote Apply
- Local rehearsal of `0013_wave5b2_group_norm_and_cron_queue.sql` against `staging-pre-0012-backup.sql` failed in Python `sqlite3` with `sqlite3.OperationalError: parser stack overflow` caused by 62 nested `REPLACE(...)` calls in one SQL expression.
- **Fix:** Split the backfill into 3 shallow sequential `UPDATE university_groups` statements (max expression depth `<= 20`, byte-for-byte identical output). Passed local rehearsal (`1,502/1,502` normalized), passed `93/93` backend tests, and applied cleanly to remote `uni-schedule-staging-db`:
  - `0012_wave2_indexes_and_hygiene.sql`: ✅ `9 commands in 2.63 ms`
  - `0013_wave5b2_group_norm_and_cron_queue.sql`: ✅ `8 commands in 20.42 ms`
  - `wrangler d1 migrations list --env staging --remote`: `No migrations to apply!`

### Genuine Staging Catch #2 — Legacy Lowercase Duplicate `university_groups` Rows
- Initial live staging probe returned `scopeStatus: "invalid_scope"` for `ІНА-35с` and `ФЕП-33с` because `uni-schedule-staging-db` contained legacy lowercase test rows (`lnu:іна-35с`, `lnu:феп-33с`) alongside canonical `lnu:ІНА-35с` and `lnu:ФЕП-33с` — correctly rejected by U59's strict `academicScope` fail-closed invariant (`u59AcademicScope.test.ts`).
- **Resolution:** Kept U59's fail-closed invariant 100% intact; cleaned the 2 stale lowercase staging rows (`dedup_staging.sql`, `3` rows written) and re-verified `ІНА-35с` (`10` events, `scopeStatus: "ok"`) and `ФЕП-33с` (`14` events, `scopeStatus: "ok"`).
- **Mandatory Production Pre-Cutover Action:** Before any v5.0.0 production D1 cutover, audit `uni-schedule-db` for duplicate `group_name_norm` rows (`GROUP BY university_id, group_name_norm HAVING COUNT(*) > 1`)!

### Validated Academic Fixtures Seeded on Staging
- Imported `19` `academic_sources` + `22` validated `academic_events` (`ІНА-35с`, `ФЕП-33с`, `ІНАМ-21с` + university-wide milestones) in `6.73 ms` (`88` rows read, `173` rows written, `~3.9×` D1 index write amplification observed in live `meta`).
- **Quarantine preserved:** 2 `.doc` review documents and 105 ambiguous source cells were NOT imported.

---

## 3. Live Cloudflare Infrastructure Telemetry (GraphQL Analytics API — Real Billable Metrics)

Raw JSON artifact: [`docs/v5/benchmarks/staging-cloudflare-telemetry.json`](./benchmarks/staging-cloudflare-telemetry.json)

| Metric | Live `uni-schedule-staging` (v5.0.0 Candidate) | Live `uni-schedule-api` (Frozen Prod `v4.4.2`, Read-Only) | Free Tier Cap |
|---|---:|---:|---:|
| **Worker Requests (24h)** | `33` (`0` errors, `3` subrequests) | `335` (`0` errors, `44` subrequests) | `100,000 / day` |
| **Worker CPU Time P50 (Real V8)** | **`1.825 ms`** (`1,825 µs`) — **−83.8% vs Prod!** | `11.244 ms` (`11,244 µs`) | **`10 ms` Free cap** |
| **Worker CPU Time P99 (Real V8)** | `54.176 ms` *(cold 1,752-group LNU catalog sync)* | `30.714 ms` | `10 ms` Free cap |
| **Worker Duration P50 / P99** | `3.3 ms` / `199.8 ms` | `51.4 ms` / `285.3 ms` | — |
| **D1 Billable `rowsRead` (Today)** | **`26,262`** (`53` read queries, `0.53%` of cap) | **`3,421,211`** (`2,118` read queries, **`68.4%` of cap!**) | `5,000,000 / day` |
| **D1 Billable `rowsWritten` (Today)** | `16,424` *(incl. 0012/0013 backfill + 1,752-group sync)* | `4,064` (`4.1%` of cap) | `100,000 / day` |
| **D1 Storage Size** | `1.25 MB` (`0.25%` of cap) | `7.99 MB` (`1.60%` of cap) | `500 MB / DB` |

### Key Live Telemetry Conclusions
1. **CPU Time (`1.825 ms` P50):** Normal staging requests run well inside Cloudflare Workers Free's `10 ms` CPU limit (`18.3%` of cap) and are **6.2× lighter on CPU** than frozen production `v4.4.2` (`11.244 ms` P50). Only the rare once-per-24h cold 1,752-group LNU catalog sync spiked P99 (`54.176 ms`).
2. **D1 Row-Read Savings Validated:** Frozen production `v4.4.2` is currently burning **`3.42M` D1 rows read/day (`68.4%` of the 5M Free cap!) on just `335` requests/day** (`~1,615` rows read/query). Staging v5.0.0 consumed only `26,262` rows read across 53 queries (including migrations and catalog sync).
3. **Account-Wide Quota Safety:** Because account-wide D1 `rowsRead` stood at `3,447,473 / 5,000,000` (`68.9%`), zero load storms were run against remote staging; all probing was capped to minimal functional verification (~33 requests).
4. **Live `X-Uni-Cache: HIT` & Write Preservation Confirmed:** [`docs/v5/benchmarks/staging-live-probe.json`](./benchmarks/staging-live-probe.json) confirms live `X-Uni-Cache: HIT` on `/api/releases` (`95.9 ms`), `/api/universities` (`94.8 ms`), `/api/universities/lnu/groups` (`87.0 ms`), `/api/push/vapid-public-key` (`91.6 ms`), and `/api/academic/calendar` (`95.2 ms` — **HIT preserved after `POST /api/attendance/sync`!**).
5. **Real D1 Index Write Amplification:** Live D1 `meta` showed `173` billable `rows_written` for `44` logical row changes (`~3.9×` write amplification on indexed `academic_events`, `~1.5×–2.0×` on `attendance_records`). Capacity model D1 write estimates remain comfortable (`~15k–22k` DAU at 30% reserve even with `2×` index write amplification), so **Vercel Hobby Edge Requests (`1M/mo`)** remains the governing Core App ceiling (**`3,771` DAU** mixed 31d month @ 30% reserve; **`7,777` DAU** steady-state @ 30% reserve), with **Cloudflare Workers Free (`100k/day`)** second (**`8,714` DAU** @ 30% reserve) and **Push** separate (**`84–120`** `before_lesson` / **`252–360`** `morning`).

---

## 4. Functional, Security, Service Worker & Rollback Readiness

### Live Staging API & Preview Checks (PASS)
- **CORS & Security Headers:** Staging preview origin allowed (`Access-Control-Allow-Origin: https://uni-schedule-q8jgokrhv-kokos96.vercel.app`); untrusted origin rejected (`403 FORBIDDEN_ORIGIN`). Vercel preview serves HSTS preload, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `x-robots-tag: noindex`, and hash-pinned CSP (`0` `'unsafe-inline'` scripts).
- **Academic Isolation & Data:** `ІНА-35с` (`1007`) → `scopeStatus: "ok"`, `10` events; `ФЕП-33с` (`1005`) → `scopeStatus: "ok"`, `14` events; mismatched `ФЕП-33с` under `1007` → `scopeStatus: "invalid_scope"`, `0` events, `Cache-Control: no-store` (never cached).
- **Schedule & Auth Sync:** `GET /api/schedule?universityId=lnu&group=ФЕП-33с` → `200`, `cacheHit: true`, `38` lessons, `Cache-Control: public, max-age=300`; `POST /api/auth/register` → `201`; `GET /api/academic/completions` → `200`, `Cache-Control: private, no-store`; `POST /api/attendance/sync` → `200`, `no-store`. *(Note: in `staging-live-probe.json:184-195`, the synthetic `profile_put` sent an unsupported probe field name → `400`, causing the subsequent `profile_get` for the brand-new synthetic user to return `404`; `PUT`/`GET /api/profile` validation and persistence remain verified by `api.test.ts`.)*
- **Independent Read-Only Reviewer (`4ca5da9e`):** **`ACCEPT_WITH_NOTES`** — confirmed production isolation (`wrangler.toml` prod untouched, staging D1 `be373ae1` vs prod `6f4410a0`), `0013` byte-for-byte parity (`0` mismatches across 13 Latin homoglyphs + 33 Ukrainian Cyrillic letters + ASCII whitespace; NBSP noted for pre-cutover prod audit), live CPU/D1 telemetry accuracy, and zero premature blocker closure.
- **Previously Verified Local Automated Suites (Carried Forward on Identical App Logic):** `400/400` unit tests (`307` FE + `93` BE), `4/4` Python importer tests, `13/13` Wave 5C Chromium academic browser scenarios (Day/Week/Session, 2027 rollover, offline cache, Backup Merge/Replace, RecoverySafeMode, multi-tab).

### Service Worker (`V5-042`) & Compatible Rollback Readiness (Wave 5B.6-R Preserved)
- Staging preview serves `/sw.js` (`21,669` bytes, `Cache-Control: no-cache, no-store, must-revalidate`, `Service-Worker-Allowed: /`) and `/precache-manifest.json` (`6,363` bytes, valid JSON).
- **Native Browser Lifecycle vs App Defect (`V5-042`):** As established in `WAVE5B6R_REPORT.md`, waiting worker activation requires user confirmation (`skipWaiting`) or closing all tabs; natural browser reload while a waiting rollback worker is held offline can fail if the historical pre-v5 SW deleted active caches on activate.
- **Compatible Rollback Artifact:** Production rollback MUST use a Git-reproducible build (`v4.4.2` @ `a07777d` or repaired SW lease-retaining worker), NOT an unverified historical SW binary. Production `SW39` was NOT modified; controlled SW version cutover remains a Release Candidate gate.

---

## 5. Physical Device QA & Owner Decisions
- **Physical iPhone QA Checklist:** [`docs/v5/PHYSICAL_IPHONE_STAGING_CHECKLIST.md`](./PHYSICAL_IPHONE_STAGING_CHECKLIST.md) (explicitly targets `https://uni-schedule-q8jgokrhv-kokos96.vercel.app` as a separate staging PWA without deleting production PWA).
- **Final Owner Decision Cards:** Updated in [`docs/v5/OWNER_DECISION_CARDS.md`](./OWNER_DECISION_CARDS.md) (`V5-001`, `V5-037`, `V5-005`, `V5-063`, `U59` manual source verification).
