#!/usr/bin/env node
// Generate the interactive hierarchical overview visualization of the classical_logic wiki.
//
// Thin configuration wrapper over the shared overview graph engine in
// `lib/wiki-web.mjs` (`generateOverviewGraph`); the merged REQUIREMENTS
// are documented in that engine section. This wrapper runs the engine in
// derived mode (`own_namespace` "logic") with `own_wiki_seed`: the own wiki's
// entity items are the own set, together with every dependency entity on the
// directed chain up to the root `entity` (the base meta_ontology is read to
// resolve those dependencies). Non-own instances are filtered out, the own
// instances (the laws, rules and modi below) are always kept.
//
// The seed flag is required because `logic` is the namespace the classical_logic
// entities share with the base meta_ontology logic classes (proposition,
// argument, ground, ...), so the namespace alone cannot tell the wiki's own
// items from the base dependencies the wiki links to.
//
// Wiki-specific configuration:
// - Russian translations are read from the translation wikis: the
//   classical_logic entities (`name_translation`, `definition_translation`,
//   `description_translation`) and the `violatesRule` relation schema name come
//   from `classical_logic_russian_translation` (`entities/*.yaml`,
//   `schemas/extra_relations_schema.yaml`), and the base meta_ontology
//   dependency entities take their names from
//   `meta_ontology_russian_translation/entities/*.yaml`. Any item or field
//   with no Russian translation falls back to English.
// - RELATION_STYLES_EXTRA styles the relation types the shared
//   `lib/wiki-web.mjs` RELATION_STYLES does not cover: the structural and
//   conceptual part families (green, solid for the part direction and dashed
//   for the whole direction, mirroring partOf/hasPart) and the wiki-specific
//   `violatesRule`, `appliesInferencePrinciple`, `hasTruth`, `hasTruthGround`
//   and `instanceDependsOn` types.
// - ABBREVIATIONS/RU_ABBREVIATIONS suggest the preferred short node labels;
//   uniqueness is always enforced by the engine (`compute_abbreviations`).
// - By default the page embeds the corpus of the classical_logic wiki and its
//   config-linked wikis for the in-page WebMCP tools; `--slim` writes the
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

const TRANSLATION_WIKI_DIR = resolvePath(WIKI_DIR, '../classical_logic_russian_translation');

const META_TRANSLATION_WIKI_DIR = resolvePath(WIKI_DIR, '../meta_ontology_russian_translation');

const OWN_NAMESPACE = 'logic';

const NAMESPACE_COLORS = {
  meta: '#4A90D9',
  logic: '#50C878',
  research: '#FF8C00',
};

// Relation styles for the types classical_logic uses beyond the shared
// lib/wiki-web.mjs RELATION_STYLES, merged over it by the engine.
const RELATION_STYLES_EXTRA = {
  structuralPartOf: { color: '#50C878', dashes: false, label: 'structuralPartOf' },
  hasStructuralPart: { color: '#50C878', dashes: true, label: 'hasStructuralPart' },
  compositionallyPartOf: { color: '#50C878', dashes: false, label: 'compositionallyPartOf' },
  hasCompositionalPart: { color: '#50C878', dashes: true, label: 'hasCompositionalPart' },
  conceptuallyContainedIn: { color: '#50C878', dashes: false, label: 'conceptuallyContainedIn' },
  hasConceptualPart: { color: '#50C878', dashes: true, label: 'hasConceptualPart' },
  violatesRule: { color: '#C0392B', dashes: false, label: 'violatesRule' },
  appliesInferencePrinciple: { color: '#16A085', dashes: false, label: 'appliesInferencePrinciple' },
  hasTruth: { color: '#2980B9', dashes: false, label: 'hasTruth' },
  hasTruthGround: { color: '#8E44AD', dashes: false, label: 'hasTruthGround' },
  instanceDependsOn: { color: '#808080', dashes: true, label: 'instanceDependsOn' },
};

