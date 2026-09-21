# Ревью `llm-wiki-ktb`

| | |
|---|---|
| Ревьюер | Claude Fable 5.1 (`claude-fable-5-1`) |
| Дата | 20.09.2026 |
| Что смотрели | `master` @ `0381de6` — 2095 файлов: 2017 YAML, 65 Markdown, один Python-скрипт, один HTML |
| Что не смотрели | ветка `origin/knowledge` (разошлась с `master`: 35 против 47 коммитов, другой набор вики) |
| Как | чтение схем и `AGENTS.md`, затем четыре скрипта-зонда по всему корпусу ([etc/probes/](../../etc/probes/)) и запуск `generate_graph.py` на копии |

Репозиторий — база знаний в виде YAML-онтологии для чтения LLM-агентами. Общий слой `wikis/meta_ontology`
(81 сущность, 254 отношения, три файла схем) и две вики поверх него: `meta_ontology_self_consistency`
(602 сущности, 903 отношения — соображения (`concern`), гипотезы и проблемы, выведенные из 84 примеров)
и `meta_ontology_russian_translation` (77 переводов имён). Исполняемого кода почти нет:
один генератор графа примерно на тысячу строк.

Каждая находка ниже проверена запуском, а не только чтением. Важность: `major` → `minor` → `nit`.
Перед тем как записать находку, я сверялась с вики `self_consistency` — там проект сам ведёт список своих слабых мест.
То, что проекту уже известно, помечено отдельно.

## Сводка

| № | Важность | Находка | Статус |
|---|---|---|---|
| M1 | major | Корень таксономии противоречив: 65 классов из 70 и все 613 экземпляров невыполнимы | решено (`e66b492`) |
| M2 | major | Правила «strict to follow» ничем не исполняются, а сам язык схем записан в трёх несовместимых формах | частично (`24be984`) |
| M3 | major | `hasPremise`, `hasConclusion`, `hasQuantifiedStatement` наследуют отношение противоположного направления | решено (`fa4df9d`) |
| m1 | minor | `axiom.yaml`: `wikidataItemID: Q21198` — это «computer science», правильный QID `Q17736` | решено (`7379649`) |
| m2 | minor | После рефакторинга 12.09 не обновлены примеры, перевод и шаблон вики | решено (`7379649`) |
| m3 | minor | Конвейер `self_consistency`: битые ссылки, связи «соображение → проблема» живут в Markdown, а не в графе | решено (`7379649`) |
| m4 | minor | Экземпляры в `self_consistency` не используют схемы своих классов | решено (`7379649`) |
| m5 | minor | Русская вики нарушает собственную схему; правило слияния одноимённых сущностей не описано | решено (`7379649`) |
| m6 | minor | `generate_graph.py`: кодировка, зависание на цикле, HTML-инъекция в подсказке и ещё четыре дефекта | решено (`5701ed0`) |
| m7 | minor | `disjointUnionOf` с несколькими значениями `range` не выражается ни одним `aggregationType` | решено (`7379649`) |
| n1–n6 | nit | Мелочи, перечислены в конце | — |

> Статус проставлен 20.09.2026 после разбора коммитов `e66b492`, `24be984`, `fa4df9d`, `7379649` и `5701ed0`;
> находки без изменений помечены `—`. Все находки уровня `minor` (m1–m7) закрыты.

---

## M1. Корень таксономии противоречив

> **Статус: решено** (коммит `e66b492` «replace meta entity/instantiable classes with admitsDirectInstances attribute»).
> Классы `meta entity`, `instantiable`, `noninstantiable` и все отношения с их участием удалены; `admitsDirectInstances`
> перенесён в `accidentalAttributes` (`entity`, `abstract`, `concrete`), а `instanceOf_schema` теперь проверяет это
> свойство у `range` (см. `primary_schema.yaml:178`). Повторный прогон `etc/probes/probe_sat.py`: **0 невыполнимых
> классов из 67 и 0 невыполнимых экземпляров из 613**. Правка соответствует варианту 1 из «Что, по-видимому, имелось в виду».
> Остаточный хвост — примеры `self_consistency` `074-instantiable.yaml`, `076-meta-entity.yaml`,
> `078-noninstantiable.yaml`, всё ещё ссылающиеся на удалённые сущности; это относится к m2 (примеры не обновлены).

Файлы, из которых складывалось противоречие (все в `wikis/meta_ontology/relations/`):

