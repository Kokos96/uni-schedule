# UNI SCHEDULE v5.0.0 — DATABASE & D1 MIGRATIONS REPORT (`V5.04`)

## 1. Live vs Local D1 State (Verified Read-Only)

| Database | UUID | Live File Size | Local Migrations (`0001`–`0011`) | Live Migration Status |
|---|---|---:|---|---|
| **Production** (`uni-schedule-db`) | `6f4410a0-5082-452a-9a5b-9e58b9cbfe3e` | `7,815,168` bytes (**7.45 MB**) | 11 SQL files | `✅ No migrations to apply!` |
| **Staging** (`uni-schedule-staging-db`) | `be373ae1-65ad-4243-96bf-5a7d9cf07aa2` | `1,040,384` bytes (**0.99 MB**) | 11 SQL files | `✅ No migrations to apply!` |

*(Table-level live row counts were NOT queried to preserve strict read-only minimal-touch discipline; live file size already confirms significant accumulated data in `uni-schedule-db`.)*

## 2. Critical Database & Query Findings

1. **Concurrent Schedule Write Corruption (`V5-025`, P1):**
   - `schedule_entries` (`0001_initial.sql:64-83`) uses `id TEXT PRIMARY KEY` (random UUID) with no `UNIQUE(group_id, lesson_id, lesson_date)`.
   - `handleGetSchedule` (`universities.ts:740-797`) inserts in 100-row batches with `updated_at = now` and then runs `DELETE ... WHERE updated_at != now`. Concurrent refreshes either delete each other's rows (0 rows!) or double all rows when `T1 === T2`.
2. **Unbounded Growth Across 4 Tables (`V5-028`, P1):**
   - Zero `DELETE` retention anywhere in `workers/api/src/` for `rate_limit_buckets`, `notification_logs`, `schedule_sync_logs`, and `academic_notification_deliveries`.
   - Note: `schedule_sync_logs.error_message` stores permanent `history_backfill:<from>..<to>` markers (`universities.ts:986-991`), so retention SQL MUST preserve `error_message LIKE 'history_backfill:%'` (or move backfill markers to a dedicated table).
3. **Missing Composite Indexes (`V5-029`, P2):**
   - `attendance_records` incremental pull queries `(user_id, server_updated_at > ?)` with no matching index (`0003` only indexes `(user_id, lesson_date, updated_at)`).
   - `academic_events` Cron query (`scheduler.ts:998-1003`) omits `scope_type = 'group'`, breaking SQLite prefix use of `idx_academic_events_group_date(university_id, scope_type, group_id, event_date)`.
   - `push_subscriptions` Cron query filters `fail_count < 10 ORDER BY created_at ASC` with no `(fail_count, created_at)` index.
4. **Full-Table Scans & Write Amplification (`V5-030`, `V5-032`, P2):**
   - `university_groups` has no indexed `group_name_norm` column → group search and invalid group typos scan up to 5,000 rows in JS.
   - Every authenticated `GET` triggers 2 synchronous D1 writes (`rate_limit_buckets` + `user_devices.last_seen_at`).
   - `runNotificationCron` executes N+1 `SELECT`s per subscription (`attendance_records` + `student_profiles`) — ~2,000+ D1 queries/tick at 500 subscriptions (`V5-026`).
5. **LWW / TOCTOU Data Integrity Gaps (`V5-031`, P2):**
   - `academic_event_completions` (`academic.ts:392-405`) lacks UTC normalization & clock-skew clamping (future timestamp permanently locks row).
   - `push_subscriptions` (`push.ts:218-256`) checks ownership in a separate `SELECT` before `ON CONFLICT(endpoint) DO UPDATE` without `WHERE user_id = excluded.user_id`.
   - `notification_preferences` (`push.ts:332-558`) performs unlocked read-modify-write overwriting all 19 columns.
   - `releases.eligibility_cutoff_at` (`releases.ts:225`) freezes across unpublish/republish cycles.
6. **Historical Repair Script Caution:**
   - `docs/migrations/v4.1.1-repair-university-groups.sql` resets `faculty_id = NULL` for ALL `lnu` groups without a transaction and only repopulates 5 faculties. Must be marked `DEPRECATED / HISTORICAL` so it is never executed on live D1.

## 3. Proposed Migration `0012_v5_indexes_and_integrity.sql` (For Post-G1 Planning Only)
- Add `idx_attendance_user_server_updated ON attendance_records(user_id, server_updated_at)`
- Add `idx_push_subscriptions_active ON push_subscriptions(fail_count, created_at)`
- Add `idx_rate_limit_buckets_reset_at ON rate_limit_buckets(reset_at)`
- Add `idx_notification_logs_sent_at ON notification_logs(sent_at)`
- Add `group_name_norm TEXT` + `idx_university_groups_norm ON university_groups(university_id, group_name_norm)`
- Pre-migration prerequisite: `wrangler d1 export` backup + D1 Time Travel bookmark verified on staging first.
