import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import * as core from '../lib/wiki-corpus-core.mjs';
import { registerOverviewWebMcp } from '../lib/wiki-web-page.mjs';

const REPO = resolve(fileURLToPath(import.meta.url), '../..');
const MANIFEST = resolve(REPO, 'demo/browser/corpus-manifest.json');

class CapturingHost {
  constructor() {
    this.tools = [];
  }

  async registerTool(tool) {
    this.tools.push(tool);
  }

  byName(name) {
    return this.tools.find((tool) => tool.name === name);
  }

  async execute(name, input) {
    const tool = this.byName(name);
    assert.ok(tool, `tool ${name} is registered`);
    return tool.execute(input, {});
  }
}

function pageApiStub() {
  return {
    currentLang: () => 'en',
    searchNodes: (query) => [
      { name: query, namespace: 'meta', schema: 'NSEntity_schema' },
    ],
    entityDetails: (name) => ({ name }),
    focusEntity: (name) => name === 'law',
  };
}

test('the demo manifest embeds the page corpus', () => {
  const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));
  assert.ok(manifest.corpus, 'corpus is present');
  assert.ok(manifest.corpus.wikis.meta_ontology, 'primary wiki is present');
  assert.ok(Object.keys(manifest.corpus.wikis.meta_ontology.entities).length > 0);
  assert.ok(Object.keys(manifest.corpus.wikis.meta_ontology.relations).length > 0);
  assert.ok(Object.keys(manifest.corpus.wikis.meta_ontology.registry).length > 0);
  assert.ok(manifest.files && Object.keys(manifest.files).length > 0);
});

test('the demo corpus backs the in-page WebMCP tools', async () => {
  const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));
  const host = new CapturingHost();
  const tools = await registerOverviewWebMcp(host, manifest.corpus, pageApiStub(), {
    core: {
      buildExpanded: core.buildExpanded,
      getClasses: core.getClasses,
      isClassResult: core.isClassResult,
      outgoingRelations: core.outgoingRelations,
      entityDiff: core.entityDiff,
      relationDiff: core.relationDiff,
      scopedSubclassMap: core.scopedSubclassMap,
    },
  });

  assert.equal(tools.length, 13);
  assert.deepEqual(
    tools.map((tool) => tool.name).sort(),
    [
      'create_wiki', 'entity_diff', 'expand', 'focus_entity', 'get_classes',
      'get_entity_details', 'get_relations', 'ingest', 'is_class', 'lint',
      'relation_diff', 'search_entities', 'update_perspective',
    ],
  );

  const classes = await host.execute('get_classes', { entity: 'phenomenon' });
  assert.ok(Array.isArray(classes));
  assert.ok(classes.includes('entity'));

  const focused = await host.execute('focus_entity', { name: 'law' });
  assert.equal(focused, 'focused: law');
  await assert.rejects(host.execute('focus_entity', { name: 'no such entity' }), /not rendered on this page/);
});
