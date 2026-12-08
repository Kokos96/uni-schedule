# Uni Schedule v5.0.0 — Full Repository Audit Coverage Matrix (Wave 5)

- **Updated:** 2026-12-08
- **Total Git Tracked Files:** **`412`**
- **Explicit Denominator Breakdown (Honest Accounting — 159/159 ≠ 412/412):**

| Category | Tracked Files | Audited in Wave 5 | Notes |
| :--- | :---: | :---: | :--- |
| Core First-Party Production (`src/` TS/TSX) | `132` | `132` (100%) | Re-audited by Frontend/Arch, Security & PWA subagents |
| Core First-Party Production (`workers/api/src/` TS) | `14` | `14` (100%) | Re-audited by Backend/D1 & Security subagents |
| Core First-Party Production (`workers/api/migrations/` SQL) | `12` | `12` (100%) | Verified on SQLite 3.45.1 fresh + 0011->0012 upgrade |
| Core First-Party Production (`public/sw.js`) | `1` | `1` (100%) | Re-audited by PWA & Security subagents |
| **Subtotal — Core Production Denominator** | **`159`** | **`159` (100%)** | Matches Wave 4's `159/159` core denominator |
| Build, Config, HTML, CSS, Manifest, CI & Scripts | `21` | `21` (100%) | `vite.config.ts`, `package.json`, `vercel.json`, `wrangler.toml`, `index.html`, `offline.html`, `manifest.json`, `index.css`, `.github/workflows/ci.yml`, `scripts/*`, `tsconfig.json`, etc. — audited by Build/CI subagent |
| First-Party Unit & API Test Suites (`tests/unit/`, `workers/api/tests/`) | `93` | `93` (100% executed; 8 modified pre-existing suites diff-audited) | `338/338 PASS`, 0 weakened assertions, 0 `.skip`/`.only` |
| Documentation (`docs/`, `*.md`), Lockfiles & Static Icons/Assets | `139` | Spot-checked / inventoried | Not executable runtime code |
| **Grand Total Tracked Files** | **`412`** | **All executable code, config, CI & tests audited** | Explicitly distinguishes runtime code from docs/assets |
