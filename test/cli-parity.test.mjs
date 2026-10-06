// Node-only characterization suite for the control CLIs: the case matrices of
// the former Python-vs-Node parity suite, pinned to the exit codes and output
// shapes of the .mjs implementations (the Python CLIs are gone).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseYaml } from '../lib/yaml-io.mjs';

const REPO = resolve(fileURLToPath(import.meta.url), '../..');
const ENTITY_JS = join(REPO, 'etc/entity-ctl.mjs');
const RELATION_JS = join(REPO, 'etc/relation-ctl.mjs');
const WIKI_JS = join(REPO, 'etc/wiki-ctl.mjs');
const SCHEMA_REPORT = join(REPO, 'etc/probes/probe_schema_spec.report.json');

function runNode(cli, args, options = {}) {
  return spawnSync(process.execPath, [cli, ...args], {
    cwd: options.cwd || REPO,
    encoding: 'utf8',
    timeout: options.timeout || 120000,
  });
}

function isJsonFormat(args) {
  const i = args.indexOf('--format');
  return i !== -1 && args[i + 1] === 'json';
}

/**
 * Run every `{ args, status, shape }` case and assert the exit code; a
 * successful run must print a well-formed YAML or JSON document (or, for the
 * dry runs, a non-empty rendered command), a failed run the `error: ...`
 * report on stderr.
 */
function assertRuns(cli, cases) {
  for (const { args, status, shape } of cases) {
    const result = runNode(cli, args);
    assert.equal(result.status, status,
      `[${args.join(' ')}]: expected exit ${status}, got ${result.status}\nstderr: ${result.stderr}`);
    if (status === 0) {
      const kind = shape || (isJsonFormat(args) ? 'json' : 'yaml');
      if (kind === 'json') {
        assert.doesNotThrow(() => JSON.parse(result.stdout), `[${args.join(' ')}]: stdout is not JSON`);
      } else if (kind === 'yaml') {
        assert.doesNotThrow(() => parseYaml(result.stdout), `[${args.join(' ')}]: stdout is not YAML`);
      } else {
        assert.ok(result.stdout.includes('opencode run'), `[${args.join(' ')}]: stdout carries no rendered command`);
      }
    } else {
      assert.match(result.stderr, /^error: /m, `[${args.join(' ')}]: stderr carries no error report`);
    }
  }
}

