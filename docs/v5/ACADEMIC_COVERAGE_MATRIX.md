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
