# Wave 5B.6-R • V5-042 • Owner Gate 2026-12-13

**LOCAL TECHNICAL BLOCKERS RESOLVED** for the two original mechanisms under the tested artifact protocol only. **Overall lifecycle NOT RESOLVED**. STAGING ACCEPTANCE REQUIRED. PHYSICAL DEVICE ACCEPTANCE REQUIRED. PRODUCTION RELEASE BLOCKED.

Base 19ab5e3dfe4b784b5afe0fd855a224e16f8fb719. Runtime and build implementation a54e39aec9260801687626183588405d4c25a127. Evidence 48cd11e347fdb3e91787f354718e015d68d81fb6. Final checkpoint is the latest commit updating this report on v5/wave5b6r-sw-release-safety (git log -1 -- docs/v5/WAVE5B6R_REPORT.md). V5-042 stays PARTIALLY_FIXED. 60/64 verified locally, four partial. No changes to 001, 005, 037 or device cap.

## Ownership and rollback

[Original failures](benchmarks/u58/) • [raw checks and drivers](benchmarks/u58r/) • [hash inventory](benchmarks/u58r/provenance.json)

A shared v39 install wrote new HTML before the entry request failed. The live v39 shell then referenced missing JS. scripts/packageWorker.ts now derives v39-<SHA256> from the worker template and the ordered path→SHA256 map of index/root, fallback HTML, manifest and required build modules including lazy assets. Changes to required content or worker policy change both namespaces. Vite rejects missing markers, empty mandatory files, invalid manifest JSON and uncovered HTML asset links. Optional icons stay best effort. Install rejects an unbuilt template, non-200, redirects and digest mismatches before writing each required response. Manifest fetch is pinned to the installed shell. There is no manual counter dependency. PWA identity unchanged.

This is isolation by namespace, not a transactional Cache Storage API. Failed candidates can leave verified partial files. Retry rewrites the same content identity. Fallback for same-origin static assets can inspect waiting or failed buckets too. A successful navigation may use live HTML before activation. Old A v39 can itself replace its navigation cache while still controlling clients. The new install cannot retroactively change A. Stage mixed-network navigation, old-client transition, transformed HTML/CSP, redirects, MIME, quota and eviction. Consider a separately validated compatible bridge for legacy clients before changing live HTML. No such rollout authorized.

B's historical worker deletes newer asset buckets while N documents still require them. Prior historical.json shows 11 failed requests. Original immutable rollback **UNSUPPORTED / UNSAFE**. Compatible artifact R keeps B's UI and replaces only the worker and generated manifest. Retain old asset caches with existing document leases. No forced all-tab reload. Exact historical deployment rollback **NOT TESTED**, actual production rollback **NOT TESTED**.

Local artifact root is the session workspace outputs/u58r. No artifacts uploaded.

| Folder | Source | Revision |
|---|---|---|
| A | production-source a07777d79de0237aa612c121e30f8ec1362fe118 | untouched v39 |
| B | historical local eafee081e94b2b2af34f129be1d631aef0157352 | untouched v39 |
| N | a54e39a, UI identical to 96c58c7 | v39-12909c9b939525eb1e22d5ef3c7e4824b38c53a12cc152eda61081309853e48a |
| R | B UI with a54e39a worker | v39-fbc63fb10cd3d23733e396dcad7096ff22b452f18ec3b36d0a8dec53affd72d3 |
| G | A UI with new worker, packaging experiment only | no lifecycle acceptance |

For a future RC, verify hashes against immutable originals in benchmarks/w5b5r/manifest.json. Copy the approved B tree to an empty independent directory. Call packageWorker(copyDir, fs.readFileSync('public/sw.js','utf8')) from the pinned implementation with local tsx. Verify output against provenance.json and confirm all files except sw.js and precache-manifest.json remain equal. Rehearse serving R on the same isolated origin, require waiting notification, explicit confirmation, correct controller, cold offline shell and old lazy routes. Freeze promotion immediately on unexpected takeover or any lost data. Never substitute raw B or downgrade DB. R is a local technical candidate only.

B already supports backup schema 3. Four-key equality and journal recovery cover specific synthetic records. Require forward and reverse v3 imports with optional fields, tombstones and pending queues, recovery faults across cutover and B client contract tests against the eventual migrated API. 0012 indexes and 0013 normalized groups/queue remain server-side. No downgrade. Prior SQLite evidence and current isolated API tests do not establish live D1 or B×new API compatibility.

## Browser acceptance

Each event log records implementation and source identities, cache sizes and lease counts at snapshots, controller, four hashed localStorage values in key order settings, attendance, notes, deadlines, lifecycle observations, injected faults and request failures. F = fault4.json, B = B-retry.json, M = forward7.json, W = cycle7/8.json. Local Chromium persistent synthetic profile seeded once on an empty page. No storage reseed on navigation or restart. Network external resources isolated. Expected font and offline failures are recorded. M had no failed /assets/ requests.

