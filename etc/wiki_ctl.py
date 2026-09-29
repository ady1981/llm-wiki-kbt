#!/usr/bin/env python3
"""Wiki control utility for the schema-based wiki knowledge bases.

Requirements
------------
- Python 3
- The ``opencode`` executable in PATH (the agent runs in batch mode via
  ``opencode run``)
- The repository corpus under ``wikis/``; the root defaults to the parent of
  ``etc/`` and can be overridden with ``--root``.

Usage
-----
    ./etc/wiki_ctl.py ingest '<wiki_name>' '<content_filepath>' --model '<provider/model>' [--reasoning-log <path>] [--output-details <text>] [--auto|--no-auto] [--dry-run] [--root <path>]

    # examples
    ./etc/wiki_ctl.py ingest personal_life_management notes.md --model anthropic/claude-sonnet-4-5 --dry-run
    ./etc/wiki_ctl.py ingest personal_life_management notes.md --model anthropic/claude-sonnet-4-5 --reasoning-log /tmp/ingest.json
    ./etc/wiki_ctl.py ingest euclidean_geometry wikis/euclidean_geometry/examples/001-i1-equilateral.yaml --model anthropic/claude-sonnet-4-5
    ./etc/wiki_ctl.py ingest mathematics paper.md --model anthropic/claude-sonnet-4-5 --output-details 'into the folder wikis/mathematics/examples/ as a review draft' --root .

Semantics of ``ingest``
-----------------------
- Validates that ``wikis/<wiki_name>/`` exists under the root (the error lists
  the available wikis) and resolves the content file against the current
  directory first and then the root; both the content file and the reasoning
  log enter the instruction as absolute paths.
- Renders the user instruction ``etc/instructions/ingest-entities.j2`` with the
  four double-brace variables ``wiki_name``, ``content_filepath``,
  ``reasoning_log_filepath`` and ``output_details``: only ``{{ variable }}``
  names are substituted, so the single-brace ``{entity}`` / ``{relation}`` /
  ``{domain}`` / ``{range}`` placeholders of the template stay literal; an
  unknown ``{{ variable }}`` is an error.
- The reasoning log defaults to a temp file (``tempfile.mkstemp``) that is kept
  after the run; an explicit ``--reasoning-log`` path is made absolute against
  the current directory and its parent directory is created (the file itself
  need not exist). ``--dry-run`` also creates the default temp file, because
  the rendered instruction embeds its path.
- ``--output-details`` text is substituted verbatim; the default phrase tells
  the agent to write the new items into the wiki folders of the wiki
  (``entities/``, ``relations/{relation_type}/``, ``schemas/``).
- Runs the opencode agent in batch mode:
  ``opencode run --model <model> --dir <root> --auto --title 'ingest <wiki_name>: <file>' <message>``
  with the whole rendered instruction as one message; ``--dir <root>`` makes
  opencode load the root ``AGENTS.md`` as the system instruction. The run
  streams to the terminal and its exit code is propagated; the reasoning log
  path is printed to stderr before and after the run.
- ``--model`` (mandatory) is the opencode LLM model id (``<provider>/<model>``)
  passed to ``opencode run --model``.
- ``--auto`` (the default) auto-approves permissions that are not explicitly
  denied: a batch run cannot answer permission prompts and the ingest agent
  must write wiki files; ``--no-auto`` omits the flag.
- ``--dry-run`` prints the exact command (shell-quoted) followed by the
  rendered instruction to stdout and exits without running opencode.
"""
import argparse
import os
import re
import shlex
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from lib import wiki_corpus as wc


INGEST_TEMPLATE = "etc/instructions/ingest-entities.j2"

TEMPLATE_VARIABLE_RE = re.compile(r"\{\{\s*(\w+)\s*\}\}")


def render_template(text, variables, source):
    """Substitute only the known ``{{ variable }}`` names of the template; the
    single-brace placeholders (``{entity}``, ``{relation}``, ...) stay literal.
    """

    def replace(match):
        name = match.group(1)
        if name not in variables:
            raise wc.CorpusError(
                f"unknown template variable '{match.group(0)}' in {source}"
            )
        return str(variables[name])

    return TEMPLATE_VARIABLE_RE.sub(replace, text)


