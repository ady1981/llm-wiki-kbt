import { fileURLToPath } from 'node:url';
import { resolve as resolvePath } from 'node:path';

import { LiteralString, dumpYaml } from '../lib/yaml-io.mjs';
import { CorpusError, isPlainMap } from '../lib/wiki-corpus-core.mjs';

export class CliUsageError extends Error {
  constructor(message) {
    super(message);
    this.name = 'CliUsageError';
  }
}

const UNSAFE_ARG_RE = /[^\w@%+=:,./-]/;

export function shellQuote(s) {
  if (s === '') {
    return "''";
  }
  if (!UNSAFE_ARG_RE.test(s)) {
    return s;
  }
  return "'" + s.replace(/'/g, "'\"'\"'") + "'";
}

export function shellJoin(command) {
  return command.map(shellQuote).join(' ');
}

export function scriptRoot() {
  return resolvePath(fileURLToPath(import.meta.url), '../..');
}

export function normalizeFormat(value) {
  const fmt = (value === null || value === undefined ? 'yaml' : value).toLowerCase();
  const aliased = fmt === 'yml' ? 'yaml' : fmt;
  if (aliased !== 'yaml' && aliased !== 'json') {
    throw new CorpusError(`unknown format '${value}': expected yaml or json`);
  }
  return aliased;
}

export function writeOut(text) {
  process.stdout.write(text + '\n');
}

/**
 * A stdout writer that mirrors the Python control utilities' pipe
 * behavior: on a TTY every line writes through immediately (Python
 * line-buffered stdout), on a pipe or file the writes accumulate in one
 * block buffer flushed at the end (Python block-buffered stdout, where
 * the parent's own prints land after the output of the subprocesses it
 * spawned with inherited stdout). Used by the `lint` orchestration, the
 * one command that prints between streamed probe subprocesses.
 */
export class StdoutBuffer {
  constructor(stream) {
    this.stream = stream;
    this.direct = Boolean(stream.isTTY);
    this.buffer = '';
  }

  writeLine(text) {
    this.writeRaw(text + '\n');
  }

  writeRaw(text) {
    if (this.direct) {
      this.stream.write(text);
    } else {
      this.buffer += text;
    }
  }

  flush() {
    if (!this.direct && this.buffer) {
      this.stream.write(this.buffer);
      this.buffer = '';
    }
  }
}

const LITERAL_BLOCK_FIELDS = ['definition', 'description'];

export function literalBlock(value) {
  const stripped = value.replace(/\n+$/, '');
  return stripped ? new LiteralString(stripped + '\n') : new LiteralString('');
}

/**
 * An item's `definition` and `description` rendered as YAML literal block
 * scalars (the `entity_ctl`/`relation_ctl` `expand` form: `description`
 * becomes a literal block, `definition` stays a plain string).
 */
export function prettifyExpand(data) {
  const out = { ...data };
  for (const key of LITERAL_BLOCK_FIELDS) {
    const value = out[key];
    if (typeof value !== 'string') {
      continue;
    }
    if (key === 'description') {
      out[key] = literalBlock(value);
    } else {
      out[key] = value.replace(/\n+$/, '');
    }
  }
  return out;
}

/**
 * `definition` and `description` strings rendered as block scalars at any
 * depth (the `relation_ctl` `diff` form: a side's whole item is nested
 * under `left`/`right`/`common`).
 */
