#!/usr/bin/env python3
"""Generate interactive hierarchical visualization of meta_ontology wiki."""

import json
import yaml
from collections import defaultdict
from pathlib import Path

WIKI_DIR = Path(__file__).parent.parent.parent
ENTITIES_DIR = WIKI_DIR / "entities"
RELATIONS_DIR = WIKI_DIR / "relations"
OUTPUT_HTML = Path(__file__).parent / "meta_ontology_graph.html"

NAMESPACE_COLORS = {
    "meta": "#4A90D9",
    "logic": "#50C878",
    "research": "#FF8C00",
}

DEFAULT_NAMESPACE_COLOR = "#CCCCCC"

RELATION_STYLES = {
    "subclassOf": {"color": "#4A90D9", "dashes": False, "label": "subclassOf"},
    "partOf": {"color": "#50C878", "dashes": False, "label": "partOf"},
    "hasPart": {"color": "#50C878", "dashes": True, "label": "hasPart"},
    "disjointWith": {"color": "#DC143C", "dashes": True, "label": "disjointWith"},
    "disjointUnionOf": {"color": "#9370DB", "dashes": False, "label": "disjointUnionOf"},
    "dependsOn": {"color": "#808080", "dashes": False, "label": "dependsOn"},
    "sameIdentityAs": {"color": "#000000", "dashes": [2, 5], "label": "sameIdentityAs"},
    "isPropositionalFormulationOf": {"color": "#008080", "dashes": False, "label": "isPropFormOf"},
    "generalizesOver": {"color": "#8B4513", "dashes": False, "label": "generalizes"},
    "hasSolution": {"color": "#FF69B4", "dashes": False, "label": "hasSolution"},
    "implements": {"color": "#4682B4", "dashes": False, "label": "implements"},
}

ABBREVIATIONS = {
    "law": "law",
    "axiom": "axiom",
    "cause": "cause",
    "event": "event",
    "facet": "facet",
    "frame": "frame",
    "aspect": "aspect",
    "atomic": "atomic",
    "effect": "effect",
    "entity": "entity",
    "system": "system",
    "concern": "concern",
    "formula": "formula",
    "premise": "premise",
    "problem": "problem",
    "theorem": "theorem",
    "abstract": "abstract",
    "concrete": "concrete",
    "evidence": "evidence",
    "research": "research",
    "solution": "solution",
    "attribute": "attribute",
    "principle": "principle",
    "viewpoint": "viewpoint",
    "conclusion": "conclusion",
    "experiment": "experiment",
    "hypothesis": "hypothesis",
    "phenomenon": "phenomenon",
    "proposition": "proposition",
    "meta entity": "meta entity",
    "consistency": "consistency",
    "ID attribute": "ID attribute",
    "instantiable": "instantiable",
    "deductive law": "deduct law",
    "induction law": "induct law",
    "noninstantiable": "noninstant",
    "intrinsic value": "int value",
    "extrinsic value": "ext value",
    "general statement": "gen stmt",
    "conceptual system": "concept sys",
    "concept intension": "concept int",
    "concept extension": "concept ext",
    "relational context": "rel context",
    "frame of reference": "frame ref",
    "quantified argument": "quant arg",
    "inference principle": "infer princ",
    "induction principle": "induct princ",
    "evaluation criteria": "eval crit",
    "essential attribute": "ess attrib",
    "deduction principle": "deduct princ",
    "aspectual attribute": "aspect attr",
    "quantified statement": "quant stmt",
    "conceptual framework": "concept frm",
    "accidental attribute": "accid attr",
    "propositional argument": "prop arg",
    "particular observation": "part observ",
    "experimental research": "exper res",
    "observational study": "observ study",
    "observational research": "observ res",
    "decompositional method": "decomp meth",
    "methodological approach": "method appr",
    "scope of consideration": "scope",
    "purpose of consideration": "purpose",
    "perspective of consideration": "perspective",
    "temporal dimension of consideration": "temp dim",
}

NODE_SPACING = 200
LEVEL_SEPARATION = 150


