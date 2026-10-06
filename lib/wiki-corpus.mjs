import {
  CorpusError,
  scopedEdgesFromItems,
  isPlainMap,
} from './wiki-corpus-core.mjs';
import { parseYaml } from './yaml-io.mjs';
import { listYamlFiles } from './file-source.mjs';

export * from './wiki-corpus-core.mjs';

const parseMemo = new WeakMap();

function baseName(path) {
  const name = path.slice(path.lastIndexOf('/') + 1);
  return name.endsWith('.yaml') ? name.slice(0, -'.yaml'.length) : name;
}

function joinPath(root, value) {
  if (value.startsWith('/')) {
    return value;
  }
  return root.endsWith('/') ? root + value : root + '/' + value;
}

/**
 * Read and parse one YAML file through a FileSource, memoizing the parse
 * per source: the Python implementations re-read and re-parse on every
 * call, and the corpus is immutable within one run, so one parse per file
 * is behaviorally identical. A read failure raises the `cannot read`
 * CorpusError, a parse failure the `cannot parse` one.
 */
export function loadYaml(source, path) {
  let memo = parseMemo.get(source);
  if (!memo) {
    memo = new Map();
    parseMemo.set(source, memo);
  }
  if (memo.has(path)) {
    return memo.get(path);
  }
  let text;
  try {
    text = source.readFile(path);
  } catch (e) {
    throw new CorpusError(`cannot read ${path}: ${e.message}`);
  }
  let data;
  try {
    data = parseYaml(text);
  } catch (e) {
    throw new CorpusError(`cannot parse ${path}: ${String(e.message).slice(0, 200)}`);
  }
  memo.set(path, data);
  return data;
}

export function loadWikis(source, root) {
  const wikis = {};
  const wdir = joinPath(root, 'wikis');
  if (!source.isDir(wdir)) {
    throw new CorpusError(`no wikis directory under ${root}`);
  }
  for (const d of source.listDir(wdir).sort()) {
    if (!source.isDir(d)) {
      continue;
    }
    const name = d.slice(d.lastIndexOf('/') + 1);
    const cfgFile = joinPath(d, 'wiki_config.yaml');
    let config = source.isFile(cfgFile) ? loadYaml(source, cfgFile) : {};
    if (!isPlainMap(config)) {
      config = {};
    }
    const entities = {};
    const ed = joinPath(d, 'entities');
    if (source.isDir(ed)) {
      for (const f of listYamlFiles(source, ed).sort()) {
        const data = loadYaml(source, f);
        if (!isPlainMap(data)) {
          continue;
        }
        const nm = data.name !== undefined ? data.name : baseName(f);
        if (Object.hasOwn(entities, nm)) {
          throw new CorpusError(
            `duplicate entity '${nm}' in wiki '${name}': ${entities[nm].file} and ${f}`
          );
        }
        entities[nm] = { data, file: f, wiki: name };
      }
    }
    wikis[name] = { name, dir: d, config, entities };
  }
  return wikis;
}

export function resolveFilePath(source, root, value) {
  const path = value;
  if (source.isFile(path)) {
    return path;
  }
  const rooted = joinPath(root, value);
  if (source.isFile(rooted)) {
    return rooted;
  }
  throw new CorpusError(`file '${value}' not found (tried '${path}' and '${rooted}')`);
}

function pyRepr(value) {
  if (value === null || value === undefined) {
    return 'None';
  }
  if (typeof value === 'string') {
    return `'${value}'`;
  }
  if (value === true) {
    return 'True';
  }
  if (value === false) {
    return 'False';
  }
  return String(value);
}

/**
 * Every item of a `--file`: a YAML list of items or one single item. Every
 * item must carry `name` and `kind` (`entity` or `relation`); duplicate
 * item names in one file are an error.
 */
export function loadFileItems(source, path) {
  const data = loadYaml(source, path);
  const items = isPlainMap(data) ? [data] : data;
  if (!Array.isArray(items)) {
    throw new CorpusError(`file '${path}' must hold a YAML list of items or one item`);
  }
  const itemsMap = {};
  const entities = {};
  const relations = {};
  for (const item of items) {
    if (!isPlainMap(item) || !Object.hasOwn(item, 'name')) {
      throw new CorpusError(`file '${path}' holds an item without a name`);
    }
    const name = String(item.name);
    const kind = item.kind;
    if (kind !== 'entity' && kind !== 'relation') {
      throw new CorpusError(
        `file '${path}': item '${name}' has kind ${pyRepr(kind)}, expected 'entity' or 'relation'`
      );
    }
    if (Object.hasOwn(itemsMap, name)) {
      throw new CorpusError(`duplicate item name '${name}' in file '${path}'`);
    }
    itemsMap[name] = item;
    if (kind === 'entity') {
      entities[name] = item;
    } else {
      relations[name] = item;
    }
  }
  return { path, items: itemsMap, entities, relations };
}

