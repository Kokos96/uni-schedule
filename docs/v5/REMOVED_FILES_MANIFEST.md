# Wave 4 — Removed Files Manifest

- **Updated:** 2026-12-08
- **Policy:** Only evidence-backed dead code with `0` active callers removed on `v5/wave4-perf-cleanup-qa`. **Zero** Git branches, tags, archives, infrastructure resources, or historical untracked files were deleted.

| Removed File | Commit | Reason | Verification |
| :--- | :---: | :--- | :--- |
| `src/components/schedule/SessionOverviewCard.tsx` | `b8d6932` | Confirmed `0` callers across `src/`, `workers/`, and `tests/` | `npm run check:all` (`338/338 PASS`, `tsc --noEmit` 0 errors) |
