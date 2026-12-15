# Wave5B.5 final local evidence — 2026-12-13

| Artifact | Entry bytes / gzip9 | Total JS | CSS bytes / gzip9 | Cold / warm / offline median ms |
|---|---:|---:|---:|---:|
| A | 555669 / 156145 | 1110921 | 81346 / 16027 | 610.5 / 496.7 / 501.8 |
| B | 413033 / 116462 | 1159812 | 81423 / 16320 | 604.0 / 480.3 / 475.2 |
| C | 389223 / 105289 | 1156143 | 78122 / 15929 | 599.3 / 496.7 / 461.1 |
| D | 390649 / 105745 | 1157137 | 78003 / 15891 | 673.3 / 528.9 / 510.0 |

Dlaterbatch; no causal improvementclaim. ComparisonmachineJSON+raws inbenchmarks/w5b5. FinalD96supersedes earlierDforfinalartifact, not relabelledoldmeasurements.

FullcurrentOwnerGate: [WAVE5B5_REPORT.md](WAVE5B5_REPORT.md); [independentreview](INDEPENDENT_WAVE5B5_REVIEW.md). Oldercontentbelowhistorical, notcurrentstatus.

---

# Wave5B.5 performance — primary matrix and limitations

Raw: benchmarks/w5b5/performance_raw.json; original per-document derivation mistake retained in performance_raw_initial.json. Machine summaries performance_summary.json. Secondary networkidle diagnostic separate warm_methodology_diagnostic.json, not substituted for primary measurements. Full methodology and artifacts in AGENT_HANDOVER; no rerun of primary A/B/C/D.

A=a07777d production-source, B=eafee081, C=e0cb1ec, D=3bc21a9(runtime097). 3 counterbalanced repeats each, Chromium412x915/dark/reducedMotion/cachedliveprofile/fixeddate/API503fixture/HTTP1.1threaded/externalsblocked. UIready means main-content exists and no inert startup, not networkidle. Medians cold/warm/offline ms: A611/497/502,B604/480/475,C599/497/461,D622/488/505. Ranges overlap; no statistical speedup claim. OfflineD differs fromC by44ms median;3 noisy samples do not prove no regression. All raw samples retained.

Entry UTF8 bytes/gzip9 A555669/156145,B413033/116462,C389223/105289,D390316/105652. Target<400k/<125k met at D;1093rawbytes larger thanC. Vite5 historical raw display counted UTF16codeunits (A527645/B401634), Vite8 counts bytes. Compare identical definitions only. Python gzip9 differs from Vite compressor. TotalJS,CSS,precache bytes/count,server request/body counts,FCP,longtasks,CDP ScriptDuration/TaskDuration,heap,DOMmutations,lazy-first-use and3buildtimes perartifact are in rawJSON/preparation metadata. Initialserverbodybytes includeSWinstall/precache, not gzipCDNwire.

CDP per-document AFTER counters used for ScriptDuration/TaskDuration, not subtraction across documentreset. ScriptDuration is JSexecution, not isolated parse/eval or CPU%. Heap noGC/leakproof. Full-app Reactrender counts not measured; hookdriver counts derivedrecomputations only (3→0 on unrelated renders), no misleading renderclaim. First-useSettings/Backup latency observed against real compiledlazyUI. Node22.23.5 pinned.

Secondary matchedA/D warm UIready median448/438ms but networkidle551/658ms. Extra quietwait gap affects historical networkidle comparisons; causal historical warmregression elimination remains UNPROVEN. Do not closeV5-005 solely from changedmeasurementendpoint.12 fullmotion component imports remain intentionally because existinglayout/gesture/motionfeatureuse cannot be dropped; DOM/React/profiler proof limits explicit.

Later source changes to settings/attendance identity, calendar transaction, navigation and manualunmount guard require finalD artifact metrics/targeted finaltiming before finalacceptance; originalmatrix preserved as interim, not relabelledfinal. No UI/UX/functionality/security sacrificed for scores.
