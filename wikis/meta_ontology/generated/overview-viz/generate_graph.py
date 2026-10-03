#!/usr/bin/env python3
"""Generate interactive hierarchical visualization of meta_ontology wiki.

REQUIREMENT: for a double-direction link (a relation and its inverse between the
same two entities, e.g. partOf / hasPart) render only the direct relation name
on the link; the inverse relation name MUST NOT be printed. The inverse edge is
kept but its label is blanked (its tooltip still names the relation). Inverse
relation types are derived from the schema lineage (see INVERSE_BASE_SCHEMAS).

REQUIREMENT: every part entity MUST be placed under its whole entity in the
hierarchy (e.g. "aspect" under "perspective of consideration"). A relation is a
part relationship when its schema transitively extends a part base schema:
PART_BASE_SCHEMAS (partOf lineage: domain is the part, range is the whole) or
HAS_PART_BASE_SCHEMAS (hasPart lineage: domain is the whole, range is the part).
Part relationship types are derived from the schema lineage, like the inverse
ones, so newly added partOf-like relations keep parts below wholes automatically.

REQUIREMENT: when several distinct relations connect the same two nodes in the
same direction (e.g. both "subclassOf" and "disjointUnionOf" between "attribute"
and "essential attribute"), only the most important one MUST be rendered.
Importance is given by RELATION_PRIORITY (most important first) and is derived
through the schema lineage, so sub-relations inherit their parent's importance;
the less important edges are dropped from the graph entirely.

REQUIREMENT: the visualization MUST provide a language switcher for content: EN
and RU. Switching the language MUST re-render every translatable item in the
chosen language: node labels (meaningful, unique abbreviations derived from the
translated names, e.g. "perspective of consideration" -> "персп. рассм"), node
tooltips, the entity detail pane, the search matching, and the static UI chrome.
Russian entity content MUST be read from `meta_ontology_russian_translation`
(`entities/*.yaml`: `name_translation`, `definition_translation`,
`description_translation`), the translation wiki of this ontology. Any item or
field with no Russian translation (and every relation name, which the
translation wiki does not cover) MUST fall back to English.

REQUIREMENT: for every entity the detail pane's "Outgoing Relations" and
"Incoming Relations" MUST contain all relation schema items specified for the
entity, not only the asserted relation items. A relation schema item is
specified for an entity when its resolved `domain` names the entity (outgoing)
or its resolved `range` names the entity (incoming): e.g. `isFormulaOf_schema`
(domain `formula`, range `abstract`) puts "isFormulaOf -> abstract" into
`formula`'s outgoing and "formula -> isFormulaOf" into `abstract`'s incoming,
even though no isFormulaOf relation item exists. Schema items are merged with
the asserted relation items in the same unmarked lists (actual items first),
and a schema pair identical to an asserted item's (type, domain, range) triple
is listed once. Schema self-pairs (domain == range, e.g. `isConsistentWith` on
`conclusion`) are included in the lists, unlike in the graph edges, where the
"possible (schema)" edges still skip self-pairs.
"""

import json
import yaml
from collections import defaultdict, deque
from pathlib import Path

WIKI_DIR = Path(__file__).parent.parent.parent
ENTITIES_DIR = WIKI_DIR / "entities"
RELATIONS_DIR = WIKI_DIR / "relations"
SCHEMAS_DIR = WIKI_DIR / "schemas"
OUTPUT_HTML = Path(__file__).parent / "index.html"

# The Russian translation wiki restates every meta_ontology entity with the
# annotative attributes `name_translation`, `definition_translation` and
# `description_translation`. It is the source for the RU content of the language
# switcher; anything it does not cover falls back to English. Its schemas only
# declare `translatedEntity_schema`, so relation names are not translated.
TRANSLATION_WIKI_DIR = WIKI_DIR.parent / "meta_ontology_russian_translation"
TRANSLATION_ENTITIES_DIR = TRANSLATION_WIKI_DIR / "entities"
TRANSLATION_SCHEMAS_DIR = TRANSLATION_WIKI_DIR / "schemas"

NAMESPACE_COLORS = {
    "meta": "#4A90D9",
    "logic": "#50C878",
    "research": "#FF8C00",
}

DEFAULT_NAMESPACE_COLOR = "#CCCCCC"

POSSIBLE_COLOR = "#AAAAAA"
POSSIBLE_DASHES = [2, 4]

INCORRECT_COLOR = "#FF4500"
INCORRECT_DASHES = [5, 5]

VIS_NETWORK_SRC = "https://unpkg.com/vis-network@10.1.2/standalone/umd/vis-network.min.js"
VIS_NETWORK_INTEGRITY = "sha384-RDdG1CLOxjNlTHh4JYx/rnAueaMHbkBHmeHwrEyljMQw3LF0it4SkuNotIY/FPxD"

RELATION_STYLES = {
    "subclassOf": {"color": "#4A90D9", "dashes": False, "label": "subclassOf"},
    "partOf": {"color": "#50C878", "dashes": False, "label": "partOf"},
    "hasPart": {"color": "#50C878", "dashes": True, "label": "hasPart"},
    "disjointWith": {"color": "#DC143C", "dashes": True, "label": "disjointWith"},
    "disjointUnionOf": {"color": "#9370DB", "dashes": False, "label": "disjointUnionOf"},
    "dependsOn": {"color": "#808080", "dashes": False, "label": "dependsOn"},
    "sameIdentityAs": {"color": "#000000", "dashes": [2, 5], "label": "sameIdentityAs"},
    "generalizesOver": {"color": "#8B4513", "dashes": False, "label": "generalizes"},
}

