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
    ./etc/entity_ctl.py is_class '<entity>' [--format yaml|json] [--wiki <wiki>] [--root <path>]
    ./etc/entity_ctl.py get_relations '<entity>' [--format yaml|json] [--wiki <wiki>] [--root <path>]
    ./etc/entity_ctl.py diff '<left entity>' '<right entity>' [--format yaml|json] [--wiki <wiki>] [--root <path>]
    ./etc/entity_ctl.py expand '<item>' --file <items.yaml> --wiki <wiki> [--format yaml|json] [--root <path>]
    ./etc/entity_ctl.py get_classes '<entity>' --file <items.yaml> --wiki <wiki> [--format yaml|json] [--root <path>]
    ./etc/entity_ctl.py is_class '<entity>' --file <items.yaml> --wiki <wiki> [--format yaml|json] [--root <path>]
    ./etc/entity_ctl.py get_relations '<entity>' --file <items.yaml> --wiki <wiki> [--format yaml|json] [--root <path>]
    ./etc/entity_ctl.py diff '<left item>' '<right item>' --left-file <items.yaml> --right-file <items.yaml> --wiki <wiki> [--format yaml|json] [--root <path>]

    # examples
    ./etc/entity_ctl.py expand 'subclass essential attribute inheritance axiom' --format yaml --wiki 'meta_ontology' --root .
    ./etc/entity_ctl.py get_classes 'phenomenon' --format json --wiki 'meta_ontology'
    ./etc/entity_ctl.py is_class 'phenomenon' --format json --wiki 'meta_ontology'
    ./etc/entity_ctl.py get_relations 'aspect' --format json --wiki 'meta_ontology'
    ./etc/entity_ctl.py expand 'point A' --file wikis/euclidean_geometry/examples/001-i1-equilateral.yaml --wiki euclidean_geometry
    ./etc/entity_ctl.py get_classes 'point A' --file wikis/euclidean_geometry/examples/001-i1-equilateral.yaml --wiki euclidean_geometry
    ./etc/entity_ctl.py is_class 'point A' --file wikis/euclidean_geometry/examples/001-i1-equilateral.yaml --wiki euclidean_geometry
    ./etc/entity_ctl.py get_relations 'point A' --file wikis/euclidean_geometry/examples/001-i1-equilateral.yaml --wiki euclidean_geometry
    ./etc/entity_ctl.py diff 'point A' 'point E' --left-file wikis/euclidean_geometry/examples/001-i1-equilateral.yaml --right-file wikis/euclidean_geometry/examples/002-i15-vertical-angles.yaml --wiki euclidean_geometry
    ./etc/entity_ctl.py diff 'phenomenon' 'entity' --format json --wiki 'meta_ontology'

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
  ``relations/instanceOf/`` folders or in the file items) is linked to its
  ``instanceOf`` classes by the same edge map the ``subclassOf`` items use.
- ``expand`` therefore merges into an instance's own ``essentialAttributes``
  and ``accidentalAttributes`` the expanded attributes of every
  ``instanceOf`` class: the class's own values plus its superclass chain
  values, nearest first, deep-merged; an existing value is never overwritten
  (idempotence) — everything is merged, including the ``wikidataItemIDStack``
  contributed by the class chain, while the instance's own values always win.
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
  one file are an error. ``diff`` does not take ``--file``: it takes each
  side from its own optional file, ``--left-file`` and ``--right-file``, in
  the same file format.
- ``--wiki`` is required together with any of the file arguments: it names
  the underlying wiki whose item schemas, config-linked wikis and relation
  items form the context of the file's items. The file path is resolved
  relative to the current directory first and then relative to the root.
- The target item must be an item of the file. ``expand`` accepts entity and
  relation items of the file (a relation item is expanded with its schema
  stack and inherited parameter values only); ``get_classes`` accepts entity
  items only. A ``diff`` side accepts an entity item of its own side's file,
  with a wiki entity of the ``--wiki`` scope as the fallback for a side its
  file does not hold; a relation item of a side's file is not a diff side.
  ``is_class`` accepts an entity item of the file, with a wiki entity of the
  ``--wiki`` scope as the fallback when the file does not hold the name; a
  relation item of the file is rejected, exactly as for a ``diff`` side.
