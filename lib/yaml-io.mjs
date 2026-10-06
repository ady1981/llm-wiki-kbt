import { parse as parseWithYaml, parseDocument as parseDocumentWithYaml, stringify, Scalar } from 'yaml';

/**
 * A string wrapper that the YAML dumper prints as a literal block scalar
 * (`|`), keeping its lines as written instead of escaping them into a
 * quoted string. Mirrors the `LiteralStr(str)` representer convention of
 * the Python control utilities.
 */
export class LiteralString {
  constructor(text) {
    this.text = text;
  }
}

const PY_BOOL_TRUE_RE = /^(?:[Yy]es|YES|[Tt]rue|TRUE|[Oo]n|ON)$/;
const PY_BOOL_FALSE_RE = /^(?:[Nn]o|NO|[Ff]alse|FALSE|[Oo]ff|OFF)$/;

function pyYaml11Tags(tags) {
  return tags.map((tag) => {
    if (tag.tag !== 'tag:yaml.org,2002:bool' || !tag.test) {
      return tag;
    }
    if (tag.test.test('true')) {
      return { ...tag, test: PY_BOOL_TRUE_RE, resolve: () => true };
    }
    return { ...tag, test: PY_BOOL_FALSE_RE, resolve: () => false };
  });
}

/**
 * Parse one YAML document with PyYAML `safe_load`-compatible value
 * resolution: the `yaml-1.1` schema with the single-letter `y`/`n`
 * booleans removed (PyYAML excludes them from its boolean resolver) and
 * merge keys enabled.
 */
export function parseYaml(text) {
  return parseWithYaml(text, { schema: 'yaml-1.1', merge: true, customTags: pyYaml11Tags });
}

/**
 * Parse one YAML document into a Document without throwing on recoverable
 * errors: the callers that need them (the corpus probe's duplicate-key
 * reporting) read `doc.errors` and `doc.toJS()`. The document keeps the last
 * value of a duplicated mapping key, mirroring PyYAML's construction.
 */
export function parseYamlDocument(text) {
  return parseDocumentWithYaml(text, { schema: 'yaml-1.1', merge: true, customTags: pyYaml11Tags });
}

/**
 * Whether a character is printable in a YAML scalar without escaping,
 * per PyYAML's `analyze_scalar`: `\n`, ASCII printable, or the printable
 * Unicode ranges (excluding the BOM).
 */
function isPrintable(ch) {
  const cp = ch.codePointAt(0);
  if (ch === '\n' || (cp >= 0x20 && cp <= 0x7e)) {
    return true;
  }
  return (cp === 0x85 || (cp >= 0xa0 && cp <= 0xd7ff) || (cp >= 0xe000 && cp <= 0xfffd) || (cp >= 0x10000 && cp < 0x10ffff)) && cp !== 0xfeff;
}

function hasSpecialChars(text) {
  for (const ch of text) {
    if (!isPrintable(ch)) {
      return true;
    }
  }
  return false;
}

const DUMP_OPTIONS = {
  version: '1.1',
  customTags: pyYaml11Tags,
  indent: 2,
  indentSeq: false,
  lineWidth: 80,
  minContentWidth: 0,
  singleQuote: true,
  keepUndefined: true,
  aliasDuplicateObjects: false,
};

function scalarNode(text, type) {
  const scalar = new Scalar(text);
  scalar.type = type;
  return scalar;
}

/**
 * Wrap the value tree so that the library stringifier renders it in the
 * corpus layout: `LiteralString` values as block literals (empty or
 * unprintable ones fall back to the plain-string rules) and strings with
 * unprintable characters (tabs, control characters) as double-quoted
 * scalars, which the library would otherwise emit as invalid plain
 * scalars.
 */
function toNodes(value) {
  if (value instanceof LiteralString) {
    if (value.text !== '' && !hasSpecialChars(value.text)) {
      return scalarNode(value.text, Scalar.BLOCK_LITERAL);
    }
    value = value.text;
  }
  if (typeof value === 'string') {
    return hasSpecialChars(value) ? scalarNode(value, Scalar.QUOTE_DOUBLE) : value;
  }
  if (Array.isArray(value)) {
    return value.map(toNodes);
  }
  if (value !== null && typeof value === 'object') {
    const proto = Object.getPrototypeOf(value);
    if (proto === Object.prototype || proto === null) {
      const out = {};
      for (const [key, item] of Object.entries(value)) {
        out[key] = toNodes(item);
      }
      return out;
    }
  }
  return value;
}

/**
 * Dump one value as one YAML document in the corpus layout: block
 * style, insertion order, indentless sequences under mapping keys,
 * single quotes for strings that would otherwise resolve to another
 * YAML 1.1 type, literal blocks for `LiteralString` values. The result
 * always ends with a line break.
 */
export function dumpYaml(value) {
  return stringify(toNodes(value), DUMP_OPTIONS);
}
