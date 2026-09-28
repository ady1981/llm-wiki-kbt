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

The corpus engine — wiki loading, scope resolution, the subclass/instance
edge maps, the schema stacks and the essential-attribute expansion — lives in
``lib/wiki_corpus.py``; this script is its CLI.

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
- ``expand`` appends the derived ``isClass`` field to every entity item:
  ``true`` for a class (an entity that is not an instance) and ``false`` for
  an instance (the domain of an ``instanceOf`` item); relation items do not
  get the field.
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
- ``isClass`` is the derived class/instance discriminator added to every
  entity item: ``true`` when the item is a class (not the domain of any
  ``instanceOf`` item in scope) and ``false`` when it is an instance.
  Relation items do not get the field.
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
        raise wc.CorpusError(f"unknown format '{value}': expected yaml or json")
    return fmt


def cmd_expand(args):
    wikis = wc.load_wikis(ROOT)
    file_items = (
        wc.load_file_items(wc.resolve_file_path(ROOT, args.file)) if args.file is not None else None
    )
    data = wc.build_expanded(ROOT, args.entity, args.wiki, wikis, file_items)
    print(dump_expanded(data, normalize_format(args.format)))
    return 0


def cmd_get_classes(args):
    wikis = wc.load_wikis(ROOT)
    file_items = None
    if args.file is not None:
        primary = wc.file_mode_primary(args.wiki, wikis)
        file_items = wc.load_file_items(wc.resolve_file_path(ROOT, args.file))
        if args.entity not in file_items["entities"]:
            if args.entity in file_items["items"]:
                raise wc.CorpusError(
                    f"item '{args.entity}' in file {file_items['path']} is a relation item, not an entity"
                )
            raise wc.CorpusError(f"entity '{args.entity}' not found in file {file_items['path']}")
    else:
        primary, _ent, _source_wiki = wc.locate_entity(ROOT, args.entity, args.wiki, wikis)
    scope = wc.entity_scope(primary, wikis)
    edges, _instance_edges, _instances = wc.scoped_subclass_map(wikis, scope, file_items)
    names = wc.superclass_closure(args.entity, edges)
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
    except wc.CorpusError as e:
        print(f"error: {e}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
