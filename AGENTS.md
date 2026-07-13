# LLM Wiki

## Project Structure

1. `wikis/meta_ontology` folder: a foundational knowledge base of concepts in the logical perspective for analysis of language meaning. It consists of the folders:
  - `entities` folder: entity concepts as files in YAML format with `description` field
  - `relations` folder: entity relations as files in YAML format.
2. `elementary/meta_ontology/ontology_schema.yaml` file: the ontology schema (meta-ontology) to specify the `entities` and `relations` for the knowledge base.
3. `elementary/meta_ontology_extra_relations/ontology_schema.yaml` file: the extra relation for an ontology schema
4. `elementary/ontology_examples/*.yaml` files: the example items for the meta-ontology
5. `logs.md` file: append only list with all the agent operations in the `entities` and `relations` folder.

## Agent Permissions

Write operations are **only** allowed in these destinations:
- in `wikis/*/entities` folder:
  - create extra entity according to the meta-ontology schema
  - append extra key and value according to the meta-ontology schema
  - fix errors in entities 
- in `wikis/*/relations` folder:
  - create extra relation according to the meta-ontology schema
  - delete error relation
- `logs.md` file: append only writes 

"read" operations are allowed as usual.
