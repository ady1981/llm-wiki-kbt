# Schema-based Wiki knowledge bases  

## Structure

Wiki knowledge bases:
- `wikis/meta_ontology` - a foundational meta-knowledge wiki inspired by Nicolai Hartmann's ontology with the only three most primary categories: `entity` (a Being, Ideal or Real), entity's `attribute` (attribute of a Being) and `relation` (relation between Beings). Should be used in any other wiki.
- `wikis/{context_name}` - a wiki about `{context_name}`.

A Wiki knowledge base consist of:
- `entities/*.yaml`: important entities with its attributes for this Wiki under specified `perspective of consideration` for this wiki. The entity relations are only in the `relations` folder (see below).  
- `entities/* perspective of consideration.yaml` - the instance entity of perspective of consideration entity for this wiki. 
- `relations/<relation_schema_name>/*.yaml`: a list of `<relation_schema_name>` relation between entities in this Wiki (`relation_schema_name` example: `subclassOf`).
- `examples/*.yaml`: a list of typical examples.
- `ontology_schema_config.yaml` - a configuration file for the entities schemas to use in this wiki.  

### Important takeaways

- all existing wikis are in the directories:
  - `wikis/*` 
- all common item schemas are in the files:
  - `wikis_ontology_schema/primary_schema.yaml`
  - `wikis_ontology_schema/extra_*_schema.yaml`
- all common ontology entities are in the files:
  - `wikis/meta_ontology/entities/*.yaml`
- all common ontology entity relations are in the files:
  - `wikis/meta_ontology/relations/{relation_type}/*.yaml` (the `{relations_type}` is the name of the relation schema without `_schema` suffix)
- all `{wiki}` entities are in the files:
  - `wikis/{wiki}/entities/*.yaml`
- all `{wiki}` entity relations are in the files:
  - `wikis/{wiki}/relations/{relation_type}/*.yaml` (the `{relations_type}` is the name of the relation schema without `_schema` suffix)

## Core Item Schema Rules

- `kind` specifies the type of item and must be exactly `entity` or `relation`
- Every item inherits attribute values from its schema
- Attribute values are **idempotent** - no overwrites allowed
- Schema extension is allowed (without overwriting of existing attribute values)

## Entity Schema Requirements

- Must have `name` OR `constructedNameTemplate` (see in the `examples` if available)
- Must have `description`: bullets of text in Markdown with all important information in the specified perspective of consideration (see instance of perspective of consideration in a Wiki `entities` folder and read the file on demand)
- Must have `definition`: compact definition of the entity within the specified perspective of consideration (should be corresponded to the entity essential features)

## Relation Schema Requirements

- Must have `domain` and `range` (arrays of entity names)
- May have: `isTransitive`, `isSymmetric`, `isFunctional`, `isInverseFunctional` or other relation features (see the full schema specification)

## Relation Types

See full relation specification in (read the files on demand):
- `wikis_ontology_schema/primary_schema.yaml`
- `wikis_ontology_schema/extra_relations_schema.yaml`
