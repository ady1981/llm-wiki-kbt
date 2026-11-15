# Ревью `classical_logic`: противоречия собственным требованиям и логические противоречия

| | |
|---|---|
| Ревьюер | Kimi K3 (`kimi-k3`) |
| Дата | 15.11.2026 |
| Что смотрели | `master` @ `0166d539` — вики `classical_logic` (208 сущностей, 331 отношение, 402 примера) в контексте `meta_ontology`, `classical_logic_russian_translation`, `meta_ontology_russian_translation`, `meta_ontology_self_consistency` |
| Как | штатные зонды (`lint` всех пяти вики), собственные скрипты анализа (`temp/analyze-classical-logic.mjs`, `temp/check-examples-disjointness.mjs`), сверка каждой спорной точки с сырыми текстами учебников (`raw/documents/`), использование существующих примеров как свидетелей |
| Предыдущие ревью | [20.09.2026](../claude-fable-5-1_2026-09-20/REVIEW.md), [26.09.2026](../codex_2026-09-26/REVIEW.md) — они покрывали базу и инструментарий, не онтологию `classical_logic` |

Вопрос ревью: нет ли в онтологии `classical_logic` (а) противоречий её собственным требованиям — схемам,
инструкциям вики, конвенциям из `AGENTS.md` — и (б) логических противоречий в самом содержании.
Каждая находка подтверждена цитатой источника или выводом команды. Важность: `major` → `minor` → `nit`.

## Сводка

| № | Важность | Находка | Статус |
|---|---|---|---|
| M1 | major | `accidens` и `accident` — два разных понятия учебника, но оба объявлены `sameIdentityAs accidental attribute`; транзитивность отождествляет их друг с другом | решено (15.11.2026) |
| M2 | major | Кластер `razor` / `Occam's razor` / `law of economy` основан на Википедии, а не на учебниках — противоречит собственному scope of consideration | решено (15.11.2026) |
| m1 | minor | Связь `four terms error` ↔ `rule of logical consequence` заявлена учебником и записана только в прозе описания — против инструкции моделирования отношений | решено (15.11.2026) |
| m2 | minor | `definitionMethodStack` синонимов: два стиля, и стиль `synonymous definition` противоречит собственному тексту определения | решено (15.11.2026) |
| m3 | minor | Виды суждений учебника разорваны: часть под `judgment`, часть (`narrative`/`descriptive`/`explanatory`/`impersonal proposition`) — только под `proposition` | решено (15.11.2026) |
| m4 | minor | `causality compositionallyPartOf experiment` и `... experimental research` не выдерживают instance-прочтения класс-уровневого отношения | решено (15.11.2026) |
| m5 | minor | Именованные ошибки деления (перекрёстное деление, скачок в делении) не стали сущностями; у базовых ошибок нет связей `violatesRule` к правилам доказательства 1954 г. | решено (15.11.2026) |
| n1 | nit | Дубликат базового разбиения `entity = concrete ⊔ abstract` внутри `classical_logic`; копии разбиения `essential ⊔ accidental` (пересмотрено: после исправления зонда зеркала не обязательны) | решено (15.11.2026) |
| n2 | nit | 14 сущностей с несколькими `meta.sources` против «one `meta.sources` entry per item»; 8 служебных сущностей без источников | решено (15.11.2026) |
| n3 | nit | У `law of economy instanceDependsOn law of sufficient reason` обосновывающий пассаж не записан в оба конца отношения | решено (15.11.2026) |
| n4 | nit | Есть `abstract concept`, но нет `concrete concept` — дихотомия учебника смоделирована наполовину (решение задокументировано, но асимметрия осталась) | не решено (оставлено 15.11.2026) |

Что проверено и **не** подтвердило противоречие — в разделе «Проверенное, что оказалось согласованным».

---

## M1. `accidens` ≡ `accident` — ложное отождествление двух понятий учебника

