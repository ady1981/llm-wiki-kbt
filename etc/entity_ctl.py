#!/usr/bin/env python3
"""Entity control utility for the schema-based wiki knowledge bases.

Requirements
------------
- Python 3
- PyYAML (``pip install pyyaml``)
- The repository corpus under ``wikis/``; the root defaults to the parent of
  ``etc/`` and can be overridden with ``--root``.

Usage
-----
    ./etc/entity_ctl.py expand '<entity>' [--format yaml|json] [--wiki <wiki>] [--root <path>]
    ./etc/entity_ctl.py get_classes '<entity>' [--format yaml|json] [--wiki <wiki>] [--root <path>]
    ./etc/entity_ctl.py expand '<item>' --file <items.yaml> --wiki <wiki> [--format yaml|json] [--root <path>]
    ./etc/entity_ctl.py get_classes '<entity>' --file <items.yaml> --wiki <wiki> [--format yaml|json] [--root <path>]

    # examples
    ./etc/entity_ctl.py expand 'subclass essential attribute inheritance axiom' --format yaml --wiki 'meta_ontology' --root .
    ./etc/entity_ctl.py get_classes 'phenomenon' --format json --wiki 'meta_ontology'
    ./etc/entity_ctl.py expand 'point A' --file wikis/euclidean_geometry/examples/001-i1-equilateral.yaml --wiki euclidean_geometry
    ./etc/entity_ctl.py get_classes 'point A' --file wikis/euclidean_geometry/examples/001-i1-equilateral.yaml --wiki euclidean_geometry

Default superclass rule
-----------------------
- Per ``AGENTS.md``, all entities are subclass of the ``entity`` entity by
  default: the subclass map used by both commands adds the implicit
  ``subclassOf entity`` edge for every class entity in scope (the corpus has
  no explicit ``X subclassOf entity`` relation items).
- Consequently ``entity`` is a superclass of ``concrete`` and of every other
  class, so ``entity``'s essential attribute values (e.g.
  ``essentialAttributes.wikidataItemIDStack.entity: {ID: Q35120}``) must be
  present in the expanded essential attributes of every class.
- Instances (the domains of ``instanceOf`` items) are exempt: an instance is
  not a subclass and gets no default ``subclassOf entity`` edge; it is linked
  to its ``instanceOf`` classes instead (see the instance channel below).

The instance channel
--------------------
- An instance (the domain of an ``instanceOf`` item, in the scope wikis'
  ``relations/instanceOf/`` folders or in the ``--file``) is linked to its
  ``instanceOf`` classes by the same edge map the ``subclassOf`` items use.
- ``expand`` therefore merges into an instance's own ``essentialAttributes``
  the expanded essential attributes of every ``instanceOf`` class: the class's
  own values plus its superclass chain values, nearest first, deep-merged; an
  existing value is never overwritten (idempotence) — everything is merged,
  including the ``wikidataItemIDStack`` contributed by the class chain, while
  the instance's own values always win.
- ``expand`` also appends the ``instanceOfClass`` field to the result for an
  instance: the name of its single ``instanceOf`` class, or the sorted list of
  names when the instance has several ``instanceOf`` classes.
- ``get_classes`` therefore lists, for an instance, its ``instanceOf`` classes
  plus their superclasses, along with the superclasses of the instance's
  explicit ``subclassOf`` items, if any.

Items from a file
-----------------
- ``--file`` reads every item of the given YAML file: a list of items (as the
  ``examples/*.yaml`` files hold) or one single item. Every item must carry
  ``name`` and ``kind`` (``entity`` or ``relation``); duplicate item names in
  one file are an error.
- ``--wiki`` is required together with ``--file``: it names the underlying
  wiki whose item schemas, config-linked wikis and relation items form the
  context of the file's items. The file path is resolved relative to the
  current directory first and then relative to the root.
- The target item must be an item of the file. ``expand`` accepts entity and
  relation items of the file (a relation item is expanded with its schema
  stack and inherited parameter values only); ``get_classes`` accepts entity
  items only.
- All items of the file join the context: the file's ``subclassOf`` items add
  class-graph edges, the file's ``instanceOf`` items both mark their domains
  as instances and link each instance to its ``instanceOf`` classes, and the
  file's entities fall under the default superclass rule unless they are
  instances. A file item takes precedence over a same-named wiki entity in
  every lookup.

Semantics of ``expand``
-----------------------
- ``schema`` is the full schema stack collected along the ``extends`` chain.
- Attribute values inherited from the schema stack are filled in where the item
  does not define them (see ``INHERITABLE_KEYS``); defined values are never
  overwritten.
- ``essentialAttributes`` are inherited transitively along the ``subclassOf``
  relation (see the ``subclass essential attribute inheritance axiom``): a
  subclass starts from its own values and gains every missing value of its
  superclasses, nearest first. Nested maps such as ``wikidataItemIDStack`` are
  deep-merged; an existing value is never overwritten (idempotence). An
  instance reaches its class chain through the instance channel above; the
  default superclass rule does not apply to it. An instance also gets the
  extra ``instanceOfClass`` field: its ``instanceOf`` class name, or the
  sorted list of the names when there are several.
- ``accidentalAttributes`` are not inherited.
- ``*_translation`` wikis are out of scope.

Semantics of ``get_classes``
----------------------------
- Prints the transitive superclass names of the entity as a sorted array (a
  YAML block sequence by default, or JSON); the entity itself is not included.
- The superclass graph is the same edge map ``expand`` uses, including the
  default ``subclassOf entity`` rule above: every superclass chain terminates
  at ``entity``, so ``entity`` is always in the list for a class (e.g.
  ``get_classes 'phenomenon'`` → ``concrete``, ``entity``); an instance lists
  its ``instanceOf`` classes and their superclasses through the instance
  channel above.
- ``*_translation`` wikis are out of scope.
"""
import argparse
import copy
import json
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
BASE = "meta_ontology"
DEFAULT_SUPERCLASS = "entity"
TRANSLATION_SUFFIX = "_translation"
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


