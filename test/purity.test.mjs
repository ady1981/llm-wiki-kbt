import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = resolve(fileURLToPath(import.meta.url), '../..');
const INLINE_MODULES = ['wiki-corpus-core.mjs', 'wiki-web-page.mjs'];

function libFiles() {
  const dir = join(REPO, 'lib');
  return readdirSync(dir).filter((f) => f.endsWith('.mjs')).map((f) => join(dir, f));
}

function importsOf(source) {
  const out = [];
  const re = /from\s+['"]([^'"]+)['"]/g;
  let match;
  while ((match = re.exec(source)) !== null) {
    out.push(match[1]);
  }
  return out;
}

test('the isomorphic lib modules import no node: builtins (node-file-source excepted)', () => {
  for (const file of libFiles()) {
    const source = readFileSync(file, 'utf8');
    const imports = importsOf(source);
    const nodeImports = imports.filter((i) => i.startsWith('node:'));
    if (file.endsWith('node-file-source.mjs')) {
      assert.ok(nodeImports.length > 0, 'the node adapter imports node: builtins');
    } else {
      assert.deepEqual(nodeImports, [], `${file} imports node: builtins`);
    }
  }
});

test('the inlined modules obey the inline-discipline contract', () => {
  for (const name of INLINE_MODULES) {
    const file = join(REPO, 'lib', name);
    const source = readFileSync(file, 'utf8');
    assert.deepEqual(importsOf(source), [], `${name} has zero imports`);
    assert.ok(!/^\s*import\b/m.test(source), `${name} has no import statements`);
    assert.ok(!source.includes('import('), `${name} has no dynamic imports`);
    assert.ok(!/\bexport\s+default\b/.test(source), `${name} has no default export`);
    for (const match of source.matchAll(/^export\s+(?!(?:async\s+)?function\b|const\b|class\b)(.+)$/gm)) {
      assert.fail(`${name} has a non-inlineable top-level export: export ${match[1]}`);
    }
  }
});

test('the stripped inlined module sources parse as plain script code', () => {
  for (const name of INLINE_MODULES) {
    const source = readFileSync(join(REPO, 'lib', name), 'utf8');
    const stripped = source.replace(/^export\s+/gm, '');
    assert.doesNotThrow(() => {
      new Function(stripped);
    }, `${name} stripped of export prefixes parses as a function body`);
    assert.ok(!stripped.includes('\nexport '), `${name} has no export statements left after stripping`);
  }
});

function makeStubElement(tag) {
  const listeners = {};
  const element = {
    tagName: tag,
    children: [],
    style: {},
    dataset: {},
    classList: {
      _set: new Set(),
      add(c) { this._set.add(c); },
      remove(c) { this._set.delete(c); },
      toggle(c, force) { if (force === undefined) { this._set.has(c) ? this._set.delete(c) : this._set.add(c); } else if (force) { this._set.add(c); } else { this._set.delete(c); } },
      contains(c) { return this._set.has(c); }
    },
    textContent: '',
    innerHTML: '',
    value: '',
    placeholder: '',
    checked: false,
    addEventListener(type, fn) { (listeners[type] || (listeners[type] = [])).push(fn); },
    dispatch(type, event) { for (const fn of listeners[type] || []) fn(event); },
    appendChild(child) { this.children.push(child); return child; },
    removeChild(child) { const i = this.children.indexOf(child); if (i >= 0) this.children.splice(i, 1); return child; },
    select() {},
    get firstChild() { return this.children[0] || null; }
  };
  return element;
}

function makeStubDocument() {
  const elements = new Map();
  const doc = {
    documentElement: makeStubElement('html'),
    createElement(tag) { return makeStubElement(tag); },
    getElementById(id) {
      if (!elements.has(id)) {
        elements.set(id, makeStubElement('div'));
      }
      return elements.get(id);
    },
    querySelectorAll() { return []; },
    body: makeStubElement('body'),
    addEventListener() {}
  };
  return doc;
}

class StubDataSet {
  constructor(items) {
    this.items = items ? [...items] : [];
    this.updates = [];
  }

  update(entries) {
    this.updates.push(entries);
    for (const entry of Array.isArray(entries) ? entries : [entries]) {
      const i = this.items.findIndex((x) => x.id === entry.id);
      if (i === -1) {
        this.items.push(entry);
      } else {
        this.items[i] = { ...this.items[i], ...entry };
      }
    }
  }
}

class StubNetwork {
  constructor(container, data, options) {
    this.container = container;
    this.data = data;
    this.options = options;
    this.handlers = {};
    this.fitCalls = 0;
  }

  fit() { this.fitCalls += 1; }

  on(event, fn) { (this.handlers[event] || (this.handlers[event] = [])).push(fn); }
}

