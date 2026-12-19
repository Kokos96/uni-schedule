<p align="center"><a href="https://uni-schedule-opal.vercel.app"><img src="public/icons/icon-192.png" alt="Uni Schedule" width="96"></a></p>

<h1 align="center">Uni Schedule</h1>

<p align="center"><strong>Your university timetable, exams and attendance, even offline</strong></p>

<p align="center"><a href="https://github.com/Kokos96/uni-schedule/releases/latest"><img src="docs/assets/github/release.svg" alt="Latest release" width="85"></a> <a href="https://github.com/Kokos96/uni-schedule/actions/workflows/ci.yml"><img src="https://github.com/Kokos96/uni-schedule/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI on main" width="132"></a> <a href="LICENSE"><img src="docs/assets/github/license.svg" alt="Proprietary" width="70"></a></p>

<p align="center"><strong>English</strong> · <a href="README.uk.md">Українська</a></p>

---

## Overview

<p align="center"><a href="https://uni-schedule-opal.vercel.app"><strong>Open Uni Schedule</strong></a> &nbsp;·&nbsp; <a href="https://github.com/Kokos96/uni-schedule/releases">Releases</a> &nbsp;·&nbsp; <a href="docs/v5/DOCUMENTATION_INDEX.md">Docs</a> &nbsp;·&nbsp; <a href="https://github.com/Kokos96/uni-schedule/issues/new">Report an issue</a></p>

**Where’s your next class? Is your subgroup meeting today?** Uni Schedule filters the university timetable for your group, electives and alternating weeks. Once you’ve loaded the schedule online, you can check the saved week on campus without a signal, mark attendance and keep notes beside each class.

