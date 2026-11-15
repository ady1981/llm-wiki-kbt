#!/usr/bin/env node
// Review probe for a wiki: checks the YAML corpus of the target wiki — named
// explicitly with `--wiki` and always evaluated together with the base
// `meta_ontology` — against the rules the repository states about itself
// (AGENTS.md, primary_schema, axiom entities). Every other wiki is loaded only
// as the scope context of the two: its own findings are not reported.
// With `--file ITEMS.yaml` it additionally probes the items of a YAML
// item collection (an `examples/*.yaml` list or one single item) in the context
// of the target wiki: the wiki's item schemas resolve the items' schemas, its
// scope and universe resolve their endpoints and guards.
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve as resolvePath } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMap, isScalar, isSeq } from 'yaml';

import { runCli } from '../cli-common.mjs';
import { NodeFileSource } from '../../lib/node-file-source.mjs';
import * as wc from '../../lib/wiki-corpus.mjs';
import { deepEqual, isPlainMap } from '../../lib/wiki-corpus-core.mjs';
import { parseYamlDocument } from '../../lib/yaml-io.mjs';
import { isFile, parseProbeArgs, pyRepr, pyStr, relativeTo } from './spec-common.mjs';

// repo root: the optional positional argument, otherwise two levels up from
// etc/probes/; `main()` assigns it from the parsed arguments (`rel()` and the
// loaders below read it lazily)
const SCRIPT = fileURLToPath(import.meta.url);
const SCRIPT_DIR = dirname(SCRIPT);
let ROOT = resolvePath(SCRIPT_DIR, '..', '..');
let FULL = false; // keep complete finding lists in the JSON report instead of the first 40 per code
const BASE = 'meta_ontology';

// the target wiki of the run (`--wiki`, required) is evaluated and reported
// together with the base; every finding is attributed to the wiki whose items
// produce it, and only the two are reported. `CUR_WIKI` names the wiki being
// loaded/checked right now; `main()` assigns `REPORT_WIKIS` from the arguments
let CUR_WIKI = null;
let REPORT_WIKIS = null;

const source = new NodeFileSource();

const findings = {};

function add(code, msg) {
  // an unattributed context (CUR_WIKI unset) is reported rather than swallowed
  if (CUR_WIKI === null || REPORT_WIKIS === null || REPORT_WIKIS.has(CUR_WIKI)) {
    (findings[code] || (findings[code] = [])).push(msg);
  }
}

// ---------- loader that reports duplicate mapping keys --------------------------------
function hasCrlf(raw) {
  for (let i = 0; i + 1 < raw.length; i++) {
    if (raw[i] === 0x0d && raw[i + 1] === 0x0a) {
      return true;
    }
  }
  return false;
}

/**
 * Walk every mapping of the document for repeated keys (the PyYAML
 * `DupLoader` behavior: report each repeated key and keep the last value) and
 * for YAML merge keys, which the Python loader rejects.
 */
function collectMappingKeys(node, duplicates, mergeKeys) {
  if (isMap(node)) {
    const seen = new Set();
    for (const pair of node.items) {
      const keyNode = pair.key;
      if (isScalar(keyNode)) {
        if (keyNode.source === '<<') {
          mergeKeys.push(keyNode);
        } else if (seen.has(keyNode.value)) {
          duplicates.push(keyNode.value);
        } else {
          seen.add(keyNode.value);
        }
      }
      collectMappingKeys(pair.value, duplicates, mergeKeys);
    }
  } else if (isSeq(node)) {
    for (const item of node.items) {
      collectMappingKeys(item, duplicates, mergeKeys);
    }
  }
}

/**
 * The PyYAML `UnicodeDecodeError` message for the first invalid sequence of
 * `raw` (a strict UTF-8 decoder mirroring the Python codec positions and
 * reasons the probe's not-utf8 finding reports).
 */
function utf8ErrorMessage(raw) {
  const hex = (b) => b.toString(16).padStart(2, '0');
  let i = 0;
  while (i < raw.length) {
    const b = raw[i];
    if (b < 0x80) {
      i += 1;
      continue;
    }
    if (b < 0xc2 || b > 0xf4) {
      return `'utf-8' codec can't decode byte 0x${hex(b)} in position ${i}: invalid start byte`;
    }
    let need;
    let lo = 0x80;
    let hi = 0xbf;
    if (b <= 0xdf) {
      need = 1;
    } else if (b === 0xe0) {
      need = 2;
      lo = 0xa0;
    } else if (b <= 0xec) {
      need = 2;
    } else if (b === 0xed) {
      need = 2;
      hi = 0x9f;
    } else if (b <= 0xef) {
      need = 2;
    } else if (b === 0xf0) {
      need = 3;
      lo = 0x90;
    } else if (b <= 0xf3) {
      need = 3;
    } else {
      need = 3;
      hi = 0x8f;
    }
    let consumed = 0;
    let j = i + 1;
    while (consumed < need) {
      if (j >= raw.length) {
        if (consumed === 0) {
          return `'utf-8' codec can't decode byte 0x${hex(b)} in position ${i}: unexpected end of data`;
        }
        return `'utf-8' codec can't decode bytes in position ${i}-${j - 1}: unexpected end of data`;
      }
      const c = raw[j];
      const cLo = consumed === 0 ? lo : 0x80;
      const cHi = consumed === 0 ? hi : 0xbf;
      if (c < cLo || c > cHi) {
        if (consumed === 0) {
          return `'utf-8' codec can't decode byte 0x${hex(b)} in position ${i}: invalid continuation byte`;
        }
        return `'utf-8' codec can't decode bytes in position ${i}-${j - 1}: invalid continuation byte`;
      }
      consumed += 1;
      j += 1;
    }
    i = j;
  }
  return "'utf-8' codec can't decode bytes: invalid data";
}

/** The PyYAML `ConstructorError` message for a rejected merge key. */
function mergeKeyErrorMessage(text, node, name) {
  const offset = node.range[0];
  const before = text.slice(0, offset);
  const line = before.split('\n').length;
  const lineStart = before.lastIndexOf('\n') + 1;
  const column = offset - lineStart;
  const lineEnd = text.indexOf('\n', offset);
  const lineText = text.slice(lineStart, lineEnd === -1 ? text.length : lineEnd);
  const message = 'could not determine a constructor for the tag \'tag:yaml.org,2002:merge\'\n'
    + `  in "${name}", line ${line}, column ${column + 1}:\n`
    + `    ${lineText}\n`
    + `    ${' '.repeat(column)}^`;
  return message.slice(0, 200);
}

function load(path) {
  let raw;
  try {
    raw = readFileSync(path);
  } catch (e) {
    add('io.error', `${path}: ${e.message}`);
    return null;
  }
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(raw);
  } catch {
    add('yaml.not_utf8', `${rel(path)}: ${utf8ErrorMessage(raw)}`);
    return null;
  }
  if (raw.length >= 3 && raw[0] === 0xef && raw[1] === 0xbb && raw[2] === 0xbf) {
    add('yaml.bom', rel(path));
  }
  if (hasCrlf(raw)) {
    add('yaml.crlf', rel(path));
  }
  let doc;
  try {
    doc = parseYamlDocument(text);
  } catch (e) {
    add('yaml.parse_error', `${rel(path)}: ${String(e.message).slice(0, 200)}`);
    return null;
  }
  const fatal = doc.errors.filter((err) => err.code !== 'DUPLICATE_KEY');
  if (fatal.length > 0) {
    add('yaml.parse_error', `${rel(path)}: ${firstLine(fatal[0].message).slice(0, 200)}`);
    return null;
  }
  const duplicates = [];
  const mergeKeys = [];
  collectMappingKeys(doc.contents, duplicates, mergeKeys);
  for (const key of duplicates) {
    add('yaml.duplicate_key', `${rel(path)}: duplicate key '${pyStr(key)}'`);
  }
  if (mergeKeys.length > 0) {
    add('yaml.parse_error', `${rel(path)}: ${mergeKeyErrorMessage(text, mergeKeys[0], rel(path))}`);
    return null;
  }
  try {
    return doc.toJS();
  } catch (e) {
    add('yaml.parse_error', `${rel(path)}: ${String(e.message).slice(0, 200)}`);
    return null;
  }
}

