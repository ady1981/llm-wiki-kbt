# Schema-based Wiki knowledge bases  

## Structure

Wiki knowledge bases:
- `wikis/meta_ontology` - a folder with a schema-based proto-ontology wiki inspired an ontological method with the three most primary categories: entity (a Being, Ideal or Real), attribute of a Being and relation between Beings. We use the only items with two primary `kind`s (`entity` and `relation`) and the schema items to specify `entity` and `relation` schemas. Entity's attribute is considered as an attribute inside the entity and therefore the attributes should be specified in the extra entities schemas as a part of essential or accidental attributes. The `essentialAttributes`, `accidentalAttributes` and `meta` containers themselves are declared in `entity_schema` (`wikis/meta_ontology/schemas/primary_schema.yaml`): `essentialAttributes` is required (it may be empty), `accidentalAttributes` and `meta` are permitted; extra entity schemas specialize their content via `allowExtraRuleParameterJSONSchema`. `meta` holds the entity's item-level meta parameters (`entityNamespace`, `admitsDirectInstances`) and is own-only: it is never inherited along the parent chains, unlike `essentialAttributes` and `accidentalAttributes`.
- `wikis/{wiki}` - a folder with an extensible ontology-based wiki about `{wiki}` strictly considered under the `meta_ontology` and the `{wiki}` perspective of consideration

A wiki `wikis/{wiki}` folder consist of:
- `wiki_config.yaml` - a configuration file for this wiki to specify: 
  - path links to the wiki item schemas
  - filename of perspective of consideration instance entity for this wiki; every wiki typically uses a wiki-local perspective of consideration instance (to be able to specify the perspective parts); the file is resolved in `wikis/{wiki}/entities/` and, if it is absent there, in the base wiki's `wikis/meta_ontology/entities/` — a derived wiki may reuse the base wiki's perspective entity without keeping a local copy
- `entities/*.yaml`: important entity files with its attributes for this wiki under specified perspective of consideration for this wiki. The entity relations are only in the `relations` folder (see below)
- `entities/* perspective of consideration.yaml` - the instance entity of perspective of consideration entity for this wiki; it may be absent when the wiki reuses the base wiki's perspective entity named in `wiki_config.yaml`
  - a specific instruction for the perspective of consideration (e.g. a canonical instance naming instruction) should not be attached to the perspective of consideration instance directly: it should be specified as a compositional part (`hasCompositionalPart`/`compositionallyPartOf`) of an instance of `methodological approach`, and that instance should be specified as a conceptual part (`hasConceptualPart`/`conceptuallyContainedIn`) of the wiki's perspective of consideration instance
- `relations/{relation_type}/*.yaml`: a list of `{relation_type}` relations between entities in this Wiki (`relation_type` example: `subclassOf` for the `subclassOf_schema` relation schema)
- `schemas/*.yaml`: extra relation schemas and entity schemas for this wiki
- `examples/*.yaml`: a list of typical examples.

### Important takeaways

- all existing wikis are in the folders:
  - `wikis/*`
- all common item schemas (a schemas list per a file):
  - `wikis/meta_ontology/schemas/primary_schema.yaml`
  - `wikis/meta_ontology/schemas/extra_*_schema.yaml`
- all common ontology entities:
  - `wikis/meta_ontology/entities/*.yaml`
- all common ontology entity relations (a relation item per a file):
  - `wikis/meta_ontology/relations/{relation_type}/*.yaml` (the `{relations_type}` is the name of the relation schema without `_schema` suffix)
- the `{wiki}` config file:
  - `wikis/{wiki}/wiki_config.yaml`
- all `{wiki}` entities:
  - `wikis/{wiki}/entities/*.yaml` 
- all `{wiki}` relations (a relation item per a file):
  - `wikis/{wiki}/relations/{relation_type}/*.yaml` (the `{relations_type}` is the name of the relation schema without `_schema` suffix)
- all `{wiki}` extra schemas (with attribute specifications):
  - `wikis/{wiki}/schemas/extra_entities_schema.yaml`
  - `wikis/{wiki}/schemas/extra_relations_schema.yaml`
