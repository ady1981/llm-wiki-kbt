#!/usr/bin/env python3
"""Specification probe for schema items.

Validates *schema items* — the declarations of `wikis/*/schemas/*.yaml` — against
the schema language the repository states about itself (see `spec_common`).
Inputs are several modular schema-item files, given either explicitly
(`--schema-file`, repeatable) or resolved from a wiki's `wiki_config.yaml`
(`--wiki`, the wiki's `items_schema` chain).

The probe is self-caching: the report records a SHA-256 per input file, and when
the resolved input set and hashes are unchanged since the previous run the
validation is skipped and the stored report is reused (so `wiki_ctl lint` pays
nothing for an unchanged schema). A `--full` change forces a re-run.

The probe always exits 0 (it is a review tool); `wiki_ctl lint` is the gate.
"""
import argparse
import hashlib
import json
import sys
from collections import defaultdict
from pathlib import Path

_SCRIPT_ROOT = Path(__file__).resolve().parents[2]
ROOT = _SCRIPT_ROOT
FULL = False
REPORT = Path(__file__).with_name("probe_schema_spec.report.json")

if str(Path(__file__).resolve().parent) not in sys.path:
    sys.path.insert(0, str(Path(__file__).resolve().parent))

from spec_common import load_yaml, load_schema_registry, validate_schema_item  # noqa: E402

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
    data = load_yaml(cfg) or {}
    return [Path(ROOT) / p for p in (data.get("items_schema") or [])]


def input_signature(files):
    sig = []
    for fp in files:
        try:
            digest = hashlib.sha256(fp.read_bytes()).hexdigest()
        except OSError:
            digest = None
        sig.append([rel(fp), digest])
    return sig


def read_report():
    if not REPORT.is_file():
        return None
    try:
        return json.loads(REPORT.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def parse_args():
    ap = argparse.ArgumentParser(
        description="Schema-specification probe: validates schema items against the "
                    "schema language (several modular schema-item files).")
    ap.add_argument("root", nargs="?", help="repository root (default: two levels up from this file)")
    ap.add_argument("--wiki", metavar="WIKI",
                    help="wiki folder name under wikis/: resolve the schema files from its wiki_config items_schema")
    ap.add_argument("--schema-file", action="append", default=[], metavar="SCHEMA_YAML",
                    help="a modular schema-item file to validate (repeatable)")
    ap.add_argument("--full", action="store_true", help="keep complete finding lists in the report")
    return ap.parse_args()


def main():
    global ROOT, FULL
    args = parse_args()
    if args.root:
        ROOT = Path(args.root).resolve()
    FULL = args.full
    if not args.wiki and not args.schema_file:
        sys.exit("error: pass --wiki or at least one --schema-file")

    if args.wiki:
        files = wiki_schema_paths(args.wiki)
    else:
        files = [Path(p) if Path(p).is_absolute() else Path(ROOT) / p for p in args.schema_file]

    signature = input_signature(files)
    previous = read_report()
    if previous is not None and previous.get("wiki") == args.wiki \
            and previous.get("full") == FULL and previous.get("inputs") == signature:
        print(f"probe_schema_spec: skipped — schema files unchanged since the previous report "
              f"({len(files)} file(s)), reusing it")
        return

    registry = load_schema_registry(files, add, label=rel)
    for name, item in sorted(registry.items()):
        validate_schema_item(item, registry, add, item["__file"])

    out = {
        "wiki": args.wiki,
        "full": FULL,
        "inputs": signature,
        "counts": {k: len(v) for k, v in sorted(findings.items())},
        "findings": {k: (v[:40] + [f"... and {len(v) - 40} more"] if len(v) > 40 and not FULL else v)
                     for k, v in ((k, sorted(v)) for k, v in sorted(findings.items()))},
    }
    REPORT.write_text(json.dumps(out, ensure_ascii=False, indent=1, default=str), encoding="utf-8")
    print(f"probe_schema_spec: {sum(out['counts'].values())} findings "
          f"({len(files)} schema file(s), {len(registry)} schema items)")
    for code, count in out["counts"].items():
        print(f"{count:5d}  {code}")


if __name__ == "__main__":
    main()