- All items of the file join the context: the file's ``subclassOf`` items add
  class-graph edges, the file's ``instanceOf`` items both mark their domains
  as instances and link each instance to its ``instanceOf`` classes, and the
  file's entities fall under the default superclass rule unless they are
  instances. A file item takes precedence over a same-named wiki entity in
  every lookup. For ``diff`` each side's file joins only that side's
  context, so the two files may hold same-named items as two different
  sides.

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
- ``accidentalAttributes`` are inherited by the same expansion: an entity's
  expanded accidental attributes are its own values plus every missing value
  of its parent chains — a class gains the accidentals of its ``subclassOf``
  superclasses, an instance the accidentals of its ``instanceOf`` classes and
  their superclass chains. The default superclass rule applies, so every
  entity's expanded accidental attributes carry ``entity``'s values unless the
  entity or a nearer ancestor declares its own; an entity's own declared values
  are never overwritten.
- ``meta`` is own-only: it holds the entity's item-level meta parameters
  (``entityNamespace``, ``admitsDirectInstances``) and is never inherited
  along the parent chains, so ``expand`` prints the entity's declared map.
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

Semantics of ``is_class``
-------------------------
- Prints a one-field object ``{"isClass": <bool>}`` (a YAML mapping by
  default, or JSON): ``true`` when the entity is a class (not the domain of
  any ``instanceOf`` item in scope) and ``false`` when it is an instance.
- The decision is ``lib/wiki_corpus.py``'s ``is_class_entity`` over the same
  instance set ``expand`` uses for its ``isClass`` field, so the two commands
  always agree.
- A relation item is not an entity and has no class/instance status: in file
  mode a relation item of the file is an error, while in wiki mode only
  entities resolve at all. ``*_translation`` wikis are out of scope.

Semantics of ``get_relations``
------------------------------
- Prints an object (a YAML mapping by default, or JSON) keyed by the relation
  type name, holding the range entity name of every relation item whose
  ``domain`` contains the entity: ``get_relations 'aspect'`` →
  ``{subclassOf: [abstract, entity], conceptuallyContainedIn: perspective of
  consideration, partOf: perspective of consideration, hasConceptualPart:
  facet, hasPart: facet}``.
