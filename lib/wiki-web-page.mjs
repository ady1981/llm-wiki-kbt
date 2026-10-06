export function pageMarkup(config) {
  const title = config.title;
  const headScripts = config.headScripts.map((line) => `    ${line}`).join('\n');
  return `<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>${title}</title>
${headScripts}
    <style>
        body { font-family: Arial, sans-serif; margin: 0; padding: 0; }
        #container { display: flex; height: 100vh; }
        #sidebar { width: 300px; border-right: 1px solid #ccc; background: #f9f9f9; display: flex; flex-direction: column; }
        #sidebar-scroll { flex: 1; overflow-y: auto; }
        #graph { flex: 1; position: relative; }
        h3 { margin-top: 15px; margin-bottom: 8px; }
        .legend { font-size: 12px; margin-bottom: 10px; }
        #search { width: 100%; padding: 5px; margin-bottom: 10px; box-sizing: border-box; }
        .filter-section { margin-bottom: 15px; }
        div.vis-tooltip { white-space: normal !important; max-width: 450px; }
        .tabs { display: flex; border-bottom: 1px solid #ccc; background: #ececec; }
        .tab { flex: 1; padding: 10px; text-align: center; cursor: pointer; border: none; background: #ececec; font-size: 14px; }
        .tab.active { background: #f9f9f9; font-weight: bold; border-bottom: 2px solid #4A90D9; }
        .tab-content { padding: 15px; }
        #tab-entity { display: none; }
        #entity-detail { font-size: 13px; line-height: 1.4; user-select: text; }
        #entity-detail h2 { margin: 0 0 4px 0; font-size: 18px; }
        #entity-detail .meta { color: #666; font-size: 12px; margin-bottom: 10px; }
        #entity-detail h4 { margin: 12px 0 4px 0; font-size: 13px; text-transform: uppercase; color: #555; }
        #entity-detail ul { margin: 0 0 8px 0; padding-left: 18px; }
        #entity-detail .attr-table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
        #entity-detail .attr-table td { border: 1px solid #ddd; padding: 4px 6px; vertical-align: top; }
        #entity-detail .attr-table td.k { white-space: nowrap; font-weight: bold; background: #f4f4f4; width: 40%; }
        #copy-btn { display: block; width: 100%; padding: 8px; margin: 12px 0; background: #4A90D9; color: #fff; border: none; border-radius: 3px; cursor: pointer; font-size: 14px; }
        #copy-btn:hover { background: #3a78b8; }
        #hint { position: absolute; bottom: 10px; left: 10px; background: rgba(0,0,0,0.65); color: #fff; padding: 4px 10px; border-radius: 3px; font-size: 12px; pointer-events: none; }
        #lang-switch { display: flex; gap: 6px; padding: 8px; background: #ececec; border-top: 1px solid #ccc; }
        #lang-switch button { flex: 1; padding: 6px; cursor: pointer; border: 1px solid #ccc; background: #fff; border-radius: 3px; font-size: 13px; }
        #lang-switch button.active { background: #4A90D9; color: #fff; border-color: #4A90D9; font-weight: bold; }
    </style>
</head>
<body>
    <div id="container">
        <div id="sidebar">
            <div id="sidebar-scroll">
            <div class="tabs">
                <button class="tab active" id="tab-btn-overview" type="button" data-i18n="tabOverview">Overview</button>
                <button class="tab" id="tab-btn-entity" type="button" data-i18n="tabEntity">Entity</button>
            </div>
            <div class="tab-content" id="tab-overview">
                <h3 data-i18n="title">${title}</h3>
                <p id="stats"></p>

                <h3 data-i18n="search">Search</h3>
                <input type="text" id="search" placeholder="Search entity...">
                <div id="focus-label" style="min-height:1.2em;margin:5px 0;font-size:13px;"></div>

                <h3 data-i18n="namespaces">Entity Namespaces</h3>
                <div class="legend">${config.legendItems}</div>

                <h3 data-i18n="relationTypes">Relation Types</h3>
                <div class="legend">${config.relLegend}</div>

                <h3 data-i18n="filterRelations">Filter Relations</h3>
                <div class="filter-section">${config.checkboxes}</div>

                <h3><span data-i18n="possibleRelations">Possible Relations</span> <span style="font-weight:normal;font-size:11px;" data-i18n="shownOnFocus">(shown on focus)</span></h3>
                <label><input type="checkbox" id="show-possible" checked> <span data-i18n="showPossible">Show possible relations</span></label>
                <div class="filter-section possible-filter">${config.possibleCheckboxes}</div>
            </div>
            <div class="tab-content" id="tab-entity">
                <button id="copy-btn" type="button" data-i18n="copySummary">Copy summary</button>
                <div id="entity-detail"><p style="color:#888;" data-i18n="entityHint">Ctrl/Cmd+Click a node in the graph to view its details here.</p></div>
            </div>
            </div>
            <div id="lang-switch">
                <button type="button" data-lang="en" class="active">EN</button>
                <button type="button" data-lang="ru">RU</button>
            </div>
        </div>
        <div id="graph">
            <div id="hint" data-i18n="hint">Ctrl/Cmd+Click a node &rarr; details</div>
        </div>
    </div>
`;
}

