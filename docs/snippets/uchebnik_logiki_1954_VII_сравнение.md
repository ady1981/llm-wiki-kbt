# Глава VII «Основные законы логического мышления» и `wikis/meta_ontology`: отчёт о соответствии

- **Источник:** С. Н. Виноградов, А. Ф. Кузьмин. «Логика. Учебник для средней школы». 8-е изд. М.: Учпедгиз, 1954. Глава VII «Основные законы логического мышления», §§1–6. Файл в репозитории: `temp/books/uchebnik_logiki_1954.md` (без титульного листа; библиографические данные и соответствие оглавления уточнены в Интернете — см. раздел «Источники»).
- **Объект сравнения:** items вики `wikis/meta_ontology` — entities, схемы сущностей и отношений (`schemas/primary_schema.yaml`, `schemas/extra_entities_schema.yaml`, `schemas/extra_relations_schema.yaml`), relation items, `examples/`.
- **Дата составления:** 2026-10-31.
- **Метод:** сплошной инвентарь понятий и нормативных утверждений главы VII по каждому §; проверка покрытия в корпусе (поиск по именам и содержанию); классификация по шкале; при недостатке информации учебника/корпуса — уточнение в Интернете со ссылками. Ссылки на items даются по именам (в backticks), цитаты определений — по тексту items.

**Шкала оценок:**

| Оценка | Смысл |
|---|---|
| полное | содержание тезиса передано item'ами корпуса непосредственно |
| частичное | передана часть содержания; отдельные аспекты не моделируются |
| структурное | тезис не имеет именованного item'а, но обеспечен механизмом корпуса (схема, флаг, guard, отношение) |
| средство есть, применения нет | схема/поле для выражения тезиса существует, но ни один item его не использует |
| отсутствует | ни item'а, ни механизма; в т.ч. сознательная граница перспективы рассмотрения |

---

## 1. Введение

Глава VII учебника излагает четыре закона логического мышления — закон тождества, закон противоречия, закон исключённого третьего и закон достаточного основания, — которые, по формулировке учебника, «выражают коренные черты мышления: определённость, непротиворечивость, последовательность и обоснованность», и утверждает: «Логические законы являются обязательным условием правильного мышления».

Вики `wikis/meta_ontology` рассматривается через перспективу `classical logic perspective of consideration` («The perspective of consideration through which logical reasoning and analysis are conducted») — то есть ровно через ту классическую логику, чьи законы излагает глава VII. При этом **самих четырёх законов как именованных items в корпусе нет** (поиск по «law of identity», «law of non-contradiction»/«contradiction», «excluded middle», «sufficient reason» по корпусу пуст); производная вики `wikis/classical_logic`, где они легли бы естественнее всего, пока представляет собой пустой scaffolding.

Несмотря на это, содержание главы в значительной степени **реализовано структурно**: нормы правильности мышления в корпусе не провозглашаются отдельными сущностями, а встроены в схемы, guard'ы, аксиомы и отношения (идентификация сущностей по essential attributes, функциональность `hasTruth`, исчерпывающие разбиения `disjointUnionOf`, кластер оснований `ground`). Отчёт фиксирует соответствия тезис за тезисом и отдельно — систематический перечень пробелов (раздел 4).

Показательно, что `docs/article01.md` (статья о проекте) прямо называет учебниковую традицию — «Учебник Логики» (Г. В. Челпанов), «Логика» (С. Н. Виноградов) — мотивацией введения в корпус различения оснований истинности: «в baseline инструкциях и методологии нет „оснований", по которым можно было бы суждения разложить на правдивые и ложные, как это обычно делается в классической логике». То есть покрытие §5 (закон достаточного основания) — проектно-преднамеренное.

---

## 2. Резюме

| § | Тезис учебника | Покрытие в `wikis/meta_ontology` | Оценка |
|---|---|---|---|
| §1 | Законы мышления — отражение необходимых связей объективного мира | `truth` (`correspondsToReality: true`), `fact` (truthmaker), `correspondsTo_schema`/`grounds_schema` | частичное |
| §1 | Четыре закона: тождество, противоречие, исключённое третье, достаточное основание | items отсутствуют; механизмы — ниже по §§ | отсутствует (как items) |
| §1 | Законы — обязательное условие правильного мышления | `soundness`, `rule of inference` (`isSound`), probes/lint | структурное |
| §2 | Каждое понятие — в одном и том же смысле | identification-правила `entity_schema`; `concept intension`; идемпотентность значений атрибутов | структурное (полное в корпусной проекции) |
| §2 | Относительная устойчивость предметов | `identity and persistence via ID essential attribute axiom`, `ID attribute`, `invariant attribute` | частичное |
| §2 | Подмена понятия | `homonymia error` (equivocation) | полное |
| §2 | Софизм — преднамеренная ошибка | `sophism` / `paralogism` (`isIntentional`), `paralogism disjointWith sophism` | полное |
| §3 | Два противоположных высказывания не могут быть оба истинны | `truth disjointWith falsity`; `hasTruth_schema` (`isFunctional: true`); `meta.requiresTruthStatus` | структурное |
| §3 | «в одно и то же время, в одном и том же отношении» | `temporal dimension of consideration`, `relational context`, `aspect`/`viewpoint`, `role` | полное |
| §3 | Противные суждения (оба могут быть ложны) | средство `disjointWith` (дизъюнктность без исчерпывания); смежно `oppositeTo_schema` | средство есть, применения нет |
| §3 | Противоречащие суждения (одно истинно, другое ложно) | средство `oppositeRelation` (пара `escalates_schema` ↔ `notEscalates_schema`); exhaustive `disjointUnionOf` | средство есть, применения нет |
| §3 | Непротиворечивость (совместимость) суждений | `consistentWith_schema` — объявлена, ноль relation items | средство есть, применения нет |
| §3 | «противоречие живой жизни» vs «противоречие рассуждения» | не моделируется; граница классической перспективы | отсутствует |
| §4 | Из двух противоречащих одно истинно, другого (третьего) нет | `truth status disjointUnionOf truth, falsity` (`isDisjointUnionExhaustive: true`); функциональность `hasTruth`; `examples/003-truth-status-ground.yaml` | структурное |
| §4 | Закон не решает, какое суждение истинно, — нужно изучение предметов | `fact checking act`/`fact checking method`, `observational ground`, `correspondsTo_schema` | полное |
| §5 | Всякая истинная мысль должна быть обоснованной | `truth ground`, `hasTruthGround_schema`, `grounded proposition`, `ground disjointUnionOf truth ground, epistemic support` | полное |
| §5 | Логическое основание | `inferential ground`, `deductive ground`, `definitional ground` | полное (без точного имени) |
| §5 | Реальное основание | `fact` (truthmaker), `cause`/`effect`, `grounds_schema` | полное (без точного имени) |
| §5 | Очевидные суждения не нуждаются в особом обосновании | `direct ground`, `observational ground`, `self-evident ground` | полное |
| §5 | Аксиомы не требуют доказательств | `axiom`, `axiomatic ground`, `proof dependsOn axiom` | полное |
| §5 | Доказать = обосновать другой, уже доказанной мыслью | `proof`, `thesis`, `theorem`, `proves_schema`, `deductive ground` | полное |
| §5 | Нарушения обоснования | `fundamentalis error`, `petitio principii error`, `circulus in demonstrando error` | полное |
| §6 | Четыре коренные черты правильного мышления | механизмы корпуса (identification, disjointness, транзитивность `subclassOf`, ground-кластер); именованных items нет | структурное |
| §6 | Истина всегда конкретна | `concrete fact`, `fact checking act`; принцип не item | частичное |
| §6 | Диалектические законы — вне логики | граница `classical logic perspective of consideration` | частичное (граница совпадает) |

