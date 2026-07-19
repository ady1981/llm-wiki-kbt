# 9. Дорожная карта на три месяца

## Цель 12 недель

К концу периода должен существовать воспроизводимый вертикальный срез:

```text
каталог курсов
→ proposed structured assertions
→ reviewed valid snapshot
→ earliest valid plan / impossibility
→ independently checked proof
→ A/B report против baselines
```

Roadmap рассчитан на маленькую команду, активно использующую coding agents. Если работает один человек, параллельные треки выполняются последовательно, но quality gates не сокращаются.

## Роли в agent-oriented разработке

Речь не обязательно о постоянно запущенном swarm. Это разделение контекстов и ответственности.

| Роль | Работа | Чего не делает |
|---|---|---|
| Spec steward | поддерживает semantics и decision records | не меняет semantics незаметно в коде |
| Implementation agent | пишет parser/compiler/checker по тестам | не утверждает собственную корректность |
| Fixture adversary | создаёт invalid/mutation cases | не подгоняет oracle под implementation |
| Research/eval agent | собирает baselines и отчёты | не видит hidden gold при финальном run |
| Human owner | принимает спорные ontology/product decisions | не ревьюит тысячи строк без summaries/evidence |

Для независимости checker и test oracle желательно ревьюить отдельно от основного implementation path.

## Постоянный workflow

Каждое изменение проходит:

1. issue/competency question;
2. failing test или fixture;
3. маленький agent patch;
4. formatter/static checks;
5. conformance + property + mutation subset;
6. human review evidence и semantics;
7. merge;
8. benchmark smoke run;
9. decision log при изменении контракта.

Агент обязан завершать работу не фразой «готово», а пакетом доказательств: changed files, tests, diagnostics, known limitations.

## Месяц 1 — сделать язык исполняемым

### Неделя 1. Зафиксировать вопросы и границы

Deliverables:

- 50 competency questions учебного планировщика;
- 20 supported operations/вариантов параметров;
- glossary и stable ID convention;
- ADR: attribute model;
- ADR: assertion vs entity/relation item;
- ADR: open/closed-world profiles;
- первая версия answer contract.

Исследование:

- RDF/RDFS/OWL/SHACL mapping workshop;
- проверка модели `perspective` через named graph/rule profile;
- разбор пяти текущих wiki-файлов до уровня normalized meaning.

Gate: команда одинаково отвечает на 10 спорных примеров; ambiguity не оставлена только в prose.

### Неделя 2. Parser и conformance fixtures

Deliverables:

- YAML parser с source locations;
- `validate` CLI;
- каталог `valid/invalid`;
- текущие дефекты превращены в regression tests;
- error taxonomy (`E_PARSE`, `E_SCHEMA_REF`, `E_MISSING_FIELD`, ...);
- CI smoke workflow.

Gate: canonical repo разбирается; все curated invalid fixtures отклоняются ожидаемыми errors.

### Неделя 3. Schema compiler и normalized IR

Deliverables:

- deterministic schema resolution;
- inheritance/merge tests, включая diamond/conflict;
- namespaces/stable IDs;
- normalized JSON/JSONL artifact;
- deterministic build hash;
- cross-reference checker.

Gate: 100 повторных builds и разные file orders дают семантически одинаковый output.

### Неделя 4. Assertions, provenance и базовые rules

Deliverables:

- assertion model;
- source manifest/hash;
- accepted/proposed/retracted lifecycle;
- inverse/transitive/type rules узкого профиля;
- proof DAG format;
- маленький независимый proof checker.

Gate: каждый derived test fact имеет проверяемый proof; удаление premise ломает старый current proof.

## Месяц 2 — построить вертикальный showcase

### Неделя 5. Gold curriculum KB и oracle

Deliverables:

- синтетический, но реалистичный каталог 40–80 курсов;
- hand-reviewed gold assertions;
- deterministic plan validator;
- 100 reasoning/planning tasks;
- conflict и unknown subsets.

Gate: symbolic engine без LLM решает gold tasks с 100% valid terminal state.

### Неделя 6. Planner и impossibility proofs

Deliverables:

- earliest-plan operation;
- deterministic tie-breaking;
- minimal или bounded-minimal conflict explanation;
- temporal offerings;
- closed-world policy для каталога;
- explain layer из proof.

Gate: property tests подтверждают load, prerequisite ordering, exclusions и monotonic constraints.