- all `{wiki}` items and extra entity and relations schema should be considered strictly through the `{wiki}` perspective of consideration instance (also specified in the `wiki_config.yaml` file):
  - `wikis/{wiki}/entities/* perspective of consideration.yaml`
- all entities are subclass of the `entity` entity by default
- in all entity names: words are typically separated by a space
- every '{relation}' should be specified via '{relation}_schema' item
- any relation cannot be a subclass of another entity: an extra relation should be specified only by a schema extension
- for any relation: relation file `wikis/{wiki}/relations/{a_class} {relation} {b_class}.yaml` should not be created for `{a_class}` and `{b_class}` classes which are specified in the relation schema item: the relation schema does not create any relation by itself
- any relation cannot have the same name as an entity

### Class-level relation creation

- a relation item is asserted at class level when its `domain`/`range` endpoints are class names, and at instance level when they are individual instances; the schema's `domainGuard`/`rangeGuard` decide which is permitted (`class`, `instance`, or `both`, default `both`)
- a class-level relation is a general claim about the instances of its endpoint classes: create it ONLY if each instance of the domain class has the relation with each instance of the range class, as qualified by the relation schema's `aggregationType`:
  - `crossProduct` (default): every instance of each domain class stands in the relation to every instance tuple of the range classes list
  - `union`: every instance of each domain class stands in the relation to at least one instance of a range class (the combination is picked independently per instance)
  - `collective`: the relation holds between a domain instance and the range instances taken together as one collective value (e.g. `unionOf`/`disjointUnionOf`)
- if the relation does not satisfy that criterion, do not create it at class level; configure the relation schema item as instance-level only (`domainGuard: instance`, `rangeGuard: instance`) and assert the relation between the specific instances
- reason: a class-level relation is a universally quantified claim; asserting it without checking its instance reading overgeneralizes (cf. `fallacia fictae universalitatis`) and hides the particular facts
- authoring guidance, checked by hand: the instance-level reading cannot be computed from the corpus

### Whole/part abstraction-level guard

- in any part-whole relation an instance whole may have only instance parts: an instance whole cannot have a class part (equivalently, a class part forces a class whole)
- the whole is the `range` for the `partOf_schema` family (the `domain` is the part) and the `domain` for the `hasPart_schema` family (the `range` is the part)
- the guard binds every schema that extends `partOf_schema` or `hasPart_schema`
- the converse is not restricted: a class whole may still have class or instance parts
- the guard is stated in this section and checked by `etc/probes/probe_corpus.py` (code `sem.guard_whole_part_level_violated`)

### Entity definition method declaration

- any entity creation must specify the actual method of definition applied to the entity in `accidentalAttributes.definitionMethodStack.{theEntityName}`, where `{theEntityName}` is the created entity's own `name`
- the value must name an existing `entity definition method` entity — the `entity definition method` class itself or one of its subclasses (the taxonomy rooted at it: intensional, extensional, nominal, real, operational, theoretical, implicit, conditional, contextual, coordinative, definition by division, and their refinements)
- entities declared via `translatedEntity_schema` are exempt: they restate a base entity whose definition method is already declared
- the requirement is stated in `entity_schema` (`wikis/meta_ontology/schemas/primary_schema.yaml`) and checked by `etc/probes/probe_corpus.py` (codes `entity.definitionMethod_missing`, `entity.definitionMethod_unknown`)

### Entity identification by essential attributes

