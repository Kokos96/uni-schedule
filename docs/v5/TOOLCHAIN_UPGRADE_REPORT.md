# Wave 4 — Toolchain Upgrade Proposals (`V5-014` — W4-E)

- **Updated:** 2026-12-08
- **Policy:** Read-only audit + migration proposals ONLY. **No** breaking major upgrades were integrated and **no** `npm audit fix --force` was executed.

## Current `npm audit` Snapshot
- **Production Runtime Dependencies:** **`0` advisories** (`0` critical, `0` high, `0` moderate, `0` low).
- **Root Dev Dependencies:** `2` advisories (`1` high, `1` moderate) — transitive `esbuild` / `vite@5.4.21` dev server only (not shipped to production).
- **`workers/api` Dev-CLI Dependencies:** `6` advisories (`6` high) — transitive `wrangler@4` CLI dependencies only (not shipped to Cloudflare Worker runtime).

## Proposed Breaking Major Upgrades (Require Explicit Owner Approval)
| Package | Current | Proposed Target | Scope / Risk | Recommended Window |
| :--- | :---: | :---: | :--- | :--- |
| `vite` + `@vitejs/plugin-react` | `^5.4.10` (`5.4.21`) | `vite@6` or `vite@8` (LTS/latest) | Breaking Rollup/esbuild/plugin API changes; requires re-verifying `themeBootstrapPlugin` & `swPrecacheManifestPlugin` + CSP hash guard | Post-v5.0.0 or dedicated isolated Wave 5B branch |
| `wrangler` + `@cloudflare/workers-types` | `wrangler@^4.0.0`, `workers-types@^4.20250501.0` | Latest `wrangler@4.x` + `@cloudflare/workers-types@5` (if compatible) | Type signature updates in `workers/api/src/` and `tests/` | Dedicated backend toolchain PR with full `test:api` verification |

## Honest Status
- `V5-014` remains **`PARTIALLY_FIXED`** (`P2`) until Owner approves one of the major upgrade tracks above.
