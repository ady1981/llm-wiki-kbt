import { listYamlFiles } from './file-source.mjs';
import {
  CorpusError,
  configLinkedWikis,
  loadWikis,
  loadYaml,
  relationIndex,
  schemaRegistry,
} from './wiki-corpus.mjs';
import { pageMarkup } from './wiki-web-page.mjs';

export const DEFAULT_NAMESPACE_COLOR = '#CCCCCC';

export const POSSIBLE_COLOR = '#AAAAAA';
export const POSSIBLE_DASHES = [2, 4];

export const INCORRECT_COLOR = '#FF4500';
export const INCORRECT_DASHES = [5, 5];

export const VIS_NETWORK_SRC = 'https://unpkg.com/vis-network@10.1.2/standalone/umd/vis-network.min.js';
export const VIS_NETWORK_INTEGRITY = 'sha384-RDdG1CLOxjNlTHh4JYx/rnAueaMHbkBHmeHwrEyljMQw3LF0it4SkuNotIY/FPxD';

export const POLYFILL_SRC = 'https://unpkg.com/@mcp-b/global@5.1.0/dist/index.iife.js';
export const POLYFILL_INTEGRITY = 'sha384-6SCSVDkGKni42bLTddH7MujSzGTsbQCs8jO6x6xJp7/K/KivSx80ZETJlKRmgbC0';

export const DEPENDENCY_TYPES = [
  'subclassOf', 'dependsOn', 'instanceDependsOn', 'instanceOf',
];

export const REVERSED_EDGE_TYPES = ['subclassOf', 'partOf'];

export const RELATION_STYLES = {
  subclassOf: { color: '#4A90D9', dashes: false, label: 'subclassOf' },
  instanceOf: { color: '#7F8C8D', dashes: false, label: 'instanceOf' },
  partOf: { color: '#50C878', dashes: false, label: 'partOf' },
  hasPart: { color: '#50C878', dashes: true, label: 'hasPart' },
  disjointWith: { color: '#DC143C', dashes: true, label: 'disjointWith' },
  disjointUnionOf: { color: '#9370DB', dashes: false, label: 'disjointUnionOf' },
  dependsOn: { color: '#808080', dashes: false, label: 'dependsOn' },
  sameIdentityAs: { color: '#000000', dashes: [2, 5], label: 'sameIdentityAs' },
  generalizesOver: { color: '#8B4513', dashes: false, label: 'generalizes' },
};

export const RELATION_PRIORITY = [
  'subclassOf_schema',
  'partOf_schema',
  'hasPart_schema',
  'disjointUnionOf_schema',
  'disjointWith_schema',
  'dependsOn_schema',
  'sameIdentityAs_schema',
  'generalizesOver_schema',
];

export const INVERSE_RELATION_OVERRIDES = {
  hasPart: 'partOf',
};

export const BACKWARD_DIRECTION_RE = /backward-directional\s+(?:relation|counterpart)\s+(?:to|of)\s+`?([A-Za-z0-9_]+)`?/;

export const NODE_SPACING = 200;
export const LEVEL_SEPARATION = 150;

export const UI_TEXT = {
  en: {
    title: 'Graph',
    tabOverview: 'Overview',
    tabEntity: 'Entity',
    nodes: 'Nodes',
    edges: 'Edges',
    search: 'Search',
    searchPlaceholder: 'Search entity...',
    namespaces: 'Entity Namespaces',
    relationTypes: 'Relation Types',
    filterRelations: 'Filter Relations',
    possibleRelations: 'Possible Relations',
    shownOnFocus: '(shown on focus)',
    showPossible: 'Show possible relations',
    possibleSchema: 'possible (schema)',
    markedIncorrect: 'marked incorrect (is_correct: false)',
    copySummary: 'Copy summary',
    entityHint: 'Ctrl/Cmd+Click a node in the graph to view its details here.',
    hint: 'Ctrl/Cmd+Click a node \u2192 details',
    focus: 'Focus:',
    clearFocus: '(click again to clear)',
    possibleRelation: 'possible relation',
    possibleRelationPlural: 'possible relations',
    definition: 'Definition',
    description: 'Description',
    essentialAttributes: 'Essential Attributes',
    accidentalAttributes: 'Accidental Attributes',
    meta: 'Meta',
    essentialFeatures: 'Essential Features',
    outgoingRelations: 'Outgoing Relations',
    incomingRelations: 'Incoming Relations',
    schema: 'Schema',
    namespace: 'Namespace',
    subclasses: 'Subclasses',
    parts: 'Parts',
    instances: 'Instances',
    copied: 'Copied!',
    copyFailed: 'Copy failed',
  },
  ru: {
    title: '\u0413\u0440\u0430\u0444',
    tabOverview: '\u041e\u0431\u0437\u043e\u0440',
    tabEntity: '\u0421\u0443\u0449\u043d\u043e\u0441\u0442\u044c',
    nodes: '\u0423\u0437\u043b\u044b',
    edges: '\u0421\u0432\u044f\u0437\u0438',
    search: '\u041f\u043e\u0438\u0441\u043a',
    searchPlaceholder: '\u041f\u043e\u0438\u0441\u043a \u0441\u0443\u0449\u043d\u043e\u0441\u0442\u0438...',
    namespaces: '\u041f\u0440\u043e\u0441\u0442\u0440\u0430\u043d\u0441\u0442\u0432\u0430 \u0438\u043c\u0451\u043d \u0441\u0443\u0449\u043d\u043e\u0441\u0442\u0435\u0439',
    relationTypes: '\u0422\u0438\u043f\u044b \u043e\u0442\u043d\u043e\u0448\u0435\u043d\u0438\u0439',
    filterRelations: '\u0424\u0438\u043b\u044c\u0442\u0440 \u043e\u0442\u043d\u043e\u0448\u0435\u043d\u0438\u0439',
    possibleRelations: '\u0412\u043e\u0437\u043c\u043e\u0436\u043d\u044b\u0435 \u043e\u0442\u043d\u043e\u0448\u0435\u043d\u0438\u044f',
    shownOnFocus: '(\u043f\u043e\u043a\u0430\u0437\u044b\u0432\u0430\u044e\u0442\u0441\u044f \u043f\u0440\u0438 \u0444\u043e\u043a\u0443\u0441\u0435)',
    showPossible: '\u041f\u043e\u043a\u0430\u0437\u044b\u0432\u0430\u0442\u044c \u0432\u043e\u0437\u043c\u043e\u0436\u043d\u044b\u0435 \u043e\u0442\u043d\u043e\u0448\u0435\u043d\u0438\u044f',
    possibleSchema: '\u0432\u043e\u0437\u043c\u043e\u0436\u043d\u043e\u0435 (\u0441\u0445\u0435\u043c\u0430)',
    markedIncorrect: '\u043f\u043e\u043c\u0435\u0447\u0435\u043d\u043e \u043a\u0430\u043a \u043d\u0435\u0432\u0435\u0440\u043d\u043e\u0435 (is_correct: false)',
    copySummary: '\u041a\u043e\u043f\u0438\u0440\u043e\u0432\u0430\u0442\u044c \u0441\u0432\u043e\u0434\u043a\u0443',
    entityHint: 'Ctrl/Cmd+\u043a\u043b\u0438\u043a \u043f\u043e \u0443\u0437\u043b\u0443 \u2014 \u043f\u043e\u0434\u0440\u043e\u0431\u043d\u043e\u0441\u0442\u0438 \u043f\u043e\u044f\u0432\u044f\u0442\u0441\u044f \u0437\u0434\u0435\u0441\u044c.',
    hint: 'Ctrl/Cmd+\u043a\u043b\u0438\u043a \u043f\u043e \u0443\u0437\u043b\u0443 \u2192 \u043f\u043e\u0434\u0440\u043e\u0431\u043d\u043e\u0441\u0442\u0438',
    focus: '\u0424\u043e\u043a\u0443\u0441:',
    clearFocus: '(\u043a\u043b\u0438\u043a\u043d\u0438\u0442\u0435 \u0441\u043d\u043e\u0432\u0430, \u0447\u0442\u043e\u0431\u044b \u0441\u0431\u0440\u043e\u0441\u0438\u0442\u044c)',
    possibleRelation: '\u0432\u043e\u0437\u043c\u043e\u0436\u043d\u043e\u0435 \u043e\u0442\u043d\u043e\u0448\u0435\u043d\u0438\u0435',
    possibleRelationPlural: '\u0432\u043e\u0437\u043c\u043e\u0436\u043d\u044b\u0445 \u043e\u0442\u043d\u043e\u0448\u0435\u043d\u0438\u0439',
    definition: '\u041e\u043f\u0440\u0435\u0434\u0435\u043b\u0435\u043d\u0438\u0435',
    description: '\u041e\u043f\u0438\u0441\u0430\u043d\u0438\u0435',
    essentialAttributes: '\u0421\u0443\u0449\u0435\u0441\u0442\u0432\u0435\u043d\u043d\u044b\u0435 \u043f\u0440\u0438\u0437\u043d\u0430\u043a\u0438',
    accidentalAttributes: '\u0421\u043b\u0443\u0447\u0430\u0439\u043d\u044b\u0435 \u043f\u0440\u0438\u0437\u043d\u0430\u043a\u0438',
    meta: '\u041c\u0435\u0442\u0430',
    essentialFeatures: '\u0421\u0443\u0449\u0435\u0441\u0442\u0432\u0435\u043d\u043d\u044b\u0435 \u043f\u0440\u0438\u0437\u043d\u0430\u043a\u0438',
    outgoingRelations: '\u0418\u0441\u0445\u043e\u0434\u044f\u0449\u0438\u0435 \u043e\u0442\u043d\u043e\u0448\u0435\u043d\u0438\u044f',
    incomingRelations: '\u0412\u0445\u043e\u0434\u044f\u0449\u0438\u0435 \u043e\u0442\u043d\u043e\u0448\u0435\u043d\u0438\u044f',
    schema: '\u0421\u0445\u0435\u043c\u0430',
    namespace: '\u041f\u0440\u043e\u0441\u0442\u0440\u0430\u043d\u0441\u0442\u0432\u043e \u0438\u043c\u0451\u043d',
    subclasses: '\u041f\u043e\u0434\u043a\u043b\u0430\u0441\u0441\u044b',
    parts: '\u0427\u0430\u0441\u0442\u0438',
    instances: '\u042d\u043a\u0437\u0435\u043c\u043f\u043b\u044f\u0440\u044b',
    copied: '\u0421\u043a\u043e\u043f\u0438\u0440\u043e\u0432\u0430\u043d\u043e!',
    copyFailed: '\u041d\u0435 \u0443\u0434\u0430\u043b\u043e\u0441\u044c \u0441\u043a\u043e\u043f\u0438\u0440\u043e\u0432\u0430\u0442\u044c',
  },
};

