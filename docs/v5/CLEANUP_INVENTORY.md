# UNI SCHEDULE v5.0.0 — CLEANUP INVENTORY (`V5.04 / V5.05`)

> **STRICT AUDIT FREEZE:** This is a read-only inventory. **Zero files, dependencies, branches, or resources have been deleted.** Actual pruning requires Owner Gate G1 approval.

## 1. Dead Code & Unused Dependencies (`V5-049`)

| Type | Target | Evidence | Proposed Action (Post-G1) |
|---|---|---|---|
| npm dep | `clsx` (`^2.1.1`) in `package.json:15` | 0 imports outside unused `src/utils/cn.ts` | Remove from `package.json` |
| npm dep | `tailwind-merge` (`^2.6.1`) in `package.json:19` | 0 imports outside unused `src/utils/cn.ts` | Remove from `package.json` |
| Dead file | `src/utils/cn.ts` | 0 imports across `src/` & `tests/` | Delete |
| Dead component | `src/components/schedule/SessionOverviewCard.tsx` (212 LOC) | 0 references across `src/` & `tests/` | Delete |
| Dead hook | `useScrollCompact` in `src/hooks/useScrollCompact.ts:236-239` | 0 references in `src/` | Delete unused export |
| Dead route | Duplicate `/api/health` in `workers/api/src/index.ts:130-136` | Unreachable (handled early at lines 71–85) | Delete duplicate entry |
| Dead props/params | `layoutId` in `SegmentedControl.tsx:16`, `_isChristmas` in `useTheme.ts:27`, dead `<Suspense>` wrappers in `App.tsx:1123,1135` | Never read / wraps static imports | Remove or convert to `React.lazy` |
| Dead/Duplicate CSS | `@keyframes hybrid25-dome-reveal` (`src/index.css:311-318`), duplicate `touch-action` rule (`268-273` vs `321-332`) | Replaced by rAF `clipPath` in `AppSplash.tsx:408` | Prune dead/duplicate CSS |
| Build workaround | `vite.config.ts:45-48` deleting `dist/icons/christmas-*.png` | Only needed because 4 untracked icons sit in `public/icons/` | Remove after cleaning untracked icons |

## 2. Untracked Local Workspace Files (`22` files — `??` in `git status`)

1. **16 Historical Root Progress/Handover Logs (~244 KB):** `HOTFIX_PROGRESS.md`, `V4_PROGRESS.md`, `V41_PROGRESS.md`, `V411_PROGRESS.md`, `V420_PROGRESS.md`, `V421_PROGRESS.md`, `V430_PROGRESS.md`, `V431_RELEASE_PROGRESS.md`, `V432_PROGRESS.md`, `V433_PROGRESS.md`, `V434_PROGRESS.md`, `V4341_PROGRESS.md`, `V440_PROGRESS.md`, `V440_CODEX_HANDOVER.md`, `V440_CODEX_PROGRESS.md`, `V4401_CODEX_PROGRESS.md` (archive outside repo / keep `V4401_CODEX_PROGRESS.md` archived safely).
2. **4 Unused Untracked Seasonal Icons (~90 KB):** `public/icons/christmas-apple-touch-icon.png`, `christmas-icon-192.png`, `christmas-icon-512.png`, `christmas-icon-maskable-512.png`.
3. **2 Untracked Diagnostic Utilities:** `docs/diagnostics/ios-edge-to-edge.md`, `scripts/diagnostics/ios-viewport-probe.js` (decide: archive or commit intentionally).
4. **2 Empty Scratch Directories:** `v411_recordings/_tmp`, `v420_recordings/_tmp`.

## 3. Historical / Superseded Tracked `docs/` Files (`~26` files -> `docs/archive/`)
- **v3.0.0 release reports (`8`):** `docs/RELEASE_V3.0.0_*.md`
- **Phase E audit logs (`9`):** `docs/PHASE_E_*.md`
- **Point-in-time staging/pre-prod logs (`9`):** `PRE_PRODUCTION_REPORT.md`, `PROJECT_AUDIT.md`, `PROJECT_READINESS_REPORT.md`, `PRODUCT_READINESS_REPORT.md`, `STAGING_APPROVAL_REPORT.md`, `STAGING_DEPLOYMENT_REPORT.md`, `STAGING_SMOKE_TEST_RESULTS.md`, `SCHEDULE_REGRESSION_RESULTS.md`, `IMPLEMENTATION_PLAN.md`
- **Historical SQL repair script:** Mark `docs/migrations/v4.1.1-repair-university-groups.sql` explicitly as `HISTORICAL / DO NOT RUN`.

## 4. Local Git Branches (`21` total — `16` Pruning Candidates Post-G1)
- **KEEP (Frozen/Active):** `main`, `local/h01-safe-migration` (`4239f02`), `v5/phase0-safe-migration-candidate`, `v5/mega-audit-docs`, and all Git tags (`v4.4.2`, `v4.4.1`, etc.).
- **Archive/Prune Candidates (merged or closed experiments):** `local/h01-exp1-r1-reconcile`, `local/h01-exp2-r2-topseam`, `local/h01-exp3-r3-native-surface`, `local/h01-final-recovery-v34`, `local/h01-recovery-v30-update-hotfix`, `release/v4.4.1`, `release/v4.4.2`, `backup/pre-uni-schedule-2.0`, `feat/*` (`4`), `feature/v4.3.0-*`, `fix/*` (`2`), `redesign/uni-schedule-2.0`.
