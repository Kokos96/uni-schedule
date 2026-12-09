# Uni Schedule v5.0.0 — Dependency Audit (Updated Post-Wave 4)

- **Updated:** 2026-12-08
- **Runtime Vulnerabilities:** **`0`** (clean production bundle and Worker runtime).
- **Dev-Only Advisories:** `2` root (`vite@5` / `esbuild`) + `6` `workers/api` (`wrangler` CLI).
- **Preserved Active Dependencies:** `clsx` and `tailwind-merge` verified as actively used across 18 UI components via `src/utils/cn.ts` (NOT dead code).
- **Detailed Upgrade Proposals:** See [`TOOLCHAIN_UPGRADE_REPORT.md`](./TOOLCHAIN_UPGRADE_REPORT.md).

## Wave 5B.4 — Live npm audit JSON Evidence (2026-12-10)

- **Main Branch `v5/wave5b4-security-ci-toolchain`:**
  - Production runtime (`npm audit --omit=dev`): **0 vulnerabilities**.
  - Root dev (`docs/v5/benchmarks/npm-audit-root-before.json`): **2** (`vite` high, `esbuild` moderate; fixed by major `vite@8.4.2`).
  - API dev-CLI (`docs/v5/benchmarks/npm-audit-api-before.json`): **6 high** (`wrangler`, `miniflare`, `sharp`, `undici`, `ws`, `zod`).
- **Isolated Candidates:**
  - `v5/toolchain-backend-wrangler` (`9bb532d`, `npm-audit-api-candidate.json`): **0/0 vulnerabilities**.
  - `v5/toolchain-frontend-vite8` (`29a4eee`, `npm-audit-root-candidate.json`): **0/0 vulnerabilities**.