# Static UI chrome for the language switcher. Shared by the switcher and by the
# tooltips/detail pane so switching EN/RU localizes the whole page, not only the
# entity content. `{n}` is filled in by the JS at render time.
UI_TEXT = {
    "en": {
        "title": "Meta-Ontology Graph",
        "tabOverview": "Overview",
        "tabEntity": "Entity",
        "nodes": "Nodes",
        "edges": "Edges",
        "search": "Search",
        "searchPlaceholder": "Search entity...",
        "namespaces": "Entity Namespaces",
        "relationTypes": "Relation Types",
        "filterRelations": "Filter Relations",
        "possibleRelations": "Possible Relations",
        "shownOnFocus": "(shown on focus)",
        "showPossible": "Show possible relations",
        "possibleSchema": "possible (schema)",
        "markedIncorrect": "marked incorrect (is_correct: false)",
        "copySummary": "Copy summary",
        "entityHint": "Ctrl/Cmd+Click a node in the graph to view its details here.",
        "hint": "Ctrl/Cmd+Click a node \u2192 details",
        "focus": "Focus:",
        "clearFocus": "(click again to clear)",
        "possibleRelation": "possible relation",
        "possibleRelationPlural": "possible relations",
        "definition": "Definition",
        "description": "Description",
        "essentialAttributes": "Essential Attributes",
        "accidentalAttributes": "Accidental Attributes",
        "meta": "Meta",
        "essentialFeatures": "Essential Features",
        "outgoingRelations": "Outgoing Relations",
        "incomingRelations": "Incoming Relations",
        "schema": "Schema",
        "namespace": "Namespace",
        "subclasses": "Subclasses",
        "parts": "Parts",
        "instances": "Instances",
        "copied": "Copied!",
        "copyFailed": "Copy failed",
    },
    "ru": {
        "title": "\u0413\u0440\u0430\u0444 \u043c\u0435\u0442\u0430-\u043e\u043d\u0442\u043e\u043b\u043e\u0433\u0438\u0438",
        "tabOverview": "\u041e\u0431\u0437\u043e\u0440",
        "tabEntity": "\u0421\u0443\u0449\u043d\u043e\u0441\u0442\u044c",
        "nodes": "\u0423\u0437\u043b\u044b",
        "edges": "\u0421\u0432\u044f\u0437\u0438",
        "search": "\u041f\u043e\u0438\u0441\u043a",
        "searchPlaceholder": "\u041f\u043e\u0438\u0441\u043a \u0441\u0443\u0449\u043d\u043e\u0441\u0442\u0438...",
        "namespaces": "\u041f\u0440\u043e\u0441\u0442\u0440\u0430\u043d\u0441\u0442\u0432\u0430 \u0438\u043c\u0451\u043d \u0441\u0443\u0449\u043d\u043e\u0441\u0442\u0435\u0439",
        "relationTypes": "\u0422\u0438\u043f\u044b \u043e\u0442\u043d\u043e\u0448\u0435\u043d\u0438\u0439",
        "filterRelations": "\u0424\u0438\u043b\u044c\u0442\u0440 \u043e\u0442\u043d\u043e\u0448\u0435\u043d\u0438\u0439",
        "possibleRelations": "\u0412\u043e\u0437\u043c\u043e\u0436\u043d\u044b\u0435 \u043e\u0442\u043d\u043e\u0448\u0435\u043d\u0438\u044f",
        "shownOnFocus": "(\u043f\u043e\u043a\u0430\u0437\u044b\u0432\u0430\u044e\u0442\u0441\u044f \u043f\u0440\u0438 \u0444\u043e\u043a\u0443\u0441\u0435)",
        "showPossible": "\u041f\u043e\u043a\u0430\u0437\u044b\u0432\u0430\u0442\u044c \u0432\u043e\u0437\u043c\u043e\u0436\u043d\u044b\u0435 \u043e\u0442\u043d\u043e\u0448\u0435\u043d\u0438\u044f",
        "possibleSchema": "\u0432\u043e\u0437\u043c\u043e\u0436\u043d\u043e\u0435 (\u0441\u0445\u0435\u043c\u0430)",
        "markedIncorrect": "\u043f\u043e\u043c\u0435\u0447\u0435\u043d\u043e \u043a\u0430\u043a \u043d\u0435\u0432\u0435\u0440\u043d\u043e\u0435 (is_correct: false)",
        "copySummary": "\u041a\u043e\u043f\u0438\u0440\u043e\u0432\u0430\u0442\u044c \u0441\u0432\u043e\u0434\u043a\u0443",
        "entityHint": "Ctrl/Cmd+\u043a\u043b\u0438\u043a \u043f\u043e \u0443\u0437\u043b\u0443 \u2014 \u043f\u043e\u0434\u0440\u043e\u0431\u043d\u043e\u0441\u0442\u0438 \u043f\u043e\u044f\u0432\u044f\u0442\u0441\u044f \u0437\u0434\u0435\u0441\u044c.",
        "hint": "Ctrl/Cmd+\u043a\u043b\u0438\u043a \u043f\u043e \u0443\u0437\u043b\u0443 \u2192 \u043f\u043e\u0434\u0440\u043e\u0431\u043d\u043e\u0441\u0442\u0438",
        "focus": "\u0424\u043e\u043a\u0443\u0441:",
        "clearFocus": "(\u043a\u043b\u0438\u043a\u043d\u0438\u0442\u0435 \u0441\u043d\u043e\u0432\u0430, \u0447\u0442\u043e\u0431\u044b \u0441\u0431\u0440\u043e\u0441\u0438\u0442\u044c)",
        "possibleRelation": "\u0432\u043e\u0437\u043c\u043e\u0436\u043d\u043e\u0435 \u043e\u0442\u043d\u043e\u0448\u0435\u043d\u0438\u0435",
        "possibleRelationPlural": "\u0432\u043e\u0437\u043c\u043e\u0436\u043d\u044b\u0445 \u043e\u0442\u043d\u043e\u0448\u0435\u043d\u0438\u0439",
        "definition": "\u041e\u043f\u0440\u0435\u0434\u0435\u043b\u0435\u043d\u0438\u0435",
        "description": "\u041e\u043f\u0438\u0441\u0430\u043d\u0438\u0435",
        "essentialAttributes": "\u0421\u0443\u0449\u0435\u0441\u0442\u0432\u0435\u043d\u043d\u044b\u0435 \u043f\u0440\u0438\u0437\u043d\u0430\u043a\u0438",
        "accidentalAttributes": "\u0421\u043b\u0443\u0447\u0430\u0439\u043d\u044b\u0435 \u043f\u0440\u0438\u0437\u043d\u0430\u043a\u0438",
        "meta": "\u041c\u0435\u0442\u0430",
        "essentialFeatures": "\u0421\u0443\u0449\u0435\u0441\u0442\u0432\u0435\u043d\u043d\u044b\u0435 \u0441\u0432\u043e\u0439\u0441\u0442\u0432\u0430",
        "outgoingRelations": "\u0418\u0441\u0445\u043e\u0434\u044f\u0449\u0438\u0435 \u043e\u0442\u043d\u043e\u0448\u0435\u043d\u0438\u044f",
        "incomingRelations": "\u0412\u0445\u043e\u0434\u044f\u0449\u0438\u0435 \u043e\u0442\u043d\u043e\u0448\u0435\u043d\u0438\u044f",
        "schema": "\u0421\u0445\u0435\u043c\u0430",
        "namespace": "\u041f\u0440\u043e\u0441\u0442\u0440\u0430\u043d\u0441\u0442\u0432\u043e \u0438\u043c\u0451\u043d",
        "subclasses": "\u041f\u043e\u0434\u043a\u043b\u0430\u0441\u0441\u044b",
        "parts": "\u0427\u0430\u0441\u0442\u0438",
        "instances": "\u042d\u043a\u0437\u0435\u043c\u043f\u043b\u044f\u0440\u044b",
        "copied": "\u0421\u043a\u043e\u043f\u0438\u0440\u043e\u0432\u0430\u043d\u043e!",
        "copyFailed": "\u041d\u0435 \u0443\u0434\u0430\u043b\u043e\u0441\u044c \u0441\u043a\u043e\u043f\u0438\u0440\u043e\u0432\u0430\u0442\u044c",
    },
}

# REQUIREMENT: every part entity MUST be placed under its whole entity in the
# hierarchy (e.g. "aspect" under "perspective of consideration"). Part relation
# types are derived from the schema lineage, never hardcoded:
#   - a schema transitively extending partOf_schema places its domain (the part)
#     under its range (the whole);
#   - a schema transitively extending hasPart_schema places its range (the part)
#     under its domain (the whole).
# compute_levels() uses both lineages to give every part a strictly greater
# depth than its whole, and build_graph_data() draws part/whole edges from whole
# to part (subclassOf is always drawn this way too) so the part renders below.
PART_BASE_SCHEMAS = ("partOf_schema",)
HAS_PART_BASE_SCHEMAS = ("hasPart_schema",)
REVERSED_EDGE_TYPES = ("subclassOf",)

# REQUIREMENT: for a double-direction link (a relation and its inverse between
# the same two entities, e.g. partOf / hasPart) render only the direct relation
# name on the link; the inverse relation name MUST NOT be printed. The inverse
# edge is kept but its label is blanked, so an inverse edge stays visible and
# toggleable while the direct relation name is the only one shown.
#
# A relation type is inverse when its schema transitively extends one of these
# backward-directional base schemas. This is derived from the schema lineage
# rather than a hardcoded name list, so newly added has* relations are covered.
INVERSE_BASE_SCHEMAS = ("hasPart_schema", "superclassOf_schema")

# REQUIREMENT: when several distinct relations connect the same two nodes in the
# same direction (e.g. both "subclassOf" and "disjointUnionOf" between "attribute"
# and "essential attribute"), only the most important one MUST be rendered.
#
# Importance comes from this ordered list of base schemas (most important first).
# A relation type inherits the rank of the first schema in its lineage that
# appears here, so sub-relations (e.g. hasConceptualPart_schema via
# hasPart_schema) rank together with their parent. Relation types outside every
# prioritized lineage rank last.
RELATION_PRIORITY = (
    "subclassOf_schema",
    "partOf_schema",
    "hasPart_schema",
    "disjointUnionOf_schema",
    "disjointWith_schema",
    "dependsOn_schema",
    "sameIdentityAs_schema",
    "generalizesOver_schema",
)

