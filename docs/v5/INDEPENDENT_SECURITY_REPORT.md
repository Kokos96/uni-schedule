# Wave 5 — Independent Cybersecurity & CSP Re-Audit Report

- **Updated:** 2026-12-08
- **Auditor:** Independent Security & CSP Auditor (fresh read-only subagent context `01d72697`) + independent built-artifact CSP hash verification (`task-7290`).

## Executive Verdict
- **Verified Fixed (`12/15`):** `V5-007`, `V5-008`, `V5-009`, `V5-011`, `V5-012`, `V5-013`, `V5-018`, `V5-019`, `V5-020`, `V5-021`, `V5-023`, `V5-024`.
- **Partially Fixed (`3/15`):**
  - `V5-010` (P2): Constant-time comparison + 10/15m admin rate limit verified, **but** `503 ADMIN_DISABLED` config oracle still present at `workers/api/src/routes/releases.ts:74-81`.
  - `V5-014` (P2): `0` production runtime advisories; `2` root dev + `6` backend dev-CLI advisories remain (see `TOOLCHAIN_UPGRADE_DECISION.md`).
  - `V5-022` (P2): 4/5 parser fixes verified; leading spans before `p_name`/`wish_gr_2` still dropped (`lnuParser.ts:258-262`).
- **New Defense-in-Depth Findings (`3` P3):**
  - `V5-061`: Broad `connect-src https://*.workers.dev` wildcard in `vercel.json:29`.
  - `V5-062`: Unvalidated `row.source_url` HEAD fetch with redirects enabled in `workers/api/src/routes/academic.ts:469-473`.
  - `V5-063`: Non-atomic TOCTOU on `MAX_ACTIVE_DEVICES_PER_USER` (`authDevices.ts:101-129`) + revoked-device subscriptions in `GET /api/push/subscriptions` (`push.ts:102-107`).

## Built-Artifact CSP Verification (`dist/index.html` & `dist/offline.html`)
- `vercel.json` `script-src`: `'self' 'sha256-H4g0Ed2LPZcAyplV3TgkIUvS7V1GVkdC4Nbd0Foq4JE=' 'sha256-aiYerN7Vc492TNP0aqzH2fYYdnwodGkXBrS6WvvLEqI=' 'sha256-zNVjEC7rdNIXMWUsAhmPpfD7oQX4nG4h/yzyq99ZXJE='` (**0 `'unsafe-inline'`, 0 `'unsafe-eval'`**).
- Verified directly on built artifacts (`dist/index.html` [0] & [1], `dist/offline.html` [0]): **3/3 byte-for-byte MATCH (`IN_VERCEL_CSP=true`)**.
- Playwright E2E across all 5 tabs & `/offline.html`: **`0` `securitypolicyviolation` events**.
- `style-src 'unsafe-inline'` rationale preserved: required by Framer Motion runtime inline styles, `index.html:13` canvas bootstrap, and `public/offline.html:9-98`.
