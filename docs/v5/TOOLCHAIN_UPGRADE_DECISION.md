# UNI SCHEDULE v5.0.0 — TOOLCHAIN OWNER DECISION PACKAGE (`V5-014`)

> **Neither candidate has been merged into `v5/wave5b4-security-ci-toolchain`.** Both are preserved as isolated local branches awaiting explicit Owner authorization.

## 1. Backend Candidate: `v5/toolchain-backend-wrangler` — Recommendation: **INTEGRATE BEFORE RELEASE**
- **Exact SHA:** `9bb532d` (based on `fb6f5d9`)
- **Dependency Changes:** `wrangler` (`^4.0.0` -> `^4.172.1`), `@cloudflare/workers-types` (`^4.20250501.0` -> `^5.20261208.1`); `compatibility_date` unchanged (`2025-05-01`).
- **Advisories BEFORE/AFTER:** `6 high` -> **`0/0`** (`npm-audit-api-before.json` vs `npm-audit-api-candidate.json`).
- **Runtime Impact:** 0 runtime code changes; dev-CLI security hygiene.
- **Verification:** Clean `npm ci`, `typecheck`, `88/88` backend tests, `wrangler deploy --dry-run` (`361.94 KiB` / `69.85 KiB` gz) — ALL PASS.
- **Rollback:** Revert 2 files (`workers/api/package.json`, `workers/api/package-lock.json`).

## 2. Frontend Candidate: `v5/toolchain-frontend-vite8` — Recommendation: **INTEGRATE BEFORE RELEASE (after Staging/Browser Smoke)**
- **Exact SHA:** `29a4eee` (based on `fb6f5d9`)
- **Dependency Changes:** `vite` (`^5.4.10` -> `^8.4.2`), `@vitejs/plugin-react` (`^4.3.3` -> `^6.3.1`), explicit `esbuild` (`^0.28.2` for `themeBootstrapPlugin`), `vite.config.ts` `manualChunks` migrated to Rolldown-compatible function form.
- **Advisories BEFORE/AFTER:** `2` (`1 high` vite, `1 moderate` esbuild) -> **`0/0`** (`npm-audit-root-before.json` vs `npm-audit-root-candidate.json`).
- **Bundle & Build Comparison:**
  - Build time: `9.44s`–`19.49s` -> **`2.00s`** (4.7x faster)
  - Main JS: `401.63 kB` raw / `117.30 kB` gzip -> **`389.22 kB` raw / `106.82 kB` gzip** (`-10.48 kB` gzip)
  - SW precache manifest & `dist/index.html` CSP SHA-256 hashes: **100% PASS**
  - Unit tests: **300/300 PASS**
- **Remaining Risk:** Major bundler switch (Rollup -> Rolldown) requires live browser/staging smoke test before production cutover.
- **Rollback:** Revert 3 files (`package.json`, `package-lock.json`, `vite.config.ts`).
