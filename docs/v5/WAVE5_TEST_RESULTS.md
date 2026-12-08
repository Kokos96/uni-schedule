# Wave 5 — Comprehensive Regression & Verification Results

- **Updated:** 2026-12-08
- **Branch:** `v5/wave5-independent-reaudit` (`38bf68e` code baseline)

| Verification Gate | Status | Evidence / Result |
| :--- | :---: | :--- |
| Frontend Typecheck (`npm run typecheck`) | **PASS** | `0` errors (`src/` only; tests/scripts excluded — `V5-064`) |
| Backend Typecheck (`npm run typecheck:api`) | **PASS** | `0` errors |
| Static Quality Gate (`npm run lint:static`) | **PASS** | `146` files, `0` violations (blind spots logged as `V5-057`) |
| Frontend Unit Suite (`npm run test:unit`) | **PASS** | **`266/266 PASS`** (`52` suites, `0` skipped, `0` weakened assertions) |
| Backend API & SQLite Suite (`npm run test:api`) | **PASS** | **`72/72 PASS`** (`22` suites, `0` skipped) |
| **Total Automated Tests** | **PASS** | **`338/338 PASS`** |
| Clean Production Build (`vite build`) | **PASS** | `395.56 kB` raw / `115.28 kB` gz (`0` warnings) |
| Built-Artifact CSP Hash Check (`dist/index.html`, `dist/offline.html`) | **PASS** | `3/3` SHA-256 hashes match `vercel.json` byte-for-byte |
| Head-to-Head Playwright Perf (`v4.4.2` vs Wave 4) | **PASS** | Cold startup `1370.4 -> 1114.6 ms` (`-18.7%`), FCP `832 -> 772 ms`, `0` CSP violations |
| D1 Migrations `0001..0012` Fresh + `0011->0012` (SQLite 3.45.1) | **PASS** | Schema compatible, `0` data loss (`group_name_norm` writer gap logged under `V5-030`) |
| Wave 2 SQLite Cron Benchmark (`100..5000` subs) | **PASS (LOCAL)** | `0` regression vs Wave 2 (`5-min` deferral starvation gap logged under `V5-026`) |
| Isolated Toolchain Candidate (`v5/toolchain-upgrade-candidate` `cff096a`) | **MIXED** | `0/0` audit advisories; `wrangler@4.171.1` + `workers-types@5` **`72/72 PASS`**; `vite@8.4.2` build fails on object `manualChunks` |
| Physical iPhone Acceptance (Safe Migration, Gestures, Offline, Push) | **NOT TESTED / BLOCKED** | Emulation ≠ physical iPhone acceptance; requires Owner physical QA |
| Remote Staging / Production Deployment | **BLOCKED** | Not authorized in Wave 5; production frozen at `v4.4.2` (`a07777d`, SW39) |
