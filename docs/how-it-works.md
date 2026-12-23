[← Back to the README](../README.md)

# How it works

## Layout

```
bin/fxscaffold.js    reads the options, prints the result and the errors
src/generate.js      checks the input, builds the manifest, fills the templates, writes
templates/base/      files copied into every resource
templates/nui/       files added by --nui
test/                Node tests and a Lua script that runs generated resources
examples/            check script used by the tutorial
```

## One run

1. `bin/fxscaffold.js` parses the command line with `util.parseArgs`.
2. `renderResource` checks the name, then the framework.
3. It builds `fxmanifest.lua` from the options and reads the templates from `base`, plus `nui` with `--nui`.
4. It replaces the `{{placeholders}}`. The whole resource now exists in memory.
5. `createResource` creates `--out` if needed, then the resource folder.
6. It writes each file. If one fails, it removes the resource folder.

## Design decisions

- **No dependencies.** The package uses only Node's own modules, and the generated NUI has no build step.
- **Render first, write second.** An invalid name, framework or placeholder stops the run before anything is created.
- **Never overwrite.** The resource folder is created without `recursive`, so an existing path is an error, and files are written with the `wx` flag.
- **The manifest is code.** Its content depends on the options, which keeps the templates free of conditions.
- **Unknown placeholders are errors.** A typo in a template cannot reach a generated resource.
- **`AppConfig`, not `Config`.** rage-bridge's `config.lua` defines `Config` and is loaded into the same resource.
- **Event names come from `GetCurrentResourceName()`.** Two generated resources do not answer each other.
- **A notification fallback.** In standalone, the client posts to the native feed itself unless rage-bridge would use `ox_lib`, so it also works with older copies of rage-bridge, which showed nothing there.

## Safety and privacy

**The tool.** `bin/` and `src/` import only `node:fs`, `node:path`, `node:url` and `node:util`: there is no network code. It writes only under `--out`. A name cannot contain `/`, `\` or `.`, so it cannot point somewhere else.

**The generated resource.**

- `config/server.lua` is a server script and is not listed in `files`, so it is not meant to reach players. `config/shared.lua`, `client/`, `shared/`, `locales/` and `web/` are downloaded by them.
- The resource has no `.gitignore`. If you put a webhook or a token in `config/server.lua`, keep that file out of public repositories.
- The ping event takes no data from the client. The player is `source`.
- The cooldown covers the ping only. Give every new event its own.
- The command can be used by anyone.
- The demo sends the player's identifier back and shows it on screen. Remove that before real use: it would appear in screenshots and streams.
- With `ServerConfig.Debug`, identifiers are printed in the server console.
- The NUI writes texts with `textContent`, not as HTML.

## Extending it

**A new file in every resource.** Put it in `templates/base/` (or `templates/nui/`). All files there are read as UTF-8 text and copied, including hidden or temporary ones. A new script or page is **not** added to the manifest by itself: add it to `buildManifest` in `src/generate.js`.

**A new placeholder.** Add the key to `values` in `renderResource`, then write `{{key}}` in a template.

**A new option.** Add it to `parseArgs` and to `HELP` in `bin/fxscaffold.js`, then pass it to `createResource`.

**A new framework.** Add it to `FRAMEWORKS`, handle it in `buildManifest` and in the `useBridge` value, adjust the templates, and add a scenario to `test/fxscaffold.test.js` with its stand-ins in `test/harness.lua`.

## Tests

```bash
npm test
```

![Test run: 22 tests passing, none skipped, including ten that run generated resources in Lua](images/tests.svg)

| Tests | What they check |
|---|---|
| 1 | Invalid names and frameworks are refused |
| 1 | `web/` and `ui_page` appear only with `--nui` |
| 1 | No placeholder is left and the locales are valid JSON |
| 1 | An existing folder is not touched |
| 1 | The command line creates a resource and reports errors |
| 1 | An `--out` that is a file gives a message, not a stack trace |
| 1 | Other filesystem errors give a message too |
| 1 | Control characters in `--author` become spaces |
| 1 | Reserved names are reported as reserved |
| 1 | `engines` in `package.json` rules out Node without `util.parseArgs` |
| 10 | Generated resources run in Lua: standalone, and rage-bridge on standalone, QBCore, Qbox and ESX, each with and without NUI |
| 1 | With `ox_lib` and no framework, the notification follows rage-bridge's `Config.Notify` |
| 1 | `web/app.js` reacts to messages and posts to the resource |

Requirements:

- Node.js 18.13 or newer for the tests. The tool itself needs 18.3.
- `lua` (5.4) in the `PATH`. Without it the 11 Lua tests are skipped.
- A clone of [rage-bridge](https://github.com/hatingnights/rage-bridge) next to this one, or its path in `RAGE_BRIDGE_PATH`. Without it the 9 rage-bridge tests are skipped.

```powershell
$env:RAGE_BRIDGE_PATH = 'C:/projects/rage-bridge'; npm test
```

```bash
RAGE_BRIDGE_PATH=/c/projects/rage-bridge npm test
```

A skipped test is not a failure, so check the `skipped` line.

### The Lua script

```bash
lua test/harness.lua <resourceDir> <name> <framework> <nui> [rageBridgeDir] [notify]
```

`<framework>` is what the stand-ins pretend is running: `standalone`, `qb`, `qbx` or `esx`. `<nui>` is `true` or `false`. `rageBridgeDir` is required for a resource generated with `--framework rage-bridge`. With `notify` (`auto`, `ox_lib` or `framework`), the stand-ins also run `ox_lib` and set rage-bridge's `Config.Notify` to that value.

It is a smoke test with limits:

- It is not FiveM. Natives, events and framework objects are small stand-ins.
- Only one handler is kept per event name.
- The JSON stand-in reads flat `"key": "text"` pairs.
- Resource code sees only `assert`, `error`, `ipairs`, `pairs`, `print`, `select`, `setmetatable`, `tostring`, `tonumber`, `type`, `string`, `table` and `math`, plus the FiveM stand-ins. Code that uses `pcall`, `next` or `os` fails here even if it would run on a server.
- It expects the original behaviour: a command named like the resource, the identifier in the notification and, with NUI, the resource name as the title.

---

Next: [Troubleshooting →](troubleshooting.md)
