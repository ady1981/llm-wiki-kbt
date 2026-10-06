// Node-only structural test of the overview page generator: the meta_ontology
// page builds from its config, carries the pinned WebMCP polyfill, the embedded
// corpus and the inlined page module, and stays a well-formed document (the
// former Python-vs-Node parity suite is gone with the Python generator).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { NodeFileSource } from '../lib/node-file-source.mjs';
import { generateOverviewGraph } from '../lib/wiki-web.mjs';
import { buildConfig } from '../wikis/meta_ontology/generated/overview-viz/generate-graph.mjs';

const POLYFILL_LINE = '    <script src="https://unpkg.com/@mcp-b/global@5.1.0/dist/index.iife.js" integrity="sha384-6SCSVDkGKni42bLTddH7MujSzGTsbQCs8jO6x6xJp7/K/KivSx80ZETJlKRmgbC0" crossorigin="anonymous"></script>\n';

function extractJsonArray(html, name) {
  const at = html.indexOf(`        const ${name} = `);
  assert.notEqual(at, -1, `the ${name} const line is present`);
  const end = html.indexOf('\n];\n', at);
  assert.notEqual(end, -1, `the ${name} closing bracket is present`);
  return JSON.parse(html.slice(at + `        const ${name} = `.length, end + 2));
}

test('generate-graph: meta_ontology page structure and data consts', { timeout: 120000 }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'graph-test-'));
  try {
    const jsOut = join(dir, 'index.html');
    const config = buildConfig();
    config.output_html = jsOut;
    generateOverviewGraph(config, new NodeFileSource());
    const html = readFileSync(jsOut, 'utf8');

    assert.ok(html.startsWith('<!DOCTYPE html>'), 'the document opens with the doctype');
    assert.ok(html.includes(POLYFILL_LINE), 'the pinned WebMCP polyfill line is present in the head');

    const uiTextAt = html.indexOf('        const UI_TEXT = ');
    assert.notEqual(uiTextAt, -1, 'the UI_TEXT const line is present');
    const uiTextEnd = html.indexOf('\n', uiTextAt);
    const uiText = JSON.parse(html.slice(uiTextAt + '        const UI_TEXT = '.length, uiTextEnd).replace(/;$/, ''));
    assert.equal(uiText.en.title, 'Meta-Ontology Graph');
    assert.equal(uiText.ru.title, 'Граф мета-онтологии');

    const nodes = extractJsonArray(html, 'allNodes');
    const edges = extractJsonArray(html, 'allEdges');
    assert.ok(nodes.length > 0, 'allNodes carries the graph nodes');
    assert.ok(edges.length > 0, 'allEdges carries the graph edges');

    assert.ok(html.includes('        const CORPUS = {'), 'the embedded corpus const is present');
    assert.ok(html.includes('function scopedSubclassMap('), 'the inlined corpus-core module is present');
    assert.ok(html.includes('function initOverviewPage('), 'the inlined page module is present');
    assert.ok(html.includes('const pageApi = initOverviewPage({'), 'the initOverviewPage call is present');
    assert.ok(html.includes('registerOverviewWebMcp(__webmcpHost, CORPUS, pageApi, {'), 'the guarded WebMCP registration is present');
    assert.ok(!html.includes('\nexport '), 'no export statements remain in the inlined modules');
    assert.ok(html.endsWith('    </script>\n</body>\n</html>'), 'the page tail is well-formed');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
