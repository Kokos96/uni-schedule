# Uni Schedule — Canonical Rollback Procedure (`SW44+` & `v5.x`)

> **Canonical Source of Truth (OMEGA-006):** This document is the single authoritative rollback procedure for **Uni Schedule `v5.0.0` (`SW43`)** and **`v5.1.0+`**. Historical rollback notes in `docs/DEPLOYMENT.md` (`v2.0`) and `docs/v5/SW_RELEASE_SAFETY_PLAN.md` (`SW39–SW41`) are **superseded** and kept for historical provenance only.

---

## 1. Non-Negotiable Rollback Rules

1. **NEVER deploy raw historical `SW39` (or any older SW revision number) to production.** Active clients running `SW43` require a **strictly newer Service Worker revision (`SW44+`, or `SW(N+1)` for any future `SW(N)`)** to guarantee deterministic cache invalidation and update activation.
2. **NEVER execute destructive database rollbacks** (`DROP TABLE`, `DROP COLUMN`, manual `DELETE`) against production Cloudflare D1. All schema migrations (`0001`–`0015`) are strictly **additive and backward-compatible**.
3. **Always verify staging first** whenever time permits, and keep `STRUM` and billing configuration untouched.

---

## 2. Frontend & Service Worker Rollback (`SW44+`)

If a production frontend regression requires reverting UI/client behavior:

1. Check out the target known-good commit (or revert the offending commit(s) on a rollback branch).
2. **Bump the Service Worker revision** in `public/sw.js` to a strictly higher revision (`SW44+` when rolling back from `SW43`, or `SW(N+1)` in general) so `CACHE_VERSION` changes and browsers install the rollback worker.
3. Run full local verification (`npm run check:all`) and confirm `dist/` builds cleanly with a fresh SHA-256 precache manifest.
4. Deploy the compatible rollback build to Vercel production (`uni-schedule-opal.vercel.app`) and verify:
   - `GET /sw.js` returns the new `SW44+` `CACHE_VERSION`.
   - Active clients detect the update, preserve `localStorage` (notes, deadlines, attendance, profile), and boot cleanly offline.

---

## 3. Backend Cloudflare Worker Rollback & Re-Upgrade Compatibility

If a production Worker regression occurs after deploying `v5.1.0+`:

1. **Revert Worker code without touching D1 schema:**
   ```bash
   npx --prefix workers/api wrangler rollback
   ```
   *(Target known-good `v5.0.0` deployment version: `89ae4c76-3aad-4579-917c-9b928643e489`.)*
2. **Verify health:** `GET https://uni-schedule-api.lev68819.workers.dev/api/health` returns `{"ok":true,"db":"ok",...}`.

### Schema & Data Compatibility During Rollback + Re-Upgrade

| Migration | Additive Objects | Behavior Under Rolled-Back `v5.0.0` Worker | Behavior Upon Re-Upgrade to `v5.1.0+` |
|---|---|---|---|
| **`0014_wave_a_attendance_sync_cursor.sql`** | `attendance_sync_cursors`, `attendance_records.sync_seq`, `idx_attendance_user_sync_seq`, fallback triggers `trg_attendance_sync_seq_insert_fallback` & `trg_attendance_sync_seq_update_fallback` | `v5.0.0` Worker ignores `sync_seq`; **SQLite triggers automatically advance `attendance_sync_cursors.last_seq` and stamp `sync_seq`** on every `INSERT` and `UPDATE`. | **Zero missed records:** `v5.1.0+` clients pulling `sync_seq > lastSyncSeq` automatically receive every record written during rollback. |
| **`0015_wave_b_queue_claim_lease.sql`** | Nullable `claim_token`, `claimed_at` on `notification_delivery_queue` + `idx_ndq_claim_lease` | `v5.0.0` Worker ignores nullable columns safely. | `v5.1.0+` Worker resumes atomic lease claims cleanly (`claim_token IS NULL`). |

---

## 4. Mixed-Version Client Compatibility Matrix

- **Old `v5.0.0` client → New `v5.1.0` Worker:** Client sends `lastSyncAt` (no `lastSyncSeq`). Worker queries `server_updated_at >= ?` (inclusive to prevent same-millisecond skips; client LWW merge is idempotent) and returns `syncCursor` so the client transitions seamlessly upon upgrading.
- **New `v5.1.0` client → Rolled-back `v5.0.0` Worker:** `v5.0.0` Worker omits `syncCursor`. Client keeps syncing via `lastSyncAt` (`serverTime`) without errors.
- **Account Switch / Device Re-Bind:** `ATTENDANCE_SYNC_CURSOR_KEY` is scoped to `{ userId, seq }` and automatically resets on `userId` change to prevent cross-account cursor leakage.

---

## 5. Catastrophic Database Recovery (Last Resort Only)

Only in the event of severe data corruption (never for routine code rollbacks):

1. Export a forensic snapshot of current production D1 first.
2. Restore to a verified Cloudflare D1 Time Travel bookmark (`wrangler d1 time-travel restore uni-schedule-db --bookmark=<BOOKMARK>`).
3. Verify schema version (`d1_migrations`), row counts, and `/api/health` before re-enabling traffic.