# Explicit short labels for long entity names (e.g. "perspective of consideration"
# -> "perspective"). ABBREVIATIONS only suggests a preferred short name; the
# rendered abbreviation is always passed through compute_abbreviations(), which
# guarantees that entity abbreviations are unique (see its docstring).
#
# REQUIREMENT: abbreviation names for entities MUST be unique.
# Two entities must never render with the same abbreviation, so nodes in the
# graph can be told apart at a glance. Add an explicit entry here when a name
# is long, but do not rely on it for uniqueness: compute_abbreviations() appends
# a numeric suffix when two entities would otherwise collide after truncation
# to fit the node label.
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
    "observation": "observation",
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
    "consistency": "consistency",
    "ID attribute": "ID attribute",
    "deductive law": "deduct law",
    "induction law": "induct law",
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
    "experimental research": "exper res",
    "observational study": "observ study",
    "observational research": "observ res",
    "decompositional method": "decomp meth",
    "methodological approach": "method appr",
    "methodology of approximate generalization": "meth approx",
    "methodology of reasoning by analogy": "meth analogy",
    "scope of consideration": "scope",
    "purpose of consideration": "purpose",
    "perspective of consideration": "perspective",
    "temporal dimension of consideration": "temp dim",
}

# Russian abbreviations, keyed by the English entity name. They are preferred
# over ABBREVIATIONS when the node is rendered in Russian and are built from the
# translated name (see `meta_ontology_russian_translation`) so the meaning
# survives truncation: a qualifying word is shortened to a recognizable stem
# with a trailing dot while the head noun is kept whole, e.g.
# "perspective of consideration" -> "персп. рассм". An entity without an entry
# falls back to the first 12 characters of its Russian name.
RU_ABBREVIATIONS = {
    "ID attribute": "ID признак",
    "abstract": "абстрактный",
    "abstraction": "абстрагир.",
    "accidental attribute": "случ. признак",
    "argument": "аргумент",
    "aspect": "аспект",
    "aspectual attribute": "аспект. призн",
    "atomic": "атомарный",
    "attribute": "признак",
    "axiom": "аксиома",
    "cause": "причина",
    "concept extension": "объём понят",
    "concept intension": "содерж. пон",
    "conceptual framework": "концепт. фр",
    "conceptual system": "концепт. сис",
    "concern": "соображение",
    "conclusion": "заключение",
    "concrete": "конкретный",
    "decompositional method": "метод декомп",
    "deduction principle": "принцип дед",
    "deductive explanation of law": "дед. объясн",
    "deductive law": "дедук. закон",
    "derived law": "произв. зак",
    "effect": "следствие",
    "empirical law": "эмпир. закон",
    "entity": "сущность",
    "essential attribute": "сущ. призн",
    "evaluation criteria": "крит. оценки",
    "event": "событие",
    "experiment": "эксперимент",
    "experimental research": "экспер. иссл",
    "extrinsic value": "внеш. ценн",
    "facet": "фасет",
    "formula": "формула",
    "frame": "фрейм",
    "frame of reference": "сист. отсч",
    "general statement": "общее утв",
    "hypothesis": "гипотеза",
    "induction law": "закон инд",
    "induction principle": "принцип инд",
    "inference principle": "принцип выв",
    "interpolation of intermediate causal links": "интерп. прич",
    "intrinsic value": "внутр. ценн",
    "invariant attribute": "инвар. призн",
    "law": "закон",
    "methodological approach": "метод. подх",
    "methodology of approximate generalization": "метод. прибл",
    "methodology of reasoning by analogy": "метод. анал",
    "observation": "наблюдение",
    "observational research": "набл. иссл",
    "observational study": "набл. изуч",
    "perspective of consideration": "персп. рассм",
    "phenomenon": "явление",
    "premise": "предпосылка",
    "principle": "принцип",
    "problem": "проблема",
    "proof": "док-во",
    "proposition": "суждение",
    "propositional argument": "проп. расс",
    "purpose of consideration": "цель рассм",
    "quantified argument": "квант. расс",
    "quantified statement": "квант. выск",
    "reduction to a more general law": "свед. к общ",
    "relational context": "рел. конт",
    "research": "исследование",
    "rule of inference": "правило выв",
    "scope of consideration": "обл. рассм",
    "solution": "решение",
    "soundness": "корректность",
    "state": "состояние",
    "symmetry attribute": "симм. призн",
    "system": "система",
    "temporal dimension of consideration": "врем. измер",
    "theorem": "теорема",
    "theory": "теория",
    "thesis": "тезис",
    "transformation": "преобраз.",
    "unification of laws": "объед. зак",
    "viewpoint": "точка зрения",
}

NODE_SPACING = 200
LEVEL_SEPARATION = 150


def parse_entities():
    entities = {}
    for f in sorted(ENTITIES_DIR.glob("*.yaml")):
        with open(f, encoding="utf-8") as fh:
            data = yaml.safe_load(fh)
            if data and isinstance(data, dict) and data.get("kind") == "entity":
                name = data.get("name", f.stem)
                namespace = (data.get("meta") or {}).get("entityNamespace", "unknown")
                entities[name] = {
                    "name": name,
                    "schema": data.get("schema", "entity_schema"),
                    "namespace": namespace,
                    "definition": (data.get("definition") or "").strip(),
                    "description": (data.get("description") or "").strip(),
                    "essentialAttributes": data.get("essentialAttributes") or {},
                    "accidentalAttributes": data.get("accidentalAttributes") or {},
                    "meta": data.get("meta") or {},
                    "essentialFeatures": data.get("essentialFeatures") or {},
                }
    return entities


def parse_relations():
    relations = []
    for rel_dir in sorted(RELATIONS_DIR.iterdir()):
        if not rel_dir.is_dir():
            continue
        rel_type = rel_dir.name
        for f in sorted(rel_dir.glob("*.yaml")):
            with open(f, encoding="utf-8") as fh:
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


def parse_translations(entities_dir=None):
    """Russian translations of entity content, keyed by the English name.

    Reads the translation wiki's entities. A translated entity is the same
    concept as the base-wiki entity of the same name and carries the annotative
    attributes `name_translation`, `definition_translation` and
    `description_translation`. Returns `{name: {"name", "definition",
    "description"}}` where a field is `None` when that wiki does not translate
    it, so the caller can fall back to the English value per field.
    """
    translations = {}
    for f in sorted((entities_dir or TRANSLATION_ENTITIES_DIR).glob("*.yaml")):
        with open(f, encoding="utf-8") as fh:
            data = yaml.safe_load(fh)
        if not data or not isinstance(data, dict):
            continue
        name = data.get("name", f.stem)

        def field(key):
            value = data.get(key)
            return value.strip() if value else None

        translations[name] = {
            "name": field("name_translation"),
            "definition": field("definition_translation"),
            "description": field("description_translation"),
        }
    return translations


def load_translations():
    """Russian translations for the language switcher.

    The meta_ontology_russian_translation wiki is the single translation source
    for this ontology: it restates every meta_ontology entity with its Russian
    name, definition and description.
    """
    return parse_translations(TRANSLATION_ENTITIES_DIR)


def parse_relation_translations(schemas_dir=None):
    """Russian names of relation schemas, keyed by relation type.

    Reads `name_translation` from the translation wiki's relation schemas. This
    wiki only declares `translatedEntity_schema`, so the map is empty and the
    renderer falls back to the English relation name; the loader stays generic so
    a future `extra_relations_schema.yaml` would be picked up automatically.
    """
    translations = {}
    for f in sorted((schemas_dir or TRANSLATION_SCHEMAS_DIR).glob("*.yaml")):
        with open(f, encoding="utf-8") as fh:
            data = yaml.safe_load(fh)
        for s in data or []:
            if not isinstance(s, dict) or "name" not in s:
                continue
            translated = s.get("name_translation")
            if not translated:
                continue
            rel_type = s["name"][:-7] if s["name"].endswith("_schema") else s["name"]
            translations[rel_type] = translated.strip()
    return translations