test('entity-ctl: expand / get_classes / is_class / get_relations / diff', () => {
  assertRuns(ENTITY_JS, [
    { args: ['expand', 'entity'], status: 0 },
    { args: ['expand', 'entity', '--format', 'json'], status: 0 },
    { args: ['expand', 'entity', '--format', 'yml'], status: 0 },
    { args: ['expand', 'phenomenon'], status: 0 },
    { args: ['expand', 'aspect'], status: 0 },
    { args: ['expand', 'Euclid proposition I.47', '--wiki', 'euclidean_geometry'], status: 0 },
    { args: ['expand', 'Euclid proposition I.47 proof', '--wiki', 'euclidean_geometry', '--format', 'json'], status: 2 },
    { args: ['expand', 'perspective of consideration', '--wiki', 'meta_ontology', '--format', 'json'], status: 0 },
    { args: ['expand', 'Ivan Ivanovich Ivanov', '--wiki', 'personal_life_management', '--format', 'json'], status: 0 },
    { args: ['expand', 'point A', '--file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--wiki', 'euclidean_geometry'], status: 0 },
    { args: ['expand', 'point A', '--file', 'wikis/euclidean_geometry/examples/004-i47-pythagorean.yaml', '--wiki', 'euclidean_geometry', '--format', 'json'], status: 2 },
    { args: ['expand', 'segment AB instanceOf segment', '--file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--wiki', 'euclidean_geometry'], status: 0 },
    { args: ['expand', 'no such entity'], status: 2 },
    { args: ['expand', 'no such entity', '--format', 'json'], status: 2 },
    { args: ['expand', 'point', '--wiki', 'euclidean_geometry'], status: 0 },
    { args: ['expand', 'point A', '--file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml'], status: 2 },
    { args: ['expand', 'point A', '--file', 'wikis/euclidean_geometry/examples/no-such.yaml', '--wiki', 'euclidean_geometry'], status: 2 },
    { args: ['expand', 'entity', '--format', 'bogus'], status: 2 },
    { args: ['get_classes', 'phenomenon'], status: 0 },
    { args: ['get_classes', 'phenomenon', '--format', 'json'], status: 0 },
    { args: ['get_classes', 'entity'], status: 0 },
    { args: ['get_classes', 'Euclid proposition I.47', '--wiki', 'euclidean_geometry', '--format', 'json'], status: 0 },
    { args: ['get_classes', 'point A', '--file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--wiki', 'euclidean_geometry'], status: 0 },
    { args: ['is_class', 'entity'], status: 0 },
    { args: ['is_class', 'entity', '--format', 'json'], status: 0 },
    { args: ['is_class', 'point A', '--file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--wiki', 'euclidean_geometry'], status: 0 },
    { args: ['is_class', 'point', '--wiki', 'euclidean_geometry', '--format', 'json'], status: 0 },
    { args: ['get_relations', 'aspect'], status: 0 },
    { args: ['get_relations', 'aspect', '--format', 'json'], status: 0 },
    { args: ['get_relations', 'entity'], status: 0 },
    { args: ['get_relations', 'Euclid proposition I.47', '--wiki', 'euclidean_geometry', '--format', 'json'], status: 0 },
    { args: ['get_relations', 'point A', '--file', 'wikis/euclidean_geometry/examples/004-i47-pythagorean.yaml', '--wiki', 'euclidean_geometry'], status: 2 },
    { args: ['diff', 'entity', 'abstract'], status: 0 },
    { args: ['diff', 'entity', 'abstract', '--format', 'json'], status: 0 },
    { args: ['diff', 'phenomenon', 'phenomenon'], status: 0 },
    { args: ['diff', 'entity', 'no such entity'], status: 2 },
    { args: ['diff', 'point A', 'point B', '--left-file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--right-file', 'wikis/euclidean_geometry/examples/002-i15-vertical-angles.yaml', '--wiki', 'euclidean_geometry'], status: 2 },
    { args: ['diff', 'point A', 'point E', '--left-file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--right-file', 'wikis/euclidean_geometry/examples/002-i15-vertical-angles.yaml', '--wiki', 'euclidean_geometry', '--format', 'json'], status: 0 },
    { args: ['diff', 'segment AB instanceOf segment', 'point A instanceOf point', '--left-file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--right-file', 'wikis/euclidean_geometry/examples/002-i15-vertical-angles.yaml', '--wiki', 'euclidean_geometry'], status: 2 },
  ]);
});

test('relation-ctl: diff', () => {
  assertRuns(RELATION_JS, [
    { args: ['diff', 'abstraction subclassOf transformation', 'accidental attribute subclassOf abstract', '--format', 'yaml', '--wiki', 'meta_ontology'], status: 2 },
    { args: ['diff', 'hypothesis conceptuallyContainedIn theory', 'perspective of consideration hasConceptualPart aspect', '--format', 'json', '--wiki', 'meta_ontology'], status: 0 },
    { args: ['diff', 'point A instanceOf point', 'point E instanceOf point', '--left-file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--right-file', 'wikis/euclidean_geometry/examples/002-i15-vertical-angles.yaml', '--wiki', 'euclidean_geometry'], status: 0 },
    { args: ['diff', 'point A instanceOf point', 'point E instanceOf point', '--left-file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--right-file', 'wikis/euclidean_geometry/examples/002-i15-vertical-angles.yaml', '--wiki', 'euclidean_geometry', '--format', 'json'], status: 0 },
    { args: ['diff', 'point A instanceOf point', 'point B instanceOf point', '--left-file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--right-file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--wiki', 'euclidean_geometry'], status: 0 },
    { args: ['diff', 'no such relation', 'also none', '--wiki', 'meta_ontology'], status: 2 },
    { args: ['diff', 'abstraction subclassOf transformation', 'no such relation', '--wiki', 'meta_ontology'], status: 2 },
  ]);
});

