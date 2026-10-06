import { parse as parseWithYaml } from 'yaml';

const LINE_BREAKS = new Set(['\n', '\x85', '\u2028', '\u2029']);
const FOLLOWED_SET = new Set(['\0', ' ', '\t', '\r', '\n', '\x85', '\u2028', '\u2029']);
const ESCAPE_REPLACEMENTS = new Map([
  ['\0', '0'],
  ['\x07', 'a'],
  ['\x08', 'b'],
  ['\x09', 't'],
  ['\x0A', 'n'],
  ['\x0B', 'v'],
  ['\x0C', 'f'],
  ['\x0D', 'r'],
  ['\x1B', 'e'],
  ['"', '"'],
  ['\\', '\\'],
  ['\x85', 'N'],
  ['\xA0', '_'],
  ['\u2028', 'L'],
  ['\u2029', 'P'],
]);

const BOOL_RE = /^(?:yes|Yes|YES|no|No|NO|true|True|TRUE|false|False|FALSE|on|On|ON|off|Off|OFF)$/;
const FLOAT_RE = /^(?:[-+]?(?:[0-9][0-9_]*)\.[0-9_]*(?:[eE][-+][0-9]+)?|\.[0-9][0-9_]*(?:[eE][-+][0-9]+)?|[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\.[0-9_]*|[-+]?\.(?:inf|Inf|INF)|\.(?:nan|NaN|NAN))$/;
const INT_RE = /^(?:[-+]?0b[0-1_]+|[-+]?0[0-7_]+|[-+]?(?:0|[1-9][0-9_]*)|[-+]?0x[0-9a-fA-F_]+|[-+]?[1-9][0-9_]*(?::[0-5]?[0-9])+)$/;
const MERGE_RE = /^<<$/;
const NULL_RE = /^(?:~|null|Null|NULL| |)$/;
const TIMESTAMP_RE = /^(?:[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]|[0-9][0-9][0-9][0-9]-[0-9][0-9]?-[0-9][0-9]?(?:[Tt]|[ \t]+)[0-9][0-9]?:[0-9][0-9]:[0-9][0-9](?:\.[0-9]*)?(?:[ \t]*(?:Z|[-+][0-9][0-9]?(?::[0-9][0-9])?))?)$/;
const VALUE_RE = /^=$/;

const IMPLICIT_RESOLVERS = new Map();
function addImplicitResolver(regex, firstChars) {
  for (const ch of firstChars) {
    const list = IMPLICIT_RESOLVERS.get(ch) || [];
    list.push(regex);
    IMPLICIT_RESOLVERS.set(ch, list);
  }
}
addImplicitResolver(BOOL_RE, [...'yYnNtTfFoO']);
addImplicitResolver(FLOAT_RE, [...'-+0123456789.']);
addImplicitResolver(INT_RE, [...'-+0123456789']);
addImplicitResolver(MERGE_RE, ['<']);
addImplicitResolver(NULL_RE, [...'~nN', '']);
addImplicitResolver(TIMESTAMP_RE, [...'0123456789']);
addImplicitResolver(VALUE_RE, ['=']);

/**
 * Whether a plain rendering of the text would implicitly resolve to a
 * non-string type (PyYAML's implicit resolution order: bool, float, int,
 * merge, null, timestamp, value).
 */
function resolvesToOtherType(chars) {
  const first = chars.length === 0 ? '' : chars[0];
  const resolvers = IMPLICIT_RESOLVERS.get(first) || [];
  const text = chars.join('');
  for (const regex of resolvers) {
    if (regex.test(text)) return true;
  }
  return false;
}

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

class ScalarAnalysis {
  constructor(scalar, empty, multiline, allowFlowPlain, allowBlockPlain, allowSingleQuoted, allowDoubleQuoted, allowBlock) {
    this.scalar = scalar;
    this.empty = empty;
    this.multiline = multiline;
    this.allowFlowPlain = allowFlowPlain;
    this.allowBlockPlain = allowBlockPlain;
    this.allowSingleQuoted = allowSingleQuoted;
    this.allowDoubleQuoted = allowDoubleQuoted;
    this.allowBlock = allowBlock;
  }
}

class PyEmitter {
  constructor() {
    this.stream = [];
    this.indents = [];
    this.indent = null;
    this.flowLevel = 0;
    this.rootContext = false;
    this.sequenceContext = false;
    this.mappingContext = false;
    this.simpleKeyContext = false;
    this.line = 0;
    this.column = 0;
    this.whitespace = true;
    this.indention = true;
    this.openEnded = false;
    this.bestIndent = 2;
    this.bestWidth = 80;
    this.bestLineBreak = '\n';
    this.allowUnicode = true;
  }

  emitDocument(value) {
    this.emitNode(value, { root: true });
    this.writeIndent();
  }

  emitNode(value, context) {
    this.rootContext = Boolean(context.root);
    this.sequenceContext = Boolean(context.sequence);
    this.mappingContext = Boolean(context.mapping);
    this.simpleKeyContext = Boolean(context.simpleKey);
    if (value instanceof LiteralString) {
      this.emitScalar([...value.text], '|', false);
    } else if (typeof value === 'string') {
      this.emitScalar([...value], null, !resolvesToOtherType([...value]));
    } else if (typeof value === 'boolean') {
      this.emitScalar(value ? [...'true'] : [...'false'], null, true);
    } else if (typeof value === 'number') {
      this.emitScalar([...String(value)], null, true);
    } else if (value === null || value === undefined) {
      this.emitScalar([...'null'], null, true);
    } else if (Array.isArray(value)) {
      if (this.flowLevel > 0 || value.length === 0) {
        this.expectFlowSequence();
      } else {
        this.expectBlockSequence(value);
      }
    } else {
      const entries = Object.entries(value);
      if (this.flowLevel > 0 || entries.length === 0) {
        this.expectFlowMapping();
      } else {
        this.expectBlockMapping(value, entries);
      }
    }
  }

  emitScalar(chars, style, implicitPlain) {
    this.increaseIndent(true);
    this.processScalar(chars, style, implicitPlain);
    this.indent = this.indents.pop();
  }

  processScalar(chars, style, implicitPlain) {
    const analysis = this.analyzeScalar(chars);
    const chosen = this.chooseScalarStyle(analysis, style, implicitPlain);
    const split = !this.simpleKeyContext;
    if (chosen === '"') {
      this.writeDoubleQuoted(chars, split);
    } else if (chosen === "'") {
      this.writeSingleQuoted(chars, split);
    } else if (chosen === '|') {
      this.writeLiteral(chars);
    } else {
      this.writePlain(chars, split);
    }
  }

  chooseScalarStyle(analysis, style, implicitPlain) {
    if (style === '"') {
      return '"';
    }
    if (!style && implicitPlain) {
      if (!(this.simpleKeyContext && (analysis.empty || analysis.multiline)) && ((this.flowLevel > 0 && analysis.allowFlowPlain) || (this.flowLevel === 0 && analysis.allowBlockPlain))) {
        return '';
      }
    }
    if (style && (style === '|' || style === '>')) {
      if (this.flowLevel === 0 && !this.simpleKeyContext && analysis.allowBlock) {
        return style;
      }
    }
    if (!style || style === "'") {
      if (analysis.allowSingleQuoted && !(this.simpleKeyContext && analysis.multiline)) {
        return "'";
      }
    }
    return '"';
  }

  increaseIndent(flow, indentless = false) {
    this.indents.push(this.indent);
    if (this.indent === null) {
      this.indent = flow ? this.bestIndent : 0;
    } else if (!indentless) {
      this.indent += this.bestIndent;
    }
  }

  expectFlowSequence() {
    this.writeIndicator('[', true, true);
    this.flowLevel += 1;
    this.increaseIndent(true);
    this.indent = this.indents.pop();
    this.flowLevel -= 1;
    this.writeIndicator(']', false);
  }

  expectFlowMapping() {
    this.writeIndicator('{', true, true);
    this.flowLevel += 1;
    this.increaseIndent(true);
    this.indent = this.indents.pop();
    this.flowLevel -= 1;
    this.writeIndicator('}', false);
  }

  expectBlockSequence(value) {
    const indentless = this.mappingContext && !this.indention;
    this.increaseIndent(false, indentless);
    for (const item of value) {
      this.writeIndent();
      this.writeIndicator('-', true, false, true);
      this.emitNode(item, { sequence: true });
    }
    this.indent = this.indents.pop();
  }

  expectBlockMapping(value, entries) {
    this.increaseIndent(false);
    for (const [key, item] of entries) {
      this.writeIndent();
      if (this.checkSimpleKey(key)) {
        this.emitNode(key, { mapping: true, simpleKey: true });
        this.writeIndicator(':', false);
        this.emitNode(item, { mapping: true });
      } else {
        this.writeIndicator('?', true, false, true);
        this.emitNode(key, { mapping: true });
        this.writeIndent();
        this.writeIndicator(':', true, false, true);
        this.emitNode(item, { mapping: true });
      }
    }
    this.indent = this.indents.pop();
  }

  checkSimpleKey(key) {
    const chars = typeof key === 'string' ? [...key] : [...String(key)];
    const analysis = this.analyzeScalar(chars);
    return chars.length < 128 && !analysis.empty && !analysis.multiline;
  }

  analyzeScalar(chars) {
    if (chars.length === 0) {
      return new ScalarAnalysis(chars, true, false, false, true, true, true, false);
    }
    let blockIndicators = false;
    let flowIndicators = false;
    let lineBreaks = false;
    let specialCharacters = false;
    let leadingSpace = false;
    let leadingBreak = false;
    let trailingSpace = false;
    let trailingBreak = false;
    let breakSpace = false;
    let spaceBreak = false;
    const first = chars[0];
    const head = first + (chars[1] || '') + (chars[2] || '');
    if (head.startsWith('---') || head.startsWith('...')) {
      blockIndicators = true;
      flowIndicators = true;
    }
    let precededByWhitespace = true;
    let followedByWhitespace = chars.length === 1 || FOLLOWED_SET.has(chars[1]);
    let previousSpace = false;
    let previousBreak = false;
    for (let index = 0; index < chars.length; index++) {
      const ch = chars[index];
      if (index === 0) {
        if ('#,[]{}&*!|>\'"%@`'.includes(ch)) {
          flowIndicators = true;
          blockIndicators = true;
        }
        if (ch === '?' || ch === ':') {
          flowIndicators = true;
          if (followedByWhitespace) {
            blockIndicators = true;
          }
        }
        if (ch === '-' && followedByWhitespace) {
          flowIndicators = true;
          blockIndicators = true;
        }
      } else {
        if (',?[]{}'.includes(ch)) {
          flowIndicators = true;
        }
        if (ch === ':') {
          flowIndicators = true;
          if (followedByWhitespace) {
            blockIndicators = true;
          }
        }
        if (ch === '#' && precededByWhitespace) {
          flowIndicators = true;
          blockIndicators = true;
        }
      }
      if (LINE_BREAKS.has(ch)) {
        lineBreaks = true;
      }
      const cp = ch.codePointAt(0);
      if (!((ch === '\n') || (cp >= 0x20 && cp <= 0x7e))) {
        if (!((cp === 0x85 || (cp >= 0xa0 && cp <= 0xd7ff) || (cp >= 0xe000 && cp <= 0xfffd) || (cp >= 0x10000 && cp < 0x10ffff)) && cp !== 0xfeff)) {
          specialCharacters = true;
        }
      }
      if (ch === ' ') {
        if (index === 0) {
          leadingSpace = true;
        }
        if (index === chars.length - 1) {
          trailingSpace = true;
        }
        if (previousBreak) {
          breakSpace = true;
        }
        previousSpace = true;
        previousBreak = false;
      } else if (LINE_BREAKS.has(ch)) {
        if (index === 0) {
          leadingBreak = true;
        }
        if (index === chars.length - 1) {
          trailingBreak = true;
        }
        if (previousSpace) {
          spaceBreak = true;
        }
        previousSpace = false;
        previousBreak = true;
      } else {
        previousSpace = false;
        previousBreak = false;
      }
      precededByWhitespace = FOLLOWED_SET.has(ch);
      followedByWhitespace = index + 2 >= chars.length || FOLLOWED_SET.has(chars[index + 2]);
    }
    let allowFlowPlain = true;
    let allowBlockPlain = true;
    let allowSingleQuoted = true;
    let allowDoubleQuoted = true;
    let allowBlock = true;
    if (leadingSpace || leadingBreak || trailingSpace || trailingBreak) {
      allowFlowPlain = false;
      allowBlockPlain = false;
    }
    if (trailingSpace) {
      allowBlock = false;
    }
    if (breakSpace) {
      allowFlowPlain = false;
      allowBlockPlain = false;
      allowSingleQuoted = false;
    }
    if (spaceBreak || specialCharacters) {
      allowFlowPlain = false;
      allowBlockPlain = false;
      allowSingleQuoted = false;
      allowBlock = false;
    }
    if (lineBreaks) {
      allowFlowPlain = false;
      allowBlockPlain = false;
    }
    if (flowIndicators) {
      allowFlowPlain = false;
    }
    if (blockIndicators) {
      allowBlockPlain = false;
    }
    return new ScalarAnalysis(chars, false, lineBreaks, allowFlowPlain, allowBlockPlain, allowSingleQuoted, allowDoubleQuoted, allowBlock);
  }

  writeChars(chars) {
    this.column += chars.length;
    this.stream.push(chars.join(''));
  }

  writeIndicator(indicator, needWhitespace, whitespace = false, indention = false) {
    const data = (this.whitespace || !needWhitespace) ? indicator : ' ' + indicator;
    this.whitespace = whitespace;
    this.indention = this.indention && indention;
    this.column += [...data].length;
    this.openEnded = false;
    this.stream.push(data);
  }

  writeIndent() {
    const indent = this.indent || 0;
    if (!this.indention || this.column > indent || (this.column === indent && !this.whitespace)) {
      this.writeLineBreak();
    }
    if (this.column < indent) {
      const spaces = ' '.repeat(indent - this.column);
      this.whitespace = true;
      this.column = indent;
      this.stream.push(spaces);
    }
  }

  writeLineBreak(data) {
    const text = data === undefined ? this.bestLineBreak : data;
    this.whitespace = true;
    this.indention = true;
    this.line += 1;
    this.column = 0;
    this.stream.push(text);
  }

  writePlain(chars, split = true) {
    if (this.rootContext) {
      this.openEnded = true;
    }
    if (chars.length === 0) {
      return;
    }
    if (!this.whitespace) {
      this.writeChars([' ']);
    }
    this.whitespace = false;
    this.indention = false;
    let spaces = false;
    let breaks = false;
    let start = 0;
    let end = 0;
    while (end <= chars.length) {
      const ch = end < chars.length ? chars[end] : null;
      if (spaces) {
        if (ch === null || ch !== ' ') {
          if (start + 1 === end && this.column > this.bestWidth && split) {
            this.writeIndent();
            this.whitespace = false;
            this.indention = false;
          } else {
            this.writeChars(chars.slice(start, end));
          }
          start = end;
        }
      } else if (breaks) {
        if (ch === null || !LINE_BREAKS.has(ch)) {
          if (chars[start] === '\n') {
            this.writeLineBreak();
          }
          for (const br of chars.slice(start, end)) {
            this.writeLineBreak(br);
          }
          this.writeIndent();
          this.whitespace = false;
          this.indention = false;
          start = end;
        }
      } else if (ch === null || ch === ' ' || LINE_BREAKS.has(ch)) {
        this.writeChars(chars.slice(start, end));
        start = end;
      }
      if (ch !== null) {
        spaces = ch === ' ';
        breaks = LINE_BREAKS.has(ch);
      }
      end += 1;
    }
  }

  writeSingleQuoted(chars, split = true) {
    this.writeIndicator("'", true);
    let spaces = false;
    let breaks = false;
    let start = 0;
    let end = 0;
    while (end <= chars.length) {
      const ch = end < chars.length ? chars[end] : null;
      if (spaces) {
        if (ch === null || ch !== ' ') {
          if (start + 1 === end && this.column > this.bestWidth && split && start !== 0 && end !== chars.length) {
            this.writeIndent();
          } else {
            this.writeChars(chars.slice(start, end));
          }
          start = end;
        }
      } else if (breaks) {
        if (ch === null || !LINE_BREAKS.has(ch)) {
          if (chars[start] === '\n') {
            this.writeLineBreak();
          }
          for (const br of chars.slice(start, end)) {
            this.writeLineBreak(br);
          }
          this.writeIndent();
          start = end;
        }
      } else if (ch === null || ch === ' ' || LINE_BREAKS.has(ch) || ch === "'") {
        if (start < end) {
          this.writeChars(chars.slice(start, end));
          start = end;
        }
      }
      if (ch === "'") {
        this.writeChars(["'", "'"]);
        start = end + 1;
      }
      if (ch !== null) {
        spaces = ch === ' ';
        breaks = LINE_BREAKS.has(ch);
      }
      end += 1;
    }
    this.writeIndicator("'", false);
  }

  writeDoubleQuoted(chars, split = true) {
    this.writeIndicator('"', true);
    let start = 0;
    let end = 0;
    while (end <= chars.length) {
      const ch = end < chars.length ? chars[end] : null;
      const cp = ch === null ? null : ch.codePointAt(0);
      const printable = cp !== null && ((cp >= 0x20 && cp <= 0x7e) || (this.allowUnicode && ((cp >= 0xa0 && cp <= 0xd7ff) || (cp >= 0xe000 && cp <= 0xfffd))));
      const needsEscape = ch === null || ch === '"' || ch === '\\' || ch === '\x85' || ch === '\u2028' || ch === '\u2029' || ch === '\uFEFF' || !printable;
      if (needsEscape) {
        if (start < end) {
          this.writeChars(chars.slice(start, end));
          start = end;
        }
        if (ch !== null) {
          const replacement = ESCAPE_REPLACEMENTS.get(ch);
          let data;
          if (replacement !== undefined) {
            data = '\\' + replacement;
          } else if (cp <= 0xff) {
            data = '\\x' + cp.toString(16).toUpperCase().padStart(2, '0');
          } else if (cp <= 0xffff) {
            data = '\\u' + cp.toString(16).toUpperCase().padStart(4, '0');
          } else {
            data = '\\U' + cp.toString(16).toUpperCase().padStart(8, '0');
          }
          this.writeChars([...data]);
          start = end + 1;
        }
      }
      if (0 < end && end < chars.length - 1 && (ch === ' ' || start >= end) && this.column + (end - start) > this.bestWidth && split) {
        const data = chars.slice(start, end).join('') + '\\';
        if (start < end) {
          start = end;
        }
        this.writeChars([...data]);
        this.writeIndent();
        this.whitespace = false;
        this.indention = false;
        if (chars[start] === ' ') {
          this.writeChars(['\\']);
        }
      }
      end += 1;
    }
    this.writeIndicator('"', false);
  }

  determineBlockHints(chars) {
    let hints = '';
    if (chars.length > 0) {
      if (chars[0] === ' ' || LINE_BREAKS.has(chars[0])) {
        hints += String(this.bestIndent);
      }
      if (!LINE_BREAKS.has(chars[chars.length - 1])) {
        hints += '-';
      } else if (chars.length === 1 || LINE_BREAKS.has(chars[chars.length - 2])) {
        hints += '+';
      }
    }
    return hints;
  }

  writeLiteral(chars) {
    const hints = this.determineBlockHints(chars);
    this.writeIndicator('|' + hints, true);
    if (hints.endsWith('+')) {
      this.openEnded = true;
    }
    this.writeLineBreak();
    let breaks = true;
    let start = 0;
    let end = 0;
    while (end <= chars.length) {
      const ch = end < chars.length ? chars[end] : null;
      if (breaks) {
        if (ch === null || !LINE_BREAKS.has(ch)) {
          for (const br of chars.slice(start, end)) {
            this.writeLineBreak(br);
          }
          if (ch !== null) {
            this.writeIndent();
          }
          start = end;
        }
      } else if (ch === null || LINE_BREAKS.has(ch)) {
        this.writeChars(chars.slice(start, end));
        if (ch === null) {
          this.writeLineBreak();
        }
        start = end;
      }
      if (ch !== null) {
        breaks = LINE_BREAKS.has(ch);
      }
      end += 1;
    }
  }
}

/**
 * Dump one value as PyYAML `yaml.safe_dump(value, allow_unicode=True,
 * sort_keys=False, default_flow_style=False)` does: block style, insertion
 * order, indentless sequences under mapping keys, plain scalars whenever
 * unambiguous, single quotes for the rest, literal blocks for
 * `LiteralString` values. The result always ends with a line break.
 */
export function dumpYaml(value) {
  const emitter = new PyEmitter();
  emitter.emitDocument(value);
  return emitter.stream.join('');
}
