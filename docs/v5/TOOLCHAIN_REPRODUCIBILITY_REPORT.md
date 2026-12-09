# UNI SCHEDULE v5.0.0 — TOOLCHAIN REPRODUCIBILITY REPORT (`V5-004`, `V5-053`, `V5-056`)

- **Single Supported Node Contract:** `.nvmrc` = `22.23.5`; `engines.node` = `>=22.13.0 <23.0.0` in both root `package.json` and `workers/api/package.json` (enforces unflagged `node:sqlite` availability).
- **Pinned Local `tsx`:** Exact `"tsx": "4.23.15"` declared in both `package.json` files and locked in both `package-lock.json` files. Zero `npx tsx` invocations remain in package scripts or `.github/workflows/ci.yml`.
- **Clean Install Verification:** `npm ci` in root (`144` packages) and `workers/api` (`54` packages) followed by `npm run test:unit` (`300/300`) and `npm run test:api` (`88/88`) passed locally without touching global npm cache.
- **CI Honesty Note:** `.github/workflows/ci.yml` is updated locally; remote GitHub Actions execution remains NOT RUN until push is authorized.