```
disjointWith/meta entity disjointWith instantiable.yaml
disjointUnionOf/entity disjointUnionOf meta entity, instantiable.yaml
sameIdentityAs/noninstantiable sameIdentityAs meta entity.yaml
disjointWith/noninstantiable disjointWith instantiable.yaml
subclassOf/abstract subclassOf meta entity.yaml
subclassOf/concrete subclassOf meta entity.yaml
subclassOf/<64 файла> subclassOf instantiable.yaml
```

`meta entity` и `instantiable` объявлены непересекающимися дважды. При этом `abstract` и `concrete` — подклассы
`meta entity`, а почти каждый предметный класс одновременно подкласс `abstract` (или `concrete`) и `instantiable`.
Пример цепочки: `law → abstract → meta entity` и `law → conclusion → instantiable`.

Замер зондом:

- классов 70, под обоими непересекающимися классами — **64**. Вне конфликта только шесть верхних:
  `entity`, `meta entity`, `noninstantiable`, `instantiable`, `abstract`, `concrete`;
- экземпляров, типизированных такими классами: **11 из 11** в `meta_ontology` и **602 из 602** в `self_consistency`.

Это оценка снизу: зонд идёт только по цепочкам `subclassOf`. Полную проверку выполнимости даёт
[etc/probes/probe_sat.py](../../etc/probes/probe_sat.py). Логика, которой вики сейчас реально пользуется (`subclassOf`, `disjointWith`,
`disjointUnionOf`, `sameIdentityAs`, `instanceOf`), одноместная, поэтому сводится к пропозициональной задаче:
70 переменных, 281 дизъюнкт, решается за секунду перебором с распространением единичных дизъюнктов. Результат:

- невыполнимы **65 классов из 70** — к 64 добавился сам `instantiable`: по `entity disjointUnionOf concrete, abstract`
  любая сущность конкретна или абстрактна, оба класса лежат под `meta entity`, а он с `instantiable` не пересекается;
- невыполнимы все 613 экземпляров, то есть онтология противоречива целиком, а не в отдельных классах;
- минимальный набор виновных файлов для `law` — пять: `noninstantiable disjointWith instantiable`,
  `noninstantiable sameIdentityAs meta entity`, `abstract subclassOf meta entity`, `law subclassOf abstract`,
  `law subclassOf instantiable`; для `phenomenon` — три файла, перечисленные ниже.

Противоречие следует из аксиом самого репозитория, внешняя логика не нужна:

- `subclassOf inheritance transitivity axiom` — подкласс наследует транзитивно;
- `subclass essential attribute inheritance axiom` — подкласс наследует существенные атрибуты надкласса;
- правило `AGENTS.md` «attribute values are idempotent — no overwrites allowed».

`meta entity.yaml` несёт `admitsDirectInstances: false`, `instantiable.yaml` — `admitsDirectInstances: true`.
Каждый из 64 классов наследует оба значения одного существенного атрибута.

Второе, уже явное противоречие в трёх файлах:

```
subclassOf/phenomenon subclassOf concrete.yaml
subclassOf/concrete subclassOf meta entity.yaml
disjointWith/phenomenon disjointWith meta entity.yaml      # is_correct: true
```

Под ударом `phenomenon` и пять его подклассов: `cause`, `effect`, `event`, `experiment`, `observational study`.
В поле `reasoning` файла `phenomenon disjointWith meta entity.yaml` стоит обоснование через «existing pattern:
meta entity disjointWith instantiable». Утверждение выглядит верным локально и неверно глобально.

**Когда появилось.** 12.09.2026, коммит `05ca317` «fix core relation». До него предметные классы шли через промежуточные
`instantiable abstract` и `instantiable concrete`, а `abstract` и `concrete` под `meta entity` не лежали. Коммит убрал промежуточные
классы и добавил `abstract subclassOf meta entity` и `concrete subclassOf meta entity`. `meta entity disjointWith instantiable`
существует с 11.08 (`36310e9`). Тот же рефакторинг оставил хвосты из m2.

Тот же зонд на предыдущем коммите (`05ca317~1`): нарушений непересекаемости нет, зато 427 отношений `instanceOf`
указывают на классы вне `instantiable` — это нарушение правила `instanceOf_schema` коммит и чинил.
Одно нарушение закрыто, другое открыто; без машинной проверки такой обмен не виден (см. M2).

**Почему это не заметили.** Транзитивное замыкание выписано наполовину: рёбра на `abstract` и `instantiable`
продублированы у подклассов (78 из 172 рёбер `subclassOf` выводимы из остальных), а ребро на `meta entity`
не выписано ни у одного из 64 классов. Конфликт лежит в двух шагах от любого файла, и при чтении по одному файлу его не видно.
Среди 186 соображений в `self_consistency` этого нет (ближайшее — `instantiable axiom vs disjointWith classes concern`,
оно о другом: класс или экземпляр `axiom`).

