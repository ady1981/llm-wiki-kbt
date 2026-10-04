"""Generic corpus engine for the schema-based wiki knowledge bases.

Both repository tools build on this module: `etc/entity_ctl.py` is its CLI,
and `etc/probes/probe_corpus.py` calculates the effective values of
`essentialAttributes` and `accidentalAttributes` with the same code
(`expanded_essential_attributes` and the attribute accessors below).

Diff objects
------------
An *entity diff object* is the path-level diff of two entities' expanded
`essentialAttributes`, expanded `accidentalAttributes` and own-only `meta`
as the three sections `essentialAttributes`, `accidentalAttributes` and
`meta`, each with the `left`, `right` and `common` sub-fields (all nine always
present, an empty one an empty map). A *relation diff object* is the
path-level diff of two relation items' whole expanded maps as the flat
sections `left`, `right` and `common`. `entity_diff` and `relation_diff` build
them over `diff_maps`; the side builders (`entity_diff_side`,
`relation_diff_side`) resolve and expand one side, and a `None` side name is
the empty object `{}` (every value of the other side goes to that side only).
The two CLIs (`etc/entity_ctl.py diff`, `etc/relation_ctl.py diff`) and
`etc/wiki_ctl.py diff_file` all call these builders, so there is exactly one
implementation of each diff object.

The instance channel
--------------------
An instance (the domain of an `instanceOf` item) is linked to its
`instanceOf` classes by the same edge map the `subclassOf` items use: the
`instanceOf` edges live in `edges`, so the parents of an instance are its
`instanceOf` classes and every parent-chain walk reaches them uniformly.
Instances get no default `subclassOf entity` edge.

Semantics of the attribute calculation
--------------------------------------
- `essentialAttributes` are inherited transitively along the parent chains
  (see the `subclass essential attribute inheritance axiom`): an entity
  starts from its own values and gains every missing value of its parents,
  nearest first; nested maps are deep-merged and a defined value is never
  overwritten (idempotence). `expanded_essential_attributes` is that
  calculation; `inherited_essential_attributes` binds it to a wiki scope.
- `accidentalAttributes` are inherited by the same expansion: an entity's
  expanded accidental attributes are its own values plus every missing
  value of its parents, nearest first — a class gains the accidentals of
  its `subclassOf` superclasses, an instance the accidentals of its
  `instanceOf` classes and their superclasses
  (`expanded_accidental_attributes`; `inherited_accidental_attributes`
  binds it to a wiki scope). The raw accessor `accidental_attributes_of`
  stays own-only — the probes read the declared values through it.
- `meta` is own-only: it holds the entity item's item-level meta parameters
  (`entityNamespace`, `admitsDirectInstances`) and is never inherited along
  the parent chains. The raw accessor `meta_of` returns the declared map,
  and `build_expanded` appends it verbatim.
- `diff_maps` splits two attribute maps into the left-only, right-only and
  common parts at path level: a key present on one side only goes to that
  side, a nested map present on both sides is split recursively, an equal
  shared value is common, and a same path with differing values goes to
  both sides with the respective value.
- `build_expanded` appends the derived `isClass` field to an entity item:
  `true` for a class (any entity that is not an instance) and `false` for an
  instance (the domain of an `instanceOf` item); relation items do not get it.
  `is_class_entity` is the shared class/instance decision, used both by
  `build_expanded` and by the `is_class` CLI command.
- `*_translation` wikis are out of scope of the CLI helpers.
"""
import copy
import sys
from pathlib import Path

import yaml

BASE = "meta_ontology"
DEFAULT_SUPERCLASS = "entity"
TRANSLATION_SUFFIX = "_translation"
IDENTIFICATION_FLAG = "isIdentifiedByEssentialAttributes"
INHERITABLE_KEYS = (
    "kind",
    "domain",
    "range",
    "domainGuard",
    "rangeGuard",
    "isTransitive",
    "isSymmetric",
    "isFunctional",
    "isInverseFunctional",
    "aggregationType",
)


class CorpusError(Exception):
    pass


