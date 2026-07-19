# 5. Близкие продукты и проекты

## Главный вывод сравнения

Отдельные части идеи уже хорошо представлены на рынке:

- схемы и reasoning — Semantic Web tooling;
- enterprise ontology — Palantir, Stardog, TopBraid, PoolParty;
- graph retrieval — Microsoft GraphRAG, Neo4j, FalkorDB;
- temporal agent memory — Graphiti/Zep;
- LLM-maintained files-first wiki — быстро растущее семейство LLM Wiki проектов.

Свободное пространство остаётся в их пересечении: **малый Git-native knowledge compiler для coding agents с машинно проверяемым контрактом ответа**.

## 5.1. Самая близкая идея: LLM Wiki

### Andrej Karpathy, LLM Wiki pattern

В оригинальном [LLM Wiki](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f) описаны три слоя:

1. immutable raw sources;
2. LLM-maintained persistent Markdown wiki;
3. schema/instructions для агента.

Ключевые операции — ingest, query и lint; wiki является накапливающимся артефактом в Git, а не временным retrieval result.

Сходство с `llm-wiki-kbt` очень высокое в files-first и agent-maintained части. Отличие и потенциальное преимущество текущего проекта — явные entity/relation schemas. Но это преимущество появится только после executable validation и proof semantics.

### Реализации и ответвления

