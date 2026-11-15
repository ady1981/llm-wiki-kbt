#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { dirname, resolve as resolvePath } from 'node:path';
import { fileURLToPath } from 'node:url';

import { NodeFileSource } from '../../../../lib/node-file-source.mjs';
import { buildPageCorpus, generateOverviewGraph } from '../../../../lib/wiki-web.mjs';

const SCRIPT = fileURLToPath(import.meta.url);
const SCRIPT_DIR = dirname(SCRIPT);
const WIKI_DIR = resolvePath(SCRIPT_DIR, '../..');
const REPO_ROOT = resolvePath(SCRIPT_DIR, '../../../..');

const TRANSLATION_WIKI_DIR = resolvePath(WIKI_DIR, '..', 'meta_ontology_russian_translation');

const NAMESPACE_COLORS = {
  meta: '#4A90D9',
  logic: '#50C878',
  research: '#FF8C00',
};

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
  'logical law': 'logic law',
  'law of identity': 'law identity',
  'law of contradiction': 'law contr',
  'law of excluded middle': 'excl middle',
  'law of sufficient reason': 'suff reason',
  'razor': 'razor',
  "Occam's razor": 'Occam razor',
  'law of economy': 'law economy',
};

const RU_ABBREVIATIONS = {
  'ID attribute': 'ID признак',
  'abstract': 'абстрактный',
  'abstraction': 'абстрагир.',
  'accidental attribute': 'случ. признак',
  'argument': 'аргумент',
  'aspect': 'аспект',
  'aspectual attribute': 'аспект. призн',
  'atomic': 'атомарный',
  'attribute': 'признак',
  'axiom': 'аксиома',
  'cause': 'причина',
  'concept extension': 'объём понят',
  'concept intension': 'содерж. пон',
  'conceptual framework': 'концепт. фр',
  'conceptual system': 'концепт. сис',
  'concern': 'соображение',
  'conclusion': 'заключение',
  'concrete': 'конкретный',
  'decompositional method': 'метод декомп',
  'deduction principle': 'принцип дед',
  'deductive explanation of law': 'дед. объясн',
  'deductive law': 'дедук. закон',
  'derived law': 'произв. зак',
  'effect': 'следствие',
  'empirical law': 'эмпир. закон',
  'entity': 'сущность',
  'essential attribute': 'сущ. призн',
  'evaluation criteria': 'крит. оценки',
  'event': 'событие',
  'experiment': 'эксперимент',
  'experimental research': 'экспер. иссл',
  'extrinsic value': 'внеш. ценн',
  'facet': 'фасет',
  'formula': 'формула',
  'frame': 'фрейм',
  'frame of reference': 'сист. отсч',
  'general statement': 'общее утв',
  'hypothesis': 'гипотеза',
  'induction law': 'закон инд',
  'induction principle': 'принцип инд',
  'inference principle': 'принцип выв',
  'interpolation of intermediate causal links': 'интерп. прич',
  'intrinsic value': 'внутр. ценн',
  'invariant attribute': 'инвар. призн',
  'law': 'закон',
  'methodological approach': 'метод. подх',
  'methodology of approximate generalization': 'метод. прибл',
  'methodology of reasoning by analogy': 'метод. анал',
  'observation': 'наблюдение',
  'observational research': 'набл. иссл',
  'observational study': 'набл. изуч',
  'perspective of consideration': 'персп. рассм',
  'phenomenon': 'явление',
  'premise': 'предпосылка',
  'principle': 'принцип',
  'problem': 'проблема',
  'proof': 'док-во',
  'proposition': 'суждение',
  'propositional argument': 'проп. расс',
  'purpose of consideration': 'цель рассм',
  'quantified argument': 'квант. расс',
  'quantified statement': 'квант. выск',
  'reduction to a more general law': 'свед. к общ',
  'relational context': 'рел. конт',
  'research': 'исследование',
  'rule of inference': 'правило выв',
  'scope of consideration': 'обл. рассм',
  'solution': 'решение',
  'soundness': 'корректность',
  'state': 'состояние',
  'symmetry attribute': 'симм. призн',
  'system': 'система',
  'temporal dimension of consideration': 'врем. измер',
  'theorem': 'теорема',
  'theory': 'теория',
  'thesis': 'тезис',
  'transformation': 'преобраз.',
  'unification of laws': 'объед. зак',
  'viewpoint': 'точка зрения',
  'logical law': 'лог. закон',
  'law of identity': 'зак. тождества',
  'law of contradiction': 'зак. противореч.',
  'law of excluded middle': 'зак. искл. тр.',
  'law of sufficient reason': 'зак. дост. осн.',
  'razor': 'бритва',
  "Occam's razor": 'бритва Окк.',
  'law of economy': 'зак. экономии',
};

export function buildConfig(options = {}) {
  const slim = options.slim === true;
  const source = new NodeFileSource();
  const config = {
    wiki_dir: WIKI_DIR,
    output_html: resolvePath(SCRIPT_DIR, slim ? 'index.slim.html' : 'index.html'),
    own_namespace: null,
    base_wiki_dir: null,
    namespace_colors: NAMESPACE_COLORS,
    abbreviations: ABBREVIATIONS,
    ru_abbreviations: RU_ABBREVIATIONS,
    ui_text_overrides: {
      en: { title: 'Meta-Ontology Graph' },
      ru: { title: 'Граф мета-онтологии' },
    },
    translation_sources: [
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
  const corpus = buildPageCorpus(source, REPO_ROOT, 'meta_ontology');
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