> **Статус: решено** (15.11.2026). Выполнено:
> - удалено `accidens sameIdentityAs accidental attribute`; `accident sameIdentityAs accidental attribute`
>   оставлено (категориальное прочтение совпадает);
> - `accidens` переоснождён как самостоятельное понятие: схема `NSEntity_schema`, своё определение из гл. III,
>   `essentialAttributes: {isIdentifiedByEssentialAttributes: true, derivableFromEssentialFeatures: false}`
>   (контрастная пара к `proprium: derivableFromEssentialFeatures: true`), источник (`:134`) сохранён;
> - определение базовой `accidental attribute` де-смешено (классическая клаузула удалена — она теперь
>   принадлежит `accidens`), буллет «Synonym (accidens)» заменён различительным «Distinct from `accidens`»;
>   `accident` зеркалит базу по конвенции; источник `:134` из базы убран (он обосновывает теперь `accidens`);
> - разбиения: ложное `attribute = essential attribute ⊔ accidens` удалено; зеркала конвенции восстановлены
>   (`attribute = essential attribute ⊔ accident`, `concept feature = essential attribute ⊔ accidental attribute`);
>   добавлено верное по учебнику `concept feature disjointUnionOf essential feature, secondary feature`
>   (+ зеркало `attribute disjointUnionOf essential feature, secondary feature`) и явное
>   `essential feature disjointWith secondary feature`;
> - примеры `035`/`049` переформулированы («inseparable accidens» вместо «inseparable accident»); переводы
>   `accidens` переписаны, `accident` и базовая `accidental attribute` синхронизированы в обеих русских вики.
>
> Побочное уточнение n1: зонд `sameIdentityAs_relations_divergent` требовал зеркальные копии отношений
> для синонимов, но это оказалось артефактом буквальной проверки концов. После исправления зонда
> (15.11.2026) зеркала **допустимы, но не обязательны**: отношение засчитывается любому члену класса
> эквивалентности.
>
> Проверки: `lint` всех пяти вики — 0 находок; `probe-corpus --file` для 035/049 — 0; собственный
> disjointness-скрипт по 403 примерам — 0 нарушений. Сгенерированные обзорные графы всех вики
> (`generated/overview-viz/`, оба варианта — полный и slim) регенерированы и не содержат следов
> старого отождествления.

**Утверждение.** Учебник 1915 г. вводит два разных понятия под двумя разными именами:

**Утверждение.** Учебник 1915 г. вводит два разных понятия под двумя разными именами:

1. **несобственный признак (accidens)** — гл. III «Признаки понятий», пятый класс признаков:
   «Несобственный признак (accidens) — это такой признак, который не может быть выведен из существенного
   признака, хотя и может быть присущ всем вещам данного класса» (чёрный цвет ворона);
   `raw/documents/Chelpanov_V_G_Uchebnik_logiki_1915_2010_9.md:134`.
2. **акциденция (accident)** — гл. IX «Форма суждений», категориальная пара субстанция/акциденция:
   «Это пребывающее принято называть субстанцией, а то, что в нём изменяется, принято называть акциденцией.
   Акциденция может выступать в качестве или состояния, или свойства»;
   `raw/documents/Chelpanov_V_G_Uchebnik_logiki_1915_2010_9.md:508`.

Это разные понятия из разных учений: первое — класс признака в содержании понятия (противопоставлено
`proprium`), второе — категориальная форма предиката (противопоставлено субстанции). У них разные
определения, разные противопоставления и разные места в классификациях учебника.

**Что делает корпус.** `wikis/classical_logic/relations/sameIdentityAs/` содержит оба отношения:
`accidens sameIdentityAs accidental attribute` и `accident sameIdentityAs accidental attribute`.
`sameIdentityAs_schema` объявлена `isSymmetric: true, isTransitive: true` (`primary_schema.yaml`),
поэтому корпус выводит `accidens ≡ accident` — то есть утверждает, что несобственный признак и
акциденция суть одно понятие. Это прямо противоречит источнику.

Само описание `sameIdentityAs_schema` требует: «the `domain` term (the synonym) is the same as the
`range` term (the origin) and both correspond to the same concept or instance». Здесь соответствия
одному понятию нет — есть два понятия, которые корпус сам же и документирует раздельно: в `description`
обеих сущностей лежат оба буллета — «Synonym (accidens): …» и «Synonym (accident): …» — с двумя
разными учебными определениями.

Механические проверки конвенции (`sameIdentityAs_definition_divergent` и др. в `probe-corpus`) это
не ловят: требование равенства текстов выполнено тем, что обоим сущностям приписано одно и то же
**смешанное** определение базовой `accidental attribute` («…in the classical sense…; in the categorial
sense…»), покрывающее оба смысла сразу. То есть равенство текстов достигнуто ценой подмены обоих
учебных определений одним объединённым — что нарушает и требование «A definition must be precise and
clear» (`entity_schema`, hard rules), и инструкцию гранулярности вики («one item for every concept…
for which the source gives a definition»: источник даёт два определения двух терминов).

**Дополнительное несогласованное решение.** Для существенной пары корпус поступил наоборот:
`essential feature` (classical_logic) **не** отождествлён с `essential attribute` (база) — нет
`sameIdentityAs`, хотя концептуальный зазор тот же (логический признак vs онтологическое свойство).
Для параллельной несобственной пары отождествление сделано (и даже двойное). Решения взаимно
несогласованы; с учётом M1 верным выглядит решение для `essential feature`.

