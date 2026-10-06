#!/usr/bin/env node
// Satisfiability probe: decides, for the class-level fragment the wiki actually uses
// (subclassOf, disjointWith, disjointUnionOf, sameIdentityAs, instanceOf), whether every class and
// every instance is satisfiable, and names a minimal set of relation files to blame when it is not.
//
// The fragment is monadic, so consistency decomposes per class / per individual into a propositional
// problem over one variable per class. A 30-line DPLL is a complete decision procedure for it.
// No theorem prover, no LLM, no dependencies besides the YAML loader.
//
// The wiki whose fragment is decided is named explicitly with the required `--wiki`
// argument (currently the base `meta_ontology`); the `meta_ontology_self_consistency`
// instances that share its ontology stay a fixed second input.
//
// Usage:
//   probe-sat.mjs [ROOT] --wiki WIKI [--drop FILE ...] [--blame CLASS ...]
// Without options it reports the committed state; with `--drop FILE` it also evaluates a repair experiment
// that leaves the named relation files out.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, resolve as resolvePath } from 'node:path';
import { fileURLToPath } from 'node:url';

import { runCli } from '../cli-common.mjs';
import { parseYaml } from '../../lib/yaml-io.mjs';
import { parseProbeArgs, pyRepr } from './spec-common.mjs';

const SCRIPT = fileURLToPath(import.meta.url);
const SCRIPT_DIR = dirname(SCRIPT);

const DEFAULT_BLAME = ['law', 'phenomenon'];
const SC = 'meta_ontology_self_consistency'; // the fixed second input: its instances share the ontology

function isDir(p) {
  return Boolean(statSync(p, { throwIfNoEntry: false })?.isDirectory());
}

function readdirSorted(dir) {
  try {
    return readdirSync(dir).sort();
  } catch {
    return [];
  }
}

function lst(v) {
  if (v === null || v === undefined) {
    return [];
  }
  return Array.isArray(v) ? v : [v];
}

function loadRelations(root, wiki) {
  const out = [];
  const rdir = `${wiki}/relations`;
  if (!isDir(rdir)) {
    return out;
  }
  for (const name of readdirSorted(rdir)) {
    const d = `${rdir}/${name}`;
    if (isDir(d)) {
      for (const fname of readdirSorted(d)) {
        if (!fname.endsWith('.yaml')) {
          continue;
        }
        const f = `${d}/${fname}`;
        const r = parseYaml(readFileSync(f, 'utf8'));
        out.push([name, lst(r.domain), lst(r.range), f.slice(root.length + 1)]);
      }
    }
  }
  return out;
}

function loadInstances(rels) {
  const inst = new Map();
  for (const [kind, dom, rng] of rels) {
    if (kind === 'instanceOf') {
      for (const a of dom) {
        if (!inst.has(a)) {
          inst.set(a, new Set());
        }
        for (const b of rng) {
          inst.get(a).add(b);
        }
      }
    }
  }
  return inst;
}

function loadClasses(wiki) {
  const classes = new Set();
  for (const fname of readdirSync(`${wiki}/entities`)) {
    if (!fname.endsWith('.yaml')) {
      continue;
    }
    const p = `${wiki}/entities/${fname}`;
    const data = parseYaml(readFileSync(p, 'utf8'));
    classes.add(data.name !== undefined ? data.name : fname.slice(0, -'.yaml'.length));
  }
  return classes;
}

// ---------------------------------------------------------------- tiny DPLL over int literals
function dpll(clauses, assignment) {
  let cls = clauses.slice();
  for (;;) { // unit propagation
    let unit = null;
    const next = [];
    for (const c of cls) {
      if (c.some((l) => assignment.get(Math.abs(l)) === (l > 0))) {
        continue;
      }
      const rest = c.filter((l) => !assignment.has(Math.abs(l)));
      if (rest.length === 0) {
        return null;
      }
      if (rest.length === 1 && unit === null) {
        unit = rest[0];
      }
      next.push(rest);
    }
    cls = next;
    if (unit === null) {
      break;
    }
    assignment = new Map(assignment);
    assignment.set(Math.abs(unit), unit > 0);
  }
  if (cls.length === 0) {
    return assignment;
  }
  const variable = Math.abs(cls[0][0]);
  for (const val of [true, false]) {
    const res = dpll(cls, new Map([...assignment, [variable, val]]));
    if (res !== null) {
      return res;
    }
  }
  return null;
}

class Theory {
  constructor() {
    this.ids = new Map();
    this.groups = new Map(); // provenance -> clauses
  }

  v(name) {
    if (!this.ids.has(name)) {
      this.ids.set(name, this.ids.size + 1);
    }
    return this.ids.get(name);
  }

  add(src, ...lits) {
    if (!this.groups.has(src)) {
      this.groups.set(src, []);
    }
    this.groups.get(src).push(lits.map(([n, pos]) => (pos ? this.v(n) : -this.v(n))));
  }

  clauses(skip = null) {
    const out = [];
    for (const [g, cs] of this.groups) {
      if (skip && skip.has(g)) {
        continue;
      }
      for (const c of cs) {
        out.push(c);
      }
    }
    return out;
  }

  sat(assume, skip = null) {
    const clauses = [...this.clauses(skip), ...assume.map((a) => [this.v(a)])];
    return dpll(clauses, new Map()) !== null;
  }

  /** Deletion-based minimal unsatisfiable subset, in units of source files. */
  blame(assume) {
    let keep = [...this.groups.keys()];
    for (const g of [...keep]) {
      const trial = keep.filter((x) => x !== g);
      const skip = new Set([...this.groups.keys()].filter((x) => !trial.includes(x)));
      if (!this.sat(assume, skip)) {
        keep = trial;
      }
    }
    return keep;
  }
}