def load_yaml(path):
    try:
        with Path(path).open("r", encoding="utf-8") as fh:
            return yaml.safe_load(fh)
    except OSError as e:
        raise CorpusError(f"cannot read {path}: {e}")
    except yaml.YAMLError as e:
        raise CorpusError(f"cannot parse {path}: {str(e)[:200]}")


def is_translation(wiki_name):
    return wiki_name.endswith(TRANSLATION_SUFFIX)


def load_wikis(root):
    wikis = {}
    wdir = Path(root) / "wikis"
    if not wdir.is_dir():
        raise CorpusError(f"no wikis directory under {root}")
    for d in sorted(wdir.iterdir()):
        if not d.is_dir():
            continue
        cfg_file = d / "wiki_config.yaml"
        config = load_yaml(cfg_file) if cfg_file.exists() else {}
        if not isinstance(config, dict):
            config = {}
        entities = {}
        ed = d / "entities"
        if ed.is_dir():
            for f in sorted(ed.glob("*.yaml")):
                data = load_yaml(f)
                if not isinstance(data, dict):
                    continue
                nm = data.get("name", f.stem)
                if nm in entities:
                    raise CorpusError(
                        f"duplicate entity '{nm}' in wiki '{d.name}': "
                        f"{entities[nm]['file']} and {f}"
                    )
                entities[nm] = {"data": data, "file": f, "wiki": d.name}
        wikis[d.name] = {"dir": d, "config": config, "entities": entities}
    return wikis


def resolve_file_path(root, value):
    path = Path(value)
    if path.is_file():
        return path
    rooted = Path(root) / value
    if rooted.is_file():
        return rooted
    raise CorpusError(f"file '{value}' not found (tried '{path}' and '{rooted}')")


def load_file_items(path):
    """Every item of a `--file`: a YAML list of items or one single item."""
    path = Path(path)
    data = load_yaml(path)
    items = [data] if isinstance(data, dict) else data
    if not isinstance(items, list):
        raise CorpusError(f"file '{path}' must hold a YAML list of items or one item")
    items_map, entities, relations = {}, {}, {}
    for item in items:
        if not isinstance(item, dict) or "name" not in item:
            raise CorpusError(f"file '{path}' holds an item without a name")
        name = str(item["name"])
        kind = item.get("kind")
        if kind not in ("entity", "relation"):
            raise CorpusError(
                f"file '{path}': item '{name}' has kind {kind!r}, expected 'entity' or 'relation'"
            )
        if name in items_map:
            raise CorpusError(f"duplicate item name '{name}' in file '{path}'")
        items_map[name] = item
        if kind == "entity":
            entities[name] = item
        else:
            relations[name] = item
    return {"path": path, "items": items_map, "entities": entities, "relations": relations}


def add_subclass_edges(item, edges):
    domain = item.get("domain")
    superclasses = item.get("range") or item.get("superclass")
    if not isinstance(domain, list) or not isinstance(superclasses, list):
        return
    for child in domain:
        edges.setdefault(str(child), set()).update(str(p) for p in superclasses)


def add_instance_edges(item, edges, instances, instance_edges):
    domain = item.get("domain")
    if not isinstance(domain, list):
        return
    ranges = item.get("range")
    for child in domain:
        instances.add(str(child))
        if isinstance(ranges, list):
            edges.setdefault(str(child), set()).update(str(r) for r in ranges)
            instance_edges.setdefault(str(child), set()).update(str(r) for r in ranges)


