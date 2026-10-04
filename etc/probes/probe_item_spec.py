#!/usr/bin/env python3
"""Specification probe for items.

Validates items *against the schema specification only*: it resolves each item's
`schema`, deep-merges the kind-appropriate `JSONSchema` / `relationJSONSchema`
container along the `extends` chain, and validates the item with the `jsonschema`
library (closed root attribute set, `required`, name/constructedNameTemplate
alternation, nested types and required keys). It deliberately checks no corpus
semantics — endpoints, guards, identity, disjointness, filenames and the other
graph-level rules belong to `probe_corpus.py`, `probe_sat.py` and
`probe_pipeline.py`.

Inputs: `--schema-file`* (modular schema-item files) and `--item-file`* (an item
file: a single item or a YAML list, e.g. `examples/*.yaml`), or `--wiki W`
(a wiki's `items_schema` chain plus its `entities/*.yaml` and
`relations/*/*.yaml`). An entry carrying `extends` (or a `_schema` name without
a `schema` key) is a schema item and is validated with the schema-spec rules.

The probe always exits 0 (it is a review tool); `wiki_ctl lint` is the gate.
"""
import argparse
import json
import sys
from collections import defaultdict
from pathlib import Path

import yaml

_SCRIPT_ROOT = Path(__file__).resolve().parents[2]
ROOT = _SCRIPT_ROOT
FULL = False
REPORT = Path(__file__).with_name("probe_item_spec.report.json")

if str(_SCRIPT_ROOT) not in sys.path:
    sys.path.insert(0, str(_SCRIPT_ROOT))
if str(Path(__file__).resolve().parent) not in sys.path:
    sys.path.insert(0, str(Path(__file__).resolve().parent))

from lib import wiki_corpus as wc  # noqa: E402
from spec_common import (  # noqa: E402
    Draft202012Validator,
    load_schema_registry,
    validate_schema_item,
)

findings = defaultdict(list)


def add(code, msg):
    findings[code].append(msg)


def rel(path):
    try:
        return str(Path(path).relative_to(ROOT)).replace("\\", "/")
    except ValueError:
        return str(path)


def wiki_schema_paths(wiki_name):
    cfg = Path(ROOT) / "wikis" / wiki_name / "wiki_config.yaml"
    if not cfg.is_file():
        sys.exit(f"error: unknown --wiki '{wiki_name}': no such wiki under wikis/")
    data = yaml.safe_load(cfg.read_text(encoding="utf-8")) or {}
    return [Path(ROOT) / p for p in (data.get("items_schema") or [])]


def wiki_item_files(wiki_name):
    wdir = Path(ROOT) / "wikis" / wiki_name
    files = []
    ed = wdir / "entities"
    if ed.is_dir():
        files.extend(sorted(ed.glob("*.yaml")))
    rd = wdir / "relations"
    if rd.is_dir():
        for sub in sorted(rd.iterdir()):
            if sub.is_dir():
                files.extend(sorted(sub.glob("*.yaml")))
    return files


def load_item_file(path):
    """Items of an item file: a YAML list of items or one single item mapping."""
    try:
        data = yaml.safe_load(Path(path).read_text(encoding="utf-8"))
    except (OSError, yaml.YAMLError) as e:
        add("item.file_error", f"{rel(path)}: {str(e)[:160]}")
        return []
    if data is None:
        return []
    if isinstance(data, dict):
        return [data]
    if isinstance(data, list):
        return [it for it in data if isinstance(it, dict)]
    add("item.file_not_list_or_item", rel(path))
    return []


def is_schema_entry(item):
    if "extends" in item:
        return True
    name = item.get("name")
    return isinstance(name, str) and name.endswith("_schema") and "schema" not in item


def validate_item(item, registry, label):
    name = item.get("name") or "<unnamed>"
    sch = item.get("schema")
    if not sch:
        add("item.no_schema", f"{label}: {name}")
        return
    if sch not in registry:
        add("item.schema_unresolved", f"{label}: {name} -> {sch}")
        return
    merged, kind, _chain = wc.effective_item_schema(registry, sch)
    if kind is None or merged is None:
        add("item.schema_unresolved", f"{label}: {name} -> {sch}")
        return
    item_kind = item.get("kind")
    if item_kind and item_kind != kind:
        add("item.schema_kind_mismatch", f"{label}: {name} kind={item_kind!r} vs schema kind={kind!r}")
    if Draft202012Validator is None:
        add("item.jsonschema_missing", "the jsonschema library is not installed")
        return
    try:
        validator = Draft202012Validator(merged)
    except Exception as e:
        add("item.invalid_container", f"{label}: {sch}: {str(e).splitlines()[0][:160]}")
        return
    for err in sorted(validator.iter_errors(item), key=lambda e: list(e.path)):
        loc = "/".join(str(p) for p in err.path) or "<root>"
        add("item.schema_violation", f"{label}: {name} [{loc}]: {err.message}")


def parse_args():
    ap = argparse.ArgumentParser(
        description="Item-specification probe: validates items against their schema "
                    "specification only (no corpus semantics).")
    ap.add_argument("root", nargs="?", help="repository root (default: two levels up from this file)")
    ap.add_argument("--wiki", metavar="WIKI",
                    help="wiki folder name under wikis/: resolve its schema chain and its item files")
    ap.add_argument("--schema-file", action="append", default=[], metavar="SCHEMA_YAML",
                    help="a modular schema-item file (repeatable)")
    ap.add_argument("--item-file", action="append", default=[], metavar="ITEMS_YAML",
                    help="an item file: a single item or a YAML list (repeatable)")
    ap.add_argument("--full", action="store_true", help="keep complete finding lists in the report")
    return ap.parse_args()


def main():
    global ROOT, FULL
    args = parse_args()
    if args.root:
        ROOT = Path(args.root).resolve()
    FULL = args.full
    if not args.wiki and not (args.schema_file and args.item_file):
        sys.exit("error: pass --wiki, or --schema-file with --item-file")

    schema_files = [Path(p) if Path(p).is_absolute() else Path(ROOT) / p for p in args.schema_file]
    if args.wiki:
        schema_files = wiki_schema_paths(args.wiki) + schema_files
    registry = load_schema_registry(schema_files, add, label=rel)

    if args.wiki:
        item_files = wiki_item_files(args.wiki)
    else:
        item_files = []
    item_files += [Path(p) if Path(p).is_absolute() else Path(ROOT) / p for p in args.item_file]

    for fp in item_files:
        for item in load_item_file(fp):
            if is_schema_entry(item):
                item.setdefault("__file", rel(fp))
                validate_schema_item(item, registry, add, rel(fp))
            else:
                validate_item(item, registry, rel(fp))

    out = {
        "wiki": args.wiki,
        "full": FULL,
        "counts": {k: len(v) for k, v in sorted(findings.items())},
        "findings": {k: (v[:40] + [f"... and {len(v) - 40} more"] if len(v) > 40 and not FULL else v)
                     for k, v in ((k, sorted(v)) for k, v in sorted(findings.items()))},
    }
    REPORT.write_text(json.dumps(out, ensure_ascii=False, indent=1, default=str), encoding="utf-8")
    print(f"probe_item_spec: {sum(out['counts'].values())} findings "
          f"({len(item_files)} item file(s), {len(registry)} schema items)")
    for code, count in out["counts"].items():
        print(f"{count:5d}  {code}")


if __name__ == "__main__":
    main()
