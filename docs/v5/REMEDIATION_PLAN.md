# UNI SCHEDULE v5.0.0 — PRIORITIZED REMEDIATION PLAN (RECONCILED)

> **Master Plan Phase Numbering Preserved (`V5.00–V5.16`).** Wave 1A, Wave 1B, Wave 2, Wave 3, and Wave 4 are implementation packages inside Phases `V5.06–V5.10`.
> **Full 51/51 ID reconciliation:** [FINDINGS_TRACEABILITY.md](./FINDINGS_TRACEABILITY.md).

## 1. Completed Package: Wave 1A (`V5.06` — `v5/wave1-data-sync-ci`) — `CONDITIONALLY ACCEPTED (OWNER GATE)`
- **`12 FIXED_LOCAL`:** `V5-001`, `V5-002`, `V5-004`, `V5-016`, `V5-017`, `V5-018`, `V5-019`, `V5-020`, `V5-025`, `V5-039`, `V5-040`, `V5-041` (follow-up edge-case hardening for `V5-025`/`V5-041` verified in `b3be8d4`).
- **`1 PARTIALLY_FIXED`:** `V5-014` (`workers/api/package-lock.json` generated for reproducible CI; dev-toolchain advisories deferred).

## 2. Completed Package: Wave 1B (`V5.07` Security Hardening — `v5/wave1b-security-hardening`) — `READY FOR OWNER GATE`
- **`8 FIXED_LOCAL`:** `V5-007` (`4152a00`), `V5-008` (`f800a31`), `V5-027` (`3e28782`), `V5-021` (`ea2283c`), `V5-009` (`074b172`), `V5-010` (`e7697ca`), `V5-011` (`14598b2`), `V5-015` (`4f0cae9`).
- **Verification:** `npm run check:all` PASS (`228/228` frontend + `60/60` backend = `288/288` tests), local Playwright CSP + offline PWA E2E PASS (`0` CSP violations across 5 tabs).

## 3. Next Proposed Package: Wave 2 (`V5.07` Backend, Cron & D1 Hygiene — `v5/wave2-backend-d1-cron`) — `AWAITING OWNER AUTHORIZATION`
- **`7` Findings:** `V5-026` (P1 Cron VAPID cache, batched queries, subrequest budget), `V5-028` (P1 4-table D1 TTL pruning), `V5-029` (P2 migration `0012` indexes + `scope_type='group'`), `V5-030` (P2 `group_name_norm` + device cap), `V5-031` (P2 TOCTOU & LWW clock-skew fixes), `V5-032` (P2 `last_seen_at` throttle + sanitized error logs), `V5-014` (remainder: dev-toolchain audit upgrades).

## 4. Wave 3 (`V5.08` Frontend UX/a11y, Parser & Safe Migration Stabilization — `v5/wave3-ux-parser-safe-migration`) — `NOT AUTHORIZED YET`
- **`18` Findings:** `V5-012`, `V5-013`, `V5-022`, `V5-023`, `V5-024`, `V5-033`, `V5-034`, `V5-035`, `V5-036`, `V5-037`, `V5-038`, `V5-042`, `V5-043`, `V5-044`, `V5-045`, `V5-046`, `V5-047`, `V5-048`.

## 5. Wave 4 (`V5.09–V5.10` Performance, Cleanup & Test Modernization — `v5/wave4-perf-cleanup-qa`) — `NOT AUTHORIZED YET`
- **`6` Findings:** `V5-003`, `V5-005`, `V5-006`, `V5-049`, `V5-050`, `V5-051` (+ optional CSP `'unsafe-inline'` hash-pinning improvement).

## 6. Verification & Release Gates (`V5.11–V5.16`)
- **Gate G4 (`V5.11`):** Remaining 37 production files manual review + independent read-only Re-Audit.
- **Gate G5 (`V5.12`):** Staging deploy (`uni-schedule-staging` + Vercel Preview), D1 export/restore drill, physical iOS Safari & Standalone PWA acceptance (including Backup v3).
- **Gate G6 (`V5.13–V5.16`):** Production `v5.0.0` release, post-release monitoring & closure.
