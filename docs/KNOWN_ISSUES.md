# Відомі обмеження та актуальний стан (Known Limitations)

- **Оновлено:** `2026-12-15` (Pre-Release `v5.0.0`, гілка `v5/final-release-preparation`)
- **Production (Live):** `v4.4.2` / `SW39` / `a07777d`

---

## 1. Вирішені історичні зауваження (`v3.0.0` → `v5.0.0`)
Усі зауваження безпеки з історичного звіту `v3.0.0` (2026-11-19) **усунено локально та підтверджено на staging**:
- Атомарний `checkRateLimit` (`INSERT ... ON CONFLICT DO UPDATE ... RETURNING`) + гібридний in-isolate rate limiter для `GET`.
- Валідація `push_subscriptions` (allowlist провайдерів, довжини `p256dh`/`auth`, `409 CONFLICT` на ownership conflict).
- Fail-closed `REQUIRE_TOKEN_PEPPER=true` та очищений production `ALLOWED_ORIGINS` без `localhost`.
- Офіційне розділення production (`uni-schedule-db`) і staging (`uni-schedule-staging-db`).

---

## 2. Актуальні відомі обмеження (`v5.0.0`)

1. **Legacy iOS PWA Viewport (`H01`) — KNOWN PLATFORM LIMITATION:**
   - Старі інсталяції PWA на iOS можуть зберігати системний viewport-кеш; експерименти R1/R2/R3 закрито, примусове перевстановлення заборонено.
2. **Free Tier Push Notification Ceiling (`$0/month`):**
   - На Cloudflare Workers Free (`50` external subrequests/invocation, `MAX_PUSH_SUBREQUESTS_PER_TICK=40`) математична межа становить **120** одночасних підписників для `before_lesson` (`84` із 30% резервом) та **360** для `morning` (`252` із 30% резервом). Для більшої кількості підписників потрібен Workers Paid (`$5/міс`).
3. **Vercel Hobby Non-Commercial & Edge Requests Ceiling (`1M/міс`):**
   - Тариф Vercel Hobby дозволений **виключно для некомерційного використання**.
   - У змішаному 31-денному місяці (5% нових встановлень + 2 SW-релізи) рекомендована межа становить **~3,771 DAU** (30% резерв) / **5,387 DAU** max.
4. **Per-Isolate `GET` Rate Limiting:**
   - Для економії D1 writes (`100k/день`) ліміт для `GET`-запитів діє per-Worker-isolate (`60 req/min/IP`), а не глобально між PoP. Усі `POST`/`PUT`/`DELETE`, admin та `force=1` маршрути залишаються 100% глобально D1-захищеними.
5. **Service Worker Native Lifecycle (`V5-042`):**
   - Новий SW очікує підтвердження користувача (`SKIP_WAITING`) або закриття всіх вкладок; контрольований cutover `v39 → v40` виконується лише під час RC.
6. **Академічні джерела в карантині (`U59`):**
   - 2 курсові `.doc`-файли (`Hrafik-zal-klasyky-zyma_2026.doc`, `Hrafik-zal-mizhkult.-zyma_2026.doc`) без кодів груп та 64 неоднозначні комірки (`105` разом) залишаються в карантині до ручної верифікації.
7. **Незавершене фізичне тестування на iPhone (`PENDING`):**
   - Повний 10-кроковий чеклист фізичного iPhone QA (offline launch, Backup v3 / Safe Migration, update/rollback) очікує проходження власником на `https://uni-schedule-q8jgokrhv-kokos96.vercel.app`.
8. **Self-Hosted Fonts:**
   - Шрифти (`Inter`, `Literata`, `JetBrains Mono`) завантажуються через Google Fonts + SW-кеш; перехід на self-hosted `.woff2` відкладено до майбутнього релізу.
