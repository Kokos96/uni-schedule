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
