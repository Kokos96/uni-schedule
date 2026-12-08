# UNI SCHEDULE v5.0.0 — WAVE 2 BACKEND, D1 & CRON OPTIMIZATION REPORT

- **Date:** `2026-12-08`
- **Branch:** `v5/wave2-backend-d1-cron` (branched from `v5/wave1b-security-hardening` @ `3e30edd`; **ZERO Safe Migration diff**)
- **Status:** **`COMPLETED_LOCAL — AWAITING OWNER GATE (WAVE 2)`**
- **Production Status:** Frozen at `v4.4.2 / SW39` (`a07777d79de0237aa612c121e30f8ec1362fe118`), untouched.

---

## 1. Executive Summary

Wave 2 resolved all **6 authorized backend/D1/Cron findings** (`V5-026`, `V5-028`, `V5-029`, `V5-030`, `V5-031`, `V5-032` -> `FIXED_LOCAL`), remediated **2 non-breaking root advisories** in `V5-014` (`source-map-js`, `postcss-selector-parser`; `V5-014` remains `PARTIALLY_FIXED` pending owner-approved major upgrades), and caught + fixed a real same-millisecond `writeToken` ordering bug in `V5-025` discovered via real SQLite 3 testing.

- **Cumulative v5.0.0 Tally (`51` total):** `FIXED_LOCAL`: **26** | `PARTIALLY_FIXED`: **1** (`V5-014`) | `OPEN`: **24** (Remaining Open/Partial: `P0: 0 | P1: 7 | P2: 13 | P3: 5`).
- **Measured Improvements (Local Real SQLite 3 Simulation):**
  - Authenticated `GET /api/profile` (100 req): D1 writes **`200 -> 100` (`-50.0%`)**, total D1 statements **`400 -> 300` (`-25.0%`)**.
  - Cron at `1,000` subscribers: D1 read statements **`1,061 -> 101` (`-90.5%`, `10.5x` reduction)**; `1,000` per-row success updates consolidated into `40` atomic `db.batch()` calls; subrequest budget guard prevents permanent push loss under Cloudflare's 50 (Free) / 1,000 (Paid) subrequest caps.
  - All 6 audited SQL queries confirmed via real SQLite 3 `EXPLAIN QUERY PLAN` to use composite index seeks (eliminating `TEMP B-TREE` on attendance pulls and full table scans on `push_subscriptions`, `rate_limit_buckets`, `notification_logs`, and `university_groups`).

---

## 2. Logical Commits on `v5/wave2-backend-d1-cron`

| Commit | Scope | Summary |
|---|---|---|
| `2312bb4` | `V5-025` follow-up | Eliminated same-ms random `writeToken` ordering Frankenstein merge bug in `schedulePersistence.ts`; added `RealSqliteD1` harness + real SQLite 3 concurrency test |
| `f030064` | `V5-029`, `V5-030` | Added D1 migration `0012_wave2_indexes_and_hygiene.sql`, `scope_type = 'group'` in Cron, O(1) `group_name_norm` lookup, public catalog `Cache-Control`, 10-device cap |
| `7b99159` | `V5-026`, `V5-028` | Added VAPID `CryptoKey` + per-origin JWT cache, batched Cron profile checks & success flushes, subrequest budget guard (`MAX_PUSH_SUBREQUESTS_PER_TICK`), daily D1 TTL pruning preserving `history_backfill:%` |
| `c421bb4` | `V5-031`, `V5-032` | Clamped future `updatedAt` on academic completions, added atomic `WHERE user_id` push ownership guard, cleared `eligibility_cutoff_at` on draft, throttled `last_seen_at` to 15 min, added sanitized structured `console.error` logging |
| `b62e376` | `V5-014` (partial) | Safe non-breaking `npm audit fix` resolved `source-map-js` (high) & `postcss-selector-parser` (moderate) in root `package-lock.json` |
| `c1329f3` | Static gate hygiene | Switched Cron batch profile lookup to static parameterized `WHERE user_id IN (SELECT value FROM json_each(?))` (`0` static-gate violations) |

---

## 3. Compatibility with Academic Continuity Contingency (`V5-016` / `V5-017`)
- Production remains frozen on `v4.4.2 / SW39`. Contingency dates **`2026-12-22`** (staging readiness), **`2026-12-27`** (hotfix cutoff), and **`2027-01-01`** (hard date-bomb) remain active in `ACADEMIC_CONTINUITY_PLAN.md`.
- Wave 2 changes are 100% additive/backward-compatible (`0012` adds indexes + nullable `group_name_norm` column; zero breaking API changes) and do not impair a standalone contingency hotfix.
