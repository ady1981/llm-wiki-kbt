# 3. Целевая система и гарантии

## Главный принцип

Не пытаться сделать LLM абсолютно надёжной. Разделить вероятностную и детерминированную части так, чтобы ошибка LLM не могла незаметно превратиться в проверенный факт.

```text
источник / запрос человека
          ↓
LLM: извлечение, разрешение имён, план операции
          ↓
typed IR + proposed assertions
          ↓
validator + resolver + inference/constraint engine
          ↓
proof object / diagnostics
          ↓
LLM: понятное объяснение без права менять результат
```

LLM полезна там, где нужен язык и неоднозначность. Validator и solver должны быть последним словом там, где обещается гарантия.

## Четыре статуса ответа

### `VERIFIED`

Результат следует из принятого снимка KB по известным правилам. Ответ содержит:

- snapshot/commit ID;
- нормализованный query/operation;
- использованные assertions;
- применённые rules;
- конечный result;
- hash или сериализуемый proof trace;
- версию checker.

### `UNKNOWN`

В текущей модели недостаточно знаний. Это не «нет» и не ошибка: при open-world assumption отсутствие доказательства не доказывает отрицание.

### `CONFLICT`

Есть несовместимые утверждения или constraints, а policy не позволяет выбрать одно автоматически. Ответ показывает минимальный conflict set.

### `PROPOSED`

LLM предлагает новое утверждение, mapping или изменение, но оно ещё не прошло требуемый review/verification. `PROPOSED` нельзя использовать как premise для `VERIFIED`, если policy явно этого не разрешает.

## Небольшой набор гарантированных операций

Для первой версии достаточно шести глаголов:

| Операция | Результат |
|---|---|
| `validate(snapshot)` | conformance report и valid/invalid |
| `resolve(term, perspective)` | стабильный ID либо ambiguity set |
| `derive(query)` | факт + proof либо `UNKNOWN/CONFLICT` |
| `detect(rule)` | cycles, contradictions, constraint violations |
| `plan(goal, constraints)` | допустимый план либо impossibility proof |
| `explain(result)` | человеческое объяснение существующего proof |

`update` стоит разделить на `propose-change` и `accept-change`: агент генерирует patch, но validated snapshot возникает только после компиляции и policy gate.

## Минимальная модель утверждения

Вместо того чтобы считать relation YAML одновременно фактом, источником и статусом, полезно иметь явное assertion:

```yaml
id: assertion:course-cs301-requires-cs201:v1
kind: assertion
subject: course:cs301
predicate: requires
object: course:cs201
perspective: curriculum:2026
status: accepted
source:
  id: source:catalog-2026
  locator: page:42
validFrom: 2026-09-01
validTo: null
assertedBy: registrar
confidence: 1.0
```

Это пример целевого IR, а не предложение срочно перевести весь репозиторий на RDF. Важно выразить семантику, а конкретная сериализация может остаться YAML.

## Identity и namespaces

Человекочитаемое `name` не должно быть идентификатором. Нужны стабильные ID:

```text
meta:entity
deepagents:backend
curriculum:course/cs301
```

Aliases и `sameIdentityAs` должны разрешаться отдельной операцией. Merge двух identity — контролируемая миграция, а не переименование файла.

## Перспектива как исполняемый scope

`perspective of consideration` станет сильной идеей, если определить:

- какие assertions в неё входят;
- наследует ли она другую perspective;
- допускает ли локальное исключение;
- какие rules активны;
- какая authority policy применяется;
- можно ли смешивать proofs из разных perspectives.

Практическая реализация близка к named graph + rule profile. Само текстовое указание perspective гарантии не даёт.

## Open-world и closed-world

Нельзя выбрать один режим для всей базы.

- Таксономия и внешние знания обычно open-world: отсутствие утверждения означает `UNKNOWN`.
- Проверка учебного плана может быть closed-world внутри зафиксированного каталога: если prerequisite не указан в authoritative snapshot, checker считает его отсутствующим.
- Некоторые predicates могут быть locally closed: «полный список обязательных курсов программы 2026».

Policy должна быть задана на predicate/dataset/operation и отражена в proof.

## Правила вывода

В первой версии не нужен полный OWL reasoner. Достаточен малый аудируемый профиль:

- transitive closure для явно разрешённых predicates;
- inverse relations как derived views;
- type inheritance;
- domain/range type checks;
- acyclicity для выбранных dependency graphs;
- cardinality и uniqueness constraints;
- temporal validity;
- custom domain rules планировщика.

Каждое правило получает ID, версию и unit tests. Новый rule не должен появляться только потому, что LLM «так рассудила».

## Proof object

Минимальный proof должен быть небольшим DAG:

```json
{
  "snapshot": "git:abc123",
  "query": {"op": "requires", "args": ["CS301", "MATH101"]},
  "result": true,
  "steps": [
    {"fact": "CS301 requires CS201", "assertion": "a17"},
    {"fact": "CS201 requires MATH101", "assertion": "a04"},
    {"rule": "transitive-requires@1", "inputs": ["a17", "a04"]}
  ],
  "checker": "kbt-checker@0.2"
}
```

Человеческое объяснение генерируется из него, но проверка не зависит от качества prose.

## Компиляция и артефакты

Рекомендуемая модель — source files и generated artifacts разделены:

```text
wikis/                  # человеко- и agent-editable source
schemas/                # schema source
build/<snapshot>/       # normalized IR, indexes, derived facts
proofs/                 # воспроизводимые proof fixtures
tests/fixtures/valid/   # положительные примеры
tests/fixtures/invalid/ # отрицательные примеры
benchmarks/             # задачи, oracle, baselines
```

Build полностью детерминирован: одинаковый commit и версия compiler дают одинаковый normalized snapshot.

## Почему не следует сразу принимать RDF/OWL целиком

[RDF](https://www.w3.org/TR/rdf12-concepts/), [OWL 2](https://www.w3.org/TR/owl2-overview/) и [SHACL](https://www.w3.org/TR/shacl/) уже решают большую часть базовой формализации. Их обязательно надо изучить и использовать как reference semantics.

Но немедленная миграция всего проекта может утопить эксперимент в стандарте. Разумный путь:

1. определить собственный узкий executable profile;
2. формально сопоставить его с RDF/SHACL/OWL там, где соответствие однозначно;
3. экспортировать normalized snapshot в RDF для interoperability;
4. сравнить собственный checker с Apache Jena или RDF4J на общем наборе fixtures.

## Системная гарантия, которую реально можно выполнить

Нельзя гарантировать полноту знаний о мире или безошибочность автоматического извлечения. Можно гарантировать более узкое:

> Для `VERIFIED`-ответов: schema-valid input, разрешённые правила, воспроизводимый вывод, отсутствие скрытых premises и успешная независимая проверка конечного результата на указанном snapshot.

Именно так слово «гарантия» становится инженерным, а не маркетинговым.