**Главный вывод:** ни один из четырёх законов не представлен именованным item'ом, однако их нормативное содержание обеспечено механизмами корпуса; глубина покрытия убывает в порядке §5 → §2 → §4 → §3 → §1/§6. Наименее покрыты: различение противных/противоречащих суждений (средства есть, применений нет) и всё, что касается диалектических оговорок учебника (сознательная граница классической перспективы).

---

## 3. Подробный разбор по §§

### 3.1 §1. Понятие о логическом законе

**Учебник.** «Законы мышления являются отображением в сознании человека необходимых связей материальных предметов»; В. И. Ленин: «логические формы и законы не пустая оболочка, а *отражение* объективного мира». «Логика рассматривает четыре закона логического мышления… Эти законы выражают коренные черты мышления: определённость, непротиворечивость, последовательность и обоснованность». «Логические законы являются обязательным условием правильного мышления».

**Соответствия.**
- Рефлексивная (correspondence) теория истины, на которой стоит §1, в корпусе представлена явно: `truth` — «The property of being in accord with fact or reality» (`correspondsToReality: true`); `fact` — «An abstract obtaining state of affairs in reality to which a true proposition corresponds; the truthmaker that makes the proposition true»; связь «суждение ↔ положение дел» — `correspondsTo_schema` («the truthmaking link from a proposition to the obtaining state of affairs that makes it true») и парная `grounds_schema`. Сам тезис «законы мышления суть отражение законов бытия» как item отсутствует — это философская рамка, а не онтологическая категория.
- Понятие «логический закон» в корпусе распадается на несколько различных классов, и это расхождение принципиально:
  - `law` — «A universal lawlike general statement expressing a persistent relationship between certain phenomena as an invariant regularity over all instances in its domain» (`isUniversal: true`, `isUnconditional: true`) — **дескриптивный** закон явлений;
  - `rule` — «An abstract normative pattern that prescribes or determines how something is to be done…» (`isNormative: true`), причём объявлено `rule disjointWith law` — нормативное и дескриптивное в корпусе разведены как непересекающиеся классы;
  - `principle` — «An abstract entity serving as a fundamental rule or truth from which others are derived», с пометой «Normative/foundational role; not itself a law»;
  - `axiom` — «A proposition that is taken to be true without proof, serving as a starting point for deductive reasoning».
  Законы мышления учебника — **нормативные** требования к рассуждению («каждое понятие должно употребляться…»), следовательно, в терминологии корпуса они не могут быть instances `law` (дескриптивный класс), а являются кандидатами в `axiom`/`principle` (см. раздел 6).
- «Обязательное условие правильного мышления» → `soundness` — «The property of an argument or a formal system whereby truth is preserved…» (`isTruthPreserving: true`); `rule of inference` — «A sound logical pattern…» (`isSound: true`). Обязательность в корпусе обеспечивается не декларацией, а guard'ами схем и проверкой probes (`lint` «exits non-zero when findings are present» — AGENTS.md).
- Рамка: `classical logic perspective of consideration` — перспектива, через которую «logical reasoning and analysis are conducted»; четыре закона учебника — ядро именно этой перспективы, но в её файле они не перечислены (в `description` зафиксирован только perspective-level axiom про `general statement`).

**Оценка:** законы — **отсутствуют** как items; correspondence-основа — **частичное**; нормативность — **структурное** (требуется модельное решение `axiom` vs `principle`).

### 3.2 §2. Закон тождества

**Учебник.** «В данном рассуждении, споре, дискуссии каждое понятие должно употребляться в одном и том же смысле». Онтологическая основа — относительная устойчивость вещей: «Растущее дерево не перестаёт быть деревом, хотя оно находится в состоянии непрерывного изменения»; знакомый «сохраняет основные черты, которые выступают как те же самые на всём протяжении жизни». Нарушение — **подмена понятия**; преднамеренное нарушение — **софизм** (примеры: «вулканы/гейзеры», «рогатый»).

**Соответствия.**

