import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve as resolvePath } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildConfig } from '../../wikis/meta_ontology/generated/overview-viz/generate-graph.mjs';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolvePath(SCRIPT_DIR, '../..');
const OUT = resolvePath(SCRIPT_DIR, 'corpus-manifest.json');

function walkYaml(dir, out) {
  let entries;
  try {
    entries = readdirSync(resolvePath(REPO_ROOT, dir));
  } catch {
    return;
  }
  for (const name of entries.sort()) {
    const path = `${dir}/${name}`;
    if (statSync(resolvePath(REPO_ROOT, path)).isDirectory()) {
      walkYaml(path, out);
    } else if (name.endsWith('.yaml')) {
      out[path] = readFileSync(resolvePath(REPO_ROOT, path), 'utf8');
    }
  }
}

function repoRelative(value) {
  if (typeof value === 'string' && value.startsWith(REPO_ROOT + '/')) {
    return value.slice(REPO_ROOT.length + 1);
  }
  return value;
}

function relativizeConfig(config) {
  const out = { ...config };
  delete out.corpus;
  delete out.corpusCoreModuleSource;
  delete out.pageModuleSource;
  delete out.output_html;
  out.wiki_dir = repoRelative(out.wiki_dir);
  out.translation_sources = (out.translation_sources || []).map((s) => ({
    entities_dir: repoRelative(s.entities_dir),
    schemas_dir: repoRelative(s.schemas_dir),
  }));
  return out;
}

const config = buildConfig();
const corpus = config.corpus;
const files = {};
for (const dir of [
  'wikis/meta_ontology/entities',
  'wikis/meta_ontology/relations',
  'wikis/meta_ontology/schemas',
  'wikis/meta_ontology_russian_translation/entities',
  'wikis/meta_ontology_russian_translation/schemas',
]) {
  walkYaml(dir, files);
}

const manifest = {
  config: relativizeConfig(config),
  corpus,
  files,
};
writeFileSync(OUT, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
console.log(`wrote ${OUT} (${Object.keys(files).length} corpus files)`);
