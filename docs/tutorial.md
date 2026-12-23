[← Back to the README](../README.md)

# Tutorial

From an empty folder to a resource with a command of your own.

1. [What you need](#1-what-you-need)
2. [Get fxscaffold](#2-get-fxscaffold)
3. [Create a resource](#3-create-a-resource)
4. [Read the generated files](#4-read-the-generated-files)
5. [Run it without a server](#5-run-it-without-a-server)
6. [Change two settings](#6-change-two-settings)
7. [Add a command](#7-add-a-command)
8. [Check the change](#8-check-the-change)
9. [Install it into a server](#9-install-it-into-a-server)
10. [Try the other variants](#10-try-the-other-variants)

## 1. What you need

- **Node.js 18.3 or newer** and **git**.
- **Lua 5.4** (`lua` and `luac` in the `PATH`) for steps 5 and 8. You can skip those steps without it.
- A FiveM server for step 9.

The commands below are typed in PowerShell and use forward slashes, so they also work in Git Bash.

## 2. Get fxscaffold

```bash
git clone https://github.com/hatingnights/fxscaffold
cd fxscaffold
node bin/fxscaffold.js --version
```

```
1.0.0
```

There is nothing to install: the tool has no dependencies. Stay in this folder for the rest of the tutorial.

## 3. Create a resource

```bash
node bin/fxscaffold.js rage_garage --out ../fxdemo
```

```
Created C:\projects\fxdemo\rage_garage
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

The first line is the full path on your machine. The one above is an example.

The name becomes the folder name, the resource name and the chat command. It must start with a lowercase letter and use only lowercase letters, digits, `_` and `-` ([full rules](reference.md#name-rules)).

## 4. Read the generated files

### `fxmanifest.lua`

Tells FiveM which files to load, and on which side.

```lua
fx_version 'cerulean'
game 'gta5'

name 'rage_garage'
author 'unknown'
version '1.0.0'

shared_scripts {
    'config/shared.lua',
    'shared/utils.lua',
}

client_scripts {
    'client/main.lua',
}

server_scripts {
    'config/server.lua',
    'server/main.lua',
}

files {
    'locales/*.json',
}
```

Pass `--author "Your Name"` when you create the resource to fill in `author`.

### `config/shared.lua`

Settings read by both sides. Players can read this file.

```lua
AppConfig = {
    Locale = 'it',            -- file name in locales/
    Command = 'rage_garage',     -- chat command
    CooldownMs = 1000,        -- minimum time between two requests from a player
    UseBridge = false,
    UseNui = false,
}
```

`UseBridge` and `UseNui` record the options you generated with. Do not flip them by hand: the manifest and the files would not match.

### `config/server.lua`

Settings that only the server loads. Put webhooks and tokens here.

```lua
ServerConfig = {
    Debug = false,
}
```

### `shared/utils.lua`

Two helpers.

- `Utils.L(key, ...)` returns the text for `key` from `locales/<Locale>.json`, filling in `%s` with the extra arguments. An unknown key is returned as it is.
- `Utils.RateLimit(ms)` returns two functions: `allow(id)`, which is `true` at most once every `ms` milliseconds for each id, and `forget(id)`.

### `client/main.lua`

Registers the `/rage_garage` command. It sends `rage_garage:server:ping` to the server, waits for `rage_garage:client:pong` and shows the answer as a notification. The event names are built from `GetCurrentResourceName()`, so two generated resources do not collide.

### `server/main.lua`

Receives the ping. The player is taken from `source`, which the server sets, and the event carries no data from the client. It applies the cooldown, looks up the player's `license` identifier and sends it back. When the player leaves, `playerDropped` clears their cooldown.

### `locales/en.json` and `locales/it.json`

```json
{
  "title": "rage_garage",
  "button_ping": "Contact the server",
  "button_close": "Close",
  "pong": "The server recognised you: %s"
}
```

The default locale is **Italian** (`it`).

### `README.md`

A short install note for the resource, written in Italian.

## 5. Run it without a server

The repository has a script that loads a generated resource in plain Lua, with stand-ins for the FiveM functions, and runs the command once from client to server and back.

```bash
lua test/harness.lua ../fxdemo/rage_garage rage_garage standalone false
```

```
OK
```

The last two arguments are the framework the stand-ins pretend is running (`standalone`, `qb`, `qbx` or `esx`) and whether the resource has a NUI.

`OK` means that the manifest points to files that load, and that the command, the cooldown and the cooldown reset behave as written. It does not mean the resource works on a FiveM server.

## 6. Change two settings

Open `../fxdemo/rage_garage/config/shared.lua` and switch to English:

```lua
    Locale = 'en',            -- file name in locales/
```

Open `../fxdemo/rage_garage/config/server.lua` and turn on the log:

```lua
    Debug = true,
```

With `Debug` on, the server prints a line for every ping it accepts.

## 7. Add a command

You will add `/rage_garage_roll`: the client asks, the server picks a number from 1 to 100, the client shows it. The number is chosen on the server, so a modified client cannot choose it.

### The texts

Add a `roll` key to both locale files. Mind the comma after the `pong` line.

`locales/en.json`:

```json
{
  "title": "rage_garage",
  "button_ping": "Contact the server",
  "button_close": "Close",
  "pong": "The server recognised you: %s",
  "roll": "You rolled %s"
}
```

`locales/it.json`:

```json
{
  "title": "rage_garage",
  "button_ping": "Contatta il server",
  "button_close": "Chiudi",
  "pong": "Il server ti ha riconosciuto: %s",
  "roll": "Hai tirato %s"
}
```

### The server

In `server/main.lua`, add a second rate limit under the line that creates `allow` and `forget`:

```lua
local allowRoll, forgetRoll = Utils.RateLimit(AppConfig.CooldownMs)
```

Add the event, above the `playerDropped` handler:

```lua
-- The server picks the number; the client only asks for it.
RegisterNetEvent(RESOURCE .. ':server:roll', function()
    local src = source
    if not allowRoll(src) then return end
    TriggerClientEvent(RESOURCE .. ':client:roll', src, math.random(1, 100))
end)
```

Then change the existing `playerDropped` handler so it clears both cooldowns:

```lua
AddEventHandler('playerDropped', function()
    forget(source)
    forgetRoll(source)
end)
```

FiveM also accepts a second handler for `playerDropped`, but the test script keeps only one per event, so editing the existing one keeps step 8 meaningful.

### The client

In `client/main.lua`, add this at the end of the file. It has to come after `notify`, which is a local function.

```lua
RegisterCommand(AppConfig.Command .. '_roll', function()
    TriggerServerEvent(RESOURCE .. ':server:roll')
end, false)

RegisterNetEvent(RESOURCE .. ':client:roll', function(number)
    notify(Utils.L('roll', number))
end)
```

The `false` means anyone can use the command.

## 8. Check the change

First the syntax. `luac -p` prints nothing when the files are valid.

```bash
luac -p ../fxdemo/rage_garage/client/main.lua ../fxdemo/rage_garage/server/main.lua
```

Then check that the original command still works. The extra lines are the log you turned on.

```bash
lua test/harness.lua ../fxdemo/rage_garage rage_garage standalone false
```

```
[rage_garage] ping from 1 (license:abc)
[rage_garage] ping from 1 (license:abc)
[rage_garage] ping from 1 (license:abc)
OK
```

The harness does not know about your new command. [`examples/first-command/check.lua`](../examples/first-command/check.lua) does: it runs `/rage_garage_roll`, checks the number, the cooldown and the cooldown reset.

```bash
lua examples/first-command/check.lua ../fxdemo/rage_garage rage_garage
```

```
notification: You rolled 61
OK
```

Your number will be different.

## 9. Install it into a server

> fxscaffold and the resources it generates have **not been tested on a real FiveM server**. These are the usual steps for installing a resource. Keep an eye on the server console and on the client console (F8).

Copy the folder into your server's `resources` folder. Adjust the path to your installation. In PowerShell:

```powershell
Copy-Item -Recurse -Force ../fxdemo/rage_garage C:/FXServer/server-data/resources/
```

In Git Bash:

```bash
cp -r ../fxdemo/rage_garage /c/FXServer/server-data/resources/
```

Running the same command again after an edit overwrites the files in the server folder.

Add this line to `server.cfg`:

```cfg
ensure rage_garage
```

Restart the server, or type `refresh` and then `ensure rage_garage` in the server console. After later edits, `restart rage_garage` reloads it.

Join the server and type in the chat:

| Command | What the code is written to do |
|---|---|
| `/rage_garage` | Show a notification with your identifier |
| `/rage_garage_roll` | Show a notification with a number from 1 to 100 |

A second use within one second is ignored without a message. If something else happens, see [Troubleshooting](troubleshooting.md).

## 10. Try the other variants

**With an interface.** `--nui` adds a small panel in HTML, CSS and JavaScript, with no build step:

```bash
node bin/fxscaffold.js rage_hud --nui --out ../fxdemo
```

`/rage_hud` then opens the panel instead of pinging right away. The panel has a button that contacts the server and one that closes it; `Escape` closes it too.

**With ESX, QBCore or Qbox.** `--framework rage-bridge` generates a resource that uses [rage-bridge](https://github.com/hatingnights/rage-bridge) to identify the player and to show notifications:

```bash
node bin/fxscaffold.js rage_shop --framework rage-bridge --out ../fxdemo
```

In `server.cfg` the framework comes first, then `rage-bridge`, then your resource:

```cfg
ensure es_extended   # or qb-core / qbx_core
ensure rage-bridge
ensure rage_shop
```

The command you added in step 7 is written for `rage_garage`, but the code uses no fixed names, so it can be copied into either variant.

---

Next: [Reference →](reference.md)
