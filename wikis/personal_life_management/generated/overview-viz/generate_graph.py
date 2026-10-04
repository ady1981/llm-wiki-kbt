#!/usr/bin/env python3
"""Generate interactive hierarchical visualization of the personal_life_management wiki.

Renders the personal_life_management namespace entities together with every
dependency entity on the chain up to the root `entity` (the base meta_ontology is
read to resolve those dependencies). Every own entity is rendered; base
meta_ontology entities are pulled in only as dependencies of the own ones.

REQUIREMENTS:
- Within the personal-life-connected subgraph, all `partOf` relations MUST be
  rendered, including every subrelation whose schema extends `partOf_schema`
  (e.g. `conceptuallyContainedIn`, `compositionallyPartOf`, `spatiallyLocatedIn`,
  `structuralPartOf`); membership is decided by walking the schema `extends`
  chain, not by a hard-coded list. These are rendered as cross-links, and
  containment is NOT a dependency, so it MUST NOT pull in a node or extend a
  link path to `entity`. It DOES, however, order the vertical hierarchy (see the
  part/whole requirement below). Unrelated base-ontology `partOf`-family
  relations with no personal-life connection MUST NOT be rendered.
- EVERY rendered part entity MUST sit strictly BELOW its whole entity in the
  vertical hierarchy, i.e. for every personal-life-connected `partOf`-family
  relation the part (domain) MUST have a greater level than the whole (range).
  For example `personal information management frame of reference` MUST be below
  `Ivan Ivanovich Ivanov perspective of consideration`. `compute_levels` follows
  containment as a hierarchy edge (whole is the parent, part the child); a cycle
  that would push a part to or above its whole is lifted so
  `level(part) > level(whole)` always holds. Containment never adds a node: only
  relations whose endpoints are already rendered contribute a level.
- Both endpoints of every personal-life-connected `partOf`-family relation MUST
  be present as nodes, including meta_ontology entities. The instance filter MUST
  NOT hide such a `partOf` relation or strand one of its endpoints. Endpoints are
  collected by transitive reachability from the personal_life_management
  namespace over the `partOf` family.
- EVERY personal_life_management entity MUST be rendered and MUST have a link
  path to the root `entity`. A link path is a *directed* dependency chain from
  the entity up to `entity`: `subclassOf`/`dependsOn`/`instanceDependsOn`/
  `instanceOf` run domain -> range, while `disjointUnionOf` runs member -> union.
  Containment (`partOf` family) is NOT a dependency and never contributes to a
  link path or to node inclusion, but it DOES order the rendered hierarchy
  (whole above part), so `compute_levels` follows containment edges for placement
  in addition to these dependency edges. The rendered hierarchy (`compute_levels`)
  MUST follow the dependency edges, `instanceOf` included, so an entity is placed
  under the class it is an instance of rather than directly under `entity`. For
  example:
  `personal information management frame of reference --instanceOf--> frame of
  reference --subclassOf--> abstract --disjointUnionOf--> entity`. A personal-life
  entity is never dropped merely because it is an instance, and it is never left
  dangling: when no directed path to `entity` exists through the actual
  dependency relations, an implicit `subclassOf entity` visualization edge is
  added so the node joins the tree (this applies to an own entity that only
  carries `partOf` links and no dependency relation). Under the `entity_schema`
  description (primary_schema.yaml) every
  entity already reaches `entity` through an explicit `subclassOf`/`instanceOf`
  relation, so this edge is a visualization-only fallback.
- EVERY instance (`instanceOf` domain) MUST be rendered BELOW its class
  (`instanceOf` range) in the vertical hierarchy. `compute_levels` treats
  `instanceOf` like any other dependency edge, classes dropped by the instance
  filter are restored, and a violated ordering (e.g. caused by a cycle) is
  lifted so `level(instance) > level(class)` always holds.
- Backward `hasPart`-family relations (`hasPart`, `hasCompositionalPart`,
  `hasConceptualPart`, `hasSpatialPart`, `hasStructuralPart`, `hasPremise`,
  `hasConclusion`, `hasQuantifiedStatement`) and `disjointWith` MUST NOT be
  rendered as links between dependency-only nodes: they add no personal-life
  structure. Membership in the `hasPart` family is decided by walking the schema
  `extends` chain (`compute_has_part_family`), not by a hard-coded list.
  Personal-life edges are preserved.
- For a double-direction link -- a relation and its backward-directional
  counterpart holding between the same two entities in opposite directions
  (e.g. `hasPart`/`partOf`, `childOf`/`parentOf`) -- the inverse link MUST render
  only the DIRECT relation name; the inverse name is NOT printed on the link. The
  direct/backward pairing is derived from the schema `extends` chain and
  description (`compute_inverse_relations`), not from a hand-written list; a
  backward link whose direct counterpart is absent between the same pair keeps
  its own name. When the direct and the inverse are drawn over the same directed
  pair, the priority rule below keeps only the direct one.
- When several distinct relations are drawn over the same directed node pair
  (e.g. `subclassOf` and `disjointUnionOf` from the union/whole to the
  member/part, e.g. `life-management strategy` and `selection`), only the most
  important one MUST be rendered, so a lower-priority label can never overwrite a
  higher-priority one -- in particular, `disjointUnionOf` MUST NOT overwrite the
  `subclassOf` label. Importance is given by `RELATION_PRIORITY` (most important
  first: `subclassOf`, `partOf`, `hasPart`, `disjointUnionOf`, `disjointWith`,
  `dependsOn`, `sameIdentityAs`, `generalizesOver`) and is derived through the
  schema `extends` chain (`compute_relation_priorities`), so sub-relations
  inherit their parent's importance.
- The visualization MUST provide a language switcher for content: EN and RU.
  Switching the language MUST re-render every translatable item in the chosen
  language: node labels (meaningful, unique abbreviations derived from the
  translated names, e.g. "жизненное событие" -> "жизн. соб."), node tooltips,
  the entity detail pane, relation link names, the relation legend/filter labels,
  and the static UI chrome. Russian translations MUST be read from the
  translation wikis: the personal_life_management entities (`name_translation`,
  `definition_translation`, `description_translation`) and relation schema names
  come from `personal_life_management_russian_translation` (`entities/*.yaml`,
  `schemas/extra_relations_schema.yaml`), and the base meta_ontology dependency
  entities (rendered in both languages too) take their names from
  `meta_ontology_russian_translation/entities/*.yaml` (`name_translation`). Any
  item or field with no Russian translation (e.g. a meta entity's definition, and
  every rendered relation schema the translation wiki does not cover) MUST fall
  back to English.
"""