// Explicit short labels for long entity names (e.g. "categorical syllogism"
// -> "categ syll"). ABBREVIATIONS only suggests a preferred short name; the
// rendered abbreviation is always passed through compute_abbreviations(), which
// guarantees that entity abbreviations are unique (see its docstring in
// lib/wiki-web.mjs).
const ABBREVIATIONS = {
  // Base meta_ontology dependencies.
  'abstract': 'abstract',
  'apodictic proposition': 'apodict prop',
  'argument': 'argument',
  'assertoric proposition': 'assert prop',
  'attribute': 'attribute',
  'axiom': 'axiom',
  'categorical proposition': 'categ prop',
  'category': 'category',
  'comparison': 'comparison',
  'conceptual framework': 'concept frm',
  'conceptual system': 'concept sys',
  'conclusion': 'conclusion',
  'concrete': 'concrete',
  'conditional proposition': 'cond prop',
  'deduction error': 'deduct error',
  'deduction principle': 'deduct princ',
  'disjunctive proposition': 'disj prop',
  'entity': 'entity',
  'entity definition method': 'def method',
  'frame of reference': 'frame ref',
  'general statement': 'gen stmt',
  'generalization': 'generaliz',
  'genus': 'genus',
  'induction error': 'induct error',
  'induction principle': 'induct princ',
  'inference': 'inference',
  'inference principle': 'infer princ',
  'instruction': 'instruction',
  'law': 'law',
  'logical error': 'logic error',
  'methodological approach': 'method appr',
  'occurrence': 'occurrence',
  'perspective of consideration': 'perspective',
  'phenomenon': 'phenomenon',
  'principle': 'principle',
  'problematic proposition': 'prob prop',
  'process': 'process',
  'proof': 'proof',
  'proposition': 'proposition',
  'purpose of consideration': 'purpose',
  'rule': 'rule',
  'rule of inference': 'infer rule',
  'scope of consideration': 'scope',
  'species': 'species',
  'system': 'system',
  'thesis': 'thesis',
  'viewpoint': 'viewpoint',
  // classical_logic entities.
  'a dicto secundum quid ad dictum simpliciter': 'a dicto simplic',
  'absolute concept': 'abs concept',
  'abstract concept': 'abstr concept',
  'affirmative judgment': 'affirm judg',
  'analogical argument': 'analog arg',
  'analytic proposition': 'analytic prop',
  'apagogic proof': 'apagog proof',
  'apodictic judgment': 'apodict judg',
  'approximate generalization': 'approx gen',
  'argumentum ad hominem': 'ad hominem',
  'Aristotelian category': 'Arist cat',
  'Aristotelian sorites': 'Arist sorites',
  'artificial classification': 'artif class',
  'assertoric judgment': 'assert judg',
  'basic principle': 'basic princ',
  'basis of division': 'div basis',
  'categorical judgment': 'categ judg',
  'categorical syllogism': 'categ syll',
  'characterization': 'characteriz',
  'clarification of logical sense': 'clarif sense',
  'classical logic granularity instruction': 'granularity',
  'classical logic ontology modeling methodological approach': 'ontology appr',
  'classical logic relation modeling instruction': 'rel modeling',
  'classical logic wiki frame of reference': 'CL frame',
  'classical logic wiki perspective of consideration': 'CL persp',
  'classical logic wiki purpose of consideration': 'CL purpose',
  'classical logic wiki scope of consideration': 'CL scope',
  'classical logic wiki viewpoint': 'CL viewpoint',
  'classification': 'classif',
  'complete induction': 'complete ind',
  'concept feature': 'concept feat',
  'conditional judgment': 'cond judg',
  'conditional syllogism': 'cond syll',
  'conditional-categorical syllogism': 'cond-cat syll',
  'conditional-disjunctive proposition': 'cond-disj prop',
  'conditional-disjunctive syllogism': 'cond-disj syll',
  'contraposition': 'contrapos',
  'conversion by limitation': 'limit conver',
  'correct thinking': 'correct think',
  'deductive argument': 'deduct arg',
  'descriptive proposition': 'descript prop',
  'dichotomous division': 'dichot div',
  'discrimination': 'discrimin',
  'disjunctive judgment': 'disj judg',
  'disjunctive syllogism': 'disj syll',
  'disjunctive-categorical syllogism': 'disj-cat syll',
  'distribution of terms': 'distr terms',
  'division of concept': 'concept div',
  'divisive indirect proof': 'divis proof',
  'essential feature': 'essent feat',
  'exclusive judgment': 'excl judg',
  'existential proposition': 'exist prop',
  'experimentum crucis': 'exp crucis',
  'explanatory proposition': 'explan prop',
  'form of proof': 'proof form',
  'four terms error': 'four terms',
  'fourth figure': '4th figure',
  'general concept': 'gen concept',
  'generalization of concept': 'concept gen',
  'genetic definition': 'genet def',
  'Goclenian sorites': 'Gocl sorites',
  'hypothesis verification': 'hypoth check',
  'idem per idem error': 'idem per idem',
  'identity proposition': 'ident prop',
  'illicit process': 'illicit proc',
  'immediate inference': 'immed inf',
  'impersonal proposition': 'impers prop',
  'incomplete induction': 'incompl ind',
  'indirect proof': 'indir proof',
  'induction by simple enumeration': 'simple enum',
  'inductive argument': 'induct arg',
  'joint method of similarity and difference': 'joint method',
  'judgment term': 'judg term',
  'law of contradiction': 'law contr',
  'law of economy': 'law economy',
  'law of excluded middle': 'excl middle',
  'law of identity': 'law identity',
  'law of inverse relation between concept content and volume': 'inverse law',
  'law of nature': 'law nature',
  'law of sufficient reason': 'suff reason',
  'limitation of concept': 'concept lim',
  'logical square': 'log square',
  'logical symbolism': 'log symbol',
  'member of division': 'div member',
  'metabasis eis allo genos error': 'metabasis',
  'method of concomitant variations': 'concom var',
  'method of difference': 'diff method',
  'method of residues': 'residues',
  'method of similarity': 'similarity',
  'modus ponendo tollens': 'pon. tollens',
  'modus tollendo ponens': 'toll. ponens',
  'narrative proposition': 'narrat prop',
  'natural classification': 'natural class',
  'negative concept': 'neg concept',
  'negative judgment': 'neg judg',
  "Occam's razor": 'Occam razor',
  'opposition inference': 'opposit inf',
  'particular affirmative judgment': 'part affirm',
  'particular judgment': 'part judg',
  'particular negative judgment': 'part negat',
  'polysyllogism': 'polysyll',
  "Porphyry's tree": 'Porph tree',
  'positive concept': 'pos concept',
  'post hoc ergo propter hoc': 'post hoc',
  'probability calculation': 'prob calc',
  'problematic judgment': 'problemat j',
  'progressive polysyllogism': 'progr polys',
  'proximum genus': 'prox genus',
  'real proposition': 'real prop',
  'reduction of syllogism figures': 'fig reduct',
  'regressive polysyllogism': 'regr polys',
  'relational proposition': 'relat prop',
  'relative concept': 'rel concept',
  'representation': 'represent',
  'rule against circularity': 'anti-circle',
  'rule against negative definition': 'no negative',
  'rule of clarity': 'clarity rule',
  'rule of clarity of thesis': 'clear thesis',
  'rule of commensurability': 'commensurab',
  'rule of continuous division': 'no leap',
  'rule of distributed middle term': 'middle distr',
  'rule of identity of thesis': 'thesis ident',
  'rule of independence of grounds': 'indep ground',
  'rule of logical consequence': 'consequence',
  'rule of mutual exclusion': 'mutual excl',
  'rule of negative premises': 'neg premise',
  'rule of particular premises': 'part premise',
  'rule of proportional division': 'proport div',
  'rule of single basis': 'single basis',
  'rule of sufficiency of grounds': 'suff grounds',
  'rule of term extension': 'term extent',
  'rule of three terms': 'three terms',
  'rule of truth of grounds': 'true grounds',
  'scientific induction': 'scient ind',
  'second figure': '2nd figure',
  'secondary feature': 'second feat',
  'simple conversion': 'simple conv',
  'singular concept': 'sing concept',
  'singular judgment': 'sing judg',
  'substitution of thesis': 'thesis subst',
  'syllogism axiom': 'syll axiom',
  'syllogism figure': 'syll figure',
  'syllogism mood': 'syll mood',
  'synthetic proposition': 'synthet prop',
  'tertium comparationis': 'tertium comp',
  'third figure': '3rd figure',
  'undistributed middle': 'undistr mid',
  'uniformity of nature': 'uniform nat',
  'universal affirmative judgment': 'univ affirm',
  'universal judgment': 'univ judg',
  'universal negative judgment': 'univ negat',
  'verbal proposition': 'verbal prop',
};