### Неделя 7. LLM semantic interface

Deliverables:

- natural-language → typed operation;
- schema-constrained output;
- ambiguity/unsupported detection;
- alias resolution;
- prompt injection tests;
- error decomposition logs.

Gate: LLM не может создать `VERIFIED` без checker; unsupported requests не маскируются под supported.

### Неделя 8. Source ingestion и review UX

Deliverables:

- 20–30 catalog documents;
- extraction to proposed assertions;
- source locators;
- reviewable patch summary;
- accept/reject workflow;
- E2 extraction report.

Gate: explicit assertion precision ≥ 95% на dev set или документированное решение сузить supported language.

## Месяц 3 — попытаться опровергнуть гипотезу

### Неделя 9. Baselines

Deliverables:

- raw-context LLM;
- vector RAG;
- YAML-reader agent;
- при ресурсе — GraphRAG;
- единый runner, budgets и logging;
- frozen test protocol.

Gate: каждый baseline воспроизводится одной командой и получает точно те же задачи/sources.

### Неделя 10. Adversarial, mutation и update testing

Deliverables:

- metamorphic suite;
- mutation generator;
- stale-proof/invalidation suite;
- conflicting authorities;
- snapshot replay;
- security/adversarial report.

Gate: ноль silent false `VERIFIED` на curated adversarial set.

### Неделя 11. A/B и human verification pilot

Deliverables:

- blinded answer packets;
- 5–10 pilot participants или, если людей мало, экспертный repeated-measures pilot;
- verification time/error data;
- qualitative notes только как дополнение;
- power estimate для следующего исследования.

Gate: экспериментальный UX понятен незнакомому участнику; instrumentation не теряет данные.

### Неделя 12. Frozen evaluation и решение

Deliverables:

- final run на hidden set;
- confidence intervals и per-category breakdown;
- cost/latency report;
- demo, запускаемое одной командой;
- release notes и limitations;
- решение `continue / narrow / pivot / stop`.

Нельзя «подправить» schema после просмотра hidden errors и тем же отчётом считать результат независимым. Исправления становятся следующей версией эксперимента.

## Ворота по месяцам

### После месяца 1: engineering feasibility

Продолжать, если:

- язык детерминированно компилируется;
- defects ловятся до query;
- proof checker действительно независим от prose;
- модель не требует полного OWL для простых операций.

### После месяца 2: vertical usefulness

Продолжать, если:

- понятный X→Y работает end-to-end;
- gold structured tasks решаются без silent errors;
- ingest review приемлем по времени;
- пользователю полезны status/proof, а не только красивое explanation.

### После месяца 3: comparative evidence

Расширять, если KBT превосходит baselines на заранее выбранных сложных subsets и не проигрывает неприемлемо по стоимости. Если преимущество только в update/conflict задачах — позиционирование следует сузить именно до них.

## Распределение усилий

Ориентир:

- 30% specification и fixtures;
- 25% compiler/checker;
- 15% planner/showcase;
- 15% ingestion и agent UX;
- 15% evaluation/baselines/reporting.

Если почти всё время уходит на ontology authoring, исследование отклонилось от главного вопроса.

## Риски и контрмеры

| Риск | Ранний сигнал | Контрмера |
|---|---|---|
| Schema становится слишком общей | каждое правило имеет исключение | заморозить curriculum profile |
| LLM ingestion шумный | review принимает <80% assertions | поддерживать только explicit templates |
| Proof формален, но бесполезен | пользователи всё равно читают все sources | проектировать layered proof summary |
| Baseline неожиданно силён | YAML-reader почти равен KBT | сузить ценность до updates/conflicts или остановиться |
| Agent code быстрее, но дефектнее | mutation score падает | независимый adversarial role и gates |
| Benchmark переобучен | dev 100%, hidden резко ниже | programmatic task generation + frozen hidden set |
| Объём работ расползается | добавляются новые domains до E1 | запрет второго domain до month-2 gate |

## Артефакт завершения

Человек, не знакомый с внутренностями, должен выполнить:

```text
demo.ps1
```

и увидеть:

1. исходный каталог;
2. запрос на план;
3. `VERIFIED` план или `CONFLICT`;
4. короткое объяснение;
5. успешную независимую проверку proof;
6. изменение одного правила;
7. автоматическую invalidation и новый результат.

Это будет сильнее десятка архитектурных диаграмм: инструмент проявит свою способность действием.
