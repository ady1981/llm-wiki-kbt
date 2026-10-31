export class CorpusError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = 'CorpusError';
  }
}

export const BASE = 'meta_ontology';

export const DEFAULT_SUPERCLASS = 'entity';

export const TRANSLATION_SUFFIX = '_translation';

export const IDENTIFICATION_FLAG = 'isIdentifiedByEssentialAttributes';

export const INHERITABLE_KEYS = [
  'kind',
  'domain',
  'range',
  'domainGuard',
  'rangeGuard',
  'isTransitive',
  'isSymmetric',
  'isFunctional',
  'isInverseFunctional',
  'isDisjointUnionExhaustive',
  'aggregationType',
  'oppositeRelation',
];

export const ITEM_SCHEMA_CONTAINER = { entity: 'JSONSchema', relation: 'relationJSONSchema' };

export function isTranslation(wikiName) {
  return wikiName.endsWith(TRANSLATION_SUFFIX);
}

export function addSubclassEdges(item, edges) {
  const domain = item.domain;
  const superclasses = item.range !== undefined && item.range !== null ? item.range : item.superclass;
  if (!Array.isArray(domain) || !Array.isArray(superclasses)) {
    return;
  }
  for (const child of domain) {
    const set = edges[String(child)] || (edges[String(child)] = new Set());
    for (const p of superclasses) {
      set.add(String(p));
    }
  }
}

export function addInstanceEdges(item, edges, instances, instanceEdges) {
  const domain = item.domain;
  if (!Array.isArray(domain)) {
    return;
  }
  const ranges = item.range;
  for (const child of domain) {
    instances.add(String(child));
    if (Array.isArray(ranges)) {
      const set = edges[String(child)] || (edges[String(child)] = new Set());
      const iset = instanceEdges[String(child)] || (instanceEdges[String(child)] = new Set());
      for (const r of ranges) {
        set.add(String(r));
        iset.add(String(r));
      }
    }
  }
}

export function relationTypeOfSchema(schema) {
  if (typeof schema === 'string' && schema.endsWith('_schema')) {
    return schema.slice(0, -'_schema'.length);
  }
  return schema;
}

/**
 * The merged parent edges, `instanceOf` edges and instances of one scope,
 * built from the scope wikis' already-loaded `subclassOf` and `instanceOf`
 * relation items plus the optional `--file` items. A file item takes
 * precedence over a same-named wiki entity in data lookups.
 */
export function scopedEdgesFromItems(subclassItems, instanceItems, fileItems) {
  const edges = {};
  const instanceEdges = {};
  const instances = new Set();
  for (const item of subclassItems) {
    addSubclassEdges(item, edges);
  }
  for (const item of instanceItems) {
    addInstanceEdges(item, edges, instances, instanceEdges);
  }
  if (fileItems) {
    for (const item of Object.values(fileItems.relations)) {
      const rtype = relationTypeOfSchema(item.schema);
      if (rtype === 'subclassOf') {
        addSubclassEdges(item, edges);
      } else if (rtype === 'instanceOf') {
        addInstanceEdges(item, edges, instances, instanceEdges);
      }
    }
  }
  return { edges, instanceEdges, instances };
}

function relationTypeOfFile(file) {
  const parts = file.split('/');
  return parts[parts.length - 2];
}

/**
 * The in-memory form of the scoped subclass map: the same merged edges as
 * the directory-reading facade form, built from a wiki's pre-indexed
 * relation items (`wikis[w].relations`, keyed by relation name, each record
 * holding `{data, file, wiki}` with the `relations/{type}/` directory in
 * the file path). The inlined page module and the embedded corpus use it.
 */
export function scopedSubclassMap(wikis, scope, fileItems) {
  const subclassItems = [];
  const instanceItems = [];
  for (const wname of scope) {
    const index = (wikis[wname] && wikis[wname].relations) || {};
    for (const record of Object.values(index)) {
      const type = relationTypeOfFile(record.file);
      if (type === 'subclassOf') {
        subclassItems.push(record.data);
      } else if (type === 'instanceOf') {
        instanceItems.push(record.data);
      }
    }
  }
  return scopedEdgesFromItems(subclassItems, instanceItems, fileItems);
}