def parse_entities():
    entities = {}
    for f in ENTITIES_DIR.glob("*.yaml"):
        with open(f) as fh:
            data = yaml.safe_load(fh)
            if data and isinstance(data, dict) and data.get("kind") == "entity":
                name = data.get("name", f.stem)
                namespace = (data.get("accidentalAttributes") or {}).get("entityNamespace", "unknown")
                entities[name] = {
                    "name": name,
                    "schema": data.get("schema", "entity_schema"),
                    "namespace": namespace,
                    "definition": (data.get("definition") or "").strip(),
                    "description": (data.get("description") or "").strip(),
                }
    return entities


def parse_relations():
    relations = []
    for rel_dir in RELATIONS_DIR.iterdir():
        if not rel_dir.is_dir():
            continue
        rel_type = rel_dir.name
        for f in rel_dir.glob("*.yaml"):
            with open(f) as fh:
                data = yaml.safe_load(fh)
                if not data or not isinstance(data, dict):
                    continue
                domain = data.get("domain", [])
                range_ = data.get("range", [])
                if isinstance(domain, str):
                    domain = [domain]
                if isinstance(range_, str):
                    range_ = [range_]
                relations.append({
                    "type": rel_type,
                    "domain": domain,
                    "range": range_,
                    "is_correct": data.get("is_correct", True),
                })
    return relations


def identify_instances(relations):
    instances = set()
    for rel in relations:
        if rel["type"] == "instanceOf":
            for inst in rel["domain"]:
                instances.add(inst)
    return instances


def compute_levels(entities, relations):
    children = defaultdict(set)
    entities_with_superclass = set()

    for rel in relations:
        if rel["type"] == "subclassOf":
            for child in rel["domain"]:
                for parent in rel["range"]:
                    if child in entities and parent in entities:
                        children[parent].add(child)
                        entities_with_superclass.add(child)
        elif rel["type"] in ("partOf", "disjointUnionOf"):
            if rel["type"] == "partOf":
                for child in rel["domain"]:
                    for parent in rel["range"]:
                        if child in entities and parent in entities:
                            children[parent].add(child)
                            entities_with_superclass.add(child)
            else:
                parent = rel["domain"][0] if rel["domain"] else None
                if parent and parent in entities:
                    for child in rel["range"]:
                        if child in entities:
                            children[parent].add(child)
                            entities_with_superclass.add(child)

    if "entity" in entities:
        for name in entities:
            if name != "entity" and name not in entities_with_superclass:
                children["entity"].add(name)

    levels = {}
    root = "entity"
    if root in entities:
        levels[root] = 0

    queue = [root]
    while queue:
        next_queue = []
        for node in queue:
            level = levels[node]
            for child in children[node]:
                if child not in levels or levels[child] < level + 1:
                    levels[child] = level + 1
                    next_queue.append(child)
        queue = next_queue

    return levels


def count_transitive_subclasses(entities, relations):
    children = defaultdict(set)
    for rel in relations:
        if rel["type"] == "subclassOf":
            for child in rel["domain"]:
                for parent in rel["range"]:
                    if child in entities and parent in entities:
                        children[parent].add(child)

    if "entity" in entities:
        for name in entities:
            if name != "entity":
                children["entity"].add(name)

    counts = {}
    for name in entities:
        visited = set()
        queue = list(children[name])
        while queue:
            node = queue.pop(0)
            if node not in visited and node in entities:
                visited.add(node)
                queue.extend(children[node])
        counts[name] = len(visited)

    return counts


def count_parts(entities, relations):
    counts = defaultdict(int)
    for rel in relations:
        if rel["type"] == "partOf":
            for whole in rel["range"]:
                if whole in entities:
                    counts[whole] += 1
        elif rel["type"] == "hasPart":
            for whole in rel["domain"]:
                if whole in entities:
                    counts[whole] += 1
    return dict(counts)


def count_instances(entities, relations):
    counts = defaultdict(int)
    for rel in relations:
        if rel["type"] == "instanceOf":
            for class_entity in rel["range"]:
                if class_entity in entities:
                    counts[class_entity] += 1
    return dict(counts)