def scoped_subclass_map(wikis, scope, file_items=None):
    """Edge maps of the scope: merged parent edges, `instanceOf` edges and instances.

    The first map links each entity name to its direct parents in scope:
    explicit `subclassOf` items plus the AGENTS.md default rule: every class
    entity is a subclass of `entity` by default. An instance (the domain of
    an `instanceOf` item) is linked to its `instanceOf` classes instead — it
    gets no default edge, and the `instanceOf` edges let both `expand` and
    `get_classes` walk from the instance up its class chain.
    The second map links each instance to its `instanceOf` classes only;
    `expand` uses it to append the `instanceOfClass` field of an instance.
    The third value is the set of instance names (the domains of the
    `instanceOf` items, with or without a `range`); `expand` uses it to
    calculate the `isClass` field of an entity.
    The items of a `--file` join the wiki items of the scope; a file item
    takes precedence over a same-named wiki entity in data lookups.
    """
    edges, instance_edges, instances = {}, {}, set()
    for wname in scope:
        wdir = wikis[wname]["dir"]
        sdir = wdir / "relations" / "subclassOf"
        if sdir.is_dir():
            for f in sorted(sdir.glob("*.yaml")):
                data = load_yaml(f)
                if isinstance(data, dict):
                    add_subclass_edges(data, edges)
        idir = wdir / "relations" / "instanceOf"
        if idir.is_dir():
            for f in sorted(idir.glob("*.yaml")):
                data = load_yaml(f)
                if isinstance(data, dict):
                    add_instance_edges(data, edges, instances, instance_edges)
    if file_items is not None:
        for item in file_items["relations"].values():
            schema = item.get("schema")
            rtype = schema[:-7] if isinstance(schema, str) and schema.endswith("_schema") else schema
            if rtype == "subclassOf":
                add_subclass_edges(item, edges)
            elif rtype == "instanceOf":
                add_instance_edges(item, edges, instances, instance_edges)
    for wname in scope:
        for name in wikis[wname]["entities"]:
            if name != DEFAULT_SUPERCLASS and name not in instances:
                edges.setdefault(name, set()).add(DEFAULT_SUPERCLASS)
    if file_items is not None:
        for name in file_items["entities"]:
            if name != DEFAULT_SUPERCLASS and name not in instances:
                edges.setdefault(name, set()).add(DEFAULT_SUPERCLASS)
    return edges, instance_edges, instances


def entity_in_scope(name, scope, wikis, file_entities=None):
    if file_entities is not None and name in file_entities:
        return file_entities[name]
    for wname in scope:
        ent = wikis[wname]["entities"].get(name)
        if ent is not None:
            return ent["data"]
    return None


def deep_merge_missing(dst, src):
    """Add `src` values absent from `dst`; recurse into shared nested maps; never overwrite."""
    for key, value in src.items():
        if key not in dst:
            dst[key] = copy.deepcopy(value)
        elif isinstance(dst[key], dict) and isinstance(value, dict):
            deep_merge_missing(dst[key], value)


def diff_maps(left, right):
    """Split two attribute maps into the left-only, right-only and common parts.

    The split is path-level: a key present on one side only goes to that
    side; a nested map present on both sides is split recursively; a key
    present on both sides with equal values is common, and with differing
    values it goes to both sides with the respective value. The deep union
    of `left_only` with `common` is therefore `left`, and the deep union of
    `right_only` with `common` is `right`.
    """
    left_only, right_only, common = {}, {}, {}
    for key, value in left.items():
        if key not in right:
            left_only[key] = copy.deepcopy(value)
    for key, value in right.items():
        if key not in left:
            right_only[key] = copy.deepcopy(value)
    for key, lvalue in left.items():
        if key not in right:
            continue
        rvalue = right[key]
        if isinstance(lvalue, dict) and isinstance(rvalue, dict):
            sub_left, sub_right, sub_common = diff_maps(lvalue, rvalue)
            if sub_left:
                left_only[key] = sub_left
            if sub_right:
                right_only[key] = sub_right
            if sub_common:
                common[key] = sub_common
        elif lvalue == rvalue:
            common[key] = copy.deepcopy(lvalue)
        else:
            left_only[key] = copy.deepcopy(lvalue)
            right_only[key] = copy.deepcopy(rvalue)
    return left_only, right_only, common


