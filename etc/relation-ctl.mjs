#!/usr/bin/env node
import { resolve as resolvePath } from 'node:path';

import { CachingFileSource } from '../lib/file-source.mjs';
import { NodeFileSource } from '../lib/node-file-source.mjs';
import * as wc from '../lib/wiki-corpus.mjs';
import {
  dumpDiff,
  normalizeFormat,
  parseSubcommandArgs,
  runCli,
  scriptRoot,
  writeOut,
} from './cli-common.mjs';

let ROOT = scriptRoot();

const source = new CachingFileSource(new NodeFileSource());

const SPEC = {
  subcommands: {
    diff: {
      help: 'diff the expanded values of two relation items: left / right / common',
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

function cmdDiff(args) {
  const wikis = wc.loadWikis(source, ROOT);
  const leftFileItems = args.leftFile !== null
    ? wc.loadFileItems(source, wc.resolveFilePath(source, ROOT, args.leftFile))
    : null;
  const rightFileItems = args.rightFile !== null
    ? wc.loadFileItems(source, wc.resolveFilePath(source, ROOT, args.rightFile))
    : null;
  const ctx = wc.makeCorpusContext(source, ROOT, wikis);
  const result = wc.relationDiff(ctx, args.left, args.right, args.wiki, leftFileItems, rightFileItems);
  writeOut(dumpDiff(result, normalizeFormat(args.format)));
  return 0;
}

const COMMANDS = {
  diff: cmdDiff,
};

function main(argv) {
  const args = parseSubcommandArgs(argv, 'relation-ctl.mjs', SPEC);
  if (args.help) {
    return 0;
  }
  if (args.values.root !== null && args.values.root !== undefined) {
    ROOT = resolvePath(args.values.root);
  }
  return COMMANDS[args.command](args.values);
}

runCli(main);
