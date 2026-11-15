# Зонды

```bash
npm install
node etc/probes/probe-corpus.mjs --wiki meta_ontology
node etc/probes/probe-corpus.mjs --wiki euclidean_geometry --file wikis/euclidean_geometry/examples/001-i1-equilateral.yaml
node etc/probes/probe-schema-spec.mjs --wiki meta_ontology
node etc/probes/probe-item-spec.mjs --wiki meta_ontology
node etc/probes/probe-schema-spec.mjs --schema-file wikis/meta_ontology/schemas/primary_schema.yaml --schema-file wikis/meta_ontology/schemas/extra_entities_schema.yaml
node etc/probes/probe-item-spec.mjs --schema-file wikis/meta_ontology/schemas/primary_schema.yaml --item-file wikis/meta_ontology/entities/law.yaml
node etc/probes/probe-pipeline.mjs --wiki meta_ontology_self_consistency
node etc/probes/probe-sat.mjs --wiki meta_ontology
```

Корень репозитория каждый скрипт определяет по своему расположению (два уровня вверх). Другой корень — например,
распакованный старый коммит — передаётся первым аргументом. Целевая вика каждого зонда задаётся обязательным
аргументом `--wiki` (имя папки под `wikis/`): `probe-corpus` проверяет целевую вики вместе с базовой
`meta_ontology`, `probe-pipeline` — вики конвейера (сейчас `meta_ontology_self_consistency`),
`probe-sat` — вики, чей фрагмент решается (сейчас базовая `meta_ontology`).

| Скрипт | На какой вопрос отвечает | Время | Что пишет |
|---|---|---|---|
| `probe-corpus.mjs` | соблюдает ли корпус правила, которые репозиторий сам о себе заявляет (семантика и раскладка) | ~3 с | `probe_corpus.report.json`, сводка в stdout |
| `probe-schema-spec.mjs` | корректны ли элементы-схемы как декларации языка схем (необязательно — пропускается, если файлы схем не менялись) | ~ кэш | `probe_schema_spec.report.json`, сводка в stdout |
| `probe-item-spec.mjs` | соответствуют ли элементы своему элементу-схеме (только спецификация схемы, без семантики) | ~1 с | `probe_item_spec.report.json`, сводка в stdout |
| `probe-pipeline.mjs` | цел ли конвейер `self_consistency`, актуальны ли примеры и сгенерированные таблицы | ~2 с | `probe_pipeline.report.json`, то же в stdout |
| `probe-sat.mjs` | выполнимы ли классы и экземпляры; если нет — какие файлы виноваты; чинит ли предложенная правка | ~4 с | только stdout |

Код возврата у всех зондов всегда 0: это инструменты ревью, а не шлюз для CI. Чтобы сделать шлюз, достаточно
завершаться с ненулевым кодом, когда счётчики по выбранным кодам находок не равны нулю.

## `probe-corpus.mjs`

Целевая вика — обязательный аргумент `--wiki` — проверяется вместе с базовой `meta_ontology`: для обеих собираются
схемы по `wiki_config.yaml` и проверяются записи; каждая оценивается поверх графа своей области действия (себя
плюс вики, связанные конфигом, включая базу), но в находки попадает только то, что утверждает она сама, — иначе
находки базы считались бы заново для каждой вики, которая её импортирует. Остальные вики загруживаются только
как контекст области действия цели, их собственные находки не сообщаются. Шаблон `etc/wiki-template/` зонд
больше не проверяет: целевой может быть только вики под `wikis/`.

