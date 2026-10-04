#!/usr/bin/env python3
"""Shared schema-specification helpers for the schema/item specification probes.

These functions validate *schema items* against the schema language the
repository states about itself (the `item_schema`, `entity_schema` and
`relation_schema` rules of `wikis/meta_ontology/schemas/primary_schema.yaml`):

- a schema item is a mapping with a unique `_schema` name;
- `extends` must resolve within the loaded schema set and be kind-consistent;
- the root keys of a schema item are limited to the attributes declared by the
  `extraItemSchemaRules` of its own and its ancestors' schema items (the
  inherited-value keys, the container keys);
- an entity schema item's `JSONSchema` container may only refine
  `essentialAttributes`, `accidentalAttributes` and `meta` and may not declare
  any other root attribute name of an entity item;
- a relation schema item's `relationJSONSchema` container is the closed-world
  declaration of the relation item attribute names;
- a child schema item must not contradict an inherited value key (idempotence).

The language key sets are derived from the loaded registry by `language_sets`
(the root items of `primary_schema.yaml` are the declaration: `item_schema`
rule attributes, `entity_schema` `JSONSchema` properties, `relation_schema`
rule attributes); the module constants are the fallback for runs where those
root items are absent (standalone `--schema-file`).

Both `probe_schema_spec.py` and `probe_item_spec.py` (for schema-form entries
of an item collection) use this module.
"""
try:
    import yaml
except ImportError:  # pragma: no cover - the probe reports this itself
    yaml = None

try:
    from jsonschema import Draft202012Validator
except ImportError:  # pragma: no cover - the probe reports this itself
    Draft202012Validator = None


# Fallback mirrors of the language declaration in
# `wikis/meta_ontology/schemas/primary_schema.yaml`, used by `language_sets`
# only when the defining root item is absent from the registry (standalone
# `--schema-file` runs); keep them in sync with that file.

# the canonical root attribute names of an entity item
# (fallback mirror of the `entity_schema` `JSONSchema` properties)
ENTITY_ROOT_KEYS = {
    "name", "constructedNameTemplate", "kind", "schema", "definition",
    "description", "essentialAttributes", "accidentalAttributes", "meta",
}
# structural keys and container keys of any schema item
# (fallback mirror of the `item_schema` rule attributes)
SCHEMA_ITEM_KEYS = {
    "name", "extends", "kind", "description", "extraItemSchemaRules",
    "JSONSchema", "relationJSONSchema", "name_translation",
}
# value keys a relation schema item may carry as item defaults
# (fallback mirror of the `relation_schema` rule attributes minus the
# schema-item keys)
RELATION_VALUE_KEYS = {
    "domain", "range", "domainGuard", "rangeGuard", "isTransitive",
    "isSymmetric", "isFunctional", "isInverseFunctional", "aggregationType",
}
# the only names an *extending* entity schema item may refine in its JSONSchema.
# Policy constant, hard-coded deliberately: the restriction is stated in prose
# (the `entity_schema` JSONSchema rule description in `primary_schema.yaml`,
# AGENTS.md §3 "Entity schema containers") and is not machine-readable in the
# schema language, so it is not derived from the registry.
ENTITY_REFINABLE_KEYS = {"essentialAttributes", "accidentalAttributes", "meta"}

RULE_TYPES = {"hasAttribute", "mustHaveAttribute"}
RULE_KEYS = {"ruleType", "ruleParameters", "description", "example"}
RULE_PARAM_KEYS = {"attribute", "JSONSchema", "description"}


def load_yaml(path):
    with open(path, "r", encoding="utf-8") as fh:
        return yaml.safe_load(fh)


def load_schema_registry(files, add, label=str):
    """Load a name -> schema-item registry from modular schema files.

    Findings (`config.missing_schema_file`, `yaml.parse_error`,
    `schema.malformed_item`, `schema.duplicate_name`) are reported through
    `add(code, msg)`; `label` maps a file path to its message label.
    """
    from pathlib import Path
    registry = {}
    for fp in files:
        if not Path(fp).is_file():
            add("config.missing_schema_file", label(fp))
            continue
        try:
            data = load_yaml(fp)
        except Exception as e:
            add("yaml.parse_error", f"{label(fp)}: {str(e)[:200]}")
            continue
        if data is None:
            continue
        items = data if isinstance(data, list) else [data]
        for item in items:
            if not isinstance(item, dict) or "name" not in item:
                add("schema.malformed_item", f"{label(fp)}: {str(item)[:80]}")
                continue
            name = item["name"]
            if name in registry:
                add("schema.duplicate_name", f"{name}: {registry[name]['__file']} and {label(fp)}")
                continue
            item["__file"] = label(fp)
            registry[name] = item
    return registry


