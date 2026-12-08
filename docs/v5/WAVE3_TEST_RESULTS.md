# UNI SCHEDULE v5.0.0 — WAVE 3 VERIFICATION & TEST RESULTS (`WAVE3_TEST_RESULTS.md`)

- **Date:** `2026-12-08`
- **Branch:** `v5/wave3-ux-parser-safe-migration` (`e3849c1`)

## 1. Automated Verification Matrix (`npm run check:all` — Exit Code `0`)

| Gate | Wave 2 Baseline | Wave 3 Result | Delta |
|---|---|---|---|
| Frontend `typecheck` | PASS | **PASS** | `0` errors |
| Backend `typecheck:api` | PASS | **PASS** | `0` errors |
| `lint:static` | PASS (`137` files) | **PASS (`141` files, `0` violations)** | `+4` Safe Migration files clean |
| Frontend `test:unit` | `228/228 PASS` | **259/259 PASS** (`0` fail) | **`+31` new tests** (`w3GroupA`, `w3GroupB`, `h01SafeMigration`, `w3GroupC`) |
| Backend `test:api` | `69/69 PASS` | **72/72 PASS** (`0` fail) | **`+3` Wave 2 follow-up tests** |
| Production `vite build` | `532.28 kB` (`159.04 kB` gz) | **`578.07 kB` (`171.36 kB` gz)** (`17.30s`) | `+45.79 kB` raw / `+12.32 kB` gz (Wave 4 split target) |
| `git diff --check` | PASS | **PASS** | Clean |

## 2. Playwright Browser E2E Results (Local Chromium, Exact `vercel.json` CSP Headers)
- **Isolated 2-Context OLD -> NEW Safe Migration (`w3_safe_migration_e2e.py`):**
  - Context A (OLD): exported `schemaVersion: 3`, **`0` secrets leaked** (`syncToken` / `userId` absent), `0` CSP violations.
  - Context B (NEW, isolated storage): uploaded exported JSON -> `Replace` -> reloaded -> verified exact preservation of `universityProfile` (`ЕкЕ-11с`), `attendance` (`1`), `notes` (`1`), `deadlines` (`1`), `academicCompletions` (`1`), independent auth identity, `0` CSP violations, `0` page errors.
- **Pre-Hydration Crash Recovery (`V5-045`, Context C):**
  - Pre-seeded recovery journal + corrupted `localStorage` -> reloaded -> `src/main.tsx` restored pre-import snapshot synchronously BEFORE React mounted -> journal cleared -> recovered data survived reload (`crashRecoveryRestoredPreImport: true`).
- **PWA Update/Rollback/Multi-Tab/Offline (`V5-039`, Wave 2 follow-up):** PASS on synthetic SW revisions (`SW39` untouched).

## 3. Explicitly NOT TESTED Locally (Deferred to Staging / Gate G5)
- **Physical iPhone Safari / Standalone PWA acceptance** (iOS Share Sheet, blob download with deferred revoke, native swipe gestures on physical touch screen, H01 restricted viewport card on physical iOS): **NOT TESTED** — Chromium/Playwright is NOT a substitute for physical iPhone acceptance (see `PHYSICAL_ACCEPTANCE_CHECKLIST.md`).
- **Live Cloudflare Staging Load Test & D1 `0012` Staging Migration:** **NOT TESTED** (deferred to Gate G5).
