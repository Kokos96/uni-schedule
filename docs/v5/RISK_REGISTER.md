# Uni Schedule v5.0.0 — Risk Register (Updated Post-Wave 5)

- **Updated:** 2026-12-08

| Risk ID | Severity | Status | Description & Mitigation / Contingency |
| :--- | :---: | :---: | :--- |
| `RISK-SAFE-MIGRATION` | **P1 / High** | **BLOCKED FOR PRODUCTION** | `V5-052` (failed rollback safe-mode), `V5-048` (Replace settings leak), `V5-044` (Merge v1 stomp), plus physical iPhone acceptance pending. |
| `RISK-CRON-SCALE` (`V5-026`) | **P1 / High** | **OPEN FOR WAVE 5B** | Real `*/5` Cron drops deferred tail subscribers at `diff=5` and retry `fetch()` calls can exceed Cloudflare's 1,000 subrequest limit. |
| `RISK-ACADEMIC-2027` (`V5-016`/`V5-017`) | **P1 / High** | **MONITORED (`2026-12-22`, `2026-12-27`, `2027-01-01`)** | Production `v4.4.2` still has unpatched 2027 rollover; Wave 4 frontend `useScheduleSource.ts` still has 2027 backfill & empty-slice cache gaps to close in Wave 5B. |
| `RISK-CI-SUPPLY-CHAIN` (`V5-053`) | **P1 / High** | **OPEN FOR WAVE 5B** | Unpinned `npx tsx` downloaded dynamically on clean CI runs. |
| `RISK-TOOLCHAIN` (`V5-014`) | **P2 / Med** | **OWNER DECISION READY** | `0` runtime advisories; `wrangler@4.171.1` ready to integrate (`0` backend advisories, `72/72 PASS`); `vite@8` deferred unless Rolldown `manualChunks` migration approved. |
