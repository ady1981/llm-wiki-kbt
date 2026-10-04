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
    ./etc/wiki_ctl.py create_wiki '<wiki_name>' [--root <path>]
    ./etc/wiki_ctl.py ingest '<wiki_name>' ['<content_filepath>'] [--model '<provider/model>'] [--reasoning-log <path>] [--output-details <text>] [--no-auto|--auto] [--extra-instructions <text>] [--continue] [--dry-run] [--root <path>]
    ./etc/wiki_ctl.py update_perspective '<wiki_name>' '<instruction_filepath>' [--model '<provider/model>'] [--dry-run] [--root <path>]
    ./etc/wiki_ctl.py get_perspective '<wiki_name>' [--format yaml|json] [--root <path>]
    ./etc/wiki_ctl.py diff_file --left-file '<items.yaml>' --right-file '<items.yaml>' --wiki <wiki> [--format yaml|json] [--root <path>]
    ./etc/wiki_ctl.py lint '<wiki_name>' [--root <path>]

    # examples
    ./etc/wiki_ctl.py create_wiki physics
    ./etc/wiki_ctl.py ingest euclidean_geometry --dry-run
    ./etc/wiki_ctl.py ingest personal_life_management notes.md --dry-run
    ./etc/wiki_ctl.py ingest personal_life_management notes.md --reasoning-log /tmp/ingest.json
    ./etc/wiki_ctl.py ingest euclidean_geometry wikis/euclidean_geometry/examples/001-i1-equilateral.yaml
    ./etc/wiki_ctl.py ingest mathematics paper.md --output-details 'into the folder wikis/mathematics/examples/ as a review draft' --root .
    ./etc/wiki_ctl.py ingest personal_life_management notes.md --auto --extra-instructions '- ask no questions'
    ./etc/wiki_ctl.py update_perspective euclidean_geometry instruction.md --dry-run
    ./etc/wiki_ctl.py get_perspective euclidean_geometry --format json
    ./etc/wiki_ctl.py diff_file --left-file wikis/euclidean_geometry/examples/001-i1-equilateral.yaml --right-file wikis/euclidean_geometry/examples/004-i47-pythagorean.yaml --wiki euclidean_geometry
    ./etc/wiki_ctl.py lint meta_ontology

Semantics of ``create_wiki``
----------------------------
- Validates that ``wikis/`` exists under the root, that the wiki name is a
  single folder name (no path separators, not ``.`` or ``..``), that
  ``wikis/<wiki_name>/`` does not exist yet (the error lists the available
  wikis) and that the template folder ``etc/wiki-template/`` exists.
- Copies the template folder into ``wikis/<wiki_name>/`` as is: the
  ``wiki_config.yaml`` (already linking the base ``meta_ontology`` schemas and
  the base ``classical logic perspective of consideration.yaml``) and the
  ``.gitkeep``-anchored empty folders ``entities/``, ``examples/``,
  ``relations/``, ``schemas/`` and ``raw/documents/``. A pure scaffolding
  step: no opencode run, no ``log.md`` record (the log records ingested
  content files only); the wiki-local perspective of consideration instance,
  extra schemas and the first items are added later by ``update_perspective``
  and ``ingest``.
- Prints the created wiki path and the copied entries to stdout.

Semantics of ``ingest``
-----------------------
- Validates that ``wikis/<wiki_name>/`` exists under the root (the error lists
  the available wikis). Two forms share the flags below.
