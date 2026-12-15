# Wave 4 — Integrated Verification & Test Results

- **Updated:** 2026-12-08
- **Branch:** `v5/wave4-perf-cleanup-qa`

| Verification Gate | Command / Harness | Result | Details |
| :--- | :--- | :---: | :--- |
| Frontend Typecheck | `npm run typecheck` (`tsc --noEmit`) | **PASS** | `0` errors |
| Backend Typecheck | `npm run typecheck:api` (`tsc --noEmit`) | **PASS** | `0` errors |
| Static Quality Gate | `npm run lint:static` | **PASS** | `146` production TS/TSX files scanned, `0` violations |
| Frontend Unit Tests | `npm run test:unit` | **PASS** | **`266/266 PASS`** (`52` suites, `0` fail) |
| Backend API & SQLite Tests | `npm run test:api` | **PASS** | **`72/72 PASS`** (`22` suites, `0` fail) |
| **Total Automated Tests** | `npm run check:all` | **PASS** | **`338/338 PASS`** |
| Production Build | `npm run build` (`vite build`) | **PASS** | `index-*.js`: **`395.56 kB` raw / `115.28 kB` gz**; `index-*.css`: **`74.48 kB`** |
| Wave 2 SQLite Benchmark | `npx tsx workers/api/scripts/wave2-benchmark.ts after` | **PASS** | `0` regression (`100` subs `93.41 ms`, `1000` subs `910.70 ms`, `5000` subs `3248.07 ms`) |
| Strict CSP + Lazy Tabs + Crash Recovery E2E | Playwright (`w4_strict_csp_and_e2e.py`) | **PASS** | `0` CSP violations, `0` page/console errors, all `5/5` tabs verified, `crash_recovery_ok: true`, `offline_html_ok: true` |
| Git Hygiene | `git diff --check` | **PASS** | `0` whitespace/conflict issues |
| Dependency Audit | `npm audit --json` (root + `workers/api`) | **REPORTED** | `0` runtime advisories; `2` root dev + `6` backend dev-CLI advisories (`V5-014 PARTIALLY_FIXED`) |
