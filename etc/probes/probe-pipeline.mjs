#!/usr/bin/env node
// Second probe: the self_consistency pipeline (examples -> discussions -> concerns/hypotheses/problems),
// example files, and generated tables. The wiki carrying the pipeline is named explicitly
// with the required `--wiki` argument (currently `meta_ontology_self_consistency`); the
// base `meta_ontology` tables it checks against stay implicit.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve as resolvePath } from 'node:path';
import { fileURLToPath } from 'node:url';

import { runCli } from '../cli-common.mjs';
import { isPlainMap } from '../../lib/wiki-corpus-core.mjs';
import { parseYaml } from '../../lib/yaml-io.mjs';
import { parseProbeArgs, pyRepr, pyStr } from './spec-common.mjs';

const SCRIPT = fileURLToPath(import.meta.url);
const SCRIPT_DIR = dirname(SCRIPT);
let ROOT = resolvePath(SCRIPT_DIR, '..', '..');

function readChildNames(dir) {
  try {
    return readdirSync(dir);
  } catch {
    return [];
  }
}

function isDir(p) {
  return Boolean(statSync(p, { throwIfNoEntry: false })?.isDirectory());
}

function exists(p) {
  return existsSync(p);
}

function y(p) {
  return parseYaml(readFileSync(p, 'utf8'));
}

function baseStem(p) {
  const name = p.slice(p.lastIndexOf('/') + 1);
  return name.endsWith('.yaml') ? name.slice(0, -'.yaml'.length) : name;
}

function lst(v) {
  if (v === null || v === undefined) {
    return [];
  }
  return Array.isArray(v) ? v : [v];
}

/** QIDs recorded by an entity: `wikidataItemID` (an instance) plus every
 * `wikidataItemIDStack.*.ID` (a class's QID keyed by the class name). */
function qidsOf(ea) {
  const qids = [];
  if (isPlainMap(ea)) {
    if (ea.wikidataItemID) {
      qids.push(ea.wikidataItemID);
    }
    const stack = ea.wikidataItemIDStack;
    if (isPlainMap(stack)) {
      for (const entry of Object.values(stack)) {
        if (isPlainMap(entry) && entry.ID) {
          qids.push(entry.ID);
        }
      }
    }
  }
  return qids;
}

/** The Python `json.dumps` compact form (separators `, ` and `: `). */
function jsonCompact(value) {
  if (value === null || value === undefined) {
    return 'null';
  }
  if (value === true) {
    return 'true';
  }
  if (value === false) {
    return 'false';
  }
  if (typeof value === 'number') {
    return String(value);
  }
  if (typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return '[' + value.map((v) => jsonCompact(v)).join(', ') + ']';
  }
  if (isPlainMap(value)) {
    return '{' + Object.entries(value)
      .map(([k, v]) => `${JSON.stringify(k)}: ${jsonCompact(v)}`)
      .join(', ') + '}';
  }
  return 'null';
}

function valueCompare(a, b) {
  if (a < b) {
    return -1;
  }
  if (a > b) {
    return 1;
  }
  return 0;
}

function pairCompare(p, q) {
  const first = valueCompare(p[0], q[0]);
  return first !== 0 ? first : valueCompare(p[1], q[1]);
}

const SPEC = {
  flags: [{ name: 'wiki', arg: 'value', required: true }],
};

