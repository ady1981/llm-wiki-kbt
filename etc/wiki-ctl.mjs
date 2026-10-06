#!/usr/bin/env node
import { closeSync, cpSync, mkdirSync, openSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve as resolvePath } from 'node:path';
import { hash as cryptoHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { CachingFileSource } from '../lib/file-source.mjs';
import { NodeFileSource } from '../lib/node-file-source.mjs';
import * as wc from '../lib/wiki-corpus.mjs';
import { deepEqual, isPlainMap } from '../lib/wiki-corpus-core.mjs';
import { parseYaml } from '../lib/yaml-io.mjs';
import {
  StdoutBuffer,
  dumpDiffEntries,
  dumpList,
  normalizeFormat,
  parseSubcommandArgs,
  runCli,
  scriptRoot,
  shellJoin,
  writeOut,
} from './cli-common.mjs';

let ROOT = scriptRoot();

const source = new CachingFileSource(new NodeFileSource());

const SCRIPT_DIR = resolvePath(fileURLToPath(import.meta.url), '..');
const PROBES_DIR = SCRIPT_DIR + '/probes';

const INGEST_TEMPLATE = 'etc/instructions/ingest-entities.j2';
const INGEST_RAW_TEMPLATE = 'etc/instructions/ingest-raw-documents.j2';
const UPDATE_PERSPECTIVE_TEMPLATE = 'etc/instructions/update-perspective-of-consideration.j2';
const WIKI_TEMPLATE = 'etc/wiki-template';

const CORPUS_PROBE = 'probe_corpus.py';
const SAT_PROBE = 'probe_sat.py';
const PIPELINE_PROBE = 'probe_pipeline.py';
const SCHEMA_SPEC_PROBE = 'probe_schema_spec.py';
const ITEM_SPEC_PROBE = 'probe_item_spec.py';

const CORPUS_REPORT = 'probe_corpus.report.json';
const PIPELINE_REPORT = 'probe_pipeline.report.json';
const SCHEMA_SPEC_REPORT = 'probe_schema_spec.report.json';
const ITEM_SPEC_REPORT = 'probe_item_spec.report.json';

const CORPUS_INFO_CODES = new Set([
  'relation.is_correct_false',
  'entity.shadows_base_same',
  'entity.shadows_base_divergent',
]);

const PIPELINE_STRUCTURE = [
  'entities',
  'relations',
  'examples',
  'generated/example_discussion',
];

const PIPELINE_INFO_KEYS = new Set([
  'instances_by_class',
  'schemas_used_by_entities',
  'concerns_total',
  'hypotheses_total',
  'problems_total',
  'escalates',
  'notEscalates',
  'discussion_files',
  'frontmatter_concern_problem_pairs',
  'frontmatter_pairs_present_as_relation_files',
  'examples_total',
  'example_item_stats',
  'example_issue_kinds',
  'example_issues_sample',
  'wikidata_entities_with_QID',
  'isEscalated_flags_in_frontmatter',
]);

const SAT_LINE_RE = /^(classes|instances):[ \t]*\d+,[ \t]*unsatisfiable:[ \t]*(\d+)[ \t]*$/gm;

const HAS_PART_SCHEMA = 'hasPart_schema';

const TEMPLATE_VARIABLE_RE = /\{\{\s*(\w+)\s*\}\}/g;

const AUTO_EXTRA_INSTRUCTIONS = (
  "- don't ask questions. If you cannot run without a selected decision "
  + 'write the questions into stderr stream and exit abnormally'
);

const PYTHON = process.env.PYTHON || 'python3';

const MKSTEMP_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789_';

function joinRoot(value) {
  return value.startsWith('/') ? value : ROOT + '/' + value;
}

function absResolve(value) {
  try {
    return realpathSync(value);
  } catch {
    return resolvePath(value);
  }
}

function listTree(dir) {
  const out = [];
  for (const entry of source.listDir(dir)) {
    out.push(entry);
    if (source.isDir(entry)) {
      out.push(...listTree(entry));
    }
  }
  return out;
}

function pathPartsCompare(a, b) {
  const ap = a.split('/');
  const bp = b.split('/');
  const n = Math.min(ap.length, bp.length);
  for (let i = 0; i < n; i++) {
    if (ap[i] < bp[i]) {
      return -1;
    }
    if (ap[i] > bp[i]) {
      return 1;
    }
  }
  return ap.length - bp.length;
}

/**
 * Substitute only the known `{{ variable }}` names of the template; the
 * single-brace placeholders (`{entity}`, `{relation}`, ...) stay literal.
 */
function renderTemplate(text, variables, templateSource) {
  return text.replace(TEMPLATE_VARIABLE_RE, (match, name) => {
    if (!Object.hasOwn(variables, name)) {
      throw new wc.CorpusError(`unknown template variable '${match}' in ${templateSource}`);
    }
    return String(variables[name]);
  });
}

function mkstempLike(prefix, suffix) {
  for (;;) {
    let random = '';
    for (let i = 0; i < 8; i++) {
      random += MKSTEMP_CHARS[Math.floor(Math.random() * MKSTEMP_CHARS.length)];
    }
    const path = `${tmpdir()}/${prefix}${random}${suffix}`;
    try {
      const fd = openSync(path, 'wx', 0o600);
      closeSync(fd);
      return path;
    } catch (e) {
      if (e.code === 'EEXIST') {
        continue;
      }
      throw e;
    }
  }
}

/**
 * The reasoning log path: the explicit value (absolute, parent created) or
 * a kept temp file for the default.
 */
function resolveReasoningLog(value, wikiName) {
  if (value === null || value === undefined) {
    return mkstempLike(`wiki_ingest_${wikiName}_`, '.json');
  }
  const path = absResolve(value);
  const parent = path.slice(0, path.lastIndexOf('/')) || '/';
  try {
    mkdirSync(parent, { recursive: true });
  } catch (e) {
    throw new wc.CorpusError(`cannot create directory '${parent}': ${e.message}`);
  }
  return path;
}

function defaultOutputDetails(wikiName) {
  return (
    `into the wiki folders of the '${wikiName}' wiki: entity items into `
    + `\`wikis/${wikiName}/entities/\`, relation items into `
    + `\`wikis/${wikiName}/relations/{relation_type}/\`, extra schema items into `
    + `\`wikis/${wikiName}/schemas/\``
  );
}

function whichExecutable(name) {
  const dirs = (process.env.PATH || '').split(':');
  for (const dir of dirs) {
    const d = dir === '' ? '.' : dir;
    const candidate = d.endsWith('/') ? d + name : d + '/' + name;
    const st = statSync(candidate, { throwIfNoEntry: false });
    if (st && st.isFile() && st.mode & 0o111) {
      return candidate;
    }
  }
  return null;
}

/**
 * The id of the newest opencode session with the given title in the given
 * directory, or null when no session matches. The search runs
 * `opencode session list --format json` with the working directory set to
 * the wiki root; a failed listing raises.
 */
function findOpencodeSession(opencode, title, directory) {
  let result;
  try {
    result = spawnSync(opencode, ['session', 'list', '--format', 'json'], {
      cwd: directory,
      timeout: 60000,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
  } catch {
    throw new wc.CorpusError(
      `opencode session list timed out while searching for the session titled '${title}'`
    );
  }
  if (result.error && result.error.code === 'ETIMEDOUT') {
    throw new wc.CorpusError(
      `opencode session list timed out while searching for the session titled '${title}'`
    );
  }
  if (result.status !== 0) {
    const detail = (result.stderr || '').trim();
    throw new wc.CorpusError(
      `opencode session list failed while searching for the session titled '${title}'`
      + (detail ? `: ${detail}` : '')
    );
  }
  let sessions;
  try {
    sessions = JSON.parse(result.stdout);
  } catch {
    throw new wc.CorpusError(
      `opencode session list returned invalid JSON while searching for the session titled '${title}'`
    );
  }
  if (!Array.isArray(sessions) || sessions.some((s) => !isPlainMap(s))) {
    throw new wc.CorpusError(
      `opencode session list returned unexpected data while searching for the session titled '${title}'`
    );
  }
  for (const session of sessions) {
    if (session.title === title && session.directory === directory) {
      return String(session.id);
    }
  }
  return null;
}

/**
 * Run one verification probe as a subprocess with the resolved root passed
 * as the probe's positional root argument. The probe's output streams to
 * the terminal, or is captured and echoed under `capture`. A non-zero
 * exit is an invocation error, not a finding.
 */
function runProbe(probePath, wikiName, capture = false) {
  const command = [PYTHON, probePath, '--wiki', wikiName, String(ROOT)];
  process.stderr.write(`running: ${shellJoin(command)}\n`);
  const result = spawnSync(command[0], command.slice(1), {
    encoding: capture ? 'utf8' : 'buffer',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', capture ? 'pipe' : 'inherit', capture ? 'pipe' : 'inherit'],
  });
  if (result.status !== 0) {
    const detail = capture && result.stderr ? `: ${result.stderr.trim()}` : '';
    throw new wc.CorpusError(
      `${probePath.slice(probePath.lastIndexOf('/') + 1)} exited with code ${result.status} `
      + `while checking wiki '${wikiName}'${detail}`
    );
  }
  if (capture) {
    return { stdout: result.stdout };
  }
  return result;
}

function readProbeReport(reportPath) {
  if (!statSync(reportPath, { throwIfNoEntry: false })?.isFile()) {
    throw new wc.CorpusError(`probe report '${reportPath}' not found`);
  }
  try {
    return JSON.parse(readFileSync(reportPath, 'utf8'));
  } catch (e) {
    throw new wc.CorpusError(`cannot read probe report '${reportPath}': ${e.message}`);
  }
}

function schemaInputsSignature(wikiName) {
  const cfg = joinRoot(`wikis/${wikiName}/wiki_config.yaml`);
  let data;
  try {
    data = parseYaml(readFileSync(cfg, 'utf8')) || {};
  } catch {
    return null;
  }
  const signature = [];
  for (const p of (isPlainMap(data) ? data.items_schema : null) || []) {
    let digest = null;
    try {
      digest = cryptoHash('sha256', readFileSync(joinRoot(p)));
    } catch {
      digest = null;
    }
    signature.push([p, digest]);
  }
  return signature;
}

/**
 * The unsatisfiable counts of the probe's report: the first
 * `classes: N, unsatisfiable: M` and `instances: N, unsatisfiable: M`
 * lines of its stdout. A missing line is an invocation error, not a clean
 * pass.
 */
function probeSatFindings(result) {
  const counts = {};
  const text = result.stdout || '';
  SAT_LINE_RE.lastIndex = 0;
  for (const match of text.matchAll(SAT_LINE_RE)) {
    if (!Object.hasOwn(counts, match[1])) {
      counts[match[1]] = parseInt(match[2], 10);
    }
  }
  if (!(Object.hasOwn(counts, 'classes') && Object.hasOwn(counts, 'instances'))) {
    throw new wc.CorpusError(
      "probe_sat.py stdout has no parseable "
      + "'classes/instances: N, unsatisfiable: M' lines"
    );
  }
  return counts.classes + counts.instances;
}

function pyTruthy(value) {
  if (value === null || value === undefined || value === false) {
    return false;
  }
  if (typeof value === 'number') {
    return value !== 0 && !Number.isNaN(value);
  }
  if (typeof value === 'string') {
    return value !== '';
  }
  if (Array.isArray(value)) {
    return value.length > 0;
  }
  if (isPlainMap(value)) {
    return Object.keys(value).length > 0;
  }
  return true;
}

function violationSize(value) {
  if (Array.isArray(value) || isPlainMap(value)) {
    return Object.keys(value).length;
  }
  return value;
}

function findingsSuffix(violations) {
  const keys = Object.keys(violations);
  if (keys.length === 0) {
    return '';
  }
  const detail = keys
    .sort()
    .map((key) => `${key}: ${violationSize(violations[key])}`)
    .join(', ');
  return ` (${detail})`;
}

function rawDocuments(rawDir) {
  if (!source.isDir(rawDir)) {
    throw new wc.CorpusError(
      `no raw documents folder '${rawDir}' (the raw documents form `
      + "requires 'wikis/<wiki>/raw/documents/': create it and drop the "
      + 'documents to ingest there, or pass an explicit content file)'
    );
  }
  return source.listDir(rawDir).sort().filter((entry) => {
    const name = entry.slice(entry.lastIndexOf('/') + 1);
    return !name.startsWith('.') && source.isFile(entry);
  });
}

function requireWikisDir() {
  const wikisDir = joinRoot('wikis');
  if (!source.isDir(wikisDir)) {
    throw new wc.CorpusError(`no 'wikis/' folder under root '${ROOT}'`);
  }
  return wikisDir;
}

function availableWikis(wikisDir) {
  return source
    .listDir(wikisDir)
    .sort()
    .filter((entry) => source.isDir(entry))
    .map((entry) => entry.slice(entry.lastIndexOf('/') + 1))
    .join(', ');
}

const SIGNAL_CODES = {
  SIGHUP: 1, SIGINT: 2, SIGQUIT: 3, SIGILL: 4, SIGTRAP: 5, SIGABRT: 6, SIGBUS: 7,
  SIGFPE: 8, SIGKILL: 9, SIGUSR1: 10, SIGSEGV: 11, SIGUSR2: 12, SIGPIPE: 13,
  SIGALRM: 14, SIGTERM: 15, SIGCHLD: 17, SIGCONT: 18, SIGSTOP: 19, SIGTSTP: 20,
};

function spawnedExitCode(result) {
  if (result.status !== null) {
    return result.status;
  }
  return -(SIGNAL_CODES[result.signal] || 0);
}

function cmdCreateWiki(args) {
  const wikisDir = requireWikisDir();
  const wikiName = args.wikiName;
  if (!wikiName || wikiName === '.' || wikiName === '..' || wikiName.split('/').pop() !== wikiName) {
    throw new wc.CorpusError(
      `invalid wiki name '${wikiName}': expected a single folder name under 'wikis/'`
    );
  }
  const target = `${wikisDir}/${wikiName}`;
  if (source.isFile(target) || source.isDir(target)) {
    throw new wc.CorpusError(
      `wiki '${wikiName}' already exists under '${wikisDir}' (available wikis: ${availableWikis(wikisDir)})`
    );
  }
  const templatePath = joinRoot(WIKI_TEMPLATE);
  if (!source.isDir(templatePath)) {
    throw new wc.CorpusError(`wiki template folder '${templatePath}' not found`);
  }
  cpSync(templatePath, target, { recursive: true });
  writeOut(`created wiki '${wikiName}' at '${target}' from template '${templatePath}'`);
  const listing = listTree(target).sort(pathPartsCompare);
  for (const path of listing) {
    writeOut(`  ${path.slice(ROOT.length + 1)}`);
  }
  return 0;
}

function cmdIngest(args) {
  const wikisDir = requireWikisDir();
  if (!source.isDir(`${wikisDir}/${args.wikiName}`)) {
    throw new wc.CorpusError(
      `wiki '${args.wikiName}' not found under '${wikisDir}' (available wikis: ${availableWikis(wikisDir)})`
    );
  }
  const opencode = whichExecutable('opencode');
  if (opencode === null) {
    throw new wc.CorpusError('opencode executable not found in PATH');
  }
  let templatePath;
  let reasoningLog = null;
  let templateVariables = {};
  if (args.contentFilepath === null) {
    if (args.reasoningLog !== null) {
      throw new wc.CorpusError(
        '--reasoning-log applies to the explicit content file form only '
        + '(the raw documents form uses one reasoning log per document, chosen by the agent)'
      );
    }
    const documents = rawDocuments(`${wikisDir}/${args.wikiName}/raw/documents`);
    if (documents.length === 0 && !args.dryRun) {
      throw new wc.CorpusError(
        `no documents in 'wikis/${args.wikiName}/raw/documents/' `
        + '(drop the documents to ingest there, or pass an explicit content file)'
      );
    }
    templatePath = joinRoot(INGEST_RAW_TEMPLATE);
    templateVariables = {};
  } else {
    const contentPath = absResolve(wc.resolveFilePath(source, ROOT, args.contentFilepath));
    templatePath = joinRoot(INGEST_TEMPLATE);
    reasoningLog = resolveReasoningLog(args.reasoningLog, args.wikiName);
    templateVariables = {
      content_filepath: contentPath,
      reasoning_log_filepath: reasoningLog,
    };
  }
  if (!statSync(templatePath, { throwIfNoEntry: false })?.isFile()) {
    throw new wc.CorpusError(`instruction template '${templatePath}' not found`);
  }
  const templateText = readFileSync(templatePath, 'utf8');
  const outputDetails = args.outputDetails !== null
    ? args.outputDetails
    : defaultOutputDetails(args.wikiName);
  let extraInstructions;
  if (args.extraInstructions !== null) {
    extraInstructions = args.extraInstructions;
  } else if (args.auto) {
    extraInstructions = AUTO_EXTRA_INSTRUCTIONS;
  } else {
    extraInstructions = '';
  }
  templateVariables = {
    ...templateVariables,
    wiki_name: args.wikiName,
    output_details: outputDetails,
    extra_instructions: extraInstructions,
  };
  const message = renderTemplate(templateText, templateVariables, templatePath);
  const title = `ingest: ${args.wikiName}`;
  let sessionId = null;
  if (args.continueSession) {
    sessionId = findOpencodeSession(opencode, title, String(ROOT));
    if (sessionId !== null) {
      process.stderr.write(`continuing opencode session: ${sessionId}\n`);
    } else {
      process.stderr.write(`no opencode session titled '${title}' in '${ROOT}': starting a new one\n`);
    }
  }
  const command = [opencode, 'run', '--model', args.model, '--dir', String(ROOT), '--title', title];
  if (sessionId !== null) {
    command.push('--session', sessionId);
  }
  if (args.auto) {
    command.push('--auto');
  }
  command.push(message);
  if (args.dryRun) {
    writeOut(shellJoin(command));
    writeOut('');
    writeOut(message);
    return 0;
  }
  process.stderr.write(`running: ${shellJoin(command)}\n`);
  if (reasoningLog !== null) {
    process.stderr.write(`reasoning log: ${reasoningLog}\n`);
  }
  const result = spawnSync(opencode, command, { stdio: 'inherit' });
  if (reasoningLog !== null) {
    process.stderr.write(`reasoning log: ${reasoningLog}\n`);
  }
  return spawnedExitCode(result);
}

function cmdUpdatePerspective(args) {
  const wikisDir = requireWikisDir();
  if (!source.isDir(`${wikisDir}/${args.wikiName}`)) {
    throw new wc.CorpusError(
      `wiki '${args.wikiName}' not found under '${wikisDir}' (available wikis: ${availableWikis(wikisDir)})`
    );
  }
  const instructionPath = absResolve(wc.resolveFilePath(source, ROOT, args.instructionFilepath));
  const templatePath = joinRoot(UPDATE_PERSPECTIVE_TEMPLATE);
  if (!statSync(templatePath, { throwIfNoEntry: false })?.isFile()) {
    throw new wc.CorpusError(`instruction template '${templatePath}' not found`);
  }
  const templateText = readFileSync(templatePath, 'utf8');
  const opencode = whichExecutable('opencode');
  if (opencode === null) {
    throw new wc.CorpusError('opencode executable not found in PATH');
  }
  const message = renderTemplate(
    templateText,
    {
      wiki_name: args.wikiName,
      instruction_filepath: instructionPath,
    },
    templatePath
  );
  const command = [
    opencode,
    'run',
    '--model',
    args.model,
    '--dir',
    String(ROOT),
    '--auto',
    '--title',
    `update perspective ${args.wikiName}: ${instructionPath.slice(instructionPath.lastIndexOf('/') + 1)}`,
  ];
  command.push(message);
  if (args.dryRun) {
    writeOut(shellJoin(command));
    writeOut('');
    writeOut(message);
    return 0;
  }
  process.stderr.write(`running: ${shellJoin(command)}\n`);
  const result = spawnSync(opencode, command, { stdio: 'inherit' });
  return spawnedExitCode(result);
}

/**
 * Map whole -> [hasPart relation items] over the hasPart family: a
 * relation whose schema chain contains `hasPart_schema` has the whole in
 * its `domain` and the part in its `range`; the items keep their scope
 * encounter order.
 */
function hasPartRelations(relations, registry) {
  const wholeToRelations = {};
  for (const item of relations) {
    const schema = item.schema;
    if (typeof schema !== 'string' || !Object.hasOwn(registry, schema)) {
      continue;
    }
    if (!wc.schemaChain(registry, schema).includes(HAS_PART_SCHEMA)) {
      continue;
    }
    for (const whole of (item.domain || []).map((x) => String(x))) {
      const list = wholeToRelations[whole] || (wholeToRelations[whole] = []);
      list.push(item);
    }
  }
  return wholeToRelations;
}

function resolvePerspective(primary, poc, wikis) {
  const filenames = poc.endsWith('.yaml') ? [poc] : [poc, `${poc}.yaml`];
  const dirs = [`${primary.dir}/entities`];
  const baseWiki = wikis[wc.BASE];
  if (baseWiki !== undefined) {
    dirs.push(`${baseWiki.dir}/entities`);
  }
  for (const directory of dirs) {
    for (const filename of filenames) {
      const path = `${directory}/${filename}`;
      if (source.isFile(path)) {
        const data = wc.loadYaml(source, path);
        const name = isPlainMap(data) ? data.name : undefined;
        return name ? String(name) : path.slice(path.lastIndexOf('/') + 1, -'.yaml'.length);
      }
    }
  }
  throw new wc.CorpusError(
    `perspective of consideration '${poc}' not found in `
    + `${primary.dir}/entities/ or the base wiki's entities/`
  );
}

function cmdGetPerspective(args) {
  const wikiName = args.wikiName;
  if (wc.isTranslation(wikiName)) {
    throw new wc.CorpusError(
      `wiki '${wikiName}' is out of scope: '*_translation' wikis are not supported`
    );
  }
  const wikis = wc.loadWikis(source, ROOT);
  if (!Object.hasOwn(wikis, wikiName)) {
    const available = Object.keys(wikis).sort().join(', ');
    throw new wc.CorpusError(`wiki '${wikiName}' not found (available wikis: ${available})`);
  }
  const primary = wikis[wikiName];
  const poc = (isPlainMap(primary.config) ? primary.config.perspective_of_consideration : null) || null;
  if (!poc) {
    throw new wc.CorpusError(`wiki '${wikiName}' config has no 'perspective_of_consideration'`);
  }
  const perspective = resolvePerspective(primary, poc, wikis);
  const scope = wc.entityScope(primary, wikis);
  const registry = wc.schemaRegistry(source, ROOT, primary);
  const wholeToRelations = hasPartRelations(wc.scopeRelations(source, wikis, scope), registry);
  const items = [];
  const emittedEntities = new Set();

  function visit(entity) {
    if (emittedEntities.has(entity)) {
      return;
    }
    emittedEntities.add(entity);
    const data = wc.entityInScope(entity, scope, wikis);
    if (data !== null) {
      items.push(data);
    }
    for (const relation of wholeToRelations[entity] || []) {
      for (const part of relation.range || []) {
        visit(String(part));
      }
    }
  }

  visit(perspective);
  writeOut(dumpList(items, normalizeFormat(args.format)));
  return 0;
}

function cmdDiffFile(args) {
  const wikis = wc.loadWikis(source, ROOT);
  const leftFileItems = wc.loadFileItems(source, wc.resolveFilePath(source, ROOT, args.leftFile));
  const rightFileItems = wc.loadFileItems(source, wc.resolveFilePath(source, ROOT, args.rightFile));
  const ctx = wc.makeCorpusContext(source, ROOT, wikis);
  const entries = [];
  for (const [name, item] of Object.entries(leftFileItems.items)) {
    const kind = item.kind;
    const rightItem = rightFileItems.items[name];
    const rightName = rightItem !== undefined && rightItem.kind === kind ? name : null;
    const rightSideItems = rightName !== null ? rightFileItems : null;
    const diff = kind === 'entity'
      ? wc.entityDiff(ctx, name, rightName, args.wiki, leftFileItems, rightSideItems)
      : wc.relationDiff(ctx, name, rightName, args.wiki, leftFileItems, rightSideItems);
    entries.push({ name, kind, diff });
  }
  writeOut(dumpDiffEntries(entries, normalizeFormat(args.format)));
  return 0;
}

function cmdLint(args) {
  const wikisDir = requireWikisDir();
  const wikiDir = `${wikisDir}/${args.wikiName}`;
  if (!source.isDir(wikiDir)) {
    throw new wc.CorpusError(
      `wiki '${args.wikiName}' not found under '${wikisDir}' (available wikis: ${availableWikis(wikisDir)})`
    );
  }
  const corpusProbe = `${PROBES_DIR}/${CORPUS_PROBE}`;
  const satProbe = `${PROBES_DIR}/${SAT_PROBE}`;
  const pipelineProbe = `${PROBES_DIR}/${PIPELINE_PROBE}`;
  const schemaProbe = `${PROBES_DIR}/${SCHEMA_SPEC_PROBE}`;
  const itemProbe = `${PROBES_DIR}/${ITEM_SPEC_PROBE}`;
  for (const probe of [corpusProbe, satProbe, pipelineProbe, schemaProbe, itemProbe]) {
    if (!statSync(probe, { throwIfNoEntry: false })?.isFile()) {
      throw new wc.CorpusError(`probe script '${probe}' not found`);
    }
  }
  let findings = 0;
  const out = new StdoutBuffer(process.stdout);
  runProbe(corpusProbe, args.wikiName);
  const counts = readProbeReport(`${PROBES_DIR}/${CORPUS_REPORT}`).counts;
  if (!isPlainMap(counts)) {
    throw new wc.CorpusError(`'${PROBES_DIR}/${CORPUS_REPORT}' has no 'counts' mapping`);
  }
  const violations = {};
  for (const [code, count] of Object.entries(counts)) {
    if (!CORPUS_INFO_CODES.has(code) && pyTruthy(count)) {
      violations[code] = count;
    }
  }
  const corpusTotal = Object.values(violations).reduce((acc, count) => acc + violationSize(count), 0);
  out.writeLine(`probe_corpus: ${corpusTotal} findings${findingsSuffix(violations)}`);
  findings += corpusTotal;
  let schemaCounts;
  const schemaReportPath = `${PROBES_DIR}/${SCHEMA_SPEC_REPORT}`;
  let previous = null;
  try {
    previous = readProbeReport(schemaReportPath);
  } catch {
    previous = null;
  }
  const signature = schemaInputsSignature(args.wikiName);
  if (previous && previous.wiki === args.wikiName && previous.full === false
    && deepEqual(previous.inputs, signature)) {
    out.writeLine('probe_schema_spec: skipped (schema files unchanged, reusing the previous report)');
    schemaCounts = previous.counts || {};
  } else {
    runProbe(schemaProbe, args.wikiName);
    schemaCounts = readProbeReport(schemaReportPath).counts || {};
  }
  const schemaTotal = Object.values(schemaCounts).reduce((acc, count) => acc + violationSize(count), 0);
  out.writeLine(`probe_schema_spec: ${schemaTotal} findings${findingsSuffix(schemaCounts)}`);
  findings += schemaTotal;
  runProbe(itemProbe, args.wikiName);
  const itemCounts = readProbeReport(`${PROBES_DIR}/${ITEM_SPEC_REPORT}`).counts || {};
  const itemTotal = Object.values(itemCounts).reduce((acc, count) => acc + violationSize(count), 0);
  out.writeLine(`probe_item_spec: ${itemTotal} findings${findingsSuffix(itemCounts)}`);
  findings += itemTotal;
  const satResult = runProbe(satProbe, args.wikiName, true);
  if (satResult.stdout) {
    out.writeRaw(satResult.stdout);
  }
  const satTotal = probeSatFindings(satResult);
  out.writeLine(`probe_sat: ${satTotal} unsatisfiable (classes + instances)`);
  findings += satTotal;
  if (PIPELINE_STRUCTURE.every((part) => source.isDir(`${wikiDir}/${part}`))) {
    runProbe(pipelineProbe, args.wikiName);
    const report = readProbeReport(`${PROBES_DIR}/${PIPELINE_REPORT}`);
    const pipelineViolations = {};
    for (const [key, value] of Object.entries(report)) {
      if (!PIPELINE_INFO_KEYS.has(key) && pyTruthy(value)) {
        pipelineViolations[key] = value;
      }
    }
    const pipelineTotal = Object.keys(pipelineViolations).length;
    out.writeLine(`probe_pipeline: ${pipelineTotal} findings${findingsSuffix(pipelineViolations)}`);
    findings += pipelineTotal;
  } else {
    out.writeLine('probe_pipeline: skipped (the wiki carries no pipeline structure)');
  }
  out.writeLine(`lint '${args.wikiName}': ${findings} findings`);
  out.flush();
  return findings === 0 ? 0 : 1;
}

const SPEC = {
  subcommands: {
    create_wiki: {
      help: 'create a new wiki under wikis/ from the template etc/wiki-template (a pure scaffolding step, no opencode run)',
      flags: [{ name: 'root', arg: 'value', default: null }],
      positionals: [{ name: 'wikiName', required: true }],
    },
    ingest: {
      help: 'ingest into a wiki by running the opencode agent in batch mode: with a content file that one file, without it the wiki\'s new raw documents one by one (found via wikis/<wiki>/log.md)',
      flags: [
        { name: 'model', arg: 'value', default: 'deepseek/deepseek-flash' },
        { name: 'reasoning-log', arg: 'value', default: null },
        { name: 'output-details', arg: 'value', default: null },
        { name: 'auto', arg: 'bool-opt', default: false },
        { name: 'extra-instructions', arg: 'value', default: null },
        { name: 'continue', dest: 'continueSession', arg: 'flag', default: false },
        { name: 'dry-run', arg: 'flag', default: false },
        { name: 'root', arg: 'value', default: null },
      ],
      positionals: [
        { name: 'wikiName', required: true },
        { name: 'contentFilepath', required: false },
      ],
    },
    update_perspective: {
      help: "update a wiki's perspective of consideration by running the opencode agent in batch mode",
      flags: [
        { name: 'model', arg: 'value', default: 'deepseek/deepseek-flash' },
        { name: 'dry-run', arg: 'flag', default: false },
        { name: 'root', arg: 'value', default: null },
      ],
      positionals: [
        { name: 'wikiName', required: true },
        { name: 'instructionFilepath', required: true },
      ],
    },
    get_perspective: {
      help: "print the wiki's perspective of consideration and its recursive hasPart entities as a flat list",
      flags: [
        { name: 'format', arg: 'value', default: 'yaml', lower: true },
        { name: 'root', arg: 'value', default: null },
      ],
      positionals: [{ name: 'wikiName', required: true }],
    },
    diff_file: {
      help: 'diff every item of the left file against the same-named item of the right file: a list of {name, kind, diff} entries',
      flags: [
        { name: 'left-file', arg: 'value', default: null, required: true },
        { name: 'right-file', arg: 'value', default: null, required: true },
        { name: 'wiki', arg: 'value', default: null, required: true },
        { name: 'format', arg: 'value', default: 'yaml', lower: true },
        { name: 'root', arg: 'value', default: null },
      ],
      positionals: [],
    },
    lint: {
      help: 'run the applicable verification probes for a wiki and fail on findings (the gate form of the probes)',
      flags: [{ name: 'root', arg: 'value', default: null }],
      positionals: [{ name: 'wikiName', required: true }],
    },
  },
};

const COMMANDS = {
  create_wiki: cmdCreateWiki,
  ingest: cmdIngest,
  update_perspective: cmdUpdatePerspective,
  get_perspective: cmdGetPerspective,
  diff_file: cmdDiffFile,
  lint: cmdLint,
};



function main(argv) {
  const args = parseSubcommandArgs(argv, 'wiki-ctl.mjs', SPEC);
  if (args.help) {
    return 0;
  }
  if (args.values.root !== null && args.values.root !== undefined) {
    ROOT = resolvePath(args.values.root);
  }
  return COMMANDS[args.command](args.values);
}

runCli(main);
