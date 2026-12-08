# UNI SCHEDULE v5.0.0 — DEPENDENCY AUDIT REPORT (`V5-014`)

- **Date:** `2026-12-08`
- **Status of `V5-014`:** **`PARTIALLY_FIXED`** (`b62e376` resolved 2 non-breaking root advisories; remaining advisories require owner-approved semver-major upgrades; `0` runtime vulnerabilities in browser bundle or Cloudflare Worker).
- **Policy Followed:** Zero `npm audit fix --force`; zero unapproved major upgrades.

## 1. Root (`package.json` / `package-lock.json`) — Reduced `4 -> 2` Advisories

| Package | Advisory / GHSA | Severity | Exposure | Wave 2 Action | Status |
|---|---|---|---|---|---|
| `source-map-js` | `GHSA-68fv-2mgg-jv7q` (`#1241209`) | `high` | Dev/build-only (PostCSS) | Fixed via safe `npm audit fix` (`b62e376`) | **`FIXED`** |
| `postcss-selector-parser` | `GHSA-rj75-hqrm-r3gf` (`#1243379`) | `moderate` | Dev/build-only (PostCSS/Tailwind) | Fixed via safe `npm audit fix` (`b62e376`) | **`FIXED`** |
| `vite` | `GHSA-587h-7wmj-h5pm` (high) + 7 dev-server advisories (`<=6.4.3`) | `high` | Dev server / build CLI only (`0` runtime browser exposure) | Requires breaking **`vite@5.4.21 -> vite@8.4.2`** (`isSemVerMajor: true`) | **`DEFERRED (Wave 4)`** |
| `esbuild` | `GHSA-67mh-4wv8-2f99` (`#1102341`, `<=0.24.2`) | `moderate` | Dev server only (transitive via `vite@5`) | Resolved automatically upon `vite` major upgrade | **`DEFERRED (Wave 4)`** |

## 2. Backend (`workers/api/package.json` / `workers/api/package-lock.json`) — `6` Dev-CLI Advisories (`0` Runtime Deps)

> Note: `workers/api/package.json` has `"dependencies": {}` (`0` runtime npm packages deployed to Cloudflare Workers). All `6` advisories live strictly inside `devDependencies.wrangler` (`wrangler@4.x` CLI).

| Package | Primary Advisory / GHSA | Severity | Exposure | Blocker for Safe Non-Breaking Fix |
|---|---|---|---|---|
| `wrangler` | `GHSA-36p8-mvp6-cv38` (`#1112456`, `<4.59.1`) | `high` | Local/CI CLI (`wrangler pages deploy` — not used by this Worker) | `wrangler@4.171.1` requires `peerOptional @cloudflare/workers-types@"^5.20261203.1"` vs pinned `^4.20250501.0` (`ERESOLVE` major conflict) |
| `miniflare` | Transitive via `wrangler` | `high` | Dev CLI only | Same `wrangler` / `@cloudflare/workers-types@5` upgrade |
| `undici` | `GHSA-4w7w-5xrc-9h26` + related (`<7.30.1`) | `high` | Dev CLI only (transitive via `miniflare`/`wrangler`) | Same |
| `sharp` | `GHSA-f88m-g3jw-g9cj` (`<0.35.5`) | `high` | Dev CLI only (transitive via `wrangler`) | Same |
| `ws` | `GHSA-37g9-w4hg-h9qr` (`<8.23.0`) | `high` | Dev CLI only (transitive via `miniflare`) | Same |
| `zod` | `GHSA-mrhx-c7xc-m3w5` (`<4.6.6`) | `high` | Dev CLI only (transitive via `wrangler`) | Same |

## 3. Recommended Owner-Approved Follow-Up Plan (Wave 4 / V5.09)
1. Approve `@cloudflare/workers-types` `v4 -> v5` + `wrangler` upgrade in `workers/api/` (closes all `6` backend dev-CLI advisories in one tested commit).
2. Approve `vite` `v5 -> v8` (and `@vitejs/plugin-react` upgrade) in root (closes remaining `2` root dev advisories).
3. Mitigation until upgrade: never expose `vite` dev server (`--host`) to untrusted networks; run `wrangler` only in trusted local/CI environments.
