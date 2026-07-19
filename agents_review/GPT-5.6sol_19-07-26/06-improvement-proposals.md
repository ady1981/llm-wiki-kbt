# 6. Предложения по улучшению

## Принцип приоритизации

Сначала сделать существующий язык непротиворечивым и исполняемым. Только потом расширять количество категорий, relations и wiki.

## P0 — без этого эксперимент нельзя интерпретировать

### 1. Написать executable specification

Нужен короткий нормативный документ `SPEC.md`, в котором определены:

- lexical/syntax rules;
- stable identity;
- schema resolution;
- inheritance/merge algorithm;
- meaning массива и cardinality;
- relation instance semantics;
- open/closed-world modes;
- assertion lifecycle;
- error codes;
- deterministic serialization.

Примеры в репозитории не должны заменять specification.

### 2. Сделать validator/compiler до добавления новых знаний

Минимальный CLI:

```text
kbt validate <wiki>
kbt build <wiki> --out build/
kbt query <wiki> <operation>
kbt check-proof <proof.json>
```

`validate` проверяет YAML, schema refs, required fields, IDs, cross-references и relation invariants. `build` создаёт normalized IR и indexes.

### 3. Превратить текущие ошибки в regression corpus

Не просто исправить:

- invalid quoting;
- stale schema paths;
- missing entity fields;
- неверную транзитивность `disjointWith`;
- mismatch domain/name;
- reversed `hasPart`.

Скопировать минимальные случаи в `tests/fixtures/invalid/` и закрепить ожидаемые diagnostic codes. Затем исправить canonical data.

### 4. Выбрать модель attribute

Решение должно быть явным:

- **прагматичный вариант для MVP:** attribute — typed property, не третий `kind`;
- **онтологически богатый вариант:** quality/attribute — first-class entity, значение связывается отдельным relation/pattern.

Для трёхмесячного эксперимента рекомендуется первый вариант, а first-class qualities вводить только там, где этого требует use case.

### 5. Ввести assertions и provenance

Минимальные поля:

```text
id, subject, predicate, object/value,
perspective, status, source locator,
valid time, asserted time, authority
```

Confidence LLM-извлечения не должна подменять truth status.

### 6. Ввести answer contract и proof checker

Статусы `VERIFIED/UNKNOWN/CONFLICT/PROPOSED` должны быть частью API. Любой `VERIFIED` answer без proof — protocol violation.

### 7. Зафиксировать один showcase и competency questions

До изменения schema составить 50–100 задач учебного планировщика. Из них выводится минимальная предметная модель. Не наоборот.

## P1 — делает прототип полезным

### 8. Разделить canonical и derived relations

Хранить одно направление inverse pair. В build materialize derived inverse с `derivedBy`. Аналогично для transitive closure.

### 9. Добавить temporal model и invalidation

Даже если MVP использует snapshots, нужны:

- source version/hash;
- `validFrom/validTo`;
- proof dependency graph;
- rebuild/invalidation test после изменения premise.

### 10. Ввести perspective profiles

Perspective должна ссылаться на:

- included graphs/sources;
- rule profile;
- authority policy;
- world assumption;
- temporal snapshot.

### 11. Typed query/operation layer

Не давать LLM свободно сочинять SPARQL или правила для каждого вопроса. Сначала поддержать ограниченные typed operations, например:

```json
{"op":"earliest-valid-plan","goal":"degree:cs","maxLoad":3}
```

LLM может переводить естественный язык в этот формат. JSON Schema и semantic validation отсекают неподдерживаемые запросы.

### 12. Human review как first-class workflow

Agent patch должен включать:

- change summary;
- source locators;
- affected competency tests;
- validation report;
- unresolved ambiguities.

Ревьюер принимает маленький evidence-backed diff, а не верит длинному объяснению агента.

### 13. Export/interoperability

Добавить экспорт normalized IR в RDF/Turtle и SHACL report. Это позволит сравниваться с Jena/RDF4J и не превращать проект в изолированный формат.

## P2 — после доказательства основного тезиса

### 14. Incremental compiler

Хешировать source assertions и пересчитывать только затронутые derived facts. До появления данных о bottleneck полная детерминированная сборка проще и безопаснее.

### 15. Hybrid retrieval

Для сотен/тысяч объектов добавить BM25 + embeddings + graph neighborhood retrieval. Retrieval выбирает candidates; checker всё равно определяет validity.

### 16. Ontology design-pattern library

После двух use cases выделить повторяемые patterns:

- provenance;
- temporal assertion;
- n-ary relation;
- ordered plan;
- authority/conflict;
- versioned identity.

### 17. MCP/agent tools

Предоставить безопасные операции:

```text
kb.resolve
kb.query
kb.explain
kb.propose_patch
kb.validate_patch
```

Не давать агенту общий «выполни произвольный query с записью» без guardrails.

## Что пока не делать

- не строить универсальный визуальный ontology editor;
- не поддерживать весь OWL 2;
- не создавать десятки новых relation types без competency tests;
- не оптимизировать graph database до появления измеренной проблемы;
- не использовать multi-agent debate как замену deterministic checker;
- не оценивать качество только LLM-as-judge;
- не смешивать source assertions и generated summaries в одной truth category;
- не обещать «гарантированно правильные знания», если гарантируется только вывод из данного snapshot.

## Предлагаемая структура репозитория после P0

```text
docs/
  SPEC.md
  ANSWER-CONTRACT.md
schemas/
  v0.2/
wikis/
src/kbt/
  parser/
  compiler/
  validator/
  reasoner/
  proofs/
tests/
  fixtures/valid/
  fixtures/invalid/
  conformance/
benchmarks/curriculum/
  dataset/
  tasks/
  oracle/
  baselines/
reports/
```

Конкретный язык реализации вторичен. Для быстрого прототипа Python разумен благодаря mature YAML/JSON Schema/RDF/constraint tooling; proof checker желательно держать маленьким и отделённым от LLM orchestration.

## Definition of Done для первой убедительной версии

Версия готова к публичному показу, когда одновременно выполнено:

- все canonical files проходят parser и schema validation;
- invalid corpus даёт ожидаемые diagnostics;
- documented rule semantics покрыты unit/property tests;
- каждый `VERIFIED` result проходит independent checker;
- mutation/metamorphic tests не находят silent wrong answers;
- showcase воспроизводится одной командой на чистой машине;
- A/B report включает все заранее заявленные метрики, включая отрицательные результаты;
- незнакомый с проектом человек понимает вход, выход и причину результата без чтения внутренней schema.