function main(argv) {
  const parsed = parseProbeArgs(argv, 'probe-pipeline.mjs', SPEC);
  if (parsed.help) {
    return 0;
  }
  if (parsed.values.root !== null) {
    ROOT = resolvePath(parsed.values.root);
  }
  const wikiName = parsed.values.wiki;
  const SC = `${ROOT}/wikis/${wikiName}`;
  const MO = `${ROOT}/wikis/meta_ontology`;
  // the pipeline structure the probe reads; a wiki without it is not a pipeline wiki
  const missing = [SC, `${SC}/entities`, `${SC}/relations`, `${SC}/examples`,
    `${SC}/generated/example_discussion`]
    .filter((p) => !isDir(p))
    .map((p) => p.slice(ROOT.length + 1));
  if (missing.length > 0) {
    process.stderr.write(`error: --wiki '${wikiName}' does not carry the pipeline structure `
      + `(missing: ${missing.join(', ')})\n`);
    return 1;
  }
  const out = {};

  // ---- instances and their classes
  const inst = new Map();
  const rels = new Map();
  for (const name of readChildNames(`${SC}/relations`)) {
    const d = `${SC}/relations/${name}`;
    if (isDir(d)) {
      for (const fname of readChildNames(d).filter((n) => n.endsWith('.yaml'))) {
        const f = `${d}/${fname}`;
        const r = y(f);
        if (!rels.has(name)) {
          rels.set(name, []);
        }
        rels.get(name).push(r);
        if (name === 'instanceOf') {
          for (const a of lst(r.domain)) {
            if (!inst.has(a)) {
              inst.set(a, new Set());
            }
            for (const c of lst(r.range)) {
              inst.get(a).add(c);
            }
          }
        }
      }
    }
  }

  const ents = {};
  for (const fname of readChildNames(`${SC}/entities`).filter((n) => n.endsWith('.yaml'))) {
    const e = y(`${SC}/entities/${fname}`);
    ents[e.name !== undefined ? e.name : baseStem(fname)] = e;
  }

  // class ancestry: subclassOf edges of the pipeline wiki and the base wiki; an instance
  // typed with a subclass counts as an instance of every superclass (most-specific typing)
  const parents = new Map();
  for (const dir of [`${SC}/relations`, `${MO}/relations`]) {
    const sub = `${dir}/subclassOf`;
    if (!isDir(sub)) {
      continue;
    }
    for (const fname of readChildNames(sub).filter((n) => n.endsWith('.yaml'))) {
      const r = y(`${sub}/${fname}`);
      for (const a of lst(r.domain)) {
        if (!parents.has(a)) {
          parents.set(a, new Set());
        }
        for (const p of lst(r.range)) {
          parents.get(a).add(p);
        }
      }
    }
  }
  const withAncestors = (classes) => {
    const out = new Set();
    const stack = [...classes];
    while (stack.length > 0) {
      const c = stack.pop();
      if (out.has(c)) {
        continue;
      }
      out.add(c);
      for (const p of parents.get(c) || []) {
        stack.push(p);
      }
    }
    return out;
  };

  // entity files visible through the base wiki (`wikis/meta_ontology`); a derived wiki
  // may reference the base wiki's perspective entity without keeping a local copy,
  // so such names are not dangling
  const baseEntities = new Set();
  for (const fname of readChildNames(`${MO}/entities`).filter((n) => n.endsWith('.yaml'))) {
    const p = `${MO}/entities/${fname}`;
    const data = y(p);
    baseEntities.add(data.name !== undefined ? data.name : baseStem(p));
  }

  const instancesByClass = {};
  for (const cs of inst.values()) {
    for (const c of cs) {
      instancesByClass[pyStr(c)] = (instancesByClass[pyStr(c)] || 0) + 1;
    }
  }
  out.instances_by_class = instancesByClass;
  const schemasUsed = {};
  for (const e of Object.values(ents)) {
    const k = pyStr(e.schema);
    schemasUsed[k] = (schemasUsed[k] || 0) + 1;
  }
  out.schemas_used_by_entities = schemasUsed;
  out.entities_without_instanceOf = [...Object.keys(ents)].filter((n) => !inst.has(n)).sort();
  out.instanceOf_domain_without_entity_file = [...inst.keys()]
    .filter((n) => !Object.hasOwn(ents, n) && !baseEntities.has(n)).sort();

  const concerns = new Set([...inst.entries()].filter(([, cs]) => withAncestors(cs).has('concern')).map(([n]) => n));
  const hyps = new Set([...inst.entries()].filter(([, cs]) => withAncestors(cs).has('hypothesis')).map(([n]) => n));
  const probs = new Set([...inst.entries()].filter(([, cs]) => withAncestors(cs).has('problem')).map(([n]) => n));

  const hasH = new Map();
  for (const r of rels.get('concernHasHypothesis') || []) {
    for (const a of lst(r.domain)) {
      if (!hasH.has(a)) {
        hasH.set(a, new Set());
      }
      for (const h of lst(r.range)) {
        hasH.get(a).add(h);
      }
    }
  }
  const linkedH = new Set();
  for (const hs of hasH.values()) {
    for (const h of hs) {
      linkedH.add(h);
    }
  }
  out.concerns_total = concerns.size;
  out['concerns_without_hypothesis (violates REQUIREMENT GUARD of concernHasHypothesis_schema)'] =
    [...concerns].filter((c) => !hasH.has(c)).sort();
  out.hypotheses_total = hyps.size;
  out.hypotheses_not_linked_from_any_concern = [...hyps].filter((h) => !linkedH.has(h)).sort();
  out.concernHasHypothesis_range_not_a_hypothesis_instance = [...linkedH].filter((h) => !hyps.has(h)).sort();
  out.concernHasHypothesis_domain_not_a_concern_instance =
    [...hasH.keys()].filter((c) => !concerns.has(c)).sort();

  const esc = new Map();
  const nesc = new Map();
  for (const r of rels.get('escalates') || []) {
    for (const a of lst(r.domain)) {
      for (const b of lst(r.range)) {
        esc.set(JSON.stringify([a, b]), [a, b]);
      }
    }
  }
  for (const r of rels.get('notEscalates') || []) {
    for (const a of lst(r.domain)) {
      for (const b of lst(r.range)) {
        nesc.set(JSON.stringify([a, b]), [a, b]);
      }
    }
  }
  out.escalates = esc.size;
  out.notEscalates = nesc.size;
  out.both_escalates_and_notEscalates = [...esc.keys()].filter((k) => nesc.has(k))
    .map((k) => esc.get(k)).sort(pairCompare);
  const linkedP = new Set();
  for (const k of [...esc.keys(), ...nesc.keys()]) {
    linkedP.add(JSON.parse(k)[1]);
  }
  out.problems_total = probs.size;
  out.problems_without_any_escalation_relation = probs.size
    - [...probs].filter((p) => linkedP.has(p)).length;

  // ---- discussion front matter
  const fmPairs = [];
  const broken = [];
  const fmFlag = new Map();
  const discDir = `${SC}/generated/example_discussion`;
  const discFiles = readChildNames(discDir).filter((n) => n.endsWith('.md')).sort();
  for (const name of discFiles) {
    const t = readFileSync(`${discDir}/${name}`, 'utf8');
    const m = /^---\n([\s\S]*?)\n---\n/.exec(t);
    if (!m) {
      broken.push(`${name}: no front matter`);
      continue;
    }
    let fm;
    try {
      fm = parseYaml(m[1]) || {};
    } catch (e) {
      broken.push(`${name}: front matter does not parse: ${String(e.message).slice(0, 120)}`);
      continue;
    }
    for (const c of fm.concerns || []) {
      for (const cp of lst(c.concern)) {
        if (!exists(resolvePath(ROOT, cp))) {
          broken.push(`${name}: concern file missing: ${cp}`);
        }
        const cn = baseStem(cp);
        for (const bp of c.byProblems || []) {
          for (const pp of lst(bp.problem)) {
            if (!exists(resolvePath(ROOT, pp))) {
              broken.push(`${name}: problem file missing: ${pp}`);
            }
            const pn = baseStem(pp);
            fmPairs.push([cn, pn, name]);
            if (Object.hasOwn(bp, 'isEscalated')) {
              fmFlag.set(JSON.stringify([cn, pn]), bp.isEscalated);
            }
          }
        }
      }
    }
  }
  out.discussion_files = discFiles.length;
  out.frontmatter_broken_refs = broken;
  const pairs = new Map();
  for (const [a, b] of fmPairs) {
    pairs.set(JSON.stringify([a, b]), [a, b]);
  }
  out.frontmatter_concern_problem_pairs = pairs.size;
  out.frontmatter_pairs_present_as_relation_files =
    [...pairs.keys()].filter((k) => esc.has(k) || nesc.has(k)).length;
  out.frontmatter_pairs_only_in_markdown =
    pairs.size - [...pairs.keys()].filter((k) => esc.has(k) || nesc.has(k)).length;
  const escOrNesc = new Map();
  for (const [k, v] of esc) {
    escOrNesc.set(k, v);
  }
  for (const [k, v] of nesc) {
    if (!escOrNesc.has(k)) {
      escOrNesc.set(k, v);
    }
  }
  out.relation_pairs_not_in_any_frontmatter = [...escOrNesc.keys()].filter((k) => !pairs.has(k))
    .map((k) => escOrNesc.get(k)).sort(pairCompare);
  const flagCounts = {};
  for (const v of fmFlag.values()) {
    const k = pyStr(v);
    flagCounts[k] = (flagCounts[k] || 0) + 1;
  }
  out.isEscalated_flags_in_frontmatter = flagCounts;
  const contradicted = [];
  for (const [key, v] of fmFlag) {
    const [a, b] = JSON.parse(key);
    if ((esc.has(key) && v === false) || (nesc.has(key) && v === true)) {
      contradicted.push(`${a} -> ${b}: frontmatter=${pyStr(v)}, `
        + `relation=${esc.has(key) ? 'escalates' : 'notEscalates'}`);
    }
  }
  out.isEscalated_flag_contradicts_relation = contradicted.sort();
  const fmConcerns = new Set(fmPairs.map(([a]) => a));
  out.concern_entities_never_cited_by_a_discussion =
    [...concerns].filter((c) => !fmConcerns.has(c)).length;
  const fmProblems = new Set(fmPairs.map(([, b]) => b));
  out.problem_entities_never_cited_by_a_discussion =
    [...probs].filter((p) => !fmProblems.has(p)).length;

  const ex = readChildNames(`${SC}/examples`).filter((n) => n.endsWith('.yaml'))
    .map((n) => n.slice(0, 3)).sort();
  const dd = discFiles.map((n) => (n.endsWith('.md') ? n.slice(0, -'.md'.length) : n));
  out.examples_total = ex.length;
  out.examples_without_discussion = ex.filter((n) => !dd.includes(n)).sort();
  out.discussions_without_example = dd.filter((n) => !ex.includes(n)).sort();

  // ---- example files: do they parse as lists, do endpoints / schemas resolve
  const baseSchemas = new Set();
  for (const fname of readChildNames(`${MO}/schemas`).filter((n) => n.endsWith('.yaml'))) {
    for (const s of y(`${MO}/schemas/${fname}`) || []) {
      baseSchemas.add(s.name);
    }
  }
  const exIssues = [];
  const exStats = {};
  for (const wiki of [MO, SC]) {
    for (const name of readChildNames(`${wiki}/examples`).filter((n) => n.endsWith('.yaml')).sort()) {
      const p = `${wiki}/examples/${name}`;
      let items;
      try {
        items = y(p);
      } catch (e) {
        exIssues.push(`${name}: parse error ${String(e.message).slice(0, 100)}`);
        continue;
      }
      if (!Array.isArray(items)) {
        exIssues.push(`${name}: top level is not a list`);
        continue;
      }
      const localSchemas = new Set(items
        .filter((i) => isPlainMap(i) && Object.hasOwn(i, 'extends') && Object.hasOwn(i, 'name'))
        .map((i) => i.name));
      const localEntities = new Set(items
        .filter((i) => isPlainMap(i) && i.kind === 'entity')
        .map((i) => i.name));
      const names = new Map();
      for (const i of items) {
        if (isPlainMap(i)) {
          names.set(i.name, (names.get(i.name) || 0) + 1);
        }
      }
      for (const [n, c] of names) {
        if (c > 1) {
          exIssues.push(`${name}: duplicate item name ${pyRepr(n)}`);
        }
      }
      for (const i of items) {
        if (!isPlainMap(i)) {
          continue;
        }
        if (Object.hasOwn(i, 'extends')) {
          exStats.inline_schema = (exStats.inline_schema || 0) + 1;
          if (!baseSchemas.has(i.extends) && !localSchemas.has(i.extends)) {
            exIssues.push(`${name}: schema ${i.name} extends unknown ${i.extends}`);
          }
          continue;
        }
        const k = i.kind;
        const kindKey = `kind=${pyStr(k)}`;
        exStats[kindKey] = (exStats[kindKey] || 0) + 1;
        const s = i.schema;
        if (s && !baseSchemas.has(s) && !localSchemas.has(s)) {
          exIssues.push(`${name}: item ${pyRepr(i.name)} uses unknown schema ${s}`);
        }
        if (k === 'entity' && !i.definition) {
          exIssues.push(`${name}: entity ${pyRepr(i.name)} has no definition`);
        }
        if (k === 'relation') {
          for (const x of [...lst(i.domain), ...lst(i.range)]) {
            if (!localEntities.has(x) && !baseEntities.has(x)) {
              exIssues.push(`${name}: relation ${pyRepr(i.name)} endpoint ${pyRepr(x)} undefined`);
            }
          }
        }
      }
    }
  }
  out.example_item_stats = exStats;
  out.example_issue_count = exIssues.length;
  const issueKinds = {};
  for (const s of exIssues) {
    const k = s.replace(/'[^']*'|"[^"]*"|^[^:]+: /g, '').slice(0, 40);
    issueKinds[k] = (issueKinds[k] || 0) + 1;
  }
  out.example_issue_kinds = issueKinds;
  out.example_issues_sample = exIssues.slice(0, 25);

  // ---- generated tables vs entities
  const wd = readFileSync(`${MO}/generated/wikidata/wikidata_table.md`, 'utf8');
  const entityQids = new Map();
  for (const n of baseEntities) {
    const data = y(`${MO}/entities/${n}.yaml`);
    entityQids.set(n, qidsOf(data.essentialAttributes || {}));
  }
  const withQid = [...entityQids.keys()].filter((n) => entityQids.get(n).length > 0);
  out.wikidata_entities_with_QID = withQid.length;
  out.wikidata_QID_entities_missing_from_table = withQid.filter((n) => !wd.includes(n)).sort();
  // A sameIdentityAs synonym is the same concept as its origin and carries completely
  // equal essentialAttributes (the sameIdentityAs_schema description in
  // primary_schema.yaml), so a QID shared within one equivalence class is expected,
  // not a conflict; only distinct identity classes sharing a QID are.
  const sidParent = new Map();

  function sidFind(x) {
    if (!sidParent.has(x)) {
      sidParent.set(x, x);
    }
    let cur = x;
    while (sidParent.get(cur) !== cur) {
      sidParent.set(cur, sidParent.get(sidParent.get(cur)));
      cur = sidParent.get(cur);
    }
    return cur;
  }

  function sidUnion(a, b) {
    const ra = sidFind(a);
    const rb = sidFind(b);
    if (ra !== rb) {
      sidParent.set(rb, ra);
    }
  }

  const sidDir = `${MO}/relations/sameIdentityAs`;
  if (isDir(sidDir)) {
    for (const fname of readChildNames(sidDir).filter((n) => n.endsWith('.yaml'))) {
      const r = y(`${sidDir}/${fname}`);
      for (const a of lst(r.domain)) {
        for (const b of lst(r.range)) {
          sidUnion(a, b);
        }
      }
    }
  }
  const qids = new Map();
  for (const n of withQid) {
    for (const q of [...new Set(entityQids.get(n))]) {
      if (!qids.has(q)) {
        qids.set(q, []);
      }
      qids.get(q).push(n);
    }
  }
  const shared = {};
  for (const [q, v] of qids) {
    if (new Set(v.map((n) => sidFind(n))).size > 1) {
      shared[String(q)] = v;
    }
  }
  out.wikidata_QID_shared_by_several_entities = shared;
  out.wikidata_QID_malformed = [...qids.keys()]
    .filter((q) => !/^Q[1-9]\d*$/.test(String(q)))
    .map(String)
    .sort();
  const gi = readFileSync(`${MO}/generated/grouping/index.md`, 'utf8');
  out.grouping_index_entities_not_mentioned = [...baseEntities]
    .filter((n) => !gi.includes(n)).sort().slice(0, 40);

  writeFileSync(`${SCRIPT_DIR}/probe_pipeline.report.json`, JSON.stringify(out, null, 1), 'utf8');
  for (const [k, v] of Object.entries(out)) {
    const s = jsonCompact(v);
    process.stdout.write(`${k}: ${s.length < 900 ? s : s.slice(0, 900) + ' …'}\n`);
  }
  return 0;
}

if (process.argv[1] && resolvePath(process.argv[1]) === SCRIPT) {
  runCli(main);
}