С `--file ITEMS.yaml` (в контексте целевой вики `--wiki`) зонд дополнительно проверяет элементы коллекции
(список, как `examples/*.yaml`, или один элемент) в контексте этой вики: её схемы из `items_schema` разрешают
схемы элементов, её область действия — концы отношений и guard-ы. Элементы файла проходят те же правила, что
и элементы вики, кроме файловых:
у элемента коллекции нет собственного файла, поэтому `name_ne_filename` и `dir_ne_schema` к нему не применяются.
Файл под корнем читается тем же загрузчиком, что и корпус, — находки `bom`/`crlf`/`duplicate_key` действуют и
для него; ошибки структуры — `yaml.file_not_list` (верхний уровень не список), `yaml.file_item_malformed` (элемент
без `name` или `kind`), `yaml.file_duplicate_item` (повтор имени в файле). Сущность файла, совпадающая по имени
с сущностью вики, не заменяет её: находка `entity.duplicate_name_in_wiki`, элемент файла пропускается. Находки
файла попадают в тот же отчёт; обычный запуск без `--file` восстанавливает его.

Находка — это код и строка с файлом. Коды по группам и правило, из которого проверка взята:

| Группа | Коды | Источник правила |
|---|---|---|
| `io.*`, `yaml.*` | `io.error`, `parse_error`, `not_utf8`, `bom`, `crlf`, `duplicate_key`, `file_not_list`, `file_item_malformed`, `file_duplicate_item` | повтор ключа — нарушение «attribute values are idempotent» (`item_schema` в `primary_schema.yaml`); PyYAML молча берёт последнее значение, поэтому загрузчик свой; структура `--file`-коллекции — те же требования, что у `etc/entity-ctl.mjs --file` |
| `config.*` | `missing`, `missing_schema_file`, `perspective_file_missing` | `AGENTS.md`, раздел про `wiki_config.yaml` |
| `schema.*` | `malformed_item`, `duplicate_name`, `name_without_suffix`, `extends_unresolved`, `kind_unresolved`, `unknown_key`, `rule_unknown_key`, `rule_unknown_type`, `rule_unknown_param_key`, `must_have_without_attribute`, `container_kind_mismatch`, `invalid_container`, `unknown_entity_root_key`, `entity_root_refinement`, `container_not_closed`, `overwrites_inherited_value`, `opposite_relation_unresolved`, `opposite_relation_not_relation`, `opposite_relation_not_mutual` | язык схем: `item_schema` (`extraItemSchemaRules` объявляет атрибуты расширяющих элементов-схем), `entity_schema` (`JSONSchema` — закрытый канонический набор корневых имён, расширять можно только `essentialAttributes`/`accidentalAttributes`/`meta`), `relation_schema` (`relationJSONSchema` — закрытый набор имён атрибутов отношения); проверяет `probe-schema-spec.mjs` |
| `item.*` | `file_error`, `file_not_list_or_item`, `no_schema`, `schema_unresolved`, `schema_kind_mismatch`, `invalid_container`, `schema_violation` | соответствие элемента спецификации его схемы (слияние контейнера `JSONSchema`/`relationJSONSchema` по цепочке `extends` и валидация встроенным валидатором подмножества JSON Schema); проверяет `probe-item-spec.mjs`; корпусная семантика — не здесь |
| `entity.*` | `not_mapping`, `no_name`, `name_ne_filename`, `duplicate_name_in_wiki`, `kind_not_entity`, `no_entityNamespace`, `name_equals_relation_name`, `necessity_unjustified`, `essential_values_not_unique`, `essential_values_not_unique_in_class`, `definitionMethod_missing`, `definitionMethod_unknown`, `no_subclassOr_instanceOf`, `description_not_bullets`, `shadows_base_same`, `shadows_base_divergent` | правило «any relation cannot have the same name as an entity»; требование обоснования необходимости сущности, требование родительского отношения и правило идентификации сущности по значениям существенных атрибутов — описание `entity_schema` в `primary_schema.yaml`; уникальность на уровне класса (`essential_values_not_unique_in_class`); правило объявления метода определения сущности — `accidentalAttributes.definitionMethodStack` в `primary_schema.yaml`; формат описания сущности — свойство `description` в `primary_schema.yaml` (`description_not_bullets`: каждая непустая строка `description` — или `accidentalAttributes.description_translation` у translated-сущности — начинается с `-`); `meta.entityNamespace` и `meta.admitsDirectInstances` (`NSEntity_schema`) |
| `relation.*` | `not_mapping`, `file_outside_type_dir`, `kind_not_relation`, `dir_ne_schema`, `name_ne_filename`, `name_ne_constructed`, `domain_or_range_not_list`, `endpoint_unknown_entity`, `superclass_ne_range`, `whole_ne_range`, `is_correct_false` | раскладка `relations/{relation_type}/` из `AGENTS.md`; согласованность `superclass`/`whole` с концами отношения; `is_correct_false` — сведение, а не нарушение |
| `sem.*` | `subclassOf_cycle`, `second_order_instantiation`, `instance_in_subclassOf_domain`, `instance_in_subclassOf_range`, `disjointness_violated_by_class`, `disjointness_violated_by_instance`, `disjoint_classes_in_subclass_relation`, `endpoint_outside_schema_domain`, `endpoint_outside_schema_range`, `guard_class_violated`, `guard_instance_violated`, `guard_whole_part_level_violated`, `instanceOf_range_not_instantiable`, `sameIdentityAs_definition_divergent`, `sameIdentityAs_description_divergent`, `sameIdentityAs_relations_divergent`, `sameIdentityAs_essentials_divergent`, `identification_optout_violated`, `entity_without_any_relation`, `disjointWith_self`, `disjointWith_identity_group`, `disjointUnionOf_uncovered_subclass`, `disjointUnionOf_uncovered_instance`, `truth_status_partition_missing`, `truth_status_partition_not_exhaustive`, `truth_status_partition_not_disjoint`, `truth_status_third`, `truth_status_missing`, `truth_status_multiple`, `truth_status_outside_partition`, `truth_status_both`, `ground_partition_missing`, `ground_partition_not_exhaustive`, `ground_partition_not_disjoint`, `ground_third`, `truth_ground_outside_taxonomy`, `truth_ground_without_truth`, `truth_ground_missing`, `truth_ground_on_false`, `epistemic_support_outside_taxonomy` | сущности-аксиомы базовой вики (`second order instantiation axiom`, `disjointUnionOf member subsumption axiom` и другие), `domainGuard`/`rangeGuard`, `domain`/`range` в схемах отношений, аксиома `non instantiability representation convention axiom` и `meta.admitsDirectInstances` (`NSEntity_schema`), конвенция `sameIdentityAs` «синоним/оригинал» — описание `sameIdentityAs_schema` в `primary_schema.yaml`, правило распространения обязательства идентификации по существенным признакам вниз по иерархии классов — описание `entity_schema` в `primary_schema.yaml` |