def expanded_attribute_map(name, edges, lookup, attribute):
    """Entity's own `attribute` map plus every missing value of its parents (nearest first).

    The parents of a class are its `subclassOf` superclasses; the parents of
    an instance are its `instanceOf` classes (see the instance channel in
    the module docstring). `lookup` maps a name to its entity item, or None
    when the name is not an entity of the considered scope.
    """
    merged = {}
    own = lookup(name)
    if isinstance(own, dict) and isinstance(own.get(attribute), dict):
        merged = copy.deepcopy(own[attribute])
    seen, queue = {name}, sorted(edges.get(name, ()))
    while queue:
        parent = queue.pop(0)
        if parent in seen:
            continue
        seen.add(parent)
        pdata = lookup(parent)
        if isinstance(pdata, dict) and isinstance(pdata.get(attribute), dict):
            deep_merge_missing(merged, pdata[attribute])
        queue.extend(sorted(edges.get(parent, ())))
    return merged


def expanded_essential_attributes(name, edges, lookup):
    """Entity's own essential attributes plus every missing value of its parents (nearest first)."""
    return expanded_attribute_map(name, edges, lookup, "essentialAttributes")


def expanded_accidental_attributes(name, edges, lookup):
    """Entity's own accidental attributes plus every missing value of its parents (nearest first).

    The walk is the same as the essentials expansion (see the module
    docstring): a class gains the accidentals of its `subclassOf`
    superclasses, an instance the accidentals of its `instanceOf` classes
    and their superclasses; an existing value is never overwritten
    (idempotence). The raw accessor `accidental_attributes_of` stays
    own-only — the probes read the declared values through it.
    """
    return expanded_attribute_map(name, edges, lookup, "accidentalAttributes")


def inherited_essential_attributes(name, edges, scope, wikis, file_entities=None):
    """Expanded essential attributes of a wiki entity in its scope."""
    return expanded_essential_attributes(
        name, edges, lambda nm: entity_in_scope(nm, scope, wikis, file_entities)
    )


def inherited_accidental_attributes(name, edges, scope, wikis, file_entities=None):
    """Expanded accidental attributes of a wiki entity in its scope."""
    return expanded_accidental_attributes(
        name, edges, lambda nm: entity_in_scope(nm, scope, wikis, file_entities)
    )


def essential_attributes_of(item):
    """The item's own raw `essentialAttributes` map; `{}` when absent or not a mapping."""
    ea = item.get("essentialAttributes")
    return ea if isinstance(ea, dict) else {}


def accidental_attributes_of(item):
    """The item's own raw `accidentalAttributes` map; `{}` when absent or not a mapping."""
    aa = item.get("accidentalAttributes")
    return aa if isinstance(aa, dict) else {}


def meta_of(item):
    """The item's own raw `meta` map; `{}` when absent or not a mapping.

    `meta` is own-only: it is never inherited along the parent chains (see
    the module docstring), so no expansion function is provided for it.
    """
    meta = item.get("meta")
    return meta if isinstance(meta, dict) else {}


def identification_comparison_values(item):
    """Essential attribute values with the identification flag normalised away.

    The flag is effective on every compared entity, so it is not part of the
    comparison (AGENTS.md, `Entity identification by essential attributes`).
    """
    return {k: v for k, v in essential_attributes_of(item).items()
            if k != IDENTIFICATION_FLAG}


def identification_flag_in_effect(name, edges, lookup):
    """The identification flag value as expanded over the entity's parent chains."""
    return expanded_essential_attributes(name, edges, lookup).get(IDENTIFICATION_FLAG)


def wiki_root_of(path_str):
    parts = Path(path_str).parts
    if len(parts) >= 2 and parts[0] == "wikis":
        return parts[1]
    return None


def config_linked_wikis(primary, wikis):
    order, seen, queue = [], {primary["dir"].name}, [primary["config"]]
    while queue:
        config = queue.pop(0)
        if not isinstance(config, dict):
            continue
        for p in config.get("items_schema") or []:
            wname = wiki_root_of(p)
            if wname is None or wname in seen:
                continue
            seen.add(wname)
            if wname not in wikis or is_translation(wname):
                continue
            order.append(wname)
            queue.append(wikis[wname]["config"])
    return order