**Что, по-видимому, имелось в виду.** Судя по слову *direct* в определении («cannot have direct instances»),
`meta entity` задуман как свойство самого класса, аналог абстрактного класса в ООП: у `abstract` нет прямых экземпляров,
у его подклассов — есть. Но `subclassOf` передаёт это свойство вниз. Варианты починки — решение за автором:

1. Убрать `abstract subclassOf meta entity` и `concrete subclassOf meta entity`, а «не имеет прямых экземпляров»
   записать ненаследуемым атрибутом класса. Сейчас `admitsDirectInstances` лежит в `essentialAttributes`,
   то есть наследуется по аксиоме; его место — среди атрибутов, которые подклассу не передаются.
2. Ввести метауровень: `abstract instanceOf meta entity`. Этот путь закрыт собственными аксиомами
   (`second order instantiation axiom`, `instance kind distinction axiom`): `abstract` стал бы экземпляром
   и потерял бы право стоять в `range` у `subclassOf`. Придётся менять аксиомы.
3. Оставить иерархию и снять `disjointWith` вместе с `disjointUnionOf meta entity, instantiable`.
   Тогда `meta entity` теряет смысл как отдельная категория.

Первый вариант меняет меньше всего. Его логическая часть проверена тем же `probe_sat.py`: без двух файлов
`abstract subclassOf meta entity` и `concrete subclassOf meta entity` выполнимы все 70 классов и все 613 экземпляров.

**Возражение автора и проверка его определения (20.09).** Автор: «meta entity — вещь понятная: это все промежуточные
классы, которые можно „склеить“ к последнему классу, имеющему экземпляры; все классы выше этого последнего (leaf) класса
и есть meta entity». Определение ясное, и практика ему следует. Расходится с ним запись в файлах —
[etc/probes/probe_meta_entity.py](../../etc/probes/probe_meta_entity.py):

| Вопрос | Результат |
|---|---|
| экземпляры прикреплены только к листовым классам? | да: у 20 промежуточных классов прямых экземпляров нет, все 613 висят на 7 листовых |
| промежуточные классы не помечены как `instantiable`? | нет: 17 из 20 лежат под `instantiable` (`law`, `proposition`, `phenomenon`, `principle` и другие); вне его только `entity`, `abstract`, `concrete` |
| листовые классы не попадают под `meta entity`? | нет: по транзитивности попадают все 47 из 47, например `axiom → abstract → meta entity` при 7 экземплярах |

«Быть промежуточным классом» — свойство самого класса, и подклассам оно по определению не передаётся: любой лист лежит
под промежуточными. А `subclassOf` передаёт вниз всё — так сказано в `subclassOf inheritance transitivity axiom`
и `subclass essential attribute inheritance axiom`. То же с `instantiable`: `axiom subclassOf instantiable` дословно значит,
что каждая отдельная аксиома способна иметь экземпляры, а это запрещает `second order instantiation axiom`.
Оба понятия говорят о классах, `subclassOf` говорит о членах классов. Человек, знающий замысел, читает файлы верно;
агент, которому `AGENTS.md` велит строго следовать схемам, выводит противоречие.

Отсюда уточнение первого варианта: принадлежность к `meta entity` и `instantiable` не утверждать через `subclassOf`,
а выводить аксиомой «by design» — класс с подклассами есть meta entity, класс без подклассов instantiable, `instanceOf`
допустим только к листу. Данные этому правилу уже удовлетворяют (первая строка таблицы). Файлы `… subclassOf instantiable`
и `… subclassOf meta entity` становятся не нужны, а `entity disjointUnionOf meta entity, instantiable` читается как разбиение
классов и выполняется по построению.

## M2. Строгие правила никто не исполняет, а язык схем записан тремя способами

