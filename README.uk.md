<p align="center"><a href="https://uni-schedule-opal.vercel.app"><img src="public/icons/icon-192.png" alt="Uni Schedule" width="96"></a></p>

<h1 align="center">Uni Schedule</h1>

<p align="center"><strong>Розклад пар, сесія та відвідуваність навіть без інтернету</strong></p>

<p align="center"><a href="https://github.com/Kokos96/uni-schedule/releases/latest"><img src="docs/assets/github/release.svg" alt="Останній реліз" width="85"></a> <a href="https://github.com/Kokos96/uni-schedule/actions/workflows/ci.yml"><img src="https://github.com/Kokos96/uni-schedule/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI для main" width="132"></a> <a href="LICENSE"><img src="docs/assets/github/license.svg" alt="Пропрієтарна ліцензія" width="70"></a></p>

<p align="center"><a href="README.md">English</a> · <strong>Українська</strong></p>

---

## Огляд

<p align="center"><a href="https://uni-schedule-opal.vercel.app"><strong>Відкрити застосунок</strong></a> &nbsp;·&nbsp; <a href="https://github.com/Kokos96/uni-schedule/releases">Релізи</a> &nbsp;·&nbsp; <a href="docs/v5/DOCUMENTATION_INDEX.md">Довідка</a> · <a href="https://github.com/Kokos96/uni-schedule/issues/new">Звіт про помилку</a></p>

**Де наступна пара? Чи є сьогодні заняття у вашої підгрупи?** Uni Schedule добирає заняття за групою, вибірковими дисциплінами та чергуванням тижнів. Завантажте розклад онлайн один раз, щоб навіть без зв’язку переглядати збережений тиждень, позначати присутність і записувати нотатки до пар.

