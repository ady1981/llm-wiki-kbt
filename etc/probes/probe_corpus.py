#!/usr/bin/env python3
"""Review probe for a wiki: checks the YAML corpus of the target wiki — named
explicitly with `--wiki` and always evaluated together with the base
`meta_ontology` — against the rules the repository states about itself
(AGENTS.md, primary_schema, axiom entities). Every other wiki is loaded only
as the scope context of the two: its own findings are not reported.
With `--file ITEMS.yaml` it additionally probes the items of a YAML
item collection (an `examples/*.yaml` list or one single item) in the context
of the target wiki: the wiki's item schemas resolve the items' schemas, its
scope and universe resolve their endpoints and guards."""
import argparse
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

import yaml

# repo root: the optional positional argument, otherwise two levels up from
# etc/probes/; `main()` assigns it from the parsed arguments (`rel()` and the
# loaders below read it lazily)
_SCRIPT_ROOT = Path(__file__).resolve().parents[2]
ROOT = _SCRIPT_ROOT
FULL = False    # keep complete finding lists in the JSON report instead of the first 40 per code
BASE = "meta_ontology"

# the target wiki of the run (`--wiki`, required) is evaluated and reported
# together with the base; every finding is attributed to the wiki whose items
# produce it, and only the two are reported. `CUR_WIKI` names the wiki being
# loaded/checked right now; `main()` assigns `REPORT_WIKIS` from the arguments
CUR_WIKI = None
REPORT_WIKIS = None

# the shared corpus engine (`lib/wiki_corpus.py`, the same code `etc/entity_ctl.py`
# runs on) comes from the script's own repository, whatever corpus root is under review
if str(_SCRIPT_ROOT) not in sys.path:
    sys.path.insert(0, str(_SCRIPT_ROOT))

from lib import wiki_corpus as wc

findings = defaultdict(list)


def add(code, msg):
    # an unattributed context (CUR_WIKI unset) is reported rather than swallowed
    if CUR_WIKI is None or REPORT_WIKIS is None or CUR_WIKI in REPORT_WIKIS:
        findings[code].append(msg)


# ---------- loader that reports duplicate mapping keys --------------------------------
class DupLoader(yaml.SafeLoader):
    pass


def _construct_mapping(loader, node, deep=False):
    seen = set()
    for key_node, _ in node.value:
        key = loader.construct_object(key_node, deep=deep)
        if key in seen:
            add("yaml.duplicate_key", f"{loader.name}: duplicate key '{key}'")
        seen.add(key)
    return yaml.SafeLoader.construct_mapping(loader, node, deep=deep)


DupLoader.add_constructor(yaml.resolver.BaseResolver.DEFAULT_MAPPING_TAG, _construct_mapping)


def load(path):
    try:
        raw = path.read_bytes()
    except OSError as e:
        add("io.error", f"{path}: {e}")
        return None
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError as e:
        add("yaml.not_utf8", f"{rel(path)}: {e}")
        return None
    if raw.startswith(b"\xef\xbb\xbf"):
        add("yaml.bom", rel(path))
    if b"\r\n" in raw:
        add("yaml.crlf", rel(path))
    try:
        loader = DupLoader(text)
        loader.name = rel(path)
        try:
            return loader.get_single_data()
        finally:
            loader.dispose()
    except yaml.YAMLError as e:
        add("yaml.parse_error", f"{rel(path)}: {str(e)[:200]}")
        return None


def rel(p):
    return str(Path(p).relative_to(ROOT)).replace("\\", "/")


# ---------- items of a --file collection ------------------------------------------------
def file_rel(path):
    """Message path of a `--file` item: relative to the corpus root, plain when outside it."""
    try:
        return rel(path)
    except ValueError:
        return str(path)


def load_probe_file(path):
    """Items of a `--file` collection with the probe's own loading findings.

    A YAML list of items (as the `examples/*.yaml` files hold) or one single
    item; every item must carry `name` and `kind` (`entity` or `relation`). A
    file under the corpus root is read by the probe's loader, so its BOM, CRLF
    and duplicate-key findings fire for the file as for any corpus file. The
    layout-only metadata is normalised here: `__stem` mirrors the item name
    and a relation's `__dir` mirrors its schema type, because an item of a
    collection owns no file of its own.
    """
    path = Path(path)
    fre = file_rel(path)
    if path.is_relative_to(ROOT):
        data = load(path)
    else:
        try:
            data = wc.load_yaml(path)
        except wc.CorpusError as e:
            add("io.error", str(e))
            return None
    if data is None:
        return None
    items = [data] if isinstance(data, dict) else data
    if not isinstance(items, list):
        add("yaml.file_not_list", fre)
        return None
    entities, relations, seen = {}, [], set()
    for item in items:
        if not isinstance(item, dict) or not item.get("name") \
                or item.get("kind") not in ("entity", "relation"):
            add("yaml.file_item_malformed", f"{fre}: {str(item)[:80]}")
            continue
        nm = str(item["name"])
        if nm in seen:
            add("yaml.file_duplicate_item", f"{fre}: {nm}")
            continue
        seen.add(nm)
        item["__file"] = fre
        item["__stem"] = nm
        item["__from_file"] = True
        if item["kind"] == "relation":
            sch = item.get("schema")
            item["__dir"] = sch[:-7] if isinstance(sch, str) and sch.endswith("_schema") else sch
            relations.append(item)
        else:
            entities[nm] = item
    return {"entities": entities, "relations": relations}


