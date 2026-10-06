import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { NodeFileSource } from '../lib/node-file-source.mjs';
import { generateOverviewGraph } from '../lib/wiki-web.mjs';
import { buildConfig } from '../wikis/meta_ontology/generated/overview-viz/generate-graph.mjs';

const REPO = resolve(fileURLToPath(import.meta.url), '../..');
const PYTHON = process.env.PYTHON || 'python3';
const PY_GENERATOR = join(REPO, 'wikis/meta_ontology/generated/overview-viz/generate_graph.py');
const POLYFILL_LINE = '    <script src="https://unpkg.com/@mcp-b/global@5.1.0/dist/index.iife.js" integrity="sha384-6SCSVDkGKni42bLTddH7MujSzGTsbQCs8jO6x6xJp7/K/KivSx80ZETJlKRmgbC0" crossorigin="anonymous"></script>\n';

const PY_HARNESS = `
import importlib.util, pathlib, sys
spec = importlib.util.spec_from_file_location('gen', sys.argv[1])
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
mod.CONFIG['output_html'] = pathlib.Path(sys.argv[2])
mod.main()
`;

function extractConsts(html) {
  const start = html.indexOf('        const UI_TEXT = ');
  assert.notEqual(start, -1, 'the UI_TEXT const line is present');
  const edgesAt = html.indexOf('        const allEdges = ', start);
  assert.notEqual(edgesAt, -1, 'the allEdges const line is present');
  const end = html.indexOf('\n];\n', edgesAt);
  assert.notEqual(end, -1, 'the allEdges closing bracket is present');
  return html.slice(start, end + '\n];\n'.length);
}

function extractJsonArray(html, name) {
  const at = html.indexOf(`        const ${name} = `);
  assert.notEqual(at, -1, `the ${name} const line is present`);
  const end = html.indexOf('\n];\n', at);
  return JSON.parse(html.slice(at + `        const ${name} = `.length, end + 2));
}

test('generate-graph parity: head/markup/CSS and data consts are byte-identical', { timeout: 120000 }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'graph-parity-'));
  try {
    const pyOut = join(dir, 'py-index.html');
    const jsOut = join(dir, 'js-index.html');
    const py = spawnSync(PYTHON, ['-c', PY_HARNESS, PY_GENERATOR, pyOut], {
      cwd: REPO,
      encoding: 'utf8',
      timeout: 90000,
    });
    assert.equal(py.status, 0, `python generator failed: ${py.stderr}`);
    const config = buildConfig();
    config.output_html = jsOut;
    generateOverviewGraph(config, new NodeFileSource());
    const pyHtml = readFileSync(pyOut, 'utf8');
    const jsHtml = readFileSync(jsOut, 'utf8');

    const pyHead = pyHtml.split('        const UI_TEXT = ')[0];
    const jsHead = jsHtml.replace(POLYFILL_LINE, '').split('        const UI_TEXT = ')[0];
    assert.equal(jsHead, pyHead, 'head/markup/CSS differ (beyond the pinned polyfill line)');
    assert.ok(jsHtml.includes(POLYFILL_LINE), 'the pinned WebMCP polyfill line is present in the head');

    assert.equal(extractConsts(jsHtml), extractConsts(pyHtml), 'the data consts differ');

    assert.deepEqual(extractJsonArray(jsHtml, 'allNodes'), extractJsonArray(pyHtml, 'allNodes'), 'allNodes differ');
    assert.deepEqual(extractJsonArray(jsHtml, 'allEdges'), extractJsonArray(pyHtml, 'allEdges'), 'allEdges differ');

    assert.ok(jsHtml.includes('        const CORPUS = {'), 'the embedded corpus const is present');
    assert.ok(jsHtml.includes('function scopedSubclassMap('), 'the inlined corpus-core module is present');
    assert.ok(jsHtml.includes('function initOverviewPage('), 'the inlined page module is present');
    assert.ok(jsHtml.includes('const pageApi = initOverviewPage({'), 'the initOverviewPage call is present');
    assert.ok(jsHtml.includes('registerOverviewWebMcp(__webmcpHost, CORPUS, pageApi, {'), 'the guarded WebMCP registration is present');
    assert.ok(!jsHtml.includes('\nexport '), 'no export statements remain in the inlined modules');
    assert.ok(jsHtml.endsWith('    </script>\n</body>\n</html>'), 'the page tail is well-formed');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
