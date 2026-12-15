# UNI SCHEDULE v5.0.0 — WAVE 1A FOLLOW-UP VERIFICATION

- **Date:** `2026-12-08`
- **Scope:** Follow-up edge-case verification requested by Owner upon conditional acceptance of Wave 1A (`9de2aa7cf1d33d4de0db8934190a7e816e12f6fc`).

---

## 1. D1 Schedule Persistence Concurrency (`V5-025` — Hardened in `b3be8d4`)

- **Follow-Up Findings Checked:**
  1. Same-millisecond concurrent refresh with different lesson sets: previously `updated_at = nowIso` could collide if two workers started within the same millisecond. **Hardened:** `writeToken = "${nowIso}#${uuid8}"` guarantees uniqueness per write transaction.
  2. Stale refresh resurrecting deleted rows: previously `INSERT` ran unconditionally before conditional `DELETE`. **Hardened:** both `INSERT` and `DELETE` now carry the atomic SQL guard `WHERE NOT EXISTS (SELECT 1 FROM university_groups WHERE id = ? AND last_synced_at IS NOT NULL AND last_synced_at > ?)`.
  3. Legacy random-UUID rows and `>400` lesson windows: verified via `workers/api/tests/w1a06D1Concurrency.test.ts` (`4/4 PASS`).

## 2. Attendance Sync Purity & Partial-Ack Safety (`V5-041` — Hardened in `b3be8d4`)

- **Follow-Up Findings Checked:**
  1. Removed side-effect assignment `recordsRef.current = merged` inside React's `setRecords((latest) => ...)` updater in `src/hooks/useAttendance.ts`, making the updater 100% pure under `React.StrictMode` double invocation.
  2. Verified `tests/unit/w1a09StaleAttendanceRace.test.ts` (`2/2 PASS`) and `tests/unit/w1a08AttendanceChunking.test.ts` (`3/3 PASS`).

## 3. Staging D1 Migration Discrepancy (Read-Only Resolution)

- **Observed Earlier:** An earlier background task log snapshot showed `0010`/`0011` lines mid-stream.
- **Read-Only Re-Verification (`2026-12-07` & `2026-12-08`):**
  - `npx wrangler d1 migrations list uni-schedule-staging-db --env staging --remote` -> **`✅ No migrations to apply!`**
  - `npx wrangler d1 migrations list uni-schedule-db --remote` -> **`✅ No migrations to apply!`**
- **Conclusion:** All 11 migrations (`0001`–`0011`) are cleanly applied on both production (`7.45 MB`) and staging (`0.99 MB`). Zero remote writes were performed.

## 4. Isolated Local PWA & CSP E2E

- Verified via `w1b_csp_pwa_e2e.py` against freshly built `dist/` with exact `vercel.json` headers: Service Worker registers and activates (`/sw.js`), serves `200 OK` on offline reload, preserves `localStorage` across reloads, and produces `0` CSP violations or runtime errors across all 5 tabs.

## 5. CI Workflow & Node Toolchain (`V5-002`, `V5-004`)

- Confirmed `.nvmrc` (`22`) and `package.json` `engines.node` (`>=22.0.0 <23.0.0`) align with `.github/workflows/ci.yml` (`node-version: '22'`) and local `v22.23.5`.
- Remote GitHub Actions execution remains pending owner-approved push/PR (honestly distinguished from local verification).
