/**
 * Canonical Release Metadata Catalog — Single Source of Truth for Uni Schedule.
 *
 * Shared across:
 * - Frontend («Що нового?», «Історія оновлень», offline fallback, installed version)
 * - Cloudflare Worker API (`GET /api/releases*`, protected release push dispatch)
 * - CLI release tool (`scripts/publish-release.ts`)
 */

import {
  INSTALLED_APP_VERSION,
  compareSemver,
  isValidSemver,
  parseSemver,
  type ReleaseEntry,
  type ReleasePublicationStatus,
} from './releaseMeta';

export {
  INSTALLED_APP_VERSION,
  compareSemver,
  isValidSemver,
  parseSemver,
  type ReleaseEntry,
  type ReleasePublicationStatus,
};

/**
 * Canonical catalog built exclusively from verified project releases and docs/releases/*.md.
 * Note: v4.3.2.1 remains `draft` with `publishedAt: null` until actual production publication.
 */
export const RELEASES_CATALOG: readonly ReleaseEntry[] = [
  {
    id: 'rel_5_2_0_rc_1',
    version: '5.2.0-rc.1',
    title: 'Uni Schedule 5.2.0 RC1',
    ukTitle: 'Надійніший офлайн-запуск',
    summary: 'Тестова збірка для перевірки оновлень і відновлення кешу.',
    publishedAt: null,
    publicationStatus: 'draft',
    features: [],
    improvements: [
      'Застосунок повторно використовує перевірені файли під час оновлення.',
      'Оптимізовано пошук груп і підготовку нагадувань.',
    ],
    fixes: ['Якщо файл запуску пошкоджено, можна повторити запуск після підключення до мережі.'],
    notificationTitle: 'Uni Schedule 5.2.0 RC1',
    notificationBody: 'Перевірка офлайн-запуску.',
  },
  {
    id: 'rel_5_1_0',
    version: '5.1.0',
    title: 'Uni Schedule v5.1.0 — Reliability and efficiency',
    ukTitle: 'Стабільніша синхронізація та пошук груп',
    summary: 'Стабільніша синхронізація відвідуваності, офлайн-змін і нагадувань.',
    publishedAt: '2026-12-19',
    publicationStatus: 'published',
    features: [],
    improvements: [
      'Під час пошуку групи список залишається над клавіатурою, навіть коли збігів мало.',
      'Зменшено кількість повторних звернень до бази під час підготовки нагадувань.',
    ],
    fixes: [
      'Виправлено пропуск відміток відвідуваності під час одночасних змін на різних пристроях.',
      'Після тривалої роботи офлайн позначки сесії синхронізуються частинами.',
    ],
    notificationTitle: 'Uni Schedule v5.1.0',
    notificationBody: 'Оновлено пошук груп і синхронізацію між пристроями.',
  },
  {
    id: 'rel_5_0_0',
    version: '5.0.0',
    title: 'Uni Schedule v5.0.0 — Final Architecture & Quality Release',
    ukTitle: 'Uni Schedule v5.0.0 — Архітектура, безпека та продуктивність',
    summary:
      'Масштабне оновлення архітектури, безпеки, Free Tier продуктивності, міжфакультетської ізоляції академічного календаря, резервного копіювання Backup v3 та керування пристроями. Designed & Engineered by K96 Labs.',
    publishedAt: '2026-12-15',
    publicationStatus: 'published',
    features: [
      'Дві чітко розмежовані дії очищення даних: лише на поточному пристрої або синхронізованих даних акаунта з явним підтвердженням (ВИДАЛИТИ), рекомендацією backup та захистом від відновлення застарілою синхронізацією.',
      'Керування пов’язаними пристроями (ліміт до 10 активних пристроїв, перегляд, відкликання доступу та атомарна заміна).',
      'Оновлений Backup v3 із відновленням (Merge / Replace / RecoverySafeMode) та розділ «Про застосунок» (K96 Labs, Конфіденційність, Умови користування, Ліцензії).',
      'Розширене покриття академічного календаря (423 підтверджені події сесії) зі строгою міжфакультетською ізоляцією.',
    ],
    improvements: [
      'Гібридний rate limiting та кешування в ізоляті Cloudflare Worker для стабільної роботи на Free Tier ($0/month) із мінімальним CPU та D1 навантаженням.',
      'Оновлений стек збірки (Vite 8, TypeScript 5.9, Wrangler 4), посилена CSP-політика з SHA-256 хешами та детермінована перевірка precache Service Worker v43.',
      'Оптимізовані індекси D1 (міграції 0012/0013) та надійна черга Web Push-сповіщень без втрати повідомлень.',
    ],
    fixes: [
      'Відновлено архівні записи історичних релізів v4.4.0 та v4.4.0.1 у хронології оновлень.',
      'Захист переходу академічного року 2026 → 2027 та коректна деградація при тимчасовій недоступності БД (HTTP 503).',
    ],
    notificationTitle: 'Uni Schedule v5.0.0',
    notificationBody:
      'Велике оновлення безпеки, продуктивності, академічного календаря, Backup v3 та керування пристроями. Designed & Engineered by K96 Labs.',
    githubReleaseUrl: 'https://github.com/Kokos96/uni-schedule/releases/tag/v5.0.0',
  },
  {
    id: 'rel_5_0_0_rc_1',
    version: '5.0.0-rc.1',
    title: 'Uni Schedule v5.0.0-rc.1 — Release Candidate',
    ukTitle: 'Кандидат у реліз v5.0.0 — Архітектура, безпека та Free Tier',
    summary:
      'Комплексна архітектурна та безпекова модернізація, Free Tier оптимізація Cloudflare Workers/D1, розмежування локального та акаунт-очищення, керування пристроями та юридична інформація в застосунку.',
    publishedAt: null,
    publicationStatus: 'draft',
    features: [
      'Дві чітко розмежовані дії очищення даних: лише на поточному пристрої або синхронізованих даних акаунта з явним підтвердженням і захистом від відновлення застарілою синхронізацією.',
      'Керування пов’язаними пристроями (ліміт до 10 активних пристроїв, перегляд та відкликання доступу в Налаштуваннях).',
      'Розділ «Про застосунок» із інформацією про версію, авторство, конфіденційність, умови користування, ліцензії та дисклеймер ЛНУ.',
    ],
    improvements: [
      'Гібридний rate limiting та публічний кеш в ізоляті Cloudflare Worker (−100% D1 записів на read-only GET та −83.8% P50 CPU на staging).',
      'Міжфакультетська ізоляція академічного календаря, scoped-кеш v2 та оптимізована робота D1-черги сповіщень.',
      'Оновлений стек збірки (Vite 8, TypeScript 5.9, Wrangler 4) та посилена CSP-політика з SHA-256 хешами.',
    ],
    fixes: [
      'Відновлено архівні записи історичних релізів v4.4.0 та v4.4.0.1 у хронології оновлень.',
      'Покращено деградацію при недоступності D1 (HTTP 503 DATABASE_UNAVAILABLE замість 500).',
    ],
    notificationTitle: 'Uni Schedule v5.0.0-rc.1',
    notificationBody: 'Кандидат у реліз v5.0.0 — безпека, стабільність та оптимізація.',
  },
  {
    id: 'rel_4_4_2',
    version: '4.4.2',
    title: 'Uni Schedule v4.4.2 — Final Winter Polish',
    ukTitle: 'Фінальне зимове полірування інтерфейсу та жестів',
    summary:
      'Універсальний swipe-to-dismiss для всіх нижніх мобільних панелей та узгоджена адаптивна композиція різдвяного splash-екрана.',
    publishedAt: '2026-12-07',
    publicationStatus: 'published',
    features: [],
    improvements: [
      'Усі мобільні нижні панелі (Зимова сесія, деталі пари/іспиту, Що нового, Історія оновлень, форми та селектори) підтримують плавний нативний direct-manipulation swipe-to-dismiss без конфлікту зі скролом.',
      'Узгоджено верхній та нижній декор різдвяного запуску (ChristmasMagicSplash): верхні гілки й гірлянди враховують safe-area, а ялинки посаджені безпосередньо на снігові замети без проміжку.',
    ],
    fixes: [
      'Усунуто «підвішений» зазор між ялинками та сніговим покривом у нижній композиції splash-екрана.',
      'Опущено верхні хвойні гілки та гірлянди splash-екрана нижче системної області статус-бара без непрозорих смуг та обрізань.',
    ],
    notificationTitle: 'Uni Schedule v4.4.2 — Final Winter Polish',
    notificationBody:
      'Плавний інтерактивний swipe-to-dismiss для нижніх панелей і вирівняна зимова композиція запуску.',
    githubReleaseUrl: 'https://github.com/Kokos96/uni-schedule/releases/tag/v4.4.2',
  },
  {
    id: 'rel_4_4_1',
    version: '4.4.1',
    title: 'Uni Schedule v4.4.1 — Winter Stability Update',
    ukTitle: 'Стабілізаційне оновлення Winter Stability Update',
    summary:
      'Покращення стабільності оновлень PWA, безпечне позиціонування плашки оновлення на iOS, надійний офлайн-режим та збереження різдвяного оформлення.',
    publishedAt: '2026-12-07',
    publicationStatus: 'published',
    features: [],
    improvements: [
      'Стабілізовано механізм виявлення та застосування оновлень Service Worker (SW v36) із коректним очищенням застарілих кешів та збереженням офлайн-роботи.',
      'Збережено різдвяне оформлення Christmas Signature Edition, снігопад, гірлянди, палітри, класичні теми та desktop-композицію.',
    ],
    fixes: [
      'Виправлено позиціонування плашки «Доступне оновлення версії» відносно safe area та Dynamic Island на iOS (H01-UPDATE-01).',
      'Усунуто повторну появу банера оновлення та передчасні перезавантаження під час splash-анімації (H01-UPDATE-02).',
    ],
    notificationTitle: 'Uni Schedule v4.4.1 — Winter Stability Update',
    notificationBody:
      'Покращення стабільності оновлень, позиціонування плашки на iOS та надійний офлайн-режим.',
    githubReleaseUrl: 'https://github.com/Kokos96/uni-schedule/releases/tag/v4.4.1',
  },
  {
    id: 'rel_4_4_0_1',
    version: '4.4.0.1',
    title: 'Christmas Experience Hotfix',
    ukTitle: 'Стабілізація різдвяного оформлення та взаємодій',
    summary: 'Виправлення відліку часу, незалежні сезонні ефекти, адаптивний запуск, декор усіх основних розділів і стабілізація навігації.',
    publishedAt: '2026-12-03',
    publicationStatus: 'published',
    features: [],
    improvements: ['Незалежні налаштування снігопаду, гірлянд та інших святкових анімацій.', 'Адаптивна композиція запуску та узгоджений статичний декор мобільних і desktop-екранів.'],
    fixes: ['Секундний відлік до першої пари.', 'Розгортання викладачів та аудиторій, гістерезис нижньої навігації й посилена обробка відновлення снігопаду після повернення до застосунку.'],
    notificationTitle: 'Uni Schedule v4.4.0.1',
    notificationBody: 'Christmas Experience Hotfix',
    githubReleaseUrl: 'https://github.com/Kokos96/uni-schedule/releases/tag/v4.4.0.1',
  },
  {
    id: 'rel_4_4_0',
    version: '4.4.0',
    title: 'Uni Schedule v4.4.0 — Christmas Signature Edition',
    ukTitle: 'Різдвяно-новорічне оформлення Christmas Signature Edition',
    summary:
      'Святкова тема Christmas Signature Edition із динамічною зміною атмосфери протягом доби (Midnight Blue → Winter Blue → Purple → Burgundy), анімованими гірляндами, снігопадом та миттєвим поверненням до класичного дизайну.',
    publishedAt: '2026-12-03',
    publicationStatus: 'published',
    features: [
      'Динамічна різдвяна атмосфера (Dynamic Christmas Ambience): плавна OKLab-інтерполяція палітр за локальним часом доби (Магічна ніч, Зимовий день, Святковий вечір, Різдвяний вечір Бургунді) для Темної та Світлої тем.',
      'Сезонний рушій оформлення: режими «Автоматично» (1 грудня — 14 січня з автоповерненням класики 15 січня), «Святкове оформлення», «Класичне оформлення» та кнопка швидкого повернення «Повернути класичний дизайн».',
      'Анімовані неонові різдвяні гірлянди з фігурними лампочками, оптимізований Canvas-снігопад зі сніжинками (4 рівні інтенсивності) та органічні снігові замети на картках і BottomNav.',
      'Мальована анімована сцена Санти біля каміна у віджеті канікул, desktop-адаптація та карамельні індикатори прогресу.',
      'Вибір святкової палітри в Налаштуваннях («Динамічна», «Магічна ніч», «Різдвяний вечір») з живим попереднім переглядом.',
    ],
    improvements: [
      'Святкова адаптація запуску Hybrid #25 у стилі Magic Christmas Night із сосновими гілками, гірляндою, золотим кільцем, зірками та засніженими ялинками зі збереженням плавного переходу до реальної дати.',
      'Органічні снігові замети на головних картках, святкове оформлення нижньої панелі навігації (BottomNav) та оновлений різдвяний логотип.',
      'Повна підтримка Reduced Motion, автоматична пауза анімацій у фоні та оновлений Service Worker v22 для офлайн-роботи.',
    ],
    fixes: [],
    notificationTitle: 'Uni Schedule v4.4.0 — Christmas Signature Edition',
    notificationBody:
      'Різдвяні теми Midnight Blue та Frosted Light, неонові гірлянди, снігопад і святкова анімація запуску.',
    githubReleaseUrl: 'https://github.com/Kokos96/uni-schedule/releases/tag/v4.4.0',
  },
  {
    id: 'rel_4_3_4_1',
    version: '4.3.4.1',
    title: 'Academic UX Hotfix',
    ukTitle: 'Академічний календар у Довіднику та виправлення сесії',
    summary:
      'Прибрано зайві кнопки «План сесії», додано повний розділ «Академічний календар» у Довіднику, виправлено порожні дні екзаменаційної сесії, відліки та формулювання покриття.',
    publishedAt: '2026-11-30',
    publicationStatus: 'published',
    githubReleaseUrl: 'https://github.com/Kokos96/uni-schedule/releases/tag/v4.3.4.1',
    features: [
      'Новий розділ «Академічний календар» у вкладці «Довідник»: маршрут семестру, прогрес заліків та іспитів, академічна шкала, джерела й покриття на спільному стані відміток.',
    ],
    improvements: [
      'Прибрано дубльовану кнопку «План сесії» з розкладу та карток канікул — контекстна панель сесії й нижній лист працюють без зайвого візуального шуму.',
      'Оновлено картку «Святкова перерва» у стилі зимових канікул із датами та наступним підтвердженим етапом.',
      'Уточнено формулювання часткового покриття джерел факультету без хибної тривоги щодо підтверджених подій групи.',
      'Оновлено Service Worker до v21.',
    ],
    fixes: [
      'Порожні дні під час екзаменаційної сесії (наприклад 21–22 грудня, 7 січня) більше не показують «Розклад недоступний», а чесно розрізняють вільний день сесії, неповне покриття й помилку мережі.',
      'Узгоджено відлік днів до початку сесії та наступну незавершену подію для поточної, історичних і майбутніх дат.',
    ],
    notificationTitle: 'Uni Schedule v4.3.4.1',
    notificationBody:
      'Повний Академічний календар у Довіднику, чистіший екран розкладу та виправлення днів екзаменаційної сесії.',
  },
  {
    id: 'rel_4_3_4',
    version: '4.3.4',
    title: 'Academic Experience & Historical Attendance',
    ukTitle: 'Зручніша сесія та історія відвідуваності',
    summary: 'Компактний огляд зимової сесії, план у нижній панелі та доступ до збережених історичних відміток.',
    publishedAt: '2026-11-30',
    publicationStatus: 'published',
    githubReleaseUrl: 'https://github.com/Kokos96/uni-schedule/releases/tag/v4.3.4',
    features: [
      'План зимової сесії відкривається у нижній панелі; у розкладі з’являється лише доречний компактний огляд.',
      'Збережені відмітки зі старого розкладу доступні під час перегляду минулих дат.',
    ],
    improvements: [
      'Оновлено відображення заліків, іспитів, канікул і періодів перескладань.',
      'Вибіркову дисципліну «Людина і космос» можна обрати за підтвердженим каталогом без вигаданих занять.',
      'Уточнено, які дані зберігаються на пристрої, синхронізуються та входять до резервної копії.',
      'Оновлено Service Worker до v20 для офлайн-доступу після оновлення застосунку.',
    ],
    fixes: [
      'Виправлено перемикання між минулими датами та доступ до подій сесії поза звичайним семестровим розкладом.',
      'Після особистої відмітки про складання наступна незавершена подія оновлюється одразу.',
    ],
    notificationTitle: 'Uni Schedule v4.3.4 — Сесія та історія',
    notificationBody: 'Зручніший план сесії, точніша історія відвідуваності та покращений офлайн-доступ.',
  },
  {
    id: 'rel_4_3_3',
    version: '4.3.3',
    title: 'Academic Calendar & Winter Session',
    ukTitle: 'Академічний календар та зимова сесія 2026/2027',
    summary:
      'Uni Schedule тепер відображає офіційний розклад зимової сесії (заліки, іспити, канікули, перескладання та початок весняного семестру), особистий прогрес складання і нагадування про сесію.',
    publishedAt: '2026-11-29',
    publicationStatus: 'published',
    githubReleaseUrl: 'https://github.com/Kokos96/uni-schedule/releases/tag/v4.3.3',
    features: [
      'Академічний календар 2026/2027: інтеграція офіційного наказу ректора ЛНУ № 1403 (святкова перерва, зимові канікули, перескладання форма № 2 та «К», початок 2-го семестру) і перевірених розкладів заліків та іспитів 14 факультетів ЛНУ (556+ груп, 3 100+ подій).',
      'Компактна картка «Зимова сесія» у розкладі з відліком до найближчої події, прогресом складання та чесним інформуванням для факультетів, чий розклад ще не опубліковано.',
      'Картка деталей події з офіційним джерелом, датою перевірки та особистою відміткою «Позначити як складено» (окремо від статистики відвідуваності, з офлайн-збереженням та синхронізацією).',
      'Налаштовувані Push-нагадування про сесію (іспит за 24 год і за 1 год, залік напередодні, консультації та зміни розкладу) без фіктивних нагадувань, коли час уточнюється.',
    ],
    improvements: [
      'Оновлено Service Worker до v19 для швидкого й безпечного оновлення PWA.',
      'Додано компактні доступні індикатори відвідуваності (колір + іконка) у тижневій сітці WeekGrid.',
      'Додано профільну вибірку /api/academic/calendar, /api/academic/sources та /api/academic/completions у Cloudflare Worker API.',
    ],
    fixes: [
      'Історична відвідуваність: єдиний механізм зіставлення (Unified Attendance Resolution) тепер автоматично відображає раніше встановлені відмітки за вересень–листопад у режимах «День», «Тиждень» та деталях пари без дублювання при редагуванні.',
      'Дні зимової сесії з офіційними іспитами чи заліками більше не відображаються як «Розклад недоступний», навіть коли звичайні пари вже завершилися.',
    ],
    notificationTitle: 'Uni Schedule v4.3.3 — Зимова сесія',
    notificationBody:
      'Додано академічний календар, розклад заліків та іспитів зимової сесії 2026/2027, особистий прогрес і нагадування.',
  },
  {
    id: 'rel_4_3_2_1',
    version: '4.3.2.1',
    title: 'Full Semester History',
    ukTitle: 'Історія розкладу за весь семестр',
    summary:
      'Додано універсальне on-demand завантаження історії розкладу за весь осінній семестр із 1 вересня 2026 для будь-якої підтримуваної групи, ручне завантаження в налаштуваннях та оптимізовану видачу активного вікна API.',
    publishedAt: '2026-11-29',
    publicationStatus: 'published',
    githubReleaseUrl: 'https://github.com/Kokos96/uni-schedule/releases/tag/v4.3.2.1',
    features: [
      'On-demand історія семестру: перехід на будь-яку минулу дату з 01.09.2026 автоматично довантажує відповідний місяць із офіційного джерела деканату ЛНУ та кешує його в D1 і локально.',
      'Опція «Завантажити історію семестру» у Налаштуваннях із прогресом, відображенням доступного періоду та можливістю повтору після збою.',
      'Підтримка офлайн-перегляду завантаженої історії в режимах «День» і «Тиждень» без перезапису актуального вікна розкладу.',
    ],
    improvements: [
      'Розділено стандартний /api/schedule (компактне активне вікно) та /api/schedule/history (історичні місячні чанки з дедуплікацією паралельних запитів).',
      'Додано модуль меж навчального семестру (academicCalendar.ts), готовий до майбутнього Academic Calendar Engine.',
      'Оновлено Service Worker до v18 для коректного оновлення фронтенду.',
    ],
    fixes: [
      'Чесне відстеження окремих завантажених діапазонів (coveredRanges) без фіктивного покриття прогалин і чітке розрізнення дня без пар від незавантаженої історії.',
    ],
    notificationTitle: 'Uni Schedule v4.3.2.1',
    notificationBody:
      'Тепер доступний перегляд історії розкладу за весь семестр із 1 вересня 2026 онлайн та офлайн для будь-якої групи.',
  },
  {
    id: 'rel_4_3_2',
    version: '4.3.2',
    title: 'Stability & Offline Recovery',
    ukTitle: 'Стабільність, офлайн-режим та історія розкладу',
    summary:
      'Відновлено повноцінну офлайн-роботу всіх вкладок PWA, збереження історії минулих тижнів розкладу, повну історію відвідуваності за замовчуванням та виправлено iOS PWA і серверні оптимізації.',
    publishedAt: '2026-11-29',
    publicationStatus: 'published',
    githubReleaseUrl: 'https://github.com/Kokos96/uni-schedule/releases/tag/v4.3.2',
    features: [
      'Повноцінний офлайн-режим (SW v17): усі JS/CSS чанки включно з лінивими вкладками прекешуються атомарно при встановленні; додано індикатор готовності до офлайн-роботи.',
      'Збереження історії минулих тижнів розкладу під час синхронізації нових періодів у D1 та локальному кеші.',
    ],
    improvements: [
      'Статистика відвідуваності тепер за замовчуванням показує всю історію (фільтр «Лише пари поточного профілю» залишено опційним зі збереженням вибору).',
      'Покращено стабільність BottomNav на iOS при зміні налаштувань і viewport, усунуто випадковий double-tap zoom (зі збереженням pinch-to-zoom), збільшено нижні відступи та оновлено статус-бар для Dynamic Island.',
      'Прозорі категорії при підключенні Push («Новини та оновлення» увімкнені за замовчуванням для нових підписок зі збереженням явного opt-out).',
      'Оптимізація п’ятничного Cron-планувальника (O1) та вимкнення idle staging Cron (O2) — суттєве зниження D1 Reads.',
    ],
    fixes: [
      'Виправлено втрату минулих тижнів розкладу («Ця дата поза завантаженим періодом») після оновлення 2-тижневого вікна ЛНУ.',
      'Виправлено приховування історичних та legacy-записів відвідуваності у статистиці.',
      'Виправлено п’ятничний запит weekRes у scheduler.ts, який виконувався поза часовим вікном п’ятничного підсумку.',
    ],
    notificationTitle: 'Uni Schedule v4.3.2',
    notificationBody:
      'Повноцінний офлайн-режим усіх вкладок, збереження історії минулих тижнів розкладу, вся історія відвідуваності та фікси iOS PWA.',
  },
  {
    id: 'rel_4_3_1',
    version: '4.3.1',
    title: 'Signature Animation Correction',
    ukTitle: 'Покращена анімація запуску',
    summary:
      'Ми вдосконалили фірмову анімацію запуску Uni Schedule. Оновлено рух календаря, хвильове відкриття інтерфейсу, появу нижньої навігації та оптимізовано плавність анімації.',
    publishedAt: '2026-11-26',
    publicationStatus: 'published',
    features: [],
    improvements: [
      'Точніше відтворення Signature Calendar Reveal (Hybrid №25).',
      'Плавніший морфінг сонця в календарну дату.',
      'Безперервний перехід календаря у справжній інтерфейс без дублювання.',
      'Покращена синхронізація хвилі розкриття та появи нижньої навігації.',
      'Оптимізована продуктивність анімації (єдиний timeline без покадрових React setState).',
      'Покращене початкове відображення фону під час запуску.',
    ],
    fixes: [],
    notificationTitle: 'Uni Schedule v4.3.1',
    notificationBody:
      'Покращена фірмова анімація запуску: плавніший перехід календаря, оновлена хвиля та нижня навігація.',
    githubReleaseUrl: 'https://github.com/Kokos96/uni-schedule/releases/tag/v4.3.1',
  },
  {
    id: 'rel_4_3_0',
    version: '4.3.0',
    title: 'Experience & Communication Update',
    ukTitle: 'Оновлення інтерфейсу та нові можливості зв’язку',
    summary:
      'Uni Schedule отримав нову фірмову анімацію запуску Signature Calendar Reveal, зв’язок із розробником у Telegram, перегляд історії оновлень, вікно «Що нового?» та окремі push-сповіщення про вихід наступних версій.',
    publishedAt: '2026-11-26',
    publicationStatus: 'published',
    features: [
      'Фірмова 3-секундна анімація запуску Signature Calendar Reveal із реальною датою дня та плавним розкриттям розкладу.',
      'Зв’язок із розробником у Telegram (@kost99_99) прямо з налаштувань застосунку.',
      'Вікно «Що нового?» для зручного перегляду змін після оновлення.',
      'Історія версій Uni Schedule з офлайн-доступом до попередніх релізів.',
      'Окремий перемикач «Новини та оновлення» для push-сповіщень про нові версії.',
    ],
    improvements: [
      'Синхронізована поява BottomNav і підтримка prefers-reduced-motion під час запуску.',
      'Захист від повторної доставки push-сповіщень про один і той самий реліз.',
      'Безпечне відкриття деталей релізу напряму після натискання на сповіщення.',
    ],
    fixes: [],
    notificationTitle: 'Uni Schedule v4.3.0',
    notificationBody:
      'Нова анімація запуску, історія оновлень, зв’язок із розробником та сповіщення про нові версії. Дізнайся, що нового!',
    githubReleaseUrl: 'https://github.com/Kokos96/uni-schedule/releases/tag/v4.3.0',
  },
  {
    id: 'rel_4_2_1',
    version: '4.2.1',
    title: 'Academic Schedule Integrity Update',
    ukTitle: 'Точність академічного розкладу та мовні підгрупи',
    summary:
      'Усунуто відображення зайвих паралельних пар у збірних мовних групах та додано персоналізацію підгруп і викладачів.',
    publishedAt: '2026-11-26',
    publicationStatus: 'published',
    features: [
      'Динамічний вибір мовних та паралельних підгруп (наприклад, перша й друга іноземна мова) у профілі.',
      'Швидкий перемикач «Перевірити заміни» у денному розкладі для перегляду прихованих паралельних занять.',
    ],
    improvements: [
      'Узгоджена фільтрація паралельних підгруп у Day View, Week View, офлайн-кеші та Push-сповіщеннях.',
      'Автоматичний захист від зникнення пар при заміні викладача.',
    ],
    fixes: [
      'Виправлено надлишкове відображення паралельних пар для ІНА-35с, ІНА-34с, ІНА-36с та ФЕП-13с.',
      'Збережено зворотну сумісність профілю та історії відвідуваності.',
    ],
    notificationTitle: 'Uni Schedule v4.2.1',
    notificationBody:
      'Додано вибір мовних і паралельних підгруп та швидку перевірку замін викладачів.',
    githubReleaseUrl: 'https://github.com/Kokos96/uni-schedule/releases/tag/v4.2.1',
  },
  {
    id: 'rel_4_2_0',
    version: '4.2.0',
    title: 'Premium Experience Update',
    ukTitle: 'Оновлена мобільна навігація та плавність інтерфейсу',
    summary:
      'Покращено роботу на iPhone, додано плавну нижню навігацію, що реагує на прокручування, та оновлено списки вибору факультету й групи.',
    publishedAt: '2026-11-26',
    publicationStatus: 'published',
    features: [
      'Оновлені списки вибору факультету, спеціальності та групи у зручному нижньому меню.',
      'Нижня навігація, що плавно компактно змінюється під час прокручування.',
    ],
    improvements: [
      'Усунуто автоматичний зум полів вводу на iPhone та покращено поведінку клавіатури.',
      'Оновлено фірмову заставку запуску для світлої та темної тем.',
    ],
    fixes: [
      'Виправлено перекриття випадаючих списків сусідніми картками в налаштуваннях.',
    ],
    notificationTitle: 'Uni Schedule v4.2.0',
    notificationBody: 'Оновлена мобільна навігація, покращені списки вибору та плавний запуск.',
    githubReleaseUrl: 'https://github.com/Kokos96/uni-schedule/releases/tag/v4.2.0',
  },
  {
    id: 'rel_4_1_1',
    version: '4.1.1',
    title: 'Academic Reliability Update',
    ukTitle: 'Надійність академічного каталогу та активації груп',
    summary:
      'Посилено фільтрацію факультетів і спеціальностей та стабілізовано завантаження розкладу груп.',
    publishedAt: '2026-11-25',
    publicationStatus: 'published',
    features: [
      'Окремий режим глобального пошуку груп по університету.',
    ],
    improvements: [
      'Точніша фільтрація груп за факультетом та спеціальністю.',
      'Стабільніша активація розкладу без зайвих повторних запитів.',
    ],
    fixes: [
      'Виправлено появу сторонніх груп у фільтрах факультетів.',
    ],
    notificationTitle: 'Uni Schedule v4.1.1',
    notificationBody: 'Покращено точність каталогу факультетів та надійність завантаження груп.',
    githubReleaseUrl: 'https://github.com/Kokos96/uni-schedule/releases/tag/v4.1.1',
  },
  {
    id: 'rel_4_1_0',
    version: '4.1.0',
    title: 'Motion & Native Interaction',
    ukTitle: 'Плавна анімація та нативна взаємодія',
    summary:
      'Оновлено іконки, перемикання вкладок та адаптивну нижню панель навігації.',
    publishedAt: '2026-11-25',
    publicationStatus: 'published',
    features: [],
    improvements: [
      'Усунуто вертикальні стрибки індикаторів та скролу при перемиканні вкладок.',
      'Узгоджено набір іконок та динамічну мобільну панель навігації.',
    ],
    fixes: [],
    notificationTitle: 'Uni Schedule v4.1.0',
    notificationBody: 'Плавніше перемикання вкладок та оновлена нижня навігація.',
    githubReleaseUrl: 'https://github.com/Kokos96/uni-schedule/releases/tag/v4.1.0',
  },
  {
    id: 'rel_4_0_0',
    version: '4.0.0',
    title: 'Native Mobile Experience & Academic Profiles',
    ukTitle: 'Академічні профілі та мобільний досвід',
    summary:
      'Додано онбординг першого запуску, підтримку кафедр для живих груп та оновлений мобільний інтерфейс.',
    publishedAt: '2026-11-25',
    publicationStatus: 'published',
    features: [
      'Онбординг першого запуску для швидкого вибору університету та групи.',
      'Підтримка поділу за кафедрами (СП / ОІТ / РКС / РКТ) у живих розкладах.',
    ],
    improvements: [
      'Покращений пошук академічних груп.',
    ],
    fixes: [],
    notificationTitle: 'Uni Schedule v4.0.0',
    notificationBody: 'Академічні профілі, онбординг та оновлений мобільний інтерфейс.',
    githubReleaseUrl: 'https://github.com/Kokos96/uni-schedule/releases/tag/v4.0.0',
  },
];

