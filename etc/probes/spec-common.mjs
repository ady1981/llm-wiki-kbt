// Shared schema-specification helpers for the schema/item specification probes.
//
// These functions validate *schema items* against the schema language the
// repository states about itself (the `item_schema`, `entity_schema` and
// `relation_schema` rules of `wikis/meta_ontology/schemas/primary_schema.yaml`):
//
// - a schema item is a mapping with a unique `_schema` name;
// - `extends` must resolve within the loaded schema set and be kind-consistent;
// - the root keys of a schema item are limited to the attributes declared by the
//   `extraItemSchemaRules` of its own and its ancestors' schema items (the
//   inherited-value keys, the container keys);
// - an entity schema item's `JSONSchema` container may only refine
//   `essentialAttributes`, `accidentalAttributes` and `meta` and may not declare
//   any other root attribute name of an entity item;
// - a relation schema item's `relationJSONSchema` container is the closed-world
//   declaration of the relation item attribute names;
// - a child schema item must not contradict an inherited value key (idempotence).
//
// The language key sets are derived from the loaded registry by `languageSets`
// (the root items of `primary_schema.yaml` are the declaration: `item_schema`
// rule attributes, `entity_schema` `JSONSchema` properties, `relation_schema`
// rule attributes); the module constants are the fallback for runs where those
// root items are absent (standalone `--schema-file`).
//
// Both `probe-schema-spec.mjs` and `probe-item-spec.mjs` (for schema-form
// entries of an item collection) use this module.
import { readFileSync, statSync } from 'node:fs';

import { CliUsageError } from '../cli-common.mjs';
import { parseYaml } from '../../lib/yaml-io.mjs';
import { deepEqual, isPlainMap } from '../../lib/wiki-corpus-core.mjs';

// Fallback mirrors of the language declaration in
// `wikis/meta_ontology/schemas/primary_schema.yaml`, used by `languageSets`
// only when the defining root item is absent from the registry (standalone
// `--schema-file` runs); keep them in sync with that file.

// the canonical root attribute names of an entity item
// (fallback mirror of the `entity_schema` `JSONSchema` properties)
export const ENTITY_ROOT_KEYS = new Set([
  'name', 'constructedNameTemplate', 'kind', 'schema', 'definition',
  'description', 'essentialAttributes', 'accidentalAttributes', 'meta',
]);
// structural keys and container keys of any schema item
// (fallback mirror of the `item_schema` rule attributes)
export const SCHEMA_ITEM_KEYS = new Set([
  'name', 'extends', 'kind', 'description', 'extraItemSchemaRules',
  'JSONSchema', 'relationJSONSchema', 'name_translation',
]);
// value keys a relation schema item may carry as item defaults
// (fallback mirror of the `relation_schema` rule attributes minus the
// schema-item keys)
export const RELATION_VALUE_KEYS = new Set([
  'domain', 'range', 'domainGuard', 'rangeGuard', 'isTransitive',
  'isSymmetric', 'isFunctional', 'isInverseFunctional', 'isDisjointUnionExhaustive', 'aggregationType',
  'oppositeRelation',
]);
// the only names an *extending* entity schema item may refine in its JSONSchema.
// Policy constant, hard-coded deliberately: the restriction is stated in prose
// (the `entity_schema` JSONSchema rule description in `primary_schema.yaml`)
// and is not machine-readable in the schema language, so it is not derived
// from the registry.
export const ENTITY_REFINABLE_KEYS = new Set(['essentialAttributes', 'accidentalAttributes', 'meta']);

export const RULE_TYPES = new Set(['hasAttribute', 'mustHaveAttribute']);
export const RULE_KEYS = new Set(['ruleType', 'ruleParameters', 'description', 'example']);
export const RULE_PARAM_KEYS = new Set(['attribute', 'JSONSchema', 'description']);

/** Whether `path` exists and is a regular file. */
export function isFile(path) {
  return Boolean(statSync(path, { throwIfNoEntry: false })?.isFile());
}

/** The path of `path` relative to `root`, or `null` when outside it. */
export function relativeTo(root, path) {
  if (path === root) {
    return '.';
  }
  const prefix = root.endsWith('/') ? root : root + '/';
  if (path.startsWith(prefix)) {
    return path.slice(prefix.length);
  }
  return null;
}

