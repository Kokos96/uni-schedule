# Wave5B.5 final local evidence — 2026-12-13

16confirmedruntimeexports+associatedtypes, ignoredprop/argument/keyframe/testimportsremoved; compatibility/dynamiccontractsretained; nofiles/depsdeleted. Manifestexact.

FullcurrentOwnerGate: [WAVE5B5_REPORT.md](WAVE5B5_REPORT.md); [independentreview](INDEPENDENT_WAVE5B5_REVIEW.md). Oldercontentbelowhistorical, notcurrentstatus.

---

# Wave 4 — Evidence-Backed Dead Code Report (`V5-049`)

- **Updated:** 2026-12-08
- **Commits:** `b8d6932`, `e51187f`

## Confirmed Dead Code Removed
| Target | Evidence (`git grep`) | Action Taken |
| :--- | :--- | :--- |
| `src/components/schedule/SessionOverviewCard.tsx` | `0` imports/callers across `src/` and `tests/` | Removed file (`git rm`) |
| `useScrollCompact()` in `src/hooks/useScrollCompact.ts` | `0` callers across `src/` and `tests/` | Removed unused wrapper; preserved active `useScrollDockProgress()` |
| Duplicate `/api/health` entry in `workers/api/src/index.ts` `routes[]` | Unreachable after fast-path `/api/health` handler | Removed duplicate entry; preserved `405 Method Not Allowed` (`Allow: GET`) directly in `/api/health` handler (`e51187f`) |
| Duplicate `Gear` icon import in `src/components/layout/SidebarNav.tsx` | `BottomNav.tsx` already used `GearSix` (`9.01 kB`), pulling extra `11.82 kB` `Gear.es.js` | Unified on `GearSix` |

## False-Positive Audit Correction (Explicitly Preserved)
- **`src/utils/cn.ts`, `clsx`, `tailwind-merge`:** Earlier MEGA AUDIT note in `V5-049` suggested removing `cn.ts`/`clsx`/`tailwind-merge`. Live `git grep` in Wave 4 proved `cn` is **actively imported in 18 production UI components** (`ModalDrawer`, `PremiumSelect`, `BottomNav`, `SidebarNav`, `GlassCard`, `Badge`, `Toast`, `PairCard`, `WeekGrid`, etc.). **Preserved 100% intact.**
