# 11. Открытые решения

## Зачем этот файл

Ниже не «недостающие детали реализации». Это развилки, ответы на которые меняют сам продукт. Их нужно принять явно и сохранить как ADR, а не позволить случайному agent patch решить их молча.

## Продукт

### 1. Какое одно обещание получает пользователь?

Рекомендуемый ответ:

> Проверяемые операции над версионированной knowledge base с честным отказом при недостатке или конфликте данных.

Альтернативы — self-maintaining wiki, GraphRAG, ontology authoring assistant — требуют других benchmarks и конкурируют с другими продуктами.

### 2. Кто первый пользователь?

Варианты:

- разработчик/coding agent;
- knowledge engineer;
- предметный эксперт без знания ontology;
- исследователь с личной wiki.

Рекомендуемый первый пользователь: разработчик или технический исследователь, которому комфортен Git, но не нужны подробности OWL.

### 3. Showcase — синтетический или реальный каталог?

Рекомендация: начать с синтетического gold corpus для контроля, затем повторить на одном публичном реальном каталоге. Не смешивать оба результата.

## Семантика

### 4. Attribute — поле или first-class item?

Рекомендация MVP: typed field/value; first-class quality только через специальный pattern.

### 5. Что является canonical: relation или assertion?

Рекомендация: relation schema описывает predicate; assertion является конкретным применением predicate и несёт provenance/status/time.

### 6. Как трактуются массивы domain/range?

Рекомендация: обычное бинарное assertion имеет по одному subject/object. Несколько значений разворачиваются явно. Collections и n-ary relations имеют отдельные patterns.

### 7. Что делает perspective?

Рекомендация: named scope с sources, active rule profile, authority policy, world assumption и temporal snapshot. Не просто entity с описанием.

### 8. Где closed world?

Рекомендация: только на уровне конкретной operation/predicate и authoritative dataset. Глобально — open world.

### 9. Как разрешается конфликт источников?

Возможные policies:

- не разрешать автоматически;
- authority rank;
- temporal recency при равном authority;
- domain-specific precedence;
- human decision.

По умолчанию безопаснее `CONFLICT`, а не «самый новый всегда прав».

### 10. Нужна ли отрицательная информация?

Явное отрицание отличается от отсутствия утверждения. Если оно требуется use case, необходим отдельный representation/policy, а не `is_correct: false`.

## Гарантии

### 11. Что проверяет proof?

Минимум:

- корректность формального вывода из premises;
- принадлежность premises указанному snapshot;
- активность rule profile;
- validity/time/policy каждого assertion.

Proof не гарантирует, что source документ истинный или мир полон.

### 12. Насколько независим checker?

Рекомендация: маленький модуль без LLM, с отдельными tests и возможностью проверить сериализованный proof офлайн. Для части semantics — differential tests против Jena/RDF4J.

### 13. Можно ли `PROPOSED` использовать в ответах?

Рекомендация: можно показывать exploratory result, но никогда не маркировать его `VERIFIED`; UI обязан визуально различать режимы.

## Хранение и совместимость

### 14. YAML остаётся canonical source?

Рекомендация: да, на период эксперимента. Generated normalized JSON/RDF не редактируются вручную.

### 15. Принимать RDF/OWL/SHACL как внутренний runtime?

Рекомендация: сначала compatibility spike. Если 80% semantics естественно выражаются SHACL/RDFS и diagnostics приемлемы, использовать mature engine. Custom domain planning всё равно останется отдельным solver layer.

### 16. Где хранить raw sources?

Для маленького showcase — в репозитории. Для больших/лицензионных данных — manifests + immutable hashes + fetch adapter. Proof должен ссылаться на конкретную content identity.

## Agent workflow

### 17. Кто имеет право принимать assertion?

Режимы могут быть разными:

- deterministic importer из authoritative structured source — auto-accept;
- LLM extraction — propose + review;
- human direct edit — accept после validation;
- derived fact — generated, никогда не редактируется.

### 18. Как агент меняет schema?

Рекомендация: schema patches всегда требуют ADR, competency test и human approval. Instance patches могут иметь более лёгкий policy.

### 19. Нужен ли multi-agent runtime?

Не для MVP. Независимые роли в разработке полезны; постоянно работающий swarm не создаёт гарантии. Главные разделения — generator/checker и implementation/oracle.

## Эксперимент

### 20. Какой результат заставит остановиться?

Нужно выбрать до реализации. Предложение:

- если после E1 structured KBT не превосходит YAML-reader agent на multi-hop/update задачах;
- либо proof не снижает ошибки/время human verification;
- либо maintenance cost превышает пользу;
- проект сужается до validator/compiler или закрывает общую гипотезу.

### 21. Что публиковать при отрицательном результате?

Fixtures, benchmark, baselines, failure taxonomy и limitations всё равно имеют исследовательскую ценность. Это убирает стимул «дотянуть» вывод до успеха.

## Рекомендуемый порядок решений

1. Обещание и первый пользователь.
2. Showcase и competency questions.
3. Assertion/attribute/perspective semantics.
4. Answer/proof contract.
5. Runtime choice и interoperability.
6. Agent change policies.
7. Success/falsification thresholds.

После этого реализация становится существенно менее неоднозначной.
