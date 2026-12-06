# Ревью покрытия `classical_logic`: новые сущности и отношения по учебникам

| | |
|---|---|
| Ревьюер | Kimi K3 (`kimi-k3`) |
| Дата | 15.11.2026 |
| Что смотрели | `wikis/classical_logic` и `wikis/classical_logic_russian_translation` в контексте `meta_ontology`, `meta_ontology_self_consistency` |
| Как | сплошное перечитывание обоих сырых учебников (`Chelpanov_V_G_Uchebnik_logiki_1915_2010_9.md`, `uchebnik_logiki_1954.md`), сверка каждого определённого/именованного термина с корпусом, базой и существующими примерами; интернет-проверка спорных отождествлений |
| Вопрос | какие ещё сущности и отношения, используемые в учебниках, полезно выделить с точки зрения классической логики |
| Смежное ревью | [REVIEW.md](REVIEW.md) — противоречия корпуса (тот же ревьюер и день) |

## Сводка

| Группа | Статус | Состав |
|---|---|---|
| A. Именованные ошибки | **реализовано** | 6 сущностей, 5 отношений, 2 примера перетипизированы |
| B. Именованные подвиды | **реализовано** | 17 сущностей, 1 отношение, 16 примеров перетипизированы |
| C. Явные правила | отложено | особые правила фигур, правила альтернатив, правило условного силлогизма |
| D. Структурные термины | отложено | `major premise`, `minor premise`, `postulate` |
| E. Классы по отношениям | отложено | классы понятий и суждений по логическому квадрату и шести отношениям понятий |
| Отклонённые кандидаты | не создаются | 19 модусов, affirming the consequent, fallacia a sensu, sophism/paralogism и др. |

Итог по корпусу: сущности 202 → 225 (+23), отношения +29 (23 `subclassOf`, 4 `violatesRule`, 1 `sameIdentityAs`, 1 `disjointWith`), примеры 403 → 405 (+2), переводы 202 → 225 (+23).

## 1. Реализовано: группа A — именованные ошибки

| Item | Родитель (`subclassOf`) | Отношение `violatesRule` | Источники | Свидетель |
|---|---|---|---|---|
| [`qui nimium probat error`](../../wikis/classical_logic/entities/qui%20nimium%20probat%20error.yaml) | `substitution of thesis` | `rule of identity of thesis` | 1915:2405; 1954:3456 | `examples/388-qui-nimium-probat-suicide.yaml` (второй `instanceOf`) |
| [`ignotum per ignotius error`](../../wikis/classical_logic/entities/ignotum%20per%20ignotius%20error.yaml) | `logical error` | `rule of clarity` | 1915:310 | `examples/085-ignotum-per-ignotius-definitions.yaml` |
| [`too broad definition`](../../wikis/classical_logic/entities/too%20broad%20definition.yaml) | `logical error` | `rule of commensurability` | 1954:702; 1915:288 | `examples/079-too-broad-definition-of-horse.yaml` |
| [`too narrow definition`](../../wikis/classical_logic/entities/too%20narrow%20definition.yaml) | `logical error` | `rule of commensurability` | 1954:704; 1915:292 | `examples/080-too-narrow-definition-of-triangle.yaml` |
| [`hasty generalization`](../../wikis/classical_logic/entities/hasty%20generalization.yaml) | `induction error` (база) | — | 1954:2882, 2884 | `examples/404-hasty-generalization-absent-minded-scientists.yaml` (новый) |
| [`ignoratio elenchi`](../../wikis/classical_logic/entities/ignoratio%20elenchi.yaml) | `deduction error` | — (`sameIdentityAs substitution of thesis`) | 1915:2403 | — |

Проверка отождествления: `ignoratio elenchi` — латинское имя той же ошибки, которую 1954 г. называет «подмена тезиса» («Если доказывается не то, что требовалось доказать, то такая подмена тезиса называется ignoratio elenchi»). Отождествление законно по конвенции `sameIdentityAs`: совпадают определение, описание, существенные атрибуты и все отношения, кроме `subclassOf`; пассаж 1915 г. записан в `meta.sources` синонима.

