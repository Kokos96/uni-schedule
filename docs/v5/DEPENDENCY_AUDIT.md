# Uni Schedule v5.0.0 — Dependency Audit (Updated Post-Wave 4)

- **Updated:** 2026-12-08
- **Runtime Vulnerabilities:** **`0`** (clean production bundle and Worker runtime).
- **Dev-Only Advisories:** `2` root (`vite@5` / `esbuild`) + `6` `workers/api` (`wrangler` CLI).
- **Preserved Active Dependencies:** `clsx` and `tailwind-merge` verified as actively used across 18 UI components via `src/utils/cn.ts` (NOT dead code).
- **Detailed Upgrade Proposals:** See [`TOOLCHAIN_UPGRADE_REPORT.md`](./TOOLCHAIN_UPGRADE_REPORT.md).