/**
 * Initialize the interactive overview page over the graph data: the
 * language switcher (EN/RU), the search and relation filters, the focus
 * highlight with possible-relation unveiling, the tooltips and the entity
 * detail pane with its copy button, and the vis-network wiring. Returns
 * the pageApi surface the WebMCP tools act through.
 */
export function initOverviewPage(data) {
  const UI_TEXT = data.uiText;
  const REL_LABEL_TRANSLATIONS = data.relLabelTranslations;
  const REL_TYPE_LABELS = data.relTypeLabels;
  const NODE_COUNT = data.nodeCount;
  const EDGE_COUNT = data.edgeCount;
  const allNodes = data.nodes;
  const allEdges = data.edges;

  let currentLang = 'en';

  function titleElement(htmlText) {
    const el = document.createElement('div');
    el.innerHTML = htmlText;
    return el;
  }

  function nodeDisplayName(n, lang) {
    return n.names[lang] || n.names.en;
  }

  function nodeTitleHtml(n, lang) {
    const t = UI_TEXT[lang];
    return '<b>' + escapeHtml(nodeDisplayName(n, lang)) + '</b> | ' + escapeHtml(n.schema) + '<br>'
      + '---<br>'
      + escapeHtml(n.definitions[lang] || n.definitions.en) + '<br>'
      + '---<br>'
      + escapeHtml(n.descriptions[lang] || n.descriptions.en) + '<br>'
      + '---<br>'
      + t.subclasses + ': ' + n.subclassCount + ', '
      + t.parts + ': ' + n.partCount + ', '
      + t.instances + ': ' + n.instanceCount;
  }

  function edgeTitleHtml(e, lang) {
    const t = UI_TEXT[lang];
    const label = e.labels[lang] || e.labels.en;
    let suffix = '';
    if (e.possible) { suffix = ' (' + t.possibleSchema.replace(/\s*\(.*\)/, '') + ')'; }
    if (e.incorrect) { suffix += ' \u2014 ' + t.markedIncorrect; }
    return escapeHtml(label) + suffix + ': ' + escapeHtml(e.domain) + ' \u2192 ' + escapeHtml(e.range);
  }

  let nodes = null;
  let edges = null;

  function applyLanguage(lang) {
    currentLang = lang;
    document.documentElement.lang = lang;
    document.querySelectorAll('#lang-switch button').forEach(function(b) {
      b.classList.toggle('active', b.dataset.lang === lang);
    });
    document.querySelectorAll('[data-i18n]').forEach(function(el) {
      const key = el.dataset.i18n;
      if (UI_TEXT[lang][key] !== undefined) { el.textContent = UI_TEXT[lang][key]; }
    });
    document.getElementById('search').placeholder = UI_TEXT[lang].searchPlaceholder;
    document.getElementById('stats').textContent =
      UI_TEXT[lang].nodes + ': ' + NODE_COUNT + ' | ' + UI_TEXT[lang].edges + ': ' + EDGE_COUNT;

    if (nodes && edges) {
      nodes.update(allNodes.map(function(n) {
        return {
          id: n.id,
          label: n.labels[lang] || n.labels.en,
          title: titleElement(nodeTitleHtml(n, lang))
        };
      }));
      const relLabels = lang === 'ru' ? REL_LABEL_TRANSLATIONS : null;
      edges.update(allEdges.map(function(e) {
        return {
          id: e.id,
          label: e.labels[lang] || e.labels.en,
          title: edgeTitleHtml(e, lang)
        };
      }));
      document.querySelectorAll('[data-rel-label]').forEach(function(span) {
        const key = span.dataset.relLabel;
        if (relLabels && relLabels[key] !== undefined) {
          span.textContent = relLabels[key];
        } else if (lang === 'en') {
          span.textContent = key;
        }
      });
      document.querySelectorAll('[data-reltype-label]').forEach(function(span) {
        const key = span.dataset.reltypeLabel;
        if (REL_TYPE_LABELS[key] && REL_TYPE_LABELS[key][lang] !== undefined) {
          span.textContent = REL_TYPE_LABELS[key][lang];
        }
      });
    }

    if (selectedNode !== null) {
      renderEntityDetail(selectedNode);
    } else {
      currentDetailText = '';
    }
    refresh();
  }

  document.querySelectorAll('#lang-switch button').forEach(function(b) {
    b.addEventListener('click', function() { applyLanguage(b.dataset.lang); });
  });

  nodes = new vis.DataSet(allNodes);
  edges = new vis.DataSet(allEdges);

  const container = document.getElementById('graph');
  const graphData = { nodes: nodes, edges: edges };
  const options = {
    layout: {
      hierarchical: { enabled: false }
    },
    physics: {
      enabled: false
    },
    edges: {
      smooth: { type: 'cubicBezier', forceDirection: 'vertical', roundness: 0.4 },
      width: 1
    },
    nodes: {
      borderWidth: 2,
      shadow: true,
      scaling: { label: { drawThreshold: 2 } }
    },
    interaction: {
      hover: true,
      tooltipDelay: 200,
      dragView: true,
      zoomView: true
    }
  };

  const network = new vis.Network(container, graphData, options);
  network.fit();

  const baseColors = {};
  allNodes.forEach(n => {
    baseColors[n.id] = {
      background: n.color.background,
      border: n.color.border,
      font: n.font.color
    };
  });

  let selectedNode = null;

  function hexToRgba(hex, alpha) {
    const h = hex.replace('#', '');
    const r = parseInt(h.substring(0, 2), 16);
    const g = parseInt(h.substring(2, 4), 16);
    const b = parseInt(h.substring(4, 6), 16);
    return `rgba(${r},${g},${b},${alpha})`;
  }

  function enabledRelTypes() {
    const enabled = new Set();
    document.querySelectorAll('input[data-rel]:checked').forEach(cb => enabled.add(cb.dataset.rel));
    return enabled;
  }

  function enabledPossibleRelTypes() {
    const enabled = new Set();
    document.querySelectorAll('input[data-possible-rel]:checked').forEach(cb => enabled.add(cb.dataset.possibleRel));
    return enabled;
  }

  function showPossibleChecked() {
    return document.getElementById('show-possible').checked;
  }

  function refresh() {
    const query = document.getElementById('search').value.toLowerCase();
    const enabled = enabledRelTypes();
    const possibleEnabled = enabledPossibleRelTypes();
    const showPossible = showPossibleChecked();

    const nodeUpdates = allNodes.map(function(n) {
      const haystack = ((n.names[currentLang] || n.names.en) + ' ' + n.names.en).toLowerCase();
      return { id: n.id, hidden: query ? !haystack.includes(query) : false };
    });
    nodes.update(nodeUpdates);

    const related = new Set();
    if (selectedNode !== null) {
      related.add(selectedNode);
    }

    let possibleCount = 0;
    const edgeUpdates = allEdges.map(e => {
      let visible;
      if (e.possible) {
        visible = showPossible && selectedNode !== null && possibleEnabled.has(e.label);
      } else {
        visible = enabled.has(e.label);
      }
      if (visible && selectedNode !== null) {
        visible = (e.from === selectedNode || e.to === selectedNode);
      }
      if (visible) {
        related.add(e.from);
        related.add(e.to);
        if (e.possible) possibleCount += 1;
      }
      return { id: e.id, hidden: !visible };
    });
    edges.update(edgeUpdates);

    applyHighlight(selectedNode, related);
    updateFocusLabel(possibleCount);
  }

  function applyHighlight(selectedNode, related) {
    if (selectedNode === null) {
      const resets = allNodes.map(n => ({
        id: n.id,
        color: {
          background: baseColors[n.id].background,
          border: baseColors[n.id].border,
          highlight: { background: baseColors[n.id].background, border: '#000' }
        },
        font: { color: baseColors[n.id].font, size: 14 },
        borderWidth: 2
      }));
      nodes.update(resets);
      return;
    }

    const updates = allNodes.map(n => {
      const base = baseColors[n.id];
      if (related.has(n.id)) {
        return {
          id: n.id,
          color: {
            background: base.background,
            border: base.border,
            highlight: { background: base.background, border: '#000' }
          },
          font: { color: base.font, size: 14 },
          borderWidth: n.id === selectedNode ? 4 : 2
        };
      }
      return {
        id: n.id,
        color: {
          background: hexToRgba(base.background, 0.15),
          border: hexToRgba(base.border, 0.15),
          highlight: { background: hexToRgba(base.background, 0.15), border: '#000' }
        },
        font: { color: 'rgba(255,255,255,0.35)', size: 14 },
        borderWidth: 2
      };
    });
    nodes.update(updates);
  }

  function updateFocusLabel(possibleCount) {
    if (selectedNode === null) {
      document.getElementById('focus-label').innerHTML = '';
      return;
    }
    const t = UI_TEXT[currentLang];
    const node = allNodes.find(function(x) { return x.id === selectedNode; });
    const name = node ? nodeDisplayName(node, currentLang) : selectedNode;
    let html = '<b>' + escapeHtml(t.focus) + '</b> ' + escapeHtml(name)
      + ' <span style="color:#888;">' + escapeHtml(t.clearFocus) + '</span>';
    if (possibleCount > 0) {
      const word = possibleCount > 1 ? t.possibleRelationPlural : t.possibleRelation;
      html += '<br><span style="color:#AAAAAA;">' + possibleCount + ' ' + escapeHtml(word) + '</span>';
    }
    document.getElementById('focus-label').innerHTML = html;
  }

  document.getElementById('search').addEventListener('input', refresh);
  document.querySelectorAll('input[data-rel]').forEach(cb => cb.addEventListener('change', refresh));
  document.querySelectorAll('input[data-possible-rel]').forEach(cb => cb.addEventListener('change', refresh));
  document.getElementById('show-possible').addEventListener('change', refresh);

  function switchTab(tab) {
    const overviewTab = document.getElementById('tab-overview');
    const entityTab = document.getElementById('tab-entity');
    const overviewBtn = document.getElementById('tab-btn-overview');
    const entityBtn = document.getElementById('tab-btn-entity');
    if (tab === 'entity') {
      overviewTab.style.display = 'none';
      entityTab.style.display = 'block';
      overviewBtn.classList.remove('active');
      entityBtn.classList.add('active');
    } else {
      overviewTab.style.display = 'block';
      entityTab.style.display = 'none';
      overviewBtn.classList.add('active');
      entityBtn.classList.remove('active');
    }
  }

  document.getElementById('tab-btn-overview').addEventListener('click', function() { switchTab('overview'); });
  document.getElementById('tab-btn-entity').addEventListener('click', function() { switchTab('entity'); });

  let currentDetailText = '';

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  const MARKDOWN_LINK_RE = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;

  function linkify(text) {
    const escaped = escapeHtml(text);
    return escaped.replace(MARKDOWN_LINK_RE, function(match, label, url) {
      return '<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + label + '</a>';
    });
  }

  function fmt(v) {
    if (v !== null && typeof v === 'object') { return JSON.stringify(v); }
    return String(v);
  }

  function formatAttrs(obj) {
    if (!obj || Object.keys(obj).length === 0) { return '<p style="color:#888;">&mdash;</p>'; }
    let html = '<table class="attr-table">';
    for (const k in obj) {
      const val = fmt(obj[k]);
      html += '<tr><td class="k">' + escapeHtml(k) + '</td><td>' + linkify(val) + '</td></tr>';
    }
    html += '</table>';
    return html;
  }

  function relationList(items) {
    if (!items || items.length === 0) { return '<p style="color:#888;">&mdash;</p>'; }
    let html = '<ul>';
    items.forEach(function(i) { html += '<li>' + escapeHtml(i) + '</li>'; });
    html += '</ul>';
    return html;
  }

  function buildDetailText(n) {
    const t = UI_TEXT[currentLang];
    const definition = n.definitions[currentLang] || n.definitions.en;
    const description = n.descriptions[currentLang] || n.descriptions.en;
    const lines = [];
    lines.push(nodeDisplayName(n, currentLang));
    lines.push(t.schema + ': ' + n.schema);
    lines.push(t.namespace + ': ' + n.namespace);
    lines.push(t.subclasses + ': ' + n.subclassCount + ', ' + t.parts + ': ' + n.partCount + ', ' + t.instances + ': ' + n.instanceCount);
    lines.push('');
    lines.push(t.definition + ':');
    lines.push(definition || '(none)');
    lines.push('');
    lines.push(t.description + ':');
    lines.push(description || '(none)');
    const ess = n.essentialAttributes || {};
    if (Object.keys(ess).length) {
      lines.push('');
      lines.push(t.essentialAttributes + ':');
      for (const k in ess) { lines.push('  ' + k + ': ' + fmt(ess[k])); }
    }
    const acc = n.accidentalAttributes || {};
    if (Object.keys(acc).length) {
      lines.push('');
      lines.push(t.accidentalAttributes + ':');
      for (const k in acc) { lines.push('  ' + k + ': ' + fmt(acc[k])); }
    }
    const meta = n.meta || {};
    if (Object.keys(meta).length) {
      lines.push('');
      lines.push(t.meta + ':');
      for (const k in meta) { lines.push('  ' + k + ': ' + fmt(meta[k])); }
    }
    const feat = n.essentialFeatures || {};
    if (Object.keys(feat).length) {
      lines.push('');
      lines.push(t.essentialFeatures + ':');
      lines.push('  ' + JSON.stringify(feat));
    }
    const out = n.relationsOut || [];
    if (out.length) {
      lines.push('');
      lines.push(t.outgoingRelations + ':');
      out.forEach(function(r) { lines.push('  ' + r); });
    }
    const inn = n.relationsIn || [];
    if (inn.length) {
      lines.push('');
      lines.push(t.incomingRelations + ':');
      inn.forEach(function(r) { lines.push('  ' + r); });
    }
    return lines.join('\n');
  }

  function renderEntityDetail(id) {
    const n = allNodes.find(function(x) { return x.id === id; });
    if (!n) { return; }
    const t = UI_TEXT[currentLang];
    const definition = n.definitions[currentLang] || n.definitions.en;
    const description = n.descriptions[currentLang] || n.descriptions.en;
    currentDetailText = buildDetailText(n);
    let html = '<h2>' + escapeHtml(nodeDisplayName(n, currentLang)) + '</h2>';
    html += '<div class="meta">' + escapeHtml(t.schema) + ': ' + escapeHtml(n.schema) + ' &middot; ' + escapeHtml(t.namespace) + ': ' + escapeHtml(n.namespace) + '</div>';
    html += '<div class="meta">' + escapeHtml(t.subclasses) + ': ' + n.subclassCount + ' &middot; ' + escapeHtml(t.parts) + ': ' + n.partCount + ' &middot; ' + escapeHtml(t.instances) + ': ' + n.instanceCount + '</div>';
    html += '<h4>' + escapeHtml(t.definition) + '</h4><p>' + (linkify(definition) || '&mdash;') + '</p>';
    html += '<h4>' + escapeHtml(t.description) + '</h4><p style="white-space:pre-wrap;">' + (linkify(description) || '&mdash;') + '</p>';
    if (Object.keys(n.essentialAttributes || {}).length) { html += '<h4>' + escapeHtml(t.essentialAttributes) + '</h4>' + formatAttrs(n.essentialAttributes); }
    if (Object.keys(n.accidentalAttributes || {}).length) { html += '<h4>' + escapeHtml(t.accidentalAttributes) + '</h4>' + formatAttrs(n.accidentalAttributes); }
    if (Object.keys(n.meta || {}).length) { html += '<h4>' + escapeHtml(t.meta) + '</h4>' + formatAttrs(n.meta); }
    if (Object.keys(n.essentialFeatures || {}).length) { html += '<h4>' + escapeHtml(t.essentialFeatures) + '</h4>' + formatAttrs(n.essentialFeatures); }
    html += '<h4>' + escapeHtml(t.outgoingRelations) + '</h4>' + relationList(n.relationsOut);
    html += '<h4>' + escapeHtml(t.incomingRelations) + '</h4>' + relationList(n.relationsIn);
    document.getElementById('entity-detail').innerHTML = html;
  }

  function showEntity(id) {
    renderEntityDetail(id);
    switchTab('entity');
  }

  function fallbackCopy(text, onDone) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    onDone(ok);
  }

  function copySummary() {
    if (!currentDetailText) { return; }
    const onDone = function(ok) {
      const btn = document.getElementById('copy-btn');
      const original = UI_TEXT[currentLang].copySummary;
      btn.textContent = ok ? UI_TEXT[currentLang].copied : UI_TEXT[currentLang].copyFailed;
      setTimeout(function() { btn.textContent = original; }, 2000);
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(currentDetailText).then(function() { onDone(true); }, function() { fallbackCopy(currentDetailText, onDone); });
    } else {
      fallbackCopy(currentDetailText, onDone);
    }
  }

  document.getElementById('copy-btn').addEventListener('click', copySummary);

  network.on('click', function(params) {
    if (params.nodes.length > 0) {
      const id = params.nodes[0];
      const srcEvent = params.event ? params.event.srcEvent : null;
      if (srcEvent && (srcEvent.ctrlKey || srcEvent.metaKey)) {
        if (srcEvent.preventDefault) { srcEvent.preventDefault(); }
        showEntity(id);
        return;
      }
      selectedNode = (selectedNode === id) ? null : id;
      refresh();
      renderEntityDetail(id);
    }
  });

  applyLanguage('en');

  return {
    currentLang: function() {
      return currentLang;
    },
    focusEntity: function(name) {
      const node = allNodes.find(function(x) { return x.id === name; });
      if (!node) { return false; }
      selectedNode = node.id;
      refresh();
      renderEntityDetail(node.id);
      switchTab('entity');
      return true;
    },
    searchNodes: function(query, limit, lang) {
      const q = String(query).toLowerCase();
      const l = lang || currentLang;
      const matches = [];
      for (const n of allNodes) {
        const haystack = ((n.names[l] || n.names.en) + ' ' + n.names.en).toLowerCase();
        if (haystack.includes(q)) {
          matches.push({ name: n.id, namespace: n.namespace, schema: n.schema });
          if (limit && matches.length >= limit) { break; }
        }
      }
      return matches;
    },
    entityDetails: function(name, lang) {
      const n = allNodes.find(function(x) { return x.id === name; });
      if (!n) { return null; }
      const l = lang || currentLang;
      return {
        name: nodeDisplayName(n, l),
        schema: n.schema,
        namespace: n.namespace,
        subclassCount: n.subclassCount,
        partCount: n.partCount,
        instanceCount: n.instanceCount,
        definition: n.definitions[l] || n.definitions.en,
        description: n.descriptions[l] || n.descriptions.en,
        essentialAttributes: n.essentialAttributes,
        accidentalAttributes: n.accidentalAttributes,
        meta: n.meta,
        essentialFeatures: n.essentialFeatures,
        relationsOut: n.relationsOut,
        relationsIn: n.relationsIn
      };
    }
  };
}

