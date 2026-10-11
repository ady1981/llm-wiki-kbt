# Schema-based wiki knowledge bases

## 1. Core principles (hard rules)

1. all schemas are strict to follow: the item rules — value inheritance and idempotence, the guards, the entity requirements (the parent relation, the necessity justification, the identification by essential attributes, the definition quality, the definition method declaration, the description format), the `sameIdentityAs` synonym/origin convention — are stated by the schema items themselves, so read the schema descriptions in `wikis/meta_ontology/schemas/primary_schema.yaml` before creating any item
2. any relation schema does not create any relation by itself: a relation item file `wikis/{wiki}/relations/{a_class} {relation} {b_class}.yaml` should not be created for `{a_class}` and `{b_class}` classes which are specified in the relation schema item
3. all `{wiki}` items and extra entity and relation schemas should be considered strictly through the `{wiki}` perspective of consideration instance (also specified in the `wiki_config.yaml` file)

## 2. Directory layout

Wiki knowledge bases:
1. `wikis/meta_ontology` - a folder with a schema-based proto-ontology wiki inspired by an ontological method with the three most primary categories: entity (a Being, Ideal or Real), attribute of a Being and relation between Beings. The wiki uses the only items with two primary `kind`s (`entity` and `relation`) and the schema items to specify `entity` and `relation` schemas. An entity's attribute is considered as an attribute inside the entity, and therefore the attributes should be specified in the extra entities schemas as a part of essential or accidental attributes; the attribute containers are declared in `entity_schema`
2. `wikis/{wiki}` - a folder with an extensible ontology-based wiki about `{wiki}` strictly considered under the `meta_ontology` and the `{wiki}` perspective of consideration
3. all existing wikis are in the folders `wikis/*`

A wiki `wikis/{wiki}` folder consists of:
1. `wiki_config.yaml` - a configuration file for this wiki to specify:
   1. path links to the wiki item schemas
   2. filename of perspective of consideration instance entity for this wiki; every wiki typically uses a wiki-local perspective of consideration instance (to be able to specify the perspective parts); a derived wiki may reuse the base wiki's perspective entity without keeping a local copy
2. `entities/*.yaml`: important entity files with its attributes for this wiki under specified perspective of consideration for this wiki. The entity relations are only in the `relations` folder
3. `entities/* perspective of consideration.yaml` - the instance entity of perspective of consideration entity for this wiki; it may be absent when the wiki reuses the base wiki's perspective entity named in `wiki_config.yaml`
   1. a specific instruction for the perspective of consideration (e.g. a canonical instance naming instruction) should not be attached to the perspective of consideration instance directly: it should be specified as a compositional part (`hasCompositionalPart`/`compositionallyPartOf`) of an instance of `methodological approach`, and that instance should be specified as a conceptual part (`hasConceptualPart`/`conceptuallyContainedIn`) of the wiki's perspective of consideration instance
4. `relations/{relation_type}/*.yaml`: a list of `{relation_type}` relations between entities in this Wiki (`relation_type` example: `subclassOf` for the `subclassOf_schema` relation schema)
5. `schemas/*.yaml`: extra relation schemas and entity schemas for this wiki
6. `examples/*.yaml`: a list of typical examples
7. `generated/*`: generated artifacts of this wiki (including synthesis reasoning results), generated tables, overview visualizations
8. `raw/documents/*`: the wiki's raw documents to be ingested - read-only documents the agent never edits, renames or deletes (the layer is curated by the human); a textual document (`.txt`, `.md`) is ingested as is, a document in another format is converted into an equivalent `.md` document in `raw/converted/` and the conversion is ingested while the original stays untouched (see Operations, LLM Wiki pattern commands)
9. `log.md`: the wiki's append-only ingest log (see the `wikis/{wiki}/log.md` format section)

Where to find things:
1. all common item schemas (a schemas list per a file):
   1. `wikis/meta_ontology/schemas/primary_schema.yaml`
   2. `wikis/meta_ontology/schemas/extra_*_schema.yaml`
