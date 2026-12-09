# Uni Schedule v5.0.0 — Security Findings Summary (Updated Post-Wave 4)

- **Updated:** 2026-12-08
- **Security Findings Status:** All P1 security findings (`V5-007`..`V5-013`, `V5-018`..`V5-024`) are **`FIXED_LOCAL`**. Only `V5-014` (`P2`, dev-only CLI/bundler advisories) remains **`PARTIALLY_FIXED`**.

## Wave 4 Security Hardening (`V5-008` Residual — Commit `c9882ae`)
- **Removed `'unsafe-inline'` from `script-src`** in `vercel.json` `Content-Security-Policy`.
- **Deterministic SHA-256 Hash-Pinning:**
  1. `dist/index.html` `#theme-bootstrap`: `'sha256-H4g0Ed2LPZcAyplV3TgkIUvS7V1GVkdC4Nbd0Foq4JE='`
  2. `dist/index.html` SW registration: `'sha256-aiYerN7Vc492TNP0aqzH2fYYdnwodGkXBrS6WvvLEqI='`
  3. `public/offline.html` reload script: `'sha256-zNVjEC7rdNIXMWUsAhmPpfD7oQX4nG4h/yzyq99ZXJE='`
- **`style-src 'unsafe-inline'`:** Intentionally retained for Framer Motion inline styles.
- **Automated Drift Guard:** `tests/unit/w4CspScriptHashGuard.test.ts` compiles `src/themeBootstrap.ts` identically to `vite.config.ts` and verifies all 3 SHA-256 hashes match `vercel.json` with `0` `'unsafe-inline'` / `'unsafe-eval'` in `script-src`.
- **Playwright E2E Proof:** `0` `securitypolicyviolation` events across all 5 tabs and `/offline.html`.

## Wave 5B.4 — Security Hardening & Independent Review (`111c2b1e`) Summary (2026-12-10)

- **Admin API (`V5-010`, `96c8c24`):** Eliminated `503 ADMIN_DISABLED` oracle; `authorizeReleaseAdmin` always performs constant-time comparison and returns identical `401 UNAUTHORIZED`.
- **CSP (`V5-061`, `fb6f5d9`):** Removed `*.workers.dev` wildcard; pinned exact production & staging Worker origins.
- **Static Gate (`V5-057`, `471e133`):** Included `public/sw.js` and multi-line SQL template checks.
- **Supply Chain (`V5-053`, `0d42617`):** Eliminated unpinned `npx tsx` downloads; pinned `tsx@4.23.15` in lockfiles.
- **Independent Reviewer (`111c2b1e` on `da8c853`):** Verified 7 findings (`V5-004`, `V5-056`, `V5-053`, `V5-010`, `V5-057`, `V5-061`, `V5-030`) as `VERIFIED_FIXED_LOCAL`; `V5-064` & `V5-014` honestly retained as `PARTIALLY_FIXED`.