- an entity is identified by the values of its essential attributes: those values constitute the entity's identity, while accidental attribute values do not affect it
- a name does not identify an entity: the same concept may carry different names (`sameIdentityAs` synonym/origin, translated names)
- an entity opts in to the strict form of the rule via the essential attribute `essentialAttributes.isIdentifiedByEssentialAttributes: true` (declared in `entity_schema`): within one class (the same `schema`), no two entities whose commitment is in effect may share the same values of all essential attributes — the comparison uses the declared essential attribute values, and the flag itself is effective on every compared entity so it is not part of the comparison; an entity identified by a single ID essential attribute (e.g. `essentialAttributes.IDContent` in `ID_attribute_schema`) satisfies the rule through that value alone (see `identity and persistence via ID essential attribute axiom`)
- the opt-in propagates down the class hierarchy: if `isIdentifiedByEssentialAttributes: true` is set on a class, then every subclass, every instance of the class and every instance of any subclass is also identified by its essential attributes and must satisfy the uniqueness requirement exactly like an explicitly opted-in entity
- the uniqueness requirement also holds at the class level, beyond the same `schema` grouping: for every class, no two of its subclass-entities and instance-entities whose commitment is in effect may share the same combination of essential attribute values, whatever item schemas declare them — a derived wiki's member is compared against the base members of the same class; the members are the class's direct subclasses and direct instances, the same declared-value comparison applies (the flag normalised away), a `sameIdentityAs` identity group counts as one entity and translated entities are excluded
- changing the value of a defined essential attribute changes the entity's identity — the item becomes a different entity; this is why overwriting a defined attribute value is not allowed (idempotence) and why a derived wiki may add only accidental attributes to a base entity
- the rules apply equally to entity synonyms: a `sameIdentityAs` synonym is the same concept as its origin and carries completely equal `essentialAttributes` (including the opt-in flag); the uniqueness requirement counts the identity group as one entity — a synonym and its origin are not duplicates of each other
- the rule is stated in `entity_schema` (`wikis/meta_ontology/schemas/primary_schema.yaml`); the uniqueness requirement over the full committed set is checked by `etc/probes/probe_corpus.py` (code `entity.essential_values_not_unique`), the class-level uniqueness by `entity.essential_values_not_unique_in_class`, and the opt-out by `sem.identification_optout_violated`

### Entity creation necessity justification

- the necessity of an entity creation must be justified
- the mere existence of an entity is not enough for its necessity justification: the entity must carry extra specific information beyond its name and definition, either via `essentialAttributes` (a non-empty object) or via the `description` (content that supplements the definition)
- an entity that only restates its name, definition, relations, adding nothing specific, is not justified
- the requirement is stated in `entity_schema` (`wikis/meta_ontology/schemas/primary_schema.yaml`) and checked by `etc/probes/probe_corpus.py` (code `entity.necessity_unjustified`)
- entities declared via `translatedEntity_schema` are exempt: they restate a base entity whose necessity is already justified

### Entity description format

