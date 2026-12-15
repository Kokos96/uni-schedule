# Wave5B.5 — confirmed removals manifest

No files or dependencies deleted in Wave5B.5. Historical Wave4 removals remain in Git history; SessionOverviewCard was removed previously, not counted here. No infrastructure/branches/tags/archives/untracked files deleted.

## Earlier Wave5B.5 cleanup
-097612b: unread SegmentedControl.layoutId prop +10ignored callsiteinputs (actual motionlayoutId retained); unused useTheme _isChristmas argument+caller; unreferenced hybrid25-dome-reveal keyframes. Exactpaths benchmarks/w5b5/confirmed-cleanup.json; prior FE304/types/buildPASS.
-bb40fb8: unused testsha256Hex helper, normalizeGroupHomoglyphs/addDaysIso imports and unused pub binding only; assertions/usedbindings retained. BE88PASS.
-e38b95e: only redundant sql-safe-clause comment preceding literalINSERT removed; actual interpolatedUPDATE annotation retained; independentreview confirmed. universities hits>1 shortcircuit rejected because itchanges legacyfallback semantics.

## Final global export cleanup (commit containing this table)
Independent read-only TSsymbol+alias scan251trackedcodefiles/149productionmodules/523runtimeexportbindings;19rawcandidates. Dynamic openViewportDiagnostics isused; explicit GoldenStarburst/ChristmasPineCorner aliases preserved. Remaining16runtimeexports private/internal, no imports/calls in tracked source/Worker/tests/scripts/config, no computed global/import.meta.glob contract found. Source AST removed exact declarations, not wholefiles. Machine details benchmarks/w5b5/confirmed-export-removals.json.

| Path | Removed declaration |
|---|---|
| src/components/layout/AppSplash.tsx | resetSplashForTest |
| src/components/seasonal/ChristmasOrnaments.tsx | FestiveGiftAccent |
| src/components/seasonal/ChristmasOrnaments.tsx | CandyCaneAccent |
| src/components/seasonal/ChristmasOrnaments.tsx | FestiveBellAccent |
| src/components/ui/EditorialOrnaments.tsx | SectionRuleProps |
| src/components/ui/EditorialOrnaments.tsx | SectionRule |
| src/integrations/universities/normalizers/scheduleNormalizer.ts | isLessonCancelled |
| src/lib/motion.ts | glassPanelVariants |
| src/lib/motion.ts | sheetVariants |
| src/lib/motion.ts | scrimVariants |
| src/lib/motion.ts | expandCollapseVariants |
| src/lib/motion.ts | amberBeaconVariants |
| src/services/apiClient.ts | fetchProfileFromBackend |
| src/utils/schedule.ts | allLessons |
| src/utils/schedule.ts | getTeacherById |
| src/utils/schedule.ts | getClassroomById |
| src/utils/schedule.ts | getLessonById |

Associated now-unused ScheduleLesson type import removed after compiler flagged it; SectionRuleProps included as associated type, not a seventeenth runtime export. First targetedtypecheckcaughtthisimport (rawlogretained); finalregressionpending. TypeScriptstrictness notchanged.

Retained: compatibility releaseTracking facade importedbytests; rootfavicon URL explicitlyhandledbySW; activecn/clsx/tailwind-merge; dynamicdiagnostics; documented aliases. No speculation about arbitrary external historical scripts; package isprivateapplication, these are unreferenced internalexports, not publicSDKcontracts.

Rollback: inspect originaldeclarations in6cb64a4; restore only needed declarations/imports fromhistory in a newlocalcommit, rerun typechecks+relatedtests/build. Never reset/delete otherwork. FinalexactSHA regression and independent removalreview required beforeacceptance.
