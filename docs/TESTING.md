# Uni Schedule — Testing & Verification Guide (`docs/TESTING.md`)

> Updated in Wave5B.5. Production stays frozen; local checks do not authorize deployment.

## Toolchain Requirements
- **Node.js:** `v22.x` (pinned in `.nvmrc` and `package.json#engines.node`)
- **CI Workflow:** `.github/workflows/ci.yml`

## Canonical Commands

| Command | Scope |
|---|---|
| `npm run check:all` | Full local gate: frontend `typecheck`, full `typecheck:tests` (root/API tests, scripts and build configs), backend `typecheck:api`, `lint:static`, `test:unit`, `test:api`, and production `vite build` |
| `npm run typecheck` | Frontend TypeScript (`tsc --noEmit`) |
| `npm run typecheck:tests` | Exact upstream D1 type guard + root/API full tests/scripts/config TypeScript checks; no strictness weakening |
| `npm run typecheck:api` | Cloudflare Worker TypeScript (`workers/api` `tsc --noEmit`) |
| `npm run lint:static` | Static quality gate (`scripts/static-quality-gate.mjs` — zero raw SQL template interpolation, zero `dangerouslySetInnerHTML`, etc.) |
| `npm run test:unit` | Full frontend unit suite (`npx tsx --test tests/unit/*.test.ts tests/unit/*.test.tsx`) |
| `npm run test:api` | Full backend API & real SQLite 3 (`node:sqlite`) suite (`npx tsx --test workers/api/tests/*.test.ts`) |
| `npm run build` | Production TypeScript check + Vite bundle (`dist/`) |

## Benchmarks & Browser E2E
- **Backend / D1 / Cron Benchmark (Real SQLite 3):** `npx tsx workers/api/scripts/wave2-benchmark.ts after docs/v5/benchmarks/wave2-after-results.json`
- **Playwright E2E:** Local Chromium checks against `dist/` served with exact `vercel.json` headers (CSP compatibility, isolated 2-context OLD -> NEW Safe Migration, crash recovery, synthetic SW update/rollback). Note: Playwright Chromium is **not** a substitute for physical iPhone Safari / Standalone PWA acceptance.


## Wave5B.5 reproducibility and additional local runtime checks
Use Node22.23.5 from.nvmrc (systemNode18 unsupported), pinnedtsx4.23.15 and TypeScript5.9.3. Run `npm ci` in root and `npm --prefix workers/api ci`; package locks committed. Root/API `npm audit --json` and `--omit=dev` record both development and runtime trees. CI includes testtypecheck; remoteGitHubActions NOT TESTED without authorizedpush.

`node --test workers/api/tests/localApiMatrix.test.mjs workers/api/tests/localD1ConstraintsAndCron.test.mjs` runs real isolated localWrangler/D1/API/Cron fixtures; syntheticHTTPS push routes to loopback recorder, no actual providerdelivery. Local ephemeral DB/migrations only, never substitute `--remote`. `workers/api/node_modules/.bin/wrangler deploy --dry-run` is artifactvalidation, not deployment.

Browser drivers undertests/browser exercise realhooks/services; Python runners/builders/raw artifacts are documented in docs/v5/AGENT_HANDOVER.md and benchmarks/w5b5/handover. They use fresh synthetic contexts, deny externalrequests and serve compiledassets locally. PWA rollback comparator uses repairedworker+historicalUI/manifest, not unmodifiedhistoricalworker. Synthetic cache revisions never change committedSW39/PWAidentity. ChromiumCDPtouch is not physicaliOS.

Source-string guards remain for narrow packaging/security/style contracts; behavioral browser tests cover release, backup/recovery, hooks/sync and gestures. The obsolete hardcodedbuildmarker assertion is absent (V5-064); version-independent assertions preserve black-translucent/PWAmetadata/updatecontracts. Do not drop security assertions to accommodate refactoring. FullApp rendercount/profiling/nativeWebKit coverage limitations must remain explicit in reports.

Final matrix rawlogs and exitcodes: docs/v5/benchmarks/w5b5. Verbatim CLIlogs are exempt from whitespace-only lint via scoped.gitattributes rule; source/config/test whitespace remains enforced. Rawlogs may contain normal terminal tables/trailing blanklines; never edit assertions/results to obtainPASS.