import json
import re
import yaml
from collections import defaultdict, deque
from pathlib import Path

WIKI_DIR = Path(__file__).parent.parent.parent
ENTITIES_DIR = WIKI_DIR / "entities"
RELATIONS_DIR = WIKI_DIR / "relations"
SCHEMAS_DIR = WIKI_DIR / "schemas"
OUTPUT_HTML = Path(__file__).parent / "index.html"

# The namespace that owns the entities of this wiki. Every personal_life_management
# entity carries it in `meta.entityNamespace`; own entities are
# always rendered, and containment/instance handling keys off this namespace.
OWN_NAMESPACE = "personal_life_management"

# The base ontology supplies the dependency classes the personal-life entities
# link to (abstract, concrete, event, perspective of consideration, ...). It is
# read only to resolve those dependencies; only the own namespace and the
# dependency chain that ends at `entity` are rendered.
BASE_WIKI_DIR = WIKI_DIR.parent / "meta_ontology"
BASE_ENTITIES_DIR = BASE_WIKI_DIR / "entities"
BASE_RELATIONS_DIR = BASE_WIKI_DIR / "relations"

# The Russian translation wiki restates every personal_life_management entity
# with the annotative attributes `name_translation`, `definition_translation` and
# `description_translation`, and the personal-life relation schemas with a
# `name_translation`. It is the source for the RU content of the language
# switcher; anything it does not cover falls back to English.
TRANSLATION_WIKI_DIR = WIKI_DIR.parent / "personal_life_management_russian_translation"
TRANSLATION_ENTITIES_DIR = TRANSLATION_WIKI_DIR / "entities"
TRANSLATION_SCHEMAS_DIR = TRANSLATION_WIKI_DIR / "schemas"

# The base meta_ontology translation wiki provides Russian names for the meta
# entities rendered as dependencies (abstract, concrete, event, ...). Its
# `translatedEntity_schema` only adds the annotative `name_translation`, so
# definitions/descriptions of meta entities keep their English fallback.
META_TRANSLATION_ENTITIES_DIR = WIKI_DIR.parent / "meta_ontology_russian_translation" / "entities"

NAMESPACE_COLORS = {
    "meta": "#4A90D9",
    "logic": "#50C878",
    "research": "#FF8C00",
    OWN_NAMESPACE: "#8E44AD",
}

DEFAULT_NAMESPACE_COLOR = "#CCCCCC"

POSSIBLE_COLOR = "#AAAAAA"
POSSIBLE_DASHES = [2, 4]

INCORRECT_COLOR = "#FF4500"
INCORRECT_DASHES = [5, 5]

# Relation types that form a directed dependency edge domain -> range. Together
# with `disjointUnionOf` (member -> union) they define a "link path" to `entity`,
# pull dependency nodes into the graph, and define the rendered hierarchy.
# Containment (the `partOf` family: `partOf`, `compositionallyPartOf`,
# `structuralPartOf`, `spatiallyLocatedIn`, `conceptuallyContainedIn`) is
# deliberately excluded: a whole does not make its conceptual parts existential
# dependencies, so following containment drags unrelated base-ontology concepts
# into the personal-life graph. Containment still renders as a cross-link among
# included nodes, but never adds a node or a level.
DEPENDENCY_TYPES = (
    "subclassOf", "dependsOn", "instanceDependsOn", "instanceOf",
)

VIS_NETWORK_SRC = "https://unpkg.com/vis-network@10.1.2/standalone/umd/vis-network.min.js"
VIS_NETWORK_INTEGRITY = "sha384-RDdG1CLOxjNlTHh4JYx/rnAueaMHbkBHmeHwrEyljMQw3LF0it4SkuNotIY/FPxD"

RELATION_STYLES = {
    "subclassOf": {"color": "#4A90D9", "dashes": False, "label": "subclassOf"},
    "instanceOf": {"color": "#7F8C8D", "dashes": False, "label": "instanceOf"},
    "partOf": {"color": "#50C878", "dashes": False, "label": "partOf"},
    "hasPart": {"color": "#50C878", "dashes": True, "label": "hasPart"},
    "disjointWith": {"color": "#DC143C", "dashes": True, "label": "disjointWith"},
    "disjointUnionOf": {"color": "#9370DB", "dashes": False, "label": "disjointUnionOf"},
    "dependsOn": {"color": "#808080", "dashes": False, "label": "dependsOn"},
    "sameIdentityAs": {"color": "#000000", "dashes": [2, 5], "label": "sameIdentityAs"},
    "generalizesOver": {"color": "#8B4513", "dashes": False, "label": "generalizes"},
    "spouseOf": {"color": "#E91E63", "dashes": False, "label": "spouseOf"},
    "parentOf": {"color": "#D35400", "dashes": False, "label": "parentOf"},
    "childOf": {"color": "#D35400", "dashes": True, "label": "childOf"},
    "siblingOf": {"color": "#27AE60", "dashes": False, "label": "siblingOf"},
    "friendOf": {"color": "#2980B9", "dashes": False, "label": "friendOf"},
    "colleagueOf": {"color": "#16A085", "dashes": False, "label": "colleagueOf"},
    "knows": {"color": "#7D3C98", "dashes": False, "label": "knows"},
    "experiencesEvent": {"color": "#8E44AD", "dashes": False, "label": "experiencesEvent"},
}

REVERSED_EDGE_TYPES = ("subclassOf", "partOf")

# REQUIREMENT: when several distinct relations connect the same two nodes in the
# same direction (e.g. `subclassOf` and `disjointUnionOf` both drawn from the
# union/whole to the member/part, e.g. `entity` and `concrete`, or
# `life-management strategy` and `selection`), only the most important one MUST
# be rendered, so a lower-priority label (e.g. `disjointUnionOf`) can never
# overwrite the `subclassOf` label on the link. Importance comes from this
# ordered list of base schemas (most important first); a relation type inherits
# the rank of the first schema in its lineage that appears here, so
# sub-relations rank together with their parent. Relation types outside every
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