function baseName(path) {
  const name = path.slice(path.lastIndexOf('/') + 1);
  return name.endsWith('.yaml') ? name.slice(0, -'.yaml'.length) : name;
}

export function parseEntities(source, entitiesDir) {
  const entities = {};
  for (const f of listYamlFiles(source, entitiesDir).sort()) {
    const data = loadYaml(source, f);
    if (data === null || data === undefined || typeof data !== 'object' || Array.isArray(data)) {
      continue;
    }
    if (data.kind !== 'entity') {
      continue;
    }
    const name = data.name !== undefined ? data.name : baseName(f);
    entities[name] = {
      name: name,
      schema: data.schema !== undefined ? data.schema : 'entity_schema',
      namespace: (data.meta || {}).entityNamespace !== undefined ? (data.meta || {}).entityNamespace : 'unknown',
      definition: (data.definition !== undefined ? data.definition : '').trim(),
      description: (data.description !== undefined ? data.description : '').trim(),
      essentialAttributes: data.essentialAttributes || {},
      accidentalAttributes: data.accidentalAttributes || {},
      meta: data.meta || {},
      essentialFeatures: data.essentialFeatures || {},
    };
  }
  return entities;
}

export function parseRelations(source, relationsDir) {
  const relations = [];
  if (!source.isDir(relationsDir)) {
    return relations;
  }
  for (const relDir of source.listDir(relationsDir).sort()) {
    if (!source.isDir(relDir)) {
      continue;
    }
    const relType = relDir.slice(relDir.lastIndexOf('/') + 1);
    for (const f of listYamlFiles(source, relDir).sort()) {
      const data = loadYaml(source, f);
      if (data === null || data === undefined || typeof data !== 'object' || Array.isArray(data)) {
        continue;
      }
      let domain = data.domain !== undefined ? data.domain : [];
      let range = data.range !== undefined ? data.range : [];
      if (typeof domain === 'string') {
        domain = [domain];
      }
      if (typeof range === 'string') {
        range = [range];
      }
      relations.push({
        type: relType,
        domain: domain,
        range: range,
        is_correct: data.is_correct !== undefined ? data.is_correct : true,
      });
    }
  }
  return relations;
}

export function parseTranslations(source, entitiesDir) {
  const translations = {};
  for (const f of listYamlFiles(source, entitiesDir).sort()) {
    const data = loadYaml(source, f);
    if (data === null || data === undefined || typeof data !== 'object' || Array.isArray(data)) {
      continue;
    }
    const name = data.name !== undefined ? data.name : baseName(f);
    const attrs = data.accidentalAttributes !== null && typeof data.accidentalAttributes === 'object'
      && !Array.isArray(data.accidentalAttributes)
      ? data.accidentalAttributes
      : {};
    const field = (key) => {
      const value = typeof attrs[key] === 'string' && attrs[key] ? attrs[key] : data[key];
      return typeof value === 'string' && value ? value.trim() : null;
    };
    translations[name] = {
      name: field('name_translation'),
      definition: field('definition_translation'),
      description: field('description_translation'),
    };
  }
  return translations;
}

export function loadTranslations(source, translationSources) {
  const translations = {};
  for (const src of translationSources) {
    Object.assign(translations, parseTranslations(source, src.entities_dir));
  }
  return translations;
}

export function parseRelationTranslations(source, schemasDir) {
  const translations = {};
  if (!source.isDir(schemasDir)) {
    return translations;
  }
  for (const f of listYamlFiles(source, schemasDir).sort()) {
    const data = loadYaml(source, f);
    for (const s of Array.isArray(data) ? data : []) {
      if (s === null || typeof s !== 'object' || Array.isArray(s) || s.name === undefined) {
        continue;
      }
      const translated = s.name_translation;
      if (!translated) {
        continue;
      }
      const relType = s.name.endsWith('_schema') ? s.name.slice(0, -'_schema'.length) : s.name;
      translations[relType] = translated.trim();
    }
  }
  return translations;
}

export function loadRelationTranslations(source, translationSources) {
  const translations = {};
  for (const src of translationSources) {
    Object.assign(translations, parseRelationTranslations(source, src.schemas_dir));
  }
  return translations;
}

export function loadSchemaItems(source, schemasDir) {
  const items = {};
  for (const f of listYamlFiles(source, schemasDir).sort()) {
    const data = loadYaml(source, f);
    for (const s of Array.isArray(data) ? data : []) {
      if (s !== null && typeof s === 'object' && !Array.isArray(s) && s.name !== undefined) {
        items[s.name] = s;
      }
    }
  }
  return items;
}

export function loadAllSchemas(source, schemasDirs) {
  const schemas = {};
  for (const schemasDir of schemasDirs) {
    Object.assign(schemas, loadSchemaItems(source, schemasDir));
  }
  return schemas;
}

export function resolveSchemaAttr(schemaName, key, schemas) {
  const seen = new Set();
  let current = schemaName;
  while (current && current !== null && current !== undefined && !seen.has(current)) {
    seen.add(current);
    const schema = schemas[current];
    if (!schema) {
      return null;
    }
    if (schema[key] !== null && schema[key] !== undefined) {
      const value = schema[key];
      return Array.isArray(value) ? value : [value];
    }
    current = schema.extends;
  }
  return null;
}

export function schemaExtends(schemas, schemaName, ancestorName) {
  const seen = new Set();
  let current = schemaName;
  while (current && current !== null && current !== undefined && !seen.has(current)) {
    if (current === ancestorName) {
      return true;
    }
    seen.add(current);
    const ancestor = schemas[current];
    if (!ancestor) {
      return false;
    }
    current = ancestor.extends;
  }
  return false;
}

export function schemaFamily(ancestorSchema, schemas) {
  const family = new Set();
  for (const name of Object.keys(schemas)) {
    if (schemaExtends(schemas, name, ancestorSchema)) {
      family.add(name.endsWith('_schema') ? name.slice(0, -'_schema'.length) : name);
    }
  }
  const ancestorType = ancestorSchema.endsWith('_schema') ? ancestorSchema.slice(0, -'_schema'.length) : ancestorSchema;
  family.add(ancestorType);
  return family;
}