export function schemaRegistry(source, root, primary) {
  const registry = {};
  for (const p of primary.config.items_schema || []) {
    const data = loadYaml(source, joinPath(root, p));
    if (!Array.isArray(data)) {
      continue;
    }
    for (const item of data) {
      if (isPlainMap(item) && item.name !== undefined && !Object.hasOwn(registry, item.name)) {
        registry[item.name] = item;
      }
    }
  }
  return registry;
}

/**
 * One wiki's relation items indexed by name. A duplicate relation name
 * within one wiki is an error, mirroring the duplicate entity error of
 * `loadWikis`.
 */
export function relationIndex(source, wikis, wname, cache) {
  if (cache.has(wname)) {
    return cache.get(wname);
  }
  const index = {};
  const rdir = joinPath(wikis[wname].dir, 'relations');
  if (source.isDir(rdir)) {
    for (const sub of source.listDir(rdir).sort()) {
      if (!source.isDir(sub)) {
        continue;
      }
      for (const f of listYamlFiles(source, sub).sort()) {
        const data = loadYaml(source, f);
        if (!isPlainMap(data)) {
          continue;
        }
        const nm = data.name !== undefined ? data.name : baseName(f);
        if (Object.hasOwn(index, nm)) {
          throw new CorpusError(
            `duplicate relation '${nm}' in wiki '${wname}': ${index[nm].file} and ${f}`
          );
        }
        index[nm] = { data, file: f, wiki: wname };
      }
    }
  }
  cache.set(wname, index);
  return index;
}

/**
 * The directory-reading form of the scoped subclass map: merged parent
 * edges, `instanceOf` edges and instances of the scope, built from the
 * scope wikis' `relations/subclassOf/` and `relations/instanceOf/` files
 * plus the optional `--file` items.
 */
export function scopedSubclassMap(source, wikis, scope, fileItems) {
  const subclassItems = [];
  const instanceItems = [];
  for (const wname of scope) {
    const wdir = wikis[wname].dir;
    const sdir = joinPath(wdir, 'relations/subclassOf');
    if (source.isDir(sdir)) {
      for (const f of listYamlFiles(source, sdir).sort()) {
        const data = loadYaml(source, f);
        if (isPlainMap(data)) {
          subclassItems.push(data);
        }
      }
    }
    const idir = joinPath(wdir, 'relations/instanceOf');
    if (source.isDir(idir)) {
      for (const f of listYamlFiles(source, idir).sort()) {
        const data = loadYaml(source, f);
        if (isPlainMap(data)) {
          instanceItems.push(data);
        }
      }
    }
  }
  return scopedEdgesFromItems(subclassItems, instanceItems, fileItems);
}

/**
 * Every relation item of the scope wikis, under `relations/{type}/`, plus
 * the optional `--file` relation items (taken as-is: their schemas resolve
 * against the primary wiki's schema registry).
 */
export function scopeRelations(source, wikis, scope, fileItems = null) {
  const items = [];
  for (const wname of scope) {
    const rdir = joinPath(wikis[wname].dir, 'relations');
    if (!source.isDir(rdir)) {
      continue;
    }
    for (const sub of source.listDir(rdir).sort()) {
      if (!source.isDir(sub)) {
        continue;
      }
      for (const f of listYamlFiles(source, sub).sort()) {
        const data = loadYaml(source, f);
        if (isPlainMap(data)) {
          items.push(data);
        }
      }
    }
  }
  if (fileItems) {
    items.push(...Object.values(fileItems.relations));
  }
  return items;
}

/**
 * The corpus context object the ctx-based core functions take: the
 * in-memory wikis plus the derived-data providers (schema registry per
 * primary wiki, relation index per wiki, the scoped subclass map and the
 * scope relation items), all memoized per context. One CLI run builds one
 * context; the inlined page module builds the equivalent one over the
 * embedded corpus.
 */
export function makeCorpusContext(source, root, wikis) {
  const registries = new Map();
  const relationIndexes = new Map();
  return {
    wikis,
    registryOf(primary) {
      if (!registries.has(primary.name)) {
        registries.set(primary.name, schemaRegistry(source, root, primary));
      }
      return registries.get(primary.name);
    },
    relationIndexOf(wname) {
      if (!relationIndexes.has(wname)) {
        relationIndexes.set(wname, relationIndex(source, wikis, wname, new Map()));
      }
      return relationIndexes.get(wname);
    },
    scopedMapOf(scope, fileItems) {
      return scopedSubclassMap(source, wikis, scope, fileItems);
    },
    scopeRelationsOf(scope, fileItems) {
      return scopeRelations(source, wikis, scope, fileItems);
    },
  };
}