def chain_of(registry, name):
    """Nearest-first schema chain of `name` within `registry` (stops on a gap)."""
    chain, seen, cur = [], set(), name
    while cur and cur not in seen:
        seen.add(cur)
        item = registry.get(cur)
        if not isinstance(item, dict):
            break
        chain.append(cur)
        cur = item.get("extends")
    return chain


def resolved_value(registry, chain, key):
    for name in chain:
        item = registry.get(name)
        if isinstance(item, dict) and item.get(key) is not None:
            return item[key]
    return None


def iter_rules(schema_item):
    rules = schema_item.get("extraItemSchemaRules")
    return rules if isinstance(rules, list) else []


def rule_attributes(rule):
    """Attribute names a rule declares; `oneOf` lists yield all alternatives."""
    if not isinstance(rule, dict):
        return None
    rp = rule.get("ruleParameters")
    if isinstance(rp, str):
        return [rp]
    if not isinstance(rp, dict):
        return None
    attr = rp.get("attribute")
    if isinstance(attr, str):
        return [attr]
    if isinstance(attr, dict) and isinstance(attr.get("oneOf"), list):
        return [a for a in attr["oneOf"] if isinstance(a, str)]
    return None


def declared_attrs(registry, name):
    """Union of the schema-item attribute names declared along the chain (incl. self)."""
    out = set()
    for schema_name in chain_of(registry, name):
        item = registry.get(schema_name) or {}
        for rule in iter_rules(item):
            attrs = rule_attributes(rule)
            if attrs:
                out.update(attrs)
    return out


def language_sets(registry):
    """Derive the schema-language key sets from the registry's root schema items.

    `primary_schema.yaml` declares the language: the `item_schema` rule
    attributes are the schema-item keys, the `entity_schema` `JSONSchema`
    properties are the canonical entity-item root attribute names, and the
    `relation_schema` rule attributes minus the schema-item keys are the
    relation value keys (which, with `kind`, form the inherited value keys a
    child schema item must not contradict). A set whose defining root item is
    absent from the registry falls back to its mirror constant, so standalone
    `--schema-file` runs without `primary_schema.yaml` keep working.
    """
    schema_item_keys = (set(declared_attrs(registry, "item_schema"))
                        if "item_schema" in registry else set()) \
        or set(SCHEMA_ITEM_KEYS)
    entity_schema = registry.get("entity_schema")
    js = entity_schema.get("JSONSchema") if isinstance(entity_schema, dict) else None
    props = js.get("properties") if isinstance(js, dict) else None
    entity_root_keys = (set(props) if isinstance(props, dict) and props else set()) \
        or set(ENTITY_ROOT_KEYS)
    relation_value_keys = ((declared_attrs(registry, "relation_schema") - schema_item_keys)
                           if "relation_schema" in registry else set()) \
        or set(RELATION_VALUE_KEYS)
    return {
        "schema_item_keys": schema_item_keys,
        "entity_root_keys": entity_root_keys,
        "relation_value_keys": relation_value_keys,
        "inherited_value_keys": relation_value_keys | {"kind"},
    }


def is_root_container_definer(registry, name, container):
    """True when no ancestor of `name` (self excluded) declares `container`."""
    chain = chain_of(registry, name)
    return not any(
        isinstance(registry.get(s), dict) and container in (registry.get(s) or {})
        for s in chain[1:]
    )


def check_json_schema(container):
    """Return None when `container` is a valid JSON Schema, else an error string."""
    if Draft202012Validator is None:
        return "jsonschema is not installed"
    try:
        Draft202012Validator.check_schema(container)
    except Exception as e:  # jsonschema.exceptions.SchemaError
        return str(e).splitlines()[0][:200]
    return None