> **Статус: частично** (коммит `24be984` «fix JSONSchema usage»).
> Исправлено: запись JSON-схемы сведена к одному ключу `JSONSchema` внутри `ruleParameters` (`JSON_Schema` больше не
> встречается — `grep` даёт 0), опечатка `decription` устранена, `hasAttribute` разделён на `hasAttribute` (разрешено)
> и `mustHaveAttribute` (обязательно) — см. `primary_schema.yaml:8-9`.
> Не исправлено: валидатора и CI в репозитории по-прежнему нет (прогоны `etc/probes/*` по собственному README
> «*это инструменты ревью, а не шлюз для CI*»; `README.md:67` прямо говорит, что автоматический валидатор
> не является частью репозитория); `item_schema` всё ещё объявляет атрибут `itemSchemaRules`
> (`primary_schema.yaml:14`), которого нет ни в одном файле; `ruleParameters` по-прежнему пишется строкой,
> словарём с `attribute` и словарём с `attribute.oneOf`; `constructedNameTemplate` разрешён, но не используется;
> `isTransitive`/`isSymmetric`/`domainGuard`/`aggregationType` по-прежнему объявлены в `extraItemSchemaRules`.
> Первый пункт заголовка («никем не исполняются») остаётся в силе.

`AGENTS.md`: «all schemas are strict to follow». Схемы содержат десятки требований `MUST` и «guard».
В репозитории нет ни валидатора, ни CI — соблюдение держится на внимании автора и модели.
Зонд на пятьсот строк находит нарушения за секунды (полные списки — в [etc/probes/](../../etc/probes/)).
Главное из них (M1) внёс рефакторинг 12.09, и за восемь дней и 33 коммита после него оно не всплыло.

Машинную проверку сейчас трудно написать однозначно, потому что сам язык схем непоследователен:

| Что | Где | Сколько |
|---|---|---|
| JSON-схема атрибута ключом `JSONSchema` на уровне правила | `extra_entities_schema.yaml` | 53 |
| то же ключом `JSON_Schema` внутри `ruleParameters` | `primary_schema.yaml` (8), `extra_relations_schema.yaml` (2) | 10 |
| то же ключом `JSONSchema` внутри `ruleParameters` | `ID_attribute_schema` | 1 |
| `ruleParameters` строкой / словарём с `attribute` / словарём с `attribute.oneOf` | `primary_schema.yaml` | три формы |
| опечатка `decription` | `primary_schema.yaml:44`, правило `definition` у `entity_schema` | 1 |

Ещё четыре расхождения спецификации с практикой:

- `hasAttribute` не различает «обязан иметь» и «может иметь». `is_correct` объявлен через `hasAttribute`
  в `relation_schema`, а присутствует в 184 из 254 отношений базовой вики и в 608 из 903 в `self_consistency`.
- `item_schema` объявляет атрибут `itemSchemaRules`; во всех схемах используется ключ `extraItemSchemaRules`,
  ключа `itemSchemaRules` нет ни в одном файле.
- `item_schema` говорит: `extraItemSchemaRules` — «rules for ontology items and not for schema ontology items».
  При этом `isTransitive`, `isSymmetric`, `domainGuard`, `aggregationType` объявлены именно там, хотя задаются
  на схемах отношений. На экземплярах отношений они встречаются в двух файлах из 1157
  (`experiment disjointWith observational study.yaml`, `observational research disjointWith experimental research.yaml`).
- `constructedNameTemplate` разрешён схемой как замена `name` и не используется нигде.

**Рекомендация.** Привести запись JSON-схемы к одному ключу и одному месту, разделить `hasAttribute`
на обязательный и допустимый, после этого положить валидатор в репозиторий и запускать его перед коммитом.
[etc/probes/probe_corpus.py](../../etc/probes/probe_corpus.py) годится как заготовка: он уже проверяет ссылочную целостность,
соответствие имён файлам, `domainGuard`/`rangeGuard`, попадание концов отношения в `domain`/`range` схемы,
циклы, непересекаемость, обязательные атрибуты из JSON-схем.

**Каким инструментом проверять согласованность.** Текущий критерий — «ни одна модель не может сформулировать новую проблему,
значит, онтология согласована» — этим репозиторием и опровергнут: M1 пережило 186 соображений, написанных моделями.
Нужен внешний проверяющий, которого нельзя убедить текстом. Таким проверяющим не обязан быть доказатель теорем:

1. **Сейчас** хватает решателя выполнимости. `probe_sat.py` за секунду решает задачу полностью и называет минимальный набор
   виновных файлов — то самое, что сегодня разбирается вручную при выборе аксиом «by design». Цепочка
   `concern → hypothesis → problem` остаётся генератором атак, но шаг «решить, подтверждена ли гипотеза» переходит от рассуждения
   модели к решателю: гипотеза записывается как запрос («класс X невыполним», «из онтологии следует A ⊑ B», «с аксиомой Y все классы
   остаются выполнимыми»).
2. **Когда в логику войдут отношения с кванторами** («у каждого induction law есть наблюдение», функциональность, транзитивный `partOf`
   вместе с `domain`/`range`) — это дескрипционная логика, разрешимая, с готовыми решателями (HermiT, ELK, Konclude), которые выдают
   и невыполнимые классы, и объяснения. Требования замкнутого мира («MUST have at least one link») остаются обычному валидатору или SHACL.
