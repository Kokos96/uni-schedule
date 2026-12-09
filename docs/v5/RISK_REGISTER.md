# Uni Schedule v5.0.0 — Risk Register (Updated Post-Wave 5B.1)

- **Updated:** 2026-12-09

| Risk ID | Severity | Status | Description & Next Package |
| :--- | :---: | :---: | :--- |
| `RISK-SAFE-MIGRATION-PHYSICAL` | **High** | **BLOCKED FOR PRODUCTION** | Local data-integrity blockers (`V5-052`, `V5-045`, `V5-048`, `V5-044`, `V5-037`, `V5-046`) fixed & verified locally; physical iPhone Safari + Standalone PWA acceptance still required before production. |
| `RISK-ACADEMIC-2027` (`V5-016`/`V5-017`) | **P1 / High** | **PRIORITY WATCH (`2026-12-22`, `2026-12-27`, `2027-01-01`)** | Frontend 2027 backfill & empty-slice cache gaps remain for **Wave 5B.3**; production `v4.4.2` unpatched. |
| `RISK-CRON-D1` (`V5-026`, `V5-030`, `V5-025`) | **P1 / High** | **QUEUED FOR WAVE 5B.2** | Real `*/5` Cron tail starvation, retry subrequest budget, dead `group_name_norm` index, D1 snapshot concurrency. |
| `RISK-CI-TOOLCHAIN` (`V5-053`, `V5-014`) | **P1 / P2** | **QUEUED FOR WAVE 5B.4** | Unpinned `npx tsx` in scripts/CI; `wrangler@4.171.1` ready vs `vite@8` Rolldown `manualChunks`. |
| `RISK-VIEWPORT-ZOOM-EDGE` | **Low (Non-Blocking)** | **LOGGED** | Reviewer noted minor pinch-zoom >3s edge case in `viewportCapability.ts` (reset `transientRecheckCount = 0` on resize in a future pass). |