**Куда бьёт последствие.** Три `disjointUnionOf` в `classical_logic` используют членов `accidens` /
`accident` / `accidental attribute` (см. n1); после исправления M1 разбиение
`attribute = essential attribute ⊔ accident` (категориальное прочтение) перестанет быть верным:
акциденция противопоставлена субстанции, а не существенному признаку. Русский перевод
(`classical_logic_russian_translation/entities/accidens.yaml`, `accident.yaml`) тиражирует слияние.

**Направление исправления.** Снять `accidens sameIdentityAs accidental attribute`; дать `accidens`
собственное определение из гл. III (несобственный признак, подкласс `concept feature`, контраст с
`proprium`); оставить `accident sameIdentityAs accidental attribute` (категориальное прочтение).
Пересмотреть разбиения из n1.

---

## M2. Кластер `razor`/`Occam's razor`/`law of economy` — вне frame of reference

> **Статус: решено** (15.11.2026). Выбрано не удаление, а перенос в базовую вику:
> - кластер `razor`/`Occam's razor`/`law of economy` перенесён в `meta_ontology` вместе с 6 отношениями
>   (в ревью перечислены 5; пропущено `razor subclassOf principle`);
> - чтобы оба конца зависимостей остались в одной вике, туда же перенесены `logical law` и четыре закона
>   мышления (`law of identity`, `law of contradiction`, `law of excluded middle`, `law of sufficient reason`)
>   с 5 отношениями; `law of inverse relation between concept content and volume` остаётся в `classical_logic`
>   экземпляром базового `logical law`;
> - `logical law conceptuallyContainedIn logic` и `logic hasConceptualPart logical law` оставлены в
>   `classical_logic`: `logic` — локальная сущность, и это утверждение перспективы вики;
> - внешний буллет и `meta.sources` у `law of sufficient reason` сохранены: сущность теперь в базовой вике,
>   где внешние справочные источники допустимы; зависимость от принципа достаточного основания записана
>   в описания обоих концов (закрывает n3);
> - 8 русских переводов перенесены в `meta_ontology_russian_translation` (схема `translatedEntity_schema`);
> - добавлены QID (Q1187945, Q2372261, Q868437, Q468422, Q636778, Q7299618, Q131012), у экземпляров
>   `canonicalInstanceName` заменён на `wikidataItemID` по конвенции базы;
> - `law of economy.definitionMethodStack` исправлен на `genus differentia definition` (m2);
> - обновлены grouping index, wikidata table, сокращения графов, обзорные графы всех вик (full + slim)
>   и demo-манифест; версии вик подняты.
>
> Проверки: `lint` всех пяти вик — 0 находок; `probe-sat --wiki meta_ontology` — 0 невыполнимых
> (170 классов, 801 экземпляр); `probe-sat --wiki classical_logic` — 0 невыполнимых (167 классов,
> 814 экземпляров).

**Требование.** `classical logic wiki scope of consideration`: «Included: every concept, law, rule,
method, figure and error for which **a textbook of the frame of reference** gives a definition or an
explicit rule». `classical logic wiki perspective of consideration`: «The object of consideration is
the **textbooks' doctrinal logical content**». Frame of reference: «any classical logic textbook
admitted to the wiki's raw-document layer joins it».

**Факт.** Сущности `razor`, `Occam's razor`, `law of economy` имеют источники только из русской
Википедии (`linkType: HRef`, статьи «Бритва Оккама»). В обоих учебниках сырого слоя нет ни одного
упоминания:

```text
$ grep -icn "occam\|оккам\|parsimony\|бережливост\|lex parsimoniae" wikis/classical_logic/raw/documents/*.md
Chelpanov_V_G_Uchebnik_logiki_1915_2010_9.md:0
uchebnik_logiki_1954.md:0
```

Кластер включает 3 сущности и 5 отношений (`Occam's razor instanceOf razor`,
`law of economy instanceOf razor`, `law of economy sameIdentityAs Occam's razor`,
`law of economy instanceDependsOn law of sufficient reason`,
`Occam's razor instanceDependsOn law of sufficient reason`). Более того, внешний материал просочился
в учебно-обоснованную сущность: `law of sufficient reason` несёт буллет про «the article on Occam's
razor» и второй `meta.sources` из Википедии.

**Почему это противоречие собственным требованиям.** Сущности не удовлетворяют критерию включения
scope («for which a textbook… gives a definition») и лежат вне объекта рассмотрения перспективы.
Это не вопрос качества содержания (оно аккуратное), а вопрос самосогласованности вики: её собственные
рамочные сущности запрещают такое включение.