Truth status / truth ground checks читают партиции `truth status disjointUnionOf truth, falsity` и `ground disjointUnionOf truth ground, epistemic support`, отношения `hasTruth`, `hasTruthGround`, `hasEpistemicSupport` и `meta.requiresTruthStatus`. Флаг `isDisjointUnionExhaustive: true` включает проверку исчерпывающести `disjointUnionOf`; каждая пара членов партиции должна быть объявлена явным `disjointWith` — пара, выведенная из самого `disjointUnionOf`, не засчитывается.

Два кода — не нарушения, а сведения: `relation.is_correct_false` (такое отношение есть) и `entity.shadows_base_*`
(вики объявляет сущность с именем из базовой; `divergent` — содержимое при этом отличается).

В отчёте кроме находок есть блоки `stats` (размеры вики, число рёбер `subclassOf`, сколько из них выводимы
из остальных, сколько отношений несут `is_correct`) и `dual` (пары `partOf` без парного `hasPart` и наоборот).
На каждый код в JSON хранятся первые 40 строк; запуск с `--full` сохраняет списки целиком. Списки отсортированы,
поэтому отчёт не меняется от запуска к запуску и его можно сравнивать через `git diff`.

**Как зонд толкует неоднозначные места спецификации.** Язык схем сейчас допускает разные прочтения (см. M2 в ревью),
поэтому допущения выписаны явно:

- Обязательность и типы атрибутов элемента теперь выводятся из контейнера `JSONSchema`/`relationJSONSchema`
  его схемы (слияние по цепочке `extends`) и проверяются `probe-item-spec.mjs`; сам `probe-corpus` этих кодов
  (`no_definition`, `no_description`, `required_attr_missing`, `must_have_attr_missing`, `attr_type_mismatch`,
  `schema_unresolved`, `schema_is_not_*_schema`) больше не выдаёт.
- Экземпляр — это сущность, стоящая в `domain` хотя бы одного `instanceOf`; всё остальное — класс
  (`instance kind distinction axiom`).
- Guard целого и части: у part-whole отношения целое — это `range` у `partOf_schema` и `domain` у `hasPart_schema`;
  если целое — экземпляр, то каждая часть обязана быть экземпляром (экземпляр-целое не может иметь часть-класс,
  иначе говоря, часть-класс вынуждает целое-класс). Проверка охватывает все схемы, наследующие `partOf_schema`
  или `hasPart_schema`; обратное не ограничивается — у целого-класса части могут быть и классами, и экземплярами.
- `disjointUnionOf` делает члены объединения подклассами объединяющего класса и попарно непересекающимися.
- Конец отношения соответствует `domain`/`range` схемы, если в списке схемы есть он сам, его предок по `subclassOf`
  либо — для экземпляра — его класс или предок класса. `entity` в списке схемы значит «что угодно». Термин
  проходит эту проверку и тогда, когда её проходит любой термин из его класса эквивалентности по `sameIdentityAs`.
- `sameIdentityAs` — эквивалентность: у синонима (`domain`) и оригинала (`range`) должны совпадать `definition`,
  `description`, `essentialAttributes` и все отношения, кроме `subclassOf` (конвенция «синоним/оригинал» — описание `sameIdentityAs_schema` в `primary_schema.yaml`). Эквивалентность
  замыкается транзитивно, а все концы отношений приводятся к представителю класса эквивалентности: отношение
  засчитывается любому члену класса, а рёбра внутри класса не выглядят расхождением; `subclassOf` из сравнения
  исключён — двум именам одного концепта разрешено занимать разные таксономические позиции.
- Идентификация по существенным атрибутам: сущность, обязательство которой действует (флаг задан явно или унаследован
  по иерархии — см. следующий пункт), сравнивается с другими такими же сущностями той же вики и той же схемы (`schema`)
  по объявленным значениям существенных атрибутов; сам флаг `isIdentifiedByEssentialAttributes` действует на каждой
  сравниваемой сущности и потому в сравнение не входит. Синоним и оригинал по `sameIdentityAs` считаются одной
  сущностью (сворачиваются к представителю класса) и не являются дубликатами друг друга; сущности
  `translatedEntity_schema` исключены.
- Обязательство идентификации наследуется вниз по иерархии: оно распространяется на каждый подкласс и на экземпляры
  класса и его подклассов (флаг — сам существенный признак; см. `subclass essential attribute inheritance axiom`),
  поэтому проверка уникальности значений (`essential_values_not_unique`) охватывает весь этот замкнутый набор:
  явно включённые сущности и унаследовавшие обязательство. Явный `true` ниже такого класса — идемпотентный повтор и
  находкой не является, а явный `false` — нарушение (`identification_optout_violated`). Флаг ищется сначала в базовой
  вики, чтобы translated-переобъявление его не заслоняло. Эффективное значение флага считает общая библиотека
  `lib/wiki-corpus.mjs` — тем же расширением существенных атрибутов, что и `etc/entity-ctl.mjs expand`.
- Уникальность на уровне класса (`essential_values_not_unique_in_class`): для каждого класса его прямые
  подклассы-сущности и экземпляры-сущности с действующим обязательством должны различаться по объявленным значениям
  существенных атрибутов — какими бы схемами (`schema`) они ни были записаны. Члены класса собираются из всей видимой
  вселенной области действия вики (свои + базовые + связанные), поэтому новая сущность производной вики сравнивается
  и с базовыми членами того же класса — коллизию, невидимую для проверки по схемам. Сравнение то же (флаг исключён,
  синонимы `sameIdentityAs` сворачиваются, translated-сущности исключены); обязательство считается той же библиотекой
  по вселенной имён. Находку сообщает только вики, которой принадлежит хотя бы один участник коллизии или сам класс:
  базовая вики — пары своего графа, производная — свои коллизии, но не переотчитывается за чисто базовую пару.
  Ребро по умолчанию `subclassOf entity` не материализуется — членами класса считаются только явно заявленные
  прямые подклассы (`subclassOf`/`superclassOf`/члены `disjointUnionOf`) и прямые экземпляры (`instanceOf`).
