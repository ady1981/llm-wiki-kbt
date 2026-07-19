# 12. Проверка онтологичности и универсальности

## Короткий вердикт

Текущая концепция является **заготовкой лёгкой вычислительной онтологии и расширяемым языком описания**, но пока не является формальной foundational ontology и не подтверждает заявленную универсальность.

Самое точное описание текущего состояния:

> Perspective-aware ontology authoring meta-model: минимальный формат, в котором можно объявлять сущности, схемы и отношения, но чьи онтологические обязательства и правила вывода ещё не определены достаточно строго.

| Проверяемое утверждение | Вердикт |
|---|---|
| «Это просто набор текстов» | Нет: в проекте есть vocabulary, taxonomy-like relations и schema constraints |
| «Это онтология» в широком knowledge-engineering смысле | **Частично да**, как proto/lightweight ontology |
| «Это формальная онтология» | **Пока нет**: отсутствуют model/executable semantics и consistency checking |
| «Это foundational/top-level ontology» | **Нет**: нет системы domain-neutral категорий, identity, dependence, time и change |
| «Формат может вместить описание любого домена» | **Почти да**, благодаря общим `entity/relation` и extensions |
| «Он одинаково осмысленно классифицирует любой домен» | **Нет**: generic encodability маскирует categorical gaps |
| «Универсальность доказана» | **Нет**: нет cross-domain competency suite и mappings |
| «Из этого можно сделать универсальный ontology framework» | **Да**, и это реалистичнее, чем изобретать ещё одну единственную universal ontology |

Критически важно различать два тезиса:

```text
Можно записать что угодно ≠ система знает, что это за вид сущего.
```

Любой объект можно положить в поле `entity`, а любую связь — в `relation`. Такая синтаксическая универсальность достигается почти бесплатно. Онтологическая универсальность начинается там, где система способна одинаково непротиворечиво различать объект, событие, качество, роль, информацию, социальный институт, число и возможное состояние, а затем применять к ним корректные общие правила.

## 1. Что считается онтологией

