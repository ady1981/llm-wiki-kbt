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
    ./etc/entity_ctr.py expand '<entity>' [--format yaml|json] [--wiki <wiki>] [--root <path>]
    ./etc/entity_ctr.py get_classes '<entity>' [--format yaml|json] [--wiki <wiki>] [--root <path>]

    # examples
    ./etc/entity_ctr.py expand 'subclass essential attribute inheritance axiom' --format yaml --wiki 'meta_ontology' --root .
    ./etc/entity_ctr.py get_classes 'phenomenon' --format json --wiki 'meta_ontology'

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
  not a subclass, and per ``entity_schema`` instances do not use the
  ``wikidataItemIDStack`` (an instance records its QID in ``wikidataItemID``).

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
  deep-merged; an existing value is never overwritten (idempotence).
- ``accidentalAttributes`` are not inherited.
- ``*_translation`` wikis are out of scope.

Semantics of ``get_classes``
----------------------------
- Prints the transitive superclass names of the entity as a sorted array (a
  YAML block sequence by default, or JSON); the entity itself is not included.
- The superclass graph is the same edge map ``expand`` uses, including the
  default ``subclassOf entity`` rule above: every superclass chain terminates
  at ``entity``, so ``entity`` is always in the list for a class (e.g.
  ``get_classes 'phenomenon'`` → ``concrete``, ``entity``). Instances are
  exempt from the default rule, so their list holds only the superclasses of
  their explicit ``subclassOf`` items, if any.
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


def scoped_subclass_map(wikis, scope):
    """Map each entity name to its direct superclasses in scope.

    Edges come from explicit `subclassOf` items plus the AGENTS.md default
    rule: every class entity is a subclass of `entity` by default. Instances
    (the domains of `instanceOf` items) are exempt — an instance is not a
    subclass and does not use the `wikidataItemIDStack`.
    """
    edges, instances = {}, set()
    for wname in scope:
        wdir = wikis[wname]["dir"]
        sdir = wdir / "relations" / "subclassOf"
        if sdir.is_dir():
            for f in sorted(sdir.glob("*.yaml")):
                data = load_yaml(f)
                if not isinstance(data, dict):
                    continue
                domain = data.get("domain")
                superclasses = data.get("range") or data.get("superclass")
                if not isinstance(domain, list) or not isinstance(superclasses, list):
                    continue
                for child in domain:
                    edges.setdefault(str(child), set()).update(str(p) for p in superclasses)
        idir = wdir / "relations" / "instanceOf"
        if idir.is_dir():
            for f in sorted(idir.glob("*.yaml")):
                data = load_yaml(f)
                if not isinstance(data, dict) or not isinstance(data.get("domain"), list):
                    continue
                instances.update(str(x) for x in data["domain"])
    for wname in scope:
        for name in wikis[wname]["entities"]:
            if name != DEFAULT_SUPERCLASS and name not in instances:
                edges.setdefault(name, set()).add(DEFAULT_SUPERCLASS)
    return edges


def entity_in_scope(name, scope, wikis):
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


def inherited_essential_attributes(name, edges, scope, wikis):
    """Entity's own essential attributes plus every missing value of its superclasses (nearest first)."""
    merged = {}
    own = entity_in_scope(name, scope, wikis)
    if isinstance(own, dict) and isinstance(own.get("essentialAttributes"), dict):
        merged = copy.deepcopy(own["essentialAttributes"])
    seen, queue = {name}, sorted(edges.get(name, ()))
    while queue:
        parent = queue.pop(0)
        if parent in seen:
            continue
        seen.add(parent)
        pdata = entity_in_scope(parent, scope, wikis)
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


def build_expanded(root, name, wiki_arg, wikis):
    primary, ent, _source_wiki = locate_entity(root, name, wiki_arg, wikis)
    data = ent["data"]
    registry = schema_registry(root, primary)
    chain = schema_chain(registry, data.get("schema"))
    out = dict(data)
    out["schema"] = chain
    for key, value in inherited_values(chain, registry, data).items():
        out[key] = value
    scope = entity_scope(primary, wikis)
    edges = scoped_subclass_map(wikis, scope)
    essentials = inherited_essential_attributes(name, edges, scope, wikis)
    if essentials:
        out["essentialAttributes"] = essentials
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
    data = build_expanded(ROOT, args.entity, args.wiki, wikis)
    print(dump_expanded(data, normalize_format(args.format)))
    return 0


def cmd_get_classes(args):
    wikis = load_wikis(ROOT)
    primary, _ent, _source_wiki = locate_entity(ROOT, args.entity, args.wiki, wikis)
    scope = entity_scope(primary, wikis)
    edges = scoped_subclass_map(wikis, scope)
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
        prog="entity_ctr.py",
        description="Entity control utility for the wiki knowledge bases.",
    )
    parser.add_argument("--root", default=None, help="repository root (default: parent of etc/)")
    sub = parser.add_subparsers(dest="command", required=True)
    expand = sub.add_parser(
        "expand",
        help="print an entity with its collected schema stack and parameter values",
    )
    expand.add_argument("entity", help="entity name")
    expand.add_argument(
        "--format",
        dest="format",
        default="yaml",
        type=str.lower,
        help="output format: yaml (default) or json",
    )
    expand.add_argument("--wiki", default=None, help="wiki folder name under wikis/")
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