- The raw documents form (without ``<content_filepath>``) ingests the wiki's
  new raw documents one by one. It validates that
  ``wikis/<wiki_name>/raw/documents/`` exists (an error in both modes) and
  carries at least one document (a non-hidden file; an error before a real
  run, bypassed by ``--dry-run``) and renders the instruction
  ``etc/instructions/ingest-raw-documents.j2`` with the three double-brace
  variables ``wiki_name``, ``output_details`` and ``extra_instructions``. The
  agent reads ``wikis/<wiki_name>/log.md`` to find the new documents (the ones
  referenced by no retained record's ``content file`` entry), converts a
  non-textual document into an equivalent ``.md`` document in
  ``wikis/<wiki_name>/raw/converted/`` and ingests each new document by
  applying the per-document steps of ``etc/instructions/ingest-entities.j2``
  with its own reasoning log and one ``log.md`` record per document; the raw
  documents in ``wikis/<wiki_name>/raw/documents/`` are read-only for the
  agent. ``--reasoning-log`` is rejected in this form: the reasoning logs are
  per document and chosen by the agent.
- The explicit content file form (with ``<content_filepath>``) ingests that
  one content file. It resolves the content file against the current directory
  first and then the root; both the content file and the reasoning log enter
  the instruction as absolute paths. It renders the user instruction
  ``etc/instructions/ingest-entities.j2`` with the four double-brace variables
  ``wiki_name``, ``content_filepath``, ``reasoning_log_filepath`` and
  ``output_details``: only ``{{ variable }}`` names are substituted, so the
  single-brace ``{entity}`` / ``{relation}`` / ``{domain}`` / ``{range}``
  placeholders of the template stay literal; an unknown ``{{ variable }}`` is
  an error.
- The reasoning log (explicit form) defaults to a temp file (``tempfile.mkstemp``)
  that is kept after the run; an explicit ``--reasoning-log`` path is made
  absolute against the current directory and its parent directory is created
  (the file itself need not exist). ``--dry-run`` also creates the default temp
  file, because the rendered instruction embeds its path.
- ``--output-details`` text is substituted verbatim; the default phrase tells
  the agent to write the new items into the wiki folders of the wiki
  (``entities/``, ``relations/{relation_type}/``, ``schemas/``).
- the rendered instruction carries a step that appends one record about the
  ingest into ``wikis/<wiki_name>/log.md`` (the record format is stated by the
  rendered instruction itself): the ingest agent writes it with the created/updated
  item file lists and the reasoning log path of the run; the file is created
  by the first record, existing records are never edited or reordered, and one
  record is appended per ingested content file (the raw documents form appends
  one record per document); and a step that rotates the log: the last 150
  records are kept and the older records are deleted.
- Runs the opencode agent:
  ``opencode run --model <model> --dir <root> [--auto] --title 'ingest: <wiki_name>' [--session <session_id>] <message>``
  with the whole rendered instruction as one message; ``--dir <root>`` makes
  opencode load the root ``AGENTS.md`` as the system instruction. The run
  streams to the terminal and its exit code is propagated; the exact command
  (shell-quoted, reproducible from bash) is printed to stderr before the run,
  and the reasoning log path of the explicit form (created before the run) is
  printed to stderr before and after it.
- ``--model`` (default ``deepseek/deepseek-flash``) is the opencode LLM model
  id (``<provider>/<model>``) passed to ``opencode run --model``.
- ``--no-auto`` (the default) runs opencode in interactive mode: the ``--auto``
  flag is omitted.
- ``--auto`` auto-approves permissions that are not explicitly denied and adds
  the default ``{{extra_instructions}}`` text telling the agent not to ask
  questions (writing any unresolved questions to stderr and exiting abnormally
  instead); a batch run cannot answer permission prompts and the ingest agent
  must write wiki files.
- ``{{extra_instructions}}`` defaults to the ``--auto`` text under ``--auto``
  and to the empty string under ``--no-auto``; ``--extra-instructions``
  overrides that default with the given text.
- ``--continue`` continues the wiki's existing opencode session: the session is
  searched by the title ``ingest: <wiki_name>`` with ``opencode session list
  --format json`` (run in the root directory, the same project scope as the
  ingest run's ``--dir``; the listing carries the 100 newest sessions) and the
  newest entry matching both the title and the directory is continued via
  ``--session <session_id>``; when no session matches, the run starts a new
  session with the same title, so later ``--continue`` runs find it. A failed
  search (nonzero exit, invalid or unexpected JSON, timeout) aborts the ingest
  with an error. The search also runs under ``--dry-run``, so the printed
  command is exact.
- ``--dry-run`` prints the exact command (shell-quoted) followed by the
  rendered instruction to stdout and exits without running opencode.

Semantics of ``update_perspective``
-----------------------------------
- Validates that ``wikis/<wiki_name>/`` exists under the root (the error lists
  the available wikis) and resolves the instruction file against the current
  directory first and then the root; the instruction filepath enters the
  instruction as an absolute path.
- Renders the user instruction ``etc/instructions/update-perspective-of-consideration.j2``
  with the two double-brace variables ``wiki_name`` and ``instruction_filepath``.
- Runs the opencode agent in batch mode:
  ``opencode run --model <model> --dir <root> --auto --title 'update perspective <wiki_name>: <file>' <message>``
  with the whole rendered instruction as one message; ``--dir <root>`` makes
  opencode load the root ``AGENTS.md`` as the system instruction. The run
  streams to the terminal and its exit code is propagated. The exact command
  (shell-quoted, reproducible from bash) is printed to stderr before the run.
- ``--model`` (default ``deepseek/deepseek-flash``) is the opencode LLM model
  id (``<provider>/<model>``) passed to ``opencode run --model``.
- ``--auto`` is always passed: a batch run cannot answer permission prompts and
  the update agent must write wiki files.
- ``--dry-run`` prints the exact command (shell-quoted) followed by the
  rendered instruction to stdout and exits without running opencode.

Semantics of ``get_perspective``
--------------------------------
- Resolves the wiki's ``perspective_of_consideration`` config value to an
  entity, in the wiki's own ``entities/`` first, then the base wiki's.
- Walks the ``hasPart`` relation family forward from that entity, recursively
  (whole in ``domain``, part in ``range``; only relations whose ``domain`` is
  the current entity are followed).
- Prints a flat list (YAML or JSON) of the visited entity objects in
  depth-first order, each at most once; relation items are not emitted.
  ``*_translation`` wikis are out of scope.

Semantics of ``diff_file``
--------------------------
- Diffs every item of the left file against the same-named item of the right
  file and prints the results as a flat list (YAML or JSON) of per-item
  entries ``{name, kind, diff}`` in the left file's item order. ``diff`` is
  exactly the object ``etc/entity_ctl.py diff`` (an entity item) or
  ``etc/relation_ctl.py diff`` (a relation item) prints for the item name on
  both sides: the entity diff object (``essentialAttributes`` /
  ``accidentalAttributes`` / ``meta`` × ``left`` / ``right`` / ``common``) or
  the relation diff object (flat ``left`` / ``right`` / ``common`` of the
  whole expanded relation item). The computation lives in
  ``lib/wiki_corpus.py`` (``entity_diff`` / ``relation_diff``), the one
  implementation shared with the two CLIs.
- Both files are YAML item collections (a list of items or one item, the
  ``examples/*.yaml`` format) resolved against the current directory first
  and then the root. ``--wiki`` is required and names the underlying wiki
  whose item schemas, config-linked wikis and relation items form the
  context of the file items; each side's file joins only that side's class
  graph, so the two files may hold same-named items as two different sides.
- An item of the left file with no same-named same-kind item in the right
  file is diffed against the empty object ``{}``: every value of the left
  item goes to the ``left`` sections and the ``right`` sections stay empty
  (there is no wiki fallback here; the fallback stays only in the two CLIs).
  A same-named right item of a different kind counts as absent.
- ``*_translation`` wikis are out of scope.

Semantics of ``lint``
---------------------
- Validates that ``wikis/<wiki_name>/`` exists under the root (the error lists
  the available wikis), then runs the applicable verification probes as
  subprocesses with the resolved root as each probe's positional root
  argument; every probe's output streams to the terminal. The probe scripts
  and their report files are resolved next to this script under
  ``etc/probes/`` — the probes write their reports next to themselves
  regardless of the root.
- ``etc/probes/probe_corpus.py`` (always): corpus semantics and layout; findings
  = the sum of the counts of ``probe_corpus.report.json``, excluding the
  informational codes ``relation.is_correct_false`` and
  ``entity.shadows_base_same`` / ``entity.shadows_base_divergent`` (facts, not
  violations). Structural item-vs-schema checks are owned by
  ``probe_item_spec.py``.
- ``etc/probes/probe_schema_spec.py`` (always): validates the wiki's schema
  items against the schema language; findings = the sum of its report counts.
  It self-skips (reusing its previous report) when no schema file in the wiki's
  ``items_schema`` chain changed since the last run.
- ``etc/probes/probe_item_spec.py`` (always): validates the wiki's items against
  their schema specification only (no corpus semantics); findings = the sum of
  its report counts.
- ``etc/probes/probe_sat.py`` (always): its output is captured to parse the
  ``classes: N, unsatisfiable: M`` and ``instances: N, unsatisfiable: M``
  lines of the ``=== as committed`` block (the first line of each kind) and
  echoed; findings = the two unsatisfiable counts. A missing line is an
  invocation error, not a clean pass.
- ``etc/probes/probe_pipeline.py`` (only when the wiki carries the pipeline
  structure — the ``entities``, ``relations``, ``examples`` and
  ``generated/example_discussion`` folders, the same structure the
  probe itself requires; otherwise skipped with a note): findings = every
  key of ``probe_pipeline.report.json`` outside the informational set (the
  totals and stats keys, ``PIPELINE_INFO_KEYS``) with a non-empty value.
- Exit codes: ``0`` — no findings; ``1`` — findings present (the gate: the
  non-vacuous failure form of the probes' always-zero exits); ``2`` —
  invocation error (a probe exited non-zero, crashed, is missing, or its
  report or output could not be parsed).
- The informational exclusion lists (``CORPUS_INFO_CODES``,
  ``PIPELINE_INFO_KEYS``) must track the probes: a new issue key counts
  automatically, a new informational key has to be added to the set.
"""
import argparse
import hashlib
import json
import os
import re
import shlex
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from lib import wiki_corpus as wc


INGEST_TEMPLATE = "etc/instructions/ingest-entities.j2"

INGEST_RAW_TEMPLATE = "etc/instructions/ingest-raw-documents.j2"

UPDATE_PERSPECTIVE_TEMPLATE = "etc/instructions/update-perspective-of-consideration.j2"

WIKI_TEMPLATE = "etc/wiki-template"

PROBES_DIR = Path(__file__).resolve().parent / "probes"

CORPUS_PROBE = "probe_corpus.py"

SAT_PROBE = "probe_sat.py"

PIPELINE_PROBE = "probe_pipeline.py"

SCHEMA_SPEC_PROBE = "probe_schema_spec.py"

ITEM_SPEC_PROBE = "probe_item_spec.py"

CORPUS_REPORT = "probe_corpus.report.json"

PIPELINE_REPORT = "probe_pipeline.report.json"

SCHEMA_SPEC_REPORT = "probe_schema_spec.report.json"

ITEM_SPEC_REPORT = "probe_item_spec.report.json"

CORPUS_INFO_CODES = {
    "relation.is_correct_false",
    "entity.shadows_base_same",
    "entity.shadows_base_divergent",
}

PIPELINE_STRUCTURE = (
    "entities",
    "relations",
    "examples",
    "generated/example_discussion",
)

PIPELINE_INFO_KEYS = {
    "instances_by_class",
    "schemas_used_by_entities",
    "concerns_total",
    "hypotheses_total",
    "problems_total",
    "escalates",
    "notEscalates",
    "discussion_files",
    "frontmatter_concern_problem_pairs",
    "frontmatter_pairs_present_as_relation_files",
    "examples_total",
    "example_item_stats",
    "example_issue_kinds",
    "example_issues_sample",
    "wikidata_entities_with_QID",
    "isEscalated_flags_in_frontmatter",
}

SAT_LINE_RE = re.compile(
    r"^(classes|instances):\s*\d+,\s*unsatisfiable:\s*(\d+)\s*$", re.M
)

HAS_PART_SCHEMA = "hasPart_schema"

TEMPLATE_VARIABLE_RE = re.compile(r"\{\{\s*(\w+)\s*\}\}")

AUTO_EXTRA_INSTRUCTIONS = (
    "- don't ask questions. If you cannot run without a selected decision "
    "write the questions into stderr stream and exit abnormally"
)


class LiteralStr(str):
    pass


yaml.add_representer(
    LiteralStr,
    lambda dumper, value: dumper.represent_scalar(
        "tag:yaml.org,2002:str", str(value), style="|"
    ),
    Dumper=yaml.SafeDumper,
)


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


def find_opencode_session(opencode, title, directory):
    """The id of the newest opencode session with the given title in the given
    directory, or ``None`` when no session matches.

    The search runs ``opencode session list --format json`` with the working
    directory set to the wiki root, the same project scope the ingest run's
    ``--dir`` uses; the listing carries the 100 newest sessions of the project,
    newest first. A failed listing (nonzero exit, invalid or unexpected JSON,
    timeout) raises.
    """
    try:
        result = subprocess.run(
            [opencode, "session", "list", "--format", "json"],
            capture_output=True,
            text=True,
            cwd=directory,
            timeout=60,
        )
    except subprocess.TimeoutExpired:
        raise wc.CorpusError(
            f"opencode session list timed out while searching "
            f"for the session titled '{title}'"
        )
    if result.returncode != 0:
        detail = (result.stderr or "").strip()
        raise wc.CorpusError(
            f"opencode session list failed while searching "
            f"for the session titled '{title}'" + (f": {detail}" if detail else "")
        )
    try:
        sessions = json.loads(result.stdout)
    except ValueError:
        raise wc.CorpusError(
            f"opencode session list returned invalid JSON while searching "
            f"for the session titled '{title}'"
        )
    if not isinstance(sessions, list) or any(
        not isinstance(session, dict) for session in sessions
    ):
        raise wc.CorpusError(
            f"opencode session list returned unexpected data while searching "
            f"for the session titled '{title}'"
        )
    for session in sessions:
        if session.get("title") == title and session.get("directory") == directory:
            return str(session["id"])
    return None


def run_probe(probe_path, wiki_name, capture=False):
    """Run one verification probe as a subprocess with the resolved root
    passed as the probe's positional root argument. The probe's output streams
    to the terminal, or is captured and echoed under ``capture``. A non-zero
    exit is an invocation error, not a finding.
    """
    command = [sys.executable, str(probe_path), "--wiki", wiki_name, str(ROOT)]
    print(f"running: {shlex.join(command)}", file=sys.stderr)
    result = subprocess.run(command, capture_output=capture, text=True)
    if capture and result.stdout:
        print(result.stdout, end="")
    if result.returncode != 0:
        detail = f": {result.stderr.strip()}" if capture and result.stderr else ""
        raise wc.CorpusError(
            f"{probe_path.name} exited with code {result.returncode} "
            f"while checking wiki '{wiki_name}'{detail}"
        )
    return result


def read_probe_report(report_path):
    """The JSON report a probe writes next to itself; a missing or unreadable
    report is an invocation error.
    """
    if not report_path.is_file():
        raise wc.CorpusError(f"probe report '{report_path}' not found")
    try:
        with open(report_path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError) as e:
        raise wc.CorpusError(f"cannot read probe report '{report_path}': {e}")


def schema_inputs_signature(wiki_name):
    """The [{file, sha256}] signature of a wiki's `items_schema` files, matching
    `probe_schema_spec.py`'s `input_signature` so an unchanged schema can skip the
    probe invocation entirely."""
    cfg = ROOT / "wikis" / wiki_name / "wiki_config.yaml"
    try:
        data = yaml.safe_load(cfg.read_text(encoding="utf-8")) or {}
    except (OSError, yaml.YAMLError):
        return None
    signature = []
    for p in data.get("items_schema") or []:
        fp = ROOT / p
        try:
            digest = hashlib.sha256(fp.read_bytes()).hexdigest()
        except OSError:
            digest = None
        signature.append([p, digest])
    return signature


def probe_sat_findings(result):
    """The unsatisfiable counts of the probe's report: the first
    ``classes: N, unsatisfiable: M`` and ``instances: N, unsatisfiable: M``
    lines of its stdout. A missing line is an invocation error, not a clean
    pass.
    """
    counts = {}
    for kind, number in SAT_LINE_RE.findall(result.stdout or ""):
        counts.setdefault(kind, int(number))
    if set(counts) != {"classes", "instances"}:
        raise wc.CorpusError(
            "probe_sat.py stdout has no parseable "
            "'classes/instances: N, unsatisfiable: M' lines"
        )
    return counts["classes"] + counts["instances"]


def violation_size(value):
    """The finding count a report value stands for: the length of a list or a
    mapping, the number itself for a count."""
    if isinstance(value, (list, dict)):
        return len(value)
    return value


def findings_suffix(violations):
    """The `` (code: count, ...)`` summary detail of a findings line."""
    if not violations:
        return ""
    detail = ", ".join(
        f"{key}: {violation_size(value)}" for key, value in sorted(violations.items())
    )
    return f" ({detail})"


def raw_documents(raw_dir):
    """The non-hidden document paths of the wiki's raw documents folder
    (sorted); an error when the folder is absent."""
    if not raw_dir.is_dir():
        raise wc.CorpusError(
            f"no raw documents folder '{raw_dir}' (the raw documents form "
            f"requires 'wikis/<wiki>/raw/documents/': create it and drop the "
            f"documents to ingest there, or pass an explicit content file)"
        )
    return [
        entry
        for entry in sorted(raw_dir.iterdir())
        if not entry.name.startswith(".") and entry.is_file()
    ]


def cmd_create_wiki(args):
    wikis_dir = ROOT / "wikis"
    if not wikis_dir.is_dir():
        raise wc.CorpusError(f"no 'wikis/' folder under root '{ROOT}'")
    wiki_name = args.wiki_name
    if not wiki_name or wiki_name in (".", "..") or Path(wiki_name).name != wiki_name:
        raise wc.CorpusError(
            f"invalid wiki name '{wiki_name}': "
            f"expected a single folder name under 'wikis/'"
        )
    target = wikis_dir / wiki_name
    if target.exists():
        available = ", ".join(
            sorted(entry.name for entry in wikis_dir.iterdir() if entry.is_dir())
        )
        raise wc.CorpusError(
            f"wiki '{wiki_name}' already exists under '{wikis_dir}' "
            f"(available wikis: {available})"
        )
    template_path = ROOT / WIKI_TEMPLATE
    if not template_path.is_dir():
        raise wc.CorpusError(f"wiki template folder '{template_path}' not found")
    shutil.copytree(template_path, target)
    print(f"created wiki '{wiki_name}' at '{target}' from template '{template_path}'")
    for path in sorted(target.rglob("*")):
        print(f"  {path.relative_to(ROOT)}")
    return 0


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
    opencode = shutil.which("opencode")
    if opencode is None:
        raise wc.CorpusError("opencode executable not found in PATH")
    if args.content_filepath is None:
        if args.reasoning_log is not None:
            raise wc.CorpusError(
                "--reasoning-log applies to the explicit content file form only "
                "(the raw documents form uses one reasoning log per document, "
                "chosen by the agent)"
            )
        documents = raw_documents(wikis_dir / args.wiki_name / "raw" / "documents")
        if not documents and not args.dry_run:
            raise wc.CorpusError(
                f"no documents in 'wikis/{args.wiki_name}/raw/documents/' "
                f"(drop the documents to ingest there, or pass an explicit "
                f"content file)"
            )
        template_path = ROOT / INGEST_RAW_TEMPLATE
        reasoning_log = None
        template_variables = {}
    else:
        content_path = wc.resolve_file_path(ROOT, args.content_filepath).resolve()
        template_path = ROOT / INGEST_TEMPLATE
        reasoning_log = resolve_reasoning_log(args.reasoning_log, args.wiki_name)
        template_variables = {
            "content_filepath": str(content_path),
            "reasoning_log_filepath": str(reasoning_log),
        }
    if not template_path.is_file():
        raise wc.CorpusError(f"instruction template '{template_path}' not found")
    template_text = template_path.read_text(encoding="utf-8")
    output_details = (
        args.output_details
        if args.output_details is not None
        else default_output_details(args.wiki_name)
    )
    if args.extra_instructions is not None:
        extra_instructions = args.extra_instructions
    elif args.auto:
        extra_instructions = AUTO_EXTRA_INSTRUCTIONS
    else:
        extra_instructions = ""
    template_variables.update(
        {
            "wiki_name": args.wiki_name,
            "output_details": output_details,
            "extra_instructions": extra_instructions,
        }
    )
    message = render_template(template_text, template_variables, template_path)
    title = f"ingest: {args.wiki_name}"
    session_id = None
    if args.continue_session:
        session_id = find_opencode_session(opencode, title, str(ROOT))
        if session_id is not None:
            print(f"continuing opencode session: {session_id}", file=sys.stderr)
        else:
            print(
                f"no opencode session titled '{title}' in '{ROOT}': starting a new one",
                file=sys.stderr,
            )
    command = [
        opencode,
        "run",
        "--model",
        args.model,
        "--dir",
        str(ROOT),
        "--title",
        title,
    ]
    if session_id is not None:
        command.extend(["--session", session_id])
    if args.auto:
        command.append("--auto")
    command.append(message)
    if args.dry_run:
        print(shlex.join(command))
        print()
        print(message)
        return 0
    print(f"running: {shlex.join(command)}", file=sys.stderr)
    if reasoning_log is not None:
        print(f"reasoning log: {reasoning_log}", file=sys.stderr)
    result = subprocess.run(command)
    if reasoning_log is not None:
        print(f"reasoning log: {reasoning_log}", file=sys.stderr)
    return result.returncode


def cmd_update_perspective(args):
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
    instruction_path = wc.resolve_file_path(ROOT, args.instruction_filepath).resolve()
    template_path = ROOT / UPDATE_PERSPECTIVE_TEMPLATE
    if not template_path.is_file():
        raise wc.CorpusError(f"instruction template '{template_path}' not found")
    template_text = template_path.read_text(encoding="utf-8")
    opencode = shutil.which("opencode")
    if opencode is None:
        raise wc.CorpusError("opencode executable not found in PATH")
    message = render_template(
        template_text,
        {
            "wiki_name": args.wiki_name,
            "instruction_filepath": str(instruction_path),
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
        "--auto",
        "--title",
        f"update perspective {args.wiki_name}: {instruction_path.name}",
    ]
    command.append(message)
    if args.dry_run:
        print(shlex.join(command))
        print()
        print(message)
        return 0
    print(f"running: {shlex.join(command)}", file=sys.stderr)
    result = subprocess.run(command)
    return result.returncode


def normalize_format(value):
    fmt = (value or "yaml").lower()
    if fmt == "yml":
        fmt = "yaml"
    if fmt not in ("yaml", "json"):
        raise wc.CorpusError(f"unknown format '{value}': expected yaml or json")
    return fmt


LITERAL_BLOCK_FIELDS = ("definition", "description")


def literal_block(value):
    """Wrap a multi-line string so the YAML dumper prints it as a literal block
    scalar, keeping its lines as written instead of escaping them into a quoted
    string."""
    stripped = value.rstrip("\n")
    return LiteralStr(stripped + "\n") if stripped else LiteralStr("")


def prettify_item(item):
    """Render an item's ``definition`` and ``description`` as YAML literal block
    scalars, so their lines are printed as written instead of being escaped into
    quoted strings.
    """
    if not isinstance(item, dict):
        return item
    out = dict(item)
    for field in LITERAL_BLOCK_FIELDS:
        value = out.get(field)
        if isinstance(value, str):
            out[field] = literal_block(value)
    return out


def dump_list(values, fmt):
    if fmt == "json":
        return json.dumps(values, ensure_ascii=False, indent=2)
    return yaml.safe_dump(
        [prettify_item(item) for item in values],
        allow_unicode=True,
        default_flow_style=False,
        sort_keys=False,
    ).rstrip("\n")


def prettify_nested(value):
    """Render ``definition`` and ``description`` strings as block scalars, at
    any depth.

    A ``diff_file`` entry nests a whole diff object under ``diff``, so the
    multi-line ``description`` of a diffed item would otherwise be dumped as a
    quoted string with visible newlines instead of a block.
    """
    if not isinstance(value, dict):
        return value
    out = {}
    for key, sub in value.items():
        if isinstance(sub, dict):
            out[key] = prettify_nested(sub)
        elif isinstance(sub, list):
            out[key] = [prettify_nested(v) if isinstance(v, dict) else v for v in sub]
        elif isinstance(sub, str) and key in LITERAL_BLOCK_FIELDS:
            out[key] = literal_block(sub)
        else:
            out[key] = sub
    return out


def dump_diff_entries(entries, fmt):
    if fmt == "json":
        return json.dumps(entries, ensure_ascii=False, indent=2)
    return yaml.safe_dump(
        [prettify_nested(entry) for entry in entries],
        allow_unicode=True,
        default_flow_style=False,
        sort_keys=False,
    ).rstrip("\n")


def scope_relations(wikis, scope):
    """Every relation item of the given scope wikis, under ``relations/*/``."""
    items = []
    for wname in scope:
        rdir = wikis[wname]["dir"] / "relations"
        if not rdir.is_dir():
            continue
        for sub in sorted(rdir.iterdir()):
            if not sub.is_dir():
                continue
            for f in sorted(sub.glob("*.yaml")):
                data = wc.load_yaml(f)
                if isinstance(data, dict):
                    items.append(data)
    return items


def has_part_relations(relations, registry):
    """Map ``whole -> [hasPart relation items]`` over the hasPart family.

    A relation whose schema chain contains ``hasPart_schema`` has the whole in
    its ``domain`` and the part in its ``range``; the items keep their scope
    encounter order. Schemas absent from the registry are skipped.
    """
    whole_to_relations = {}
    for item in relations:
        schema = item.get("schema")
        if schema not in registry:
            continue
        if HAS_PART_SCHEMA not in wc.schema_chain(registry, schema):
            continue
        for whole in [str(x) for x in item.get("domain") or []]:
            whole_to_relations.setdefault(whole, []).append(item)
    return whole_to_relations


def resolve_perspective(primary, poc, wikis):
    """Resolve the ``perspective_of_consideration`` filename to an entity name."""
    filenames = [poc] if str(poc).endswith(".yaml") else [poc, f"{poc}.yaml"]
    dirs = [primary["dir"] / "entities"]
    base = wikis.get(wc.BASE)
    if base is not None:
        dirs.append(base["dir"] / "entities")
    for directory in dirs:
        for filename in filenames:
            path = directory / filename
            if path.is_file():
                data = wc.load_yaml(path)
                name = data.get("name") if isinstance(data, dict) else None
                return str(name) if name else path.stem
    raise wc.CorpusError(
        f"perspective of consideration '{poc}' not found in "
        f"{primary['dir']}/entities/ or the base wiki's entities/"
    )


def cmd_get_perspective(args):
    wiki_name = args.wiki_name
    if wc.is_translation(wiki_name):
        raise wc.CorpusError(
            f"wiki '{wiki_name}' is out of scope: '*_translation' wikis are not supported"
        )
    wikis = wc.load_wikis(ROOT)
    if wiki_name not in wikis:
        available = ", ".join(sorted(wikis))
        raise wc.CorpusError(f"wiki '{wiki_name}' not found (available wikis: {available})")
    primary = wikis[wiki_name]
    poc = (primary["config"] or {}).get("perspective_of_consideration")
    if not poc:
        raise wc.CorpusError(
            f"wiki '{wiki_name}' config has no 'perspective_of_consideration'"
        )
    perspective = resolve_perspective(primary, poc, wikis)
    scope = wc.entity_scope(primary, wikis)
    registry = wc.schema_registry(ROOT, primary)
    whole_to_relations = has_part_relations(scope_relations(wikis, scope), registry)
    items = []
    emitted_entities = set()

    def visit(entity):
        if entity in emitted_entities:
            return
        emitted_entities.add(entity)
        data = wc.entity_in_scope(entity, scope, wikis)
        if data is not None:
            items.append(data)
        for relation in whole_to_relations.get(entity, ()):
            for part in relation.get("range") or []:
                visit(str(part))

    visit(perspective)
    print(dump_list(items, normalize_format(args.format)))
    return 0


def cmd_diff_file(args):
    wikis = wc.load_wikis(ROOT)
    left_file_items = wc.load_file_items(wc.resolve_file_path(ROOT, args.left_file))
    right_file_items = wc.load_file_items(wc.resolve_file_path(ROOT, args.right_file))
    entries = []
    for name, item in left_file_items["items"].items():
        kind = item.get("kind")
        right_item = right_file_items["items"].get(name)
        right_name = (
            name
            if right_item is not None and right_item.get("kind") == kind
            else None
        )
        right_side_items = right_file_items if right_name is not None else None
        if kind == "entity":
            diff = wc.entity_diff(
                ROOT, name, right_name, args.wiki, wikis, left_file_items, right_side_items
            )
        else:
            diff = wc.relation_diff(
                ROOT, name, right_name, args.wiki, wikis, left_file_items, right_side_items
            )
        entries.append({"name": name, "kind": kind, "diff": diff})
    print(dump_diff_entries(entries, normalize_format(args.format)))
    return 0


def cmd_lint(args):
    wikis_dir = ROOT / "wikis"
    if not wikis_dir.is_dir():
        raise wc.CorpusError(f"no 'wikis/' folder under root '{ROOT}'")
    wiki_dir = wikis_dir / args.wiki_name
    if not wiki_dir.is_dir():
        available = ", ".join(
            sorted(entry.name for entry in wikis_dir.iterdir() if entry.is_dir())
        )
        raise wc.CorpusError(
            f"wiki '{args.wiki_name}' not found under '{wikis_dir}' "
            f"(available wikis: {available})"
        )
    corpus_probe = PROBES_DIR / CORPUS_PROBE
    sat_probe = PROBES_DIR / SAT_PROBE
    pipeline_probe = PROBES_DIR / PIPELINE_PROBE
    schema_probe = PROBES_DIR / SCHEMA_SPEC_PROBE
    item_probe = PROBES_DIR / ITEM_SPEC_PROBE
    for probe in (corpus_probe, sat_probe, pipeline_probe, schema_probe, item_probe):
        if not probe.is_file():
            raise wc.CorpusError(f"probe script '{probe}' not found")
    findings = 0
    run_probe(corpus_probe, args.wiki_name)
    counts = read_probe_report(PROBES_DIR / CORPUS_REPORT).get("counts")
    if not isinstance(counts, dict):
        raise wc.CorpusError(
            f"'{PROBES_DIR / CORPUS_REPORT}' has no 'counts' mapping"
        )
    violations = {
        code: count
        for code, count in counts.items()
        if code not in CORPUS_INFO_CODES and count
    }
    corpus_total = sum(violation_size(count) for count in violations.values())
    print(f"probe_corpus: {corpus_total} findings{findings_suffix(violations)}")
    findings += corpus_total
    # the schema-specification probe is not invoked when no schema file in the
    # wiki's items_schema chain changed since its previous report; the stored
    # report (and its findings) is reused
    schema_report_path = PROBES_DIR / SCHEMA_SPEC_REPORT
    previous = None
    try:
        previous = read_probe_report(schema_report_path)
    except wc.CorpusError:
        previous = None
    signature = schema_inputs_signature(args.wiki_name)
    if previous and previous.get("wiki") == args.wiki_name \
            and previous.get("full") is False and previous.get("inputs") == signature:
        print("probe_schema_spec: skipped (schema files unchanged, reusing the previous report)")
        schema_counts = previous.get("counts") or {}
    else:
        run_probe(schema_probe, args.wiki_name)
        schema_counts = read_probe_report(schema_report_path).get("counts") or {}
    schema_total = sum(violation_size(count) for count in schema_counts.values())
    print(f"probe_schema_spec: {schema_total} findings{findings_suffix(schema_counts)}")
    findings += schema_total
    run_probe(item_probe, args.wiki_name)
    item_counts = read_probe_report(PROBES_DIR / ITEM_SPEC_REPORT).get("counts") or {}
    item_total = sum(violation_size(count) for count in item_counts.values())
    print(f"probe_item_spec: {item_total} findings{findings_suffix(item_counts)}")
    findings += item_total
    sat_result = run_probe(sat_probe, args.wiki_name, capture=True)
    sat_total = probe_sat_findings(sat_result)
    print(f"probe_sat: {sat_total} unsatisfiable (classes + instances)")
    findings += sat_total
    if all((wiki_dir / part).is_dir() for part in PIPELINE_STRUCTURE):
        run_probe(pipeline_probe, args.wiki_name)
        report = read_probe_report(PROBES_DIR / PIPELINE_REPORT)
        violations = {
            key: value
            for key, value in report.items()
            if key not in PIPELINE_INFO_KEYS and value
        }
        pipeline_total = len(violations)
        print(f"probe_pipeline: {pipeline_total} findings{findings_suffix(violations)}")
        findings += pipeline_total
    else:
        print("probe_pipeline: skipped (the wiki carries no pipeline structure)")
    print(f"lint '{args.wiki_name}': {findings} findings")
    return 0 if findings == 0 else 1


def build_parser():
    parser = argparse.ArgumentParser(
        prog="wiki_ctl.py",
        description="Wiki control utility for the wiki knowledge bases.",
    )
    parser.add_argument("--root", default=None, help="repository root (default: parent of etc/)")
    sub = parser.add_subparsers(dest="command", required=True)
    create_wiki = sub.add_parser(
        "create_wiki",
        help="create a new wiki under wikis/ from the template etc/wiki-template (a pure scaffolding step, no opencode run)",
    )
    create_wiki.add_argument(
        "wiki_name",
        help="wiki folder name under wikis/ (must not exist yet)",
    )
    create_wiki.add_argument("--root", default=None, help="repository root (default: parent of etc/)")
    create_wiki.set_defaults(func=cmd_create_wiki)
    ingest = sub.add_parser(
        "ingest",
        help="ingest into a wiki by running the opencode agent in batch mode: with a content file that one file, without it the wiki's new raw documents one by one (found via wikis/<wiki>/log.md)",
    )
    ingest.add_argument("wiki_name", help="wiki folder name under wikis/")
    ingest.add_argument(
        "content_filepath",
        nargs="?",
        default=None,
        help="content file to ingest (resolved against the current directory first, then the root); when omitted, the raw documents form ingests the wiki's new raw documents from wikis/<wiki>/raw/documents/ found via wikis/<wiki>/log.md",
    )
    ingest.add_argument(
        "--model",
        default="deepseek/deepseek-flash",
        help="opencode LLM model for the run, as <provider>/<model> (passed to opencode run --model; default: deepseek/deepseek-flash)",
    )
    ingest.add_argument(
        "--reasoning-log",
        default=None,
        help="path of the reasoning log JSON file the agent writes (the explicit content file form only; default: a temp file, kept after the run; the raw documents form uses one reasoning log per document, chosen by the agent)",
    )
    ingest.add_argument(
        "--output-details",
        default=None,
        help="text substituted for {{output_details}} in the instruction template (default: write the new items into the wiki folders)",
    )
    ingest.add_argument(
        "--auto",
        action=argparse.BooleanOptionalAction,
        default=False,
        help="pass --auto to opencode run: auto-approve permissions that are not explicitly denied and use the default non-interactive {{extra_instructions}}; by default (--no-auto) opencode runs interactively",
    )
    ingest.add_argument(
        "--extra-instructions",
        default=None,
        help="text substituted for {{extra_instructions}} in the instruction template, overriding the --auto/--no-auto default",
    )
    ingest.add_argument(
        "--continue",
        dest="continue_session",
        action="store_true",
        help="continue the wiki's existing opencode session found by the session title 'ingest: <wiki_name>' (start a new session when none is found)",
    )
    ingest.add_argument(
        "--dry-run",
        action="store_true",
        help="print the exact command and the rendered instruction instead of running opencode",
    )
    ingest.add_argument("--root", default=None, help="repository root (default: parent of etc/)")
    ingest.set_defaults(func=cmd_ingest)
    update_perspective = sub.add_parser(
        "update_perspective",
        help="update a wiki's perspective of consideration by running the opencode agent in batch mode",
    )
    update_perspective.add_argument("wiki_name", help="wiki folder name under wikis/")
    update_perspective.add_argument(
        "instruction_filepath",
        help="instruction file for the perspective update (resolved against the current directory first, then the root)",
    )
    update_perspective.add_argument(
        "--model",
        default="deepseek/deepseek-flash",
        help="opencode LLM model for the run, as <provider>/<model> (passed to opencode run --model; default: deepseek/deepseek-flash)",
    )
    update_perspective.add_argument(
        "--dry-run",
        action="store_true",
        help="print the exact command and the rendered instruction instead of running opencode",
    )
    update_perspective.add_argument("--root", default=None, help="repository root (default: parent of etc/)")
    update_perspective.set_defaults(func=cmd_update_perspective)
    get_perspective_cmd = sub.add_parser(
        "get_perspective",
        help="print the wiki's perspective of consideration and its recursive hasPart entities as a flat list",
    )
    get_perspective_cmd.add_argument("wiki_name", help="wiki folder name under wikis/")
    get_perspective_cmd.add_argument(
        "--format",
        dest="format",
        default="yaml",
        type=str.lower,
        help="output format: yaml (default) or json",
    )
    get_perspective_cmd.add_argument("--root", default=None, help="repository root (default: parent of etc/)")
    get_perspective_cmd.set_defaults(func=cmd_get_perspective)
    diff_file_cmd = sub.add_parser(
        "diff_file",
        help="diff every item of the left file against the same-named item of the right file: a list of {name, kind, diff} entries",
    )
    diff_file_cmd.add_argument(
        "--left-file",
        required=True,
        help="YAML file with items (a list or one item): the items to diff, in file order (resolved against the current directory first, then the root)",
    )
    diff_file_cmd.add_argument(
        "--right-file",
        required=True,
        help="YAML file with items (a list or one item): the same-named items diffed against (an absent same-kind item is the empty object)",
    )
    diff_file_cmd.add_argument(
        "--wiki",
        required=True,
        help="wiki folder name under wikis/: the underlying wiki whose item schemas, config-linked wikis and relation items form the context of the file items",
    )
    diff_file_cmd.add_argument(
        "--format",
        dest="format",
        default="yaml",
        type=str.lower,
        help="output format: yaml (default) or json",
    )
    diff_file_cmd.add_argument("--root", default=None, help="repository root (default: parent of etc/)")
    diff_file_cmd.set_defaults(func=cmd_diff_file)
    lint = sub.add_parser(
        "lint",
        help="run the applicable verification probes for a wiki and fail on findings (the gate form of the probes)",
    )
    lint.add_argument("wiki_name", help="wiki folder name under wikis/")
    lint.add_argument("--root", default=None, help="repository root (default: parent of etc/)")
    lint.set_defaults(func=cmd_lint)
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
