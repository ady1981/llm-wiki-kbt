import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dumpYaml, LiteralString, parseYaml } from '../lib/yaml-io.mjs';

const PYTHON = process.env.PYTHON || 'python3';

const L = (s) => new LiteralString(s);

const FIXTURES = [
  { name: 'literal block', js: { description: L('line1\nline2\n') } },
  { name: 'empty literal block', js: { description: L('') } },
  { name: 'literal block without trailing newline', js: { description: L('no trailing nl') } },
  {
    name: 'strings needing quotes',
    js: {
      a: 'true', b: '123', c: 'null', d: 'yes', e: '', f: 'ok', g: 'has: colon',
      h: '#hash', i: '- dash', j: 'a: b', k: 'word # c', l: '~', m: '0x1A',
      n: '1.5', o: '.inf', p: 'Q35120', q: 'on', r: 'N', s: '1:30',
    },
  },
  {
    name: 'nested structures',
    js: {
      name: 'x', meta: {}, schema: ['a', 'b'], list: [{ n: 1 }, { n: 2 }],
      empty: [], deep: { a: { b: { c: 'd' } } },
    },
  },
  { name: 'plain folding at width 80', js: { definition: 'word '.repeat(20).slice(0, -1) } },
  { name: 'plain folding nested', js: { x: { definition: 'word '.repeat(20).slice(0, -1) } } },
  { name: 'single-quoted folding', js: { definition: "it's ".repeat(15).slice(0, -1) + ' ' } },
  { name: 'unicode plain', js: { name: 'сущность — графа →' } },
  { name: 'nested maps', js: { ID: 'ID attribute', ess: { wid: { entity: { ID: 'Q35120' } } } } },
  { name: 'whitespace and escapes', js: { a: ' x ', b: 'x\twith\ttab', c: 'x\\y', d: '"quoted"', e: "'single'" } },
  { name: 'scalars', js: { t: true, f: false, n: null, i: 42, neg: -7, fl: 0.5 } },
  { name: 'multiline plain becomes quoted', js: { a: 'x\ny' } },
  { name: 'folding inside a list item mapping', js: [{ d: 'word '.repeat(20).slice(0, -1) }] },
  { name: 'root list', js: ['b', 'a'] },
  { name: 'literal block nested', js: { deep: { note: L('a\nb\n') } } },
  { name: 'long key', js: { k: 'word '.repeat(22).slice(0, -1) } },
  {
    name: 'mixed depth',
    js: { deep: { arr: [{ n: 1, d: 'word '.repeat(22).slice(0, -1) }] } },
  },
  { name: 'empty collections nested', js: { z: [{}, []], w: { nested: [{ deep: [{ x: 'y' }] }] } } },
];

const PY_HARNESS = `
import json, sys, yaml
class LiteralStr(str):
    pass
yaml.add_representer(LiteralStr, lambda dumper, value: dumper.represent_scalar(
    "tag:yaml.org,2002:str", str(value), style="|"), Dumper=yaml.SafeDumper)
def revive(pairs):
    out = {}
    for key, item in pairs:
        if isinstance(item, dict) and item.get("__literal__") is not None:
            out[key] = LiteralStr(item["__literal__"])
        else:
            out[key] = item if not isinstance(item, dict) else revive(item.items())
    return out
value = json.loads(sys.stdin.read(), object_pairs_hook=revive)
sys.stdout.write(yaml.safe_dump(value, allow_unicode=True, sort_keys=False,
    default_flow_style=False))
`;

function serializeFixture(value) {
  return JSON.stringify(value, (key, item) => {
    if (item instanceof LiteralString) {
      return { __literal__: item.text };
    }
    return item;
  });
}

test('dumpYaml fixtures are byte-identical to PyYAML safe_dump', () => {
  for (const fixture of FIXTURES) {
    const result = spawnSync(PYTHON, ['-c', PY_HARNESS], {
      input: serializeFixture(fixture.js),
      encoding: 'utf8',
    });
    assert.equal(result.status, 0, `${fixture.name}: python harness failed: ${result.stderr}`);
    const expected = result.stdout;
    const actual = dumpYaml(fixture.js);
    assert.equal(actual, expected, `fixture '${fixture.name}' differs`);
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