test('initOverviewPage runs against a stubbed DOM and vis and returns the pageApi', async () => {
  const document = makeStubDocument();
  globalThis.document = document;
  globalThis.vis = { DataSet: StubDataSet, Network: StubNetwork };
  try {
    const { initOverviewPage } = await import('../lib/wiki-web-page.mjs');
    const nodes = [
      {
        id: 'entity', label: 'entity(1)', labels: { en: 'entity(1)', ru: 'сущность(1)' },
        x: 0, y: 0, fixed: { x: true, y: true },
        color: { background: '#4A90D9', border: '#4A90D9', highlight: { background: '#4A90D9', border: '#000' } },
        shape: 'box', font: { color: '#FFFFFF', size: 14 }, margin: 10,
        schema: 'NSEntity_schema', namespace: 'meta',
        names: { en: 'entity', ru: 'сущность' },
        definitions: { en: 'The root.', ru: 'Корень.' },
        descriptions: { en: '- the root', ru: '- корень' },
        essentialAttributes: {}, accidentalAttributes: {}, meta: {}, essentialFeatures: {},
        relationsOut: [], relationsIn: [], subclassCount: 1, partCount: 0, instanceCount: 0
      }
    ];
    const pageApi = initOverviewPage({
      uiText: {
        en: { title: 'T', nodes: 'Nodes', edges: 'Edges', searchPlaceholder: 'Search entity...', schema: 'Schema', namespace: 'Namespace', subclasses: 'Subclasses', parts: 'Parts', instances: 'Instances', definition: 'Definition', description: 'Description', essentialAttributes: 'Essential Attributes', accidentalAttributes: 'Accidental Attributes', meta: 'Meta', essentialFeatures: 'Essential Features', outgoingRelations: 'Outgoing Relations', incomingRelations: 'Incoming Relations', focus: 'Focus:', clearFocus: 'x', possibleRelation: 'pr', possibleRelationPlural: 'prs', copied: 'Copied!', copyFailed: 'Copy failed', copySummary: 'Copy summary' },
        ru: { title: 'Т', nodes: 'Узлы', edges: 'Связи', searchPlaceholder: 'Поиск...', schema: 'Схема', namespace: 'Пространство', subclasses: 'Подклассы', parts: 'Части', instances: 'Экземпляры', definition: 'Определение', description: 'Описание', essentialAttributes: 'Сущ. признаки', accidentalAttributes: 'Случ. признаки', meta: 'Мета', essentialFeatures: 'Сущ. признаки', outgoingRelations: 'Исходящие', incomingRelations: 'Входящие', focus: 'Фокус:', clearFocus: 'x', possibleRelation: 'во', possibleRelationPlural: 'во', copied: 'Скопировано!', copyFailed: 'Ошибка', copySummary: 'Копировать' }
      },
      relLabelTranslations: { subclassOf: 'subclassOf' },
      possibleRelLabelTranslations: {},
      relTypeLabels: { subclassOf: { en: 'subclassOf', ru: 'subclassOf' } },
      nodeCount: 1,
      edgeCount: 0,
      nodes,
      edges: []
    });
    assert.equal(pageApi.currentLang(), 'en');
    assert.equal(pageApi.focusEntity('entity'), true);
    assert.equal(pageApi.focusEntity('no such entity'), false);
    assert.deepEqual(pageApi.searchNodes('ent'), [{ name: 'entity', namespace: 'meta', schema: 'NSEntity_schema' }]);
    assert.deepEqual(pageApi.searchNodes('су', undefined, 'ru'), [{ name: 'entity', namespace: 'meta', schema: 'NSEntity_schema' }]);
    const details = pageApi.entityDetails('entity');
    assert.equal(details.name, 'entity');
    assert.equal(details.schema, 'NSEntity_schema');
    assert.equal(pageApi.entityDetails('no such entity', 'en'), null);
    const ruDetails = pageApi.entityDetails('entity', 'ru');
    assert.equal(ruDetails.name, 'сущность');
    assert.equal(ruDetails.definition, 'Корень.');
  } finally {
    delete globalThis.document;
    delete globalThis.vis;
  }
});

test('package.json and the .nvmrc declare Node 24 and the exports', () => {
  const pkg = JSON.parse(readFileSync(join(REPO, 'package.json'), 'utf8'));
  assert.equal(pkg.type, 'module');
  assert.equal(pkg.engines.node, '>=24');
  assert.deepEqual(Object.keys(pkg.exports).sort(), [
    './corpus', './corpus-core', './file-source', './node-file-source', './web', './web-page', './yaml-io'
  ].sort());
  assert.equal(readFileSync(join(REPO, '.nvmrc'), 'utf8').trim(), '24.21.0');
  assert.ok(statSync(join(REPO, 'package-lock.json')).isFile(), 'package-lock.json is committed');
});
