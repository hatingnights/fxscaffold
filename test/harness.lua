-- Runs a generated resource with stand-ins for the FiveM natives.
-- It is not a FiveM server: it checks that the manifest resolves, every script
-- loads and the command -> server -> client round trip works.
-- Usage: lua harness.lua <resourceDir> <name> <framework> <nui> [rageBridgeDir] [notify]
-- With [notify], ox_lib is running and rage-bridge's Config.Notify has that value.
local dir, name, framework, nui, bridgeDir = arg[1], arg[2], arg[3], arg[4] == 'true', arg[5]
local notify = arg[6]

local function read(path)
    local file = io.open(path, 'rb')
    if not file then return nil end
    local content = file:read('a')
    file:close()
    return content
end

-- manifest
local manifest = {}
local manifestEnv = setmetatable({}, {
    __index = function(_, key)
        return function(value) manifest[key] = value end
    end,
})
assert(loadfile(dir .. '/fxmanifest.lua', 't', manifestEnv))()

for _, pattern in ipairs(manifest.files) do
    if not pattern:find('*', 1, true) then
        assert(read(dir .. '/' .. pattern), 'manifest lists a missing file: ' .. pattern)
    end
end

local clock, clientEnv, serverEnv = 0, nil, nil
local log = { notices = {}, nui = {}, focus = false, oxlib = 0 }

local function newEnv(side)
    local env = { events = {}, commands = {}, nuiCallbacks = {} }
    for _, key in ipairs({ 'assert', 'error', 'ipairs', 'pairs', 'print', 'select', 'setmetatable',
        'tostring', 'tonumber', 'type', 'string', 'table', 'math' }) do
        env[key] = _G[key]
    end

    env.GetCurrentResourceName = function() return name end
    env.GetGameTimer = function() return clock end
    env.LoadResourceFile = function(_, path) return read(dir .. '/' .. path) end
    env.json = {
        decode = function(raw)
            local out = {}
            for key, value in raw:gmatch('"([^"]-)"%s*:%s*"([^"]-)"') do out[key] = value end
            return out
        end,
    }
    env.RegisterNetEvent = function(event, fn) env.events[event] = fn end
    env.AddEventHandler = function(event, fn) env.events[event] = fn end
    env.GetResourceState = function(resource)
        if resource == 'ox_lib' and notify then return 'started' end
        local running = { qbx = 'qbx_core', qb = 'qb-core', esx = 'es_extended' }
        return running[framework] == resource and 'started' or 'missing'
    end

    local function record(text) log.notices[#log.notices + 1] = text end
    env.exports = {
        ox_lib = {
            notify = function(_, data)
                log.oxlib = log.oxlib + 1
                record(data.description)
            end,
        },
        ['qb-core'] = {
            GetCoreObject = function()
                return { Functions = {
                    GetPlayer = function() return { PlayerData = { citizenid = 'QB123' } } end,
                    Notify = record,
                } }
            end,
        },
        qbx_core = {
            GetPlayer = function() return { PlayerData = { citizenid = 'QBX123' } } end,
            Notify = function(_, text) record(text) end,
        },
        es_extended = {
            getSharedObject = function()
                return {
                    GetPlayerFromId = function() return { getIdentifier = function() return 'ESX123' end } end,
                    ShowNotification = record,
                }
            end,
        },
    }

    if side == 'server' then
        env.GetPlayerIdentifierByType = function() return 'license:abc' end
        env.TriggerClientEvent = function(event, _, ...)
            assert(clientEnv.events[event], 'no client handler for ' .. event)(...)
        end
    else
        env.RegisterCommand = function(command, fn) env.commands[command] = fn end
        env.TriggerServerEvent = function(event, ...)
            serverEnv.source = 1
            assert(serverEnv.events[event], 'no server handler for ' .. event)(...)
        end
        env.BeginTextCommandThefeedPost = function() end
        env.AddTextComponentSubstringPlayerName = record
        env.EndTextCommandThefeedPostTicker = function() end
        env.SetNuiFocus = function(focus) log.focus = focus end
        env.SendNUIMessage = function(message) log.nui[#log.nui + 1] = message end
        env.RegisterNUICallback = function(endpoint, fn) env.nuiCallbacks[endpoint] = fn end
    end
    return env
end

local function loadSide(env, scripts)
    for _, list in ipairs({ manifest.shared_scripts, scripts }) do
        for _, script in ipairs(list) do
            local bridgeFile = script:match('^@rage%-bridge/(.+)$')
            local path = bridgeFile and (bridgeDir .. '/' .. bridgeFile) or (dir .. '/' .. script)
            assert(loadfile(path, 't', env))()
            if notify and bridgeFile == 'config.lua' then env.Config.Notify = notify end
        end
    end
end

serverEnv = newEnv('server')
loadSide(serverEnv, manifest.server_scripts)
clientEnv = newEnv('client')
loadSide(clientEnv, manifest.client_scripts)

local expected = ({ standalone = 'license:abc', qb = 'QB123', qbx = 'QBX123', esx = 'ESX123' })[framework]
local command = assert(clientEnv.commands[name], 'command not registered')
local done = function() end

clock = 10000
command()
if nui then
    assert(log.focus == true, 'UI did not take focus')
    assert(log.nui[#log.nui].action == 'open' and log.nui[#log.nui].title == name, 'open message')
    clientEnv.nuiCallbacks.ping({}, done)
    assert(log.nui[#log.nui].action == 'result', 'UI got no result')
end
assert(#log.notices == 1, 'expected one notification, got ' .. #log.notices)
assert(log.notices[1]:find(expected, 1, true), 'wrong identifier: ' .. log.notices[1])

local again = nui and function() clientEnv.nuiCallbacks.ping({}, done) end or command
again()
assert(#log.notices == 1, 'cooldown did not block a repeated request')
clock = clock + 2000
again()
assert(#log.notices == 2, 'request blocked after the cooldown')

serverEnv.source = 1
serverEnv.events.playerDropped()
again()
assert(#log.notices == 3, 'cooldown not cleared when the player left')

if nui then
    clientEnv.nuiCallbacks.close({}, done)
    assert(log.focus == false, 'close did not release focus')
    command()
    clientEnv.events.onResourceStop(name)
    assert(log.focus == false, 'resource stop did not release focus')
end

if notify then
    local viaOx = notify == 'framework' and 0 or #log.notices
    assert(log.oxlib == viaOx, 'expected ' .. viaOx .. ' ox_lib notifications, got ' .. log.oxlib)
end

print('OK')
