# Wave 5 — Toolchain Upgrade Decision (`V5-014`)

- **Updated:** 2026-12-08
- **Isolated Candidate Branch:** `v5/toolchain-upgrade-candidate` @ `cff096ac6915c18e6c29803548697cd9d254e390` (NOT merged into `v5/wave5-independent-reaudit`).
- **Policy Followed:** Zero `npm audit fix --force`; zero autonomous integration into main v5 candidate.

## Empirical Comparison (Current Wave 4 vs Isolated Candidate `cff096a`)
| Track | Current (`38bf68e`) | Isolated Candidate (`cff096a`) | Advisories (Before -> After) | Typecheck & Tests | Build Status |
| :--- | :--- | :--- | :---: | :---: | :---: |
| **Backend (`workers/api`)** | `wrangler@^4.0.0`, `@cloudflare/workers-types@^4.20250501.0` | `wrangler@4.171.1`, `@cloudflare/workers-types@5.20261207.1` | `6 high` -> **`0`** | `typecheck:api` **PASS**, `test:api` **`72/72 PASS`** | **PASS** |
| **Frontend (Root)** | `vite@5.4.21`, `@vitejs/plugin-react@4.x` | `vite@8.4.2`, `@vitejs/plugin-react@6.3.1`, explicit `esbuild@latest` | `2 (1 high, 1 mod)` -> **`0`** | `typecheck` **PASS**, `test:unit` **`266/266 PASS`** (exact same CSP hash!) | **FAIL** on `vite.config.ts:70` (`Rolldown` requires function `manualChunks(id)` instead of object literal) |

## Exact Advisory IDs Verified on Current Baseline
- **Production Runtime (`npm audit --omit=dev`):** **`0` advisories**.
- **Root Dev (`2`):** `esbuild` (`1102341`), `vite` (`1116229, 1120784, 1242622, 1242651, 1242658, 1242724, 1242730, 1243432`).
- **Backend Dev-CLI (`6`):** `wrangler` (`1112456`), `miniflare`, `sharp` (`1124066, 1193725, 1241331`), `undici` (`1112497..1244533`), `ws` (`1119108, 1123259, 1251030`), `zod` (`1243066`).

## Split Recommendation for Owner Decision
1. **Backend (`wrangler@4.171.1` + `@cloudflare/workers-types@5.20261207.1`):** **`INTEGRATE BEFORE RELEASE`** — zero breaking code changes, `typecheck:api` + `72/72` backend tests pass cleanly, eliminates all 6 high CLI advisories.
2. **Frontend (`vite@8.4.2` + `@vitejs/plugin-react@6.3.1` + explicit `esbuild`):** **`DEFER WITH DOCUMENTED RISK`** (post-v5.0.0) — Vite 8 switches the production bundler from Rollup to Rolldown (requiring `manualChunks` function rewrite + full browser compatibility re-QA), whereas `vite@5.4.21` has **`0` production runtime advisories**. *(Alternative: if Owner wants `0` dev advisories pre-release, migrate `manualChunks` to function form on `v5/toolchain-upgrade-candidate` and run full Playwright E2E before merging.)*