3. **Lean, Coq, Isabelle** сами противоречие не ищут: набор противоречивых аксиом они примут молча, а доказательство согласованности —
   это предъявление модели, которую кто-то должен построить. Их место здесь — третий слой, если он понадобится для статьи:
   формальная семантика YAML-языка, доказательство корректности проверяющего или перепроверка модели, найденной решателем.

## M3. Три схемы наследуют отношение противоположного направления

> **Статус: решено** (коммит `fa4df9d` «fix inverse part-whole schema direction and hasStructuralPart naming»).
> `hasPremise_schema`, `hasConclusion_schema` и `hasQuantifiedStatement_schema` теперь наследуются от
> `hasStructuralPart_schema` (обратное направление), а не от `structuralPartOf_schema`
> (`extra_relations_schema.yaml:302,320,338`). Заодно `hasStructuralPart` переименован в `hasStructuralPart_schema`
> (закрывает n1), а описания `wholeClass`/`is_correct` в `hasCompositionalPart_schema` развёрнуты: целое теперь
> в `domain` (`extra_relations_schema.yaml:88,95`). Примеры `036` и `059` переведены на `hasPremise_schema`/
> `hasConclusion_schema`/`hasQuantifiedStatement_schema`.

`extra_relations_schema.yaml`:

```yaml
- name: hasPremise_schema
  extends: structuralPartOf_schema      # часть → целое
  domain: [propositional argument, quantified argument]   # целое
  range:  [premise]                                       # часть
```

`structuralPartOf_schema → compositionallyPartOf_schema → partOf_schema`, и оттуда наследуются описание
«compositional relationship of the `domain` entity to the `range` entity», вопрос `is_correct`
«Is the `domain` a part of the `range`?» и `wholeClass` = `range`. У `hasPremise`, `hasConclusion`
и `hasQuantifiedStatement` целое стоит в `domain`. Пример `036-propositional-argument.yaml`:
`modus ponens argument hasPremise it rains` по унаследованной семантике читается как «аргумент — структурная часть посылки»,
а `dual relation consistency axiom` выводит отсюда `it rains hasPart modus ponens argument`.

Для обратного направления в том же файле уже есть `hasStructuralPart` — наследоваться нужно от него.
Сейчас затронуты только примеры (`036`, `059`): в `relations/` базовой вики этих отношений пока нет.
В важные находка попала потому, что ошибка сидит в общем слое, который импортируют все вики.

Рядом, в `hasCompositionalPart_schema`, описания скопированы из `partOf_schema` без разворота:
`wholeClass` — «Check that the `range` field have the same value» (целое там в `domain`), `is_correct` —
«Is the `domain` compositionally part of the `range`?». *Проекту это известно:*
`wholeClass inconsistent on hasCompositionalPart concern`. Не исправлено.

---

## m1. Неверный QID у `axiom`

> **Статус: решено** (коммит `7379649` «fix review findings m1-m5 and m7»). `wikidataItemID` у `axiom` исправлен
> на `Q17736` (`wikis/meta_ontology/entities/axiom.yaml:11`); у остальных 27 сущностей с QID расхождений нет
> (`probe_pipeline.py`: `wikidata_QID_malformed: []`).

`wikis/meta_ontology/entities/axiom.yaml` → `wikidataItemID: Q21198`. Запрос к API Wikidata 20.09.2026:
`Q21198` — «computer science», `Q17736` — «axiom: statement of a theory that is taken to be true».
Остальные 22 идентификатора сверены тем же запросом, все совпали с названиями сущностей.
В `generated_docs/wikidata/wikidata_table.md` у `axiom` стоит правильный `Q17736` — ошибка появилась при переносе
QID в файлы сущностей (коммит `baef904`). Атрибут объявлен существенным, то есть задающим идентичность.

## m2. После рефакторинга 12.09 не обновлены зависимые части

> **Статус: решено** (коммит `7379649`). Примеры `self_consistency` приведены в соответствие с рефакторингом 12.09
> (ссылок на удалённые `instantiable abstract`/`instantiable concrete`/`consistency`/`isPropositionalAtomic` не осталось;
> `probe_pipeline.py`: `example_issue_count: 0`), перевод дополнен до 82 сущностей, шаблон
> `etc/wiki-template/entities/logical perspective of consideration.yaml` получил `kind: entity`, `schema: namespacedEntity_schema`
> и `entityNamespace: logic`, четыре «пустых» примера `meta_ontology` (`003`, `004`, `005`, `007`) наполнены содержимым.

