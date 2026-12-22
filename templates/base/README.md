# {{name}}

Risorsa FiveM creata con fxscaffold (framework: `{{framework}}`).

## Installazione

1. Copia questa cartella in `resources`.
2. Aggiungi `ensure {{name}}` a `server.cfg`. Con `rage-bridge`, prima metti il framework, poi `ensure rage-bridge`.
3. In gioco scrivi `/{{name}}`: il comando {{nuiNote}}.

## Struttura

- `config/shared.lua`: valori pubblici
- `config/server.lua`: segreti, mai inviati al client
- `client/`, `server/`, `shared/`: codice
- `locales/`: testi (si sceglie con `AppConfig.Locale`)