class CtrError(Exception):
    pass


class LiteralStr(str):
    pass


yaml.add_representer(
    LiteralStr,
    lambda dumper, value: dumper.represent_scalar(
        "tag:yaml.org,2002:str", str(value), style="|"
    ),
    Dumper=yaml.SafeDumper,
)


def load_yaml(path):
    try:
        with Path(path).open("r", encoding="utf-8") as fh:
            return yaml.safe_load(fh)
    except OSError as e:
        raise CtrError(f"cannot read {path}: {e}")
    except yaml.YAMLError as e:
        raise CtrError(f"cannot parse {path}: {str(e)[:200]}")


def is_translation(wiki_name):
    return wiki_name.endswith(TRANSLATION_SUFFIX)


def load_wikis(root):
    wikis = {}
    wdir = root / "wikis"
    if not wdir.is_dir():
        raise CtrError(f"no wikis directory under {root}")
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
                    raise CtrError(
                        f"duplicate entity '{nm}' in wiki '{d.name}': "
                        f"{entities[nm]['file']} and {f}"
                    )
                entities[nm] = {"data": data, "file": f, "wiki": d.name}
        wikis[d.name] = {"dir": d, "config": config, "entities": entities}
    return wikis


def resolve_file_path(value):
    path = Path(value)
    if path.is_file():
        return path
    rooted = ROOT / value
    if rooted.is_file():
        return rooted
    raise CtrError(f"file '{value}' not found (tried '{path}' and '{rooted}')")