def schema_registry(root, primary):
    registry = {}
    for p in primary["config"].get("items_schema") or []:
        data = load_yaml(Path(root) / p)
        if not isinstance(data, list):
            continue
        for item in data:
            if isinstance(item, dict) and "name" in item and item["name"] not in registry:
                registry[item["name"]] = item
    return registry


def schema_chain(registry, first):
    chain, seen, cur = [], set(), first
    while cur and cur not in seen:
        seen.add(cur)
        item = registry.get(cur)
        if item is None:
            print(f"warning: schema '{cur}' is not declared by the wiki's items_schema", file=sys.stderr)
            break
        chain.append(cur)
        cur = item.get("extends")
    return chain


def inherited_values(chain, registry, data):
    fills = {}
    for name in chain:
        item = registry.get(name) or {}
        for key in INHERITABLE_KEYS:
            if key in item and key not in data and key not in fills:
                fills[key] = item[key]
    return fills


# the JSON Schema container key on a schema item, selected by the item kind
ITEM_SCHEMA_CONTAINER = {"entity": "JSONSchema", "relation": "relationJSONSchema"}


def resolved_kind(registry, chain):
    """The `kind` of a schema chain (nearest first wins); None when none declares it."""
    for name in chain:
        item = registry.get(name)
        if isinstance(item, dict) and item.get("kind"):
            return item["kind"]
    return None


def merge_schema_containers(base, overlay):
    """Deep-merge two JSON Schema containers along an `extends` chain.

    Nested maps merge recursively; the `required` and `anyOf` lists are unioned
    (a schema may only add obligations); any other value is taken from the child.
    Conflicting scalar values are not rejected here — they are reported by the
    schema-specification probe — the merged effective schema simply lets the child
    value win.
    """
    if not isinstance(base, dict) or not isinstance(overlay, dict):
        return copy.deepcopy(overlay)
    out = copy.deepcopy(base)
    for key, value in overlay.items():
        if key not in out:
            out[key] = copy.deepcopy(value)
        elif isinstance(out[key], dict) and isinstance(value, dict):
            out[key] = merge_schema_containers(out[key], value)
        elif key in ("required", "anyOf") and isinstance(out[key], list) and isinstance(value, list):
            merged = list(out[key])
            for entry in value:
                if entry not in merged:
                    merged.append(copy.deepcopy(entry))
            out[key] = merged
        else:
            out[key] = copy.deepcopy(value)
    return out


def effective_item_schema(registry, name):
    """The merged JSON Schema that validates items declared with schema `name`.

    Returns `(schema, kind, chain)` where `schema` is the deep merge of the
    kind-appropriate container (`JSONSchema` for an entity schema,
    `relationJSONSchema` for a relation schema) along the `extends` chain
    (root first, the item's own schema last), `kind` is the resolved item kind
    and `chain` is the nearest-first schema chain. `schema` is None when the
    chain resolves to no container (e.g. an unresolved schema).
    """
    chain, seen, cur = [], set(), name
    while cur and cur not in seen:
        seen.add(cur)
        item = registry.get(cur)
        if not isinstance(item, dict):
            break
        chain.append(cur)
        cur = item.get("extends")
    kind = resolved_kind(registry, chain)
    container = ITEM_SCHEMA_CONTAINER.get(kind)
    if container is None:
        return None, kind, chain
    merged = None
    for schema_name in reversed(chain):
        part = (registry.get(schema_name) or {}).get(container)
        if isinstance(part, dict):
            merged = merge_schema_containers(merged, part)
    return merged, kind, chain


def choose_primary(name, wiki_arg, wikis):
    if wiki_arg is not None:
        if is_translation(wiki_arg):
            raise CorpusError(f"wiki '{wiki_arg}' is out of scope: '*_translation' wikis are not supported")
        if wiki_arg not in wikis:
            raise CorpusError(f"unknown wiki '{wiki_arg}'")
        return wiki_arg
    if name in wikis.get(BASE, {}).get("entities", {}):
        return BASE
    holders = [w for w, d in wikis.items() if not is_translation(w) and name in d["entities"]]
    if not holders:
        raise CorpusError(f"entity '{name}' not found in any wiki")
    if len(holders) > 1:
        raise CorpusError(
            f"entity '{name}' is ambiguous across wikis: {', '.join(sorted(holders))}; pass --wiki"
        )
    return holders[0]


