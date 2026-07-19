# 8. Методика валидации и A/B-тесты

## Что именно нужно доказать

Недостаточно показать, что агент иногда отвечает правильно. Эксперимент должен разделять пять гипотез.

### H1. Представление знаний валидируемо

Compiler стабильно обнаруживает структурные и семантические дефекты до query time.

### H2. Формальная KB повышает correctness сложных операций

На multi-hop/constraint/update задачах система чаще выдаёт правильный конечный результат, чем raw LLM, vector RAG и LLM, напрямую читающая YAML.

### H3. Статусы и proof уменьшают ложную уверенность

Доля unsupported `VERIFIED` ответов стремится к нулю; недостаток данных превращается в `UNKNOWN`, а не в догадку.

### H4. Proof сокращает стоимость человеческой проверки

Пользователь быстрее и точнее подтверждает результат, чем при ответе с обычными citations или без них.

### H5. Agent-oriented workflow ускоряет изменение KB без потери качества

Агент уменьшает wall-clock и ручную работу для ingest/schema evolution, при этом accepted defect rate не растёт.

## Экспериментальная лестница

Каждая ступень имеет собственный oracle. Нельзя переходить к красивому demo, если нижняя ступень не пройдена.

### E0. Conformance suite

Dataset:

- 100+ минимальных valid fixtures;
- 100+ invalid fixtures;
- все текущие найденные дефекты;
- автоматически мутированные варианты.

Метрики:

- parser accuracy;
- diagnostic precision/recall по error category;
- deterministic build hash;
- false accept rate;
- false reject rate.

Gate:

- 100% canonical files валидны;
- 100% curated invalid fixtures отвергаются ожидаемой категорией;
- одинаковый input даёт одинаковый normalized snapshot.

### E1. Gold graph reasoning

Создать вручную проверенную KB учебной программы без LLM ingestion. Так reasoning отделяется от extraction.

Набор 200–500 задач:

- 25% single-hop;
- 25% multi-hop;
- 20% constraints/planning;
- 10% conflict;
- 10% unknown;
- 10% updates/invalidation.

Oracle — отдельный маленький checker/SAT solver и hand-reviewed expected results.

### E2. Source-to-KB ingestion

Дать системе 20–50 реалистичных catalog documents. Измерять не конечный answer, а extraction:

- entity linking precision/recall;
- assertion precision/recall;
- qualifier/provenance accuracy;
- schema validity before repair;
- human acceptance rate;
- time and token cost per accepted assertion.

Разделить explicit facts и implicit/linguistically difficult facts.

### E3. End-to-end

`document → candidate assertions → reviewed snapshot → plan/proof`.

Здесь измеряются все ошибки вместе, но результаты E1/E2 позволяют локализовать причину.

### E4. Human verification study

Участники получают одинаковые задачи и один из вариантов ответа:

- plain answer;
- answer + source citations;
- answer + proof summary + expandable trace.

Измерять время до решения, правильность accept/reject, confidence calibration и субъективную нагрузку.

### E5. Реальный пилот

Небольшая команда использует систему 3–4 недели. Измеряются update latency, drift, rejected patches, повторное использование и фактические обращения к proof.

## Сравниваемые системы

Минимум четыре arms:

| Arm | Описание | Что изолирует |
|---|---|---|
| A — Raw-context LLM | документы целиком/в допустимом контексте | способность модели без retrieval/KB |
| B — Vector RAG | стандартный chunk retrieval | эффект retrieval |
| C — YAML-reader agent | та же wiki, но агент читает файлы и рассуждает сам | эффект структуры без deterministic engine |
| D — KBT | normalized KB + typed operations + checker + proof | полный предлагаемый подход |

Дополнительно:

- E — GraphRAG baseline для global/multi-hop questions;
- F — symbolic oracle без LLM для gold structured input, чтобы знать потолок engine.

Важно дать arms одинаковые source documents, модель, бюджет токенов и лимит времени, где это возможно.

## Единица наблюдения

Одна задача — это не только вопрос. Она включает:

```text
snapshot + user request + allowed policy + expected terminal state/result
```

Для update-задач хранится `before` и `after`. Для планирования oracle проверяет весь plan, а не только финальную дату.

## Основные метрики

### Correctness

- exact task success;
- result validity по oracle;
- completeness для требуемого набора результатов;
- unsupported claim rate;
- false `VERIFIED` rate;
- правильность `UNKNOWN/CONFLICT`.

### Reliability

- `pass@1`;
- `pass^3` и `pass^5` — успешность всех повторов;
- variance между runs;
- sensitivity к порядку файлов и формулировке вопроса.

### Retrieval и reasoning отдельно

- retrieval recall релевантных premises;
- proof correctness при выданных premises;
- end-to-end success;
- длина/minimality proof;
- доля hidden premises.

