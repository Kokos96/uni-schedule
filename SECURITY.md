# Політика безпеки (Security Policy) — Uni Schedule

**Designed & Engineered by K96 Labs**
`Copyright © 2026 Костянтин Чорний (K96 Labs). All rights reserved.`

## Підтримувані версії

| Версія | Статус підтримки |
| --- | --- |
| `v5.0.0` (`SW43`) | Актуальний стабільний production |
| `v4.4.2` (`SW39`) | Історичний baseline (аварійний rollback виконується лише через сумісний артефакт із новою ревізією SW, без прямого повернення на сирий `SW39`) |
| `< 4.4.2` | Не підтримується |

## Як повідомити про вразливість

Якщо ви виявили вразливість безпеки (XSS, CSP bypass, IDOR, витік токенів, обхід rate limiting, некоректна ізоляція користувачів або D1):

1. **Не публікуйте** деталі експлойту у публічних GitHub Issues до усунення проблеми.
2. Повідомте автора напряму через Telegram `@kost99_99` (зазначений у розділі «Налаштування» застосунку) або через приватний канал GitHub Security Advisories (якщо активовано для репозиторію).
3. Додайте короткий опис проблеми, кроки відтворення та очікуваний вплив.

## Архітектурні заходи безпеки (`v5.0.0`)

- Суворий `Content-Security-Policy` у `vercel.json` із детермінованими `SHA-256` хешами скриптів (`0` `'unsafe-inline'`), HSTS preload, `X-Frame-Options: DENY`.
- Обов’язковий fail-closed `TOKEN_PEPPER` (`REQUIRE_TOKEN_PEPPER=true`) для `SHA-256` хешування токенів пристроїв.
- Ізоляція даних користувачів на рівні SQL (`WHERE user_id = ?`), ліміт `MAX_ACTIVE_DEVICES_PER_USER = 10` та захист від підміни push endpoint.
- Глобальний D1 rate limiting на всіх мутаціях (`POST`/`PUT`/`DELETE`), admin-маршрутах і `force=1` + fail-closed `503 DATABASE_UNAVAILABLE` при недоступності D1.
- Детальна документація безпеки: [`docs/v5/INDEPENDENT_SECURITY_REPORT.md`](./docs/v5/INDEPENDENT_SECURITY_REPORT.md).
