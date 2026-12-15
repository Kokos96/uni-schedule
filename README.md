<p align="center">
  <img src="./public/icons/icon-192.png" alt="Uni Schedule" width="84" height="84" />
</p>

<h1 align="center">Uni Schedule</h1>

<p align="center">
  <strong>Офлайн-орієнтований PWA-застосунок університетського розкладу для студентів ЛНУ імені Івана Франка</strong><br/>
  Розклад занять · Зимова сесія · Відвідуваність · Нотатки · Дедлайни · Резервне копіювання · Web Push
</p>

<p align="center">
  <em>Designed &amp; Engineered by K96 Labs</em>
</p>

---

> **Дисклеймер:** Незалежний некомерційний студентський проєкт. Застосунок **не є офіційним продуктом** Львівського національного університету імені Івана Франка (ЛНУ). Офіційним джерелом розкладу та графіків сесії залишається портал університету (`lnu.edu.ua`, `dekanat.lnu.edu.ua`).

## Статус релізів

| Канал | Версія | Service Worker | Середовище |
| --- | --- | --- | --- |
| **Production (Live)** | `v4.4.2` | `SW39` | https://uni-schedule-opal.vercel.app |
| **Release Candidate** | `v5.0.0-rc.1` | `SW40` | Гілка `v5/release-candidate` (staging перевірено; production cutover очікує фінального рішення власника) |

## Основні можливості

- **Розклад занять (Day / Week / Live):** підтримка підгруп, кафедр, вибіркових дисциплін, паралельних груп, точних дат та історії семестру.
- **Академічний календар і сесія:** перегляд заліків, іспитів, перескладань і канікул з ізоляцією за факультетом і групою.
- **Відвідуваність, нотатки та дедлайни:** локальне зберігання нотаток і дедлайнів + офлайн-перша синхронізація відвідуваності й відміток сесії між пристроями.
- **PWA та офлайн-робота:** детермінований Service Worker із `SHA-256` перевіркою precache, збереженням активних вкладок під час оновлень та контрольованим rollback.
- **Резервні копії (Backup JSON v3) та контроль даних:** локальний експорт/імпорт (Merge/Replace), окреме очищення лише на пристрої та захищене видалення синхронізованих даних акаунта.
- **Керування пристроями та Web Push:** до 10 активних пристроїв на акаунт, відкликання старих пристроїв і нагадування про пари.

## Архітектура та стек

- **Frontend:** React 18, TypeScript 5.9, Vite 8 (Rolldown), Tailwind CSS, Framer Motion, Phosphor Icons, Service Worker PWA.
- **Backend API:** Cloudflare Workers (TypeScript, нуль сторонніх runtime npm-залежностей).
- **Database:** Cloudflare D1 (SQLite 3, 13 адитивних міграцій `0001`–`0013`).
- **Інфраструктура та бюджет:** орієнтовано на `$0/month` (Cloudflare Workers Free + D1 Free + Vercel Hobby, некомерційне використання). Розрахункова місткість Free Tier є оціночною моделлю з резервом і не становить SLA чи гарантії провайдерів (див. [`docs/v5/FREE_TIER_CAPACITY_REPORT.md`](./docs/v5/FREE_TIER_CAPACITY_REPORT.md)).

## Локальний запуск і перевірка

Потрібен **Node.js `22.x`** (зафіксовано в `.nvmrc`: `22.23.5`):

```bash
npm ci
npm --prefix workers/api ci

# Повний локальний цикл перевірки (typechecks, static quality gate, unit + SQLite D1 тести, production build)
npm run check:all

# Окремі команди
npm run dev          # Локальний Vite dev server
npm run test:unit    # Frontend unit tests
npm run test:api     # Backend + Real SQLite 3 D1 tests
npm run build        # Production build + SW precache manifest & SHA-256 hashes
```

## Документація, приватність та безпека

- **Індекс технічної документації:** [`docs/v5/DOCUMENTATION_INDEX.md`](./docs/v5/DOCUMENTATION_INDEX.md)
- **Історія змін:** [`CHANGELOG.md`](./CHANGELOG.md)
- **Відомі обмеження:** [`docs/KNOWN_ISSUES.md`](./docs/KNOWN_ISSUES.md)
- **Політика конфіденційності:** [`PRIVACY.md`](./PRIVACY.md)
- **Умови користування:** [`TERMS.md`](./TERMS.md)
- **Політика безпеки:** [`SECURITY.md`](./SECURITY.md)
- **Ліцензії сторонніх компонентів:** [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md)
- **Внесок у проєкт:** [`CONTRIBUTING.md`](./CONTRIBUTING.md)

## Авторство та ліцензія

**Designed & Engineered by K96 Labs**
**© 2026 K96 Labs. All rights reserved.**

Власний вихідний код і матеріали проєкту захищені пропрієтарною ліцензією — див. [`LICENSE`](./LICENSE) та [`COPYRIGHT.md`](./COPYRIGHT.md).
