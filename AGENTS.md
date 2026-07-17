# Schema-based semantical Wiki knowledge bases  

## Structure

Wiki knowledge bases:
- `wikis/meta_ontology/*` - foundational wiki with meta-knowledge. Should be used in any other wiki
- `wikis/<context_name>/*` - a wiki on `<context_name>`

A Wiki knowledge base consist of:
- `entities`: list of important entities in this context knowledge   
- `relations`: list of relations between entities in this context knowledge
- `examples`: list of typical examples
- `ontology_schema_config.yaml` - optional configuration for the schema of this wiki  

All wiki should use the foundational schemas:
- `wikis_ontology_schema/foundational_schema.yaml`
- `wikis_ontology_schema/extra_relations_ontology_schema.yaml`

## Core Schema Rules

- Every item inherits attribute values from its schema
- Attribute values are **idempotent** - no overwrites allowed
- `kind` must be exactly `'entity'` or `'relation'`
- Schema extension is allowed; new attributes cannot be introduced outside schema

## Entity Schema Requirements

- Must have `name` OR `constructedNameTemplate` (see examples in existing entities if available)
- Must have `description`: bullets of text in Markdown with all important information in the specified perspective of consideration
- Must have `definition`: compact definition of the entity within the specified perspective of consideration (should be corresponded to the entity essential features)

## Relation Schema Requirements

- Must have `domain` and `range` (arrays of entity names)
- May have: `isTransitive`, `isSymmetric`, `isFunctional`, `isInverseFunctional` or other relation features (see the full schema specification)

## Relation Types

See full relation specification (`relation_schema` and derived relation schemas) in:
- `wikis_ontology_schema/foundational_schema.yaml`
- `wikis_ontology_schema/extra_relations_ontology_schema.yaml`
