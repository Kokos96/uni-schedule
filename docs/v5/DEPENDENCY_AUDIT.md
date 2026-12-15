# Wave5B.5 final local evidence — 2026-12-13

Fouraudits0advisories at96 (Dec10execution), no claimofallpossiblevulnerabilities orupdatedDec13remotescan. Rawfinal-96/*audit.log.

FullcurrentOwnerGate: [WAVE5B5_REPORT.md](WAVE5B5_REPORT.md); [independentreview](INDEPENDENT_WAVE5B5_REVIEW.md). Oldercontentbelowhistorical, notcurrentstatus.

---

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


## Hygiene + local Workers checkpoint — 2026-12-10 / implementation bb40fb8
- Full code/test/config hygiene implemented locally: root/API compiler pinned TypeScript5.9.3 (5.x compatible compiler required by approved Wrangler/Miniflare declaration generic Uint8Array; 5.6 cannot typecheck these .ts declarations). Node22.23.5 and tsx4.23.15 unchanged. Root/API audits0 after compiler update.
- Root full61frontend test files, scripts .ts/.mjs, vite/postcss/tailwind configs; API allTS and two previously omitted .mjs scenarios now checked. Inherited strict/noFallthrough preserved; API noUnused checks preserved; root existing noUnused test overrides unchanged. No any casts/ignores/failing exclusions added. Check:all includes typecheck:tests; CI existing step updated. Coverage denominator 100 tracked relevant test/script/config code files, missing0; exact machine evidence typecheck-coverage.json +both file lists. Python browser benchmark artifact is executed Python, outside TS denominator; historical untracked diagnostic JS not added to CI.
- Root tests importing Worker modules use exact upstream D1-only type excerpt to avoid CF/DOM globals collision, guarded byte-for-byte against installed pinned package by check-test-d1-types.mjs. API own config uses full upstream Worker globals and root pinnedNode22 types (transitive API Node20 lacks sqlite). No weakened D1 signatures.
- Type fixes: stale imports/fixture required fields/methods/enum keys; assertions preserved. New backup fixture selectedTrack corrected from string to number (full typecheck exposed own invalid fixture). Typed .mjs params/state with concrete JSDoc; crypto JWK/address preconditions asserted. Compiler5.9 requires precise Uint8Array<ArrayBuffer> annotations on allocated crypto buffers: emitted WebPush JS identical to HEAD before change, verified webpush-type-only-emit.json; algorithm/endpoint allowlist unchanged.
- Local Wrangler/D1 tests finally cover constraints/atomic rollback, five Cron scenarios+dedup/timezone/DST/disabled profiles and schedule FK publication. Cron local4/4 PASS in local-workers-matrix2.log; synthetic fcm HTTPS requests mapped by deny-other-requests fetch interceptor to loopback recorder, NO provider delivery. API full20endpoint matrix1/1 PASS local-api-matrix8.log, auth/CORS/IDOR/validation/rate limits/token nonleak assertions preserved. Uses isolated local DB, ephemeral fixtureVAPID/pepper/Origin (not production config). No remote migrations.
- Failed earlier probes retained: missing/stale fixtures, CF global pollution, generic type compiler mismatch; mjs runtime initial3/5 FAIL due obsolete date/provider fixtures, then local API env lacked explicit origins/VAPID; fixed fixture setup, not product validation. One broad date replacement accidentally affected JS attendance fixture, corrected to SQL seed only before final PASS. All failing raw logs retained; do not count them as PASS.
- FE304+API88 unit tests PASS with TS5.9; all production typechecks/static PASS. Latest complete typecheck after .mjs fixes PASS full-typecheck-final2.log. Exact finalWaveSHA regression/clean installs/build/E2E/audits/dry-run still pending after further implementation; never combine these interim results as final acceptance. RemoteCI NOT TESTED (no push).
- Next exact action: finish remaining behavior acceptance/update+rollback/multi-tab/Backup recovery/gesture browser checks, then release/academic responsibility extraction, measured performance comparisons A/B/C/D, evidence-backed global cleanup and full final matrix+independent exact-SHAreview. Seven findings remain unclosed pending final evidence; Wave5B.5 NOT complete. Production4.4.2/SW39 FROZEN, no push/deploy/remote D1/STRUM/H01/nextWave actions.
