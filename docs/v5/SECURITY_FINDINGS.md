# UNI SCHEDULE v5.0.0 — DEFENSIVE CYBERSECURITY & PRIVACY REPORT (`V5.03`)

- **Audit Posture:** Strictly defensive, read-only code & config audit + non-intrusive live header check. Zero exploitation attempts; zero secrets printed.

## 1. Verified Strong Controls
- **Authentication & Token Hashing:** 256-bit `crypto.getRandomValues` sync tokens hashed with `SHA-256` + `TOKEN_PEPPER` (`REQUIRE_TOKEN_PEPPER="true"` enforced in prod & staging; `pepper.length >= 16`).
- **IDOR & SQL Injection Prevention:** All authenticated endpoints scope SQL queries strictly by `auth.userId`/`auth.deviceId` using parameterized D1 `.bind(...)` statements. `0` raw SQL string interpolations found.
- **Web Push Crypto (RFC 8291/8292):** Verified ES256 VAPID JWT + per-message ephemeral ECDH P-256 + HKDF-SHA-256 + random 16-byte salt + AES-128-GCM.
- **Secrets Hygiene:** `0` committed secrets, private keys, `.env.local`, or `.dev.vars`; `.gitignore` covers all secret files. Live Cloudflare Worker has all 5 expected secret names (`RELEASE_ADMIN_TOKEN`, `TOKEN_PEPPER`, `VAPID_PRIVATE_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_SUBJECT`).
- **DOM Injection Surface:** `0` occurrences of `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `new Function`.

## 2. Confirmed Security & Privacy Findings

| ID | Sev | Baseline | Summary | Exact Location |
|---|---|---|---|---|
| **V5-007** | `P1` | `both` | **Blind SSRF, VAPID JWT exposure & Cron starvation:** `isSafePushEndpointUrl()` uses a denylist (allows any public HTTPS domain), and `sendWebPushOnce()` uses `redirect: 'follow'` + no timeout. | `workers/api/src/routes/push.ts:9-21`, `webPush.ts:250-260` |
| **V5-008** | `P1` | `both` | **Missing frontend HTTP security headers:** Live `https://uni-schedule-opal.vercel.app/` omits `CSP`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` while `syncToken` lives in `localStorage`. | `vercel.json:3-57`, `index.html:30-83` |
| **V5-009** | `P2` | `both` | **Missing `Cache-Control: no-store`** on token-issuing (`/api/auth/register`, `/api/devices/link`, `/api/devices/rotate`) and private authenticated API routes. | `workers/api/src/security.ts:90-105`, `authDevices.ts`, `attendance.ts`, `push.ts` |
| **V5-010** | `P2` | `both` | **Admin auth defense-in-depth:** `timingSafeEqualString()` leaks token length (`a.length !== b.length`), `503 ADMIN_DISABLED` discloses config state, and `/api/admin/*` lacks a dedicated strict rate-limit bucket. | `workers/api/src/routes/releases.ts:38-72`, `index.ts:88-97` |
| **V5-011** | `P2` | `both` | **Unvalidated external `<a href>`** across 5 components (`sourceUrl` / `githubReleaseUrl` not wrapped in `normalizeExternalUrl()`). | `AcademicEventDrawer.tsx:148`, `SessionOverviewCard.tsx:196`, `AcademicCalendarDirectory.tsx:207`, `WhatsNewModal.tsx:138`, `UpdateHistoryModal.tsx:62` |
| **V5-012** | `P2` | `prod (v4.4.2)` | **Production v4.4.2 backup import** lacks URL scheme validation, prototype-pollution guard, secret rejection, and size/depth/record limits *(remediated in `8999fbc`)*. | `a07777d:src/utils/backup.ts:216-360` |
| **V5-021** | `P2` | `both` | **Shared D1 catalog poisoning:** `handleGetScheduleHistory` writes untrusted query param `facultyId` into `university_groups.faculty_id`. | `workers/api/src/routes/universities.ts:969,1051,1125` |
| **V5-028 / V5-030** | `P1/P2` | `both` | **Abuse/Quota exhaustion:** `rate_limit_buckets` never pruned; no per-account active device cap on `POST /api/devices/link`; invalid group queries scan all `university_groups`. | `security.ts:192-222`, `authDevices.ts:88-122`, `universities.ts:518-535` |
| **V5-014** | `P2` | `both` | **Supply chain:** Missing `workers/api/package-lock.json` (`npm audit` fails `ENOLOCK`); 4 dev-toolchain advisories in root `package-lock.json` (`source-map-js`, `vite`, `esbuild`, `postcss-selector-parser` — none in runtime browser bundle). | `workers/api/package.json`, `package-lock.json` |
| **V5-013** | `P3` | `candidate (8999fbc)` | **Backup v3 minor hardening:** `eventId` JSON value assigned to `{}` without prototype-key check; `recoverInterruptedImportIfNeeded()` doesn't filter snapshot keys to `PORTABLE_STORAGE_KEYS`; clipboard/Share privacy note missing. | `src/utils/backup.ts:568-593`, `backupRecovery.ts:234-249`, `BackupSection.tsx:208-247` |
| **V5-015** | `P3` | `both` | **Config/Privacy hygiene:** `DEFAULT_ALLOWED_ORIGINS` localhost fallback, `workers_dev = true`, and diagnostics `'no URLs'` claim includes full `controllerScript` origin URL. | `security.ts:3-7`, `wrangler.toml:4`, `viewportSnapshot.ts:109` |