def file_mode_primary(wiki_arg, wikis):
    if wiki_arg is None:
        raise CorpusError("--wiki is required together with --file: pass the underlying wiki of the file")
    if is_translation(wiki_arg):
        raise CorpusError(f"wiki '{wiki_arg}' is out of scope: '*_translation' wikis are not supported")
    if wiki_arg not in wikis:
        raise CorpusError(f"unknown wiki '{wiki_arg}'")
    return wikis[wiki_arg]


def locate_entity(root, name, wiki_arg, wikis):
    primary_name = choose_primary(name, wiki_arg, wikis)
    primary = wikis[primary_name]
    scope = [primary_name] + config_linked_wikis(primary, wikis)
    found = [(w, wikis[w]["entities"][name]) for w in scope if name in wikis[w]["entities"]]
    if not found:
        linked = ", ".join(scope[1:]) or "none"
        raise CorpusError(
            f"entity '{name}' not found in wiki '{primary_name}' or its config-linked wikis ({linked})"
        )
    if len(found) > 1:
        files = ", ".join(str(e["file"]) for _, e in found)
        raise CorpusError(f"duplicate entity '{name}' in scope wikis: {files}")
    return primary, found[0][1], found[0][0]


def entity_scope(primary, wikis):
    return [primary["dir"].name] + config_linked_wikis(primary, wikis)


def is_class_entity(name, instances):
    """Whether `name` is a class entity (not the domain of an `instanceOf` item).

    `instances` is the set of instance names returned by
    `scoped_subclass_map`; `build_expanded` and the `is_class` CLI command
    share this one decision.
    """
    return name not in instances


def superclass_closure(name, edges):
    """Transitive superclass names of `name` (sorted, `name` itself excluded).

    Walks the `subclassOf` edges upward; via the default rule every class
    chain terminates at `entity`, so `entity` is in the result for any class.
    """
    out, queue = set(), list(edges.get(name, ()))
    while queue:
        cur = queue.pop(0)
        if cur in out or cur == name:
            continue
        out.add(cur)
        queue.extend(edges.get(cur, ()))
    return sorted(out)


def build_expanded(root, name, wiki_arg, wikis, file_items=None):
    if file_items is not None:
        primary = file_mode_primary(wiki_arg, wikis)
        data = file_items["items"].get(name)
        if data is None:
            raise CorpusError(f"item '{name}' not found in file {file_items['path']}")
    else:
        primary, ent, _source_wiki = locate_entity(root, name, wiki_arg, wikis)
        data = ent["data"]
    registry = schema_registry(root, primary)
    chain = schema_chain(registry, data.get("schema"))
    out = dict(data)
    out["schema"] = chain
    for key, value in inherited_values(chain, registry, data).items():
        out[key] = value
    if data.get("kind") != "relation":
        scope = entity_scope(primary, wikis)
        file_entities = file_items["entities"] if file_items is not None else None
        edges, instance_edges, instances = scoped_subclass_map(wikis, scope, file_items)
        essentials = inherited_essential_attributes(name, edges, scope, wikis, file_entities)
        if essentials:
            out["essentialAttributes"] = essentials
        accidentals = inherited_accidental_attributes(name, edges, scope, wikis, file_entities)
        if accidentals:
            out["accidentalAttributes"] = accidentals
        meta = meta_of(data)
        if meta:
            out["meta"] = meta
        classes = sorted(instance_edges.get(name, ()))
        if classes and "instanceOfClass" not in out:
            out["instanceOfClass"] = classes[0] if len(classes) == 1 else classes
        if "isClass" not in out:
            out["isClass"] = is_class_entity(name, instances)
    return out