// Russian abbreviations, keyed by the English entity name. They are preferred
// over ABBREVIATIONS when the node is rendered in Russian. Every value is a
// shortening of the entity's existing `name_translation` (see
// `meta_ontology_russian_translation` and
// `classical_logic_russian_translation`), never an alternative term: a
// qualifying word is shortened to a recognizable stem with a trailing dot
// while the head noun is kept whole, e.g. "категорическое суждение" ->
// "категор. сужд.". An entity without an entry falls back to its English
// ABBREVIATIONS value/truncation.
const RU_ABBREVIATIONS = {
  // Base meta_ontology dependencies (names from
  // `meta_ontology_russian_translation`; definition/description stay English).
  'abstract': 'абстрактный',
  'apodictic proposition': 'аподикт. сужд.',
  'argument': 'аргумент',
  'assertoric proposition': 'ассерт. сужд.',
  'attribute': 'признак',
  'axiom': 'аксиома',
  'categorical proposition': 'категор. сужд.',
  'category': 'категория',
  'comparison': 'сравнение',
  'conceptual framework': 'концепт. фр.',
  'conceptual system': 'концепт. сис.',
  'conclusion': 'заключение',
  'concrete': 'конкретный',
  'conditional proposition': 'усл. сужд.',
  'deduction error': 'ошибка дед.',
  'deduction principle': 'принцип дед.',
  'disjunctive proposition': 'раздел. сужд.',
  'entity': 'сущность',
  'entity definition method': 'метод опред.',
  'frame of reference': 'сист. отсч.',
  'general statement': 'общее утв.',
  'generalization': 'обобщение',
  'genus': 'род',
  'induction error': 'ошибка инд.',
  'induction principle': 'принцип инд.',
  'inference': 'вывод',
  'inference principle': 'принцип выв.',
  'instruction': 'инструкция',
  'law': 'закон',
  'logical error': 'лог. ошибка',
  'methodological approach': 'метод. подх.',
  'occurrence': 'происш.',
  'perspective of consideration': 'персп. рассм.',
  'phenomenon': 'явление',
  'principle': 'принцип',
  'problematic proposition': 'проблем. сужд.',
  'process': 'процесс',
  'proof': 'док-во',
  'proposition': 'сужд.',
  'purpose of consideration': 'цель рассм.',
  'rule': 'правило',
  'rule of inference': 'правило выв.',
  'scope of consideration': 'объём рассм.',
  'species': 'вид',
  'system': 'система',
  'thesis': 'тезис',
  'viewpoint': 'точка зр.',
  // classical_logic entities (names from `classical_logic_russian_translation`).
  'a dicto secundum quid ad dictum simpliciter': 'относ. смысл',
  'absolute concept': 'абс. понятие',
  'abstract concept': 'абстр. понятие',
  'accidens': 'несобств. призн.',
  'affirmative judgment': 'утверд. сужд.',
  'analogical argument': 'аналог. умозакл.',
  'analytic proposition': 'аналит. сужд.',
  'apagogic proof': 'апагог. док-во',
  'apodictic judgment': 'аподикт. сужд.',
  'approximate generalization': 'прибл. обобщ.',
  'argumentum ad hominem': 'арг. к личн.',
  'Aristotelian category': 'арист. катег.',
  'Aristotelian sorites': 'арист. сорит',
  'artificial classification': 'искусств. класс.',
  'assertoric judgment': 'ассерт. сужд.',
  'basic principle': 'осн. принцип',
  'basis of division': 'осн. деления',
  'categorical judgment': 'категор. сужд.',
  'categorical syllogism': 'категор. силл.',
  'characterization': 'харак-ка',
  'clarification of logical sense': 'уточн. смысла',
  'classical logic granularity instruction': 'гранулярность',
  'classical logic ontology modeling methodological approach': 'онтол. подход',
  'classical logic relation modeling instruction': 'моделир. отн.',
  'classical logic wiki frame of reference': 'КЛ сист. отсч.',
  'classical logic wiki perspective of consideration': 'КЛ персп.',
  'classical logic wiki purpose of consideration': 'КЛ цель',
  'classical logic wiki scope of consideration': 'КЛ область',
  'classical logic wiki viewpoint': 'КЛ т. зр.',
  'classification': 'классифик.',
  'complete induction': 'полн. индукция',
  'concept feature': 'призн. понятия',
  'conditional judgment': 'усл. сужд.',
  'conditional syllogism': 'усл. силл.',
  'conditional-categorical syllogism': 'усл.-кат. силл.',
  'conditional-disjunctive proposition': 'усл.-разд. сужд.',
  'conditional-disjunctive syllogism': 'усл.-разд. силл.',
  'contraposition': 'противопост.',
  'conversion by limitation': 'обращ. с огр.',
  'correct thinking': 'прав. мышление',
  'deductive argument': 'дедукт. умозакл.',
  'definiendum': 'опред-мое',
  'definiens': 'опред-щее',
  'descriptive proposition': 'описат. сужд.',
  'dichotomous division': 'дихотом. дел.',
  'direct proof': 'прямое док-во',
  'discrimination': 'различение',
  'disjunctive judgment': 'раздел. сужд.',
  'disjunctive syllogism': 'раздел. силл.',
  'disjunctive-categorical syllogism': 'разд.-кат. силл.',
  'distribution of terms': 'распред. терм.',
  'division of concept': 'дел. понятия',
  'divisive indirect proof': 'разд. косв. док.',
  'essential feature': 'сущ. признак',
  'exclusive judgment': 'выдел. сужд.',
  'existential proposition': 'экзист. сужд.',
  'experimentum crucis': 'реш. эксперим.',
  'explanatory proposition': 'объясн. сужд.',
  'first figure': '1-я фигура',
  'form of proof': 'форма док-ва',
  'four terms error': 'учетв. терм.',
  'fourth figure': '4-я фигура',
  'general concept': 'общ. понятие',
  'generalization of concept': 'обобщ. понятия',
  'genetic definition': 'генет. опред.',
  'Goclenian sorites': 'гокл. сорит',
  'hypothesis verification': 'пров. гипотезы',
  'idem per idem error': 'idem per idem',
  'identity proposition': 'суж. тождества',
  'illicit process': 'непозв. расшир.',
  'immediate inference': 'непоср. умозакл.',
  'impersonal proposition': 'безлич. сужд.',
  'incomplete induction': 'неполн. индукция',
  'indirect proof': 'косв. док-во',
  'induction by simple enumeration': 'простое переч.',
  'inductive argument': 'индукт. умозакл.',
  'infima species': 'низший вид',
  'joint method of similarity and difference': 'соед. метод',
  'judgment term': 'терм. суждения',
  'law of contradiction': 'зак. противореч.',
  'law of economy': 'зак. экономии',
  'law of excluded middle': 'зак. искл. тр.',
  'law of identity': 'зак. тождества',
  'law of inverse relation between concept content and volume': 'зак. обр. отн.',
  'law of nature': 'зак. природы',
  'law of sufficient reason': 'зак. дост. осн.',
  'limitation of concept': 'огр. понятия',
  'logical form': 'лог. форма',
  'logical law': 'лог. закон',
  'logical square': 'лог. квадрат',
  'logical symbolism': 'лог. символика',
  'major term': 'больший терм.',
  'member of division': 'член деления',
  'metabasis eis allo genos error': 'metabasis',
  'method of concomitant variations': 'сопутств. изм.',
  'method of difference': 'мет. различия',
  'method of residues': 'мет. остатков',
  'method of similarity': 'мет. сходства',
  'middle term': 'средний терм.',
  'minor term': 'меньший терм.',
  'modus ponendo tollens': 'pon. tollens',
  'modus tollendo ponens': 'toll. ponens',
  'modus tollens': 'modus toll.',
  'narrative proposition': 'повеств. сужд.',
  'natural classification': 'естеств. класс.',
  'negative concept': 'отриц. понятие',
  'negative judgment': 'отриц. сужд.',
  "Occam's razor": 'бритва Окк.',
  'opposition inference': 'умозакл. против.',
  'particular affirmative judgment': 'частноутв. сужд.',
  'particular judgment': 'частн. сужд.',
  'particular negative judgment': 'частноотр. сужд.',
  'polysyllogism': 'полисилл.',
  "Porphyry's tree": 'дер. Порфирия',
  'positive concept': 'полож. понятие',
  'post hoc ergo propter hoc': 'post hoc',
  'probability calculation': 'выч. вероятн.',
  'problematic judgment': 'проблем. сужд.',
  'progressive polysyllogism': 'прогр. полисилл.',
  'proprium': 'собств. признак',
  'proximum genus': 'prox. genus',
  'real proposition': 'реал. предлож.',
  'reduction of syllogism figures': 'свед. фигур',
  'regressive polysyllogism': 'регр. полисилл.',
  'relational proposition': 'суж. отнош.',
  'relative concept': 'относ. понятие',
  'representation': 'представл.',
  'rule against circularity': 'прав. пр. круга',
  'rule against negative definition': 'прав. пр. отр.',
  'rule of clarity': 'прав. ясности',
  'rule of clarity of thesis': 'прав. ясн. тез.',
  'rule of commensurability': 'соразмерн.',
  'rule of continuous division': 'непрерыв. дел.',
  'rule of distributed middle term': 'распред. средн.',
  'rule of identity of thesis': 'прав. тожд. тез.',
  'rule of independence of grounds': 'прав. незав. дов.',
  'rule of logical consequence': 'прав. лог. след.',
  'rule of mutual exclusion': 'прав. взаимоискл.',
  'rule of negative premises': 'прав. отриц. пос.',
  'rule of particular premises': 'прав. частн. пос.',
  'rule of proportional division': 'соразм. дел.',
  'rule of single basis': 'прав. одного осн.',
  'rule of sufficiency of grounds': 'прав. дост. дов.',
  'rule of term extension': 'прав. объёма терм.',
  'rule of three terms': 'прав. трёх терм.',
  'rule of truth of grounds': 'прав. истин. дов.',
  'scientific induction': 'науч. индукция',
  'second figure': '2-я фигура',
  'secondary feature': 'второст. призн.',
  'simple conversion': 'простое обращ.',
  'singular concept': 'един. понятие',
  'singular judgment': 'един. сужд.',
  'substitution of thesis': 'подм. тезиса',
  'syllogism axiom': 'акс. силлогизма',
  'syllogism figure': 'фиг. силлогизма',
  'syllogism mood': 'мод. силлогизма',
  'synthetic proposition': 'синтет. сужд.',
  'tertium comparationis': 'tertium comp.',
  'third figure': '3-я фигура',
  'undistributed middle': 'нераспр. средн.',
  'uniformity of nature': 'единообр. прир.',
  'universal affirmative judgment': 'общеутв. сужд.',
  'universal judgment': 'общ. сужд.',
  'universal negative judgment': 'общеотр. сужд.',
  'verbal proposition': 'словесн. предл.',
};

export function buildConfig(options = {}) {
  const slim = options.slim === true;
  const source = new NodeFileSource();
  const config = {
    wiki_dir: WIKI_DIR,
    output_html: resolvePath(SCRIPT_DIR, slim ? 'index.slim.html' : 'index.html'),
    own_namespace: OWN_NAMESPACE,
    own_wiki_seed: true,
    base_wiki_dir: BASE_WIKI_DIR,
    namespace_colors: NAMESPACE_COLORS,
    relation_styles_extra: RELATION_STYLES_EXTRA,
    abbreviations: ABBREVIATIONS,
    ru_abbreviations: RU_ABBREVIATIONS,
    ui_text_overrides: {
      en: { title: 'Classical Logic Graph' },
      ru: { title: 'Граф классической логики' },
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
  const corpus = buildPageCorpus(source, REPO_ROOT, 'classical_logic');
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