def merge_file_items(wikis, wiki_name, file_arg):
    """Merge the items of a `--file` into its target wiki before the validation pass.

    The wiki is the context of the file's items: its `items_schema` chain
    resolves their schemas, its scope and universe resolve their endpoints and
    guards. A file entity that would shadow a same-named wiki entity is
    reported and skipped: the probe must not silently alter what the wiki
    itself asserts.
    """
    global CUR_WIKI
    CUR_WIKI = wiki_name
    try:
        path = wc.resolve_file_path(ROOT, file_arg).resolve()
    except wc.CorpusError as e:
        add("io.error", str(e))
        return
    loaded = load_probe_file(path)
    if loaded is None:
        return
    w = wikis[wiki_name]
    for nm, item in loaded["entities"].items():
        if nm in w["entities"]:
            add("entity.duplicate_name_in_wiki",
                f"{item['__file']} vs {w['entities'][nm]['__file']}")
            continue
        w["entities"][nm] = item
    w["relations"].extend(loaded["relations"])


# ---------- schemas -------------------------------------------------------------------
KNOWN_SCHEMA_KEYS = {
    "name", "extends", "kind", "description", "extraItemSchemaRules", "itemSchemaRulesExamples",
    "domain", "range", "domainGuard", "rangeGuard", "isTransitive", "isSymmetric", "isFunctional",
    "isInverseFunctional", "aggregationType", "name_translation",
}
KNOWN_RULE_KEYS = {"ruleType", "ruleParameters", "description", "example"}
KNOWN_RULE_PARAM_KEYS = {"attribute", "JSONSchema", "description"}
# `hasAttribute` is permissive (the item may carry the attribute); `mustHaveAttribute` is
# obligatory (the item must carry it). The other two are meta-rules of the schema language.
KNOWN_RULE_TYPES = {"hasAttribute", "mustHaveAttribute",
                    "allowExtraRuleParameterJSONSchema", "allowExtraDatatypeAttributes"}
# Attributes whose presence the per-item checks below already enforce with a dedicated finding
# code; the generic must-have sweep skips them to avoid reporting the same gap twice.
ENTITY_SPECIFIC = {"name", "constructedNameTemplate", "kind", "schema", "definition", "description"}
RELATION_SPECIFIC = {"name", "constructedNameTemplate", "kind", "schema", "domain", "range"}


def load_schemas(paths):
    schemas = {}
    for p in paths:
        fp = ROOT / p
        if not fp.exists():
            add("config.missing_schema_file", p)
            continue
        data = load(fp) or []
        for item in data:
            if not isinstance(item, dict) or "name" not in item:
                add("schema.malformed_item", f"{p}: {str(item)[:80]}")
                continue
            n = item["name"]
            if n in schemas and schemas[n]["__file"] != p:
                add("schema.duplicate_name", f"{n}: {schemas[n]['__file']} and {p}")
            item["__file"] = p
            schemas[n] = item
    return schemas


def chain(schemas, name):
    out, seen = [], set()
    cur = name
    while cur and cur not in seen:
        seen.add(cur)
        s = schemas.get(cur)
        if s is None:
            break
        out.append(s)
        cur = s.get("extends")
    return out


def resolved(schemas, name, key):
    for s in chain(schemas, name):
        if s.get(key) is not None:
            return s[key]
    return None


def rule_attributes(rp):
    """Attribute names governed by a rule's `ruleParameters`; `oneOf` yields its alternatives."""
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


def must_have_rules(schemas, name):
    """(owner schema, attribute names, one_of) for every `mustHaveAttribute` rule in the chain.
    `one_of` is True when the rule is an `attribute.oneOf` alternation (at least one is required)."""
    out = []
    for s in chain(schemas, name):
        for r in s.get("extraItemSchemaRules") or []:
            if r.get("ruleType") != "mustHaveAttribute":
                continue
            rp = r.get("ruleParameters")
            attrs = rule_attributes(rp)
            if not attrs:
                continue
            out.append((s["name"], attrs, isinstance(rp, dict) and isinstance(rp.get("attribute"), dict)))
    return out


def present(v):
    """A required attribute counts as carried when non-null and, for strings, non-blank."""
    if v is None:
        return False
    if isinstance(v, str):
        return v.strip() != ""
    return True


def satisfies(item, attrs, one_of):
    if one_of:
        return any(present(item.get(a)) for a in attrs)
    return all(present(item.get(a)) for a in attrs)


def schema_requires(schemas, name, attr):
    """True when the schema chain declares a `mustHaveAttribute` rule for `attr`."""
    for _owner, attrs, _one_of in must_have_rules(schemas, name):
        if attr in attrs:
            return True
    return False


def lint_schemas(schemas, only_under=None):
    """Lint schema items; `only_under` restricts reporting to schemas declared under that path
    (a wiki that imports the base schemas must not report the base findings a second time)."""
    for n, s in schemas.items():
        f = s["__file"]
        if only_under and only_under not in f:
            continue
        if not n.endswith("_schema"):
            add("schema.name_without_suffix", f"{f}: {n}")
        ext = s.get("extends")
        if ext and ext not in schemas:
            add("schema.extends_unresolved", f"{f}: {n} extends {ext}")
        for k in s:
            if k not in KNOWN_SCHEMA_KEYS and not k.startswith("__"):
                add("schema.unknown_key", f"{f}: {n}.{k}")
        for r in s.get("extraItemSchemaRules") or []:
            for k in r:
                if k not in KNOWN_RULE_KEYS:
                    add("schema.rule_unknown_key", f"{f}: {n} rule key '{k}'")
            rt = r.get("ruleType")
            if rt not in KNOWN_RULE_TYPES:
                add("schema.rule_unknown_type", f"{f}: {n} ruleType {rt!r}")
            rp = r.get("ruleParameters")
            if isinstance(rp, dict):
                for k in rp:
                    if k not in KNOWN_RULE_PARAM_KEYS:
                        add("schema.rule_unknown_param_key", f"{f}: {n} rule parameter key '{k}'")
                if "JSONSchema" in rp and rule_attributes(rp) is None:
                    add("schema.json_schema_without_attribute", f"{f}: {n}")
            if rt == "mustHaveAttribute" and not rule_attributes(rp):
                add("schema.must_have_without_attribute", f"{f}: {n}")
        # idempotency: a child must not overwrite a value defined by an ancestor
        ch = chain(schemas, n)
        for key in ("domain", "range", "domainGuard", "rangeGuard", "isTransitive", "isSymmetric",
                    "isFunctional", "isInverseFunctional", "aggregationType", "kind"):
            if key in s:
                for anc in ch[1:]:
                    if key in anc and anc[key] != s[key]:
                        add("schema.overwrites_inherited_value",
                            f"{f}: {n}.{key}={s[key]!r} overwrites {anc['name']}.{key}={anc[key]!r}")
                        break