function build(rels, classes) {
  const t = new Theory();
  for (const [kind, dom, rng, src] of rels) {
    if (kind === 'subclassOf') {
      for (const a of dom) {
        for (const b of rng) {
          t.add(src, [a, false], [b, true]);
        }
      }
    } else if (kind === 'disjointWith') {
      for (const a of dom) {
        for (const b of rng) {
          t.add(src, [a, false], [b, false]);
        }
      }
    } else if (kind === 'disjointUnionOf' || kind === 'unionOf') {
      for (const c of dom) {
        t.add(src, [c, false], ...rng.map((m) => [m, true])); // covering
        for (const m of rng) {
          t.add(src, [m, false], [c, true]); // member subsumption axiom
        }
      }
      if (kind === 'disjointUnionOf') {
        for (let i = 0; i < rng.length; i++) {
          for (const b of rng.slice(i + 1)) {
            t.add(src, [rng[i], false], [b, false]);
          }
        }
      }
    } else if (kind === 'sameIdentityAs' || kind === 'byInstancesEquivalentTo') {
      for (const a of dom) {
        for (const b of rng) {
          if (classes.has(a) && classes.has(b)) {
            t.add(src, [a, false], [b, true]);
            t.add(src, [b, false], [a, true]);
          }
        }
      }
    }
  }
  return t;
}

function report(title, rels, classes, instances, blame, drop = null) {
  const active = drop ? rels.filter((r) => !drop.includes(r[3])) : rels;
  const t0 = Date.now();
  const t = build(active, classes);
  const badClasses = [...classes].filter((c) => !t.sat([c])).sort();
  const badInst = [...instances.keys()]
    .filter((i) => !t.sat([...instances.get(i)].sort()))
    .sort();
  process.stdout.write(`\n=== ${title}\n`);
  process.stdout.write(`classes: ${classes.size}, unsatisfiable: ${badClasses.length}\n`);
  process.stdout.write(`instances: ${instances.size}, unsatisfiable: ${badInst.length}\n`);
  process.stdout.write(`propositional variables: ${t.ids.size}, clauses: ${t.clauses().length}, `
    + `time: ${((Date.now() - t0) / 1000).toFixed(2)}s\n`);
  if (badClasses.length > 0) {
    const satisfiable = [...classes].filter((c) => !badClasses.includes(c)).sort();
    process.stdout.write(`satisfiable classes: [${satisfiable.map(pyRepr).join(', ')}]\n`);
    for (const probe of (blame.length > 0 ? blame : DEFAULT_BLAME)) {
      if (!classes.has(probe)) {
        process.stdout.write(`\`${probe}\` is not a class of the target wiki\n`);
      } else if (!badClasses.includes(probe)) {
        if (blame.length > 0) {
          process.stdout.write(`\`${probe}\` is satisfiable, nothing to blame\n`);
        }
      } else {
        const t1 = Date.now();
        const mus = t.blame([probe]);
        process.stdout.write(`minimal blame set for \`${probe}\` (${mus.length} sources, `
          + `${((Date.now() - t1) / 1000).toFixed(1)}s):\n`);
        for (const g of mus) {
          process.stdout.write(`   - ${g}\n`);
        }
      }
    }
  }
  return [badClasses, badInst];
}

function resolveDrop(args, rels) {
  const drop = args.map((d) => d.replace(/\\/g, '/'));
  const known = new Set(rels.map((r) => r[3]));
  const missing = drop.filter((d) => !known.has(d));
  if (missing.length > 0) {
    process.stderr.write('no such relation file in the target wiki:\n  ' + missing.join('\n  ') + '\n');
    return null;
  }
  return [drop, `repair experiment: drop ${drop.length} file(s)\n  ` + drop.join('\n  ')];
}

const SPEC = {
  flags: [
    { name: 'wiki', arg: 'value', required: true },
    { name: 'drop', arg: 'append' },
    { name: 'blame', arg: 'append' },
  ],
};

function main(argv) {
  const parsed = parseProbeArgs(argv, 'probe-sat.mjs', SPEC);
  if (parsed.help) {
    return 0;
  }
  let root = resolvePath(SCRIPT_DIR, '..', '..');
  if (parsed.values.root !== null) {
    root = resolvePath(parsed.values.root);
  }
  const wiki = parsed.values.wiki;
  const target = `${root}/wikis/${wiki}`;
  if (!isDir(target)) {
    process.stderr.write(`error: unknown --wiki '${wiki}': no such wiki under wikis/\n`);
    return 1;
  }
  const sc = `${root}/wikis/${SC}`;

  const rels = loadRelations(root, target);
  const inst = loadInstances(rels);
  const instSc = loadInstances(loadRelations(root, sc));

  const classes = new Set([...loadClasses(target)].filter((c) => !inst.has(c)));
  const allInst = new Map(inst);
  for (const [k, v] of instSc) {
    allInst.set(k, v);
  }

  report('as committed', rels, classes, allInst, parsed.values.blame);
  if (parsed.values.drop.length > 0) {
    const resolved = resolveDrop(parsed.values.drop, rels);
    if (resolved === null) {
      return 1;
    }
    const [drop, title] = resolved;
    report(title, rels, classes, allInst, parsed.values.blame, drop);
  }
  return 0;
}

if (process.argv[1] && resolvePath(process.argv[1]) === SCRIPT) {
  runCli(main);
}