def relation_index(wikis, wname, cache):
    """One wiki's relation items indexed by name (memoized per run).

    The corpus engine loads only `entities/` (`load_wikis`), so the relation
    items of `relations/{relation_type}/` are indexed here; a duplicate
    relation name within one wiki is an error, mirroring the duplicate
    entity error of `load_wikis`.
    """
    if wname in cache:
        return cache[wname]
    index = {}
    rdir = wikis[wname]["dir"] / "relations"
    if rdir.is_dir():
        for sub in sorted(rdir.iterdir()):
            if not sub.is_dir():
                continue
            for f in sorted(sub.glob("*.yaml")):
                data = load_yaml(f)
                if not isinstance(data, dict):
                    continue
                nm = data.get("name", f.stem)
                if nm in index:
                    raise CorpusError(
                        f"duplicate relation '{nm}' in wiki '{wname}': "
                        f"{index[nm]['file']} and {f}"
                    )
                index[nm] = {"data": data, "file": f, "wiki": wname}
    cache[wname] = index
    return index


def choose_relation_wiki(name, wiki_arg, wikis, cache):
    """The primary wiki name that holds the relation item `name`."""
    if wiki_arg is not None:
        if is_translation(wiki_arg):
            raise CorpusError(f"wiki '{wiki_arg}' is out of scope: '*_translation' wikis are not supported")
        if wiki_arg not in wikis:
            raise CorpusError(f"unknown wiki '{wiki_arg}'")
        return wiki_arg
    if name in relation_index(wikis, BASE, cache):
        return BASE
    holders = [
        w for w in wikis
        if not is_translation(w) and name in relation_index(wikis, w, cache)
    ]
    if not holders:
        raise CorpusError(f"relation '{name}' not found in any wiki")
    if len(holders) > 1:
        raise CorpusError(
            f"relation '{name}' is ambiguous across wikis: {', '.join(sorted(holders))}; pass --wiki"
        )
    return holders[0]


def locate_relation(name, wiki_arg, wikis, cache):
    """(primary wiki, holding record) of the relation item `name`."""
    primary_name = choose_relation_wiki(name, wiki_arg, wikis, cache)
    primary = wikis[primary_name]
    scope = [primary_name] + config_linked_wikis(primary, wikis)
    found = []
    for w in scope:
        idx = relation_index(wikis, w, cache)
        if name in idx:
            found.append((w, idx[name]))
    if not found:
        linked = ", ".join(scope[1:]) or "none"
        raise CorpusError(
            f"relation '{name}' not found in wiki '{primary_name}' or its config-linked wikis ({linked})"
        )
    if len(found) > 1:
        files = ", ".join(str(e["file"]) for _, e in found)
        raise CorpusError(f"duplicate relation '{name}' in scope wikis: {files}")
    return primary, found[0][1]


def build_expanded_relation(root, primary, data):
    """The relation item expanded exactly as `build_expanded` expands it.

    `schema` is the full schema stack collected along the `extends` chain;
    every inheritable parameter the item does not define is filled in from it
    (nearest first, never overwriting a defined value — idempotence).
    """
    registry = schema_registry(root, primary)
    chain = schema_chain(registry, data.get("schema"))
    out = dict(data)
    out["schema"] = chain
    for key, value in inherited_values(chain, registry, data).items():
        out[key] = value
    return out