export function entityInScope(name, scope, wikis, fileEntities) {
  if (fileEntities !== null && fileEntities !== undefined && Object.hasOwn(fileEntities, name)) {
    return fileEntities[name];
  }
  for (const wname of scope) {
    const ent = wikis[wname].entities[name];
    if (ent !== undefined) {
      return ent.data;
    }
  }
  return null;
}

/**
 * Add `src` values absent from `dst`; recurse into shared nested maps;
 * never overwrite (idempotence). The first assignment clones the value so
 * the accumulated map never shares nested maps with the parents.
 */
export function deepMergeMissing(dst, src) {
  for (const [key, value] of Object.entries(src)) {
    if (!Object.hasOwn(dst, key)) {
      dst[key] = structuredClone(value);
    } else if (isPlainMap(dst[key]) && isPlainMap(value)) {
      deepMergeMissing(dst[key], value);
    }
  }
}

export function isPlainMap(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Split two attribute maps into the left-only, right-only and common parts
 * at path level: a key present on one side only goes to that side; a
 * nested map present on both sides is split recursively; a key present on
 * both sides with equal values is common, and with differing values it
 * goes to both sides with the respective value. The deep union of
 * `leftOnly` with `common` is therefore `left`, and the deep union of
 * `rightOnly` with `common` is `right`.
 */
export function diffMaps(left, right) {
  const leftOnly = {};
  const rightOnly = {};
  const common = {};
  for (const [key, value] of Object.entries(left)) {
    if (!Object.hasOwn(right, key)) {
      leftOnly[key] = value;
    }
  }
  for (const [key, value] of Object.entries(right)) {
    if (!Object.hasOwn(left, key)) {
      rightOnly[key] = value;
    }
  }
  for (const [key, lvalue] of Object.entries(left)) {
    if (!Object.hasOwn(right, key)) {
      continue;
    }
    const rvalue = right[key];
    if (isPlainMap(lvalue) && isPlainMap(rvalue)) {
      const [subLeft, subRight, subCommon] = diffMaps(lvalue, rvalue);
      if (Object.keys(subLeft).length > 0) {
        leftOnly[key] = subLeft;
      }
      if (Object.keys(subRight).length > 0) {
        rightOnly[key] = subRight;
      }
      if (Object.keys(subCommon).length > 0) {
        common[key] = subCommon;
      }
    } else if (deepEqual(lvalue, rvalue)) {
      common[key] = lvalue;
    } else {
      leftOnly[key] = lvalue;
      rightOnly[key] = rvalue;
    }
  }
  return [leftOnly, rightOnly, common];
}

export function deepEqual(a, b) {
  if (a === b) {
    return true;
  }
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') {
    return false;
  }
  if (Array.isArray(a) !== Array.isArray(b)) {
    return false;
  }
  if (Array.isArray(a)) {
    if (a.length !== b.length) {
      return false;
    }
    for (let i = 0; i < a.length; i++) {
      if (!deepEqual(a[i], b[i])) {
        return false;
      }
    }
    return true;
  }
  const akeys = Object.keys(a);
  const bkeys = Object.keys(b);
  if (akeys.length !== bkeys.length) {
    return false;
  }
  for (const key of akeys) {
    if (!Object.hasOwn(b, key) || !deepEqual(a[key], b[key])) {
      return false;
    }
  }
  return true;
}

/**
 * Entity's own `attribute` map plus every missing value of its parents
 * (nearest first). The parents of a class are its `subclassOf`
 * superclasses; the parents of an instance are its `instanceOf` classes.
 * `lookup` maps a name to its entity item, or null when the name is not an
 * entity of the considered scope.
 */
export function expandedAttributeMap(name, edges, lookup, attribute) {
  let merged = {};
  const own = lookup(name);
  if (isPlainMap(own) && isPlainMap(own[attribute])) {
    merged = structuredClone(own[attribute]);
  }
  const seen = new Set([name]);
  const queue = Array.from(edges[name] || []).sort();
  let head = 0;
  while (head < queue.length) {
    const parent = queue[head];
    head += 1;
    if (seen.has(parent)) {
      continue;
    }
    seen.add(parent);
    const pdata = lookup(parent);
    if (isPlainMap(pdata) && isPlainMap(pdata[attribute])) {
      deepMergeMissing(merged, pdata[attribute]);
    }
    for (const grand of Array.from(edges[parent] || []).sort()) {
      queue.push(grand);
    }
  }
  return merged;
}

