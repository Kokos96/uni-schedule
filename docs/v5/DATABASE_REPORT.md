# UNI SCHEDULE v5.0.0 — CLOUDFLARE D1 DATABASE REPORT (`DATABASE_REPORT.md`)

- **Date:** `2026-12-08`
- **Production DB (Read-Only Observed):** `uni-schedule-db` (`7.45 MB`, migrations `0001`–`0011` applied).
- **Staging DB (Read-Only Observed):** `uni-schedule-staging-db` (`0.99 MB`, migrations `0001`–`0011` applied).
- **Local Verification Engine:** `node:sqlite` (Real SQLite 3 executing migrations `0001`–`0012`).

## 1. New Versioned Migration: `workers/api/migrations/0012_wave2_indexes_and_hygiene.sql` (Local Only)
100% additive and forward-compatible (zero destructive drops, zero data loss; rollback = `DROP INDEX`):

| Index / Column | Finding | Target Query / Benefit |
|---|---|---|
| `idx_attendance_user_server_updated(user_id, server_updated_at)` | `V5-029` | Eliminates `USE TEMP B-TREE FOR ORDER BY` on incremental attendance pulls |
| `idx_push_subs_active_created(fail_count, created_at)` | `V5-029` | Replaces full `SCAN push_subscriptions` with index seek on Cron ticks |
| `idx_rate_limit_buckets_reset_at(reset_at)` | `V5-028` | Index seek for daily TTL cleanup of expired rate-limit buckets |
| `idx_notification_logs_sent_at(sent_at)` | `V5-028` | Index seek for daily 30-day TTL cleanup of `notification_logs` |
| `idx_schedule_sync_logs_synced_at(synced_at)` | `V5-028` | Index seek for daily 30-day TTL cleanup of `schedule_sync_logs` |
| `idx_academic_notif_deliveries_sent_at(sent_at)` | `V5-028` | Index seek for daily 180-day TTL cleanup of `academic_notification_deliveries` |
| `university_groups.group_name_norm` + `idx_university_groups_univ_norm(university_id, group_name_norm)` | `V5-030` | O(1) indexed homoglyph/unknown group lookup instead of full-table scan |

## 2. `EXPLAIN QUERY PLAN` BEFORE vs AFTER (Real SQLite 3)

| Query | BEFORE (`0001`–`0011`) | AFTER (`0001`–`0012`) |
|---|---|---|
| Incremental attendance pull | `idx_attendance_user_date` + **`USE TEMP B-TREE`** | **`idx_attendance_user_server_updated`** (no temp B-tree) |
| Academic Cron events | `idx_academic_events_faculty_date (university_id=?)` | **`idx_academic_events_group_date (university_id, scope_type, group_id, event_date)`** |
| Active push subscriptions | **`SCAN push_subscriptions`** + temp B-tree | **`idx_push_subs_active_created (fail_count<?)`** |
| `rate_limit_buckets` prune | **`SCAN rate_limit_buckets`** | **`idx_rate_limit_buckets_reset_at (reset_at<?)`** |
| `notification_logs` prune | **`SCAN notification_logs`** | **`idx_notification_logs_sent_at (sent_at<?)`** |
| Unknown group lookup | `idx_university_groups_lookup (university_id=?)` | **`idx_university_groups_univ_norm (university_id=?, group_name_norm=?)`** |

## 3. Daily Operational Retention Policy (`V5-028`)
- Executed via `pruneOperationalTables()` once daily at `03:00–03:04 Europe/Kyiv`:
  - `rate_limit_buckets`: delete `reset_at < now - 1h`.
  - `notification_logs`: delete `sent_at < now - 30d`.
  - `schedule_sync_logs`: delete `synced_at < now - 30d` **AND `error_message NOT LIKE 'history_backfill:%'`** (100% preserves backfill markers).
  - `academic_notification_deliveries`: delete `sent_at < now - 180d`.

## 4. `V5-025` Concurrency Semantics (Verified on Real SQLite 3)
- Authoritative freshness watermark is `university_groups.last_synced_at` (`ISO-8601 UTC`).
- Stale refreshes (`nowIso < last_synced_at`) are 100% no-ops (`WHERE NOT EXISTS (last_synced_at > nowIso)` on both `INSERT` and `DELETE`).
- Identical-millisecond concurrent snapshots (`t1 === t1`) converge cleanly via Last-Writer-Wins (`updated_at != writeToken`) with zero merged/duplicate rows and atomic `db.batch()` rollback on failure.

## Wave 5B.2 — D1 Concurrency & Index Integrity Update

- **V5-025 (`012767f`):** Added monotonic `AND (last_synced_at IS NULL OR last_synced_at <= ?)` watermark guard to `publishMetadataStmt` and valid-empty-window deletes/updates in `workers/api/src/routes/universities.ts`; converted `handleGetScheduleHistory` to deterministic PKs + single-batch atomic `persistHistorySliceAtomically`. Verified on real SQLite 3 (`w5b2V5025Concurrency.test.ts`).
- **V5-030 (`9d0ad20`, `c50fefd`):** All 4 `university_groups` writers now populate `group_name_norm`; `handleGetSchedule`, `handleGetScheduleHistory`, and `resolveCanonicalGroupKey` use indexed B-tree `O(log N)` lookups via `idx_university_groups_univ_norm` with `LIMIT 2` ambiguity protection (never merging distinct groups).
- **Verified D1 Targets:** Production `uni-schedule-db` (`6f4410a0-5082-452a-9a5b-9e58b9cbfe3e`), Staging `uni-schedule-staging-db` (`be373ae1-65ad-4243-96bf-5a7d9cf07aa2`).