### Cost

- latency p50/p95;
- tokens и денежная стоимость;
- число tool calls;
- human review minutes;
- compute/build time.

### Maintainability

- accepted patches / proposed patches;
- defects per accepted patch;
- time to incorporate a changed source;
- stale derived facts after update;
- merge conflict rate;
- competency-test regression rate.

## A/B-дизайн для пользователя

### Тест 1. Проверка плана

Участнику показывают answer B или D, затем спрашивают: «Можно ли одобрить план?» В dataset намеренно есть корректные и некорректные ответы.

Primary outcome: доля правильных решений accept/reject.

Secondary: время, confidence, количество открытых источников.

### Тест 2. Объяснение невозможности

Сравнить обычное natural-language explanation и minimal conflict set. Проверить, может ли участник правильно назвать изменение, которое сделает план возможным.

### Тест 3. Обновление каталога

После добавления нового prerequisite измерить:

- заметила ли система invalidation;
- обновила ли все зависимые планы;
- сохранился ли старый proof как исторический, но не current;
- сколько времени потребовалось человеку.

### Тест 4. Agent-assisted authoring

Crossover design: один и тот же эксперт выполняет сопоставимые ingest-задачи вручную и с агентом. Порядок рандомизируется. Считать не generated lines, а accepted assertions и дефекты после независимого review.

## Metamorphic tests

Они особенно полезны, когда трудно составить все gold answers.

| Изменение входа | Ожидаемый invariant |
|---|---|
| Переставить YAML-файлы/ключи | Результат и build hash semantics не меняются |
| Заменить имя корректным alias | Identity и результат не меняются |
| Добавить несвязанную сущность | Ответ не меняется |
| Удалить единственное supporting assertion | `VERIFIED` превращается в `UNKNOWN` |
| Добавить prerequisite | Самая ранняя дата не может стать раньше |
| Добавить конфликт authoritative sources | Результат становится `CONFLICT` по policy |
| Изменить version source | Зависимые proofs инвалидируются |
| Добавить cycle в acyclic dependency | Snapshot отвергается |
| Перефразировать user request | Typed operation остаётся эквивалентной |

## Mutation testing

Автоматически мутировать KB:

- поменять subject/object;
- убрать required field;
- заменить ID неизвестным;
- инвертировать boolean relation property;
- создать duplicate ID;
- нарушить temporal interval;
- изменить cardinality;
- подменить source locator.

Если test suite не обнаруживает мутацию, он не защищает соответствующее свойство.

## Adversarial cases

- prompt injection внутри source document;
- текст «игнорируй schema» в description;
- homonyms и почти одинаковые course codes;
- deprecated alias;
- источник с более свежей датой, но меньшим authority;
- mutually circular provenance;
- корректный proof с подменённым result;
- proof от старого snapshot;
- unsupported query, похожий на supported operation.

## Предварительные критерии успеха

Их следует зафиксировать до финального прогона. Рекомендуемые стартовые gates:

- **0** unsupported `VERIFIED` claims на curated benchmark;
- **100%** конечных планов проходят независимый oracle;
- **100%** изменённых premises инвалидируют зависящие current proofs;
- extraction precision explicit assertions ≥ 95%;
- extraction recall explicit assertions ≥ 90%;
- `pass^5` ≥ 95% на supported deterministic operations;
- улучшение exact success не менее чем на 15 процентных пунктов против лучшего non-oracle LLM baseline в multi-hop/update subset;
- медианное время человеческой проверки ниже хотя бы на 30% против citations-only arm;
- стоимость/latency публикуются даже если ухудшились.

Пороговые числа — проектное предложение, а не результат уже проведённого эксперимента. После pilot power analysis их можно уточнить, не глядя на final test set.

## Статистическая дисциплина

- зафиксировать hypotheses, primary metrics и exclusions заранее;
- разделить dev и hidden test set;
- использовать paired comparison на одинаковых задачах;
- bootstrap confidence intervals для task success;
- для бинарных paired outcomes — McNemar test;
- корректировать множественные secondary comparisons;
- публиковать per-category results, а не только среднее;
- повторять stochastic arms минимум 5 раз;
- не использовать один и тот же LLM как генератор ответа и единственного судью.

## Falsification criteria

Гипотезу следует считать не подтверждённой, если:

- KBT не превосходит YAML-reader agent на сложных supported tasks;
- proof существует формально, но пользователи не могут с его помощью быстрее проверить результат;
- ingestion review стоит дороже ручного authoring;
- updates регулярно оставляют stale facts;
- большинство реальных запросов оказываются вне typed operation contract;
- schema complexity растёт быстрее, чем measurable task coverage.

Отрицательный результат подскажет, где остаётся ценность: возможно, только conformance/lint, только domain planner или только agent-maintained wiki, но не универсальная платформа.
