# UNI SCHEDULE v5.0.0 — WAVE 5B.3 FOLLOW-UP & OWNER DECISIONS VERIFICATION

## 1. V5-017 Independent Re-Verification (`31940e3`, `8bfb14a`, `8403d7a`, `c50fefd`, `8d4d72a`)

- **Diff Audit:** Confirmed `workers/api/src/routes/universities.ts:724-725` returns `coveredFrom: fresh.coveredFrom` and `coveredTo: fresh.coveredTo` (plus `historyAvailableFrom`) rather than `mergedEmptyFrom`, ensuring frontend `mergeScheduleHistory(..., { allowEmptySlice: true })` preserves cached autumn lessons while advancing `coveredTo`.
- **`w1a02WinterCache.test.ts` Audit:** Confirmed the assertion change in `8bfb14a` reflects the correct domain contract (`historyAvailableFrom === '2026-09-01'` while `coveredFrom > '2026-10-15'`), NOT weakened testing.
- **Real SQLite 3 Full-Flow Test (`w5b2V5017RealSqlite.test.ts`):** Verified both cache-miss AND cache-hit paths preserve autumn lessons, prevent upstream stampede, preserve `history_backfill:*` markers and `attendance_records`, and reject 502/parser failures.
- **Reviewer Edge Case Fixed (`c50fefd`):** Valid-empty-window branch now checks `rangesTouchOrOverlapIso` before merging `covered_from` in D1 `university_groups`, preventing false contiguous coverage across unfetched multi-day gaps.
- **Verdict:** **`VERIFIED_FIXED_LOCAL`** (confirmed by independent reviewer `c58ea0a3`).

## 2. V5-001 — Historical Release Drafts (`4.4.0` / `4.4.0.1`)

- **Current State:** `rel_4_4_0` and `rel_4_4_0_1` remain `draft` in `src/data/releases.ts` (not auto-published, not deleted).
- **Evidence:** Git tags include `v4.4.1` and `v4.4.2` (published in `RELEASES_CATALOG` and GitHub Releases); `4.4.0` and `4.4.0.1` were internal/preview winter iterations superseded by `v4.4.1`/`v4.4.2`.
- **Owner Decision Pending:** Confirm whether to (A) archive/mark `4.4.0`/`4.4.0.1` as superseded internal drafts or (B) remove them from the public catalog before v5.0.0 RC.

## 3. V5-042 — Service Worker Cutover

- **Current State:** Local SW cache-bucket & navigation fixes are preserved; `CACHE_VERSION` remains `'v39'` (live production `SW39` untouched).
- **RC Cutover Plan:** During Release Candidate only, bump `CACHE_VERSION` atomically to `'v40'` (or `'v50'`), verify unique cache namespace, offline `/manifest.json` + `/icons/*` + lazy chunks, and rollback procedure to `SW39`.

## 4. V5-037 — Clear All Product Contract Comparison (OWNER DECISION REQUIRED)

- **Honest Status Adjustment:** Adjusted from `VERIFIED_FIXED_LOCAL` -> **`PARTIALLY_FIXED`** because the Wave 5B.1 technical fix enqueues attendance & academic-completion delete tombstones that sync to the server and propagate to other linked devices — **account-wide deletion has NOT been approved as a product contract.**

| Dimension | Option 1: Device-Local Data Wipe | Option 2: Explicit Account-Wide Synchronized Deletion |
|---|---|---|
| **Local storage on this device** | Wiped (`attendance`, `notes`, `deadlines`, `completions`, sync tokens/queues) | Wiped |
| **Server D1 & other linked devices** | **Untouched** (device detaches/revokes local session token; other devices keep all data) | **Deleted across all devices** via explicit delete tombstones |
| **Accidental data-loss risk** | **Low** (recoverable by re-linking account or restoring from other device) | **High** (irreversible across all user devices without backup) |
| **UX requirement** | Button label: *"Очистити дані на цьому пристрої"* | Explicit danger confirmation + two-step phrase + separate option from local sign-out |
| **Recommendation** | **Recommended default** for "Clear All on Device" | Offer only as a separate explicit *"Видалити дані акаунта на всіх пристроях"* action if desired |