**Направление исправления.** Либо удалить кластер (и буллет в `law of sufficient reason`), либо —
если содержание хотят сохранить — изменить scope/perspective вики явной оговоркой о внешних
справочных источниках и отразить это в инструкции гранулярности; тогда потребуется и пересмотр
«Sources: one `meta.sources` entry per item with the shortest grounding passage» (сейчас пассажи из
Википедии формально «grounding passage» не из frame of reference).

---

## m1. `four terms error` ↔ `rule of logical consequence`: источник утверждает, корпус — только в прозе

Учебник 1954 г., шестое правило доказательства: «Тезис должен быть заключением, логически вытекающим
из доводов по общим правилам умозаключения. **Часто встречающимся нарушением этого правила является
логическая ошибка, которая называется учетверением терминов.**»
(`raw/documents/uchebnik_logiki_1954.md:3520–3522`).

В корпусе есть `four terms error violatesRule rule of three terms` (тоже верно — учебник 1915 г.,
правило силлогизма о трёх терминах), но связи с `rule of logical consequence` среди отношений нет.
Вместо этого `description` сущности `rule of logical consequence` несёт: «Its violation is the four
terms error and other inferential mistakes» — то есть **проверяемое утверждение записано в прозе**.

Инструкция `classical logic relation modeling instruction` требует обратного: «Assert a relation as
an explicit item when the source asserts a truth-bearing binary relation and both endpoints are
entities» и «descriptions are not machine-checked, so they must not carry checkable claims».
Оба конца (`four terms error`, `rule of logical consequence`) — существующие сущности; схема
`violatesRule_schema` (domain `logical error` class → range `rule` instance) подходит.

Связное место: `description` сущности `four terms error` («It ultimately rests on an equivocation and
so also breaks the law of identity») — тоже проверяемое утверждение в прозе; оно подтверждено тем же
пассажем 1954 г. («Ошибка учетверения терминов есть результат нарушения логического закона тождества»),
но `law of identity` — не `rule`, поэтому в `violatesRule` это не выразить без расширения схемы;
как минимум буллет должен ссылаться на сущность.

**Свидетель.** Создан новый пример `wikis/classical_logic/examples/403-four-terms-oxidation-proof.yaml`
(случай «Всякое окисление есть сгорание…» из § 4 учебника 1954 г., `instanceOf four terms error`) —
единственный пример, фиксирующий учетверение терминов именно как нарушение шестого правила
доказательства (уже существующий `217-quaternio-terminorum-onion.yaml` покрывает гл. XIII учебника
1915 г., т.е. правило силлогизма). `probe-corpus --file` для примера: 0 находок.

**Исправление.** Добавить `four terms error violatesRule rule of logical consequence` (с обоснованием
в `meta.sources` концов), прозаические утверждения убрать или оставить только как указание на сущности.

> **Статус: решено** (15.11.2026). Добавлено отношение
> `four terms error violatesRule rule of logical consequence`; пассаж 1954 г. о нарушении шестого
> правила (`:3522`) записан в `meta.sources` обоих концов. Из `description` сущности
> `rule of logical consequence` удалён буллет «Its violation is the four terms error…» (и его русский
> перевод); буллет `four terms error` о законе тождества оставлен как ссылка на сущность `law of identity`.

---

## m2. `definitionMethodStack` синонимов: два несогласованных стиля, один из них неверен

Все 8 пар `sameIdentityAs` проходят машинную конвенцию (definition/description/essentials/relations
равны — проверено и зондом, и моим скриптом). Но конвенция не сравнивает `accidentalAttributes`, и там
два стиля:

| синоним | заявленный метод |
|---|---|
| `term`, `law of economy` | `synonymous definition` |
| `accidens`, `accident`, `abstract concept`, `causality`, `concept feature`, `method of similarity` | `genus differentia definition` |

Требование (`primary_schema.yaml`, `definitionMethodStack`): запись «names the **actual** method of
definition applied to create it». Тексты определений `term` и `law of economy` **не** являются
синонимическими определениями: это полные родовидовые определения, идентичные оригиналам
(например, `term.definition` = `concept.definition` = «A thought that reflects the general and
essential attributes…»). Между тем `synonymous definition` (база) — «defines a term by giving a
synonym of it… Conveys no new information beyond the synonym». Заявленный метод противоречит
собственному тексту определения. Если же считать верным стиль большинства (родовидовой метод, тексты
действительно родовидовые), то неверны две записи; если считать, что синоним создаётся синонимическим
определением, — неверны шесть. Стили несовместимы, один из двух ложен в любом прочтении.