2. all common ontology entities:
   1. `wikis/meta_ontology/entities/*.yaml`
3. all common ontology entity relations (a relation item per a file):
   1. `wikis/meta_ontology/relations/{relation_type}/*.yaml` (the `{relation_type}` is the name of the relation schema without `_schema` suffix)
4. the `{wiki}` config file: `wikis/{wiki}/wiki_config.yaml`
5. all `{wiki}` entities: `wikis/{wiki}/entities/*.yaml`
6. all `{wiki}` relations (a relation item per a file): `wikis/{wiki}/relations/{relation_type}/*.yaml`
7. all `{wiki}` extra schemas (with attribute specifications):
   1. `wikis/{wiki}/schemas/extra_entities_schema.yaml`
   2. `wikis/{wiki}/schemas/extra_relations_schema.yaml`
8. the `{wiki}` perspective of consideration instance: `wikis/{wiki}/entities/* perspective of consideration.yaml`
9. the `{wiki}` raw documents: `wikis/{wiki}/raw/documents/` (read-only); the converted `.md` equivalents: `wikis/{wiki}/raw/converted/`
10. the `{wiki}` generated artifacts: `wikis/{wiki}/generated/`
11. tooling:
   1. `etc/wiki-ctl.mjs`, `etc/entity-ctl.mjs`, `etc/relation-ctl.mjs` - the control utilities (see Operations)
   2. `etc/probes/` - the verification probes; detailed notes and finding codes in `etc/probes/README.md`
   3. `etc/instructions/*.j2` - the instruction templates rendered by `wiki_ctl` for the opencode agent runs (ingest, perspective update)
   4. `etc/wiki-template/` - the folder template of a new wiki, copied by `create_wiki` (see Operations, LLM Wiki pattern commands)
   5. `lib/wiki-corpus.mjs` - the shared corpus engine
   6. `lib/wiki-web.mjs` - the shared overview graph engine
   7. `etc/json_schemas/reasoning_log_schema.json` - the JSON Schema of the ingest reasoning log
   8. `wikis/meta_ontology_self_consistency/etc/generate_pipeline_relations.py` - the pipeline relations regeneration script

## 3. Schemas and rules

### Class-level relation creation

1. a class-level relation is a universally quantified claim about the instances of its endpoint classes: asserting it without checking its instance reading — the one qualified by the relation schema's `aggregationType` — overgeneralizes (cf. `fallacia fictae universalitatis`) and hides the particular facts
2. authoring guidance, checked by hand: the instance-level reading cannot be computed from the corpus

### Merging same-named entities across wikis

1. a same-named entity in different wikis denotes the same concept (the same `entity` under the same perspective of consideration)
2. a derived wiki may add accidental/annotative attributes that the base wiki does not define (a non-conflicting extension, not a redefinition). `accidentalAttributes.name_translation` in `wikis/meta_ontology_russian_translation` is such an attribute: a `translatedEntity_schema` item re-declares the base entity solely to attach the localized name
3. an entity that is not a same-named restatement of a base entity is a new entity of the derived wiki and must be linked to the base ontology explicitly (e.g. by `subclassOf` or `instanceOf`)

### No calculable text

1. item text (`description`, annotations) must not restate data that can be calculated from the item's own structured data; such text is a duplicate and must be omitted
2. calculable data: for a relation schema or relation item — `domain`/`range`, `domainGuard`/`rangeGuard`, `isSymmetric`/`isTransitive`/`isFunctional`/`isInverseFunctional`, `aggregationType`, `extends`; for an entity item — already-declared essential/accidental attribute values and relations
3. therefore `Domain: …` / `Range: …` labels, `Extends {schema}` sentences, guard-level statements, boolean-flag prose (non-symmetric / non-transitive / non-functional) and `aggregationType` prose (`AGGREGATION: union`) must not be written
4. item text must not cite line numbers of corpus files (`{file}.yaml:NN`): a line number is calculated from the file and goes stale on every edit; cite the item name instead
5. keep only what cannot be derived from the item's structured data: semantics, unverified guards/axioms, modeling conventions, examples and rationale
6. guard prose is kept only for an unverified guard — a guard no probe checks; a guard checked by `etc/probes/probe-corpus.mjs` (e.g. `domainGuard`/`rangeGuard`, the whole/part abstraction-level guard, the `instanceOf` range guard) or by `etc/probes/probe-pipeline.mjs` (the `concernHasHypothesis` content-presence guard) must not be restated in the description, because the probe owns and enforces it
7. authoring guidance only; not enforced by `etc/probes/` (apply by hand)

