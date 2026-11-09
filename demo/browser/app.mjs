import { MemoryFileSource } from '../../lib/file-source.mjs';
import { buildOverviewGraphData, buildPagePieces, VIS_NETWORK_SRC, VIS_NETWORK_INTEGRITY } from '../../lib/wiki-web.mjs';
import { pageMarkup, initOverviewPage, registerOverviewWebMcp } from '../../lib/wiki-web-page.mjs';
import * as corpusCore from '../../lib/wiki-corpus-core.mjs';

const RELAY_EMBED_SRC = 'https://cdn.jsdelivr.net/npm/@mcp-b/webmcp-local-relay@5.1.0/dist/browser/embed.js';

async function main() {
  const loading = document.getElementById('demo-loading');
  const errorBox = document.getElementById('demo-error');
  function showError(message) {
    if (errorBox && errorBox.isConnected) {
      loading.hidden = true;
      errorBox.hidden = false;
      errorBox.textContent = message;
    } else {
      console.error(message);
    }
  }
  let manifest;
  try {
    const response = await fetch('corpus-manifest.json');
    if (!response.ok) {
      throw new Error(`cannot fetch corpus-manifest.json: ${response.status}`);
    }
    manifest = await response.json();
  } catch (e) {
    showError(`Build the manifest first: npm run demo:manifest (${e.message})`);
    return;
  }
  try {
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
    const parsed = new DOMParser().parseFromString(markup, 'text/html');
    document.head.replaceChildren(...parsed.head.children);
    document.body.replaceChildren(...parsed.body.children);
    const pageApi = initOverviewPage({
      uiText: built.uiText,
      relLabelTranslations: Object.fromEntries(built.graphData.edges.filter((e) => !e.possible).map((e) => [e.label, e.labels.ru])),
      possibleRelLabelTranslations: Object.fromEntries(built.graphData.edges.filter((e) => e.possible).map((e) => [e.label, e.labels.ru])),
      relTypeLabels: Object.fromEntries(built.graphData.relation_types.map((rt) => [rt, { en: rt, ru: built.relationTranslations[rt] !== undefined ? built.relationTranslations[rt] : rt }])),
      nodeCount: built.graphData.nodes.length,
      edgeCount: built.graphData.edges.length,
      nodes: built.graphData.nodes,
      edges: built.graphData.edges,
    });

    const host = document.modelContext || navigator.modelContext;
    if (host) {
      if (!manifest.corpus) {
        throw new Error('corpus-manifest.json has no corpus; run npm run demo:manifest');
      }
      await registerOverviewWebMcp(host, manifest.corpus, pageApi, {
        core: {
          buildExpanded: corpusCore.buildExpanded,
          getClasses: corpusCore.getClasses,
          isClassResult: corpusCore.isClassResult,
          outgoingRelations: corpusCore.outgoingRelations,
          entityDiff: corpusCore.entityDiff,
          relationDiff: corpusCore.relationDiff,
          scopedSubclassMap: corpusCore.scopedSubclassMap,
        },
      });

      // The relay widget reads document.modelContext directly. It must be
      // injected after the body replacement and page initialization above.
      const relayScript = document.createElement('script');
      relayScript.src = RELAY_EMBED_SRC;
      document.body.appendChild(relayScript);
    }
  } catch (e) {
    showError(`Demo failed: ${e && e.message ? e.message : e}`);
  }
}

main();