12.09.2026 из базовой вики удалены `instantiable abstract`, `instantiable concrete` (`05ca317`), `consistency` (`6d3b754`),
`isPropositionalAtomic` (`c32b39d`). Остались ссылки на них:

- **Примеры.** 17 из 84 файлов в `self_consistency/examples/` ссылаются на сущности, которых нет ни в примере,
  ни в базе: `instantiable abstract` — 8 файлов, `instantiable concrete` — 7, по одному разу `consistency`,
  `research result`, `subproblem`, `parent`, `mother`, `father` и ещё восемь. Четыре схемы, на которые ссылаются примеры,
  не существуют: `problem_hasSolution_schema` (`020`, `027`), `problem_solution_solves_problem` (`020`),
  `research_result_schema` (`019`), `decompositional method appliesTo_schema` (`027`, три отношения). Примеры — вход для обсуждений, поэтому часть из 186 соображений
  описывает модель, которой уже нет.
- **Перевод.** Четыре перевода остались без сущности (`consistency`, `isPropositionalAtomic`, `instantiable abstract`,
  `instantiable concrete`; у двух последних ещё и `name` не совпадает с именем файла). Восемь сущностей без перевода:
  `theory`, `empirical law`, `derived law`, `deductive explanation of law`, `reduction to a more general law`,
  `interpolation of intermediate causal links`, `unification of laws`, `wikidataItemID`.
- **Шаблон.** `etc/wiki-template/entities/logical perspective of consideration.yaml` и такой же файл в `self_consistency` —
  старая версия без `kind`, `schema` и `entityNamespace`. Новая вики из шаблона с первого файла не проходит `entity_schema`.
- В `meta_ontology/examples/` четыре файла из семи (`003`, `004`, `005`, `007`) состоят из одних комментариев.

## m3. Конвейер `self_consistency`

> **Статус: решено** (коммит `7379649`). Фронтматтер обсуждений объявлен источником истины для связей
> «соображение → проблема», добавлен генератор `etc/generate_pipeline_relations.py` (позже перенесён в
> `wikis/meta_ontology_self_consistency/etc/`, коммит `4189aa6`), примеры `063`–`086` обсуждены.
> `probe_pipeline.py` теперь даёт: битых ссылок во фронтматтере — 0, пар «соображение → проблема» — 207,
> все 207 присутствуют файлами отношений (`frontmatter_pairs_only_in_markdown: 0`), обсуждённых примеров — 82 из 82.

Схема работы: пример → обсуждение `generated_docs/example_discussion/NNN.md` → сущности «соображение», «гипотеза», «проблема» → отношения.

- **Семь битых ссылок** во фронтматтере обсуждений `013`, `037`, `041`, `059` — на файлы, которых нет
  (`premise classification boundary unresolved concern.yaml`, `instance classification boundary not clarified problem.yaml`,
  `statement and proposition overlap concern.yaml` и другие; список — в `etc/probes/probe_pipeline.report.json`).
- **Висячее отношение:** `relations/instanceOf/only one level of instantiation exercised concern hypothesis instanceOf hypothesis.yaml` —
  файла сущности нет, ни одно соображение на гипотезу не ссылается.
- **Связи лежат не в графе.** Во фронтматтере 186 пар «соображение → проблема»; отношениями `escalates`/`notEscalates`
  записаны 7. Остальные 179 существуют только в YAML-шапке Markdown-файлов каталога `generated_docs`. 130 проблем из 137
  не участвуют ни в одном отношении. Если каталог действительно генерируется, знание пропадёт при перегенерации;
  если нет — имя каталога вводит в заблуждение.
- Примеры `063`–`086` (24 штуки) не обсуждены.

Чисто: у каждого из 186 соображений есть хотя бы одна гипотеза (требование `concernHasHypothesis_schema`),
ни одна пара не записана одновременно как `escalates` и `notEscalates`, все восемь флагов `isEscalated` совпадают с файлами отношений.

## m4. Экземпляры не используют схемы своих классов

> **Статус: решено** (коммит `7379649`). Экземпляры `self_consistency` переведены на схемы своих классов:
> `schema: concern_schema` — у 211 файлов, `schema: problem_schema` — у 140; на `entity_schema` остались 4 файла.

