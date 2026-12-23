-- Checks the /<name>_roll command added in docs/tutorial.md, using stand-ins
-- for the FiveM natives. It is not a FiveM server.
-- Usage (from the repository root):
--   lua examples/first-command/check.lua <resourceDir> <name>
-- Works on resources generated with the default standalone framework.
local dir, name = arg[1], arg[2]
assert(dir and name, 'usage: lua check.lua <resourceDir> <name>')

local function read(path)
    local file = io.open(path, 'rb')
    if not file then return nil end
    local content = file:read('a')
    file:close()
    return content
end

local manifest = {}
local manifestEnv = setmetatable({}, {
    __index = function(_, key)
        return function(value) manifest[key] = value end
    end,
})
assert(loadfile(dir .. '/fxmanifest.lua', 't', manifestEnv))()
assert(manifest.dependency ~= 'rage-bridge', 'this check covers standalone resources only')

local clock = 10000
local notices, commands = {}, {}
local client, server

local function newSide()
    local env = setmetatable({ handlers = {} }, { __index = _G })
    env.GetCurrentResourceName = function() return name end
    env.GetGameTimer = function() return clock end
    env.LoadResourceFile = function(_, path) return read(dir .. '/' .. path) end
    env.json = {
        -- Enough for the flat locale files, not a real JSON parser.
        decode = function(raw)
            local out = {}
            for key, value in raw:gmatch('"([^"]-)"%s*:%s*"([^"]-)"') do out[key] = value end
            return out
        end,
    }
    env.RegisterNetEvent = function(event, fn) env.handlers[event] = fn end
    env.AddEventHandler = function(event, fn) env.handlers[event] = fn end
    return env
end

local function load(env, scripts)
    for _, list in ipairs({ manifest.shared_scripts, scripts }) do
        for _, script in ipairs(list) do
            assert(loadfile(dir .. '/' .. script, 't', env))()
        end
    end
end

server = newSide()
server.GetPlayerIdentifierByType = function() return 'license:EXAMPLE' end
server.TriggerClientEvent = function(event, _, ...)
    assert(client.handlers[event], 'no client handler for ' .. event)(...)
end

client = newSide()
client.RegisterCommand = function(command, fn) commands[command] = fn end
client.TriggerServerEvent = function(event, ...)
    server.source = 1
    assert(server.handlers[event], 'no server handler for ' .. event)(...)
end
client.BeginTextCommandThefeedPost = function() end
client.AddTextComponentSubstringPlayerName = function(text) notices[#notices + 1] = text end
client.EndTextCommandThefeedPostTicker = function() end
client.SetNuiFocus = function() end
client.SendNUIMessage = function() end
client.RegisterNUICallback = function() end

load(server, manifest.server_scripts)
load(client, manifest.client_scripts)

for _, locale in ipairs({ 'en', 'it' }) do
    local raw = assert(read(('%s/locales/%s.json'):format(dir, locale)), 'missing locale ' .. locale)
    assert(client.json.decode(raw).roll, ('locales/%s.json has no "roll" text'):format(locale))
end

local roll = assert(commands[name .. '_roll'], 'command /' .. name .. '_roll is not registered')

roll()
assert(#notices == 1, 'expected one notification, got ' .. #notices)
local number = tonumber(notices[1]:match('%d+'))
assert(number and number >= 1 and number <= 100, 'no number from 1 to 100 in: ' .. notices[1])
print('notification: ' .. notices[1])

roll()
assert(#notices == 1, 'cooldown did not block a second roll')

clock = clock + client.AppConfig.CooldownMs
roll()
assert(#notices == 2, 'roll still blocked after the cooldown')

server.source = 1
assert(server.handlers.playerDropped, 'no playerDropped handler')()
roll()
assert(#notices == 3, 'cooldown of the roll is not cleared when the player leaves')

print('OK')
