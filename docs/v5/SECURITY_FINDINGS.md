# UNI SCHEDULE v5.0.0 — DEFENSIVE CYBERSECURITY & PRIVACY REPORT (`V5.03` + Wave 1B Update)

- **Updated:** `2026-12-08` (Post-Wave 1B local completion on `v5/wave1b-security-hardening`)
- **Audit Posture:** Strictly defensive, read-only code & config audit + non-intrusive live header check + local security regression & Playwright CSP E2E verification. Zero exploitation attempts; zero secrets printed.

## 1. Verified Strong Controls
- **Authentication & Token Hashing:** 256-bit `crypto.getRandomValues` sync tokens hashed with `SHA-256` + `TOKEN_PEPPER` (`REQUIRE_TOKEN_PEPPER="true"` enforced in prod & staging; `pepper.length >= 16`).
- **IDOR & SQL Injection Prevention:** All authenticated endpoints scope SQL queries strictly by `auth.userId`/`auth.deviceId` using parameterized D1 `.bind(...)` statements. `0` raw SQL string interpolations found.
- **Web Push Crypto & Endpoint Allowlist (RFC 8291/8292 + W1B-01):** Verified ES256 VAPID JWT + per-message ephemeral ECDH P-256 + HKDF-SHA-256 + random 16-byte salt + AES-128-GCM; explicit trusted Web Push provider allowlist enforced on both registration and pre-VAPID dispatch with `redirect: 'error'` and `5s` timeout (`4152a00`).
- **Secrets Hygiene:** `0` committed secrets, private keys, `.env.local`, or `.dev.vars`; `.gitignore` covers all secret files. Live Cloudflare Worker has all 5 expected secret names (`RELEASE_ADMIN_TOKEN`, `TOKEN_PEPPER`, `VAPID_PRIVATE_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_SUBJECT`).
- **DOM Injection Surface:** `0` occurrences of `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `new Function`; all 5 external `<a href>` renderers validated via `normalizeExternalUrl()` (`14598b2`).

## 2. Security & Privacy Findings Status

| ID | Status | Sev | Baseline | Summary & Wave 1B Resolution | Commit / Location |
|---|---|---|---|---|---|
| **V5-007** | `FIXED_LOCAL` | `P1` | `both` | **Web Push SSRF & VAPID exposure:** Replaced denylist with explicit trusted push provider allowlist (`isTrustedPushEndpointUrl`), defense-in-depth re-check before VAPID signing, `redirect: 'error'`, `5s` timeout & `body.cancel()`. | `4152a00` (`webPush.ts`, `push.ts`) |
| **V5-008** | `FIXED_LOCAL` | `P1` | `both` | **Frontend HTTP security headers & CSP:** Added global `/(.*)` headers (`HSTS`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, resource-derived `CSP`) in `vercel.json`; verified `0` CSP violations across 5 tabs in Playwright E2E. *(Residual: `script-src 'unsafe-inline'` retained for `index.html` pre-mount theme/SW bootstrap; hash-pinning tracked for Wave 4).* | `f800a31` (`vercel.json`) |
| **V5-027** | `FIXED_LOCAL` | `P1` | `both` | **Server-side fetch timeouts:** Enforced `AbortSignal.timeout()` (`8s` LNU CGI, `5s` Web Push, `5s` Academic Monitor) + `body.cancel()` across all server-side outbound fetches. | `3e28782`, `4152a00` (`lnuAdapter.ts`, `academic.ts`, `webPush.ts`) |
| **V5-009** | `FIXED_LOCAL` | `P2` | `both` | **Private API `Cache-Control: no-store`:** Defaulted `jsonResponse()` / `errorResponse()` to `Cache-Control: no-store` while preserving explicit `public, max-age=300` on `/api/releases*`. | `074b172` (`security.ts`) |
| **V5-010** | `FIXED_LOCAL` | `P2` | `both` | **Admin auth & rate-limit hardening:** Fixed-size buffer `crypto.subtle.timingSafeEqual` (eliminates length oracle) + isolated `/api/admin/*` rate-limit bucket (`10 req / 15 min`). *(Preserves `503 ADMIN_DISABLED` contract verified by `releases.test.ts`).* | `e7697ca` (`releases.ts`, `index.ts`) |
| **V5-011** | `FIXED_LOCAL` | `P2` | `both` | **External `<a href>` scheme validation:** Wrapped all 5 external link renderers with `normalizeExternalUrl()`. | `14598b2` (5 UI components) |
| **V5-021** | `FIXED_LOCAL` | `P2` | `both` | **Shared D1 catalog integrity:** Blocked untrusted `facultyId` query param from mutating `university_groups.faculty_id` in `handleGetScheduleHistory`. | `ea2283c` (`universities.ts`) |
| **V5-015** | `FIXED_LOCAL` | `P3` | `both` | **Config/Privacy hygiene:** Fail-closed CORS fallback when `REQUIRE_TOKEN_PEPPER=true`, `Referrer-Policy: no-referrer` on Worker JSON, pathname-only `controllerScript` in `viewportSnapshot.ts`. *(Residual infra note: `workers_dev = true` kept until custom API domain migration).* | `4f0cae9` (`security.ts`, `viewportSnapshot.ts`) |
| **V5-014** | `PARTIALLY_FIXED` | `P2` | `both` | **Supply chain:** `workers/api/package-lock.json` committed (`389a52b`). Read-only `npm audit`: `0` runtime advisories; `4` root dev-toolchain advisories (`vite`/`esbuild`/`postcss-selector-parser`/`source-map-js`) + `6` `workers/api` dev-only `wrangler` advisories deferred to Wave 2/4. | `389a52b` (`package-lock.json`, `workers/api/package-lock.json`) |
| **V5-012** | `OPEN` | `P2` | `prod (v4.4.2)` | **Production v4.4.2 backup import** lacks URL scheme validation, prototype-pollution guard, secret rejection, and size/depth/record limits *(remediated in `8999fbc`, gated for Wave 3)*. | `a07777d:src/utils/backup.ts:216-360` |
| **V5-028 / V5-030** | `OPEN` | `P1/P2` | `both` | **Abuse/Quota exhaustion (Wave 2):** `rate_limit_buckets` never pruned; no per-account active device cap on `POST /api/devices/link`; invalid group queries scan all `university_groups`. | `security.ts`, `authDevices.ts`, `universities.ts` |
| **V5-013** | `OPEN` | `P3` | `candidate (8999fbc)` | **Backup v3 minor hardening (Wave 3):** `eventId` value prototype-key check; `recoverInterruptedImportIfNeeded()` key allowlist; clipboard/Share privacy note. | `src/utils/backup.ts`, `backupRecovery.ts`, `BackupSection.tsx` |
