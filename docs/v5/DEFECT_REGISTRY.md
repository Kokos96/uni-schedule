# Canonical defect registry — 2026-12-13

U58 • 60 VERIFIED_FIXED_LOCAL / 4 PARTIALLY_FIXED / 0 OPEN of 64. [All dispositions](U58_RECONCILIATION.md) and [release blockers](RELEASE_READINESS_MATRIX.md). V5-042 [5B.6-R](WAVE5B6R_REPORT.md) isolated install and compatible rollback passed locally. Waiting reload failed. Raw historical rollback unsafe. JSON remains canonical. Earlier highlights follow.

| Finding | Status | Evidence/remediation |
|---|---|---|
| V5-005 | PARTIALLY_FIXED | Wave 5B.5-R matched warm paired D-B +12.818 ms (11/12 slower), D-C +0.002 ms. Entry targets met. Specific cause unresolved. See WAVE5B5R_REPORT.md. |
| V5-014 | VERIFIED_FIXED_LOCAL | 48ac987/e0cb1ec integrated; committedlocks, cleanroot/APIci, fouraudits0, core96+browser96PASS. |
| V5-038 | VERIFIED_FIXED_LOCAL | Fourstablehookresults; refserializedcompletiontransactions outsideReactupdater; pureatomicnavigation; targetedStrictMode/liveprofile tests. |
| V5-049 | VERIFIED_FIXED_LOCAL | Confirmedunusedprop/argument/keyframe,16runtimeexports+associatedtypes/import removed; compatibility/dynamiccallers retained; nofile/dependencydeletions. |
| V5-050 | VERIFIED_FIXED_LOCAL | Version-independentmarkercontract, assertionintegrityreview, behavioraldrivers+updatedTESTING; narrowsecurity/styleguardsretained. |
| V5-060 | VERIFIED_FIXED_LOCAL | App1253→939; pure135LOCbackupplanner+cohesivereleaselifecycle; Appretainscomposition, journal-before-stateordering, recoverypre-mount. |
| V5-064 | VERIFIED_FIXED_LOCAL | 108eligibletrackedtests/scripts/configfiles, missing0afterAPIbenchmarkglobfix; fullstrictcompatibletypecheckincheck:all+CI; Node22.23.5/TS5.9.3. |

Remainingothergates:V5-001,V5-037,V5-042; devicecap10ownerpolicy,U59deferred. SeeWAVE5B5_REPORT.md.
