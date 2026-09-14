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

## Primary Item Schema Rules

- all schemas are strict to follow
- `kind` in a schema item specifies the type of item and must be exactly `entity` (for an entity schema) or `relation` (for a relation schema)
- Every item inherits attribute values from its schema
- Attribute values are **idempotent** - no overwrites allowed (it's allowed to overwrite undefined values)
- Schema extension is allowed (without overwriting of existing defined attribute values)
