<div align="center">

<img src="./public/icons/icon-192.png" width="112" alt="Uni Schedule logo" />

# Uni Schedule

### Твій університетський день. В одному місці.

Розклад, сесія, відвідуваність і власні справи — навіть коли немає інтернету.

**Designed & Engineered by K96 Labs**

[**Відкрити застосунок**](https://uni-schedule-opal.vercel.app) &nbsp; · &nbsp; [Що нового у v5.0.0](https://github.com/Kokos96/uni-schedule/releases/tag/v5.0.0) &nbsp; · &nbsp; [Документація](./docs/v5/DOCUMENTATION_INDEX.md)

`v5.0.0 · Stable` &nbsp; `Progressive Web App` &nbsp; `Offline-first` &nbsp; `Independent project`

</div>

---

## Створено для студентів

Uni Schedule — незалежний застосунок для студентів Львівського національного університету імені Івана Франка. Його мета проста: зібрати академічний розклад і щоденне планування в одному зручному інтерфейсі.

Не потрібно щоразу шукати потрібну таблицю на сайті факультету. Обери свою групу, додай застосунок на головний екран і користуйся ним як звичайним мобільним застосунком.

| Академічне життя | Особистий простір |
| :--- | :--- |
| **День і тиждень** — заняття, аудиторії, викладачі та підгрупи. | **Нотатки й дедлайни** — власні справи, що зберігаються на пристрої. |
| **Сесія** — іспити, заліки й академічні дати відповідно до факультету та групи. | **Відвідуваність** — відмітки з офлайн-чергою синхронізації. |
| **Гнучкі фільтри** — кафедри, групи, вибіркові дисципліни. | **Контроль даних** — резервні копії, керування пристроями й окремі дії очищення. |
| **Нагадування** — Web Push на підтримуваних пристроях. | **Офлайн** — останні доступні дані без постійного підключення до мережі. |

### Встановлення

| Платформа | Як почати |
| :--- | :--- |
| **iPhone / iPad** | Відкрити застосунок у Safari → «Поділитися» → «На початковий екран». |
| **Android** | Відкрити в сумісному браузері → встановити PWA або додати на головний екран. |
| **Desktop** | Користуватися у браузері або встановити PWA, якщо браузер це підтримує. |

[**Перейти до Uni Schedule →**](https://uni-schedule-opal.vercel.app)

---

## Version 5.0 — Engineering Release

> **15 грудня 2026 · Production**  
> П'ята версія зосереджена на надійності, безпеці, ефективності інфраструктури та збереженні користувацьких даних.

<table>
  <tr>
    <td align="center"><strong>406 / 406</strong><br/><sub>Автоматизовані тести</sub></td>
    <td align="center"><strong>63 / 64</strong><br/><sub>Підтверджені виправлення</sub></td>
    <td align="center"><strong>+423</strong><br/><sub>Академічні події</sub></td>
    <td align="center"><strong>$0 / міс.</strong><br/><sub>Інфраструктура на момент релізу</sub></td>
  </tr>
</table>

| Напрям | Результат |
| :--- | :--- |
| **Quality** | 311 frontend + 95 backend/SQLite тестів; [CI stable candidate — PASS](https://github.com/Kokos96/uni-schedule/actions/runs/49539972549). |
| **Performance** | Стартовий JS — 394.33 kB raw / 108.49 kB gzip у релізній збірці. |
| **Data integrity** | 13 міграцій D1; 3 657 академічних подій після імпорту. |
| **Release safety** | Service Worker SW43, хешований precache, сценарії оновлення та сумісного rollback. |
| **Security** | CSP, перевірка авторизації, ізоляція факультетів, контроль синхронізованих даних. |

*Показники за фінальним релізним звітом від 15.12.2026; це датований snapshot, а не live telemetry чи гарантія відсутності дефектів. Один із 64 findings має статус ACCEPTED_RISK.*

[Повна історія змін](./CHANGELOG.md) · [Release v5.0.0](https://github.com/Kokos96/uni-schedule/releases/tag/v5.0.0) · [Відомі обмеження](./docs/KNOWN_ISSUES.md)

---

## Architecture

```mermaid
flowchart TD
    U["Студент · iOS / Android / Desktop"] --> P["Uni Schedule PWA"]
    P --> L["Локальні дані та offline queue"]
    P --> S["Service Worker · hashed asset cache"]
    S --> V["Vercel · frontend"]
    P --> A["Cloudflare Workers · API"]
    A --> D[("Cloudflare D1 · SQLite")]
    A --> Q["Cron · durable push queue"]
    Q --> W["Web Push"]
    W --> U
    X["Університетські джерела"] --> A
```

| Шар | Технології |
| :--- | :--- |
| **Experience** | React 18 · TypeScript · Tailwind CSS · Framer Motion · Phosphor Icons |
| **Build** | Vite 8 · Rolldown · Node.js 22 |
| **Application API** | Cloudflare Workers · TypeScript |
| **Persistence** | Cloudflare D1 · SQLite |
| **Delivery** | Vercel · PWA · Service Worker |
| **Quality** | Unit та integration tests · SQLite fixtures · GitHub Actions |

### Engineering principles

- **Offline-first.** Інтерфейс і збережені дані залишаються доступними без мережі, а синхронізація відновлюється після підключення.
- **Data isolation.** Академічні запити обмежуються відповідним факультетом і групою; приватні відповіді не мають потрапляти до спільного публічного кешу.
- **Safe releases.** Детермінована ідентичність SW-збірки, перевірка цілісності precache, резервне копіювання та контрольовані сценарії відкату.
- **Lean infrastructure.** Кешування спільних даних, індекси D1, обмежені фонові завдання та вимірюване споживання ресурсів.

<details>
<summary><strong>Free Tier: ресурсна модель</strong></summary>

Застосунок працює на Cloudflare Workers Free, D1 Free та Vercel Hobby (некомерційне використання).

Оцінка для типового сценарію змішаного 31-денного місяця, включно з новими встановленнями та оновленнями:

| Резерв ресурсів | Розрахункова місткість |
| :--- | ---: |
| 50% | 2 693 DAU |
| 30% | 3 771 DAU |
| Без резерву | 5 387 DAU |

DAU — унікальні активні користувачі за добу. Це синтетична модель, не підтверджене навантаження реальними користувачами та не SLA. Push має окремі, нижчі обмеження; актуальні квоти провайдерів і фактичний трафік можуть змінити оцінку.

[Методологія та capacity report](./docs/v5/FREE_TIER_CAPACITY_REPORT.md)

</details>

---

## Development

Вихідний код має пропрієтарну ліцензію. Нижче — інструкція для авторизованих учасників проєкту.

**Requirements:** Node.js 22.x (див. `.nvmrc`), npm.

```bash
npm ci
npm --prefix workers/api ci
npm run dev
```

Для роботи з API використовуй дозволене локальне або staging-середовище. Не підключай тестову збірку до production D1 і не додавай секрети до Git.

<details>
<summary><strong>Quality gates &amp; build</strong></summary>

```bash
npm run check:all  # typecheck, static gate, FE/BE tests, build
npm run test:unit
npm run test:api
npm run build
```

Публікація релізу потребує окремого погодження, перевірки CI, актуальних квот, резервної копії та плану rollback.

</details>

## Project documentation

| Engineering | Governance |
| :--- | :--- |
| [Documentation index](./docs/v5/DOCUMENTATION_INDEX.md) | [Privacy policy](./PRIVACY.md) |
| [Changelog](./CHANGELOG.md) | [Terms of use](./TERMS.md) |
| [Known issues](./docs/KNOWN_ISSUES.md) | [Security policy](./SECURITY.md) |
| [Capacity model](./docs/v5/FREE_TIER_CAPACITY_REPORT.md) | [Third-party notices](./THIRD_PARTY_NOTICES.md) |
| [Release history](https://github.com/Kokos96/uni-schedule/releases) | [Contributing](./CONTRIBUTING.md) |

Повідомлення про проблеми та вразливості — відповідно до [SECURITY.md](./SECURITY.md). Не публікуй токени, резервні копії або персональні дані у відкритих зверненнях.

---

## Independence & rights

Uni Schedule — незалежний некомерційний студентський проєкт, не офіційний продукт ЛНУ. Для остаточного підтвердження розкладу та академічних дат звертайся до [офіційного сайту університету](https://lnu.edu.ua/) та відповідного деканату.

Оригінальний код і матеріали проєкту захищені відповідно до [LICENSE](./LICENSE) і [COPYRIGHT.md](./COPYRIGHT.md). Сторонні компоненти та ресурси зберігають власні ліцензії.

<div align="center">

<br/>

### K96 LABS

**Designed & Engineered by K96 Labs**

© 2026 K96 Labs. All rights reserved.

</div>