function pageToolNameError(tool, field) {
  return new Error(tool + ": '" + field + "' is required");
}

/**
 * Register the overview page's WebMCP tools on the given model-context
 * host (`document.modelContext` or the legacy `navigator.modelContext`):
 * the six inspection commands faithful to the repository CLIs (expand,
 * get_classes, is_class, get_relations, entity_diff, relation_diff)
 * executed in the page on the embedded corpus, the page-native tools
 * (search_entities, get_entity_details, focus_entity), and the four
 * pattern-command stubs returning the exact repository CLI pointers.
 * `options.core` injects the inlined corpus-core functions (the inlined
 * page and corpus-core modules share one script scope; module imports
 * pass the same functions explicitly). A null host is a silent no-op.
 */
export async function registerOverviewWebMcp(host, corpus, pageApi, options) {
  if (!host) {
    return null;
  }
  const opts = options || {};
  const core = opts.core;
  if (!core) {
    throw new Error('registerOverviewWebMcp: the corpus-core functions are required');
  }
  const ctx = {
    wikis: corpus.wikis,
    registryOf: function(primary) {
      return corpus.wikis[primary.name].registry;
    },
    relationIndexOf: function(wname) {
      return corpus.wikis[wname].relations;
    },
    scopedMapOf: function(scope, fileItems) {
      return core.scopedSubclassMap(corpus.wikis, scope, fileItems);
    },
    scopeRelationsOf: function(scope) {
      const items = [];
      for (const w of scope) {
        for (const record of Object.values(corpus.wikis[w].relations)) {
          items.push(record.data);
        }
      }
      return items;
    }
  };
  const langOf = function(input) {
    return (input && input.lang) || opts.lang || pageApi.currentLang();
  };
  const requireString = function(tool, input, field) {
    const value = input && input[field];
    if (typeof value !== 'string' || value === '') {
      throw pageToolNameError(tool, field);
    }
    return value;
  };
  const runCorpusTool = async function(fn) {
    try {
      return await fn();
    } catch (e) {
      throw new Error(e && e.message ? e.message : String(e));
    }
  };
  const tools = [
    {
      name: 'expand',
      description: 'Print an entity with its collected schema stack and parameter values, the expanded essentialAttributes and accidentalAttributes along its parent chains, the own-only meta, and the derived instanceOfClass and isClass fields. Faithful to the repository CLI etc/entity-ctl.mjs expand.',
      inputSchema: {
        type: 'object',
        properties: {
          entity: { type: 'string', description: 'entity name' },
          wiki: { type: 'string', description: 'wiki folder name under wikis/ (optional; defaults to the page wiki)' }
        },
        required: ['entity']
      },
      annotations: { readOnlyHint: true },
      execute: async function(input) {
        const entity = requireString('expand', input, 'entity');
        return runCorpusTool(async () => core.buildExpanded(ctx, entity, (input && input.wiki) || null, null));
      }
    },
    {
      name: 'get_classes',
      description: "Print the transitive superclass names of an entity (until 'entity') as a sorted array. Faithful to the repository CLI etc/entity-ctl.mjs get_classes.",
      inputSchema: {
        type: 'object',
        properties: {
          entity: { type: 'string', description: 'entity name' },
          wiki: { type: 'string', description: 'wiki folder name under wikis/ (optional)' }
        },
        required: ['entity']
      },
      annotations: { readOnlyHint: true },
      execute: async function(input) {
        const entity = requireString('get_classes', input, 'entity');
        return runCorpusTool(async () => core.getClasses(ctx, entity, (input && input.wiki) || null, null));
      }
    },
    {
      name: 'is_class',
      description: 'Print {"isClass": bool}: whether the entity is a class (true) or an instance (false). Faithful to the repository CLI etc/entity-ctl.mjs is_class.',
      inputSchema: {
        type: 'object',
        properties: {
          entity: { type: 'string', description: 'entity name' },
          wiki: { type: 'string', description: 'wiki folder name under wikis/ (optional)' }
        },
        required: ['entity']
      },
      annotations: { readOnlyHint: true },
      execute: async function(input) {
        const entity = requireString('is_class', input, 'entity');
        return runCorpusTool(async () => core.isClassResult(ctx, entity, (input && input.wiki) || null, null));
      }
    },
    {
      name: 'get_relations',
      description: "Print the entity's effective outgoing relations: a mapping of relation type to range entity name, with schema subsumption expanded. Faithful to the repository CLI etc/entity-ctl.mjs get_relations.",
      inputSchema: {
        type: 'object',
        properties: {
          entity: { type: 'string', description: 'entity name' },
          wiki: { type: 'string', description: 'wiki folder name under wikis/ (optional)' }
        },
        required: ['entity']
      },
      annotations: { readOnlyHint: true },
      execute: async function(input) {
        const entity = requireString('get_relations', input, 'entity');
        return runCorpusTool(async () => core.outgoingRelations(ctx, entity, (input && input.wiki) || null, null));
      }
    },
    {
      name: 'entity_diff',
      description: 'Diff the expanded essentialAttributes / accidentalAttributes and own meta of two entities: the essentialAttributes / accidentalAttributes / meta sections, each with left / right / common. Faithful to the repository CLI etc/entity-ctl.mjs diff.',
      inputSchema: {
        type: 'object',
        properties: {
          left: { type: 'string', description: 'left entity name' },
          right: { type: 'string', description: 'right entity name' },
          wiki: { type: 'string', description: 'wiki folder name under wikis/ (optional)' }
        },
        required: ['left', 'right']
      },
      annotations: { readOnlyHint: true },
      execute: async function(input) {
        const left = requireString('entity_diff', input, 'left');
        const right = requireString('entity_diff', input, 'right');
        return runCorpusTool(async () => core.entityDiff(ctx, left, right, (input && input.wiki) || null, null, null));
      }
    },
    {
      name: 'relation_diff',
      description: 'Diff the expanded values of two relation items: the flat left / right / common sections. Faithful to the repository CLI etc/relation-ctl.mjs diff.',
      inputSchema: {
        type: 'object',
        properties: {
          left: { type: 'string', description: 'left relation item name' },
          right: { type: 'string', description: 'right relation item name' },
          wiki: { type: 'string', description: 'wiki folder name under wikis/ (optional)' }
        },
        required: ['left', 'right']
      },
      annotations: { readOnlyHint: true },
      execute: async function(input) {
        const left = requireString('relation_diff', input, 'left');
        const right = requireString('relation_diff', input, 'right');
        return runCorpusTool(async () => core.relationDiff(ctx, left, right, (input && input.wiki) || null, null, null));
      }
    },
    {
      name: 'search_entities',
      description: 'Search the rendered entities by name (case-insensitive substring, English and the current UI language). Returns up to `limit` matches (default 25, max 100) with name, namespace and schema.',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'search query matched against the entity names' },
          limit: { type: 'number', minimum: 1, maximum: 100, description: 'maximum number of matches (default 25)' },
          lang: { type: 'string', enum: ['en', 'ru'], description: 'language for the name matching (default: the current UI language)' }
        },
        required: ['query']
      },
      annotations: { readOnlyHint: true },
      execute: async function(input) {
        const query = requireString('search_entities', input, 'query');
        const limit = input && input.limit ? Math.min(Math.max(Math.floor(input.limit), 1), 100) : 25;
        return pageApi.searchNodes(query, limit, (input && input.lang) || opts.lang || null);
      }
    },
    {
      name: 'get_entity_details',
      description: 'Print the details of one rendered entity: its name, schema, namespace, counts, definition, description, attributes and relation lists, in the requested language (default: the current UI language).',
      inputSchema: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'entity name' },
          lang: { type: 'string', enum: ['en', 'ru'], description: 'language for the translatable fields (default: the current UI language)' }
        },
        required: ['name']
      },
      annotations: { readOnlyHint: true },
      execute: async function(input) {
        const name = requireString('get_entity_details', input, 'name');
        const details = pageApi.entityDetails(name, langOf(input));
        if (details === null) {
          throw new Error(`get_entity_details: entity '${name}' is not rendered on this page`);
        }
        return details;
      }
    },
    {
      name: 'focus_entity',
      description: 'Focus one entity in the graph visualization: select the node, highlight its relations and open its detail pane. Visual actuation on the page (not read-only).',
      inputSchema: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'entity name' }
        },
        required: ['name']
      },
      annotations: { readOnlyHint: false },
      execute: async function(input) {
        const name = requireString('focus_entity', input, 'name');
        const ok = pageApi.focusEntity(name);
        if (!ok) {
          throw new Error(`focus_entity: entity '${name}' is not rendered on this page`);
        }
        return `focused: ${name}`;
      }
    },
    {
      name: 'create_wiki',
      description: "Create a new wiki under wikis/ from the repository template. A server-side scaffolding step; not implemented in the page.",
      inputSchema: {
        type: 'object',
        properties: {
          wiki_name: { type: 'string', description: 'wiki folder name under wikis/ (must not exist yet)' }
        },
        required: ['wiki_name']
      },
      annotations: { readOnlyHint: false },
      execute: async function(input) {
        const wikiName = requireString('create_wiki', input, 'wiki_name');
        return notImplemented(`./etc/wiki-ctl.mjs create_wiki '${wikiName}'`);
      }
    },
    {
      name: 'ingest',
      description: "Ingest content into a wiki by running the repository's batch agent. Not implemented in the page.",
      inputSchema: {
        type: 'object',
        properties: {
          wiki_name: { type: 'string', description: 'wiki folder name under wikis/' },
          content_filepath: { type: 'string', description: 'content file to ingest (optional; without it the wiki\'s new raw documents are ingested)' }
        },
        required: ['wiki_name']
      },
      annotations: { readOnlyHint: false },
      execute: async function(input) {
        const wikiName = requireString('ingest', input, 'wiki_name');
        const content = input && input.content_filepath ? ` '${input.content_filepath}'` : '';
        return notImplemented(`./etc/wiki-ctl.mjs ingest '${wikiName}'${content}`);
      }
    },
    {
      name: 'update_perspective',
      description: "Update a wiki's perspective of consideration by running the repository's batch agent. Not implemented in the page.",
      inputSchema: {
        type: 'object',
        properties: {
          wiki_name: { type: 'string', description: 'wiki folder name under wikis/' },
          instruction_filepath: { type: 'string', description: 'instruction file for the perspective update' }
        },
        required: ['wiki_name', 'instruction_filepath']
      },
      annotations: { readOnlyHint: false },
      execute: async function(input) {
        const wikiName = requireString('update_perspective', input, 'wiki_name');
        const instruction = requireString('update_perspective', input, 'instruction_filepath');
        return notImplemented(`./etc/wiki-ctl.mjs update_perspective '${wikiName}' '${instruction}'`);
      }
    },
    {
      name: 'lint',
      description: 'Run the applicable verification probes for a wiki and fail on findings. Not implemented in the page.',
      inputSchema: {
        type: 'object',
        properties: {
          wiki_name: { type: 'string', description: 'wiki folder name under wikis/' }
        },
        required: ['wiki_name']
      },
      annotations: { readOnlyHint: false },
      execute: async function(input) {
        const wikiName = requireString('lint', input, 'wiki_name');
        return notImplemented(`./etc/wiki-ctl.mjs lint '${wikiName}'`);
      }
    }
  ];
  for (const tool of tools) {
    await host.registerTool(tool, { signal: opts.signal });
  }
  return tools;
}

function notImplemented(cliCommand) {
  return `not implemented yet on this page; run the repository CLI: ${cliCommand}`;
}