- Требование родительского отношения (`entity.no_subclassOr_instanceOf`): каждая сущность, кроме корневой
  `entity`, обязана быть доменом явного `subclassOf` или `instanceOf` (или диапазоном `superclassOf`);
  неявных рёбер нет, а производное ребро (подразумевание члена `disjointUnionOf`) правило не удовлетворяет.
  Translated-сущности исключены: их родителя объявляет исходная вика, и он действует в общей области действия.
- Объявление метода определения: каждая сущность (кроме `translatedEntity_schema`) обязана нести
  `accidentalAttributes.definitionMethodStack.{имя сущности}` с непустым строковым значением
  (`entity.definitionMethod_missing`), и это значение должно быть именем существующего
  `entity definition method` — самого класса или одного из его подклассов, по объединённому
  графу базовой вики и вики (`entity.definitionMethod_unknown`).
- Ключ схемы считается неизвестным, если он не объявлен правилом `hasAttribute`/`mustHaveAttribute`
  элементов-схем по цепочке `extends` (плюс структурные ключи `item_schema`).

**Чего зонд не делает.** Не проверяет требования замкнутого мира вроде «у экземпляра induction law есть хотя бы одно
`hasObservation`» (единственное такое требование, для `concern`, проверяет `probe-pipeline.mjs`). Структурные проверки
элементов по их схемам переданы `probe-item-spec.mjs`. Файлы примеров разбирает
только явно — через `--file …` в контексте целевой вики `--wiki`; без него, как и раньше, не трогает.
Непересекаемость проверяет только вдоль цепочек `subclassOf`, без перебора случаев, поэтому его числа — оценка снизу;
полную проверку делает `probe-sat.mjs`.

## `probe-schema-spec.mjs`

Проверяет элементы-схемы как декларации языка схем. Вход — либо `--wiki <wiki>` (файлы из `items_schema` её
`wiki_config.yaml`), либо повторяемый `--schema-file <file>` (несколько модульных файлов схем). Правила языка
живут в `spec-common.mjs`, общем с `probe-item-spec.mjs`:

- у элемента-схемы есть уникальное имя с суффиксом `_schema`; `extends` разрешается в загруженном наборе, и `kind`
  по цепочке — `entity` или `relation`;
- корневые ключи элемента-схемы ограничены атрибутами, объявленными правилами `extraItemSchemaRules` его предков
  (плюс структурные ключи `item_schema`); правило `hasAttribute`/`mustHaveAttribute` теперь описывает атрибуты
  **расширяющих элементов-схем**, а не элементов;
- `JSONSchema` элемента-сущности может уточнять только `essentialAttributes`, `accidentalAttributes` и `meta`
  (и не вводить другие корневые имена элемента), `relationJSONSchema` элемента-отношения — закрытый набор имён
  атрибутов отношения; контейнеры проверяются как JSON Schema (встроенный валидатор подмножества Draft 2020-12);
- дочерний элемент-схема не переписывает унаследованное значение (`domain`/`range`/`domainGuard`/…/`kind`);
- `oppositeRelation` элемента-схемы отношения разрешается в существующий элемент-схему отношения
  (`*_schema`), и пара объявляется взаимно: значение целевой схемы указывает обратно на исходную.

