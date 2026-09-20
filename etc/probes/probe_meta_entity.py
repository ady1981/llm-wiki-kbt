#!/usr/bin/env python3
"""Tests the author's stated reading of `meta entity` against the files.

The reading (chat, 2026-09-20): a meta entity is an intermediate class; instances attach only to the
last (leaf) class, and every class above that leaf is a meta entity. This is not written in the
repository, so the check lives in its own script and not among the repository rules of probe_corpus.py.

Questions:
  1. do instances attach only to leaf classes?                        (the practice)
  2. are intermediate classes kept out of `instantiable`?             (the labelling)
  3. are leaf classes kept out of `meta entity` once the repository's own
     subclassOf transitivity axiom is applied?                        (the encoding)
"""
import sys
from collections import defaultdict
from pathlib import Path

import yaml

ROOT = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parents[2]
WIKIS = ROOT / "wikis"
MARKERS = {"meta entity", "noninstantiable", "instantiable"}     # the labels themselves, not classified


def lst(v):
    return v if isinstance(v, list) else ([] if v is None else [v])


def relations(wiki, kind):
    d = WIKIS / wiki / "relations" / kind
    return [yaml.safe_load(p.read_text(encoding="utf-8")) for p in sorted(d.glob("*.yaml"))] if d.is_dir() else []


def main():
    parents, children = defaultdict(set), defaultdict(set)
    for r in relations("meta_ontology", "subclassOf"):
        for a in lst(r.get("domain")):
            for b in lst(r.get("range")):
                parents[a].add(b)
                children[b].add(a)
    for r in relations("meta_ontology", "disjointUnionOf"):          # member subsumption axiom
        for c in lst(r.get("domain")):
            for m in lst(r.get("range")):
                parents[m].add(c)
                children[c].add(m)

    instances_of = defaultdict(set)
    for wiki in ("meta_ontology", "meta_ontology_self_consistency"):
        for r in relations(wiki, "instanceOf"):
            for a in lst(r.get("domain")):
                for b in lst(r.get("range")):
                    instances_of[b].add(a)

    names = {yaml.safe_load(p.read_text(encoding="utf-8")).get("name", p.stem)
             for p in (WIKIS / "meta_ontology" / "entities").glob("*.yaml")}
    individuals = {i for s in instances_of.values() for i in s}
    classes = names - individuals - MARKERS

    def ancestors(x):
        out, stack = set(), list(parents[x])
        while stack:
            n = stack.pop()
            if n not in out:
                out.add(n)
                stack.extend(parents[n])
        return out

    def path(x, target, seen=()):
        if x == target:
            return [x]
        for p in sorted(parents[x]):
            if p not in seen:
                rest = path(p, target, seen + (x,))
                if rest:
                    return [x] + rest
        return None

    intermediate = {c for c in classes if children[c] - MARKERS}
    leaf = classes - intermediate
    print(f"classes: {len(classes)} (intermediate, i.e. with subclasses: {len(intermediate)}; leaf: {len(leaf)})")

    with_inst = {c: len(instances_of[c]) for c in instances_of}
    on_intermediate = sorted(c for c in with_inst if c in intermediate)
    on_leaf = sorted(c for c in with_inst if c in leaf)
    print("\n1. practice - where instances attach")
    print(f"   intermediate classes with direct instances: {len(on_intermediate)} {on_intermediate}")
    print(f"   leaf classes with direct instances: {len(on_leaf)}, holding {sum(with_inst[c] for c in on_leaf)} instances")
    for c in on_leaf:
        print(f"      {c}: {with_inst[c]}")

    labelled = sorted(c for c in intermediate if "instantiable" in ancestors(c))
    print("\n2. labelling - intermediate classes that the files put under `instantiable`")
    print(f"   {len(labelled)} of {len(intermediate)}: {', '.join(labelled)}")
    print(f"   not under `instantiable`: {sorted(intermediate - set(labelled))}")

    derived = sorted(c for c in leaf if "meta entity" in ancestors(c))
    print("\n3. encoding - leaf classes that subclassOf transitivity puts under `meta entity`")
    print(f"   {len(derived)} of {len(leaf)}")
    for c in derived:
        p = path(c, "meta entity")
        if p:
            print(f"      {' -> '.join(p)}     ({with_inst.get(c, 0)} instances)")


if __name__ == "__main__":
    main()