**Исправление.** Унифицировать: для синонимов-переизложений с идентичным текстом определения —
`genus differentia definition` (как у большинства); `synonymous definition` оставить случаям, где текст
определения действительно сводится к указанию синонима.

> **Статус: решено** (15.11.2026): у `law of economy` (перенесён в `meta_ontology`) и у `term`
> метод исправлен на `genus differentia definition`. Текст определения `term` — полное родовидовое
> определение, идентичное `concept.definition`, поэтому стиль большинства был верным; после правки все
> 8 пар `sameIdentityAs` используют один метод.

---

## m3. Виды суждений разорваны между `judgment` и `proposition`

Корпус сознательно различает `judgment` (classical_logic) и `proposition` (база) — см. буллет в
`judgment.description`: «Unlike a proposition… a judgment is the classical-logic thought-form…».
Практика двойного родительства соблюдена для части видов: `categorical judgment subclassOf judgment`
**и** `subclassOf categorical proposition`; то же для `apodictic`, `assertoric`, `problematic`,
`conditional`, `disjunctive judgment`.

Но виды суждений по предикату и по субъекту из той же главы учебника 1915 г. («Форма суждений»)
повешены **только** под `proposition`:

- `narrative proposition`, `descriptive proposition`, `explanatory proposition` — учебник:
  «Суждения по формам предиката можно разделить на повествовательные, описательные и объяснительные»
  (`Chelpanov…:506`); `narrative proposition.description` сам признаёт: «The 1915 textbook
  calls it a narrative **judgment**», а `meta.sources` цитирует «Повествовательные **суждения**…»;
- `impersonal proposition` — «безличные суждения» учебника;
- при этом `exclusive judgment`, `singular judgment`, `particular judgment`, `universal judgment` —
  под `judgment`.

Внутри одной классификации источника (суждения) одни члены — подклассы `judgment`, другие — нет.
При заявленном различении judgment≠proposition это таксономическая несогласованность (не SAT-противоречие:
обе ветви сходятся в `proposition`, т.к. `judgment subclassOf proposition`).

**Исправление.** Либо добавить вторые родители (`narrative proposition subclassOf judgment` и т.д. —
по образцу уже принятого двойного родительства), либо переименовать в `… judgment` со связями
`sameIdentityAs`, если предпочтено единое именование.

> **Статус: решено** (15.11.2026). Выбран первый вариант — двойное родительство. Второй
> родитель `judgment` добавлен не только четырём сущностям из находки, но и остальным видам, которые
> источник прямо называет суждениями: `existential proposition`, `identity proposition`,
> `relational proposition`, `analytic proposition`, `synthetic proposition`,
> `conditional-disjunctive proposition` (всего 10). `real proposition` и `verbal proposition` оставлены
> только под `proposition`: 1915 г. называет их «предложениями», а не суждениями.

---

## m4. `causality compositionallyPartOf experiment` / `experimental research` — не выдерживает instance-прочтения

`wikis/classical_logic/relations/compositionallyPartOf/` содержит:
`causality compositionallyPartOf experiment` и `causality compositionallyPartOf experimental research`.

По `AGENTS.md` §3 класс-уровневое отношение — универсально квантифицированное утверждение об
экземплярах классов-концов; по инструкции вики part-whole отношения имеют all-some прочтение.
Тогда утверждается: всякий случай причинности (по собственному определению `causality` — необходимая
связь между причиной и действием) есть композиционная **часть** эксперимента. Это неверно: причинная
связь — объект исследования эксперимента, а не компонент процедуры; причинность существует вне
экспериментов. Ни один из двух учебников такого включения не утверждает (пассаж `causality.meta.sources`
— определение причины из гл. XVIII; описаний у отношений нет).

Инструкция вики резервирует `hasStructuralPart`/`hasConceptualPart` (и их семейство) для структурных
отношений: «definition parts, judgment subject/predicate/copula, syllogism terms, concept
intension/extension, logical form». Причинность↔эксперимент ни под один случай не подпадает.

**Исправление.** Удалить оба отношения; если нужна связь — она семантически другая
(`experiment dependsOn causality` как принцип, или описание в `experiment`/`method of causal inquiry`).

