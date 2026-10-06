#!/usr/bin/env node
// Specification probe for items.
//
// Validates items *against the schema specification only*: it resolves each item's
// `schema`, deep-merges the kind-appropriate `JSONSchema` / `relationJSONSchema`
// container along the `extends` chain, and validates the item with the built-in
// JSON Schema subset validator (closed root attribute set, `required`, name/
// constructedNameTemplate alternation, nested types and required keys). It
// deliberately checks no corpus semantics — endpoints, guards, identity,
// disjointness, filenames and the other graph-level rules belong to
// `probe-corpus.mjs`, `probe-sat.mjs` and `probe-pipeline.mjs`.
//
// Inputs: `--schema-file`* (modular schema-item files) and `--item-file`* (an item
// file: a single item or a YAML list, e.g. `examples/*.yaml`), or `--wiki W`
// (a wiki's `items_schema` chain plus its `entities/*.yaml` and
// `relations/*/*.yaml`). An entry carrying `extends` (or a `_schema` name without
// a `schema` key) is a schema item and is validated with the schema-spec rules.
//
// The probe always exits 0 (it is a review tool); `wiki_ctl lint` is the gate.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve as resolvePath } from 'node:path';
import { fileURLToPath } from 'node:url';

import { runCli } from '../cli-common.mjs';
import { effectiveItemSchema, isPlainMap } from '../../lib/wiki-corpus-core.mjs';
import { parseYaml } from '../../lib/yaml-io.mjs';
import {
  checkJsonSchema,
  comparePaths,
  isFile,
  loadSchemaRegistry,
  loadYamlFile,
  parseProbeArgs,
  pyRepr,
  relativeTo,
  validateJsonSchema,
  validateSchemaItem,
} from './spec-common.mjs';

const SCRIPT = fileURLToPath(import.meta.url);
const SCRIPT_DIR = dirname(SCRIPT);
let ROOT = resolvePath(SCRIPT_DIR, '..', '..');
let FULL = false;
const REPORT = `${SCRIPT_DIR}/probe_item_spec.report.json`;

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

function yamlFilesSorted(dir) {
  let names;
  try {
    names = readdirSync(dir);
  } catch {
    return [];
  }
  return names.filter((name) => name.endsWith('.yaml')).sort().map((name) => `${dir}/${name}`);
}

function wikiItemFiles(wikiName) {
  const wdir = `${ROOT}/wikis/${wikiName}`;
  const files = yamlFilesSorted(`${wdir}/entities`);
  const relationsDir = `${wdir}/relations`;
  let entries = [];
  try {
    entries = readdirSync(relationsDir, { withFileTypes: true });
  } catch {
    entries = [];
  }
  for (const entry of entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    if (entry.isDirectory()) {
      files.push(...yamlFilesSorted(`${relationsDir}/${entry.name}`));
    }
  }
  return files;
}

/** Items of an item file: a YAML list of items or one single item mapping. */
function loadItemFile(path) {
  let data;
  try {
    data = parseYaml(readFileSync(path, 'utf8'));
  } catch (e) {
    add('item.file_error', `${rel(path)}: ${String(e && e.message).slice(0, 160)}`);
    return [];
  }
  if (data === null || data === undefined) {
    return [];
  }
  if (isPlainMap(data)) {
    return [data];
  }
  if (Array.isArray(data)) {
    return data.filter((item) => isPlainMap(item));
  }
  add('item.file_not_list_or_item', rel(path));
  return [];
}

function isSchemaEntry(item) {
  if (Object.hasOwn(item, 'extends')) {
    return true;
  }
  const name = item.name;
  return typeof name === 'string' && name.endsWith('_schema') && !Object.hasOwn(item, 'schema');
}

function validateItem(item, registry, label) {
  const name = item.name || '<unnamed>';
  const sch = item.schema;
  if (!sch) {
    add('item.no_schema', `${label}: ${name}`);
    return;
  }
  if (!Object.hasOwn(registry, sch)) {
    add('item.schema_unresolved', `${label}: ${name} -> ${sch}`);
    return;
  }
  const [merged, kind] = effectiveItemSchema(registry, sch);
  if (kind === null || merged === null) {
    add('item.schema_unresolved', `${label}: ${name} -> ${sch}`);
    return;
  }
  const itemKind = item.kind;
  if (itemKind && itemKind !== kind) {
    add('item.schema_kind_mismatch', `${label}: ${name} kind=${pyRepr(itemKind)} vs schema kind=${pyRepr(kind)}`);
  }
  const containerErr = checkJsonSchema(merged);
  if (containerErr !== null) {
    add('item.invalid_container', `${label}: ${sch}: ${containerErr.split('\n')[0].slice(0, 160)}`);
    return;
  }
  const errors = validateJsonSchema(merged, item).sort((a, b) => comparePaths(a.path, b.path));
  for (const err of errors) {
    const loc = err.path.map((p) => String(p)).join('/') || '<root>';
    add('item.schema_violation', `${label}: ${name} [${loc}]: ${err.message}`);
  }
}

const SPEC = {
  flags: [
    { name: 'wiki', arg: 'value' },
    { name: 'schema-file', arg: 'append' },
    { name: 'item-file', arg: 'append' },
    { name: 'full', arg: 'flag' },
  ],
};

function main(argv) {
  const parsed = parseProbeArgs(argv, 'probe-item-spec.mjs', SPEC);
  if (parsed.help) {
    return 0;
  }
  const { root, wiki, full } = parsed.values;
  if (root !== null) {
    ROOT = resolvePath(root);
  }
  FULL = full;
  if (wiki === null && !(parsed.values.schemaFile.length > 0 && parsed.values.itemFile.length > 0)) {
    process.stderr.write('error: pass --wiki, or --schema-file with --item-file\n');
    return 1;
  }

  let schemaFiles = parsed.values.schemaFile.map((p) => resolvePath(ROOT, p));
  let itemFiles = [];
  if (wiki !== null) {
    const wikiSchemas = wikiSchemaPaths(wiki);
    if (wikiSchemas === null) {
      return 1;
    }
    schemaFiles = [...wikiSchemas, ...schemaFiles];
    itemFiles = wikiItemFiles(wiki);
  }
  itemFiles = [...itemFiles, ...parsed.values.itemFile.map((p) => resolvePath(ROOT, p))];

  const registry = loadSchemaRegistry(schemaFiles, add, rel);
  for (const fp of itemFiles) {
    for (const item of loadItemFile(fp)) {
      if (isSchemaEntry(item)) {
        if (item.__file === undefined) {
          item.__file = rel(fp);
        }
        validateSchemaItem(item, registry, add, rel(fp));
      } else {
        validateItem(item, registry, rel(fp));
      }
    }
  }

  const out = {
    wiki,
    full: FULL,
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
    `probe_item_spec: ${total} findings `
    + `(${itemFiles.length} item file(s), ${Object.keys(registry).length} schema items)\n`
  );
  for (const [code, count] of Object.entries(out.counts)) {
    process.stdout.write(`${String(count).padStart(5)}  ${code}\n`);
  }
  return 0;
}

if (process.argv[1] && resolvePath(process.argv[1]) === SCRIPT) {
  runCli(main);
}