/**
 * The Python `repr` of a value: the message format of the schema probes
 * (the original implementation formatted findings with `!r` / `str`).
 */
export function pyRepr(value) {
  if (value === null || value === undefined) {
    return 'None';
  }
  if (value === true) {
    return 'True';
  }
  if (value === false) {
    return 'False';
  }
  if (typeof value === 'string') {
    return pyReprString(value);
  }
  if (typeof value === 'number') {
    return Object.is(value, -0) ? '-0.0' : String(value);
  }
  if (Array.isArray(value)) {
    return '[' + value.map(pyRepr).join(', ') + ']';
  }
  if (value instanceof Set) {
    if (value.size === 0) {
      return 'set()';
    }
    return '{' + [...value].map(pyRepr).join(', ') + '}';
  }
  if (isPlainMap(value)) {
    return '{' + Object.entries(value).map(([k, v]) => `${pyRepr(k)}: ${pyRepr(v)}`).join(', ') + '}';
  }
  return String(value);
}

/** The Python `str` of a value: strings stay unquoted, everything else is `repr`. */
export function pyStr(value) {
  return typeof value === 'string' ? value : pyRepr(value);
}

function pyReprString(s) {
  const quote = s.includes("'") && !s.includes('"') ? '"' : "'";
  let body = '';
  for (const ch of s) {
    const cp = ch.codePointAt(0);
    if (ch === '\\') {
      body += '\\\\';
    } else if (ch === quote) {
      body += '\\' + quote;
    } else if (ch === '\n') {
      body += '\\n';
    } else if (ch === '\r') {
      body += '\\r';
    } else if (ch === '\t') {
      body += '\\t';
    } else if (cp < 0x20 || cp === 0x7f) {
      body += `\\x${cp.toString(16).padStart(2, '0')}`;
    } else {
      body += ch;
    }
  }
  return quote + body + quote;
}

/** Parse one YAML file with the plain `yaml.safe_load`-compatible loader. */
export function loadYamlFile(path) {
  return parseYaml(readFileSync(path, 'utf8'));
}

/**
 * Load a name -> schema-item registry from modular schema files.
 *
 * Findings (`config.missing_schema_file`, `yaml.parse_error`,
 * `schema.malformed_item`, `schema.duplicate_name`) are reported through
 * `add(code, msg)`; `label` maps a file path to its message label.
 */
export function loadSchemaRegistry(files, add, label = String) {
  const registry = {};
  for (const fp of files) {
    if (!isFile(fp)) {
      add('config.missing_schema_file', label(fp));
      continue;
    }
    let data;
    try {
      data = loadYamlFile(fp);
    } catch (e) {
      add('yaml.parse_error', `${label(fp)}: ${firstLine(e && e.message).slice(0, 200)}`);
      continue;
    }
    if (data === null || data === undefined) {
      continue;
    }
    const items = Array.isArray(data) ? data : [data];
    for (const item of items) {
      if (!isPlainMap(item) || !Object.hasOwn(item, 'name')) {
        add('schema.malformed_item', `${label(fp)}: ${pyStr(item).slice(0, 80)}`);
        continue;
      }
      const name = item.name;
      if (Object.hasOwn(registry, name)) {
        add('schema.duplicate_name', `${pyStr(name)}: ${registry[name].__file} and ${label(fp)}`);
        continue;
      }
      item.__file = label(fp);
      registry[name] = item;
    }
  }
  return registry;
}

/** Nearest-first schema chain of `name` within `registry` (stops on a gap). */
export function chainOf(registry, name) {
  const chain = [];
  const seen = new Set();
  let cur = name;
  while (cur !== null && cur !== undefined && cur !== '' && !seen.has(cur)) {
    seen.add(cur);
    const item = registry[cur];
    if (!isPlainMap(item)) {
      break;
    }
    chain.push(cur);
    cur = item.extends;
  }
  return chain;
}

export function resolvedValue(registry, chain, key) {
  for (const name of chain) {
    const item = registry[name];
    if (isPlainMap(item) && item[key] !== null && item[key] !== undefined) {
      return item[key];
    }
  }
  return null;
}

export function iterRules(schemaItem) {
  const rules = schemaItem.extraItemSchemaRules;
  return Array.isArray(rules) ? rules : [];
}