> Independent, non-commercial student project. Uni Schedule is unaffiliated with Ivan Franko National University of Lviv. Confirm changes on the [official university portal](https://dekanat.lnu.edu.ua/). The app interface is in Ukrainian.

| During the semester | What you can do |
| --- | --- |
| **Schedule** | Switch from the current class to the whole week and check rooms or instructors. |
| **Academic calendar** | See upcoming exams and mark completed assessments. |
| **Attendance** | Track absences by month or semester against a personal goal. |
| **Deadlines & notes** | Keep class notes with the lesson and review overdue assignments separately. |
| **Offline use** | Reopen a cached schedule and reconnect to refresh it. |
| **Device sync** | Link a second device to sync attendance when online. |
| **Backups** | Export a JSON file and choose whether to merge or replace local data on import. |
| **Appearance** | Follow the system theme or choose a light, dark or seasonal look. |

<a name="install"></a>

## Install the app · PWA

[Open the app](https://uni-schedule-opal.vercel.app) or scan the code. Select your university and group while online, then wait for your first timetable to load.

<p align="left"><a href="https://uni-schedule-opal.vercel.app"><img src="docs/assets/github/install.png" alt="Scan to open Uni Schedule" width="104"></a> &nbsp; <img src="docs/assets/github/offline.svg" alt="Offline-first PWA" width="110"></p>

- **iPhone / iPad** · Safari → Share → Add to Home Screen.
- **Android** · Chrome → Menu → Install app or Add to Home screen.
- **Desktop** · In Chrome or Edge, use the install icon in the address bar when available.

<p align="center"><a href="#tour">Tour</a> · <a href="#engineering">Engineering</a> · <a href="#develop">Development</a> · <a href="#resources">Resources</a></p>

<p align="center"><a href="https://uni-schedule-opal.vercel.app"><img src="docs/assets/github/hero-banner.png" alt="Uni Schedule — Your academic week, even offline." width="100%"></a></p>

<a name="tour"></a>

## A week in Uni Schedule

Real v5.0.0 screens with sample data. Select any view to open it at full size.

### Today and the week ahead

Check the room on your way to class, then look for a free afternoon.

<p align="center"><a href="docs/assets/github/screens/01-mobile-day-dark.png"><img src="docs/assets/github/screens/01-mobile-day-dark.png" alt="Day in dark mode" width="47%"></a> <a href="docs/assets/github/screens/02-mobile-week-dark.png"><img src="docs/assets/github/screens/02-mobile-week-dark.png" alt="Weekly grid" width="47%"></a><br><em>Day in dark mode &nbsp;·&nbsp; Weekly grid</em></p>

### The same day in a different light

Compare the light theme with the optional winter palette.

<p align="center"><a href="docs/assets/github/screens/03-mobile-day-light.png"><img src="docs/assets/github/screens/03-mobile-day-light.png" alt="Light" width="47%"></a> <a href="docs/assets/github/screens/04-mobile-day-winter.png"><img src="docs/assets/github/screens/04-mobile-day-winter.png" alt="Winter" width="47%"></a><br><em>Light &nbsp;·&nbsp; Winter</em></p>

### From classes to exams

Review the exam period, check open tasks and see how often you attended.

<p align="center"><a href="docs/assets/github/screens/05-mobile-session.png"><img src="docs/assets/github/screens/05-mobile-session.png" alt="Exam calendar" width="31%"></a> <a href="docs/assets/github/screens/06-mobile-deadlines.png"><img src="docs/assets/github/screens/06-mobile-deadlines.png" alt="Deadlines" width="31%"></a> <a href="docs/assets/github/screens/07-mobile-stats.png"><img src="docs/assets/github/screens/07-mobile-stats.png" alt="Attendance" width="31%"></a><br><em>Exam calendar &nbsp;·&nbsp; Deadlines &nbsp;·&nbsp; Attendance</em></p>

### Find and manage

Look up an instructor, switch groups or make a backup before changing phones.

<p align="center"><a href="docs/assets/github/screens/08-mobile-directory.png"><img src="docs/assets/github/screens/08-mobile-directory.png" alt="Directory" width="31%"></a> <a href="docs/assets/github/screens/09-mobile-settings.png"><img src="docs/assets/github/screens/09-mobile-settings.png" alt="Settings" width="31%"></a> <a href="docs/assets/github/screens/10-mobile-backup-devices.png"><img src="docs/assets/github/screens/10-mobile-backup-devices.png" alt="Backup and devices" width="31%"></a><br><em>Directory &nbsp;·&nbsp; Settings &nbsp;·&nbsp; Backup and devices</em></p>

### Desktop

Compare days side by side with the navigation always in reach.

<a href="docs/assets/github/screens/11-desktop-week-dark.png"><img src="docs/assets/github/screens/11-desktop-week-dark.png" alt="Weekly schedule · Dark" width="100%"></a>

<details>
<summary>Weekly schedule · Light</summary>

<a href="docs/assets/github/screens/12-desktop-week-light.png"><img src="docs/assets/github/screens/12-desktop-week-light.png" alt="Weekly schedule · Light" width="100%"></a>

</details>

<a name="engineering"></a>

## Engineering decisions

**What travels between devices?** Attendance and completed assessments sync through the API. Notes, deadlines and appearance settings stay in the browser. Export a backup before changing devices or clearing site data.

<a href="docs/assets/github/architecture.svg"><img src="docs/assets/github/architecture.svg" alt="Vercel serves the PWA. The Worker API connects it to D1 and scheduled Web Push." width="100%"></a>

- [**Offline updates**](public/sw.js) · The service worker checks precached files against SHA-256 hashes. Separate cache revisions keep old tabs from losing modules during an update.
- [**Academic data**](src/integrations/universities/lnu) · The LNU adapter translates timetable data into classes the app can filter. Validated calendar imports supply exam dates.
- [**Serverless API**](workers/api/src/index.ts) · Workers cache public responses to reduce repeated database reads under free-tier limits. [D1 migrations](workers/api/migrations) track schema changes.
- [**Reminders**](workers/api/src/push/scheduler.ts) · Scheduled jobs check for due reminders and send Web Push to subscribed devices even when the app is closed.
- **Recovery** · An import journal keeps a snapshot during restore. If recovery stalls, a dedicated screen lets you retry before normal writes resume.

### Technology

| Layer | Purpose |
| --- | --- |
| <img src="docs/assets/github/marks/react.svg" alt="React" width="18"> <img src="docs/assets/github/marks/typescript.svg" alt="TypeScript" width="18"> Frontend | React and TypeScript for views, Tailwind CSS for layout and Framer Motion for transitions. |
| <img src="docs/assets/github/marks/cloudflare.svg" alt="cloudflare" width="18"> Backend | Cloudflare Workers handle API requests and scheduled jobs. |
| <img src="docs/assets/github/marks/sqlite.svg" alt="sqlite" width="18"> Database | Cloudflare D1 stores synced records in SQLite tables. |
| <img src="docs/assets/github/marks/vercel.svg" alt="vercel" width="18"> Hosting | Vercel serves the app shell and static assets. |
| <img src="docs/assets/github/marks/githubactions.svg" alt="githubactions" width="18"> Testing | GitHub Actions runs Node tests, SQLite checks and the production build. |
| <img src="docs/assets/github/marks/vite.svg" alt="vite" width="18"> Tooling | Vite builds the frontend. Wrangler runs the Worker locally. |

### Release checks

On **19 December 2026**, [v5.1.0 CI](https://github.com/Kokos96/uni-schedule/actions/runs/50541407879) passed **436/436 automated tests** (**318** frontend, **113** backend, and **5** D1 integration tests across **16** D1 migrations, `0001`–`0016`), with **SW46**, **0 detected production dependency vulnerabilities**, and **$0/month** infrastructure cost per the v5.1.0 release report. The [current workflow](.github/workflows/ci.yml) also checks types, static security gates, and the production build.

## Project history

| Milestone | What changed |
| --- | --- |
| v1 · 2026-09-03 | Group filters and monthly attendance |
| v2 · 2026-11-13 | Graphite Glass, the desktop grid and offline PWA |
| v3 · 2026-11-19 | Workers, D1 and attendance sync |
| v4 · 2026-11-25 | University timetables and academic profiles |
| v4.3.x · 2026-11-29 | Academic calendar and winter exams |
| v4.4.0 · 2026-12-03 | Seasonal themes and winter animation |
| v5.0.0 · 2026-12-15 | Cache integrity, import recovery and device management |
| v5.1.0 · 2026-12-19 | Monotonic attendance sync cursor, batched Cron & offline queues, SW46 |

<a name="develop"></a>

## Local development

For [authorized contributors](CONTRIBUTING.md). Use [Node.js 22.23.5](.nvmrc) and npm from the repository root.

~~~bash
npm ci
npm --prefix workers/api ci
~~~

**Terminal 1** · For API features, configure local development secrets in an untracked `workers/api/.dev.vars` file. Use a development-only `TOKEN_PEPPER` and a local D1 database.

~~~bash
npm --prefix workers/api run db:migrate:local
npm --prefix workers/api run dev
~~~

**Terminal 2** · Set `VITE_API_BASE_URL` in `.env.local` to the local origin printed by Wrangler. Start the frontend and open the URL Vite prints.

~~~bash
npm run dev
~~~

Run `npm run check:all` for type checks, static checks, tests and a production build. Use `npm run build` to build the frontend separately.

<a name="resources"></a>

## Documentation and support

[Documentation](docs/v5/DOCUMENTATION_INDEX.md) · [Architecture](#engineering) · [Testing](docs/TESTING.md) · [Known issues](docs/KNOWN_ISSUES.md)

[Changelog](CHANGELOG.md) · [Releases](https://github.com/Kokos96/uni-schedule/releases) · [Contributing](CONTRIBUTING.md) · [Support](SUPPORT.md) · [Security](SECURITY.md)

[Privacy](PRIVACY.md) · [Terms](TERMS.md) · [Proprietary license](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md) · [Icons](docs/assets/github/marks/README.md)

---

<p align="center"><a href="https://github.com/Kokos96"><img src="docs/assets/github/k96-labs-wordmark.svg" alt="K96 Labs" width="204"></a><br>Designed &amp; Engineered by K96 Labs · <a href="https://github.com/Kokos96">@Kokos96</a><br><a href="COPYRIGHT.md">© 2026 K96 Labs. All rights reserved.</a></p>