def compute_positions(entities, levels, counts):
    level_groups = defaultdict(list)
    for name, level in levels.items():
        if name in entities:
            level_groups[level].append(name)

    positions = {}
    for level in sorted(level_groups.keys()):
        entities_in_level = sorted(level_groups[level], key=lambda e: -counts.get(e, 0))
        for i, name in enumerate(entities_in_level):
            x = i * NODE_SPACING
            y = level * LEVEL_SEPARATION
            positions[name] = (x, y)

    return positions


def build_graph_data(entities, relations, levels, subclass_counts, part_counts, instance_counts, positions):
    nodes = []
    for name, ent in entities.items():
        schema = ent["schema"]
        color = NAMESPACE_COLORS.get(ent["namespace"], DEFAULT_NAMESPACE_COLOR)
        abbrev = ABBREVIATIONS.get(name, name[:12])

        sc = subclass_counts.get(name, 0)
        pc = part_counts.get(name, 0)
        ic = instance_counts.get(name, 0)
        total = sc + pc + ic

        count_str = f"({total})"
        max_name_len = 15 - len(count_str)
        if len(abbrev) > max_name_len:
            abbrev = abbrev[:max_name_len]
        label = f"{abbrev}{count_str}"

        x, y = positions[name]
        tooltip = f"<b>{name}</b><br>Namespace: {ent['namespace']}<br>Schema: {schema}"
        tooltip += f"<br>Subclasses: {sc}<br>Parts: {pc}<br>Instances: {ic}"
        tooltip += f"<br><b>Total: {total}</b>"
        tooltip += f"<br><br>{ent['definition']}"
        if ent["description"]:
            tooltip += f"<br><br>{ent['description'][:200]}..."

        nodes.append({
            "id": name,
            "label": label,
            "x": x,
            "y": y,
            "fixed": {"x": True, "y": True},
            "color": {"background": color, "border": color, "highlight": {"background": color, "border": "#000"}},
            "title": tooltip,
            "shape": "box",
            "font": {"color": "#FFFFFF", "size": 14},
            "margin": 10,
        })

    edges = []
    edge_id = 0
    for rel in relations:
        rel_type = rel["type"]
        style = RELATION_STYLES.get(rel_type, {"color": "#999999", "dashes": False, "label": rel_type})
        for d in rel["domain"]:
            for r in rel["range"]:
                if d in entities and r in entities:
                    edge = {
                        "id": edge_id,
                        "from": r if rel_type in ("subclassOf", "partOf") else d,
                        "to": d if rel_type in ("subclassOf", "partOf") else r,
                        "label": style["label"],
                        "color": {"color": style["color"]},
                        "dashes": style["dashes"],
                        "arrows": "to",
                        "title": f"{style['label']}: {d} → {r}",
                        "font": {"size": 10, "align": "middle", "color": style["color"]},
                    }
                    edges.append(edge)
                    edge_id += 1

    return {"nodes": nodes, "edges": edges}