/** Attribute names a rule declares; `oneOf` lists yield all alternatives. */
export function ruleAttributes(rule) {
  if (!isPlainMap(rule)) {
    return null;
  }
  const rp = rule.ruleParameters;
  if (typeof rp === 'string') {
    return [rp];
  }
  if (!isPlainMap(rp)) {
    return null;
  }
  const attr = rp.attribute;
  if (typeof attr === 'string') {
    return [attr];
  }
  if (isPlainMap(attr) && Array.isArray(attr.oneOf)) {
    return attr.oneOf.filter((a) => typeof a === 'string');
  }
  return null;
}

/** Union of the schema-item attribute names declared along the chain (incl. self). */
export function declaredAttrs(registry, name) {
  const out = new Set();
  for (const schemaName of chainOf(registry, name)) {
    const item = registry[schemaName] || {};
    for (const rule of iterRules(item)) {
      const attrs = ruleAttributes(rule);
      if (attrs) {
        for (const attr of attrs) {
          out.add(attr);
        }
      }
    }
  }
  return out;
}

/**
 * Derive the schema-language key sets from the registry's root schema items.
 *
 * `primary_schema.yaml` declares the language: the `item_schema` rule
 * attributes are the schema-item keys, the `entity_schema` `JSONSchema`
 * properties are the canonical entity-item root attribute names, and the
 * `relation_schema` rule attributes minus the schema-item keys are the
 * relation value keys (which, with `kind`, form the inherited value keys a
 * child schema item must not contradict). A set whose defining root item is
 * absent from the registry falls back to its mirror constant, so standalone
 * `--schema-file` runs without `primary_schema.yaml` keep working.
 */
export function languageSets(registry) {
  const declaredItem = Object.hasOwn(registry, 'item_schema')
    ? declaredAttrs(registry, 'item_schema')
    : new Set();
  const schemaItemKeys = declaredItem.size > 0 ? declaredItem : new Set(SCHEMA_ITEM_KEYS);
  const entitySchema = registry.entity_schema;
  const js = isPlainMap(entitySchema) ? entitySchema.JSONSchema : null;
  const props = isPlainMap(js) ? js.properties : null;
  const entityRootKeys = isPlainMap(props) && Object.keys(props).length > 0
    ? new Set(Object.keys(props))
    : new Set(ENTITY_ROOT_KEYS);
  const declaredRel = Object.hasOwn(registry, 'relation_schema')
    ? declaredAttrs(registry, 'relation_schema')
    : new Set();
  let relationValueKeys = new Set([...declaredRel].filter((x) => !schemaItemKeys.has(x)));
  if (relationValueKeys.size === 0) {
    relationValueKeys = new Set(RELATION_VALUE_KEYS);
  }
  const inheritedValueKeys = new Set([...relationValueKeys, 'kind']);
  return { schemaItemKeys, entityRootKeys, relationValueKeys, inheritedValueKeys };
}

/** True when no ancestor of `name` (self excluded) declares `container`. */
export function isRootContainerDefiner(registry, name, container) {
  const chain = chainOf(registry, name);
  return !chain.slice(1).some((s) => isPlainMap(registry[s]) && Object.hasOwn(registry[s], container));
}

// ---------------------------------------------------------------- JSON Schema 2020-12 subset
//
// The corpus schema containers use a narrow keyword subset: type,
// properties, required, additionalProperties, items, const, enum, anyOf,
// minLength, minimum. The built-in validator below implements exactly that
// subset with the error messages of the `jsonschema` library (the library
// the Python implementation delegated to), so the probe findings keep their
// form. `description` and `default` are annotations and are ignored.

const SIMPLE_TYPES = ['array', 'boolean', 'integer', 'null', 'number', 'object', 'string'];

function jsonTypeOf(value) {
  if (value === null) {
    return 'null';
  }
  if (Array.isArray(value)) {
    return 'array';
  }
  if (isPlainMap(value)) {
    return 'object';
  }
  if (typeof value === 'string') {
    return 'string';
  }
  if (typeof value === 'boolean') {
    return 'boolean';
  }
  if (typeof value === 'number') {
    return Number.isInteger(value) ? 'integer' : 'number';
  }
  return null;
}

function typeMatches(value, type) {
  const actual = jsonTypeOf(value);
  if (type === 'number') {
    return actual === 'number' || actual === 'integer';
  }
  return actual === type;
}

