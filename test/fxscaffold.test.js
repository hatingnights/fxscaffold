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

test('CLI explains an --out that is a file, without a stack trace', (t) => {
  const dir = tempDir(t);
  const file = join(dir, 'afile');
  writeFileSync(file, 'mine');
  for (const out of [file, join(file, 'sub')]) {
    const result = spawnSync(process.execPath, [CLI, 'demo', '-o', out], { encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /^fxscaffold: Cannot create the output folder .+ is a file/);
    assert.doesNotMatch(result.stderr, /^\s+at /m);
  }
  assert.equal(readFileSync(file, 'utf8'), 'mine');
});

test('CLI reports other filesystem errors without a stack trace', (t) => {
  // A path component this long is refused on every system.
  const out = join(tempDir(t), 'x'.repeat(300));
  const result = spawnSync(process.execPath, [CLI, 'demo', '-o', out], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /^fxscaffold: Cannot create the resource: E[A-Z]+: /);
  assert.doesNotMatch(result.stderr, /^\s+at /m);
});

test('control characters in the author cannot break the manifest', () => {
  const author = 'Zoë\ra\nb\r\nc\td\0e\x1bf\x7fg';
  const manifest = renderResource({ name: 'demo', author }).get('fxmanifest.lua');
  assert.equal(manifest.split('\n').find((line) => line.startsWith('author ')), "author 'Zoë a b c d e f g'");
});

test('says when a name is reserved on Windows', () => {
  for (const name of ['con', 'prn', 'aux', 'nul', 'com1', 'lpt9']) {
    assert.throws(() => renderResource({ name }), { constructor: ScaffoldError, message: /reserved/ }, name);
  }
  assert.throws(() => renderResource({ name: 'Upper' }), (error) => !error.message.includes('reserved'));
});

test('engines rules out Node versions without util.parseArgs', () => {
  const { engines } = JSON.parse(readFileSync(path('../package.json'), 'utf8'));
  const [, major, minor = '0'] = engines.node.match(/^>=(\d+)(?:\.(\d+))?/);
  assert.ok(Number(major) > 18 || (Number(major) === 18 && Number(minor) >= 3), `engines.node is ${engines.node}`);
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

const noBridge = !hasLua ? 'lua not installed' : !hasBridge ? 'rage-bridge not found' : false;
test('with ox_lib and no framework, the notification follows Config.Notify', { skip: noBridge }, (t) => {
  const out = tempDir(t);
  createResource({ name: 'demo', framework: 'rage-bridge', outDir: out });
  for (const mode of ['auto', 'ox_lib', 'framework']) {
    const args = [HARNESS, join(out, 'demo'), 'demo', 'standalone', 'false', BRIDGE, mode];
    const result = spawnSync('lua', args, { encoding: 'utf8' });
    assert.equal(result.status, 0, `Config.Notify='${mode}': ${result.stderr}`);
  }
});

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