export function computeInverseRelations(schemas, overrides) {
  if (overrides === null || overrides === undefined) {
    overrides = INVERSE_RELATION_OVERRIDES;
  }
  const asRelType = (schemaName) => (schemaName.endsWith('_schema') ? schemaName.slice(0, -'_schema'.length) : schemaName);
  const inverseSchema = {};
  for (const [name, schema] of Object.entries(schemas)) {
    const description = typeof schema.description === 'string' ? schema.description : '';
    const match = description.match(BACKWARD_DIRECTION_RE);
    if (match) {
      let target = match[1];
      if (!target.endsWith('_schema')) {
        target += '_schema';
      }
      inverseSchema[name] = target;
    }
  }
  let changed = true;
  while (changed) {
    changed = false;
    for (const [name, schema] of Object.entries(schemas)) {
      if (Object.hasOwn(inverseSchema, name)) {
        continue;
      }
      const parent = schema.extends;
      if (parent !== null && parent !== undefined && Object.hasOwn(inverseSchema, parent)) {
        inverseSchema[name] = inverseSchema[parent];
        changed = true;
      }
    }
  }
  const inverse = {};
  for (const [backward, direct] of Object.entries(inverseSchema)) {
    inverse[asRelType(backward)] = asRelType(direct);
  }
  Object.assign(inverse, overrides);
  return inverse;
}

export function computeRelationPriorities(schemas, relationPriority) {
  if (relationPriority === null || relationPriority === undefined) {
    relationPriority = RELATION_PRIORITY;
  }
  const priorities = {};
  for (const name of Object.keys(schemas)) {
    if (!name.endsWith('_schema')) {
      continue;
    }
    let rank = relationPriority.length;
    let current = name;
    const seen = new Set();
    while (current && current !== null && current !== undefined && !seen.has(current)) {
      if (relationPriority.includes(current)) {
        rank = Math.min(rank, relationPriority.indexOf(current));
      }
      seen.add(current);
      current = ((schemas[current] || {}).extends);
    }
    priorities[name.slice(0, -'_schema'.length)] = rank;
  }
  return priorities;
}

export function parseRelationSchemas(entities, schemas, includeSelf = false) {
  const possibleRelations = [];
  for (const name of Object.keys(schemas).sort()) {
    const domain = resolveSchemaAttr(name, 'domain', schemas);
    const range = resolveSchemaAttr(name, 'range', schemas);
    if (!domain || !range) {
      continue;
    }
    const relType = name.endsWith('_schema') ? name.slice(0, -'_schema'.length) : name;
    for (const d of domain) {
      for (const r of range) {
        if (d === r && !includeSelf) {
          continue;
        }
        if (Object.hasOwn(entities, d) && Object.hasOwn(entities, r)) {
          possibleRelations.push({ type: relType, domain: d, range: r });
        }
      }
    }
  }
  return possibleRelations;
}

export function identifyInstances(relations) {
  const instances = new Set();
  for (const rel of relations) {
    if (rel.type === 'instanceOf') {
      for (const inst of rel.domain) {
        instances.add(inst);
      }
    }
  }
  return instances;
}

export function dependencyClosure(seed, relations, entities, dependencyTypes = DEPENDENCY_TYPES) {
  const deps = new Map();
  for (const rel of relations) {
    const t = rel.type;
    if (dependencyTypes.includes(t)) {
      for (const d of rel.domain) {
        for (const r of rel.range) {
          if (!deps.has(d)) {
            deps.set(d, new Set());
          }
          deps.get(d).add(r);
        }
      }
    } else if (t === 'disjointUnionOf') {
      for (const d of rel.domain) {
        for (const r of rel.range) {
          if (!deps.has(r)) {
            deps.set(r, new Set());
          }
          deps.get(r).add(d);
        }
      }
    }
  }
  const keep = new Set();
  const stack = [...seed].filter((s) => Object.hasOwn(entities, s));
  while (stack.length > 0) {
    const x = stack.pop();
    if (keep.has(x)) {
      continue;
    }
    keep.add(x);
    for (const p of deps.get(x) || []) {
      if (Object.hasOwn(entities, p) && !keep.has(p)) {
        stack.push(p);
      }
    }
  }
  if (Object.hasOwn(entities, 'entity')) {
    keep.add('entity');
  }
  return keep;
}

export function connectedPartOfEndpoints(relations, ownNames, partOfFamily) {
  const adjacency = new Map();
  for (const rel of relations) {
    if (!partOfFamily.has(rel.type)) {
      continue;
    }
    const nodes = [...rel.domain, ...rel.range];
    for (const a of nodes) {
      for (const b of nodes) {
        if (a !== b) {
          if (!adjacency.has(a)) {
            adjacency.set(a, new Set());
          }
          adjacency.get(a).add(b);
        }
      }
    }
  }
  const reachable = new Set(ownNames);
  const stack = [...ownNames];
  while (stack.length > 0) {
    const node = stack.pop();
    for (const neighbor of adjacency.get(node) || []) {
      if (!reachable.has(neighbor)) {
        reachable.add(neighbor);
        stack.push(neighbor);
      }
    }
  }
  return reachable;
}

export function restoreInstanceClasses(entities, relations, allEntities) {
  const restored = [];
  let changed = true;
  while (changed) {
    changed = false;
    for (const rel of relations) {
      if (rel.type !== 'instanceOf') {
        continue;
      }
      for (const inst of rel.domain) {
        if (!Object.hasOwn(entities, inst)) {
          continue;
        }
        for (const cls of rel.range) {
          if (Object.hasOwn(entities, cls) || !Object.hasOwn(allEntities, cls)) {
            continue;
          }
          entities[cls] = allEntities[cls];
          restored.push(cls);
          changed = true;
        }
      }
    }
  }
  return [...new Set(restored)].sort();
}

export function ensureOwnPathsToEntity(entities, relations, ownNames, dependencyTypes = DEPENDENCY_TYPES) {
  if (!Object.hasOwn(entities, 'entity')) {
    return [relations, []];
  }
  const deps = new Map();
  for (const rel of relations) {
    const t = rel.type;
    if (dependencyTypes.includes(t)) {
      for (const d of rel.domain) {
        for (const r of rel.range) {
          if (Object.hasOwn(entities, d) && Object.hasOwn(entities, r)) {
            if (!deps.has(d)) {
              deps.set(d, new Set());
            }
            deps.get(d).add(r);
          }
        }
      }
    } else if (t === 'disjointUnionOf') {
      for (const d of rel.domain) {
        for (const r of rel.range) {
          if (Object.hasOwn(entities, d) && Object.hasOwn(entities, r)) {
            if (!deps.has(r)) {
              deps.set(r, new Set());
            }
            deps.get(r).add(d);
          }
        }
      }
    }
  }
  const rev = new Map();
  for (const [child, parents] of deps.entries()) {
    for (const parent of parents) {
      if (!rev.has(parent)) {
        rev.set(parent, new Set());
      }
      rev.get(parent).add(child);
    }
  }
  const canReach = new Set(['entity']);
  const queue = ['entity'];
  let head = 0;
  while (head < queue.length) {
    const node = queue[head];
    head += 1;
    for (const child of rev.get(node) || []) {
      if (!canReach.has(child)) {
        canReach.add(child);
        queue.push(child);
      }
    }
  }
  const added = [];
  for (const name of Object.keys(entities)) {
    if (canReach.has(name) || !ownNames.has(name)) {
      continue;
    }
    added.push(name);
  }
  if (added.length > 0) {
    relations = [...relations, ...added.map((name) => ({
      type: 'subclassOf',
      domain: [name],
      range: ['entity'],
      is_correct: true,
    }))];
  }
  return [relations, added];
}

export function containmentPairs(entities, relations, partOfFamily, hasPartFamily) {
  const pairs = [];
  const seen = new Set();
  for (const rel of relations) {
    let members;
    if (partOfFamily.has(rel.type)) {
      members = [];
      for (const part of rel.domain) {
        for (const whole of rel.range) {
          members.push([part, whole]);
        }
      }
    } else if (hasPartFamily.has(rel.type)) {
      members = [];
      for (const part of rel.range) {
        for (const whole of rel.domain) {
          members.push([part, whole]);
        }
      }
    } else {
      continue;
    }
    for (const [part, whole] of members) {
      if (part === whole || !Object.hasOwn(entities, part) || !Object.hasOwn(entities, whole)) {
        continue;
      }
      const key = part + '\x00' + whole;
      if (!seen.has(key)) {
        seen.add(key);
        pairs.push([part, whole]);
      }
    }
  }
  return pairs;
}

export function buildIdentityGroups(entities, relations) {
  const parent = {};

  function find(x) {
    if (!Object.hasOwn(parent, x)) {
      parent[x] = x;
    }
    let root = x;
    while (parent[root] !== root) {
      root = parent[root];
    }
    while (parent[x] !== root) {
      const next = parent[x];
      parent[x] = root;
      x = next;
    }
    return root;
  }

  function union(a, b) {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) {
      parent[ra] = rb;
    }
  }

  for (const rel of relations) {
    if (rel.type === 'sameIdentityAs') {
      for (const d of rel.domain) {
        for (const r of rel.range) {
          if (Object.hasOwn(entities, d) && Object.hasOwn(entities, r)) {
            union(d, r);
          }
        }
      }
    }
  }
  const groups = {};
  for (const name of Object.keys(entities)) {
    groups[name] = find(name);
  }
  return groups;
}

