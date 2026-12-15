<div align="center">

<p align="right">
  <strong>English</strong> · <a href="./README.uk.md">Українська</a>
</p>

<a href="https://uni-schedule-opal.vercel.app">
  <img src="./docs/assets/github/hero-banner.png" alt="Uni Schedule v5.0.0 — Designed & Engineered by K96 Labs" width="100%" />
</a>

<br />

<h3>Offline-first university companion for schedules, exams, and student life.</h3>
<p>
  <em>Designed &amp; Engineered by K96 Labs</em>
</p>

<p>
  <a href="https://uni-schedule-opal.vercel.app"><strong>Launch App</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/Kokos96/uni-schedule/releases/tag/v5.0.0"><strong>Release v5.0.0</strong></a>
  &nbsp;·&nbsp;
  <a href="./docs/v5/DOCUMENTATION_INDEX.md"><strong>Documentation</strong></a>
  &nbsp;·&nbsp;
  <a href="./CHANGELOG.md"><strong>Changelog</strong></a>
  &nbsp;·&nbsp;
  <a href="./SECURITY.md"><strong>Security</strong></a>
</p>

<p>
  <img src="https://img.shields.io/badge/release-v5.0.0-d99b43?style=flat-square" alt="Release v5.0.0" />
  <img src="https://img.shields.io/badge/tests-406%2F406%20passing-4a8c6f?style=flat-square" alt="406/406 tests passing" />
  <img src="https://img.shields.io/badge/service%20worker-SW43-2b3444?style=flat-square" alt="Service Worker SW43" />
  <img src="https://img.shields.io/badge/license-Proprietary-1f2633?style=flat-square" alt="Proprietary License" />
</p>

</div>

> **Affiliation Notice:** Uni Schedule is an independent, non-commercial student project and is **not** an official product of Ivan Franko National University of Lviv (LNU). Official university portals (`lnu.edu.ua`, `dekanat.lnu.edu.ua`) remain the primary source of record for timetables and exam schedules.

---

## Product Showcase

<p align="center">
  <img src="./docs/assets/github/product-showcase.png" alt="Uni Schedule v5.0.0 Desktop and iOS PWA Interface" width="100%" />
</p>

<details>
<summary><strong>Explore Mobile &amp; Desktop Views</strong></summary>

<br />

<p align="center">
  <img src="./docs/assets/github/mobile-presentation.png" alt="Uni Schedule Mobile PWA — Schedule, Deadlines, Settings & K96 Labs" width="100%" />
</p>

<p align="center">
  <img src="./docs/assets/github/desktop-presentation.png" alt="Uni Schedule Desktop Workspace" width="100%" />
</p>

</details>

---

## Product Overview

University timetables are rarely simple static grids. Students navigate alternating week parities, subgroup splits, department tracks, elective courses, parallel language groups, mid-semester room changes, and winter exam sessions — often on unstable mobile connections or offline inside lecture halls.

**Uni Schedule** transforms fragmented academic data into a fast, calm, offline-first Progressive Web App built for daily student workflows:

- **Adaptive Daily & Weekly Schedule:** Real-time active class status, week parity awareness, exact-date schedule overrides, subgroup/department/elective/parallel-group filtering, and full-semester history backfill.
- **Academic Calendar & Exam Session:** Integrated exams, credits, retakes, and holidays with strict cross-faculty isolation and `2026 → 2027` academic-year rollover protection.
- **Student Productivity:** Per-lesson private notes, deadline tracking with priority and completion states, and attendance tracking with goal analytics.
- **Local-First & Multi-Device Sync:** Notes and deadlines stay strictly local in the browser; attendance and session completions synchronize across up to 10 linked devices via pseudonymized tokens.
- **Portable Backup v3 & Data Control:** Full JSON export/import (`Merge` / `Replace` with transactional rollback via `RecoverySafeMode`), plus separate device-local clearing and confirmed account-wide deletion.
- **Mobile-First PWA UX:** Direct-manipulation bottom sheets on iOS Safari/PWA, Web Push class reminders, adaptive dark/light/seasonal themes, and fast offline launch from the cached shell.

---

## Engineering Highlights

