<p align="right">
  <strong>English</strong> · <a href="./README.uk.md">Українська</a>
</p>

<p align="center">
  <a href="https://uni-schedule-opal.vercel.app">
    <img src="./docs/assets/github/hero-banner.png" alt="Uni Schedule — Offline-first university companion" width="100%" />
  </a>
</p>

<p align="center">
  <a href="https://uni-schedule-opal.vercel.app"><strong>Live App</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/Kokos96/uni-schedule/releases/tag/v5.0.0"><strong>Release v5.0.0</strong></a>
  &nbsp;·&nbsp;
  <a href="./docs/v5/DOCUMENTATION_INDEX.md"><strong>Documentation</strong></a>
  &nbsp;·&nbsp;
  <a href="./CHANGELOG.md"><strong>Changelog</strong></a>
  &nbsp;·&nbsp;
  <a href="./SECURITY.md"><strong>Security</strong></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/release-v5.0.0-d99b43?style=flat-square" alt="Release v5.0.0" />
  <img src="https://img.shields.io/badge/tests-406%2F406%20passing-4a8c6f?style=flat-square" alt="406/406 tests passing" />
  <img src="https://img.shields.io/badge/service%20worker-SW43-2b3444?style=flat-square" alt="Service Worker SW43" />
  <img src="https://img.shields.io/badge/license-Proprietary-1f2633?style=flat-square" alt="Proprietary License" />
</p>

**Uni Schedule** is an offline-first Progressive Web App for university timetables, exam sessions, attendance tracking, lesson notes, and deadlines. Built for daily student workflows where week parities, subgroup splits, department tracks, electives, and unstable campus connections make static timetable tables unreliable.

> **Affiliation Notice:** Uni Schedule is an independent, non-commercial student project and is **not** an official product of Ivan Franko National University of Lviv (LNU). Official university portals (`lnu.edu.ua`, `dekanat.lnu.edu.ua`) remain the primary source of record.

---

## Contents

