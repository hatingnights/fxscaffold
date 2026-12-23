[← Back to the README](../README.md)

# Reference

Everything here is taken from [`bin/fxscaffold.js`](../bin/fxscaffold.js), [`src/generate.js`](../src/generate.js) and [`templates/`](../templates).

- [Command line](#command-line)
- [Name rules](#name-rules)
- [Output folder](#output-folder)
- [Messages and exit codes](#messages-and-exit-codes)
- [Generated files](#generated-files)
- [The manifest](#the-manifest)
- [Placeholders](#placeholders)
- [The generated resource](#the-generated-resource)
- [JavaScript functions](#javascript-functions)

## Command line

```
fxscaffold <resource-name> [options]
```

From a clone, without installing: `node bin/fxscaffold.js <resource-name> [options]`. Needs Node.js 18.3 or newer.

| Option | Value | Default | What it does |
|---|---|---|---|
| `-f`, `--framework` | `standalone` or `rage-bridge` | `standalone` | How the resource identifies players and shows notifications |
| `-n`, `--nui` | none | off | Adds `web/` and the code that opens it |
| `-o`, `--out` | folder | `.` (current folder) | The resource is written to `<out>/<resource-name>` |
| `-a`, `--author` | text | `unknown` | `author` line of `fxmanifest.lua` |
| `-h`, `--help` | none | | Prints the help and creates nothing |
| `-v`, `--version` | none | | Prints the version and creates nothing |

Options are read with Node's `util.parseArgs`:

- `--framework rage-bridge`, `--framework=rage-bridge`, `-f rage-bridge` and `-frage-bridge` are the same.
- Short flags can be grouped: `-nf rage-bridge`.
- With a short option, do not use `=`: `-o=dir` creates a folder called `=dir`.
- A value that starts with `-` has to be written as `--author=-value`.
- If an option is repeated, the last one wins.
- `--` ends the options.
- `--help` takes priority over `--version`, and both ignore the resource name. An unknown option is still an error.

`--framework` and `--nui` are independent: all four combinations are valid.

## Name rules

The name is used for the folder, the manifest `name`, the chat command and the locale title.

| Rule | Detail |
|---|---|
| Length | 2 to 64 characters |
| First character | A lowercase letter, `a` to `z` |
| Other characters | Lowercase letters, digits, `_`, `-` |
| Reserved | `con`, `prn`, `aux`, `nul`, `com0` to `com9`, `lpt0` to `lpt9` |

The pattern is `^[a-z][a-z0-9_-]{1,63}$`. The reserved names are device names on Windows. They get [their own message](#messages-and-exit-codes).

The name is checked before the framework, and both are checked before anything is written.

## Output folder

- `--out` is resolved from the current folder. Missing parent folders are created.
- If `<out>/<resource-name>` already exists, as a folder or as a file, nothing is changed.
- If writing one of the files fails, the new resource folder is removed.
- Files are written as UTF-8. Template line endings follow your checkout of this repository; `fxmanifest.lua` is built in code with `LF`.
- `--author` goes into a single-quoted Lua string: `\` and `'` are escaped, and line breaks and other control characters become spaces.

## Messages and exit codes

On success the tool prints the full path, the files in sorted order and what to add to `server.cfg`, then exits with `0`.

```
Created C:\FXServer\server-data\resources\rage_garage
  README.md
  client/main.lua
  config/server.lua
  config/shared.lua
  fxmanifest.lua
  locales/en.json
  locales/it.json
  server/main.lua
  shared/utils.lua

Next: add "ensure rage_garage" to your server.cfg.
```

With `--framework rage-bridge` one more line follows: `Put "ensure rage-bridge" before it (and after your framework).`

Usage errors go to standard error, start with `fxscaffold:`, end with `Run "fxscaffold --help" for usage.` and exit with `1`:

| Message | Cause |
|---|---|
| `Missing resource name.` | No name given |
| `Invalid resource name "X". Use 2-64 characters: …` | See [Name rules](#name-rules) |
| `Invalid resource name "X". It is a reserved device name on Windows.` | A [reserved name](#name-rules) such as `con` |
| `Unknown framework "X". Choose: standalone, rage-bridge.` | Wrong `--framework` value |
| `Too many arguments: a b` | More than one name |
| `"<path>" already exists. Nothing was changed.` | The target exists |
| `Cannot create the output folder "<path>": it, or part of its path, is a file. Nothing was changed.` | `--out` is a file or goes through one |
| `Unknown option '--x'. …` | From Node's parser |
| `Option '-f, --framework <value>' argument missing` | From Node's parser |
| `Option '-a' argument is ambiguous. …` | The value starts with `-` |
| `Option '-n, --nui' does not take an argument` | For example `--nui=true` |
| `Cannot create the resource: ENOENT: …` | The system refused a file or folder, for example a drive that does not exist |

Any other failure is a bug: Node prints a stack trace and exits with `1`.

## Generated files

| File | Loaded by | Source | Purpose |
|---|---|---|---|
| `fxmanifest.lua` | FiveM | built in code | Lists scripts and files |
| `README.md` | nobody | `templates/base` | Install notes, in Italian |
| `config/shared.lua` | client and server | `templates/base` | `AppConfig`, public settings |
| `config/server.lua` | server | `templates/base` | `ServerConfig`, server settings and secrets |
| `shared/utils.lua` | client and server | `templates/base` | Translations and rate limit |
| `client/main.lua` | client | `templates/base` | Command, notification, NUI handling |
| `server/main.lua` | server | `templates/base` | Ping event, player identifier, cooldown |
| `locales/en.json` | client (read at run time) | `templates/base` | English texts |
| `locales/it.json` | client (read at run time) | `templates/base` | Italian texts |
| `web/index.html` | NUI | `templates/nui`, only with `--nui` | Hidden panel: title, result line, two buttons |
| `web/style.css` | NUI | `templates/nui`, only with `--nui` | Panel style on a transparent page |
| `web/app.js` | NUI | `templates/nui`, only with `--nui` | Reacts to messages, calls the client back |

Without `--nui` there are 9 files, with it 12.

## The manifest

Every manifest has `fx_version 'cerulean'`, `game 'gta5'`, `name`, `author` and `version '1.0.0'`. It has no `lua54` line.

| Section | Always | Added by `--framework rage-bridge` (listed first) | Added by `--nui` |
|---|---|---|---|
| `shared_scripts` | `config/shared.lua`, `shared/utils.lua` | `@rage-bridge/config.lua`, `@rage-bridge/shared/bridge.lua` | |
| `client_scripts` | `client/main.lua` | `@rage-bridge/client/client.lua` | |
| `server_scripts` | `config/server.lua`, `server/main.lua` | `@rage-bridge/server/server.lua` | |
| `files` | `locales/*.json` | | `web/index.html`, `web/style.css`, `web/app.js` |
| `ui_page` | | | `web/index.html` |
| `dependency` | | `rage-bridge` | |

## Placeholders

Templates contain `{{key}}` markers that are replaced while generating. The manifest does not use them.

| Placeholder | Value | Used in |
|---|---|---|
| `{{name}}` | The resource name | `README.md`, `config/shared.lua`, both locales, `web/index.html` |
| `{{framework}}` | `standalone` or `rage-bridge` | `README.md` |
| `{{useBridge}}` | `true` with `rage-bridge`, else `false` | `config/shared.lua` |
| `{{useNui}}` | `true` with `--nui`, else `false` | `config/shared.lua` |
| `{{nuiNote}}` | `apre l’interfaccia` with `--nui`, else `chiede i tuoi dati al server` | `README.md` |

A `{{word}}` that is not in this list stops the generation with `Unknown template placeholder`.

## The generated resource

What the code does, shown for a resource called `rage_garage`. It has been run with stand-ins for the FiveM functions, not on a FiveM server.

### Settings

| Setting | File | Default | Meaning |
|---|---|---|---|
| `AppConfig.Locale` | `config/shared.lua` | `'it'` | Which file in `locales/` to load |
| `AppConfig.Command` | `config/shared.lua` | the resource name | Chat command |
| `AppConfig.CooldownMs` | `config/shared.lua` | `1000` | Minimum time between two accepted requests of a player |
| `AppConfig.UseBridge` | `config/shared.lua` | from `--framework` | Use `RageBridge` for identifier and notification |
| `AppConfig.UseNui` | `config/shared.lua` | from `--nui` | The command opens the panel |
| `ServerConfig.Debug` | `config/server.lua` | `false` | Print `[rage_garage] ping from <id> (<identifier>)` |

`UseBridge` and `UseNui` match the manifest. Changing them by hand breaks the resource.

### Command and events

| Name | Side | What it does |
|---|---|---|
| `/rage_garage` | client | Without NUI, pings the server. With NUI, opens the panel. Not restricted |
| `rage_garage:server:ping` | server | No arguments. Uses `source`, applies the cooldown, answers with the identifier |
| `rage_garage:client:pong` | client | Shows the notification and, if the panel is open, writes it there |
| `playerDropped` | server | Forgets the player's cooldown |
| `onResourceStop` | client, NUI only | Closes the panel and releases the cursor |

Event names are built from `GetCurrentResourceName()`, so they follow the folder name.

The identifier is `GetPlayerIdentifierByType(src, 'license')` in standalone and `RageBridge.GetIdentifier(src)` with rage-bridge. If it is missing, `?` is shown.

A request inside the cooldown is dropped without a reply.

### Notifications

With rage-bridge, `RageBridge.Notify` is used when a framework was detected, or when `ox_lib` is started and rage-bridge's `Config.Notify` is not `'framework'`. In every other case the resource posts to the native GTA feed.

### NUI

| Direction | Name | Payload |
|---|---|---|
| Lua → page | `open` | `title`, `ping`, `close` (translated texts) |
| Lua → page | `result` | `text` |
| Lua → page | `close` | none |
| page → Lua | `ping` callback | empty object; replies `{ ok: true }` |
| page → Lua | `close` callback | empty object; replies `{ ok: true }` |

Opening the panel calls `SetNuiFocus(true, true)`. `Escape` and the close button call the `close` callback.

### Translations

Both locale files have the keys `title`, `button_ping`, `button_close` and `pong` (with one `%s` for the identifier).

### Helpers in `shared/utils.lua`

| Function | Returns |
|---|---|
| `Utils.L(key, ...)` | The text for `key`, formatted with the extra arguments; `key` itself if it is not found |
| `Utils.RateLimit(windowMs)` | Two functions: `allow(id)` → boolean, and `forget(id)` |

The locale file is read once, at the first call. If it is missing, `[<resource>] missing locales/<x>.json` is printed and keys are shown instead of texts.

## JavaScript functions

`src/generate.js` is what the command line and the tests use.

| Export | What it does |
|---|---|
| `FRAMEWORKS` | `['standalone', 'rage-bridge']` |
| `validateName(name)` | Throws `ScaffoldError` if the name breaks the rules |
| `luaString(value)` | Escapes text for a single-quoted Lua string; control characters become spaces |
| `renderResource({ name, framework, nui, author })` | Returns a `Map` of relative path to content, without writing |
| `createResource({ outDir, name, framework, nui, author })` | Writes the files and returns `{ target, files }` |
| `ScaffoldError` | The error class for usage errors |

---

Next: [How it works →](how-it-works.md)
