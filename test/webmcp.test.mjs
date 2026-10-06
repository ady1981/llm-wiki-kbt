import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { NodeFileSource } from '../lib/node-file-source.mjs';
import * as core from '../lib/wiki-corpus-core.mjs';
import { registerOverviewWebMcp } from '../lib/wiki-web-page.mjs';
import { buildPageCorpus } from '../wikis/meta_ontology/generated/overview-viz/generate-graph.mjs';

const REPO = resolve(fileURLToPath(import.meta.url), '../..');
const ENTITY_CLI = join(REPO, 'etc/entity-ctl.mjs');
const RELATION_CLI = join(REPO, 'etc/relation-ctl.mjs');

function join(...parts) {
  return parts.join('/');
}

function cliJson(cli, args) {
  const result = spawnSync(process.execPath, [cli, ...args, '--format', 'json'], {
    cwd: REPO,
    encoding: 'utf8',
    timeout: 60000,
  });
  assert.equal(result.status, 0, `${cli} ${args.join(' ')} failed: ${result.stderr}`);
  return JSON.parse(result.stdout);
}

const TOOL_NAMES = [
  'expand', 'get_classes', 'is_class', 'get_relations', 'entity_diff', 'relation_diff',
  'search_entities', 'get_entity_details', 'focus_entity',
  'create_wiki', 'ingest', 'update_perspective', 'lint',
];

const CORPUS_TOOLS = ['expand', 'get_classes', 'is_class', 'get_relations', 'entity_diff', 'relation_diff'];
const STUB_TOOLS = ['create_wiki', 'ingest', 'update_perspective', 'lint'];

class CapturingHost {
  constructor() {
    this.tools = [];
    this.options = [];
  }

  async registerTool(tool, options) {
    this.tools.push(tool);
    this.options.push(options);
  }

  byName(name) {
    return this.tools.find((t) => t.name === name);
  }

  async execute(name, input) {
    const tool = this.byName(name);
    assert.ok(tool, `tool ${name} is registered`);
    return tool.execute(input, {});
  }
}

const PAGE_API_STUB = {
  currentLang: () => 'en',
  focusEntity: () => true,
  searchNodes: () => [],
  entityDetails: () => null,
};

function stubPageApi() {
  return {
    currentLang: () => 'en',
    focusEntity: (name) => name === 'entity',
    searchNodes: (query) => query === 'ent' ? [{ name: 'entity', namespace: 'meta', schema: 'NSEntity_schema' }] : [],
    entityDetails: (name) => name === 'entity' ? { name: 'entity' } : null,
  };
}

