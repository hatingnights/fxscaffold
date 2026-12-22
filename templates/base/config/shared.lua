-- Public values: players can read this file. Never put secrets here.
-- The table is not called "Config" so it cannot collide with other shared configs.
AppConfig = {
    Locale = 'it',            -- file name in locales/
    Command = '{{name}}',     -- chat command
    CooldownMs = 1000,        -- minimum time between two requests from a player
    UseBridge = {{useBridge}},
    UseNui = {{useNui}},
}
