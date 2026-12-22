Utils = {}

local strings

local function loadStrings()
    local path = ('locales/%s.json'):format(AppConfig.Locale)
    local raw = LoadResourceFile(GetCurrentResourceName(), path)
    if not raw then
        print(('^1[%s] missing %s^0'):format(GetCurrentResourceName(), path))
        return {}
    end
    return json.decode(raw) or {}
end

---Translated string for key; falls back to the key itself.
function Utils.L(key, ...)
    strings = strings or loadStrings()
    local text = strings[key]
    if not text then return key end
    if select('#', ...) == 0 then return text end
    return text:format(...)
end

---Returns a function that is true when `id` may act again.
function Utils.RateLimit(windowMs)
    local last = {}
    return function(id)
        local now = GetGameTimer()
        if last[id] and now - last[id] < windowMs then return false end
        last[id] = now
        return true
    end, function(id)
        last[id] = nil
    end
end