def load_schema_items():
    items = {}
    for f in sorted(SCHEMAS_DIR.glob("*.yaml")):
        with open(f, encoding="utf-8") as fh:
            data = yaml.safe_load(fh)
        for s in data or []:
            if isinstance(s, dict) and "name" in s:
                items[s["name"]] = s
    return items


def resolve_schema_attr(schema_name, key, schemas):
    seen = set()
    current = schema_name
    while current and current not in seen:
        seen.add(current)
        schema = schemas.get(current)
        if not schema:
            return None
        if schema.get(key) is not None:
            value = schema[key]
            return value if isinstance(value, list) else [value]
        current = schema.get("extends")
    return None


def schema_lineage_reaches(schema_name, base_schemas, schemas):
    seen = set()
    current = schema_name
    while current and current not in seen:
        if current in base_schemas:
            return True
        seen.add(current)
        schema = schemas.get(current)
        if not schema:
            return False
        current = schema.get("extends")
    return False


def compute_relation_types_reaching(base_schemas):
    schemas = load_schema_items()
    types = set()
    for name in schemas:
        if name.endswith("_schema") and schema_lineage_reaches(name, base_schemas, schemas):
            types.add(name[:-7])
    return types


def compute_inverse_relation_types():
    return compute_relation_types_reaching(INVERSE_BASE_SCHEMAS)


def compute_part_relation_types():
    return (
        compute_relation_types_reaching(PART_BASE_SCHEMAS),
        compute_relation_types_reaching(HAS_PART_BASE_SCHEMAS),
    )


def compute_relation_priorities():
    """Map every relation type to its importance rank (lower is more important).

    The rank is the index of the first schema in RELATION_PRIORITY reached while
    walking the schema's `extends` lineage, so sub-relations rank together with
    their prioritized parent. Relation types outside every prioritized lineage
    get the lowest rank (len(RELATION_PRIORITY)).
    """
    schemas = load_schema_items()
    priorities = {}
    for name in schemas:
        if not name.endswith("_schema"):
            continue
        rank = len(RELATION_PRIORITY)
        current = name
        seen = set()
        while current and current not in seen:
            if current in RELATION_PRIORITY:
                rank = min(rank, RELATION_PRIORITY.index(current))
            seen.add(current)
            current = (schemas.get(current) or {}).get("extends")
        priorities[name[:-7]] = rank
    return priorities


def parse_relation_schemas(entities, include_self=False):
    """Cross-product of every schema's resolved domain and range.

    `include_self` controls schema self-pairs (domain == range): the graph's
    "possible (schema)" edges keep them out (`False`, the default), while the
    entity detail lists need them (`True`) so "all specified relation schema
    items for the entity" are shown.
    """
    schemas = load_schema_items()
    possible_relations = []
    for name in sorted(schemas):
        domain = resolve_schema_attr(name, "domain", schemas)
        range_ = resolve_schema_attr(name, "range", schemas)
        if not domain or not range_:
            continue
        rel_type = name[:-7] if name.endswith("_schema") else name
        for d in domain:
            for r in range_:
                if d == r and not include_self:
                    continue
                if d in entities and r in entities:
                    possible_relations.append({"type": rel_type, "domain": d, "range": r})
    return possible_relations


def identify_instances(relations):
    instances = set()
    for rel in relations:
        if rel["type"] == "instanceOf":
            for inst in rel["domain"]:
                instances.add(inst)
    return instances


def build_identity_groups(entities, relations):
    parent = {}

    def find(x):
        parent.setdefault(x, x)
        root = x
        while parent[root] != root:
            root = parent[root]
        while parent[x] != root:
            parent[x], x = root, parent[x]
        return root

    def union(a, b):
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[ra] = rb

    for rel in relations:
        if rel["type"] == "sameIdentityAs":
            for d in rel["domain"]:
                for r in rel["range"]:
                    if d in entities and r in entities:
                        union(d, r)

    return {name: find(name) for name in entities}


def compute_levels(entities, relations, part_of_types, has_part_types):
    group_of = build_identity_groups(entities, relations)

    children = defaultdict(set)
    groups_with_superclass = set()

    for rel in relations:
        rel_type = rel["type"]
        if rel_type == "subclassOf" or rel_type in part_of_types:
            pairs = [(child, parent) for child in rel["domain"] for parent in rel["range"]]
        elif rel_type in has_part_types:
            pairs = [(child, parent) for child in rel["range"] for parent in rel["domain"]]
        elif rel_type == "disjointUnionOf":
            parent = rel["domain"][0] if rel["domain"] else None
            pairs = [(child, parent) for child in rel["range"]] if parent else []
        else:
            continue
        for child, parent in pairs:
            if child in entities and parent in entities:
                child_group = group_of[child]
                parent_group = group_of[parent]
                groups_with_superclass.add(child_group)
                if child_group != parent_group:
                    children[parent_group].add(child_group)

    root = group_of["entity"] if "entity" in entities else None
    if root is not None:
        for name in entities:
            group = group_of[name]
            if group != root and group not in groups_with_superclass:
                children[root].add(group)

    group_levels = {}
    if root is None:
        return {}

    group_levels[root] = 0
    indegree = defaultdict(int)
    for kids in children.values():
        for kid in kids:
            indegree[kid] += 1

    processed = {root}
    queue = deque([root])
    while queue:
        node = queue.popleft()
        for child in children[node]:
            if group_levels.get(child, -1) < group_levels[node] + 1:
                group_levels[child] = group_levels[node] + 1
            indegree[child] -= 1
            if indegree[child] == 0:
                processed.add(child)
                queue.append(child)

    cyclic_groups = set(group_of.values()) - processed
    if cyclic_groups:
        names_by_group = defaultdict(list)
        for name, group in group_of.items():
            names_by_group[group].append(name)
        affected = sorted(n for g in cyclic_groups for n in names_by_group[g])
        print(f"  WARNING: cycle in subclassOf/partOf/disjointUnionOf affects: {', '.join(affected)}")
        print("  These entities are placed at the bottom level; fix the cycle in the data")
        bottom = max(group_levels.values()) + 1
        for group in cyclic_groups:
            group_levels[group] = bottom

    return {name: group_levels[group_of[name]] for name in entities if group_of[name] in group_levels}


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


def count_parts(entities, relations, part_of_types, has_part_types):
    parts_by_whole = defaultdict(set)
    for rel in relations:
        rel_type = rel["type"]
        if rel_type in part_of_types:
            for part in rel["domain"]:
                for whole in rel["range"]:
                    if whole in entities and part in entities:
                        parts_by_whole[whole].add(part)
        elif rel_type in has_part_types:
            for whole in rel["domain"]:
                for part in rel["range"]:
                    if whole in entities and part in entities:
                        parts_by_whole[whole].add(part)
    return {whole: len(parts) for whole, parts in parts_by_whole.items()}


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
        entities_in_level = sorted(level_groups[level], key=lambda e: (-counts.get(e, 0), e))
        for i, name in enumerate(entities_in_level):
            x = i * NODE_SPACING
            y = level * LEVEL_SEPARATION
            positions[name] = (x, y)

    return positions


def compute_entity_relations(entities, relations, schema_relations):
    """Outgoing/incoming relation strings for every entity.

    Asserted relation items come first; then every schema-specified pair
    (`schema_relations`, see parse_relation_schemas(include_self=True)) that is
    not already asserted as the same (type, domain, range) triple is merged in.
    Schema items are unmarked and include self-pairs, so the lists carry all
    relation schema items specified for the entity.
    """
    rels = {name: {"out": [], "in": []} for name in entities}
    asserted = set()
    for rel in relations:
        rel_type = rel["type"]
        for d in rel["domain"]:
            for r in rel["range"]:
                if d in entities and r in entities:
                    asserted.add((rel_type, d, r))
                    rels[d]["out"].append(f"{rel_type} -> {r}")
                    rels[r]["in"].append(f"{d} -> {rel_type}")
    for rel in schema_relations:
        rel_type = rel["type"]
        d = rel["domain"]
        r = rel["range"]
        if (rel_type, d, r) in asserted:
            continue
        rels[d]["out"].append(f"{rel_type} -> {r}")
        rels[r]["in"].append(f"{d} -> {rel_type}")
    return rels


