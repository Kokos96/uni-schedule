# U59 • ЛНУ • локальний зріз 14.12.2026

19 факультетів у реєстрі джерел, ще 4 підрозділи адаптера. Усі інвентаризовано. І та З означають кількість імпортованих іспитів та заліків за власником події. API рахує групи за факультетом запиту. Числа не доводять повноти або поточної публікації.

|ID|Підрозділ / джерело|Файли|І / З|Групи БД|API груп|UI та офлайн / не перевірено в UI|Статус|
|---|---|---|---|---|---|---|---|
|1001|[Біологічний факультет](https://bioweb.lnu.edu.ua/students/rozklad-ispytiv)|2 docx, xls|0 / 66|3|3|— / 3|UNSUPPORTED_FORMAT|
|1002|[Географічний факультет](https://geography.lnu.edu.ua/students/rozklad-ispytiv-2)|10 pdf, xlsx|126 / 206|64|64|— / 64|PARTIALLY_VERIFIED|
|1003|[Геологічний факультет](https://geology.lnu.edu.ua/students/rozklad-zanyat_2)|3 pdf|0 / 45|12|12|— / 12|PARTIALLY_VERIFIED|
|1004|[Економічний факультет](https://econom.lnu.edu.ua/students/schedule)|11 pdf|263 / 42|82|82|— / 82|PARTIALLY_VERIFIED|
|1005|[Факультет електроніки та комп'ютерних технологій](https://electronics.lnu.edu.ua/students/rozklad-format-pdf/)|6 pdf|148 / 213|59|66|ФЕП-33с / 65|PARTIALLY_VERIFIED|
|1006|[Факультет журналістики](https://journ.lnu.edu.ua/students/rozklad-ispytiv)|5 doc, docx|42 / 0|13|13|— / 13|UNSUPPORTED_FORMAT|
|1007|[Факультет іноземних мов](https://lingua.lnu.edu.ua/students/navchalni-plany)|11 doc, docx|0 / 14|6|85|ІНА-35с, ІНАМ-21с / 83|PUBLISHED_BUT_MISSING|
|1008|[Історичний факультет](https://clio.lnu.edu.ua/students/government)|0 |0 / 0|0|0|— / 0|UNKNOWN|
|1009|[Факультет культури і мистецтв](https://kultart.lnu.edu.ua/students/schedule)|0 |0 / 0|0|0|— / 0|UNKNOWN|
|1010|[Факультет міжнародних відносин](https://intrel.lnu.edu.ua/students/schedule)|3 pdf, xls, xlsx|322 / 0|82|81|— / 81|DATA_MAPPING_FAILURE|
|1011|[Механіко-математичний факультет](https://new.mmf.lnu.edu.ua/wp-content/uploads/2026/10/6-kurs_zaliky_osin_2026.pdf)|1 pdf|0 / 63|5|5|— / 5|PARTIALLY_VERIFIED|
|1012|[Факультет педагогічної освіти](https://pedagogy.lnu.edu.ua/students/schedule)|19 docx|105 / 0|11|16|— / 16|PARTIALLY_VERIFIED|
|1013|[Факультет прикладної математики та інформатики](https://ami.lnu.edu.ua/students/rozklad-zanyat)|3 pdf|9 / 20|8|60|— / 60|PARTIALLY_VERIFIED|
|1014|[Факультет управління фінансами та бізнесу](https://financial.lnu.edu.ua/)|0 |0 / 0|0|64|— / 64|UNKNOWN|
|1015|[Фізичний факультет](https://physics.lnu.edu.ua/students/life)|2 pdf|79 / 101|27|27|— / 27|PARTIALLY_VERIFIED|
|1016|[Філологічний факультет](https://philology.lnu.edu.ua/students/life)|12 docx|307 / 0|93|93|— / 93|PARTIALLY_VERIFIED|
|1017|[Філософський факультет](https://filos.lnu.edu.ua/students)|26 pdf|189 / 437|57|57|— / 57|PARTIALLY_VERIFIED|
|1018|[Хімічний факультет](https://chem.lnu.edu.ua/)|0 |0 / 0|0|0|— / 0|UNKNOWN|
|1019|[Юридичний факультет](https://law.lnu.edu.ua/students/schedule)|6 pdf|9 / 423|45|45|— / 45|PARTIALLY_VERIFIED|
|1020|Інститут післядипломної освіти та доуніверситетської підготовки|0 |0 / 0|0|0|— / 0|UNKNOWN|
|1021|Педагогічний фаховий коледж Львівського національного університету імені Івана Франка|0 |0 / 0|0|1|МВП-33с / 0|DATA_MAPPING_FAILURE|
|1024|Загальноуніверситетські кафедри|0 |0 / 0|0|0|— / 0|UNKNOWN|
|1025|Аспірантура|0 |0 / 0|0|0|— / 0|UNKNOWN|

Для 19 факультетів є файли та групові рядки у 15, запити з конкретними групами у 16, браузерні приклади у 2. Окремо перевірено конфлікт коледжу 1021 з 1010. Для 1008, 1009, 1014 і 1018 статус публікації невідомий. Нуль рядків не доводить відсутності розкладу. UNSUPPORTED_FORMAT стосується окремого файлу. Для 1007 бракує частини даних, зокрема іспитів.

Усі 1 752 ключі історичного каталогу перевірені в локальному handler. 277 мають факультет у каталозі, для решти використовували власника події за наявності. 773 запити прив’язані до 19 факультетів, один до коледжу, 978 без факультету. 567 груп мають події. UI перевірено для 4 груп, 1 748 поза браузерною вибіркою. Фактичний повний перелік чинних груп невідомий.

У [JSON](academic-coverage-matrix.json) shared містить спільні джерела та порядок полів для apiTested і unassigned. Курс 1–6 є вибором адаптера. Спеціальності й префікси наведені лише за локальним каталогом. Порожній список означає брак доказів. Джерела подій наведено окремо за типами, повний список файлів і SHA у [інвентарі](benchmarks/u59/inventory.json). lastChecked є історичною міткою джерела. sourceLabel та limitations відтворюють старі метадані без повторної сертифікації.

## Wave 5C.3 — Post-Remediation BEFORE / AFTER Coverage (2026-12-15)

- **Runtime SHA:** `cebe0eb0e7e35282faf8a89eb30cd52a90311718` | **Test SHA:** `48ec66534eab517589fef3833b6c31b10781afe2`
- **Aggregate BEFORE -> AFTER (Disposable Local D1 Export `afterSnapshot.json`):**
  - Total events: `3,234` -> **`3,657`** (`+423`)
  - Exams: `1,599` -> **`1,886`** (`+287`: `1007` `+285`, `1006` `+2`)
  - Credits: `1,630` -> **`1,766`** (`+136`: `1007` `+136`)
  - Unique groups with personal events: `566` -> **`656`** (`+90`: `1007` `6 -> 94`, `1006` `13 -> 15`)
  - Structural API check (`1,752` groups): **`791`** `ok`, **`960`** `university_only`, **`1`** quarantined `invalid_scope` (`МВП-33с`)
  - Chromium Browser Coverage: **13/13 PASS** (`ІНА-35с` Dec 15/Dec 19/Jan 8, `ФЕП-33с` positive control, `ІНАМ-21с`, invalid `МВП-33с`, cross-faculty poison rejection, legacy `v1` quarantine, `503` cache preservation, profile-switch stale response, valid empty `NOT_PUBLISHED`). *Physical iPhone/WebKit: NOT TESTED.*

| Faculty ID | Exams (B->A) | Credits (B->A) | Groups w/ Events (B->A) | API Scope Breakdown | Remediation Status / Notes |
|---|---:|---:|---:|---|---|
| `1001` | 0 -> **0** | 66 -> **66** | 3 -> **3** | ok:3 / uni-only:0 / inv:0 | Unchanged baseline |
| `1002` | 126 -> **126** | 206 -> **206** | 64 -> **64** | ok:64 / uni-only:0 / inv:0 | Unchanged baseline |
| `1003` | 0 -> **0** | 45 -> **45** | 12 -> **12** | ok:12 / uni-only:0 / inv:0 | Unchanged baseline |
| `1004` | 263 -> **263** | 42 -> **42** | 82 -> **82** | ok:82 / uni-only:0 / inv:0 | Unchanged baseline |
| `1005` | 148 -> **148** | 213 -> **213** | 59 -> **59** | ok:66 / uni-only:0 / inv:0 | Positive control verified (Day/Week/Session online+offline) |
| `1006` | 42 -> **44** | 0 -> **0** | 13 -> **15** | ok:15 / uni-only:0 / inv:0 | Word97 .doc imported (+2 exams) |
| `1007` | 0 -> **285** | 14 -> **150** | 6 -> **94** | ok:101 / uni-only:0 / inv:0 | Word97 .doc imported (+285 exams, +136 credits; 2 course-only DOCs held in review) |
| `1010` | 322 -> **322** | 0 -> **0** | 82 -> **82** | ok:81 / uni-only:0 / inv:0 | Unchanged baseline |
| `1011` | 0 -> **0** | 63 -> **63** | 5 -> **5** | ok:5 / uni-only:0 / inv:0 | Unchanged baseline |
| `1012` | 105 -> **105** | 0 -> **0** | 11 -> **11** | ok:16 / uni-only:0 / inv:0 | Unchanged baseline |
| `1013` | 9 -> **9** | 20 -> **20** | 8 -> **8** | ok:60 / uni-only:0 / inv:0 | Unchanged baseline |
| `1015` | 79 -> **79** | 101 -> **101** | 27 -> **27** | ok:27 / uni-only:0 / inv:0 | Unchanged baseline |
| `1016` | 307 -> **307** | 0 -> **0** | 93 -> **93** | ok:93 / uni-only:0 / inv:0 | Unchanged baseline |
| `1017` | 189 -> **189** | 437 -> **437** | 57 -> **57** | ok:57 / uni-only:0 / inv:0 | Unchanged baseline |
| `1019` | 9 -> **9** | 423 -> **423** | 45 -> **45** | ok:45 / uni-only:0 / inv:0 | Unchanged baseline |
