#!/usr/bin/env python3
"""Generate the interactive hierarchical overview visualization of the personal_life_management wiki.

Thin configuration wrapper over the shared overview graph engine in
`lib/wiki_web.py` (`generate_overview_graph`); the merged REQUIREMENTS
are documented in that engine section. This wrapper runs the engine in
derived mode (`own_namespace` "personal_life_management"): every
personal_life_management entity together with every dependency entity on
the directed chain up to the root `entity` (the base meta_ontology is read
to resolve those dependencies). Every own entity is rendered; base
meta_ontology entities are pulled in only as dependencies of the own ones.

Wiki-specific configuration:
- Russian translations are read from the translation wikis: the
  personal_life_management entities (`name_translation`,
  `definition_translation`, `description_translation`) and relation schema
  names come from `personal_life_management_russian_translation`
  (`entities/*.yaml`, `schemas/extra_relations_schema.yaml`), and the base
  meta_ontology dependency entities take their names from
  `meta_ontology_russian_translation/entities/*.yaml` (`name_translation`).
  Any item or field with no Russian translation falls back to English.
- RELATION_STYLES_EXTRA styles the personal-life relation types
  (`spouseOf`, `parentOf`, `childOf`, ...) that the shared
  `lib/wiki_web.py` RELATION_STYLES does not cover.
- INVERSE_RELATION_OVERRIDES_EXTRA supplies the `childOf` -> `parentOf`
  backward pairing, whose backward direction is not stated in prose (the
  bare roots of the backward families have no "backward-directional
  relation to ..." sentence).
- ABBREVIATIONS/RU_ABBREVIATIONS suggest the preferred short node labels;
  uniqueness is always enforced by the engine (`compute_abbreviations`).
"""

import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[4]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from lib import wiki_web as ww  # noqa: E402

WIKI_DIR = Path(__file__).parent.parent.parent

BASE_WIKI_DIR = WIKI_DIR.parent / "meta_ontology"

TRANSLATION_WIKI_DIR = WIKI_DIR.parent / "personal_life_management_russian_translation"

META_TRANSLATION_WIKI_DIR = WIKI_DIR.parent / "meta_ontology_russian_translation"

OWN_NAMESPACE = "personal_life_management"

NAMESPACE_COLORS = {
    "meta": "#4A90D9",
    "logic": "#50C878",
    "research": "#FF8C00",
    OWN_NAMESPACE: "#8E44AD",
}

# Relation styles of the personal-life relation types, merged over the
# shared lib/wiki_web.py RELATION_STYLES by the engine.
RELATION_STYLES_EXTRA = {
    "spouseOf": {"color": "#E91E63", "dashes": False, "label": "spouseOf"},
    "parentOf": {"color": "#D35400", "dashes": False, "label": "parentOf"},
    "childOf": {"color": "#D35400", "dashes": True, "label": "childOf"},
    "siblingOf": {"color": "#27AE60", "dashes": False, "label": "siblingOf"},
    "friendOf": {"color": "#2980B9", "dashes": False, "label": "friendOf"},
    "colleagueOf": {"color": "#16A085", "dashes": False, "label": "colleagueOf"},
    "knows": {"color": "#7D3C98", "dashes": False, "label": "knows"},
    "experiencesEvent": {"color": "#8E44AD", "dashes": False, "label": "experiencesEvent"},
}

# Backward relation -> direct relation, for schemas whose backward direction
# is not stated in prose; merged over the shared INVERSE_RELATION_OVERRIDES
# by the engine (`compute_inverse_relations`).
INVERSE_RELATION_OVERRIDES_EXTRA = {
    "childOf": "parentOf",
}

# Explicit short labels for long entity names (e.g. "perspective of consideration"
# -> "perspective"). ABBREVIATIONS only suggests a preferred short name; the
# rendered abbreviation is always passed through compute_abbreviations(), which
# guarantees that entity abbreviations are unique (see its docstring in
# lib/wiki_web.py).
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
# over ABBREVIATIONS when the node is rendered in Russian and are built from the
# translated names (see `meta_ontology_russian_translation` and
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

CONFIG = {
    "wiki_dir": WIKI_DIR,
    "output_html": Path(__file__).parent / "index.html",
    "own_namespace": OWN_NAMESPACE,
    "base_wiki_dir": BASE_WIKI_DIR,
    "namespace_colors": NAMESPACE_COLORS,
    "relation_styles_extra": RELATION_STYLES_EXTRA,
    "inverse_relation_overrides_extra": INVERSE_RELATION_OVERRIDES_EXTRA,
    "abbreviations": ABBREVIATIONS,
    "ru_abbreviations": RU_ABBREVIATIONS,
    "ui_text_overrides": {
        "en": {"title": "Personal Life Management Graph"},
        "ru": {"title": "Граф управления личной жизнью"},
    },
    "translation_sources": [
        {
            "entities_dir": META_TRANSLATION_WIKI_DIR / "entities",
            "schemas_dir": META_TRANSLATION_WIKI_DIR / "schemas",
        },
        {
            "entities_dir": TRANSLATION_WIKI_DIR / "entities",
            "schemas_dir": TRANSLATION_WIKI_DIR / "schemas",
        },
    ],
}


def main():
    ww.generate_overview_graph(CONFIG)


if __name__ == "__main__":
    main()