Проверка различия: `hasty generalization` **не** отождествлена с `a dicto secundum quid ad dictum simpliciter`. Оба учебника разводят их по разным главам (поспешное обобщение — ошибка неполной индукции, 1954, гл. IX; `a dicto…` — нарушение четвёртого правила доказательства, гл. XII); современная традиция также различает их (Walton, «Rethinking the Fallacy of Hasty Generalization»; SEP «Fallacies»; IEP «Fallacy»).

## 2. Реализовано: группа B — именованные подвиды

| Item(ы) | Родитель | Источники | Свидетели |
|---|---|---|---|
| [`inseparable accidens`](../../wikis/classical_logic/entities/inseparable%20accidens.yaml), [`separable accidens`](../../wikis/classical_logic/entities/separable%20accidens.yaml) | `accidens` | 1915:136 (accidens inseparabile/separabile) | `examples/035-separable-and-inseparable-accidens.yaml` |
| [`enthymeme without major premise`](../../wikis/classical_logic/entities/enthymeme%20without%20major%20premise.yaml), [`… without minor premise`](../../wikis/classical_logic/entities/enthymeme%20without%20minor%20premise.yaml), [`… without conclusion`](../../wikis/classical_logic/entities/enthymeme%20without%20conclusion.yaml) | `enthymeme` | 1954:2698, 2710, 2722; 1915:1842–1852 | `examples/277-three-kinds-of-enthymeme-avarice.yaml` |
| [`simple constructive dilemma`](../../wikis/classical_logic/entities/simple%20constructive%20dilemma.yaml), [`complex constructive dilemma`](../../wikis/classical_logic/entities/complex%20constructive%20dilemma.yaml), [`simple destructive dilemma`](../../wikis/classical_logic/entities/simple%20destructive%20dilemma.yaml), [`complex destructive dilemma`](../../wikis/classical_logic/entities/complex%20destructive%20dilemma.yaml) | `dilemma` | 1915:1726–1787 (четыре формы с именами и схемами) | `examples/263…266-…dilemma-….yaml` |
| [`exclusive-disjunctive judgment`](../../wikis/classical_logic/entities/exclusive-disjunctive%20judgment.yaml), [`conjunctive-disjunctive judgment`](../../wikis/classical_logic/entities/conjunctive-disjunctive%20judgment.yaml) | `disjunctive judgment` | 1954:1228, 1230, 1252 | `examples/405-disjunctive-judgments-by-exclusivity.yaml` (новый) |
| [`inference ad subordinatam`](../../wikis/classical_logic/entities/inference%20ad%20subordinatam.yaml), [`ad subordinantem`](../../wikis/classical_logic/entities/inference%20ad%20subordinantem.yaml), [`ad contradictoriam`](../../wikis/classical_logic/entities/inference%20ad%20contradictoriam.yaml), [`ad contrariam`](../../wikis/classical_logic/entities/inference%20ad%20contrariam.yaml), [`ad subcontrariam`](../../wikis/classical_logic/entities/inference%20ad%20subcontrariam.yaml) | `opposition inference` | 1915:891–897 (пять групп с латинскими именами) | `examples/201-opposition-inference-cases.yaml` |
| [`distributive concept`](../../wikis/classical_logic/entities/distributive%20concept.yaml) | `concept`; `disjointWith collective concept` | 1915:96–98; контраст задан и в базовой `collective concept` | `examples/017-collective-terms.yaml` |

Существенные атрибуты новых классов подобраны так, чтобы выполнялась уникальность в классе (см. §7): виды энтимем объявляют `hasOmittedPart` явно, поскольку сравнение идёт по объявленным, а не унаследованным значениям.

## 3. Отклонения от черновика плана (и почему)

1. **Примеры 148/149 не перетипизированы.** Они иллюстрируют деление разделительных суждений 1915 г. по *структуре* (одно подлежащее/много сказуемых и наоборот), а не по исключаемости сказуемых. Типизация под `exclusive-disjunctive judgment` была бы doctrinal cross-reference без опоры в источнике. Вместо этого создан `405` с собственными примерами 1954 г. (тела в трёх состояниях; обогащение капиталистов).
2. **Пример 018 не перетипизирован.** Его инстансы — *суждения* («весь флот погиб», «все рабочие утомились»), а не понятия; `distributive concept` — класс понятий. Вместо этого в `017` добавлен парный инстанс `parliament concept in the general sense` (`instanceOf distributive concept`) — прямой контраст к уже имеющемуся `the English parliament concept instanceOf collective concept` (1915:96).
3. **`distributive concept disjointWith collective concept`** обоснован не только 1915:96–98, но и описанием базовой `collective concept` («Contrasted with a distributive concept, under which each member of the set is thought separately»).

