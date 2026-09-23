#!/usr/bin/env python3
"""Find Wikidata items connected to the QIDs already recorded by a wiki.

Algorithm
---------
1. Collect every QID an entity of the wiki records: ``essentialAttributes.wikidataItemID``
   (an instance) and every ``essentialAttributes.wikidataItemIDStack.*.ID`` (a class).
2. Query the Wikidata Query Service (``https://query.wikidata.org/sparql``) for the
   *direct neighbours* of those QIDs in both directions:
   ``?existing ?p ?candidate`` and ``?candidate ?p ?existing``.
3. By default only *semantic* properties are counted; maintenance/metadata links
   (``P921 main subject``, ``P1343 described by source``, ``P6104 maintained by
   WikiProject``, ``P5008 on focus list``, ``P180 depicts``, ``P4224 category
   contains``, ``P971 category combines topics``) are excluded.
4. Keep candidates directly linked to at least ``--min-links`` distinct existing QIDs.

A single ``UNION`` query over all existing QIDs times out on the public endpoint, so
the work is split: outgoing statements per existing QID, incoming statements in small
chunks, aggregated in Python.

Requirements
------------
- Python 3 (standard library only; PyYAML to read the entity corpus)
- Network access to ``query.wikidata.org``

Usage
-----
    ./etc/wikidata_candidates.py [--wiki meta_ontology] [--root .] [--min-links 2]
                                 [--all-properties] [--json out.json] [--limit 200]

The command is read-only: it writes only the optional ``--json`` report.
"""
import argparse
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

try:
    import yaml
except ImportError:  # pragma: no cover
    sys.exit("PyYAML is required: pip install pyyaml")

ENDPOINT = "https://query.wikidata.org/sparql"
USER_AGENT = "llm-wiki-kbt-wikidata-candidates/1.0 (https://github.com/anomalyco/opencode)"

# Maintenance / metadata properties that do not express an ontological link.
METADATA_PROPERTIES = {
    "P180",   # depicts
    "P921",   # main subject
    "P971",   # category combines topics
    "P1343",  # described by source
    "P4224",  # category contains
    "P5008",  # on focus list of Wikimedia project
    "P6104",  # maintained by WikiProject
}


def collect_qids(root: Path, wiki: str):
    """Return ``{qid: [entity names]}`` read from a wiki's entity files."""
    here = root / "wikis" / wiki / "entities"
    found = defaultdict(list)
    for path in sorted(here.glob("*.yaml")):
        doc = yaml.safe_load(path.read_text(encoding="utf-8"))
        if not isinstance(doc, dict):
            continue
        ea = doc.get("essentialAttributes") or {}
        name = doc.get("name") or path.stem
        qid = ea.get("wikidataItemID")
        if isinstance(qid, str) and qid:
            found[qid].append(name)
        stack = ea.get("wikidataItemIDStack")
        if isinstance(stack, dict):
            for entry in stack.values():
                if isinstance(entry, dict) and isinstance(entry.get("ID"), str):
                    found[entry["ID"]].append(name)
    return dict(found)


def sparql(query: str, tries: int = 3, timeout: int = 90):
    data = urllib.parse.urlencode({"query": query}).encode("utf-8")
    req = urllib.request.Request(
        ENDPOINT,
        data=data,
        headers={"Accept": "application/sparql-results+json", "User-Agent": USER_AGENT},
    )
    last = None
    for attempt in range(tries):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except (urllib.error.URLError, urllib.error.HTTPError, json.JSONDecodeError, TimeoutError) as exc:
            last = exc
            time.sleep(2 * (attempt + 1))
    raise RuntimeError(f"SPARQL request failed after {tries} tries: {last}")


def qid_of(node: str) -> str:
    return node.rsplit("/", 1)[-1]


