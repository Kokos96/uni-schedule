# UNI SCHEDULE v5.0.0 — WAVE 1B PRIORITY SECURITY HARDENING REPORT

- **Date:** `2026-12-08`
- **Branch:** `v5/wave1b-security-hardening` (branched from `v5/wave1-data-sync-ci` @ `9de2aa7cf1d33d4de0db8934190a7e816e12f6fc`; **ZERO Safe Migration diff**)
- **Status:** **`COMPLETED_LOCAL — AWAITING OWNER GATE (WAVE 1B)`**
- **Production Status (Verified Read-Only):** `v4.4.2 / SW39` (`a07777d79de0237aa612c121e30f8ec1362fe118`), untouched.

---

## 1. Executive Summary

Wave 1B closed all **8 authorized security hardening findings** (`3 P1`, `4 P2`, `1 P3`) plus **Wave 1A follow-up verification & hardening** on an isolated local branch (`v5/wave1b-security-hardening`), with zero production/staging deployments, zero remote D1 writes, zero secret rotations, and zero UI/winter visual changes.

- **Findings Resolved Locally in Wave 1B:** `8/8` (`V5-007`, `V5-008`, `V5-027`, `V5-021`, `V5-009`, `V5-010`, `V5-011`, `V5-015`) -> `FIXED_LOCAL`.
- **Cumulative v5.0.0 Progress:** `20/51 FIXED_LOCAL`, `1/51 PARTIALLY_FIXED` (`V5-014`), `30/51 OPEN` (Remaining `P0: 0 | P1: 9 | P2: 17 | P3: 5`).
- **Verification Gate (`Node v22.23.5`):**
  - Frontend `tsc --noEmit`: **PASS**
  - Backend `tsc --noEmit`: **PASS**
  - Static quality gate (`lint:static`): **PASS (137 files, 0 violations)**
  - Frontend unit tests: **228/228 PASS** (`0` fail)
  - Backend API tests: **60/60 PASS** (`0` fail)
  - Production Vite build: **PASS** (`dist/assets/index-Dookvehs.js` `532.28 kB` / `159.04 kB` gz, `7.09s`)
  - Local Playwright CSP & PWA E2E (served with exact `vercel.json` headers): **PASS** (`5/5` tabs visited, `0` `securitypolicyviolation` events, `0` page errors, SW active & offline reload `200`, `localStorage` preserved)

---

## 2. Logical Commits on `v5/wave1b-security-hardening`

| Package | Finding(s) | Commit | Summary |
|---|---|---|---|
| **W1A Follow-Up** | `V5-025`, `V5-041` | `b3be8d4` | Monotonic unique `writeToken` + atomic `NOT EXISTS` guard on D1 `INSERT`/`DELETE`; pure React `StrictMode` updater in `useAttendance.ts` |
| **W1B-01** | `V5-007` (`P1`) | `4152a00` | Trusted Web Push provider allowlist (`isTrustedPushEndpointUrl`), defense-in-depth re-check before VAPID signing, `redirect: 'error'`, `5s` timeout & `body.cancel()` |
| **W1B-02** | `V5-008` (`P1`) | `f800a31` | Global `/(.*)` HTTP security headers (`HSTS`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, resource-derived `CSP`) in `vercel.json` |
| **W1B-03** | `V5-027` (`P1`) | `3e28782` | `AbortSignal.timeout()` (`8s` LNU CGI, `5s` Academic Monitor) + `body.cancel()` on all server-side outbound fetches |
| **W1B-04** | `V5-021` (`P2`) | `ea2283c` | Block untrusted `facultyId` query param from mutating shared `university_groups.faculty_id` in `handleGetScheduleHistory` |
| **W1B-05** | `V5-009` (`P2`) | `074b172` | Default `Cache-Control: no-store` on `jsonResponse()` / `errorResponse()` while preserving explicit public caching on `/api/releases*` |
| **W1B-06** | `V5-010` (`P2`) | `e7697ca` | Fixed-size buffer `crypto.subtle.timingSafeEqual` (no length oracle) + isolated `/api/admin/*` rate-limit bucket (`10 req / 15 min`) |
| **W1B-07** | `V5-011` (`P2`) | `14598b2` | Wrap all 5 external `<a href>` renderers with `normalizeExternalUrl()` |
| **W1B-08** | `V5-015` (`P3`) | `4f0cae9` | Fail-closed prod CORS (`REQUIRE_TOKEN_PEPPER=true`), `Referrer-Policy: no-referrer` on Worker JSON, pathname-only `controllerScript` in `viewportSnapshot.ts` |

---

## 3. Explicit Residual Limitations & Honest Notes

1. **CSP `script-src 'unsafe-inline'` (`V5-008`):** `index.html:14` (`__UNI_THEME_BOOTSTRAP__`) and `index.html:30-83` (SW bootstrap) currently require `'unsafe-inline'`. Removing it via SHA-256 hash pinning / externalization is tracked for Wave 4 (`V5.09`) so we do not risk breaking pre-mount winter theme sync or SW registration tests.
2. **Admin `503 ADMIN_DISABLED` contract (`V5-010`):** Preserved for compatibility with existing fail-closed operational semantics and `releases.test.ts:264-273` (`assert.equal(r503.status, 503)`), while eliminating the token-length timing oracle and adding the isolated `admin:<ip>` rate-limit bucket (`10 req / 15 min`).
3. **`workers_dev = true` (`V5-015`):** Intentionally left unchanged in `workers/api/wrangler.toml` because live production currently serves from `uni-schedule-api.kostialev2007.workers.dev`. Disabling `workers_dev` requires a custom API domain migration (infrastructure change outside Wave 1B scope).
4. **Supply Chain (`V5-014` — `PARTIALLY_FIXED`):** Read-only `npm audit` confirms **`0` runtime/production browser or Worker vulnerabilities**. All `4` root advisories (`vite`, `esbuild`, `postcss-selector-parser`, `source-map-js`) and `6` `workers/api` advisories (`wrangler`, `miniflare`, `sharp`, `undici`, `ws`, `zod`) are strictly build/dev-toolchain dependencies; upgrading `vite` (`v5 -> v8`) is a semver-major change deferred to Wave 2/4.
5. **CI Execution Scope:** `.github/workflows/ci.yml` is verified locally (`npm run check:all` PASS); remote GitHub Actions execution will occur only after owner-approved push/PR.
6. **Academic Continuity Contingency (`V5-016`/`V5-017`):** Production remains `v4.4.2`; contingency dates **`2026-12-22`** (decision trigger), **`2026-12-27`** (cutoff), and **`2027-01-01`** (hard date-bomb) remain actively tracked.
