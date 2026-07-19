# 10. Что изучать дальше

## Как пользоваться списком

Это не библиография «для общего развития». Порядок соответствует решениям, которые предстоит принять. После каждого блока должен появиться конкретный артефакт в проекте.

## Уровень A — прочитать до проектирования `v0.2`

### 1. RDF 1.2 Concepts

[W3C RDF 1.2 Concepts and Abstract Syntax](https://www.w3.org/TR/rdf12-concepts/)

Зачем: зафиксировать graph, identity, literals, datasets и named graphs; перестать неявно изобретать triple semantics.

Артефакт: таблица соответствия `llm-wiki-kbt item/assertion ↔ RDF term/triple/dataset`.

### 2. SHACL

[W3C Shapes Constraint Language](https://www.w3.org/TR/shacl/)

Зачем: понять стандартную модель shapes, validation results, cardinality и custom constraints.

Артефакт: десять текущих schema rules, выраженных и в KBT, и в SHACL.

### 3. OWL 2 Overview

[W3C OWL 2 Web Ontology Language Overview](https://www.w3.org/TR/owl2-overview/)

Зачем: различить class axioms, property characteristics, open-world reasoning и ограничения выразительности.

Артефакт: список поддерживаемого KBT rule profile и сознательно неподдерживаемых OWL features.

### 4. Wikidata data model

[Wikidata Help: Data model](https://www.wikidata.org/wiki/Help:Data_model)

Зачем: qualifiers, references, ranks и statements как first-class objects.

Артефакт: assertion/provenance schema `v0.2`.

### 5. Competency questions и ontology TDD

- [Competency Questions dataset](https://doi.org/10.1016/j.dib.2019.105098)
- [Competency Question Types and Templates](https://arxiv.org/abs/2412.13688)
- [Test-Driven Development of Ontologies](https://2014.eswc-conferences.org/sites/default/files/papers/paper_145.pdf)

Зачем: строить ontology от операций и tests.

Артефакт: 50 curriculum competency questions, из них минимум 20 executable.

### 6. Logic-LM и LINC

- [Logic-LM](https://aclanthology.org/2023.findings-emnlp.248/)
- [LINC](https://aclanthology.org/2023.emnlp-main.313/)

Зачем: понять границу между LLM translation и symbolic reasoning, а также repair/error modes.

Артефакт: error taxonomy `translation / retrieval / reasoning / explanation`.

### 7. tau-bench

[tau-bench](https://arxiv.org/abs/2406.12045)

Зачем: end-state oracle, policy adherence и `pass^k`.

Артефакт: benchmark protocol и повторные runs.

## Уровень B — во время реализации proof/update слоя

### 8. PROV-O

[W3C PROV-O](https://www.w3.org/TR/prov-o/)

Артефакт: mapping source/activity/agent и обязательные provenance fields.

### 9. Truth Maintenance Systems

- [Doyle, A Truth Maintenance System](https://www.sciencedirect.com/science/article/abs/pii/0004370279900080)
- [de Kleer, An Assumption-Based TMS](https://www.dekleer.org/Publications/An%20Assumption-Based%20TMS.pdf)

Артефакт: dependency/invalidation design и conflict set semantics.

### 10. Provenance semirings

[Provenance Semirings](https://www.cs.ucdavis.edu/~green/papers/pods07.pdf)

Артефакт: минимальная proof algebra для conjunction/alternative derivations.

### 11. DRed и DBSP

- [DRed](https://doi.org/10.1145/170036.170066)
- [DBSP](https://arxiv.org/abs/2203.16684)

Артефакт: решение, достаточно ли full rebuild в MVP и какой dependency metadata нужен для будущей инкрементальности.

### 12. OBO Foundry и ROBOT

- [OBO Foundry principles](https://obofoundry.org/principles/fp-000-summary.html)
- [ROBOT report](https://robot.obolibrary.org/report.html)

Артефакт: repository quality policy: IDs, versions, definitions, scope, ownership, deprecation и QC gates.

## Уровень C — для выбора retrieval/query архитектуры

### 13. KQA Pro и GrailQA

- [KQA Pro](https://arxiv.org/abs/2007.03875)
- [GrailQA](https://arxiv.org/abs/2011.07743)

Артефакт: taxonomy benchmark tasks и compositional split.

### 14. RoG и Think-on-Graph

- [RoG](https://proceedings.iclr.cc/paper_files/paper/2024/hash/3e2aeb66481dd63a32421bf032b70384-Abstract-Conference.html)
- [Think-on-Graph](https://proceedings.iclr.cc/paper_files/paper/2024/hash/10a6bdcabbd5a3d36b760daa295f63c1-Abstract-Conference.html)
- [Think-on-Graph 2.0](https://proceedings.iclr.cc/paper_files/paper/2025/hash/830b1abc6d2da85f23d41169fa44d185-Abstract-Conference.html)

Артефакт: typed graph traversal tools и лимиты agent exploration.

### 15. GraphRAG, HippoRAG, LightRAG

- [GraphRAG](https://arxiv.org/abs/2404.16130)
- [HippoRAG](https://arxiv.org/abs/2405.14831)
- [LightRAG](https://arxiv.org/abs/2410.05779)

Артефакт: baseline choice и отдельные retrieval metrics.

## Уровень D — для ontology depth, если её потребует domain

### 16. OntoClean

[Welty & Guarino, Supporting Ontological Analysis of Taxonomic Relationships](https://www.loa.istc.cnr.it/old/Papers/CACM2002.pdf)

Артефакт: taxonomy lint rules и review checklist.

### 17. BFO, DOLCE, UFO

- [BFO ISO/IEC 21838-2](https://www.iso.org/standard/74572.html)
- [DOLCE: A Descriptive Ontology for Linguistic and Cognitive Engineering](https://arxiv.org/abs/2308.01597)
- [UFO overview](https://www.inf.ufes.br/~gguizzardi/Applied_Ontology__UFO__Unified_Foundational_Ontology.pdf)

Артефакт: ADR о том, какие foundational distinctions действительно нужны двум use cases.

### 18. Ontology Design Patterns

[Gangemi, Ontology Design Patterns for Semantic Web Content](https://doi.org/10.1007/11574620_21)

Артефакт: versioned patterns для temporal assertion, provenance, n-ary relation и plans.

## Уровень E — LLM-maintained wiki и agent memory

### 19. Исходный LLM Wiki pattern

[Karpathy, LLM Wiki](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f)

Артефакт: явное сравнение raw/wiki/schema layers с архитектурой KBT.

### 20. Agent-native wiki работы 2026 года

- [Retrieval as Reasoning via LLM-Wiki](https://arxiv.org/abs/2605.25480)
- [WikiKV](https://arxiv.org/abs/2606.14275)
- [Living Wiki](https://openreview.net/pdf?id=e64EcfHp8L)

Артефакт: replication notes; claims не принимать без собственного воспроизведения.

### 21. Graphiti

- [Graphiti repository](https://github.com/getzep/graphiti)
- [Graphiti paper](https://arxiv.org/abs/2501.13956)

Артефакт: comparison temporal/provenance model и update benchmark.

## Уровень F — качество LLM-generated ontology

- [LLMs4OL](https://arxiv.org/abs/2307.16648)
- [NeOn-GPT](https://zenodo.org/records/11221931)
- [Accelerating KG and Ontology Engineering with LLMs](https://arxiv.org/abs/2411.09601)
- [Benchmarking LLM-based Ontology Conceptualization](https://ceur-ws.org/Vol-3953/365.pdf)

Артефакт: ingest evaluation rubric и human acceptance protocol.

## Если времени хватает только на семь источников

1. RDF 1.2 Concepts.
2. SHACL.
3. Wikidata data model.
4. Competency Questions + ontology TDD.
5. Logic-LM.
6. tau-bench.
7. Karpathy LLM Wiki.

Этого достаточно, чтобы не ошибиться в основном направлении: модель данных, constraints, provenance, tests, LLM/solver boundary, evaluation и files-first agent workflow.