export function expandedEssentialAttributes(name, edges, lookup) {
  return expandedAttributeMap(name, edges, lookup, 'essentialAttributes');
}

export function expandedAccidentalAttributes(name, edges, lookup) {
  return expandedAttributeMap(name, edges, lookup, 'accidentalAttributes');
}

export function inheritedEssentialAttributes(name, edges, scope, wikis, fileEntities) {
  return expandedEssentialAttributes(name, edges, (nm) => entityInScope(nm, scope, wikis, fileEntities));
}

export function inheritedAccidentalAttributes(name, edges, scope, wikis, fileEntities) {
  return expandedAccidentalAttributes(name, edges, (nm) => entityInScope(nm, scope, wikis, fileEntities));
}

export function essentialAttributesOf(item) {
  const ea = item.essentialAttributes;
  return isPlainMap(ea) ? ea : {};
}

export function accidentalAttributesOf(item) {
  const aa = item.accidentalAttributes;
  return isPlainMap(aa) ? aa : {};
}

export function metaOf(item) {
  const meta = item.meta;
  return isPlainMap(meta) ? meta : {};
}

export function identificationComparisonValues(item) {
  const out = {};
  for (const [key, value] of Object.entries(essentialAttributesOf(item))) {
    if (key !== IDENTIFICATION_FLAG) {
      out[key] = value;
    }
  }
  return out;
}

export function identificationFlagInEffect(name, edges, lookup) {
  return expandedEssentialAttributes(name, edges, lookup)[IDENTIFICATION_FLAG];
}

export function wikiRootOf(pathStr) {
  const parts = pathStr.split('/');
  if (parts.length >= 2 && parts[0] === 'wikis') {
    return parts[1];
  }
  return null;
}

export function configLinkedWikis(primary, wikis) {
  const order = [];
  const seen = new Set([primary.name]);
  const queue = [primary.config];
  let head = 0;
  while (head < queue.length) {
    const config = queue[head];
    head += 1;
    if (!isPlainMap(config)) {
      continue;
    }
    for (const p of config.items_schema || []) {
      const wname = wikiRootOf(p);
      if (wname === null || seen.has(wname)) {
        continue;
      }
      seen.add(wname);
      if (!Object.hasOwn(wikis, wname) || isTranslation(wname)) {
        continue;
      }
      order.push(wname);
      queue.push(wikis[wname].config);
    }
  }
  return order;
}

export function schemaChain(registry, first) {
  const chain = [];
  const seen = new Set();
  let cur = first;
  while (cur && cur !== null && cur !== undefined && !seen.has(cur)) {
    seen.add(cur);
    const item = registry[cur];
    if (item === undefined) {
      console.warn(`warning: schema '${cur}' is not declared by the wiki's items_schema`);
      break;
    }
    chain.push(cur);
    cur = item.extends;
  }
  return chain;
}

export function inheritedValues(chain, registry, data) {
  const fills = {};
  for (const name of chain) {
    const item = isPlainMap(registry[name]) ? registry[name] : {};
    for (const key of INHERITABLE_KEYS) {
      if (Object.hasOwn(item, key) && !Object.hasOwn(data, key) && !Object.hasOwn(fills, key)) {
        fills[key] = item[key];
      }
    }
  }
  return fills;
}

export function resolvedKind(registry, chain) {
  for (const name of chain) {
    const item = registry[name];
    if (isPlainMap(item) && item.kind) {
      return item.kind;
    }
  }
  return null;
}

/**
 * Deep-merge two JSON Schema containers along an `extends` chain: nested
 * maps merge recursively, the `required` and `anyOf` lists are unioned (a
 * schema may only add obligations), any other value is taken from the
 * child. Conflicting scalar values are not rejected here; the child value
 * wins in the merged effective schema.
 */
export function mergeSchemaContainers(base, overlay) {
  if (!isPlainMap(base) || !isPlainMap(overlay)) {
    return structuredClone(overlay);
  }
  const out = structuredClone(base);
  for (const [key, value] of Object.entries(overlay)) {
    if (!Object.hasOwn(out, key)) {
      out[key] = structuredClone(value);
    } else if (isPlainMap(out[key]) && isPlainMap(value)) {
      out[key] = mergeSchemaContainers(out[key], value);
    } else if ((key === 'required' || key === 'anyOf') && Array.isArray(out[key]) && Array.isArray(value)) {
      const merged = [...out[key]];
      for (const entry of value) {
        if (!merged.some((x) => deepEqual(x, entry))) {
          merged.push(structuredClone(entry));
        }
      }
      out[key] = merged;
    } else {
      out[key] = structuredClone(value);
    }
  }
  return out;
}

