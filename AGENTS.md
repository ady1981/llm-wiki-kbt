# Schema-based Wiki knowledge bases  

## Structure

Wiki knowledge bases:
- `wikis/meta_ontology` - a folder with a foundational schema-based proto-ontology wiki inspired by Nicolai Hartmann's ontology with the three most primary categories: entity (a Being, Ideal or Real), attribute of a Being (entity's attribute schema) and relation between Beings. The fix to the Nicolai Hartmann's ontology in the `meta_ontology`: we use only items with two primary `kind`s (`entity` and `relation`) and consider entity's attribute as key inside the entity and therefore the attributes should be specified in the extra entities schemas (as part of essential or accidental attributes). Extra relation `kind`s should also be specified in the extra relation schemas
- `wikis/{wiki}` - a wiki folder about `{wiki}` strictly considered under the `meta_ontology` and the `{wiki}` perspective of consideration  

An ontology-based wiki `wikis/{wiki}` folder consist of:
- `wiki_config.yaml` - a configuration file for this wiki to specify: 
  - path links to the wiki item schemas
  - filename of perspective of consideration instance entity for this wiki
- `entities/*.yaml`: important entity files with its attributes for this wiki under specified perspective of consideration for this wiki. The entity relations are only in the `relations` folder (see below)
- `entities/* perspective of consideration.yaml` - the instance entity of perspective of consideration entity for this wiki 
- `relations/{relation_type}/*.yaml`: a list of `{relation_type}` relations between entities in this Wiki (`relation_type` example: `subclassOf` for the `subclassOf_schema` relation schema)
- `schemas/*.yaml`: extra relation schemas and entity schemas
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