def load_file_items(path):
    """Every item of a `--file`: a YAML list of items or one single item."""
    path = Path(path)
    data = load_yaml(path)
    items = [data] if isinstance(data, dict) else data
    if not isinstance(items, list):
        raise CtrError(f"file '{path}' must hold a YAML list of items or one item")
    items_map, entities, relations = {}, {}, {}
    for item in items:
        if not isinstance(item, dict) or "name" not in item:
            raise CtrError(f"file '{path}' holds an item without a name")
        name = str(item["name"])
        kind = item.get("kind")
        if kind not in ("entity", "relation"):
            raise CtrError(
                f"file '{path}': item '{name}' has kind {kind!r}, expected 'entity' or 'relation'"
            )
        if name in items_map:
            raise CtrError(f"duplicate item name '{name}' in file '{path}'")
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
    """Edge maps of the scope: merged parent edges and `instanceOf` edges.

    The first map links each entity name to its direct parents in scope:
    explicit `subclassOf` items plus the AGENTS.md default rule: every class
    entity is a subclass of `entity` by default. An instance (the domain of
    an `instanceOf` item) is linked to its `instanceOf` classes instead — it
    gets no default edge, and the `instanceOf` edges let both `expand` and
    `get_classes` walk from the instance up its class chain.
    The second map links each instance to its `instanceOf` classes only;
    `expand` uses it to append the `instanceOfClass` field of an instance.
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
    return edges, instance_edges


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


def inherited_essential_attributes(name, edges, scope, wikis, file_entities=None):
    """Entity's own essential attributes plus every missing value of its parents (nearest first).

    The parents of a class are its `subclassOf` superclasses; the parents of an
    instance are its `instanceOf` classes (see the instance channel in the
    module docstring).
    """
    merged = {}
    own = entity_in_scope(name, scope, wikis, file_entities)
    if isinstance(own, dict) and isinstance(own.get("essentialAttributes"), dict):
        merged = copy.deepcopy(own["essentialAttributes"])
    seen, queue = {name}, sorted(edges.get(name, ()))
    while queue:
        parent = queue.pop(0)
        if parent in seen:
            continue
        seen.add(parent)
        pdata = entity_in_scope(parent, scope, wikis, file_entities)
        if isinstance(pdata, dict) and isinstance(pdata.get("essentialAttributes"), dict):
            deep_merge_missing(merged, pdata["essentialAttributes"])
        queue.extend(sorted(edges.get(parent, ())))
    return merged


def wiki_root_of(path_str):
    parts = Path(path_str).parts
    if len(parts) >= 2 and parts[0] == "wikis":
        return parts[1]
    return None


def config_linked_wikis(primary, wikis):
    order, seen, queue = [], {primary["dir"].name}, [primary["config"]]
    while queue:
        config = queue.pop(0)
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
        data = load_yaml(root / p)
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


def choose_primary(name, wiki_arg, wikis):
    if wiki_arg is not None:
        if is_translation(wiki_arg):
            raise CtrError(f"wiki '{wiki_arg}' is out of scope: '*_translation' wikis are not supported")
        if wiki_arg not in wikis:
            raise CtrError(f"unknown wiki '{wiki_arg}'")
        return wiki_arg
    if name in wikis.get(BASE, {}).get("entities", {}):
        return BASE
    holders = [w for w, d in wikis.items() if not is_translation(w) and name in d["entities"]]
    if not holders:
        raise CtrError(f"entity '{name}' not found in any wiki")
    if len(holders) > 1:
        raise CtrError(
            f"entity '{name}' is ambiguous across wikis: {', '.join(sorted(holders))}; pass --wiki"
        )
    return holders[0]


def file_mode_primary(wiki_arg, wikis):
    if wiki_arg is None:
        raise CtrError("--wiki is required together with --file: pass the underlying wiki of the file")
    if is_translation(wiki_arg):
        raise CtrError(f"wiki '{wiki_arg}' is out of scope: '*_translation' wikis are not supported")
    if wiki_arg not in wikis:
        raise CtrError(f"unknown wiki '{wiki_arg}'")
    return wikis[wiki_arg]


def locate_entity(root, name, wiki_arg, wikis):
    primary_name = choose_primary(name, wiki_arg, wikis)
    primary = wikis[primary_name]
    scope = [primary_name] + config_linked_wikis(primary, wikis)
    found = [(w, wikis[w]["entities"][name]) for w in scope if name in wikis[w]["entities"]]
    if not found:
        linked = ", ".join(scope[1:]) or "none"
        raise CtrError(
            f"entity '{name}' not found in wiki '{primary_name}' or its config-linked wikis ({linked})"
        )
    if len(found) > 1:
        files = ", ".join(str(e["file"]) for _, e in found)
        raise CtrError(f"duplicate entity '{name}' in scope wikis: {files}")
    return primary, found[0][1], found[0][0]


def entity_scope(primary, wikis):
    return [primary["dir"].name] + config_linked_wikis(primary, wikis)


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
            raise CtrError(f"item '{name}' not found in file {file_items['path']}")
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
        edges, instance_edges = scoped_subclass_map(wikis, scope, file_items)
        essentials = inherited_essential_attributes(name, edges, scope, wikis, file_entities)
        if essentials:
            out["essentialAttributes"] = essentials
        classes = sorted(instance_edges.get(name, ()))
        if classes and "instanceOfClass" not in out:
            out["instanceOfClass"] = classes[0] if len(classes) == 1 else classes
    return out


def prettify(data):
    out = dict(data)
    for key in ("definition", "description"):
        value = out.get(key)
        if not isinstance(value, str):
            continue
        stripped = value.rstrip("\n")
        if key == "description":
            out[key] = LiteralStr(stripped + "\n") if stripped else LiteralStr("")
        else:
            out[key] = stripped
    return out


def dump_expanded(data, fmt):
    if fmt == "json":
        return json.dumps(data, ensure_ascii=False, indent=2)
    return yaml.safe_dump(
        prettify(data), allow_unicode=True, sort_keys=False, default_flow_style=False
    ).rstrip("\n")


def normalize_format(value):
    fmt = (value or "yaml").lower()
    if fmt == "yml":
        fmt = "yaml"
    if fmt not in ("yaml", "json"):
        raise CtrError(f"unknown format '{value}': expected yaml or json")
    return fmt


def cmd_expand(args):
    wikis = load_wikis(ROOT)
    file_items = load_file_items(resolve_file_path(args.file)) if args.file is not None else None
    data = build_expanded(ROOT, args.entity, args.wiki, wikis, file_items)
    print(dump_expanded(data, normalize_format(args.format)))
    return 0


def cmd_get_classes(args):
    wikis = load_wikis(ROOT)
    file_items = None
    if args.file is not None:
        primary = file_mode_primary(args.wiki, wikis)
        file_items = load_file_items(resolve_file_path(args.file))
        if args.entity not in file_items["entities"]:
            if args.entity in file_items["items"]:
                raise CtrError(
                    f"item '{args.entity}' in file {file_items['path']} is a relation item, not an entity"
                )
            raise CtrError(f"entity '{args.entity}' not found in file {file_items['path']}")
    else:
        primary, _ent, _source_wiki = locate_entity(ROOT, args.entity, args.wiki, wikis)
    scope = entity_scope(primary, wikis)
    edges, _instance_edges = scoped_subclass_map(wikis, scope, file_items)
    names = superclass_closure(args.entity, edges)
    fmt = normalize_format(args.format)
    if fmt == "json":
        print(json.dumps(names, ensure_ascii=False, indent=2))
    else:
        print(yaml.safe_dump(
            names, allow_unicode=True, default_flow_style=False
        ).rstrip("\n"))
    return 0


def build_parser():
    parser = argparse.ArgumentParser(
        prog="entity_ctl.py",
        description="Entity control utility for the wiki knowledge bases.",
    )
    parser.add_argument("--root", default=None, help="repository root (default: parent of etc/)")
    sub = parser.add_subparsers(dest="command", required=True)
    expand = sub.add_parser(
        "expand",
        help="print an entity, or an item of a --file, with its collected schema stack and parameter values",
    )
    expand.add_argument("entity", help="entity or item name")
    expand.add_argument(
        "--format",
        dest="format",
        default="yaml",
        type=str.lower,
        help="output format: yaml (default) or json",
    )
    expand.add_argument("--wiki", default=None, help="wiki folder name under wikis/")
    expand.add_argument(
        "--file",
        default=None,
        help="YAML file with items (a list or one item): the item is taken from this file (requires --wiki)",
    )
    expand.add_argument("--root", default=None, help="repository root (default: parent of etc/)")
    expand.set_defaults(func=cmd_expand)
    get_classes_cmd = sub.add_parser(
        "get_classes",
        help="print the transitive superclass names of an entity (until 'entity') as a sorted array",
    )
    get_classes_cmd.add_argument("entity", help="entity name")
    get_classes_cmd.add_argument(
        "--format",
        dest="format",
        default="yaml",
        type=str.lower,
        help="output format: yaml (default) or json",
    )
    get_classes_cmd.add_argument("--wiki", default=None, help="wiki folder name under wikis/")
    get_classes_cmd.add_argument(
        "--file",
        default=None,
        help="YAML file with items (a list or one item): the entity is taken from this file (requires --wiki)",
    )
    get_classes_cmd.add_argument("--root", default=None, help="repository root (default: parent of etc/)")
    get_classes_cmd.set_defaults(func=cmd_get_classes)
    return parser


def main(argv=None):
    global ROOT
    parser = build_parser()
    args = parser.parse_args(argv)
    if args.root:
        ROOT = Path(args.root).resolve()
    try:
        return args.func(args)
    except CtrError as e:
        print(f"error: {e}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