def entity_diff_side(root, name, wiki_arg, wikis, file_items=None):
    """(expanded essentialAttributes, expanded accidentalAttributes, own meta) of one entity diff side.

    The essentials and accidentals are expanded along the parent chains; `meta`
    is own-only (never inherited), so it is the entity's declared map. In file
    mode a file entity item takes precedence, a name the file does not hold
    falls back to a wiki entity of the `wiki_arg` scope, and a relation item
    of the file is not an entity diff side. A `None` name is the empty object
    `{}`: `({}, {}, {})`.
    """
    if name is None:
        return {}, {}, {}
    if file_items is not None:
        primary = file_mode_primary(wiki_arg, wikis)
        if name not in file_items["entities"]:
            if name in file_items["items"]:
                raise CorpusError(
                    f"item '{name}' in file {file_items['path']} is a relation item, not an entity"
                )
            locate_entity(root, name, wiki_arg, wikis)
    else:
        primary, _ent, _source_wiki = locate_entity(root, name, wiki_arg, wikis)
    scope = entity_scope(primary, wikis)
    file_entities = file_items["entities"] if file_items is not None else None
    edges, _instance_edges, _instances = scoped_subclass_map(wikis, scope, file_items)
    essentials = inherited_essential_attributes(name, edges, scope, wikis, file_entities)
    accidentals = inherited_accidental_attributes(name, edges, scope, wikis, file_entities)
    meta = meta_of(entity_in_scope(name, scope, wikis, file_entities) or {})
    return essentials, accidentals, meta


def relation_diff_side(root, name, wiki_arg, wikis, cache, file_items=None):
    """The expanded map of one relation diff side: a relation item located by name.

    In file mode a file relation item takes precedence, a name the file holds
    only as an entity item is an error (an entity item is not a relation
    side), and a name the file does not hold falls back to the wiki relation
    item of the `wiki_arg` scope. A `None` name is the empty object `{}`.
    """
    if name is None:
        return {}
    if file_items is not None:
        primary = file_mode_primary(wiki_arg, wikis)
        if name in file_items["relations"]:
            data = file_items["relations"][name]
        elif name in file_items["entities"]:
            raise CorpusError(
                f"item '{name}' in file {file_items['path']} is an entity item, not a relation"
            )
        else:
            primary, record = locate_relation(name, wiki_arg, wikis, cache)
            data = record["data"]
    else:
        primary, record = locate_relation(name, wiki_arg, wikis, cache)
        data = record["data"]
    return build_expanded_relation(root, primary, data)


def entity_diff(root, left_name, right_name, wiki_arg, wikis,
                left_file_items=None, right_file_items=None):
    """The entity diff object of the two entities (see the module docstring).

    Each side is resolved as `entity_diff_side` resolves it, with the side's
    own optional file: a file entity item takes precedence for that side, a
    name the side's file does not hold falls back to a wiki entity of the
    `wiki_arg` scope, and each side's file items join only that side's class
    graph. A `None` side name is the empty object `{}` (the diff then shows
    every value of the other side on that side only).
    """
    left_essentials, left_accidentals, left_meta = entity_diff_side(
        root, left_name, wiki_arg, wikis, left_file_items
    )
    right_essentials, right_accidentals, right_meta = entity_diff_side(
        root, right_name, wiki_arg, wikis, right_file_items
    )
    essentials_left, essentials_right, essentials_common = diff_maps(
        left_essentials, right_essentials
    )
    accidentals_left, accidentals_right, accidentals_common = diff_maps(
        left_accidentals, right_accidentals
    )
    meta_left, meta_right, meta_common = diff_maps(left_meta, right_meta)
    return {
        "essentialAttributes": {
            "left": essentials_left,
            "right": essentials_right,
            "common": essentials_common,
        },
        "accidentalAttributes": {
            "left": accidentals_left,
            "right": accidentals_right,
            "common": accidentals_common,
        },
        "meta": {
            "left": meta_left,
            "right": meta_right,
            "common": meta_common,
        },
    }


def relation_diff(root, left_name, right_name, wiki_arg, wikis,
                  left_file_items=None, right_file_items=None):
    """The relation diff object of the two relation items (see the module docstring).

    Each side is resolved as `relation_diff_side` resolves it, with the
    side's own optional file and the `wiki_arg` scope. A `None` side name is
    the empty object `{}` (the diff then shows every value of the other side
    on that side only).
    """
    cache = {}
    left = relation_diff_side(root, left_name, wiki_arg, wikis, cache, left_file_items)
    right = relation_diff_side(root, right_name, wiki_arg, wikis, cache, right_file_items)
    left_only, right_only, common = diff_maps(left, right)
    return {"left": left_only, "right": right_only, "common": common}
