# Wave 5B.5-R • Owner Gate • 13.12.2026

Wave 5B.5 conditionally accepted locally. **V5-005 PARTIALLY_FIXED**. Registry 60/64 verified locally (93.75%), four partial, zero open. Stop here.

Local branch v5/wave5b5r-performance-remediation from 158065726762ba592364b42302584e500b4b3cee. Runtime 96c58c75a9f5f88b2a419fdf8f4858736dc4c416, config fef0c3a. [Evidence](benchmarks/w5b5r/) committed at 128b3ebc1601144759b3ef5847d5fe0f73efa541. Final checkpoint is the commit adding this report. Original branch preserved.

## Matched comparison

Medians in ms. Usable = host time from navigation call through main-content present and no inert node, including automation and frame polling. FCP is browser navigation-relative. Cold denotes a fresh context with seeded returning profile. Warm and offline are reloads in the same context. Offline follows warm. No intervention or post-fix series.

| Source | Cold | Warm | Offline | FCP cold/warm/offline | JS entry raw/gzip9 | Total JS / CSS bytes | Cold GET / body bytes |
|---|---:|---:|---:|---|---|---|---|
| A a07777d |584.5|472.5|455.9|276/172/148|555669/156145|1110921/81346|29/2461762|
| B eafee08 |595.0|469.3|479.9|296/170/172|413033/116462|1159812/81423|50/2394369|
| C e0cb1ec |608.7|483.8|485.9|300/172/172|389223/105289|1156143/78122|56/2379551|
| D 96c58c7 |608.4|484.6|485.6|292/176/164|390649/105745|1157137/78003|56/2383951|

Original Dec 10/13 unmatched D 673.3/528.9/510.0 and cold FCP 400 cannot establish a change. The matched D entry meets both thresholds. All gzip sizes use Python 3.12 gzip.compress default level 9, mtime 0. Body bytes include install/precache through control +150 ms, exclude headers, mock API and lazy interaction. No CDN transfer claim.

[Summary](benchmarks/w5b5r/summary.json) records median, inclusive IQR, min and max, including FCP, long tasks, CDP per-document ScriptDuration (execution proxy, no isolated parse/eval attribution), heap without forced GC, server GETs and bytes. D warm one long task median 81 ms, script 61 ms, heap 16.49 MiB. Offline heap D 18.58 vs B 9.11 MiB is a snapshot with uncontrolled GC. No leak or memory parity inference.

## Interpretation and limits

Five blocks ABDC, BCAD, CDBA, DACB, CADB. First four counterbalance positions. Warm D−B median paired +28.38 ms (4/5 positive), D−A +10.94 (3/5). Seven additional warm blocks with identical cold preparation and Settings first use balanced every position three times overall. Follow-up D−B +11.96 (7/7). Across 12 blocks paired D−B +12.82 ms (IQR 15.29, range −1.46…34.78, 11 positive), D−A +11.92 (9 positive), D−C +0.002 (6 positive). Difference of medians and median paired differences answer different questions. Two-sided sign probabilities 0.0063, 0.146 and 1 respectively are exploratory given adaptive sampling, multiple comparisons and shared host. No materiality margin was specified. A small reproducible B-relative warm signal remains. No equivalence claim. Cold and offline D−A signs split 2/5 positive each, D−C 2/5 and 1/5. Wide dispersion and small samples limit conclusions, especially cold vs B (4/5 positive).

[Phase data](benchmarks/w5b5r/phases.json) from untraced warm runs B/C/D show one HTTP GET, HTML response end 11.2/11.15/10.3 ms. Offline zero GETs. No large navigation penalty observed. Non-release JS requests 3/6/6 with median duplicate count zero and final response 40.15/44.7/44 ms. First long task starts 60/65.35/65.55 ms, duration sum 77/82/81 ms. The difference appears by early module loading and main-thread work. B→C changed packages, Vite and chunk grouping together. C→D shows no consistent extra penalty. No isolation of a specific change.

Separate warm CDP diagnostics BCD/CDB/DBC, excluded from timing estimates. Rows in trace-*.json are thread, event, timestamp and duration (µs), filename, timer ID, timeout, type. On FCP thread median longest React vendor callback ≈67/68/70 ms, Motion ≈13/29/22 ms. Vendor boundaries changed, callbacks can be nested, trace overhead is real. The 320 ms reduced Christmas transition and rAF polling constrain usable time. These data do not identify a particular render, storage read, recovery, attendance, SW cache operation or animation as causal. No speculative code changes. Historical regression remains unattributed. A future authorized experiment could isolate chunk grouping under one pinned compiler using a compatible alternate output and frame-level readiness marks.

## Reproduction and protection

Use saved local Windows workspace work/w5b5/performance (preparation.json, fixture.json, per-variant source-vercel.json) and work/w5b5/final-96-dist. check_r.py compares A/B/C worktree revisions and copies original WSL dist into outputs/w5b5r. Windows historical B copy had a rollback-test worker, excluded. D verified against outputs/w5b5/final-96-browser/artifact_provenance.json. See manifest.json and fixture.sha256. Archived drivers run from workspace root in order check_r, matched, warm, trace with Python 3.12 and Playwright. Run summary.py then phases.py beside output JSON in a scratch copy. Preserve original evidence.

Chromium 156.0.8078.4 headless, 412×915 viewport, dark reduced motion, fixed Date, same live-cache fixture, no auth seed, API 503, external DNS blocked, HTTP/1.1 loopback, artifact CSP, no CPU/network throttling. Playwright routing disables normal HTTP cache. SW Cache Storage remains active. Warm contexts controlled. No concurrent builds or suites, OS background load uncontrolled. Same host and protocol across builds within each batch. No page errors, successful Settings lazy access and offline readiness in primary sample. No physical platform parity claim.

Unchanged runtime inherits [prior verification](WAVE5B5_REPORT.md) 393/393, local D1/Cron/API 5/5, browser 7/7, typed 108/108, audits 0, build/static/dry-run PASS. No repeated core runs or rebuild. Physical iPhone/WebKit, remote CI and live D1 concurrency NOT TESTED.

## Release gates

Keep exact historical rollback, waiting/reload intermittency, multi-revision retention and GC, V5-042 consistency/cutover for separately authorized 5B.6/RC. Production 4.4.2/SW39 frozen. Academic contingency unchanged (22 and 27 Dec, 1 Jan). No 5B.6 or 5C execution.

## Independent read-only review

/root/residual_review reviewed 128b3eb. No blocker to PARTIALLY_FIXED. D−B below one 60 Hz frame, readiness frame-polled, longer inclusive Motion callbacks cannot isolate causation. D−C equivalence unproven (IQR 19.71 ms). Keep residual open.
