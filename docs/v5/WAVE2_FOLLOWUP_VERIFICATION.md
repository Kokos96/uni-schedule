# UNI SCHEDULE v5.0.0 — WAVE 2 FOLLOW-UP VERIFICATION (`WAVE2_FOLLOWUP_VERIFICATION.md`)

- **Date:** `2026-12-08`
- **Test Suite:** `workers/api/tests/w3Wave2Followup.test.ts` (Real SQLite 3 via `node:sqlite`, committed in `715004b`)

## 1. Cron Multi-Tick Delivery Correctness (Section 2.1)
- **Real Concurrency Bug Caught & Fixed (`715004b`):** Under `MAX_CONCURRENT_DELIVERIES = 5` and `MAX_PUSH_SUBREQUESTS_PER_TICK = 40`, checking the counter before `await` and incrementing after `await` allowed `+5` concurrent overshoot (`45` sent instead of `40`). Fixed by reserving `pushSubrequestsUsed += 1` **synchronously before `await`** and releasing (`-= 1`) if `claimRes.meta.changes === 0` (already deduplicated).
- **Verified Multi-Tick Result (`100` eligible subscribers, budget `40/tick`):**
  - Tick 1 (`08:00`): `40` attempted, `40` delivered, `0` deduplicated.
  - Tick 2 (`08:01`): `80` attempted, `40` delivered, `40` deduplicated.
  - Tick 3 (`08:02`): `100` attempted, `20` delivered, `80` deduplicated.
  - **Total:** `100/100` unique subscribers delivered (including tail `#99`), **`0` duplicates, `0` starvation, `0` lost pushes**.

## 2. D1 Migration `0012` Upgrade & Query Plans (Section 2.2)
- Verified BOTH clean `0001`–`0012` install AND live upgrade path `0011 -> 0012` on a populated synthetic SQLite 3 database (`attendance_records`, `academic_event_completions`, `schedule_sync_logs` preserved 100%).
- **Terminology Note:** B-tree indexed lookup on `(university_id, group_name_norm)` is `O(log N)` index seek (not theoretical constant `O(1)`), replacing full `O(N)` table scan.
- Zero remote D1 migrations were executed.

## 3. Operational Data Retention (`pruneOperationalTables`, Section 2.3)
- Verified idempotency across repeated consecutive invocations and missed maintenance windows.
- Strictly verified that `attendance_records`, `academic_event_completions`, `student_profiles`, and `schedule_sync_logs` rows matching `history_backfill:%` are **100% preserved**.
- Retention windows: `rate_limit_buckets` (`reset_at < now - 1h`), `notification_logs` (`30d`), `schedule_sync_logs` (`30d` excluding `history_backfill:%`), `academic_notification_deliveries` (`180d`).

## 4. Device Limit (`MAX_ACTIVE_DEVICES_PER_USER = 10`, Section 2.4)
- Verified revoking 1 of 10 devices (`revoked_at = now`) immediately re-enables linking (`201 Created`) without deleting any historical device row.
- Existing accounts with `>10` devices continue functioning normally on existing tokens; only *new* links beyond 10 require revoking an unused device in Settings (prevents unbounded D1 device-table abuse while supporting phone + tablet + laptop + OLD/NEW PWA migration).

## 5. VAPID Caching (Section 2.5)
- Verified `createVapidJwt` rotates cleanly upon 12h expiry (5-min pre-expiry buffer) and never reuses cached `CryptoKey` or JWT when VAPID keys change; caches bounded to `4` keys and `16` origins.