1. **«Каждое понятие — в одном и том же смысле» → identification-правила `entity_schema`.** Правила идентификации корпуса — прямой структурный аналог закона тождества в корпусной проекции:
   - «An entity is identified by the values of its essential attributes: those values constitute the entity's identity» — смысл понятия (= набор существенных признаков) задаёт идентичность;
   - «Changing the value of a defined essential attribute changes the entity's identity (the item becomes a different entity); this grounds the idempotence rule (no overwrites of defined attribute values)» — запрет «переопределения смысла по ходу рассуждения»: изменил значение — получил *другую* сущность, а не ту же самую;
   - «A name does not identify an entity: the same concept may carry different names (`sameIdentityAs` synonyms, translations)» — тождество понятия не зависит от имени.
   Учебник: «Если какое-либо понятие мы употребили в определённом смысле, то в процессе рассуждения мы должны вкладывать в это понятие тот же смысл» — корпус: идемпотентность значений атрибутов и уникальность по essential attributes внутри `schema`-группировки и таксономического класса.
2. **«Смысл понятия»** → `concept intension` — «The internal content (or meaning) of a concept — the set of essential attributes that constitute its definition…»; «The `definition` field of an entity expresses its intension». Поле `definition` каждого item'а — зафиксированный смысл; требование «as brief as possible… must not hinder its necessary completeness» (правила определения `entity_schema`) — аналог ленинского «требовал точного определения понятий».
3. **Относительная устойчивость предметов** → `identity and persistence via ID essential attribute axiom` — «The axiom that identity and persistence over time can be modeled via an essential attribute serving as an ID» (design-аксиома корпуса: «A proposition accepted without proof; a design statement»); `ID attribute` — «An essential attribute whose value uniquely identifies an entity» (`isIdentityConstitutive: true`); `invariant attribute` — «An attribute that keeps the same value against a certain modification» (`isPreservedUnderModification: true`) — «основные черты… выступают как те же самые» при изменении предмета. Оценка: **частичное** (сам философский тезис об относительном покое как основе закона тождества не item, но механизм идентичности-при-изменении есть).
4. **Подмена понятия → `homonymia error`.** Определение: «A logical error in which the same word is used with different meanings within one inference»; «The inference is only apparent: the shared word stands for one concept in a premise and for another in the conclusion, so the premises do not really support the conclusion» (`arisesFromTermAmbiguity: true`). Разбор учебника — «слово „вулканы" употреблено в рассуждении в двух разных значениях… Из-за подмены понятия… получилось двусмысленное употребление слова» — это **дословный** случай `homonymia error` в силлогизме (`syllogism` — instance `rule of inference`; ошибка — классический «учёт четырёх терминов»). Оценка: **полное**.
5. **Софизм → `sophism`.** «A logical error advanced deliberately, with the intention of deceiving or of winning an argument» (`isIntentional: true`); «named after the Sophists» — учебник: «Мастерами умышленно неправильных рассуждений… были… древнегреческие софисты. Отсюда слово „софизм", т. е. логическая ошибка, совершаемая преднамеренно». Непреднамеренная ошибка → `paralogism` (`isIntentional: false`); классы разведены: `paralogism disjointWith sophism`; «the same invalid form can be either, depending on the intent of its author». Оценка: **полное**.
6. **Софизм «рогатый»** («То, чего ты не потерял, ты имеешь. Ты не потерял рогов. Следовательно, ты имеешь рога») учебник объясняет двусмысленностью «не потерял» — то есть как `homonymia error` в обёртке `sophism`. Интернет-уточнение: это парадокс кератин (κερατίνης, «рогатый») Евбулида из Милета (мегарская школа, IV в. до н. э.) — формулировка у Евбулида совпадает с учебниковой дословно; в современном анализе он чаще трактуется как ошибка ложной пресуппозиции / «fallacy of many questions» (утверждение «ты не потерял X» пресуппонирует, что X у тебя был), а не только как эквивокация. Аспект пресуппозиции в корпусе не моделируется (см. раздел 4, пробел 7).
7. **«Содержание понятий меняется… но надо брать в одном смысле»** → в корпусе смысл фиксируется методами определения (`entity definition method`, `definitionMethodStack`), в т.ч. `precising definition`, `stipulative definition` — инструменты установления точного смысла перед рассуждением. Оценка: **частичное**.

**Оценка §2 в целом:** структурно — **полное** (механизм тождества встроен в правила идентификации), как именованный закон — **отсутствует**.

### 3.3 §3. Закон противоречия

**Учебник.** «Два противоположных высказывания не могут быть оба истинными в одно и то же время, в одном и том же отношении». Закон «распространяется на оба вида противоположных мыслей»: противные суждения (пример: «Все планеты имеют атмосферу» / «Ни одна планета не имеет атмосферы») и противоречащие суждения (пример: «Натрий легче воды» / «Натрий не легче воды»). Противные «могут быть оба ложными» (истинно среднее: «Некоторые ученики в нашей группе — отличники»). В разное время / в разном отношении противоположные утверждения непротиворечивы (пример с дождём: май vs июль; пшеница vs овощи). Отличать «логические противоречия» от «противоречий живой жизни».

**Соответствия.**

1. **«Не могут быть оба истинными» → непротиворечивость корпуса.** Три механизма:
   - `truth disjointWith falsity` (relation item; `disjointWith_schema` — «two classes are disjoint, meaning they have no overlapping instances»): ни один носитель не может обладать и истинностью, и ложностью;
   - `hasTruth_schema` — «Assigns a truth value to a proposition», **`isFunctional: true`**: у суждения не более одного truth status;
   - `meta.requiresTruthStatus: true` (в `proposition_schema`-потомках `law`, `axiom`, `theorem`) — «Whether instances under this class must carry exactly one truth status».
   Оценка: **структурное**.
