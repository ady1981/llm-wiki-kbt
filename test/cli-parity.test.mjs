import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseYaml } from '../lib/yaml-io.mjs';

const REPO = resolve(fileURLToPath(import.meta.url), '../..');
const PYTHON = process.env.PYTHON || 'python3';
const ENTITY_PY = join(REPO, 'etc/entity_ctl.py');
const ENTITY_JS = join(REPO, 'etc/entity-ctl.mjs');
const RELATION_PY = join(REPO, 'etc/relation_ctl.py');
const RELATION_JS = join(REPO, 'etc/relation-ctl.mjs');
const WIKI_PY = join(REPO, 'etc/wiki_ctl.py');
const WIKI_JS = join(REPO, 'etc/wiki-ctl.mjs');
const SCHEMA_REPORT = join(REPO, 'etc/probes/probe_schema_spec.report.json');

const NORMALIZATIONS = [
  [/wiki_ingest_[a-z0-9_]+_[a-z0-9_]{8}\.json/g, 'wiki_ingest_X_SUFF8.json'],
  [/time: \d+\.\d+s/g, 'time: X.XXs'],
];

function normalize(text) {
  let out = text;
  for (const [pattern, replacement] of NORMALIZATIONS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

function run(command, args, options = {}) {
  return spawnSync(command, args, {
    cwd: options.cwd || REPO,
    encoding: 'utf8',
    timeout: options.timeout || 120000,
  });
}

function runPython(cli, args) {
  return run(PYTHON, [cli, ...args]);
}

function runNode(cli, args) {
  return run(process.execPath, [cli, ...args]);
}

function isJsonFormat(args) {
  const i = args.indexOf('--format');
  return i !== -1 && args[i + 1] === 'json';
}

/**
 * The YAML-output cases compare semantically: the two CLIs dump the same
 * value with different YAML emitters (PyYAML `safe_dump` on the Python
 * side, the `yaml` library on the Node side), so both stdouts are parsed
 * back and compared as values; folding points and scalar styles may
 * differ. Every other output (JSON, rendered instructions, usage errors)
 * stays byte-compared.
 */
function assertParity(pyCli, jsCli, args, options = {}) {
  const py = runPython(pyCli, args, options);
  const js = runNode(jsCli, args, options);
  assert.equal(js.status, py.status, `exit codes differ for [${args.join(' ')}]:\npy stderr: ${py.stderr}\njs stderr: ${js.stderr}`);
  if (options.yaml) {
    const pyValue = parseYaml(py.stdout);
    const jsValue = parseYaml(js.stdout);
    assert.deepEqual(jsValue, pyValue, `parsed YAML stdout differs for [${args.join(' ')}]`);
  } else {
    assert.equal(normalize(js.stdout), normalize(py.stdout), `stdout differs for [${args.join(' ')}]`);
  }
  if (options.stderr) {
    assert.equal(normalize(js.stderr), normalize(py.stderr), `stderr differs for [${args.join(' ')}]`);
  }
  return { py, js };
}

test('entity-ctl parity: expand / get_classes / is_class / get_relations / diff', () => {
  const cases = [
    ['expand', 'entity'],
    ['expand', 'entity', '--format', 'json'],
    ['expand', 'entity', '--format', 'yml'],
    ['expand', 'phenomenon'],
    ['expand', 'aspect'],
    ['expand', 'Euclid proposition I.47', '--wiki', 'euclidean_geometry'],
    ['expand', 'Euclid proposition I.47 proof', '--wiki', 'euclidean_geometry', '--format', 'json'],
    ['expand', 'perspective of consideration', '--wiki', 'meta_ontology', '--format', 'json'],
    ['expand', 'Ivan Ivanovich Ivanov', '--wiki', 'personal_life_management', '--format', 'json'],
    ['expand', 'point A', '--file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--wiki', 'euclidean_geometry'],
    ['expand', 'point A', '--file', 'wikis/euclidean_geometry/examples/004-i47-pythagorean.yaml', '--wiki', 'euclidean_geometry', '--format', 'json'],
    ['expand', 'segment AB instanceOf segment', '--file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--wiki', 'euclidean_geometry'],
    ['expand', 'no such entity'],
    ['expand', 'no such entity', '--format', 'json'],
    ['expand', 'point', '--wiki', 'euclidean_geometry'],
    ['expand', 'point A', '--file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml'],
    ['expand', 'point A', '--file', 'wikis/euclidean_geometry/examples/no-such.yaml', '--wiki', 'euclidean_geometry'],
    ['expand', 'entity', '--format', 'bogus'],
    ['get_classes', 'phenomenon'],
    ['get_classes', 'phenomenon', '--format', 'json'],
    ['get_classes', 'entity'],
    ['get_classes', 'Euclid proposition I.47', '--wiki', 'euclidean_geometry', '--format', 'json'],
    ['get_classes', 'point A', '--file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--wiki', 'euclidean_geometry'],
    ['is_class', 'entity'],
    ['is_class', 'entity', '--format', 'json'],
    ['is_class', 'point A', '--file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--wiki', 'euclidean_geometry'],
    ['is_class', 'point', '--wiki', 'euclidean_geometry', '--format', 'json'],
    ['get_relations', 'aspect'],
    ['get_relations', 'aspect', '--format', 'json'],
    ['get_relations', 'entity'],
    ['get_relations', 'Euclid proposition I.47', '--wiki', 'euclidean_geometry', '--format', 'json'],
    ['get_relations', 'point A', '--file', 'wikis/euclidean_geometry/examples/004-i47-pythagorean.yaml', '--wiki', 'euclidean_geometry'],
    ['diff', 'entity', 'abstract'],
    ['diff', 'entity', 'abstract', '--format', 'json'],
    ['diff', 'phenomenon', 'phenomenon'],
    ['diff', 'entity', 'no such entity'],
    ['diff', 'point A', 'point B', '--left-file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--right-file', 'wikis/euclidean_geometry/examples/002-i15-vertical-angles.yaml', '--wiki', 'euclidean_geometry'],
    ['diff', 'point A', 'point E', '--left-file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--right-file', 'wikis/euclidean_geometry/examples/002-i15-vertical-angles.yaml', '--wiki', 'euclidean_geometry', '--format', 'json'],
    ['diff', 'segment AB instanceOf segment', 'point A instanceOf point', '--left-file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--right-file', 'wikis/euclidean_geometry/examples/002-i15-vertical-angles.yaml', '--wiki', 'euclidean_geometry'],
  ];
  for (const args of cases) {
    assertParity(ENTITY_PY, ENTITY_JS, args, { stderr: true, yaml: !isJsonFormat(args) });
  }
});

test('relation-ctl parity: diff', () => {
  const cases = [
    ['diff', 'abstraction subclassOf transformation', 'accidental attribute subclassOf abstract', '--format', 'yaml', '--wiki', 'meta_ontology'],
    ['diff', 'hypothesis conceptuallyContainedIn theory', 'perspective of consideration hasConceptualPart aspect', '--format', 'json', '--wiki', 'meta_ontology'],
    ['diff', 'point A instanceOf point', 'point E instanceOf point', '--left-file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--right-file', 'wikis/euclidean_geometry/examples/002-i15-vertical-angles.yaml', '--wiki', 'euclidean_geometry'],
    ['diff', 'point A instanceOf point', 'point E instanceOf point', '--left-file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--right-file', 'wikis/euclidean_geometry/examples/002-i15-vertical-angles.yaml', '--wiki', 'euclidean_geometry', '--format', 'json'],
    ['diff', 'point A instanceOf point', 'point B instanceOf point', '--left-file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--right-file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--wiki', 'euclidean_geometry'],
    ['diff', 'no such relation', 'also none', '--wiki', 'meta_ontology'],
    ['diff', 'abstraction subclassOf transformation', 'no such relation', '--wiki', 'meta_ontology'],
  ];
  for (const args of cases) {
    assertParity(RELATION_PY, RELATION_JS, args, { stderr: true, yaml: !isJsonFormat(args) });
  }
});

test('wiki-ctl parity: get_perspective / diff_file', () => {
  const cases = [
    ['get_perspective', 'meta_ontology'],
    ['get_perspective', 'meta_ontology', '--format', 'json'],
    ['get_perspective', 'euclidean_geometry'],
    ['get_perspective', 'euclidean_geometry', '--format', 'json'],
    ['get_perspective', 'personal_life_management', '--format', 'json'],
    ['get_perspective', 'classical_logic'],
    ['get_perspective', 'meta_ontology_russian_translation'],
    ['get_perspective', 'nosuchwiki'],
    ['diff_file', '--left-file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--right-file', 'wikis/euclidean_geometry/examples/004-i47-pythagorean.yaml', '--wiki', 'euclidean_geometry'],
    ['diff_file', '--left-file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--right-file', 'wikis/euclidean_geometry/examples/004-i47-pythagorean.yaml', '--wiki', 'euclidean_geometry', '--format', 'json'],
    ['diff_file', '--left-file', 'wikis/euclidean_geometry/examples/002-i15-vertical-angles.yaml', '--right-file', 'wikis/euclidean_geometry/examples/003-i32-angle-sum.yaml', '--wiki', 'euclidean_geometry'],
    ['diff_file', '--left-file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--right-file', 'wikis/euclidean_geometry/examples/004-i47-pythagorean.yaml', '--wiki', 'nosuchwiki'],
    ['diff_file', '--left-file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--right-file', 'wikis/euclidean_geometry/examples/004-i47-pythagorean.yaml', '--wiki', 'meta_ontology_russian_translation'],
  ];
  for (const args of cases) {
    assertParity(WIKI_PY, WIKI_JS, args, { stderr: true, yaml: !isJsonFormat(args) });
  }
});

test('wiki-ctl parity: ingest and update_perspective dry runs', () => {
  const cases = [
    ['ingest', 'euclidean_geometry', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--dry-run'],
    ['ingest', 'euclidean_geometry', 'wikis/euclidean_geometry/examples/004-i47-pythagorean.yaml', '--dry-run', '--auto'],
    ['ingest', 'euclidean_geometry', 'wikis/euclidean_geometry/examples/004-i47-pythagorean.yaml', '--dry-run', '--auto', '--model', 'some/model'],
    ['ingest', 'personal_life_management', 'notes.md', '--dry-run', '--extra-instructions', '- ask no questions'],
    ['ingest', 'mathematics', 'paper.md', '--dry-run', '--output-details', 'into the folder wikis/mathematics/examples/ as a review draft'],
    ['ingest', 'euclidean_geometry', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--dry-run', '--reasoning-log', 'temp/ingest-log.json'],
    ['ingest', 'euclidean_geometry', '--dry-run'],
    ['ingest', 'euclidean_geometry'],
    ['ingest', 'nosuchwiki', 'x.md', '--dry-run'],
    ['ingest', 'euclidean_geometry', 'no-such-file.md', '--dry-run'],
    ['ingest', 'euclidean_geometry', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--dry-run', '--reasoning-log', 'temp/ingest-log.json'],
    ['update_perspective', 'euclidean_geometry', 'instruction.md', '--dry-run'],
    ['update_perspective', 'euclidean_geometry', 'etc/instructions/update-perspective-of-consideration.j2', '--dry-run'],
    ['update_perspective', 'euclidean_geometry', 'etc/instructions/update-perspective-of-consideration.j2', '--dry-run', '--model', 'other/model'],
    ['update_perspective', 'nosuchwiki', 'etc/instructions/update-perspective-of-consideration.j2', '--dry-run'],
    ['update_perspective', 'euclidean_geometry', 'no-such-file.md', '--dry-run'],
  ];
  for (const args of cases) {
    assertParity(WIKI_PY, WIKI_JS, args, { stderr: true });
  }
});

test('wiki-ctl parity: create_wiki in temp roots (stdout, exit codes, tree)', () => {
  const results = [];
  for (const [pyCli, jsCli, name] of [[WIKI_PY, WIKI_JS, 'demo_wiki'], [WIKI_PY, WIKI_JS, 'second_wiki']]) {
    const rootPy = mkdtempSync(join(tmpdir(), 'wiki-ctl-py-'));
    const rootJs = mkdtempSync(join(tmpdir(), 'wiki-ctl-js-'));
    for (const root of [rootPy, rootJs]) {
      mkdirSync(join(root, 'etc'), { recursive: true });
      mkdirSync(join(root, 'wikis'), { recursive: true });
      cpSync(join(REPO, 'etc/wiki-template'), join(root, 'etc/wiki-template'), { recursive: true });
    }
    const pyFirst = runPython(pyCli, ['create_wiki', name, '--root', rootPy]);
    const jsFirst = runNode(jsCli, ['create_wiki', name, '--root', rootJs]);
    const pySecond = runPython(pyCli, ['create_wiki', name, '--root', rootPy]);
    const jsSecond = runNode(jsCli, ['create_wiki', name, '--root', rootJs]);
    const pyBad = runPython(pyCli, ['create_wiki', 'bad/name', '--root', rootPy]);
    const jsBad = runNode(jsCli, ['create_wiki', 'bad/name', '--root', rootJs]);
    const pyNoRoot = runPython(pyCli, ['create_wiki', 'other', '--root', join(rootPy, 'no-such')]);
    const jsNoRoot = runNode(jsCli, ['create_wiki', 'other', '--root', join(rootJs, 'no-such')]);
    results.push({
      rootPy, rootJs,
      first: [pyFirst.stdout, pyFirst.status, jsFirst.stdout, jsFirst.status],
      second: [pySecond.stdout, pySecond.status, pySecond.stderr, jsSecond.stdout, jsSecond.status, jsSecond.stderr],
      bad: [pyBad.status, pyBad.stderr, jsBad.status, jsBad.stderr],
      noRoot: [pyNoRoot.status, pyNoRoot.stderr, jsNoRoot.status, jsNoRoot.stderr],
    });
  }
  for (const r of results) {
    const pyRoot = r.rootPy;
    const jsRoot = r.rootJs;
    assert.equal(r.first[3], r.first[1]);
    assert.equal(r.first[0].replaceAll(pyRoot, 'ROOT'), r.first[2].replaceAll(jsRoot, 'ROOT'));
    assert.equal(r.second[4], r.second[1]);
    assert.equal(r.second[0].replaceAll(pyRoot, 'ROOT'), r.second[3].replaceAll(jsRoot, 'ROOT'));
    assert.equal(r.second[2].replaceAll(pyRoot, 'ROOT'), r.second[5].replaceAll(jsRoot, 'ROOT'));
    assert.equal(r.bad[2], r.bad[0]);
    assert.equal(r.bad[1].replaceAll(pyRoot, 'ROOT'), r.bad[3].replaceAll(jsRoot, 'ROOT'));
    assert.equal(r.noRoot[2], r.noRoot[0]);
    assert.equal(r.noRoot[1].replaceAll(pyRoot, 'ROOT'), r.noRoot[3].replaceAll(jsRoot, 'ROOT'));
    assert.deepEqual(listTreeRelative(join(r.rootJs, 'wikis')), listTreeRelative(join(r.rootPy, 'wikis')));
    rmSync(r.rootPy, { recursive: true, force: true });
    rmSync(r.rootJs, { recursive: true, force: true });
  }
});

function listTreeRelative(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true }).map((e) => e.name).sort()) {
    const full = join(dir, entry);
    out.push(full.slice(full.indexOf('/wikis/') + 1));
    if (statSync(full).isDirectory()) {
      out.push(...listTreeRelative(full));
    }
  }
  return out;
}

test('wiki-ctl parity: lint (stdout + exit codes)', { timeout: 240000 }, () => {
  for (const wiki of ['meta_ontology', 'meta_ontology_self_consistency']) {
    rmSync(SCHEMA_REPORT, { force: true });
    const py = runPython(WIKI_PY, ['lint', wiki], { timeout: 120000 });
    rmSync(SCHEMA_REPORT, { force: true });
    const js = runNode(WIKI_JS, ['lint', wiki], { timeout: 120000 });
    assert.equal(js.status, py.status, `lint ${wiki}: exit codes differ\npy stderr tail: ${py.stderr.slice(-300)}\njs stderr tail: ${js.stderr.slice(-300)}`);
    assert.equal(normalize(js.stdout), normalize(py.stdout), `lint ${wiki}: stdout differs`);
  }
  rmSync(SCHEMA_REPORT, { force: true });
  const pyMissing = runPython(WIKI_PY, ['lint', 'nosuchwiki']);
  const jsMissing = runNode(WIKI_JS, ['lint', 'nosuchwiki']);
  assert.equal(jsMissing.status, pyMissing.status);
  assert.equal(jsMissing.stderr, pyMissing.stderr);
  rmSync(SCHEMA_REPORT, { force: true });
});

test('wiki-ctl parity: usage errors exit 2', () => {
  const cases = [
    ['nosuchcommand'],
    ['diff_file'],
    ['diff_file', '--left-file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--right-file', 'wikis/euclidean_geometry/examples/004-i47-pythagorean.yaml'],
    ['get_perspective', '--format', 'yaml'],
    ['ingest', '--auto', 'euclidean_geometry'],
  ];
  for (const args of cases) {
    const py = runPython(WIKI_PY, args);
    const js = runNode(WIKI_JS, args);
    assert.equal(py.status, 2, `[${args.join(' ')}]: py exit code`);
    assert.equal(js.status, 2, `[${args.join(' ')}]: js exit code`);
  }
});
