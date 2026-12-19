> [!WARNING]
> **HISTORICAL / SUPERSEDED (OMEGA-006):** Цей документ описує до-релізний план переходу `SW39 → SW40 → SW41` до виходу `v5.0.0` (`SW43`) і збережений лише як історичний артефакт. Для актуальної процедури відкату (`SW44+`, без прямого повернення на `SW39`) використовуйте канонічний документ [docs/ROLLBACK.md](../ROLLBACK.md).

# UNI SCHEDULE v5.0.0 — SERVICE WORKER RELEASE SAFETY & ROLLBACK PLAN (`SW_RELEASE_SAFETY_PLAN.md`)

- **Date:** `2026-12-15`
- **Finding:** `V5-042` (`PARTIALLY_FIXED` — release-dependent SW cutover intentionally held until RC)
- **Production SW (FROZEN):** `v39` (`rozklad-shell-v39`, `rozklad-assets-v39`)

---

## 1. Native Browser Lifecycle vs Application Defects (Wave 5B.6-R Verified)

| Behavior | Classification | Status |
|---|---|---|
| Waiting worker stays in `waiting` state while old tabs remain open until user clicks «Оновити» (`SKIP_WAITING`) or closes all tabs | **Native Browser Lifecycle** | Expected & preserved (prevents mid-session chunk mismatch). |
| Natural browser reload while an offline waiting rollback worker is pending can fail if the old SW deletes active caches on `activate` | **Historical SW Defect (Fixed in v5 SW)** | Resolved in v5 `public/sw.js` via `ASSET_CLIENTS_URL` live document leases (retains old `rozklad-assets-*` caches while old tabs are open; GC on next activation). |
| Integrity verification of precached assets + strict atomic shell preservation (never overwriting `SHELL_CACHE` HTML from live network before new SW activates) | **Application Guarantee** | Verified locally (`packageWorker.ts` SHA-256 hashes + `BUILD_HASHES` check in `public/sw.js`). |
| Physical iPhone / iOS WebKit update & rollback activation | **Unverified on Device** | **PENDING OWNER PHYSICAL QA** (Chromium emulation is NOT WebKit PASS). |

---

## 2. Controlled SW Cutover Procedure (RC Only — NOT Executed Yet)

1. **Revision Bump (`v39 → v40`):** Only at RC freeze, bump `CACHE_VERSION` in `public/sw.js` to `v40` (unique cache namespaces `rozklad-shell-v40` and `rozklad-assets-v40`).
2. **Precache Integrity:** `npm run build` executes `packageWorker()` which injects exact `BUILD_PRECACHE_URLS` and `BUILD_HASHES` (`SHA-256`) into `dist/sw.js` and `dist/precache-manifest.json`.
3. **Cache Retention & GC:** On `v40` activation, `v39` asset caches are retained if any open tab still holds a lease in `ASSET_CLIENTS_URL`, and garbage-collected cleanly once all tabs migrate to `v40`.
4. **User Data Safety:** SW caches ONLY static shell/assets/fonts (`rozklad-shell-*`, `rozklad-assets-*`); `localStorage` (notes, deadlines, attendance, `v2` academic cache, settings, `syncToken`) is NEVER cleared by SW updates or rollbacks.

---

## 3. Git-Reproducible Compatible Rollback Artifact

- **Rule:** NEVER roll back by deploying an unverified or pre-lease historical SW binary if mixed tabs are open offline.
- **Reproducible Rollback Source:**
  - **Primary (Code Rollback to v4.4.2):** Git tag `v4.4.2` (`a07777d79de0237aa612c121e30f8ec1362fe118`), reproducible with `git checkout v4.4.2 && npm ci && npm run build`, or instant Vercel Deployment Rollback to `dpl_5W74j4uhhYTKmkEZgcDsBe1C8C66`.
  - **Compatible Forward-Rollback (Recommended if v5.0.0 is already installed on devices):** Build `v4.4.2` UI with the v5 lease-retaining `public/sw.js` at a monotonically higher revision (`v41`) so iOS Safari/Chrome cleanly detects a byte-different SW, preserves open-tab chunks, and never triggers offline reload failure.
- **Status:** Physical iPhone update/rollback and Safe Migration remain **NOT PASSED** until tested by the owner on physical hardware.