2. **«В одно и то же время» → `temporal dimension of consideration`** — «The temporal framework within which a perspective of consideration is applied (past, present, or future orientation)»; `conceptuallyContainedIn perspective of consideration`.
3. **«В одном и том же отношении» → `relational context`** — «The network of relationships an entity has with other entities within which it is interpreted»; смежно `aspect`/`viewpoint`, `role` («A role is a relationally specified status: its identity is constituted by its relations to its `bearer` and its `relational context`»). Пример учебника с дождём (в мае полезен, в июле вреден; для пшеницы вреден, для огорода полезен) — **дословная иллюстрация** корпусной модели: смена `temporal dimension of consideration` и `relational context` даёт разные истинностные оценки одного предмета без нарушения непротиворечивости. Оценка: **полное**.
4. **Противные суждения → средство `disjointWith`.** Учебник: противные суждения не могут быть оба истинны, но могут быть оба ложны. В корпусе это свойство выражает `disjointWith_schema`: дизъюнктность классов **без исчерпывания** — «no overlapping instances», но объединение не обязано покрывать область (в отличие от `disjointUnionOf_schema` + `isDisjointUnionExhaustive: true`). Если предикатные классы двух суждений `disjointWith`, суждения не могут быть истинны одновременно, однако предмет может попасть ни в тот, ни в другой класс — оба суждения ложны, истинно «среднее». Для контрарных пар самих понятий-сущностей имеется `oppositeTo_schema` — «the domain entity is opposite to the range entity in a specified scale» (использовано: `progressive method oppositeTo regressive method`, `synthetic method oppositeTo analytic method`). Специальных items «противное суждение» и применений к суждениям нет. Оценка: **средство есть, применения нет**.
5. **Противоречащие суждения → средство `oppositeRelation`.** Учебник (§3–§4): из двух противоречащих одно истинно, другое ложно. В корпусе противоречащая пара выражается полем `oppositeRelation` у relation schema — «The name of the relation schema item that is logically mutually exclusive with this one; the pair is to be declared mutually» (`relation_schema` в `primary_schema.yaml`). Рабочий пример пары: `escalates_schema` ↔ `notEscalates_schema` («the domain entity escalates into the range entity» / «does not escalate»). Суждение в корпусе выражается relation item'ом, истинность которого — поле `is_correct` («Is this a correct relation of the `domain` entity to the `range` entity?»); два relation item'а на противоположных схемах с теми же domain/range образуют противоречащую пару: ровно один `is_correct`. Класс-уровневый аналог — исчерпывающее `disjointUnionOf` (см. §4). Применений к декларативным суждениям нет. Оценка: **средство есть, применения нет**.
6. **Согласованность мыслей → `consistentWith_schema`.** «Describes logical compatibility (consistency): the related items can be simultaneously true without contradiction» (domain/range — `proposition`, guards instance/instance, `isSymmetric: true`). Схема полностью готова выражать «в высказываниях не должно быть логической противоречивости», но **не использована ни одним relation item**. Оценка: **средство есть, применения нет**.
7. **«Противоречие живой жизни» vs «противоречие неправильного рассуждения»** (по Ленину — два рода противоречий; первое существует в объективной действительности, второе «словесное, выдуманное») — в корпусе не моделируется; диалектическое противоречие лежит за границей `classical logic perspective of consideration`. Сам учебник (§6) относит диалектические законы к предмету другой науки — граница корпуса совпадает с границей учебника, но различение двух родов противоречий как item отсутствует. Оценка: **отсутствует** (сознательная граница).
8. **Идеологические примеры** (меньшевики, буржуазные дипломаты) — риторический контекст 1954 г., не логическая категория; в корпус не переносятся (и не должны).

**Оценка §3 в целом:** непротиворечивость — **структурное**; условия «время/отношение» — **полное**; противные/противоречащие/согласованность — **средство есть, применения нет**; диалектика — **отсутствует**.

### 3.4 §4. Закон исключённого третьего

**Учебник.** «Из двух противоречащих суждений всегда одно истинное, другое ложное, а третьего быть не может». Примеры противоречащих пар: единичные («Ока — приток Волги» / «Ока не есть приток Волги») и общее с частным («Все жители Венгрии — мадьяры» / «Некоторые жители Венгрии — не мадьяры»). «Противоречащие суждения всегда выражают собой какую-то альтернативу». «Если установлено, что данное суждение истинно, то из этого закономерно следует, что противоречащее ему суждение ложно» (и наоборот). «Знания закона… недостаточно для того, чтобы решить вопрос, какое же именно суждение является истинным… лишь на основе изучения тех предметов». Диалектическая оговорка: движущееся тело «в одно и то же время находится и не находится в данной точке» — «третья, единственно правильная возможность», поэтому пара суждений о нём «не представляет собой альтернативы».

**Соответствия.**