export function effectiveItemSchema(registry, name) {
  const chain = [];
  const seen = new Set();
  let cur = name;
  while (cur && cur !== null && cur !== undefined && !seen.has(cur)) {
    seen.add(cur);
    const item = registry[cur];
    if (!isPlainMap(item)) {
      break;
    }
    chain.push(cur);
    cur = item.extends;
  }
  const kind = resolvedKind(registry, chain);
  const container = kind !== null ? ITEM_SCHEMA_CONTAINER[kind] : undefined;
  if (container === undefined) {
    return [null, kind, chain];
  }
  let merged = null;
  for (const schemaName of [...chain].reverse()) {
    const part = isPlainMap(registry[schemaName]) ? registry[schemaName][container] : undefined;
    if (isPlainMap(part)) {
      merged = mergeSchemaContainers(merged, part);
    }
  }
  return [merged, kind, chain];
}

export function choosePrimary(name, wikiArg, wikis) {
  if (wikiArg !== null && wikiArg !== undefined) {
    if (isTranslation(wikiArg)) {
      throw new CorpusError(`wiki '${wikiArg}' is out of scope: '*_translation' wikis are not supported`);
    }
    if (!Object.hasOwn(wikis, wikiArg)) {
      throw new CorpusError(`unknown wiki '${wikiArg}'`);
    }
    return wikiArg;
  }
  const base = wikis[BASE];
  if (base !== undefined && Object.hasOwn(base.entities, name)) {
    return BASE;
  }
  const holders = Object.keys(wikis).filter((w) => !isTranslation(w) && Object.hasOwn(wikis[w].entities, name));
  if (holders.length === 0) {
    throw new CorpusError(`entity '${name}' not found in any wiki`);
  }
  if (holders.length > 1) {
    throw new CorpusError(`entity '${name}' is ambiguous across wikis: ${holders.sort().join(', ')}; pass --wiki`);
  }
  return holders[0];
}

export function fileModePrimary(wikiArg, wikis) {
  if (wikiArg === null || wikiArg === undefined) {
    throw new CorpusError('--wiki is required together with --file: pass the underlying wiki of the file');
  }
  if (isTranslation(wikiArg)) {
    throw new CorpusError(`wiki '${wikiArg}' is out of scope: '*_translation' wikis are not supported`);
  }
  if (!Object.hasOwn(wikis, wikiArg)) {
    throw new CorpusError(`unknown wiki '${wikiArg}'`);
  }
  return wikis[wikiArg];
}

export function locateEntity(name, wikiArg, wikis) {
  const primaryName = choosePrimary(name, wikiArg, wikis);
  const primary = wikis[primaryName];
  const scope = [primaryName, ...configLinkedWikis(primary, wikis)];
  const found = [];
  for (const w of scope) {
    if (Object.hasOwn(wikis[w].entities, name)) {
      found.push([w, wikis[w].entities[name]]);
    }
  }
  if (found.length === 0) {
    const linked = scope.slice(1).join(', ') || 'none';
    throw new CorpusError(`entity '${name}' not found in wiki '${primaryName}' or its config-linked wikis (${linked})`);
  }
  if (found.length > 1) {
    const files = found.map(([, e]) => e.file).join(', ');
    throw new CorpusError(`duplicate entity '${name}' in scope wikis: ${files}`);
  }
  return [primary, found[0][1], found[0][0]];
}

export function entityScope(primary, wikis) {
  return [primary.name, ...configLinkedWikis(primary, wikis)];
}

export function isClassEntity(name, instances) {
  return !instances.has(name);
}

export function superclassClosure(name, edges) {
  const out = new Set();
  const queue = Array.from(edges[name] || []);
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head];
    head += 1;
    if (out.has(cur) || cur === name) {
      continue;
    }
    out.add(cur);
    for (const parent of edges[cur] || []) {
      queue.push(parent);
    }
  }
  return Array.from(out).sort();
}