| Проект | Фокус | Что изучить/позаимствовать |
|---|---|---|
| [kenhuangus/llm-wiki](https://github.com/kenhuangus/llm-wiki) | local-first ingest, normalization, extraction, integration, query | pipeline и self-maintenance workflow |
| [SamurAIGPT/llm-wiki-agent](https://github.com/SamurAIGPT/llm-wiki-agent) | агент для ведения wiki | UX операций агента |
| [nashsu/llm_wiki](https://github.com/nashsu/llm_wiki) | воспроизводимая реализация идеи | conventions и структура файлов |
| [llm-wiki-compiler](https://github.com/atomicstrata/llm-wiki-compiler) | hash-based incremental build, claims, lint/eval | compiler framing, source line ranges, incremental rebuild |
| [llm-wiki-plugin](https://github.com/praneybehl/llm-wiki-plugin) | Markdown canonical + compiled JSONL/SQLite/GraphML | разделение source и generated graph |
| [SwarmVault](https://www.swarmvault.ai/) | local-first, source manifests/hashes, graph, provenance, MCP | source manifests и agent tools |
| [LLM Wiki](https://llm-wiki.net/) | packaged wiki product | onboarding и пользовательский UX |

Это быстро меняющиеся проекты; зрелость и claims следует проверять кодом и собственными тестами, а не списком features.

### Новые исследовательские работы, появившиеся вокруг паттерна

- [Retrieval as Reasoning: Self-Evolving Agent-Native Retrieval via LLM-Wiki](https://arxiv.org/abs/2605.25480) рассматривает wiki как развивающуюся retrieval-структуру агента.
- [WikiKV](https://arxiv.org/abs/2606.14275) исследует schema-evolving, path-indexed storage для иерархической навигации.
- [Living Wiki](https://openreview.net/pdf?id=e64EcfHp8L) развивает schema-driven wiki как persistent agent memory.

Поскольку эти работы опубликованы совсем недавно, их результаты стоит считать направлениями для воспроизведения, а не установленной практикой.

## 5.2. Semantic wiki и collaborative knowledge bases

### Semantic MediaWiki

[Semantic MediaWiki](https://www.semantic-mediawiki.org/wiki/Help%3ASemantic_search) добавляет типизированные properties и semantic queries к обычной wiki. Он показывает ценность сочетания human-readable pages и machine-readable facts, но имеет иной authoring/runtime стек и не ориентирован на proof-carrying агентные операции.

### Wikidata

[Wikidata](https://www.wikidata.org/wiki/Help:Data_model) — самый важный практический пример statement-centric модели: item/property, qualifiers, references, ranks и constraints. Его нужно изучать не как конкурентный UI, а как многолетний опыт работы с конфликтными, неполными и источниковыми знаниями.

### Protégé и WebProtégé

[Protégé](https://protege.stanford.edu/software.php) — зрелый ontology editor с OWL, reasoners и collaborative WebProtégé. Он сильнее текущего проекта как ontology engineering environment. `llm-wiki-kbt` может выиграть не богатством редактора, а бесшовным Git/agent workflow и узким operational contract.

## 5.3. Knowledge graph и ontology platforms

| Продукт | Сильная сторона | Отношение к проекту |
|---|---|---|
| [Stardog Voicebox](https://docs.stardog.com/voicebox/) | NL→SPARQL, rules, constraints, agents/MCP | близкий enterprise benchmark для natural-language access к ontology |
| [Ontotext GraphDB](https://www.ontotext.com/products/graphdb/) | RDF store, reasoning, semantic search | reference по зрелому KG runtime |
| [TopBraid EDG](https://www.topquadrant.com/doc/8.5/introduction/index.html) | data governance, ontology/metadata management | reference по workflow, governance и quality |
| [PoolParty](https://www.poolparty.biz/) | taxonomy/semantic layer, enterprise integration | reference по controlled vocabularies и enrichment |
| [Palantir Foundry Ontology](https://www.palantir.com/explore/platforms/foundry/ontology/) | объекты, связи, действия и процессы поверх enterprise data | показывает переход от описательной ontology к operational layer |

Особенно важен Palantir: ценность появляется, когда ontology связывает знания с разрешёнными actions и workflows. Для open-source проекта аналогом может стать не enterprise action layer, а небольшой набор typed agent operations с pre/postconditions.

## 5.4. GraphRAG-продукты и фреймворки

### Microsoft GraphRAG

[Microsoft GraphRAG](https://microsoft.github.io/graphrag/) строит граф из текста и community summaries. Он решает global sensemaking по неструктурированному корпусу. Это обязательный baseline, но его generated graph не следует считать автоматически истинной ontology.

### Neo4j GraphRAG

[Neo4j GraphRAG for Python](https://neo4j.com/docs/neo4j-graphrag-python/current/user_guide_rag.html) соединяет vector/graph retrieval и генерацию. Сильная сторона — mature graph database ecosystem; слабое место относительно целевой идеи — retrieval fidelity не равна логической гарантии.

### AWS Bedrock + Neptune

[Amazon Bedrock Knowledge Bases GraphRAG](https://docs.aws.amazon.com/bedrock/latest/userguide/knowledge-base-build-graphs.html) интегрирует managed ingestion/retrieval с Neptune Analytics. Это reference для production scalability и managed UX, но не локальный Git-native artifact.

### FalkorDB

[FalkorDB GraphRAG](https://graphrag.falkordb.com/) предлагает knowledge graph-backed retrieval и SDK. Полезен как быстрый graph runtime baseline.

## 5.5. Agent memory и temporal knowledge graphs

### Graphiti / Zep

[Graphiti](https://github.com/getzep/graphiti) моделирует эпизоды, entities/relations, temporal validity и incremental updates. Его [paper](https://arxiv.org/abs/2501.13956) и реализация особенно близки к потребности в меняющихся знаниях.

Что изучить:

- episode provenance;
- valid/invalid intervals;
- invalidation без полной пересборки;
- hybrid retrieval;
- различие между observed episode и synthesized relation.

### Cognee

[Cognee](https://docs.cognee.ai/getting-started/introduction) строит memory/knowledge pipelines с графовой структурой. Это полезный baseline для ingestion и agent memory UX.

### Mem0 Graph Memory

[Mem0 Graph Memory](https://docs.mem0.ai/open-source/features/graph-memory) добавляет relations к агентной памяти; соответствующая [работа](https://arxiv.org/abs/2504.19413) исследует production-oriented memory layer. Основное отличие целевого проекта должно быть в formal verification, а не просто в наличии graph memory.

## 5.6. Общие knowledge graphs

[Google Knowledge Graph](https://search.googleblog.com/2012/05/introducing-knowledge-graph-things-not.html), [DBpedia](https://www.dbpedia.org/community/publications/) и [ConceptNet](https://ojs.aaai.org/index.php/AAAI/article/view/11164) важны как исторические примеры перехода от строк к entities/relations. Они показывают масштаб и полезность графа, но не являются прямыми аналогами agent-maintained domain wiki.

## Сравнительная матрица

Обозначения: `●` — центральная возможность; `◐` — частично/через расширение; `○` — не основной фокус.

| Семейство | Human-readable files | Formal schema | Reasoning | Provenance/time | Agent-native editing | Proof contract |
|---|---:|---:|---:|---:|---:|---:|
| Karpathy-style LLM Wiki | ● | ◐ | ○ | ◐ | ● | ○ |
| RDF/OWL/SHACL stack | ◐ | ● | ● | ◐ | ○ | ◐ |
| Protégé/WebProtégé | ◐ | ● | ● | ◐ | ○ | ◐ |
| GraphRAG systems | ○ | ◐ | ◐ | ○ | ◐ | ○ |
| Graphiti/Zep | ○ | ◐ | ◐ | ● | ● | ○ |
| Palantir/Stardog | ○ | ● | ● | ● | ◐ | ◐ |
| Текущий `llm-wiki-kbt` | ● | ◐ | ○ | ○ | ◐ | ○ |
| Целевой `llm-wiki-kbt` | ● | ● | ● | ● | ● | ● |

## Где возможна настоящая новизна

Не в словах «entities и relations» — это давно освоено. Не в «wiki пишет агент» — этот паттерн уже быстро распространяется. Потенциально новая и полезная комбинация:

1. source of truth остаётся небольшим читаемым Git-репозиторием;
2. schema компилируется в детерминированный typed graph;
3. LLM предлагает изменения и планы, но не присваивает себе истинность;
4. query/plan возвращает proof object;
5. answer status запрещает смешивать знание, незнание, конфликт и гипотезу;
6. вся система поставляется с falsifiable benchmark, а не только demo.

Если proof layer не будет реализован, отличие от существующих LLM Wiki/compiler/GraphRAG проектов станет слишком слабым.