1. **«Третьего не дано» → исчерпывающее разбиение truth status.** `truth status disjointUnionOf truth, falsity` (relation item) с `isDisjointUnionExhaustive: true` — «Whether the partition is exhaustive over the domain class»: `truth status` — «The attribute kind of a proposition's truth status: truth or falsity», «No separate truth-value instances are introduced». Третьего truth status в корпусе существовать не может. Подкрепление: `disjointUnionOf member subsumption axiom` — «each disjoint-union member class is a subclass of the disjoint-union class, even when no explicit subclassOf relation is specified» (`truth subclassOf truth status`, `falsity subclassOf truth status` объявлены и явно).
2. **Ровно одно из двух** = исчерпывание (`disjointUnionOf`) + функциональность (`hasTruth_schema isFunctional: true` — не более одного) + обязательность (`meta.requiresTruthStatus` — «must carry exactly one truth status»). Иллюстрация — `examples/003-truth-status-ground.yaml`: «the sky is blue proposition hasTruth truth» и «the sky is green proposition hasTruth falsity» (пара суждений о небе: одно истинно, другое ложно). Оценка: **структурное** (бивалентность реализована механизмом разбиения, не именованным законом).
3. **Терминологическое уточнение (Интернет).** Учебник смешивает два различных принципа: собственно **закон исключённого третьего** (объектно-языковая схема A ∨ ¬A: из противоречащих суждений одно истинно) и **принцип бивалентности** (семантический тезис: у каждого суждения ровно одно из двух значений истинности). Корпус реализует именно бивалентность на уровне `truth status` (двухэлементное исчерпывающее разбиение + функциональное `hasTruth`), из которой в классической перспективе следует и закон исключённого третьего. Для будущего item'а закона это различение стоит зафиксировать в `description` (см. раздел 6).
4. **«Истинность одного влечёт ложность противоречащего»** → следует из связки механизмов п.2; на реляционном уровне — пара `oppositeRelation`-схем (§3, п.5): если relation item с `is_correct: true` на одной схеме, то на противоположной — ложен. Оценка: **структурное**.
5. **Альтернатива** → `disjunctive proposition` — «A proposition that asserts the connection between a subject and its properties through a set of alternatives» («the number is either even or odd»). Форма альтернативы в корпусе есть; связь «противоречащая пара = исчерпывающая альтернатива» не формализована. Оценка: **частичное**.
6. **Противоречащие пары по форме** (единичное/единичное, общее/частное — A↔O, E↔I квадрата оппозиций): материал для них есть — `quantified statement` («whose truth value depends on predicates, variables, and quantifiers (universal ∀ or existential ∃)»), `categorical proposition`, `general statement`, — но сам квадрат оппозиций (contrary/contradictory/subcontrary/subalternation) в корпусе не представлен (grep по «opposition/subaltern/subcontrary/contrary/contradictory» пуст). Отношение противоречия между формами суждений — это материал главы V учебника; в главе VII оно используется как данное. Оценка: **отсутствует** (терминологический аппарат; см. раздел 4, пробел 8).
7. **«Закон не решает, какое суждение истинно»** → «This question can be resolved only by studying the objects» — в корпусе: `fact checking method`/`fact checking act` («determines whether a claim or proposition corresponds to a fact»; «compares the checked claim with facts taken as the standard»), `observational ground`, `correspondsTo_schema`. Разделение труда совпадает с учебниковым: форма — логике, содержание — изучению предметов. Оценка: **полное**.
8. **Диалектическая оговорка о движущемся теле** — корпус классической перспективы её не воспроизводит: бивалентность безусловна (`isDisjointUnionExhaustive: true` без исключений). Это та же сознательная граница, что в §3 п.7; сам учебник последователен — он выносит диалектику за пределы логики (§6). Оценка: **отсутствует** (граница перспективы).

**Оценка §4 в целом:** **структурное** (бивалентность обеспечена разбиением + функциональностью); именованный закон отсутствует; оговорки — вне перспективы.

### 3.5 §5. Закон достаточного основания

**Учебник.** «Всякая истинная мысль должна быть обоснованной». Онтологическая основа: «Всякое явление в материальном мире имеет свою причину… Нет действия без причины». Не нуждаются в особом обосновании: очевидные суждения («В этой комнате четыре окна» — «кроме показаний органов чувств») и аксиомы («Целое больше своей части» — «положения, которые не требуют доказательств, так как они уже миллионы раз проверены человеком на практике»). Обоснование может быть прямым (факты) и косвенным (рассуждение: «медь — металл; все металлы — хорошие проводники электричества; значит, медь есть хороший проводник»). «Суждения, которые приводятся для обоснования правильности других суждений, называются **логическим основанием**»; его нельзя смешивать с **реальным основанием** (термометр — логическое основание суждения «в комнате тепло»; нагревание печью — реальное). «Всякое логическое основание всегда связано с реальным основанием». «Доказать… значит обосновать её, т. е. привести в качестве достаточного основания её другую мысль, которая доказана уже на практике как достоверная истина».

Это **лучше всего покрытый раздел главы**: корпусной кластер `ground` спроектирован именно под эту традицию (см. `docs/article01.md`). Соответствия поштучно:

| Учебник | `wikis/meta_ontology` | Оценка |
|---|---|---|
| «Всякая истинная мысль должна быть обоснованной» | `grounded proposition` — «A proposition that has a fact as its truthmaker» (`isGrounded: true`); «an ungrounded proposition is false»; `truth ground` — «An epistemic basis that constitutes the truth of a true proposition» (`isTruthConstituting: true`); `hasTruthGround_schema` — «Links a proposition to its epistemic ground type»; `ground disjointUnionOf truth ground, epistemic support` (`isDisjointUnionExhaustive: true`) | полное |
| «Нет действия без причины»; причина и действие | `cause` — «A phenomenon so linked to another phenomenon (the effect) that its event inevitably leads to the effect's event, and its elimination inevitably eliminates the effect» (`necessitatesEffect: true`); `effect` (`isNecessitatedByCause: true`); `causes_schema` («counterfactual dependence: if the cause had not occurred, the effect would not have occurred») | частичное (отношение есть; всеобщая претензия «всякое явление имеет причину» — не item) |
| **Логическое основание** (суждения, обосновывающие другие суждения) | `inferential ground` — «A truth ground on which a proposition's truth is established by inference from other propositions»; `deductive ground` («demonstrated by deductive proof»); `definitional ground` («truth follows from meaning or definition») | полное (без точного имени) |
| **Реальное основание** (нагревание печью) | `fact` — truthmaker («the truthmaker that makes the proposition true»); `grounds_schema` — «the domain fact grounds the range proposition»; `cause`/`effect` — реальная причинная сторона | полное (без точного имени) |
| Различение логического и реального оснований; «логическое основание всегда связано с реальным» | `ground`: «Distinct from `fact`: a fact is an obtaining state of affairs, while a ground is the epistemic basis on which truth or support is established»; `truth ground`: «the fact is the truthmaker, while the truth ground is the epistemic mode of establishing truth»; `grounded proposition`: «Groundedness is conferred through the correspondence/grounding dual pair» | полное; классический прообраз пары — лейбницево-вольфианское различение ratio cognoscendi (основание познания, Erkenntnisgrund) / ratio essendi (основание бытия, Realgrund) — в корпусе не назван (уточнено в Интернете) |
| Очевидные суждения: «Истинность таких суждений очевидна… кроме показаний органов чувств» | `direct ground` — «A truth ground on which a proposition's truth is established without inference»; `observational ground` — «A direct truth ground based on observation or experience» (пример 003: «the sky is blue proposition hasTruthGround direct ground») | полное |
| Аксиомы: «не требуют доказательств» | `axiom` — «A proposition that is taken to be true without proof, serving as a starting point for deductive reasoning»; «Plays the structural role of `premise`»; `axiomatic ground` — «accepted as an axiom or starting point… by stipulation or system-relative starting point»; `proof dependsOn axiom` | полное |
| Аксиомы «миллионы раз проверены на практике» | `self-evident ground` — «A direct truth ground on which a proposition is evident without empirical observation or inference»; контраст в `axiomatic ground`: «an axiom is accepted by stipulation…, not necessarily by immediate evidence» | частичное (нюанс: учебник эмпирически обосновывает аксиомы практикой; корпус разводит stipulation / self-evidence / observation) |
| Два пути для меди: опыт vs рассуждение | опыт: `experiment`/`observation` + `observational ground`; рассуждение: `proof`/`syllogism` + `deductive ground` | полное (дихотомия `direct` vs `inferential ground` воспроизводит пример буквально) |
| «Доказать = привести другую мысль, доказанную как достоверная истина» | `proof` — «A deductive demonstration that a proposition follows necessarily from axioms and previously established propositions by the inference rules of a deductive system»; `thesis` («the target claim the reasoning aims to prove»); `theorem`; `proves_schema`; `deductive ground` | полное |
| Ссылка на учение Мичурина как логическое основание; «логическое основание… только когда оно является выражением фактов действительности» | `theory` (guards: `isTestable`, `explainsPhenomena`, `isEvidentiallySupported` — «supported by a body of evidence from many independent strands»); риск принять необоснованный авторитет → `fundamentalis error` | полное |
| Нарушения закона достаточного основания | `fundamentalis error` — «the reasoning rests on a false or unproved foundation… deriving a claim from an authority wrongly taken as infallible»; `petitio principii error` — «The argument is deductively valid yet epistemically idle… the conclusion already appears among its own premises»; `circulus in demonstrando error` — «proof presupposes the very proposition it sets out to establish» (все — `subclassOf` `deduction error` `subclassOf` `logical error`) | полное (таксономия корпуса богаче учебника: детализирована глава XII «Доказательство») |
| «против… суждений, принимаемых на веру» (религия, суеверия) | нормативная сторона: `meta.requiresTruthStatus`, обязательность `hasTruthGround` для truth ground; идеологический контекст не моделируется | частичное |
| Достоверное vs вероятное обоснование | `epistemic support` — «An epistemic basis that supports an assertion without constituting its truth»; «defeasible: it can warrant assertion while the proposition remains false»; `inductive support` (`isTruthConstituting: false`) | полное + уточнение корпуса: индуктивная поддержка сознательно **не** считается основанием истинности — тоньше, чем «привести… достоверную истину» учебника |

**Оценка §5 в целом:** **полное** (термины «логическое/реальное основание» не носят точных имён, но дистинкция проведена последовательнее, чем в учебнике: `ground` (эпистемическое) / `fact`+`cause` (реальное), `truth ground` (constituting) / `epistemic support` (defeasible)).

### 3.6 §6. Значение логических законов

**Учебник.** Законы «выражают коренные черты правильного мышления: определённость, непротиворечивость, последовательность и доказательность». «Законы правильного мышления не могут указать нам, какие именно высказывания являются… истинными… Истина всегда конкретна». «Бессознательное использование законов представляет собой более низкую ступень культуры мышления по сравнению с сознательным применением». «Законы логического мышления… не исчерпывают собой всех законов мышления… диалектические законы… составляют предмет другой науки».

**Соответствия.**

1. **Четыре черты правильного мышления → механизмы корпуса** (именованных items черт нет — см. раздел 4, пробел 5):
   - *определённость* → identification-правила `entity_schema` (идентичность по essential attributes, идемпотентность), `concept intension`, `definitionMethodStack`;
   - *непротиворечивость* → `truth disjointWith falsity`, `hasTruth_schema isFunctional`, сеть `disjointWith`-отношений (30+ items), probes (`lint` «exits non-zero when findings are present»);
   - *последовательность* → `subclassOf inheritance transitivity axiom`, `subclass essential attribute inheritance axiom` («a subclass inherits the essential attributes of its superclass… inherited attributes are never overwritten»);
   - *доказательность/обоснованность* → ground-кластер + `meta.requiresTruthStatus` + `hasTruthGround`.
   Обобщающий атрибут — `soundness` (`isTruthPreserving: true`).
2. **«Истина всегда конкретна»** → `concrete fact` — «A concrete fact is a spatiotemporal obtaining state of affairs — the concrete realization of an abstract `fact`» (`realizes_schema`); установление истины по конкретным условиям — `fact checking act`/`method`. Принцип как таковой — не item. Оценка: **частичное**.
3. **«Законы не указывают, какие высказывания истинны»** → в корпусе это разделение проведено явно: назначение truth status — акты `hasTruth`/`hasTruthGround` (instance-уровень), а не «законы»; законы/схемы задают лишь форму допустимого. Оценка: **полное** (как разделение труда).
4. **«Сознательное применение законов выше бессознательного»** → корпус и есть аппарат сознательного применения: design-аксиомы реифицированы как items («A proposition accepted without proof; a design statement» — `instance kind distinction axiom`, `dual relation consistency axiom` и др.), каждая с `hasTruth truth` + `hasTruthGround axiomatic ground`; соблюдение проверяется программно (probes). Оценка: **структурное**.
5. **«Диалектические законы — вне логики»** → корпус ограничен `classical logic perspective of consideration`; диалектика не моделируется. Границы учебника и корпуса **совпадают**. Оценка: **частичное** (граница зафиксирована, но сам факт демаркации в корпусе не описан).

---

## 4. Пробелы знаний (результат систематического поиска)