export function buildExpandedRelation(ctx, primary, data) {
  const registry = ctx.registryOf(primary);
  const chain = schemaChain(registry, data.schema);
  const out = { ...data };
  out.schema = chain;
  Object.assign(out, inheritedValues(chain, registry, data));
  return out;
}

/**
 * The expanded form of an entity or relation item: the full schema stack
 * collected along the `extends` chain, every inheritable parameter the
 * item does not define filled in from it (nearest first, never
 * overwriting a defined value), and — for an entity — the expanded
 * `essentialAttributes` and `accidentalAttributes` along the parent
 * chains, the own-only `meta`, and the derived `instanceOfClass` and
 * `isClass` fields.
 */
export function buildExpanded(ctx, name, wikiArg, fileItems) {
  let primary;
  let data;
  if (fileItems) {
    primary = fileModePrimary(wikiArg, ctx.wikis);
    data = fileItems.items[name];
    if (data === undefined) {
      throw new CorpusError(`item '${name}' not found in file ${fileItems.path}`);
    }
  } else {
    const [locatedPrimary, ent] = locateEntity(name, wikiArg, ctx.wikis);
    primary = locatedPrimary;
    data = ent.data;
  }
  const registry = ctx.registryOf(primary);
  const chain = schemaChain(registry, data.schema);
  const out = { ...data };
  out.schema = chain;
  Object.assign(out, inheritedValues(chain, registry, data));
  if (data.kind !== 'relation') {
    const scope = entityScope(primary, ctx.wikis);
    const fileEntities = fileItems ? fileItems.entities : null;
    const { edges, instanceEdges, instances } = ctx.scopedMapOf(scope, fileItems);
    const essentials = inheritedEssentialAttributes(name, edges, scope, ctx.wikis, fileEntities);
    if (Object.keys(essentials).length > 0) {
      out.essentialAttributes = essentials;
    }
    const accidentals = inheritedAccidentalAttributes(name, edges, scope, ctx.wikis, fileEntities);
    if (Object.keys(accidentals).length > 0) {
      out.accidentalAttributes = accidentals;
    }
    const meta = metaOf(data);
    if (Object.keys(meta).length > 0) {
      out.meta = meta;
    }
    const classes = Array.from(instanceEdges[name] || []).sort();
    if (classes.length > 0 && !Object.hasOwn(out, 'instanceOfClass')) {
      out.instanceOfClass = classes.length === 1 ? classes[0] : classes;
    }
    if (!Object.hasOwn(out, 'isClass')) {
      out.isClass = isClassEntity(name, instances);
    }
  }
  return out;
}

export function chooseRelationWiki(name, wikiArg, wikis, relationIndexOf) {
  if (wikiArg !== null && wikiArg !== undefined) {
    if (isTranslation(wikiArg)) {
      throw new CorpusError(`wiki '${wikiArg}' is out of scope: '*_translation' wikis are not supported`);
    }
    if (!Object.hasOwn(wikis, wikiArg)) {
      throw new CorpusError(`unknown wiki '${wikiArg}'`);
    }
    return wikiArg;
  }
  const base = wikis[BASE];
  if (base !== undefined && Object.hasOwn(relationIndexOf(BASE), name)) {
    return BASE;
  }
  const holders = Object.keys(wikis).filter((w) => !isTranslation(w) && Object.hasOwn(relationIndexOf(w), name));
  if (holders.length === 0) {
    throw new CorpusError(`relation '${name}' not found in any wiki`);
  }
  if (holders.length > 1) {
    throw new CorpusError(`relation '${name}' is ambiguous across wikis: ${holders.sort().join(', ')}; pass --wiki`);
  }
  return holders[0];
}

export function locateRelation(name, wikiArg, wikis, relationIndexOf) {
  const primaryName = chooseRelationWiki(name, wikiArg, wikis, relationIndexOf);
  const primary = wikis[primaryName];
  const scope = [primaryName, ...configLinkedWikis(primary, wikis)];
  const found = [];
  for (const w of scope) {
    const idx = relationIndexOf(w);
    if (Object.hasOwn(idx, name)) {
      found.push([w, idx[name]]);
    }
  }
  if (found.length === 0) {
    const linked = scope.slice(1).join(', ') || 'none';
    throw new CorpusError(`relation '${name}' not found in wiki '${primaryName}' or its config-linked wikis (${linked})`);
  }
  if (found.length > 1) {
    const files = found.map(([, e]) => e.file).join(', ');
    throw new CorpusError(`duplicate relation '${name}' in scope wikis: ${files}`);
  }
  return [primary, found[0][1]];
}