function isNumber(value) {
  return typeof value === 'number';
}

/**
 * The validation errors of `instance` against `schema`, in the schema key
 * order the `jsonschema` library walks, as `{ path, message }` records.
 */
export function validateJsonSchema(schema, instance, path = []) {
  const errors = [];
  collectErrors(schema, instance, path, errors);
  return errors;
}

function collectErrors(schema, instance, path, errors) {
  if (schema === true) {
    return;
  }
  if (schema === false) {
    errors.push({ path, message: `False schema does not allow ${pyRepr(instance)}` });
    return;
  }
  if (!isPlainMap(schema)) {
    return;
  }
  for (const [keyword, value] of Object.entries(schema)) {
    switch (keyword) {
      case 'type': {
        const types = Array.isArray(value) ? value : [value];
        if (!types.some((t) => typeMatches(instance, t))) {
          const quoted = types.map((t) => `'${t}'`).join(', ');
          errors.push({ path, message: `${pyRepr(instance)} is not of type ${quoted}` });
        }
        break;
      }
      case 'const':
        if (!deepEqual(instance, value)) {
          errors.push({ path, message: `${pyRepr(value)} was expected` });
        }
        break;
      case 'enum':
        if (Array.isArray(value) && !value.some((v) => deepEqual(instance, v))) {
          errors.push({ path, message: `${pyRepr(instance)} is not one of ${pyRepr(value)}` });
        }
        break;
      case 'minLength':
        if (typeof instance === 'string' && isNumber(value) && value > 0 && instance.length < value) {
          const message = value === 1
            ? `${pyRepr(instance)} should be non-empty`
            : `${pyRepr(instance)} is too short`;
          errors.push({ path, message });
        }
        break;
      case 'minimum':
        if (isNumber(instance) && isNumber(value) && instance < value) {
          errors.push({ path, message: `${pyRepr(instance)} is less than the minimum of ${pyRepr(value)}` });
        }
        break;
      case 'anyOf': {
        if (Array.isArray(value)) {
          const ok = value.some((sub) => validateJsonSchema(sub, instance, path).length === 0);
          if (!ok) {
            errors.push({ path, message: `${pyRepr(instance)} is not valid under any of the given schemas` });
          }
        }
        break;
      }
      case 'properties': {
        if (isPlainMap(value) && isPlainMap(instance)) {
          for (const [key, subschema] of Object.entries(value)) {
            if (Object.hasOwn(instance, key)) {
              collectErrors(subschema, instance[key], [...path, key], errors);
            }
          }
        }
        break;
      }
      case 'items': {
        if (Array.isArray(instance) && (isPlainMap(value) || typeof value === 'boolean')) {
          for (const [index, element] of instance.entries()) {
            collectErrors(value, element, [...path, index], errors);
          }
        }
        break;
      }
      case 'additionalProperties': {
        if (!isPlainMap(instance)) {
          break;
        }
        const declared = isPlainMap(schema.properties) ? new Set(Object.keys(schema.properties)) : new Set();
        const extras = Object.keys(instance).filter((k) => !declared.has(k));
        if (value === false) {
          if (extras.length > 0) {
            const verb = extras.length === 1 ? 'was' : 'were';
            const names = [...extras].sort().map((k) => `'${k}'`).join(', ');
            errors.push({ path, message: `Additional properties are not allowed (${names} ${verb} unexpected)` });
          }
        } else if (isPlainMap(value) || typeof value === 'boolean') {
          for (const key of extras) {
            collectErrors(value, instance[key], [...path, key], errors);
          }
        }
        break;
      }
      case 'required': {
        if (Array.isArray(value) && isPlainMap(instance)) {
          for (const key of value) {
            if (!Object.hasOwn(instance, key)) {
              errors.push({ path, message: `'${key}' is a required property` });
            }
          }
        }
        break;
      }
      default:
        break;
    }
  }
}

/** Order two error paths the way the Python `sorted(..., key=list(e.path))` does. */
export function comparePaths(a, b) {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    if (a[i] < b[i]) {
      return -1;
    }
    if (a[i] > b[i]) {
      return 1;
    }
  }
  return a.length - b.length;
}

/**
 * Return null when `container` is a valid JSON Schema of the subset, else the
 * first error message (mirroring `Draft202012Validator.check_schema`).
 */