# ---------- wiki loading --------------------------------------------------------------
def load_wiki(wdir):
    global CUR_WIKI
    CUR_WIKI = wdir.name
    w = {"dir": wdir, "name": wdir.name, "entities": {}, "relations": [], "config": None}
    cfg = wdir / "wiki_config.yaml"
    if cfg.exists():
        w["config"] = load(cfg)
    else:
        add("config.missing", rel(wdir))
    ed = wdir / "entities"
    if ed.is_dir():
        for fp in sorted(ed.glob("*.yaml")):
            d = load(fp)
            if not isinstance(d, dict):
                add("entity.not_mapping", rel(fp))
                continue
            d["__file"] = rel(fp)
            d["__stem"] = fp.stem
            nm = d.get("name", fp.stem)
            if nm in w["entities"]:
                add("entity.duplicate_name_in_wiki", f"{rel(fp)} vs {w['entities'][nm]['__file']}")
            w["entities"][nm] = d
    rd = wdir / "relations"
    if rd.is_dir():
        for sub in sorted(rd.iterdir()):
            if sub.is_dir():
                for fp in sorted(sub.glob("*.yaml")):
                    d = load(fp)
                    if not isinstance(d, dict):
                        add("relation.not_mapping", rel(fp))
                        continue
                    d["__file"] = rel(fp)
                    d["__stem"] = fp.stem
                    d["__dir"] = sub.name
                    w["relations"].append(d)
            elif sub.suffix == ".yaml":
                add("relation.file_outside_type_dir", rel(sub))
    return w


def as_list(v):
    if v is None:
        return []
    return v if isinstance(v, list) else [v]


def identity_reps(relations):
    """Canonical representative for every entity named in a `sameIdentityAs` item.

    `sameIdentityAs` is an equivalence, so the pair graph is closed transitively: the two
    terms of a pair and every term connected to them share one representative. Entities that
    do not participate in any `sameIdentityAs` item map to themselves (`reps.get(x, x)`)."""
    parent = {}

    def find(x):
        parent.setdefault(x, x)
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    for r in relations:
        if r.get("__dir") != "sameIdentityAs":
            continue
        for a in as_list(r.get("domain")):
            for b in as_list(r.get("range")):
                ra, rb = find(str(a)), find(str(b))
                if ra != rb:
                    parent[ra] = rb
    return {x: find(x) for x in parent}


def rel_neighborhood(relations, x, reps, sym_types):
    """Relation signatures of `x` over `relations`, excluding `subclassOf`.

    Each signature records the relation type, the role of `x` (or `symmetric` for symmetric
    relation types) and the other endpoints. Endpoints are normalised through `reps`, so the
    edges inside an identity group do not make its members look divergent (`subclassOf` is the
    only relation the convention allows to differ)."""
    def rep(y):
        return reps.get(y, y)

    sigs = set()
    for r in relations:
        rtype = r.get("__dir")
        if rtype == "subclassOf":
            continue
        d = [str(y) for y in as_list(r.get("domain"))]
        g = [str(y) for y in as_list(r.get("range"))]
        if x not in d and x not in g:
            continue
        others = tuple(sorted({rep(y) for y in d + g if y != x}))
        if rtype in sym_types:
            sigs.add((rtype, "symmetric", others))
        else:
            role = "both" if (x in d and x in g) else ("domain" if x in d else "range")
            sigs.add((rtype, role, others))
    return sigs


def parse_args():
    ap = argparse.ArgumentParser(
        description="Corpus review probe: checks the YAML corpus of the target wiki "
                    "(--wiki, evaluated together with the base meta_ontology) against "
                    "the rules the repository states about itself.")
    ap.add_argument("root", nargs="?", help="repository root (default: two levels up from this file)")
    ap.add_argument("--wiki", required=True, metavar="WIKI",
                    help="wiki folder name under wikis/: the target wiki of the calculation, "
                         "evaluated and reported together with the base meta_ontology")
    ap.add_argument("--file", metavar="ITEMS_YAML",
                    help="YAML file with items (a list or one item) to additionally probe in "
                         "the context of --wiki (an examples/*.yaml collection)")
    ap.add_argument("--full", action="store_true",
                    help="keep complete finding lists in the JSON report instead of the first 40 per code")
    return ap.parse_args()


