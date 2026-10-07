#!/usr/bin/env node
// Generate the interactive hierarchical overview visualization of the euclidean_geometry wiki.
//
// Thin configuration wrapper over the shared overview graph engine in
// `lib/wiki-web.mjs` (`generateOverviewGraph`); the merged REQUIREMENTS
// are documented in that engine section. This wrapper runs the engine in
// derived mode (`own_namespace` "geometry"): the geometry-namespace entities
// together with every dependency entity on the directed chain up to the root
// `entity` (the base meta_ontology is read to resolve those dependencies);
// non-geometry instances are filtered out, geometry-namespace entities are
// always kept.
//
// Wiki-specific configuration:
// - The base ontology supplies the dependency classes the geometry entities
//   link to (abstract, entity, proposition, theorem, proof, ...). It is read
//   only to resolve those dependencies.
// - Russian translations are read from the translation wikis: the geometry
//   entities (`name_translation`, `definition_translation`,
//   `description_translation`) and relation schema names come from
//   `euclidean_geometry_russian_translation` (`entities/*.yaml`,
//   `schemas/extra_relations_schema.yaml`), and the base meta_ontology
//   dependency entities take their names from
//   `meta_ontology_russian_translation/entities/*.yaml`
//   (`name_translation`; it does not restate definition/description). Any item
//   or field with no Russian translation falls back to English.
// - ABBREVIATIONS/RU_ABBREVIATIONS suggest the preferred short node labels;
//   uniqueness is always enforced by the engine (`compute_abbreviations`).
// - By default the page embeds the corpus of the euclidean_geometry wiki and
//   its config-linked wikis for the in-page WebMCP tools; `--slim` writes the
//   corpus-less `index.slim.html` variant with no WebMCP polyfill.
import { readFileSync } from 'node:fs';
import { dirname, resolve as resolvePath } from 'node:path';
import { fileURLToPath } from 'node:url';

import { NodeFileSource } from '../../../../lib/node-file-source.mjs';
import { buildPageCorpus, generateOverviewGraph } from '../../../../lib/wiki-web.mjs';

const SCRIPT = fileURLToPath(import.meta.url);
const SCRIPT_DIR = dirname(SCRIPT);
const WIKI_DIR = resolvePath(SCRIPT_DIR, '../..');
const REPO_ROOT = resolvePath(SCRIPT_DIR, '../../../..');

const BASE_WIKI_DIR = resolvePath(WIKI_DIR, '../meta_ontology');

const TRANSLATION_WIKI_DIR = resolvePath(WIKI_DIR, '../euclidean_geometry_russian_translation');

const META_TRANSLATION_WIKI_DIR = resolvePath(WIKI_DIR, '../meta_ontology_russian_translation');

const OWN_NAMESPACE = 'geometry';

const NAMESPACE_COLORS = {
  meta: '#4A90D9',
  logic: '#50C878',
  research: '#FF8C00',
  [OWN_NAMESPACE]: '#8E44AD',
};