| Pillar | Implementation in `v5.0.0` |
| --- | --- |
| **Offline-First PWA (`SW43`)** | Content-hashed Service Worker (`v43-<sha256>`) verifying `SHA-256` integrity of all 40 precached assets, preserving active tab lazy chunks via cache leases, and gating updates behind explicit user confirmation. |
| **Serverless Edge Backend** | Cloudflare Workers TypeScript API with **zero third-party runtime npm dependencies**, backed by Cloudflare D1 (SQLite 3, 13 additive migrations `0001`–`0013`). |
| **Academic Data Isolation** | Server- and client-side cross-faculty scope enforcement (`academicScope`), versioned scoped client cache (`v2`), legacy cache quarantine, and offline Word97 `.doc` ingestion (`+423` confirmed events). |
| **Secure Sync & Data Hygiene** | Fail-closed `TOKEN_PEPPER` (`SHA-256` token hashing), strict `WHERE user_id = ?` SQL isolation, atomic 10-device cap with explicit replacement, and monotonic LWW tombstones preventing stale offline resurrection. |
| **Backup v3 & Recovery** | Schema-validated JSON export/import (`v1`/`v2`/`v3` compatible) with write-ahead recovery journaling and pre-mount `RecoverySafeMode` on storage quota failure. |
| **Free Tier Engineering (`$0/mo`)** | Hybrid rate limiting (bounded in-isolate `GET` limits + global D1 write/admin limits), bounded public GET cache, `MAX_PUSH_SUBREQUESTS_PER_TICK=40`, and durable `*/5` Cron delivery queue (`0013`). |
| **Controlled Release & Rollback** | Service Worker update/rollback lifecycle physically verified on iPhone staging (`SW39 → SW40 → SW41 → SW42`) and verified in production (`SW43`) via automated suite, Remote CI, and live smoke checks. Emergency rollback uses a forward-compatible rollback artifact with a fresh SW revision (`SW44+`) — never raw historical `SW39` — alongside D1 SQL backups and Time Travel bookmarks. |

---

## Architecture

<p align="center">
  <img src="./docs/assets/github/architecture.svg" alt="Uni Schedule v5.0.0 System Architecture" width="100%" />
</p>

<details>
<summary><strong>Interactive Mermaid Diagram</strong></summary>

```mermaid
flowchart LR
  subgraph Client["Client (Browser / iOS & Android PWA)"]
    UI["React 18 + TS SPA"]
    SW["Service Worker SW43\n(SHA-256 Precache + Tab Leases)"]
    LS["localStorage & Backup v3\n(Notes, Deadlines, Scoped Cache v2)"]
    UI <--> SW
    UI <--> LS
  end

  subgraph Hosting["Static Edge (Vercel Hobby)"]
    CDN["Static SPA + Strict CSP\n(SHA-256 scripts, HSTS, DENY)"]
  end

  subgraph EdgeAPI["Serverless API (Cloudflare Workers)"]
    API["uni-schedule-api\n(Zero 3P Runtime Deps)"]
    CACHE["In-Isolate Public Cache\n+ Hybrid Rate Limiter"]
    CRON["Cron Trigger (*/5 * * * *)\n40 Subrequest Cap"]
    API <--> CACHE
  end

  subgraph Data["Persistence & External"]
    D1[("Cloudflare D1\nSQLite 3 · 13 Migrations")]
    LNU["LNU Timetable Portal\n& Offline .doc Importer"]
    PUSH["Web Push Providers\n(APNs · FCM · Autopush)"]
  end

  SW -->|"HTTPS"| CDN
  UI <-->|"REST JSON (Bearer Token)"| API
  API <--> D1
  API --> LNU
  CRON <--> D1
  CRON -->|"VAPID"| PUSH
```

</details>

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React `18.3`, TypeScript `5.9`, Vite `8.4` (Rolldown), Tailwind CSS `3.4`, Framer Motion `11`, Phosphor Icons |
| **PWA & Offline** | Custom Service Worker (`SW43`), Cache Storage API, Web App Manifest, Web Push API (VAPID) |
| **Backend API** | Cloudflare Workers (TypeScript, zero runtime npm dependencies), Wrangler `4` |
| **Database** | Cloudflare D1 (SQLite 3, migrations `0001`–`0013`, Time Travel recovery) |
| **Hosting & CI** | Vercel Hobby (static edge + CSP/HSTS), GitHub Actions (Node `22.23.5` quality gates) |
| **Testing** | Node native `node:test` + `tsx`, Real SQLite 3 D1 harness, static security & quality gate |

---

## Quality & Performance (`v5.0.0`)

All metrics below are verified on the `v5.0.0` release (`7f3434b8`, `2026-12-15`):

