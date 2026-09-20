#!/usr/bin/env python3
"""Satisfiability probe: decides, for the class-level fragment the wiki actually uses
(subclassOf, disjointWith, disjointUnionOf, sameIdentityAs, instanceOf), whether every class and
every instance is satisfiable, and names a minimal set of relation files to blame when it is not.

The fragment is monadic, so consistency decomposes per class / per individual into a propositional
problem over one variable per class. A 30-line DPLL is a complete decision procedure for it.
No theorem prover, no LLM, no dependencies besides PyYAML.

Usage:
  probe_sat.py [ROOT] [--drop FILE ...] [--blame CLASS ...]
Without options it reports the committed state and then one repair experiment (DEFAULT_DROP)."""
import argparse
import sys
import time
from collections import defaultdict
from pathlib import Path

import yaml

DEFAULT_DROP = ("wikis/meta_ontology/relations/subclassOf/abstract subclassOf meta entity.yaml",
                "wikis/meta_ontology/relations/subclassOf/concrete subclassOf meta entity.yaml")
DEFAULT_BLAME = ("law", "phenomenon")
DEFAULT_REPAIR_TITLE = "repair experiment: drop `abstract/concrete subclassOf meta entity`"
ENTITY_RULE = "AGENTS.md: every entity is a subclass of `entity` by default"


def parse_args():
    ap = argparse.ArgumentParser(description="Class and instance satisfiability for the monadic fragment of the wiki.")
    ap.add_argument("root", nargs="?", help="repository root (default: two levels up from this file)")
    ap.add_argument("--drop", action="append", default=[], metavar="FILE",
                    help="relation file, path relative to the repository root, to leave out in the repair "
                         "experiment; repeatable (default: the two `subclassOf meta entity` files)")
    ap.add_argument("--blame", action="append", default=[], metavar="CLASS",
                    help="class to explain with a minimal blame set; repeatable (default: law, phenomenon)")
    return ap.parse_args()


def lst(v):
    return v if isinstance(v, list) else ([] if v is None else [v])


def load_relations(root, wiki):
    out = []
    for d in sorted((wiki / "relations").iterdir()):
        if d.is_dir():
            for f in sorted(d.glob("*.yaml")):
                r = yaml.safe_load(f.read_text(encoding="utf-8"))
                out.append((d.name, lst(r.get("domain")), lst(r.get("range")),
                            str(f.relative_to(root)).replace("\\", "/")))
    return out


def load_instances(rels):
    inst = defaultdict(set)
    for kind, dom, rng, _ in rels:
        if kind == "instanceOf":
            for a in dom:
                inst[a].update(rng)
    return inst


def load_classes(wiki):
    return {yaml.safe_load(p.read_text(encoding="utf-8")).get("name", p.stem)
            for p in (wiki / "entities").glob("*.yaml")}


# ---------------------------------------------------------------- tiny DPLL over int literals
def dpll(clauses, assignment):
    clauses = [c for c in clauses]
    while True:  # unit propagation
        unit = None
        new = []
        for c in clauses:
            if any(assignment.get(abs(l)) == (l > 0) for l in c):
                continue
            rest = [l for l in c if abs(l) not in assignment]
            if not rest:
                return None
            if len(rest) == 1 and unit is None:
                unit = rest[0]
            new.append(rest)
        clauses = new
        if unit is None:
            break
        assignment = {**assignment, abs(unit): unit > 0}
    if not clauses:
        return assignment
    var = abs(clauses[0][0])
    for val in (True, False):
        res = dpll(clauses, {**assignment, var: val})
        if res is not None:
            return res
    return None


class Theory:
    def __init__(self):
        self.ids = {}
        self.groups = defaultdict(list)   # provenance -> clauses

    def v(self, name):
        return self.ids.setdefault(name, len(self.ids) + 1)

    def add(self, src, *lits):
        self.groups[src].append([(self.v(n) if pos else -self.v(n)) for n, pos in lits])

    def clauses(self, skip=()):
        return [c for g, cs in self.groups.items() if g not in skip for c in cs]

    def sat(self, assume, skip=()):
        return dpll(self.clauses(skip) + [[self.v(a)] for a in assume], {}) is not None

    def blame(self, assume):
        """Deletion-based minimal unsatisfiable subset, in units of source files."""
        keep = list(self.groups)
        for g in list(keep):
            trial = [x for x in keep if x != g]
            skip = set(self.groups) - set(trial)
            if not self.sat(assume, skip):
                keep = trial
        return keep


