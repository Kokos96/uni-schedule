# UNI SCHEDULE v5.0.0 — CSP VERIFICATION REPORT (`V5-061`)

- **Change (`fb6f5d9`):** Replaced wildcard `https://*.workers.dev` in `vercel.json` `connect-src` with exact origins:
  `https://uni-schedule-api.lev68819.workers.dev https://uni-schedule-staging.lev68819.workers.dev`
- **Strict `script-src` Preserved:** Zero `'unsafe-inline'`, zero `'unsafe-eval'`; all 3 SHA-256 hashes verified against `index.html`, `dist/index.html`, and `public/offline.html` by `w4CspScriptHashGuard.test.ts` and `w5b4CspAndConfigHygiene.test.ts`.
- **Documented Residual Risk:** `style-src 'self' 'unsafe-inline'` remains required for Framer Motion inline transforms and theme canvas bootstrap. Live Vercel edge deployment verification remains pending Staging Gate.