/**
 * Returns releases sorted newest-first by strict SemVer.
 * By default returns only `published` releases (hides unpublished `draft` release candidates).
 */
export function getReleases(
  options: { includeDraft?: boolean; catalog?: readonly ReleaseEntry[] } = {}
): ReleaseEntry[] {
  const source = options.catalog ?? RELEASES_CATALOG;
  const filtered = options.includeDraft
    ? [...source]
    : source.filter((r) => r.publicationStatus === 'published');
  return filtered.sort((a, b) => compareSemver(b.version, a.version));
}

export function getPublishedReleases(catalog: readonly ReleaseEntry[] = RELEASES_CATALOG): ReleaseEntry[] {
  return getReleases({ includeDraft: false, catalog });
}

export function getLatestPublishedRelease(
  catalog: readonly ReleaseEntry[] = RELEASES_CATALOG
): ReleaseEntry | null {
  return getPublishedReleases(catalog)[0] ?? null;
}

export function getReleaseByVersion(
  version: string,
  options: { includeDraft?: boolean; catalog?: readonly ReleaseEntry[] } = {}
): ReleaseEntry | null {
  const clean = version.trim().replace(/^v/i, '');
  if (!isValidSemver(clean)) return null;
  const list = getReleases(options);
  return list.find((r) => r.version === clean) ?? null;
}

export function buildReleaseNotificationPayload(release: ReleaseEntry): {
  title: string;
  body: string;
  tag: string;
  url: string;
} {
  const title = (release.notificationTitle || `Uni Schedule v${release.version}`).slice(0, 80);
  const body = (release.notificationBody || release.summary).slice(0, 180);
  return {
    title,
    body,
    tag: `release-${release.version}`,
    url: `/?view=release&version=${encodeURIComponent(release.version)}`,
  };
}