- every entity's `description` must be a textual list of bullet items: each non-empty line begins with `-`, one statement per bullet, with no running paragraph
- an entity declared via `translatedEntity_schema` carries its description in `description_translation` instead (the translation of the base entity's `description`), and the same bullet-list format applies there
- the bullet list carries the definition's supplementary content (context, examples, relational detail); an inline reference link (e.g. `[Wikipedia: …](…)`) is its own bullet

### `sameIdentityAs` synonym/origin convention

- in a `sameIdentityAs` relation item the `domain` entity is the synonym term and the `range` entity is the origin (canonical) term
- the synonym entity must be almost equal to the origin entity:
  - `definition` and `description` must be completely equal
  - all relations except `subclassOf` must be completely equal (the same relation set, in the same direction)
  - `essentialAttributes` must be completely equal — an entity is identified by the values of its essential attributes, and a synonym shares its origin's identity, so divergent essential values would assert one identity carried by two different entities
  - `subclassOf` relations may differ, because the two names may occupy different taxonomic positions
- if the synonym gives extra essential information, it must be described in the origin entity; the synonym then restates the origin
- reason: `sameIdentityAs` asserts that both terms denote one and the same concept, so divergent definitions, descriptions, essential attribute values or non-taxonomic relations are a modeling inconsistency; only the naming/taxonomic placement is allowed to differ
- the convention is checked by `etc/probes/probe_corpus.py` (codes `sem.sameIdentityAs_definition_divergent`, `sem.sameIdentityAs_description_divergent`, `sem.sameIdentityAs_relations_divergent`, `sem.sameIdentityAs_essentials_divergent`)

### Merging same-named entities across wikis

- a same-named entity in different wikis denotes the same concept (the same `entity` under the same perspective of consideration)
- a derived wiki may not overwrite attribute values already defined by the base wiki (`wikis/meta_ontology`); attribute values are idempotent (see below)
- a derived wiki may add accidental/annotative attributes that the base wiki does not define. `name_translation` in `wikis/meta_ontology_russian_translation` is such an attribute: a `translatedEntity_schema` item re-declares the base entity solely to attach the localized name, and this is a non-conflicting extension, not a redefinition
- an entity that is not a same-named restatement of a base entity is a new entity of the derived wiki and must be linked to the base ontology explicitly (e.g. by `subclassOf` or `instanceOf`)

### Verification probes

- probes live in `etc/probes/`; detailed notes and finding codes — `etc/probes/README.md`
- requires `PyYAML`; run them after changing any schema, entity, relation or example; the target wiki of every probe is specified explicitly as the required `--wiki <wiki>` argument (a wiki folder name under `wikis/`):
  - `python3 etc/probes/probe_corpus.py --wiki <wiki>` — checks the YAML corpus of the target `<wiki>` together with the base `meta_ontology` (every other wiki is loaded only as the scope context of the two) against the rules the repository states about itself (`AGENTS.md`, `primary_schema.yaml`, axiom entities); writes `etc/probes/probe_corpus.report.json`; `--full` keeps the complete finding lists (otherwise the first 40 lines per code); `--file <items.yaml>` additionally probes the items of a YAML item collection (an `examples/*.yaml` list or one item) in the context of the target wiki (its item schemas, scope and universe): the same entity/relation rules apply except the filename-layout ones, a file entity shadowing a same-named wiki entity is reported (`entity.duplicate_name_in_wiki`) and skipped, and the file's findings join the same report
  - `python3 etc/probes/probe_pipeline.py --wiki meta_ontology_self_consistency` — checks the `meta_ontology_self_consistency` pipeline (example → discussion → concern/hypothesis/problem → relations) and the generated tables; writes `etc/probes/probe_pipeline.report.json`
  - `python3 etc/probes/probe_sat.py --wiki meta_ontology` — decides class/instance satisfiability in the monadic fragment the base `meta_ontology` wiki uses (`subclassOf`, `disjointWith`, `disjointUnionOf`, `sameIdentityAs`, `instanceOf`) and names minimal blame files when a class is unsatisfiable; stdout only
- each probe takes an optional repository root as its first argument
- all probes always exit 0 — they are review tools, not a CI gate; to gate, fail when the counts of chosen finding codes are non-zero
- finding codes are grouped as `io.*`, `yaml.*`, `config.*`, `schema.*`, `entity.*`, `relation.*`, `sem.*` (documented in `etc/probes/README.md`)

### Shared corpus library

- `lib/wiki_corpus.py` — the generic corpus engine: wiki loading, scope resolution, the subclass/instance edge maps, the schema stacks, the attribute expansion (an entity's own values plus every missing value of its parents, nearest first, idempotent — `expanded_essential_attributes`, `expanded_accidental_attributes`), the raw attribute accessors (`essential_attributes_of`, `accidental_attributes_of`, and `meta_of` for the own-only `meta` map) and the path-level attribute-map diff (`diff_maps`)
- both tools use it: `etc/entity_ctl.py` is its CLI, and `etc/probes/probe_corpus.py` calculates the effective values of `essentialAttributes` (the identification commitment flag) with the same expansion code and reads both attribute maps through the same accessors

### Entity control utility

- `etc/entity_ctl.py` is a read-only inspection utility for entity items (stdout only):
  - `python3 etc/entity_ctl.py expand '<entity>' [--format yaml|json] [--wiki <wiki>] [--root <path>]` — prints the entity with its collected schema stack and parameter values (including the expanded `essentialAttributes` and `accidentalAttributes`, both inherited along the parent chains: a class from its `subclassOf` superclasses, an instance from its `instanceOf` classes and their superclasses, own values never overwritten; and the own-only `meta`, never inherited) and the derived `isClass` field (`true` for a class, `false` for an instance; omitted for relation items)
  - `python3 etc/entity_ctl.py get_classes '<entity>' [--format yaml|json] [--wiki <wiki>] [--root <path>]` — prints the transitive superclass names of the entity as a sorted array (the entity itself is not included)
  - `python3 etc/entity_ctl.py is_class '<entity>' [--format yaml|json] [--wiki <wiki>] [--root <path>]` — prints the one-field object `{"isClass": <bool>}` (a YAML mapping by default, or JSON): `true` for a class (not the domain of any `instanceOf` item in scope), `false` for an instance; the same decision as `expand`'s `isClass` field, via `lib/wiki_corpus.py`'s `is_class_entity`
  - `python3 etc/entity_ctl.py get_relations '<entity>' [--format yaml|json] [--wiki <wiki>] [--root <path>]` — prints a mapping (a YAML mapping by default, or JSON) of relation type name to the range entity name of every relation item whose `domain` contains the entity; the relation set is the effective one (schema extension is subsumption for relation items: an item declared with `conceptuallyContainedIn_schema` contributes both `conceptuallyContainedIn` and `partOf`, one declared with `hasConceptualPart_schema` contributes `hasConceptualPart` and `hasPart`); a relation type with several distinct range entities maps to the sorted list of the names; for a class entity the implicit default `subclassOf entity` edge is added to the `subclassOf` value (merged with any explicit `subclassOf` ranges), while an instance gets no such edge and `entity` itself gets no self-loop
  - `python3 etc/entity_ctl.py diff '<left>' '<right>' [--format yaml|json] [--wiki <wiki>] [--root <path>]` — prints the path-level diff of the two entities' expanded `essentialAttributes`, expanded `accidentalAttributes` and own-only `meta` as `essentialAttributes`/`accidentalAttributes`/`meta` × `left`/`right`/`common` (all nine always present, an empty section as an empty map): a key present on one side only goes to that side, a nested map present on both sides is split recursively, an equal shared value is `common`, and a same path with differing values goes to both `left` and `right` with the respective value
  - the commands also take items from a file: `--file <items.yaml> --wiki <wiki>` reads every item of the YAML file (an `examples/*.yaml` list or one single item); the target item of `expand`/`get_classes` must be a file item (`expand` accepts relation items too), while the `is_class` target and the `get_relations` entity take a file entity item with a wiki entity of the `--wiki` scope as the fallback for a name the file does not hold; all the file's `subclassOf`/`instanceOf` items join the class graph, the file's relation items join the `get_relations` relation set, and a file item takes precedence over a same-named wiki entity; `diff` does not take `--file`: each side takes its own optional `--left-file <items.yaml>`/`--right-file <items.yaml>` (with the single required `--wiki`), where a file entity item takes precedence for that side, a side its file does not hold falls back to a wiki entity of the `--wiki` scope, a relation item of a side's file is not a diff side, and each side's file items join only that side's class graph (so the two files may hold same-named items as two different sides)
  - the instance channel: for an instance (an `instanceOf` domain), `expand` and `diff` merge the expanded `essentialAttributes` and the expanded `accidentalAttributes` of its `instanceOf` classes into the instance's own ones (never overwriting), and `expand` appends the `instanceOfClass` field — the instance's single `instanceOf` class name, or the sorted list of the names when there are several; the own-only `meta` is not merged (it is the instance's own map); `get_classes` lists its `instanceOf` classes plus their superclasses; `is_class` reports `false`; instances are exempt from the default `subclassOf entity` rule

### Relation control utility

- `etc/relation_ctl.py` is a read-only inspection utility for relation items (stdout only):
  - `python3 etc/relation_ctl.py diff '<left>' '<right>' [--format yaml|json] [--wiki <wiki>] [--root <path>]` — prints the path-level diff of the two relation items' expanded values as the flat sections `left`/`right`/`common` (all three always present, an empty one as an empty map): the diffed map of a side is the whole expanded relation item — its own data plus the collected `schema` stack and every parameter value inherited from it (the same expansion `etc/entity_ctl.py expand` applies to a relation item; a relation item has no parent chains and no attribute containers, so no class graph is involved), so `name` lands in `left`/`right` and `kind` in `common`; a key present on one side only goes to that side, a nested map present on both sides is split recursively, an equal shared value is `common`, and a same path with differing values goes to both `left` and `right` with the respective value
  - each side is a relation item located by name across the `relations/{relation_type}/` folders: without `--wiki` the name is searched over every non-`*_translation` wiki with the `meta_ontology` preference (a name held by several wikis is an ambiguity error); with `--wiki` the scope is that wiki plus its config-linked wikis (a name held by several scope wikis is a duplicate error); the schema registry of a side is its holding wiki's
  - the command also takes the sides from files: `--left-file <items.yaml>`/`--right-file <items.yaml>` with the single required `--wiki` (each side file optional) — a relation item of the side's file takes precedence for that side, a name the file holds only as an entity item is an error (an entity item is not a relation side), and a side its file does not hold falls back to the wiki relation item of the `--wiki` scope

## Primary Item Schema Rules

- all schemas are strict to follow
- `kind` in a schema item specifies the type of item and must be exactly `entity` (for an entity schema) or `relation` (for a relation schema)
- Every item inherits attribute values from its schema
- Attribute values are **idempotent** - no overwrites allowed (it's allowed to overwrite undefined values)
- Schema extension is allowed (without overwriting of existing defined attribute values)
- Schema extension is subsumption for relation items: an item declared with an extending relation schema also asserts the extended relation (e.g. `a conceptuallyContainedIn b` entails `a partOf b`; `b hasConceptualPart a` entails `b hasPart a`), so the generic relation item is not duplicated alongside the specific one

### No calculable text

- item text (`description`, annotations) must not restate data that can be calculated from the item's own structured data; such text is a duplicate and must be omitted
- calculable data: for a relation schema or relation item — `domain`/`range`, `domainGuard`/`rangeGuard`, `isSymmetric`/`isTransitive`/`isFunctional`/`isInverseFunctional`, `aggregationType`, `extends`; for an entity item — already-declared essential/accidental attribute values and relations
- therefore `Domain: …` / `Range: …` labels, `Extends {schema}` sentences, guard-level statements, boolean-flag prose (non-symmetric / non-transitive / non-functional) and `aggregationType` prose (`AGGREGATION: union`) must not be written
- item text must not cite line numbers of corpus files (`{file}.yaml:NN`): a line number is calculated from the file and goes stale on every edit; cite the item name instead
- keep only what cannot be derived from the item's structured data: semantics, unverified guards/axioms, modeling conventions, examples and rationale
- guard prose is kept only for an unverified guard — a guard no probe checks; a guard checked by `etc/probes/probe_corpus.py` (e.g. `domainGuard`/`rangeGuard`, the whole/part abstraction-level guard, the `instanceOf` range guard) or by `etc/probes/probe_pipeline.py` (the `concernHasHypothesis` content-presence guard) must not be restated in the description, because the probe owns and enforces it
- authoring guidance only; not enforced by `etc/probes/` (apply by hand)

### `meta_ontology_self_consistency` pipeline

- the pipeline is: example (`examples/*.yaml`) → discussion (`generated_docs/example_discussion/NNN.md`) → `concern`, `hypothesis`, `problem` entities → relations
- the discussion frontmatter (`concerns[].byProblems[]`) is the source of truth for the concern → problem links: `isEscalated: true` means an `escalates` relation, `false` means `notEscalates`; a missing flag defaults to `true` (a `byProblem` states that the concern gives rise to the problem)
- regenerate the `relations/escalates/` and `relations/notEscalates/` items from the frontmatter, and backfill missing flags, with:
  - `python wikis/meta_ontology_self_consistency/etc/generate_pipeline_relations.py`
