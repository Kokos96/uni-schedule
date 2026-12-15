<p align="right">
  <a href="./README.md">English</a> · <strong>Українська</strong>
</p>

<p align="center">
  <a href="https://uni-schedule-opal.vercel.app">
    <img src="./docs/assets/github/hero-banner.png" alt="Uni Schedule — Офлайн-орієнтований університетський застосунок" width="100%" />
  </a>
</p>

<p align="center">
  <a href="https://uni-schedule-opal.vercel.app"><strong>Відкрити застосунок</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/Kokos96/uni-schedule/releases/tag/v5.0.0"><strong>Реліз v5.0.0</strong></a>
  &nbsp;·&nbsp;
  <a href="./docs/v5/DOCUMENTATION_INDEX.md"><strong>Документація</strong></a>
  &nbsp;·&nbsp;
  <a href="./CHANGELOG.md"><strong>Історія змін</strong></a>
  &nbsp;·&nbsp;
  <a href="./SECURITY.md"><strong>Безпека</strong></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/release-v5.0.0-d99b43?style=flat-square" alt="Реліз v5.0.0" />
  <img src="https://img.shields.io/badge/tests-406%2F406%20passing-4a8c6f?style=flat-square" alt="406/406 тестів пройдено" />
  <img src="https://img.shields.io/badge/service%20worker-SW43-2b3444?style=flat-square" alt="Service Worker SW43" />
  <img src="https://img.shields.io/badge/license-Proprietary-1f2633?style=flat-square" alt="Пропрієтарна ліцензія" />
</p>

**Uni Schedule** — офлайн-орієнтований PWA-застосунок для університетського розкладу, зимової сесії, обліку відвідуваності, нотаток до пар та дедлайнів. Створений для щоденного навчання в умовах змінного чисельника/знаменника, підгруп, кафедр, вибіркових дисциплін і нестабільного зв’язку в аудиторіях.

> **Дисклеймер:** Uni Schedule — незалежний некомерційний студентський проєкт. Застосунок **не є офіційним продуктом** Львівського національного університету імені Івана Франка (ЛНУ). Офіційним джерелом розкладу та графіків сесії залишається портал університету (`lnu.edu.ua`, `dekanat.lnu.edu.ua`).

---

## Зміст

