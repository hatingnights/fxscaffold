#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { createResource, ScaffoldError, FRAMEWORKS } from '../src/generate.js';

const HELP = `Usage: fxscaffold <resource-name> [options]

Options:
  -f, --framework <name>  ${FRAMEWORKS.join(' | ')} (default: standalone)
  -n, --nui               add a NUI (HTML/CSS/JS, no build step)
  -o, --out <dir>         destination folder (default: current folder)
  -a, --author <name>     author written in fxmanifest.lua
  -h, --help              show this help
  -v, --version           show the version

Example:
  fxscaffold rage_garage --framework rage-bridge --nui --out ./resources`;

try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      framework: { type: 'string', short: 'f', default: 'standalone' },
      nui: { type: 'boolean', short: 'n', default: false },
      out: { type: 'string', short: 'o', default: '.' },
      author: { type: 'string', short: 'a', default: 'unknown' },
      help: { type: 'boolean', short: 'h', default: false },
      version: { type: 'boolean', short: 'v', default: false },
    },
  });

  if (values.help) {
    console.log(HELP);
  } else if (values.version) {
    console.log(JSON.parse(readFileSync(new URL('../package.json', import.meta.url))).version);
  } else {
    if (positionals.length > 1) {
      throw new ScaffoldError(`Too many arguments: ${positionals.join(' ')}`);
    }
    const { target, files } = createResource({
      name: positionals[0],
      framework: values.framework,
      nui: values.nui,
      outDir: values.out,
      author: values.author,
    });
    console.log(`Created ${target}`);
    for (const file of files) console.log(`  ${file}`);
    console.log(`\nNext: add "ensure ${positionals[0]}" to your server.cfg.`);
    if (values.framework === 'rage-bridge') {
      console.log('Put "ensure rage-bridge" before it (and after your framework).');
    }
  }
} catch (error) {
  // System errors (missing drive, permissions, full disk) carry a syscall.
  if (error instanceof ScaffoldError || error.syscall || error.code?.startsWith('ERR_PARSE_ARGS')) {
    const prefix = error.syscall ? 'Cannot create the resource: ' : '';
    console.error(`fxscaffold: ${prefix}${error.message}\nRun "fxscaffold --help" for usage.`);
    process.exitCode = 1;
  } else {
    throw error;
  }
}