# Static UI chrome for the language switcher. Shared by the switcher and by
# the tooltips/detail pane so switching EN/RU localizes the whole page, not only
# the entity content. `{n}`, `{a}`, `{b}` are filled in by the JS at render time.
UI_TEXT = {
    "en": {
        "title": "Personal Life Management Graph",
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
        "title": "\u0413\u0440\u0430\u0444 \u0443\u043f\u0440\u0430\u0432\u043b\u0435\u043d\u0438\u044f \u043b\u0438\u0447\u043d\u043e\u0439 \u0436\u0438\u0437\u043d\u044c\u044e",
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
        "essentialAttributes": "\u0421\u0443\u0449\u0435\u0441\u0442\u0432\u0435\u043d\u043d\u044b\u0435 \u0430\u0442\u0440\u0438\u0431\u0443\u0442\u044b",
        "accidentalAttributes": "\u0421\u043b\u0443\u0447\u0430\u0439\u043d\u044b\u0435 \u0430\u0442\u0440\u0438\u0431\u0443\u0442\u044b",
        "meta": "\u041c\u0435\u0442\u0430",
        "essentialFeatures": "\u0421\u0443\u0449\u0435\u0441\u0442\u0432\u0435\u043d\u043d\u044b\u0435 \u043f\u0440\u0438\u0437\u043d\u0430\u043a\u0438",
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

# Backward relation -> direct relation, for schemas whose backward direction is
# not stated in prose. The prose-declared base pairs (hasConceptualPart,
# hasCompositionalPart, hasSpatialPart, hasStructuralPart, hasPremise,
# hasConclusion, hasQuantifiedStatement, superclassOf, contains) are discovered
# by compute_inverse_relations() instead; the bare roots of the backward families
# (`hasPart`, `childOf`) have no "backward-directional relation to ..." sentence.
INVERSE_RELATION_OVERRIDES = {
    "hasPart": "partOf",
    "childOf": "parentOf",
}

# A schema description sentence of the form "the backward-directional relation
# to `x_schema`" (or "... counterpart of x_schema") names the direct relation.
BACKWARD_DIRECTION_RE = re.compile(
    r"backward-directional\s+(?:relation|counterpart)\s+(?:to|of)\s+`?([A-Za-z0-9_]+)`?"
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
    # Base meta_ontology dependencies.
    "entity": "entity",
    "event": "event",
    "abstract": "abstract",
    "concrete": "concrete",
    "phenomenon": "phenomenon",
    "frame of reference": "frame ref",
    "conceptual framework": "concept frm",
    "methodological approach": "method appr",
    "perspective of consideration": "perspective",
    # personal_life_management classes.
    "life course": "life course",
    "life domain": "life domain",
    "life event": "life event",
    "life stage": "life stage",
    "life-management strategy": "life-mgmt str",
    "well-being dimension": "well-being dm",
    "person": "person",
    "personal viewpoint": "pers viewpt",
    "Ivan Ivanovich Ivanov": "I.I. Ivanov",
    "Ivan Ivanovich Ivanov perspective of consideration": "I.I. persp",
    "personal information management frame of reference": "PIM frame",
    "daily life and employment": "daily life",
    "community living": "comm living",
    "healthy living": "healthy liv",
    "safety and security": "safety & sec",
    "social and spirituality": "soc & spirit",
    "advocacy and engagement": "advocacy",
    # Well-being dimensions (Ryff).
    "autonomy": "autonomy",
    "environmental mastery": "env master",
    "purpose in life": "purpose",
    "personal growth": "pers growth",
    "positive relations with others": "pos relation",
    "self-acceptance": "self-accept",
    # Life-management strategies (SOC).
    "selection": "selection",
    "optimization": "optimization",
    "compensation": "compensation",
    # Life stages.
    "prenatal and infancy": "prenatal",
    "early childhood": "early childh",
    "school age": "school age",
    "transition to adulthood": "to adulthood",
    "adulthood": "adulthood",
    "aging": "aging",
    # Life-course events.
    "career event": "career event",
    "death event": "death event",
    "education event": "education ev",
    "family relationship event": "family relat",
    "financial event": "financial ev",
    "health event": "health event",
    "identity event": "identity ev",
    "legal event": "legal event",
    "lifestyle change event": "lifestyle ch",
    "relationship event": "relationship",
    "relocation event": "relocation",
    "societal event": "societal ev",
    "birth": "birth",
    "death": "death",
    "divorce": "divorce",
    "graduation": "graduation",
    "marriage": "marriage",
    "retirement": "retirement",
}

# Russian abbreviations, keyed by the English entity name. They are preferred
# over ABBREVIATIONS when the node is rendered in Russian, and are built from the
# translated name (see `meta_ontology_russian_translation` and
# `personal_life_management_russian_translation`) so the meaning survives
# truncation: a qualifying word is shortened to a recognizable stem with a
# trailing dot while the head noun is kept whole, e.g. "жизненное событие" ->
# "жизн. соб.". An entity without an entry falls back to its English
# ABBREVIATIONS value/truncation.
RU_ABBREVIATIONS = {
    # Base meta_ontology dependencies (names from
    # `meta_ontology_russian_translation`; definition/description stay English).
    "entity": "сущность",
    "event": "событие",
    "abstract": "абстрактный",
    "concrete": "конкретный",
    "phenomenon": "явление",
    "frame of reference": "сист. отсч.",
    "conceptual framework": "концепт. фр.",
    "methodological approach": "метод. подх.",
    "perspective of consideration": "персп. рассм.",
    # personal_life_management classes.
    "life course": "жизн. путь",
    "life domain": "жизн. домен",
    "life event": "жизн. соб.",
    "life stage": "жизн. этап",
    "life-management strategy": "страт. управ.",
    "well-being dimension": "изм. благоп.",
    "person": "человек",
    "personal viewpoint": "личн. т. зр.",
    "Ivan Ivanovich Ivanov": "И.И. Иванов",
    "Ivan Ivanovich Ivanov perspective of consideration": "персп. И.И.",
    "personal information management frame of reference": "сист. отсч. ЛИ",
    "daily life and employment": "повс. жизнь",
    "community living": "в сообществе",
    "healthy living": "здоровье",
    "safety and security": "безопасность",
    "social and spirituality": "духовность",
    "advocacy and engagement": "самоадвок.",
    # Well-being dimensions (Ryff).
    "autonomy": "автономия",
    "environmental mastery": "упр. средой",
    "purpose in life": "цель в жиз.",
    "personal growth": "личн. рост",
    "positive relations with others": "поз. отн.",
    "self-acceptance": "самопринятие",
    # Life-management strategies (SOC).
    "selection": "селекция",
    "optimization": "оптимизация",
    "compensation": "компенсация",
    # Life stages.
    "prenatal and infancy": "пренат. пер.",
    "early childhood": "ран. детство",
    "school age": "школ. возр.",
    "transition to adulthood": "переход в взр.",
    "adulthood": "взрослость",
    "aging": "старение",
    # Life-course events.
    "career event": "карьер. соб.",
    "death event": "соб. смерти",
    "education event": "образ. соб.",
    "family relationship event": "сем. соб.",
    "financial event": "фин. соб.",
    "health event": "соб. здоровья",
    "identity event": "соб. идентич.",
    "legal event": "юрид. соб.",
    "lifestyle change event": "соб. смены обр.",
    "relationship event": "соб. отношений",
    "relocation event": "соб. переезда",
    "societal event": "обществ. соб.",
    "birth": "рождение",
    "death": "смерть",
    "divorce": "развод",
    "graduation": "выпуск",
    "marriage": "брак",
    "retirement": "пенсия",
}

NODE_SPACING = 200
LEVEL_SEPARATION = 150


def parse_entities(entities_dir=None):
    entities = {}
    for f in sorted((entities_dir or ENTITIES_DIR).glob("*.yaml")):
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


def parse_relations(relations_dir=None):
    relations = []
    for rel_dir in sorted((relations_dir or RELATIONS_DIR).iterdir()):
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

    Reads a translation wiki's entities. A personal_life_management translation
    entity is the same concept as the personal_life_management entity of the same
    name and carries the annotative attributes `name_translation`,
    `definition_translation` and `description_translation`; a meta_ontology
    translation entity carries only `name_translation`. Returns
    `{name: {"name", "definition", "description"}}` where a field is `None` when
    that wiki does not translate it, so the caller can fall back to the English
    value per field.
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
    """Merge the meta_ontology and personal_life_management Russian translations.

    The base meta_ontology translation wiki supplies the Russian names of the
    dependency entities; the personal_life_management translation wiki supplies
    the full content of the personal-life entities. The personal-life
    translations are merged last so they take precedence for same-named entities.
    """
    translations = parse_translations(META_TRANSLATION_ENTITIES_DIR)
    translations.update(parse_translations(TRANSLATION_ENTITIES_DIR))
    return translations


def parse_relation_translations(schemas_dir=None):
    """Russian names of relation schemas, keyed by relation type.

    Reads `name_translation` from the translation wiki's relation schemas. A
    relation type the translation wiki does not cover is absent from the map and
    the renderer falls back to the English name.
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


def load_schema_items(schemas_dir=None):
    items = {}
    for f in sorted((schemas_dir or SCHEMAS_DIR).glob("*.yaml")):
        with open(f, encoding="utf-8") as fh:
            data = yaml.safe_load(fh)
        for s in data or []:
            if isinstance(s, dict) and "name" in s:
                items[s["name"]] = s
    return items


def load_all_schemas():
    """Every schema item from the wiki and the base meta_ontology.

    The wiki schemas are merged over the base ones so a wiki can extend or
    restate a base schema. Used for `extends`-chain walking and for deriving
    inverse (backward-directional) relations.
    """
    schemas = {}
    schemas.update(load_schema_items(SCHEMAS_DIR))
    schemas.update(load_schema_items(BASE_WIKI_DIR / "schemas"))
    return schemas


def schema_extends(schemas, schema_name, ancestor_name):
    """Whether `schema_name` equals or transitively extends `ancestor_name`."""
    seen = set()
    current = schema_name
    while current and current not in seen:
        if current == ancestor_name:
            return True
        seen.add(current)
        ancestor = schemas.get(current)
        if not ancestor:
            return False
        current = ancestor.get("extends")
    return False


def schema_family(ancestor_schema):
    """Relation types whose schema equals or transitively extends `ancestor_schema`.

    Membership is derived from the schema `extends` chain across both the wiki
    and the base meta_ontology, so newly declared subrelations are picked up
    automatically instead of being listed by hand. The ancestor relation itself
    is always included.
    """
    schemas = load_all_schemas()
    family = set()
    for name in schemas:
        if schema_extends(schemas, name, ancestor_schema):
            rel_type = name[:-7] if name.endswith("_schema") else name
            family.add(rel_type)
    ancestor_type = ancestor_schema[:-7] if ancestor_schema.endswith("_schema") else ancestor_schema
    family.add(ancestor_type)
    return family


def compute_part_of_family():
    """Forward `partOf` family: `partOf` and every subrelation of `partOf_schema`."""
    return schema_family("partOf_schema")


def compute_has_part_family():
    """Backward `hasPart` family: `hasPart` and every subrelation of `hasPart_schema`."""
    return schema_family("hasPart_schema")


def compute_inverse_relations():
    """Map every backward-directional relation to its direct relation.

    A "double-direction link" is a pair of relations that hold between the same
    two entities in opposite directions, one declared as the backward-directional
    counterpart of the other (e.g. `hasConceptualPart` / `conceptuallyContainedIn`,
    `contains` / `liesOn`, `hasPart` / `partOf`). The direct name is the one used
    when rendering such a link.

    The mapping is derived from the schema `extends` chain and the schema
    description, not from a hand-written list: a schema whose description says
    "the backward-directional relation to `X_schema`" is the inverse of `X`, and
    that inverse is inherited by every schema extending it (e.g. `hasPremise`,
    `hasConclusion` and `hasQuantifiedStatement` are backward counterparts of
    `structuralPartOf` through `hasStructuralPart_schema`). Relations whose
    backward direction is not stated in prose are supplied by
    `INVERSE_RELATION_OVERRIDES`. Returns `{backward_type: direct_type}`.
    """
    schemas = load_all_schemas()

    def as_rel_type(schema_name):
        return schema_name[:-7] if schema_name.endswith("_schema") else schema_name

    inverse_schema = {}
    for name, schema in schemas.items():
        match = BACKWARD_DIRECTION_RE.search(schema.get("description") or "")
        if match:
            target = match.group(1)
            if not target.endswith("_schema"):
                target += "_schema"
            inverse_schema[name] = target

    changed = True
    while changed:
        changed = False
        for name, schema in schemas.items():
            if name in inverse_schema:
                continue
            parent = schema.get("extends")
            if parent in inverse_schema:
                inverse_schema[name] = inverse_schema[parent]
                changed = True

    inverse = {
        as_rel_type(backward): as_rel_type(direct)
        for backward, direct in inverse_schema.items()
    }
    inverse.update(INVERSE_RELATION_OVERRIDES)
    return inverse


def compute_relation_priorities():
    """Map every relation type to its importance rank (lower is more important).

    The rank is the index of the first schema in `RELATION_PRIORITY` reached
    while walking the schema `extends` lineage, so sub-relations rank together
    with their prioritized parent. Relation types outside every prioritized
    lineage get the lowest rank (`len(RELATION_PRIORITY)`). Used to render only
    the most important relation per directed node pair, so e.g. a `subclassOf`
    label is never overwritten by a `disjointUnionOf` label.
    """
    schemas = load_all_schemas()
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


def own_connected_part_of_endpoints(relations, own_names, part_of_family):
    """Endpoints of partOf-family relations transitively connected to the wiki.

    The personal-life graph only renders `partOf` endpoints that belong to its
    own subgraph. Starting from the own-namespace entities, this walks the
    partOf-family relations (undirected: parent and child are equally endpoints)
    to collect every endpoint reachable through that family. Restoring exactly
    this set keeps the "never strand a partOf endpoint" guarantee for the
    personal-life graph without dragging in unrelated base-ontology partOf
    relations (where neither endpoint has any connection to the wiki).
    """
    adjacency = defaultdict(set)
    for rel in relations:
        if rel["type"] not in part_of_family:
            continue
        nodes = list(rel["domain"]) + list(rel["range"])
        for a in nodes:
            for b in nodes:
                if a != b:
                    adjacency[a].add(b)

    reachable = set(own_names)
    stack = list(own_names)
    while stack:
        node = stack.pop()
        for neighbor in adjacency[node]:
            if neighbor not in reachable:
                reachable.add(neighbor)
                stack.append(neighbor)
    return reachable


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


def parse_relation_schemas(entities):
    schemas = load_all_schemas()
    possible_relations = []
    for name in sorted(schemas):
        domain = resolve_schema_attr(name, "domain", schemas)
        range_ = resolve_schema_attr(name, "range", schemas)
        if not domain or not range_:
            continue
        rel_type = name[:-7] if name.endswith("_schema") else name
        for d in domain:
            for r in range_:
                if d == r:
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


def ensure_own_paths_to_entity(entities, relations):
    """Guarantee every own-namespace entity has a link path to `entity`.

    A link path is a *directed* dependency chain from the entity up to the root
    `entity`: `DEPENDENCY_TYPES` edges run domain -> range, and
    `disjointUnionOf` runs member -> union (so `abstract` links to `entity`).
    For example:
    `personal information management frame of reference --instanceOf--> frame of
    reference --subclassOf--> abstract --disjointUnionOf--> entity`.

    Every entity reaches `entity` through an explicit `subclassOf`/`instanceOf`
    relation (the `entity_schema` description in primary_schema.yaml). This visualizes that: for each own-namespace entity with
    no directed path to `entity` through the actual relations, one implicit
    `subclassOf entity` visualization edge is added so no own node is left
    dangling. Returns `(relations, added)` where `added` names the entities that
    received such an edge.
    """
    if "entity" not in entities:
        return relations, []

    deps = defaultdict(set)
    for rel in relations:
        t = rel["type"]
        if t in DEPENDENCY_TYPES:
            for d in rel["domain"]:
                for r in rel["range"]:
                    if d in entities and r in entities:
                        deps[d].add(r)
        elif t == "disjointUnionOf":
            for d in rel["domain"]:
                for r in rel["range"]:
                    if d in entities and r in entities:
                        deps[r].add(d)

    rev = defaultdict(set)
    for child, parents in deps.items():
        for parent in parents:
            rev[parent].add(child)

    can_reach = {"entity"}
    queue = deque(["entity"])
    while queue:
        node = queue.popleft()
        for child in rev[node]:
            if child not in can_reach:
                can_reach.add(child)
                queue.append(child)

    added = []
    for name, ent in entities.items():
        if name in can_reach or ent.get("namespace") != OWN_NAMESPACE:
            continue
        relations = relations + [{
            "type": "subclassOf",
            "domain": [name],
            "range": ["entity"],
            "is_correct": True,
        }]
        added.append(name)

    return relations, added


def restore_instance_classes(entities, relations, all_entities):
    """Restore the class node of every rendered instance.

    An instance can only be placed under its class (`compute_levels`) when the
    class is rendered. The instance filter drops non-own instances, which may
    include the class of a rendered own instance; such classes are restored here
    from `all_entities`, transitively, so no instance is left without its class.
    Returns the list of restored class names.
    """
    restored = []
    changed = True
    while changed:
        changed = False
        for rel in relations:
            if rel["type"] != "instanceOf":
                continue
            for inst in rel["domain"]:
                if inst not in entities:
                    continue
                for cls in rel["range"]:
                    if cls in entities or cls not in all_entities:
                        continue
                    entities[cls] = all_entities[cls]
                    restored.append(cls)
                    changed = True
    return sorted(set(restored))


def containment_pairs(entities, relations, part_of_family):
    """Return unique `(part, whole)` pairs for rendered partOf-family relations.

    The part is the relation `domain`, the whole the `range` (the
    `partOf_schema`/`hasPart_schema` descriptions in primary_schema.yaml: for
    `{part} {relation} {whole}` the relation is read part -> whole). Only
    relations whose endpoints are both rendered contribute, so containment
    orders the hierarchy without ever pulling in a new node.
    """
    pairs = []
    seen = set()
    for rel in relations:
        if rel["type"] not in part_of_family:
            continue
        for part in rel["domain"]:
            for whole in rel["range"]:
                if part == whole or part not in entities or whole not in entities:
                    continue
                key = (part, whole)
                if key not in seen:
                    seen.add(key)
                    pairs.append(key)
    return pairs


def ensure_instances_below_classes(entities, relations, levels):
    """Guarantee every rendered instance sits strictly below its class.

    For every `instanceOf` relation whose instance is rendered, the instance
    MUST have a strictly greater vertical level than its class. `compute_levels`
    follows `instanceOf` like any other dependency edge, so this already holds
    for the acyclic case; if a cycle pushes an instance to or above its class,
    the instance and everything beneath it are lifted until
    `level(instance) > level(class)`. Returns the list of lifted entity names.
    """
    children = defaultdict(set)
    for rel in relations:
        if rel["type"] in DEPENDENCY_TYPES:
            for d in rel["domain"]:
                for r in rel["range"]:
                    if d in entities and r in entities:
                        children[r].add(d)
        elif rel["type"] == "disjointUnionOf":
            for d in rel["domain"]:
                for r in rel["range"]:
                    if d in entities and r in entities:
                        children[d].add(r)

    lifted = []
    for rel in relations:
        if rel["type"] != "instanceOf":
            continue
        for inst in rel["domain"]:
            for cls in rel["range"]:
                if inst not in levels or cls not in levels:
                    continue
                if levels[inst] > levels[cls]:
                    continue
                seen = set()
                queue = deque([(inst, levels[cls] + 1)])
                while queue:
                    node, lvl = queue.popleft()
                    if node in seen or node not in levels:
                        continue
                    seen.add(node)
                    if levels[node] < lvl:
                        levels[node] = lvl
                        lifted.append(node)
                    for child in children.get(node, ()):
                        queue.append((child, lvl + 1))
    return sorted(set(lifted))


def ensure_parts_below_wholes(entities, relations, levels, part_of_family):
    """Guarantee every rendered part sits strictly below its whole.

    For every partOf-family relation whose endpoints are rendered, the part
    MUST have a strictly greater vertical level than its whole. `compute_levels`
    follows containment like a hierarchy edge, so this already holds for the
    acyclic case; if a cycle pushes a part to or above its whole, the part and
    everything beneath it are lifted until `level(part) > level(whole)`. Returns
    the list of lifted entity names.
    """
    children = defaultdict(set)
    for rel in relations:
        if rel["type"] in DEPENDENCY_TYPES:
            for d in rel["domain"]:
                for r in rel["range"]:
                    if d in entities and r in entities:
                        children[r].add(d)
        elif rel["type"] == "disjointUnionOf":
            for d in rel["domain"]:
                for r in rel["range"]:
                    if d in entities and r in entities:
                        children[d].add(r)
    for part, whole in containment_pairs(entities, relations, part_of_family):
        children[whole].add(part)

    lifted = []
    for part, whole in containment_pairs(entities, relations, part_of_family):
        if part not in levels or whole not in levels:
            continue
        if levels[part] > levels[whole]:
            continue
        seen = set()
        queue = deque([(part, levels[whole] + 1)])
        while queue:
            node, lvl = queue.popleft()
            if node in seen or node not in levels:
                continue
            seen.add(node)
            if levels[node] < lvl:
                levels[node] = lvl
                lifted.append(node)
            for child in children.get(node, ()):
                queue.append((child, lvl + 1))
    return sorted(set(lifted))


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


def compute_levels(entities, relations, part_of_family=frozenset()):
    """Assign each entity a hierarchy level from the root `entity`.

    The rendered tree follows the same directed dependency edges as the link
    path to `entity` (see `ensure_own_paths_to_entity`): every
    `DEPENDENCY_TYPES` relation runs child (domain) -> parent (range), including
    `instanceOf`, so an entity that is an instance of a class is placed under
    that class instead of being attached directly to `entity`. `disjointUnionOf`
    runs member (range) -> union (domain).

    Containment also orders the tree: for every rendered partOf-family relation
    the part (domain) is a child of its whole (range), so a part is always
    placed below its whole. Containment never adds a node, since both endpoints
    must already be rendered.
    """
    group_of = build_identity_groups(entities, relations)

    children = defaultdict(set)
    groups_with_superclass = set()

    for rel in relations:
        if rel["type"] in DEPENDENCY_TYPES:
            pairs = [(child, parent) for child in rel["domain"] for parent in rel["range"]]
        elif rel["type"] == "disjointUnionOf":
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

    for part, whole in containment_pairs(entities, relations, part_of_family):
        part_group = group_of[part]
        whole_group = group_of[whole]
        groups_with_superclass.add(part_group)
        if part_group != whole_group:
            children[whole_group].add(part_group)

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
        print(f"  WARNING: cycle in subclassOf/instanceOf/dependsOn/disjointUnionOf/partOf affects: {', '.join(affected)}")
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
        entities_in_level = sorted(level_groups[level], key=lambda e: (-counts.get(e, 0), e))
        for i, name in enumerate(entities_in_level):
            x = i * NODE_SPACING
            y = level * LEVEL_SEPARATION
            positions[name] = (x, y)

    return positions


def compute_entity_relations(entities, relations):
    rels = {name: {"out": [], "in": []} for name in entities}
    for rel in relations:
        rel_type = rel["type"]
        for d in rel["domain"]:
            for r in rel["range"]:
                if d in entities and r in entities:
                    rels[d]["out"].append(f"{rel_type} -> {r}")
                    rels[r]["in"].append(f"{d} -> {rel_type}")
    return rels


def compute_abbreviations(entities, total_counts, display_names=None, abbreviations=None):
    """Return a unique abbreviation for every entity.

    REQUIREMENT: abbreviation names for entities MUST be unique. The base
    abbreviation for a name comes from `abbreviations` (ABBREVIATIONS for
    English), or is the first 12 characters of the `display_names` value (the
    entity's name in the rendered language). Each base is truncated to the room
    left in the node label after the "(<count>)" suffix (15 chars total).
    Because different names can truncate to the same prefix, collisions are
    resolved deterministically by appending an increasing numeric suffix
    (2, 3, ...), shortening the stem as needed to preserve the label width.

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


def build_graph_data(entities, relations, levels, subclass_counts, part_counts, instance_counts, positions, possible_relations, dependency_node_exclusions=frozenset(), inverse_relations=None, translations=None, relation_translations=None):
    inverse_relations = inverse_relations or {}
    translations = translations or {}
    relation_translations = relation_translations or {}

    def is_own(name):
        return entities[name]["namespace"] == OWN_NAMESPACE

    def suppress_dependency_link(rel_type, d, r):
        """Drop backward/symmetric links between dependency-only nodes.

        Backward `hasPart`-family relations and `disjointWith` add no personal-life
        structure when neither endpoint belongs to the own namespace, so they are
        not rendered as links between dependency nodes. Own-namespace edges are
        preserved.
        """
        if rel_type not in dependency_node_exclusions:
            return False
        return not (is_own(d) or is_own(r))

    entity_relations = compute_entity_relations(entities, relations)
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

    # Every relation that will actually be rendered, keyed by unordered endpoint
    # pair and relation type. Used to decide whether a backward-directional link
    # has its direct counterpart between the same two entities.
    relation_pairs = set()
    for rel in relations:
        for d in rel["domain"]:
            for r in rel["range"]:
                if d in entities and r in entities and not suppress_dependency_link(rel["type"], d, r):
                    relation_pairs.add((frozenset((d, r)), rel["type"]))
    for rel in possible_relations:
        d, r = rel["domain"], rel["range"]
        if d in entities and r in entities and not suppress_dependency_link(rel["type"], d, r):
            relation_pairs.add((frozenset((d, r)), rel["type"]))

    def display_type(rel_type, d, r):
        """Name a link with its direct relation when the inverse is also present.

        For a double-direction link (e.g. `hasConceptualPart` /
        `conceptuallyContainedIn`, `contains` / `liesOn`) the backward link
        renders only the direct relation name; the inverse name is not printed.
        """
        direct = inverse_relations.get(rel_type)
        if direct and (frozenset((d, r)), direct) in relation_pairs:
            return direct
        return rel_type

    def display_label(rel_type, lang="en"):
        """Relation name to print on a link, in the requested language.

        Russian names come from the translation wiki's relation schemas; a
        relation type it does not translate (every relation rendered here) keeps
        its English style label.
        """
        if lang == "ru":
            return relation_translations.get(rel_type, display_label(rel_type))
        return RELATION_STYLES.get(rel_type, {"label": rel_type})["label"]

    relation_priorities = compute_relation_priorities()
    candidates = []
    for rel in relations:
        rel_type = rel["type"]
        style = RELATION_STYLES.get(rel_type, {"color": "#999999", "dashes": False, "label": rel_type})
        priority = relation_priorities.get(rel_type, len(RELATION_PRIORITY))
        for d in rel["domain"]:
            for r in rel["range"]:
                if d in entities and r in entities:
                    if suppress_dependency_link(rel_type, d, r):
                        continue
                    display = display_type(rel_type, d, r)
                    label = display_label(display)
                    frm = r if rel_type in REVERSED_EDGE_TYPES else d
                    to = d if rel_type in REVERSED_EDGE_TYPES else r
                    edge = {
                        "from": frm,
                        "to": to,
                        "label": label,
                        "labels": {"en": label, "ru": display_label(display, "ru")},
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
                    candidates.append((edge, priority, display))

    # REQUIREMENT: only the most important relation per directed node pair is
    # rendered (see RELATION_PRIORITY), so a lower-priority label such as
    # `disjointUnionOf` can never overwrite the `subclassOf` label on the same
    # link. Ties keep the first relation encountered.
    best_by_pair = {}
    for edge, priority, display in candidates:
        key = (edge["from"], edge["to"])
        current = best_by_pair.get(key)
        if current is None or priority < current[1]:
            best_by_pair[key] = (edge, priority, display)

    edges = []
    edge_id = 0
    actual_keys = set()
    present_types = set()
    for edge, _, display in best_by_pair.values():
        edge["id"] = edge_id
        edge_id += 1
        actual_keys.add((edge["from"], edge["to"], edge["relType"]))
        present_types.add(display)
        edges.append(edge)

    for rel in possible_relations:
        rel_type = rel["type"]
        d = rel["domain"]
        r = rel["range"]
        if d not in entities or r not in entities:
            continue
        if suppress_dependency_link(rel_type, d, r):
            continue
        display = display_type(rel_type, d, r)
        label = display_label(display)
        frm = r if rel_type in REVERSED_EDGE_TYPES else d
        to = d if rel_type in REVERSED_EDGE_TYPES else r
        if (frm, to, rel_type) in actual_keys:
            continue
        edge = {
            "id": edge_id,
            "from": frm,
            "to": to,
            "label": label,
            "labels": {"en": label, "ru": display_label(display, "ru")},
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


def generate_html(graph_data, relation_translations=None):
    relation_translations = relation_translations or {}
    nodes_json = json.dumps(graph_data["nodes"], indent=2, ensure_ascii=False)
    edges_json = json.dumps(graph_data["edges"], indent=2, ensure_ascii=False)
    ui_text_json = json.dumps(UI_TEXT, ensure_ascii=False)
    rel_types = sorted({e["label"] for e in graph_data["edges"] if not e["possible"]})
    possible_rel_types = sorted({e["label"] for e in graph_data["edges"] if e["possible"]})

    # Relation labels are keyed by the label printed on the link so the filter
    # checkboxes (which are label-driven) can be relabeled on a language switch.
    rel_label_translations = {}
    possible_rel_label_translations = {}
    for e in graph_data["edges"]:
        target = possible_rel_label_translations if e["possible"] else rel_label_translations
        target[e["label"]] = e["labels"]["ru"]
    # The relation-type legend is keyed by the relation type itself.
    rel_type_labels = {
        rt: {"en": rt, "ru": relation_translations.get(rt, rt)}
        for rt in graph_data["relation_types"]
    }
    rel_label_json = json.dumps(rel_label_translations, ensure_ascii=False)
    possible_rel_label_json = json.dumps(possible_rel_label_translations, ensure_ascii=False)
    rel_type_labels_json = json.dumps(rel_type_labels, ensure_ascii=False)

    legend_items = ""
    for namespace, color in NAMESPACE_COLORS.items():
        legend_items += f'<div><span style="background:{color};padding:2px 8px;margin-right:5px;">&nbsp;</span>{namespace}</div>\n'

    rel_legend = ""
    for rel_type in graph_data["relation_types"]:
        style = RELATION_STYLES.get(rel_type, {"color": "#999999", "dashes": False})
        dashes = "dashed" if style["dashes"] else "solid"
        rel_legend += f'<div><span style="border-top:2px {dashes} {style["color"]};width:20px;display:inline-block;margin-right:5px;"></span><span data-reltype-label="{rel_type}">{rel_type}</span></div>\n'
    rel_legend += f'<div><span style="border-top:2px dotted {POSSIBLE_COLOR};width:20px;display:inline-block;margin-right:5px;"></span><span data-i18n="possibleSchema">possible (schema)</span></div>\n'
    if any(e.get("incorrect") for e in graph_data["edges"]):
        rel_legend += f'<div><span style="border-top:2px dashed {INCORRECT_COLOR};width:20px;display:inline-block;margin-right:5px;"></span><span data-i18n="markedIncorrect">marked incorrect (is_correct: false)</span></div>\n'

    label_styles = {s["label"]: s for s in RELATION_STYLES.values()}
    checkboxes = ""
    for rt in rel_types:
        style = label_styles.get(rt, {"color": "#999"})
        checkboxes += f'<label style="margin-right:10px;"><input type="checkbox" checked data-rel="{rt}"> <span style="color:{style["color"]}" data-rel-label="{rt}">{rt}</span></label>\n'

    possible_checkboxes = ""
    for rt in possible_rel_types:
        possible_checkboxes += f'<label style="margin-right:10px;"><input type="checkbox" checked data-possible-rel="{rt}"> <span style="color:{POSSIBLE_COLOR}" data-rel-label="{rt}">{rt}</span></label>\n'

    return f"""<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Personal Life Management Graph</title>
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
                <h3 data-i18n="title">Personal Life Management Graph</h3>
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
        const REL_LABEL_TRANSLATIONS = {rel_label_json};
        const POSSIBLE_REL_LABEL_TRANSLATIONS = {possible_rel_label_json};
        const REL_TYPE_LABELS = {rel_type_labels_json};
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
            const label = e.labels[lang] || e.labels.en;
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
                const relLabels = lang === 'ru' ? REL_LABEL_TRANSLATIONS : null;
                const possibleLabels = lang === 'ru' ? POSSIBLE_REL_LABEL_TRANSLATIONS : null;
                edges.update(allEdges.map(function(e) {{
                    return {{
                        id: e.id,
                        label: e.labels[lang] || e.labels.en,
                        title: edgeTitleHtml(e, lang)
                    }};
                }}));
                document.querySelectorAll('[data-rel-label]').forEach(function(span) {{
                    const key = span.dataset.relLabel;
                    if (relLabels && relLabels[key] !== undefined) {{
                        span.textContent = relLabels[key];
                    }} else if (lang === 'en') {{
                        span.textContent = key;
                    }}
                }});
                document.querySelectorAll('[data-reltype-label]').forEach(function(span) {{
                    const key = span.dataset.reltypeLabel;
                    if (REL_TYPE_LABELS[key] && REL_TYPE_LABELS[key][lang] !== undefined) {{
                        span.textContent = REL_TYPE_LABELS[key][lang];
                    }}
                }});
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
                    visible = showPossible && selectedNode !== null && possibleEnabled.has(e.label);
                }} else {{
                    visible = enabled.has(e.label);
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


def dependency_closure(seed, relations, entities):
    """Entities reachable from `seed` by dependency edges (child -> parent),
    transitively, plus the root `entity`. `disjointUnionOf` contributes the
    member -> union direction so the chain reaches `entity`."""
    deps = defaultdict(set)
    for rel in relations:
        t = rel["type"]
        if t in DEPENDENCY_TYPES:
            for d in rel["domain"]:
                for r in rel["range"]:
                    deps[d].add(r)
        elif t == "disjointUnionOf":
            for d in rel["domain"]:
                for r in rel["range"]:
                    deps[r].add(d)

    keep = set()
    stack = [s for s in seed if s in entities]
    while stack:
        x = stack.pop()
        if x in keep:
            continue
        keep.add(x)
        for p in deps.get(x, ()):
            if p in entities and p not in keep:
                stack.append(p)
    if "entity" in entities:
        keep.add("entity")
    return keep


def main():
    print("Parsing entities...")
    own_entities = parse_entities(ENTITIES_DIR)
    base_entities = parse_entities(BASE_ENTITIES_DIR)
    all_entities = dict(base_entities)
    all_entities.update(own_entities)
    print(f"  Own: {len(own_entities)}, base: {len(base_entities)}")

    print("Parsing relations...")
    relations = parse_relations(BASE_RELATIONS_DIR) + parse_relations(RELATIONS_DIR)
    print(f"  Found {len(relations)} relations")

    print("Selecting own namespace and its dependency closure to `entity`...")
    seed = {n for n, e in own_entities.items() if e.get("namespace") == OWN_NAMESPACE}
    keep = dependency_closure(seed, relations, all_entities)
    entities = {n: e for n, e in all_entities.items() if n in keep}
    print(f"  Kept {len(entities)} entities: {', '.join(sorted(entities))}")

    print("Filtering out instances (own-namespace entities are always kept)...")
    instances = identify_instances(relations)
    entities = {
        k: v for k, v in entities.items()
        if k not in instances or v.get("namespace") == OWN_NAMESPACE
    }
    print(f"  Remaining classes: {len(entities)}")

    print("Restoring own-connected partOf endpoints (incl. subrelations and meta entities)...")
    part_of_family = compute_part_of_family()
    part_of_endpoints = own_connected_part_of_endpoints(
        relations, seed, part_of_family
    )
    restored = sorted(
        n for n in part_of_endpoints if n in all_entities and n not in entities
    )
    for name in restored:
        entities[name] = all_entities[name]
    print(f"  partOf family: {', '.join(sorted(part_of_family))}")
    print(f"  Restored {len(restored)} endpoints")
    missing = sorted(n for n in part_of_endpoints if n not in all_entities)
    if missing:
        print(f"  WARNING: partOf endpoints without an entity file: {', '.join(missing)}")

    print("Restoring classes of rendered instances...")
    restored_classes = restore_instance_classes(entities, relations, all_entities)
    print(f"  Restored {len(restored_classes)} instance classes")

    print("Ensuring every own entity links to `entity`...")
    relations, dangling = ensure_own_paths_to_entity(entities, relations)
    if dangling:
        print(f"  Added implicit `subclassOf entity` for: {', '.join(sorted(dangling))}")
    else:
        print("  All own entities already reach `entity`")

    own_names = sorted(n for n, e in entities.items() if e.get("namespace") == OWN_NAMESPACE)
    own_missing = sorted(n for n in own_entities if n not in entities)
    print(f"  Own entities rendered: {len(own_names)}/{len(own_entities)}")
    if own_missing:
        print(f"  WARNING: own entities not rendered: {', '.join(own_missing)}")

    print("Computing hierarchical levels...")
    levels = compute_levels(entities, relations, part_of_family)
    lifted = ensure_instances_below_classes(entities, relations, levels)
    if lifted:
        print(f"  Lifted instances above their classes: {', '.join(lifted)}")
    else:
        print("  All instances are below their classes")
    lifted_parts = ensure_parts_below_wholes(entities, relations, levels, part_of_family)
    if lifted_parts:
        print(f"  Lifted parts above their wholes: {', '.join(lifted_parts)}")
    else:
        print("  All parts are below their wholes")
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

    print("Parsing relation schemas...")
    possible_relations = parse_relation_schemas(entities)
    print(f"  Found {len(possible_relations)} possible relations from schemas")

    print("Computing dependency-node link exclusions...")
    dependency_node_exclusions = compute_has_part_family() | {"disjointWith"}
    print(f"  Excluded between dependency-only nodes: {', '.join(sorted(dependency_node_exclusions))}")

    print("Computing inverse (backward-directional) relations...")
    inverse_relations = compute_inverse_relations()
    print(f"  Inverse pairs: {', '.join(f'{b} -> {d}' for b, d in sorted(inverse_relations.items()))}")

    print("Loading Russian translations...")
    translations = load_translations()
    relation_translations = parse_relation_translations(TRANSLATION_SCHEMAS_DIR)
    translated = sorted(n for n in entities if n in translations)
    print(f"  Translated entities: {len(translated)}")
    print(f"  Translated relation types: {', '.join(sorted(relation_translations)) or '(none)'}")

    print("Building graph data...")
    graph_data = build_graph_data(entities, relations, levels, subclass_counts, part_counts, instance_counts, positions, possible_relations, dependency_node_exclusions, inverse_relations, translations, relation_translations)

    print("Generating HTML...")
    html_text = generate_html(graph_data, relation_translations)

    OUTPUT_HTML.parent.mkdir(parents=True, exist_ok=True)
    with open(OUTPUT_HTML, "w", encoding="utf-8") as f:
        f.write(html_text)

    print(f"Done! Open: {OUTPUT_HTML}")


if __name__ == "__main__":
    main()
