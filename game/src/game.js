'use strict';
// Game state, time, survival needs, actions, saving.
(function () {
  const G = window.G;
  const SAVE = 'hamilton_blackout_save', BEST = 'hamilton_blackout_best';
  G.SEASONS = ['Spring', 'Summer', 'Fall', 'Winter'];
  const TEMPS = [50, 74, 54, 27];
  G.SKILLS = { carpentry: 'Carpentry', cooking: 'Cooking', firstaid: 'First aid', foraging: 'Foraging', fishing: 'Fishing', mechanics: 'Mechanics', melee: 'Melee', aiming: 'Aiming', sneaking: 'Sneaking' };

  G.keys = {};
  G.paused = true;

  const storage = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* storage blocked: nothing to delete */ } },
  };
  G.hasSave = () => !!storage.get(SAVE);
  G.best = () => +storage.get(BEST) || 0;

  // ------------------------------------------------------------ setup
  G.newGame = function (homeId, season) {
    const seed = (Math.random() * 1e9) | 0;
    G.initWorld(seed);
    const S = G.S = {
      seed, homeId, baseId: homeId, season, day: 1, min: 7 * 60, weather: 'clear', snow: season === 3 ? 1 : 0,
      player: { x: 0, y: 0, floor: 0, face: 0, health: 100, hunger: 10, thirst: 12, fatigue: 8, sickness: 0, warmth: 100, wet: 0, stamina: 100, pain: 0,
        wounds: [], sprain: 0, weapon: null, worn: {}, bag: null, inv: [], xp: {}, books: {}, sneaking: false, running: false },
      npcs: [], animals: [], drops: [], fires: [], collectors: [], barriers: {}, loot: {}, searched: {}, gone: {}, known: {}, marks: [],
      reputation: 0, nextId: 0, lightOn: false, generatorOn: false, generatorAt: null, generatorFuel: 0, stats: { kills: 0, searched: 0 },
    };
    const P = S.player;
    const home = G.world.plan(homeId), fl = home.floors[0];
    let start = null;
    for (let i = 0; i < fl.cells.length && !start; i++) {
      const k = (i + (fl.cells.length >> 1)) % fl.cells.length;
      if (fl.inB[k] && fl.cells[k] === G.O.none) start = [home.b.x0 + k % home.bw + .5, home.b.y0 + ((k / home.bw) | 0) + .5];
    }
    [P.x, P.y] = start || [home.b.cx, home.b.cy];
    const add = (id, q, extra) => P.inv.push(Object.assign(G.makeStack(id, q, 1), extra));
    add('bottle', 1, { u: 1 });
    add('phone', 1);
    add('granola', 2);
    P.worn.torso = G.makeStack('sweater', 1, 1);
    G.firstFill = true;
    G.begin();
    G.ui.log('6:40 AM. The power is out, and your phone has no signal.', 'warn');
    G.ui.log('Water still runs, but the pressure is dropping. Fill anything that holds water (E at a sink).', 'warn');
    if (season === 3) G.ui.log("It's January. Find a coat, and something to burn.", 'warn');
  };

  G.begin = function () {
    G.paused = false;
    G.action = null;
    G.populate();
    G.ui.show();
    G.save();
  };

  G.save = function () {
    const S = G.S;
    if (!S || S.over) return;
    S.mods = [...G.world.mods];
    storage.set(SAVE, JSON.stringify(S, (k, v) => k === 'path' || k === 'goal' ? null : v));
  };
  G.load = function () {
    let S;
    try { S = JSON.parse(storage.get(SAVE)); } catch (e) { return false; }
    if (!S) return false;
    G.initWorld(S.seed);
    G.world.mods = new Map(S.mods);
    G.S = S;
    G.firstFill = false;
    G.begin();
    return true;
  };

  // ------------------------------------------------------------ helpers
  G.isNight = () => G.S.min < 6 * 60 || G.S.min > 19.5 * 60;
  G.darkness = () => {
    const h = G.S.min / 60;
    const [up, down] = [[6, 19], [5, 20], [6.5, 18], [7, 16.5]][G.S.season];
    if (h > up + 1 && h < down - .5) return G.S.weather === 'clear' ? 0 : .15;
    if (h < up - .5 || h > down + 1) return .9;
    return h < 12 ? .9 * (1 - (h - up + .5) / 1.5) : .9 * (h - down + .5) / 1.5;
  };
  G.outdoorTemp = () => {
    const S = G.S, h = S.min / 60;
    return Math.round(TEMPS[S.season] + Math.cos((h - 14) / 24 * Math.PI * 2) * 9 - (S.weather !== 'clear' ? 4 : 0));
  };
  G.level = sk => {
    let xp = G.S.player.xp[sk] || 0, l = 0;
    while (l < 10 && xp >= 30 * (l + 1)) { xp -= 30 * (l + 1); l++; }
    return l;
  };
  G.gain = function (sk, xp) {
    const P = G.S.player, before = G.level(sk);
    P.xp[sk] = (P.xp[sk] || 0) + xp * (P.books[sk] ? 2 : 1);
    if (G.level(sk) > before) G.ui.log(`${G.SKILLS[sk]} is now level ${G.level(sk)}.`, 'good');
  };

  G.weight = () => {
    const P = G.S.player;
    let w = P.inv.reduce((a, s) => a + G.ITEMS[s.id].w * s.q + (G.ITEMS[s.id].c === 'water' || s.id === 'gas_can' ? (s.u || 0) * .9 : 0), 0);
    if (P.weapon) w += G.ITEMS[P.weapon.id].w;
    return w;
  };
  G.capacity = () => 12 + (G.S.player.bag ? G.ITEMS[G.S.player.bag.id].cap : 0);

  G.label = function (s) {
    const d = G.ITEMS[s.id];
    let t = d.n;
    if (d.cap && d.c !== 'bag') t += s.u ? ` (${+s.u.toFixed(1)}L ${s.id === 'gas_can' ? 'gas' : s.dirty ? 'dirty water' : 'clean water'})` : ' (empty)';
    else if (d.dur) t += ` (${Math.round(s.u / d.dur * 100)}%)`;
    else if (d.uses) t += ` (${s.u} left)`;
    if (s.s && G.S && G.S.day >= s.s) t += ' [spoiled]';
    if (s.q > 1) t += ' x' + s.q;
    return t;
  };

  G.addStack = function (list, s) {
    const d = G.ITEMS[s.id];
    if (!d.dur && !d.uses && !d.cap) {
      const same = list.find(o => o.id === s.id && o.s === s.s);
      if (same) { same.q += s.q; return; }
    }
    list.push(s);
  };
  G.takeOne = function (list, s) { // remove a single unit and return it
    const one = Object.assign({}, s, { q: 1 });
    if (--s.q <= 0) list.splice(list.indexOf(s), 1);
    return one;
  };
  G.count = id => G.S.player.inv.reduce((a, s) => a + (s.id === id ? s.q : 0), 0);
  G.has = spec => spec.split('|').some(id => G.count(id) > 0 || G.S.player.weapon && G.S.player.weapon.id === id);
  G.spend = function (id, q) {
    const inv = G.S.player.inv;
    for (let i = inv.length - 1; i >= 0 && q > 0; i--) {
      if (inv[i].id !== id) continue;
      const n = Math.min(q, inv[i].q);
      inv[i].q -= n; q -= n;
      if (!inv[i].q) inv.splice(i, 1);
    }
  };
  G.useCharge = function (id) {
    const inv = G.S.player.inv, s = inv.find(o => o.id === id);
    if (!s) return false;
    if (--s.u <= 0) G.takeOne(inv, s), s.q && (s.u = G.ITEMS[id].uses);
    return true;
  };

  // timed action with a progress bar; moving cancels it
  G.act = function (label, seconds, done, noise) {
    if (G.action) return;
    G.action = { label, t: 0, dur: seconds, done, noise: noise || 0, tick: 0 };
  };

  // ------------------------------------------------------------ health
  G.hurt = function (dmg, type, who) {
    const P = G.S.player;
    let armor = 0;
    for (const s of Object.values(P.worn)) armor += G.ITEMS[s.id].armor || 0;
    dmg *= 1 - Math.min(.5, armor);
    P.health -= dmg;
    P.pain = Math.min(100, P.pain + dmg * 1.5);
    P.hitT = .2;
    G.action = null;
    if (type === 'cut' && dmg > 9) type = 'deep cut';
    if (type !== 'bruise') P.wounds.push({ type, bandaged: false, clean: false, infection: 0, heal: type === 'scratch' ? 100 : type === 'cut' || type === 'bite' ? 220 : 400 });
    if (dmg > 12 && type === 'bruise' && Math.random() < .2) { P.sprain = 900; G.ui.log('Something twisted badly. You are limping.', 'bad'); }
    G.ui.log(`${who} hurts you (${type}).`, 'bad');
    if (P.health <= 0) G.die(who);
  };

  G.die = function (cause) {
    const S = G.S;
    if (S.over) return;
    S.over = true;
    G.paused = true;
    storage.del(SAVE);
    const days = S.day - 1 + (S.min - 7 * 60) / 1440;
    if (days > G.best()) storage.set(BEST, days.toFixed(1));
    G.ui.death(cause, days);
  };

  G.treat = function (i, how) {
    const P = G.S.player, w = P.wounds[i];
    if (!w) return;
    if (how === 'bandage') {
      if (!G.count('bandage') && !G.count('first_aid')) return G.ui.log('You have nothing to bandage it with.', 'warn');
      G.act('Bandaging', 3, () => {
        if (G.count('bandage')) G.spend('bandage', 1); else { G.spend('first_aid', 1); w.clean = true; G.addStack(P.inv, G.makeStack('bandage', 2, G.S.day)); }
        w.bandaged = true; G.gain('firstaid', 8);
      });
    } else {
      const s = P.inv.find(o => G.ITEMS[o.id].antiseptic);
      if (!s) return G.ui.log('You need disinfectant or strong liquor.', 'warn');
      G.act('Cleaning the wound', 3, () => { G.takeOne(P.inv, s); w.clean = true; w.infection = Math.max(0, w.infection - 25); G.gain('firstaid', 6); });
    }
  };

  // ------------------------------------------------------------ items
  G.useItem = function (s) {
    const S = G.S, P = S.player, d = G.ITEMS[s.id];
    if (d.c === 'food') {
      if (/^can_|pet_food/.test(s.id) && !G.has('can_opener|kitchen_knife|hunting_knife')) return G.ui.log('You need a can opener or a knife.', 'warn');
      G.act('Eating ' + d.n.toLowerCase(), 2.5, () => {
        const spoiled = s.s && S.day >= s.s;
        G.takeOne(P.inv, s);
        P.hunger = Math.max(0, P.hunger - d.h * (spoiled ? .5 : 1));
        P.thirst = Math.max(0, Math.min(100, P.thirst - (d.t || 0)));
        let risk = (d.sick || 0) + (spoiled ? .7 : 0);
        if (d.wild) risk += Math.max(0, .35 - G.level('foraging') * .1);
        if (Math.random() < risk) { P.sickness = Math.min(100, P.sickness + 25 + Math.random() * 25); G.ui.log("That didn't sit right. You feel sick.", 'bad'); }
      });
    } else if (d.c === 'drink') {
      G.act('Drinking', 2, () => {
        G.takeOne(P.inv, s);
        P.thirst = Math.max(0, P.thirst - (d.t || 0)); P.hunger = Math.max(0, P.hunger - (d.h || 0));
        P.fatigue = Math.max(0, Math.min(100, P.fatigue + (d.tired || 0))); P.pain = Math.max(0, P.pain - (d.pain || 0));
      });
    } else if (d.cap && d.c !== 'bag') {
      if (s.id === 'gas_can') return G.ui.log('Use it at a generator.');
      if (!s.u) return G.ui.log('It is empty. Fill it at a sink, toilet tank, stream or rain collector.');
      G.act('Drinking water', 2, () => {
        const sip = Math.min(s.u, .5);
        s.u -= sip; P.thirst = Math.max(0, P.thirst - sip * 60);
        if (s.dirty && Math.random() < .5) { P.sickness = Math.min(100, P.sickness + 30); G.ui.log('The water was dirty. Your stomach turns.', 'bad'); }
        if (!s.u) s.dirty = false;
      });
    } else if (d.c === 'weapon' || d.dmg) {
      if (P.weapon) G.addStack(P.inv, P.weapon);
      P.weapon = G.takeOne(P.inv, s);
    } else if (d.c === 'wear') {
      if (P.worn[d.slot]) G.addStack(P.inv, P.worn[d.slot]);
      P.worn[d.slot] = G.takeOne(P.inv, s);
    } else if (d.c === 'bag') {
      const old = P.bag;
      P.bag = G.takeOne(P.inv, s);
      if (old) G.addStack(P.inv, old);
    } else if (s.id === 'painkillers') { G.takeOne(P.inv, s); P.pain = Math.max(0, P.pain - 60); G.ui.log('The pain eases.'); }
    else if (s.id === 'antibiotics') { G.takeOne(P.inv, s); P.wounds.forEach(w => { w.infection = 0; w.clean = true; }); P.sickness = Math.max(0, P.sickness - 30); G.ui.log('Antibiotics taken.', 'good'); }
    else if (s.id === 'antacid') { G.takeOne(P.inv, s); P.sickness = Math.max(0, P.sickness - 40); G.ui.log('Your stomach settles.', 'good'); }
    else if (s.id === 'splint') {
      if (!P.sprain) return G.ui.log('Nothing needs a splint.');
      G.takeOne(P.inv, s); P.sprain = Math.min(P.sprain, 120); G.gain('firstaid', 10);
    } else if (s.id === 'bandage' || s.id === 'first_aid' || s.id === 'disinfectant') G.ui.tab('health');
    else if (s.id === 'flashlight') G.toggleLight();
    else if (d.c === 'book') {
      if (!d.skill) { G.act('Reading', 4, () => { P.pain = Math.max(0, P.pain - 10); G.skip(60); G.ui.log('An hour with a paperback. It helps.'); }); return; }
      if (G.darkness() > .6 && !S.lightOn) return G.ui.log('Too dark to read.', 'warn');
      G.act('Reading ' + d.n, 6, () => { P.books[d.skill] = true; G.takeOne(P.inv, s); G.skip(120); G.ui.log(`You'll learn ${G.SKILLS[d.skill]} twice as fast now.`, 'good'); });
    } else if (s.id === 'generator') G.place('generator');
    else if (s.id === 'radio') G.radio();
    else if (s.id === 'water_tabs' || s.id === 'bleach' || s.id === 'water_filter') G.purify(s.id);
    else G.ui.log('Nothing to do with that on its own.');
  };

  G.purify = function (how) {
    const P = G.S.player;
    const dirty = P.inv.filter(s => G.ITEMS[s.id].c === 'water' && s.dirty && s.u > 0);
    if (!dirty.length) return G.ui.log('You have no dirty water to treat.');
    if (how === 'boil') {
      if (!G.nearHeat()) return G.ui.log('You need a fire, fireplace or camp stove to boil water.', 'warn');
      if (!G.has('pot')) return G.ui.log('You need a pot to boil water.', 'warn');
    }
    G.act('Making water safe', how === 'boil' ? 7 : 4, () => {
      if (how !== 'boil') G.useCharge(how); else G.useHeat();
      dirty.forEach(s => { s.dirty = false; });
      G.ui.log('Your water is safe to drink.', 'good');
    });
  };

  G.toggleLight = function () {
    const S = G.S;
    if (S.lightOn) { S.lightOn = false; return; }
    const torch = S.player.inv.find(s => s.id === 'flashlight');
    if (!torch) return G.ui.log('You have no flashlight.', 'warn');
    if (!(torch.charge > 0)) {
      if (!G.useCharge('batteries')) return G.ui.log('The flashlight is dead. Find batteries.', 'warn');
      torch.charge = 240;
    }
    S.lightOn = true;
  };

  G.radio = function () {
    const day = G.S.day;
    const msg = day < 3 ? '"...regional outage... residents should conserve water and stay home..."'
      : day < 8 ? '"...no restoration estimate. Boil any water from natural sources..."'
        : day < 15 ? '"...reports of break-ins across the North Shore. Do not travel at night..."'
          : day < 30 ? '"...emergency services suspended... you are on your own..."' : 'Only static.';
    G.ui.log('Radio: ' + msg, 'warn');
  };

  // ------------------------------------------------------------ interacting
  G.blocked = function (x, y, f, bid) {
    const r = .28, w = G.world;
    return w.solid(Math.floor(x - r), Math.floor(y - r), f, bid) || w.solid(Math.floor(x + r), Math.floor(y - r), f, bid)
      || w.solid(Math.floor(x - r), Math.floor(y + r), f, bid) || w.solid(Math.floor(x + r), Math.floor(y + r), f, bid);
  };

  G.nearHeat = function () {
    const S = G.S, P = S.player;
    if (S.fires.some(f => f.floor === P.floor && Math.hypot(f.x + .5 - P.x, f.y + .5 - P.y) < 2.5)) return 'fire';
    if (G.has('camp_stove') && G.count('propane')) return 'stove';
    return null;
  };
  G.useHeat = () => { if (G.nearHeat() === 'stove') G.useCharge('propane'); };

  // What is within reach right now? Returns [{label, run}]
  G.options = function () {
    const S = G.S, P = S.player, w = G.world, O = G.O, T = G.T;
    const out = [];
    const px = Math.floor(P.x), py = Math.floor(P.y), bid = w.own(px, py);
    const obj = (x, y) => w.obj(x, y, P.floor, bid);

    if (!P.floor) {
      const n = S.npcs.filter(n => Math.hypot(n.x - P.x, n.y - P.y) < 2.6).sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y))[0];
      if (n) out.push({ label: 'Talk to ' + (n.met ? n.name : 'stranger'), run: () => G.ui.talk(n) });
      const drop = S.drops.find(d => Math.hypot(d.x + .5 - P.x, d.y + .5 - P.y) < 1.8);
      if (drop) out.push({ label: 'Search ' + drop.name + "'s things", run: () => G.ui.container(drop.items, drop.name + "'s things") });
    }

    if (obj(px, py) === O.stairs) {
      const floors = Object.keys(w.plan(bid - 1).floors).map(Number);
      for (const f of [P.floor + 1, P.floor - 1]) {
        if (floors.includes(f)) out.push({ label: f > P.floor ? 'Go upstairs' : f < 0 ? 'Go down to the basement' : 'Go downstairs', run: () => { P.floor = f; } });
      }
    }

    // nearest adjacent objects, preferring the way you face
    const near = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = px + dx, y = py + dy;
      const d = Math.hypot(x + .5 - P.x, y + .5 - P.y);
      if (d > 1.65) continue;
      let diff = Math.atan2(y + .5 - P.y, x + .5 - P.x) - P.face;
      near.push([d + Math.abs(Math.atan2(Math.sin(diff), Math.cos(diff))) * .35, x, y]);
    }
    near.sort((a, b) => a[0] - b[0]);
    const seen = new Set();
    for (const [, x, y] of near) {
      const o = obj(x, y), key = P.floor + ',' + x + ',' + y;
      if (o === O.door || o === O.open) {
        if (seen.has('door')) continue;
        seen.add('door');
        if (o === O.door) out.push({ label: 'Open door', run: () => { w.set(x, y, P.floor, O.open); G.noise(x, y, 5); } });
        else if (x !== px || y !== py) out.push({ label: 'Close door', run: () => { w.set(x, y, P.floor, O.door); G.noise(x, y, 5); } });
        if (G.count('plank') >= 2 && G.count('nails') >= 4 && G.has('hammer')) out.push({ label: 'Barricade door (2 planks, 4 nails)', run: () => G.barricade(x, y, O.barred) });
      } else if (o === O.window || o === O.broken) {
        if (seen.has('window')) continue;
        seen.add('window');
        if (o === O.window) out.push({ label: 'Smash window (loud)', run: () => { w.set(x, y, P.floor, O.broken); G.noise(x, y, 22); if (!P.worn.hands && Math.random() < .5) G.hurt(4, 'scratch', 'Broken glass'); } });
        out.push({ label: 'Climb through window', run: () => G.climb(x, y, o) });
        if (G.count('plank') >= 2 && G.count('nails') >= 4 && G.has('hammer')) out.push({ label: 'Board up window (2 planks, 4 nails)', run: () => G.barricade(x, y, O.boarded) });
      } else if (o === O.barred || o === O.boarded) {
        if (seen.has('barrier')) continue;
        seen.add('barrier');
        if (G.has('hammer|crowbar|axe')) out.push({ label: 'Tear down barricade', run: () => G.act('Prying off boards', 4, () => {
          w.set(x, y, P.floor, o === O.barred ? O.door : O.window); delete S.barriers[key]; G.addStack(P.inv, G.makeStack('plank', 2, S.day));
        }, 14) });
      } else if (o === O.furn) {
        const type = w.furnitureAt(x, y, P.floor);
        if (!type || seen.has(type)) continue;
        seen.add(type);
        G.furnitureOptions(out, type, x, y, key);
      } else if (o === O.car) {
        if (seen.has('car')) continue;
        seen.add('car');
        out.push({ label: 'Search car', run: () => G.search('car,' + key, 'car', 'trunk', x, y) });
        if (G.has('hose') && P.inv.some(s => s.id === 'gas_can' && s.u < 10)) out.push({ label: 'Siphon gas', run: () => G.siphon(key) });
      } else if (o === O.storage) {
        out.push({ label: 'Open storage crate', run: () => G.ui.container(S.loot['store,' + key] || (S.loot['store,' + key] = []), 'Storage crate') });
      } else if (o === O.collector) {
        const c = S.collectors.find(c => c.x === x && c.y === y);
        if (c) out.push({ label: `Fill from rain collector (${c.water.toFixed(0)}L)`, run: () => G.fill(c, 'water', true) });
      } else if (o === O.campfire) {
        const f = S.fires.find(f => f.x === x && f.y === y);
        if (f) {
          if (G.count('firewood')) out.push({ label: 'Add firewood', run: () => { G.spend('firewood', 1); f.fuel += 180; } });
          out.push({ label: 'Cook / boil water', run: () => G.ui.tab('craft') });
        }
      } else if (o === O.tree) {
        if (seen.has('tree')) continue;
        seen.add('tree');
        if (G.has('axe')) out.push({ label: 'Chop tree for firewood', run: () => G.act('Chopping', 6, () => {
          P.fatigue += 3; G.addStack(P.inv, G.makeStack('firewood', 3 + G.level('carpentry'), S.day)); G.gain('carpentry', 8);
          if (Math.random() < .3) w.set(x, y, 0, O.none);
        }, 25) });
      }
    }

    if (!bid) {
      const water = near.find(([, x, y]) => w.terrain(x, y) === T.water && !w.own(x, y));
      if (water) {
        out.push({ label: 'Fill containers (stream or pond)', run: () => G.fill(null, 'water', true) });
        if (G.has('fishing_rod')) out.push({ label: 'Fish', run: () => G.act('Fishing', 8, () => {
          G.skip(40);
          if (Math.random() < .3 + G.level('fishing') * .07) { G.addStack(P.inv, G.makeStack('fish', 1, S.day)); G.gain('fishing', 14); G.ui.log('You land a fish.', 'good'); } else { G.gain('fishing', 4); G.ui.log('Nothing biting.'); }
        }) });
      }
      const t = w.terrain(px, py);
      if (t === T.grass || t === T.forest || t === T.meadow || t === T.marsh || t === T.farm) out.push({ label: 'Forage here', run: () => G.forage() });
    }
    return out;
  };

  G.furnitureOptions = function (out, type, x, y, key) {
    const S = G.S, P = S.player, w = G.world;
    const names = { medcab: 'medicine cabinet', filecab: 'filing cabinet', gunlocker: 'gun locker', toolbench: 'workbench', toolchest: 'tool chest', waterheater: 'water heater', haybale: 'hay', firetruck: 'fire truck', tv: 'TV stand', washer: 'washer' };
    const name = names[type] || type;
    const theme = () => w.themeAt(x, y).theme;
    if (type === 'gunlocker' && !S.searched[key]) {
      out.push({ label: 'Pry open the gun locker (crowbar)', run: () => {
        if (!G.has('crowbar')) return G.ui.log("It's locked. You need a crowbar.", 'warn');
        G.act('Prying', 8, () => { G.search(key, theme(), type, x, y); }, 25);
      } });
      return;
    }
    if (type === 'sink') {
      if (S.day <= 2) out.push({ label: S.day === 1 ? 'Fill containers (tap)' : 'Fill containers (tap, weak pressure)', run: () => G.fill(null, 'tap', S.day > 1 && Math.random() < .2) });
    }
    if (type === 'toilet' || type === 'waterheater') {
      const id = 'tank,' + key;
      const left = S.loot[id] !== undefined ? S.loot[id] : type === 'toilet' ? 5 : 120;
      if (left > 0) out.push({ label: `Drain ${name} (${left.toFixed(0)}L)`, run: () => {
        const tank = { water: left };
        G.fill(tank, 'water', false, () => { S.loot[id] = tank.water; });
      } });
      if (type === 'toilet') return;
    }
    if (type === 'fireplace' || type === 'stove') {
      if (type === 'fireplace') {
        const lit = S.fires.find(f => f.x === x && f.y === y && f.floor === P.floor);
        if (!lit) out.push({ label: 'Light fireplace (2 firewood)', run: () => {
          if (G.count('firewood') < 2 || !G.has('matches|lighter')) return G.ui.log('You need 2 firewood and matches or a lighter.', 'warn');
          G.act('Lighting', 4, () => { G.spend('firewood', 2); G.useCharge(G.count('matches') ? 'matches' : 'lighter'); S.fires.push({ x, y, floor: P.floor, fuel: 300 }); });
        } });
        else {
          if (G.count('firewood')) out.push({ label: 'Add firewood', run: () => { G.spend('firewood', 1); lit.fuel += 180; } });
          out.push({ label: 'Cook / boil water', run: () => G.ui.tab('craft') });
        }
      }
    }
    if (type === 'bed' || type === 'sofa') out.push({ label: 'Sleep', run: () => G.ui.sleep(type === 'bed' ? 1 : .75) });
    if (type !== 'waterheater') out.push({ label: 'Search ' + name, run: () => G.search(key, theme(), type, x, y) });
  };

  G.search = function (key, theme, type, x, y) {
    const S = G.S;
    const open = () => G.ui.container(S.loot[key], G.FURN[type] ? type : 'trunk');
    if (S.searched[key]) return open();
    G.act('Searching', 1.2, () => {
      const t = G.world.themeAt(x, y);
      const rng = G.rngFor(S.seed, x, y, key.length, S.player.floor + 5);
      S.loot[key] = G.rollLoot(theme, type, rng, t ? t.data.w : 1, S.day);
      // a generator keeps the base fridge cold
      if (S.generatorOn && t && t.plan.id === S.baseId) S.loot[key].forEach(s => { if (s.s) s.s += 4; });
      S.searched[key] = 1;
      S.stats.searched++;
      G.gain('foraging', 1);
      open();
    }, 3);
  };

  G.fill = function (source, kind, dirty, after) {
    const P = G.S.player;
    const list = P.inv.filter(s => G.ITEMS[s.id].c === 'water' && s.u < G.ITEMS[s.id].cap);
    if (!list.length) return G.ui.log('You have nothing left to fill. Look for bottles, jugs, pots or buckets.', 'warn');
    G.act('Filling', 3, () => {
      for (const s of list) {
        const room = G.ITEMS[s.id].cap - s.u;
        const n = source ? Math.min(room, source.water) : room;
        if (n <= 0) continue;
        if (source) source.water -= n;
        s.u += n;
        if (dirty) s.dirty = true;
      }
      if (after) after();
      G.ui.log(dirty ? 'Filled. Treat it or boil it before drinking.' : 'Filled with clean water.', dirty ? 'warn' : 'good');
    });
  };

  G.siphon = function (key) {
    const S = G.S, can = S.player.inv.find(s => s.id === 'gas_can' && s.u < 10);
    const id = 'gas,' + key;
    const left = S.loot[id] !== undefined ? S.loot[id] : Math.floor(Math.random() * 12);
    G.act('Siphoning', 5, () => {
      const n = Math.min(left, 10 - can.u);
      can.u += n; S.loot[id] = left - n;
      G.gain('mechanics', 6);
      G.ui.log(n ? `You get ${n}L of gas.` : 'The tank is dry.', n ? 'good' : 'info');
    }, 6);
  };

  G.climb = function (x, y, o) {
    const P = G.S.player;
    if (P.floor) return G.ui.log('Too high to jump.');
    const dx = x + .5 - P.x, dy = y + .5 - P.y;
    const [sx, sy] = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
    const tx = x + sx + .5, ty = y + sy + .5;
    if (G.blocked(tx, ty, 0, 0)) return G.ui.log('Something is in the way on the other side.');
    G.act('Climbing', 1.5, () => {
      if (o === G.O.window) { G.world.set(x, y, 0, G.O.broken); G.noise(x, y, 22); }
      P.x = tx; P.y = ty;
      if (Math.random() < .25 && !P.worn.hands) G.hurt(5, 'cut', 'Broken glass');
    });
  };

  G.barricade = function (x, y, code) {
    const S = G.S, P = S.player;
    G.act('Hammering', 5, () => {
      G.spend('plank', 2); G.spend('nails', 4);
      G.world.set(x, y, P.floor, code);
      S.barriers[P.floor + ',' + x + ',' + y] = 60 + G.level('carpentry') * 20;
      G.gain('carpentry', 8);
    }, 18);
  };
  G.damageBarrier = function (x, y, dmg) {
    const S = G.S, key = '0,' + x + ',' + y;
    S.barriers[key] = (S.barriers[key] || 60) - dmg;
    if (Math.hypot(x - S.player.x, y - S.player.y) < 30) G.ui.log('Something is pounding on a barricade.', 'bad');
    if (S.barriers[key] <= 0) { delete S.barriers[key]; G.world.set(x, y, 0, G.O.open); G.ui.log('The barricade gives way!', 'bad'); }
  };

  G.forage = function () {
    const S = G.S, P = S.player;
    const key = 'forage,' + (P.x / 14 | 0) + ',' + (P.y / 14 | 0);
    if (S.searched[key] && S.day - S.searched[key] < 4) return G.ui.log('You have picked this patch clean. Try somewhere else.');
    G.act('Foraging', 6, () => {
      S.searched[key] = S.day;
      G.skip(30);
      const lv = G.level('foraging'), found = [];
      const roll = (id, p, q) => { if (Math.random() < p) { G.addStack(P.inv, G.makeStack(id, q, S.day)); found.push(G.ITEMS[id].n.toLowerCase()); } };
      roll('firewood', .75, 1 + Math.floor(Math.random() * 3));
      if (S.season !== 3) { roll('berries', .25 + lv * .06, 2 + Math.floor(Math.random() * 3)); roll('mushrooms', .2 + lv * .04, 2); }
      if (S.season === 2) roll('apple', .1 + lv * .03, 2);
      roll('wire', .05, 1); roll('cloth', .08, 1);
      G.gain('foraging', 9);
      G.ui.log(found.length ? 'You find ' + found.join(', ') + '.' : 'You find nothing useful.', found.length ? 'good' : 'info');
    }, 4);
  };

  G.place = function (what) {
    const S = G.S, P = S.player, w = G.world, O = G.O;
    const x = Math.floor(P.x + Math.cos(P.face) * 1.1), y = Math.floor(P.y + Math.sin(P.face) * 1.1);
    const bid = w.own(P.x | 0, P.y | 0);
    if (w.solid(x, y, P.floor, bid) || w.obj(x, y, P.floor, bid) !== O.none || (x === (P.x | 0) && y === (P.y | 0))) { G.ui.log('Face a clear spot first.', 'warn'); return false; }
    if ((what === 'collector' || what === 'generator') && w.own(x, y)) { G.ui.log('That has to go outside.', 'warn'); return false; }
    if (what === 'campfire') { if (w.own(x, y)) { G.ui.log('Not indoors. Use a fireplace.', 'warn'); return false; } w.set(x, y, 0, O.campfire); S.fires.push({ x, y, floor: 0, fuel: 240 }); }
    if (what === 'collector') { w.set(x, y, 0, O.collector); S.collectors.push({ x, y, water: 0 }); }
    if (what === 'storage') w.set(x, y, P.floor, O.storage);
    if (what === 'generator') {
      const can = P.inv.find(s => s.id === 'gas_can' && s.u > 0);
      if (!can) { G.ui.log('The generator needs gas in a gas can.', 'warn'); return false; }
      G.spend('generator', 1);
      S.generatorFuel = can.u * 180; can.u = 0; S.generatorOn = true; S.generatorAt = [x, y];
      w.set(x, y, 0, O.storage);
      G.ui.log('The generator roars. Your base fridge stays cold, and people can hear it.', 'warn');
    }
    return true;
  };

  G.craft = function (r) {
    const S = G.S, P = S.player;
    const missing = Object.entries(r.need).filter(([id, q]) => G.count(id) < q).map(([id, q]) => `${q} ${G.ITEMS[id].n}`);
    if (r.tools) for (const t of r.tools) if (!G.has(t)) missing.push(t.split('|').map(id => G.ITEMS[id].n).join(' or '));
    if (r.heat && !G.nearHeat()) missing.push('a fire, fireplace, or camp stove with propane');
    const water = r.water && P.inv.find(s => G.ITEMS[s.id].c === 'water' && s.u >= r.water);
    if (r.water && !water) missing.push(r.water + 'L of water');
    if (r.level && G.level(r.skill) < r.level) missing.push(`${G.SKILLS[r.skill]} level ${r.level}`);
    if (missing.length) return G.ui.log('Missing: ' + missing.join(', '), 'warn');
    G.ui.close();
    G.act(r.n, r.t, () => {
      if (r.place && !G.place(r.place)) return;
      for (const [id, q] of Object.entries(r.need)) G.spend(id, q);
      if (water) { water.u -= r.water; if (!water.u) water.dirty = false; }
      if (r.heat) G.useHeat();
      if (r.tools && r.tools.includes('matches|lighter')) G.useCharge(G.count('matches') ? 'matches' : 'lighter');
      if (r.give) G.addStack(P.inv, G.makeStack(r.give, r.q || 1, S.day));
      G.gain(r.skill, r.xp);
    }, r.heat ? 2 : 8);
  };

  // ------------------------------------------------------------ combat
  G.attack = function () {
    const S = G.S, P = S.player;
    if (P.cd > 0 || G.action || P.floor) return;
    const def = P.weapon ? G.ITEMS[P.weapon.id] : { dmg: 6, spd: .7, reach: 1.1 };
    P.swing = .2; P.cd = def.spd;
    const targets = S.npcs.filter(n => !n.recruited).concat(S.animals);
    const arc = (t, max) => {
      const d = Math.hypot(t.x - P.x, t.y - P.y);
      let a = Math.atan2(t.y - P.y, t.x - P.x) - P.face;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      return d <= def.reach && Math.abs(a) < max && G.world.los(P.x, P.y, t.x, t.y, 0, 0) ? d : Infinity;
    };
    const wear = () => {
      if (P.weapon && !def.gun && --P.weapon.u <= 0) { G.ui.log(`Your ${def.n.toLowerCase()} breaks.`, 'bad'); P.weapon = null; }
    };
    const apply = (t, dmg) => {
      if (t.trait === undefined) { t.hp -= dmg; t.flee = 4; if (t.hp <= 0) { G.ui.log('The coyote is dead.'); S.drops.push({ x: t.x | 0, y: t.y | 0, items: [G.makeStack('meat', 2, S.day)], name: 'the coyote' }); } }
      else G.damageNPC(t, dmg, true);
    };
    if (def.gun) {
      if (!G.count(def.ammo)) { P.cd = .3; return G.ui.log('Click. No ammunition.', 'warn'); }
      G.spend(def.ammo, 1);
      G.noise(P.x, P.y, 80);
      const best = targets.map(t => [arc(t, def.ammo === 'shells' ? .3 : .14), t]).sort((a, b) => a[0] - b[0])[0];
      if (best && best[0] < Infinity && Math.random() < .55 + G.level('aiming') * .045 - best[0] / def.reach * .3) { apply(best[1], def.dmg); G.gain('aiming', 10); }
      else G.gain('aiming', 2);
      return;
    }
    if (P.stamina < 8) { P.cd = 1; return G.ui.log('Too winded to swing.', 'warn'); }
    P.stamina -= 6 + def.spd * 4;
    G.noise(P.x, P.y, 6);
    const hit = targets.map(t => [arc(t, 1), t]).sort((a, b) => a[0] - b[0])[0];
    if (hit && hit[0] < Infinity) {
      const t = hit[1];
      let dmg = def.dmg * (1 + G.level('melee') * .08) * (.8 + Math.random() * .4) * (P.fatigue > 75 ? .7 : 1);
      if (t.trait !== undefined && P.sneaking && t.state === 'idle' && !G.canSee(t)) dmg *= 2;
      apply(t, dmg);
      G.gain('melee', 6);
      wear();
    }
  };
  G.shove = function () {
    const S = G.S, P = S.player;
    if (P.cd > 0 || P.stamina < 10) return;
    P.cd = .8; P.stamina -= 10; P.swing = .2;
    for (const t of S.npcs.filter(n => !n.recruited).concat(S.animals)) {
      const d = Math.hypot(t.x - P.x, t.y - P.y);
      if (d > 1.6 || d === 0) continue;
      const nx = t.x + (t.x - P.x) / d * 1.3, ny = t.y + (t.y - P.y) / d * 1.3;
      if (!G.blocked(nx, ny, 0, 0)) { t.x = nx; t.y = ny; }
      t.cd = 1.2;
    }
  };

  // ------------------------------------------------------------ time and needs
  let popClock = 0, saveClock = 0;

  // advance the world by some game minutes
  G.minutes = function (m, asleep, rest) {
    const S = G.S, P = S.player, w = G.world;
    const h = m / 60;
    S.min += m;
    while (S.min >= 1440) { S.min -= 1440; G.newDay(); }

    if (Math.random() < h / 7) {
      const r = Math.random();
      S.weather = r < .7 ? 'clear' : S.season === 3 && r < .95 ? 'snow' : 'rain';
    }
    if (S.season === 3) S.snow = Math.max(0, Math.min(1, S.snow + (S.weather === 'snow' ? h * .2 : G.outdoorTemp() > 34 ? -h * .05 : 0)));
    else S.snow = 0;

    for (const f of S.fires) f.fuel -= m * (S.weather === 'rain' && !w.own(f.x, f.y) ? 3 : 1);
    for (const f of S.fires.filter(f => f.fuel <= 0)) if (w.obj(f.x, f.y, f.floor, w.own(f.x, f.y)) === G.O.campfire) w.set(f.x, f.y, f.floor, G.O.none);
    S.fires = S.fires.filter(f => f.fuel > 0);
    if (S.weather === 'rain') for (const c of S.collectors) c.water = Math.min(40, c.water + h * 4);
    if (S.generatorOn && (S.generatorFuel -= m) <= 0) { S.generatorOn = false; G.ui.log('The generator sputters out of gas.', 'warn'); }
    if (S.lightOn) {
      const torch = P.inv.find(s => s.id === 'flashlight');
      if (!torch || (torch.charge -= m) <= 0) S.lightOn = false;
    }

    const bid = w.own(P.x | 0, P.y | 0);
    P.thirst += h * (asleep ? 1.8 : P.running && P.moving ? 6 : 3.1) * (S.season === 1 ? 1.3 : 1);
    P.hunger += h * (asleep ? .9 : 1.9) * (S.season === 3 ? 1.2 : 1);
    if (asleep) P.fatigue -= h * 12 * rest; else P.fatigue += h * 4.6;

    // warmth: temperature you feel versus what keeps you comfortable
    let feels = G.outdoorTemp();
    if (bid) feels += P.floor < 0 ? 8 : 9;
    if (S.fires.some(f => f.floor === P.floor && Math.hypot(f.x + .5 - P.x, f.y + .5 - P.y) < 6)) feels += 30;
    for (const s of Object.values(P.worn)) feels += G.ITEMS[s.id].warm || 0;
    if (asleep && G.count('sleeping_bag')) feels += 18;
    if (!bid && S.weather === 'rain' && !P.worn.coat) P.wet = Math.min(100, P.wet + h * 120);
    else P.wet = Math.max(0, P.wet - h * 40);
    feels -= P.wet * .12;
    if (P.moving) feels += P.running ? 10 : 4;
    S.feels = Math.round(feels);
    if (feels < 58) P.warmth -= h * (58 - feels) * .5; else P.warmth += h * 30;

    let drain = 0, cause = 'injuries';
    const bad = (n, why) => { drain += n; cause = why; };
    if (P.thirst > 85) bad((P.thirst - 85) * .25, 'thirst');
    if (P.hunger > 90) bad((P.hunger - 90) * .15, 'starvation');
    if (P.warmth < 30) bad((30 - P.warmth) * .25, 'the cold');
    if (P.sickness > 50) bad((P.sickness - 50) * .08, 'illness');
    if (S.feels > 92) P.thirst += h * 2;

    for (const wd of P.wounds) {
      wd.heal -= m / 6 * (wd.bandaged ? 1 : .35);
      if (!wd.bandaged && wd.type !== 'scratch') bad(wd.type === 'cut' || wd.type === 'bite' ? 1.5 : 4, 'blood loss');
      if (!wd.clean && wd.heal > 0) wd.infection += h * (wd.type === 'bite' ? 2.2 : wd.type === 'scratch' ? .4 : 1.3) * (1 - Math.min(.5, G.level('firstaid') * .08));
      if (wd.infection > 50) bad((wd.infection - 50) * .06, 'an infected wound');
    }
    P.wounds = P.wounds.filter(wd => wd.heal > 0 || wd.infection > 30);
    P.sickness -= h * 2.2;
    P.pain -= h * 8;
    P.sprain -= m;
    if (drain) P.health -= drain * h;
    else if (P.hunger < 60 && P.thirst < 60) P.health += h * (asleep ? 3 : 1);

    for (const k of ['thirst', 'hunger', 'fatigue', 'sickness', 'warmth', 'pain']) P[k] = Math.max(0, Math.min(100, P[k]));
    P.health = Math.min(100, P.health);
    if (P.health <= 0) G.die(cause);
  };

  G.skip = m => { G.minutes(m, false, 1); };

  G.sleep = function (hours, rest) {
    const S = G.S, P = S.player, w = G.world;
    const bid = w.own(P.x | 0, P.y | 0);
    let woke = null;
    for (let i = 0; i < hours * 4 && !S.over; i++) {
      G.minutes(15, true, rest);
      // is the house secure?
      let holes = 0;
      if (bid) {
        const p = w.plan(bid - 1), fl = p.floors[0];
        for (const e of fl.entries) {
          const o = w.obj(p.b.x0 + e.x, p.b.y0 + e.y, 0, 0);
          if (o === G.O.open) holes += 2; else if (o === G.O.door) holes += 1;
        }
      } else holes = 6;
      const guards = S.npcs.filter(n => n.recruited).length;
      const risk = .0022 * holes * G.desperation() * 2.5 * (S.generatorOn ? 2 : 1) / (1 + guards * 2);
      if (Math.random() < risk) { woke = 'intruder'; break; }
      if (P.thirst > 85 || P.hunger > 92) { woke = 'need'; break; }
      if (P.warmth < 20) { woke = 'cold'; break; }
    }
    if (S.over) return;
    if (woke === 'intruder') {
      const before = S.nextId;
      const a = Math.random() * 6.28;
      for (let r = 8; r < 30 && S.nextId === before; r += 2) {
        const x = Math.floor(P.x + Math.cos(a + r) * r), y = Math.floor(P.y + Math.sin(a + r) * r);
        if (!w.solid(x, y, 0, 0) && !w.own(x, y)) G.spawnRaider(x + .5, y + .5);
      }
      G.ui.log('You jolt awake. Someone is trying to get in.', 'bad');
    } else if (woke === 'need') G.ui.log('Thirst and hunger wake you.', 'warn');
    else if (woke === 'cold') G.ui.log('You wake up shivering. You need heat or layers.', 'warn');
    else G.ui.log(`You wake. It's ${G.clock()}.`);
    G.save();
  };

  G.clock = () => {
    const h = G.S.min / 60 | 0, m = G.S.min % 60 | 0;
    return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  };

  G.newDay = function () {
    const S = G.S;
    S.day++;
    if ((S.day - 1) % 45 === 0) { S.season = (S.season + 1) % 4; if (S.season === 3) S.snow = .6; G.ui.log(`The season is turning: ${G.SEASONS[S.season]}.`, 'warn'); }
    const news = {
      2: 'The taps are down to a trickle. This is the last day for tap water.',
      3: 'The water is gone. Toilet tanks, water heaters, rain and streams are what is left.',
      5: 'You hear glass breaking somewhere in the night. People are getting desperate.',
      10: 'Gunshots from the direction of Bay Road. Trust is running out.',
      20: 'Few people ask politely anymore.',
      30: 'A month in. Hamilton is not the town it was.',
    };
    if (news[S.day]) G.ui.log(news[S.day], 'warn');
    else G.ui.log(`Day ${S.day}. You're still here.`);
    // companions eat, or leave
    const P = S.player;
    for (const n of S.npcs.filter(n => n.recruited)) {
      const food = P.inv.find(s => G.ITEMS[s.id].c === 'food');
      const water = P.inv.find(s => G.ITEMS[s.id].c === 'water' && s.u >= 1 && !s.dirty);
      if (food) G.takeOne(P.inv, food);
      if (water) water.u -= 1;
      n.morale = (n.morale === undefined ? 3 : n.morale) + (food && water ? 1 : -1);
      n.morale = Math.min(4, n.morale);
      if (n.morale <= 0) { n.recruited = false; n.attitude = -10; G.ui.log(`${n.name} is tired of going hungry and leaves.`, 'bad'); }
      else if (!food || !water) G.ui.log(`${n.name} goes without ${!food ? 'food' : 'water'}. Keep some in your pack.`, 'warn');
      else if (n.order === 'guard' && Math.random() < .6) {
        const gift = ['firewood', 'berries', 'cloth', 'nails', 'can_soup', 'bottle'][Math.floor(Math.random() * 6)];
        G.addStack(P.inv, G.makeStack(gift, gift === 'nails' ? 6 : 1, S.day));
        G.ui.log(`${n.name} scavenged some ${G.ITEMS[gift].n.toLowerCase()} while keeping watch.`, 'good');
      }
    }
    G.save();
  };

  // ------------------------------------------------------------ main loop
  G.update = function (dt) {
    const S = G.S, P = S.player, w = G.world, K = G.keys;
    P.cd = (P.cd || 0) - dt; P.swing = Math.max(0, (P.swing || 0) - dt); P.hitT = Math.max(0, (P.hitT || 0) - dt);

    let sx = (K.d || K.arrowright ? 1 : 0) - (K.a || K.arrowleft ? 1 : 0);
    let sy = (K.s || K.arrowdown ? 1 : 0) - (K.w || K.arrowup ? 1 : 0);
    P.moving = !!(sx || sy);
    P.running = !!K.shift && P.stamina > 3 && !P.sneaking && !P.sprain;
    if (P.moving) {
      G.action = null;
      // screen directions to world directions
      let dx = sx + sy * 2, dy = -sx + sy * 2;
      if (!sx) { dx = sy; dy = sy; } else if (!sy) { dx = sx; dy = -sx; }
      const l = Math.hypot(dx, dy);
      let speed = P.running ? 5.4 : P.sneaking ? 1.5 : 3;
      if (P.sprain > 0) speed *= .65;
      if (P.pain > 60) speed *= .85;
      if (G.weight() > G.capacity()) speed *= .5;
      if (w.terrain(P.x | 0, P.y | 0) === G.T.marsh) speed *= .7;
      const mx = dx / l * speed * dt, my = dy / l * speed * dt;
      const bid = w.own(P.x | 0, P.y | 0);
      if (!G.blocked(P.x + mx, P.y, P.floor, bid)) P.x += mx;
      if (!G.blocked(P.x, P.y + my, P.floor, bid)) P.y += my;
      P.face = Math.atan2(dy, dx);
      P.noiseT = (P.noiseT || 0) - dt;
      if (P.noiseT <= 0) { P.noiseT = .5; if (!P.sneaking) G.noise(P.x, P.y, P.running ? 10 : 4); }
    }
    if (P.running && P.moving) P.stamina -= dt * 9; else P.stamina += dt * (P.fatigue > 75 ? 4 : 10);
    P.stamina = Math.max(0, Math.min(100 - P.fatigue * .4, P.stamina));

    if (G.action) {
      const a = G.action;
      a.t += dt; a.tick -= dt;
      if (a.noise && a.tick <= 0) { a.tick = 1; G.noise(P.x, P.y, a.noise); }
      if (a.t >= a.dur) { G.action = null; a.done(); }
    }

    G.minutes(dt, false, 1); // one real second is one game minute
    if (S.over) return;
    if (S.generatorOn && (G.genClock = (G.genClock || 0) - dt) <= 0) { G.genClock = 5; G.noise(S.generatorAt[0], S.generatorAt[1], 35); }
    G.updateActors(dt);
    popClock -= dt; saveClock += dt;
    if (popClock <= 0) { popClock = 2; G.populate(); }
    if (saveClock > 20) { saveClock = 0; G.save(); }
  };
})();