1. [Visual Product Tour](#1-visual-product-tour)
2. [Architecture](#2-architecture)
3. [Technology Stack](#3-technology-stack)
4. [Quality, Security & Verified Metrics](#4-quality-security--verified-metrics)
5. [Installation & Local Development](#5-installation--local-development)
6. [Project History](#6-project-history)
7. [Documentation & Legal](#7-documentation--legal)

---

## 1. Visual Product Tour

All screenshots below are unframed captures of the real **Uni Schedule `v5.0.0`** interface using synthetic demonstration data (no personal user data). Mobile views are captured in Chromium mobile emulation (`440×956 @ 3x DPR`); desktop views are captured at `1920×1080`.

### 1.1. Daily & Weekly Schedule — Dark, Light & Seasonal Themes

The core timetable supports alternating week parity, exact-date overrides, subgroup/department/elective/parallel-group filtering, quick attendance marking, and per-lesson notes. Students can switch between **Classic Dark**, **Classic Light**, and the optional **Winter Edition** theme:

| Daily Schedule (Classic Dark) | Weekly Grid (Classic Dark) | Daily Schedule (Classic Light) |
| --- | --- | --- |
| ![Daily Schedule Dark](./docs/assets/github/screens/01-mobile-day-dark.png) | ![Weekly Schedule Dark](./docs/assets/github/screens/02-mobile-week-dark.png) | ![Daily Schedule Light](./docs/assets/github/screens/03-mobile-day-light.png) |

### 1.2. Winter Theme, Academic Session & Deadlines

The optional **Winter Edition** adapts colors and festive accents without altering timetable readability. The **Academic Calendar** tracks verified exams, credits, retakes, and holidays with cross-faculty isolation, while **Deadlines** keeps personal tasks and priorities locally on the device:

| Winter Edition Theme | Academic Calendar & Winter Session | Deadlines & Priorities |
| --- | --- | --- |
| ![Winter Theme](./docs/assets/github/screens/04-mobile-day-winter.png) | ![Academic Calendar Session](./docs/assets/github/screens/05-mobile-session.png) | ![Deadlines View](./docs/assets/github/screens/06-mobile-deadlines.png) |

### 1.3. Attendance Analytics & Directory

**Attendance** calculates monthly and semester attendance rates with a configurable goal calculator (`50%–100%`). **Directory** indexes teachers, classrooms, and faculty session calendars for quick offline lookup:

| Attendance & Goal Calculator | Directory (Teachers & Rooms) |
| --- | --- |
| ![Attendance Analytics](./docs/assets/github/screens/07-mobile-stats.png) | ![Directory View](./docs/assets/github/screens/08-mobile-directory.png) |

### 1.4. Settings, Backup v3 & Device Management

**Settings** centralizes profile configuration, appearance, notifications, **Backup JSON v3** (`Merge` / `Replace` + `RecoverySafeMode`), split local vs. account-wide data clearing, linked device management (up to 10 devices), and in-app legal notices:

| Settings & Profile | Backup v3, Clear All & Legal |
| --- | --- |
| ![Settings View](./docs/assets/github/screens/09-mobile-settings.png) | ![Backup and Clear All](./docs/assets/github/screens/10-mobile-backup-devices.png) |

### 1.5. Desktop Workspace (`1920×1080`)

On wider screens, Uni Schedule expands into a full-width weekly grid with persistent sidebar navigation, live status summary, and instant light/dark theme switching:

**Classic Dark (`1920×1080`)**

![Desktop Weekly Schedule Dark](./docs/assets/github/screens/11-desktop-week-dark.png)

**Classic Light (`1920×1080`)**

![Desktop Weekly Schedule Light](./docs/assets/github/screens/12-desktop-week-light.png)

---

## 2. Architecture

Uni Schedule pairs a static offline-first PWA on **Vercel** with a zero-dependency **Cloudflare Workers** API and **Cloudflare D1** (SQLite 3). Notes and deadlines remain local-only in `localStorage`; pseudonymized profile settings, attendance, session completions, and Web Push subscriptions synchronize across devices.

![Uni Schedule System Architecture](./docs/assets/github/architecture.svg)

<details>
<summary><strong>Interactive Mermaid Architecture Diagram</strong></summary>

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

## 3. Technology Stack

<p>
  <img src="https://img.shields.io/badge/React-18.3-20232a?style=flat-square&logo=react&logoColor=61dafb" alt="React 18.3" />
  <img src="https://img.shields.io/badge/TypeScript-5.9-1f2a3c?style=flat-square&logo=typescript&logoColor=3178c6" alt="TypeScript 5.9" />
  <img src="https://img.shields.io/badge/Vite-8.4-1f2433?style=flat-square&logo=vite&logoColor=bd34fe" alt="Vite 8.4" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-3.4-16222c?style=flat-square&logo=tailwindcss&logoColor=38bdf8" alt="Tailwind CSS 3.4" />
  <img src="https://img.shields.io/badge/Framer_Motion-11-1d1e26?style=flat-square&logo=framer&logoColor=ffffff" alt="Framer Motion 11" />
  <img src="https://img.shields.io/badge/Cloudflare_Workers-Edge_API-241d17?style=flat-square&logo=cloudflareworkers&logoColor=f38020" alt="Cloudflare Workers" />
  <img src="https://img.shields.io/badge/Cloudflare_D1-SQLite_3-1d242e?style=flat-square&logo=sqlite&logoColor=4ea9e8" alt="Cloudflare D1 SQLite 3" />
  <img src="https://img.shields.io/badge/Vercel-Hobby_Edge-111111?style=flat-square&logo=vercel&logoColor=ffffff" alt="Vercel" />
  <img src="https://img.shields.io/badge/Node.js-22.23.5-1b261e?style=flat-square&logo=nodedotjs&logoColor=5fa04e" alt="Node.js 22.23.5" />
  <img src="https://img.shields.io/badge/GitHub_Actions-CI-1b2029?style=flat-square&logo=githubactions&logoColor=2088ff" alt="GitHub Actions" />
</p>

- **Frontend:** React 18, TypeScript 5.9, Vite 8 (Rolldown), Tailwind CSS, Framer Motion, Phosphor Icons, custom Service Worker (`SW43`) with `SHA-256` precache verification and live-tab asset leases.
- **Backend & Storage:** Cloudflare Workers (zero third-party runtime npm dependencies), Cloudflare D1 (SQLite 3, 13 additive migrations `0001`–`0013`, Time Travel recovery), VAPID Web Push.
- **Verification:** Native `node:test` + `tsx`, Real SQLite 3 D1 harness, static security/quality gate (`155` files), and GitHub Actions CI.

---

## 4. Quality, Security & Verified Metrics

Verified on release **`v5.0.0`** (`7f3434b8`, `2026-12-15`):

| Metric | Verified Value | Reference |
| --- | --- | --- |
| **Automated Tests** | **`406 / 406` PASS** (`311` frontend + `95` backend/SQLite) | [CI Run #49539972549](https://github.com/Kokos96/uni-schedule/actions/runs/49539972549) |
| **Audit Findings** | **`63 / 64` verified** + **`1` accepted risk** (`V5-005`) | [`docs/v5/defect-registry.json`](./docs/v5/defect-registry.json) |
| **D1 Migrations** | **`13`** additive migrations (`0001`–`0013`), `8.50 MB` DB | [`workers/api/migrations/`](./workers/api/migrations) |
| **Academic Events** | **`3,657`** total (**`+423`** validated U59 import) | [`docs/v5/ACADEMIC_COVERAGE_MATRIX.md`](./docs/v5/ACADEMIC_COVERAGE_MATRIX.md) |
| **Entry JS Bundle** | **`108.49 kB` gzip** (`394.33 kB` raw) | [`docs/v5/BUNDLE_ANALYSIS.md`](./docs/v5/BUNDLE_ANALYSIS.md) |
| **Production Advisories** | **`0`** (`npm audit --omit=dev`, root & `workers/api`) | Lockfile audit |
| **Infrastructure Cost** | **`$0 / month`** at release (Cloudflare Free + Vercel Hobby) | [`docs/v5/FREE_TIER_CAPACITY_REPORT.md`](./docs/v5/FREE_TIER_CAPACITY_REPORT.md) |

- **Security controls:** Strict `Content-Security-Policy` with `SHA-256` script hashes (`0` `'unsafe-inline'`), HSTS preload, `X-Frame-Options: DENY`, fail-closed `TOKEN_PEPPER`, `WHERE user_id = ?` SQL isolation, atomic 10-device cap, and monotonic LWW tombstones for account-wide clearing.
- **Release & rollback hygiene:** Service Worker upgrade/rollback lifecycle was physically verified on iPhone staging (`SW39 → SW40 → SW41 → SW42`); production `SW43` was verified via automated tests, Remote CI, and live HTTP/API/SW smoke checks. Emergency rollback uses a compatible rollback artifact with a fresh SW revision (`SW44+`) — never raw historical `SW39`.
- **Capacity & residual risk note:** Free Tier capacity numbers are an analytical model rather than a provider SLA. Warm-start frontend performance regression (`V5-005`) is explicitly tracked as `ACCEPTED_RISK`.

---

## 5. Installation & Local Development

### Install as a PWA
Open **[https://uni-schedule-opal.vercel.app](https://uni-schedule-opal.vercel.app)**:
- **iOS (Safari):** Tap **Share** (`↑`) → **Add to Home Screen**.
- **Android (Chrome):** Menu (`⋮`) → **Install app**.
- **Desktop (Chrome / Edge):** Click the **Install** icon in the address bar.

### Local Setup
Requires **Node.js `22.23.5`** (see [`.nvmrc`](./.nvmrc)):

```bash
npm ci
npm --prefix workers/api ci

# Full verification (typechecks, static gate, 406 tests, production build)
npm run check:all

# Local dev servers
npm run dev
npm --prefix workers/api run dev
```

---

## 6. Project History

- **`2026-12-15` · `v5.0.0` (Final Architecture & Quality Release):** Security hardening (CSP SHA-256, fail-closed `TOKEN_PEPPER`), Free Tier optimization (`$0/mo`), migrations `0012`/`0013`, `+423` academic events, Backup v3 + `RecoverySafeMode`, split local/account Clear All, 10-device management, `SW43`, legal & documentation suite.
- **`2026-12-07` · `v4.4.2` (Final Winter Polish):** Native direct-manipulation bottom-sheet swipe gestures and adaptive winter splash (`SW39`).
- **`2026-12-05` · `v4.4.1`:** Schedule stability fixes and winter theme refinements (`SW36`).
- **`2026-12-03` · `v4.4.0` / `v4.4.0.1`:** Christmas Signature Edition seasonal theme engine and stabilization hotfix.
- **`2026-11-29` · `v4.3.x`:** Academic Calendar & Winter Session (`0011`), release communication catalog (`0010`), electives & parallel groups.
- **`2026-11-25` · `v4.0.0` (`16a1199`):** Native mobile experience, live university timetable integration, and academic profiles.
- **`2026-11-19` · `v3.0.0` (`61f4cac`):** Cloudflare Workers + D1 serverless backend, multi-device attendance sync, and Web Push foundation.
- **`2026-11-13` · `v2.0.0` (Graphite Glass Redesign, `81943de`):** Graphite Glass design system, responsive desktop `WeekGrid` + `SidebarNav`, deadlines, directory, stats charts, offline PWA Service Worker, backup portability, and initial domain test suite.
- **`2026-09-03` · `v1` (Initial Foundation, `92639bd`):** First React + TypeScript student schedule app with department and elective filtering, date picker, campus room addresses, and monthly attendance statistics.

---

## 7. Documentation & Legal

| Technical Documentation | Governance & Legal |
| --- | --- |
| [Documentation Index](./docs/v5/DOCUMENTATION_INDEX.md) | [License (Proprietary)](./LICENSE) |
| [Final Production Release Plan](./docs/v5/FINAL_PRODUCTION_RELEASE_PLAN.md) | [Copyright & Authorship](./COPYRIGHT.md) |
| [Free Tier Capacity Report](./docs/v5/FREE_TIER_CAPACITY_REPORT.md) | [Privacy Policy (Ukrainian)](./PRIVACY.md) |
| [Independent Security Report](./docs/v5/INDEPENDENT_SECURITY_REPORT.md) | [Terms of Use (Ukrainian)](./TERMS.md) |
| [Known Issues & Limitations](./docs/KNOWN_ISSUES.md) | [Third-Party Notices](./THIRD_PARTY_NOTICES.md) |
| [Testing Guide](./docs/TESTING.md) | [Contributing](./CONTRIBUTING.md) · [Security Policy](./SECURITY.md) · [Support](./SUPPORT.md) |

---

<p align="center">
  <img src="./docs/assets/github/k96-labs-wordmark.svg" alt="K96 Labs" height="22" /><br /><br />
  <strong>Designed &amp; Engineered by K96 Labs</strong><br />
  © 2026 K96 Labs. All rights reserved.<br />
  <sub>K96 Labs is a personal author brand of an independent developer (Костянтин Чорний / Kokos96), not a registered legal entity.</sub>
</p>