function rel(p) {
  const relative = relativeTo(ROOT, p);
  if (relative === null) {
    throw new Error(`path '${p}' is not under root '${ROOT}'`);
  }
  return relative;
}

function firstLine(text) {
  return String(text === undefined || text === null ? '' : text).split('\n')[0];
}

function isDir(p) {
  return Boolean(statSync(p, { throwIfNoEntry: false })?.isDirectory());
}

function inRoot(p) {
  return p === ROOT || p.startsWith(ROOT.endsWith('/') ? ROOT : ROOT + '/');
}

// ---------- items of a --file collection ------------------------------------------------
/** Message path of a `--file` item: relative to the corpus root, plain when outside it. */
function fileRel(path) {
  const relative = relativeTo(ROOT, path);
  return relative === null ? path : relative;
}

/**
 * Items of a `--file` collection with the probe's own loading findings.
 *
 * A YAML list of items (as the `examples/*.yaml` files hold) or one single
 * item; every item must carry `name` and `kind` (`entity` or `relation`). A
 * file under the corpus root is read by the probe's loader, so its BOM, CRLF
 * and duplicate-key findings fire for the file as for any corpus file. The
 * layout-only metadata is normalised here: `__stem` mirrors the item name
 * and a relation's `__dir` mirrors its schema type, because an item of a
 * collection owns no file of its own.
 */
function loadProbeFile(path) {
  const fre = fileRel(path);
  let data;
  if (inRoot(path)) {
    data = load(path);
  } else {
    try {
      data = wc.loadYaml(source, path);
    } catch (e) {
      if (e instanceof wc.CorpusError) {
        add('io.error', e.message);
        return null;
      }
      throw e;
    }
  }
  if (data === null || data === undefined) {
    return null;
  }
  const items = isPlainMap(data) ? [data] : data;
  if (!Array.isArray(items)) {
    add('yaml.file_not_list', fre);
    return null;
  }
  const entities = {};
  const relations = [];
  const seen = new Set();
  for (const item of items) {
    if (!isPlainMap(item) || !item.name || (item.kind !== 'entity' && item.kind !== 'relation')) {
      add('yaml.file_item_malformed', `${fre}: ${pyStr(item).slice(0, 80)}`);
      continue;
    }
    const nm = String(item.name);
    if (seen.has(nm)) {
      add('yaml.file_duplicate_item', `${fre}: ${nm}`);
      continue;
    }
    seen.add(nm);
    item.__file = fre;
    item.__stem = nm;
    item.__from_file = true;
    if (item.kind === 'relation') {
      const sch = item.schema;
      item.__dir = typeof sch === 'string' && sch.endsWith('_schema') ? sch.slice(0, -7) : sch;
      relations.push(item);
    } else {
      entities[nm] = item;
    }
  }
  return { entities, relations };
}

/**
 * Merge the items of a `--file` into its target wiki before the validation pass.
 *
 * The wiki is the context of the file's items: its `items_schema` chain
 * resolves their schemas, its scope and universe resolve their endpoints and
 * guards. A file entity that would shadow a same-named wiki entity is
 * reported and skipped: the probe must not silently alter what the wiki
 * itself asserts.
 */
function mergeFileItems(wikis, wikiName, fileArg) {
  CUR_WIKI = wikiName;
  let path;
  try {
    path = resolvePath(wc.resolveFilePath(source, ROOT, fileArg));
  } catch (e) {
    if (e instanceof wc.CorpusError) {
      add('io.error', e.message);
      return;
    }
    throw e;
  }
  const loaded = loadProbeFile(path);
  if (loaded === null) {
    return;
  }
  const w = wikis[wikiName];
  for (const [nm, item] of Object.entries(loaded.entities)) {
    if (Object.hasOwn(w.entities, nm)) {
      add('entity.duplicate_name_in_wiki', `${item.__file} vs ${w.entities[nm].__file}`);
      continue;
    }
    w.entities[nm] = item;
  }
  w.relations.push(...loaded.relations);
}

// ---------- schemas -------------------------------------------------------------------
// Schema-language validation (root keys, rule well-formedness, container shape, the closed
// item attribute set) is owned by `probe-schema-spec.mjs`; here the schemas are loaded only
// to resolve item semantics (guards, domain/range, translation detection).
function loadSchemas(paths) {
  const schemas = {};
  for (const p of paths) {
    const fp = resolvePath(ROOT, p);
    if (!isFile(fp)) {
      continue;
    }
    const data = load(fp) || [];
    const items = Array.isArray(data) ? data : isPlainMap(data) ? Object.keys(data) : [];
    for (const item of items) {
      if (!isPlainMap(item) || !Object.hasOwn(item, 'name')) {
        continue;
      }
      item.__file = p;
      if (!Object.hasOwn(schemas, item.name)) {
        schemas[item.name] = item;
      }
    }
  }
  return schemas;
}

function schemaChain(schemas, name) {
  const out = [];
  const seen = new Set();
  let cur = name;
  while (cur !== null && cur !== undefined && cur !== '' && !seen.has(cur)) {
    seen.add(cur);
    const s = Object.hasOwn(schemas, cur) ? schemas[cur] : null;
    if (s === null || s === undefined) {
      break;
    }
    out.push(s);
    cur = s.extends;
  }
  return out;
}

function resolved(schemas, name, key) {
  for (const s of schemaChain(schemas, name)) {
    if (s[key] !== null && s[key] !== undefined) {
      return s[key];
    }
  }
  return null;
}

/** True when a schema chain requires `accidentalAttributes.name_translation`. */
function requiresTranslation(schemas, name) {
  for (const s of schemaChain(schemas, name)) {
    const js = s.JSONSchema;
    if (!isPlainMap(js)) {
      continue;
    }
    const props = isPlainMap(js.properties) ? js.properties : {};
    const aa = props.accidentalAttributes;
    if (isPlainMap(aa) && Array.isArray(aa.required) && aa.required.includes('name_translation')) {
      return true;
    }
  }
  return false;
}

// ---------- wiki loading --------------------------------------------------------------
function yamlFilesIn(dir) {
  let names;
  try {
    names = readdirSync(dir);
  } catch {
    return [];
  }
  return names.filter((name) => name.endsWith('.yaml')).sort().map((name) => `${dir}/${name}`);
}

function loadWiki(wdir) {
  CUR_WIKI = wdir.slice(wdir.lastIndexOf('/') + 1);
  const w = { dir: wdir, name: CUR_WIKI, entities: {}, relations: [], config: null };
  const cfg = `${wdir}/wiki_config.yaml`;
  if (isFile(cfg) || isDir(cfg)) {
    w.config = load(cfg);
  } else {
    add('config.missing', rel(wdir));
  }
  const ed = `${wdir}/entities`;
  if (isDir(ed)) {
    for (const fp of yamlFilesIn(ed)) {
      const d = load(fp);
      if (!isPlainMap(d)) {
        add('entity.not_mapping', rel(fp));
        continue;
      }
      d.__file = rel(fp);
      d.__stem = baseStem(fp);
      const nm = d.name !== undefined ? d.name : d.__stem;
      if (Object.hasOwn(w.entities, nm)) {
        add('entity.duplicate_name_in_wiki', `${rel(fp)} vs ${w.entities[nm].__file}`);
      }
      w.entities[nm] = d;
    }
  }
  const rd = `${wdir}/relations`;
  if (isDir(rd)) {
    for (const name of readdirSorted(rd)) {
      const sub = `${rd}/${name}`;
      if (isDir(sub)) {
        for (const fp of yamlFilesIn(sub)) {
          const d = load(fp);
          if (!isPlainMap(d)) {
            add('relation.not_mapping', rel(fp));
            continue;
          }
          d.__file = rel(fp);
          d.__stem = baseStem(fp);
          d.__dir = name;
          w.relations.push(d);
        }
      } else if (name.endsWith('.yaml')) {
        add('relation.file_outside_type_dir', rel(sub));
      }
    }
  }
  return w;
}

function readdirSorted(dir) {
  try {
    return readdirSync(dir).sort();
  } catch {
    return [];
  }
}

function baseStem(p) {
  const name = p.slice(p.lastIndexOf('/') + 1);
  return name.endsWith('.yaml') ? name.slice(0, -'.yaml'.length) : name;
}

