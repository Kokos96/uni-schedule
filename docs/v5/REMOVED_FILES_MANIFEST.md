# Wave 4 — Removed Files Manifest

- **Updated:** 2026-12-08
- **Policy:** Only evidence-backed dead code with `0` active callers removed on `v5/wave4-perf-cleanup-qa`. **Zero** Git branches, tags, archives, infrastructure resources, or historical untracked files were deleted.

| Removed File | Commit | Reason | Verification |
| :--- | :---: | :--- | :--- |
| `src/components/schedule/SessionOverviewCard.tsx` | `b8d6932` | Confirmed `0` callers across `src/`, `workers/`, and `tests/` | `npm run check:all` (`338/338 PASS`, `tsc --noEmit` 0 errors) |


## Wave5B.5 hygiene removals (bb40fb8; reversible via git revert)
No files or dependencies deleted in this package. Removed unused test helper sha256Hex from workers/api/tests/releases.test.ts (no callers, strict noUnusedLocals); unused normalizeGroupHomoglyphs import in workers/api/tests/v4321ScheduleHistory.test.ts; unused addDaysIso import in workers/api/tests/w5b2V5017RealSqlite.test.ts; only the unused pub statement-construction binding in the stale-refresh case of workers/api/tests/w1a06D1Concurrency.test.ts (other used pub bindings retained). Backend88tests PASS. No infrastructure/history/untracked deletion.


Latest paused cleanup exact paths/symbols: benchmarks/w5b5/confirmed-cleanup.json. No files/dependencies deleted; only ignored props/argument/keyframes removed. Preserve releaseTracking/root favicon due compatibility/runtime references. Reversible through the pause implementation checkpoint.
