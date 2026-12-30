-- Hamilton Blackout, test 1: one neighbor in a locked house, no zombies.
-- Single player only. Build 42.
--
-- The game has no human NPCs, so the neighbor is a zombie with its instincts switched off,
-- human skin and clothes, and player animations (media/AnimSets/zombie/*/hb_*.xml).

HBTest = HBTest or {}
local HB = HBTest

local WARN_DOOR = 2.5      -- tiles from an outside door before the neighbor speaks up
local HEAR_BREAKIN = 14    -- how far a break-in is noticed
local REACH = 1.2
local SWING_MS = 1800
local GIVE_UP_MS = 6000    -- player gone this long: the neighbor calms down

local LINES = {
    knock = { "Who's there? We're not opening the door.", "Keep walking. We've got nothing for you." },
    wary = { "You again? Get off my property.", "I mean it. Stay away from my house." },
    breakin = { "Hey! That's my house! Back off!", "I hear you! Get away from there!" },
    hostile = { "GET OUT OF MY HOUSE!", "You picked the wrong house!" },
    calm = { "And stay out!", "Come back and you'll regret it." },
}

local function log(msg) print("[HBTest] " .. tostring(msg)) end
local function now() return getTimestampMs() end

-- Some engine methods differ between 42.x releases. Try, and record what failed once.
local failed = {}
local function try(name, fn)
    local ok, result = pcall(fn)
    if not ok then
        if not failed[name] then
            failed[name] = tostring(result)
            log("FAILED " .. name .. ": " .. tostring(result))
        end
        return nil
    end
    return result
end

local function dist(ax, ay, bx, by)
    return math.sqrt((ax - bx) ^ 2 + (ay - by) ^ 2)
end

local function say(zombie, kind)
    local list = LINES[kind]
    local text = list[ZombRand(#list) + 1]
    if not try("speech", function() zombie:addLineChatElement(text, 1.0, 0.85, 0.5) return true end) then
        try("say", function() zombie:Say(text) end)
    end
    log("neighbor says (" .. kind .. "): " .. text)
end

-- ------------------------------------------------------------------ the house
local function squareAt(x, y, z)
    local cell = getCell()
    return cell and cell:getGridSquare(x, y, z) or nil
end

-- Find every outside door and window of a building, and somewhere inside to stand.
local function surveyHouse(origin)
    local building = origin:getBuilding()
    local house = { building = building, openings = {}, floor = {} }
    local seen = {}
    for z = 0, 2 do
        for dx = -25, 25 do
            for dy = -25, 25 do
                local sq = squareAt(origin:getX() + dx, origin:getY() + dy, z)
                if sq then
                    if z == 0 and sq:getBuilding() == building and try("isFree", function() return sq:isFree(false) end) then
                        table.insert(house.floor, sq)
                    end
                    local objects = sq:getObjects()
                    for i = 0, objects:size() - 1 do
                        local obj = objects:get(i)
                        local isDoor = instanceof(obj, "IsoDoor")
                        if (isDoor or instanceof(obj, "IsoWindow")) and not seen[obj] then
                            seen[obj] = true
                            local other = try("oppositeSquare", function() return obj:getOppositeSquare() end)
                            local here = sq:getBuilding() == building
                            local there = other ~= nil and other:getBuilding() == building
                            if here ~= there then
                                table.insert(house.openings, { obj = obj, sq = sq, door = isDoor })
                            end
                        end
                    end
                end
            end
        end
    end
    return house
end

local function lockUp(house)
    for _, o in ipairs(house.openings) do
        local obj = o.obj
        if try("isOpen", function() return obj:IsOpen() end) then
            try("close", function() obj:ToggleDoorSilent() end)
        end
        if o.door then
            try("setLocked", function() obj:setLocked(true) end)
            try("setLockedByKey", function() obj:setLockedByKey(true) end)
        else
            try("setIsLocked", function() obj:setIsLocked(true) end)
            -- windows that start smashed are not the player's doing
            o.wasSmashed = try("isSmashed", function() return obj:isSmashed() end) == true
        end
    end
end

-- Has someone forced a door or window since we locked up? Returns that opening.
local function findBreach(house)
    for _, o in ipairs(house.openings) do
        local obj = o.obj
        if not o.sq:getObjects():contains(obj) then return o end
        if try("isOpen", function() return obj:IsOpen() end) then return o end
        if not o.door and not o.wasSmashed and try("isSmashed", function() return obj:isSmashed() end) then return o end
    end
    return nil
end

-- ------------------------------------------------------------------ the neighbor
local function dress(zombie)
    try("outfit", function() zombie:dressInPersistentOutfit("Generic01") end)
    try("skin", function() zombie:getHumanVisual():setSkinTextureIndex(0) end)
    try("skinTexture", function()
        zombie:getHumanVisual():setSkinTextureName(getPlayer():getHumanVisual():getSkinTexture())
    end)
    try("noRot", function() zombie:getHumanVisual():setZombieRotStage(0) end)
    try("clearBlood", function() zombie:clearBlood() end)
    try("resetModel", function() zombie:resetModelNextFrame() end)
end

local function createZombie(sq)
    local x, y, z = sq:getX(), sq:getY(), sq:getZ()
    local zombie = try("createRealZombieNow", function()
        return VirtualZombieManager.instance:createRealZombieNow(x + 0.5, y + 0.5, z)
    end)
    if zombie then return zombie, "createRealZombieNow" end
    zombie = try("addZombiesInOutfit", function()
        local list = addZombiesInOutfit(x, y, z, 1, "Generic01", 50)
        return list and list:size() > 0 and list:get(0) or nil
    end)
    return zombie, "addZombiesInOutfit"
end

local function setAnim(npc, mode)
    if mode == "idle" and now() < (npc.swingUntil or 0) then return end -- let the punch finish
    if npc.anim ~= mode then
        npc.anim = mode
        npc.zombie:setVariable("HBAnim", mode)
    end
end

local function halt(npc)
    if npc.moving then
        npc.moving = false
        local z = npc.zombie
        try("clearPath", function() z:setPath2(nil) end)
        try("holdStill", function() z:pathToLocationF(z:getX(), z:getY(), z:getZ()) end)
        try("setMoving", function() z:setMoving(false) end)
        try("stopRunning", function() z:setRunning(false) end)
    end
    setAnim(npc, "idle")
end

local function walk(npc, x, y, z, run)
    if now() < (npc.repathAt or 0) and npc.moving then return end
    npc.repathAt = now() + 500
    npc.moving = true
    try("path", function() npc.zombie:pathToLocationF(x, y, z) end)
    try("running", function() npc.zombie:setRunning(run) end)
    setAnim(npc, run and "run" or "walk")
end

local function attack(npc, player)
    halt(npc)
    try("face", function() npc.zombie:faceLocationF(player:getX(), player:getY()) end)
    if now() < (npc.swingAt or 0) then return end
    npc.swingAt = now() + SWING_MS
    npc.hitAt = now() + 450
    npc.swingUntil = now() + 900
    setAnim(npc, "swing")
end

local function landHit(npc, player)
    npc.hitAt = nil
    if ZombRand(100) >= 70 then return end
    try("damage", function()
        local parts = { BodyPartType.Torso_Upper, BodyPartType.Torso_Lower, BodyPartType.UpperArm_L,
            BodyPartType.UpperArm_R, BodyPartType.Hand_L, BodyPartType.Hand_R }
        local body = player:getBodyDamage()
        local part = body:getBodyPart(parts[ZombRand(#parts) + 1])
        part:AddDamage(8)
        if ZombRand(100) < 25 then part:setScratched(true, true) end
        body:Update()
    end)
end

local function enter(npc, state, line)
    if npc.state == state then return end
    log("state " .. npc.state .. " -> " .. state)
    npc.state = state
    npc.gone = nil
    if line then say(npc.zombie, line) end
end

-- Decide what to do. Runs on every update of the neighbor.
local function think(npc)
    local zombie, house, player = npc.zombie, HB.house, getPlayer()
    if not player or player:isDead() then return halt(npc) end

    local px, py, pz = player:getX(), player:getY(), math.floor(player:getZ())
    local zx, zy, zz = zombie:getX(), zombie:getY(), math.floor(zombie:getZ())
    local psq = player:getCurrentSquare()
    local inside = psq ~= nil and psq:getBuilding() == house.building
    local away = dist(px, py, zx, zy)

    if now() >= (npc.checkAt or 0) then
        npc.checkAt = now() + 400
        npc.breach = findBreach(house)
    end
    local breach = npc.breach
    local breachNear = breach and dist(px, py, breach.sq:getX(), breach.sq:getY()) < HEAR_BREAKIN

    if inside then
        enter(npc, "hostile", "hostile")
    elseif breachNear and npc.state ~= "hostile" then
        if npc.state == "wary" then enter(npc, "hostile", "hostile") else enter(npc, "alarmed", "breakin") end
    end

    if npc.hitAt then
        if now() >= npc.hitAt then
            if away <= REACH + 0.3 and pz == zz then landHit(npc, player) else npc.hitAt = nil end
        end
        return
    end

    if npc.state == "hostile" or npc.state == "alarmed" then
        if not inside and away > 10 then
            npc.gone = npc.gone or now()
            if now() - npc.gone > GIVE_UP_MS then return enter(npc, "wary", "calm") end
        else
            npc.gone = nil
        end
    end

    if npc.state == "hostile" then
        local open = zombie:getCurrentSquare()
        local blocked = open and psq and try("blocked", function() return away < 1.8 and open:isBlockedTo(psq) end)
        if away <= REACH and pz == zz and not blocked then return attack(npc, player) end
        if inside or breach then return walk(npc, px, py, pz, true) end
        halt(npc)
        try("face", function() zombie:faceLocationF(px, py) end)
    elseif npc.state == "alarmed" then
        -- go to the damage, staying indoors
        local bs = breach and breach.sq
        local target = bs
        if bs and bs:getBuilding() ~= house.building then
            target = try("breachInside", function() return breach.obj:getOppositeSquare() end) or bs
        end
        if target and dist(zx, zy, target:getX() + 0.5, target:getY() + 0.5) > 1.5 then
            return walk(npc, target:getX() + 0.5, target:getY() + 0.5, target:getZ(), false)
        end
        halt(npc)
        try("face", function() zombie:faceLocationF(px, py) end)
    else
        for _, o in ipairs(house.openings) do
            if o.door and pz == o.sq:getZ() and dist(px, py, o.sq:getX() + 0.5, o.sq:getY() + 0.5) < WARN_DOOR
                    and now() >= (npc.nextWarning or 0) then
                npc.nextWarning = now() + 25000
                say(zombie, npc.state == "wary" and "wary" or "knock")
                break
            end
        end
        if dist(zx, zy, npc.homeX, npc.homeY) > 1.5 then return walk(npc, npc.homeX, npc.homeY, npc.homeZ, false) end
        halt(npc)
    end
end

-- Switch off the zombie underneath. Has to be repeated: the engine keeps turning it back on.
local function suppress(npc)
    local z = npc.zombie
    try("noTarget", function()
        if z:getTarget() ~= nil then z:setTarget(nil) end
        z:setAttackedBy(nil)
    end)
    try("noThump", function() z:setThumpTarget(nil) end)
    try("noTeeth", function() z:setNoTeeth(true) end)
    if now() >= (npc.hushAt or 0) then
        npc.hushAt = now() + 700
        try("hush", function() z:getEmitter():stopAll() end)
    end
end

local function removeZombie(z)
    try("remove", function()
        z:removeFromWorld()
        z:removeFromSquare()
    end)
end

local function onZombieUpdate(zombie)
    local npc = HB.npc
    if npc and zombie == npc.zombie then
        if zombie:isDead() then return end
        try("think", function() suppress(npc) think(npc) end)
    elseif HB.clearZombies then
        removeZombie(zombie) -- the test world has no zombies
    end
end

local function onZombieDead(zombie)
    if HB.npc and zombie == HB.npc.zombie then
        log("the neighbor died")
        HB.npc = nil
    end
end

local function onHit(attacker, target)
    local npc = HB.npc
    if npc and target == npc.zombie and attacker == getPlayer() then enter(npc, "hostile", "hostile") end
end

-- ------------------------------------------------------------------ menu
local function tell(text)
    log(text)
    try("tell", function() getPlayer():Say(text) end)
end

function HB.removeNeighbor()
    if HB.npc then removeZombie(HB.npc.zombie) end
    HB.npc, HB.house = nil, nil
end

function HB.moveIn(square)
    HB.removeNeighbor()
    local player = getPlayer()
    local psq = player:getCurrentSquare()
    if psq and psq:getBuilding() == square:getBuilding() then
        return tell("Step outside that house first.")
    end
    local house = surveyHouse(square)
    if #house.floor == 0 then return tell("I can't find floor space in that house.") end
    lockUp(house)

    -- the spot inside farthest from the player
    local best, bestD = nil, -1
    for _, sq in ipairs(house.floor) do
        local d = dist(sq:getX(), sq:getY(), player:getX(), player:getY())
        if d > bestD then best, bestD = sq, d end
    end
    local zombie, how = createZombie(best)
    if not zombie then return tell("Could not create the neighbor. Send me console.txt.") end

    HB.house = house
    HB.clearZombies = true
    dress(zombie)
    zombie:getModData().HBNPC = true
    zombie:setVariable("HBNPC", "true")
    HB.npc = { zombie = zombie, state = "home", homeX = best:getX() + 0.5, homeY = best:getY() + 0.5, homeZ = best:getZ() }
    setAnim(HB.npc, "idle")
    try("health", function() zombie:setHealth(2.0) end)

    local doors, windows = 0, 0
    for _, o in ipairs(house.openings) do
        if o.door then doors = doors + 1 else windows = windows + 1 end
    end
    tell("Neighbor moved in. Locked " .. doors .. " doors and " .. windows .. " windows.")
    log("spawned with " .. how)
end

function HB.report()
    local npc = HB.npc
    local lines = { npc and ("neighbor state: " .. npc.state) or "no neighbor" }
    for name, err in pairs(failed) do table.insert(lines, "failed: " .. name .. " (" .. err .. ")") end
    for _, l in ipairs(lines) do log(l) end
    tell(lines[1] .. ", " .. (#lines - 1) .. " engine calls failed")
end

local function onMenu(playerNum, context, worldobjects, test)
    if test then return end
    local square
    for _, obj in ipairs(worldobjects) do
        local sq = obj:getSquare()
        if sq then
            if sq:getBuilding() then square = sq break end
            -- clicking a wall from outside often lands on the square next to the house
            for dx = -1, 1 do
                for dy = -1, 1 do
                    local n = squareAt(sq:getX() + dx, sq:getY() + dy, sq:getZ())
                    if not square and n and n:getBuilding() then square = n end
                end
            end
        end
    end
    if square then
        context:addOption("[Hamilton test] A neighbor lives here", square, HB.moveIn)
    end
    if HB.npc then
        context:addOption("[Hamilton test] Report", nil, HB.report)
        context:addOption("[Hamilton test] Remove the neighbor", nil, HB.removeNeighbor)
    end
end

-- A new or reloaded world starts clean.
local function onStart()
    HB.npc, HB.house, HB.clearZombies = nil, nil, false
    log("loaded. Right-click a house and choose 'A neighbor lives here'.")
end

if not HB.registered then
    HB.registered = true
    Events.OnGameStart.Add(onStart)
    Events.OnFillWorldObjectContextMenu.Add(onMenu)
    Events.OnZombieUpdate.Add(onZombieUpdate)
    Events.OnZombieDead.Add(onZombieDead)
    Events.OnWeaponHitCharacter.Add(onHit)
end
