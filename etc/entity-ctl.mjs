#!/usr/bin/env node
import { resolve as resolvePath } from 'node:path';

import { CachingFileSource } from '../lib/file-source.mjs';
import { NodeFileSource } from '../lib/node-file-source.mjs';
import * as wc from '../lib/wiki-corpus.mjs';
import {
  dumpBareList,
  dumpExpanded,
  normalizeFormat,
  parseSubcommandArgs,
  runCli,
  scriptRoot,
  writeOut,
} from './cli-common.mjs';

let ROOT = scriptRoot();

const source = new CachingFileSource(new NodeFileSource());

function loadWikis() {
  return wc.loadWikis(source, ROOT);
}

function resolveFile(value) {
  return wc.resolveFilePath(source, ROOT, value);
}

const SPEC = {
  subcommands: {
    expand: {
      help: 'print an entity, or an item of a --file, with its collected schema stack and parameter values',
      flags: [
        { name: 'format', arg: 'value', default: 'yaml', lower: true },
        { name: 'wiki', arg: 'value', default: null },
        { name: 'file', arg: 'value', default: null },
        { name: 'root', arg: 'value', default: null },
      ],
      positionals: [{ name: 'entity', required: true }],
    },
    get_classes: {
      help: "print the transitive superclass names of an entity (until 'entity') as a sorted array",
      flags: [
        { name: 'format', arg: 'value', default: 'yaml', lower: true },
        { name: 'wiki', arg: 'value', default: null },
        { name: 'file', arg: 'value', default: null },
        { name: 'root', arg: 'value', default: null },
      ],
      positionals: [{ name: 'entity', required: true }],
    },
    is_class: {
      help: 'print {"isClass": bool}: whether the entity is a class (true) or an instance (false)',
      flags: [
        { name: 'format', arg: 'value', default: 'yaml', lower: true },
        { name: 'wiki', arg: 'value', default: null },
        { name: 'file', arg: 'value', default: null },
        { name: 'root', arg: 'value', default: null },
      ],
      positionals: [{ name: 'entity', required: true }],
    },
    get_relations: {
      help: "print the entity's effective outgoing relations: a mapping of relation type to range entity name",
      flags: [
        { name: 'format', arg: 'value', default: 'yaml', lower: true },
        { name: 'wiki', arg: 'value', default: null },
        { name: 'file', arg: 'value', default: null },
        { name: 'root', arg: 'value', default: null },
      ],
      positionals: [{ name: 'entity', required: true }],
    },
    diff: {
      help: 'diff the expanded essentialAttributes / accidentalAttributes and own meta of two entities: left / right / common',
      flags: [
        { name: 'format', arg: 'value', default: 'yaml', lower: true },
        { name: 'wiki', arg: 'value', default: null },
        { name: 'left-file', arg: 'value', default: null },
        { name: 'right-file', arg: 'value', default: null },
        { name: 'root', arg: 'value', default: null },
      ],
      positionals: [
        { name: 'left', required: true },
        { name: 'right', required: true },
      ],
    },
  },
};

function cmdExpand(args) {
  const wikis = loadWikis();
  const fileItems = args.file !== null ? wc.loadFileItems(source, resolveFile(args.file)) : null;
  const ctx = wc.makeCorpusContext(source, ROOT, wikis);
  const data = wc.buildExpanded(ctx, args.entity, args.wiki, fileItems);
  writeOut(dumpExpanded(data, normalizeFormat(args.format)));
  return 0;
}

function cmdGetClasses(args) {
  const wikis = loadWikis();
  let fileItems = null;
  if (args.file !== null) {
    wc.fileModePrimary(args.wiki, wikis);
    fileItems = wc.loadFileItems(source, resolveFile(args.file));
  }
  const ctx = wc.makeCorpusContext(source, ROOT, wikis);
  const names = wc.getClasses(ctx, args.entity, args.wiki, fileItems);
  const fmt = normalizeFormat(args.format);
  if (fmt === 'json') {
    writeOut(JSON.stringify(names, null, 2));
  } else {
    writeOut(dumpBareList(names));
  }
  return 0;
}

function cmdIsClass(args) {
  const wikis = loadWikis();
  let fileItems = null;
  if (args.file !== null) {
    wc.fileModePrimary(args.wiki, wikis);
    fileItems = wc.loadFileItems(source, resolveFile(args.file));
  }
  const ctx = wc.makeCorpusContext(source, ROOT, wikis);
  const result = wc.isClassResult(ctx, args.entity, args.wiki, fileItems);
  writeOut(dumpExpanded(result, normalizeFormat(args.format)));
  return 0;
}

function cmdGetRelations(args) {
  const wikis = loadWikis();
  let fileItems = null;
  if (args.file !== null) {
    wc.fileModePrimary(args.wiki, wikis);
    fileItems = wc.loadFileItems(source, resolveFile(args.file));
  }
  const ctx = wc.makeCorpusContext(source, ROOT, wikis);
  const result = wc.outgoingRelations(ctx, args.entity, args.wiki, fileItems);
  writeOut(dumpExpanded(result, normalizeFormat(args.format)));
  return 0;
}

function cmdDiff(args) {
  const wikis = loadWikis();
  const leftFileItems = args.leftFile !== null ? wc.loadFileItems(source, resolveFile(args.leftFile)) : null;
  const rightFileItems = args.rightFile !== null ? wc.loadFileItems(source, resolveFile(args.rightFile)) : null;
  const ctx = wc.makeCorpusContext(source, ROOT, wikis);
  const result = wc.entityDiff(ctx, args.left, args.right, args.wiki, leftFileItems, rightFileItems);
  writeOut(dumpExpanded(result, normalizeFormat(args.format)));
  return 0;
}

const COMMANDS = {
  expand: cmdExpand,
  get_classes: cmdGetClasses,
  is_class: cmdIsClass,
  get_relations: cmdGetRelations,
  diff: cmdDiff,
};

function main(argv) {
  const args = parseSubcommandArgs(argv, 'entity-ctl.mjs', SPEC);
  if (args.help) {
    return 0;
  }
  if (args.values.root !== null && args.values.root !== undefined) {
    ROOT = resolvePath(args.values.root);
  }
  return COMMANDS[args.command](args.values);
}

runCli(main);