def neighbours(existing_qids, chunk_size: int):
    """Return ``(candidate_qid, property_qid, existing_qid)`` triples for both directions."""
    triples = []
    for qid in existing_qids:
        query = (
            "SELECT DISTINCT ?p ?nb WHERE { "
            f"wd:{qid} ?p ?nb . "
            "FILTER(isIRI(?nb)) "
            "FILTER(STRSTARTS(STR(?nb),'http://www.wikidata.org/entity/Q')) }"
        )
        result = sparql(query)
        for row in result["results"]["bindings"]:
            triples.append((qid_of(row["nb"]["value"]), qid_of(row["p"]["value"]), qid))
    for i in range(0, len(existing_qids), chunk_size):
        chunk = existing_qids[i:i + chunk_size]
        values = " ".join(f"wd:{q}" for q in chunk)
        query = (
            "SELECT DISTINCT ?s ?p ?o WHERE { "
            f"VALUES ?o {{ {values} }} ?s ?p ?o . "
            "FILTER(isIRI(?s)) "
            "FILTER(STRSTARTS(STR(?s),'http://www.wikidata.org/entity/Q')) "
            "FILTER(?s != ?o) }"
        )
        result = sparql(query)
        for row in result["results"]["bindings"]:
            triples.append((qid_of(row["s"]["value"]), qid_of(row["p"]["value"]), qid_of(row["o"]["value"])))
    return triples


def labels_for(qids, chunk_size: int = 40):
    labels = {}
    qids = list(qids)
    for i in range(0, len(qids), chunk_size):
        chunk = qids[i:i + chunk_size]
        values = " ".join(f"wd:{q}" for q in chunk)
        query = (
            "SELECT ?s ?sLabel ?sDescription WHERE { "
            f"VALUES ?s {{ {values} }} "
            'OPTIONAL { ?s schema:description ?sDescription FILTER(lang(?sDescription)="en") } '
            'SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } }'
        )
        result = sparql(query)
        for row in result["results"]["bindings"]:
            q = qid_of(row["s"]["value"])
            entry = labels.setdefault(q, {"label": "", "description": ""})
            entry["label"] = row.get("sLabel", {}).get("value", entry["label"])
            if row.get("sDescription"):
                entry["description"] = row["sDescription"]["value"]
    return labels


def main() -> int:
    ap = argparse.ArgumentParser(description="Find Wikidata items linked to a wiki's recorded QIDs.")
    ap.add_argument("--wiki", default="meta_ontology")
    ap.add_argument("--root", default=str(Path(__file__).resolve().parent.parent))
    ap.add_argument("--min-links", type=int, default=2)
    ap.add_argument("--all-properties", action="store_true", help="count metadata links too")
    ap.add_argument("--chunk-size", type=int, default=4, help="existing QIDs per incoming query")
    ap.add_argument("--limit", type=int, default=200, help="max candidates to print")
    ap.add_argument("--json", dest="json_path", default=None)
    args = ap.parse_args()

    root = Path(args.root).resolve()
    recorded = collect_qids(root, args.wiki)
    existing = sorted(recorded)
    if not existing:
        sys.exit(f"no QIDs recorded by wiki {args.wiki!r} under {root}")
    print(f"wiki {args.wiki}: {len(existing)} distinct existing QIDs", file=sys.stderr)

    triples = neighbours(existing, args.chunk_size)
    existing_set = set(existing)
    links = defaultdict(set)          # candidate -> set of existing QIDs
    props = defaultdict(set)          # candidate -> set of properties
    for cand, prop, existing_qid in triples:
        if cand in existing_set or not cand.startswith("Q"):
            continue
        if not args.all_properties and prop in METADATA_PROPERTIES:
            continue
        links[cand].add(existing_qid)
        props[cand].add(prop)

    ranked = sorted(
        ((len(v), q, sorted(v), sorted(props[q])) for q, v in links.items() if len(v) >= args.min_links),
        reverse=True,
    )
    labels = labels_for([q for _, q, _, _ in ranked])

    payload = []
    for count, q, qids, properties in ranked[: args.limit]:
        info = labels.get(q, {"label": "", "description": ""})
        payload.append({
            "qid": q,
            "label": info["label"],
            "description": info["description"],
            "link_count": count,
            "linked_existing_qids": qids,
            "linked_existing_entities": sorted({n for x in qids for n in recorded.get(x, [])}),
            "properties": properties,
        })
        print(f"{count:2d}  {q:14s}  {info['label'][:44]:44s}  {', '.join(qids)}")

    if args.json_path:
        Path(args.json_path).write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"wrote {args.json_path}", file=sys.stderr)
    print(f"{len(ranked)} candidates with >= {args.min_links} links "
          f"({'all' if args.all_properties else 'semantic'} properties)", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
