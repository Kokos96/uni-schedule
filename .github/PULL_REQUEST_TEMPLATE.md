## Summary

<!-- Concise description of what this PR changes and why. -->

## Scope

- [ ] Frontend (`src/`)
- [ ] Backend API (`workers/api/`)
- [ ] Database Migrations (`workers/api/migrations/`)
- [ ] PWA / Service Worker (`public/sw.js`, `scripts/packageWorker.ts`)
- [ ] Documentation / Presentation / Governance

## Testing Evidence

<!-- Paste exact commands, commit SHA, and verified pass counts. -->

- [ ] `npm run check:all` PASS (typechecks, static gate, frontend & backend tests, build)
- [ ] `git diff --check` CLEAN
- [ ] `npm audit --omit=dev` (root & `workers/api`) — `0` unaddressed advisories

## Screenshots / Visual Verification (if UI or presentation changed)

<!-- Attach real screenshots or links to updated assets. -->

## Risk & Impact Assessment

- **Security impact:** <!-- Auth, CSP, rate limiting, user_id isolation, or None -->
- **Database impact:** <!-- Additive migration / backfill / query plan, or None -->
- **PWA / Service Worker compatibility:** <!-- Cache revision, offline survival, multi-tab leases, or None -->
- **Rollback considerations:** <!-- How to revert safely without losing user data -->

## Acceptance Checklist

- [ ] No secrets, tokens, or personal student data added to Git
- [ ] Proprietary license (`LICENSE`) and third-party notices (`THIRD_PARTY_NOTICES.md`) respected
- [ ] Production (`main`, `uni-schedule-api`, `uni-schedule-db`) untouched prior to owner merge/release authorization
- [ ] Documentation updated (`README.md`, `README.uk.md`, `CHANGELOG.md`, `docs/v5/`) where applicable