В базовой вики экземпляр берёт схему класса: аксиомы — `proposition_schema`, `wikidataItemID` — `ID_attribute_schema`.
В `self_consistency` все 601 сущность записаны с `schema: entity_schema`. У `concern` схема `concern_schema` с обязательным
`essentialAttributes.hasHypothesisContent`, у `problem` — `problem_schema` с обязательным `hasStateDiscrepancy`;
`extra_entities_schema.yaml` прямо называет такие требования «instance-level». Ни у одного из 186 + 137 экземпляров
этих атрибутов нет, как нет и `entityNamespace`.

## m5. Русская вики и слияние вики между собой

> **Статус: решено** (коммит `7379649`). `translatedEntity_schema` переведён на `extends: item_schema` и больше
> не требует `definition`/`description`, а правило слияния одноимённых сущностей описано в `AGENTS.md`
> (раздел «Merging same-named entities across wikis»: перевод — неконфликтующее расширение аннотативным
> атрибутом `name_translation`).

`translatedEntity_schema extends entity_schema`, а `entity_schema` требует `definition`. Все 77 файлов перевода
состоят из `name`, `schema`, `kind`, `name_translation` — без `definition` и `description`.

За этим стоит вопрос, на который `AGENTS.md` не отвечает: как складываются одноимённые сущности из разных вики.
Перевод объявляет `law` заново и с другим `schema` (`translatedEntity_schema` вместо `law_schema`) — по правилу
«no overwrites allowed» это перезапись определённого значения. Нужно либо описать слияние, либо сделать перевод
отдельной сущностью со ссылкой на оригинал.

## m6. `generate_graph.py`

> **Статус: решено** (коммит `5701ed0` «improve graph generator: cycle detection, is_correct edges, html escaping»).
> Исправлены все семь пунктов: `open(..., encoding="utf-8")`; обнаружение циклов в `compute_levels` с печатью
> затронутых групп вместо зависания; отношения с `is_correct: false` рисуются отдельным стилем и подписью;
> `html.escape` для подсказок и `escapeHtml` в JS; `vis-network` зафиксирован на `@10.1.2` и подключён с SRI
> (`generate_graph.py:30-31,540`); все `glob` обёрнуты в `sorted(...)`; «возможные» рёбра дедуплицируются
> по ключу `(frm, to, rel_type)`, а не по подписи, и устаревшие типы из `RELATION_STYLES` удалены.

Закоммиченный `index.html` совпадает с данными: после перегенерации те же 70 узлов и 269 рёбер, содержимое идентично.
Дефекты в самом скрипте:

1. **Кодировка.** Четыре вызова `open()` без `encoding`. На Windows (локаль `cp1252`) скрипт молча портит не-ASCII:
   в семи узлах «—» превращается в «â€”» (`concept intension`, `concern`, `deductive law` и ещё четыре).
   На байтах, не определённых в `cp1252`, упадёт с `UnicodeDecodeError`. Воспроизводится запуском без `PYTHONUTF8=1`.
2. **Зависание на цикле.** `compute_levels` поднимает уровень потомка, пока находит путь длиннее; при цикле в `subclassOf`/`partOf`
   не завершается. Проверено: добавлен `general statement subclassOf induction law`, процесс снят по таймауту на строке
   «Computing hierarchical levels...». Циклов в данных сейчас нет, но отношения пишет модель.
3. **`is_correct` читается и не используется:** отношение с `is_correct: false` будет нарисовано обычным ребром. Таких файлов сейчас нет.
4. **HTML-инъекция в подсказке.** `title` собирается из `definition` и `description` без экранирования и попадает в `el.innerHTML`.
   Панель сведений справа экранирует текст, подсказка — нет.
5. `vis-network` подключается с `unpkg.com` без версии и без SRI: страница не работает офлайн и меняется вместе с чужим релизом.
6. **Порядок узлов зависит от файловой системы** (`glob` без сортировки). Перегенерация на другой ОС даёт дифф на 7472 строки
   при тех же данных. Достаточно `sorted(...)`.
7. **Дубль «возможного» ребра.** Сверка с фактическими рёбрами идёт по сокращённой подписи (`generalizes`), а не по типу,
   поэтому `generalizesOver (possible): induction law → phenomenon` рисуется поверх настоящего ребра.
   В `RELATION_STYLES` остались типы без единого файла: `hasSolution` (нет и схемы), `implements`, `isPropositionalFormulationOf`.

## m7. `disjointUnionOf` и `aggregationType`

> **Статус: решено** (коммит `7379649`). Введён третий вид агрегации `collective` для отношений, у которых
> `range` — множество целиком; `unionOf_schema` и `disjointUnionOf_schema` переопределяют его на `collective`
> вместо унаследованного `crossProduct` (`extra_relations_schema.yaml:34`), а для «независимых» комбинаций
> оставлен `union` (`extra_relations_schema.yaml:124` и далее).