Наборы ключей языка (`spec-common.mjs`, `languageSets`) выводятся из корневых элементов `primary_schema.yaml`: правила
`item_schema` дают структурные ключи элемента-схемы, `JSONSchema`-свойства `entity_schema` — корневые имена
элемента-сущности, правила `relation_schema` (минус ключи элемента-схемы) — ключи значений отношения, которые
вместе с `kind` образуют непереопределяемые наследуемые значения. Константы `spec-common.mjs` — запасное зеркало
для запусков, где этих корней нет в реестре (`--schema-file` без `primary_schema.yaml`). `ENTITY_REFINABLE_KEYS`
остаётся политикой в коде: ограничение заявлено прозой (описание правила `JSONSchema` у `entity_schema`
в `primary_schema.yaml`) и машиночитаемо в языке схем не выражено.

Зонд самокэшируется: в отчёт `probe_schema_spec.report.json` пишутся SHA-256 всех входных файлов, и если набор и
хеши не изменились с прошлого запуска, проверка пропускается, а прошлый отчёт переиспользуется (в `wiki-ctl.mjs lint`
это бесплатно для неизменной схемы). `--full` и смена набора входов заставляют пересчитать.

## `probe-item-spec.mjs`

Проверяет элементы **только по спецификации их схемы** (без корпусной семантики: концы, guard-ы, идентичность,
непересекаемость, имена файлов — за `probe-corpus.mjs`, `probe-sat.mjs`, `probe-pipeline.mjs`). Вход — `--wiki <wiki>`
(схемы из `items_schema` плюс `entities/*.yaml` и `relations/*/*.yaml`) либо `--schema-file`… вместе с
`--item-file`… (один элемент или YAML-список, как `examples/*.yaml`).

Для каждого элемента по цепочке `extends` его схемы глубоко сливается контейнер `JSONSchema` (сущность) или
`relationJSONSchema` (отношение) — `properties` сливаются рекурсивно, `required` объединяются — и элемент
валидируется встроенным валидатором подмножества JSON Schema: закрытый набор корневых атрибутов, обязательные, альтернатива
`name`/`constructedNameTemplate`, вложенные типы и обязательные ключи. Коды: `item.schema_unresolved`,
`item.schema_kind_mismatch`, `item.invalid_container`, `item.schema_violation` (с путём и сообщением) и файловые
`item.file_error`/`item.file_not_list_or_item`. Запись элемента, несущая `extends` (или имя `*_schema` без `schema`),
считается элементом-схемой и проверяется правилами `probe-schema-spec.mjs`.

## `probe-pipeline.mjs`

Проверяет путь «пример → обсуждение → соображение, гипотеза, проблема → отношения» в вики, заданной обязательным
аргументом `--wiki` (сейчас `meta_ontology_self_consistency`; вики без структуры конвейера — `entities`, `relations`,
`examples`, `generated/example_discussion` — отклоняется с ошибкой), и две сгенерированные таблицы базовой вики.
Отчёт — плоский словарь, ключи по темам:

| Ключи | Что значат |
|---|---|
| `instances_by_class`, `schemas_used_by_entities`, `entities_without_instanceOf`, `instanceOf_domain_without_entity_file` | кто чей экземпляр, какими схемами записаны сущности, висячие `instanceOf` |
| `concerns_*`, `hypotheses_*`, `concernHasHypothesis_*` | требование `concernHasHypothesis_schema`: у каждого соображения есть гипотеза; гипотезы без соображения; концы отношения не того класса |
| `escalates`, `notEscalates`, `both_escalates_and_notEscalates`, `problems_without_any_escalation_relation` | исход соображений и проблемы, не связанные ни с чем |
| `frontmatter_*`, `relation_pairs_not_in_any_frontmatter`, `isEscalated_*`, `*_never_cited_by_a_discussion` | YAML-шапки обсуждений: ссылки на несуществующие файлы, пары «соображение → проблема», которых нет среди отношений, расхождение флага `isEscalated` с файлами `escalates`/`notEscalates` |
| `examples_*`, `discussions_without_example` | покрытие примеров обсуждениями |
| `example_item_stats`, `example_issue_*` | файлы примеров обеих вики: разбор, повтор имён, ссылки на несуществующие схемы, концы отношений, не объявленные ни в примере, ни в базе |
| `wikidata_*`, `grouping_index_entities_not_mentioned` | расхождение `generated/wikidata/wikidata_table.md` и `generated/grouping/index.md` с файлами сущностей |