function asList(v) {
  if (v === null || v === undefined) {
    return [];
  }
  return Array.isArray(v) ? v : [v];
}

/**
 * Canonical representative for every entity named in a `sameIdentityAs` item.
 *
 * `sameIdentityAs` is an equivalence, so the pair graph is closed transitively: the two
 * terms of a pair and every term connected to them share one representative. Entities that
 * do not participate in any `sameIdentityAs` item map to themselves (`reps.get(x, x)`).
 */
function identityReps(relations) {
  const parent = new Map();

  function find(x) {
    if (!parent.has(x)) {
      parent.set(x, x);
    }
    let cur = x;
    while (parent.get(cur) !== cur) {
      parent.set(cur, parent.get(parent.get(cur)));
      cur = parent.get(cur);
    }
    return cur;
  }

  for (const r of relations) {
    if (r.__dir !== 'sameIdentityAs') {
      continue;
    }
    for (const a of asList(r.domain)) {
      for (const b of asList(r.range)) {
        const ra = find(String(a));
        const rb = find(String(b));
        if (ra !== rb) {
          parent.set(ra, rb);
        }
      }
    }
  }
  const reps = new Map();
  for (const x of parent.keys()) {
    reps.set(x, find(x));
  }
  return reps;
}

function repOf(reps, x) {
  return reps.has(x) ? reps.get(x) : x;
}

/**
 * Relation signatures of `x` over `relations`, excluding `subclassOf`.
 *
 * Each signature records the relation type, the role of `x` (or `symmetric` for symmetric
 * relation types) and the other endpoints. Every endpoint is normalised through `reps`, and
 * a relation is counted for any member of `x`'s identity class: a synonym sees the relations
 * of its origin and vice versa. The edges inside an identity group therefore do not make its
 * members look divergent (`subclassOf` is the only relation the convention allows to differ).
 */
function relNeighborhood(relations, x, reps, symTypes) {
  function rep(y) {
    return repOf(reps, y);
  }

  function onSide(endpoints, xr) {
    return endpoints.some((y) => rep(y) === xr);
  }

  const sigs = new Set();
  const xr = rep(x);
  for (const r of relations) {
    const rtype = r.__dir;
    if (rtype === 'subclassOf') {
      continue;
    }
    const d = asList(r.domain).map(String);
    const g = asList(r.range).map(String);
    const isDomain = onSide(d, xr);
    const isRange = onSide(g, xr);
    if (!isDomain && !isRange) {
      continue;
    }
    const others = [...new Set([...d, ...g].filter((y) => rep(y) !== xr).map(rep))].sort();
    if (symTypes.has(rtype)) {
      sigs.add(JSON.stringify([rtype, 'symmetric', others]));
    } else {
      const role = isDomain && isRange ? 'both' : isDomain ? 'domain' : 'range';
      sigs.add(JSON.stringify([rtype, role, others]));
    }
  }
  return sigs;
}

function pyTuple(items) {
  const parts = items.map(pyRepr);
  return parts.length === 1 ? `(${parts[0]},)` : `(${parts.join(', ')})`;
}

function formatSigList(sigs) {
  return '[' + [...sigs]
    .map((key) => {
      const [rtype, role, others] = JSON.parse(key);
      return `(${pyRepr(rtype)}, ${pyRepr(role)}, ${pyTuple(others)})`;
    })
    .join(', ') + ']';
}

const SPEC = {
  flags: [
    { name: 'wiki', arg: 'value', required: true },
    { name: 'file', arg: 'value' },
    { name: 'full', arg: 'flag' },
  ],
};