def generate_html(graph_data):
    nodes_json = json.dumps(graph_data["nodes"], indent=2)
    edges_json = json.dumps(graph_data["edges"], indent=2)
    rel_types = sorted(set(e["label"] for e in graph_data["edges"]))

    legend_items = ""
    for namespace, color in NAMESPACE_COLORS.items():
        legend_items += f'<div><span style="background:{color};padding:2px 8px;margin-right:5px;">&nbsp;</span>{namespace}</div>\n'

    rel_legend = ""
    for rel_type, style in RELATION_STYLES.items():
        dashes = "dashed" if style["dashes"] else "solid"
        rel_legend += f'<div><span style="border-top:2px {dashes} {style["color"]};width:20px;display:inline-block;margin-right:5px;"></span>{rel_type}</div>\n'

    checkboxes = ""
    for rt in rel_types:
        style = RELATION_STYLES.get(rt, {"color": "#999"})
        checkboxes += f'<label style="margin-right:10px;"><input type="checkbox" checked data-rel="{rt}"> <span style="color:{style["color"]}">{rt}</span></label>\n'

    return f"""<!DOCTYPE html>
<html>
<head>
    <title>Meta-Ontology Graph</title>
    <script src="https://unpkg.com/vis-network/standalone/umd/vis-network.min.js"></script>
    <style>
        body {{ font-family: Arial, sans-serif; margin: 0; padding: 0; }}
        #container {{ display: flex; height: 100vh; }}
        #sidebar {{ width: 300px; padding: 15px; overflow-y: auto; border-right: 1px solid #ccc; background: #f9f9f9; }}
        #graph {{ flex: 1; }}
        h3 {{ margin-top: 15px; margin-bottom: 8px; }}
        .legend {{ font-size: 12px; margin-bottom: 10px; }}
        #search {{ width: 100%; padding: 5px; margin-bottom: 10px; box-sizing: border-box; }}
        .filter-section {{ margin-bottom: 15px; }}
    </style>
</head>
<body>
    <div id="container">
        <div id="sidebar">
            <h3>Meta-Ontology Graph</h3>
            <p>Nodes: {len(graph_data['nodes'])} | Edges: {len(graph_data['edges'])}</p>

            <h3>Search</h3>
            <input type="text" id="search" placeholder="Search entity...">
            <div id="focus-label" style="min-height:1.2em;margin:5px 0;font-size:13px;"></div>

            <h3>Entity Namespaces</h3>
            <div class="legend">{legend_items}</div>

            <h3>Relation Types</h3>
            <div class="legend">{rel_legend}</div>

            <h3>Filter Relations</h3>
            <div class="filter-section">{checkboxes}</div>
        </div>
        <div id="graph"></div>
    </div>

    <script>
        const allNodes = {nodes_json};
        const allEdges = {edges_json};

        const nodes = new vis.DataSet(allNodes);
        const edges = new vis.DataSet(allEdges);

        const container = document.getElementById('graph');
        const data = {{ nodes: nodes, edges: edges }};
        const options = {{
            layout: {{
                hierarchical: {{ enabled: false }}
            }},
            physics: {{
                enabled: false
            }},
            edges: {{
                smooth: {{ type: 'cubicBezier', forceDirection: 'vertical', roundness: 0.4 }},
                width: 1
            }},
            nodes: {{
                borderWidth: 2,
                shadow: true
            }},
            interaction: {{
                hover: true,
                tooltipDelay: 200,
                dragView: true,
                zoomView: true
            }}
        }};

        const network = new vis.Network(container, data, options);
        network.fit();

        const baseColors = {{}};
        allNodes.forEach(n => {{
            baseColors[n.id] = {{
                background: n.color.background,
                border: n.color.border,
                font: n.font.color
            }};
        }});

        let selectedNode = null;

        function hexToRgba(hex, alpha) {{
            const h = hex.replace('#', '');
            const r = parseInt(h.substring(0, 2), 16);
            const g = parseInt(h.substring(2, 4), 16);
            const b = parseInt(h.substring(4, 6), 16);
            return `rgba(${{r}},${{g}},${{b}},${{alpha}})`;
        }}

        function enabledRelTypes() {{
            const enabled = new Set();
            document.querySelectorAll('.filter-section input:checked').forEach(cb => enabled.add(cb.dataset.rel));
            return enabled;
        }}

        function refresh() {{
            const query = document.getElementById('search').value.toLowerCase();
            const enabled = enabledRelTypes();

            const nodeUpdates = allNodes.map(n => ({{
                id: n.id,
                hidden: query ? !n.label.toLowerCase().includes(query) : false
            }}));
            nodes.update(nodeUpdates);

            let connected = null;
            if (selectedNode !== null) {{
                connected = new Set(network.getConnectedEdges(selectedNode));
            }}

            const edgeUpdates = allEdges.map(e => {{
                let hidden = !enabled.has(e.label);
                if (selectedNode !== null) {{
                    hidden = hidden || !connected.has(e.id);
                }}
                return {{ id: e.id, hidden: hidden }};
            }});
            edges.update(edgeUpdates);

            applyHighlight();
            updateFocusLabel();
        }}

        function applyHighlight() {{
            if (selectedNode === null) {{
                const resets = allNodes.map(n => ({{
                    id: n.id,
                    color: {{
                        background: baseColors[n.id].background,
                        border: baseColors[n.id].border,
                        highlight: {{ background: baseColors[n.id].background, border: '#000' }}
                    }},
                    font: {{ color: baseColors[n.id].font, size: 14 }},
                    borderWidth: 2
                }}));
                nodes.update(resets);
                return;
            }}

            const related = new Set([selectedNode]);
            network.getConnectedNodes(selectedNode).forEach(id => related.add(id));

            const updates = allNodes.map(n => {{
                const base = baseColors[n.id];
                if (related.has(n.id)) {{
                    return {{
                        id: n.id,
                        color: {{
                            background: base.background,
                            border: base.border,
                            highlight: {{ background: base.background, border: '#000' }}
                        }},
                        font: {{ color: base.font, size: 14 }},
                        borderWidth: n.id === selectedNode ? 4 : 2
                    }};
                }}
                return {{
                    id: n.id,
                    color: {{
                        background: hexToRgba(base.background, 0.15),
                        border: hexToRgba(base.border, 0.15),
                        highlight: {{ background: hexToRgba(base.background, 0.15), border: '#000' }}
                    }},
                    font: {{ color: 'rgba(255,255,255,0.35)', size: 14 }},
                    borderWidth: 2
                }};
            }});
            nodes.update(updates);
        }}

        function updateFocusLabel() {{
            document.getElementById('focus-label').innerHTML = selectedNode === null
                ? ''
                : `<b>Focus:</b> ${{selectedNode}} <span style="color:#888;">(click again to clear)</span>`;
        }}

        document.getElementById('search').addEventListener('input', refresh);
        document.querySelectorAll('.filter-section input').forEach(cb => cb.addEventListener('change', refresh));

        network.on('click', function(params) {{
            if (params.nodes.length > 0) {{
                const id = params.nodes[0];
                selectedNode = (selectedNode === id) ? null : id;
                refresh();
            }}
        }});
    </script>
</body>
</html>"""