> **Статус: решено** (15.11.2026). Удалены четыре локальных отношения (`causality
> compositionallyPartOf experiment`/`experimental research` и парные `hasCompositionalPart`).
> Дополнительно удалены восемь базовых отношений `cause`/`effect compositionallyPartOf
> experiment`/`experimental research` и их `hasCompositionalPart`-пары: из-за
> `causality sameIdentityAs cause` удаление только локальных копий оставляло тот же вывод выводимым
> из базы. Причинность и следствие — объект исследования эксперимента, а не его композиционные части.
> Побочно исправлен зонд `sameIdentityAs` (см. n1): после нормализации концов он видит базовые
> отношения у синонима, поэтому удаление локальных зеркал не даёт ложного `relations_divergent`.

---

## m5. Именованные ошибки и связи правил не доведены до сущностей/отношений

Инструкция гранулярности: «a defined term or a **named** rule/law/method/figure/**error** becomes an
item». Учебник 1915 г. в гл. VI именует ошибки деления: «Такое деление называется **перекрёстным**»
(`Chelpanov…:462`) и разбирает «скачок в делении» (нарушение непрерывности). Сущностей
`cross division` / `leap in division` в вики нет — содержание живёт только в примерах
`109-…`, `110-cross-division-of-european-peoples.yaml`, `113-leap-in-division-of-nature.yaml`
(четыре правила деления при этом сущностями есть). Критерий включения для этих ошибок тот же, что у
`four terms error` и др., — несогласованное применение собственной инструкции.

Смежный пробел по инструкции отношений («assert what the source claims»): базовые сущности ошибок
`fundamentalis error`, `petitio principii error`, `circulus in demonstrando error` учебник 1954 г.
прямо привязывает к правилам доказательства (основное заблуждение → правило истинности доводов;
порочный круг → правило независимости доводов, `uchebnik_logiki_1954.md:3440–3514`), а сущности
`rule of truth of grounds` и `rule of independence of grounds` в вики есть — но отношений
`violatesRule` для этих пар нет (есть только 9 других).

**Исправление.** Добавить сущности ошибок деления (с `violatesRule` к `rule of single basis` /
`rule of continuous division`) и недостающие `violatesRule` для базовых ошибок.

> **Статус: решено** (15.11.2026). Добавлены сущности `cross division` и `leap in division`
> (`subclassOf logical error`) с отношениями `violatesRule` к `rule of single basis` и
> `rule of continuous division`; примеры `111-cross-division-of-rectilinear-figures.yaml` и
> `113-leap-in-division-of-nature.yaml` получили вторые `instanceOf` на новые классы. Уточнение:
> именованное «перекрёстное деление» учебника — пример 111 (прямолинейные фигуры); пример 110 —
> смена основания, а не перекрёстное деление, поэтому он не перетипирован. Добавлены недостающие
> `fundamentalis error violatesRule rule of truth of grounds`,
> `petitio principii error violatesRule rule of independence of grounds` и
> `circulus in demonstrando error violatesRule rule of independence of grounds`; обосновывающие
> пассажи записаны в `meta.sources` обоих концов. Прозаические буллеты «Its violation is…» у правил
> удалены (и синхронизированы в русском переводе).

---

## n1. Дубликат разбиения корня; копии разбиения атрибутов — допустимые зеркала (пересмотрено)

> **Пересмотрено** (15.11.2026): первоначальный текст называл четыре копии разбиения
> `essential ⊔ accidental` «избыточностью». При исправлении M1 зонд `sameIdentityAs_relations_divergent`
> показал, что зеркальные копии отношений для каждого синонима требуются конвенцией
> `sameIdentityAs` («all relations except `subclassOf` must be completely equal»), — но это оказалось
> артефактом буквальной проверки концов в зонде (см. статус ниже). Единственной действительно ложной
> копией была `attribute = essential attribute ⊔ accidens` (после разрыва отождествления `accidens` —
> не дополнение существенного: `proprium` не покрыт); она удалена при исправлении M1, а верное по
> учебнику разбиение `concept feature = essential feature ⊔ secondary feature` добавлено (с зеркалом
> для `attribute`).

Остаётся в силе: `classical_logic/relations/disjointUnionOf/entity disjointUnionOf concrete, abstract concept`
дублирует базовое `entity disjointUnionOf concrete, abstract`; член при этом назван локальным синонимом
`abstract concept` вместо канонического `abstract`. Замечание о `concrete concept` — в n4.

> **Статус: решено** (15.11.2026). Локальная копия `entity disjointUnionOf concrete, abstract concept`
> удалена. Причина, по которой она считалась обязательной, — буквальная проверка концов в
> `relNeighborhood`: зонд не засчитывал синониму отношение, записанное с каноническим `abstract`.
> Зонд исправлен: принадлежность отношению, роль конца и «другие» концы нормализуются через
> представителя класса `sameIdentityAs`; отношение засчитывается любому члену класса. После этого
> базовое `entity disjointUnionOf concrete, abstract` покрывает `abstract concept` через
> `abstract concept sameIdentityAs abstract`, а локальный дубликат не нужен. Прежнее утверждение о
> «обязательных зеркалах» пересмотрено: зеркала допустимы, но не обязательны.

---

## n2. `meta.sources`: кратность против буквы инструкции

Инструкция гранулярности: «Sources: **one** `meta.sources` entry per item». Факт: 14 сущностей с
несколькими записями (`circumstance` — 7, `concept` — 6, `method of causal inquiry` — 4, `condition`,
`method of agreement`, `method of similarity` — по 3, и др.). Отдельно: 8 служебных сущностей вики
(perspective, purpose, scope, viewpoint, frame of reference, granularity instruction, methodological
approach, relation modeling instruction) не несут источников вовсе; они wiki-local по замыслу, но по
букве инструкции — отступление. Стоит либо смягчить формулировку инструкции («at least one, the
shortest grounding passage; service perspective items are exempt»), либо сократить кратность.

> **Статус: решено** (15.11.2026). Формулировка смягчена: «at least one `meta.sources` entry per
> content entity, each with a grounding passage…; the service entities of the wiki's own perspective
> of consideration… are exempt». Кратность источников больше не противоречит инструкции, а 8 служебных
> сущностей явно освобождены. Русский перевод инструкции синхронизирован. (Строка «one entry per item»
> была удалена в рабочей копии ещё до этой правки; теперь на её место поставлена явная мягкая норма.)

## n3. Обоснование instance-уровневых отношений записано не в оба конца

Инструкция: «record the grounding passage in the endpoint entities' `meta.sources` …; for
instance-level relations also append the passage to both endpoint descriptions». Для
`law of economy instanceDependsOn law of sufficient reason` (и парного `Occam's razor instanceDependsOn
law of sufficient reason`) обосновывающий пассаж («Логически бритва Оккама базируется на принципе
достаточного основания…») есть только в `meta.sources` и `description` сущности
`law of sufficient reason`; в `law of economy`/`Occam's razor` его нет ни в источниках, ни в описании.

> **Статус: решено** (15.11.2026): оба отношения перенесены в `meta_ontology` вместе с концами,
> а обосновывающий пассаж добавлен в описания `Occam's razor` и `law of economy` (и их русские переводы).

## n4. `concrete concept` отсутствует при наличии `abstract concept`

Дихотомия учебника «конкретные/абстрактные понятия» смоделирована наполовину: `abstract concept` есть,
`concrete concept` — нет. Решение задокументировано в терминологической заметке `concrete`
(«The concept itself is abstract; "concrete" qualifies its object»), т.е. осознанное; но тогда связь
`abstract concept sameIdentityAs abstract` снимает и вторую половину дихотомии: вид понятия
«abstract concept» отождествлён с метафизическим `abstract`, хотя по заметке и конкретное понятие как
понятие абстрактно. Стоит хотя бы явно зафиксировать в описании `abstract concept`, почему
противоположный член дихотомии сущностью не моделируется.

> **Статус: не решено** (оставлено 15.11.2026 по решению). `concrete concept` не создаётся: конкретное
> понятие как понятие само абстрактно, поэтому введение симметричного члена дихотомии потребовало бы
> менять категориальную схему `abstract`/`concrete`, а не добавлять один локальный класс. Асимметрия
> остаётся осознанной; `abstract concept sameIdentityAs abstract` сохраняется. Находка не закрывается
> в рамках этого прохода.

---

## Проверенное, что оказалось согласованным

Отрицательные результаты (чтобы очертить границу находок):

1. **Штатные зонды.** `lint` всех пяти вики: 0 находок (`probe-corpus`, `probe-schema-spec`,
   `probe-item-spec`, `probe-sat`; для `meta_ontology_self_consistency` — и `probe-pipeline`).
   SAT: 169 классов и 814 экземпляров `classical_logic` выполнимы; 170 классов и 801 экземпляр
   `meta_ontology` — тоже.
2. **Примеры против дизъюнктности.** Штатный SAT-зонд примеры не покрывает (его 814 экземпляров =
   33 из `relations/` вики + 781 из `self_consistency`). Собственный скрипт
   `temp/check-examples-disjointness.mjs` (замыкание `subclassOf`, свёртка `sameIdentityAs`, пары
   `disjointWith` + члены `disjointUnionOf`) по всем 403 файлам примеров: **0** экземпляров,
   попадающих в два непересекающихся класса; **0** `subclassOf` между непересекающимися классами.
3. **Все 15 `violatesRule` сверены с источниками** — девять первоначальных соответствуют:
   `non sequitur` → правило достаточности оснований (1954, четвёртое правило, `:3488`, `:3498`);
   `a dicto secundum quid…` → туда же (`:3500`); `argumentum ad hominem`, `metabasis…`,
   `substitution of thesis` → тождество тезиса (1954, второе правило; 1915, «к этой же группе ошибок»,
   `:2407`); `idem per idem error` → правило против круга (1915, `:302` — в главе об определении!);
   `four terms error` → правило трёх терминов (`:2276`); `undistributed middle`, `illicit process` →
   правилам силлогизма. Добавленные шесть: `four terms error` → правило логического следования
   (`:3522`); `cross division` → правило одного основания (`:462`); `leap in division` → правило
   непрерывности (`:470`); `fundamentalis error` → правило истинности доводов (`:3478`);
   `petitio principii error`, `circulus in demonstrando error` → правило независимости доводов
   (`:3508`). Первоначальные подозрения ревьюера здесь источниками **не** подтвердились.
4. **Логический квадрат и распределённость терминов** (A: S распределено; E: оба; I: ни одного;
   O: P) — по учебникам; диаметральная противоположность A–E — по 1915 г. (`:803`).
5. **Четыре закона мышления** — формулировки взаимно согласованы и соответствуют гл. XI.
6. **Силлогистика:** 4 фигуры и 19 модусов — по 1915 г. (`:1236–1244`, `:1394`); `syllogism mood`,
   `reduction of syllogism figures`, примеры `255-…bramantip…`, `257-…baroko…` согласованы.
7. **Методы Милля:** `method of agreement sameIdentityAs method of similarity` — законный синоним
   («методом согласия, или сходства», 1915, `:2113`); соединённый метод есть в обоих учебниках
   (1954 `:2970`, `:3016`; 1915 `:2131`).
8. **Непосредственные умозаключения** (`simple conversion`, `conversion by limitation`, `obversion`,
   `contraposition`) — определения корректны.
9. **Структура перспективы** — по `AGENTS.md` §2.3.1: инструкции — композиционные части methodological
   approach, тот — концептуальная часть perspective of consideration.
10. **Конвенция `sameIdentityAs`** — все 8 пар механически согласованы (тексты, essentials, отношения);
    других сущностей с дублированными определениями нет (проверено скриптом).
11. **Отношения без `meta`** — правило инструкции соблюдено; calculable-text паттернов
    (`Domain:`/`Range:`/`Extends`/`aggregationType` в прозе) не найдено.
12. **Русские переводы** (`classical_logic_russian_translation`, `meta_ontology_russian_translation`) —
    по шаблону `translatedEntity_schema`: только аннотативные `*_translation` атрибуты, без
    переопределения содержания.
13. **self_consistency** не содержит уже известных проблем по `classical_logic` — находки M1–m5
    проекту ранее записаны не были.

## Проверки после исправлений (15.11.2026)

- `lint` всех пяти вики: **0 находок** (`probe-corpus`, `probe-schema-spec`, `probe-item-spec`,
  `probe-sat`; для `meta_ontology_self_consistency` — и `probe-pipeline`).
- `probe-sat`: `classical_logic` — 169 классов, 814 экземпляров, 0 невыполнимых;
  `meta_ontology` — 170 классов, 801 экземпляр, 0 невыполнимых.
- `probe-corpus --file` для примеров `111-cross-division-of-rectilinear-figures.yaml`,
  `113-leap-in-division-of-nature.yaml` и `403-four-terms-oxidation-proof.yaml`: **0 находок**.
- `temp/check-examples-disjointness.mjs` по 403 файлам примеров: **0** нарушений
  дизъюнктности и **0** `subclassOf` между непересекающимися классами.
- Перегенерированы обзорные графы `classical_logic`, `meta_ontology`, `euclidean_geometry`,
  `personal_life_management` (обычный и `--slim`) и `demo/browser/corpus-manifest.json`.

## Приложение

- Новый пример: `wikis/classical_logic/examples/403-four-terms-oxidation-proof.yaml` (свидетель к m1;
  `probe-corpus --file`: 0 находок). Другие рассмотренные кандидаты примеров (для M1 — случай
  акциденции из гл. IX) признаны бесполезными: противоречие M1 живёт на уровне отождествления классов
  и примером не усиливается; не создавались.
- Скрипты ревью: `temp/analyze-classical-logic.mjs`, `temp/check-examples-disjointness.mjs`,
  `temp/probe403.txt` (временные, в git не входят).