async function registeredCorpus() {
  const source = new NodeFileSource();
  const corpus = buildPageCorpus(source, REPO, 'meta_ontology');
  const host = new CapturingHost();
  const tools = await registerOverviewWebMcp(host, corpus, stubPageApi(), {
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
  return { host, tools, corpus };
}

test('registerOverviewWebMcp registers 13 tools with names, schemas and annotations', async () => {
  const { host, tools } = await registeredCorpus();
  assert.deepEqual(tools.map((t) => t.name).sort(), [...TOOL_NAMES].sort());
  assert.equal(host.tools.length, 13);
  for (const tool of tools) {
    assert.equal(typeof tool.description, 'string', `${tool.name} has a description`);
    assert.equal(tool.inputSchema.type, 'object', `${tool.name} has an object input schema`);
    assert.ok(Array.isArray(tool.inputSchema.required) && tool.inputSchema.required.length > 0, `${tool.name} declares required inputs`);
    assert.equal(typeof tool.execute, 'function', `${tool.name} has an execute function`);
    assert.equal(tool.annotations.readOnlyHint, CORPUS_TOOLS.includes(tool.name) || tool.name === 'search_entities' || tool.name === 'get_entity_details', `${tool.name} readOnlyHint`);
  }
  assert.equal(host.byName('focus_entity').annotations.readOnlyHint, false);
  for (const name of STUB_TOOLS) {
    assert.equal(host.byName(name).annotations.readOnlyHint, false, `${name} stub is not read-only`);
  }
});

test('the in-page corpus tools equal the repository CLI outputs on real meta_ontology data', async () => {
  const { host } = await registeredCorpus();
  const fixtures = [
    { tool: 'expand', args: ['expand', 'entity'], input: { entity: 'entity' } },
    { tool: 'expand', args: ['expand', 'phenomenon'], input: { entity: 'phenomenon' } },
    { tool: 'expand', args: ['expand', 'aspect', '--wiki', 'meta_ontology'], input: { entity: 'aspect', wiki: 'meta_ontology' } },
    { tool: 'expand', args: ['expand', 'law', '--wiki', 'meta_ontology'], input: { entity: 'law', wiki: 'meta_ontology' } },
    { tool: 'expand', args: ['expand', 'hypothesis'], input: { entity: 'hypothesis' } },
    { tool: 'get_classes', args: ['get_classes', 'phenomenon'], input: { entity: 'phenomenon' } },
    { tool: 'get_classes', args: ['get_classes', 'entity'], input: { entity: 'entity' } },
    { tool: 'get_classes', args: ['get_classes', 'aspect'], input: { entity: 'aspect' } },
    { tool: 'is_class', args: ['is_class', 'entity'], input: { entity: 'entity' } },
    { tool: 'is_class', args: ['is_class', 'phenomenon'], input: { entity: 'phenomenon' } },
    { tool: 'get_relations', args: ['get_relations', 'aspect'], input: { entity: 'aspect' } },
    { tool: 'get_relations', args: ['get_relations', 'entity'], input: { entity: 'entity' } },
    { tool: 'get_relations', args: ['get_relations', 'proposition', '--wiki', 'meta_ontology'], input: { entity: 'proposition', wiki: 'meta_ontology' } },
    { tool: 'entity_diff', args: ['diff', 'entity', 'abstract'], input: { left: 'entity', right: 'abstract' } },
    { tool: 'entity_diff', args: ['diff', 'phenomenon', 'aspect', '--wiki', 'meta_ontology'], input: { left: 'phenomenon', right: 'aspect', wiki: 'meta_ontology' } },
    { tool: 'relation_diff', args: ['diff', 'abstract subclassOf entity', 'accidental attribute subclassOf attribute', '--wiki', 'meta_ontology'], input: { left: 'abstract subclassOf entity', right: 'accidental attribute subclassOf attribute', wiki: 'meta_ontology' } },
    { tool: 'relation_diff', args: ['diff', 'aspect conceptuallyContainedIn perspective of consideration', 'conceptual framework conceptuallyContainedIn research', '--wiki', 'meta_ontology'], input: { left: 'aspect conceptuallyContainedIn perspective of consideration', right: 'conceptual framework conceptuallyContainedIn research', wiki: 'meta_ontology' } },
  ];
  for (const fixture of fixtures) {
    const cli = fixture.tool === 'relation_diff' ? RELATION_CLI : ENTITY_CLI;
    const expected = cliJson(cli, fixture.args);
    const actual = await host.execute(fixture.tool, fixture.input);
    assert.deepEqual(actual, expected, `${fixture.tool} ${JSON.stringify(fixture.input)} differs from the CLI output`);
  }
});

test('the in-page corpus tools report unknown entities with clear error text', async () => {
  const { host } = await registeredCorpus();
  await assert.rejects(host.execute('expand', { entity: 'no such entity' }), (e) => {
    assert.ok(e.message.includes("entity 'no such entity'"), `error text mentions the entity: ${e.message}`);
    return true;
  });
  await assert.rejects(host.execute('get_classes', { entity: 'no such entity' }), /no such entity/);
  await assert.rejects(host.execute('expand', {}), /'entity' is required/);
  await assert.rejects(host.execute('entity_diff', { left: 'entity' }), /'right' is required/);
});

test('the stub tools return the not-implemented text with the exact CLI pointers', async () => {
  const { host } = await registeredCorpus();
  const createWiki = await host.execute('create_wiki', { wiki_name: 'physics' });
  assert.match(createWiki, /^not implemented yet on this page; run the repository CLI: \.\/etc\/wiki-ctl\.mjs create_wiki 'physics'$/);
  const ingest = await host.execute('ingest', { wiki_name: 'physics' });
  assert.match(ingest, /^not implemented yet on this page; run the repository CLI: \.\/etc\/wiki-ctl\.mjs ingest 'physics'$/);
  const ingestFile = await host.execute('ingest', { wiki_name: 'physics', content_filepath: 'notes.md' });
  assert.match(ingestFile, /^not implemented yet on this page; run the repository CLI: \.\/etc\/wiki-ctl\.mjs ingest 'physics' 'notes\.md'$/);
  const updatePerspective = await host.execute('update_perspective', { wiki_name: 'physics', instruction_filepath: 'instruction.md' });
  assert.match(updatePerspective, /^not implemented yet on this page; run the repository CLI: \.\/etc\/wiki-ctl\.mjs update_perspective 'physics' 'instruction\.md'$/);
  const lint = await host.execute('lint', { wiki_name: 'physics' });
  assert.match(lint, /^not implemented yet on this page; run the repository CLI: \.\/etc\/wiki-ctl\.mjs lint 'physics'$/);
});

test('the page-native tools act through the pageApi', async () => {
  const { host } = await registeredCorpus();
  const search = await host.execute('search_entities', { query: 'ent' });
  assert.deepEqual(search, [{ name: 'entity', namespace: 'meta', schema: 'NSEntity_schema' }]);
  const details = await host.execute('get_entity_details', { name: 'entity' });
  assert.deepEqual(details, { name: 'entity' });
  const focus = await host.execute('focus_entity', { name: 'entity' });
  assert.equal(focus, 'focused: entity');
  await assert.rejects(host.execute('get_entity_details', { name: 'no such entity' }), /not rendered on this page/);
  await assert.rejects(host.execute('focus_entity', { name: 'no such entity' }), /not rendered on this page/);
});

test('a null host is a silent no-op', async () => {
  const result = await registerOverviewWebMcp(null, { wikis: {} }, PAGE_API_STUB, { core: {} });
  assert.equal(result, null);
  await registerOverviewWebMcp(undefined, undefined, undefined, undefined);
});
