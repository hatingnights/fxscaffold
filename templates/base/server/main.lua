local RESOURCE = GetCurrentResourceName()
local allow, forget = Utils.RateLimit(AppConfig.CooldownMs)

local function identifierOf(src)
    if AppConfig.UseBridge then
        return RageBridge.GetIdentifier(src)
    end
    return GetPlayerIdentifierByType(src, 'license')
end

-- Never trust data sent by the client: the player is always `source`.
RegisterNetEvent(RESOURCE .. ':server:ping', function()
    local src = source
    if not allow(src) then return end

    local identifier = identifierOf(src) or '?'
    if ServerConfig.Debug then
        print(('[%s] ping from %s (%s)'):format(RESOURCE, src, identifier))
    end

    TriggerClientEvent(RESOURCE .. ':client:pong', src, identifier)
end)

AddEventHandler('playerDropped', function()
    forget(source)
end)