- Only outgoing items are listed (the entity in the item's ``domain``);
  an item in which the entity is only the ``range`` is not listed.
- The relation set is the effective one, per ``AGENTS.md`` ("Schema extension
  is subsumption for relation items"): a relation item also asserts every
  relation schema its schema extends, so an item declared with
  ``conceptuallyContainedIn_schema`` contributes both ``conceptuallyContainedIn``
  and ``partOf``, and one declared with ``hasConceptualPart_schema``
  contributes ``hasConceptualPart`` and ``hasPart``. Every relation-named
  schema of the item's ``extends`` chain (up to but excluding the root
  ``relation_schema``) yields one key.
- When several items (or several subsumed types) give a relation type several
  distinct range entities, the value is the sorted, de-duplicated list of the
  names; a single range stays a bare entity name (the convention ``expand``
  uses for ``instanceOfClass``).
- For a class entity the implicit default ``subclassOf entity`` edge of the
  default superclass rule is added: the result always carries a ``subclassOf``
  key whose value includes ``entity`` (alongside any explicit ``subclassOf``
  ranges, which merge into the same sorted list). An instance gets no such
  edge, and ``entity`` itself is not given a self-loop.
- The relation items are gathered from the ``--wiki`` scope (itself plus its
  config-linked wikis) and, in file mode, from the ``--file`` items; the
  entity resolves as for ``expand``/``get_classes``, with a wiki entity of the
  ``--wiki`` scope as the fallback when the file does not hold it.
  ``*_translation`` wikis are out of scope.

Semantics of ``diff``
---------------------
- Prints the diff of the two entities' expanded ``essentialAttributes``,
  expanded ``accidentalAttributes`` and own ``meta`` as the sections
  ``essentialAttributes``, ``accidentalAttributes`` and ``meta``, each with
  the ``left``, ``right`` and ``common`` sub-fields; all nine sub-fields are
  always present, an empty one printed as an empty map.
- Each side is resolved as ``expand`` resolves its target, with one
  difference in file mode: a side's file is given per side by
  ``--left-file``/``--right-file`` — a file entity item of the side's file
  takes precedence for that side, a side its file does not hold falls back
  to a wiki entity of the ``--wiki`` scope, and a relation item of a side's
  file is not a diff side; each side's file items join only that side's
  class graph, so the two files may hold same-named items as two different
  sides. Without a side file each side resolves on its own under the single
  optional ``--wiki``: a name held by several wikis is an ambiguity error,
  so a cross-wiki pair works only when each name is unambiguous.
- Both attribute maps of a side are calculated exactly as ``expand``
  calculates them for the entity in its scope (see above); the ``meta`` map
  is the side's declared own map (own-only, never inherited).
- The split of every attribute map is path-level: a key present on one side
  only goes to that side; a nested map present on both sides is split
  recursively; a key present on both sides with equal values is
  ``common``, and with differing values it goes to both ``left`` and
  ``right`` with the respective value. The deep union of ``left`` with
  ``common`` is the left entity's map, and the deep union of ``right`` with
  ``common`` the right entity's.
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


def cmd_is_class(args):
    wikis = wc.load_wikis(ROOT)
    file_items = (
        wc.load_file_items(wc.resolve_file_path(ROOT, args.file)) if args.file is not None else None
    )
    if file_items is not None:
        primary = wc.file_mode_primary(args.wiki, wikis)
        if args.entity not in file_items["entities"]:
            if args.entity in file_items["items"]:
                raise wc.CorpusError(
                    f"item '{args.entity}' in file {file_items['path']} is a relation item, not an entity"
                )
            wc.locate_entity(ROOT, args.entity, args.wiki, wikis)
    else:
        primary, _ent, _source_wiki = wc.locate_entity(ROOT, args.entity, args.wiki, wikis)
    scope = wc.entity_scope(primary, wikis)
    _edges, _instance_edges, instances = wc.scoped_subclass_map(wikis, scope, file_items)
    result = {"isClass": wc.is_class_entity(args.entity, instances)}
    print(dump_expanded(result, normalize_format(args.format)))
    return 0


def scope_relations(wikis, scope, file_items=None):
    """Every relation item of the scope wikis, plus the `--file` relation items.

    The scope wikis' relation items live under `relations/{relation_type}/`;
    the file items join them and are taken as-is (their schemas resolve against
    the primary wiki's schema registry).
    """
    items = []
    for wname in scope:
        rdir = wikis[wname]["dir"] / "relations"
        if not rdir.is_dir():
            continue
        for sub in sorted(rdir.iterdir()):
            if sub.is_dir():
                for f in sorted(sub.glob("*.yaml")):
                    data = wc.load_yaml(f)
                    if isinstance(data, dict):
                        items.append(data)
    if file_items is not None:
        items.extend(file_items["relations"].values())
    return items


def effective_relation_types(registry, schema):
    """The relation type names a relation item with `schema` effectively asserts.

    Per `AGENTS.md` ("Schema extension is subsumption for relation items") an
    item declared with an extending relation schema also asserts the extended
    relation: every relation-named schema of the item's `extends` chain (up to
    but excluding the root `relation_schema`) contributes its type name (the
    `_schema` suffix stripped). An unresolved schema falls back to its own type
    name, so the item is still listed.
    """
    types = []
    for name in wc.schema_chain(registry, schema):
        if name != "relation_schema" and "relation_schema" in wc.schema_chain(registry, name):
            types.append(name[:-7] if name.endswith("_schema") else name)
    if not types and isinstance(schema, str) and schema:
        types.append(schema[:-7] if schema.endswith("_schema") else schema)
    return types


def cmd_get_relations(args):
    wikis = wc.load_wikis(ROOT)
    file_items = (
        wc.load_file_items(wc.resolve_file_path(ROOT, args.file)) if args.file is not None else None
    )
    if file_items is not None:
        primary = wc.file_mode_primary(args.wiki, wikis)
        if args.entity not in file_items["entities"]:
            if args.entity in file_items["items"]:
                raise wc.CorpusError(
                    f"item '{args.entity}' in file {file_items['path']} is a relation item, not an entity"
                )
            wc.locate_entity(ROOT, args.entity, args.wiki, wikis)
    else:
        primary, _ent, _source_wiki = wc.locate_entity(ROOT, args.entity, args.wiki, wikis)
    scope = wc.entity_scope(primary, wikis)
    registry = wc.schema_registry(ROOT, primary)
    _edges, _instance_edges, instances = wc.scoped_subclass_map(wikis, scope, file_items)
    ranges = {}
    for item in scope_relations(wikis, scope, file_items):
        domain = item.get("domain")
        if not isinstance(domain, list) or args.entity not in [str(x) for x in domain]:
            continue
        range_val = item.get("range")
        if isinstance(range_val, list):
            item_ranges = [str(x) for x in range_val]
        elif range_val is None:
            item_ranges = []
        else:
            item_ranges = [str(range_val)]
        for rtype in effective_relation_types(registry, item.get("schema")):
            ranges.setdefault(rtype, set()).update(item_ranges)
    if wc.is_class_entity(args.entity, instances) and args.entity != wc.DEFAULT_SUPERCLASS:
        ranges.setdefault("subclassOf", set()).add(wc.DEFAULT_SUPERCLASS)
    result = {}
    for rtype in sorted(ranges):
        names = sorted(ranges[rtype])
        result[rtype] = names[0] if len(names) == 1 else names
    print(dump_expanded(result, normalize_format(args.format)))
    return 0


def diff_side(name, wiki_arg, wikis, file_items):
    """(expanded essentialAttributes, expanded accidentalAttributes, own meta) of one diff side.

    The essentials and accidentals are expanded along the parent chains; `meta`
    is own-only (never inherited), so it is the entity's declared map.
    """
    if file_items is not None:
        primary = wc.file_mode_primary(wiki_arg, wikis)
        if name not in file_items["entities"]:
            if name in file_items["items"]:
                raise wc.CorpusError(
                    f"item '{name}' in file {file_items['path']} is a relation item, not an entity"
                )
            wc.locate_entity(ROOT, name, wiki_arg, wikis)
    else:
        primary, _ent, _source_wiki = wc.locate_entity(ROOT, name, wiki_arg, wikis)
    scope = wc.entity_scope(primary, wikis)
    file_entities = file_items["entities"] if file_items is not None else None
    edges, _instance_edges, _instances = wc.scoped_subclass_map(wikis, scope, file_items)
    essentials = wc.inherited_essential_attributes(name, edges, scope, wikis, file_entities)
    accidentals = wc.inherited_accidental_attributes(name, edges, scope, wikis, file_entities)
    meta = wc.meta_of(wc.entity_in_scope(name, scope, wikis, file_entities) or {})
    return essentials, accidentals, meta


def cmd_diff(args):
    wikis = wc.load_wikis(ROOT)
    left_file_items = (
        wc.load_file_items(wc.resolve_file_path(ROOT, args.left_file)) if args.left_file is not None else None
    )
    right_file_items = (
        wc.load_file_items(wc.resolve_file_path(ROOT, args.right_file)) if args.right_file is not None else None
    )
    left_essentials, left_accidentals, left_meta = diff_side(args.left, args.wiki, wikis, left_file_items)
    right_essentials, right_accidentals, right_meta = diff_side(args.right, args.wiki, wikis, right_file_items)
    essentials_left, essentials_right, essentials_common = wc.diff_maps(
        left_essentials, right_essentials
    )
    accidentals_left, accidentals_right, accidentals_common = wc.diff_maps(
        left_accidentals, right_accidentals
    )
    meta_left, meta_right, meta_common = wc.diff_maps(left_meta, right_meta)
    result = {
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
    print(dump_expanded(result, normalize_format(args.format)))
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
    is_class_cmd = sub.add_parser(
        "is_class",
        help="print {\"isClass\": bool}: whether the entity is a class (true) or an instance (false)",
    )
    is_class_cmd.add_argument("entity", help="entity name")
    is_class_cmd.add_argument(
        "--format",
        dest="format",
        default="yaml",
        type=str.lower,
        help="output format: yaml (default) or json",
    )
    is_class_cmd.add_argument("--wiki", default=None, help="wiki folder name under wikis/")
    is_class_cmd.add_argument(
        "--file",
        default=None,
        help="YAML file with items (a list or one item): a file entity item takes precedence, with a wiki entity of --wiki as fallback (requires --wiki)",
    )
    is_class_cmd.add_argument("--root", default=None, help="repository root (default: parent of etc/)")
    is_class_cmd.set_defaults(func=cmd_is_class)
    get_relations_cmd = sub.add_parser(
        "get_relations",
        help="print the entity's effective outgoing relations: a mapping of relation type to range entity name",
    )
    get_relations_cmd.add_argument("entity", help="entity name")
    get_relations_cmd.add_argument(
        "--format",
        dest="format",
        default="yaml",
        type=str.lower,
        help="output format: yaml (default) or json",
    )
    get_relations_cmd.add_argument("--wiki", default=None, help="wiki folder name under wikis/")
    get_relations_cmd.add_argument(
        "--file",
        default=None,
        help="YAML file with items (a list or one item): its relation items join the wiki ones, with a wiki entity of --wiki as fallback (requires --wiki)",
    )
    get_relations_cmd.add_argument("--root", default=None, help="repository root (default: parent of etc/)")
    get_relations_cmd.set_defaults(func=cmd_get_relations)
    diff_cmd = sub.add_parser(
        "diff",
        help="diff the expanded essentialAttributes / accidentalAttributes and own meta of two entities: left / right / common",
    )
    diff_cmd.add_argument("left", help="left entity or item name")
    diff_cmd.add_argument("right", help="right entity or item name")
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
        help="YAML file with items (a list or one item): a file entity item takes precedence for the left side (requires --wiki)",
    )
    diff_cmd.add_argument(
        "--right-file",
        default=None,
        help="YAML file with items (a list or one item): a file entity item takes precedence for the right side (requires --wiki)",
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
