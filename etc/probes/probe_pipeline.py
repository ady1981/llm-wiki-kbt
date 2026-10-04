#!/usr/bin/env python3
"""Second probe: the self_consistency pipeline (examples -> discussions -> concerns/hypotheses/problems),
example files, and generated tables. The wiki carrying the pipeline is named explicitly
with the required `--wiki` argument (currently `meta_ontology_self_consistency`); the
base `meta_ontology` tables it checks against stay implicit."""
import argparse
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

import yaml


def parse_args():
    ap = argparse.ArgumentParser(
        description="Self_consistency pipeline probe: examples -> discussions -> "
                    "concerns/hypotheses/problems -> relations, example files, and "
                    "the generated tables of the base wiki.")
    ap.add_argument("root", nargs="?", help="repository root (default: two levels up from this file)")
    ap.add_argument("--wiki", required=True, metavar="WIKI",
                    help="wiki folder name under wikis/: the wiki carrying the pipeline "
                         "(currently meta_ontology_self_consistency)")
    return ap.parse_args()


# repo root: explicit positional argument, otherwise two levels up from etc/probes/
args = parse_args()
ROOT = Path(args.root).resolve() if args.root else Path(__file__).resolve().parents[2]
SC = ROOT / "wikis" / args.wiki
MO = ROOT / "wikis" / "meta_ontology"
# the pipeline structure the probe reads; a wiki without it is not a pipeline wiki
_missing = [str(p.relative_to(ROOT)) for p in
            (SC, SC / "entities", SC / "relations", SC / "examples",
             SC / "generated" / "example_discussion") if not p.is_dir()]
if _missing:
    sys.exit(f"error: --wiki '{args.wiki}' does not carry the pipeline structure "
             f"(missing: {', '.join(_missing)})")
out = {}


def y(p):
    return yaml.safe_load(p.read_text(encoding="utf-8"))


def lst(v):
    return v if isinstance(v, list) else ([] if v is None else [v])


def qids_of(ea):
    """QIDs recorded by an entity: `wikidataItemID` (an instance) plus every
    `wikidataItemIDStack.*.ID` (a class's QID keyed by the class name)."""
    qids = []
    if isinstance(ea, dict):
        if ea.get("wikidataItemID"):
            qids.append(ea["wikidataItemID"])
        stack = ea.get("wikidataItemIDStack")
        if isinstance(stack, dict):
            for entry in stack.values():
                if isinstance(entry, dict) and entry.get("ID"):
                    qids.append(entry["ID"])
    return qids


# ---- instances and their classes
inst = defaultdict(set)
rels = defaultdict(list)
for d in (SC / "relations").iterdir():
    if d.is_dir():
        for f in d.glob("*.yaml"):
            r = y(f)
            rels[d.name].append(r)
            if d.name == "instanceOf":
                for a in lst(r.get("domain")):
                    inst[a].update(lst(r.get("range")))

ents = {}
for f in (SC / "entities").glob("*.yaml"):
    e = y(f)
    ents[e.get("name", f.stem)] = e

# entity files visible through the base wiki (`wikis/meta_ontology`); a derived wiki
# may reference the base wiki's perspective entity without keeping a local copy,
# so such names are not dangling
base_entities = {y(p).get("name", p.stem) for p in (MO / "entities").glob("*.yaml")}

out["instances_by_class"] = dict(Counter(c for cs in inst.values() for c in cs))
out["schemas_used_by_entities"] = dict(Counter(str(e.get("schema")) for e in ents.values()))
out["entities_without_instanceOf"] = sorted(set(ents) - set(inst))
out["instanceOf_domain_without_entity_file"] = sorted(set(inst) - set(ents) - base_entities)

concerns = {n for n, cs in inst.items() if "concern" in cs}
hyps = {n for n, cs in inst.items() if "hypothesis" in cs}
probs = {n for n, cs in inst.items() if "problem" in cs}

has_h = defaultdict(set)
for r in rels["concernHasHypothesis"]:
    for a in lst(r.get("domain")):
        has_h[a].update(lst(r.get("range")))