test('wiki-ctl: get_perspective / diff_file', () => {
  assertRuns(WIKI_JS, [
    { args: ['get_perspective', 'meta_ontology'], status: 0 },
    { args: ['get_perspective', 'meta_ontology', '--format', 'json'], status: 0 },
    { args: ['get_perspective', 'euclidean_geometry'], status: 0 },
    { args: ['get_perspective', 'euclidean_geometry', '--format', 'json'], status: 0 },
    { args: ['get_perspective', 'personal_life_management', '--format', 'json'], status: 0 },
    { args: ['get_perspective', 'classical_logic'], status: 0 },
    { args: ['get_perspective', 'meta_ontology_russian_translation'], status: 2 },
    { args: ['get_perspective', 'nosuchwiki'], status: 2 },
    { args: ['diff_file', '--left-file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--right-file', 'wikis/euclidean_geometry/examples/004-i47-pythagorean.yaml', '--wiki', 'euclidean_geometry'], status: 0 },
    { args: ['diff_file', '--left-file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--right-file', 'wikis/euclidean_geometry/examples/004-i47-pythagorean.yaml', '--wiki', 'euclidean_geometry', '--format', 'json'], status: 0 },
    { args: ['diff_file', '--left-file', 'wikis/euclidean_geometry/examples/002-i15-vertical-angles.yaml', '--right-file', 'wikis/euclidean_geometry/examples/003-i32-angle-sum.yaml', '--wiki', 'euclidean_geometry'], status: 0 },
    { args: ['diff_file', '--left-file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--right-file', 'wikis/euclidean_geometry/examples/004-i47-pythagorean.yaml', '--wiki', 'nosuchwiki'], status: 2 },
    { args: ['diff_file', '--left-file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--right-file', 'wikis/euclidean_geometry/examples/004-i47-pythagorean.yaml', '--wiki', 'meta_ontology_russian_translation'], status: 2 },
  ]);
});