def compute_abbreviations(entities, total_counts, display_names=None, abbreviations=None):
    """Return a unique abbreviation for every entity.

    REQUIREMENT: abbreviation names for entities MUST be unique. The base
    abbreviation for a name comes from `abbreviations` (ABBREVIATIONS for
    English, RU_ABBREVIATIONS for Russian), or is the first 12 characters of the
    `display_names` value (the entity's name in the rendered language). Each
    base is truncated to the room left in the node label after the "(<count>)"
    suffix (15 chars total). Because different names can truncate to the same
    prefix, collisions are resolved deterministically by appending an increasing
    numeric suffix (2, 3, ...), shortening the stem as needed to preserve the
    label width.

    Two entities never receive the same abbreviation, so graph nodes remain
    visually distinguishable. `display_names`/`abbreviations` default to the
    English names and ABBREVIATIONS, so the English call is unchanged.
    """
    display_names = display_names or {name: name for name in entities}
    abbreviations = ABBREVIATIONS if abbreviations is None else abbreviations
    max_name_len = {name: 15 - len(f"({total_counts.get(name, 0)})") for name in entities}
    candidates = {}
    for name in entities:
        base = abbreviations.get(name, display_names[name][:12])
        candidates[name] = base[:max_name_len[name]]

    used = {}
    for name in sorted(candidates):
        candidate = candidates[name]
        if candidate in used:
            suffix = 2
            while True:
                tail = str(suffix)
                trimmed = candidate[: max(0, max_name_len[name] - len(tail))] + tail
                if trimmed not in used:
                    candidate = trimmed
                    break
                suffix += 1
        used[candidate] = name
    return {name: cand for cand, name in used.items()}


def build_graph_data(entities, relations, levels, subclass_counts, part_counts, instance_counts, positions, possible_relations, inverse_types, reversed_types, translations=None, relation_translations=None, schema_relations=None):
    translations = translations or {}
    relation_translations = relation_translations or {}

    def display_label(rel_type, lang="en"):
        """Relation name to print on a link, in the requested language.

        Russian names come from the translation wiki's relation schemas; this
        wiki does not translate relation names, so every relation keeps its
        English style label.
        """
        if lang == "ru":
            return relation_translations.get(rel_type, display_label(rel_type))
        return RELATION_STYLES.get(rel_type, {"label": rel_type})["label"]

    if schema_relations is None:
        schema_relations = possible_relations
    entity_relations = compute_entity_relations(entities, relations, schema_relations)
    total_counts = {
        name: subclass_counts.get(name, 0) + part_counts.get(name, 0) + instance_counts.get(name, 0)
        for name in entities
    }
    en_abbreviations = compute_abbreviations(entities, total_counts)
    ru_names = {
        name: (translations.get(name) or {}).get("name") or name
        for name in entities
    }
    ru_abbreviation_bases = {}
    for name in entities:
        if name in translations:
            ru_abbreviation_bases[name] = RU_ABBREVIATIONS.get(name, ru_names[name][:12])
        else:
            ru_abbreviation_bases[name] = ABBREVIATIONS.get(name, name[:12])
    ru_abbreviations = compute_abbreviations(
        entities, total_counts, display_names=ru_names, abbreviations=ru_abbreviation_bases
    )
    nodes = []
    for name, ent in entities.items():
        schema = ent["schema"]
        color = NAMESPACE_COLORS.get(ent["namespace"], DEFAULT_NAMESPACE_COLOR)

        sc = subclass_counts.get(name, 0)
        pc = part_counts.get(name, 0)
        ic = instance_counts.get(name, 0)
        total = sc + pc + ic

        count_str = f"({total})"
        translation = translations.get(name) or {}
        ru_definition = translation.get("definition") or ent["definition"]
        ru_description = translation.get("description") or ent["description"]

        x, y = positions[name]

        nodes.append({
            "id": name,
            "label": f"{en_abbreviations[name]}{count_str}",
            "labels": {
                "en": f"{en_abbreviations[name]}{count_str}",
                "ru": f"{ru_abbreviations[name]}{count_str}",
            },
            "x": x,
            "y": y,
            "fixed": {"x": True, "y": True},
            "color": {"background": color, "border": color, "highlight": {"background": color, "border": "#000"}},
            "shape": "box",
            "font": {"color": "#FFFFFF", "size": 14},
            "margin": 10,
            "schema": ent["schema"],
            "namespace": ent["namespace"],
            "names": {"en": name, "ru": ru_names[name]},
            "definitions": {"en": ent["definition"], "ru": ru_definition},
            "descriptions": {"en": ent["description"], "ru": ru_description},
            "essentialAttributes": ent["essentialAttributes"],
            "accidentalAttributes": ent["accidentalAttributes"],
            "meta": ent["meta"],
            "essentialFeatures": ent["essentialFeatures"],
            "relationsOut": entity_relations[name]["out"],
            "relationsIn": entity_relations[name]["in"],
            "subclassCount": sc,
            "partCount": pc,
            "instanceCount": ic,
        })

    edges = []
    edge_id = 0
    actual_keys = set()
    present_types = set()
    relation_priorities = compute_relation_priorities()

    # Domain/range pairs of direct (non-inverse) relations. An inverse relation
    # whose own pair is the swap of one of these forms a double-direction link.
    direct_pairs = set()
    for rel in relations:
        if rel["type"] in inverse_types:
            continue
        for d in rel["domain"]:
            for r in rel["range"]:
                if d in entities and r in entities:
                    direct_pairs.add((d, r))

    # REQUIREMENT: when several distinct relations connect the same two nodes in
    # the same direction, only the most important one is rendered. Candidates are
    # collected first, then the best (lowest rank) per directed pair is kept;
    # ties keep the first relation encountered.
    candidates = []
    for rel in relations:
        rel_type = rel["type"]
        style = RELATION_STYLES.get(rel_type, {"color": "#999999", "dashes": False, "label": rel_type})
        priority = relation_priorities.get(rel_type, len(RELATION_PRIORITY))
        for d in rel["domain"]:
            for r in rel["range"]:
                if d in entities and r in entities:
                    frm = r if rel_type in reversed_types else d
                    to = d if rel_type in reversed_types else r
                    double_direction = rel_type in inverse_types and (r, d) in direct_pairs
                    en_label = "" if double_direction else display_label(rel_type)
                    ru_label = "" if double_direction else display_label(rel_type, "ru")
                    edge = {
                        "from": frm,
                        "to": to,
                        "label": en_label,
                        "labels": {"en": en_label, "ru": ru_label},
                        "titleLabels": {"en": display_label(rel_type), "ru": display_label(rel_type, "ru")},
                        "relType": rel_type,
                        "domain": d,
                        "range": r,
                        "color": {"color": style["color"]},
                        "dashes": style["dashes"],
                        "arrows": "to",
                        "font": {"size": 10, "align": "middle", "color": style["color"]},
                        "possible": False,
                    }
                    if not rel.get("is_correct", True):
                        edge["color"] = {"color": INCORRECT_COLOR}
                        edge["dashes"] = INCORRECT_DASHES
                        edge["font"]["color"] = INCORRECT_COLOR
                        edge["incorrect"] = True
                    actual_keys.add((frm, to, rel_type))
                    candidates.append((edge, priority))

    best_by_pair = {}
    for edge, priority in candidates:
        key = (edge["from"], edge["to"])
        current = best_by_pair.get(key)
        if current is None or priority < current[1]:
            best_by_pair[key] = (edge, priority)

    for edge, _ in best_by_pair.values():
        edge["id"] = edge_id
        edge_id += 1
        present_types.add(edge["relType"])
        edges.append(edge)

    for rel in possible_relations:
        rel_type = rel["type"]
        d = rel["domain"]
        r = rel["range"]
        if d not in entities or r not in entities:
            continue
        frm = r if rel_type in reversed_types else d
        to = d if rel_type in reversed_types else r
        if (frm, to, rel_type) in actual_keys:
            continue
        edge = {
            "id": edge_id,
            "from": frm,
            "to": to,
            "label": display_label(rel_type),
            "labels": {"en": display_label(rel_type), "ru": display_label(rel_type, "ru")},
            "titleLabels": {"en": display_label(rel_type), "ru": display_label(rel_type, "ru")},
            "relType": rel_type,
            "domain": d,
            "range": r,
            "color": {"color": POSSIBLE_COLOR},
            "dashes": POSSIBLE_DASHES,
            "arrows": "to",
            "font": {"size": 10, "align": "middle", "color": POSSIBLE_COLOR},
            "possible": True,
            "hidden": True,
        }
        edges.append(edge)
        edge_id += 1

    return {"nodes": nodes, "edges": edges, "relation_types": sorted(present_types)}