// Explicit short labels for long entity names (e.g. "perspective of consideration"
// -> "perspective"). ABBREVIATIONS only suggests a preferred short name; the
// rendered abbreviation is always passed through compute_abbreviations(), which
// guarantees that entity abbreviations are unique (see its docstring in
// lib/wiki-web.mjs).
const ABBREVIATIONS = {
  'law': 'law',
  'axiom': 'axiom',
  'cause': 'cause',
  'event': 'event',
  'facet': 'facet',
  'frame': 'frame',
  'aspect': 'aspect',
  'atomic': 'atomic',
  'effect': 'effect',
  'entity': 'entity',
  'system': 'system',
  'concern': 'concern',
  'formula': 'formula',
  'premise': 'premise',
  'problem': 'problem',
  'theorem': 'theorem',
  'abstract': 'abstract',
  'concrete': 'concrete',
  'observation': 'observation',
  'research': 'research',
  'solution': 'solution',
  'attribute': 'attribute',
  'principle': 'principle',
  'viewpoint': 'viewpoint',
  'conclusion': 'conclusion',
  'experiment': 'experiment',
  'hypothesis': 'hypothesis',
  'phenomenon': 'phenomenon',
  'proposition': 'proposition',
  'consistency': 'consistency',
  'ID attribute': 'ID attribute',
  'deductive law': 'deduct law',
  'induction law': 'induct law',
  'intrinsic value': 'int value',
  'extrinsic value': 'ext value',
  'general statement': 'gen stmt',
  'conceptual system': 'concept sys',
  'concept intension': 'concept int',
  'concept extension': 'concept ext',
  'relational context': 'rel context',
  'frame of reference': 'frame ref',
  'quantified argument': 'quant arg',
  'inference principle': 'infer princ',
  'induction principle': 'induct princ',
  'evaluation criteria': 'eval crit',
  'essential attribute': 'ess attrib',
  'deduction principle': 'deduct princ',
  'aspectual attribute': 'aspect attr',
  'quantified statement': 'quant stmt',
  'conceptual framework': 'concept frm',
  'accidental attribute': 'accid attr',
  'propositional argument': 'prop arg',
  'experimental research': 'exper res',
  'observational study': 'observ study',
  'observational research': 'observ res',
  'decompositional method': 'decomp meth',
  'methodological approach': 'method appr',
  'methodology of approximate generalization': 'meth approx',
  'methodology of reasoning by analogy': 'meth analogy',
  'scope of consideration': 'scope',
  'purpose of consideration': 'purpose',
  'perspective of consideration': 'perspective',
  'temporal dimension of consideration': 'temp dim',
  'geometric object': 'geom object',
  'geometric primitive': 'geom prim',
  'geometric figure': 'geom figure',
  'euclidean geometry viewpoint': 'geom view',
  'euclidean geometry scope of consideration': 'geom scope',
  'euclidean geometry frame of reference': 'geom frame',
  'euclidean geometry perspective of consideration': 'geom persp',
};

// Russian abbreviations, keyed by the English entity name. They are preferred
// over ABBREVIATIONS when the node is rendered in Russian and are built from the
// translated names (see `meta_ontology_russian_translation` and
// `euclidean_geometry_russian_translation`) so the meaning survives truncation:
// a qualifying word is shortened to a recognizable stem with a trailing dot
// while the head noun is kept whole, e.g. "геометрический объект" -> "геом.
// объект". An entity without an entry (e.g. a meta entity a translation wiki
// does not cover) falls back to its English ABBREVIATIONS value/truncation.
const RU_ABBREVIATIONS = {
  'geometric object': 'геом. объект',
  'geometric primitive': 'геом. прим.',
  'geometric figure': 'геом. фигура',
  'point': 'точка',
  'line': 'прямая',
  'plane': 'плоскость',
  'segment': 'отрезок',
  'angle': 'угол',
  'triangle': 'треугольник',
  'circle': 'окружность',
  'modus ponens': 'модус пон.',
  'substitution': 'подстановка',
  'syllogism': 'силлогизм',
  'euclidean plane geometry': 'евкл. план.',
  'euclidean geometry viewpoint': 'евкл. т.зр.',
  'euclidean geometry scope of consideration': 'евкл. обл.',
  'euclidean geometry frame of reference': 'евкл. отсч.',
  'euclidean geometry perspective of consideration': 'евкл. персп.',
  'euclidean geometry canonical instance naming instruction': 'евкл. инстр.',
  'euclidean geometry canonical instance naming methodological approach': 'евкл. метод.',
  'Euclid common notion 1': 'общ. пон. 1',
  'Euclid common notion 2': 'общ. пон. 2',
  'Euclid common notion 3': 'общ. пон. 3',
  'Euclid common notion 4': 'общ. пон. 4',
  'Euclid common notion 5': 'общ. пон. 5',
  'Euclid postulate 1': 'постулат 1',
  'Euclid postulate 2': 'постулат 2',
  'Euclid postulate 3': 'постулат 3',
  'Euclid postulate 4': 'постулат 4',
  'Euclid postulate 5': 'постулат 5',
  'Euclid proposition I.1': 'предл. I.1',
  'Euclid proposition I.15': 'предл. I.15',
  'Euclid proposition I.32': 'предл. I.32',
  'Euclid proposition I.47': 'предл. I.47',
  'Euclid proposition I.1 proof': 'док. I.1',
  'Euclid proposition I.15 proof': 'док. I.15',
  // Base meta_ontology dependencies (names from
  // `meta_ontology_russian_translation`; definition/description stay English).
  'abstract': 'абстрактный',
  'axiom': 'аксиома',
  'conceptual framework': 'концепт. фр.',
  'conceptual system': 'концепт. сис',
  'conclusion': 'заключение',
  'deduction principle': 'принцип дед.',
  'deductive law': 'дедук. закон',
  'entity': 'сущность',
  'frame of reference': 'сист. отсч.',
  'general statement': 'общее утв.',
  'inference principle': 'принцип выв.',
  'instruction': 'инструкция',
  'law': 'закон',
  'perspective of consideration': 'персп. рассм.',
  'premise': 'предпосылка',
  'principle': 'принцип',
  'proposition': 'суждение',
  'propositional argument': 'проп. расс.',
  'scope of consideration': 'обл. рассм.',
  'system': 'система',
  'theorem': 'теорема',
  'viewpoint': 'точка зр.',
};

