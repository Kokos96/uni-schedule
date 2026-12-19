# Uni Schedule — Testing & Verification Guide (`docs/TESTING.md`)

> Updated for `v5.1.0` candidate (PROJECT OMEGA Wave D). Local checks do not authorize production deployment; see [docs/ROLLBACK.md](./ROLLBACK.md) for current release and rollback procedures.

## Toolchain Requirements
- **Node.js:** `v22.x` (`22.23.5` pinned in `.nvmrc` and `package.json#engines.node`; system Node 18 is unsupported for `node:sqlite` tests)
- **TypeScript:** `5.9.3`, **tsx:** `4.23.15` (reproducible installs via `npm ci` in repo root and `npm --prefix workers/api ci`)
- **CI Workflow:** `.github/workflows/ci.yml`

## Canonical Commands

| Command | Scope |
|---|---|
| `npm run check:all` | Full local gate: frontend `typecheck`, `typecheck:tests` (root/API tests, scripts & build configs), backend `typecheck:api`, `lint:static`, `test:unit`, `test:api`, and production `vite build` |
| `npm run typecheck` | Frontend TypeScript (`tsc --noEmit`) |
| `npm run typecheck:tests` | Upstream D1 type guard + root/API tests, scripts and build config TypeScript checks |
| `npm run typecheck:api` | Cloudflare Worker TypeScript (`workers/api` `tsc --noEmit`) |
| `npm run lint:static` | Static quality gate (`scripts/static-quality-gate.mjs` — zero raw SQL template interpolation, zero `dangerouslySetInnerHTML`, zero explicit `any`, zero `@ts-ignore`, zero `console.log`) |
| `npm run test:unit` | Full frontend unit suite (`npx tsx --test tests/unit/*.test.ts tests/unit/*.test.tsx`) |
| `npm run test:api` | Full backend API & real SQLite 3 (`node:sqlite`) suite (`npx tsx --test workers/api/tests/*.test.ts`) |
| `npm run build` | Production TypeScript check + Vite bundle (`dist/`) |

## Local Wrangler D1 & API Integration Matrix
- **Command:** `node --test workers/api/tests/localApiMatrix.test.mjs workers/api/tests/localD1ConstraintsAndCron.test.mjs`
- Exercises isolated local Wrangler/D1/API/Cron fixtures across all local SQL migrations (`0001`–`0016`) using ephemeral local SQLite storage and loopback push recording (never `--remote`).
- **Dry-run artifact validation:** `workers/api/node_modules/.bin/wrangler deploy --dry-run` validates the Worker bundle without deploying.

## Benchmarks & Browser E2E
- **Backend / D1 / Cron Benchmark (Real SQLite 3):** `npx tsx workers/api/scripts/wave2-benchmark.ts after docs/v5/benchmarks/wave2-after-results.json`
- **Security Dependency Audits:** `npm audit --omit=dev` (root) and `npm --prefix workers/api audit --omit=dev` (API).
- **Playwright E2E:** Local Chromium checks against `dist/` served with exact `vercel.json` headers (CSP compatibility, isolated OLD → NEW Safe Migration, crash recovery, synthetic SW update/rollback). Note: Playwright Chromium and local Node.js CPU benchmarks are **not** substitutes for physical iPhone Safari / Standalone PWA acceptance or real Cloudflare Worker CPU telemetry.

## Evidence & Whitespace Hygiene
- Historical benchmark logs are preserved under `docs/v5/benchmarks/` and exempted from whitespace-only lint via scoped `.gitattributes` rules; all source, config, migration, and test files remain strictly enforced by `git diff --check`.