export function levelChildrenMap(entities, relations, partOfFamily, hasPartFamily, dependencyTypes) {
  const children = new Map();
  for (const rel of relations) {
    if (dependencyTypes.includes(rel.type)) {
      for (const d of rel.domain) {
        for (const r of rel.range) {
          if (Object.hasOwn(entities, d) && Object.hasOwn(entities, r)) {
            if (!children.has(r)) {
              children.set(r, new Set());
            }
            children.get(r).add(d);
          }
        }
      }
    } else if (rel.type === 'disjointUnionOf') {
      for (const d of rel.domain) {
        for (const r of rel.range) {
          if (Object.hasOwn(entities, d) && Object.hasOwn(entities, r)) {
            if (!children.has(d)) {
              children.set(d, new Set());
            }
            children.get(d).add(r);
          }
        }
      }
    }
  }
  for (const [part, whole] of containmentPairs(entities, relations, partOfFamily, hasPartFamily)) {
    if (!children.has(whole)) {
      children.set(whole, new Set());
    }
    children.get(whole).add(part);
  }
  return children;
}

export function liftBelow(levels, children, node, minLevel) {
  const lifted = [];
  const seen = new Set();
  const queue = [[node, minLevel]];
  let head = 0;
  while (head < queue.length) {
    const [current, lvl] = queue[head];
    head += 1;
    if (seen.has(current) || !Object.hasOwn(levels, current)) {
      continue;
    }
    seen.add(current);
    if (levels[current] < lvl) {
      levels[current] = lvl;
      lifted.push(current);
    }
    for (const child of children.get(current) || []) {
      queue.push([child, lvl + 1]);
    }
  }
  return lifted;
}

export function computeLevels(entities, relations, partOfFamily, hasPartFamily, dependencyTypes) {
  const groupOf = buildIdentityGroups(entities, relations);
  const children = new Map();
  const groupsWithSuperclass = new Set();
  for (const rel of relations) {
    let pairs;
    if (dependencyTypes.includes(rel.type)) {
      pairs = [];
      for (const child of rel.domain) {
        for (const parent of rel.range) {
          pairs.push([child, parent]);
        }
      }
    } else if (rel.type === 'disjointUnionOf') {
      const parent = rel.domain.length > 0 ? rel.domain[0] : null;
      pairs = parent ? rel.range.map((child) => [child, parent]) : [];
    } else {
      continue;
    }
    for (const [child, parent] of pairs) {
      if (Object.hasOwn(entities, child) && Object.hasOwn(entities, parent)) {
        const childGroup = groupOf[child];
        const parentGroup = groupOf[parent];
        groupsWithSuperclass.add(childGroup);
        if (childGroup !== parentGroup) {
          if (!children.has(parentGroup)) {
            children.set(parentGroup, new Set());
          }
          children.get(parentGroup).add(childGroup);
        }
      }
    }
  }
  for (const [part, whole] of containmentPairs(entities, relations, partOfFamily, hasPartFamily)) {
    const partGroup = groupOf[part];
    const wholeGroup = groupOf[whole];
    groupsWithSuperclass.add(partGroup);
    if (partGroup !== wholeGroup) {
      if (!children.has(wholeGroup)) {
        children.set(wholeGroup, new Set());
      }
      children.get(wholeGroup).add(partGroup);
    }
  }
  const root = Object.hasOwn(entities, 'entity') ? groupOf.entity : null;
  if (root !== null) {
    for (const name of Object.keys(entities)) {
      const group = groupOf[name];
      if (group !== root && !groupsWithSuperclass.has(group)) {
        if (!children.has(root)) {
          children.set(root, new Set());
        }
        children.get(root).add(group);
      }
    }
  }
  const groupLevels = {};
  if (root === null) {
    return {};
  }
  groupLevels[root] = 0;
  const indegree = new Map();
  for (const kids of children.values()) {
    for (const kid of kids) {
      indegree.set(kid, (indegree.get(kid) || 0) + 1);
    }
  }
  const processed = new Set([root]);
  const queue = [root];
  let head = 0;
  while (head < queue.length) {
    const node = queue[head];
    head += 1;
    for (const child of children.get(node) || []) {
      if ((groupLevels[child] !== undefined ? groupLevels[child] : -1) < groupLevels[node] + 1) {
        groupLevels[child] = groupLevels[node] + 1;
      }
      indegree.set(child, indegree.get(child) - 1);
      if (indegree.get(child) === 0) {
        processed.add(child);
        queue.push(child);
      }
    }
  }
  const allGroups = new Set(Object.values(groupOf));
  const cyclicGroups = new Set([...allGroups].filter((g) => !processed.has(g)));
  if (cyclicGroups.size > 0) {
    const namesByGroup = new Map();
    for (const [name, group] of Object.entries(groupOf)) {
      if (!namesByGroup.has(group)) {
        namesByGroup.set(group, []);
      }
      namesByGroup.get(group).push(name);
    }
    const affected = [];
    for (const g of cyclicGroups) {
      affected.push(...namesByGroup.get(g));
    }
    affected.sort();
    console.log(`  WARNING: cycle in the level relations (subclassOf/instanceOf/dependsOn/disjointUnionOf/partOf) affects: ${affected.join(', ')}`);
    console.log('  These entities are placed at the bottom level; fix the cycle in the data');
    const bottom = Math.max(...Object.values(groupLevels)) + 1;
    for (const group of cyclicGroups) {
      groupLevels[group] = bottom;
    }
  }
  const levels = {};
  for (const name of Object.keys(entities)) {
    if (groupLevels[groupOf[name]] !== undefined) {
      levels[name] = groupLevels[groupOf[name]];
    }
  }
  return levels;
}

export function ensureInstancesBelowClasses(entities, relations, levels, partOfFamily, hasPartFamily, dependencyTypes) {
  const children = levelChildrenMap(entities, relations, partOfFamily, hasPartFamily, dependencyTypes);
  const lifted = [];
  for (const rel of relations) {
    if (rel.type !== 'instanceOf') {
      continue;
    }
    for (const inst of rel.domain) {
      for (const cls of rel.range) {
        if (!Object.hasOwn(levels, inst) || !Object.hasOwn(levels, cls)) {
          continue;
        }
        if (levels[inst] > levels[cls]) {
          continue;
        }
        lifted.push(...liftBelow(levels, children, inst, levels[cls] + 1));
      }
    }
  }
  return [...new Set(lifted)].sort();
}

export function ensurePartsBelowWholes(entities, relations, levels, partOfFamily, hasPartFamily, dependencyTypes) {
  const children = levelChildrenMap(entities, relations, partOfFamily, hasPartFamily, dependencyTypes);
  const lifted = [];
  for (const [part, whole] of containmentPairs(entities, relations, partOfFamily, hasPartFamily)) {
    if (!Object.hasOwn(levels, part) || !Object.hasOwn(levels, whole)) {
      continue;
    }
    if (levels[part] > levels[whole]) {
      continue;
    }
    lifted.push(...liftBelow(levels, children, part, levels[whole] + 1));
  }
  return [...new Set(lifted)].sort();
}

export function countTransitiveSubclasses(entities, relations) {
  const children = new Map();
  for (const rel of relations) {
    if (rel.type === 'subclassOf') {
      for (const child of rel.domain) {
        for (const parent of rel.range) {
          if (Object.hasOwn(entities, child) && Object.hasOwn(entities, parent)) {
            if (!children.has(parent)) {
              children.set(parent, new Set());
            }
            children.get(parent).add(child);
          }
        }
      }
    }
  }
  if (Object.hasOwn(entities, 'entity')) {
    if (!children.has('entity')) {
      children.set('entity', new Set());
    }
    for (const name of Object.keys(entities)) {
      if (name !== 'entity') {
        children.get('entity').add(name);
      }
    }
  }
  const counts = {};
  for (const name of Object.keys(entities)) {
    const visited = new Set();
    const queue = [...(children.get(name) || [])];
    let head = 0;
    while (head < queue.length) {
      const node = queue[head];
      head += 1;
      if (!visited.has(node) && Object.hasOwn(entities, node)) {
        visited.add(node);
        for (const c of children.get(node) || []) {
          queue.push(c);
        }
      }
    }
    counts[name] = visited.size;
  }
  return counts;
}

