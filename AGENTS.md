# Schema-based Wiki knowledge bases

## 1. Core principles (hard rules)

1. all schemas are strict to follow
2. `kind` in a schema item specifies the type of item and must be exactly `entity` (for an entity schema) or `relation` (for a relation schema)
3. every item inherits attribute values from its schema
4. attribute values are **idempotent** - no overwrites allowed (it's allowed to overwrite undefined values)
5. schema extension is allowed (without overwriting of existing defined attribute values)
6. schema extension is subsumption for relation items: an item declared with an extending relation schema also asserts the extended relation (e.g. `a conceptuallyContainedIn b` entails `a partOf b`; `b hasConceptualPart a` entails `b hasPart a`), so the generic relation item is not duplicated alongside the specific one
7. every entity must be the domain of an explicit `subclassOf` or `instanceOf` relation item; the root `entity` entity is the only exempt entity
8. in all entity names: words are typically separated by a space
9. every '{relation}' should be specified via '{relation}_schema' item
10. any relation cannot be a subclass of another entity: an extra relation should be specified only by a schema extension
11. for any relation: relation file `wikis/{wiki}/relations/{a_class} {relation} {b_class}.yaml` should not be created for `{a_class}` and `{b_class}` classes which are specified in the relation schema item: the relation schema does not create any relation by itself
12. any relation cannot have the same name as an entity
13. all `{wiki}` items and extra entity and relation schemas should be considered strictly through the `{wiki}` perspective of consideration instance (also specified in the `wiki_config.yaml` file)

## 2. Directory layout

Wiki knowledge bases:
1. `wikis/meta_ontology` - a folder with a schema-based proto-ontology wiki inspired by an ontological method with the three most primary categories: entity (a Being, Ideal or Real), attribute of a Being and relation between Beings. The wiki uses the only items with two primary `kind`s (`entity` and `relation`) and the schema items to specify `entity` and `relation` schemas. An entity's attribute is considered as an attribute inside the entity, and therefore the attributes should be specified in the extra entities schemas as a part of essential or accidental attributes; the attribute containers are declared in `entity_schema` (see Schemas and rules)
2. `wikis/{wiki}` - a folder with an extensible ontology-based wiki about `{wiki}` strictly considered under the `meta_ontology` and the `{wiki}` perspective of consideration
3. all existing wikis are in the folders `wikis/*`

A wiki `wikis/{wiki}` folder consists of:
1. `wiki_config.yaml` - a configuration file for this wiki to specify:
   1. path links to the wiki item schemas
   2. filename of perspective of consideration instance entity for this wiki; every wiki typically uses a wiki-local perspective of consideration instance (to be able to specify the perspective parts); the file is resolved in `wikis/{wiki}/entities/` and, if it is absent there, in the base wiki's `wikis/meta_ontology/entities/` — a derived wiki may reuse the base wiki's perspective entity without keeping a local copy
2. `entities/*.yaml`: important entity files with its attributes for this wiki under specified perspective of consideration for this wiki. The entity relations are only in the `relations` folder
3. `entities/* perspective of consideration.yaml` - the instance entity of perspective of consideration entity for this wiki; it may be absent when the wiki reuses the base wiki's perspective entity named in `wiki_config.yaml`
   1. a specific instruction for the perspective of consideration (e.g. a canonical instance naming instruction) should not be attached to the perspective of consideration instance directly: it should be specified as a compositional part (`hasCompositionalPart`/`compositionallyPartOf`) of an instance of `methodological approach`, and that instance should be specified as a conceptual part (`hasConceptualPart`/`conceptuallyContainedIn`) of the wiki's perspective of consideration instance
4. `relations/{relation_type}/*.yaml`: a list of `{relation_type}` relations between entities in this Wiki (`relation_type` example: `subclassOf` for the `subclassOf_schema` relation schema)
5. `schemas/*.yaml`: extra relation schemas and entity schemas for this wiki
6. `examples/*.yaml`: a list of typical examples
7. `generated/*`: generated artifacts of this wiki (including synthesis reasoning results), e.g. `generated/example_discussion/NNN.md` pipeline discussions, generated tables, overview visualizations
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
   1. `etc/wiki_ctl.py`, `etc/entity_ctl.py`, `etc/relation_ctl.py` - the control utilities (see Operations)
   2. `etc/probes/` - the verification probes; detailed notes and finding codes in `etc/probes/README.md`
   3. `etc/instructions/*.j2` - the instruction templates rendered by `wiki_ctl` for the opencode agent runs (ingest, perspective update)
   4. `etc/wiki-template/` - the folder template of a new wiki, copied by `create_wiki` (see Operations, LLM Wiki pattern commands)
   5. `lib/wiki_corpus.py` - the shared corpus engine (see Operations, Shared corpus library)
   6. `wikis/meta_ontology/etc/reasoning_log_schema.json` - the JSON Schema of the ingest reasoning log
   7. `wikis/meta_ontology_self_consistency/etc/generate_pipeline_relations.py` - the pipeline relations regeneration script (see Operations, probe commands)

## 3. Schemas and rules

### Entity schema containers

1. the item attribute declarations live in JSON Schema containers on the schema items: an entity schema item carries its item schema in `JSONSchema`, a relation schema item in `relationJSONSchema`; the effective item schema is the deep merge of the container along the `extends` chain (`properties` merged, `required` unioned)
2. `entity_schema` (`wikis/meta_ontology/schemas/primary_schema.yaml`) fixes the closed canonical root attribute set of an entity item (`name`/`constructedNameTemplate`, `kind`, `schema`, `definition`, `description`, `essentialAttributes`, `accidentalAttributes`, `meta`); `essentialAttributes` is required (it may be empty), `accidentalAttributes` and `meta` are permitted. An extending entity schema item may refine only `essentialAttributes`, `accidentalAttributes` and `meta` and may not declare any other root attribute name
3. a relation schema item's `relationJSONSchema` is the closed declaration of the relation item attribute names: an extending relation schema item may add item attributes only through its own `relationJSONSchema` container (`subclassOf_schema` → `superclass`; `partOf_schema`/`hasPart_schema` → `wholeClass`)
4. `extraItemSchemaRules` declares the attributes of the schema items that extend the schema item (not of the items the schema item validates); `mustHaveAttribute` makes a schema-item attribute obligatory, `hasAttribute` permits it
5. `meta` holds the entity's item-level meta parameters (`entityNamespace`, `admitsDirectInstances`, `sources`) and is own-only: it is never inherited along the parent chains, unlike `essentialAttributes` and `accidentalAttributes`; the concrete `meta` keys are declared in `NSEntity_schema` as an extending-schema refinement

### Class-level relation creation

1. a relation item is asserted at class level when its `domain`/`range` endpoints are class names, and at instance level when they are individual instances; the schema's `domainGuard`/`rangeGuard` decide which is permitted (`class`, `instance`, or `both`, default `both`)
2. a class-level relation is a general claim about the instances of its endpoint classes: create it ONLY if each instance of the domain class has the relation with each instance of the range class, as qualified by the relation schema's `aggregationType`:
   1. `crossProduct` (default): every instance of each domain class stands in the relation to every instance tuple of the range classes list
   2. `union`: every instance of each domain class stands in the relation to at least one instance of a range class (the combination is picked independently per instance)
   3. `collective`: the relation holds between a domain instance and the range instances taken together as one collective value (e.g. `unionOf`/`disjointUnionOf`)
3. if the relation does not satisfy that criterion, do not create it at class level; configure the relation schema item as instance-level only (`domainGuard: instance`, `rangeGuard: instance`) and assert the relation between the specific instances
4. reason: a class-level relation is a universally quantified claim; asserting it without checking its instance reading overgeneralizes (cf. `fallacia fictae universalitatis`) and hides the particular facts
5. authoring guidance, checked by hand: the instance-level reading cannot be computed from the corpus

### Whole/part abstraction-level guard

1. in any part-whole relation an instance whole may have only instance parts: an instance whole cannot have a class part (equivalently, a class part forces a class whole)
2. the guard binds every schema that extends `partOf_schema` or `hasPart_schema`
3. the converse is not restricted: a class whole may still have class or instance parts
4. the guard is stated in this section and checked by `etc/probes/probe_corpus.py` (code `sem.guard_whole_part_level_violated`)

### Entity definition method declaration

1. any entity creation must specify the actual method of definition applied to the entity in `accidentalAttributes.definitionMethodStack.{theEntityName}`, where `{theEntityName}` is the created entity's own `name`
2. the value must name an existing `entity definition method` entity — the `entity definition method` class itself or one of its subclasses (the taxonomy rooted at it: intensional, extensional, nominal, real, operational, theoretical, implicit, conditional, contextual, coordinative, definition by division, and their refinements)
3. entities declared via `translatedEntity_schema` are exempt: they restate a base entity whose definition method is already declared
4. the requirement is stated in `entity_schema` (`wikis/meta_ontology/schemas/primary_schema.yaml`) and checked by `etc/probes/probe_corpus.py` (codes `entity.definitionMethod_missing`, `entity.definitionMethod_unknown`)

### Entity identification by essential attributes

1. an entity is identified by the values of its essential attributes: those values constitute the entity's identity, while accidental attribute values do not affect it; a name does not identify an entity — the same concept may carry different names (`sameIdentityAs` synonym/origin, translated names)
2. an entity opts in to the strict form of the rule via the essential attribute `essentialAttributes.isIdentifiedByEssentialAttributes: true` (declared in `entity_schema`): within one class (the same `schema`), no two entities whose commitment is in effect may share the same values of all essential attributes — the comparison uses the declared essential attribute values, and the flag itself is effective on every compared entity so it is not part of the comparison; an entity identified by a single ID essential attribute (e.g. `essentialAttributes.IDContent` in `ID_attribute_schema`) satisfies the rule through that value alone (see `identity and persistence via ID essential attribute axiom`)
3. the opt-in propagates down the class hierarchy: if `isIdentifiedByEssentialAttributes: true` is set on a class, then every subclass, every instance of the class and every instance of any subclass is also identified by its essential attributes and must satisfy the uniqueness requirement exactly like an explicitly opted-in entity
4. the uniqueness requirement also holds at the class level, beyond the same `schema` grouping: for every class, no two of its subclass-entities and instance-entities whose commitment is in effect may share the same combination of essential attribute values, whatever item schemas declare them — a derived wiki's member is compared against the base members of the same class; the members are the class's direct subclasses and direct instances, the same declared-value comparison applies (the flag normalised away), a `sameIdentityAs` identity group counts as one entity and translated entities are excluded
5. changing the value of a defined essential attribute changes the entity's identity — the item becomes a different entity; this is why overwriting a defined attribute value is not allowed (idempotence) and why a derived wiki may add only accidental attributes to a base entity
6. the rules apply equally to entity synonyms: a `sameIdentityAs` synonym is the same concept as its origin and carries completely equal `essentialAttributes` (including the opt-in flag); the uniqueness requirement counts the identity group as one entity — a synonym and its origin are not duplicates of each other
7. the rule is stated in `entity_schema` (`wikis/meta_ontology/schemas/primary_schema.yaml`); the uniqueness requirement over the full committed set is checked by `etc/probes/probe_corpus.py` (code `entity.essential_values_not_unique`), the class-level uniqueness by `entity.essential_values_not_unique_in_class`, and the opt-out by `sem.identification_optout_violated`

### Entity creation necessity justification

1. the necessity of an entity creation must be justified
2. the mere existence of an entity is not enough for its necessity justification: the entity must carry extra specific information beyond its name and definition, either via `essentialAttributes` (a non-empty object) or via the `description` (content that supplements the definition)
3. an entity that only restates its name, definition, relations, adding nothing specific, is not justified
4. the requirement is stated in `entity_schema` and checked by `etc/probes/probe_corpus.py` (code `entity.necessity_unjustified`)
5. entities declared via `translatedEntity_schema` are exempt: they restate a base entity whose necessity is already justified

### Entity parent relation requirement

1. every entity must be the domain of at least one explicit `subclassOf` relation item (or the range of a `superclassOf` item, its backward-directional counterpart) or `instanceOf` relation item
2. the root `entity` entity is the only exempt entity: it is the top of the hierarchy and has no parent
3. no parent edge is synthesized: the relation must be asserted by an explicit relation item
4. a derived edge (e.g. the `disjointUnionOf` member subsumption of a `disjointUnionOf` relation) does not satisfy the requirement — an explicit `subclassOf`/`instanceOf` item is required
5. a translated entity is covered by the relation items of its origin wiki: the translated restatement and the origin entity share the same name, so the origin's parent relation applies to it in the shared scope
6. the requirement is stated in `entity_schema` (`wikis/meta_ontology/schemas/primary_schema.yaml`) and checked by `etc/probes/probe_corpus.py` (code `entity.no_subclassOr_instanceOf`)

### Entity description format

1. every entity's `description` must be a textual list of bullet items: each non-empty line begins with `-`, one statement per bullet, with no running paragraph
2. an entity declared via `translatedEntity_schema` carries its description in `accidentalAttributes.description_translation` instead (the translation of the base entity's `description`), and the same bullet-list format applies there
3. the bullet list carries the definition's supplementary content (context, examples, relational detail); an inline reference link (e.g. `[Wikipedia: …](…)`) is its own bullet
4. the requirement is stated in `entity_schema` (`wikis/meta_ontology/schemas/primary_schema.yaml`) and checked by `etc/probes/probe_corpus.py` (code `entity.description_not_bullets`)

### `sameIdentityAs` synonym/origin convention

1. in a `sameIdentityAs` relation item the `domain` entity is the synonym term and the `range` entity is the origin (canonical) term
2. the synonym entity must be almost equal to the origin entity:
   1. `definition` and `description` must be completely equal
   2. all relations except `subclassOf` must be completely equal (the same relation set, in the same direction)
   3. `essentialAttributes` must be completely equal — an entity is identified by the values of its essential attributes, and a synonym shares its origin's identity, so divergent essential values would assert one identity carried by two different entities
   4. `subclassOf` relations may differ, because the two names may occupy different taxonomic positions
3. if the synonym gives extra essential information, it must be described in the origin entity; the synonym then restates the origin
4. reason: `sameIdentityAs` asserts that both terms denote one and the same concept, so divergent definitions, descriptions, essential attribute values or non-taxonomic relations are a modeling inconsistency; only the naming/taxonomic placement is allowed to differ
5. the convention is checked by `etc/probes/probe_corpus.py` (codes `sem.sameIdentityAs_definition_divergent`, `sem.sameIdentityAs_description_divergent`, `sem.sameIdentityAs_relations_divergent`, `sem.sameIdentityAs_essentials_divergent`)

### Merging same-named entities across wikis

1. a same-named entity in different wikis denotes the same concept (the same `entity` under the same perspective of consideration)
2. a derived wiki may not overwrite attribute values already defined by the base wiki (`wikis/meta_ontology`); attribute values are idempotent (see Core principles)
3. a derived wiki may add accidental/annotative attributes that the base wiki does not define. `accidentalAttributes.name_translation` in `wikis/meta_ontology_russian_translation` is such an attribute: a `translatedEntity_schema` item re-declares the base entity solely to attach the localized name, and this is a non-conflicting extension, not a redefinition
4. an entity that is not a same-named restatement of a base entity is a new entity of the derived wiki and must be linked to the base ontology explicitly (e.g. by `subclassOf` or `instanceOf`)

### No calculable text

1. item text (`description`, annotations) must not restate data that can be calculated from the item's own structured data; such text is a duplicate and must be omitted
2. calculable data: for a relation schema or relation item — `domain`/`range`, `domainGuard`/`rangeGuard`, `isSymmetric`/`isTransitive`/`isFunctional`/`isInverseFunctional`, `aggregationType`, `extends`; for an entity item — already-declared essential/accidental attribute values and relations
3. therefore `Domain: …` / `Range: …` labels, `Extends {schema}` sentences, guard-level statements, boolean-flag prose (non-symmetric / non-transitive / non-functional) and `aggregationType` prose (`AGGREGATION: union`) must not be written
4. item text must not cite line numbers of corpus files (`{file}.yaml:NN`): a line number is calculated from the file and goes stale on every edit; cite the item name instead
5. keep only what cannot be derived from the item's structured data: semantics, unverified guards/axioms, modeling conventions, examples and rationale
6. guard prose is kept only for an unverified guard — a guard no probe checks; a guard checked by `etc/probes/probe_corpus.py` (e.g. `domainGuard`/`rangeGuard`, the whole/part abstraction-level guard, the `instanceOf` range guard) or by `etc/probes/probe_pipeline.py` (the `concernHasHypothesis` content-presence guard) must not be restated in the description, because the probe owns and enforces it
7. authoring guidance only; not enforced by `etc/probes/` (apply by hand)

### `meta_ontology_self_consistency` pipeline

1. the pipeline is: example (`examples/*.yaml`) → discussion (`generated/example_discussion/NNN.md`) → `concern`, `hypothesis`, `problem` entities → relations
2. the discussion frontmatter (`concerns[].byProblems[]`) is the source of truth for the concern → problem links: `isEscalated: true` means an `escalates` relation, `false` means `notEscalates`; a missing flag defaults to `true` (a `byProblem` states that the concern gives rise to the problem)
3. regenerate the `relations/escalates/` and `relations/notEscalates/` items from the frontmatter, and backfill missing flags, with `wikis/meta_ontology_self_consistency/etc/generate_pipeline_relations.py` (see Operations, probe commands)

## 4. Operations

### LLM Wiki pattern commands

1. `create_wiki '<wiki_name>'` — create a new wiki `wikis/{wiki_name}/` from the template `etc/wiki-template/`: a pure scaffolding step an agent already in an opencode session (the interactive case) applies directly — no instruction file; validate that the name is a single folder name (no path separators, not `.` or `..`) and that `wikis/{wiki_name}/` does not exist yet (an error lists the available wikis), then copy the template folder as is — the `wiki_config.yaml`; no `log.md` record is written: the log records ingested content files only
2. `ingest` — bring content into a specified wiki: the wiki's new raw documents, or one explicitly specified content file. An agent already in an opencode session (the interactive case) directly applies the instruction file — without an extra `opencode run` CLI call:
   1. `ingest '<wiki_name>'` (the raw documents form): apply the instruction file `etc/instructions/ingest-raw-documents.j2`; its rendered steps: read `wikis/{wiki}/log.md` and find the new documents — the documents in `wikis/{wiki}/raw/documents/` referenced by no retained record's `content file` entry (every document when the log is absent); ingest them one by one: per new document (in sorted name order), convert a non-textual document (any format other than `.txt` and `.md`) into an equivalent `.md` document in `wikis/{wiki}/raw/converted/` (the conversion is ingested, the original stays untouched; a textual document is ingested as is), then run one full ingest cycle by applying the per-document steps of `etc/instructions/ingest-entities.j2` with the per-document values: the content file = the document or its conversion, the reasoning log = `temp/wiki_ingest_<wiki>_<YYYYMMDD-HHMMSS>_<content base name>.json`, the output details = the default phrase (write the new items into `wikis/<wiki>/`) unless the request says otherwise, the extra instructions = empty; one `log.md` record per document (its `content file` = the original raw document path, the conversion path in `notes`); rotate the log (see the `wikis/{wiki}/log.md` format section)
   2. `ingest '<wiki_name>' '<content_filepath>'` (the explicit content file form): apply the instruction file `etc/instructions/ingest-entities.j2`:
      1. substitute the double-brace variables: `{{wiki_name}}` = the specified wiki; `{{content_filepath}}` = the specified content file (absolute path); `{{reasoning_log_filepath}}` = a file path `temp/wiki_ingest_<wiki>_<YYYYMMDD-HHMMSS>.json`; `{{output_details}}` = the default phrase (write the new items into `wikis/<wiki>/`) unless the request says otherwise; `{{extra_instructions}}` = empty; the single-brace `{entity}`/`{relation}`/`{domain}`/`{range}` placeholders stay literal
      2. execute the rendered steps as the agent's own task: read the content file, run the entity/relation identification loop (the necessity propositions go into the reasoning log per `wikis/meta_ontology/etc/reasoning_log_schema.json`), write the new items into the wiki folders, append the one `wikis/{wiki}/log.md` record (see the `wikis/{wiki}/log.md` format section), rotate the log
3. `update_perspective` — update a specified wiki's perspective of consideration. Interactive application: directly apply the instruction file `etc/instructions/update-perspective-of-consideration.j2` without an extra `opencode run` CLI call, with `{{wiki_name}}` = the specified wiki and `{{instruction_filepath}}` = the specified instruction file (absolute path);
4. `lint` — verify a wiki against the rules the repository states about itself: `etc/wiki_ctl.py lint '<wiki_name>'` — runs the applicable verification probes and exits non-zero when findings are present; run it after ingest and periodically on a user request, not after every corpus change.

### `wiki_ctl` commands

1. `etc/wiki_ctl.py` is the wiki control utility; for the full flag reference call `etc/wiki_ctl.py --help` (each command also takes `--help`); the batch wrappers run `opencode run --dir <root>` with the root `AGENTS.md` as the system instruction:
   1. `etc/wiki_ctl.py create_wiki '<wiki_name>'` — create a new wiki `wikis/{wiki_name}/` from the template `etc/wiki-template/` (a pure scaffolding step, no opencode run): validates that the name is a single folder name and that the wiki does not exist yet (the error lists the available wikis), then copies the template folder as is; an interactive agent applies the same steps directly (see LLM Wiki pattern commands)
   2. `etc/wiki_ctl.py ingest '<wiki_name>' ['<content_filepath>']` — ingest into a wiki by running the opencode agent in batch mode: with `'<content_filepath>'` (the explicit content file form) ingest that one content file; without it (the raw documents form) ingest the wiki's new raw documents one by one, found via `wikis/{wiki}/log.md` (the form requires the `wikis/{wiki}/raw/documents/` folder with at least one document); `--reasoning-log` applies to the explicit form only (the raw documents form uses one per-document reasoning log); appends one `log.md` record per ingested content file and rotates the log (see the `wikis/{wiki}/log.md` format section); an interactive agent applies the template directly instead (see LLM Wiki pattern commands)
   3. `etc/wiki_ctl.py update_perspective '<wiki_name>' '<instruction_filepath>'` — update a wiki's perspective of consideration by running the opencode agent in batch mode; interactive: see LLM Wiki pattern commands
   4. `etc/wiki_ctl.py get_perspective '<wiki_name>'` — print the wiki's perspective of consideration entity and its recursive `hasPart` entities as a flat depth-first list
   5. `etc/wiki_ctl.py diff_file --left-file '<items.yaml>' --right-file '<items.yaml>' --wiki <wiki>` — diff every item of the left YAML file against the same-named item of the right one: a flat list of `{name, kind, diff}` entries
   6. `etc/wiki_ctl.py lint '<wiki_name>'` — run the applicable verification probes and exit non-zero on findings (the gate)

### `entity_ctl` commands

1. `etc/entity_ctl.py` is a read-only inspection utility for entity items (stdout only); for the full flag reference call `etc/entity_ctl.py --help` (incl. the `--file` / `--left-file` / `--right-file` channel for YAML item collections, and the instance channel):
   1. `etc/entity_ctl.py expand '<entity>'` — print the entity with its collected schema stack, expanded attribute values and the derived `isClass` field
   2. `etc/entity_ctl.py get_classes '<entity>'` — print the transitive superclass names of the entity as a sorted array (the entity itself is not included)
   3. `etc/entity_ctl.py is_class '<entity>'` — print the one-field object `{"isClass": <bool>}`
   4. `etc/entity_ctl.py get_relations '<entity>'` — print the entity's effective outgoing relations: a mapping of relation type name to range entity name (subsumption-aware; only explicitly declared relations are reported)
   5. `etc/entity_ctl.py diff '<left>' '<right>'` — print the path-level diff of the two entities' expanded attributes

### `relation_ctl` commands

1. `etc/relation_ctl.py` is a read-only inspection utility for relation items (stdout only); for the full flag reference call `etc/relation_ctl.py --help`:
   1. `etc/relation_ctl.py diff '<left>' '<right>'` — print the path-level diff of the two relation items' expanded values (a side is located by name across the `relations/{relation_type}/` folders, or taken from a per-side file)

### probe commands

1. probes live in `etc/probes/`; detailed notes and finding codes — `etc/probes/README.md`; requires `PyYAML` (and `jsonschema` for the item-specification probe); the target wiki of every wiki probe is specified explicitly as the `--wiki <wiki>` argument (a wiki folder name under `wikis/`), and each probe takes an optional repository root as its first positional argument
2. all probes always exit 0 — they are review tools, not a CI gate; `wiki_ctl lint` is the gate form: it fails when the finding counts (minus the informational codes) are non-zero
3. `etc/probes/probe_corpus.py --wiki <wiki> [--file <items.yaml>] [--full]` — checks the corpus semantics and layout of the target `<wiki>` together with the base `meta_ontology` (every other wiki is loaded only as the scope context of the two) against the rules the repository states about itself (`AGENTS.md`, `primary_schema.yaml`, axiom entities); writes `etc/probes/probe_corpus.report.json`; `--full` keeps the complete finding lists (otherwise the first 40 lines per code); `--file <items.yaml>` additionally probes the items of a YAML item collection (an `examples/*.yaml` list or one item) in the context of the target wiki (its item schemas, scope and universe): the same entity/relation rules apply except the filename-layout ones, a file entity shadowing a same-named wiki entity is reported (`entity.duplicate_name_in_wiki`) and skipped, and the file's findings join the same report; the structural item-vs-schema checks are owned by `probe_item_spec.py`
4. `etc/probes/probe_schema_spec.py --wiki <wiki> [--schema-file <file>]… [--full]` — validates the schema items against the schema language (`spec_common`): root keys per kind, `extends` resolution, `extraItemSchemaRules` well-formedness, the entity `JSONSchema` three-attribute refinement restriction, the relation `relationJSONSchema` closed world, container validity and inherited-value overwrites; several modular schema files may be passed with a repeatable `--schema-file` instead of `--wiki`; writes `etc/probes/probe_schema_spec.report.json`; self-caching — when no input schema file changed since the previous report it skips validation and reuses the stored report
5. `etc/probes/probe_item_spec.py --wiki <wiki>` / `--schema-file <file>… --item-file <file>…` — validates items against the schema specification only: resolves each item's `schema`, deep-merges the kind-appropriate `JSONSchema`/`relationJSONSchema` container along the `extends` chain and validates the item with `jsonschema` (closed root attribute set, required, name/constructedNameTemplate alternation, nested types); no corpus semantics (those belong to `probe_corpus.py`, `probe_sat.py`, `probe_pipeline.py`); writes `etc/probes/probe_item_spec.report.json`
6. `etc/probes/probe_pipeline.py --wiki meta_ontology_self_consistency` — checks the `meta_ontology_self_consistency` pipeline (example → discussion → concern/hypothesis/problem → relations) and the generated tables; writes `etc/probes/probe_pipeline.report.json`
7. `etc/probes/probe_sat.py --wiki meta_ontology [--blame <class>] [--drop <file>]` — decides class/instance satisfiability in the monadic fragment the base `meta_ontology` wiki uses (`subclassOf`, `disjointWith`, `disjointUnionOf`, `sameIdentityAs`, `instanceOf`) and names minimal blame files when a class is unsatisfiable; stdout only
8. `wikis/meta_ontology_self_consistency/etc/generate_pipeline_relations.py` — regenerate the `relations/escalates/` and `relations/notEscalates/` items from the discussion frontmatter and backfill missing flags
9. finding codes are grouped as `io.*`, `yaml.*`, `config.*`, `schema.*`, `item.*`, `entity.*`, `relation.*`, `sem.*` (documented in `etc/probes/README.md`)

### Shared corpus library

1. `lib/wiki_corpus.py` — the generic corpus engine: wiki loading, scope resolution, the subclass/instance edge maps, the schema stacks, the attribute expansion (an entity's own values plus every missing value of its parents, nearest first, idempotent — `expanded_essential_attributes`, `expanded_accidental_attributes`), the raw attribute accessors (`essential_attributes_of`, `accidental_attributes_of`, and `meta_of` for the own-only `meta` map), the JSON Schema container merge (`effective_item_schema`, the deep merge of `JSONSchema`/`relationJSONSchema` along the `extends` chain) and the path-level attribute-map diff (`diff_maps`)
2. both tools use it: `etc/entity_ctl.py` is its CLI, and `etc/probes/probe_corpus.py` calculates the effective values of `essentialAttributes` (the identification commitment flag) with the same expansion code and reads both attribute maps through the same accessors

## 5. `wikis/{wiki}/log.md` format

1. `wikis/{wiki}/log.md` is the wiki's append-only ingest log: one record per ingested content file (a `wiki_ctl ingest` batch run or an interactive direct application of the ingest instruction; the raw documents form ingests the new documents one by one and writes one record per document), written by the ingest agent as its last ingestion step
2. the file is created by the first record; a new record is appended at the end; existing records are never edited or reordered; a record is removed only by the log rotation: the ingest agent keeps the last 150 records and deletes the older ones (its last step, after appending the record)
3. the log is not a wiki item: it is not part of the corpus and the probes do not check it
4. the raw documents form finds the new documents via the log: a document in `wikis/{wiki}/raw/documents/` is new when no retained record references its path in the `content file` bullet (compare resolved paths; every document when the log is absent); a converted document's record carries the original raw document path in `content file` and the conversion path in `notes`; the rotation bounds the discovery window — records beyond the last 150 no longer evidence an ingested document — and the raw layer is human-curated: the curator keeps `wikis/{wiki}/raw/documents/` consistent with the retained window (free to remove already ingested documents)
5. record format:
   ```
   ## YYYY-MM-DD HH:MM — ingest '<content file name>'

   - content file: <the ingested content file path>
   - created entity items: <`entities/<name>.yaml` paths>
   - created relation items: <`relations/{relation_type}/<name>.yaml` paths>
   - created schema items: <`schemas/<name>.yaml` paths>
   - updated entity items: <paths of entity files whose `description`/`meta.sources` were appended>
   - reasoning log: <the run's reasoning log path>
   - notes: <optional free text>
   ```
6. the heading carries the run's UTC date-time and the content file's base name; the bullet labels are fixed; bullets with no entries are omitted; several values are sub-bullets
7. the record captures what cannot be calculated from the corpus or git alone: when the content was ingested, from which file, which items the run created or updated, and where the reasoning log is