def main():
    print("Parsing entities...")
    entities = parse_entities()
    print(f"  Found {len(entities)} entities")

    print("Parsing relations...")
    relations = parse_relations()
    print(f"  Found {len(relations)} relations")

    print("Filtering out instances...")
    instances = identify_instances(relations)
    print(f"  Excluding {len(instances)} instances: {', '.join(sorted(instances))}")
    entities = {k: v for k, v in entities.items() if k not in instances}
    print(f"  Remaining classes: {len(entities)}")

    print("Computing hierarchical levels...")
    levels = compute_levels(entities, relations)
    level_dist = defaultdict(int)
    for l in levels.values():
        level_dist[l] += 1
    print(f"  Level distribution: {dict(sorted(level_dist.items()))}")

    print("Counting relations...")
    subclass_counts = count_transitive_subclasses(entities, relations)
    part_counts = count_parts(entities, relations)
    instance_counts = count_instances(entities, relations)

    total_counts = {}
    for name in entities:
        total_counts[name] = subclass_counts.get(name, 0) + part_counts.get(name, 0) + instance_counts.get(name, 0)

    print("  Top 10 by total count:")
    for name, count in sorted(total_counts.items(), key=lambda x: -x[1])[:10]:
        sc = subclass_counts.get(name, 0)
        pc = part_counts.get(name, 0)
        ic = instance_counts.get(name, 0)
        print(f"    {count:3d}  {name} (sub:{sc} part:{pc} inst:{ic})")

    print("Computing positions...")
    positions = compute_positions(entities, levels, total_counts)

    print("Building graph data...")
    graph_data = build_graph_data(entities, relations, levels, subclass_counts, part_counts, instance_counts, positions)

    print("Generating HTML...")
    html = generate_html(graph_data)

    OUTPUT_HTML.parent.mkdir(parents=True, exist_ok=True)
    with open(OUTPUT_HTML, "w") as f:
        f.write(html)

    print(f"Done! Open: {OUTPUT_HTML}")


if __name__ == "__main__":
    main()