1. [Візуальний тур по екранах застосунку](#1-візуальний-тур-по-екранах-застосунку)
2. [Архітектура](#2-архітектура)
3. [Технологічний стек](#3-технологічний-стек)
4. [Якість, безпека та підтверджені метрики](#4-якість-безпека-та-підтверджені-метрики)
5. [Встановлення та локальна розробка](#5-встановлення-та-локальна-розробка)
6. [Історія розвитку](#6-історія-розвитку)
7. [Документація та юридичні документи](#7-документація-та-юридичні-документи)

---

## 1. Візуальний тур по екранах застосунку

Нижче наведено окремі реальні скриншоти інтерфейсу **Uni Schedule `v5.0.0`** без рамок пристроїв із синтетичними демонстраційними даними (без персональних даних користувачів). Мобільні екрани знято у Chromium mobile emulation (`440×956 @ 3x DPR`); десктопні екрани — у роздільності `1920×1080`.

### 1.1. Денний і тижневий розклад — темна та світла теми

Основний розклад підтримує парність тижнів, точні дати, фільтрацію за підгрупами, кафедрами, вибірковими й паралельними групами, швидке відмічання відвідуваності та нотатки до кожної пари. Доступні **стандартна темна**, **світла** та опційна **зимова** теми:

| Денний розклад (Темна тема) | Тижневий розклад (Темна тема) | Денний розклад (Світла тема) |
| --- | --- | --- |
| ![Денний розклад темна тема](./docs/assets/github/screens/01-mobile-day-dark.png) | ![Тижневий розклад темна тема](./docs/assets/github/screens/02-mobile-week-dark.png) | ![Денний розклад світла тема](./docs/assets/github/screens/03-mobile-day-light.png) |

### 1.2. Зимова тема, академічний календар і дедлайни

Опційна **зимова тема** додає сезонні акценти без втрати читабельності розкладу. **Академічний календар** відображає підтверджені заліки, іспити, перескладання й канікули з міжфакультетською ізоляцією, а розділ **Дедлайни** зберігає особисті завдання та пріоритети локально на пристрої:

| Зимова тема оформлення | Академічний календар і сесія | Дедлайни та пріоритети |
| --- | --- | --- |
| ![Зимова тема](./docs/assets/github/screens/04-mobile-day-winter.png) | ![Академічний календар і сесія](./docs/assets/github/screens/05-mobile-session.png) | ![Дедлайни](./docs/assets/github/screens/06-mobile-deadlines.png) |

### 1.3. Статистика відвідуваності та довідник

**Статистика** обчислює місячний і семестровий відсоток відвідуваності з калькулятором цілі (`50%–100%`). **Довідник** об’єднує викладачів, аудиторії та календар сесії для швидкого офлайн-пошуку:

| Відвідуваність та калькулятор цілі | Довідник (викладачі й аудиторії) |
| --- | --- |
| ![Статистика відвідуваності](./docs/assets/github/screens/07-mobile-stats.png) | ![Довідник](./docs/assets/github/screens/08-mobile-directory.png) |

### 1.4. Налаштування, Backup v3 і керування пристроями

**Налаштування** містять профіль, оформлення, сповіщення, **Backup JSON v3** (`Merge` / `Replace` + `RecoverySafeMode`), розділене локальне й акаунтне очищення, керування пристроями (до 10 активних) та юридичну інформацію:

| Налаштування та профіль | Backup v3, Clear All та правова інформація |
| --- | --- |
| ![Налаштування](./docs/assets/github/screens/09-mobile-settings.png) | ![Backup та очищення](./docs/assets/github/screens/10-mobile-backup-devices.png) |

### 1.5. Desktop-інтерфейс (`1920×1080`)

На широких екранах застосунок розгортається у повноекранну тижневу сітку з боковою навігацією, статусом активної пари та миттєвим перемиканням тем:

**Стандартна темна тема (`1920×1080`)**

![Desktop тижневий розклад темна тема](./docs/assets/github/screens/11-desktop-week-dark.png)

**Світла тема (`1920×1080`)**

![Desktop тижневий розклад світла тема](./docs/assets/github/screens/12-desktop-week-light.png)

---

## 2. Архітектура

Uni Schedule поєднує статичний офлайн-перший PWA на **Vercel** із serverless API на **Cloudflare Workers** (0 сторонніх runtime npm-залежностей) та **Cloudflare D1** (SQLite 3). Нотатки та дедлайни зберігаються виключно локально в `localStorage`; псевдонімізований профіль, відвідуваність, відмітки сесії та Web Push-підписки синхронізуються між пристроями.

![Системна архітектура Uni Schedule](./docs/assets/github/architecture.svg)

<details>
<summary><strong>Інтерактивна діаграма Mermaid</strong></summary>

```mermaid
flowchart LR
  subgraph Client["Клієнт (Браузер / iOS та Android PWA)"]
    UI["React 18 + TS SPA"]
    SW["Service Worker SW43\n(SHA-256 Precache + Оренда чанків)"]
    LS["localStorage та Backup v3\n(Нотатки, Дедлайни, Scoped-кеш v2)"]
    UI <--> SW
    UI <--> LS
  end

  subgraph Hosting["Статичний Edge (Vercel Hobby)"]
    CDN["Статичний SPA + Суворий CSP\n(SHA-256 скрипти, HSTS, DENY)"]
  end

  subgraph EdgeAPI["Serverless API (Cloudflare Workers)"]
    API["uni-schedule-api\n(0 сторонніх runtime-залежностей)"]
    CACHE["In-Isolate Публічний кеш\n+ Гібридний Rate Limiter"]
    CRON["Cron Trigger (*/5 * * * *)\nЛіміт 40 підзапитів"]
    API <--> CACHE
  end

  subgraph Data["Зберігання та зовнішні джерела"]
    D1[("Cloudflare D1\nSQLite 3 · 13 міграцій")]
    LNU["Портал розкладу ЛНУ\nта офлайн .doc імпортер"]
    PUSH["Провайдери Web Push\n(APNs · FCM · Autopush)"]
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

## 3. Технологічний стек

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

- **Frontend:** React 18, TypeScript 5.9, Vite 8 (Rolldown), Tailwind CSS, Framer Motion, Phosphor Icons, кастомний Service Worker (`SW43`) із `SHA-256` перевіркою precache та орендою чанків активних вкладок.
- **Backend і БД:** Cloudflare Workers (нуль сторонніх runtime npm-залежностей), Cloudflare D1 (SQLite 3, 13 адитивних міграцій `0001`–`0013`, Time Travel recovery), VAPID Web Push.
- **Верифікація:** `node:test` + `tsx`, Real SQLite 3 D1 harness, static security/quality gate (`155` файлів), GitHub Actions CI.

---

## 4. Якість, безпека та підтверджені метрики

Підтверджено на релізі **`v5.0.0`** (`7f3434b8`, `2026-12-15`):

| Показник | Підтверджене значення | Джерело |
| --- | --- | --- |
| **Автоматизовані тести** | **`406 / 406` PASS** (`311` frontend + `95` backend/SQLite) | [CI Run #49539972549](https://github.com/Kokos96/uni-schedule/actions/runs/49539972549) |
| **Результати аудиту** | **`63 / 64` виправлено** + **`1` прийнятий ризик** (`V5-005`) | [`docs/v5/defect-registry.json`](./docs/v5/defect-registry.json) |
| **Міграції D1** | **`13`** адитивних міграцій (`0001`–`0013`), БД `8.50 MB` | [`workers/api/migrations/`](./workers/api/migrations) |
| **Академічні події** | **`3,657`** загалом (**`+423`** імпортовано в `v5.0.0`) | [`docs/v5/ACADEMIC_COVERAGE_MATRIX.md`](./docs/v5/ACADEMIC_COVERAGE_MATRIX.md) |
| **Розмір entry JS** | **`108.49 kB` gzip** (`394.33 kB` raw) | [`docs/v5/BUNDLE_ANALYSIS.md`](./docs/v5/BUNDLE_ANALYSIS.md) |
| **Вразливості залежностей** | **`0`** (`npm audit --omit=dev`, root & `workers/api`) | Аудит lockfiles |
| **Вартість інфраструктури** | **`$0 / місяць`** на момент релізу (Cloudflare Free + Vercel Hobby) | [`docs/v5/FREE_TIER_CAPACITY_REPORT.md`](./docs/v5/FREE_TIER_CAPACITY_REPORT.md) |

- **Безпека:** суворий `Content-Security-Policy` із `SHA-256` хешами скриптів (`0` `'unsafe-inline'`), HSTS preload, `X-Frame-Options: DENY`, fail-closed `TOKEN_PEPPER`, SQL-ізоляція `WHERE user_id = ?`, атомарний ліміт 10 пристроїв та монотонні LWW tombstones при акаунтному очищенні.
- **Релізи й Rollback:** життєвий цикл оновлення й відкату Service Worker фізично перевірено на iPhone на staging (`SW39 → SW40 → SW41 → SW42`); production `SW43` перевірено автотестами, Remote CI та live HTTP/API/SW smoke-перевірками. Аварійний rollback виконується лише через сумісний артефакт із новою ревізією SW (`SW44+`) — без прямого повернення на сирий `SW39`.
- **Примітка щодо квот і ризиків:** оцінка місткості Free Tier є аналітичною моделлю, а не SLA провайдерів. Залишковий ризик warm-start продуктивності (`V5-005`) зафіксовано як `ACCEPTED_RISK`.

---

## 5. Встановлення та локальна розробка

### Встановлення як PWA
Відкрийте **[https://uni-schedule-opal.vercel.app](https://uni-schedule-opal.vercel.app)**:
- **iOS (Safari):** «Поділитися» (`↑`) → **«На початковий екран»**.
- **Android (Chrome):** Меню (`⋮`) → **«Встановити застосунок»**.
- **Desktop (Chrome / Edge):** Іконка встановлення в адресному рядку.

### Локальний запуск
Потрібен **Node.js `22.23.5`** (див. [`.nvmrc`](./.nvmrc)):

```bash
npm ci
npm --prefix workers/api ci

# Повна локальна перевірка (typechecks, static gate, 406 тестів, production build)
npm run check:all

# Локальний запуск
npm run dev
npm --prefix workers/api run dev
```

---

## 6. Історія розвитку

- **`2026-12-15` · `v5.0.0` (Final Architecture & Quality Release):** посилення безпеки (CSP SHA-256, fail-closed `TOKEN_PEPPER`), оптимізація Free Tier (`$0/міс`), міграції `0012`/`0013`, `+423` академічні події, Backup v3 + `RecoverySafeMode`, розділений Clear All, керування 10 пристроями, `SW43`, юридичний пакет і документація.
- **`2026-12-07` · `v4.4.2` (Final Winter Polish):** нативні direct-manipulation жести нижніх панелей та адаптивний зимовий splash (`SW39`).
- **`2026-12-05` · `v4.4.1`:** покращення стабільності розкладу та зимової теми (`SW36`).
- **`2026-12-03` · `v4.4.0` / `v4.4.0.1`:** Christmas Signature Edition — сезонний рушій оформлення та стабілізаційний hotfix.
- **`2026-11-29` · `v4.3.x`:** Академічний календар і зимова сесія (`0011`), каталог релізів (`0010`), вибіркові та паралельні групи.
- **`2026-11-25` · `v4.0.0` (`16a1199`):** Нативний мобільний досвід, жива інтеграція університетського розкладу та академічні профілі.
- **`2026-11-19` · `v3.0.0` (`61f4cac`):** Serverless бекенд на Cloudflare Workers + D1, міжпристрійний синк відвідуваності та база Web Push.
- **`2026-11-13` · `v2.0.0` (Graphite Glass Redesign, `81943de`):** Дизайн-система Graphite Glass, адаптивна десктопна сітка `WeekGrid` + `SidebarNav`, дедлайни, довідник, графіки статистики, офлайн PWA Service Worker, переносимий backup і перші доменні тести.
- **`2026-09-03` · `v1` (Початкова версія, `92639bd`):** Перший React + TypeScript застосунок розкладу з фільтрами кафедр і вибіркових дисциплін, вибором дати, адресами аудиторій і місячною статистикою відвідуваності.

---

## 7. Документація та юридичні документи

| Технічна документація | Правила та юридичні документи |
| --- | --- |
| [Індекс документації](./docs/v5/DOCUMENTATION_INDEX.md) | [Ліцензія (Proprietary)](./LICENSE) |
| [План production-релізу](./docs/v5/FINAL_PRODUCTION_RELEASE_PLAN.md) | [Авторські права та бренд K96 Labs](./COPYRIGHT.md) |
| [Звіт місткості Free Tier](./docs/v5/FREE_TIER_CAPACITY_REPORT.md) | [Політика конфіденційності](./PRIVACY.md) |
| [Незалежний аудит безпеки](./docs/v5/INDEPENDENT_SECURITY_REPORT.md) | [Умови користування](./TERMS.md) |
| [Відомі обмеження](./docs/KNOWN_ISSUES.md) | [Ліцензії сторонніх компонентів](./THIRD_PARTY_NOTICES.md) |
| [Керівництво з тестування](./docs/TESTING.md) | [Участь у розробці](./CONTRIBUTING.md) · [Безпека](./SECURITY.md) · [Підтримка](./SUPPORT.md) |

---

<p align="center">
  <img src="./docs/assets/github/k96-labs-wordmark.svg" alt="K96 Labs" height="22" /><br /><br />
  <strong>Designed &amp; Engineered by K96 Labs</strong><br />
  © 2026 K96 Labs. All rights reserved.<br />
  <sub>K96 Labs — персональний авторський бренд незалежного розробника (Костянтин Чорний / Kokos96), а не зареєстрована юридична особа.</sub>
</p>
