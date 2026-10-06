#!/usr/bin/env node
// Specification probe for schema items.
//
// Validates *schema items* — the declarations of `wikis/*/schemas/*.yaml` — against
// the schema language the repository states about itself (see `spec-common.mjs`).
// Inputs are several modular schema-item files, given either explicitly
// (`--schema-file`, repeatable) or resolved from a wiki's `wiki_config.yaml`
// (`--wiki`, the wiki's `items_schema` chain).
//
// The probe is self-caching: the report records a SHA-256 per input file, and when
// the resolved input set and hashes are unchanged since the previous run the
// validation is skipped and the stored report is reused (so `wiki_ctl lint` pays
// nothing for an unchanged schema). A `--full` change forces a re-run.
//
// The probe always exits 0 (it is a review tool); `wiki_ctl lint` is the gate.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve as resolvePath } from 'node:path';
import { hash as cryptoHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

import { runCli } from '../cli-common.mjs';
import { deepEqual } from '../../lib/wiki-corpus-core.mjs';
import {
  isFile,
  loadSchemaRegistry,
  loadYamlFile,
  parseProbeArgs,
  relativeTo,
  validateSchemaItem,
} from './spec-common.mjs';

const SCRIPT = fileURLToPath(import.meta.url);
const SCRIPT_DIR = dirname(SCRIPT);
let ROOT = resolvePath(SCRIPT_DIR, '..', '..');
let FULL = false;
const REPORT = `${SCRIPT_DIR}/probe_schema_spec.report.json`;

const findings = {};

function add(code, msg) {
  (findings[code] || (findings[code] = [])).push(msg);
}

function rel(path) {
  const relative = relativeTo(ROOT, path);
  return relative === null ? path : relative;
}

function wikiSchemaPaths(wikiName) {
  const cfg = `${ROOT}/wikis/${wikiName}/wiki_config.yaml`;
  if (!isFile(cfg)) {
    process.stderr.write(`error: unknown --wiki '${wikiName}': no such wiki under wikis/\n`);
    return null;
  }
  const data = loadYamlFile(cfg) || {};
  return (data.items_schema || []).map((p) => resolvePath(ROOT, p));
}

function inputSignature(files) {
  const signature = [];
  for (const fp of files) {
    let digest = null;
    try {
      digest = cryptoHash('sha256', readFileSync(fp));
    } catch {
      digest = null;
    }
    signature.push([rel(fp), digest]);
  }
  return signature;
}

function readReport() {
  if (!isFile(REPORT)) {
    return null;
  }
  try {
    return JSON.parse(readFileSync(REPORT, 'utf8'));
  } catch {
    return null;
  }
}

const SPEC = {
  flags: [
    { name: 'wiki', arg: 'value' },
    { name: 'schema-file', arg: 'append' },
    { name: 'full', arg: 'flag' },
  ],
};

function main(argv) {
  const parsed = parseProbeArgs(argv, 'probe-schema-spec.mjs', SPEC);
  if (parsed.help) {
    return 0;
  }
  const { root, wiki, full } = parsed.values;
  if (root !== null) {
    ROOT = resolvePath(root);
  }
  FULL = full;
  if (wiki === null && parsed.values.schemaFile.length === 0) {
    process.stderr.write('error: pass --wiki or at least one --schema-file\n');
    return 1;
  }

  let files;
  if (wiki !== null) {
    files = wikiSchemaPaths(wiki);
    if (files === null) {
      return 1;
    }
  } else {
    files = parsed.values.schemaFile.map((p) => resolvePath(ROOT, p));
  }

  const signature = inputSignature(files);
  const previous = readReport();
  if (previous !== null && previous.wiki === wiki && previous.full === FULL
      && deepEqual(previous.inputs, signature)) {
    process.stdout.write(
      'probe_schema_spec: skipped — schema files unchanged since the previous report '
      + `(${files.length} file(s)), reusing it\n`
    );
    return 0;
  }

  const registry = loadSchemaRegistry(files, add, rel);
  for (const name of Object.keys(registry).sort()) {
    validateSchemaItem(registry[name], registry, add, registry[name].__file);
  }

  const out = {
    wiki,
    full: FULL,
    inputs: signature,
    counts: {},
    findings: {},
  };
  for (const code of Object.keys(findings).sort()) {
    const list = findings[code].slice().sort();
    out.counts[code] = list.length;
    out.findings[code] = list.length > 40 && !FULL
      ? [...list.slice(0, 40), `... and ${list.length - 40} more`]
      : list;
  }
  writeFileSync(REPORT, JSON.stringify(out, null, 1), 'utf8');
  const total = Object.values(out.counts).reduce((acc, count) => acc + count, 0);
  process.stdout.write(
    `probe_schema_spec: ${total} findings `
    + `(${files.length} schema file(s), ${Object.keys(registry).length} schema items)\n`
  );
  for (const [code, count] of Object.entries(out.counts)) {
    process.stdout.write(`${String(count).padStart(5)}  ${code}\n`);
  }
  return 0;
}

if (process.argv[1] && resolvePath(process.argv[1]) === SCRIPT) {
  runCli(main);
}
