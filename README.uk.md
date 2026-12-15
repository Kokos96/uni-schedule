<div align="center">

<p align="right">
  <a href="./README.md">English</a> · <strong>Українська</strong>
</p>

<a href="https://uni-schedule-opal.vercel.app">
  <img src="./docs/assets/github/hero-banner.png" alt="Uni Schedule v5.0.0 — Designed & Engineered by K96 Labs" width="100%" />
</a>

<br />

<h3>Офлайн-орієнтований університетський застосунок для розкладу, сесії та студентського життя.</h3>
<p>
  <em>Designed &amp; Engineered by K96 Labs</em>
</p>

<p>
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

<p>
  <img src="https://img.shields.io/badge/release-v5.0.0-d99b43?style=flat-square" alt="Реліз v5.0.0" />
  <img src="https://img.shields.io/badge/tests-406%2F406%20passing-4a8c6f?style=flat-square" alt="406/406 тестів пройдено" />
  <img src="https://img.shields.io/badge/service%20worker-SW43-2b3444?style=flat-square" alt="Service Worker SW43" />
  <img src="https://img.shields.io/badge/license-Proprietary-1f2633?style=flat-square" alt="Пропрієтарна ліцензія" />
</p>

</div>

> **Дисклеймер:** Uni Schedule — незалежний некомерційний студентський проєкт. Застосунок **не є офіційним продуктом** Львівського національного університету імені Івана Франка (ЛНУ). Офіційним джерелом розкладу та графіків сесії залишається портал університету (`lnu.edu.ua`, `dekanat.lnu.edu.ua`).

---

## Огляд інтерфейсу

<p align="center">
  <img src="./docs/assets/github/product-showcase.png" alt="Інтерфейс Uni Schedule v5.0.0 на Desktop та iOS PWA" width="100%" />
</p>

<details>
<summary><strong>Мобільна та десктопна презентації</strong></summary>

<br />

<p align="center">
  <img src="./docs/assets/github/mobile-presentation.png" alt="Мобільна PWA Uni Schedule — Розклад, Дедлайни, Налаштування та K96 Labs" width="100%" />
</p>

<p align="center">
  <img src="./docs/assets/github/desktop-presentation.png" alt="Десктопний простір Uni Schedule" width="100%" />
</p>

</details>

---

## Про продукт

Університетський розклад — це не статична таблиця. Студенти щодня працюють із чисельником і знаменником, підгрупами, кафедрами, вибірковими дисциплінами, паралельними групами, змінами аудиторій і графіком сесії — часто за слабкого мобільного зв’язку або офлайн в аудиторіях.

**Uni Schedule** перетворює розрізнені академічні дані на швидкий офлайн-перший PWA-застосунок для щоденного навчання:

- **Адаптивний розклад (День / Тиждень / Live):** статус поточної пари в реальному часі, парність тижнів, точні дати, фільтрація за підгрупами, кафедрами, вибірковими та паралельними групами, а також історія семестру.
- **Академічний календар і сесія:** заліки, іспити, перескладання та канікули зі строгою міжфакультетською ізоляцією та захистом переходу `2026 → 2027`.
- **Студентська продуктивність:** приватні нотатки до пар, трекінг дедлайнів із пріоритетами та облік відвідуваності з аналітикою цілей.
- **Локальний пріоритет і міжпристрійний синк:** нотатки й дедлайни зберігаються виключно локально у браузері; відвідуваність та відмітки сесії синхронізуються між пристроями (до 10 пристроїв) за псевдонімізованими токенами.
- **Backup v3 і контроль даних:** повний JSON експорт/імпорт (`Merge` / `Replace` із транзакційним відновленням через `RecoverySafeMode`), окреме очищення лише на поточному пристрої та захищене видалення синхронізованих даних акаунта.
- **Мобільний PWA-досвід:** інтерактивні bottom sheet жести на iOS Safari/PWA, Web Push нагадування про пари, темна/світла/сезонна теми та швидкий запуск офлайн із кешованої оболонки.

---

## Інженерні рішення