def build(rels, classes):
    t = Theory()
    for c in sorted(classes):
        if c != "entity":
            t.add(ENTITY_RULE, (c, False), ("entity", True))
    for kind, dom, rng, src in rels:
        if kind == "subclassOf":
            for a in dom:
                for b in rng:
                    t.add(src, (a, False), (b, True))
        elif kind == "disjointWith":
            for a in dom:
                for b in rng:
                    t.add(src, (a, False), (b, False))
        elif kind in ("disjointUnionOf", "unionOf"):
            for c in dom:
                t.add(src, (c, False), *[(m, True) for m in rng])          # covering
                for m in rng:
                    t.add(src, (m, False), (c, True))                       # member subsumption axiom
            if kind == "disjointUnionOf":
                for i, a in enumerate(rng):
                    for b in rng[i + 1:]:
                        t.add(src, (a, False), (b, False))
        elif kind in ("sameIdentityAs", "byInstancesEquivalentTo"):
            for a in dom:
                for b in rng:
                    if a in classes and b in classes:
                        t.add(src, (a, False), (b, True))
                        t.add(src, (b, False), (a, True))
    return t


def report(title, rels, classes, instances, blame, drop=()):
    rels = [r for r in rels if r[3] not in drop]
    t0 = time.time()
    t = build(rels, classes)
    bad_classes = sorted(c for c in classes if not t.sat([c]))
    bad_inst = sorted(i for i, types in instances.items() if not t.sat(sorted(types)))
    print(f"\n=== {title}")
    print(f"classes: {len(classes)}, unsatisfiable: {len(bad_classes)}")
    print(f"instances: {len(instances)}, unsatisfiable: {len(bad_inst)}")
    print(f"propositional variables: {len(t.ids)}, clauses: {len(t.clauses())}, time: {time.time() - t0:.2f}s")
    if bad_classes:
        print("satisfiable classes:", sorted(set(classes) - set(bad_classes)))
        for probe in (blame or DEFAULT_BLAME):
            if probe not in classes:
                print(f"`{probe}` is not a class of the base wiki")
            elif probe not in bad_classes:
                if blame:
                    print(f"`{probe}` is satisfiable, nothing to blame")
            else:
                t1 = time.time()
                mus = t.blame([probe])
                print(f"minimal blame set for `{probe}` ({len(mus)} sources, {time.time() - t1:.1f}s):")
                for g in mus:
                    print("   -", g)
    return bad_classes, bad_inst


def resolve_drop(args, rels):
    if not args.drop:
        return DEFAULT_DROP, DEFAULT_REPAIR_TITLE
    drop = tuple(d.replace("\\", "/") for d in args.drop)
    known = {r[3] for r in rels}
    missing = [d for d in drop if d not in known]
    if missing:
        sys.exit("no such relation file in the base wiki:\n  " + "\n  ".join(missing))
    return drop, f"repair experiment: drop {len(drop)} file(s)\n  " + "\n  ".join(drop)


def main():
    args = parse_args()
    root = Path(args.root).resolve() if args.root else Path(__file__).resolve().parents[2]
    base = root / "wikis" / "meta_ontology"
    sc = root / "wikis" / "meta_ontology_self_consistency"

    rels = load_relations(root, base)
    inst = load_instances(rels)
    inst_sc = load_instances(load_relations(root, sc))

    classes = load_classes(base) - set(inst)
    all_inst = {**inst, **inst_sc}
    drop, title = resolve_drop(args, rels)

    report("as committed", rels, classes, all_inst, args.blame)
    report(title, rels, classes, all_inst, args.blame, drop=drop)


if __name__ == "__main__":
    main()
