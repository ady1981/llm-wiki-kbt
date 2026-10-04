#!/usr/bin/env python3
"""Generate the interactive hierarchical overview visualization of the meta_ontology wiki.

Thin configuration wrapper over the shared overview graph engine in
`lib/wiki_web.py` (`generate_overview_graph`); the merged REQUIREMENTS
are documented in that engine section. This wrapper runs the engine in
base mode (`own_namespace` None): every entity of the wiki is rendered
except the instances.

Wiki-specific configuration:
- Russian entity content comes from `meta_ontology_russian_translation`
  (`entities/*.yaml`: `name_translation`, `definition_translation`,
  `description_translation`). Its schemas only declare
  `translatedEntity_schema`, so relation names keep their English labels.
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

TRANSLATION_WIKI_DIR = WIKI_DIR.parent / "meta_ontology_russian_translation"

NAMESPACE_COLORS = {
    "meta": "#4A90D9",
    "logic": "#50C878",
    "research": "#FF8C00",
}

# Explicit short labels for long entity names (e.g. "perspective of consideration"
# -> "perspective"). ABBREVIATIONS only suggests a preferred short name; the
# rendered abbreviation is always passed through compute_abbreviations(), which
# guarantees that entity abbreviations are unique (see its docstring in
# lib/wiki_web.py).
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

CONFIG = {
    "wiki_dir": WIKI_DIR,
    "output_html": Path(__file__).parent / "index.html",
    "own_namespace": None,
    "base_wiki_dir": None,
    "namespace_colors": NAMESPACE_COLORS,
    "abbreviations": ABBREVIATIONS,
    "ru_abbreviations": RU_ABBREVIATIONS,
    "ui_text_overrides": {
        "en": {"title": "Meta-Ontology Graph"},
        "ru": {"title": "Граф мета-онтологии"},
    },
    "translation_sources": [
        {
            "entities_dir": TRANSLATION_WIKI_DIR / "entities",
            "schemas_dir": TRANSLATION_WIKI_DIR / "schemas",
        }
    ],
}


def main():
    ww.generate_overview_graph(CONFIG)


if __name__ == "__main__":
    main()