Сплошной инвентарь понятий и утверждений главы VII (§§1–6) с проверкой покрытия grep'ом и чтением items. Статусы: **отсутствует** (нет ни item'а, ни механизма), **частичное** (покрыто не всё), **средство есть, применения нет** (схема/поле существуют, ноль items), **граница** (сознательно вне перспективы).

| # | Понятие / утверждение учебника (§) | Статус | Чего именно не хватает |
|---|---|---|---|
| 1 | Закон тождества (§2) | отсутствует | нет entity; содержание обеспечено identification-правилами `entity_schema` и `identity and persistence via ID essential attribute axiom` |
| 2 | Закон противоречия (§3) | отсутствует | нет entity; содержание — `truth disjointWith falsity`, `hasTruth_schema isFunctional`, `meta.requiresTruthStatus` |
| 3 | Закон исключённого третьего (§4) | отсутствует | нет entity; содержание — `truth status disjointUnionOf truth, falsity` (`isDisjointUnionExhaustive: true`) + функциональность `hasTruth` |
| 4 | Закон достаточного основания (§5) | отсутствует | нет entity с именем закона; содержание **полностью** покрыто кластером `ground` |
| 5 | Определённость, непротиворечивость, последовательность, обоснованность — черты правильного мышления (§1, §6) | отсутствует | нет именованных items/атрибутов черт; `consistency` числится в `generated/grouping/index.md`, но в `entities/` отсутствует (устаревший артефакт, см. раздел 5) |
| 6 | Относительный покой / устойчивость вещей как онтологическая основа закона тождества (§2) | частичное | есть `state`, `invariant attribute`, identity-аксиома; нет понятия «относительная устойчивость при изменении» как таковой |
| 7 | Подмена понятия в широком смысле (§2) | частичное | `homonymia error` покрывает словесную эквивокацию; amphiboly лишь упомянута в его `description` — отдельного item нет; многозначность слова как языковое явление не item; пресуппозиционный аспект софизма «рогатый» (fallacy of many questions — по Интернет-уточнению) не моделируется |
| 8 | Противные и противоречащие суждения; квадрат оппозиций (§3–§4) | средство есть, применения нет | `disjointWith` (контрарность: дизъюнктность без исчерпывания) и `oppositeRelation` (контрадикторность: взаимоисключающая пара схем, образец `escalates_schema` ↔ `notEscalates_schema`) существуют, но: нет vocabulary квадрата оппозиций (contrary/contradictory/subcontrary/subalternation — grep пуст), нет relation items, выражающих противоречащие/противные пары суждений |
| 9 | Согласованность (непротиворечивость) множества суждений (§3) | средство есть, применения нет | `consistentWith_schema` объявлена (domain/range `proposition`, instance-guards, symmetric), ноль relation items |
| 10 | «Противоречие живой жизни» vs «противоречие неправильного рассуждения» (§3) | граница | различение не моделируется; диалектические противоречия — вне `classical logic perspective of consideration`; сам учебник (§6) выносит диалектику за пределы логики |
| 11 | Движущееся тело «находится и не находится в данной точке»; отказ от альтернативы (§4) | граница | бивалентность корпуса безусловна; «третья возможность» не выразима — и не требуется в классической перспективе |
| 12 | Всеобщая причинность: «Нет действия без причины» (§5) | частичное | `cause`/`effect`/`causes_schema` моделируют каузальное отношение; универсальное утверждение «всякое явление имеет причину» не item |
| 13 | «Логическое основание» / «реальное основание» как термины (§5) | частичное | содержание покрыто (`truth ground` vs `fact`/`cause`), точных имён нет; классическая пара ratio cognoscendi / ratio essendi (Лейбниц—Вольф—Кант; уточнено в Интернете) в описаниях не названа |
| 14 | «Истина всегда конкретна» как принцип (§6) | частичное | `concrete fact`, `fact checking act` покрывают сущностную и операциональную стороны; сам принцип — не item |
| 15 | Бивалентность vs закон исключённого третьего (§4) | частичное (терминология) | учебник смешивает оба принципа в одной формулировке; корпус реализует бивалентность; различение (уточнено в Интернете) нигде в корпусе не зафиксировано — стоит учесть при создании item'а закона |

Из 15 позиций: 4 — отсутствие именованных законов при полном/структурном покрытии содержания (1–4), 2 — сознательные границы перспективы (10, 11), 3 — «средство есть, применения нет» (8, 9 и частично 7), остальные — частичные покрытия.

---

## 5. Побочные находки

1. **Устаревший generated-артефакт:** `generated/grouping/index.md` перечисляет в группе «Statement vocabulary» entity `consistency`, файл `entities/consistency.yaml` отсутствует (как и всякий item с таким именем; есть только `dual relation consistency axiom` и `consistentWith_schema`). Кандидат на перегенерацию индекса либо на восстановление удалённой entity.
2. **Неиспользуемая схема:** `consistentWith_schema` не имеет ни одного relation item (подтверждено grep по `relations/`).
3. **Пустая вики `classical_logic`:** только `.gitkeep`-файлы и `log.md` — глава VII учебника была бы естественным первым ingest-источником именно для неё (перспектива вики — `classical logic perspective of consideration`).
4. **Идентификация источника:** файл `temp/books/uchebnik_logiki_1954.md` не содержит титульного листа; по совпадению структуры глав (вплоть до названий §§ главы VII: «Понятие о логическом законе. Закон тождества. Закон противоречия. Закон исключённого третьего. Закон достаточного основания. Значение логических законов») с оглавлением, опубликованным на archive.org, книга идентифицирована как: Виноградов С. Н., Кузьмин А. Ф. Логика: учебник для средней школы. 8-е изд. М.: Учпедгиз, 1954. 176 с. Файл `temp/books/Chelpanov_V_G_Uchebnik_logiki_1915_2010_9.md` — другой учебник (Челпанов, 1915), на который также ссылается `docs/article01.md`.

---

## 6. Возможные направления ingest (рекомендации, не выполнялись)

