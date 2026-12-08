# UNI SCHEDULE v5.0.0 — PRIORITIZED REMEDIATION PLAN (RECONCILED)

> **Master Plan Phase Numbering Preserved (`V5.00–V5.16`).** Waves 1A–4 are implementation packages inside Phases `V5.06–V5.10`.
> **Full 51/51 ID reconciliation:** [FINDINGS_TRACEABILITY.md](./FINDINGS_TRACEABILITY.md).

## 1. Completed Packages (`V5.06–V5.08`)
- **Wave 1A (`v5/wave1-data-sync-ci`):** `12 FIXED_LOCAL` (`CONDITIONALLY ACCEPTED`)
- **Wave 1B (`v5/wave1b-security-hardening`):** `8 FIXED_LOCAL` (`CONDITIONALLY ACCEPTED`)
- **Wave 2 (`v5/wave2-backend-d1-cron`):** `6 FIXED_LOCAL` + `V5-014` partial (`CONDITIONALLY ACCEPTED`)
- **Wave 3 (`v5/wave3-ux-parser-safe-migration`):** **`18 FIXED_LOCAL`** (`READY FOR OWNER GATE`) — Group A (`V5-033`..`V5-038`), Group B (`V5-022`..`V5-024`, `V5-042`, `V5-043`), Group C Safe Migration (`V5-012`, `V5-013`, `V5-044`..`V5-048`, `LOCAL INTEGRATION VERIFIED / PHYSICAL ACCEPTANCE PENDING`, **`BLOCKED FOR PRODUCTION`**).
- **All `P0` (`0`) and `P1` (`0`) findings are now resolved locally!**

## 2. Next Proposed Package: Wave 4 (`V5.09–V5.10` Global Refactoring, Cleanup & Frontend Optimization) — `AWAITING OWNER AUTHORIZATION`
- **`6 OPEN` + `1 PARTIALLY_FIXED` (`0 P0`, `0 P1`, `3 P2`, `4 P3`):** `V5-003`, `V5-005`, `V5-006`, `V5-049`, `V5-050`, `V5-051`, plus `V5-014` major dev-toolchain upgrades (`vite@5->8`, `@cloudflare/workers-types@4->5`), CSP `'unsafe-inline'` hash-pinning, and Owner-approved `CLEANUP_INVENTORY.md` cleanup.

## 3. Verification & Release Gates (`V5.11–V5.16`)
- **Gate G4 (`V5.11`):** Remaining 37 production files manual review + independent read-only Re-Audit.
- **Gate G5 (`V5.12`):** Staging deploy (`uni-schedule-staging` + Vercel Preview), D1 `0012` migration & restore drill, staging load test, physical iPhone Safari & Standalone PWA acceptance (`PHYSICAL_ACCEPTANCE_CHECKLIST.md`).
- **Gate G6 (`V5.13–V5.16`):** Production `v5.0.0` release, post-release monitoring & closure.