| Напрям | Реалізація у `v5.0.0` |
| --- | --- |
| **Offline-First PWA (`SW43`)** | Детермінований Service Worker (`v43-<sha256>`) із `SHA-256` перевіркою всіх 40 кешованих асетів, орендою чанків активних вкладок і підтвердженням оновлення користувачем. |
| **Serverless Edge Backend** | Cloudflare Workers на TypeScript із **нулем сторонніх runtime npm-залежностей** поверх Cloudflare D1 (SQLite 3, 13 адитивних міграцій `0001`–`0013`). |
| **Ізоляція академічних даних** | Серверна та клієнтська міжфакультетська ізоляція (`academicScope`), scoped-кеш `v2`, карантин застарілого кешу та офлайн-імпортер Word97 `.doc` (`+423` підтверджені події). |
| **Безпечна синхронізація** | Fail-closed `TOKEN_PEPPER` (`SHA-256` хешування токенів), SQL-ізоляція `WHERE user_id = ?`, атомарний ліміт 10 пристроїв із заміною та монотонні LWW tombstones проти воскресіння видалених даних. |
| **Backup v3 та відновлення** | Валідований JSON експорт/імпорт (сумісний із `v1`/`v2`/`v3`), журнал відновлення та pre-mount `RecoverySafeMode` при вичерпанні квоти сховища. |
| **Оптимізація Free Tier (`$0/міс`)** | Гібридний rate limiting (in-isolate для `GET` + глобальний D1 для мутацій/admin), обмежений публічний кеш, `MAX_PUSH_SUBREQUESTS_PER_TICK=40` та надійна Cron-черга `*/5` (`0013`). |
| **Контрольовані релізи й Rollback** | Життєвий цикл оновлення й відкату фізично перевірено на iPhone на staging (`SW39 → SW40 → SW41 → SW42`); для production `SW43` підтверджено автотестами, Remote CI та live smoke-перевірками. Аварійний rollback виконується виключно через сумісний артефакт із новою ревізією SW (`SW44+`) — без прямого повернення на сирий історичний `SW39` — разом із SQL-бекапами D1 і Time Travel bookmarks. |

---

## Архітектура

<p align="center">
  <img src="./docs/assets/github/architecture.svg" alt="Системна архітектура Uni Schedule v5.0.0" width="100%" />
</p>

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

## Технологічний стек

| Рівень | Технології |
| --- | --- |
| **Frontend** | React `18.3`, TypeScript `5.9`, Vite `8.4` (Rolldown), Tailwind CSS `3.4`, Framer Motion `11`, Phosphor Icons |
| **PWA та офлайн** | Кастомний Service Worker (`SW43`), Cache Storage API, Web App Manifest, Web Push API (VAPID) |
| **Backend API** | Cloudflare Workers (TypeScript, 0 сторонніх runtime залежностей), Wrangler `4` |
| **База даних** | Cloudflare D1 (SQLite 3, міграції `0001`–`0013`, Time Travel recovery) |
| **Хостинг і CI** | Vercel Hobby (статичний edge + CSP/HSTS), GitHub Actions (Node `22.23.5`) |
| **Тестування** | Вбудований `node:test` + `tsx`, Real SQLite 3 D1 harness, static security/quality gate |

---

## Якість і показники (`v5.0.0`)

Усі наведені метрики підтверджені на релізі `v5.0.0` (`7f3434b8`, `2026-12-15`):

