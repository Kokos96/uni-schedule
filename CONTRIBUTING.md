# Внесок у проєкт (Contributing) — Uni Schedule

**Designed & Engineered by K96 Labs**
`Copyright © 2026 Костянтин Чорний (K96 Labs). All rights reserved.`

> **Правовий статус:** Uni Schedule є пропрієтарним некомерційним проєктом (`All Rights Reserved`, див. [`LICENSE`](./LICENSE)). Подання Pull Request або Issue не надає ліцензії на стороннє розповсюдження коду.

## Повідомлення про помилки та пропозиції

- Помилки інтерфейсу, неточності розкладу або пропозиції покращення приймаються через [GitHub Issues](https://github.com/Kokos96/uni-schedule/issues).
- Для повідомлень про вразливості безпеки див. [`SECURITY.md`](./SECURITY.md).

## Вимоги до локального середовища

- **Node.js:** `22.23.5` (див. `.nvmrc`; дозволений діапазон `>=22.13.0 <23.0.0`).
- **Перевірки перед комітом:**

```bash
npm ci
npm --prefix workers/api ci
npm run check:all
```

Усі зміни повинні проходити:
- `npm run typecheck` (frontend)
- `npm run typecheck:api` (Cloudflare Worker)
- `npm run typecheck:tests` (тести та скрипти)
- `npm run lint:static` (static quality gate)
- `npm run test:unit` (frontend unit tests)
- `npm run test:api` (backend + Real SQLite 3 D1 tests)
- `npm run build` (Vite production build + SW SHA-256 precache manifest)
- `git diff --check` (без конфліктів та зайвих пробілів)

## Обмеження змін

- Не змінюйте production D1 або production deployments напряму без окремого release runbook.
- Не додавайте секрети, токени або персональні дані користувачів у репозиторій чи фікстури тестів.
- Не змінюйте ліцензійні повідомлення сторонніх компонентів у [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md).