export function countParts(entities, relations, partOfFamily, hasPartFamily) {
  const partsByWhole = new Map();
  for (const rel of relations) {
    let members;
    if (partOfFamily.has(rel.type)) {
      members = [];
      for (const part of rel.domain) {
        for (const whole of rel.range) {
          members.push([part, whole]);
        }
      }
    } else if (hasPartFamily.has(rel.type)) {
      members = [];
      for (const part of rel.range) {
        for (const whole of rel.domain) {
          members.push([part, whole]);
        }
      }
    } else {
      continue;
    }
    for (const [part, whole] of members) {
      if (Object.hasOwn(entities, whole) && Object.hasOwn(entities, part)) {
        if (!partsByWhole.has(whole)) {
          partsByWhole.set(whole, new Set());
        }
        partsByWhole.get(whole).add(part);
      }
    }
  }
  const counts = {};
  for (const [whole, parts] of partsByWhole.entries()) {
    counts[whole] = parts.size;
  }
  return counts;
}

export function countInstances(entities, relations) {
  const counts = new Map();
  for (const rel of relations) {
    if (rel.type === 'instanceOf') {
      for (const classEntity of rel.range) {
        if (Object.hasOwn(entities, classEntity)) {
          counts.set(classEntity, (counts.get(classEntity) || 0) + 1);
        }
      }
    }
  }
  const out = {};
  for (const [k, v] of counts.entries()) {
    out[k] = v;
  }
  return out;
}

export function computePositions(entities, levels, counts) {
  const levelGroups = new Map();
  for (const [name, level] of Object.entries(levels)) {
    if (Object.hasOwn(entities, name)) {
      if (!levelGroups.has(level)) {
        levelGroups.set(level, []);
      }
      levelGroups.get(level).push(name);
    }
  }
  const positions = {};
  for (const level of [...levelGroups.keys()].sort((a, b) => a - b)) {
    const entitiesInLevel = levelGroups.get(level).slice().sort((a, b) => {
      const ca = counts[a] !== undefined ? counts[a] : 0;
      const cb = counts[b] !== undefined ? counts[b] : 0;
      if (ca !== cb) {
        return cb - ca;
      }
      return a < b ? -1 : a > b ? 1 : 0;
    });
    for (const [i, name] of entitiesInLevel.entries()) {
      positions[name] = [i * NODE_SPACING, level * LEVEL_SEPARATION];
    }
  }
  return positions;
}

export function computeEntityRelations(entities, relations, schemaRelations) {
  const rels = {};
  for (const name of Object.keys(entities)) {
    rels[name] = { out: [], in: [] };
  }
  const asserted = new Set();
  for (const rel of relations) {
    const relType = rel.type;
    for (const d of rel.domain) {
      for (const r of rel.range) {
        if (Object.hasOwn(entities, d) && Object.hasOwn(entities, r)) {
          asserted.add(relType + '\x00' + d + '\x00' + r);
          rels[d].out.push(`${relType} -> ${r}`);
          rels[r].in.push(`${d} -> ${relType}`);
        }
      }
    }
  }
  for (const rel of schemaRelations) {
    const relType = rel.type;
    const d = rel.domain;
    const r = rel.range;
    if (asserted.has(relType + '\x00' + d + '\x00' + r)) {
      continue;
    }
    rels[d].out.push(`${relType} -> ${r}`);
    rels[r].in.push(`${d} -> ${relType}`);
  }
  return rels;
}

export function computeAbbreviations(entities, totalCounts, displayNames, abbreviations) {
  const identity = {};
  for (const name of Object.keys(entities)) {
    identity[name] = name;
  }
  if (displayNames === null || displayNames === undefined || Object.keys(displayNames).length === 0) {
    displayNames = identity;
  }
  const abbrs = abbreviations === null || abbreviations === undefined ? {} : abbreviations;
  const maxNameLen = {};
  for (const name of Object.keys(entities)) {
    maxNameLen[name] = 15 - String(totalCounts[name] !== undefined ? totalCounts[name] : 0).length - 2;
  }
  const candidates = {};
  for (const name of Object.keys(entities)) {
    const base = abbrs[name] !== undefined ? abbrs[name] : displayNames[name].slice(0, 12);
    candidates[name] = base.slice(0, maxNameLen[name]);
  }
  const used = {};
  for (const name of Object.keys(candidates).sort()) {
    let candidate = candidates[name];
    if (Object.hasOwn(used, candidate)) {
      let suffix = 2;
      for (;;) {
        const tail = String(suffix);
        const trimmed = candidate.slice(0, Math.max(0, maxNameLen[name] - tail.length)) + tail;
        if (!Object.hasOwn(used, trimmed)) {
          candidate = trimmed;
          break;
        }
        suffix += 1;
      }
    }
    used[candidate] = name;
  }
  const out = {};
  for (const [cand, name] of Object.entries(used)) {
    out[name] = cand;
  }
  return out;
}

function unorderedPairKey(a, b) {
  return a <= b ? a + '\x00' + b : b + '\x00' + a;
}