export function entityDiffSide(ctx, name, wikiArg, fileItems) {
  if (name === null || name === undefined) {
    return [{}, {}, {}];
  }
  let primary;
  if (fileItems) {
    primary = fileModePrimary(wikiArg, ctx.wikis);
    if (!Object.hasOwn(fileItems.entities, name)) {
      if (Object.hasOwn(fileItems.items, name)) {
        throw new CorpusError(`item '${name}' in file ${fileItems.path} is a relation item, not an entity`);
      }
      locateEntity(name, wikiArg, ctx.wikis);
    }
  } else {
    [primary] = locateEntity(name, wikiArg, ctx.wikis);
  }
  const scope = entityScope(primary, ctx.wikis);
  const fileEntities = fileItems ? fileItems.entities : null;
  const { edges } = ctx.scopedMapOf(scope, fileItems);
  const essentials = inheritedEssentialAttributes(name, edges, scope, ctx.wikis, fileEntities);
  const accidentals = inheritedAccidentalAttributes(name, edges, scope, ctx.wikis, fileEntities);
  const meta = metaOf(entityInScope(name, scope, ctx.wikis, fileEntities) || {});
  return [essentials, accidentals, meta];
}

/**
 * The entity diff object of two entities: the sections
 * `essentialAttributes`, `accidentalAttributes` and `meta`, each with the
 * `left`, `right` and `common` sub-fields (all nine always present, an
 * empty one an empty map). Each side is resolved with the side's own
 * optional file; a null side name is the empty object.
 */
export function entityDiff(ctx, leftName, rightName, wikiArg, leftFileItems, rightFileItems) {
  const [leftEssentials, leftAccidentals, leftMeta] = entityDiffSide(ctx, leftName, wikiArg, leftFileItems);
  const [rightEssentials, rightAccidentals, rightMeta] = entityDiffSide(ctx, rightName, wikiArg, rightFileItems);
  const [essentialsLeft, essentialsRight, essentialsCommon] = diffMaps(leftEssentials, rightEssentials);
  const [accidentalsLeft, accidentalsRight, accidentalsCommon] = diffMaps(leftAccidentals, rightAccidentals);
  const [metaLeft, metaRight, metaCommon] = diffMaps(leftMeta, rightMeta);
  return {
    essentialAttributes: {
      left: essentialsLeft,
      right: essentialsRight,
      common: essentialsCommon,
    },
    accidentalAttributes: {
      left: accidentalsLeft,
      right: accidentalsRight,
      common: accidentalsCommon,
    },
    meta: {
      left: metaLeft,
      right: metaRight,
      common: metaCommon,
    },
  };
}

export function relationDiffSide(ctx, name, wikiArg, fileItems) {
  if (name === null || name === undefined) {
    return {};
  }
  let primary;
  let record;
  let data;
  if (fileItems) {
    primary = fileModePrimary(wikiArg, ctx.wikis);
    if (Object.hasOwn(fileItems.relations, name)) {
      data = fileItems.relations[name];
    } else if (Object.hasOwn(fileItems.entities, name)) {
      throw new CorpusError(`item '${name}' in file ${fileItems.path} is an entity item, not a relation`);
    } else {
      [primary, record] = locateRelation(name, wikiArg, ctx.wikis, ctx.relationIndexOf);
      data = record.data;
    }
  } else {
    [primary, record] = locateRelation(name, wikiArg, ctx.wikis, ctx.relationIndexOf);
    data = record.data;
  }
  return buildExpandedRelation(ctx, primary, data);
}

/**
 * The relation diff object of two relation items: the flat sections
 * `left`, `right` and `common` of the path-level diff of the two whole
 * expanded relation items. A null side name is the empty object.
 */
export function relationDiff(ctx, leftName, rightName, wikiArg, leftFileItems, rightFileItems) {
  const left = relationDiffSide(ctx, leftName, wikiArg, leftFileItems);
  const right = relationDiffSide(ctx, rightName, wikiArg, rightFileItems);
  const [leftOnly, rightOnly, common] = diffMaps(left, right);
  return { left: leftOnly, right: rightOnly, common };
}

