#!/usr/bin/env python3
#./etc/entity_ctr.py expand 'subclass essential attribute inheritance axiom' yaml --wiki 'meta_ontology' --root .
import argparse
import json
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
BASE = "meta_ontology"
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


def build_expanded(root, name, wiki_arg, wikis):
    primary, ent, _source_wiki = locate_entity(root, name, wiki_arg, wikis)
    data = ent["data"]
    registry = schema_registry(root, primary)
    chain = schema_chain(registry, data.get("schema"))
    out = dict(data)
    out["schema"] = chain
    for key, value in inherited_values(chain, registry, data).items():
        out[key] = value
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


def cmd_expand(args):
    fmt = (args.format or "yaml").lower()
    if fmt == "yml":
        fmt = "yaml"
    if fmt not in ("yaml", "json"):
        raise CtrError(f"unknown format '{args.format}': expected yaml or json")
    wikis = load_wikis(ROOT)
    data = build_expanded(ROOT, args.entity, args.wiki, wikis)
    print(dump_expanded(data, fmt))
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
        "format",
        nargs="?",
        default="yaml",
        type=str.lower,
        help="output format: yaml (default) or json",
    )
    expand.add_argument("--wiki", default=None, help="wiki folder name under wikis/")
    expand.set_defaults(func=cmd_expand)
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
