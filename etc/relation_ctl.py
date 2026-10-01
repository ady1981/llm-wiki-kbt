#!/usr/bin/env python3
"""Relation control utility for the schema-based wiki knowledge bases.

Requirements
------------
- Python 3
- PyYAML (``pip install pyyaml``)
- The repository corpus under ``wikis/``; the root defaults to the parent of
  ``etc/`` and can be overridden with ``--root``.

Usage
-----
    ./etc/relation_ctl.py diff '<left relation>' '<right relation>' [--format yaml|json] [--wiki <wiki>] [--root <path>]
    ./etc/relation_ctl.py diff '<left item>' '<right item>' --left-file <items.yaml> --right-file <items.yaml> --wiki <wiki> [--format yaml|json] [--root <path>]

    # examples
    ./etc/relation_ctl.py diff 'abstraction subclassOf transformation' 'accidental attribute subclassOf abstract' --format yaml --wiki meta_ontology
    ./etc/relation_ctl.py diff 'hypothesis conceptuallyContainedIn theory' 'perspective of consideration hasConceptualPart aspect' --format json --wiki meta_ontology
    ./etc/relation_ctl.py diff 'point A instanceOf point' 'point E instanceOf point' --left-file wikis/euclidean_geometry/examples/001-i1-equilateral.yaml --right-file wikis/euclidean_geometry/examples/002-i15-vertical-angles.yaml --wiki euclidean_geometry

The corpus engine — wiki loading, scope resolution, the schema stacks, the
path-level attribute-map diff, the relation item location and expansion and
the relation diff object — lives in ``lib/wiki_corpus.py``; this script is
its CLI for relation items (``etc/entity_ctl.py`` is the one for entities).

Semantics of ``diff``
---------------------
- Prints the diff of the two relation items' expanded values as the flat
  sections ``left``, ``right`` and ``common`` (all three always present, an
  empty one printed as an empty map). The diffed map of a side is the whole
  expanded relation item: every key of the item's own data plus the collected
  ``schema`` stack and every parameter value inherited from it, so ``name``
  lands in ``left``/``right`` (the two sides are different relations) and
  ``kind`` in ``common`` (always ``relation``; a non-relation item is never a
  side).
- The expansion of a side is the same one ``etc/entity_ctl.py expand`` applies
  to a relation item: ``schema`` is the full schema stack collected along the
  ``extends`` chain, and every inheritable parameter (``kind``, ``domain``,
  ``range``, ``domainGuard``, ``rangeGuard``, ``isTransitive``,
  ``isSymmetric``, ``isFunctional``, ``isInverseFunctional``,
  ``aggregationType``) not defined by the item is filled in from the schema
  stack, nearest first; a defined value is never overwritten (idempotence).
  A relation item has no parent chains and no attribute containers, so no
  ``essentialAttributes``/``accidentalAttributes`` expansion and no class
  graph are involved.
- Each side is a relation item located by name across the
  ``relations/{relation_type}/`` folders. Without ``--wiki`` the name is
  searched over every non-``*_translation`` wiki, with the ``meta_ontology``
  preference of ``entity_ctl.py``'s entity location, and a name held by
  several wikis is an ambiguity error (pass ``--wiki``); with ``--wiki`` the
  scope is that wiki plus its config-linked wikis, a name held by several
  scope wikis is a duplicate error, and a name held by none is not found. The
  schema registry of a side is its holding wiki's.
- With ``--left-file``/``--right-file <items.yaml> --wiki <wiki>`` each side
  takes its own file: a relation item of the side's file takes precedence for
  that side (the schema registry is the ``--wiki`` one); a name the file
  holds only as an entity item is an error (an entity item is not a relation
  side), and a side its file does not hold falls back to the wiki relation
  item of the ``--wiki`` scope.
- The split of the map is path-level: a key present on one side only goes to
  that side; a nested map present on both sides is split recursively; a key
  present on both sides with equal values is ``common``, and with differing
  values it goes to both ``left`` and ``right`` with the respective value. The
  deep union of ``left`` with ``common`` is the left relation's map, and the
  deep union of ``right`` with ``common`` the right relation's.
- ``*_translation`` wikis are out of scope.
"""
import argparse
import json
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from lib import wiki_corpus as wc


class LiteralStr(str):
    pass


yaml.add_representer(
    LiteralStr,
    lambda dumper, value: dumper.represent_scalar(
        "tag:yaml.org,2002:str", str(value), style="|"
    ),
    Dumper=yaml.SafeDumper,
)


def prettify(data):
    """Render `description`/`definition` strings as block scalars, at any depth.

    The diff output nests a side's whole item under `left`/`right`/`common`,
    so the multi-line `description` of a relation item would otherwise be
    dumped as a quoted string with visible newlines instead of a block.
    """
    out = {}
    for key, value in data.items():
        if isinstance(value, dict):
            out[key] = prettify(value)
        elif isinstance(value, list):
            out[key] = [prettify(v) if isinstance(v, dict) else v for v in value]
        elif isinstance(value, str) and key in ("definition", "description"):
            stripped = value.rstrip("\n")
            if key == "description":
                out[key] = LiteralStr(stripped + "\n") if stripped else LiteralStr("")
            else:
                out[key] = stripped
        else:
            out[key] = value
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
        raise wc.CorpusError(f"unknown format '{value}': expected yaml or json")
    return fmt


def cmd_diff(args):
    wikis = wc.load_wikis(ROOT)
    left_file_items = (
        wc.load_file_items(wc.resolve_file_path(ROOT, args.left_file)) if args.left_file is not None else None
    )
    right_file_items = (
        wc.load_file_items(wc.resolve_file_path(ROOT, args.right_file)) if args.right_file is not None else None
    )
    result = wc.relation_diff(
        ROOT, args.left, args.right, args.wiki, wikis, left_file_items, right_file_items
    )
    print(dump_expanded(result, normalize_format(args.format)))
    return 0


def build_parser():
    parser = argparse.ArgumentParser(
        prog="relation_ctl.py",
        description="Relation control utility for the wiki knowledge bases.",
    )
    parser.add_argument("--root", default=None, help="repository root (default: parent of etc/)")
    sub = parser.add_subparsers(dest="command", required=True)
    diff_cmd = sub.add_parser(
        "diff",
        help="diff the expanded values of two relation items: left / right / common",
    )
    diff_cmd.add_argument("left", help="left relation or item name")
    diff_cmd.add_argument("right", help="right relation or item name")
    diff_cmd.add_argument(
        "--format",
        dest="format",
        default="yaml",
        type=str.lower,
        help="output format: yaml (default) or json",
    )
    diff_cmd.add_argument("--wiki", default=None, help="wiki folder name under wikis/")
    diff_cmd.add_argument(
        "--left-file",
        default=None,
        help="YAML file with items (a list or one item): a file relation item takes precedence for the left side (requires --wiki)",
    )
    diff_cmd.add_argument(
        "--right-file",
        default=None,
        help="YAML file with items (a list or one item): a file relation item takes precedence for the right side (requires --wiki)",
    )
    diff_cmd.add_argument("--root", default=None, help="repository root (default: parent of etc/)")
    diff_cmd.set_defaults(func=cmd_diff)
    return parser


def main(argv=None):
    global ROOT
    parser = build_parser()
    args = parser.parse_args(argv)
    if args.root:
        ROOT = Path(args.root).resolve()
    try:
        return args.func(args)
    except wc.CorpusError as e:
        print(f"error: {e}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