## 4. Operations

### LLM Wiki pattern commands

An agent already in an opencode session (the interactive case) applies the instruction template directly — without an extra `opencode run` CLI call; in the batch case `etc/wiki-ctl.mjs` renders the template and runs the opencode agent with the root `AGENTS.md` as the system instruction. Both ingest templates take `{{output_details}}` = the default phrase (write the new items into `wikis/<wiki>/`) unless the request says otherwise, and `{{extra_instructions}}` = empty.

1. `create_wiki '<wiki_name>'` — create a new wiki `wikis/{wiki_name}/` from the template `etc/wiki-template/`: a pure scaffolding step an agent already in an opencode session (the interactive case) applies directly — no instruction file; no `log.md` record is written (the log records ingested content files only); the validation and copy steps are the `create_wiki` semantics of `etc/wiki-ctl.mjs`
2. `ingest` — bring content into a specified wiki: the wiki's new raw documents, or one explicitly specified content file:
   1. `ingest '<wiki_name>'` (the raw documents form): apply the instruction file `etc/instructions/ingest-raw-documents.j2` with `{{wiki_name}}` = the specified wiki
   2. `ingest '<wiki_name>' '<content_filepath>'` (the explicit content file form): apply the instruction file `etc/instructions/ingest-entities.j2` with `{{wiki_name}}` = the specified wiki, `{{content_filepath}}` = the specified content file (absolute path) and `{{reasoning_log_filepath}}` = a file path `temp/wiki_ingest_<wiki>_<YYYYMMDD-HHMMSS>.json`; the single-brace `{entity}`/`{relation}`/`{domain}`/`{range}` placeholders stay literal
3. `update_perspective` — update a specified wiki's perspective of consideration: apply the instruction file `etc/instructions/update-perspective-of-consideration.j2` with `{{wiki_name}}` = the specified wiki and `{{instruction_filepath}}` = the specified instruction file (absolute path)
4. `lint` — verify a wiki against the rules the repository states about itself: `etc/wiki-ctl.mjs lint '<wiki_name>'` — runs the applicable verification probes and exits non-zero when findings are present; run it after ingest and periodically on a user request, not after every corpus change

### Control and verification utilities

1. `etc/wiki-ctl.mjs` — the wiki control utility (the batch `opencode run` wrappers and the lint gate); for the full flag reference and the per-command semantics call `etc/wiki-ctl.mjs --help`
2. `etc/entity-ctl.mjs` and `etc/relation-ctl.mjs` — the read-only inspection utilities for entity and relation items (stdout only); for the full flag reference call each script with `--help`
3. `etc/probes/` — the verification probes; the detailed notes, the per-probe usage and the finding codes are in `etc/probes/README.md`
4. `test/*.test.mjs` — the full code test suite (`npm test`): run it only on an explicit user request, never proactively (e.g. not after every code change; a targeted single test during debugging is fine)

## 5. `wikis/{wiki}/log.md` format

1. `wikis/{wiki}/log.md` is the wiki's append-only ingest log: the record format and the last-150-records rotation are applied by the ingest instruction `etc/instructions/ingest-entities.j2`
2. the log is not a wiki item: it is not part of the corpus and the probes do not check it
3. the rotation bounds the raw-documents discovery window: records beyond the last 150 no longer evidence an ingested document, and the raw layer is human-curated — the curator keeps `wikis/{wiki}/raw/documents/` consistent with the retained window (free to remove already ingested documents)
