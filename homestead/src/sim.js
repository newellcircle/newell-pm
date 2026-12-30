'use strict';
// The rules: state, time, weather, warmth, stores, rooms, power and water. No DOM here.
(function () {
  const H = globalThis.H, G = H.G, N = H.N;
  const key = H.key = (x, y) => y * N + x;

  // ------------------------------------------------------------ the changing world
  H.newState = function (seed, startMonth) {
    H.land = H.makeWorld(seed);
    const S = H.S = {
      v: 2, seed, day: 1, startMonth, hour: 8, weather: 'clear', tnoise: 0, snow: startMonth < 2 || startMonth === 11 ? .8 : 0,
      x: H.HOME.x + .5, y: H.HOME.y + .5, health: 100, reserves: 80, fed: 100, water: 70, warmth: 100, rest: 90, vitc: 80,
      inv: { flashlight: 1 }, flash: 6, lightOn: true, food: [], wood: [], stored: 2, tank: 0, charge: 0,
      changes: {}, cellChanges: {}, roofs: {}, plots: [], snares: [], cars: H.land.cars, driving: -1, taps: 0, sap: 0, sapb: 0,
      seeds: { potatoes: 4, kale: 4 }, books: {}, found: {}, picked: {}, log: [], skills: {}, winters: 0, autoEat: true, over: false,
    };
    H.addFood('bar', 14);
    H.note(`${H.date()}. The grid is gone and nobody is coming. You have a pack, a knife, a hatchet, a weak flashlight and fourteen energy bars. A road runs east to town.`, 'warn');
    return S;
  };
  H.load = function (saved) {
    H.S = saved;
    H.land = H.makeWorld(saved.seed);
    for (const [k, v] of Object.entries(saved.changes)) if (v) H.land.things.set(+k, v); else H.land.things.delete(+k);
    for (const [k, v] of Object.entries(saved.cellChanges)) if (v) H.land.cells.set(+k, v); else H.land.cells.delete(+k);
    H.land.cars = saved.cars;
  };
  H.thing = (x, y) => H.land.things.get(key(x, y));
  H.setThing = function (x, y, v) {
    if (v) H.land.things.set(key(x, y), v); else H.land.things.delete(key(x, y));
    H.S.changes[key(x, y)] = v;
  };
  H.cell = (x, y) => H.land.cells.get(key(x, y));
  H.setCell = function (x, y, c) {
    if (c && (c.f || c.w || c.obj)) H.land.cells.set(key(x, y), c); else { H.land.cells.delete(key(x, y)); c = null; }
    H.S.cellChanges[key(x, y)] = c;
  };
  H.ground = (x, y) => x < 0 || y < 0 || x >= N || y >= N ? G.water : H.land.ground[key(x, y)];
  H.solid = function (x, y, driving) {
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || y < 0 || x >= N || y >= N) return true;
    if (H.ground(x, y) === G.water && H.high() > 34) return true;
    const o = H.thing(x, y);
    if (o && (o.t === 'tree' || o.t === 'rock' || o.t === 'logpile' || o.t === 'site')) return true;
    const c = H.cell(x, y);
    if (!c) return false;
    if (c.w === 'wall' || c.w === 'window' || (c.w === 'door' && c.locked)) return true;
    if (driving) return !!c.w || !!c.obj || !!c.f;
    return !!c.obj && c.obj.t !== 'fire' && c.obj.t !== 'deadfall';
  };

  H.note = (text, cls) => { const S = H.S; S.log.push({ d: S.day, text, cls: cls || 'info' }); if (S.log.length > 60) S.log.shift(); if (H.onNote) H.onNote(text, cls); };

  // ------------------------------------------------------------ calendar and weather
  H.DAYS_PER_MONTH = 8;
  H.month = () => (H.S.startMonth + Math.floor((H.S.day - 1) / H.DAYS_PER_MONTH)) % 12;
  H.date = () => `${H.MONTHS[H.month()]} ${Math.floor((H.S.day - 1) % H.DAYS_PER_MONTH * 3.8) + 1}`;
  H.season = () => [3, 3, 0, 0, 0, 1, 1, 1, 2, 2, 2, 3][H.month()];
  H.temp = function (hour) {
    const S = H.S, m = H.month(), f = ((S.day - 1) % H.DAYS_PER_MONTH) / H.DAYS_PER_MONTH - .5, n = f < 0 ? (m + 11) % 12 : (m + 1) % 12;
    const blend = i => H.CLIMATE[m][i] * (1 - Math.abs(f)) + H.CLIMATE[n][i] * Math.abs(f);
    const hi = blend(0), lo = blend(1), h = hour === undefined ? S.hour : hour;
    return Math.round((hi + lo) / 2 + (hi - lo) / 2 * Math.cos((h - 15) / 24 * 2 * Math.PI) + S.tnoise);
  };
  H.low = () => H.temp(4);
  H.high = () => H.temp(15);
  H.daylight = () => { const [a, b] = H.DAYLIGHT[H.month()]; return [a, b]; };
  H.isDark = () => { const [rise, set] = H.daylight(); return H.S.hour < rise - .3 || H.S.hour > set + .5; };

  function newWeather() {
    const S = H.S, m = H.month(), r = Math.random();
    S.tnoise = Math.max(-12, Math.min(12, S.tnoise * .5 + (Math.random() - .5) * 11));
    if (r < .56) S.weather = 'clear';
    else if (r < .72) S.weather = 'cloudy';
    else S.weather = r > .96 && (m >= 10 || m <= 2) ? 'blizzard' : H.temp(12) <= 34 ? 'snow' : 'rain';
  }

  // ------------------------------------------------------------ stores
  H.count = id => H.S.inv[id] || 0;
  H.give = (id, q) => { H.S.inv[id] = Math.round(((H.S.inv[id] || 0) + q) * 10) / 10; };
  H.addFood = function (id, q) {
    if (q <= 0) return;
    const S = H.S, life = H.FOODS[id].life, b = S.food.find(f => f.id === id && Math.abs(f.life - life) < 1);
    if (b) b.q += q; else S.food.push({ id, q, life });
  };
  H.foodCount = id => H.S.food.reduce((a, f) => a + (f.id === id ? f.q : 0), 0);
  H.takeFood = function (id, q) {
    const S = H.S;
    for (const f of S.food.filter(f => f.id === id).sort((a, b) => a.life - b.life)) { const n = Math.min(q, f.q); f.q -= n; q -= n; }
    S.food = S.food.filter(f => f.q > 0);
  };
  H.foodDays = () => H.S.food.reduce((a, f) => a + H.FOODS[f.id].kcal * f.q, 0) / 2500;
  H.woodTotal = () => Math.round(H.S.wood.reduce((a, w) => a + w.q, 0));
  H.woodDry = () => Math.round(H.S.wood.reduce((a, w) => a + (w.dry >= .75 ? w.q : 0), 0));
  H.addWood = function (sp, q, dry) {
    const b = H.S.wood.find(w => w.sp === sp && Math.abs(w.dry - dry) < .1);
    if (b) b.q += q; else H.S.wood.push({ sp, q, dry });
  };
  H.burn = function (need) {
    let got = 0;
    for (const w of H.S.wood.slice().sort((a, b) => b.dry - a.dry)) {
      if (got >= need) break;
      const per = H.TREES[w.sp].heat * (.4 + .6 * Math.min(1, w.dry / .75)), use = Math.min(w.q, (need - got) / per);
      w.q -= use; got += use * per;
    }
    H.S.wood = H.S.wood.filter(w => w.q > .05);
    return need ? Math.min(1, got / need) : 1;
  };
  H.knows = book => !!(H.S.books[book] && H.S.books[book].done);
  // hours a job takes, allowing for what you have read and whether you can see
  H.hours = function (base, book) {
    let h = base * (book && H.knows(book) ? .65 : 1);
    if (H.isDark() && !H.lit()) h *= 2.5;
    return h;
  };

  // ------------------------------------------------------------ pieces, rooms, shelter
  H.objects = function (type) {
    const out = [];
    for (const [k, c] of H.land.cells) if (c.obj && c.obj.t === type && c.b === undefined) out.push({ x: k % N, y: (k / N) | 0, o: c.obj });
    return out;
  };
  H.near = (type, r) => H.objects(type).find(o => Math.hypot(o.x + .5 - H.S.x, o.y + .5 - H.S.y) < (r || 3));
  // the enclosed space around a tile: its floor tiles and walls, or null if it opens to outdoors
  H.room = function (x, y) {
    const c = H.cell(x, y);
    if (!c || !c.f || c.w) return null;
    const tiles = [key(x, y)], walls = [], seen = new Set(tiles);
    for (let i = 0; i < tiles.length; i++) {
      const k = tiles[i], cx = k % N, cy = (k / N) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        const nk = key(cx + dx, cy + dy);
        if (seen.has(nk)) continue;
        const n = H.land.cells.get(nk);
        if (n && n.w) { seen.add(nk); walls.push(nk); continue; }
        if (dx && dy) continue;
        if (!n || !n.f) return null;
        seen.add(nk); tiles.push(nk);
        if (tiles.length > 140) return null;
      }
    }
    return { tiles, walls };
  };
  // where you are: indoors under a roof, and what heats it
  H.shelter = function () {
    const S = H.S, x = Math.floor(S.x), y = Math.floor(S.y), c = H.cell(x, y);
    if (S.driving >= 0) return { roof: false, car: true, size: 4, heat: null };
    let room = H.room(x, y);
    if (c && c.w === 'door') for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) room = room || H.room(x + dx, y + dy);
    if (!room) return { roof: false, size: 0, heat: null };
    const town = c && c.b !== undefined;
    const roof = town || room.tiles.every(k => S.roofs[k]);
    let heat = null, bed = false;
    for (const k of room.tiles) {
      const o = H.land.cells.get(k).obj;
      if (o && (o.t === 'stove' || (o.t === 'hearth' && heat !== 'stove'))) heat = o.t;
      if (o && (o.t === 'bed' || o.t === 'oldbed')) bed = true;
    }
    return { roof, size: room.tiles.length, heat, bed, room, town };
  };
  // how much warmth a heater gives this room, and the firewood it takes a night
  H.heating = function (sh) {
    if (!sh.heat) return { gain: 0, wood: 0 };
    const good = sh.heat === 'stove', big = Math.max(1, sh.size / 9);
    const vented = good && H.knows('venting');
    return { gain: (good ? 40 : 32) / Math.sqrt(big), wood: (good ? (vented ? 2 : 2.8) : 4) * Math.sqrt(big) };
  };

  // ------------------------------------------------------------ light
  H.lampPower = () => H.S.charge > 0 && H.objects('lamp').length > 0;
  H.lights = function () {
    const S = H.S, out = [];
    const wood = H.woodTotal() > 0;
    for (const [type, r] of [['fire', 6], ['smoker', 2.5], ['hearth', 5], ['stove', 3.5]]) if (wood) for (const o of H.objects(type)) out.push({ x: o.x + .5, y: o.y + .5, r });
    if (S.charge > 0) for (const o of H.objects('lamp')) out.push({ x: o.x + .5, y: o.y + .5, r: 7 });
    if (S.driving >= 0) { const c = S.cars[S.driving], [dx, dy] = [[1, 0], [0, 1], [-1, 0], [0, -1]][c.dir]; out.push({ x: c.x + dx * 6, y: c.y + dy * 6, r: 7 }, { x: c.x, y: c.y, r: 4 }); }
    const hand = H.handLight();
    if (hand) out.push({ x: S.x, y: S.y, r: hand === 'lantern' ? 5 : 4 });
    return out;
  };
  H.handLight = function () {
    const S = H.S;
    if (!S.lightOn) return null;
    if (H.count('lantern') && H.count('oil') > 0) return 'lantern';
    if (H.count('flashlight') && S.flash > 0) return 'flashlight';
    return null;
  };
  H.lit = () => H.lights().some(l => Math.hypot(l.x - H.S.x, l.y - H.S.y) < l.r * .8);

  // ------------------------------------------------------------ time
  // Advance some hours. work: 0 idle, 1 light, 2 heavy
  H.pass = function (hours, work, asleep) {
    const S = H.S;
    while (hours > 0 && !S.over) {
      const h = Math.min(hours, .25); hours -= h;
      S.hour += h;
      S.fed -= h * (2.8 + work * 1.3) * (S.warmth < 60 ? 1.3 : 1);
      S.water -= h * (2.4 + work * 1.2) * (H.temp() > 75 ? 1.5 : 1);
      S.rest += asleep ? h * 12.5 : -h * (2.2 + work * 2);
      if (S.fed < 40 && S.autoEat) H.eat();
      if (S.water < 45) H.drink();
      if (!asleep) {
        const sh = H.shelter();
        let feels = H.temp() + 12 + work * 9 + H.clothes();
        if (sh.car) feels += 14;
        if (sh.roof) feels += 18 + (H.woodTotal() > 0 ? H.heating(sh).gain * .6 : 0);
        else if (H.near('fire') && H.woodTotal() > 0 && H.temp() < 50) { feels += 18; H.burn(h * .12); }
        if ((S.weather === 'rain' && !sh.roof && !sh.car) || (S.weather === 'blizzard' && !sh.roof)) feels -= 15;
        S.warmth += h * (feels >= 50 ? 16 : -(50 - feels) * .42);
        if (H.isDark()) {
          const hand = H.handLight();
          if (hand === 'lantern') H.give('oil', -Math.min(H.count('oil'), h));
          else if (hand === 'flashlight') S.flash = Math.max(0, S.flash - h);
          if (H.lampPower()) S.charge = Math.max(0, S.charge - h * H.objects('lamp').length);
        }
      }
      let drain = 0, why = '';
      const bad = (v, w) => { if (v > 0) { drain += v; why = w; } };
      bad(S.fed <= 0 && S.reserves <= 0 ? 1.6 : 0, 'starvation');
      bad(S.water <= 0 ? 2.5 : 0, 'thirst');
      bad(S.warmth < 30 ? (30 - S.warmth) * .16 : 0, 'the cold');
      bad(S.vitc <= 0 ? .28 : 0, 'scurvy');
      if (S.fed <= 0) S.reserves -= h * .55; else if (S.fed > 70) S.reserves += h * .1;
      if (drain) S.health -= drain * h;
      else if (S.fed > 30 && S.water > 30) S.health += h * (asleep ? 1.4 : .4);
      for (const k of ['health', 'reserves', 'fed', 'water', 'warmth', 'rest']) S[k] = Math.max(0, Math.min(100, S[k]));
      if (S.health <= 0) H.die(why || 'exhaustion');
      if (S.hour >= 24) { S.hour -= 24; H.newDay(); }
    }
  };
  H.clothes = () => (H.count('coat') ? 14 : 0) + (H.count('mitts') ? 6 : 0);

  H.eat = function () {
    const S = H.S;
    let guard = 0;
    if (S.vitc < 40 && H.count('vitamins') > 0) { H.give('vitamins', -1); S.vitc = 100; H.note('You take vitamins.'); }
    while (S.fed < 85 && guard++ < 12) {
      const ok = S.food.filter(f => H.FOODS[f.id].kcal > 0 && (!H.FOODS[f.id].raw || H.woodTotal() > 0));
      if (!ok.length) break;
      ok.sort((a, b) => (S.vitc < 50 ? (H.FOODS[b.id].c || 0) - (H.FOODS[a.id].c || 0) : 0) || a.life - b.life);
      const f = ok[0], d = H.FOODS[f.id];
      if (d.raw) H.burn(.15);
      f.q--; if (!f.q) S.food.splice(S.food.indexOf(f), 1);
      S.fed = Math.min(100, S.fed + d.kcal / 25);
      S.vitc = Math.min(100, S.vitc + (d.c || 0) * .6);
    }
  };
  H.waterCap = () => 2 + H.count('jars') * 10 + H.count('pot') * 4;
  H.drink = function () {
    const S = H.S;
    // a plumbed sink or a barrel tops you up when you are beside it
    if (H.near('sink') && H.objects('pump').length) S.stored = H.waterCap();
    if (S.tank >= 1 && H.near('barrel')) { const n = Math.min(S.tank, H.waterCap() - S.stored); S.stored += n; S.tank -= n; }
    if (S.stored < 1 && S.snow > .1 && H.woodTotal() > 0 && H.near('fire') && H.count('pot')) { H.burn(.4); S.stored = 2; }
    while (S.water < 85 && S.stored >= .5) { S.stored -= .5; S.water += 25; }
  };

  H.newDay = function () {
    const S = H.S, was = H.month();
    S.day++;
    newWeather();
    const m = H.month(), low = H.low(), high = H.high();
    if (m !== was) {
      H.note(`${H.MONTHS[m]}. ${H.ALMANAC[m]}`, 'month');
      if (m === 3 && S.day > 24) { S.winters++; H.note(`You made it through ${S.winters === 1 ? 'a winter' : S.winters + ' winters'}.`, 'good'); }
    }
    if (S.weather === 'snow' || S.weather === 'blizzard') S.snow = Math.min(1, S.snow + (S.weather === 'blizzard' ? .6 : .3));
    else if (high > 34) S.snow = Math.max(0, S.snow - (high - 34) * .02);
    if (S.weather === 'blizzard') H.note('A nor’easter is blowing. Stay indoors.', 'bad');
    S.vitc = Math.max(0, S.vitc - 3.2);
    if (S.vitc < 20 && S.vitc > 12) H.note('Your gums ache. You need fresh food, vitamins or pine needle tea.', 'bad');

    const frozen = high <= 34, cellar = H.objects('cellar').length > 0;
    for (const f of S.food) {
      const d = H.FOODS[f.id];
      let rate = 1;
      if (frozen && (d.raw || d.cold)) rate = d.raw ? 0 : .5;
      if (d.cold && cellar) rate = .12;
      if (!frozen && high > 75) rate *= 1.4;
      f.life -= rate;
    }
    const lost = S.food.filter(f => f.life <= 0);
    if (lost.length) H.note('Spoiled: ' + lost.map(f => `${f.q} ${H.FOODS[f.id].n.toLowerCase()}`).join(', ') + '.', 'bad');
    S.food = S.food.filter(f => f.life > 0);

    const shed = H.objects('woodshed').length > 0;
    for (const w of S.wood) {
      if (!shed && (S.weather === 'rain' || S.weather === 'snow')) w.dry = Math.max(0, w.dry - .02);
      else w.dry = Math.min(1, w.dry + .75 / H.TREES[w.sp].cure * (shed ? 1.5 : .8) * (m >= 4 && m <= 8 ? 1.3 : .7));
    }
    // electricity and rain water
    const panels = H.objects('panel').length, cap = H.objects('battery').length * 40;
    const sun = { clear: 1, cloudy: .4, rain: .2, snow: .1, blizzard: 0 }[S.weather] * (H.daylight()[1] - H.daylight()[0]);
    S.charge = Math.min(cap, S.charge + panels * sun * 1.2);
    if (S.weather === 'rain') S.tank = Math.min(H.objects('barrel').length * 40, S.tank + H.objects('barrel').length * 15);

    const fence = H.objects('fence').length >= 8;
    for (const p of S.plots) {
      if (!p.crop) continue;
      const c = H.CROPS[p.crop];
      if (low <= (c.very ? 18 : c.hardy ? 27 : 33) && !p.dead) { p.dead = true; H.note(`Frost killed the ${c.n.toLowerCase()}.`, 'bad'); }
      if (p.dead) continue;
      p.wet = S.weather === 'rain' ? 3 : Math.max(0, p.wet - (high > 75 ? 1.5 : 1));
      p.weeds = Math.min(1, p.weeds + .07);
      if (high > 48) p.age += (p.wet > 0 ? 1 : .35) * (1 - p.weeds * .6);
      if (!fence && p.age > 5 && Math.random() < .018) { p.dead = true; H.note(`Deer ate your ${c.n.toLowerCase()}. A fence would help.`, 'bad'); }
    }
    const odds = (H.season() === 3 ? .18 : .22) + (H.knows('trapping') ? .15 : 0);
    for (const s of S.snares) if (!s.catch && Math.random() < odds) s.catch = true;
    for (const d of H.objects('deadfall')) if (!d.o.catch && Math.random() < odds) { d.o.catch = true; H.setCell(d.x, d.y, H.cell(d.x, d.y)); }
    if (S.taps && m >= 1 && m <= 3 && low < 31 && high > 36) S.sap = Math.min(S.taps * 3, S.sap + S.taps);

    // the house keeps a fire going on cold days
    const sh = H.shelter();
    if (sh.roof && sh.heat && high < 40) H.burn(H.heating(sh).wood * .7);
    if (H.onNewDay) H.onNewDay();
  };

  // ------------------------------------------------------------ sleeping
  H.sleep = function () {
    const S = H.S, low = H.low(), sh = H.shelter(), hours = Math.max(5, (30 - S.hour) % 24 || 24);
    const fire = !sh.roof && !sh.car && H.near('fire', 4);
    const wild = !sh.roof && !sh.car && (S.weather === 'blizzard' || S.weather === 'rain') ? 14 : 0;
    let feels = low + H.clothes() + (H.count('blanket') ? 12 : 0) + (sh.roof ? 20 : sh.car ? 10 : 0) - wild;
    let burned = 0;
    if (feels < 55) {
      const before = H.woodTotal();
      if (sh.roof && sh.heat) { const h = H.heating(sh); feels += h.gain * H.burn(h.wood * Math.min(1, (55 - feels) / h.gain)); }
      else if (fire) feels += 18 * H.burn((55 - feels) / 2.5);
      burned = before - H.woodTotal();
    }
    // an unvented stove can poison the air
    if (sh.heat === 'stove' && burned > 0 && !H.knows('venting') && Math.random() < .12) { S.health -= 30; H.note('You wake with a pounding head. The stove is venting badly. There is a book on that.', 'bad'); }
    H.pass(hours, 0, true);
    if (sh.bed) S.rest = 100;
    if (S.over) return;
    if (feels >= 42) S.warmth = 100;
    else {
      S.warmth = Math.max(0, S.warmth - (42 - feels) * 2.2);
      const hurt = Math.max(0, 34 - feels) * .9;
      S.health -= hurt; S.rest = Math.max(0, S.rest - 30);
      H.note(hurt > 8 ? 'A bitter night. You nearly did not wake up.' : 'You slept cold and badly.', 'bad');
      if (S.health <= 0) return H.die('the cold');
    }
    H.note(`Morning, ${H.date()}. ${H.temp()}°F, ${S.weather}.${burned > 0 ? ` Burned ${burned} armloads overnight.` : ''}`);
  };

  H.die = function (cause) {
    if (H.S.over) return;
    H.S.over = true; H.S.cause = cause;
    if (H.onDeath) H.onDeath(cause);
  };

  // ------------------------------------------------------------ hunting
  H.animals = [];
  H.shoot = function (a) {
    const S = H.S, rifle = H.count('rifle') && H.count('rounds') > 0, bow = H.count('bow') && H.count('arrows') > 0;
    if (!rifle && !bow) return H.note('You need a bow or a rifle. Snares catch hares.', 'warn');
    const d = Math.hypot(a.x - S.x, a.y - S.y), range = rifle ? 16 : 8;
    if (d > range) return H.note('Too far.', 'warn');
    H.give(rifle ? 'rounds' : 'arrows', -1);
    const chance = (rifle ? .85 : .6) + (H.knows('trapping') ? .1 : 0) - d / range * .35;
    if (Math.random() < chance) {
      H.animals.splice(H.animals.indexOf(a), 1);
      H.pass(2, 2);
      H.addFood('meat', 16); H.give('hide', 1); H.give('cord', 2);
      H.note(`A clean shot. You dress it out: 16 meat, a hide and sinew.`, 'good');
      if (!rifle) H.give('arrows', 1);
    } else { a.flee = 6; H.note('A miss. It bolts.'); }
  };
})();