> Незалежний некомерційний студентський проєкт. Uni Schedule не є офіційним продуктом Львівського національного університету імені Івана Франка. Зміни звіряйте на [порталі університету](https://dekanat.lnu.edu.ua/).

| Упродовж семестру | Що можна зробити |
| --- | --- |
| **Розклад** | Перейдіть від поточної пари до всього тижня, знайдіть аудиторію чи викладача. |
| **Календар** | Переглядайте майбутні іспити й позначайте отримані заліки. |
| **Відвідуваність** | Порівнюйте результат за місяць або семестр із власною ціллю. |
| **Дедлайни й нотатки** | Зберігайте записи біля пари й окремо переглядайте прострочені завдання. |
| **Офлайн** | Відкривайте збережений розклад і оновлюйте його після підключення. |
| **Синхронізація** | Під’єднайте інший пристрій, щоб синхронізувати відвідуваність через інтернет. |
| **Резервні копії** | Експортуйте JSON і під час імпорту об’єднайте дані або замініть локальні. |
| **Оформлення** | Виберіть системну, світлу, темну чи сезонну тему. |

<a name="install"></a>

## Встановлення · PWA

[Відкрийте застосунок](https://uni-schedule-opal.vercel.app) або відскануйте код. Поки є інтернет, виберіть університет і групу та дочекайтеся завантаження розкладу.

<p align="left"><a href="https://uni-schedule-opal.vercel.app"><img src="docs/assets/github/install.png" alt="QR-код застосунку Uni Schedule" width="104"></a> &nbsp; <img src="docs/assets/github/offline.svg" alt="Offline-first PWA" width="110"></p>

- **iPhone / iPad** · Safari → Поділитися → На початковий екран.
- **Android** · Chrome → Меню → Установити додаток або Додати на головний екран.
- **Комп’ютер** · У Chrome або Edge натисніть значок встановлення в адресному рядку, якщо він доступний.

<p align="center"><a href="#tour">Огляд</a> · <a href="#engineering">Архітектура</a> · <a href="#develop">Розробка</a> · <a href="#resources">Матеріали</a></p>

<p align="center"><a href="https://uni-schedule-opal.vercel.app"><img src="docs/assets/github/hero-banner.png" alt="Uni Schedule — Навчальний тиждень навіть без інтернету" width="100%"></a></p>

<a name="tour"></a>

## Тиждень в Uni Schedule

Екрани v5.0.0 з демонстраційними даними. Натисніть на зображення, щоб відкрити його в повному розмірі.

### Сьогодні й до кінця тижня

Дорогою на пару уточніть аудиторію, а в сітці тижня знайдіть вільний час.

<p align="center"><a href="docs/assets/github/screens/01-mobile-day-dark.png"><img src="docs/assets/github/screens/01-mobile-day-dark.png" alt="День у темній темі" width="47%"></a> <a href="docs/assets/github/screens/02-mobile-week-dark.png"><img src="docs/assets/github/screens/02-mobile-week-dark.png" alt="Сітка тижня" width="47%"></a><br><em>День у темній темі &nbsp;·&nbsp; Сітка тижня</em></p>

### Той самий день в іншій темі

Порівняйте світле оформлення із зимовою палітрою.

<p align="center"><a href="docs/assets/github/screens/03-mobile-day-light.png"><img src="docs/assets/github/screens/03-mobile-day-light.png" alt="Світла тема" width="47%"></a> <a href="docs/assets/github/screens/04-mobile-day-winter.png"><img src="docs/assets/github/screens/04-mobile-day-winter.png" alt="Зимова тема" width="47%"></a><br><em>Світла тема &nbsp;·&nbsp; Зимова тема</em></p>

### Від пар до іспитів

Звірте дати сесії, перегляньте завдання та підсумки відвідування.

<p align="center"><a href="docs/assets/github/screens/05-mobile-session.png"><img src="docs/assets/github/screens/05-mobile-session.png" alt="Сесія" width="31%"></a> <a href="docs/assets/github/screens/06-mobile-deadlines.png"><img src="docs/assets/github/screens/06-mobile-deadlines.png" alt="Дедлайни" width="31%"></a> <a href="docs/assets/github/screens/07-mobile-stats.png"><img src="docs/assets/github/screens/07-mobile-stats.png" alt="Відвідуваність" width="31%"></a><br><em>Сесія &nbsp;·&nbsp; Дедлайни &nbsp;·&nbsp; Відвідуваність</em></p>

### Довідник і керування

Знайдіть викладача, змініть групу або збережіть копію перед переходом на новий телефон.

<p align="center"><a href="docs/assets/github/screens/08-mobile-directory.png"><img src="docs/assets/github/screens/08-mobile-directory.png" alt="Довідник" width="31%"></a> <a href="docs/assets/github/screens/09-mobile-settings.png"><img src="docs/assets/github/screens/09-mobile-settings.png" alt="Налаштування" width="31%"></a> <a href="docs/assets/github/screens/10-mobile-backup-devices.png"><img src="docs/assets/github/screens/10-mobile-backup-devices.png" alt="Копії та пристрої" width="31%"></a><br><em>Довідник &nbsp;·&nbsp; Налаштування &nbsp;·&nbsp; Копії та пристрої</em></p>

### На комп’ютері

Порівнюйте дні поруч, а між розділами переходьте з бічної панелі.

<a href="docs/assets/github/screens/11-desktop-week-dark.png"><img src="docs/assets/github/screens/11-desktop-week-dark.png" alt="Тижневий розклад · Темна тема" width="100%"></a>

<details>
<summary>Тижневий розклад · Світла тема</summary>

<a href="docs/assets/github/screens/12-desktop-week-light.png"><img src="docs/assets/github/screens/12-desktop-week-light.png" alt="Тижневий розклад · Світла тема" width="100%"></a>

</details>

<a name="engineering"></a>

## Інженерні рішення

**Що переходить на інший пристрій?** Через API синхронізуються відвідуваність і позначки про складені заліки та іспити. Нотатки, дедлайни й оформлення залишаються в браузері. Перед зміною пристрою або очищенням даних сайту експортуйте резервну копію.

<a href="docs/assets/github/architecture.svg"><img src="docs/assets/github/architecture.svg" alt="Vercel роздає PWA. Через Worker застосунок працює з D1 і плановими Web Push." width="100%"></a>

- [**Офлайн-оновлення**](public/sw.js) · Service Worker перевіряє файли за хешами SHA-256. Окремі версії кешу зберігають доступ до модулів для вже відкритих вкладок.
- [**Навчальні дані**](src/integrations/universities/lnu) · Адаптер ЛНУ перетворює університетський розклад на заняття, які можна фільтрувати. Дати сесії надходять із перевірених календарів.
- [**Безсерверний API**](workers/api/src/index.ts) · Workers кешують публічні відповіді, щоб економити читання в межах безкоштовного тарифу. [Міграції D1](workers/api/migrations) фіксують зміни схеми.
- [**Нагадування**](workers/api/src/push/scheduler.ts) · Планові завдання перевіряють час нагадувань і надсилають Web Push на підписані пристрої навіть із закритим застосунком.
- **Відновлення** · Під час імпорту журнал зберігає попередній стан. Якщо відновлення перерветься, окремий екран дасть змогу повторити його перед поверненням до розкладу.

### Технології

| Рівень | Призначення |
| --- | --- |
| <img src="docs/assets/github/marks/react.svg" alt="React" width="18"> <img src="docs/assets/github/marks/typescript.svg" alt="TypeScript" width="18"> Інтерфейс | React і TypeScript для екранів, Tailwind CSS для верстки, Framer Motion для переходів. |
| <img src="docs/assets/github/marks/cloudflare.svg" alt="cloudflare" width="18"> Сервер | Cloudflare Workers обробляє запити API та планові завдання. |
| <img src="docs/assets/github/marks/sqlite.svg" alt="sqlite" width="18"> База даних | Cloudflare D1 зберігає синхронізовані записи в таблицях SQLite. |
| <img src="docs/assets/github/marks/vercel.svg" alt="vercel" width="18"> Хостинг | Vercel роздає оболонку застосунку й статичні файли. |
| <img src="docs/assets/github/marks/githubactions.svg" alt="githubactions" width="18"> Перевірки | GitHub Actions запускає тести Node, перевірки SQLite і збірку для публікації. |
| <img src="docs/assets/github/marks/vite.svg" alt="vite" width="18"> Розробка | Vite збирає інтерфейс. Wrangler запускає Worker локально. |

### Перевірка релізу

**19 грудня 2026 року** під час [перевірки v5.1.0](https://github.com/Kokos96/uni-schedule/actions/runs/50541407879) пройшли **436 із 436 автоматизованих тестів** (**318** для інтерфейсу, **113** для серверної частини та **5** інтеграційних тестів D1 поверх **16** міграцій D1, `0001`–`0016`), із **SW46**, **0 виявлених вразливостей** у production-залежностях та витратами **$0/місяць** за фінальним звітом релізу. [Поточний процес CI](.github/workflows/ci.yml) також перевіряє типи, статичні правила безпеки та збірку.

## Історія проєкту

| Етап | Що змінилося |
| --- | --- |
| v1 · 03.09.2026 | Фільтри груп і місячна статистика відвідуваності |
| v2 · 13.11.2026 | Graphite Glass, тижнева сітка для комп’ютера й офлайн-режим |
| v3 · 19.11.2026 | Workers, D1 і синхронізація відвідуваності |
| v4 · 25.11.2026 | Університетські розклади й навчальні профілі |
| v4.3.x · 29.11.2026 | Академічний календар і зимова сесія |
| v4.4.0 · 03.12.2026 | Сезонні теми й зимова анімація |
| v5.0.0 · 15.12.2026 | Цілісність кешу, відновлення імпорту й керування пристроями |
| v5.1.0 · 19.12.2026 | Монотонний курсор відвідуваності, батчинг Cron та офлайн-черг, SW46 |

<a name="develop"></a>

## Локальна розробка

Для [розробників із дозволом автора](CONTRIBUTING.md). Використовуйте [Node.js 22.23.5](.nvmrc) і npm. Команди виконуйте з кореня репозиторію.

~~~bash
npm ci
npm --prefix workers/api ci
~~~

**Термінал 1** · Для роботи з API задайте локальні секрети у файлі `workers/api/.dev.vars` поза Git. Використовуйте окремий `TOKEN_PEPPER` для розробки й локальну базу D1.

~~~bash
npm --prefix workers/api run db:migrate:local
npm --prefix workers/api run dev
~~~

**Термінал 2** · У `.env.local` задайте для `VITE_API_BASE_URL` локальну адресу, яку показує Wrangler. Запустіть інтерфейс і відкрийте адресу з виводу Vite.

~~~bash
npm run dev
~~~

Команда `npm run check:all` запускає перевірку типів, статичні перевірки, тести та збірку. Для окремої збірки інтерфейсу виконайте `npm run build`.

<a name="resources"></a>

## Документація та підтримка

[Документація](docs/v5/DOCUMENTATION_INDEX.md) · [Архітектура](#engineering) · [Тестування](docs/TESTING.md) · [Відомі проблеми](docs/KNOWN_ISSUES.md)

[Історія змін](CHANGELOG.md) · [Релізи](https://github.com/Kokos96/uni-schedule/releases) · [Участь у розробці](CONTRIBUTING.md) · [Підтримка](SUPPORT.md) · [Безпека](SECURITY.md)

[Приватність](PRIVACY.md) · [Умови](TERMS.md) · [Пропрієтарна ліцензія](LICENSE) · [Сторонні компоненти](THIRD_PARTY_NOTICES.md) · [Іконки](docs/assets/github/marks/README.md)

---

<p align="center"><a href="https://github.com/Kokos96"><img src="docs/assets/github/k96-labs-wordmark.svg" alt="K96 Labs" width="204"></a><br>Designed &amp; Engineered by K96 Labs · <a href="https://github.com/Kokos96">@Kokos96</a><br><a href="COPYRIGHT.md">© 2026 K96 Labs. All rights reserved.</a></p>