1. **Четыре закона как items.** Наиболее согласованный с корпусом способ — instances `axiom` по образцу design-аксиом (`identity and persistence via ID essential attribute axiom` и др.): `kind: entity`, `schema: proposition_schema`, `essentialAttributes.isPropositionalAtomic: true`, relations `instanceOf axiom` + `hasTruth truth` + `hasTruthGround axiomatic ground`. Альтернатива — `principle` («Normative/foundational role; not itself a law»). **Не** instances `law`: `law` в корпусе дескриптивен («an invariant regularity over all instances in its domain»), а объявленное `rule disjointWith law` разводит нормативное и дескриптивное; законы мышления нормативны. Проверенные Wikidata QID для `wikidataItemIDStack`: закон тождества — **Q2372261** («logic statement saying that each thing is the same as itself»), закон непротиворечия — **Q868437** (label «law of noncontradiction»), закон/принцип исключённого третьего — **Q468422** (label «principle of excluded middle», alias «law of excluded middle»), принцип достаточного основания — **Q636778** («principle that everything must have a reason or a cause»). В `description` law of excluded middle стоит зафиксировать различение LEM/бивалентности (пробел 15); в `description` закона достаточного основания — пару ratio cognoscendi/ratio essendi ↔ `truth ground`/`fact` (пробел 13). Цитаты учебника можно легально сохранить через `meta.sources` (`NSEntity_schema`: «Source passages the entity's content was drawn from», reference `linkType: file` + `lineNumber`).
2. **Противоречащие пары суждений.** Паттерн `escalates_schema`/`notEscalates_schema`: пара relation schemas с взаимным `oppositeRelation`; суждения — relation items с `is_correct`. Применимо, например, к pairs вида `A hasTruth truth` / `A hasTruth falsity` (последнее уже выражается функциональностью `hasTruth` — дублировать не следует; `oppositeRelation` нужен для содержательных пар).
3. **Противные пары понятий.** `disjointWith` relation items между контрарными классами (не исчерпывающими область) — например, для шкал качества; для сущностей-«полюсов» шкалы — `oppositeTo_schema` («opposite… in a specified scale»; шкалу задавать sub-схемой, как требуют `description` схемы).
4. **Согласованность суждений.** Активировать `consistentWith_schema` relation items там, где два суждения корпуса совместно истинны (например, внутри примеров и design-аксиом).
5. **Терминологическая привязка §5.** Отдельные entities «логическое основание»/«реальное основание» не нужны (нарушилось бы правило necessity justification `entity_schema` — содержание уже несёт `truth ground`/`fact`+`cause`); достаточно упоминания терминов учебника и лейбницевой пары в `description` существующих items при следующем их пересмотре.
6. **Квадрат оппозиций** (contrary/contradictory/subcontrary/subalternation) — кандидат на расширение vocabulary суждений (материал глав V–VI учебника); до создания применять предостережение AGENTS.md о class-level relations: каждая такая связь — универсально квантифицированное утверждение, требующее проверки instance-чтения по `aggregationType`.
7. **Дом для новых items:** `wikis/classical_logic` (пустая вики с той же перспективой) предпочтительнее `meta_ontology`: законы мышления — содержание классической логики, а не метаонтологии; при этом одноимённая entity в разных вики означает то же понятие (правило слияния AGENTS.md), поэтому дублирования не возникнет.

---

## Источники (Интернет-уточнения)

Уточнения выполнялись там, где данных учебника и корпуса не хватало (выходные данные книги, QID'ы, историко-терминологические соответствия):

1. Библиографические данные и оглавление книги (идентификация файла): [Виноградов С. Н., Кузьмин А. Ф. Логика: учебник для средней школы. 8-е изд. М.: Учпедгиз, 1954 — archive.org/details/logika](https://archive.org/details/logika).
2. Wikidata QID четырёх законов (через Wikidata API `wbsearchentities`): [Q2372261 — law of identity](https://www.wikidata.org/wiki/Q2372261); [Q868437 — law of noncontradiction](https://www.wikidata.org/wiki/Q868437); [Q468422 — principle of excluded middle](https://www.wikidata.org/wiki/Q468422); [Q636778 — principle of sufficient reason](https://www.wikidata.org/wiki/Q636778).
3. Пара ratio essendi / ratio cognoscendi (прообраз «реального/логического основания»): [SEP: Christian Wolff](https://plato.stanford.edu/entries/wolff-christian) (ratio essendi — «reason of being», ratio fiendi — «reason of becoming»); [SEP: Principle of Sufficient Reason](https://plato.stanford.edu/entries/sufficient-reason); [A Guide to Ground in Kant's Lectures on Metaphysics (Cambridge)](https://www.cambridge.org/core/books/kants-lectures-on-metaphysics/guide-to-ground-in-kants-lectures-on-metaphysics/104B35F5E087F25FD45F9C343C338AD0) (ratio cognoscendi — ground of knowing / ideal ground; ratio essendi — real ground).
4. Софизм «рогатый»: [Wikipedia: Eubulides](https://en.wikipedia.org/wiki/Eubulides) — «The Horns (keratinês) paradox: What you have not lost, you have. But you have not lost horns. Therefore, you have horns» (мегарская школа; современная трактовка — [fallacy of many questions / ложная пресуппозиция](https://blog.oup.com/2017/08/eubulides-paradoxes-philosophy)).
5. Квадрат оппозиций (contrary / contradictory / subcontrary / subalternation): [Wikipedia: Square of opposition](https://en.wikipedia.org/wiki/Square_of_opposition).
6. Бивалентность vs закон исключённого третьего: [Wikipedia: Law of excluded middle](https://en.wikipedia.org/wiki/Law_of_excluded_middle); [Wikipedia: Bivalence](https://en.wikipedia.org/wiki/Bivalence).
7. Эквивокация и амфиболия: [Wikipedia: Equivocation](https://en.wikipedia.org/wiki/Equivocation).

Все корпусные соответствия проверены непосредственно по файлам `wikis/meta_ontology` (чтение items и grep-поиск); цитаты определений приведены по тексту items.
