#!/usr/bin/env python3
"""Generate concern -> problem escalation relations from discussion frontmatter.

The frontmatter of `wikis/meta_ontology_self_consistency/generated_docs/example_discussion/*.md`
is the source of truth for the `concern -> problem` links. This script:

- reads every discussion's `concerns[].byProblems[]` pair;
- writes `relations/escalates/` and `relations/notEscalates/` items for them;
- backfills a missing `isEscalated` flag into the frontmatter:
  an existing relation item wins, otherwise the pair defaults to `escalates` (`isEscalated: true`),
  because `byProblems` states that the concern gives rise to the problem;
- removes relation items that no frontmatter pair backs.

Run from anywhere: `python etc/generate_pipeline_relations.py`.
"""

import re
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
SC = ROOT / "wikis/meta_ontology_self_consistency"
DISC = SC / "generated_docs/example_discussion"
REL = SC / "relations"

PROBLEM_LINE = re.compile(r"^(\s*)- problem: \[(.+?)\]\s*$")


def read_frontmatter(text):
    parts = text.split("---\n")
    if len(parts) < 3 or parts[0].strip() != "":
        return None
    return yaml.safe_load(parts[1])


def stem(path):
    return Path(path.strip()).stem


def collect_pairs():
    """(concern, problem) -> explicit isEscalated value or None, in file order."""
    pairs = {}
    for p in sorted(DISC.glob("*.md")):
        fm = read_frontmatter(p.read_text(encoding="utf-8"))
        if not fm:
            continue
        for entry in fm.get("concerns") or []:
            concern = entry.get("concern")
            concern = stem(concern[0]) if isinstance(concern, list) and concern else None
            if not concern:
                continue
            for bp in entry.get("byProblems") or []:
                problem = bp.get("problem")
                problem = stem(problem[0]) if isinstance(problem, list) and problem else None
                if not problem:
                    continue
                pairs.setdefault((concern, problem), bp.get("isEscalated"))
    return pairs


def existing_relations():
    """(concern, problem) -> existing relation type, from the current relation items."""
    out = {}
    for rel_type in ("escalates", "notEscalates"):
        for p in (REL / rel_type).glob("*.yaml"):
            fm = yaml.safe_load(p.read_text(encoding="utf-8")) or {}
            domain = fm.get("domain")
            range_ = fm.get("range")
            domain = domain[0] if isinstance(domain, list) and domain else None
            range_ = range_[0] if isinstance(range_, list) and range_ else None
            if domain and range_:
                out[(domain, range_)] = rel_type
    return out


def entity_exists(name):
    return (SC / "entities" / f"{name}.yaml").is_file()


def main():
    pairs = collect_pairs()
    existing = existing_relations()

    decision = {}
    for (concern, problem), flag in pairs.items():
        if not entity_exists(concern) or not entity_exists(problem):
            print(f"skip (missing entity): {concern!r} -> {problem!r}", file=sys.stderr)
            continue
        if flag is True:
            decision[(concern, problem)] = True
        elif flag is False:
            decision[(concern, problem)] = False
        elif existing.get((concern, problem)) == "notEscalates":
            decision[(concern, problem)] = False
        else:
            decision[(concern, problem)] = True

    # ---- relation items
    written = set()
    for (concern, problem), escalate in decision.items():
        rel_type = "escalates" if escalate else "notEscalates"
        schema = "escalates_schema" if escalate else "notEscalates_schema"
        name = f"{concern} {rel_type} {problem}"
        target = REL / rel_type / f"{name}.yaml"
        target.parent.mkdir(parents=True, exist_ok=True)
        body = (
            f"name: {name}\n"
            f"kind: relation\n"
            f"schema: {schema}\n"
            f"domain:\n  - {concern}\n"
            f"range:\n  - {problem}\n"
            f"is_correct: true\n"
        )
        if not target.exists() or target.read_text(encoding="utf-8") != body:
            target.write_text(body, encoding="utf-8")
        written.add(target)

    removed = 0
    for rel_type in ("escalates", "notEscalates"):
        for p in (REL / rel_type).glob("*.yaml"):
            if p not in written:
                p.unlink()
                removed += 1

    # ---- backfill isEscalated into frontmatter
    backfilled = 0
    for p in sorted(DISC.glob("*.md")):
        text = p.read_text(encoding="utf-8")
        fm = read_frontmatter(text)
        if not fm:
            continue
        lines = text.split("\n")
        out = []
        concern = None
        for i, line in enumerate(lines):
            m = re.match(r"^\s*- concern: \[(.+?)\]\s*$", line)
            if m:
                concern = stem(m.group(1))
            pm = PROBLEM_LINE.match(line)
            if pm:
                problem = stem(pm.group(2))
                indent = pm.group(1)
                nxt = lines[i + 1] if i + 1 < len(lines) else ""
                if not nxt.strip().startswith("isEscalated") and (concern, problem) in decision:
                    value = decision[(concern, problem)]
                    out.append(line)
                    out.append(f"{indent}  isEscalated: {'true' if value else 'false'}")
                    backfilled += 1
                    continue
            out.append(line)
        new_text = "\n".join(out)
        if new_text != text:
            p.write_text(new_text, encoding="utf-8")

    print(f"pairs: {len(pairs)}")
    print(f"relation items written: {len(written)} (removed {removed})")
    print(f"isEscalated flags backfilled: {backfilled}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
