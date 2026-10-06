import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dumpYaml, LiteralString, parseYaml } from '../lib/yaml-io.mjs';

const PYTHON = process.env.PYTHON || 'python3';

const L = (s) => new LiteralString(s);

test('dumpYaml renders literal block scalars', () => {
  assert.equal(dumpYaml({ description: L('line1\nline2\n') }), 'description: |\n  line1\n  line2\n');
  assert.equal(dumpYaml({ description: L('no trailing nl') }), 'description: |-\n  no trailing nl\n');
  assert.equal(dumpYaml({ deep: { note: L('a\nb\n') } }), 'deep:\n  note: |\n    a\n    b\n');
  assert.equal(dumpYaml({ description: L(' indented\n') }), 'description: |2\n   indented\n');
  assert.equal(dumpYaml({ description: L('') }), "description: ''\n");
  assert.equal(dumpYaml({ description: L('x\ty\n') }), 'description: "x\\ty\\n"\n');
  assert.equal(dumpYaml(L('a\nb\n')), '|\na\nb\n');
});

test('dumpYaml quotes strings that would resolve to another YAML 1.1 type', () => {
  assert.equal(dumpYaml({
    a: 'true', b: '123', c: 'null', d: 'yes', e: '', f: 'ok', g: 'has: colon',
    h: '#hash', i: '- dash', j: 'a: b', k: 'word # c', l: '~', m: '0x1A',
    n: '1.5', o: '.inf', p: 'Q35120', q: 'on', r: 'N', s: '1:30',
  }), "a: 'true'\nb: '123'\nc: 'null'\nd: 'yes'\ne: ''\nf: ok\ng: 'has: colon'\nh: '#hash'\ni: '- dash'\nj: 'a: b'\nk: 'word # c'\nl: '~'\nm: '0x1A'\nn: '1.5'\no: '.inf'\np: Q35120\nq: 'on'\nr: N\ns: '1:30'\n");
  assert.equal(dumpYaml({
    a: 'y', b: 'n', c: 'Y', d: 'N', e: '2001-12-15', f: '2001-12-15 2:59:43',
    g: '07', h: '1_000', i: '12:30:45', j: '.nan', k: '0o7', l: '0b101',
  }), "a: y\nb: n\nc: Y\nd: N\ne: '2001-12-15'\nf: '2001-12-15 2:59:43'\ng: '07'\nh: '1_000'\ni: '12:30:45'\nj: '.nan'\nk: 0o7\nl: '0b101'\n");
});

test('dumpYaml renders collections, scalars and unicode', () => {
  assert.equal(dumpYaml({
    name: 'x', meta: {}, schema: ['a', 'b'], list: [{ n: 1 }, { n: 2 }],
    empty: [], deep: { a: { b: { c: 'd' } } },
  }), 'name: x\nmeta: {}\nschema:\n- a\n- b\nlist:\n- n: 1\n- n: 2\nempty: []\ndeep:\n  a:\n    b:\n      c: d\n');
  assert.equal(dumpYaml({ name: 'сущность — графа →' }), 'name: сущность — графа →\n');
  assert.equal(dumpYaml({ t: true, f: false, n: null, i: 42, neg: -7, fl: 0.5 }), 't: true\nf: false\nn: null\ni: 42\nneg: -7\nfl: 0.5\n');
  assert.equal(dumpYaml(['b', 'a']), '- b\n- a\n');
});

test('dumpYaml double-quotes unprintable strings and block-folds multiline ones', () => {
  assert.equal(dumpYaml({ a: ' x ', b: 'x\twith\ttab', c: 'x\\y', d: '"quoted"', e: "'single'", f: 'a\r\nb' }),
    "a: ' x '\nb: \"x\\twith\\ttab\"\nc: x\\y\nd: '\"quoted\"'\ne: \"'single'\"\nf: \"a\\r\\nb\"\n");
  assert.equal(dumpYaml({ a: 'x\ny' }), 'a: |-\n  x\n  y\n');
  assert.equal(dumpYaml({ definition: 'word '.repeat(20).slice(0, -1) }),
    'definition: word word word word word word word word word word word word word\n  word word word word word word word\n');
});

test('dumpYaml output round-trips through parseYaml', () => {
  const values = [
    { description: L('line1\nline2\n') },
    { a: 'true', b: 'yes', c: 'y', d: '', e: 'ok', f: 'Q35120', g: '1:30', h: '12:30:45' },
    { name: 'x', meta: {}, schema: ['a', 'b'], list: [{ n: 1 }, { n: 2 }], empty: [], deep: { a: { b: { c: 'd' } } } },
    { t: true, f: false, n: null, i: 42, fl: 0.5, u: undefined },
    { u: 'x\twith\ttab', v: 'a\r\nb', w: "'single'", x: '"quoted"' },
    { a: 'x\ny' },
    ['b', 'a'],
    { s: 'сущность — графа →' },
  ];
  const expected = values.map((value) => JSON.parse(JSON.stringify(value, (key, item) => {
    if (item instanceof LiteralString) {
      return item.text;
    }
    return item === undefined ? null : item;
  })));
  for (const [index, value] of values.entries()) {
    assert.deepEqual(parseYaml(dumpYaml(value)), expected[index], `round-trip of fixture ${index} differs`);
  }
});

test('parseYaml resolves PyYAML safe_load-compatible values', () => {
  const texts = [
    'a: yes',
    'b: ~',
    'c: null',
    'd: 42',
    'e: 1.5',
    'f: 0x1A',
    'g: Q35120',
    'x: |\n  line1\n  line2\n',
    'y:\n- 1\n- 2',
    'deep:\n  a:\n    b: c',
    's: it\'s a "test"',
  ];
  for (const text of texts) {
    const result = spawnSync(PYTHON, ['-c', `
import json, sys, yaml
sys.stdout.write(json.dumps(yaml.safe_load(sys.stdin.read()), ensure_ascii=False))
`], { input: text, encoding: 'utf8' });
    assert.equal(result.status, 0, `python harness failed: ${result.stderr}`);
    assert.deepEqual(parseYaml(text), JSON.parse(result.stdout), `parse of ${JSON.stringify(text)} differs`);
  }
});
