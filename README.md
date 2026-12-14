# Uni Schedule

Сучасний офлайн-орієнтований PWA-застосунок університетського розкладу для студентів ЛНУ імені Івана Франка (розклад занять, зимова сесія, відвідуваність, нотатки, дедлайни, резервне копіювання та Web Push-сповіщення).

> **Дисклеймер:** Неофіційний студентський проєкт. Офіційним джерелом розкладу та графіків сесії є вебпортал ЛНУ ім. Івана Франка (`lnu.edu.ua`, `dekanat.lnu.edu.ua`).

## Актуальний стан
- **Production (Live):** `v4.4.2` (`SW39`, `https://uni-schedule-opal.vercel.app`)
- **Pre-Release Candidate (`v5.0.0`):** готується на гілці `v5/final-release-preparation` (staging: `https://uni-schedule-q8jgokrhv-kokos96.vercel.app` + `https://uni-schedule-staging.lev68819.workers.dev`)
- **Цільова вартість інфраструктури:** `$0/month` (Cloudflare Workers Free + Cloudflare D1 Free + Vercel Hobby, некомерційне використання)

## Технологічний стек
- **Frontend:** React 19, TypeScript 5.9, Vite 8 (Rolldown), Tailwind CSS, Framer Motion, Phosphor Icons, Service Worker PWA
- **Backend:** Cloudflare Workers (TypeScript, zero third-party runtime dependencies)
- **Database:** Cloudflare D1 (SQLite 3, 13 additive migrations `0001`–`0013`)
- **Hosting:** Vercel Hobby (Static SPA) + Cloudflare Workers Free

## Локальна розробка та перевірки
Потрібен **Node.js `22.x`** (див. `.nvmrc` — `22.23.5`):

```bash
npm ci
npm --prefix workers/api ci

# Повна локальна перевірка (typecheck, test typecheck, API typecheck, static gate, 400 unit tests, Vite build)
npm run check:all

# Окремі команди
npm run dev          # Vite dev server
npm run test:unit    # Frontend unit tests (307 tests)
npm run test:api     # Backend + Real SQLite 3 D1 tests (93 tests)
npm run build        # Production build + SW precache manifest & SHA-256 hashes

# Калькулятор місткості Free Tier ($0/month)
node scripts/free-tier-capacity-calculator.mjs
```

## Документація
Повний каталог актуальної документації (архітектура, API, БД, деплой, rollback, безпека, тестування, Free Tier capacity, юридичні аспекти):
- **[Індекс документації (`docs/v5/DOCUMENTATION_INDEX.md`)](./docs/v5/DOCUMENTATION_INDEX.md)**
- **[Історія змін (`CHANGELOG.md`)](./CHANGELOG.md)**
- **[Відомі обмеження (`docs/KNOWN_ISSUES.md`)](./docs/KNOWN_ISSUES.md)**
- **[Ліцензії сторонніх компонентів (`THIRD_PARTY_NOTICES.md`)](./THIRD_PARTY_NOTICES.md)**