## 4. Новые примеры

| Файл | Что фиксирует | Источник |
|---|---|---|
| [`404-hasty-generalization-absent-minded-scientists.yaml`](../../wikis/classical_logic/examples/404-hasty-generalization-absent-minded-scientists.yaml) | «все учёные — рассеянные» как поспешное обобщение | 1954:2884 |
| [`405-disjunctive-judgments-by-exclusivity.yaml`](../../wikis/classical_logic/examples/405-disjunctive-judgments-by-exclusivity.yaml) | исключающе- и соединительно-разделительные суждения | 1954:1224, 1252 |

Оба примера — единственные инстансы своих классов; `probe-corpus --file` по обоим: 0 находок. Признаны полезными и оставлены.

## 5. Сопутствующие правки

1. [`enthymeme`](../../wikis/classical_logic/entities/enthymeme.yaml): существенный флаг `hasOmittedPremise` переименован в `hasOmittedPart`. Причина: третий вид энтимемы опускает заключение, а не посылку; описание энтимемы («Most often the major premise is omitted; The minor premise or the conclusion may also be omitted») уже противоречило старому флагу.
2. [`opposition inference`](../../wikis/classical_logic/entities/opposition%20inference.yaml) и [`disjunctive judgment`](../../wikis/classical_logic/entities/disjunctive%20judgment.yaml): из описаний убраны буллеты, перечислявшие виды, — после введения подклассов эти перечни стали калькулируемыми из структуры (`AGENTS.md`, «No calculable text»). Переводы синхронизированы.
3. [`distribution of terms`](../../wikis/classical_logic/entities/distribution%20of%20terms.yaml): добавлено уточнение 1954 г. — предикат A распределён при совпадении объёмов, предикат I — при включении в объём субъекта (1954:1394, 1418). Прежнее описание подавало простую таблицу 1915 г. как абсолютную, что противоречило второму учебнику того же frame of reference. Перевод синхронизирован.
4. [`exclusive judgment`](../../wikis/classical_logic/entities/exclusive%20judgment.yaml): пассаж-источник заменён с вопроса для повторения (1954:1814) на определение (1954:1722).
5. Версии вики: `classical_logic` 0.4.0 → 0.5.0; `classical_logic_russian_translation` 0.0.3 → 0.0.4; обзорные графы `classical_logic` перегенерированы (full + slim).

## 6. Отложенные группы (grounded, но вне согласованного объёма)

### C. Явные правила

- `special rule of first/second/third figure` — 1954:2478–2506 («Таковы правила фигур силлогизма»), 1915:1410–1448 (латинские мнемоники). Свидетель-пример: случай «белых ночей» 1954:2482 (нарушение правила 1-й фигуры).
- `rule of mutually exclusive alternatives`, `rule of exhaustive alternatives` — 1954:2674–2678 (правила разделительного силлогизма), 1915:1692; те же условия для исключающе-разделительных суждений — 1954:1230. Не путать с `rule of mutual exclusion` (правило деления).
- Правило достоверного вывода в условных силлогизмах — 1954:2604–2606; 1915:1650. Может дублировать `modus ponens`/`modus tollens`, поэтому требует решения о гранулярности.

### D. Структурные термины

- `major premise`, `minor premise` (оба учебника дают определения: 1915:1005; 1954:2166) + `categorical syllogism hasStructuralPart major premise / minor premise / conclusion`. В `meta_ontology_self_consistency` concern «syllogism structure partially modeled» уже `notEscalates`: dedicated `hasPremise`/`hasConclusion` признаны опциональными. Поэтому группа D — не пробел покрытия, а сознательно отложенное уточнение.
- `postulate` — 1954:3366 (краткое определение; слабый кандидат).

### E. Классы по отношениям (наибольшая аналитическая ценность)

Оба учебника **определяют** классы: несравнимые/сравнимые, совместимые/несовместимые (1954:532–536), равнозначащие/тождественные (1954:544; 1915:224), перекрещивающиеся (1954:568; 1915:254), соподчинённые (1954:578; 1915:222), противные (1954:586; 1915:240), противоречащие (1954:592; 1915:242) понятия; противоречащие/противоположные/подчинённые/подпротивные суждения (1954:1480–1570; 1915:751–803) и диаметральная противоположность (1915:803).

