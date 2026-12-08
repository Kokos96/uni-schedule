# UNI SCHEDULE v5.0.0 — WAVE 1B SECURITY TEST & VERIFICATION RESULTS

- **Date:** `2026-12-08`
- **Branch:** `v5/wave1b-security-hardening` (`4f0cae9`)
- **Toolchain:** Node `v22.23.5` / npm `10.9.9` (WSL Ubuntu) + Chromium Playwright (Windows Python 3.12)

---

## 1. Automated Verification Matrix (`npm run check:all`)

| Gate | Command | Result | Details |
|---|---|---|---|
| Frontend Typecheck | `npm run typecheck` | **PASS** | `tsc --noEmit` — `0` errors |
| Backend Typecheck | `npm run typecheck:api` | **PASS** | `workers/api` `tsc --noEmit` — `0` errors |
| Static Quality Gate | `npm run lint:static` | **PASS** | `137` production source files scanned, `0` violations |
| Frontend Unit Suite | `npm run test:unit` | **PASS** | **228/228 PASS** (`0` fail; includes new `w1b02` + `w1b07`) |
| Backend API Suite | `npm run test:api` | **PASS** | **60/60 PASS** (`0` fail; includes new `w1a06` + `w1b01/03/04/05/06/08`) |
| Production Build | `npm run build` | **PASS** | `5051` modules, `dist/assets/index-Dookvehs.js` `532.28 kB` (`159.04 kB` gz) |
| Diff Hygiene | `git diff --check` | **PASS** | `0` whitespace / CRLF / conflict-marker issues |

---

## 2. New Security & Hardening Regression Suites

| Suite | Finding | Tests | Verified Behavior |
|---|---|---|---|
| `workers/api/tests/w1a06D1Concurrency.test.ts` | `V5-025` | `4/4 PASS` | Same-ms concurrent writes with unique `writeToken`, stale refresh blocked from resurrecting deleted rows, legacy random-UUID sweep, `>400` rows batching |
| `workers/api/tests/w1b01PushSecurity.test.ts` | `V5-007` | `4/4 PASS` | Rejects arbitrary public HTTPS / private IPs / userinfo / non-HTTPS; accepts FCM/Apple/Mozilla/WNS; blocks untrusted endpoint before VAPID signing; enforces `redirect: 'error'` + `AbortSignal` |
| `tests/unit/w1b02SecurityHeaders.test.ts` | `V5-008` | `1/1 PASS` | Validates all 6 global `/(.*)` headers in `vercel.json` (`HSTS`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, tight `CSP` with zero `unsafe-eval` or blanket wildcards) |
| `workers/api/tests/w1b03NetworkTimeouts.test.ts` | `V5-027` | `2/2 PASS` | Confirms `AbortSignal` on all 3 direct `LnuAdapter` fetches + `checkAcademicSourcesFreshness` HEAD check; confirms timeout rejects cleanly (never treats timeout as empty schedule) |
| `workers/api/tests/w1b04CatalogIntegrity.test.ts` | `V5-021` | `1/1 PASS` | Confirms untrusted `?facultyId=1019` on `/api/schedule/history` for an unverified group writes `null` on both `INSERT` and `UPDATE` of `university_groups` |
| `workers/api/tests/w1b05CachePolicy.test.ts` | `V5-009` | `2/2 PASS` | Confirms `Cache-Control: no-store` on `/api/auth/register` (`201`), `/api/profile` (`401`), and `errorResponse()`, while preserving `public, max-age=300` on `/api/releases` |
| `workers/api/tests/w1b06AdminHardening.test.ts` | `V5-010` | `2/2 PASS` | Confirms fixed-buffer `timingSafeEqualSecret` (handles mismatched lengths & null bytes) and isolated `admin:<ip>` rate-limit bucket (`10 req / 15 min` -> `429` + `Retry-After`) |
| `tests/unit/w1b07ExternalUrlValidation.test.ts` | `V5-011` | `2/2 PASS` | Rejects `javascript:`, `data:`, `vbscript:`, `file:`; guards all 5 external `<a href>` components |
| `workers/api/tests/w1b08CorsAndPrivacy.test.ts` | `V5-015` | `3/3 PASS` | Confirms fail-closed prod CORS (`REQUIRE_TOKEN_PEPPER=true` + missing `ALLOWED_ORIGINS` -> `[]`), `Referrer-Policy: no-referrer` on Worker JSON, and pathname-only `controllerScript` |

---

## 3. Local Playwright CSP Compatibility & PWA E2E

Served freshly built `dist/` on local HTTP with the **exact `/(.*)` headers from `vercel.json`** (including full `Content-Security-Policy`) in headless Chromium (`1366x900`):

- **CSP Header Served:** `true`
- **Tabs Visited & Rendered:** `5/5` (`Розклад`, `Дедлайни`, `Статистика`, `Довідник`, `Опції`)
- **`securitypolicyviolation` Events:** **`0`**
- **Uncaught `pageerror` / CSP Console Errors:** **`0`**
- **Service Worker State:** `activated`, `controllerPath: "/sw.js"`
- **Offline Reload (`context.set_offline(True)` -> `reload()`):** **`200 OK`**
- **`localStorage` Canary Preserved Across Online & Offline Reloads:** **`true`**

---

## 4. Read-Only Supply Chain Audit (`V5-014`)

- **Root (`package-lock.json`):** `4` advisories (`2 moderate`, `2 high`, `0 critical`) — `vite` (direct devDep, semver-major `v8`), `esbuild`, `postcss-selector-parser`, `source-map-js`. **`0` runtime browser dependencies affected.**
- **`workers/api` (`package-lock.json`):** `6` advisories (`6 high`, `0 critical`) — `wrangler` (direct devDep), `miniflare`, `sharp`, `undici`, `ws`, `zod`. **`0` runtime Worker dependencies (`"dependencies": {}`).**
- No `npm audit fix --force` was executed.