function main(argv) {
  const parsed = parseProbeArgs(argv, 'probe-corpus.mjs', SPEC);
  if (parsed.help) {
    return 0;
  }
  const { root, wiki, file, full } = parsed.values;
  if (root !== null) {
    ROOT = resolvePath(root);
  }
  FULL = full;
  if (!isDir(`${ROOT}/wikis/${wiki}`)) {
    process.stderr.write(`error: unknown --wiki '${wiki}': no such wiki under wikis/\n`);
    return 1;
  }
  // the calculation covers the target wiki and the base; every other wiki is
  // loaded only as the scope context of the two
  REPORT_WIKIS = new Set([BASE, wiki]);

  const wikis = {};
  for (const name of readdirSorted(`${ROOT}/wikis`)) {
    const wdir = `${ROOT}/wikis/${name}`;
    if (isDir(wdir)) {
      wikis[name] = loadWiki(wdir);
    }
  }

  if (file !== null) {
    // the file's items join the target wiki before the validation pass, so
    // its schemas, scope, universe and the subclass/instance graphs cover
    // them from the start
    mergeFileItems(wikis, wiki, file);
  }

  const base = wikis[BASE];
  const stats = {};

  // every wiki passes the item checks: the relation graphs built here feed the
  // scope of the target and base passes below (the findings of a non-target,
  // non-base wiki are dropped by `add` through `CUR_WIKI`)
  for (const [wname, w] of Object.entries(wikis)) {
    CUR_WIKI = wname;
    const cfg = w.config || {};
    const schemaPaths = cfg.items_schema || [];
    const schemas = loadSchemas(schemaPaths);
    w.schemas = schemas;

    // A translated entity restates a same-named entity of its origin wiki through
    // annotative translation attributes only; it is connected through the origin
    // wiki's relation items and is not a divergent shadow. Any entity schema whose
    // `JSONSchema` chain requires `accidentalAttributes.name_translation` marks a
    // translated restatement — the base `translatedEntity_schema` and the wiki-local
    // variants (`translatedGeometryEntity_schema`, `translatedPersonalLifeEntity_schema`) alike.
    w.translated = new Set(Object.entries(w.entities)
      .filter(([, e]) => e.schema && Object.hasOwn(schemas, e.schema)
        && requiresTranslation(schemas, e.schema))
      .map(([nm]) => nm));

    // the perspective instance is resolved in the wiki's own `entities/` first,
    // then in the base wiki's — a derived wiki may reuse the base perspective
    // entity directly, without keeping a local copy
    const poc = cfg.perspective_of_consideration;
    if (poc && !isFile(`${w.dir}/entities/${poc}`) && !isFile(`${base.dir}/entities/${poc}`)) {
      add('config.perspective_file_missing', `${wname}: ${poc}`);
    }

    // the wiki's scope: itself plus every wiki its config links (the same scope
    // `entity_ctl` resolves names in); the base joins the scope transitively
    w.scope = wc.entityScope(w, wikis);

    // visible entity universe: the wiki plus its config-linked wikis, on top of
    // the base; the wiki's own items take precedence over the linked items
    const universe = { ...base.entities };
    for (const scopeName of w.scope) {
      Object.assign(universe, wikis[scopeName].entities);
    }
    Object.assign(universe, w.entities);
    w.universe = universe;

    const relNames = new Set(Object.keys(schemas)
      .filter((n) => resolved(schemas, n, 'kind') === 'relation')
      .map((n) => (n.endsWith('_schema') ? n.slice(0, -7) : n)));

    // ---- entities
    for (const [nm, e] of Object.entries(w.entities)) {
      const f = e.__file;
      if (e.name === null || e.name === undefined) {
        if (e.constructedNameTemplate === null || e.constructedNameTemplate === undefined) {
          add('entity.no_name', f);
        }
      } else if (e.name !== e.__stem && !e.__from_file) {
        add('entity.name_ne_filename', `${f}: name=${pyRepr(e.name)}`);
      }
      if (e.kind !== 'entity') {
        add('entity.kind_not_entity', `${f}: kind=${pyRepr(e.kind)}`);
      }
      const sch = e.schema;
      // entity-creation necessity: the entity must carry extra specific information,
      // either via a non-empty `essentialAttributes` or via a `description` that
      // supplements the definition (translated entities restate a justified base entity)
      if (!w.translated.has(nm)) {
        const ea = wc.essentialAttributesOf(e);
        const desc = String(e.description || '').trim();
        const defn = String(e.definition || '').trim();
        const justified = Object.keys(ea).length > 0 || (Boolean(desc) && desc !== defn);
        if (!justified) {
          add('entity.necessity_unjustified', f);
        }
      }
      // entity description format: every non-empty line of the description is a
      // `-` bullet (the `description` property description in
      // `primary_schema.yaml`); a translated entity carries its description in
      // `accidentalAttributes.description_translation`, where the same format applies
      const fmtTexts = [];
      if (typeof e.description === 'string') {
        fmtTexts.push(['description', e.description]);
      }
      if (w.translated.has(nm)) {
        const dt = wc.accidentalAttributesOf(e).description_translation;
        if (typeof dt === 'string') {
          fmtTexts.push(['accidentalAttributes.description_translation', dt]);
        }
      }
      for (const [fmtField, fmtText] of fmtTexts) {
        const badLine = fmtText.split(/\r\n|\r|\n/).find((ln) => ln.trim() && !ln.trimStart().startsWith('-'));
        if (badLine !== undefined) {
          add('entity.description_not_bullets',
            `${f}: ${nm}: ${fmtField} line ${pyRepr(badLine.trim().slice(0, 60))} does not begin with '-'`);
        }
      }
      if (sch && Object.hasOwn(schemas, sch)) {
        const names = schemaChain(schemas, sch).map((s) => s.name);
        if (names.includes('NSEntity_schema')) {
          const ns = wc.metaOf(e).entityNamespace;
          if (!ns) {
            add('entity.no_entityNamespace', f);
          }
        }
      }
      if (relNames.has(nm)) {
        add('entity.name_equals_relation_name', `${f}: ${nm}`);
      }
      if (wname !== BASE && Object.hasOwn(base.entities, nm) && !w.translated.has(nm)) {
        const b = base.entities[nm];
        const same = ['definition', 'description', 'schema', 'essentialAttributes', 'accidentalAttributes']
          .every((k) => deepEqual(e[k], b[k]));
        add(same ? 'entity.shadows_base_same' : 'entity.shadows_base_divergent', f);
      }
    }

    // ---- relations
    const instOf = new Map(); // instance -> classes
    const sub = new Map(); // child -> parents
    const part = new Map();
    const haspart = new Map();
    const disjoint = [];
    const declaredDisjoint = [];
    const sameid = [];
    for (const r of w.relations) {
      const f = r.__file;
      const sch = r.schema;
      const d = asList(r.domain);
      const g = asList(r.range);
      if (r.kind !== 'relation') {
        add('relation.kind_not_relation', `${f}: kind=${pyRepr(r.kind)}`);
      }
      if (!sch) {
        continue;
      }
      const rtype = typeof sch === 'string' && sch.endsWith('_schema') ? sch.slice(0, -7) : sch;
      if (rtype !== r.__dir) {
        add('relation.dir_ne_schema', `${f}: schema=${pyStr(sch)}`);
      }
      // an item of a --file collection owns no file of its own, so the
      // filename layout check does not apply to it
      if (r.name !== r.__stem && !r.__from_file) {
        add('relation.name_ne_filename', `${f}: name=${pyRepr(r.name)}`);
      }
      const expect = `${d.map(String).join(', ')} ${rtype} ${g.map(String).join(', ')}`;
      if (r.name && r.name !== expect) {
        add('relation.name_ne_constructed', `${f}: expected ${pyRepr(expect)}`);
      }
      if (!Array.isArray(r.domain) || !Array.isArray(r.range)) {
        add('relation.domain_or_range_not_list', f);
      }
      for (const x of [...d, ...g]) {
        if (!Object.hasOwn(universe, x)) {
          add('relation.endpoint_unknown_entity', `${f}: ${pyRepr(x)}`);
        }
      }
      if (Object.hasOwn(r, 'superclass')
          && !listEq(asList(r.superclass).map(String).sort(), g.map(String).sort())
          && rtype === 'subclassOf') {
        add('relation.superclass_ne_range', f);
      }
      const forwardPart = ['partOf', 'compositionallyPartOf', 'structuralPartOf',
        'conceptuallyContainedIn', 'spatiallyLocatedIn'];
      const inversePart = ['hasPart', 'hasCompositionalPart', 'hasConceptualPart',
        'hasSpatialPart', 'hasStructuralPart'];
      if (Object.hasOwn(r, 'whole')) {
        // whole names the whole: the `range` on forward part relations,
        // the `domain` on backward-directional has*Part relations
        const mirror = inversePart.includes(rtype) ? d : g;
        if (!listEq(asList(r.whole).map(String).sort(), mirror.map(String).sort())) {
          add('relation.whole_ne_range', f);
        }
      }
      if (r.is_correct === false) {
        add('relation.is_correct_false', f);
      }
      if (rtype === 'instanceOf') {
        for (const a of d) {
          addAll(instOf, a, g);
        }
      } else if (rtype === 'subclassOf') {
        for (const a of d) {
          addAll(sub, a, g);
        }
      } else if (rtype === 'superclassOf') {
        for (const a of g) {
          addAll(sub, a, d);
        }
      } else if (forwardPart.includes(rtype)) {
        for (const a of d) {
          addAll(part, a, g);
        }
      } else if (inversePart.includes(rtype)) {
        for (const a of d) {
          addAll(haspart, a, g);
        }
      }
      if (rtype === 'disjointWith') {
        for (const a of d) {
          for (const b of g) {
            disjoint.push([a, b, f]);
            declaredDisjoint.push([a, b, f]);
          }
        }
      }
      if (rtype === 'disjointUnionOf') {
        for (let i = 0; i < g.length; i++) {
          for (const b of g.slice(i + 1)) {
            disjoint.push([g[i], b, f]);
          }
        }
        for (const a of g) { // disjointUnionOf member subsumption axiom
          for (const c of d) {
            addAll(sub, a, [c]);
          }
        }
      }
      if (rtype === 'sameIdentityAs') {
        for (const a of d) {
          for (const b of g) {
            sameid.push([a, b, f]);
          }
        }
      }
    }
    w.inst_of = instOf;
    w.sub = sub;
    w.part = part;
    w.haspart = haspart;
    w.disjoint = disjoint;
    w.declaredDisjoint = declaredDisjoint;
    w.sameid = sameid;
  }

  // ---------- semantic checks: the target wiki and the base, each on the graph of its scope ----------
  for (const [wname, w] of Object.entries(wikis)) {
    if (!REPORT_WIKIS.has(wname)) {
      continue;
    }
    CUR_WIKI = wname;
    const b = base;
    const sub = new Map();
    const instOf = new Map();
    // the wiki is evaluated on the class/instance graph of its whole scope (itself
    // plus every wiki its config links), not just base + own: the scope graph carries
    // the `instanceOf` edges that decide the instance-level `domainGuard`/`rangeGuard`
    // checks of the wiki's own relation items
    for (const scopeName of w.scope) {
      const src = wikis[scopeName];
      for (const [k, v] of src.sub) {
        addAll(sub, k, v);
      }
      for (const [k, v] of src.inst_of) {
        addAll(instOf, k, v);
      }
    }
    const disjoint = [...b.disjoint, ...(wname !== BASE ? w.disjoint : [])];
    const declaredDisjoint = [...b.declaredDisjoint, ...(wname !== BASE ? w.declaredDisjoint : [])];

    function ancestors(x, graph = sub) {
      const out = new Set();
      const stack = [...(graph.get(x) || [])];
      while (stack.length > 0) {
        const n = stack.pop();
        if (!out.has(n)) {
          out.add(n);
          stack.push(...(graph.get(n) || []));
        }
      }
      return out;
    }

    const anc = new Map();
    for (const x of new Set([...sub.keys(), ...Object.keys(w.universe)])) {
      anc.set(x, ancestors(x));
    }

    // entity definition method declaration: every entity records, under its own name in
    // the `accidentalAttributes.definitionMethodStack`, the actual method of definition
    // applied to create it; the value must name an existing `entity definition method`
    // (the class or a subclass, looked up in the merged base+wiki graph). Translated
    // entities restate a base entity that already declares its method and are exempt.
    const allowedMethods = new Set(['entity definition method']);
    for (const [x, up] of anc) {
      if (up.has('entity definition method')) {
        allowedMethods.add(x);
      }
    }
    for (const [nm, e] of Object.entries(w.entities)) {
      if (w.translated.has(nm)) {
        continue;
      }
      const stack = wc.accidentalAttributesOf(e).definitionMethodStack || {};
      const node = isPlainMap(stack) ? stack[nm] : undefined;
      if (typeof node === 'string' && node.trim()) {
        if (!allowedMethods.has(node)) {
          add('entity.definitionMethod_unknown',
            `${e.__file}: accidentalAttributes.definitionMethodStack.${nm}=${pyRepr(node)} `
            + 'is not an entity definition method');
        }
      } else {
        add('entity.definitionMethod_missing',
          `${e.__file}: accidentalAttributes.definitionMethodStack.${nm}`);
      }
    }

    // entity parent relation requirement: every entity except the root `entity` must be
    // the domain of an explicit `subclassOf` or `instanceOf` item (or the range of a
    // `superclassOf` item). No parent edge is synthesized, and a derived edge (the
    // `disjointUnionOf` member subsumption folded into `sub`) does not satisfy the rule,
    // so the explicit parents are collected from the scope relation items by type.
    // Translated entities restate a base entity whose parent the origin wiki declares
    // and are exempt.
    const explicitParent = new Set();
    for (const scopeName of w.scope) {
      for (const r of wikis[scopeName].relations) {
        const rtype = r.__dir;
        if (rtype === 'subclassOf' || rtype === 'instanceOf') {
          for (const x of asList(r.domain)) {
            explicitParent.add(String(x));
          }
        } else if (rtype === 'superclassOf') {
          for (const x of asList(r.range)) {
            explicitParent.add(String(x));
          }
        }
      }
    }
    for (const [nm, e] of Object.entries(w.entities)) {
      if (w.translated.has(nm) || nm === wc.DEFAULT_SUPERCLASS) {
        continue;
      }
      if (!explicitParent.has(nm)) {
        add('entity.no_subclassOr_instanceOf', `${e.__file}: ${nm}`);
      }
    }

    // Report only what this wiki itself asserts: every wiki is evaluated on the graph of
    // its scope, and the scope findings must not be counted again for each member wiki.
    const ownInst = new Set(instOf.keys());
    const ownClasses = wname === BASE ? new Set(anc.keys()) : new Set(sub.keys());

    // cycles
    for (const [x, a] of anc) {
      if (a.has(x) && ownClasses.has(x)) {
        add('sem.subclassOf_cycle', `${wname}: ${x}`);
      }
    }

    const instances = new Set(instOf.keys());
    const classesWithInstances = new Set();
    for (const cs of instOf.values()) {
      for (const c of cs) {
        classesWithInstances.add(c);
      }
    }
    for (const x of [...ownInst].filter((v) => classesWithInstances.has(v)).sort()) {
      add('sem.second_order_instantiation', `${wname}: '${x}' is an instance and also has instances`);
    }
    for (const x of [...ownInst].sort()) {
      if (sub.get(x) && sub.get(x).size > 0) {
        add('sem.instance_in_subclassOf_domain',
          `${wname}: instance '${x}' subclassOf ${pyRepr([...sub.get(x)].sort())}`);
      }
    }
    for (const [child, parents] of sub) {
      for (const p of parents) {
        if (instances.has(p) && ownClasses.has(child)) {
          add('sem.instance_in_subclassOf_range', `${wname}: '${child}' subclassOf instance '${p}'`);
        }
      }
    }

    // instanceOf range must be a class that admits direct instances: the range
    // itself must not be marked `meta.admitsDirectInstances: false`
    // (meta/helper classes such as entity, abstract, concrete)
    for (const [inst, classes] of w.inst_of) {
      for (const c of classes) {
        const ent = (Object.hasOwn(base.entities, c) ? base.entities[c] : null)
          || (Object.hasOwn(w.entities, c) ? w.entities[c] : null) || {};
        if (wc.metaOf(ent).admitsDirectInstances === false) {
          add('sem.instanceOf_range_not_instantiable', `${wname}: ${inst} instanceOf ${c}`);
        }
      }
    }

    // disjointness: nothing may sit under both sides
    const seenPairs = new Set();
    for (const [a, bb, f] of disjoint) {
      const key = pairKey(a, bb);
      if (seenPairs.has(key)) {
        continue;
      }
      seenPairs.add(key);
      for (const [x, up] of anc) {
        const full = new Set([...up, x]);
        if (full.has(a) && full.has(bb) && x !== a && x !== bb && ownClasses.has(x)) {
          add('sem.disjointness_violated_by_class',
            `${wname}: '${x}' is under both '${a}' and '${bb}' (${f})`);
        }
      }
      if (((anc.get(bb) || new Set()).has(a) || (anc.get(a) || new Set()).has(bb))
          && f.startsWith(`wikis/${wname}/`)) {
        add('sem.disjoint_classes_in_subclass_relation', `${wname}: '${a}' / '${bb}' (${f})`);
      }
      for (const [inst, classes] of w.inst_of) {
        const full = new Set();
        for (const c of classes) {
          full.add(c);
          for (const y of anc.get(c) || []) {
            full.add(y);
          }
        }
        if (full.has(a) && full.has(bb)) {
          add('sem.disjointness_violated_by_instance',
            `${wname}: instance '${inst}' under '${a}' and '${bb}' (${f})`);
        }
      }
    }

    // partOf / hasPart duality (dual relation consistency axiom)
    const pPairs = pairSet(w.part);
    const hPairs = pairSet(w.haspart, true); // normalised to (part, whole)
    ensureStats(stats, wname).partOf_pairs = pPairs.size;
    stats[wname].hasPart_pairs = hPairs.size;
    stats[wname].partOf_without_hasPart = [...pPairs.keys()].filter((k) => !hPairs.has(k)).length;
    stats[wname].hasPart_without_partOf = [...hPairs.keys()].filter((k) => !pPairs.has(k)).length;
    w.dual_only_part = pairsMissing(pPairs, hPairs);
    w.dual_only_has = pairsMissing(hPairs, pPairs);

    // schema-level domain / range conformance
    const schemas = w.schemas;
    const combined = wname === BASE ? [...base.relations] : [...base.relations, ...w.relations];
    const reps = identityReps(combined);
    const groups = new Map();
    for (const [e, rp] of reps) {
      if (!groups.has(rp)) {
        groups.set(rp, new Set());
      }
      groups.get(rp).add(e);
    }
    for (const r of w.relations) {
      const sch = r.schema;
      if (!Object.hasOwn(schemas, sch)) {
        continue;
      }
      for (const side of ['domain', 'range']) {
        const allowed = asList(resolved(schemas, sch, side));
        if (allowed.length === 0 || allowed.includes('entity')) {
          continue;
        }
        for (const x of asList(r[side])) {
          // sameIdentityAs is an equivalence: a term conforms if an identical term does
          const full = new Set([...(anc.get(x) || []), x]);
          for (const y of groups.get(repOf(reps, x)) || []) {
            full.add(y);
            for (const above of anc.get(y) || []) {
              full.add(above);
            }
          }
          for (const c of instOf.get(x) || []) {
            full.add(c);
            for (const above of anc.get(c) || []) {
              full.add(above);
            }
          }
          if (![...full].some((v) => allowed.includes(v))) {
            add(`sem.endpoint_outside_schema_${side}`,
              `${r.__file}: '${x}' not under ${pyRepr(allowed)}`);
          }
        }
      }
      for (const [side, gk] of [['domain', 'domainGuard'], ['range', 'rangeGuard']]) {
        const guard = resolved(schemas, sch, gk) || 'both';
        for (const x of asList(r[side])) {
          const isInst = instances.has(x);
          if (guard === 'class' && isInst) {
            add('sem.guard_class_violated', `${r.__file}: ${side} '${x}' is an instance`);
          }
          if (guard === 'instance' && !isInst) {
            add('sem.guard_instance_violated', `${r.__file}: ${side} '${x}' is not an instance`);
          }
        }
      }
      // whole/part abstraction-level guard: in a part-whole relation an instance
      // whole may have only instance parts. The whole is the `range` on the
      // `partOf_schema` family and the `domain` on the `hasPart_schema` family;
      // the guard binds every schema extending either root.
      const chainNames = new Set(schemaChain(schemas, sch).map((s) => s.name));
      let wholes = null;
      let parts = null;
      if (chainNames.has('partOf_schema')) {
        wholes = asList(r.range);
        parts = asList(r.domain);
      } else if (chainNames.has('hasPart_schema')) {
        wholes = asList(r.domain);
        parts = asList(r.range);
      }
      if (wholes !== null) {
        for (const wi of wholes) {
          if (!instances.has(wi)) {
            continue;
          }
          for (const pt of parts) {
            if (!instances.has(pt)) {
              add('sem.guard_whole_part_level_violated',
                `${r.__file}: instance whole '${wi}' has class part '${pt}'`);
            }
          }
        }
      }
    }

    // ---------- truth status / truth ground / partition checks ----------
    function classClosure(x) {
      const full = new Set([x]);
      for (const y of anc.get(x) || []) full.add(y);
      for (const y of groups.get(repOf(reps, x)) || []) {
        full.add(y);
        for (const above of anc.get(y) || []) full.add(above);
      }
      for (const c of instOf.get(x) || []) {
        full.add(c);
        for (const above of anc.get(c) || []) full.add(above);
      }
      return full;
    }

    function requireTruthStatus(x) {
      for (const c of classClosure(x)) {
        const e = Object.hasOwn(w.universe, c) ? w.universe[c] : null;
        if (isPlainMap(e) && isPlainMap(e.meta) && e.meta.requiresTruthStatus === true) {
          return true;
        }
      }
      return false;
    }

    const relationIsExhaustive = (r) => r.isDisjointUnionExhaustive === true
      || resolved(schemas, r.schema, 'isDisjointUnionExhaustive') === true;
    const partitions = combined.filter((r) => r.schema === 'disjointUnionOf_schema');
    const truthPartition = partitions.find((r) => asList(r.domain).includes('truth status'));
    const groundPartition = partitions.find((r) => asList(r.domain).includes('ground'));

    function checkPartition(r, label, codePrefix) {
      const members = asList(r.range);
      if (!relationIsExhaustive(r)) {
        add(`sem.${codePrefix}_partition_not_exhaustive`, `${r.__file}: ${label}`);
      }
      for (const [child, parents] of sub) {
        if (child === label || !parents.has(label)) continue;
        if (!members.includes(child)) {
          add(`sem.${codePrefix}_third`, `${r.__file}: subclass '${child}' outside ${pyRepr(members)}`);
        }
      }
      for (const [inst] of instOf) {
        const full = classClosure(inst);
        if (!full.has(label)) continue;
        if (!members.some((m) => full.has(m))) {
          add(`sem.${codePrefix}_third`, `${r.__file}: instance '${inst}' outside ${pyRepr(members)}`);
        }
      }
      // Every member pair must be declared disjoint by an explicit
      // `disjointWith` relation item, not only by the partition itself.
      if (members.length < 2) {
        add(`sem.${codePrefix}_partition_not_disjoint`, `${r.__file}: ${pyRepr(members)}`);
      } else {
        for (let i = 0; i < members.length; i++) {
          for (let j = i + 1; j < members.length; j++) {
            if (!declaredDisjoint.some(([a, b]) => pairKey(a, b) === pairKey(members[i], members[j]))) {
              add(`sem.${codePrefix}_partition_not_disjoint`,
                `${r.__file}: ${pyRepr(members)} (missing disjoint: ${members[i]}, ${members[j]})`);
            }
          }
        }
      }
    }

    if (!truthPartition) {
      add('sem.truth_status_partition_missing', `${wname}: truth status disjointUnionOf partition`);
    } else {
      checkPartition(truthPartition, 'truth status', 'truth_status');
    }
    if (!groundPartition) {
      add('sem.ground_partition_missing', `${wname}: ground disjointUnionOf partition`);
    } else {
      checkPartition(groundPartition, 'ground', 'ground');
    }

    // exhaustive partitions other than truth status / ground
    for (const r of partitions) {
      const domain = asList(r.domain);
      if (domain.includes('truth status') || domain.includes('ground')) continue;
      if (!relationIsExhaustive(r)) continue;
      const members = asList(r.range);
      for (const [child, parents] of sub) {
        if (!domain.some((d) => parents.has(d))) continue;
        if (!members.includes(child)) {
          add('sem.disjointUnionOf_uncovered_subclass',
            `${r.__file}: '${child}' outside ${pyRepr(members)}`);
        }
      }
      for (const [inst] of instOf) {
        const full = classClosure(inst);
        if (!domain.some((d) => full.has(d))) continue;
        if (!members.some((m) => full.has(m))) {
          add('sem.disjointUnionOf_uncovered_instance',
            `${r.__file}: '${inst}' outside ${pyRepr(members)}`);
        }
      }
    }

    // disjointWith self and identity-group closure
    const disjointWithRelations = combined.filter((r) => r.schema === 'disjointWith_schema');
    for (const r of disjointWithRelations) {
      for (const a of asList(r.domain)) {
        for (const b of asList(r.range)) {
          if (a === b) add('sem.disjointWith_self', `${r.__file}: '${a}'`);
        }
      }
    }
    const identityDisjointSeen = new Set();
    for (const [a, b, f] of disjoint) {
      for (const [x, y] of [[a, b], [b, a]]) {
        for (const s of groups.get(repOf(reps, x)) || []) {
          if (s === x) continue;
          if (classClosure(s).has(y)) {
            const msg = `${f}: synonym '${s}' of '${x}' is under '${y}'`;
            if (!identityDisjointSeen.has(msg)) {
              identityDisjointSeen.add(msg);
              add('sem.disjointWith_identity_group', msg);
            }
          }
        }
      }
    }

    // hasTruth cardinality and partition membership
    const hasTruth = new Map();
    for (const r of combined) {
      if (r.schema !== 'hasTruth_schema') continue;
      for (const d of asList(r.domain)) {
        if (!hasTruth.has(d)) hasTruth.set(d, []);
        for (const g of asList(r.range)) hasTruth.get(d).push(g);
      }
    }
    const truthStatusByDomain = new Map();
    for (const [d, raw] of hasTruth) {
      const values = [...new Set(raw)];
      if (values.length !== 1) {
        add('sem.truth_status_multiple', `${wname}: '${d}' has ${values.length} truth statuses ${pyRepr(values)}`);
      }
      let anyTruth = false;
      let anyFalsity = false;
      for (const v of values) {
        const full = classClosure(v);
        const isTruth = full.has('truth');
        const isFalsity = full.has('falsity');
        anyTruth = anyTruth || isTruth;
        anyFalsity = anyFalsity || isFalsity;
        if (!isTruth && !isFalsity) {
          add('sem.truth_status_outside_partition', `${wname}: '${d}' has status '${v}'`);
        } else if (isTruth && isFalsity) {
          add('sem.truth_status_both', `${wname}: '${d}' has status '${v}'`);
        }
      }
      if (anyTruth && anyFalsity && values.length > 1) {
        add('sem.truth_status_both', `${wname}: '${d}' has both truth and falsity`);
      }
      if (values.length === 1) {
        const full = classClosure(values[0]);
        if (full.has('truth') && !full.has('falsity')) truthStatusByDomain.set(d, 'truth');
        if (full.has('falsity') && !full.has('truth')) truthStatusByDomain.set(d, 'falsity');
      }
    }
    for (const inst of instances) {
      if (!requireTruthStatus(inst)) continue;
      const values = hasTruth.get(inst) || [];
      if (values.length === 0) {
        add('sem.truth_status_missing', `${wname}: flagged judgment '${inst}' has no truth status`);
      }
    }

    // hasTruthGround / hasEpistemicSupport
    const truthGrounds = new Map();
    for (const r of combined) {
      if (r.schema !== 'hasTruthGround_schema') continue;
      for (const d of asList(r.domain)) {
        if (!truthGrounds.has(d)) truthGrounds.set(d, []);
        for (const g of asList(r.range)) truthGrounds.get(d).push(g);
      }
    }
    for (const [d, raw] of truthGrounds) {
      const domainStatuses = new Set(hasTruth.get(d) || []);
      for (const g of new Set(raw)) {
        if (!classClosure(g).has('truth ground')) {
          add('sem.truth_ground_outside_taxonomy', `${wname}: '${d}' has ground '${g}'`);
        }
        if (domainStatuses.size <= 1 && truthStatusByDomain.get(d) !== 'truth') {
          add('sem.truth_ground_without_truth', `${wname}: '${d}' has ground '${g}' without truth status`);
        }
      }
    }
    for (const [d, status] of truthStatusByDomain) {
      if (status === 'truth' && !(truthGrounds.get(d) || []).length) {
        add('sem.truth_ground_missing', `${wname}: true proposition '${d}' has no truth ground`);
      }
      if (status === 'falsity' && (truthGrounds.get(d) || []).length) {
        add('sem.truth_ground_on_false', `${wname}: false proposition '${d}' has truth ground`);
      }
    }
    for (const r of combined) {
      if (r.schema !== 'hasEpistemicSupport_schema') continue;
      for (const d of asList(r.domain)) {
        for (const g of asList(r.range)) {
          if (!classClosure(g).has('epistemic support')) {
            add('sem.epistemic_support_outside_taxonomy', `${wname}: '${d}' has support '${g}'`);
          }
        }
      }
    }

    // sameIdentityAs synonym/origin convention: the domain (synonym) and the range (origin)
    // must share definition, description and every relation except subclassOf
    if (w.sameid.length > 0) {
      const symTypes = new Set(Object.keys(schemas)
        .filter((n) => resolved(schemas, n, 'isSymmetric') === true)
        .map((n) => (n.endsWith('_schema') ? n.slice(0, -7) : n)));
      for (const [a, bb, f] of w.sameid) {
        if (!f.startsWith(`wikis/${wname}/`)) {
          continue;
        }
        const ea = Object.hasOwn(w.universe, a) ? w.universe[a] : null;
        const eb = Object.hasOwn(w.universe, bb) ? w.universe[bb] : null;
        if (!isPlainMap(ea) || !isPlainMap(eb)) {
          continue;
        }
        if (!deepEqual(ea.definition, eb.definition)) {
          add('sem.sameIdentityAs_definition_divergent', `${wname}: ${a} / ${bb} (${f})`);
        }
        if (!deepEqual(ea.description, eb.description)) {
          add('sem.sameIdentityAs_description_divergent', `${wname}: ${a} / ${bb} (${f})`);
        }
        if (!deepEqual(ea.essentialAttributes, eb.essentialAttributes)) {
          add('sem.sameIdentityAs_essentials_divergent', `${wname}: ${a} / ${bb} (${f})`);
        }
        const na = relNeighborhood(combined, a, reps, symTypes);
        const nb = relNeighborhood(combined, bb, reps, symTypes);
        if (!setsEqual(na, nb)) {
          const onlyA = new Set([...na].filter((x) => !nb.has(x)));
          const onlyB = new Set([...nb].filter((x) => !na.has(x)));
          add('sem.sameIdentityAs_relations_divergent',
            `${wname}: ${a} / ${bb} (${f}): only in ${a}: ${formatSigList(onlyA)}; `
            + `only in ${bb}: ${formatSigList(onlyB)}`);
        }
      }
    }

    // identification commitment: `isIdentifiedByEssentialAttributes: true` set on a class
    // is inherited by every subclass and by every instance of the class or of any subclass.
    // The effective flag value is calculated by the shared lib expansion — the same code
    // `entity_ctl expand` uses — over the merged class+instance edges; the lookup is
    // base-first: a base entity re-declared as a translated item must not mask the base
    // commitment.
    const edges = {};
    for (const src of [sub, instOf]) {
      for (const [k, v] of src) {
        const list = edges[k] || (edges[k] = new Set());
        for (const x of v) {
          list.add(x);
        }
      }
    }

    function flagLookup(nm2) {
      return (Object.hasOwn(base.entities, nm2) ? base.entities[nm2] : null)
        || (Object.hasOwn(w.entities, nm2) ? w.entities[nm2] : null);
    }

    const flagged = new Set();
    for (const nm2 of new Set([...Object.keys(base.entities), ...Object.keys(w.entities)])) {
      if (wc.identificationFlagInEffect(nm2, edges, flagLookup) === true) {
        flagged.add(nm2);
      }
    }

    function committedAbove(nm2) {
      const hit = new Set([...(anc.get(nm2) || [])].filter((v) => flagged.has(v))); // class channel
      for (const c of instOf.get(nm2) || []) { // instance channel
        if (flagged.has(c)) {
          hit.add(c);
        }
        for (const v of anc.get(c) || []) {
          if (flagged.has(v)) {
            hit.add(v);
          }
        }
      }
      return hit;
    }

    // entity identification by essential attributes: every entity whose commitment is in
    // effect — the flag set explicitly, or inherited through the subclass/instance channel
    // — is uniquely identified by the values of its essential attributes within its class.
    // A `sameIdentityAs` synonym and its origin are one entity, so the identity group counts
    // once (collapsed through `reps`) and is never a duplicate of itself. The flag itself is
    // an essential attribute but is normalised away: it is effective on every compared entity.
    const committed = new Map();
    for (const [nm, e] of Object.entries(w.entities)) {
      if (w.translated.has(nm) || !flagged.has(nm)) {
        continue;
      }
      if (!committed.has(e.schema)) {
        committed.set(e.schema, new Map());
      }
      const byRep = committed.get(e.schema);
      const rep = repOf(reps, nm);
      if (!byRep.has(rep)) {
        byRep.set(rep, [nm, e]);
      }
    }
    for (const sch of [...committed.keys()].sort(compareValues)) {
      const byRep = committed.get(sch);
      for (const r1 of [...byRep.keys()].sort(compareValues)) {
        const e1 = byRep.get(r1)[1];
        const peers = [...byRep.keys()]
          .filter((r2) => r2 !== r1
            && deepEqual(wc.identificationComparisonValues(byRep.get(r2)[1]),
              wc.identificationComparisonValues(e1)))
          .map((r2) => `${byRep.get(r2)[0]} (${byRep.get(r2)[1].__file})`)
          .sort();
        if (peers.length > 0) {
          const inherited = wc.essentialAttributesOf(e1)[wc.IDENTIFICATION_FLAG] === true
            ? ''
            : ' (commitment inherited)';
          add('entity.essential_values_not_unique',
            `${e1.__file}: same essential values as ${peers.join(', ')}${inherited}`);
        }
      }
    }

    // class-level uniqueness of the essential attribute values: for every class, its direct
    // subclass-entities and direct instance-entities whose commitment is in effect are
    // uniquely identified by their essential attribute values — no two members of one class
    // may share the same combination of essential attribute values, whatever item schemas
    // declare them (a collision the schema-level check above cannot see when the members
    // use different schemas, or when a derived wiki's member collides with a base member).
    // The members are resolved in the wiki's whole scope universe, but a collision is
    // reported only by a wiki that owns a colliding member or the class itself: the base
    // wiki reports the pairs of its own graph, and a derived wiki never re-reports a
    // base-internal pair. The same declared-value comparison applies: the flag is
    // normalised away, a `sameIdentityAs` identity group counts once (collapsed through
    // `reps`) and a translated entity is excluded. No default `subclassOf entity`
    // edge is materialised (the same explicit graph every other check of the loop uses),
    // so a class's members are its explicitly asserted direct subclasses and instances.
    const directChildren = new Map(); // class -> direct subclass entities
    for (const [child, parents] of sub) {
      for (const p of parents) {
        if (!directChildren.has(p)) {
          directChildren.set(p, new Set());
        }
        directChildren.get(p).add(child);
      }
    }
    const directInstances = new Map(); // class -> direct instance entities
    for (const [inst, classes] of instOf) {
      for (const c of classes) {
        if (!directInstances.has(c)) {
          directInstances.set(c, new Set());
        }
        directInstances.get(c).add(inst);
      }
    }
    // the members are resolved in the whole universe, so the commitment is calculated over
    // the universe names too (the shared lib expansion, own-first lookup — unlike the
    // base-first `flagged` above, whose name coverage is base+own only)
    const universeFlagged = new Set();
    for (const nm2 of Object.keys(w.universe)) {
      if (wc.identificationFlagInEffect(nm2, edges, (nm3) => w.universe[nm3]) === true) {
        universeFlagged.add(nm2);
      }
    }

    function ownEntity(nm2) {
      return Object.hasOwn(w.entities, nm2) && !w.translated.has(nm2);
    }

    for (const c of [...new Set([...directChildren.keys(), ...directInstances.keys()])].sort(compareValues)) {
      const byRep = new Map();
      const ownMembers = new Map();
      const members = new Set([...(directChildren.get(c) || []), ...(directInstances.get(c) || [])]);
      for (const nm of [...members].sort(compareValues)) {
        if (w.translated.has(nm) || !universeFlagged.has(nm)) {
          continue;
        }
        const e = Object.hasOwn(w.universe, nm) ? w.universe[nm] : null;
        if (!isPlainMap(e)) {
          continue;
        }
        const rep = repOf(reps, nm);
        if (!byRep.has(rep)) {
          byRep.set(rep, [nm, e]);
        }
        if (ownEntity(nm)) {
          if (!ownMembers.has(rep)) {
            ownMembers.set(rep, []);
          }
          ownMembers.get(rep).push(nm);
        }
      }
      if (byRep.size < 2) {
        continue;
      }
      for (const r1 of [...byRep.keys()].sort(compareValues)) {
        const [n1, e1] = byRep.get(r1);
        const peerReps = [...byRep.keys()]
          .filter((r2) => r2 !== r1
            && deepEqual(wc.identificationComparisonValues(byRep.get(r2)[1]),
              wc.identificationComparisonValues(e1)))
          .sort(compareValues);
        if (peerReps.length === 0) {
          continue;
        }
        const peers = peerReps
          .map((r2) => `${byRep.get(r2)[0]} (${byRep.get(r2)[1].__file})`)
          .join(', ');
        // the wiki owns a colliding member: one finding per own member of the group
        for (const nm of ownMembers.get(r1) || []) {
          const e = w.entities[nm];
          const inherited = wc.essentialAttributesOf(e)[wc.IDENTIFICATION_FLAG] === true
            ? ''
            : ' (commitment inherited)';
          add('entity.essential_values_not_unique_in_class',
            `${e.__file}: same essential values as ${peers} under class '${c}'${inherited}`);
        }
        // the wiki owns the class while no member of the colliding pair is its own:
        // one finding per pair, attributed to the class entity's file
        if (ownEntity(c) && !(ownMembers.get(r1) || []).length
            && !peerReps.some((r2) => (ownMembers.get(r2) || []).length)) {
          for (const r2 of peerReps) {
            if (byRep.get(r2)[0] > n1) {
              add('entity.essential_values_not_unique_in_class',
                `${w.entities[c].__file}: members '${n1}' and `
                + `'${byRep.get(r2)[0]}' share the same essential values`);
            }
          }
        }
      }
    }

    // an explicit `false` under a committed class overwrites an inherited defined value
    for (const [nm2, e2] of Object.entries(w.entities)) {
      if (w.translated.has(nm2)) {
        continue;
      }
      if (wc.essentialAttributesOf(e2)[wc.IDENTIFICATION_FLAG] !== false) {
        continue;
      }
      // the commitment is shared identity-wide: a synonym is checked together with its origin
      const group = [nm2, ...[...reps.entries()]
        .filter(([m, r2]) => r2 === repOf(reps, nm2) && m !== nm2)
        .map(([m]) => m)];
      const hit = new Set();
      for (const m of group) {
        for (const v of committedAbove(m)) {
          hit.add(v);
        }
      }
      if (hit.size > 0) {
        add('sem.identification_optout_violated',
          `${e2.__file}: '${nm2}' sets isIdentifiedByEssentialAttributes: false `
          + `under committed class(es) ${pyRepr([...hit].sort())}`);
      }
    }

    // orphans: entity with no relation at all
    const touched = new Set();
    for (const r of w.relations) {
      for (const x of asList(r.domain)) {
        touched.add(String(x));
      }
      for (const x of asList(r.range)) {
        touched.add(String(x));
      }
    }
    const orphanSource = w.relations.length > 0 ? Object.keys(w.entities) : [];
    for (const nm of orphanSource) {
      if (!touched.has(nm) && nm !== 'entity' && !w.translated.has(nm)) {
        add('sem.entity_without_any_relation', `${wname}: ${nm}`);
      }
    }

    // redundant explicit subclassOf (derivable by transitivity) — practice consistency
    const direct = new Set();
    const directPairs = [];
    for (const [c, ps] of w.sub) {
      for (const p of ps) {
        const key = `${String(c)}\u0000${String(p)}`;
        if (!direct.has(key)) {
          direct.add(key);
          directPairs.push([c, p]);
        }
      }
    }
    let redundant = 0;
    for (const [c, p] of directPairs) {
      const others = new Set([...w.sub.get(c)].filter((o) => o !== p));
      if ([...others].some((o) => p === o || (anc.get(o) || new Set()).has(p))) {
        redundant += 1;
      }
    }
    const relationTypes = {};
    for (const r of w.relations) {
      const k = r.__dir;
      relationTypes[k] = (relationTypes[k] || 0) + 1;
    }
    Object.assign(ensureStats(stats, wname), {
      entities: Object.keys(w.entities).length,
      relations: w.relations.length,
      subclass_edges: direct.size,
      subclass_edges_redundant: redundant,
      relation_types: relationTypes,
      is_correct_present: w.relations.filter((r) => Object.hasOwn(r, 'is_correct')).length,
      instances: w.inst_of.size,
    });
  }

  const out = {
    // the stats and the dual pairs of the calculation's two wikis: the target and the base
    stats,
    counts: {},
    // the stored report keeps the first 40 lines per code; run with --full for complete lists
    findings: {},
    dual: {},
  };
  for (const code of Object.keys(findings).sort()) {
    const list = findings[code].slice().sort();
    out.counts[code] = list.length;
    out.findings[code] = list.length > 40 && !FULL
      ? [...list.slice(0, 40), `... and ${list.length - 40} more`]
      : list;
  }
  for (const [n, w] of Object.entries(wikis)) {
    if (REPORT_WIKIS.has(n)) {
      out.dual[n] = { only_partOf: w.dual_only_part || [], only_hasPart: w.dual_only_has || [] };
    }
  }
  writeFileSync(`${SCRIPT_DIR}/probe_corpus.report.json`, JSON.stringify(out, null, 1), 'utf8');
  process.stdout.write(JSON.stringify(out.stats, null, 1) + '\n');
  process.stdout.write('---- finding counts\n');
  for (const [k, v] of Object.entries(out.counts)) {
    process.stdout.write(`${String(v).padStart(5)}  ${k}\n`);
  }
  return 0;
}