def resolve_reasoning_log(value, wiki_name):
    """The reasoning log path: the explicit value (absolute, parent created)
    or a kept temp file for the default."""
    if value is None:
        fd, path = tempfile.mkstemp(prefix=f"wiki_ingest_{wiki_name}_", suffix=".json")
        os.close(fd)
        return Path(path)
    path = Path(value)
    if not path.is_absolute():
        path = Path.cwd() / path
    path = path.resolve()
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
    except OSError as e:
        raise wc.CorpusError(f"cannot create directory '{path.parent}': {e}")
    return path


def default_output_details(wiki_name):
    return (
        f"into the wiki folders of the '{wiki_name}' wiki: entity items into "
        f"`wikis/{wiki_name}/entities/`, relation items into "
        f"`wikis/{wiki_name}/relations/{{relation_type}}/`, extra schema items into "
        f"`wikis/{wiki_name}/schemas/`"
    )


def cmd_ingest(args):
    wikis_dir = ROOT / "wikis"
    if not wikis_dir.is_dir():
        raise wc.CorpusError(f"no 'wikis/' folder under root '{ROOT}'")
    if not (wikis_dir / args.wiki_name).is_dir():
        available = ", ".join(
            sorted(entry.name for entry in wikis_dir.iterdir() if entry.is_dir())
        )
        raise wc.CorpusError(
            f"wiki '{args.wiki_name}' not found under '{wikis_dir}' "
            f"(available wikis: {available})"
        )
    content_path = wc.resolve_file_path(ROOT, args.content_filepath).resolve()
    template_path = ROOT / INGEST_TEMPLATE
    if not template_path.is_file():
        raise wc.CorpusError(f"instruction template '{template_path}' not found")
    template_text = template_path.read_text(encoding="utf-8")
    opencode = shutil.which("opencode")
    if opencode is None:
        raise wc.CorpusError("opencode executable not found in PATH")
    reasoning_log = resolve_reasoning_log(args.reasoning_log, args.wiki_name)
    output_details = (
        args.output_details
        if args.output_details is not None
        else default_output_details(args.wiki_name)
    )
    message = render_template(
        template_text,
        {
            "wiki_name": args.wiki_name,
            "content_filepath": str(content_path),
            "reasoning_log_filepath": str(reasoning_log),
            "output_details": output_details,
        },
        template_path,
    )
    command = [
        opencode,
        "run",
        "--model",
        args.model,
        "--dir",
        str(ROOT),
        "--title",
        f"ingest {args.wiki_name}: {content_path.name}",
    ]
    if args.auto:
        command.append("--auto")
    command.append(message)
    if args.dry_run:
        print(shlex.join(command))
        print()
        print(message)
        return 0
    preview = command[:-1] + [f"<rendered {INGEST_TEMPLATE}>"]
    print(f"running: {shlex.join(preview)}", file=sys.stderr)
    print(f"reasoning log: {reasoning_log}", file=sys.stderr)
    result = subprocess.run(command)
    print(f"reasoning log: {reasoning_log}", file=sys.stderr)
    return result.returncode


def build_parser():
    parser = argparse.ArgumentParser(
        prog="wiki_ctl.py",
        description="Wiki control utility for the wiki knowledge bases.",
    )
    parser.add_argument("--root", default=None, help="repository root (default: parent of etc/)")
    sub = parser.add_subparsers(dest="command", required=True)
    ingest = sub.add_parser(
        "ingest",
        help="ingest a content file into a wiki by running the opencode agent in batch mode",
    )
    ingest.add_argument("wiki_name", help="wiki folder name under wikis/")
    ingest.add_argument(
        "content_filepath",
        help="content file to ingest (resolved against the current directory first, then the root)",
    )
    ingest.add_argument(
        "--model",
        required=True,
        help="opencode LLM model for the run, as <provider>/<model> (passed to opencode run --model)",
    )
    ingest.add_argument(
        "--reasoning-log",
        default=None,
        help="path of the reasoning log JSON file the agent writes (default: a temp file, kept after the run)",
    )
    ingest.add_argument(
        "--output-details",
        default=None,
        help="text substituted for {{output_details}} in the instruction template (default: write the new items into the wiki folders)",
    )
    ingest.add_argument(
        "--auto",
        action=argparse.BooleanOptionalAction,
        default=True,
        help="pass --auto to opencode run: auto-approve permissions that are not explicitly denied (a batch run cannot answer permission prompts)",
    )
    ingest.add_argument(
        "--dry-run",
        action="store_true",
        help="print the exact command and the rendered instruction instead of running opencode",
    )
    ingest.add_argument("--root", default=None, help="repository root (default: parent of etc/)")
    ingest.set_defaults(func=cmd_ingest)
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
