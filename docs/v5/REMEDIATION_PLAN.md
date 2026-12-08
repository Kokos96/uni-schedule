# UNI SCHEDULE v5.0.0 — PRIORITIZED REMEDIATION PLAN (RECONCILED)

> **Master Plan Phase Numbering Preserved (`V5.00–V5.16`).** Wave 1A, Wave 1B, Wave 2, Wave 3, and Wave 4 are implementation packages inside Phases `V5.06–V5.10`.
> **Full 51/51 ID reconciliation:** [FINDINGS_TRACEABILITY.md](./FINDINGS_TRACEABILITY.md).

## 1. Completed Package: Wave 1A (`V5.06` — `v5/wave1-data-sync-ci`) — `CONDITIONALLY ACCEPTED`
- **`12 FIXED_LOCAL`:** `V5-001`, `V5-002`, `V5-004`, `V5-016`, `V5-017`, `V5-018`, `V5-019`, `V5-020`, `V5-025` (real-SQLite hardened in `2312bb4`), `V5-039` (full update/rollback E2E PASS), `V5-040`, `V5-041`.

## 2. Completed Package: Wave 1B (`V5.07` Security — `v5/wave1b-security-hardening`) — `CONDITIONALLY ACCEPTED`
- **`8 FIXED_LOCAL`:** `V5-007`, `V5-008`, `V5-009`, `V5-010`, `V5-011`, `V5-015`, `V5-021`, `V5-027`.

## 3. Completed Package: Wave 2 (`V5.07` Backend, D1 & Cron — `v5/wave2-backend-d1-cron`) — `READY FOR OWNER GATE`
- **`6 FIXED_LOCAL`:** `V5-026` (`7b99159`, `c1329f3`), `V5-028` (`7b99159`), `V5-029` (`f030064`), `V5-030` (`f030064`), `V5-031` (`c421bb4`), `V5-032` (`c421bb4`).
- **`1 PARTIALLY_FIXED`:** `V5-014` (`b62e376` fixed 2 non-breaking root advisories; `vite@5->8` and `@cloudflare/workers-types@4->5` major upgrades deferred to Wave 4).

## 4. Next Proposed Package: Wave 3 (`V5.08` UX, Parser & Safe Migration Stabilization — `v5/wave3-ux-parser-safe-migration`) — `AWAITING OWNER AUTHORIZATION`
- **`18` Findings (`7 P1`, `10 P2`, `1 P3`):**
  - Frontend UX/a11y (`V5-033`, `V5-034`, `V5-035`, `V5-036`, `V5-037`, `V5-038`)
  - Parser & Calendar/SW (`V5-022`, `V5-023`, `V5-024`, `V5-042`, `V5-043`)
  - Safe Migration Stabilization (`V5-012`, `V5-013`, `V5-044`, `V5-045`, `V5-046`, `V5-047`, `V5-048`) — remains `BLOCKED FOR PRODUCTION` until Gate G5 physical iOS acceptance.

## 5. Wave 4 (`V5.09–V5.10` Performance, Cleanup, Major Deps & QA — `v5/wave4-perf-cleanup-qa`) — `NOT AUTHORIZED YET`
- **`6` Findings:** `V5-003`, `V5-005`, `V5-006`, `V5-049`, `V5-050`, `V5-051` (+ `V5-014` major dev-dep upgrades & CSP `'unsafe-inline'` hash-pinning).

## 6. Verification & Release Gates (`V5.11–V5.16`)
- **Gate G4 (`V5.11`):** Remaining 37 production files manual review + independent read-only Re-Audit.
- **Gate G5 (`V5.12`):** Staging deploy (`uni-schedule-staging` + Vercel Preview), D1 `0012` migration & restore drill, staging load test, physical iOS Safari & Standalone PWA acceptance.
- **Gate G6 (`V5.13–V5.16`):** Production `v5.0.0` release, post-release monitoring & closure.