export function checkJsonSchema(container) {
  return firstSchemaError(container);
}

function firstSchemaError(schema) {
  if (typeof schema === 'boolean') {
    return null;
  }
  if (!isPlainMap(schema)) {
    return `${pyRepr(schema)} is not of type 'object', 'boolean'`;
  }
  for (const keyword of Object.keys(schema).sort()) {
    const value = schema[keyword];
    switch (keyword) {
      case 'type': {
        const types = Array.isArray(value) ? value : [value];
        const valid = types.length > 0
          && types.every((t) => typeof t === 'string' && SIMPLE_TYPES.includes(t))
          && new Set(types).size === types.length;
        if (!valid) {
          return `${pyRepr(value)} is not valid under any of the given schemas`;
        }
        break;
      }
      case 'properties': {
        if (!isPlainMap(value)) {
          return `${pyRepr(value)} is not of type 'object'`;
        }
        for (const sub of Object.values(value)) {
          const err = firstSchemaError(sub);
          if (err) {
            return err;
          }
        }
        break;
      }
      case 'required': {
        if (!Array.isArray(value)) {
          return `${pyRepr(value)} is not of type 'array'`;
        }
        if (new Set(value.map((v) => JSON.stringify(v))).size !== value.length) {
          return `${pyRepr(value)} has non-unique elements`;
        }
        for (const item of value) {
          if (typeof item !== 'string') {
            return `${pyRepr(item)} is not of type 'string'`;
          }
        }
        break;
      }
      case 'additionalProperties':
      case 'items': {
        if (typeof value === 'boolean') {
          break;
        }
        if (!isPlainMap(value)) {
          return `${pyRepr(value)} is not of type 'object', 'boolean'`;
        }
        const err = firstSchemaError(value);
        if (err) {
          return err;
        }
        break;
      }
      case 'anyOf': {
        if (!Array.isArray(value)) {
          return `${pyRepr(value)} is not of type 'array'`;
        }
        if (value.length === 0) {
          return '[] should be non-empty';
        }
        for (const sub of value) {
          const err = firstSchemaError(sub);
          if (err) {
            return err;
          }
        }
        break;
      }
      case 'minLength': {
        if (!Number.isInteger(value)) {
          return `${pyRepr(value)} is not of type 'integer'`;
        }
        if (value < 0) {
          return `${pyRepr(value)} is less than the minimum of 0`;
        }
        break;
      }
      case 'minimum': {
        if (!isNumber(value)) {
          return `${pyRepr(value)} is not of type 'number'`;
        }
        break;
      }
      case 'enum': {
        if (!Array.isArray(value)) {
          return `${pyRepr(value)} is not of type 'array'`;
        }
        break;
      }
      case 'description': {
        if (typeof value !== 'string') {
          return `${pyRepr(value)} is not of type 'string'`;
        }
        break;
      }
      default:
        break;
    }
  }
  return null;
}

