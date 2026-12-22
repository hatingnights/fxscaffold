<div align="center">

<img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=500&size=28&duration=3500&pause=1200&color=F97316&center=true&vCenter=true&width=700&lines=fxscaffold.;FiveM+Resource+Generator.;One+Command.+Ready+to+Run." />

<p>
  <img src="https://img.shields.io/badge/Node.js-18%2B-F97316?style=flat-square&logo=nodedotjs&logoColor=white" />
  <img src="https://img.shields.io/badge/FiveM-Lua%205.4-181818?style=flat-square" />
  <img src="https://img.shields.io/badge/License-MIT-5865F2?style=flat-square" />
</p>

</div>

<br />

## Overview

**fxscaffold** is a zero-dependency command line tool that creates a working **FiveM** resource with one command: manifest, client, server, shared config, translations and an optional NUI. It runs in `standalone` mode or on **ESX**, **QBCore** and **Qbox** through [rage-bridge](https://github.com/hatingnights/rage-bridge).

<br />

## Installation

Requires **Node.js 18** or newer.

```bash
git clone https://github.com/hatingnights/fxscaffold
cd fxscaffold
npm install -g .
```

Or run it without installing anything:

```bash
npx github:hatingnights/fxscaffold my_resource
```

<br />

## Usage

```bash
fxscaffold <resource-name> [options]

fxscaffold rage_garage
fxscaffold rage_garage --framework rage-bridge --nui --out path/to/resources
```

| Option | Default | Description |
|---|---|---|
| `-f, --framework` | `standalone` | `standalone` or `rage-bridge` |
| `-n, --nui` | off | Adds an HTML/CSS/JS interface, no build step |
| `-o, --out` | current folder | Destination folder |
| `-a, --author` | `unknown` | Author written in `fxmanifest.lua` |
| `-h, --help` | | Shows the help |
| `-v, --version` | | Shows the version |

Names use lowercase letters, digits, `_` and `-` (2 to 64 characters). An existing folder is **never** overwritten.

<br />

## What You Get

```
rage_garage/
├── fxmanifest.lua
├── README.md
├── config/
│   ├── shared.lua      public values
│   └── server.lua      secrets, never sent to the client
├── client/main.lua
├── server/main.lua
├── shared/utils.lua    translations and rate limit
├── locales/            it.json, en.json
└── web/                only with --nui
    ├── index.html
    ├── style.css
    └── app.js
```

The generated `/<resource-name>` command works out of the box and performs a client → server → client round trip:

- the player is identified **server side**, nothing sent by the client is trusted
- a per-player cooldown, cleared when the player leaves
- translations (`it`, `en`)
- with `--nui`: focus handling, `Escape` to close and cleanup when the resource stops

<br />

## Using rage-bridge

1. Put [rage-bridge](https://github.com/hatingnights/rage-bridge) in your `resources` folder.
2. Generate the resource with `--framework rage-bridge`.
3. In `server.cfg`, start your framework, then `rage-bridge`, then your resource.

```cfg
ensure es_extended   # or qb-core / qbx_core
ensure rage-bridge
ensure rage_garage
```

The generated manifest includes the bridge scripts with `@rage-bridge/...`, so `RageBridge` is available inside your resource.

<br />

## Tests

```bash
npm test
```

Every generated variant is loaded in **Lua 5.4** with stand-ins for the FiveM natives and frameworks.

- `lua` must be in the `PATH`, otherwise the runtime tests are skipped.
- The `rage-bridge` scenarios expect the repository next to this one, or in `RAGE_BRIDGE_PATH`.

The stand-ins do not replace a test on a real FiveM server.

<br />

---

<div align="center">

<sub>Designed & developed by hatingnights · Rage Studios · MIT License</sub>

</div>