export function buildGraphData(entities, relations, subclassCounts, partCounts, instanceCounts, positions, possibleRelations, schemaRelations, render) {
  const ownNamespace = render.own_namespace;
  const dependencyNodeExclusions = render.dependency_node_exclusions;
  const inverseRelations = render.inverse_relations || {};
  const translations = render.translations || {};
  const relationTranslations = render.relation_translations || {};
  const relationStyles = render.relation_styles;
  const reversedEdgeTypes = render.reversed_edge_types;
  const relationPriorities = render.relation_priorities;
  const relationPriorityMax = render.relation_priority_max;
  const namespaceColors = render.namespace_colors;
  const enAbbrevMap = render.abbreviations;
  const ruAbbrevMap = render.ru_abbreviations;

  function isOwn(name) {
    if (render.own_names !== undefined && render.own_names !== null) {
      return render.own_names.has(name);
    }
    return entities[name].namespace === ownNamespace;
  }

  function suppressDependencyLink(relType, d, r) {
    if (!dependencyNodeExclusions.has(relType)) {
      return false;
    }
    return !(isOwn(d) || isOwn(r));
  }

  const entityRelations = computeEntityRelations(entities, relations, schemaRelations);
  const totalCounts = {};
  for (const name of Object.keys(entities)) {
    totalCounts[name] = (subclassCounts[name] !== undefined ? subclassCounts[name] : 0)
      + (partCounts[name] !== undefined ? partCounts[name] : 0)
      + (instanceCounts[name] !== undefined ? instanceCounts[name] : 0);
  }
  const identityNames = {};
  for (const name of Object.keys(entities)) {
    identityNames[name] = name;
  }
  const enAbbr = computeAbbreviations(entities, totalCounts, identityNames, enAbbrevMap);
  const ruNames = {};
  for (const name of Object.keys(entities)) {
    ruNames[name] = ((translations[name] || {}).name) || name;
  }
  const ruAbbrBases = {};
  for (const name of Object.keys(entities)) {
    if (Object.hasOwn(translations, name)) {
      ruAbbrBases[name] = ruAbbrevMap[name] !== undefined ? ruAbbrevMap[name] : ruNames[name].slice(0, 12);
    } else {
      ruAbbrBases[name] = enAbbrevMap[name] !== undefined ? enAbbrevMap[name] : name.slice(0, 12);
    }
  }
  const ruAbbr = computeAbbreviations(entities, totalCounts, ruNames, ruAbbrBases);
  const nodes = [];
  for (const [name, ent] of Object.entries(entities)) {
    const color = namespaceColors[ent.namespace] !== undefined ? namespaceColors[ent.namespace] : DEFAULT_NAMESPACE_COLOR;
    const sc = subclassCounts[name] !== undefined ? subclassCounts[name] : 0;
    const pc = partCounts[name] !== undefined ? partCounts[name] : 0;
    const ic = instanceCounts[name] !== undefined ? instanceCounts[name] : 0;
    const total = sc + pc + ic;
    const countStr = `(${total})`;
    const translation = translations[name] || {};
    const ruDefinition = translation.definition || ent.definition;
    const ruDescription = translation.description || ent.description;
    const [x, y] = positions[name];
    nodes.push({
      id: name,
      label: `${enAbbr[name]}${countStr}`,
      labels: {
        en: `${enAbbr[name]}${countStr}`,
        ru: `${ruAbbr[name]}${countStr}`,
      },
      x: x,
      y: y,
      fixed: { x: true, y: true },
      color: { background: color, border: color, highlight: { background: color, border: '#000' } },
      shape: 'box',
      font: { color: '#FFFFFF', size: 14 },
      margin: 10,
      schema: ent.schema,
      namespace: ent.namespace,
      names: { en: name, ru: ruNames[name] },
      definitions: { en: ent.definition, ru: ruDefinition },
      descriptions: { en: ent.description, ru: ruDescription },
      essentialAttributes: ent.essentialAttributes,
      accidentalAttributes: ent.accidentalAttributes,
      meta: ent.meta,
      essentialFeatures: ent.essentialFeatures,
      relationsOut: entityRelations[name].out,
      relationsIn: entityRelations[name].in,
      subclassCount: sc,
      partCount: pc,
      instanceCount: ic,
    });
  }

  const relationPairs = new Map();
  for (const rel of relations) {
    for (const d of rel.domain) {
      for (const r of rel.range) {
        if (Object.hasOwn(entities, d) && Object.hasOwn(entities, r) && !suppressDependencyLink(rel.type, d, r)) {
          const key = unorderedPairKey(d, r) + '\x00' + rel.type;
          relationPairs.set(key, true);
        }
      }
    }
  }
  for (const rel of possibleRelations) {
    const d = rel.domain;
    const r = rel.range;
    if (Object.hasOwn(entities, d) && Object.hasOwn(entities, r) && !suppressDependencyLink(rel.type, d, r)) {
      const key = unorderedPairKey(d, r) + '\x00' + rel.type;
      relationPairs.set(key, true);
    }
  }

  function displayType(relType, d, r) {
    const direct = inverseRelations[relType];
    if (direct && relationPairs.has(unorderedPairKey(d, r) + '\x00' + direct)) {
      return direct;
    }
    return relType;
  }

  function displayLabel(relType, lang = 'en') {
    if (lang === 'ru') {
      return relationTranslations[relType] !== undefined ? relationTranslations[relType] : displayLabel(relType);
    }
    const style = relationStyles[relType] !== undefined ? relationStyles[relType] : { label: relType };
    return style.label;
  }

  const candidates = [];
  for (const rel of relations) {
    const relType = rel.type;
    const style = relationStyles[relType] !== undefined ? relationStyles[relType] : { color: '#999999', dashes: false, label: relType };
    const priority = relationPriorities[relType] !== undefined ? relationPriorities[relType] : relationPriorityMax;
    for (const d of rel.domain) {
      for (const r of rel.range) {
        if (Object.hasOwn(entities, d) && Object.hasOwn(entities, r)) {
          if (suppressDependencyLink(relType, d, r)) {
            continue;
          }
          const display = displayType(relType, d, r);
          const label = displayLabel(display);
          const frm = reversedEdgeTypes.includes(relType) ? r : d;
          const to = reversedEdgeTypes.includes(relType) ? d : r;
          const edge = {
            from: frm,
            to: to,
            label: label,
            labels: { en: label, ru: displayLabel(display, 'ru') },
            relType: relType,
            domain: d,
            range: r,
            color: { color: style.color },
            dashes: style.dashes,
            arrows: 'to',
            font: { size: 10, align: 'middle', color: style.color },
            possible: false,
          };
          if (rel.is_correct === undefined ? true : !rel.is_correct) {
            edge.color = { color: INCORRECT_COLOR };
            edge.dashes = INCORRECT_DASHES;
            edge.font.color = INCORRECT_COLOR;
            edge.incorrect = true;
          }
          candidates.push([edge, priority, display]);
        }
      }
    }
  }

  const bestByPair = new Map();
  for (const [edge, priority, display] of candidates) {
    const key = edge.from + '\x00' + edge.to;
    const current = bestByPair.get(key);
    if (current === undefined || priority < current[1]) {
      bestByPair.set(key, [edge, priority, display]);
    }
  }

  const edges = [];
  let edgeId = 0;
  const actualKeys = new Set();
  const presentTypes = new Set();
  for (const [edge, , display] of bestByPair.values()) {
    edge.id = edgeId;
    edgeId += 1;
    actualKeys.add(edge.from + '\x00' + edge.to + '\x00' + edge.relType);
    presentTypes.add(display);
    edges.push(edge);
  }

  for (const rel of possibleRelations) {
    const relType = rel.type;
    const d = rel.domain;
    const r = rel.range;
    if (!Object.hasOwn(entities, d) || !Object.hasOwn(entities, r)) {
      continue;
    }
    if (suppressDependencyLink(relType, d, r)) {
      continue;
    }
    const display = displayType(relType, d, r);
    const label = displayLabel(display);
    const frm = reversedEdgeTypes.includes(relType) ? r : d;
    const to = reversedEdgeTypes.includes(relType) ? d : r;
    if (actualKeys.has(frm + '\x00' + to + '\x00' + relType)) {
      continue;
    }
    const edge = {
      id: edgeId,
      from: frm,
      to: to,
      label: label,
      labels: { en: label, ru: displayLabel(display, 'ru') },
      domain: d,
      range: r,
      color: { color: POSSIBLE_COLOR },
      dashes: POSSIBLE_DASHES,
      arrows: 'to',
      font: { size: 10, align: 'middle', color: POSSIBLE_COLOR },
      possible: true,
      hidden: true,
    };
    edges.push(edge);
    edgeId += 1;
  }

  return { nodes: nodes, edges: edges, relation_types: [...presentTypes].sort() };
}

function pyJsonCompact(value) {
  if (value === null || value === undefined) {
    return 'null';
  }
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }
  if (typeof value === 'number') {
    return String(value);
  }
  if (typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return '[' + value.map(pyJsonCompact).join(', ') + ']';
  }
  return '{' + Object.entries(value).map(([k, v]) => JSON.stringify(k) + ': ' + pyJsonCompact(v)).join(', ') + '}';
}

/**
 * The per-wiki markup pieces of the sidebar: the namespace legend, the
 * relation-type legend, the relation filter checkboxes and the possible
 * relation checkboxes. `generateHtml` composes them into the standalone
 * page; the browser demo composes the same pieces live.
 */
export function buildPagePieces(graphData, namespaceColors, relationStyles) {
  let legendItems = '';
  for (const [namespace, color] of Object.entries(namespaceColors)) {
    legendItems += `<div><span style="background:${color};padding:2px 8px;margin-right:5px;">&nbsp;</span>${namespace}</div>\n`;
  }

  let relLegend = '';
  for (const relType of graphData.relation_types) {
    const style = relationStyles[relType] !== undefined ? relationStyles[relType] : { color: '#999999', dashes: false };
    const dashes = style.dashes ? 'dashed' : 'solid';
    relLegend += `<div><span style="border-top:2px ${dashes} ${style.color};width:20px;display:inline-block;margin-right:5px;"></span><span data-reltype-label="${relType}">${relType}</span></div>\n`;
  }
  relLegend += `<div><span style="border-top:2px dotted ${POSSIBLE_COLOR};width:20px;display:inline-block;margin-right:5px;"></span><span data-i18n="possibleSchema">possible (schema)</span></div>\n`;
  if (graphData.edges.some((e) => e.incorrect)) {
    relLegend += `<div><span style="border-top:2px dashed ${INCORRECT_COLOR};width:20px;display:inline-block;margin-right:5px;"></span><span data-i18n="markedIncorrect">marked incorrect (is_correct: false)</span></div>\n`;
  }

  const labelStyles = {};
  for (const s of Object.values(relationStyles)) {
    labelStyles[s.label] = s;
  }
  const relTypes = [...new Set(graphData.edges.filter((e) => !e.possible).map((e) => e.label))].sort();
  let checkboxes = '';
  for (const rt of relTypes) {
    const style = labelStyles[rt] !== undefined ? labelStyles[rt] : { color: '#999' };
    checkboxes += `<label style="margin-right:10px;"><input type="checkbox" checked data-rel="${rt}"> <span style="color:${style.color}" data-rel-label="${rt}">${rt}</span></label>\n`;
  }

  const possibleRelTypes = [...new Set(graphData.edges.filter((e) => e.possible).map((e) => e.label))].sort();
  let possibleCheckboxes = '';
  for (const rt of possibleRelTypes) {
    possibleCheckboxes += `<label style="margin-right:10px;"><input type="checkbox" checked data-possible-rel="${rt}"> <span style="color:${POSSIBLE_COLOR}" data-rel-label="${rt}">${rt}</span></label>\n`;
  }

  return { legendItems, relLegend, checkboxes, possibleCheckboxes };
}