| Показник | Підтверджене значення | Джерело доказів |
| --- | --- | --- |
| **Автоматизовані тести** | **`406 / 406` PASS** (`311` frontend + `95` backend/SQLite) | [GitHub Actions CI #49539972549](https://github.com/Kokos96/uni-schedule/actions/runs/49539972549) |
| **Результати аудиту** | **`63 / 64` виправлено** + **`1` прийнятий ризик** (`V5-005`) | [`docs/v5/defect-registry.json`](./docs/v5/defect-registry.json) |
| **Міграції Production D1** | **`13`** адитивних міграцій (`0001`–`0013`), БД `8.50 MB` | [`workers/api/migrations/`](./workers/api/migrations) |
| **Академічні події** | **`3,657`** подій загалом (**`+423`** імпортовано в `v5.0.0`) | [`docs/v5/ACADEMIC_COVERAGE_MATRIX.md`](./docs/v5/ACADEMIC_COVERAGE_MATRIX.md) |
| **Розмір entry JS** | **`108.49 kB` gzip** (`394.33 kB` raw, Vite 8) | [`docs/v5/BUNDLE_ANALYSIS.md`](./docs/v5/BUNDLE_ANALYSIS.md) |
| **Static Quality Gate** | **`155` файлів перевірено, `0` порушень** | [`scripts/static-quality-gate.mjs`](./scripts/static-quality-gate.mjs) |
| **Вразливості залежностей** | **`0` у production** (`npm audit --omit=dev`) | Root та `workers/api` lockfiles |
| **Вартість інфраструктури** | **`$0 / місяць`** на момент релізу (Cloudflare Free + Vercel Hobby) | [`docs/v5/FREE_TIER_CAPACITY_REPORT.md`](./docs/v5/FREE_TIER_CAPACITY_REPORT.md) |

> **Примітка щодо пропускної здатності:** розрахунки місткості Free Tier у [`FREE_TIER_CAPACITY_REPORT.md`](./docs/v5/FREE_TIER_CAPACITY_REPORT.md) є аналітичною моделлю з резервом і не становлять гарантованого SLA від провайдерів. Залишковий ризик warm-start продуктивності (`V5-005`) офіційно зафіксовано як `ACCEPTED_RISK`.

---

## Встановлення та використання (PWA)

Відкрийте **[https://uni-schedule-opal.vercel.app](https://uni-schedule-opal.vercel.app)** у браузері або встановіть як окремий застосунок:

- **iOS (Safari):** натисніть **«Поділитися»** (`↑`) → **«На початковий екран»** → запускайте з іконки на робочому столі для повноекранного режиму та Web Push.
- **Android (Chrome):** відкрийте меню браузера (`⋮`) → **«Встановити застосунок»**.
- **Desktop (Chrome / Edge):** натисніть іконку встановлення в адресному рядку браузера → **«Встановити Uni Schedule»**.

---

## Локальна розробка

Потрібен **Node.js `22.x`** (зафіксовано у [`.nvmrc`](./.nvmrc) — `22.23.5`):

```bash
# 1. Встановлення залежностей
npm ci
npm --prefix workers/api ci

# 2. Локальна перевірка (typechecks, static gate, 406 тестів, production build)
npm run check:all

# 3. Локальний запуск frontend або Worker
npm run dev
npm --prefix workers/api run dev
```

Ніколи не додавайте в репозиторій `.env*`, приватні ключі VAPID, `TOKEN_PEPPER` або дампи production D1.

---

## Документація

| Технічна документація | Юридичні документи та правила |
| --- | --- |
| [Індекс документації](./docs/v5/DOCUMENTATION_INDEX.md) | [Ліцензія (Proprietary)](./LICENSE) |
| [План production-релізу](./docs/v5/FINAL_PRODUCTION_RELEASE_PLAN.md) | [Авторські права та бренд K96 Labs](./COPYRIGHT.md) |
| [Звіт місткості Free Tier](./docs/v5/FREE_TIER_CAPACITY_REPORT.md) | [Політика конфіденційності](./PRIVACY.md) |
| [Незалежний аудит безпеки](./docs/v5/INDEPENDENT_SECURITY_REPORT.md) | [Умови користування](./TERMS.md) |
| [Відомі обмеження](./docs/KNOWN_ISSUES.md) | [Ліцензії сторонніх компонентів](./THIRD_PARTY_NOTICES.md) |
| [Керівництво з тестування](./docs/TESTING.md) | [Участь у розробці](./CONTRIBUTING.md) · [Безпека](./SECURITY.md) · [Підтримка](./SUPPORT.md) |

---

## Історія проєкту

| Версія | Дата | Етап |
| --- | --- | --- |
| **`v5.0.0`** | `2026-12-15` | Final Architecture & Quality Release — security hardening, Free Tier оптимізація, Backup v3, розділений Clear All, керування 10 пристроями, `+423` академічні події, `SW43`, юридичний пакет K96 Labs. |
| **`v4.4.2`** | `2026-12-07` | Final Winter Polish — нативні direct-manipulation жести нижніх панелей та адаптивний зимовий splash (`SW39`). |
| **`v4.4.1`** | `2026-12-05` | Покращення стабільності розкладу та зимової теми (`SW36`). |
| **`v4.4.0` / `4.4.0.1`** | `2026-12-03` | Christmas Signature Edition — сезонний рушій оформлення та стабілізаційний hotfix. |
| **`v4.3.x`** | `2026-11-29` | Академічний календар і зимова сесія (`0011`), каталог релізів (`0010`), вибіркові та паралельні групи. |
| **`v3.0.0`** | `2026-11-19` | Serverless бекенд на Cloudflare Workers + D1, міжпристрійний синк, відвідуваність і Web Push. |

---

<div align="center">

<br />

<img src="./docs/assets/github/k96-labs-wordmark.svg" alt="K96 Labs" width="240" />

<br /><br />

**Designed &amp; Engineered by K96 Labs**
© 2026 K96 Labs. All rights reserved.

<sub>K96 Labs — персональний авторський бренд незалежного розробника (Костянтин Чорний / Kokos96), а не зареєстрована юридична особа.</sub>

</div>
