# Uni Schedule — Testing & Verification Guide (`docs/TESTING.md`)

> Updated in Wave 4 (`V5-050`) to reflect the canonical Node 22 CI & local verification pipeline.

## Toolchain Requirements
- **Node.js:** `v22.x` (pinned in `.nvmrc` and `package.json#engines.node`)
- **CI Workflow:** `.github/workflows/ci.yml`

## Canonical Commands

| Command | Scope |
|---|---|
| `npm run check:all` | Full local gate: frontend `typecheck`, backend `typecheck:api`, `lint:static`, `test:unit`, `test:api`, and production `vite build` |
| `npm run typecheck` | Frontend TypeScript (`tsc --noEmit`) |
| `npm run typecheck:api` | Cloudflare Worker TypeScript (`workers/api` `tsc --noEmit`) |
| `npm run lint:static` | Static quality gate (`scripts/static-quality-gate.mjs` — zero raw SQL template interpolation, zero `dangerouslySetInnerHTML`, etc.) |
| `npm run test:unit` | Full frontend unit suite (`npx tsx --test tests/unit/*.test.ts tests/unit/*.test.tsx`) |
| `npm run test:api` | Full backend API & real SQLite 3 (`node:sqlite`) suite (`npx tsx --test workers/api/tests/*.test.ts`) |
| `npm run build` | Production TypeScript check + Vite bundle (`dist/`) |

## Benchmarks & Browser E2E
- **Backend / D1 / Cron Benchmark (Real SQLite 3):** `npx tsx workers/api/scripts/wave2-benchmark.ts after docs/v5/benchmarks/wave2-after-results.json`
- **Playwright E2E:** Local Chromium checks against `dist/` served with exact `vercel.json` headers (CSP compatibility, isolated 2-context OLD -> NEW Safe Migration, crash recovery, synthetic SW update/rollback). Note: Playwright Chromium is **not** a substitute for physical iPhone Safari / Standalone PWA acceptance.
