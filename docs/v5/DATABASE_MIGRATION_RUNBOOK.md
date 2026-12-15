# Uni Schedule v5.0.0 — D1 Database Migration Runbook (`0001`–`0012`)

- **Updated:** 2026-12-08
- **Status:** Verified locally on real SQLite `3.45.1` (`PRAGMA foreign_keys = ON`) for BOTH fresh `0001..0012` AND populated `0011 -> 0012` upgrade with `0` schema conflicts and `100%` data preservation.
- **Pre-Production Blocker (`V5-030`):** Before applying `0012` to staging/production, add backfill + write-path population for `university_groups.group_name_norm` (currently nullable with 0 writers), and consider partial index `WHERE fail_count < 10` on `push_subscriptions`.

## Mandatory Production Migration Gates
1. **Pre-Migration D1 Export Backup:** `wrangler d1 export uni-schedule-db --remote --output=backup-pre-0012-<timestamp>.sql` + verify non-empty SQL dump and row counts of `users`, `user_devices`, `attendance_records`, `academic_completions`, `push_subscriptions`.
2. **Forward-Compatibility Check:** Migration `0012` is strictly additive (`CREATE INDEX IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN group_name_norm TEXT`), so running `v4.4.2` Worker remains 100% compatible during zero-downtime rollout.
3. **Apply on Staging First:** Run `wrangler d1 migrations apply uni-schedule-staging-db --remote`, verify `EXPLAIN QUERY PLAN` index seeks and row counts.
4. **Apply on Production (Only After Owner Go-Live Sign-Off):** Apply `0012`, deploy v5.0.0 Worker, run health + read smoke tests.
5. **Rollback Strategy:** Because `0012` is additive, Worker rollback to `v4.4.2` requires **no destructive DDL rollback**; if emergency DB restore is ever needed, restore from the verified Step 1 export.

## Wave 5B.2 — Verified Database Identifiers & Migration 0013

- **Verified Read-Only Wrangler Identifiers (`workers/api/wrangler.toml`):**
  - Production D1: `uni-schedule-db` — UUID `6f4410a0-5082-452a-9a5b-9e58b9cbfe3e`
  - Staging D1: `uni-schedule-staging-db` — UUID `be373ae1-65ad-4243-96bf-5a7d9cf07aa2` *(replaces erroneous historical doc reference `uni-schedule-db-staging`)*
- **Local-Only New Migration:** `workers/api/migrations/0013_wave5b2_group_norm_and_cron_queue.sql`
  - Adds `notification_delivery_queue` + 3 indexes (`idx_ndq_pending_due`, `idx_ndq_expires`, `idx_ndq_cleanup`) for V5-026.
  - Backfills & repairs `university_groups.group_name_norm` across all rows with explicit Ukrainian Cyrillic lowercasing, all 13 Latin homoglyphs (both cases), and whitespace stripping matching TypeScript `normalizeGroupHomoglyphs()` byte-for-byte (V5-030).
- **Local Verification (`RealSqliteD1`):** Verified fresh `0001..0013`, populated upgrade `0011 -> 0012 -> 0013`, NULL/empty backfill (0 remaining), idempotency, and `EXPLAIN QUERY PLAN` B-tree seek via `idx_university_groups_univ_norm`.
- **Remote Status:** **NOT APPLIED** to staging or production D1 (strictly local until Staging Gate).