Классы инстансов собираются по замыканию `subclassOf`: экземпляр, записанный самым специфичным классом (например,
`instanceOf state gap`), считается экземпляром и всех его предков (например, `problem`); рёбра `subclassOf` берутся
из проверяемой вики и из базовой. `instances_by_class` при этом остаётся на прямых классах.

Сверка QID с самой Wikidata в скрипт не входит: она требует сети. В ревью она сделана одним запросом
`wbgetentities` по всем 23 идентификаторам.

## `probe-sat.mjs`

Целевая вика — обязательный аргумент `--wiki` (сейчас базовая `meta_ontology`); экземпляры
`meta_ontology_self_consistency`, разделяющие её онтологию, остаются фиксированным вторым входом.

Логика, которой вики сейчас пользуется на уровне классов, одноместная: каждое утверждение говорит о принадлежности
одного объекта классам. Поэтому согласованность распадается на независимые пропозициональные задачи — по переменной
на класс — и решается полностью перебором с распространением единичных дизъюнктов (DPLL, около 30 строк в скрипте).

Внутри скрипт разделён на слои: загрузка (`load_relations`, `load_instances`, `load_classes`), построение теории
(`Theory`, `build`) и вывод (`report`, `resolve_drop`). Разбор аргументов и определение корня репозитория живут
в `main()`, поэтому модуль можно импортировать без побочных эффектов — ничего не читается с диска и не печатается.

| Отношение | Дизъюнкты |
|---|---|
| `A subclassOf B` | ¬A ∨ B |
| `A disjointWith B` | ¬A ∨ ¬B |
| `C disjointUnionOf M1, …, Mn` | ¬C ∨ M1 ∨ … ∨ Mn; ¬Mi ∨ C для каждого члена; ¬Mi ∨ ¬Mj для каждой пары |
| `A sameIdentityAs B`, оба класса | ¬A ∨ B и ¬B ∨ A |
| `x instanceOf A, B` | проверяется выполнимость A ∧ B вместе со всеми дизъюнктами выше |

Класс невыполним, если вместе с остальными утверждениями у него не может быть ни одного экземпляра. Экземпляр
невыполним, если его классы не могут выполняться одновременно; один такой экземпляр делает противоречивой всю онтологию.

**Набор виновных файлов** — минимальное невыполнимое подмножество в единицах файлов-источников: убери любой файл
из набора, и класс станет выполнимым. Он минимален по включению, но не обязательно наименьший и не единственный:
у одного класса может быть несколько таких наборов, скрипт показывает один. Это и есть список, из которого выбирают,
какую аксиому ослабить.

```bash
# объяснить конкретные классы
node etc/probes/probe-sat.mjs --wiki meta_ontology --blame law --blame phenomenon

# проверить свою починку: какие файлы отношений убрать (пути от корня репозитория)
node etc/probes/probe-sat.mjs --wiki meta_ontology --drop "wikis/meta_ontology/relations/disjointWith/theory disjointWith law.yaml"
```

Без опций скрипт проверяет закоммиченное состояние; починку он прогоняет только при `--drop`. Проверить можно
только удаление файлов; чтобы проверить добавление аксиомы, файл отношения нужно положить в
`wikis/meta_ontology/relations/` и запустить скрипт заново.

**Границы.** Скрипт полон только для перечисленного фрагмента. Он не учитывает `partOf`/`hasPart`, `dependsOn`, `explains`
и остальные отношения между объектами (в нынешних схемах они не накладывают ограничений на классы), требования «guard»,
а также конфликт унаследованных значений существенных атрибутов, описанный в M1. Когда в логику войдут утверждения
с кванторами — «у каждого X есть хотя бы один Y», функциональность, транзитивность вместе с `domain`/`range`, —
задача перестанет быть пропозициональной, и нужен решатель дескрипционной логики (HermiT, ELK, Konclude): перевод отношений
вики в OWL почти дословный.