/** Validate one schema item; report findings through `add(code, msg)`. */
export function validateSchemaItem(item, registry, add, fileLabel) {
  const sets = languageSets(registry);
  const name = item.name;
  if (name === undefined || name === null || name === '' || name === false) {
    add('schema.malformed_item', `${fileLabel}: ${pyStr(item).slice(0, 80)}`);
    return;
  }
  if (!String(name).endsWith('_schema')) {
    add('schema.name_without_suffix', `${fileLabel}: ${pyStr(name)}`);
  }
  const ext = item.extends;
  if (ext && !Object.hasOwn(registry, ext)) {
    add('schema.extends_unresolved', `${fileLabel}: ${pyStr(name)} extends ${pyStr(ext)}`);
  }
  const kind = resolvedValue(registry, chainOf(registry, name), 'kind');
  if (ext && kind !== 'entity' && kind !== 'relation') {
    add('schema.kind_unresolved', `${fileLabel}: ${pyStr(name)}`);
  }
  // oppositeRelation: resolve to an existing relation schema item and require
  // the pair to be declared mutually
  if (kind === 'relation' && Object.hasOwn(item, 'oppositeRelation')) {
    const opposite = item.oppositeRelation;
    if (typeof opposite !== 'string' || opposite === '') {
      add('schema.opposite_relation_unresolved',
        `${fileLabel}: ${pyStr(name)}.oppositeRelation=${pyRepr(opposite)}`);
    } else if (!isPlainMap(registry[opposite])) {
      add('schema.opposite_relation_unresolved',
        `${fileLabel}: ${pyStr(name)}.oppositeRelation=${pyRepr(opposite)}`);
    } else if (resolvedValue(registry, chainOf(registry, opposite), 'kind') !== 'relation') {
      add('schema.opposite_relation_not_relation',
        `${fileLabel}: ${pyStr(name)}.oppositeRelation=${pyRepr(opposite)}`);
    } else if (resolvedValue(registry, chainOf(registry, opposite), 'oppositeRelation') !== name) {
      add('schema.opposite_relation_not_mutual',
        `${fileLabel}: ${pyStr(name)}.oppositeRelation=${pyRepr(opposite)}`);
    }
  }
  // root keys: only the schema-item attributes declared along the chain
  const allowed = new Set([...sets.schemaItemKeys, ...declaredAttrs(registry, name)]);
  if (kind === 'relation') {
    for (const key of sets.relationValueKeys) {
      allowed.add(key);
    }
  }
  for (const key of Object.keys(item)) {
    if (key.startsWith('__')) {
      continue;
    }
    if (!allowed.has(key)) {
      add('schema.unknown_key', `${fileLabel}: ${pyStr(name)}.${key}`);
    }
  }
  // rule well-formedness
  for (const rule of iterRules(item)) {
    if (!isPlainMap(rule)) {
      add('schema.rule_malformed', `${fileLabel}: ${pyStr(name)}`);
      continue;
    }
    for (const key of Object.keys(rule)) {
      if (!RULE_KEYS.has(key)) {
        add('schema.rule_unknown_key', `${fileLabel}: ${pyStr(name)} rule key '${key}'`);
      }
    }
    const rt = rule.ruleType;
    if (!RULE_TYPES.has(rt)) {
      add('schema.rule_unknown_type', `${fileLabel}: ${pyStr(name)} ruleType ${pyRepr(rt)}`);
    }
    const rp = rule.ruleParameters;
    if (isPlainMap(rp)) {
      for (const key of Object.keys(rp)) {
        if (!RULE_PARAM_KEYS.has(key)) {
          add('schema.rule_unknown_param_key', `${fileLabel}: ${pyStr(name)} rule parameter key '${key}'`);
        }
      }
    }
    if (rt === 'mustHaveAttribute' && !ruleAttributes(rule)) {
      add('schema.must_have_without_attribute', `${fileLabel}: ${pyStr(name)}`);
    }
  }
  // container checks
  const js = item.JSONSchema;
  if (js !== undefined && js !== null) {
    if (kind !== 'entity') {
      add('schema.container_kind_mismatch', `${fileLabel}: ${pyStr(name)} carries JSONSchema but is not an entity schema`);
    }
    const err = isPlainMap(js) ? checkJsonSchema(js) : 'not a mapping';
    if (err) {
      add('schema.invalid_container', `${fileLabel}: ${pyStr(name)} JSONSchema: ${err}`);
    }
    if (isPlainMap(js)) {
      const props = js.properties;
      if (isPlainMap(props)) {
        for (const pk of Object.keys(props)) {
          if (!sets.entityRootKeys.has(pk)) {
            add('schema.unknown_entity_root_key', `${fileLabel}: ${pyStr(name)} JSONSchema.properties.${pk}`);
          } else if (!ENTITY_REFINABLE_KEYS.has(pk) && !isRootContainerDefiner(registry, name, 'JSONSchema')) {
            add('schema.entity_root_refinement',
              `${fileLabel}: ${pyStr(name)} may only refine ${pyRepr([...ENTITY_REFINABLE_KEYS].sort())}, not ${pk}`);
          }
        }
      }
      if (isRootContainerDefiner(registry, name, 'JSONSchema') && js.additionalProperties !== false) {
        add('schema.container_not_closed', `${fileLabel}: ${pyStr(name)} root JSONSchema is not closed`);
      }
    }
  }
  const rjs = item.relationJSONSchema;
  if (rjs !== undefined && rjs !== null) {
    if (kind !== 'relation') {
      add('schema.container_kind_mismatch', `${fileLabel}: ${pyStr(name)} carries relationJSONSchema but is not a relation schema`);
    }
    const err = isPlainMap(rjs) ? checkJsonSchema(rjs) : 'not a mapping';
    if (err) {
      add('schema.invalid_container', `${fileLabel}: ${pyStr(name)} relationJSONSchema: ${err}`);
    }
    if (isPlainMap(rjs) && isRootContainerDefiner(registry, name, 'relationJSONSchema')
        && rjs.additionalProperties !== false) {
      add('schema.container_not_closed', `${fileLabel}: ${pyStr(name)} root relationJSONSchema is not closed`);
    }
  }
  // idempotency: a child must not overwrite an inherited value
  const chain = chainOf(registry, name);
  for (const key of sets.inheritedValueKeys) {
    if (Object.hasOwn(item, key)) {
      for (const ancName of chain.slice(1)) {
        const anc = registry[ancName] || {};
        if (Object.hasOwn(anc, key) && !deepEqual(anc[key], item[key])) {
          add('schema.overwrites_inherited_value',
            `${fileLabel}: ${pyStr(name)}.${key}=${pyRepr(item[key])} overwrites ${ancName}.${key}=${pyRepr(anc[key])}`);
          break;
        }
      }
    }
  }
}

