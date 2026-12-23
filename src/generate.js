import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const TEMPLATES = join(dirname(fileURLToPath(import.meta.url)), '..', 'templates');

export const FRAMEWORKS = ['standalone', 'rage-bridge'];

const NAME_PATTERN = /^[a-z][a-z0-9_-]{1,63}$/;
const WINDOWS_RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)$/;

export class ScaffoldError extends Error {}

export function validateName(name) {
  if (!name) throw new ScaffoldError('Missing resource name.');
  if (WINDOWS_RESERVED.test(name)) {
    throw new ScaffoldError(`Invalid resource name "${name}". It is a reserved device name on Windows.`);
  }
  if (!NAME_PATTERN.test(name)) {
    throw new ScaffoldError(
      `Invalid resource name "${name}". Use 2-64 characters: lowercase letters, digits, "_" or "-", starting with a letter.`,
    );
  }
}

/** Escapes a value that goes inside a single-quoted Lua string. Control characters become spaces. */
export function luaString(value) {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r\n|[\x00-\x1f\x7f]/g, ' ');
}

function lines(list) {
  return list.map((item) => `    '${item}',`).join('\n');
}

function buildManifest({ name, framework, nui, author }) {
  const bridge = framework === 'rage-bridge';
  const shared = [
    ...(bridge ? ['@rage-bridge/config.lua', '@rage-bridge/shared/bridge.lua'] : []),
    'config/shared.lua',
    'shared/utils.lua',
  ];
  const client = [...(bridge ? ['@rage-bridge/client/client.lua'] : []), 'client/main.lua'];
  const server = [
    ...(bridge ? ['@rage-bridge/server/server.lua'] : []),
    'config/server.lua',
    'server/main.lua',
  ];
  const files = ['locales/*.json', ...(nui ? ['web/index.html', 'web/style.css', 'web/app.js'] : [])];

  const out = [
    "fx_version 'cerulean'",
    "game 'gta5'",
    '',
    `name '${name}'`,
    `author '${luaString(author)}'`,
    "version '1.0.0'",
    '',
    `shared_scripts {\n${lines(shared)}\n}`,
    '',
    `client_scripts {\n${lines(client)}\n}`,
    '',
    `server_scripts {\n${lines(server)}\n}`,
    '',
  ];
  if (nui) out.push("ui_page 'web/index.html'", '');
  out.push(`files {\n${lines(files)}\n}`, '');
  if (bridge) out.push("dependency 'rage-bridge'", '');
  return out.join('\n');
}

function listTemplates(root, prefix = '') {
  return readdirSync(join(root, prefix), { withFileTypes: true }).flatMap((entry) => {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    return entry.isDirectory() ? listTemplates(root, rel) : [rel];
  });
}

/** Returns a Map of relative path -> file content, without touching the disk. */
export function renderResource({ name, framework = 'standalone', nui = false, author = 'unknown' }) {
  validateName(name);
  if (!FRAMEWORKS.includes(framework)) {
    throw new ScaffoldError(`Unknown framework "${framework}". Choose: ${FRAMEWORKS.join(', ')}.`);
  }

  const values = {
    name,
    useBridge: String(framework === 'rage-bridge'),
    useNui: String(nui),
    framework,
    nuiNote: nui ? 'apre l’interfaccia' : 'chiede i tuoi dati al server',
  };
  const fill = (text) =>
    text.replace(/\{\{(\w+)\}\}/g, (match, key) => {
      if (!(key in values)) throw new Error(`Unknown template placeholder ${match}`);
      return values[key];
    });

  const output = new Map([['fxmanifest.lua', buildManifest({ name, framework, nui, author })]]);
  for (const set of ['base', ...(nui ? ['nui'] : [])]) {
    const root = join(TEMPLATES, set);
    for (const rel of listTemplates(root)) {
      output.set(rel, fill(readFileSync(join(root, rel), 'utf8')));
    }
  }
  return output;
}

/** Writes the resource to <outDir>/<name>. Never overwrites an existing path. */
export function createResource({ outDir = '.', ...options }) {
  const files = renderResource(options);
  const target = resolve(outDir, options.name);
  try {
    mkdirSync(resolve(outDir), { recursive: true });
  } catch (error) {
    if (error.code === 'EEXIST' || error.code === 'ENOTDIR') {
      throw new ScaffoldError(
        `Cannot create the output folder "${resolve(outDir)}": it, or part of its path, is a file. Nothing was changed.`,
      );
    }
    throw error;
  }
  try {
    mkdirSync(target);
  } catch (error) {
    if (error.code === 'EEXIST') {
      throw new ScaffoldError(`"${target}" already exists. Nothing was changed.`);
    }
    throw error;
  }

  try {
    for (const [rel, content] of files) {
      const path = join(target, rel);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, content, { encoding: 'utf8', flag: 'wx' });
    }
  } catch (error) {
    rmSync(target, { recursive: true, force: true });
    throw error;
  }
  return { target, files: [...files.keys()].sort() };
}
