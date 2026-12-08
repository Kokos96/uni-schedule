# UNI SCHEDULE v5.0.0 — REMAINING AUDIT COVERAGE & WAVE 4 BACKLOG (`REMAINING_AUDIT_COVERAGE.md`)

- **Date:** `2026-12-08`
- **Remaining Open/Partial Findings (`7` of `51` — `0 P0`, `0 P1`, `3 P2`, `4 P3`):**
  1. `V5-005` (`P2`) — Main frontend bundle bloat (`532.28 kB` baseline -> `578.07 kB` with Safe Migration) & `LazyMotion` bypass across 12 components.
  2. `V5-006` (`P2`) — Safe Migration `+45.79 kB` raw (`+12.32 kB` gz) eager entry chunk impact via static `App.tsx` imports -> convert to dynamic `import()`.
  3. `V5-014` (`P2`, `PARTIALLY_FIXED`) — Remaining dev-toolchain major upgrades: `vite@5->8` (`2` root advisories) and `@cloudflare/workers-types@4->5` + `wrangler@4.171+` (`6` backend dev-CLI advisories; `0` runtime advisories).
  4. `V5-003` (`P3`) — Frontend/backend package version drift (`4.4.2` vs `4.4.0.1`) & hardcoded `/api/health` version.
  5. `V5-049` (`P3`) — Dead code & unused dependencies (`clsx`, `tailwind-merge`, `cn.ts`, `SessionOverviewCard.tsx`, `useScrollCompact`, duplicate `/api/health`).
  6. `V5-050` (`P3`) — Brittle source-regex unit tests & outdated `docs/TESTING.md`.
  7. `V5-051` (`P3`) — Minor PWA/API/domain hygiene (`CHECK_OFFLINE_READY` count, `offline.html` `ФЕП-33с`, Share MIME charset).
- **Additional Wave 4 / Gate G4 Items:**
  - Manual review of remaining `37` unreviewed production files from MEGA AUDIT (`120/157` reviewed so far) + independent read-only Re-Audit (`V5.11`).
  - CSP `script-src 'unsafe-inline'` SHA-256 hash-pinning (`V5-008` residual).
  - Controlled cleanup review of `CLEANUP_INVENTORY.md` (untracked `V4*_PROGRESS.md`, `docs/diagnostics/`, `scripts/diagnostics/` — zero deletions without Owner sign-off).
  - Infrastructure notes: `workers_dev = true` custom API domain migration, remote GitHub Actions CI run, and Gate G5 staging load test + D1 `0012` staging migration.