/**
 * The entity-or-item resolution shared by the `get_classes`, `is_class`
 * and `get_relations` command bodies. In file mode the underlying wiki is
 * required, a relation item of the file is an error, and a name the file
 * does not hold either errors (`wikiFallback` false, the `get_classes`
 * form) or falls back to the wiki entity location (true, the `is_class`
 * and `get_relations` forms). Returns the primary wiki record.
 */
export function resolveEntityForCommands(name, wikiArg, wikis, fileItems, wikiFallback) {
  if (fileItems) {
    const primary = fileModePrimary(wikiArg, wikis);
    if (!Object.hasOwn(fileItems.entities, name)) {
      if (Object.hasOwn(fileItems.items, name)) {
        throw new CorpusError(`item '${name}' in file ${fileItems.path} is a relation item, not an entity`);
      }
      if (!wikiFallback) {
        throw new CorpusError(`entity '${name}' not found in file ${fileItems.path}`);
      }
      locateEntity(name, wikiArg, wikis);
    }
    return primary;
  }
  const [primary] = locateEntity(name, wikiArg, wikis);
  return primary;
}

export function getClasses(ctx, entity, wikiArg, fileItems) {
  const primary = resolveEntityForCommands(entity, wikiArg, ctx.wikis, fileItems, false);
  const scope = entityScope(primary, ctx.wikis);
  const { edges } = ctx.scopedMapOf(scope, fileItems);
  return superclassClosure(entity, edges);
}

export function isClassResult(ctx, entity, wikiArg, fileItems) {
  const primary = resolveEntityForCommands(entity, wikiArg, ctx.wikis, fileItems, true);
  const scope = entityScope(primary, ctx.wikis);
  const { instances } = ctx.scopedMapOf(scope, fileItems);
  return { isClass: isClassEntity(entity, instances) };
}

/**
 * The relation type names a relation item with `schema` effectively
 * asserts: per the `relation_schema` description (schema extension is
 * subsumption for relation items) every relation-named schema of the
 * item's `extends` chain (up to but excluding the root `relation_schema`)
 * contributes its type name. An unresolved schema falls back to its own
 * type name, so the item is still listed.
 */
export function effectiveRelationTypes(registry, schema) {
  const types = [];
  for (const name of schemaChain(registry, schema)) {
    if (name !== 'relation_schema' && schemaChain(registry, name).includes('relation_schema')) {
      types.push(relationTypeOfSchema(name));
    }
  }
  if (types.length === 0 && typeof schema === 'string' && schema) {
    types.push(relationTypeOfSchema(schema));
  }
  return types;
}

/**
 * The entity's effective outgoing relations: a mapping of relation type
 * name to the range entity name of every relation item (wiki items plus
 * file items) whose `domain` contains the entity, with schema subsumption
 * expanded (`effectiveRelationTypes`). Only outgoing items are listed; a
 * single range stays a bare entity name, several distinct ranges become
 * the sorted de-duplicated list.
 */
export function outgoingRelations(ctx, entity, wikiArg, fileItems) {
  const primary = resolveEntityForCommands(entity, wikiArg, ctx.wikis, fileItems, true);
  const scope = entityScope(primary, ctx.wikis);
  const registry = ctx.registryOf(primary);
  const ranges = {};
  for (const item of ctx.scopeRelationsOf(scope, fileItems)) {
    const domain = item.domain;
    if (!Array.isArray(domain) || !domain.map(String).includes(entity)) {
      continue;
    }
    const rangeVal = item.range;
    let itemRanges;
    if (Array.isArray(rangeVal)) {
      itemRanges = rangeVal.map(String);
    } else if (rangeVal === null || rangeVal === undefined) {
      itemRanges = [];
    } else {
      itemRanges = [String(rangeVal)];
    }
    for (const rtype of effectiveRelationTypes(registry, item.schema)) {
      const set = ranges[rtype] || (ranges[rtype] = new Set());
      for (const r of itemRanges) {
        set.add(r);
      }
    }
  }
  const result = {};
  for (const rtype of Object.keys(ranges).sort()) {
    const names = Array.from(ranges[rtype]).sort();
    result[rtype] = names.length === 1 ? names[0] : names;
  }
  return result;
}
