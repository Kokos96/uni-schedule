# UNI SCHEDULE v5.0.0 — RISK REGISTER (`V5.05` + Wave 3 Update)

- **Updated:** `2026-12-08` (Post-Wave 3 local completion on `v5/wave3-ux-parser-safe-migration`)

| Risk ID | Linked Findings | Category | Status (Local) | Likelihood (Prod) | Impact | Residual Risk & Mitigation |
|---|---|---|---|---|---|---|
| **R-01** | `V5-016` | **Date-Bomb (`2027-01-01`)** | `FIXED_LOCAL` (`a8a4497`) | **Certain** (until deployed) | **High** | **Production frozen at `v4.4.2`**. Contingency dates active: **`2026-12-22`** (staging readiness), **`2026-12-27`** (hotfix cutoff), **`2027-01-01`** (hard break). |
| **R-02** | `V5-017` | **Winter Session Stampede** | `FIXED_LOCAL` (`c5fee22`) | **High** (until deployed) | **High** | Fixed locally in Wave 1A; tracked under `ACADEMIC_CONTINUITY_PLAN.md`. |
| **R-03** | `V5-007`..`V5-011`, `V5-015`, `V5-021` | **Security Hardening** | `FIXED_LOCAL` (Wave 1B) | **Low** (post-deploy) | **High** | Residual: CSP `'unsafe-inline'` (Wave 4 hash-pinning) & `workers_dev = true` (custom domain). |
| **R-04** | `V5-025`..`V5-032` | **Backend / D1 / Cron Scale** | `FIXED_LOCAL` (Wave 1A–Wave 2 + `715004b`) | **Low** (post-deploy) | **High** | Strict synchronous Cron budget (`715004b`), real SQLite 3 concurrency fix (`2312bb4`), migration `0012`. Staging load test pending Gate G5. |
| **R-05** | `V5-039`..`V5-043` | **PWA / WebKit / Sync** | `FIXED_LOCAL` (Wave 1A + Wave 3) | **Low** (post-deploy) | **High** | SW `SHELL_CACHE` aligned (`V5-042`), `10s` deferred `revokeObjectURL` (`V5-043`), full update/rollback E2E PASS; physical iOS verification pending Gate G5. |
| **R-06** | `V5-012`, `V5-013`, `V5-044`..`V5-048` | **Safe Migration Rollout** | **`FIXED_LOCAL` / `BLOCKED FOR PROD`** | **Low** (local) / **Blocked** (prod) | **High** | All 7 findings stabilized & verified via 23 unit tests + 2-context Chromium E2E (`e3849c1`). Status: **`LOCAL INTEGRATION VERIFIED / PHYSICAL ACCEPTANCE PENDING`** (requires physical iOS Gate G5). |
| **R-07** | `V5-005`, `V5-006`, `V5-014` | **Bundle Size & Dev Toolchain** | `OPEN` / `PARTIALLY_FIXED` (Wave 4) | **Medium** | **Medium** | Main entry chunk is `578.07 kB` (`171.36 kB` gz; `+45.79 kB` from Safe Migration); `2` root + `6` backend dev-CLI advisories (`0` runtime). Targeted for Wave 4. |
| **R-08** | `V5-029` | **Production D1 Migration `0012`** | `FIXED_LOCAL` | **Low** | **High** | Verified `0011 -> 0012` upgrade on populated SQLite 3; requires pre-migration `wrangler d1 export` + staging test in Gate G5. |