function ensureStats(stats, wname) {
  if (!Object.hasOwn(stats, wname)) {
    stats[wname] = {};
  }
  return stats[wname];
}

function addAll(map, key, values) {
  if (!map.has(key)) {
    map.set(key, new Set());
  }
  for (const v of values) {
    map.get(key).add(v);
  }
}

function listEq(a, b) {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

function setsEqual(a, b) {
  return a.size === b.size && [...a].every((v) => b.has(v));
}

function pairKey(a, b) {
  const sa = String(a);
  const sb = String(b);
  return JSON.stringify(sa <= sb ? [sa, sb] : [sb, sa]);
}

function pairSet(graph, flip = false) {
  const out = new Map();
  for (const [a, xs] of graph) {
    for (const x of xs) {
      const pair = flip ? [x, a] : [a, x];
      out.set(pairKey(pair[0], pair[1]), pair);
    }
  }
  return out;
}

function pairsMissing(from, other) {
  return [...from.keys()]
    .filter((k) => !other.has(k))
    .map((k) => from.get(k))
    .sort((p, q) => listCompare(p.map(String), q.map(String)));
}

function listCompare(a, b) {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    if (a[i] < b[i]) {
      return -1;
    }
    if (a[i] > b[i]) {
      return 1;
    }
  }
  return a.length - b.length;
}

function compareValues(a, b) {
  const sa = a === undefined ? 'None' : String(a);
  const sb = b === undefined ? 'None' : String(b);
  if (sa < sb) {
    return -1;
  }
  if (sa > sb) {
    return 1;
  }
  return 0;
}

if (process.argv[1] && resolvePath(process.argv[1]) === SCRIPT) {
  runCli(main);
}
