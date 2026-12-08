# UNI SCHEDULE v5.0.0 — CLEANUP INVENTORY (PREPARATION ONLY — ZERO DELETIONS)

- **Date:** `2026-12-08`
- **Rule:** Inventory and classification ONLY. **ZERO branches, archives, checkpoints, untracked files, or cloud resources were deleted in Wave 2.** Global cleanup is deferred to Wave 4 (`V5.09–V5.10`) with explicit Owner approval.

## 1. Git Branches & Tags
- `main` (`a07777d`) — **KEEP (Frozen Production v4.4.2)**
- `v4.4.2` tag (`a249f08` -> `a07777d`) — **KEEP (Release Tag)**
- `v5/mega-audit-docs` (`bde39ab`) — **KEEP (Audit Checkpoint)**
- `v5/wave1-data-sync-ci` (`9de2aa7`) — **KEEP (Wave 1A Checkpoint)**
- `v5/wave1b-security-hardening` (`3e30edd`) — **KEEP (Wave 1B Checkpoint)**
- `v5/wave2-backend-d1-cron` (`HEAD`) — **ACTIVE (Wave 2)**
- `v5/phase0-safe-migration-candidate` (`4686545`) & `local/h01-safe-migration` (`4239f02`) — **KEEP (Blocked Candidate for Wave 3)**

## 2. Cloud Infrastructure (Read-Only Inventory)
- **Vercel:** `uni-schedule` (`https://uni-schedule-opal.vercel.app`, `dpl_5W74j4uhhYTKmkEZgcDsBe1C8C66`, `v4.4.2 / SW39`) — **ACTIVE PRODUCTION**. (`winter-native-lab` was already cleaned up in pre-v5 H01 closure).
- **Cloudflare Workers:** `uni-schedule-api` (production) & `uni-schedule-api-staging` (staging) — **ACTIVE**.
- **Cloudflare D1:** `uni-schedule-db` (`7.45 MB`, `0001`–`0011`) & `uni-schedule-staging-db` (`0.99 MB`, `0001`–`0011`) — **ACTIVE**.

## 3. Untracked Workspace Files (Preserved Until Wave 4 Cleanup Review)
- Historical progress logs (`16` files): `HOTFIX_PROGRESS.md`, `V4_PROGRESS.md`, `V41_PROGRESS.md`, `V411_PROGRESS.md`, `V420_PROGRESS.md`, `V421_PROGRESS.md`, `V430_PROGRESS.md`, `V431_RELEASE_PROGRESS.md`, `V432_PROGRESS.md`, `V433_PROGRESS.md`, `V434_PROGRESS.md`, `V4341_PROGRESS.md`, `V440_PROGRESS.md`, `V440_CODEX_PROGRESS.md`, `V440_CODEX_HANDOVER.md`, `V4401_CODEX_PROGRESS.md`.
- Diagnostic folders: `docs/diagnostics/`, `scripts/diagnostics/`.
- Untracked seasonal icons: `public/icons/christmas-apple-touch-icon.png`, `christmas-icon-192.png`, `christmas-icon-512.png`, `christmas-icon-maskable-512.png`.

## 4. Unused Dependencies & Dead Code Candidates (Tracked under `V5-049` for Wave 4)
- `clsx`, `tailwind-merge`, `src/utils/cn.ts`, `SessionOverviewCard.tsx`, `useScrollCompact`, duplicate `/api/health` route definitions, temporary `dist/` build outputs (gitignored).