export function prettifyDiff(data) {
  const out = {};
  for (const [key, value] of Object.entries(data)) {
    if (isPlainMap(value)) {
      out[key] = prettifyDiff(value);
    } else if (Array.isArray(value)) {
      out[key] = value.map((v) => (isPlainMap(v) ? prettifyDiff(v) : v));
    } else if (typeof value === 'string' && LITERAL_BLOCK_FIELDS.includes(key)) {
      if (key === 'description') {
        out[key] = literalBlock(value);
      } else {
        out[key] = value.replace(/\n+$/, '');
      }
    } else {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Both `definition` and `description` as literal block scalars (the
 * `wiki_ctl` item form of `get_perspective`).
 */
export function prettifyItem(item) {
  if (!isPlainMap(item)) {
    return item;
  }
  const out = { ...item };
  for (const field of LITERAL_BLOCK_FIELDS) {
    const value = out[field];
    if (typeof value === 'string') {
      out[field] = literalBlock(value);
    }
  }
  return out;
}

/**
 * Both `definition` and `description` as block scalars at any depth (the
 * `wiki_ctl` `diff_file` form: a whole diff object is nested under
 * `diff`).
 */
export function prettifyNested(value) {
  if (!isPlainMap(value)) {
    return value;
  }
  const out = {};
  for (const [key, sub] of Object.entries(value)) {
    if (isPlainMap(sub)) {
      out[key] = prettifyNested(sub);
    } else if (Array.isArray(sub)) {
      out[key] = sub.map((v) => (isPlainMap(v) ? prettifyNested(v) : v));
    } else if (typeof sub === 'string' && LITERAL_BLOCK_FIELDS.includes(key)) {
      out[key] = literalBlock(sub);
    } else {
      out[key] = sub;
    }
  }
  return out;
}

export function dumpExpanded(data, fmt) {
  if (fmt === 'json') {
    return JSON.stringify(data, null, 2);
  }
  return dumpYaml(prettifyExpand(data)).replace(/\n+$/, '');
}

export function dumpDiff(data, fmt) {
  if (fmt === 'json') {
    return JSON.stringify(data, null, 2);
  }
  return dumpYaml(prettifyDiff(data)).replace(/\n+$/, '');
}

export function dumpList(values, fmt) {
  if (fmt === 'json') {
    return JSON.stringify(values, null, 2);
  }
  return dumpYaml(values.map(prettifyItem)).replace(/\n+$/, '');
}

export function dumpDiffEntries(entries, fmt) {
  if (fmt === 'json') {
    return JSON.stringify(entries, null, 2);
  }
  return dumpYaml(entries.map(prettifyNested)).replace(/\n+$/, '');
}

export function dumpBareList(values) {
  return dumpYaml(values).replace(/\n+$/, '');
}

function usageText(prog, spec) {
  const lines = [`usage: ${prog} [--root <path>] <command> [<args>]`, '', 'commands:'];
  for (const [name, sub] of Object.entries(spec.subcommands)) {
    lines.push(`  ${name}  ${sub.help || ''}`);
  }
  return lines.join('\n') + '\n';
}

function flagNames(flag) {
  const names = [`--${flag.name}`];
  if (flag.arg === 'bool-opt') {
    names.push(`--no-${flag.name}`);
  }
  return names;
}

function findFlag(sub, token) {
  const name = token.split('=')[0];
  for (const flag of sub.flags) {
    if (flagNames(flag).includes(name)) {
      return [flag, name];
    }
  }
  return [null, name];
}

function flagDest(flag) {
  if (flag.dest) {
    return flag.dest;
  }
  return flag.name.replace(/-([a-zA-Z])/g, (m, c) => c.toUpperCase());
}

/**
 * The subcommand argument parser: the argparse semantics the control
 * utilities rely on — the optional `--root` global flag (the effective
 * value is the subcommand-level one, then the global one, mirroring the
 * argparse namespace behavior), per-subcommand flag sets with `--flag
 * value` / `--flag=value` forms, `--auto`/`--no-auto` boolean-optional
 * negation, `type=str.lower` flags, dash-to-camelCase flag destinations
 * (argparse turns dashes into underscores) and optional positionals. A
 * `--help` printout exits 0; a usage error is a CliUsageError (stderr +
 * exit 2).
 */
export function parseSubcommandArgs(argv, prog, spec) {
  let globalRoot = null;
  let i = 0;
  while (i < argv.length && argv[i].startsWith('-') && argv[i] !== '-' && argv[i] !== '--') {
    const token = argv[i];
    if (token === '--help' || token === '-h') {
      process.stdout.write(usageText(prog, spec));
      return { help: true, command: null, values: {} };
    }
    const eq = token.indexOf('=');
    const name = eq === -1 ? token : token.slice(0, eq);
    const inline = eq === -1 ? undefined : token.slice(eq + 1);
    if (name === '--root') {
      if (inline === undefined) {
        if (i + 1 >= argv.length) {
          throw new CliUsageError('argument --root: expected one argument');
        }
        globalRoot = argv[i + 1];
        i += 2;
      } else {
        globalRoot = inline;
        i += 1;
      }
    } else {
      throw new CliUsageError(`unrecognized arguments: ${token}`);
    }
  }
  if (i >= argv.length || argv[i].startsWith('-') && argv[i] !== '-') {
    throw new CliUsageError(`the following arguments are required: command`);
  }
  const command = argv[i];
  i += 1;
  const sub = spec.subcommands[command];
  if (!sub) {
    throw new CliUsageError(`argument command: invalid choice: '${command}'`);
  }
  const subValues = {};
  const raw = {};
  const positionals = [];
  let onlyPositionals = false;
  while (i < argv.length) {
    const token = argv[i];
    if (!onlyPositionals && token === '--') {
      onlyPositionals = true;
      i += 1;
      continue;
    }
    if (!onlyPositionals && token.startsWith('--')) {
      const [flag, name] = findFlag(sub, token);
      if (!flag) {
        throw new CliUsageError(`unrecognized arguments: ${token}`);
      }
      const eq = token.indexOf('=');
      const inline = eq === -1 ? undefined : token.slice(eq + 1);
      if (flag.arg === 'flag' || flag.arg === 'bool-opt') {
        if (name === `--no-${flag.name}`) {
          raw[flagDest(flag)] = false;
          i += 1;
          continue;
        }
        if (inline !== undefined) {
          throw new CliUsageError(`argument ${name}: ignored explicit argument '${inline}'`);
        }
        raw[flagDest(flag)] = true;
        i += 1;
      } else {
        let value;
        if (inline !== undefined) {
          value = inline;
          i += 1;
        } else {
          if (i + 1 >= argv.length) {
            throw new CliUsageError(`argument ${name}: expected one argument`);
          }
          value = argv[i + 1];
          i += 2;
        }
        if (flag.lower) {
          value = value.toLowerCase();
        }
        raw[flagDest(flag)] = value;
      }
      continue;
    }
    positionals.push(token);
    i += 1;
  }
  const missingFlags = [];
  for (const flag of sub.flags) {
    const dest = flagDest(flag);
    subValues[dest] = Object.hasOwn(raw, dest) ? raw[dest] : (flag.default !== undefined ? flag.default : null);
    if (flag.required && subValues[dest] === null) {
      missingFlags.push(`--${flag.name}`);
    }
  }
  if (positionals.length > sub.positionals.length) {
    throw new CliUsageError(`unrecognized arguments: ${positionals.join(' ')}`);
  }
  const missingPositionals = [];
  for (const [index, positional] of sub.positionals.entries()) {
    if (index < positionals.length) {
      subValues[positional.name] = positionals[index];
    } else if (positional.required) {
      missingPositionals.push(positional.name);
    } else {
      subValues[positional.name] = null;
    }
  }
  const missing = [...missingFlags, ...missingPositionals];
  if (missing.length > 0) {
    throw new CliUsageError(`the following arguments are required: ${missing.join(', ')}`);
  }
  subValues.root = subValues.root !== null && subValues.root !== undefined ? subValues.root : globalRoot;
  return { help: false, command, values: subValues };
}

/**
 * The CLI entry wrapper: the main function returns the exit code (0, 1 or
 * 2); a CorpusError or a usage error prints `error: ...` to stderr and
 * exits 2; any other error reports the failure and exits 1.
 */
export function runCli(main) {
  Promise.resolve().then(() => main(process.argv.slice(2))).then(
    (code) => {
      process.exitCode = code === undefined || code === null ? 0 : code;
    },
    (e) => {
      if (e instanceof CorpusError || e instanceof CliUsageError) {
        process.stderr.write(`error: ${e.message}\n`);
        process.exitCode = 2;
      } else {
        process.stderr.write(`${e && e.stack ? e.stack : String(e)}\n`);
        process.exitCode = 1;
      }
    }
  );
}
