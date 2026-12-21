# AGENTS.md — Uni Schedule (K96 Labs)

Concise operational guide for AI agents (Codex & Antigravity) working on `Kokos96/uni-schedule`.

## 1. Repository & Stack
- **Frontend:** React + TypeScript + Vite PWA (`src/`, `public/`, `scripts/`) → deployed on **Vercel Hobby**.
- **Backend:** Cloudflare Worker + D1 SQLite (`workers/api/`, `workers/api/migrations/`) → deployed on **Cloudflare Workers Free**.
- **Target Infrastructure Cost:** `$0/month` hard cap. Never suggest or enable paid plans without explicit Owner approval.
- **Brand:** `Designed & Engineered by K96 Labs` · `© 2026 K96 Labs. All rights reserved.`

## 2. Hard Safety Rules
- **Production is FROZEN by default:** Never deploy to production, never push/merge to `main`, never run remote production D1 migrations, never change production Vercel/Cloudflare settings, never publish Git tags or GitHub Releases, and never trigger real-user push notifications without explicit Owner authorization.
- **No `STRUM` mutations:** Never touch any `STRUM` resources or repos.
- **Never fabricate evidence:** Never claim physical iPhone/Android QA passed without real device evidence; never equate local Node.js CPU time with Cloudflare Worker CPU time; never equate Worker-only rollback with full frontend+backend rollback.
- **Never commit secrets or private audit dumps:** Keep private audit logs, backups, and credentials outside the repo (under `/home/kostia/omega-151226/`).

## 3. Environment & Fast Verification Commands
Use Node 22+ in WSL (`export PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH"`):
```bash
# Quick state snapshot (if K96 Harness is installed)
bash /home/kostia/omega-151226/K96_HARNESS/k96_state_snapshot.sh

# Targeted / full checks
npm run lint:static
npm run test:run
npm run build
npm --prefix workers/api run test
npm --prefix workers/api run typecheck
```
- Prefer targeted tests during iteration; run the full suite once before finalizing a checkpoint.
- Check `git diff --check main...HEAD` before committing.

## 4. Architecture & Free Tier Invariants
- **Service Worker (`public/sw.js`):** Always use a strictly monotonic SW revision (`vN-<hash>`) when runtime assets change. Never roll back directly to an older SW revision number without a compatibility shim/higher revision.
- **D1 Free Tier (`50` queries/invocation):** Keep `MAX_PUSH_SUBREQUESTS_PER_TICK = 6` on Free Tier (`SQL(K) ≈ 15 + 3K`; `budget=6` uses `33–45` SQL statements depending on group count).
- **VAPID / Web Push (`workers/api/src/utils/webPush.ts`):** `pendingSignatures` is `WeakMap<VapidConfig, ...>` scoped per invocation; every push message must use independent ECDH/salt encryption (RFC 8292).
- **Offline Recovery (`index.html` + `vercel.json`):** Static `<template>` + `.cloneNode(true)` only; keep inline script CSP SHA-256 hash in `vercel.json` strictly synchronized if the inline script changes.
- **Vercel Ignored Build Step (`scripts/vercel-ignore-build.mjs`):** Docs-only commits on `main` skip Vercel builds; development branches must never trigger production deployments.

## 5. Session & Handover Protocol
- Read the latest checkpoint (`/home/kostia/omega-151226/MASTER_RESUME_CHECKPOINT.md`) first instead of re-reading the entire repo.
- Keep reports concise, evidence-backed, and link exact commit SHAs, file paths, and raw logs.
- Always stop at the Owner Gate before any production mutation.