В классической knowledge-engineering формулировке ontology задаёт представительный vocabulary некоторой области: классы, отношения, функции и другие объекты, предназначенные для разделяемого и повторно используемого знания. Это исходная линия работы Томаса Грубера [A Translation Approach to Portable Ontology Specifications](https://tomgruber.org/writing/ontolingua-kaj-1993.pdf).

Более строгий анализ [What Is an Ontology?](https://iaoa.org/isc2012/docs/Guarino2009_What_is_an_Ontology.pdf) различает conceptualization, её vocabulary/specification и формальные модели. Наличие терминов ещё не означает, что допустимые интерпретации терминов достаточно ограничены.

Для **top-level ontology** требования выше. [ISO/IEC 21838-1](https://www.iso.org/standard/71954.html) рассматривает domain-neutral ontology, которая служит верхним hub для domain ontologies и поддерживает semantic interoperability, data exchange, retrieval, integration и analysis.

Отсюда рабочая лестница:

| Уровень | Что требуется | Состояние KBT |
|---|---|---|
| Vocabulary | термины и определения | Есть частично |
| Taxonomy | `subclassOf`, disjointness, instance typing | Намечено, но внутренне несогласованно |
| Lightweight ontology | типизированные relations и constraints | Намерение есть, runtime отсутствует |
| Formal ontology | заданные интерпретации, аксиомы, consistency/inference | Не достигнуто |
| Foundational ontology | общие категории бытия и критерии их различения | Не достигнуто |
| Universal/top-level hub | domain-neutral coverage, mappings, interoperability evidence | Не достигнуто |

Поэтому слово «онтология» для проекта допустимо, если рядом есть квалификация **experimental/lightweight/proto-ontology**. Слова «формальная», «foundational» и «универсальная» сейчас создают более сильное обещание, чем способен выполнить артефакт.

## 2. Пять разных универсальностей

Спор «универсальна ли она» бессмысленен без уточнения значения.

### 2.1. Синтаксическая универсальность

Можно ли технически создать запись для любого предмета?

Текущая оценка: **высокая**. Общие `entity`, `relation`, свободный Markdown и schema extension позволяют записать почти всё.

Цена: неизвестное понятие всегда можно спрятать в `description`, не сделав его машинно понятным.

### 2.2. Категориальная универсальность

Есть ли общая система категорий, в которой разные виды сущего получают непротиворечивое место?

Текущая оценка: **низкая**. Основная верхняя развилка `abstract/concrete` определена через возможность иметь instances, а не через способ существования. Events, qualities, roles, information objects, social objects, collections, spatial/temporal regions и modal entities не различаются.

### 2.3. Семантическая универсальность

Одинаково ли понимаются relations и axioms во всех wiki?

Текущая оценка: **низкая**. Нет формальной семантики arrays, inheritance, perspectives, `is_correct`, open world и change. Свободное extension может менять смысл от wiki к wiki.

### 2.4. Интеграционная универсальность

Может ли KBT быть общим hub для разных domain ontologies и стандартов?

Текущая оценка: **не реализована**. Нет stable IRIs/IDs, import/mapping semantics, equivalence strength, conservative extension tests или экспорта в RDF/OWL/SHACL.

### 2.5. Эмпирическая универсальность

Показано ли на разных доменах, что общие категории действительно работают?

Текущая оценка: **не проверялась**. Наличие нескольких wiki демонстрирует повторное использование файлового формата, но не достаточность или корректность meta ontology.

## 3. Что именно утверждает текущая meta ontology

В `wikis/meta_ontology` фактически видны четыре группы идей:

1. root `entity`;
2. предполагаемое разделение `entity` на `abstract` и `concrete`;
3. attributes, разделённые на `essential` и `accidental`;
4. `perspective of consideration` и её компоненты.

Отдельно schema-level разрешает два `kind`: `entity` и `relation`. Документация при этом называет три первичные категории: entity, attribute и relation.

Это не единая система категорий, а наложение трёх разных уровней:

- **онтологический:** что существует — entity, attribute, relation;
- **метамодельный:** как сериализуются items — kind/schema/fields;
- **эпистемический:** из какой perspective производится рассмотрение.

Пока они не разведены, одни и те же слова выполняют несколько несовместимых функций.

## 4. Главные онтологические пробои

### 4.1. Entity, attribute и relation не образуют согласованную тройку

Если attribute существует как самостоятельная первичная категория, почему у него нет `kind: attribute`? Если attribute — разновидность entity, почему документация ставит его рядом с entity? Если relation является item, является ли она также entity в смысле «Ideal or Real Being»?

Текущая система одновременно допускает три чтения:

```text
A. item = entity | relation; attribute — поле
B. being = entity | attribute | relation
C. attribute тоже записывается как entity
```

Это не просто naming issue. От ответа зависит, может ли attribute иметь identity, собственные attributes, provenance, time и relations.

Рекомендация: в метамодели использовать нейтральные `resource/type/individual/predicate/assertion/value`, а онтологические категории задавать отдельным upper profile.

### 4.2. `abstract/concrete` определены не онтологически

Сейчас:

- `abstract` — class, у которого аксиоматически нет direct instances;
- `concrete` — class, способный иметь direct instances, чьи instances существуют в некоторой environment.

Это различие **abstract class vs instantiable/concrete class из software modeling**, а не стандартное различие abstract vs concrete entities.

Контрпримеры:

- класс `Number` имеет instances `2`, `3`, поэтому по текущему правилу станет concrete, хотя числа обычно служат примером abstract objects;
- класс `Unicorn` без актуальных instances станет abstract, хотя его экземпляры задуманы как возможные живые существа;
- временно пустой класс `Living dodo` изменит верхнюю категорию из-за исчезновения последнего экземпляра;
- логически невозможный класс `Round square` будет выглядеть abstract только потому, что пуст;
- конкретный камень или число `2` сами не являются class entities и не получают ясного места в этой дихотомии.

Следовательно, partition не invariant относительно времени, неполноты данных и различия actual/possible.

Дополнительный фактический дефект: relation-файл `entity disjointUnionOf abstract, concrete.yaml` указывает в `domain` не `entity`, а `aspected entity attribute`. Формально даже предполагаемая partition сейчас не утверждена над entity.

### 4.3. Смешаны schema, class и individual

В примерах присутствуют минимум три уровня:

```text
cat_schema → cat → Alice
```

Но `cat` и `Alice` имеют один `kind: entity`; роль class появляется только из relation `Alice instanceOf cat`. Отдельного различия `Type` и `Individual` нет.

В meta ontology `common sense` одновременно:

- описывается как cognitive ability;
- объявляется `instanceOf perspective of consideration`;
- объявляется `subclassOf abstract`.

То есть один node используется и как individual, и как class, без явной метамодели, OWL punning или higher-order semantics. Любые выводы через `instanceOf/subclassOf` становятся неоднозначными.

### 4.4. Perspective — эпистемология, а не верхняя онтология

`perspective of consideration`, viewpoint, purpose, evaluation criteria и methodology описывают **как субъект рассматривает или оценивает знание**. Это ценно, но отвечает на вопрос об epistemic context, а не на вопрос о наиболее общих видах существующего.

Большая часть `meta_ontology` поэтому ближе к ontology of descriptions/contexts или argumentation framework, чем к foundational ontology всего сущего.

Опасность: если любая несовместимость объясняется другой perspective, ontology перестаёт делать общие commitments. Perspective должна scope-ить assertions и rule policies, но не заменять identity и truth conditions.

### 4.5. Компоненты perspective ошибочно сведены к `partOf`

Viewpoint, purpose, methodology и evaluation criteria могут быть полями спецификации, зависимыми information objects, roles или parameters. Не доказано, что все они являются частями в одном mereological смысле.

Если общий `partOf` когда-либо станет транзитивным, смешение разных видов composition породит ложные выводы. Нужны разные relations:

- `hasParameter`;
- `adoptsMethod`;
- `hasPurpose`;
- `usesEvaluationCriterion`;
- `scopesToTime`;
- `describesAspect`.

Файл `aspect hasPart aspect feature.yaml` дополнительно имеет перевёрнутые domain/range и повторяет направление `aspect feature partOf aspect` вместо inverse.

### 4.6. Essential/accidental требует identity и modality

Назвать attribute essential — значит утверждать, что bearer не может оставаться тем же самым видом/индивидом без этого attribute. Для такой проверки нужны:

- чья identity рассматривается;
- type или individual level;
- modal necessity;
- temporal persistence;
- context/classification;
- критерий «перестаёт быть тем же».

Ничего из этого формально не задано. Поэтому разделение essential/accidental сейчас является человеческой аннотацией, а не вычислимой ontology.

Кроме того, relation `aspected entity attribute disjointUnionOf essential attribute, accidental attribute` не подкреплена `subclassOf`-аксиомами и executable union semantics.

### 4.7. Identity заявлена relation, но критериев identity нет

`sameIdentityAs` смешивает:

- два термина для одного concept;
- два records об одном individual;
- identity двух concepts;
- synonymy.

Это разные relations. К тому же aliases записаны inline-полем `sameIdentityAs`, хотя архитектура требует хранить relations только в `relations/`.

Для универсальной ontology identity — центральный вопрос: что делает реку, человека, организацию, файл или программный сервис тем же объектом после изменения? Текущая модель ответа не даёт.

### 4.8. Relation semantics недостаточна

`domain/range` используются как arguments конкретного relation instance, хотя в RDF/OWL эти слова обычно обозначают type constraints predicate. Массивы не определяют binary/n-ary semantics.

В результате фраза «A relation B и C» может означать:

- два бинарных assertions;
- одно отношение к collection;
- n-ary fact;
- set-theoretic constructor.

Для universal representation это критично: purchase, marriage, measurement, medical observation и access permission обычно требуют qualifiers или n-ary patterns.

### 4.9. Логическая целостность не обеспечена

Текущие blockers:

- `disjointWith` ошибочно объявлено транзитивным;
- intended root partition содержит неверный domain;
- `hasPart` inverse продублирован и в одном случае перевёрнут;
- часть ключевых entities не имеет `kind/schema/definition`;
- configs ссылаются на отсутствующие schema filenames;
- основной schema-файл не разбирается как YAML;
- relation instances не проходят заявленные inherited requirements, если `hasAttribute` действительно означает обязательность.

Ontology с inconsistent или неисполняемыми axioms не может служить universal hub: ошибка верхнего уровня размножается во всех domain extensions.

## 5. Cross-domain stress-test

В таблице различаются три результата:

- **Записать можно** — создать generic entity и prose description;
- **Классифицировать нельзя** — meta ontology не даёт устойчивой верхней категории;
- **Вывести нельзя** — отсутствует формальная relation/rule semantics.

| Тестовый случай | Что должна различать foundational ontology | Результат текущей концепции |
|---|---|---|
| Конкретный камень | physical individual, matter, persistence | Записать можно; upper type отсутствует |
| Класс `Stone` | universal/type, не individual | Смешивается с общим `entity` |
| Число `2` | abstract individual | Не помещается в definition `abstract class without instances` |
| Теорема Пифагора | proposition/information content/abstract object | Только generic entity; truth/bearer не различены |
| Краснота яблока | quality, bearer, value | Attribute не имеет согласованного ontological status |
| Температура 20°C в момент t | measurement, unit, quality, time | Нет value/unit/observation/temporal pattern |
| Встреча | event/process with participants and interval | Только generic entity; participation и time не формализованы |
| Пожар продолжается час | occurrent с temporal parts | `temporal dimension of consideration` описывает взгляд, не время события |
| Человек становится студентом | anti-rigid role, bearer, valid time | `student` легко ошибочно сделать subclass Person |
| Болезнь/способность | dependent continuant/disposition | Не отличается от attribute или entity |
| Семья/команда | collection with membership | Collection/membership отсутствуют; `partOf` слишком общий |
| Корпорация | social object, dependence on institution/people | Только generic entity; social constitution отсутствует |
| Договор | social object + information content + document carrier | Эти три уровня не различаются |
| PDF и содержащийся в нём текст | physical/digital bearer vs information object | `sameIdentityAs` может ошибочно склеить их |
| Claim из источника | proposition, assertion, provenance, confidence | Истина смешана с `is_correct`; statement model отсутствует |
| Банковский перевод | n-ary event: sender, receiver, amount, time | Binary arrays семантически неоднозначны |
| Рука является частью человека | bona fide part, time-indexed parthood | Записать можно; вид parthood и time не заданы |
| Человек находится в комнате | spatial location, не parthood | `locatedIn extends partOf` создаёт category error |
| Отверстие в сыре | dependent feature/region | Не имеет места кроме generic entity |
| Отсутствие оплаты | negative fact/absence | Нет semantics явного отрицания |
| Единорог | fictional/possible entity vs empty actual class | Ошибочно связывается с `abstract` через отсутствие instances |
| Будущий план | intentional information object about possible events | Modality/intentionality не представлены |
| Один человек в medical/legal perspectives | identity across contexts + scoped assertions | Perspective описана, но cross-perspective identity/proof не определены |
| Python class `User` | software artifact representing a type | Ontology class и programming class не различаются |
| Версия сервиса после breaking change | identity/version/supersession | Stable identity и persistence criteria отсутствуют |

Итог stress-test: **25 из 25 случаев можно описать prose**, но ни один набор общих ontological invariants не покрывает их без ad hoc extensions. Это доказывает универсальность контейнера, а не онтологии.

Число 25 здесь не статистическая метрика качества, а покрытие специально выбранных category probes.

## 6. Сопоставление с foundational ontologies

Цель сравнения — не объявить одну школу истинной, а увидеть отсутствующие различения.

| Семейство | Типичные верхние различения | Что выявляет в KBT |
|---|---|---|
| [BFO](https://www.iso.org/standard/74572.html) | continuant/occurrent, independent/dependent, process, temporal/spatial regions | нет объектов, процессов, зависимых качеств и времени как разных categories |
| [DOLCE](https://arxiv.org/abs/2308.01597) | endurant, perdurant, quality, abstract; cognitive/linguistic orientation | perspective layer можно связать с descriptions, но сейчас он заменяет ontic layer |
| [UFO](https://www.inf.ufes.br/~gguizzardi/Applied_Ontology__UFO__Unified_Foundational_Ontology.pdf) | types/individuals, objects/events, modes, roles, relators, social entities | особенно заметны пробелы roles, relations-as-relators, social objects и identity |
| [OntoClean](https://www.loa.istc.cnr.it/old/Papers/CACM2002.pdf) | rigidity, identity, unity, dependence для taxonomy | essential/accidental заявлены без formal meta-properties |

KBT не обязан копировать любую из систем. Но если он отклоняет их различения, нужны собственные определения, axioms и failing examples. Сейчас вместо альтернативной теории имеется более грубая классификация.

## 7. Профиль оценки текущей универсальности

Шкала: `0` — отсутствует, `1` — намечено, `2` — частично работает, `3` — формально определено и проверено. Это диагностический профиль, не научно стандартизованный composite score.

| Критерий | 0–3 | Основание |
|---|---:|---|
| Domain-neutral naming | 2 | entity/relation/perspective достаточно общие |
| Extensibility | 2 | schema extensions разрешены, но merge semantics не исполняется |
| Stable identity | 0 | IDs/namespaces/identity criteria отсутствуют |
| Class–individual separation | 0 | уровни смешаны |
| Category coverage | 1 | abstract/concrete/attribute намечены, основные виды сущего отсутствуют |
| Formal definitions/axioms | 1 | relations заявлены, model semantics отсутствует |
| Logical consistency | 0 | имеются прямые schema/axiom contradictions |
| Time and change | 0 | есть только temporal orientation perspective |
| Modality/possibility | 0 | отсутствует |
| Dependence/roles/qualities | 1 | essential/accidental и dependsOn намечены без достаточной semantics |
| Context/perspective | 2 | богатое описание, но нет scope/inference rules |
| Provenance/assertions | 0 | отсутствуют statement-level evidence и lifecycle |
| Interoperability/mappings | 0 | RDF/OWL/SHACL mappings отсутствуют |
| Cross-domain validation | 0 | competency suite отсутствует |
| Machine-checkable inference | 0 | runtime отсутствует |

Результат следует читать не как «9 из 45 баллов», а как форму: сильнее всего **общность authoring и идея perspective**, слабее всего **онтологическая дифференциация, формальность и доказанная переносимость**.

## 8. Три возможных направления

### Вариант A. Честный минимальный knowledge meta-model

Отказаться от притязания на ontology of all being. Определить:

```text
Resource
Type
Individual
Predicate
Assertion
Value
Context/Perspective
Source
Rule
Proof
```

Это категории представления знания, не категории реальности. Их легче формализовать, и они непосредственно поддерживают агентный инструмент.

Плюсы: реалистично за три месяца; хорошо совпадает с Git/compiler/proof направлением.

Минусы: не даёт собственной философской foundational ontology.

### Вариант B. Собственная universal foundational ontology

Разработать верхние categories: objects, processes, qualities, roles, information/social/abstract entities, regions, collections, time, modality, dependence и identity.

Плюсы: сильный исследовательский тезис.

Минусы: многолетний отдельный проект; высокий риск повторить BFO/DOLCE/UFO менее строго; отвлекает от проверки агентного инструмента.

### Вариант C. Minimal kernel + подключаемые upper ontology profiles

Сохранить нейтральный KBT meta-model, а domain wiki разрешить выбрать или сопоставить foundational profile:

```text
KBT representation kernel
    ├── BFO-aligned profile
    ├── DOLCE-aligned profile
    ├── UFO-aligned profile
    └── lightweight custom profile
```

Perspective указывает не «свою истину», а:

- active ontology profile;
- included assertion graphs;
- world assumption;
- authority policy;
- temporal snapshot;
- allowed inference rules.

Это рекомендуемый путь. Он превращает слабость — отсутствие единственной universal категоризации — в осознанную **pluralist interoperability architecture**.

## 9. Предлагаемая слоистая архитектура

### L0. Knowledge representation meta-model

`Type`, `Individual`, `Predicate`, `Assertion`, `Value`, `Context`, `Source`, `Rule`, `Proof`.

Это отвечает на вопрос: как машина хранит и проверяет знание?

### L1. Upper ontology profile

Например, objects/events/qualities/roles/information objects и базовые relations. Профиль явно версионирован и имеет mappings.

Это отвечает: какие наиболее общие виды сущего признаются в данной модели?

### L2. Perspective/context

Perspective scope-ит assertions, policies и inference, но не переопределяет identity произвольно.

Это отвечает: в каком epistemic/operational контексте рассматривается знание?

### L3. Domain ontology

Курсы, сервисы, биологические объекты, документы и другие предметные types/relations.

### L4. Assertions/instances

Версионированные факты, provenance, temporal validity, accepted/proposed/retracted status.

Разделение L0–L4 снимает большую часть текущих category errors.

## 10. Как экспериментально проверить универсальность

### Набор micro-worlds

Создать шесть маленьких gold ontologies, по 15–25 concepts и 15 competency questions:

1. **Physical/manufacturing:** object, component, material, location, measurement.
2. **Biology:** organism, organ, process, function, disposition.
3. **Workflow/events:** action, participant, interval, state transition.
4. **Social/legal:** person, role, organization, contract, obligation.
5. **Information/evidence:** document, carrier, content, claim, source, version.
6. **Abstract/software:** number, proposition, schema, program class, runtime instance.

Добавить десять cross-domain questions, например: «договор как information content реализован PDF-файлом и создаёт social obligation».

### Проверяемые свойства

#### Coverage without escape hatch

Какой процент concepts получает осмысленную upper category без использования только generic `entity` и prose?

#### Classification agreement

Могут ли два независимых knowledge engineers одинаково классифицировать cases по specification? Измерять agreement и разбирать расхождения.

#### Competency adequacy

Какой процент domain и cross-domain questions решается formal query/proof, а не повторным чтением description?

#### Consistency

Проходит ли объединение micro-worlds reasoner/checker без unintended equivalences и unsatisfiable categories?

#### Conservative extension

Не меняет ли добавление нового domain profile старые выводы, кроме явно связанных bridge axioms?

#### Perspective invariance

Identity и domain-neutral facts сохраняются между perspectives; scoped evaluations могут различаться объяснимо.

#### Mapping fidelity

Для cases, имеющих естественное соответствие BFO/DOLCE/UFO, round-trip export/import не должен терять выбранные distinctions.

### Ворота для заявления «универсальный kernel»

Предлагаемые предварительные gates:

- ≥ 90% test concepts классифицируются без generic-only escape hatch;
- ≥ 90% inter-annotator agreement после чтения specification;
- 100% root partitions и disjointness проходят consistency checker;
- ≥ 90% competency questions отвечаются formal operations;
- 0 unintended changes в conservative-extension tests;
- 100% identity-sensitive cross-perspective cases сохраняют identity;
- все исключения перечислены как ограничения, а не спрятаны в prose.

Это не докажет метафизическую универсальность навсегда. Оно даст инженерное основание заявить проверенную domain-neutral применимость на выбранном классе задач.

## 11. Что изменить в позиционировании прямо сейчас

Текущую формулировку:

> foundational meta-knowledge wiki ... with the only three most primary categories: entity, attribute and relation

лучше временно заменить по смыслу на:

> `meta_ontology` is an experimental, extensible knowledge-representation kernel for defining domain ontologies as versioned entities, predicates and assertions under explicit perspectives. It does not yet claim a complete universal ontology of all domains.

После появления upper profiles можно усилить:

> KBT is a domain-neutral ontology framework with machine-checked mappings to selected foundational ontology profiles.

Такое позиционирование точнее и сильнее: оно обещает проверяемую совместимость вместо недоказанной метафизической полноты.

## 12. Приоритетный план исправления

### P0. Развести уровни

- item/resource;
- type vs individual;
- predicate vs assertion;
- field/value vs ontological quality;
- context/perspective vs entity classification;
- source statement vs derived fact.

### P0. Переименовать текущие `abstract/concrete`

Если сохраняется нынешний смысл, честные имена:

- `nonInstantiableClass`;
- `instantiableClass`.

Для ontological abstract/concrete потребуется отдельная, независимо определённая partition.

### P0. Удалить ложные верхние axioms

До появления semantics не утверждать exhaustiveness/disjoint union. Ошибочная universal axiom опаснее отсутствующей.

### P1. Выбрать upper profile strategy

Провести двухнедельный spike: смоделировать одни и те же 20 probes в BFO, DOLCE и UFO; оценить fit с perspective-aware use cases.

### P1. Сделать universality conformance suite

Первые fixtures должны включать:

- number `2`;
- empty/fictional class;
- changing role;
- event with participants;
- time-indexed quality;
- document/content/carrier;
- organization and obligation;
- cross-perspective identity;
- n-ary transaction;
- explicit absence/conflict.

### P2. Проверить второй реальный domain

После curriculum planner взять software change-impact. Если kernel требует несовместимых ad hoc meanings для двух domains, универсальность не подтверждена.

## Финальный вывод

Текущую концепцию можно назвать **онтологической по намерению и по части структуры**, но нельзя пока считать **онтологически завершённой, foundational или универсальной**.

Её наиболее жизнеспособная универсальность находится уровнем выше:

> Не универсальная картина всего существующего, а универсальный проверяемый способ размещать, связывать, контекстуализировать и сопоставлять несколько явных онтологий.

Это хорошо согласуется с сильными сторонами проекта — Git, schema extension, perspectives и агентное редактирование — и не требует за три месяца заново разрешить всю историю formal ontology.