def validate_schema_item(item, registry, add, file_label):
    """Validate one schema item; report findings through `add(code, msg)`."""
    sets = language_sets(registry)
    name = item.get("name")
    if not name:
        add("schema.malformed_item", f"{file_label}: {str(item)[:80]}")
        return
    if not str(name).endswith("_schema"):
        add("schema.name_without_suffix", f"{file_label}: {name}")
    ext = item.get("extends")
    if ext and ext not in registry:
        add("schema.extends_unresolved", f"{file_label}: {name} extends {ext}")
    kind = resolved_value(registry, chain_of(registry, name), "kind")
    if ext and kind not in ("entity", "relation"):
        add("schema.kind_unresolved", f"{file_label}: {name}")
    # root keys: only the schema-item attributes declared along the chain
    allowed = sets["schema_item_keys"] | declared_attrs(registry, name)
    if kind == "relation":
        allowed |= sets["relation_value_keys"]
    for key in item:
        if key.startswith("__"):
            continue
        if key not in allowed:
            add("schema.unknown_key", f"{file_label}: {name}.{key}")
    # rule well-formedness
    for rule in iter_rules(item):
        if not isinstance(rule, dict):
            add("schema.rule_malformed", f"{file_label}: {name}")
            continue
        for key in rule:
            if key not in RULE_KEYS:
                add("schema.rule_unknown_key", f"{file_label}: {name} rule key '{key}'")
        rt = rule.get("ruleType")
        if rt not in RULE_TYPES:
            add("schema.rule_unknown_type", f"{file_label}: {name} ruleType {rt!r}")
        rp = rule.get("ruleParameters")
        if isinstance(rp, dict):
            for key in rp:
                if key not in RULE_PARAM_KEYS:
                    add("schema.rule_unknown_param_key", f"{file_label}: {name} rule parameter key '{key}'")
        if rt == "mustHaveAttribute" and not rule_attributes(rule):
            add("schema.must_have_without_attribute", f"{file_label}: {name}")
    # container checks
    js = item.get("JSONSchema")
    if js is not None:
        if kind != "entity":
            add("schema.container_kind_mismatch", f"{file_label}: {name} carries JSONSchema but is not an entity schema")
        err = check_json_schema(js) if isinstance(js, dict) else "not a mapping"
        if err:
            add("schema.invalid_container", f"{file_label}: {name} JSONSchema: {err}")
        if isinstance(js, dict):
            props = js.get("properties")
            if isinstance(props, dict):
                for pk in props:
                    if pk not in sets["entity_root_keys"]:
                        add("schema.unknown_entity_root_key", f"{file_label}: {name} JSONSchema.properties.{pk}")
                    elif pk not in ENTITY_REFINABLE_KEYS \
                            and not is_root_container_definer(registry, name, "JSONSchema"):
                        add("schema.entity_root_refinement",
                            f"{file_label}: {name} may only refine {sorted(ENTITY_REFINABLE_KEYS)}, not {pk}")
            if is_root_container_definer(registry, name, "JSONSchema") and js.get("additionalProperties") is not False:
                add("schema.container_not_closed", f"{file_label}: {name} root JSONSchema is not closed")
    rjs = item.get("relationJSONSchema")
    if rjs is not None:
        if kind != "relation":
            add("schema.container_kind_mismatch", f"{file_label}: {name} carries relationJSONSchema but is not a relation schema")
        err = check_json_schema(rjs) if isinstance(rjs, dict) else "not a mapping"
        if err:
            add("schema.invalid_container", f"{file_label}: {name} relationJSONSchema: {err}")
        if isinstance(rjs, dict) and is_root_container_definer(registry, name, "relationJSONSchema") \
                and rjs.get("additionalProperties") is not False:
            add("schema.container_not_closed", f"{file_label}: {name} root relationJSONSchema is not closed")
    # idempotency: a child must not overwrite an inherited value
    chain = chain_of(registry, name)
    for key in sets["inherited_value_keys"]:
        if key in item:
            for anc_name in chain[1:]:
                anc = registry.get(anc_name) or {}
                if key in anc and anc[key] != item[key]:
                    add("schema.overwrites_inherited_value",
                        f"{file_label}: {name}.{key}={item[key]!r} overwrites {anc_name}.{key}={anc[key]!r}")
                    break
