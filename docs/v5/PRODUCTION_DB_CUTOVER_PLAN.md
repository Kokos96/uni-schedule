# UNI SCHEDULE v5.0.0 — PRODUCTION D1 CUTOVER PLAN (`PRODUCTION_DB_CUTOVER_PLAN.md`)

- **Date:** `2026-12-15`
- **Target Database (FROZEN until explicit RC/Prod authorization):** `uni-schedule-db` (`6f4410a0-5082-452a-9a5b-9e58b9cbfe3e`)
- **Status:** **READY FOR AUTHORIZED CUTOVER** (NO production writes, migrations, or backfill executed yet).

---

## 1. Read-Only Production D1 Preflight Evidence (`2026-12-15`)

Executed after confirming `1.41M` remaining account-wide D1 `rowsRead` quota (`1,753` rows read = `0.035%` of Free cap, `0` writes):
- **Database Size:** **`7.63 MB`** (`1.53%` of `500 MB` Free cap).
- **Pending Migrations (`wrangler d1 migrations list uni-schedule-db --remote`):**
  1. `0012_wave2_indexes_and_hygiene.sql` (additive composite indexes + `university_groups.group_name_norm TEXT` column)
  2. `0013_wave5b2_group_norm_and_cron_queue.sql` (additive `notification_delivery_queue` table + **shallow 3-UPDATE `group_name_norm` backfill**, `depth <= 20`, verified on staging in `20.42 ms` with `0` mismatches vs `normalizeGroupHomoglyphs()`)
- **Duplicate `group_name_norm` Audit (`1,753` rows inspected):**
  - **Duplicate `group_name_norm` groups:** **`0`** (clean!).
  - **Unicode NBSP (`\u00a0`) rows:** **`0`** (clean!).

---

## 2. Safe Deduplication Contingency Procedure (If Any Duplicate Appears Before Cutover)

Because `academicScope` (`workers/api/src/utils/academicScope.ts`) intentionally fails closed (`invalid_scope`) if two `university_groups` rows share `(university_id, group_name_norm)`:
1. Re-run the read-only duplicate check immediately before cutover.
2. If any duplicate pair `(canonical_id, stale_id)` appears, preserve ALL dependent rows before deleting `stale_id`:
   - Re-point `student_profiles.group_id = canonical_id WHERE group_id = stale_id`
   - Re-point `schedule_entries.group_id` / `academic_events.group_id` / `schedule_sync_logs.group_id` (deduplicating PK conflicts cleanly)
   - Only then `DELETE FROM university_groups WHERE id = stale_id`.
3. Never delete a canonical group row or drop user profiles/attendance.

---

## 3. Authorized Production Cutover Sequence (Order-Sensitive)

1. **Quota Check:** Verify account-wide D1 `rowsRead < 3.5M` and `rowsWritten < 50k` before starting.
2. **Full Pre-Cutover Backup:**
   ```bash
   npx wrangler d1 export uni-schedule-db --remote --output ~/backups/prod-pre-v5-$(date +%Y%m%d-%H%M).sql
   ```
   Also record the current **Cloudflare D1 Time Travel bookmark** (7-day PITR window on Free plan).
3. **Apply Additive Migrations (`0012` + `0013`):**
   ```bash
   npx wrangler d1 migrations apply uni-schedule-db --remote
   ```
   *Backward compatibility:* `0012` and `0013` are 100% additive; frozen `v4.4.2` Worker continues working normally even before Worker cutover!
4. **Verify Post-Migration Integrity:**
   - `npx wrangler d1 migrations list uni-schedule-db --remote` → `No migrations to apply!`
   - Confirm `0` NULL/empty `group_name_norm` rows and `0` duplicate `group_name_norm` keys.
5. **Deploy v5.0.0 Worker (`uni-schedule-api`):**
   - Verify `MAX_PUSH_SUBREQUESTS_PER_TICK = "40"`, `REQUIRE_TOKEN_PEPPER = "true"`, `ALLOWED_ORIGINS = "https://uni-schedule-opal.vercel.app"`.
   - Smoke-test `/api/health`, `/api/schedule`, `/api/academic/calendar`, `X-Uni-Cache: HIT`.
6. **Validated Academic Import (423 Events — Separate Owner Authorization):**
   - Dry-run against fresh prod export first, then import ONLY the **423 validated events** (`1007`: +285 exams / +136 credits; `1006`: +2 exams; idempotent `INSERT OR IGNORE`, repeat = `0` writes).
   - Keep the **2 `.doc` review documents** and **105 ambiguous cells** quarantined until manual approval.

---

## 4. Rollback Compatibility & Recovery
- **Worker Rollback:** `npx wrangler rollback` immediately reverts Worker code to `v4.4.2`; `0012`/`0013` schema additions do NOT break `v4.4.2`.
- **Database Recovery:** If a data corruption event occurs, restore via Cloudflare D1 Time Travel (`wrangler d1 time-travel restore uni-schedule-db --bookmark <pre-cutover-bookmark>`) or the exported SQL snapshot.