export function generateHtml(graphData, uiText, namespaceColors, relationStyles, relationTranslations = null, pageOptions = null) {
  const options = pageOptions || {};
  const relTranslations = relationTranslations || {};
  const title = uiText.en.title;
  const nodesJson = JSON.stringify(graphData.nodes, null, 2);
  const edgesJson = JSON.stringify(graphData.edges, null, 2);

  const relLabelTranslations = {};
  const possibleRelLabelTranslations = {};
  for (const e of graphData.edges) {
    const target = e.possible ? possibleRelLabelTranslations : relLabelTranslations;
    target[e.label] = e.labels.ru;
  }
  const relTypeLabels = {};
  for (const rt of graphData.relation_types) {
    relTypeLabels[rt] = { en: rt, ru: relTranslations[rt] !== undefined ? relTranslations[rt] : rt };
  }

  const { legendItems, relLegend, checkboxes, possibleCheckboxes } = buildPagePieces(graphData, namespaceColors, relationStyles);

  const headScripts = [
    `<script src="${VIS_NETWORK_SRC}" integrity="${VIS_NETWORK_INTEGRITY}" crossorigin="anonymous"></script>`,
  ];
  if (options.polyfill !== false) {
    headScripts.push(`<script src="${POLYFILL_SRC}" integrity="${POLYFILL_INTEGRITY}" crossorigin="anonymous"></script>`);
  }

  const corpusJson = options.corpus !== undefined && options.corpus !== null
    ? JSON.stringify(options.corpus, null, 2)
    : null;

  const corpusCoreModule = options.corpusCoreModuleSource !== undefined && options.corpusCoreModuleSource !== null
    ? options.corpusCoreModuleSource.replace(/^export\s+/gm, '')
    : null;
  const pageModule = options.pageModuleSource !== undefined && options.pageModuleSource !== null
    ? options.pageModuleSource.replace(/^export\s+/gm, '')
    : null;

  const parts = [];
  parts.push(pageMarkup({ title, headScripts, legendItems, relLegend, checkboxes, possibleCheckboxes }));
  parts.push('\n    <script>\n');
  parts.push(`        const UI_TEXT = ${pyJsonCompact(uiText)};\n`);
  parts.push(`        const REL_LABEL_TRANSLATIONS = ${pyJsonCompact(relLabelTranslations)};\n`);
  parts.push(`        const POSSIBLE_REL_LABEL_TRANSLATIONS = ${pyJsonCompact(possibleRelLabelTranslations)};\n`);
  parts.push(`        const REL_TYPE_LABELS = ${pyJsonCompact(relTypeLabels)};\n`);
  parts.push(`        const NODE_COUNT = ${graphData.nodes.length};\n`);
  parts.push(`        const EDGE_COUNT = ${graphData.edges.length};\n`);
  parts.push(`        const allNodes = ${nodesJson};\n`);
  parts.push(`        const allEdges = ${edgesJson};\n`);
  if (corpusJson !== null) {
    parts.push(`        const CORPUS = ${corpusJson};\n`);
  }
  if (corpusCoreModule !== null) {
    parts.push(`${corpusCoreModule}`);
  }
  if (pageModule !== null) {
    parts.push(`${pageModule}`);
  }
  if (pageModule !== null) {
    parts.push(`        const pageApi = initOverviewPage({
            uiText: UI_TEXT,
            relLabelTranslations: REL_LABEL_TRANSLATIONS,
            possibleRelLabelTranslations: POSSIBLE_REL_LABEL_TRANSLATIONS,
            relTypeLabels: REL_TYPE_LABELS,
            nodeCount: NODE_COUNT,
            edgeCount: EDGE_COUNT,
            nodes: allNodes,
            edges: allEdges,
        });
`);
  }
  if (pageModule !== null && corpusJson !== null) {
    parts.push(`        const __webmcpHost = (typeof document !== 'undefined' && document.modelContext) || (typeof navigator !== 'undefined' && navigator.modelContext) || null;
        if (__webmcpHost) {
            registerOverviewWebMcp(__webmcpHost, CORPUS, pageApi, {
                core: {
                    buildExpanded, getClasses, isClassResult, outgoingRelations,
                    entityDiff, relationDiff, scopedSubclassMap,
                },
            }).catch(function(e) { console.error(e); });
        }
`);
  }
  parts.push('    </script>\n</body>\n</html>');
  return parts.join('');
}

function pyDictRepr(map) {
  const keys = Object.keys(map).sort((a, b) => Number(a) - Number(b));
  return '{' + keys.map((k) => `${k}: ${map[k]}`).join(', ') + '}';
}

function joinList(items) {
  return items.join(', ');
}

/**
 * The pure overview-graph pipeline of one wiki config: parsing, mode
 * selection, level computation, counts, rendering settings and the final
 * graph data, with the progress lines reported through `log` (the
 * generator passes `console.log`; a browser build can pass a silent
 * logger). Returns everything `generateHtml` composes the page from.
 *
 * In derived mode (`own_namespace`) the own set is normally the
 * own-namespace members of the merged base+own entity map. A wiki whose
 * namespace is shared with its base cannot tell its own items from the
 * base dependencies that way; `config.own_wiki_seed: true` seeds the own
 * set with the own wiki's entity items instead. The own set drives the
 * selection seed, the instance filter, the implicit `subclassOf entity`
 * links and the own/dependency edge suppression alike.
 */