Сейчас это живёт только в прозе: `classical logic relation modeling instruction` сознательно держит «the logical square and the six concept relations» в описаниях. Коллизия: инструкция гранулярности («a defined term… becomes an item») требует items для этих определённых терминов, а инструкция отношений исключает *отношения*, не *классы*. Предлагаемое разрешение — ввести relation-производные **классы** (`comparable concept`, `compatible concept`, `contrary concept`, `contradictory judgment` и т.д.) и партиции (`concept disjointUnionOf comparable concept, incomparable concept`; `comparable concept disjointUnionOf compatible concept, incompatible concept`), **не** вводя class-level relation assertions (для A/E/I/O они overgeneralize-ят из-за квалификатора «same S and P»). Примеры 058–064 и 166–171 получили бы точную типизацию. Требует правки relation modeling instruction.

## 7. Проверка уникальности: найденная и устранённая коллизия

`entity.essential_values_not_unique` (4 находки) — новые виды энтимем совпали по объявленным существенным значениям с сортиами: `enthymeme without minor premise` ↔ `Aristotelian sorites` (оба `omitsMinorPremise: true`), `enthymeme without major premise` ↔ `Goclenian sorites`. Причина: зонд сравнивает **объявленные** значения, а не унаследованные; `hasOmittedPart` был объявлен только на родителе. Исправление: `hasOmittedPart: true` объявлен явно на каждом виде энтимемы (идемпотентный повтор). После правки — 0 находок.

## 8. Отклонённые кандидаты

| Кандидат | Почему не создаётся |
|---|---|
| 19 модусов силлогизма (Barbara, Celarent…) | Инструкция гранулярности прямо исключает: «Level `exhaustive`: additionally every named example, every mood… not selected» |
| `affirming the consequent`, `denying the antecedent` | В обоих учебниках описаны схемами, но **не названы** — нет определённого термина |
| `fallacia a sensu diviso ad sensum compositum` | Только вопрос для повторения 1915:2437, без определения в тексте |
| `sophism`, `paralogism` (локально) | Покрыты базой; в учебниках — только вопрос для повторения |
| `nominal definition` (локально) | Покрыто базой (`nominal definition`); 1954:752 определения не добавляет |
| `homonymia error` (локально) | Покрыто базой; пример 385 уже типизирован базовым классом |
| `comparison` (локально) | Покрыто базой; `discrimination subclassOf comparison` уже связывает |
| `collective concept` (локально) | Покрыто базой; `collective concept subclassOf concept` уже есть |
| `concrete concept` | Оставлено по решению n4 предыдущего ревью |
| `circular definition error` | Покрыто `idem per idem error` + `rule against circularity` |
| `empirical law`, `derived law`, три вида объяснения законов | Покрыты базой; примеры 332–343 уже ссылаются на базовые items |
| Новые relation schemas для instance-level отношений понятий | Избыточны при классовом моделировании группы E; carve-out инструкции сохраняется |

## 9. Верификация

- `lint classical_logic`: **0 находок** (`probe-corpus`, `probe-schema-spec`, `probe-item-spec`, `probe-sat`; 192 класса, 814 экземпляров, 0 невыполнимых).
- `lint classical_logic_russian_translation`: **0 находок** (225 item-файлов; 225 классов, 781 экземпляр, 0 невыполнимых).
- `probe-corpus --file`: 0 находок по всем 13 затронутым/новым примерам (017, 035, 079, 080, 085, 263–266, 277, 388, 404, 405).
- Обзорные графы `classical_logic` перегенерированы: `generated/overview-viz/index.html` и `index.slim.html` (225 собственных сущностей, 774 отношения в области действия).

## Приложение: перечень созданных items

- Сущности `classical_logic` (23): см. таблицы §1–§2; переводы — одноимённые файлы в `wikis/classical_logic_russian_translation/entities/`.
- Отношения `classical_logic` (29): `relations/subclassOf/` (+23), `relations/violatesRule/` (+4), `relations/sameIdentityAs/` (+1), `relations/disjointWith/` (+1) — имена совпадают с именами файлов.