| Metric | Verified Value | Evidence Source |
| --- | --- | --- |
| **Automated Test Suite** | **`406 / 406` PASS** (`311` frontend + `95` backend/SQLite) | [GitHub Actions CI #49539972549](https://github.com/Kokos96/uni-schedule/actions/runs/49539972549) |
| **Audit Remediation** | **`63 / 64` verified** + **`1` accepted risk** (`V5-005`) | [`docs/v5/defect-registry.json`](./docs/v5/defect-registry.json) |
| **Production D1 Migrations** | **`13`** additive migrations (`0001`–`0013`), `8.50 MB` DB | [`workers/api/migrations/`](./workers/api/migrations) |
| **Academic Events Coverage** | **`3,657`** total events (**`+423`** validated U59 import) | [`docs/v5/ACADEMIC_COVERAGE_MATRIX.md`](./docs/v5/ACADEMIC_COVERAGE_MATRIX.md) |
| **Frontend Entry Bundle** | **`108.49 kB` gzip** (`394.33 kB` raw, Vite 8 build) | [`docs/v5/BUNDLE_ANALYSIS.md`](./docs/v5/BUNDLE_ANALYSIS.md) |
| **Static Quality Gate** | **`155` files scanned, `0` violations** | [`scripts/static-quality-gate.mjs`](./scripts/static-quality-gate.mjs) |
| **Dependency Advisories** | **`0` production vulnerabilities** (`npm audit --omit=dev`) | Root & `workers/api` lockfiles |
| **Infrastructure Cost** | **`$0 / month`** at release (Cloudflare Free + Vercel Hobby) | [`docs/v5/FREE_TIER_CAPACITY_REPORT.md`](./docs/v5/FREE_TIER_CAPACITY_REPORT.md) |

> **Capacity Note:** Free Tier capacity estimates documented in [`FREE_TIER_CAPACITY_REPORT.md`](./docs/v5/FREE_TIER_CAPACITY_REPORT.md) represent an analytical engineering model with safety reserve, not a guaranteed SLA from third-party infrastructure providers. Residual warm-start frontend performance risk (`V5-005`) is explicitly tracked as `ACCEPTED_RISK`.

---

## Installation & Usage (PWA)

Open **[https://uni-schedule-opal.vercel.app](https://uni-schedule-opal.vercel.app)** directly in your browser, or install it as a standalone app:

- **iOS (Safari):** Tap **Share** (`↑`) → **Add to Home Screen** → launch from the Home Screen icon for full-screen standalone mode and Web Push support.
- **Android (Chrome):** Open the browser menu (`⋮`) → **Install app** (or tap the install banner).
- **Desktop (Chrome / Edge):** Click the **Install** icon in the address bar → **Install Uni Schedule**.

---

## Development

Requires **Node.js `22.x`** (pinned in [`.nvmrc`](./.nvmrc) to `22.23.5`):

```bash
# 1. Install reproducible dependencies
npm ci
npm --prefix workers/api ci

# 2. Configure local API endpoint (optional — defaults to offline/builtin mode if omitted)
# Create .env.local with:
# VITE_API_BASE_URL=http://127.0.0.1:8787

# 3. Run full local verification suite (typechecks, static gate, 406 tests, production build)
npm run check:all

# 4. Start local frontend or Worker dev server
npm run dev
npm --prefix workers/api run dev
```

Never commit `.env*`, VAPID private keys, `TOKEN_PEPPER`, or production D1 dumps.

---

## Documentation

| Technical Documentation | Governance & Legal |
| --- | --- |
| [Documentation Index](./docs/v5/DOCUMENTATION_INDEX.md) | [License (Proprietary)](./LICENSE) |
| [Final Production Release Plan](./docs/v5/FINAL_PRODUCTION_RELEASE_PLAN.md) | [Copyright & K96 Labs Authorship](./COPYRIGHT.md) |
| [Free Tier Capacity Report](./docs/v5/FREE_TIER_CAPACITY_REPORT.md) | [Privacy Policy (Ukrainian)](./PRIVACY.md) |
| [Independent Security Report](./docs/v5/INDEPENDENT_SECURITY_REPORT.md) | [Terms of Use (Ukrainian)](./TERMS.md) |
| [Known Issues & Limitations](./docs/KNOWN_ISSUES.md) | [Third-Party Notices](./THIRD_PARTY_NOTICES.md) |
| [Testing Guide](./docs/TESTING.md) | [Contributing](./CONTRIBUTING.md) · [Security Policy](./SECURITY.md) · [Support](./SUPPORT.md) |

---

## Project History

| Version | Date | Milestone |
| --- | --- | --- |
| **`v5.0.0`** | `2026-12-15` | Final Architecture & Quality Release — security hardening, Free Tier optimization, Backup v3, split Clear All, 10-device management, `+423` academic events, `SW43`, K96 Labs legal & documentation suite. |
| **`v4.4.2`** | `2026-12-07` | Final Winter Polish — native direct-manipulation bottom-sheet gestures and adaptive winter splash (`SW39`). |
| **`v4.4.1`** | `2026-12-05` | Schedule stability improvements and winter theme refinement (`SW36`). |
| **`v4.4.0` / `4.4.0.1`** | `2026-12-03` | Christmas Signature Edition — seasonal theme engine and stabilization hotfix. |
| **`v4.3.x`** | `2026-11-29` | Academic Calendar & Winter Session (`0011`), release communication catalog (`0010`), electives & parallel groups. |
| **`v3.0.0`** | `2026-11-19` | Serverless Cloudflare Workers + D1 backend, multi-device sync, attendance sync, and Web Push foundation. |

---

<div align="center">

<br />

<img src="./docs/assets/github/k96-labs-wordmark.svg" alt="K96 Labs" width="240" />

<br /><br />

**Designed &amp; Engineered by K96 Labs**
© 2026 K96 Labs. All rights reserved.

<sub>K96 Labs is a personal author brand of an independent developer (Костянтин Чорний / Kokos96) and is not a registered legal entity.</sub>

</div>