test('wiki-ctl: ingest and update_perspective dry runs', () => {
  assertRuns(WIKI_JS, [
    { args: ['ingest', 'euclidean_geometry', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--dry-run'], status: 0, shape: 'text' },
    { args: ['ingest', 'euclidean_geometry', 'wikis/euclidean_geometry/examples/004-i47-pythagorean.yaml', '--dry-run', '--auto'], status: 0, shape: 'text' },
    { args: ['ingest', 'euclidean_geometry', 'wikis/euclidean_geometry/examples/004-i47-pythagorean.yaml', '--dry-run', '--auto', '--model', 'some/model'], status: 0, shape: 'text' },
    { args: ['ingest', 'personal_life_management', 'notes.md', '--dry-run', '--extra-instructions', '- ask no questions'], status: 2 },
    { args: ['ingest', 'mathematics', 'paper.md', '--dry-run', '--output-details', 'into the folder wikis/mathematics/examples/ as a review draft'], status: 2 },
    { args: ['ingest', 'euclidean_geometry', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--dry-run', '--reasoning-log', 'temp/ingest-log.json'], status: 0, shape: 'text' },
    { args: ['ingest', 'euclidean_geometry', '--dry-run'], status: 0, shape: 'text' },
    { args: ['ingest', 'euclidean_geometry'], status: 2 },
    { args: ['ingest', 'nosuchwiki', 'x.md', '--dry-run'], status: 2 },
    { args: ['ingest', 'euclidean_geometry', 'no-such-file.md', '--dry-run'], status: 2 },
    { args: ['update_perspective', 'euclidean_geometry', 'instruction.md', '--dry-run'], status: 2 },
    { args: ['update_perspective', 'euclidean_geometry', 'etc/instructions/update-perspective-of-consideration.j2', '--dry-run'], status: 0, shape: 'text' },
    { args: ['update_perspective', 'euclidean_geometry', 'etc/instructions/update-perspective-of-consideration.j2', '--dry-run', '--model', 'other/model'], status: 0, shape: 'text' },
    { args: ['update_perspective', 'nosuchwiki', 'etc/instructions/update-perspective-of-consideration.j2', '--dry-run'], status: 2 },
    { args: ['update_perspective', 'euclidean_geometry', 'no-such-file.md', '--dry-run'], status: 2 },
  ]);
});

test('wiki-ctl: create_wiki in temp roots (stdout, exit codes, tree)', () => {
  const root = mkdtempSync(join(tmpdir(), 'wiki-ctl-'));
  try {
    mkdirSync(join(root, 'etc'), { recursive: true });
    mkdirSync(join(root, 'wikis'), { recursive: true });
    cpSync(join(REPO, 'etc/wiki-template'), join(root, 'etc/wiki-template'), { recursive: true });
    const first = runNode(WIKI_JS, ['create_wiki', 'demo_wiki', '--root', root]);
    assert.equal(first.status, 0, first.stderr);
    assert.match(first.stdout, /created wiki 'demo_wiki' at /);
    assert.match(first.stdout, /etc\/wiki-template/);
    assert.deepEqual(
      listTreeRelative(join(root, 'wikis/demo_wiki')),
      listTreeRelative(join(REPO, 'etc/wiki-template'))
    );
    const second = runNode(WIKI_JS, ['create_wiki', 'demo_wiki', '--root', root]);
    assert.equal(second.status, 2);
    assert.match(second.stderr, /already exists/);
    const bad = runNode(WIKI_JS, ['create_wiki', 'bad/name', '--root', root]);
    assert.equal(bad.status, 2);
    assert.match(bad.stderr, /invalid wiki name/);
    const noRoot = runNode(WIKI_JS, ['create_wiki', 'other', '--root', join(root, 'no-such')]);
    assert.equal(noRoot.status, 2);
    assert.match(noRoot.stderr, /wikis\/' folder under root|no 'wikis\/'/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('wiki-ctl: lint (stdout + exit codes)', { timeout: 240000 }, () => {
  for (const wiki of ['meta_ontology', 'meta_ontology_self_consistency']) {
    rmSync(SCHEMA_REPORT, { force: true });
    const result = runNode(WIKI_JS, ['lint', wiki], { timeout: 120000 });
    assert.equal(result.status, 0, `lint ${wiki} failed:\n${result.stderr.slice(-500)}`);
    assert.match(result.stdout, new RegExp(`lint '${wiki}': 0 findings$`, 'm'));
    assert.match(result.stdout, /^probe_corpus: \d+ findings/m);
    assert.match(result.stdout, /^probe_item_spec: \d+ findings/m);
    assert.match(result.stdout, /^probe_sat: \d+ unsatisfiable \(classes \+ instances\)$/m);
  }
  rmSync(SCHEMA_REPORT, { force: true });
  const missing = runNode(WIKI_JS, ['lint', 'nosuchwiki']);
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /not found under/);
});

test('wiki-ctl: usage errors exit 2', () => {
  for (const args of [
    ['nosuchcommand'],
    ['diff_file'],
    ['diff_file', '--left-file', 'wikis/euclidean_geometry/examples/001-i1-equilateral.yaml', '--right-file', 'wikis/euclidean_geometry/examples/004-i47-pythagorean.yaml'],
    ['get_perspective', '--format', 'yaml'],
    ['ingest', '--auto', 'euclidean_geometry'],
  ]) {
    const result = runNode(WIKI_JS, args);
    assert.equal(result.status, 2, `[${args.join(' ')}]: exit code`);
  }
});

function listTreeRelative(dir) {
  const out = [];
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name);
    out.push(relative(dir, full));
    if (statSync(full).isDirectory()) {
      out.push(...listTreeRelative(full));
    }
  }
  return out.sort();
}