export function buildOverviewGraphData(config, source, log = console.log) {
  const wikiDir = config.wiki_dir;
  const ownNamespace = config.own_namespace !== undefined ? config.own_namespace : null;
  const ownWikiSeed = config.own_wiki_seed === true;
  const baseWikiDir = config.base_wiki_dir !== undefined && config.base_wiki_dir !== null ? config.base_wiki_dir : null;
  const namespaceColors = config.namespace_colors || {};

  const relationStyles = { ...RELATION_STYLES };
  Object.assign(relationStyles, config.relation_styles_extra || {});
  const inverseOverrides = { ...INVERSE_RELATION_OVERRIDES };
  Object.assign(inverseOverrides, config.inverse_relation_overrides_extra || {});
  const uiText = {};
  for (const [lang, strings] of Object.entries(UI_TEXT)) {
    uiText[lang] = { ...strings };
  }
  for (const [lang, overrides] of Object.entries(config.ui_text_overrides || {})) {
    if (!uiText[lang]) {
      uiText[lang] = {};
    }
    Object.assign(uiText[lang], overrides);
  }
  const translationSources = (config.translation_sources || []).map((s) => ({
    entities_dir: s.entities_dir,
    schemas_dir: s.schemas_dir,
  }));
  let levelDependencyTypes = config.level_dependency_types;
  if (!levelDependencyTypes || levelDependencyTypes.length === 0) {
    levelDependencyTypes = ownNamespace ? DEPENDENCY_TYPES : ['subclassOf'];
  }

  log('Parsing entities...');
  const ownEntities = parseEntities(source, `${wikiDir}/entities`);
  let allEntities;
  if (baseWikiDir === null) {
    allEntities = { ...ownEntities };
    log(`  Found ${Object.keys(allEntities).length} entities`);
  } else {
    const baseEntities = parseEntities(source, `${baseWikiDir}/entities`);
    allEntities = { ...baseEntities };
    Object.assign(allEntities, ownEntities);
    log(`  Own: ${Object.keys(ownEntities).length}, base: ${Object.keys(baseEntities).length}`);
  }

  log('Parsing relations...');
  let relations = baseWikiDir !== null ? parseRelations(source, `${baseWikiDir}/relations`) : [];
  relations = relations.concat(parseRelations(source, `${wikiDir}/relations`));
  log(`  Found ${relations.length} relations`);

  const schemasDirs = [];
  if (baseWikiDir !== null) {
    schemasDirs.push(`${baseWikiDir}/schemas`);
  }
  schemasDirs.push(`${wikiDir}/schemas`);
  const schemas = loadAllSchemas(source, schemasDirs);

  log('Deriving relation families and inverse pairs from schemas...');
  const partOfFamily = schemaFamily('partOf_schema', schemas);
  const hasPartFamily = schemaFamily('hasPart_schema', schemas);
  const inverseRelations = computeInverseRelations(schemas, inverseOverrides);
  const relationPriorities = computeRelationPriorities(schemas);
  log(`  PartOf family: ${joinList([...partOfFamily].sort())}`);
  log(`  Inverse pairs: ${joinList(Object.entries(inverseRelations).sort().map(([b, d]) => `${b} -> ${d}`))}`);

  let entities = allEntities;
  let ownNames = null;
  let seed = new Set();
  if (ownNamespace) {
    if (ownWikiSeed) {
      log('Selecting the own wiki entities and their dependency closure to `entity`...');
      ownNames = new Set(Object.keys(ownEntities));
    } else {
      log(`Selecting the ${ownNamespace} namespace and its dependency closure to \`entity\`...`);
      ownNames = new Set(Object.entries(allEntities).filter(([, e]) => e.namespace === ownNamespace).map(([n]) => n));
    }
    seed = ownNames;
    const keep = dependencyClosure(seed, relations, allEntities);
    entities = {};
    for (const [n, e] of Object.entries(allEntities)) {
      if (keep.has(n)) {
        entities[n] = e;
      }
    }
    log(`  Kept ${Object.keys(entities).length} entities`);
  }

  log('Filtering out instances...');
  const instances = identifyInstances(relations);
  if (ownNamespace) {
    log(`  Excluding non-own instances: ${joinList([...instances].sort()) || '(none)'}`);
    entities = Object.fromEntries(Object.entries(entities).filter(
      ([k]) => !instances.has(k) || ownNames.has(k)
    ));
    log(`  Remaining entities: ${Object.keys(entities).length}`);
  } else {
    log(`  Excluding ${instances.size} instances: ${joinList([...instances].sort())}`);
    entities = Object.fromEntries(Object.entries(entities).filter(([k]) => !instances.has(k)));
    log(`  Remaining classes: ${Object.keys(entities).length}`);
  }

  if (ownNamespace) {
    log('Restoring own-connected partOf endpoints (incl. subrelations and base entities)...');
    const partOfEndpoints = connectedPartOfEndpoints(relations, seed, partOfFamily);
    const restored = [...partOfEndpoints].filter((n) => Object.hasOwn(allEntities, n) && !Object.hasOwn(entities, n)).sort();
    for (const name of restored) {
      entities[name] = allEntities[name];
    }
    log(`  Restored ${restored.length} endpoints`);
    const missing = [...partOfEndpoints].filter((n) => !Object.hasOwn(allEntities, n)).sort();
    if (missing.length > 0) {
      log(`  WARNING: partOf endpoints without an entity file: ${joinList(missing)}`);
    }

    log('Restoring classes of rendered instances...');
    const restoredClasses = restoreInstanceClasses(entities, relations, allEntities);
    log(`  Restored ${restoredClasses.length} instance classes`);

    log('Ensuring every own entity links to `entity`...');
    let dangling;
    [relations, dangling] = ensureOwnPathsToEntity(entities, relations, ownNames);
    if (dangling.length > 0) {
      log(`  Added implicit \`subclassOf entity\` for: ${joinList(dangling.slice().sort())}`);
    } else {
      log('  All own entities already reach `entity`');
    }

    const renderedOwn = [...ownNames].filter((n) => Object.hasOwn(entities, n)).sort();
    const ownMissing = Object.keys(ownEntities).filter((n) => !Object.hasOwn(entities, n)).sort();
    log(`  Own entities rendered: ${renderedOwn.length}/${Object.keys(ownEntities).length}`);
    if (ownMissing.length > 0) {
      log(`  WARNING: own entities not rendered: ${joinList(ownMissing)}`);
    }
  }

  log('Computing hierarchical levels...');
  const levelHasPartFamily = ownNamespace ? new Set() : hasPartFamily;
  const levels = computeLevels(entities, relations, partOfFamily, levelHasPartFamily, levelDependencyTypes);
  const lifted = ensureInstancesBelowClasses(entities, relations, levels, partOfFamily, levelHasPartFamily, levelDependencyTypes);
  if (lifted.length > 0) {
    log(`  Lifted instances above their classes: ${joinList(lifted)}`);
  } else {
    log('  All instances are below their classes');
  }
  const liftedParts = ensurePartsBelowWholes(entities, relations, levels, partOfFamily, levelHasPartFamily, levelDependencyTypes);
  if (liftedParts.length > 0) {
    log(`  Lifted parts above their wholes: ${joinList(liftedParts)}`);
  } else {
    log('  All parts are below their wholes');
  }
  const levelDist = {};
  for (const l of Object.values(levels)) {
    levelDist[l] = (levelDist[l] || 0) + 1;
  }
  log(`  Level distribution: ${pyDictRepr(levelDist)}`);

  log('Counting relations...');
  const subclassCounts = countTransitiveSubclasses(entities, relations);
  const partCounts = countParts(entities, relations, partOfFamily, hasPartFamily);
  const instanceCounts = countInstances(entities, relations);

  const totalCounts = {};
  for (const name of Object.keys(entities)) {
    totalCounts[name] = (subclassCounts[name] !== undefined ? subclassCounts[name] : 0)
      + (partCounts[name] !== undefined ? partCounts[name] : 0)
      + (instanceCounts[name] !== undefined ? instanceCounts[name] : 0);
  }

  log('  Top 10 by total count:');
  const top = Object.entries(totalCounts).sort((a, b) => b[1] - a[1]).slice(0, 10);
  for (const [name, count] of top) {
    const sc = subclassCounts[name] !== undefined ? subclassCounts[name] : 0;
    const pc = partCounts[name] !== undefined ? partCounts[name] : 0;
    const ic = instanceCounts[name] !== undefined ? instanceCounts[name] : 0;
    log(`    ${String(count).padStart(3, ' ')}  ${name} (sub:${sc} part:${pc} inst:${ic})`);
  }

  log('Computing positions...');
  const positions = computePositions(entities, levels, totalCounts);

  log('Parsing relation schemas...');
  const schemaRelations = parseRelationSchemas(entities, schemas, true);
  const possibleRelations = schemaRelations.filter((p) => p.domain !== p.range);
  log(`  Found ${possibleRelations.length} possible relations from schemas`);
  log(`  Schema-specified pairs for entity lists: ${schemaRelations.length} (incl. ${schemaRelations.length - possibleRelations.length} self-pairs)`);

  let dependencyNodeExclusions;
  if (ownNamespace) {
    log('Computing dependency-node link exclusions...');
    dependencyNodeExclusions = new Set([...hasPartFamily, 'disjointWith']);
    log(`  Excluded between dependency-only nodes: ${joinList([...dependencyNodeExclusions].sort())}`);
  } else {
    dependencyNodeExclusions = new Set();
  }

  log('Loading Russian translations...');
  const translations = loadTranslations(source, translationSources);
  const relationTranslations = loadRelationTranslations(source, translationSources);
  const translated = Object.keys(entities).filter((n) => Object.hasOwn(translations, n)).sort();
  log(`  Translated entities: ${translated.length}/${Object.keys(entities).length}`);
  log(`  Translated relation types: ${joinList(Object.keys(relationTranslations).sort()) || '(none)'}`);

  const render = {
    own_namespace: ownNamespace,
    own_names: ownNames,
    dependency_node_exclusions: dependencyNodeExclusions,
    inverse_relations: inverseRelations,
    translations: translations,
    relation_translations: relationTranslations,
    relation_styles: relationStyles,
    relation_priorities: relationPriorities,
    relation_priority_max: RELATION_PRIORITY.length,
    abbreviations: config.abbreviations || {},
    ru_abbreviations: config.ru_abbreviations || {},
    reversed_edge_types: REVERSED_EDGE_TYPES,
    namespace_colors: namespaceColors,
  };

  log('Building graph data...');
  const graphData = buildGraphData(
    entities, relations, subclassCounts, partCounts, instanceCounts,
    positions, possibleRelations, schemaRelations, render
  );

  return {
    graphData,
    uiText,
    namespaceColors,
    relationStyles,
    relationTranslations,
  };
}

/**
 * The embedded corpus of an overview page: the entity items of the primary
 * wiki plus its config-linked wikis, their relation items indexed by name
 * and each wiki's schema registry, loaded through the corpus facade
 * (lib/wiki-corpus.mjs) at generation time.
 */
export function buildPageCorpus(source, root, primaryName) {
  const wikis = loadWikis(source, root);
  if (!Object.hasOwn(wikis, primaryName)) {
    throw new CorpusError(`unknown wiki '${primaryName}'`);
  }
  const primary = wikis[primaryName];
  const linked = configLinkedWikis(primary, wikis);
  const names = [primaryName, ...linked];
  const out = { wikis: {} };
  for (const name of names) {
    const w = wikis[name];
    out.wikis[name] = {
      name: name,
      dir: w.dir,
      config: w.config,
      entities: w.entities,
      relations: relationIndex(source, wikis, name, new Map()),
      registry: schemaRegistry(source, root, w),
    };
  }
  return out;
}

/**
 * Render the overview graph of one wiki from `config` and write its HTML.
 * Runs the whole engine pipeline (`buildOverviewGraphData`) and composes
 * the standalone HTML page via `generateHtml`. When `config.corpus` is
 * given (with the module source texts), the page gains the embedded
 * corpus, the inlined corpus-core and page modules and the guarded
 * WebMCP registration; without it the page keeps the inlined page module
 * (the interactive runtime) only. `config.polyfill` false omits the
 * WebMCP polyfill script.
 */
export function generateOverviewGraph(config, source) {
  const wikiDir = config.wiki_dir;
  const outputHtml = config.output_html !== undefined && config.output_html !== null
    ? config.output_html
    : `${wikiDir}/generated/overview-viz/index.html`;
  const built = buildOverviewGraphData(config, source, console.log);
  console.log('Generating HTML...');
  const htmlText = generateHtml(
    built.graphData,
    built.uiText,
    built.namespaceColors,
    built.relationStyles,
    built.relationTranslations,
    {
      corpus: config.corpus !== undefined ? config.corpus : null,
      corpusCoreModuleSource: config.corpusCoreModuleSource !== undefined ? config.corpusCoreModuleSource : null,
      pageModuleSource: config.pageModuleSource !== undefined ? config.pageModuleSource : null,
      polyfill: config.polyfill,
    }
  );
  const parent = outputHtml.slice(0, outputHtml.lastIndexOf('/'));
  source.mkdir(parent);
  source.writeFile(outputHtml, htmlText);
  console.log(`Done! Open: ${outputHtml}`);
}
