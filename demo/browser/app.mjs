import { MemoryFileSource } from '../../lib/file-source.mjs';
import { buildOverviewGraphData, buildPagePieces, VIS_NETWORK_SRC, VIS_NETWORK_INTEGRITY } from '../../lib/wiki-web.mjs';
import { pageMarkup, initOverviewPage } from '../../lib/wiki-web-page.mjs';

async function main() {
  const loading = document.getElementById('demo-loading');
  const errorBox = document.getElementById('demo-error');
  let manifest;
  try {
    const response = await fetch('corpus-manifest.json');
    if (!response.ok) {
      throw new Error(`cannot fetch corpus-manifest.json: ${response.status}`);
    }
    manifest = await response.json();
  } catch (e) {
    loading.hidden = true;
    errorBox.hidden = false;
    errorBox.textContent = `Build the manifest first: npm run demo:manifest (${e.message})`;
    return;
  }
  const source = new MemoryFileSource(manifest.files);
  const built = buildOverviewGraphData(manifest.config, source, () => {});
  const pieces = buildPagePieces(built.graphData, built.namespaceColors, built.relationStyles);
  const markup = pageMarkup({
    title: built.uiText.en.title,
    headScripts: [
      `<script src="${VIS_NETWORK_SRC}" integrity="${VIS_NETWORK_INTEGRITY}" crossorigin="anonymous"></script>`,
    ],
    legendItems: pieces.legendItems,
    relLegend: pieces.relLegend,
    checkboxes: pieces.checkboxes,
    possibleCheckboxes: pieces.possibleCheckboxes,
  });
  document.open();
  document.write(markup);
  document.close();
  initOverviewPage({
    uiText: built.uiText,
    relLabelTranslations: Object.fromEntries(built.graphData.edges.filter((e) => !e.possible).map((e) => [e.label, e.labels.ru])),
    possibleRelLabelTranslations: Object.fromEntries(built.graphData.edges.filter((e) => e.possible).map((e) => [e.label, e.labels.ru])),
    relTypeLabels: Object.fromEntries(built.graphData.relation_types.map((rt) => [rt, { en: rt, ru: built.relationTranslations[rt] !== undefined ? built.relationTranslations[rt] : rt }])),
    nodeCount: built.graphData.nodes.length,
    edgeCount: built.graphData.edges.length,
    nodes: built.graphData.nodes,
    edges: built.graphData.edges,
  });
}

main();
