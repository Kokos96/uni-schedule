# UNI SCHEDULE v5.0.0 — WAVE 1B EVIDENCE INTEGRITY VERIFICATION

- **Verified On:** `2026-12-08` (prior to Wave 2 implementation)
- **Method:** Direct execution of `git status --short`, `git rev-parse`, `git rev-list --count`, `git merge-base --is-ancestor`, `git show --stat`, and full `npm run check:all` with real stdout/stderr & exit codes.

## 1. Checkpoint & Ancestry Verification
- `main`: `a07777d79de0237aa612c121e30f8ec1362fe118` (`73` commits)
- `origin/main`: `a07777d79de0237aa612c121e30f8ec1362fe118` (`73` commits)
- `v5/mega-audit-docs`: `bde39abe7a01fda68726f06120ba7367f10ee699`
- `v5/wave1-data-sync-ci`: `9de2aa7cf1d33d4de0db8934190a7e816e12f6fc` (`main` is ancestor: **PASS**)
- `v5/wave1b-security-hardening`: `3e30edded9636ce9e285b526ea28046649e254a1` (`wave1a` is ancestor: **PASS**; `safe-migration` NOT ancestor: **PASS**)
- `v5/phase0-safe-migration-candidate`: `4686545625b11c4292045036247184714b691918` (`BLOCKED FOR PRODUCTION`)
- Untracked historical progress docs (`V4*_PROGRESS.md`, `HOTFIX_PROGRESS.md`, `docs/diagnostics/`, `scripts/diagnostics/`, `public/icons/christmas-*.png`): **100% preserved untouched**.

## 2. Verified Wave 1B Commit SHAs (Matches `WAVE1B_REPORT.md` & `defect-registry.json`)
- `b3be8d4c44c7a520c3053e3bfda3baa99d56b325` — Wave 1A follow-up (`V5-025`, `V5-041`)
- `4152a00924e1d2bc4b895cc5c2d558126d0a35ac` — W1B-01 (`V5-007`)
- `f800a315a92e73e254cfa48bf86edc0c98756e35` — W1B-02 (`V5-008`)
- `3e2878286d1b8b42cb07e503733faee274102e70` — W1B-03 (`V5-027`)
- `ea2283c41bfcd68101c45ebaf0729315632f2b1a` — W1B-04 (`V5-021`)
- `074b1722a80d9f5483e7d56204c3b0d598e...` — W1B-05 (`V5-009`)
- `e7697ca` — W1B-06 (`V5-010`)
- `14598b2` — W1B-07 (`V5-011`)
- `4f0cae93096a05bb8d4d4674d46c190c21927ab6` — W1B-08 (`V5-015`)
- `3e30edded9636ce9e285b526ea28046649e254a1` — Wave 1B docs & registry sync

## 3. Re-Run of `npm run check:all` on Wave 1B HEAD (`3e30edd`)
- Exit code: **`0`**
- `lint:static`: **PASS** (`137` files, `0` violations)
- Frontend `test:unit`: **228/228 PASS** (`0` fail)
- Backend `test:api`: **60/60 PASS** (`0` fail)
- Build: **PASS** (`dist/assets/index-Dookvehs.js` `532.28 kB` / `159.04 kB` gz, `7.17s`)

## 4. Real Discrepancy Found & Resolved During Wave 1A/1B Follow-Up
- **Finding (`V5-025`):** Testing `schedulePersistence.ts` against **real SQLite 3** (`node:sqlite`) caught a genuine bug where two snapshots with identical millisecond timestamp `t1` received random UUID suffixes (`#f8` vs `#2a`) and lexicographical `updated_at < writeToken` caused a merged Frankenstein snapshot (`l1:Math A, l2:Algo A, l3:Phys B`).
- **Resolution (`2312bb4`):** Removed random-UUID `<`/`>=` comparisons in favor of authoritative `university_groups.last_synced_at > nowIso` watermark + `updated_at != writeToken`, verified on real SQLite 3 (`w2FollowupRealD1.test.ts` PASS).
