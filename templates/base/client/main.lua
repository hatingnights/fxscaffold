local RESOURCE = GetCurrentResourceName()
local uiOpen = false

local function notifyNative(message)
    BeginTextCommandThefeedPost('STRING')
    AddTextComponentSubstringPlayerName(message)
    EndTextCommandThefeedPostTicker(false, true)
end

local function notify(message)
    -- In standalone, rage-bridge only shows something through ox_lib, and not when its
    -- Config.Notify is 'framework'. Use the native feed otherwise.
    if AppConfig.UseBridge
        and (RageBridge.Framework ~= 'standalone'
            or (GetResourceState('ox_lib') == 'started' and Config.Notify ~= 'framework')) then
        RageBridge.Notify(message, 'inform')
        return
    end
    notifyNative(message)
end

local function ping()
    TriggerServerEvent(RESOURCE .. ':server:ping')
end

local function closeUi()
    uiOpen = false
    SetNuiFocus(false, false)
    SendNUIMessage({ action = 'close' })
end

local function openUi()
    uiOpen = true
    SetNuiFocus(true, true)
    SendNUIMessage({
        action = 'open',
        title = Utils.L('title'),
        ping = Utils.L('button_ping'),
        close = Utils.L('button_close'),
    })
end

RegisterCommand(AppConfig.Command, function()
    if AppConfig.UseNui then
        openUi()
    else
        ping()
    end
end, false)

RegisterNetEvent(RESOURCE .. ':client:pong', function(identifier)
    local message = Utils.L('pong', identifier)
    notify(message)
    if uiOpen then
        SendNUIMessage({ action = 'result', text = message })
    end
end)

if AppConfig.UseNui then
    RegisterNUICallback('ping', function(_, cb)
        ping()
        cb({ ok = true })
    end)

    RegisterNUICallback('close', function(_, cb)
        closeUi()
        cb({ ok = true })
    end)

    -- Without this, restarting the resource with the UI open leaves the cursor stuck.
    AddEventHandler('onResourceStop', function(name)
        if name == RESOURCE and uiOpen then closeUi() end
    end)
end