def generate_html(graph_data):
    nodes_json = json.dumps(graph_data["nodes"], indent=2, ensure_ascii=False)
    edges_json = json.dumps(graph_data["edges"], indent=2, ensure_ascii=False)
    ui_text_json = json.dumps(UI_TEXT, ensure_ascii=False)
    rel_types = sorted({e["relType"] for e in graph_data["edges"] if not e["possible"]})
    possible_rel_types = sorted({e["relType"] for e in graph_data["edges"] if e["possible"]})

    legend_items = ""
    for namespace, color in NAMESPACE_COLORS.items():
        legend_items += f'<div><span style="background:{color};padding:2px 8px;margin-right:5px;">&nbsp;</span>{namespace}</div>\n'

    rel_legend = ""
    for rel_type in graph_data["relation_types"]:
        style = RELATION_STYLES.get(rel_type, {"color": "#999999", "dashes": False})
        dashes = "dashed" if style["dashes"] else "solid"
        rel_legend += f'<div><span style="border-top:2px {dashes} {style["color"]};width:20px;display:inline-block;margin-right:5px;"></span>{rel_type}</div>\n'
    rel_legend += f'<div><span style="border-top:2px dotted {POSSIBLE_COLOR};width:20px;display:inline-block;margin-right:5px;"></span><span data-i18n="possibleSchema">possible (schema)</span></div>\n'
    if any(e.get("incorrect") for e in graph_data["edges"]):
        rel_legend += f'<div><span style="border-top:2px dashed {INCORRECT_COLOR};width:20px;display:inline-block;margin-right:5px;"></span><span data-i18n="markedIncorrect">marked incorrect (is_correct: false)</span></div>\n'

    label_styles = {s["label"]: s for s in RELATION_STYLES.values()}
    checkboxes = ""
    for rt in rel_types:
        style = label_styles.get(rt, {"color": "#999"})
        checkboxes += f'<label style="margin-right:10px;"><input type="checkbox" checked data-rel="{rt}"> <span style="color:{style["color"]}">{rt}</span></label>\n'

    possible_checkboxes = ""
    for rt in possible_rel_types:
        possible_checkboxes += f'<label style="margin-right:10px;"><input type="checkbox" checked data-possible-rel="{rt}"> <span style="color:{POSSIBLE_COLOR}">{rt}</span></label>\n'

    return f"""<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Meta-Ontology Graph</title>
    <script src="{VIS_NETWORK_SRC}" integrity="{VIS_NETWORK_INTEGRITY}" crossorigin="anonymous"></script>
    <style>
        body {{ font-family: Arial, sans-serif; margin: 0; padding: 0; }}
        #container {{ display: flex; height: 100vh; }}
        #sidebar {{ width: 300px; border-right: 1px solid #ccc; background: #f9f9f9; display: flex; flex-direction: column; }}
        #sidebar-scroll {{ flex: 1; overflow-y: auto; }}
        #graph {{ flex: 1; position: relative; }}
        h3 {{ margin-top: 15px; margin-bottom: 8px; }}
        .legend {{ font-size: 12px; margin-bottom: 10px; }}
        #search {{ width: 100%; padding: 5px; margin-bottom: 10px; box-sizing: border-box; }}
        .filter-section {{ margin-bottom: 15px; }}
        div.vis-tooltip {{ white-space: normal !important; max-width: 450px; }}
        .tabs {{ display: flex; border-bottom: 1px solid #ccc; background: #ececec; }}
        .tab {{ flex: 1; padding: 10px; text-align: center; cursor: pointer; border: none; background: #ececec; font-size: 14px; }}
        .tab.active {{ background: #f9f9f9; font-weight: bold; border-bottom: 2px solid #4A90D9; }}
        .tab-content {{ padding: 15px; }}
        #tab-entity {{ display: none; }}
        #entity-detail {{ font-size: 13px; line-height: 1.4; user-select: text; }}
        #entity-detail h2 {{ margin: 0 0 4px 0; font-size: 18px; }}
        #entity-detail .meta {{ color: #666; font-size: 12px; margin-bottom: 10px; }}
        #entity-detail h4 {{ margin: 12px 0 4px 0; font-size: 13px; text-transform: uppercase; color: #555; }}
        #entity-detail ul {{ margin: 0 0 8px 0; padding-left: 18px; }}
        #entity-detail .attr-table {{ width: 100%; border-collapse: collapse; margin-bottom: 8px; }}
        #entity-detail .attr-table td {{ border: 1px solid #ddd; padding: 4px 6px; vertical-align: top; }}
        #entity-detail .attr-table td.k {{ white-space: nowrap; font-weight: bold; background: #f4f4f4; width: 40%; }}
        #copy-btn {{ display: block; width: 100%; padding: 8px; margin: 12px 0; background: #4A90D9; color: #fff; border: none; border-radius: 3px; cursor: pointer; font-size: 14px; }}
        #copy-btn:hover {{ background: #3a78b8; }}
        #hint {{ position: absolute; bottom: 10px; left: 10px; background: rgba(0,0,0,0.65); color: #fff; padding: 4px 10px; border-radius: 3px; font-size: 12px; pointer-events: none; }}
        #lang-switch {{ display: flex; gap: 6px; padding: 8px; background: #ececec; border-top: 1px solid #ccc; }}
        #lang-switch button {{ flex: 1; padding: 6px; cursor: pointer; border: 1px solid #ccc; background: #fff; border-radius: 3px; font-size: 13px; }}
        #lang-switch button.active {{ background: #4A90D9; color: #fff; border-color: #4A90D9; font-weight: bold; }}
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
                <h3 data-i18n="title">Meta-Ontology Graph</h3>
                <p id="stats"></p>

                <h3 data-i18n="search">Search</h3>
                <input type="text" id="search" placeholder="Search entity...">
                <div id="focus-label" style="min-height:1.2em;margin:5px 0;font-size:13px;"></div>

                <h3 data-i18n="namespaces">Entity Namespaces</h3>
                <div class="legend">{legend_items}</div>

                <h3 data-i18n="relationTypes">Relation Types</h3>
                <div class="legend">{rel_legend}</div>

                <h3 data-i18n="filterRelations">Filter Relations</h3>
                <div class="filter-section">{checkboxes}</div>

                <h3><span data-i18n="possibleRelations">Possible Relations</span> <span style="font-weight:normal;font-size:11px;" data-i18n="shownOnFocus">(shown on focus)</span></h3>
                <label><input type="checkbox" id="show-possible" checked> <span data-i18n="showPossible">Show possible relations</span></label>
                <div class="filter-section possible-filter">{possible_checkboxes}</div>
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

    <script>
        const UI_TEXT = {ui_text_json};
        const NODE_COUNT = {len(graph_data['nodes'])};
        const EDGE_COUNT = {len(graph_data['edges'])};
        const allNodes = {nodes_json};
        const allEdges = {edges_json};

        let currentLang = 'en';

        // vis-network renders HTML tooltips only when the title is a DOM
        // element; plain strings are inserted via innerText. Build the title
        // as a DOM element so <b>/<br> render as markup/newlines.
        function titleElement(htmlText) {{
            const el = document.createElement('div');
            el.innerHTML = htmlText;
            return el;
        }}

        function nodeDisplayName(n, lang) {{
            return n.names[lang] || n.names.en;
        }}

        function nodeTitleHtml(n, lang) {{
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
        }}

        function edgeTitleHtml(e, lang) {{
            const t = UI_TEXT[lang];
            // A double-direction inverse edge blanks its printed label but the
            // tooltip still names the relation, so prefer titleLabels.
            const titleLabels = e.titleLabels || e.labels;
            const label = titleLabels[lang] || titleLabels.en;
            let suffix = '';
            if (e.possible) {{ suffix = ' (' + t.possibleSchema.replace(/\\s*\\(.*\\)/, '') + ')'; }}
            if (e.incorrect) {{ suffix += ' \\u2014 ' + t.markedIncorrect; }}
            return escapeHtml(label) + suffix + ': ' + escapeHtml(e.domain) + ' \\u2192 ' + escapeHtml(e.range);
        }}

        let nodes = null;
        let edges = null;

        function applyLanguage(lang) {{
            currentLang = lang;
            document.documentElement.lang = lang;
            document.querySelectorAll('#lang-switch button').forEach(function(b) {{
                b.classList.toggle('active', b.dataset.lang === lang);
            }});
            document.querySelectorAll('[data-i18n]').forEach(function(el) {{
                const key = el.dataset.i18n;
                if (UI_TEXT[lang][key] !== undefined) {{ el.textContent = UI_TEXT[lang][key]; }}
            }});
            document.getElementById('search').placeholder = UI_TEXT[lang].searchPlaceholder;
            document.getElementById('stats').textContent =
                UI_TEXT[lang].nodes + ': ' + NODE_COUNT + ' | ' + UI_TEXT[lang].edges + ': ' + EDGE_COUNT;

            if (nodes && edges) {{
                nodes.update(allNodes.map(function(n) {{
                    return {{
                        id: n.id,
                        label: n.labels[lang] || n.labels.en,
                        title: titleElement(nodeTitleHtml(n, lang))
                    }};
                }}));
                edges.update(allEdges.map(function(e) {{
                    return {{
                        id: e.id,
                        label: e.labels[lang] || e.labels.en,
                        title: edgeTitleHtml(e, lang)
                    }};
                }}));
            }}

            if (selectedNode !== null) {{
                renderEntityDetail(selectedNode);
            }} else {{
                currentDetailText = '';
            }}
            refresh();
        }}

        document.querySelectorAll('#lang-switch button').forEach(function(b) {{
            b.addEventListener('click', function() {{ applyLanguage(b.dataset.lang); }});
        }});

        nodes = new vis.DataSet(allNodes);
        edges = new vis.DataSet(allEdges);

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
            document.querySelectorAll('input[data-rel]:checked').forEach(cb => enabled.add(cb.dataset.rel));
            return enabled;
        }}

        function enabledPossibleRelTypes() {{
            const enabled = new Set();
            document.querySelectorAll('input[data-possible-rel]:checked').forEach(cb => enabled.add(cb.dataset.possibleRel));
            return enabled;
        }}

        function showPossibleChecked() {{
            return document.getElementById('show-possible').checked;
        }}

        function refresh() {{
            const query = document.getElementById('search').value.toLowerCase();
            const enabled = enabledRelTypes();
            const possibleEnabled = enabledPossibleRelTypes();
            const showPossible = showPossibleChecked();

            const nodeUpdates = allNodes.map(function(n) {{
                const haystack = ((n.names[currentLang] || n.names.en) + ' ' + n.names.en).toLowerCase();
                return {{ id: n.id, hidden: query ? !haystack.includes(query) : false }};
            }});
            nodes.update(nodeUpdates);

            const related = new Set();
            if (selectedNode !== null) {{
                related.add(selectedNode);
            }}

            let possibleCount = 0;
            const edgeUpdates = allEdges.map(e => {{
                let visible;
                if (e.possible) {{
                    visible = showPossible && selectedNode !== null && possibleEnabled.has(e.relType);
                }} else {{
                    visible = enabled.has(e.relType);
                }}
                if (visible && selectedNode !== null) {{
                    visible = (e.from === selectedNode || e.to === selectedNode);
                }}
                if (visible) {{
                    related.add(e.from);
                    related.add(e.to);
                    if (e.possible) possibleCount += 1;
                }}
                return {{ id: e.id, hidden: !visible }};
            }});
            edges.update(edgeUpdates);

            applyHighlight(selectedNode, related);
            updateFocusLabel(possibleCount);
        }}

        function applyHighlight(selectedNode, related) {{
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

        function updateFocusLabel(possibleCount) {{
            if (selectedNode === null) {{
                document.getElementById('focus-label').innerHTML = '';
                return;
            }}
            const t = UI_TEXT[currentLang];
            const node = allNodes.find(function(x) {{ return x.id === selectedNode; }});
            const name = node ? nodeDisplayName(node, currentLang) : selectedNode;
            let html = '<b>' + escapeHtml(t.focus) + '</b> ' + escapeHtml(name)
                + ' <span style="color:#888;">' + escapeHtml(t.clearFocus) + '</span>';
            if (possibleCount > 0) {{
                const word = possibleCount > 1 ? t.possibleRelationPlural : t.possibleRelation;
                html += '<br><span style="color:#AAAAAA;">' + possibleCount + ' ' + escapeHtml(word) + '</span>';
            }}
            document.getElementById('focus-label').innerHTML = html;
        }}

        document.getElementById('search').addEventListener('input', refresh);
        document.querySelectorAll('input[data-rel]').forEach(cb => cb.addEventListener('change', refresh));
        document.querySelectorAll('input[data-possible-rel]').forEach(cb => cb.addEventListener('change', refresh));
        document.getElementById('show-possible').addEventListener('change', refresh);

        function switchTab(tab) {{
            const overviewTab = document.getElementById('tab-overview');
            const entityTab = document.getElementById('tab-entity');
            const overviewBtn = document.getElementById('tab-btn-overview');
            const entityBtn = document.getElementById('tab-btn-entity');
            if (tab === 'entity') {{
                overviewTab.style.display = 'none';
                entityTab.style.display = 'block';
                overviewBtn.classList.remove('active');
                entityBtn.classList.add('active');
            }} else {{
                overviewTab.style.display = 'block';
                entityTab.style.display = 'none';
                overviewBtn.classList.add('active');
                entityBtn.classList.remove('active');
            }}
        }}

        document.getElementById('tab-btn-overview').addEventListener('click', function() {{ switchTab('overview'); }});
        document.getElementById('tab-btn-entity').addEventListener('click', function() {{ switchTab('entity'); }});

        let currentDetailText = '';

        function escapeHtml(s) {{
            return String(s)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        }}

        // Render Markdown-style links ([label](https://...)) as clickable
        // anchors while escaping all other HTML in the surrounding text.
        const MARKDOWN_LINK_RE = /\\[([^\\]]+)\\]\\((https?:\\/\\/[^\\s)]+)\\)/g;

        function linkify(text) {{
            const escaped = escapeHtml(text);
            return escaped.replace(MARKDOWN_LINK_RE, function(match, label, url) {{
                return '<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + label + '</a>';
            }});
        }}

        function fmt(v) {{
            if (v !== null && typeof v === 'object') {{ return JSON.stringify(v); }}
            return String(v);
        }}

        function formatAttrs(obj) {{
            if (!obj || Object.keys(obj).length === 0) {{ return '<p style="color:#888;">&mdash;</p>'; }}
            let html = '<table class="attr-table">';
            for (const k in obj) {{
                const val = fmt(obj[k]);
                html += '<tr><td class="k">' + escapeHtml(k) + '</td><td>' + linkify(val) + '</td></tr>';
            }}
            html += '</table>';
            return html;
        }}

        function relationList(items) {{
            if (!items || items.length === 0) {{ return '<p style="color:#888;">&mdash;</p>'; }}
            let html = '<ul>';
            items.forEach(function(i) {{ html += '<li>' + escapeHtml(i) + '</li>'; }});
            html += '</ul>';
            return html;
        }}

        function buildDetailText(n) {{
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
            const ess = n.essentialAttributes || {{}};
            if (Object.keys(ess).length) {{
                lines.push('');
                lines.push(t.essentialAttributes + ':');
                for (const k in ess) {{ lines.push('  ' + k + ': ' + fmt(ess[k])); }}
            }}
            const acc = n.accidentalAttributes || {{}};
            if (Object.keys(acc).length) {{
                lines.push('');
                lines.push(t.accidentalAttributes + ':');
                for (const k in acc) {{ lines.push('  ' + k + ': ' + fmt(acc[k])); }}
            }}
            const meta = n.meta || {{}};
            if (Object.keys(meta).length) {{
                lines.push('');
                lines.push(t.meta + ':');
                for (const k in meta) {{ lines.push('  ' + k + ': ' + fmt(meta[k])); }}
            }}
            const feat = n.essentialFeatures || {{}};
            if (Object.keys(feat).length) {{
                lines.push('');
                lines.push(t.essentialFeatures + ':');
                lines.push('  ' + JSON.stringify(feat));
            }}
            const out = n.relationsOut || [];
            if (out.length) {{
                lines.push('');
                lines.push(t.outgoingRelations + ':');
                out.forEach(function(r) {{ lines.push('  ' + r); }});
            }}
            const inn = n.relationsIn || [];
            if (inn.length) {{
                lines.push('');
                lines.push(t.incomingRelations + ':');
                inn.forEach(function(r) {{ lines.push('  ' + r); }});
            }}
            return lines.join('\\n');
        }}

        function renderEntityDetail(id) {{
            const n = allNodes.find(function(x) {{ return x.id === id; }});
            if (!n) {{ return; }}
            const t = UI_TEXT[currentLang];
            const definition = n.definitions[currentLang] || n.definitions.en;
            const description = n.descriptions[currentLang] || n.descriptions.en;
            currentDetailText = buildDetailText(n);
            let html = '<h2>' + escapeHtml(nodeDisplayName(n, currentLang)) + '</h2>';
            html += '<div class="meta">' + escapeHtml(t.schema) + ': ' + escapeHtml(n.schema) + ' &middot; ' + escapeHtml(t.namespace) + ': ' + escapeHtml(n.namespace) + '</div>';
            html += '<div class="meta">' + escapeHtml(t.subclasses) + ': ' + n.subclassCount + ' &middot; ' + escapeHtml(t.parts) + ': ' + n.partCount + ' &middot; ' + escapeHtml(t.instances) + ': ' + n.instanceCount + '</div>';
            html += '<h4>' + escapeHtml(t.definition) + '</h4><p>' + (linkify(definition) || '&mdash;') + '</p>';
            html += '<h4>' + escapeHtml(t.description) + '</h4><p style="white-space:pre-wrap;">' + (linkify(description) || '&mdash;') + '</p>';
            if (Object.keys(n.essentialAttributes || {{}}).length) {{ html += '<h4>' + escapeHtml(t.essentialAttributes) + '</h4>' + formatAttrs(n.essentialAttributes); }}
            if (Object.keys(n.accidentalAttributes || {{}}).length) {{ html += '<h4>' + escapeHtml(t.accidentalAttributes) + '</h4>' + formatAttrs(n.accidentalAttributes); }}
            if (Object.keys(n.meta || {{}}).length) {{ html += '<h4>' + escapeHtml(t.meta) + '</h4>' + formatAttrs(n.meta); }}
            if (Object.keys(n.essentialFeatures || {{}}).length) {{ html += '<h4>' + escapeHtml(t.essentialFeatures) + '</h4>' + formatAttrs(n.essentialFeatures); }}
            html += '<h4>' + escapeHtml(t.outgoingRelations) + '</h4>' + relationList(n.relationsOut);
            html += '<h4>' + escapeHtml(t.incomingRelations) + '</h4>' + relationList(n.relationsIn);
            document.getElementById('entity-detail').innerHTML = html;
        }}

        function showEntity(id) {{
            renderEntityDetail(id);
            switchTab('entity');
        }}

        function fallbackCopy(text, onDone) {{
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.left = '-9999px';
            document.body.appendChild(ta);
            ta.select();
            let ok = false;
            try {{ ok = document.execCommand('copy'); }} catch (e) {{}}
            document.body.removeChild(ta);
            onDone(ok);
        }}

        function copySummary() {{
            if (!currentDetailText) {{ return; }}
            const onDone = function(ok) {{
                const btn = document.getElementById('copy-btn');
                const original = UI_TEXT[currentLang].copySummary;
                btn.textContent = ok ? UI_TEXT[currentLang].copied : UI_TEXT[currentLang].copyFailed;
                setTimeout(function() {{ btn.textContent = original; }}, 2000);
            }};
            if (navigator.clipboard && window.isSecureContext) {{
                navigator.clipboard.writeText(currentDetailText).then(function() {{ onDone(true); }}, function() {{ fallbackCopy(currentDetailText, onDone); }});
            }} else {{
                fallbackCopy(currentDetailText, onDone);
            }}
        }}

        document.getElementById('copy-btn').addEventListener('click', copySummary);

        network.on('click', function(params) {{
            if (params.nodes.length > 0) {{
                const id = params.nodes[0];
                const srcEvent = params.event ? params.event.srcEvent : null;
                if (srcEvent && (srcEvent.ctrlKey || srcEvent.metaKey)) {{
                    if (srcEvent.preventDefault) {{ srcEvent.preventDefault(); }}
                    showEntity(id);
                    return;
                }}
                selectedNode = (selectedNode === id) ? null : id;
                refresh();
                renderEntityDetail(id);
            }}
        }});

        applyLanguage('en');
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

    print("Deriving part and inverse relation types from schemas...")
    part_of_types, has_part_types = compute_part_relation_types()
    print(f"  Part relation types (schema lineage): {', '.join(sorted(part_of_types | has_part_types))}")
    inverse_types = compute_inverse_relation_types()
    print(f"  Inverse relation types (schema lineage): {', '.join(sorted(inverse_types))}")
    reversed_types = set(REVERSED_EDGE_TYPES) | part_of_types

    print("Computing hierarchical levels...")
    levels = compute_levels(entities, relations, part_of_types, has_part_types)
    level_dist = defaultdict(int)
    for l in levels.values():
        level_dist[l] += 1
    print(f"  Level distribution: {dict(sorted(level_dist.items()))}")

    print("Counting relations...")
    subclass_counts = count_transitive_subclasses(entities, relations)
    part_counts = count_parts(entities, relations, part_of_types, has_part_types)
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

    print("Parsing relation schemas...")
    schema_relations = parse_relation_schemas(entities, include_self=True)
    possible_relations = [p for p in schema_relations if p["domain"] != p["range"]]
    print(f"  Found {len(possible_relations)} possible relations from schemas")
    print(f"  Schema-specified pairs for entity lists: {len(schema_relations)} (incl. {len(schema_relations) - len(possible_relations)} self-pairs)")

    print("Loading Russian translations...")
    translations = load_translations()
    relation_translations = parse_relation_translations()
    translated = sorted(n for n in entities if n in translations)
    print(f"  Translated entities: {len(translated)}/{len(entities)}")
    print(f"  Translated relation types: {', '.join(sorted(relation_translations)) or '(none)'}")

    print("Building graph data...")
    graph_data = build_graph_data(entities, relations, levels, subclass_counts, part_counts, instance_counts, positions, possible_relations, inverse_types, reversed_types, translations, relation_translations, schema_relations)

    print("Generating HTML...")
    html_text = generate_html(graph_data)

    OUTPUT_HTML.parent.mkdir(parents=True, exist_ok=True)
    with open(OUTPUT_HTML, "w", encoding="utf-8") as f:
        f.write(html_text)

    print(f"Done! Open: {OUTPUT_HTML}")


if __name__ == "__main__":
    main()
