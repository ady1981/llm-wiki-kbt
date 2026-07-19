# 4. Научный ландшафт

## Как читать эту карту

У проекта нет одного прямого научного предка. Он находится на пересечении нескольких линий. Из каждой стоит взять отдельный механизм, а не пытаться выбрать одну «главную» школу.

| Линия | Что она даёт проекту |
|---|---|
| Foundational ontology | дисциплину категорий и identity |
| Semantic Web | стандартную модель графа, запросы и interoperability |
| Ontology engineering | competency questions, patterns и quality gates |
| KGQA / GraphRAG | способы находить нужный подграф и отвечать по нему |
| Neuro-symbolic reasoning | разделение LLM и проверяющего solver |
| Truth maintenance / provenance | корректные изменения, конфликты и объяснения |
| Agent benchmarks | методику измерения конечного состояния и стабильности |

## 4.1. Foundational ontology

### BFO, DOLCE, UFO

[Basic Formal Ontology](https://www.iso.org/standard/74572.html), [DOLCE](https://arxiv.org/abs/2308.01597) и [UFO](https://www.inf.ufes.br/~gguizzardi/Applied_Ontology__UFO__Unified_Foundational_Ontology.pdf) — не готовые runtime для агента. Их ценность в другом: они показывают, насколько быстро интуитивные слова вроде «сущность», «качество», «роль», «событие», «часть» и «зависимость» расходятся на разные формальные категории.

Что взять:

- строго отделить object, quality/attribute, event/process, role и relation;
- определить identity criteria для разных классов;
- не считать любое `partOf` одним и тем же отношением;
- проверить, что «perspective» не используется как универсальное объяснение несовместимых классификаций.

Что не брать на первом этапе:

- полную метафизическую систему;
- десятки категорий без связи с competency questions;
- спор об «истинной» онтологии вместо работающего benchmark.

### OntoClean

[OntoClean](https://www.loa.istc.cnr.it/old/Papers/CACM2002.pdf) проверяет таксономии через мета-свойства: identity, rigidity, unity и dependence. Для `subclassOf` это особенно полезно: многие удобные иерархии на деле смешивают тип, роль, фазу и набор.

Практическое применение: отдельный lint-профиль для taxonomy, который не позволяет, например, постоянному типу наследоваться от временной роли без явного обоснования.

## 4.2. Semantic Web: не изобретать уже решённое

### RDF, RDFS, OWL, SPARQL

[RDF 1.2](https://www.w3.org/TR/rdf12-concepts/) даёт формальную graph/data model; [RDFS](https://www.w3.org/TR/rdf12-schema/) — базовые типы и наследование; [OWL 2](https://www.w3.org/TR/owl2-overview/) — более выразительные классы и ограничения; [SPARQL](https://www.w3.org/TR/sparql12-query/) — запросы.

Проекту не обязательно хранить source в Turtle или JSON-LD. Но любое собственное решение для identity, triples, inverse/transitive properties, classes и query semantics стоит сравнивать с этими стандартами. Иначе высок риск воспроизвести старые ошибки несовместимым способом.

### SHACL

[SHACL](https://www.w3.org/TR/shacl/) наиболее близок к текущей потребности: shapes описывают обязательные поля, типы, cardinality и сложные constraints, а validator выдаёт формальный report.

Рекомендуемый эксперимент:

1. выразить текущие schemas в собственном validator;
2. выразить тот же профиль в SHACL;
3. прогнать общий corpus valid/invalid fixtures;
4. сравнить semantics, diagnostics и стоимость поддержки.

### PROV-O и Wikidata statement model

[PROV-O](https://www.w3.org/TR/prov-o/) задаёт основу provenance: entity, activity, agent и связи происхождения. [Wikidata data model](https://www.wikidata.org/wiki/Help:Data_model) показывает практическую statement-модель с qualifiers, references и ranks.

Что взять:

- источник относится к утверждению, а не только к странице/сущности;
- утверждение может иметь qualifiers и temporal scope;
- conflicting statements могут сосуществовать;
- предпочтение одного источника выражается rank/policy, а не перезаписью истории.

### Готовые reference implementations

[Apache Jena](https://jena.apache.org/documentation/inference/index.html) и [Eclipse RDF4J](https://rdf4j.org/) предоставляют parsing, SPARQL, inference и SHACL. Они полезны как независимые oracles и interoperability targets. [Ontop](https://ontop-vkg.org/guide/) показывает вариант virtual knowledge graph поверх существующей SQL-базы — напоминание, что не все знания нужно физически копировать в wiki.

## 4.3. Ontology engineering

### Competency questions

Онтология должна строиться от вопросов, на которые обязана отвечать. Иначе она склонна расти по принципу «это тоже важное понятие».

Полезные работы:

- Grüninger & Fox, *The Role of Competency Questions in Enterprise Engineering* — исходная методологическая идея;
- [Competency Questions and SPARQL-OWL queries dataset](https://doi.org/10.1016/j.dib.2019.105098) — связь естественных вопросов с формальными запросами;
- [Competency Question Types and Templates](https://arxiv.org/abs/2412.13688) — типизация вопросов;
- [RETROFIT-CQs](https://arxiv.org/abs/2311.05662) — восстановление вопросов для существующей ontology;
- [Test-Driven Development of Ontologies](https://2014.eswc-conferences.org/sites/default/files/papers/paper_145.pdf) — превращение вопросов в regression tests.

Для проекта это означает: новый тип сущности или relation добавляется только вместе с хотя бы одним competency test.

### Ontology Design Patterns

[Ontology Design Patterns](https://doi.org/10.1007/11574620_21) предлагают переиспользуемые маленькие решения вместо одной гигантской модели. Это хорошо сочетается с wiki contexts: temporal validity, participation, n-ary relation, provenance и collection можно оформить как отдельные versioned patterns.

### Quality frameworks

[OntoQA](https://scholarcommons.sc.edu/aii_fac_pub/294/), [OQuaRE](https://research.manchester.ac.uk/en/publications/oquare-a-square-based-approach-for-evaluating-the-quality-of-onto/), [FOCA](https://arxiv.org/abs/1612.03353) и quality-control практика [ROBOT](https://robot.obolibrary.org/report.html) показывают, что качество ontology многомерно: consistency, completeness относительно задач, clarity, maintainability и graph metrics нельзя заменить одним процентом валидных YAML.

Полезный минимум:

- syntactic conformance;
- logical consistency;
- competency-question coverage;
- undefined/dead terms;
- cycles и unintended equivalences;
- documentation coverage;
- provenance coverage;
- change impact.

## 4.4. Knowledge graph question answering

### KQA Pro и GrailQA

[KQA Pro](https://arxiv.org/abs/2007.03875) полезен наличием явных программ и задач на multi-hop, comparison, set operations и qualifier reasoning. [GrailQA](https://arxiv.org/abs/2011.07743) проверяет compositional generalization на невиданные конструкции.

Они не заменяют собственный benchmark, но дают шаблоны сложности:

- один факт;
- цепочка отношений;
- пересечение условий;
- сравнение и aggregation;
- отрицание/отсутствие при заданном world policy;
- generalization на новую комбинацию известных operators.

### RoG, Think-on-Graph, StructGPT, KG-GPT

[RoG](https://proceedings.iclr.cc/paper_files/paper/2024/hash/3e2aeb66481dd63a32421bf032b70384-Abstract-Conference.html) соединяет планирование, retrieval и reasoning по путям knowledge graph. [Think-on-Graph](https://proceedings.iclr.cc/paper_files/paper/2024/hash/10a6bdcabbd5a3d36b760daa295f63c1-Abstract-Conference.html) итеративно исследует граф; [Think-on-Graph 2.0](https://proceedings.iclr.cc/paper_files/paper/2025/hash/830b1abc6d2da85f23d41169fa44d185-Abstract-Conference.html) расширяет подход на гибридные данные. [StructGPT](https://aclanthology.org/2023.emnlp-main.574/) и [KG-GPT](https://aclanthology.org/2023.findings-emnlp.631/) исследуют интерфейс LLM со структурированными данными.

Урок: граф не нужно целиком помещать в prompt. Агенту нужен typed tool interface для поиска соседей, путей и подграфов. Но найденный путь ещё не равен формальному доказательству — последнюю проверку должен делать checker.

## 4.5. GraphRAG и графовая retrieval-память

### GraphRAG

[Microsoft GraphRAG](https://arxiv.org/abs/2404.16130) строит entity graph и summaries сообществ для вопросов о корпусе в целом. Это сильный baseline для обзорных вопросов, но не формальная система истинности. Его официальная [документация](https://microsoft.github.io/graphrag/) прямо полезна для воспроизводимой сборки pipeline.

### HippoRAG и LightRAG

[HippoRAG](https://arxiv.org/abs/2405.14831) использует knowledge graph и Personalized PageRank для multi-hop retrieval. [LightRAG](https://arxiv.org/abs/2410.05779) сочетает локальную и глобальную retrieval по графу.

Урок: формальная KB не отменяет retrieval. На больших графах сначала нужно найти маленький релевантный подграф, а затем проверить вывод. Следовательно, retrieval recall и logical correctness — две отдельные метрики.

## 4.6. Neuro-symbolic reasoning

### Logic-LM и LINC

[Logic-LM](https://aclanthology.org/2023.findings-emnlp.248/) и [LINC](https://aclanthology.org/2023.emnlp-main.313/) используют LLM для перевода языка в символическую постановку, а внешний solver — для вывода. Это ближайшая архитектурная аналогия предлагаемому подходу.

Главный урок не в конкретных цифрах статей, а в декомпозиции ошибок:

1. translation error — LLM неверно формализовала запрос или факт;
2. reasoning error — solver/rule profile неверен;
3. explanation error — prose не соответствует proof.

Их нужно измерять отдельно.

### PAL и ReAct

[PAL](https://mlanthology.org/icml/2023/gao2023icml-pal/) передаёт вычисление программе, а [ReAct](https://react-lm.github.io/) чередует рассуждение и действия. Для проекта полезна комбинация: агент планирует вызовы инструментов, но любые действия записи проходят deterministic validation.

## 4.7. Изменения, зависимости и происхождение

### Truth Maintenance Systems

[Doyle TMS](https://www.sciencedirect.com/science/article/abs/pii/0004370279900080) и [de Kleer ATMS](https://www.dekleer.org/Publications/An%20Assumption-Based%20TMS.pdf) исследуют, как поддерживать убеждения и объяснения при изменении предпосылок.

Это критично для wiki: если source обновился или assertion отозван, все зависящие `VERIFIED` facts должны быть инвалидированы или пересчитаны.

### Incremental view maintenance

[DRed](https://doi.org/10.1145/170036.170066) и более современный [DBSP](https://arxiv.org/abs/2203.16684) дают идеи инкрементального пересчёта. В MVP можно пересобирать маленькую KB целиком; но dependency graph proofs следует заложить сразу, чтобы later incremental build не требовал смены модели.

### Provenance semirings

[Provenance Semirings](https://www.cs.ucdavis.edu/~green/papers/pods07.pdf) формализуют, от каких входных данных зависит результат запроса. Для первой версии не нужен весь аппарат, но два свойства обязательны:

- любой derived fact перечисляет premises;
- удаление premise обнаруживает и инвалидирует зависимый результат.

## 4.8. LLM-assisted ontology engineering

[LLMs4OL](https://arxiv.org/abs/2307.16648), [NeOn-GPT](https://zenodo.org/records/11221931), [Accelerating Knowledge Graph and Ontology Engineering with LLMs](https://arxiv.org/abs/2411.09601) и [Benchmarking LLM-based Ontology Conceptualization](https://ceur-ws.org/Vol-3953/365.pdf) исследуют term typing, taxonomy discovery, relation extraction и генерацию ontology.

Вывод для этого проекта: LLM хороша как автор **candidate patch**, но качество нельзя оценивать только сходством с одной gold ontology. Нужны:

- schema validity;
- competency-question performance;
- экспертная accept/reject оценка;
- стабильность при повторных runs;
- отсутствие разрушения существующих invariants.

## 4.9. Оценка RAG и агентов

[RAGAS](https://aclanthology.org/2024.eacl-demo.16/), [ARES](https://aclanthology.org/2024.naacl-long.20/) и [FActScore](https://aclanthology.org/2023.emnlp-main.741/) полезны для faithfulness и factuality, но LLM-as-judge не должен быть oracle для формально проверяемой задачи.

[tau-bench](https://arxiv.org/abs/2406.12045) особенно важен двумя идеями:

- проверять конечное состояние среды, а не красоту trajectory;
- измерять `pass^k`: способен ли агент успешно выполнить задачу несколько раз подряд.

[SWE-bench](https://proceedings.iclr.cc/paper_files/paper/2024/hash/edac78c3e300629acfe6cbe9ca88fb84-Abstract-Conference.html), [SWE-agent](https://proceedings.neurips.cc/paper_files/paper/2024/hash/5a7c947568c1b1328ccc5230172e1e7c-Abstract-Conference.html) и [OpenHands](https://proceedings.iclr.cc/paper_files/paper/2025/hash/a4b6ad6b48850c0c331d1259fc66a69c-Abstract-Conference.html) показывают пользу задач, где результат проверяется существующими тестами.

Наконец, [METR](https://metr.org/blog/2026-02-24-uplift-update/) напоминает: агентно-ориентированная разработка не гарантирует ускорения. Время, стоимость, количество human interventions и defects нужно измерять, а не предполагать.

## Синтез: что собрать в одну систему

```text
Competency questions       → границы продукта и тесты
YAML/Git                   → удобный authoring и история
RDF/SHACL/OWL references   → проверенная формальная семантика
LLM ontology engineering   → candidate extraction/patches
Graph retrieval            → поиск релевантного подграфа
Neuro-symbolic pattern     → solver проверяет LLM-план
TMS/provenance             → изменения и proof dependencies
tau-bench/SWE-bench style  → deterministic end-state evaluation
```

Это не набор модных слов, а разделение ответственности. Если какой-либо слой не нужен выбранному showcase, его следует отложить.