export function buildConfig(options = {}) {
  const slim = options.slim === true;
  const source = new NodeFileSource();
  const config = {
    wiki_dir: WIKI_DIR,
    output_html: resolvePath(SCRIPT_DIR, slim ? 'index.slim.html' : 'index.html'),
    own_namespace: OWN_NAMESPACE,
    base_wiki_dir: BASE_WIKI_DIR,
    namespace_colors: NAMESPACE_COLORS,
    abbreviations: ABBREVIATIONS,
    ru_abbreviations: RU_ABBREVIATIONS,
    ui_text_overrides: {
      en: { title: 'Euclidean Geometry Graph' },
      ru: { title: 'Граф евклидовой геометрии' },
    },
    translation_sources: [
      {
        entities_dir: resolvePath(META_TRANSLATION_WIKI_DIR, 'entities'),
        schemas_dir: resolvePath(META_TRANSLATION_WIKI_DIR, 'schemas'),
      },
      {
        entities_dir: resolvePath(TRANSLATION_WIKI_DIR, 'entities'),
        schemas_dir: resolvePath(TRANSLATION_WIKI_DIR, 'schemas'),
      },
    ],
    pageModuleSource: readFileSync(resolvePath(REPO_ROOT, 'lib/wiki-web-page.mjs'), 'utf8'),
  };
  if (slim) {
    config.polyfill = false;
    return config;
  }
  console.log('Embedding the corpus for the in-page tools...');
  const corpus = buildPageCorpus(source, REPO_ROOT, 'euclidean_geometry');
  const entityCount = Object.values(corpus.wikis).reduce((acc, w) => acc + Object.keys(w.entities).length, 0);
  const relationCount = Object.values(corpus.wikis).reduce((acc, w) => acc + Object.keys(w.relations).length, 0);
  console.log(`  Embedded ${Object.keys(corpus.wikis).length} wiki(s), ${entityCount} entities, ${relationCount} relations`);
  config.corpus = corpus;
  config.corpusCoreModuleSource = readFileSync(resolvePath(REPO_ROOT, 'lib/wiki-corpus-core.mjs'), 'utf8');
  return config;
}

function main() {
  const slim = process.argv.includes('--slim');
  generateOverviewGraph(buildConfig({ slim }), new NodeFileSource());
}

if (process.argv[1] && resolvePath(process.argv[1]) === SCRIPT) {
  main();
}
