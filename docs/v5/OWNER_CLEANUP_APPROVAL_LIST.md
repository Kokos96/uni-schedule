# Wave5B.5 final local evidence — 2026-12-13

Authorizedcodecleanupcompletedonlyconfirmedunuseddeclarations; noinfrastructure/archives/branches/tags/untrackeddeletion. Noadditionaldeletionrequested.

FullcurrentOwnerGate: [WAVE5B5_REPORT.md](WAVE5B5_REPORT.md); [independentreview](INDEPENDENT_WAVE5B5_REVIEW.md). Oldercontentbelowhistorical, notcurrentstatus.

---

# Wave 5 — Owner Global Infrastructure Cleanup Approval List

- **Updated:** 2026-12-08
- **Status:** **READ-ONLY / ZERO DELETIONS EXECUTED.** Owner may select individual rows for future authorized cleanup. STRUM and all other projects are untouched.

## Quick Selection Table for Owner
| ID | Scope | Resource / Path | Size / Commits | Recovery / Dependency | Recommended Status |
| :-: | :--- | :--- | :--- | :--- | :---: |
| `CLN-01` | GitHub (Local) | `main`, `v4.4.2`, `release/v4.4.2`, `local/h01-safe-migration` | Core baseline | Production & rollback anchor | **REQUIRED FOR ROLLBACK** |
| `CLN-02` | GitHub (Local) | `v5/phase0-*`, `v5/mega-audit-docs`, `v5/wave1..5*`, `v5/toolchain-upgrade-candidate` | Active v5 chain | Active v5 program | **KEEP** |
| `CLN-03` | GitHub (Local) | 9 merged v4 feature branches (`feat/attendance-sync`, `feat/cloudflare-backend`, `feat/final-hardening`, `feat/push-notifications`, `feat/university-integrations`, `feature/v4.3.0-*`, `fix/v4.2.1-*`, `fix/v4.3.1-*`, `redesign/uni-schedule-2.0`) | 0 unique commits unmerged into `main`/tags | Covered by `v2..v4.4.2` tags | **PROPOSED FOR DELETION** |
| `CLN-04` | GitHub (Local) | 5 closed H01 experiment branches (`local/h01-exp1..3*`, `local/h01-final-recovery-v34`, `local/h01-recovery-v30-update-hotfix`) | Historical R1–R3 experiments | R1–R3 closed by Owner | **ARCHIVE BEFORE CLEANUP** |
| `CLN-05` | GitHub (Remote) | `origin/backup/pre-branding-v2`, `origin/backup/pre-uni-schedule-2.0`, `origin/feat/final-hardening`, `origin/redesign/uni-schedule-2.0` | Remote legacy branches | Covered by Git tags | **ARCHIVE BEFORE CLEANUP** |
| `CLN-06` | GitHub (Tags/Releases) | All `24` tags (`v2.0.0`..`v4.4.2`) & published GitHub Releases | Release history | Audit trail & rollback | **KEEP** |
| `CLN-07` | Vercel | Active production deployment (`https://uni-schedule-opal.vercel.app`, `v4.4.2`, SW39) | Live production | Serves live users | **REQUIRED FOR ROLLBACK** |
| `CLN-08` | Vercel | Historical preview deployments (exact IDs require authenticated Vercel dashboard/CLI audit) | Unknown | May include rollback previews | **UNKNOWN — DO NOT DELETE** |
| `CLN-09` | Cloudflare | Active `uni-schedule-api` Worker, D1 database, Cron `*/5 * * * *`, bindings | Live backend | Serves live users | **KEEP** |
| `CLN-10` | Cloudflare | Any stale staging Worker / test D1 databases (unverified without remote inspect) | Unknown | Verify before pruning | **UNKNOWN — DO NOT DELETE** |
| `CLN-11` | WSL / Repo Untracked | 16 root `*_PROGRESS.md` / `V440_CODEX_*` untracked files | ~180 KB | Historical v4 logs | **ARCHIVE BEFORE CLEANUP** |
| `CLN-12` | WSL / Repo Untracked | 4 unused `public/icons/christmas-*.png` + `docs/diagnostics/ios-edge-to-edge.md` + `scripts/diagnostics/ios-viewport-probe.js` | ~120 KB | Excluded from `dist/` by `vite.config.ts` | **ARCHIVE BEFORE CLEANUP** |
| `CLN-13` | WSL `/tmp` | Temporary Wave 5 detached worktrees (`/tmp/w5_prod_v442_wt`, `/tmp/w5_toolchain_wt`) | Already removed (`git worktree remove`) | None | **COMPLETED (0 remaining)** |
