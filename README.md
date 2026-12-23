<div align="center">

<img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=500&size=28&duration=3500&pause=1200&color=F97316&center=true&vCenter=true&width=700&lines=fxscaffold.;FiveM+Resource+Generator.;One+Command.+Full+Skeleton." alt="fxscaffold: FiveM resource generator" />

<p>
  <img src="https://img.shields.io/badge/Node.js-18.3%2B-F97316?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js 18.3 or newer" />
  <img src="https://img.shields.io/badge/FiveM-Lua%205.4-181818?style=flat-square" alt="FiveM, Lua 5.4" />
  <img src="https://img.shields.io/badge/License-MIT-5865F2?style=flat-square" alt="MIT License" />
</p>

</div>

<br />

## Overview

**fxscaffold** is a command line tool that creates the skeleton of a **FiveM** resource with one command: manifest, client, server, config, translations and an optional NUI. The generated resource runs in `standalone` mode, or on **ESX**, **QBCore** and **Qbox** through [rage-bridge](https://github.com/hatingnights/rage-bridge). The tool has no dependencies.

<br />

## Showcase

A standalone resource, without an interface:

![Terminal: fxscaffold rage_garage creates nine files: README, manifest, client, server, two config files, utilities and two locales](docs/images/generate-standalone.svg)

With `--nui` and `--framework rage-bridge`:

![Terminal: the same command with rage-bridge and NUI creates twelve files, adding web/app.js, web/index.html and web/style.css](docs/images/generate-nui.svg)

The panel that `--nui` generates:

<img src="docs/images/nui-panel.png" width="500" alt="Dark panel titled rage_garage with the text 'The server recognised you' followed by a made-up license identifier, an orange 'Contact the server' button and a grey 'Close' button" />

<sub>The generated page in a desktop browser, not in game, with `Locale = 'en'`. The messages come from the generated Lua run with stand-ins; the identifier is made up.</sub>

<br />

## Quick Start

Requires **Node.js 18.3** or newer.

```bash
git clone https://github.com/hatingnights/fxscaffold
cd fxscaffold
node bin/fxscaffold.js rage_garage --out ../resources
```

To get the `fxscaffold` command everywhere, run `npm install -g .` in the clone. Without cloning:

```bash
npx github:hatingnights/fxscaffold rage_garage
```

Then copy the folder into your server's `resources`, add `ensure rage_garage` to `server.cfg` and type `/rage_garage` in game.

| Option | Default | Description |
|---|---|---|
| `-f, --framework` | `standalone` | `standalone` or `rage-bridge` |
| `-n, --nui` | off | Adds an HTML/CSS/JS interface, no build step |
| `-o, --out` | current folder | Destination folder |
| `-a, --author` | `unknown` | Author written in `fxmanifest.lua` |

Names use lowercase letters, digits, `_` and `-`, start with a letter and are 2 to 64 characters long. An existing folder is **never** overwritten.

<br />

## What You Get

```
rage_garage/
├── fxmanifest.lua
├── README.md           in Italian
├── config/
│   ├── shared.lua      public values
│   └── server.lua      server only: secrets go here
├── client/main.lua
├── server/main.lua
├── shared/utils.lua    translations and rate limit
├── locales/            it.json, en.json
└── web/                only with --nui
    ├── index.html
    ├── style.css
    └── app.js
```

The `/rage_garage` command makes one client → server → client round trip. With `--nui` it opens the panel, and the button makes the round trip.

- The player is identified **server side**; the event carries no data from the client.
- A per-player cooldown, cleared when the player leaves.
- Translations in `it` and `en`. **The default is Italian**: set `Locale = 'en'` in `config/shared.lua`.
- With `--nui`: focus handling, `Escape` to close, cleanup when the resource stops.

With `--framework rage-bridge`, put [rage-bridge](https://github.com/hatingnights/rage-bridge) in your `resources` folder and start things in this order:

```cfg
ensure es_extended   # or qb-core / qbx_core
ensure rage-bridge
ensure rage_garage
```

<br />

## Documentation

| Page | What is in it |
|---|---|
| [Tutorial](docs/tutorial.md) | Create a resource, read each file, add a command, install it |
| [Reference](docs/reference.md) | Options, name rules, generated files, placeholders, events |
| [How it works](docs/how-it-works.md) | Code layout, design, safety notes, extending, tests |
| [Troubleshooting](docs/troubleshooting.md) | Error messages and common questions |

<br />

## Limits

- **Never tested on a real FiveM server.** The generated Lua has been run with stand-ins for the FiveM natives and frameworks.
- A starting point, not a feature: one command and one round trip. No database, money or inventory code.
- Two choices for `--framework`: `standalone` and `rage-bridge`. There is no direct ESX or QBCore template.
- Checked on Windows only.

<br />

## Tests

```bash
npm test
```

Every generated variant is loaded in **Lua 5.4** with stand-ins. `lua` must be in the `PATH` and the rage-bridge scenarios need that repository next to this one, or in `RAGE_BRIDGE_PATH`; otherwise those tests are skipped. [Details](docs/how-it-works.md#tests).

<br />

---

<div align="center">

<sub>Designed & developed by hatingnights · Rage Studios · MIT License</sub>

</div>
