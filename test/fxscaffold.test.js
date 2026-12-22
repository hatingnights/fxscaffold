import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import vm from 'node:vm';
import { createResource, renderResource, ScaffoldError } from '../src/generate.js';

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const CLI = path('../bin/fxscaffold.js');
const HARNESS = path('./harness.lua');
const BRIDGE = process.env.RAGE_BRIDGE_PATH ?? path('../../rage-bridge');
const hasLua = spawnSync('lua', ['-v']).status === 0;
const hasBridge = existsSync(join(BRIDGE, 'shared', 'bridge.lua'));

function tempDir(t) {
  const dir = mkdtempSync(join(tmpdir(), 'fxscaffold-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('rejects invalid names and frameworks', () => {
  for (const name of [undefined, '', 'a', '1abc', 'Upper', '../x', 'a b', 'con', "a'b"]) {
    assert.throws(() => renderResource({ name }), ScaffoldError, String(name));
  }
  assert.throws(() => renderResource({ name: 'demo', framework: 'esx' }), ScaffoldError);
});

test('nui files appear only with --nui', () => {
  assert.equal(renderResource({ name: 'demo' }).has('web/app.js'), false);
  const files = renderResource({ name: 'demo', nui: true });
  assert.ok(files.has('web/app.js'));
  assert.match(files.get('fxmanifest.lua'), /ui_page 'web\/index\.html'/);
});

test('no placeholder is left and locales are valid JSON', () => {
  for (const [name, content] of renderResource({ name: 'demo', nui: true })) {
    assert.doesNotMatch(content, /\{\{\w+\}\}/, name);
    if (name.endsWith('.json')) JSON.parse(content);
  }
});

test('never overwrites an existing folder', (t) => {
  const out = tempDir(t);
  mkdirSync(join(out, 'demo'));
  writeFileSync(join(out, 'demo', 'keep.txt'), 'mine');
  assert.throws(() => createResource({ name: 'demo', outDir: out }), /already exists/);
  assert.equal(readFileSync(join(out, 'demo', 'keep.txt'), 'utf8'), 'mine');
  assert.equal(existsSync(join(out, 'demo', 'fxmanifest.lua')), false);
});

test('CLI creates a resource and reports errors', (t) => {
  const out = tempDir(t);
  execFileSync(process.execPath, [CLI, 'demo', '--nui', '-o', out, '-a', "O'Neil"]);
  assert.match(readFileSync(join(out, 'demo', 'fxmanifest.lua'), 'utf8'), /author 'O\\'Neil'/);

  const again = spawnSync(process.execPath, [CLI, 'demo', '-o', out], { encoding: 'utf8' });
  assert.equal(again.status, 1);
  assert.match(again.stderr, /already exists/);

  const unknown = spawnSync(process.execPath, [CLI, 'demo', '--nope'], { encoding: 'utf8' });
  assert.equal(unknown.status, 1);
});

const scenarios = [
  ['standalone', 'standalone'],
  ...['standalone', 'qb', 'qbx', 'esx'].map((running) => ['rage-bridge', running]),
];

for (const [framework, running] of scenarios) {
  for (const nui of [false, true]) {
    const skip = !hasLua ? 'lua not installed' : framework === 'rage-bridge' && !hasBridge ? 'rage-bridge not found' : false;
    test(`resource runs: ${framework} on ${running}, nui=${nui}`, { skip }, (t) => {
      const out = tempDir(t);
      createResource({ name: 'demo', framework, nui, outDir: out, author: "O'Neil" });
      const result = spawnSync('lua', [HARNESS, join(out, 'demo'), 'demo', running, String(nui), BRIDGE], {
        encoding: 'utf8',
      });
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, /OK/);
    });
  }
}

test('NUI script reacts to messages and posts to the resource', () => {
  const elements = {};
  const listeners = {};
  const posted = [];
  const element = () => ({ hidden: true, textContent: '', on: {}, addEventListener(type, fn) { this.on[type] = fn; } });
  const context = {
    document: { getElementById: (id) => (elements[id] ??= element()) },
    window: { addEventListener: (type, fn) => { listeners[type] = fn; } },
    fetch: (url) => { posted.push(url); return Promise.resolve(); },
    GetParentResourceName: () => 'demo',
    console,
  };
  vm.runInNewContext(renderResource({ name: 'demo', nui: true }).get('web/app.js'), context);

  listeners.message({ data: { action: 'open', title: 'T', ping: 'P', close: 'C' } });
  assert.equal(elements.panel.hidden, false);
  assert.equal(elements.title.textContent, 'T');
  elements.ping.on.click();
  listeners.keydown({ key: 'Escape' });
  assert.deepEqual(posted, ['https://demo/ping', 'https://demo/close']);
  listeners.message({ data: { action: 'close' } });
  assert.equal(elements.panel.hidden, true);
});
