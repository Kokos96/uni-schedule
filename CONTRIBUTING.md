# Contributing to Uni Schedule

**Designed & Engineered by K96 Labs**
`Copyright © 2026 Костянтин Чорний (K96 Labs). All rights reserved.`

> **Proprietary License & Access Policy:** Uni Schedule is a proprietary, non-commercial software product governed by [`LICENSE`](./LICENSE) (`All Rights Reserved`). This repository is **not** an open-source community project. Public visibility (when enabled) allows code inspection, bug reporting, and authorized collaboration, but grants no right to redistribute, sublicense, or build derivative works without explicit written permission from the copyright holder.

---

## 1. Repository Access & Governance

- **Owner & Maintainer:** Костянтин Чорний (`Kokos96` / `K96 Labs` — personal author brand, not a registered legal entity).
- **Direct pushes to `main`:** Prohibited for routine development; all changes go through dedicated branches and Pull Requests reviewed by the owner.
- **External contributions:** Bug reports, academic timetable discrepancy reports, and focused suggestions via [GitHub Issues](https://github.com/Kokos96/uni-schedule/issues) are welcome. Submitting an Issue or Pull Request does not transfer ownership or grant open-source reuse rights.

---

## 2. Branch & Commit Conventions

### Branch Naming
- `feat/<short-topic>` — approved product features
- `fix/<short-topic>` — bug fixes
- `docs/<short-topic>` — documentation, README, governance, and presentation assets
- `hotfix/<version-topic>` — urgent production fixes (isolated from release branches)
- `v5/<stage-name>` — structured release engineering packages

### Commit Messages
Follow concise Conventional Commits (`<type>(<scope>): <imperative summary>`):
- `feat(sync): ...`
- `fix(api): ...`
- `docs(readme): ...`
- `test(d1): ...`
- `chore(ci): ...`

Never rewrite published Git history (`git push --force` is forbidden).

---

## 3. Development & Testing Requirements

- **Node.js:** Pinned to **`22.23.5`** via [`.nvmrc`](./.nvmrc) (`>=22.13.0 <23.0.0`).
- **Required local gate before opening or updating any Pull Request:**

```bash
npm ci
npm --prefix workers/api ci
npm run check:all
git diff --check
```

Every runtime change must pass:
1. `npm run typecheck` (frontend TypeScript)
2. `npm run typecheck:api` (Cloudflare Worker TypeScript)
3. `npm run typecheck:tests` (tests, scripts, and D1 test types)
4. `npm run lint:static` (static security and quality gate — `0` violations)
5. `npm run test:unit` (frontend unit tests)
6. `npm run test:api` (backend & Real SQLite 3 D1 tests)
7. `npm run build` (Vite production build + `SHA-256` Service Worker precache manifest)
8. `npm audit --omit=dev` (root & `workers/api`) — zero unaddressed production vulnerabilities

---

## 4. Security, Privacy & Database Standards

- **Zero secrets in Git:** Never commit `.env*`, VAPID keys, `TOKEN_PEPPER`, `RELEASE_ADMIN_TOKEN`, or production D1 SQL dumps.
- **User isolation:** Every user-scoped D1 query must enforce `WHERE user_id = ?` and authenticate via fail-closed `TOKEN_PEPPER`.
- **Additive D1 migrations:** Schema changes must be strictly additive (`0001`–`0013`+) and backward-compatible with the currently deployed Worker.
- **Third-party notices:** Never alter or strip license notices in [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md).
- **Security vulnerabilities:** Follow private reporting rules in [`SECURITY.md`](./SECURITY.md) — never disclose exploits in public Issues.

---

## 5. Production Protection Policy

No contributor or automated tool may perform any of the following without explicit owner authorization:
- Deploy to production (`vercel --prod`, `wrangler deploy` against `uni-schedule-api`).
- Execute remote migrations, writes, or backfills on production D1 (`uni-schedule-db`).
- Merge to `main`, create stable Git tags, or publish GitHub Releases.
- Modify DNS, billing, or Free Tier plan limits (`$0/month` target).
- Delete historical checkpoints, rollback baselines (`a07777d`), or contingency hotfix branches.

---

## 6. Rules for AI Coding Agents

AI coding agents assisting the owner must strictly adhere to:
1. **Evidence over claims:** Never mark tests, builds, migrations, or physical device QA as passed without actual execution evidence tied to an exact commit SHA.
2. **Scope discipline:** Do not initiate unrequested refactors, dependency upgrades, or visual redesigns.
3. **Production freeze by default:** Treat production, `main`, production D1, and sibling repositories as read-only unless explicitly authorized for a specific step.
4. **No secret leakage:** Never echo tokens, secrets, or personal student data into logs, commits, or reports.
5. **Owner Gates:** Stop at every Go/No-Go gate before irreversible or user-facing actions.

---

## 7. Definition of Done

A Pull Request is ready for owner review only when:
- Scope is tightly focused and documented in the PR template.
- All automated checks (`npm run check:all` + GitHub Actions CI) pass on the exact PR head SHA.
- Security, D1 migration, PWA/Service Worker, and rollback impacts are explicitly addressed.
- Documentation (`README.md`, `README.uk.md`, `CHANGELOG.md`, `docs/v5/`) is updated where applicable.
