[← Back to the README](../README.md)

# Troubleshooting

- [Creating a resource](#creating-a-resource)
- [The generated resource](#the-generated-resource)
- [Tests](#tests)
- [Questions](#questions)

## Creating a resource

### `fxscaffold` is not recognised

The command exists only after `npm install -g .`. From a clone you can always run `node bin/fxscaffold.js <name>`.

### `fxscaffold: Invalid resource name "My_Resource". …`

Use lowercase letters, digits, `_` and `-`, start with a letter, 2 to 64 characters.

### `fxscaffold: Invalid resource name "con". It is a reserved device name on Windows.`

Windows reserves `con`, `prn`, `aux`, `nul`, `com0`–`com9` and `lpt0`–`lpt9`. Pick another name.

### `fxscaffold: "<path>" already exists. Nothing was changed.`

The tool never overwrites. Pick another name or `--out`, or move the old folder away yourself.

### `fxscaffold: Unknown framework "esx". Choose: standalone, rage-bridge.`

ESX, QBCore and Qbox are reached through rage-bridge: use `--framework rage-bridge`.

### `fxscaffold: Cannot create the output folder "<path>": it, or part of its path, is a file. …`

`--out` points to a file, or goes through one. Give it a folder.

### `fxscaffold: Cannot create the resource: …`

The system refused a file or folder. The rest of the message says why and which path, for example `ENOENT` for a drive that does not exist. Check `--out`.

### The resource ended up in a strange folder

In Git Bash, backslashes in an unquoted path are removed: `--out C:\FXServer\resources` becomes `C:FXServerresources`. Quote the path or use forward slashes:

```bash
node bin/fxscaffold.js rage_garage --out "C:/FXServer/server-data/resources"
```

A folder called `=something` comes from `-o=something`. Write `-o something` or `--out=something`.

### An error about `parseArgs` when starting

`util.parseArgs` was added in Node 18.3. Update Node.

## The generated resource

These come from reading the code and running it with stand-ins. Nothing here was observed on a FiveM server.

### The texts are in Italian

The default locale is `it`. Set `Locale = 'en'` in `config/shared.lua` and restart the resource. The generated `README.md` is always in Italian.

### The notification shows `pong`, or the panel shows `title`

The key was not found. Either the console shows

```
[rage_garage] missing locales/de.json
```

because `Locale` names a file that does not exist, or the key is missing from the file that does. A new locale file needs the same keys as `en.json`.

### Nothing happens the second time

Requests closer than `CooldownMs` (1000 ms) are dropped without a message.

### `attempt to index a nil value (global 'RageBridge')`

`UseBridge` was set to `true` in a resource generated without rage-bridge. Set it back, or generate again with `--framework rage-bridge`.

### The cursor appears but there is no panel

`UseNui` was set to `true` in a resource generated without `--nui`, so there is no page to close it from. Set `UseNui = false` again and run `restart <name>` in the server console: the running copy releases the cursor when it stops. To get a panel, generate with `--nui`.

### I renamed the folder and the command is still the old name

Events follow the folder name, but the command, the locale titles, the manifest `name` and the README keep the name you generated with. Change `AppConfig.Command` and the titles, or generate again.

### With rage-bridge, the identifier is a `license:` value

rage-bridge did not find a framework when your resource started, or found no player. In `server.cfg`, start the framework before your resource:

```cfg
ensure es_extended   # or qb-core / qbx_core
ensure rage-bridge
ensure rage_garage
```

The folder of the bridge must be called `rage-bridge`: the manifest refers to `@rage-bridge/…`.

### With rage-bridge, no notification appears

- rage-bridge uses `Config.Framework = 'custom'` and `Config.Custom.Client.Notify` is still the empty default. Fill it in.
- The resource was generated before the template respected `Config.Notify = 'framework'`: with no framework and `ox_lib` started it shows nothing. Set `Config.Notify = 'auto'`, or copy `notify` from a newly generated `client/main.lua`.

## Tests

### Tests are skipped

`lua not installed`: put `lua` in the `PATH`. `rage-bridge not found`: clone it next to this repository or set `RAGE_BRIDGE_PATH`.

### The harness fails after I changed a resource

| Message | Cause |
|---|---|
| `command not registered` | `AppConfig.Command` no longer equals the resource name |
| `attempt to call a nil value (global 'pcall')` (or another name) | The harness [does not provide](how-it-works.md#the-lua-script) that function |
| `wrong identifier: …` | The notification no longer contains the identifier, or the locale was not found |
| `attempt to concatenate a nil value (upvalue 'bridgeDir')` | A rage-bridge resource needs the bridge folder as fifth argument |

## Questions

**Has it been tested on a real FiveM server?** No. The tests run the generated Lua with stand-ins.

**Does the tool connect to anything?** No. Installing it with `npx` or `git clone` downloads it from GitHub; running it does not use the network.

**Can I regenerate on top of an existing resource, for example to add `--nui`?** No. Generate into another `--out` and copy over what you need: `web/`, the manifest and `config/shared.lua`, keeping your own changes.

**Does it run on Linux or macOS?** It uses nothing specific to Windows, but it has only been checked on Windows.

---

Next: [Back to the README →](../README.md)