| # | Expected | Observed | Verdict |
|---|---|---|---|
|1|Controlled A v39→N|M banner, confirmed activation and N controller|PASS|
|2|Online retry activation|F online N after old offline restart|PASS|
|3|Offline reload|F/M interactive main and Settings|PASS|
|4|Manifest 503|F redundant, A online data retained offline|PASS|
|5|Entry 503 after asset writes|F and B partial cache, old UI usable|PASS|
|6|Disconnected entry socket|F redundant, A offline|PASS|
|7|Retry same candidate|F and B N installed, lazy UI available|PASS|
|8|Incompatible content isolation|Unit deterministic changes, F wrong JS HTTP 200 rejected|PASS|
|9|Multi-tab transition|M old document sentinel unchanged|PASS|
|10|Old offline lazy route|M real enabled copy JSON control on old A|PASS|
|11|Multiple revisions|M A→N→R→N→R|PASS|
|12|Remain waiting during offline reload with another client|M forward PASS. W rollback unexpectedly activated before click|FAIL|
|13|Restart during install|F closed persistent browser during blocked fetch, reopened offline as A, no crash-kill claim|PASS|
|14|Compatible rollback with explicit confirmation|M N→R twice|PASS|
|15|Offline Settings in R|M active copy control available|PASS|
|16|Old N Settings after rollback|M retained tab loaded backup control without reload|PASS|
|17|Reclaim retired caches|M A assets removed on next activation after close|PASS|
|18|Repeated transitions|M second forward and rollback usable|PASS|
|19|Recover interrupted import|M third transition restores notes snapshot and clears synthetic journal. Separate quota safe mode test|PASS|
|20|Preserve data|M/F/B values match seeded pre-update snapshots at checkpoints|PASS|

### Waiting exception and harness history

W observed both controllers become R despite a surviving tab (document sentinel 42). cycle8 confirmed waiting after 2.5 s, then changed during offline reload. Instrumentation saw SKIP_WAITING for forward A→N, none for that rollback. No proof of a forced old tab reload or a causal browser defect. Keep explicit approval semantics as a gate. No arbitrary delay, policy bypass or assertion relaxation.

Initial cycle/fault and *2 logs missed worker events. cycle3 observed already installed waiting worker. Final drivers subscribe before switching the served tree. cycle4 tested first visit A with no controller at mount and timed out expecting reload (historical guard, distinct from controlled launch). cycle5 looked for a test ID absent from A. Later drivers require the actual enabled localized button plus test ID on B/N. cycle6–8 retain the rollback assertion failure. The intentional socket interruption may print server-side connection-aborted diagnostics. Archived drivers depend on the local fixture helper work/v440_capture.py. Run them from the session workspace using copies under work/w5b5 and fresh output locations.

### Retention

M Cache Storage response bodies (not browser disk usage) A 2 caches / 1,531,875 bytes → N 3 / 2,980,128 → R 4 / 4,433,729 → N 3 / 3,029,057 → R 3 / 3,028,599. Old shells retired. Old asset leases intersect live window IDs on activation. Under metadata failure retention is conservative. No hard cap, timed GC or immediate reclamation after close. F partial candidate survived interruption and retry. Many unique failed builds before activation or a long-lived tab can retain additional buckets. Require storage-pressure, orphan and long-duration QA before RC.

## Regression and independent review

Production build PASS, entry 390649 raw / 105745 gzip9. Frontend 306/306, backend 88/88, isolated local Worker/D1/Cron 5/5. Frontend, backend and strict test typechecks PASS, 110/110 eligible, static 150/0, diff PASS after trimming final blank lines in two archived drivers. Release/deep link with CSP, offline backup Merge/Replace, RecoverySafeMode, gestures and attendance PASS. Attendance used previously bundled unchanged service with intercepted HTTP. Aggregate browser driver inherited a hardcoded old SHA. Corrected metadata records the old label, actual N paths and subreports. Historical audit zero only, no new audit, performance cycle or remote CI.

Independent read-only reviewer /root/sw_review gave conditional local PASS for both original mechanisms, explicitly excluded unmodified rollback, flagged waiting takeover, unbounded retention, fallback scope and delivery-byte assumptions. Review covered main implementation, prior failures, core checks, F/M and cycle7. Additional B retry and cycle8 diagnostics are author evidence. No independent browser rerun.

## Decision

No staging or production action. Physical iPhone/WebKit, remote CI, live D1 concurrency remain NOT TESTED. Require staging and physical sign-off, including scenario 12, before any release. Keep academic contingency b25c37c96575b677b0d26c6544d71150af0c3436 and 22/27 Dec and Jan 1 gates. Recommend separately authorized U59 investigation of missing exams/credits beginning with Foreign Languages, tracing source, parser, D1, API, cache and UI by faculty. No U59 work started. STOP.
