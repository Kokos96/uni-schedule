# Uni Schedule v5.0.0 — D1 Database Migration Runbook (`0001`–`0012`)

- **Updated:** 2026-12-08
- **Status:** Verified locally on real SQLite `3.45.1` (`PRAGMA foreign_keys = ON`) for BOTH fresh `0001..0012` AND populated `0011 -> 0012` upgrade with `0` schema conflicts and `100%` data preservation.
- **Pre-Production Blocker (`V5-030`):** Before applying `0012` to staging/production, add backfill + write-path population for `university_groups.group_name_norm` (currently nullable with 0 writers), and consider partial index `WHERE fail_count < 10` on `push_subscriptions`.

## Mandatory Production Migration Gates
1. **Pre-Migration D1 Export Backup:** `wrangler d1 export uni-schedule-db --remote --output=backup-pre-0012-<timestamp>.sql` + verify non-empty SQL dump and row counts of `users`, `user_devices`, `attendance_records`, `academic_completions`, `push_subscriptions`.
2. **Forward-Compatibility Check:** Migration `0012` is strictly additive (`CREATE INDEX IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN group_name_norm TEXT`), so running `v4.4.2` Worker remains 100% compatible during zero-downtime rollout.
3. **Apply on Staging First:** Run `wrangler d1 migrations apply uni-schedule-db-staging --remote`, verify `EXPLAIN QUERY PLAN` index seeks and row counts.
4. **Apply on Production (Only After Owner Go-Live Sign-Off):** Apply `0012`, deploy v5.0.0 Worker, run health + read smoke tests.
5. **Rollback Strategy:** Because `0012` is additive, Worker rollback to `v4.4.2` requires **no destructive DDL rollback**; if emergency DB restore is ever needed, restore from the verified Step 1 export.