linked_h = {h for hs in has_h.values() for h in hs}
out["concerns_total"] = len(concerns)
out["concerns_without_hypothesis (violates REQUIREMENT GUARD of concernHasHypothesis_schema)"] = sorted(concerns - set(has_h))
out["hypotheses_total"] = len(hyps)
out["hypotheses_not_linked_from_any_concern"] = sorted(hyps - linked_h)
out["concernHasHypothesis_range_not_a_hypothesis_instance"] = sorted(linked_h - hyps)
out["concernHasHypothesis_domain_not_a_concern_instance"] = sorted(set(has_h) - concerns)

esc = {(a, b) for r in rels["escalates"] for a in lst(r.get("domain")) for b in lst(r.get("range"))}
nesc = {(a, b) for r in rels["notEscalates"] for a in lst(r.get("domain")) for b in lst(r.get("range"))}
out["escalates"] = len(esc)
out["notEscalates"] = len(nesc)
out["both_escalates_and_notEscalates"] = sorted(esc & nesc)
linked_p = {b for _, b in esc | nesc}
out["problems_total"] = len(probs)
out["problems_without_any_escalation_relation"] = len(probs - linked_p)

# ---- discussion front matter
fm_pairs = []
broken = []
fm_flag = {}
disc_dir = SC / "generated" / "example_discussion"
for f in sorted(disc_dir.glob("*.md")):
    t = f.read_text(encoding="utf-8")
    m = re.match(r"^---\n(.*?)\n---\n", t, re.S)
    if not m:
        broken.append(f"{f.name}: no front matter")
        continue
    try:
        fm = yaml.safe_load(m.group(1)) or {}
    except yaml.YAMLError as e:
        broken.append(f"{f.name}: front matter does not parse: {str(e)[:120]}")
        continue
    for c in fm.get("concerns") or []:
        for cp in lst(c.get("concern")):
            if not (ROOT / cp).exists():
                broken.append(f"{f.name}: concern file missing: {cp}")
            cn = Path(cp).stem
            for bp in c.get("byProblems") or []:
                for pp in lst(bp.get("problem")):
                    if not (ROOT / pp).exists():
                        broken.append(f"{f.name}: problem file missing: {pp}")
                    pn = Path(pp).stem
                    fm_pairs.append((cn, pn, f.name))
                    if "isEscalated" in bp:
                        fm_flag[(cn, pn)] = bp["isEscalated"]
out["discussion_files"] = len(list(disc_dir.glob("*.md")))
out["frontmatter_broken_refs"] = broken
pairs = {(a, b) for a, b, _ in fm_pairs}
out["frontmatter_concern_problem_pairs"] = len(pairs)
out["frontmatter_pairs_present_as_relation_files"] = len(pairs & (esc | nesc))
out["frontmatter_pairs_only_in_markdown"] = len(pairs - (esc | nesc))
out["relation_pairs_not_in_any_frontmatter"] = sorted((esc | nesc) - pairs)
out["isEscalated_flags_in_frontmatter"] = dict(Counter(map(str, fm_flag.values())))
out["isEscalated_flag_contradicts_relation"] = sorted(
    [f"{a} -> {b}: frontmatter={v}, relation={'escalates' if (a, b) in esc else 'notEscalates'}"
     for (a, b), v in fm_flag.items()
     if ((a, b) in esc and v is False) or ((a, b) in nesc and v is True)])
fm_concerns = {a for a, _, _ in fm_pairs}
out["concern_entities_never_cited_by_a_discussion"] = len(concerns - fm_concerns)
out["problem_entities_never_cited_by_a_discussion"] = len(probs - {b for _, b, _ in fm_pairs})

ex = sorted(p.name[:3] for p in (SC / "examples").glob("*.yaml"))
dd = sorted(p.stem for p in disc_dir.glob("*.md"))
out["examples_total"] = len(ex)
out["examples_without_discussion"] = sorted(set(ex) - set(dd))
out["discussions_without_example"] = sorted(set(dd) - set(ex))

# ---- example files: do they parse as lists, do endpoints / schemas resolve
base_schemas = set()
for p in (MO / "schemas").glob("*.yaml"):
    for s in y(p) or []:
        base_schemas.add(s["name"])
