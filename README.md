# Schema-based LLM Wiki knowledge base for an LLM agent

Русская версия: [README.ru.md](README.ru.md) · 简体中文: [README.zh-CN.md](README.zh-CN.md)

Knowledge bases for an LLM agent, kept in git. The approach follows the spirit of the LLM Wiki pattern with one difference: every page is a typed YAML item — an entity or a relation — that obeys a schema and a shared base ontology. Concepts are defined through their essential attributes, so an agent can add knowledge under explicit rules and a program can check it for contradictions.

**Keywords:** LLM wiki, knowledge base, ontology, meta-ontology, knowledge graph, knowledge representation, schema, LLM agent, agent memory, essential attribute, taxonomy, self-consistency, RAG alternative

## What it is

Knowledge bases ("wikis") stored as plain YAML files in git, written so that LLM coding agents can read and maintain them.

The project follows the spirit of the [LLM Wiki pattern](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f): an agent builds a wiki from the sources once and keeps it current, so a new question does not send it back to the raw documents. Here the pages are typed, and there are two kinds of item:

- an **entity** — a concept with a definition and attributes;
- a **relation** between entities, one per file: `subclassOf`, `partOf`, `instanceOf`, `disjointWith` and others.

Every item follows a schema. All wikis share a small base ontology, `wikis/meta_ontology`, with the common vocabulary: entity, essential and accidental attribute, class and instance, law, hypothesis, observation, cause and effect. Each wiki also states its *perspective of consideration* — the purpose, scope and viewpoint it describes the subject from. A system administrator and a physicist describe the same thing differently, and the wiki says which of them is speaking.

## The problem

An LLM answers a domain question from whatever text it retrieves and works the answer out again each time. Nothing accumulates, a term means one thing in one answer and another in the next, and two pages can contradict each other unnoticed, because prose cannot be checked by a program.

The llm-wiki-kbt approach breaks textual information down into consistent entities and relations exactly as the wiki's user sees it (the user's perspective of consideration is specified in advance). The consistency of the knowledge system is checked algorithmically. Such a knowledge system opens up the possibility of obtaining new knowledge — deductively (algorithmically exactly, when a deductive inference engine is connected) — and of discovering new knowledge — inductively.
This approach is especially important in domains where the cost of error is very high and every decision made requires a rigorous proof.

The working goal is to describe every entity through its **essential attributes** — the properties that make it what it is. Once a domain is described this way, an entity is identified by the values of those attributes, and logical questions about the domain — is X a kind of Y, can something be both X and Y, what follows if Z holds — can be answered by an algorithm. The LLM reads sources and proposes entries; it stops being the only judge of whether they are right.

Also note:
- following the LLM wiki pattern, llm-wiki-kbt offers a ready ingest pipeline for automatically creating entities from unstructured data sources (taking into account users' perspectives of consideration and the ready-made top-level class entities)
- llm-wiki-kbt offers ready universal top-level entities for representing and developing knowledge:
  * for further refining and developing a domain of knowledge (resting on the top-level class entities), both the knowledge model and the "content" of knowledge
  * as an example for the LLM for further refining domain entities
- two "levels" of rigour of deductive inference are assumed:
  1. inference through LLM query processing (accuracy/rigour not guaranteed)
  2. inference through a deductive inference language (accuracy/rigour guaranteed)
- llm-wiki-kbt offers a basic visualization for presenting the entity graph.

The target domain for llm-wiki-kbt is decision making with a high cost of error (and accordingly the requirement of a logically exact justification of every inference).

## Success criteria

1. **Exact definitions.** Every entity has its essential attributes filled in, and no two entities share the same values.
2. **Self-consistency.** A wiki does not break its own rules: relations point to existing entities, disjoint classes share no subclasses or instances, `subclassOf` has no cycles, required attributes are present. A program checks this on every change.
3. **Agents extend it unaided.** Given only `AGENTS.md` and the schemas, a coding agent adds an entity or a new wiki that passes the same checks without manual repair.
4. **Traceable, repeatable answers.** An answer names the entity and relation files it rests on, and another model reading the same files reaches the same answer.
5. **Open concerns get settled.** Each concern recorded in `wikis/meta_ontology_self_consistency` either escalates into a problem that gets fixed or is marked as not a problem.

## Possible uses

- **Domain memory for a coding agent** — a wiki about a product or an infrastructure stack (Kubernetes, PostgreSQL, OpenSearch) that the agent reads before acting and updates afterwards.
- **A shared glossary** for a team and its agents: one definition per term, the viewpoint stated, a graph a newcomer can browse.
- **Checking generated text** — the claims in a model's answer are compared with the relations in a wiki, and the contradicting ones are flagged.
- **Research notes with structure** — hypotheses, observations and laws, with a record of which observation supports which claim.
- **A test bed for LLM reasoning** — relation items can carry `is_correct` and `reasoning` fields, so they work as labelled statements for measuring how well a model classifies and infers.

## What is in the repository

| Path | Content |
|---|---|
| `AGENTS.md` | the rules for agents: layout, naming, schema rules — start here |
| `wikis/meta_ontology/` | the shared base ontology: schemas, entities, relations, examples |
| `wikis/meta_ontology_self_consistency/` | worked examples, their discussions and the concerns they raised |
| `wikis/meta_ontology_russian_translation/` | Russian names for the base ontology entities |
| `etc/wiki-template/` | a starting point for a new wiki |

Domain wikis (Kubernetes, PostgreSQL, OpenSearch, LLM prompt patterns and others) live on the `knowledge` branch.

An interactive graph of the base ontology is in `wikis/meta_ontology/generated_docs/overview-viz/index.html`. To rebuild it (on Windows set `PYTHONUTF8=1` first):

```bash
pip install pyyaml
python wikis/meta_ontology/generated_docs/overview-viz/generate_graph.py
```

## Differences between the LLM Wiki pattern (Karpathy) and llm-wiki-kbt

TODO

## Status

Early stage: the base ontology is at version 0.4.0 and still changes. The rules are enforced by review for now; an automated validator is not yet part of the repository.

## License

[PolyForm Noncommercial 1.0.0](LICENSE). Free for noncommercial and personal use; commercial use requires a separate license — see [COMMERCIAL.md](COMMERCIAL.md).