function firstLine(text) {
  return String(text === undefined || text === null ? '' : text).split('\n')[0];
}

// ---------------------------------------------------------------- flat probe argument parser

/**
 * The flat argparse-equivalent of the probes: an optional positional `root`,
 * value flags (`--flag value` / `--flag=value`), repeatable value flags and
 * store-true flags. `--help` prints the usage to stdout and exits 0; a usage
 * error is a CliUsageError (stderr + exit 2). The resolved values use
 * camelCase destinations (`--schema-file` -> `schemaFile`).
 */
export function parseProbeArgs(argv, prog, spec) {
  const values = { root: null };
  const provided = new Set();
  const flags = new Map();
  for (const flag of spec.flags || []) {
    flags.set(`--${flag.name}`, flag);
    values[camel(flag.name)] = flag.arg === 'append' ? [] : flag.arg === 'flag' ? false : flag.default ?? null;
  }
  const positionals = [];
  let i = 0;
  while (i < argv.length) {
    const token = argv[i];
    if (token === '--help' || token === '-h') {
      process.stdout.write(usageText(prog, spec));
      return { help: true, values };
    }
    if (token === '--') {
      positionals.push(...argv.slice(i + 1));
      break;
    }
    if (token.startsWith('-') && token !== '-') {
      const eq = token.indexOf('=');
      const name = eq === -1 ? token : token.slice(0, eq);
      const inline = eq === -1 ? undefined : token.slice(eq + 1);
      const flag = flags.get(name);
      if (!flag) {
        throw new CliUsageError(`unrecognized arguments: ${token}`);
      }
      const dest = camel(flag.name);
      provided.add(flag.name);
      if (flag.arg === 'flag') {
        if (inline !== undefined) {
          throw new CliUsageError(`argument ${name}: ignored explicit argument '${inline}'`);
        }
        values[dest] = true;
        i += 1;
        continue;
      }
      let value = inline;
      if (value === undefined) {
        if (i + 1 >= argv.length) {
          throw new CliUsageError(`argument ${name}: expected one argument`);
        }
        value = argv[i + 1];
        i += 2;
      } else {
        i += 1;
      }
      if (flag.arg === 'append') {
        values[dest].push(value);
      } else {
        values[dest] = value;
      }
      continue;
    }
    positionals.push(token);
    i += 1;
  }
  if (positionals.length > 1) {
    throw new CliUsageError(`unrecognized arguments: ${positionals.slice(1).join(' ')}`);
  }
  if (positionals.length === 1) {
    values.root = positionals[0];
  }
  const missing = [];
  for (const flag of spec.flags || []) {
    if (flag.required && !provided.has(flag.name)) {
      missing.push(`--${flag.name}`);
    }
  }
  if (missing.length > 0) {
    throw new CliUsageError(`the following arguments are required: ${missing.join(', ')}`);
  }
  return { help: false, values };
}

function camel(name) {
  return name.replace(/-([a-z])/g, (m, c) => c.toUpperCase());
}

function usageText(prog, spec) {
  return `usage: ${prog} [ROOT] ${(spec.flags || []).map((f) => (f.required ? `--${f.name} ` : `[--${f.name}] `)).join('')}\n`;
}