`relation_schema` задаёт по умолчанию `aggregationType: crossProduct` — «all domain×range combinations hold simultaneously».
`unionOf_schema` и `disjointUnionOf_schema` его не переопределяют. Тогда `entity disjointUnionOf concrete, abstract`
распадается на `entity disjointUnionOf concrete` и `entity disjointUnionOf abstract`, и каждое по отдельности значит,
что `entity` совпадает с одним членом объединения. Второе значение, `union` («any single combination is valid independently»),
тоже не подходит. Для отношений, где `range` — множество целиком, нужен третий вид агрегации.

---

## Мелочи (nit)

Перечислены как есть; n3 и n6 отдельно не перепроверялись.

- **n1.** `hasStructuralPart` без суффикса `_schema` вопреки `AGENTS.md` (*проекту известно:* `inverse relation schema name lacks schema suffix concern hypothesis`); у `hasPart_schema` нет `description`.
- **n2.** Два файла отношений без `name` и со скалярными `domain`/`range`: `dependsOn/concern dependsOn purpose of consideration.yaml`, `subclassOf/hypothesis subclassOf premise.yaml`.
- **n3.** `README.md` — одна строка. Нет описания цели, зависимостей (`PyYAML`) и способа запуска генератора. `logs.md` — «- initial».
- **n4.** `partOf`/`hasPart` выписаны несимметрично: два `partOf` без парного `hasPart`, девять `hasPart` без `partOf`. Аксиома это допускает, но единой практики нет — как и с замыканием `subclassOf` (см. M1).
- **n5.** `generated_docs/wikidata/wikidata_table.md` устарела: 64 строки на 81 сущность, у 42 строк из 62 определение расходится с файлом сущности, две строки про удалённые `consistency` и `subproblem`, нет `intrinsic value` (`Q3239172`). В `grouping/index.md` нет семи сущностей. Генераторов для этих двух файлов в репозитории нет.
- **n6.** Правило «words are typically separated by a space» против `wikidataItemID`; в примерах встречаются имена в `snake_case`.

## Что проверено и оказалось в порядке

- Ссылочная целостность базовой вики: концы всех 254 отношений существуют; имя файла, поле `name` и имя, собранное из `domain`/`range`, совпадают везде, кроме двух файлов из n2; каталог отношения везде соответствует схеме.
- Циклов в `subclassOf` нет. Нарушений `domainGuard`/`rangeGuard` нет. Экземпляров, имеющих экземпляры, нет. Все `range` у `instanceOf` лежат под `instantiable`. Концы всех отношений попадают в `domain`/`range` своих схем с учётом подклассов.
- Повторяющихся ключей в YAML нет, все файлы разбираются, все в UTF-8.
- Секретов в истории нет: `.env.example` из первых коммитов содержит пустые значения.

## Порядок работ, если чинить

1. Решить, что такое `meta entity`, и снять противоречие M1 — от этого зависит смысл всего остального.
2. Привести язык схем к одной форме, положить валидатор в репозиторий, запускать перед коммитом (M2).
3. Перевесить три схемы на `hasStructuralPart` (M3), исправить QID у `axiom` (m1).
4. Прогнать примеры, перевод и шаблон через валидатор и догнать рефакторинг 12.09 (m2).
5. Перенести связи «соображение → проблема» из фронтматтера в отношения либо объявить фронтматтер источником истины и генерировать отношения из него (m3).
6. Генератор: `encoding="utf-8"`, защита от циклов, сортировка, экранирование подсказки (m6).

## Как повторить

```bash
pip install pyyaml
python etc/probes/probe_corpus.py      # корпус против правил репозитория
python etc/probes/probe_pipeline.py    # конвейер self_consistency, примеры, таблицы
python etc/probes/probe_sat.py         # выполнимость классов и экземпляров, виновные файлы, проверка починки M1
python etc/probes/probe_meta_entity.py # определение meta entity, данное автором, против файлов
```

Скрипты только читают репозиторий и пишут отчёт рядом с собой (`*.report.json`; в отчёте по корпусу — первые 40 строк
на каждый код находки, `--full` сохраняет списки целиком). Что проверяет каждый скрипт, какие допущения делает
и как читать отчёты — в [etc/probes/README.md](../../etc/probes/README.md). Корень репозитория берётся от расположения скрипта
либо первым аргументом. Сверка QID требует сети и в скрипты не включена.
