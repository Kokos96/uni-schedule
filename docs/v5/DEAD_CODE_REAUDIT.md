# Wave 5 — Independent Dead Code & Cleanup Re-Audit

- **Updated:** 2026-12-08
- **Verification of Wave 4 Removals:** Confirmed `SessionOverviewCard.tsx`, `useScrollCompact()` wrapper, duplicate `/api/health` route entry, and duplicate `Gear` icon removal were safe and caused 0 regressions; confirmed `src/utils/cn.ts`, `clsx`, and `tailwind-merge` are actively used across 18+ UI components (correctly preserved).

## BEFORE / AFTER Inventory (`a07777d` Production vs `38bf68e` Wave 4)
| Metric | Production `v4.4.2` (`a07777d`) | Wave 4 Candidate (`38bf68e`) |
| :--- | :---: | :---: |
| Total Tracked Files | `312` | `412` (`+100`: Wave 1–4 docs, tests, migrations, modular helpers) |
| Core First-Party Production Files | `154` | `159` (`-1` removed, `+6` modular splits: `AcademicSessionSheet.tsx`, `events.ts`, `releaseMeta.ts`, `meta.ts`, `backupMerge.ts`, `releaseStateCore.ts`) |
| Removed Production Files | — | `1` (`src/components/schedule/SessionOverviewCard.tsx`) |
| Removed Dependencies | — | `0` (verified `clsx` & `tailwind-merge` active) |

## Remaining Minor Dead Code Candidates Identified in Wave 5 (`V5-049` PARTIALLY_FIXED)
1. `src/components/ui/SegmentedControl.tsx:16`: unused `layoutId?: string` prop.
2. `src/hooks/useTheme.ts:27`: unused `_isChristmas` parameter.
3. `src/index.css:311`: unused `@keyframes hybrid25-dome-reveal`.
4. `src/utils/releaseTracking.ts`: `0` callers in `src/` (only imported by `tests/unit/releaseCommunication.test.ts:17` after `releaseStateCore.ts` extraction).
5. `public/favicon.ico` (7.5 KB) duplicates `public/icons/favicon.ico` (4.4 KB, referenced by `index.html:15`).