ex_issues = []
ex_stats = Counter()
for wiki in (MO, SC):
    for p in sorted((wiki / "examples").glob("*.yaml")):
        try:
            items = y(p)
        except yaml.YAMLError as e:
            ex_issues.append(f"{p.name}: parse error {str(e)[:100]}")
            continue
        if not isinstance(items, list):
            ex_issues.append(f"{p.name}: top level is not a list")
            continue
        local_schemas = {i["name"] for i in items if isinstance(i, dict) and "extends" in i and "name" in i}
        local_entities = {i.get("name") for i in items if isinstance(i, dict) and i.get("kind") == "entity"}
        names = Counter(i.get("name") for i in items if isinstance(i, dict))
        for n, c in names.items():
            if c > 1:
                ex_issues.append(f"{p.name}: duplicate item name {n!r}")
        for i in items:
            if not isinstance(i, dict):
                continue
            if "extends" in i:
                ex_stats["inline_schema"] += 1
                if i["extends"] not in base_schemas | local_schemas:
                    ex_issues.append(f"{p.name}: schema {i['name']} extends unknown {i['extends']}")
                continue
            k = i.get("kind")
            ex_stats[f"kind={k}"] += 1
            s = i.get("schema")
            if s and s not in base_schemas | local_schemas:
                ex_issues.append(f"{p.name}: item {i.get('name')!r} uses unknown schema {s}")
            if k == "entity" and not i.get("definition"):
                ex_issues.append(f"{p.name}: entity {i.get('name')!r} has no definition")
            if k == "relation":
                for x in lst(i.get("domain")) + lst(i.get("range")):
                    if x not in local_entities and x not in base_entities:
                        ex_issues.append(f"{p.name}: relation {i.get('name')!r} endpoint {x!r} undefined")
out["example_item_stats"] = dict(ex_stats)
out["example_issue_count"] = len(ex_issues)
out["example_issue_kinds"] = dict(Counter(re.sub(r"'[^']*'|\"[^\"]*\"|^[^:]+: ", "", s)[:40] for s in ex_issues))
out["example_issues_sample"] = ex_issues[:25]

# ---- generated tables vs entities
wd = (MO / "generated" / "wikidata" / "wikidata_table.md").read_text(encoding="utf-8")
entity_qids = {n: qids_of((y(MO / "entities" / f"{n}.yaml").get("essentialAttributes") or {}))
               for n in base_entities}
with_qid = {n for n, qs in entity_qids.items() if qs}
rows = set(re.findall(r"^\|\s*`?([^|`]+?)`?\s*\|", wd, re.M))
out["wikidata_entities_with_QID"] = len(with_qid)
out["wikidata_QID_entities_missing_from_table"] = sorted(n for n in with_qid if n not in wd)
# A sameIdentityAs synonym is the same concept as its origin and carries completely
# equal essentialAttributes (the sameIdentityAs_schema description in
# primary_schema.yaml), so a QID shared within one equivalence class is expected,
# not a conflict; only distinct identity classes sharing a QID are.
_sid_parent = {}


def _find(x):
    _sid_parent.setdefault(x, x)
    while _sid_parent[x] != x:
        _sid_parent[x] = _sid_parent[_sid_parent[x]]
        x = _sid_parent[x]
    return x


def _union(a, b):
    ra, rb = _find(a), _find(b)
    if ra != rb:
        _sid_parent[rb] = ra


_sid = MO / "relations" / "sameIdentityAs"
if _sid.is_dir():
    for f in _sid.glob("*.yaml"):
        r = y(f)
        for a in lst(r.get("domain")):
            for b in lst(r.get("range")):
                _union(a, b)
qids = defaultdict(list)
for n in with_qid:
    for q in dict.fromkeys(entity_qids[n]):
        qids[q].append(n)
out["wikidata_QID_shared_by_several_entities"] = {
    q: v for q, v in qids.items() if len({_find(n) for n in v}) > 1
}
out["wikidata_QID_malformed"] = sorted(q for q in qids if not re.fullmatch(r"Q[1-9]\d*", str(q)))
gi = (MO / "generated" / "grouping" / "index.md").read_text(encoding="utf-8")
out["grouping_index_entities_not_mentioned"] = sorted(n for n in base_entities if n not in gi)[:40]

dest = Path(__file__).with_name("probe_pipeline.report.json")
dest.write_text(json.dumps(out, ensure_ascii=False, indent=1, default=str), encoding="utf-8")
for k, v in out.items():
    s = json.dumps(v, ensure_ascii=False, default=str)
    print(f"{k}: {s if len(s) < 900 else s[:900] + ' …'}")
