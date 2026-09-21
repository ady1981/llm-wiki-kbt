# Schema-based Wiki knowledge bases  

## Structure

Wiki knowledge bases:
- `wikis/meta_ontology` - a folder with a schema-based proto-ontology wiki inspired an ontological method with the three most primary categories: entity (a Being, Ideal or Real), attribute of a Being and relation between Beings. We use the only items with two primary `kind`s (`entity` and `relation`) and the schema items to specify `entity` and `relation` schemas. Entity's attribute is considered as an attribute inside the entity and therefore the attributes should be specified in the extra entities schemas as a part of essential or accidental attributes.
- `wikis/{wiki}` - a folder with an extensible ontology-based wiki about `{wiki}` strictly considered under the `meta_ontology` and the `{wiki}` perspective of consideration

A wiki `wikis/{wiki}` folder consist of:
- `wiki_config.yaml` - a configuration file for this wiki to specify: 
  - path links to the wiki item schemas
  - filename of perspective of consideration instance entity for this wiki
- `entities/*.yaml`: important entity files with its attributes for this wiki under specified perspective of consideration for this wiki. The entity relations are only in the `relations` folder (see below)
- `entities/* perspective of consideration.yaml` - the instance entity of perspective of consideration entity for this wiki 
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

### Merging same-named entities across wikis

- a same-named entity in different wikis denotes the same concept (the same `entity` under the same perspective of consideration)
- a derived wiki may not overwrite attribute values already defined by the base wiki (`wikis/meta_ontology`); attribute values are idempotent (see below)
- a derived wiki may add accidental/annotative attributes that the base wiki does not define. `name_translation` in `wikis/meta_ontology_russian_translation` is such an attribute: a `translatedEntity_schema` item re-declares the base entity solely to attach the localized name, and this is a non-conflicting extension, not a redefinition
- an entity that is not a same-named restatement of a base entity is a new entity of the derived wiki and must be linked to the base ontology explicitly (e.g. by `subclassOf` or `instanceOf`)

### `meta_ontology_self_consistency` pipeline

- the pipeline is: example (`examples/*.yaml`) → discussion (`generated_docs/example_discussion/NNN.md`) → `concern`, `hypothesis`, `problem` entities → relations
- the discussion frontmatter (`concerns[].byProblems[]`) is the source of truth for the concern → problem links: `isEscalated: true` means an `escalates` relation, `false` means `notEscalates`; a missing flag defaults to `true` (a `byProblem` states that the concern gives rise to the problem)
- regenerate the `relations/escalates/` and `relations/notEscalates/` items from the frontmatter, and backfill missing flags, with:
  - `python wikis/meta_ontology_self_consistency/etc/generate_pipeline_relations.py`

## Primary Item Schema Rules

- all schemas are strict to follow
- `kind` in a schema item specifies the type of item and must be exactly `entity` (for an entity schema) or `relation` (for a relation schema)
- Every item inherits attribute values from its schema
- Attribute values are **idempotent** - no overwrites allowed (it's allowed to overwrite undefined values)
- Schema extension is allowed (without overwriting of existing defined attribute values)
- Schema extension is subsumption for relation items: an item declared with an extending relation schema also asserts the extended relation (e.g. `a conceptuallyContainedIn b` entails `a partOf b`; `b hasConceptualPart a` entails `b hasPart a`), so the generic relation item is not duplicated alongside the specific one