def main():
    global ROOT, FULL, CUR_WIKI, REPORT_WIKIS
    args = parse_args()
    if args.root:
        ROOT = Path(args.root).resolve()
    FULL = args.full
    if not (ROOT / "wikis" / args.wiki).is_dir():
        sys.exit(f"error: unknown --wiki '{args.wiki}': no such wiki under wikis/")
    # the calculation covers the target wiki and the base; every other wiki is
    # loaded only as the scope context of the two
    REPORT_WIKIS = {BASE, args.wiki}

    wikis = {}
    for wdir in sorted((ROOT / "wikis").iterdir()):
        if wdir.is_dir():
            wikis[wdir.name] = load_wiki(wdir)

    if args.file:
        # the file's items join the target wiki before the validation pass, so
        # its schemas, scope, universe and the subclass/instance graphs cover
        # them from the start
        merge_file_items(wikis, args.wiki, args.file)

    base = wikis[BASE]
    stats = {}

    # every wiki passes the item checks: the relation graphs built here feed the
    # scope of the target and base passes below (the findings of a non-target,
    # non-base wiki are dropped by `add` through `CUR_WIKI`)
    for wname, w in wikis.items():
        CUR_WIKI = wname
        cfg = w["config"] or {}
        schema_paths = cfg.get("items_schema") or []
        schemas = load_schemas(schema_paths)
        w["schemas"] = schemas
        lint_schemas(schemas, only_under=f"wikis/{wname}/")

        # A translated entity restates a same-named entity of its origin wiki through
        # annotative translation attributes only; it is connected through the origin
        # wiki's relation items and is not a divergent shadow. Any entity schema whose
        # chain requires `name_translation` marks a translated restatement — the base
        # `translatedEntity_schema` and the wiki-local variants
        # (`translatedGeometryEntity_schema`, `translatedPersonalLifeEntity_schema`) alike.
        w["translated"] = {
            nm for nm, e in w["entities"].items()
            if e.get("schema") in schemas
            and schema_requires(schemas, e["schema"], "name_translation")
        }

        # the perspective instance is resolved in the wiki's own `entities/` first,
        # then in the base wiki's — a derived wiki may reuse the base perspective
        # entity directly, without keeping a local copy
        poc = cfg.get("perspective_of_consideration")
        if poc and not (w["dir"] / "entities" / poc).exists() \
                and not (base["dir"] / "entities" / poc).exists():
            add("config.perspective_file_missing", f"{wname}: {poc}")

        # the wiki's scope: itself plus every wiki its config links (the same scope
        # `entity_ctl` resolves names in); the base joins the scope transitively
        w["scope"] = wc.entity_scope(w, wikis)

        # visible entity universe: the wiki plus its config-linked wikis, on top of
        # the base; the wiki's own items take precedence over the linked items
        universe = dict(base["entities"])
        for scope_name in w["scope"]:
            universe.update(wikis[scope_name]["entities"])
        universe.update(w["entities"])
        w["universe"] = universe

        rel_names = {n[:-7] if n.endswith("_schema") else n for n, s in schemas.items()
                     if resolved(schemas, n, "kind") == "relation"}

        # ---- entities
        for nm, e in w["entities"].items():
            f = e["__file"]
            if e.get("name") is None:
                if e.get("constructedNameTemplate") is None:
                    add("entity.no_name", f)
            # an item of a --file collection owns no file of its own, so the
            # filename layout check does not apply to it
            elif e["name"] != e["__stem"] and not e.get("__from_file"):
                add("entity.name_ne_filename", f"{f}: name={e['name']!r}")
            if e.get("kind") != "entity":
                add("entity.kind_not_entity", f"{f}: kind={e.get('kind')!r}")
            sch = e.get("schema")
            requires_definition = bool(sch in schemas and schema_requires(schemas, sch, "definition"))
            requires_description = bool(sch in schemas and schema_requires(schemas, sch, "description"))
            if not e.get("definition") and (requires_definition or not sch):
                add("entity.no_definition", f)
            if not e.get("description") and (requires_description or not sch):
                add("entity.no_description", f)
            # entity-creation necessity: the entity must carry extra specific information,
            # either via a non-empty `essentialAttributes` or via a `description` that
            # supplements the definition (translated entities restate a justified base entity)
            if nm not in w["translated"]:
                ea = wc.essential_attributes_of(e)
                desc = (e.get("description") or "").strip()
                defn = (e.get("definition") or "").strip()
                justified = bool(ea) or (bool(desc) and desc != defn)
                if not justified:
                    add("entity.necessity_unjustified", f)
            if not sch:
                add("entity.no_schema", f)
            elif sch not in schemas:
                add("entity.schema_unresolved", f"{f}: {sch}")
            else:
                if resolved(schemas, sch, "kind") != "entity":
                    add("entity.schema_is_not_entity_schema", f"{f}: {sch}")
                names = [s["name"] for s in chain(schemas, sch)]
                if "NSEntity_schema" in names:
                    ns = wc.meta_of(e).get("entityNamespace")
                    if not ns:
                        add("entity.no_entityNamespace", f)
                # required nested keys of an attribute: `hasAttribute` is permissive, so its
                # `required` applies only when the attribute is actually carried, while
                # `mustHaveAttribute` makes both the attribute and its `required` keys obligatory
                for s in chain(schemas, sch):
                    for r in s.get("extraItemSchemaRules") or []:
                        rt = r.get("ruleType")
                        rp = r.get("ruleParameters")
                        if not isinstance(rp, dict):
                            continue
                        js = rp.get("JSONSchema")
                        attr = rp.get("attribute")
                        if not isinstance(js, dict) or not isinstance(attr, str):
                            continue
                        val = e.get(attr)
                        if rt == "hasAttribute" and not present(val):
                            continue
                        for req in js.get("required") or []:
                            if not isinstance(val, dict) or req not in val:
                                add("entity.required_attr_missing",
                                    f"{f}: {attr}.{req} required by {s['name']}")
                        if isinstance(val, dict):
                            for pk, pv in (js.get("properties") or {}).items():
                                if pk in val and pv.get("type") == "boolean" and not isinstance(val[pk], bool):
                                    add("entity.attr_type_mismatch", f"{f}: {attr}.{pk}={val[pk]!r} not boolean")
                                if pk in val and pv.get("type") == "string" and not isinstance(val[pk], str):
                                    add("entity.attr_type_mismatch", f"{f}: {attr}.{pk}={val[pk]!r} not string")
                # top-level must-have attributes, beyond those checked with a dedicated code above
                for owner, attrs, one_of in must_have_rules(schemas, sch):
                    if set(attrs) <= ENTITY_SPECIFIC:
                        continue
                    if not satisfies(e, attrs, one_of):
                        add("entity.must_have_attr_missing",
                            f"{f}: {'/'.join(attrs)} required by {owner}")
            if nm in rel_names:
                add("entity.name_equals_relation_name", f"{f}: {nm}")
            if wname != BASE and nm in base["entities"] and nm not in w["translated"]:
                b = base["entities"][nm]
                same = all(e.get(k) == b.get(k) for k in ("definition", "description", "schema",
                                                           "essentialAttributes", "accidentalAttributes"))
                add("entity.shadows_base_same" if same else "entity.shadows_base_divergent", f)

        # ---- relations
        inst_of = defaultdict(set)      # instance -> classes
        sub = defaultdict(set)          # child -> parents
        part = defaultdict(set)
        haspart = defaultdict(set)
        disjoint = []
        sameid = []
        for r in w["relations"]:
            f = r["__file"]
            sch = r.get("schema")
            d, g = as_list(r.get("domain")), as_list(r.get("range"))
            if r.get("kind") != "relation":
                add("relation.kind_not_relation", f"{f}: kind={r.get('kind')!r}")
            if not sch:
                add("relation.no_schema", f)
                continue
            if sch not in schemas:
                add("relation.schema_unresolved", f"{f}: {sch}")
            elif resolved(schemas, sch, "kind") != "relation":
                add("relation.schema_is_not_relation_schema", f"{f}: {sch}")
            if sch in schemas:
                # top-level must-have attributes, beyond those checked with a dedicated code below
                for owner, attrs, one_of in must_have_rules(schemas, sch):
                    if set(attrs) <= RELATION_SPECIFIC:
                        continue
                    if not satisfies(r, attrs, one_of):
                        add("relation.must_have_attr_missing",
                            f"{f}: {'/'.join(attrs)} required by {owner}")
            rtype = sch[:-7] if sch.endswith("_schema") else sch
            if rtype != r["__dir"]:
                add("relation.dir_ne_schema", f"{f}: schema={sch}")
            # an item of a --file collection owns no file of its own, so the
            # filename layout check does not apply to it
            if r.get("name") != r["__stem"] and not r.get("__from_file"):
                add("relation.name_ne_filename", f"{f}: name={r.get('name')!r}")
            expect = f"{', '.join(map(str, d))} {rtype} {', '.join(map(str, g))}"
            if r.get("name") and r["name"] != expect:
                add("relation.name_ne_constructed", f"{f}: expected {expect!r}")
            if not isinstance(r.get("domain"), list) or not isinstance(r.get("range"), list):
                add("relation.domain_or_range_not_list", f)
            for x in d + g:
                if x not in universe:
                    add("relation.endpoint_unknown_entity", f"{f}: {x!r}")
            if "superclass" in r and sorted(map(str, as_list(r["superclass"]))) != sorted(map(str, g)) \
                    and rtype == "subclassOf":
                add("relation.superclass_ne_range", f)
            forward_part = ("partOf", "compositionallyPartOf", "structuralPartOf",
                            "conceptuallyContainedIn", "spatiallyLocatedIn")
            inverse_part = ("hasPart", "hasCompositionalPart", "hasConceptualPart",
                            "hasSpatialPart", "hasStructuralPart")
            if "wholeClass" in r:
                # wholeClass names the whole: the `range` on forward part relations,
                # the `domain` on backward-directional has*Part relations
                mirror = d if rtype in inverse_part else g
                if sorted(map(str, as_list(r["wholeClass"]))) != sorted(map(str, mirror)):
                    add("relation.wholeClass_ne_range", f)
            if r.get("is_correct") is False:
                add("relation.is_correct_false", f)
            if rtype == "instanceOf":
                for a in d:
                    inst_of[a].update(g)
            elif rtype == "subclassOf":
                for a in d:
                    sub[a].update(g)
            elif rtype == "superclassOf":
                for a in g:
                    sub[a].update(d)
            elif rtype in forward_part:
                for a in d:
                    part[a].update(g)
            elif rtype in inverse_part:
                for a in d:
                    haspart[a].update(g)
            if rtype in ("disjointWith",):
                for a in d:
                    for b in g:
                        disjoint.append((a, b, f))
            if rtype == "disjointUnionOf":
                for i, a in enumerate(g):
                    for b in g[i + 1:]:
                        disjoint.append((a, b, f))
                for a in g:  # disjointUnionOf member subsumption axiom
                    for c in d:
                        sub[a].add(c)
            if rtype == "sameIdentityAs":
                for a in d:
                    for b in g:
                        sameid.append((a, b, f))
        w.update(inst_of=inst_of, sub=sub, part=part, haspart=haspart, disjoint=disjoint,
                 sameid=sameid)

    # ---------- semantic checks: the target wiki and the base, each on the graph of its scope ----------
    for wname, w in wikis.items():
        if wname not in REPORT_WIKIS:
            continue
        CUR_WIKI = wname
        b = base
        sub = defaultdict(set)
        inst_of = defaultdict(set)
        # the wiki is evaluated on the class/instance graph of its whole scope (itself
        # plus every wiki its config links), not just base + own: the scope graph carries
        # the `instanceOf` edges that decide the instance-level `domainGuard`/`rangeGuard`
        # checks of the wiki's own relation items
        for scope_name in w["scope"]:
            src = wikis[scope_name]
            for k, v in src["sub"].items():
                sub[k] |= v
            for k, v in src["inst_of"].items():
                inst_of[k] |= v
        disjoint = list(b["disjoint"]) + (list(w["disjoint"]) if wname != BASE else [])

        def ancestors(x, graph=sub):
            out, stack = set(), list(graph.get(x, ()))
            while stack:
                n = stack.pop()
                if n not in out:
                    out.add(n)
                    stack.extend(graph.get(n, ()))
            return out

        anc = {x: ancestors(x) for x in set(sub) | set(w["universe"])}

        # entity definition method declaration: every entity records, under its own name in
        # the `accidentalAttributes.definitionMethodStack`, the actual method of definition
        # applied to create it; the value must name an existing `entity definition method`
        # (the class or a subclass, looked up in the merged base+wiki graph). Translated
        # entities restate a base entity that already declares its method and are exempt.
        allowed_methods = {"entity definition method"} | {
            x for x in anc if "entity definition method" in anc[x]}
        for nm, e in w["entities"].items():
            if nm in w["translated"]:
                continue
            stack = wc.accidental_attributes_of(e).get("definitionMethodStack") or {}
            node = stack.get(nm)
            if isinstance(node, str) and node.strip():
                if node not in allowed_methods:
                    add("entity.definitionMethod_unknown",
                        f"{e['__file']}: accidentalAttributes.definitionMethodStack.{nm}="
                        f"{node!r} is not an entity definition method")
            else:
                add("entity.definitionMethod_missing",
                    f"{e['__file']}: accidentalAttributes.definitionMethodStack.{nm}")

        # Report only what this wiki itself asserts: every wiki is evaluated on the graph of
        # its scope, and the scope findings must not be counted again for each member wiki.
        own_inst = set(w["inst_of"])
        own_classes = set(anc) if wname == BASE else set(w["sub"])

        # cycles
        for x, a in anc.items():
            if x in a and x in own_classes:
                add("sem.subclassOf_cycle", f"{wname}: {x}")

        instances = set(inst_of)
        classes_with_instances = {c for cs in inst_of.values() for c in cs}
        for x in sorted(own_inst & classes_with_instances):
            add("sem.second_order_instantiation", f"{wname}: '{x}' is an instance and also has instances")
        for x in sorted(own_inst):
            if sub.get(x):
                add("sem.instance_in_subclassOf_domain", f"{wname}: instance '{x}' subclassOf {sorted(sub[x])}")
        for child, parents in sub.items():
            for p in parents:
                if p in instances and child in own_classes:
                    add("sem.instance_in_subclassOf_range", f"{wname}: '{child}' subclassOf instance '{p}'")

        # instanceOf range must be a class that admits direct instances: the range
        # itself must not be marked `meta.admitsDirectInstances: false`
        # (meta/helper classes such as entity, abstract, concrete)
        for inst, classes in w["inst_of"].items():
            for c in classes:
                ent = base["entities"].get(c) or w["entities"].get(c) or {}
                if wc.meta_of(ent).get("admitsDirectInstances") is False:
                    add("sem.instanceOf_range_not_instantiable", f"{wname}: {inst} instanceOf {c}")

        # disjointness: nothing may sit under both sides
        seen_pairs = set()
        for a, bb, f in disjoint:
            key = frozenset((a, bb))
            if key in seen_pairs:
                continue
            seen_pairs.add(key)
            for x, up in anc.items():
                full = up | {x}
                if a in full and bb in full and x not in (a, bb) and x in own_classes:
                    add("sem.disjointness_violated_by_class", f"{wname}: '{x}' is under both '{a}' and '{bb}' ({f})")
            if (a in (anc.get(bb, set())) or bb in (anc.get(a, set()))) and f.startswith(f"wikis/{wname}/"):
                add("sem.disjoint_classes_in_subclass_relation", f"{wname}: '{a}' / '{bb}' ({f})")
            for inst, classes in w["inst_of"].items():
                full = set()
                for c in classes:
                    full |= anc.get(c, set()) | {c}
                if a in full and bb in full:
                    add("sem.disjointness_violated_by_instance", f"{wname}: instance '{inst}' under '{a}' and '{bb}' ({f})")

        # partOf / hasPart duality (dual relation consistency axiom)
        p_pairs = {(a, x) for a, xs in w["part"].items() for x in xs}
        h_pairs = {(x, a) for a, xs in w["haspart"].items() for x in xs}  # normalised to (part, whole)
        stats.setdefault(wname, {})["partOf_pairs"] = len(p_pairs)
        stats[wname]["hasPart_pairs"] = len(h_pairs)
        stats[wname]["partOf_without_hasPart"] = len(p_pairs - h_pairs)
        stats[wname]["hasPart_without_partOf"] = len(h_pairs - p_pairs)
        for a, x in sorted(p_pairs & h_pairs):
            pass
        w["dual_only_part"] = sorted(p_pairs - h_pairs)
        w["dual_only_has"] = sorted(h_pairs - p_pairs)

        # schema-level domain / range conformance
        schemas = w["schemas"]
        combined = list(base["relations"]) if wname == BASE else list(base["relations"]) + list(w["relations"])
        reps = identity_reps(combined)
        groups = defaultdict(set)
        for e, rp in reps.items():
            groups[rp].add(e)
        for r in w["relations"]:
            sch = r.get("schema")
            if sch not in schemas:
                continue
            for side in ("domain", "range"):
                allowed = as_list(resolved(schemas, sch, side))
                if not allowed or "entity" in allowed:
                    continue
                for x in as_list(r.get(side)):
                    # sameIdentityAs is an equivalence: a term conforms if an identical term does
                    full = anc.get(x, set()) | {x} | set(groups.get(reps.get(x, x), ()))
                    for y in groups.get(reps.get(x, x), ()):
                        full |= anc.get(y, set())
                    for c in inst_of.get(x, ()):
                        full |= anc.get(c, set()) | {c}
                    if not (full & set(allowed)):
                        add("sem.endpoint_outside_schema_" + side, f"{r['__file']}: '{x}' not under {allowed}")
            for side, gk in (("domain", "domainGuard"), ("range", "rangeGuard")):
                guard = resolved(schemas, sch, gk) or "both"
                for x in as_list(r.get(side)):
                    is_inst = x in instances
                    if guard == "class" and is_inst:
                        add("sem.guard_class_violated", f"{r['__file']}: {side} '{x}' is an instance")
                    if guard == "instance" and not is_inst:
                        add("sem.guard_instance_violated", f"{r['__file']}: {side} '{x}' is not an instance")
            # whole/part abstraction-level guard: in a part-whole relation an instance
            # whole may have only instance parts. The whole is the `range` on the
            # `partOf_schema` family and the `domain` on the `hasPart_schema` family;
            # the guard binds every schema extending either root.
            chain_names = {s["name"] for s in chain(schemas, sch)}
            if "partOf_schema" in chain_names:
                wholes, parts = as_list(r.get("range")), as_list(r.get("domain"))
            elif "hasPart_schema" in chain_names:
                wholes, parts = as_list(r.get("domain")), as_list(r.get("range"))
            else:
                wholes = parts = None
            if wholes is not None:
                for wi in wholes:
                    if wi not in instances:
                        continue
                    for pt in parts:
                        if pt not in instances:
                            add("sem.guard_whole_part_level_violated",
                                f"{r['__file']}: instance whole '{wi}' has class part '{pt}'")

        # sameIdentityAs synonym/origin convention: the domain (synonym) and the range (origin)
        # must share definition, description and every relation except subclassOf
        if w["sameid"]:
            sym_types = {n[:-7] for n, s in schemas.items()
                         if resolved(schemas, n, "isSymmetric") is True}
            for a, bb, f in w["sameid"]:
                if not f.startswith(f"wikis/{wname}/"):
                    continue
                ea = w["universe"].get(a)
                eb = w["universe"].get(bb)
                if not isinstance(ea, dict) or not isinstance(eb, dict):
                    continue
                if ea.get("definition") != eb.get("definition"):
                    add("sem.sameIdentityAs_definition_divergent", f"{wname}: {a} / {bb} ({f})")
                if ea.get("description") != eb.get("description"):
                    add("sem.sameIdentityAs_description_divergent", f"{wname}: {a} / {bb} ({f})")
                if ea.get("essentialAttributes") != eb.get("essentialAttributes"):
                    add("sem.sameIdentityAs_essentials_divergent", f"{wname}: {a} / {bb} ({f})")
                na = rel_neighborhood(combined, a, reps, sym_types)
                nb = rel_neighborhood(combined, bb, reps, sym_types)
                if na != nb:
                    add("sem.sameIdentityAs_relations_divergent",
                        f"{wname}: {a} / {bb} ({f}): only in {a}: {sorted(na - nb)}; "
                        f"only in {bb}: {sorted(nb - na)}")

        # identification commitment: `isIdentifiedByEssentialAttributes: true` set on a class
        # is inherited by every subclass and by every instance of the class or of any subclass.
        # The effective flag value is calculated by the shared lib expansion — the same code
        # `entity_ctl expand` uses — over the merged class+instance edges; the lookup is
        # base-first: a base entity re-declared as a translated item must not mask the base
        # commitment.
        edges = defaultdict(set)
        for src in (sub, inst_of):
            for k, v in src.items():
                edges[k] |= v

        def flag_lookup(nm2):
            return base["entities"].get(nm2) or w["entities"].get(nm2)

        flagged = {nm2 for nm2 in set(base["entities"]) | set(w["entities"])
                   if wc.identification_flag_in_effect(nm2, edges, flag_lookup) is True}

        def committed_above(nm2):
            hit = set(anc.get(nm2, ()) or set()) & flagged           # class channel
            for c in inst_of.get(nm2, ()):                           # instance channel
                if c in flagged:
                    hit.add(c)
                hit |= (anc.get(c, ()) or set()) & flagged
            return hit

        # entity identification by essential attributes: every entity whose commitment is in
        # effect — the flag set explicitly, or inherited through the subclass/instance channel
        # — is uniquely identified by the values of its essential attributes within its class.
        # A `sameIdentityAs` synonym and its origin are one entity, so the identity group counts
        # once (collapsed through `reps`) and is never a duplicate of itself. The flag itself is
        # an essential attribute but is normalised away: it is effective on every compared entity.
        committed = {}
        for nm, e in w["entities"].items():
            if nm in w["translated"] or nm not in flagged:
                continue
            committed.setdefault(e.get("schema"), {}).setdefault(reps.get(nm, nm), (nm, e))
        for sch, by_rep in sorted(committed.items()):
            for r1, (_, e1) in sorted(by_rep.items()):
                peers = sorted(f"{by_rep[r2][0]} ({by_rep[r2][1]['__file']})" for r2 in by_rep
                               if r2 != r1 and wc.identification_comparison_values(by_rep[r2][1])
                               == wc.identification_comparison_values(e1))
                if peers:
                    inherited = "" if wc.essential_attributes_of(e1).get(
                        wc.IDENTIFICATION_FLAG) is True else " (commitment inherited)"
                    add("entity.essential_values_not_unique",
                        f"{e1['__file']}: same essential values as {', '.join(peers)}{inherited}")

        # class-level uniqueness of the essential attribute values: for every class, its direct
        # subclass-entities and direct instance-entities whose commitment is in effect are
        # uniquely identified by their essential attribute values — no two members of one class
        # may share the same combination of essential attribute values, whatever item schemas
        # declare them (a collision the schema-level check above cannot see when the members
        # use different schemas, or when a derived wiki's member collides with a base member).
        # The members are resolved in the wiki's whole scope universe, but a collision is
        # reported only by a wiki that owns a colliding member or the class itself: the base
        # wiki reports the pairs of its own graph, and a derived wiki never re-reports a
        # base-internal pair. The same declared-value comparison applies: the flag is
        # normalised away, a `sameIdentityAs` identity group counts once (collapsed through
        # `reps`) and a translated entity is excluded. The default `subclassOf entity` edges
        # are not materialised (the same explicit graph every other check of the loop uses),
        # so a class's members are its explicitly asserted direct subclasses and instances.
        direct_children = defaultdict(set)   # class -> direct subclass entities
        for child, parents in sub.items():
            for p in parents:
                direct_children[p].add(child)
        direct_instances = defaultdict(set)  # class -> direct instance entities
        for inst, classes in inst_of.items():
            for c in classes:
                direct_instances[c].add(inst)
        # the members are resolved in the whole universe, so the commitment is calculated over
        # the universe names too (the shared lib expansion, own-first lookup — unlike the
        # base-first `flagged` above, whose name coverage is base+own only)
        universe_flagged = {nm2 for nm2 in w["universe"]
                            if wc.identification_flag_in_effect(nm2, edges, w["universe"].get) is True}

        def own_entity(nm2):
            return nm2 in w["entities"] and nm2 not in w["translated"]

        for c in sorted(set(direct_children) | set(direct_instances)):
            by_rep, own_members = {}, defaultdict(list)
            for nm in sorted(direct_children[c] | direct_instances[c]):
                if nm in w["translated"] or nm not in universe_flagged:
                    continue
                e = w["universe"].get(nm)
                if not isinstance(e, dict):
                    continue
                rep = reps.get(nm, nm)
                by_rep.setdefault(rep, (nm, e))
                if own_entity(nm):
                    own_members[rep].append(nm)
            if len(by_rep) < 2:
                continue
            for r1 in sorted(by_rep):
                n1, e1 = by_rep[r1]
                peer_reps = sorted(r2 for r2 in by_rep if r2 != r1
                                   and wc.identification_comparison_values(by_rep[r2][1])
                                   == wc.identification_comparison_values(e1))
                if not peer_reps:
                    continue
                peers = ", ".join(f"{by_rep[r2][0]} ({by_rep[r2][1]['__file']})" for r2 in peer_reps)
                # the wiki owns a colliding member: one finding per own member of the group
                for nm in own_members.get(r1, ()):
                    e = w["entities"][nm]
                    inherited = "" if wc.essential_attributes_of(e).get(
                        wc.IDENTIFICATION_FLAG) is True else " (commitment inherited)"
                    add("entity.essential_values_not_unique_in_class",
                        f"{e['__file']}: same essential values as {peers} under class '{c}'{inherited}")
                # the wiki owns the class while no member of the colliding pair is its own:
                # one finding per pair, attributed to the class entity's file
                if own_entity(c) and not own_members.get(r1) \
                        and not any(own_members.get(r2) for r2 in peer_reps):
                    for r2 in peer_reps:
                        if by_rep[r2][0] > n1:
                            add("entity.essential_values_not_unique_in_class",
                                f"{w['entities'][c]['__file']}: members '{n1}' and "
                                f"'{by_rep[r2][0]}' share the same essential values")

        # an explicit `false` under a committed class overwrites an inherited defined value
        for nm2, e2 in w["entities"].items():
            if nm2 in w["translated"]:
                continue
            if wc.essential_attributes_of(e2).get(wc.IDENTIFICATION_FLAG) is not False:
                continue
            # the commitment is shared identity-wide: a synonym is checked together with its origin
            group = [nm2] + [m for m, r2 in reps.items() if r2 == reps.get(nm2, nm2) and m != nm2]
            hit = set()
            for m in group:
                hit |= committed_above(m)
            if hit:
                add("sem.identification_optout_violated",
                    f"{e2['__file']}: '{nm2}' sets isIdentifiedByEssentialAttributes: false "
                    f"under committed class(es) {sorted(hit)}")

        # orphans: entity with no relation at all
        touched = set()
        for r in w["relations"]:
            touched.update(map(str, as_list(r.get("domain"))))
            touched.update(map(str, as_list(r.get("range"))))
        for nm in (w["entities"] if w["relations"] else ()):
            if nm not in touched and nm != "entity" and nm not in w["translated"]:
                add("sem.entity_without_any_relation", f"{wname}: {nm}")

        # redundant explicit subclassOf (derivable by transitivity) — practice consistency
        direct = {(c, p) for c, ps in w["sub"].items() for p in ps}
        redundant = 0
        for c, p in direct:
            others = w["sub"][c] - {p}
            if any(p in (anc.get(o, set()) | {o}) for o in others):
                redundant += 1
        stats.setdefault(wname, {}).update(
            entities=len(w["entities"]), relations=len(w["relations"]),
            subclass_edges=len(direct), subclass_edges_redundant=redundant,
            relation_types=dict(Counter(r["__dir"] for r in w["relations"])),
            is_correct_present=sum(1 for r in w["relations"] if "is_correct" in r),
            instances=len(w["inst_of"]),
        )

    out = {
        # the stats and the dual pairs of the calculation's two wikis: the target and the base
        "stats": stats,
        "counts": {k: len(v) for k, v in sorted(findings.items())},
        # the stored report keeps the first 40 lines per code; run with --full for complete lists
        "findings": {k: (v[:40] + [f"... and {len(v) - 40} more"] if len(v) > 40 and not FULL else v)
                     for k, v in ((k, sorted(v)) for k, v in sorted(findings.items()))},  # sorted: stable diffs
        "dual": {n: {"only_partOf": w.get("dual_only_part", []), "only_hasPart": w.get("dual_only_has", [])}
                 for n, w in wikis.items() if n in REPORT_WIKIS},
    }
    dest = Path(__file__).with_name("probe_corpus.report.json")
    dest.write_text(json.dumps(out, ensure_ascii=False, indent=1, default=str), encoding="utf-8")
    print(json.dumps(out["stats"], ensure_ascii=False, indent=1))
    print("---- finding counts")
    for k, v in out["counts"].items():
        print(f"{v:5d}  {k}")


if __name__ == "__main__":
    main()
