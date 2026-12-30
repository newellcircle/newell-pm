'use strict';
// The simulation. No drawing or DOM here, so it can be run and tested on its own.
(function () {
  const H = globalThis.H;
  const N = H.N = 140; // map is N x N tiles, about 2 m each
  const G = H.G = { grass: 0, forest: 1, water: 2, marsh: 3, rock: 4, sand: 5, meadow: 6 };

  function rng32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const hash = H.hash = (x, y, s) => {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s | 0, 1274126177) | 0;
    h = Math.imul(h ^ h >>> 13, 1103515245);
    return ((h ^ h >>> 16) >>> 0) / 4294967296;
  };
  function noise(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y), f = v => v * v * (3 - 2 * v);
    const u = f(x - xi), v = f(y - yi), a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  // ------------------------------------------------------------ land
  // The same seed always gives the same land; changes are kept in the saved state.
  H.makeLand = function (seed) {
    const ground = new Uint8Array(N * N), things = new Map(), r = rng32(seed);
    const at = (x, y) => y * N + x;
    const mid = N >> 1;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const wood = noise(x / 14, y / 14, seed), wet = noise(x / 9, y / 9, seed + 1), rock = noise(x / 7, y / 7, seed + 2);
      let g = wood > .46 ? G.forest : wood < .26 ? G.meadow : G.grass;
      if (rock > .8) g = G.rock;
      if (wet > .82 && g !== G.rock) g = G.marsh;
      ground[at(x, y)] = g;
    }
    // a stream wandering down the map, west of the clearing, and a pond
    const disc = (cx, cy, rad, type, edge) => {
      for (let y = Math.floor(cy - rad - 2); y <= cy + rad + 2; y++) for (let x = Math.floor(cx - rad - 2); x <= cx + rad + 2; x++) {
        if (x < 0 || y < 0 || x >= N || y >= N) continue;
        const d = Math.hypot(x - cx, y - cy);
        if (d <= rad) ground[at(x, y)] = type;
        else if (d <= rad + 1.3 && edge !== undefined && ground[at(x, y)] !== G.water) ground[at(x, y)] = edge;
      }
    };
    for (let y = 0; y < N; y++) disc(mid - 22 + Math.sin(y / 13 + seed % 7) * 8 + noise(y / 6, 1, seed) * 6, y, 1.2, G.water, G.sand);
    disc(mid + 34, mid + 26, 8, G.water, G.marsh);

    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const g = ground[at(x, y)], k = hash(x, y, seed + 3), kind = hash(x, y, seed + 4);
      if (g === G.forest && k < .24) {
        const stand = noise(x / 11, y / 11, seed + 5);
        const pool = stand < .38 ? ['pine', 'hemlock', 'pine', 'birch'] : stand > .62 ? ['oak', 'beech', 'oak', 'ash'] : ['maple', 'maple', 'birch', 'ash'];
        things.set(at(x, y), { t: 'tree', sp: pool[Math.floor(kind * pool.length)] });
      } else if (g === G.grass && k < .025) things.set(at(x, y), { t: 'tree', sp: ['birch', 'pine', 'maple', 'ash'][Math.floor(kind * 4)] });
      else if (g === G.grass && k < .045) things.set(at(x, y), { t: 'bush' });
      else if (g === G.meadow && k < .04) things.set(at(x, y), { t: 'bush' });
      else if (g === G.rock && k < .3) things.set(at(x, y), { t: 'rock' });
      else if (g === G.marsh && k < .3) things.set(at(x, y), { t: 'cattail' });
    }
    // a clearing where you come in
    for (let y = mid - 6; y <= mid + 6; y++) for (let x = mid - 6; x <= mid + 6; x++) {
      if (Math.hypot(x - mid, y - mid) < 6) { things.delete(at(x, y)); if (ground[at(x, y)] !== G.water) ground[at(x, y)] = G.grass; }
    }
    // places people left behind
    const sites = [];
    const site = (t, name, dist) => {
      const a = sites.length * 1.9 + r() * 1.2 + .4;
      const x = Math.max(6, Math.min(N - 7, Math.round(mid + Math.cos(a) * dist)));
      const y = Math.max(6, Math.min(N - 7, Math.round(mid + Math.sin(a) * dist)));
      disc(x, y, 3.5, G.meadow);
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) things.delete(at(x + dx, y + dy));
      things.set(at(x, y), { t: 'site', site: t, name });
      sites.push({ t, x, y, name });
      return [x, y];
    };
    site('camp', 'Old hunting camp', 30);
    const [fx, fy] = site('farm', 'Cellar hole of an old farm', 44);
    for (let i = 0; i < 9; i++) things.set(at(fx - 4 + (i % 3) * 3, fy + 4 + Math.floor(i / 3) * 3), { t: 'tree', sp: 'apple' });
    site('spring', 'Spring', 24);
    site('logging', 'Abandoned logging yard', 50);
    return { ground, things, sites };
  };

  // ------------------------------------------------------------ state
  H.newState = function (seed, startMonth) {
    const mid = N >> 1;
    const S = H.S = {
      seed, day: 1, startMonth, hour: 8, weather: 'clear', tnoise: 0, dryDays: 0, snow: startMonth < 2 || startMonth === 11 ? .8 : 0,
      x: mid + .5, y: mid + .5, health: 100, reserves: 80, fed: 100, water: 70, warmth: 100, rest: 90, vitc: 80,
      inv: { rounds: 0 }, food: [], wood: [], stored: 2, jug: 2, changes: {}, builds: [], plots: [], snares: [], taps: 0, sap: 0, sapDay: 0,
      seeds: {}, found: {}, seen: {}, picked: {}, log: [], skills: {}, winters: 0, autoEat: true, over: false,
    };
    H.land = H.makeLand(seed);
    H.addFood('bar', 14);
    S.seeds = { potatoes: 4, kale: 4 };
    H.note(`${H.date()}. The grid is gone and nobody is coming. You have a pack, a knife, a hatchet, fourteen energy bars and what you can learn.`, 'warn');
    return S;
  };
  H.load = function (saved) {
    H.S = saved;
    H.land = H.makeLand(saved.seed);
    for (const [k, v] of Object.entries(saved.changes)) if (v) H.land.things.set(+k, v); else H.land.things.delete(+k);
  };
  function setThing(x, y, v) {
    const k = y * N + x;
    if (v) H.land.things.set(k, v); else H.land.things.delete(k);
    H.S.changes[k] = v;
  }
  H.thing = (x, y) => H.land.things.get(y * N + x);
  H.ground = (x, y) => x < 0 || y < 0 || x >= N || y >= N ? G.water : H.land.ground[y * N + x];

  H.note = (text, cls) => { const S = H.S; S.log.push({ d: S.day, text, cls: cls || 'info' }); if (S.log.length > 120) S.log.shift(); if (H.onNote) H.onNote(text, cls); };

  // ------------------------------------------------------------ calendar and weather
  H.month = () => (H.S.startMonth + Math.floor((H.S.day - 1) / H.DAYS_PER_MONTH)) % 12;
  H.date = () => `${H.MONTHS[H.month()]} ${Math.floor((H.S.day - 1) % H.DAYS_PER_MONTH * 3.8) + 1}`;
  H.season = () => [3, 3, 0, 0, 0, 1, 1, 1, 2, 2, 2, 3][H.month()]; // spring summer fall winter
  H.temp = function (hour) {
    const S = H.S, m = H.month(), f = ((S.day - 1) % H.DAYS_PER_MONTH) / H.DAYS_PER_MONTH - .5;
    const n = f < 0 ? (m + 11) % 12 : (m + 1) % 12;
    const blend = i => H.CLIMATE[m][i] * (1 - Math.abs(f)) + H.CLIMATE[n][i] * Math.abs(f);
    const hi = blend(0), lo = blend(1), h = hour === undefined ? S.hour : hour;
    return Math.round((hi + lo) / 2 + (hi - lo) / 2 * Math.cos((h - 15) / 24 * 2 * Math.PI) + S.tnoise);
  };
  H.low = () => H.temp(4);
  H.high = () => H.temp(15);

  function newWeather() {
    const S = H.S, m = H.month(), r = Math.random();
    S.tnoise = Math.max(-12, Math.min(12, S.tnoise * .5 + (Math.random() - .5) * 11));
    if (r < .56) S.weather = 'clear';
    else if (r < .72) S.weather = 'cloudy';
    else {
      const cold = H.temp(12) <= 34;
      S.weather = r > .96 && (m >= 10 || m <= 2) ? 'blizzard' : cold ? 'snow' : 'rain';
    }
  }

  // ------------------------------------------------------------ stores
  H.count = id => H.S.inv[id] || 0;
  H.give = (id, q) => { H.S.inv[id] = (H.S.inv[id] || 0) + q; };
  H.addFood = function (id, q) {
    if (q <= 0) return;
    const S = H.S, life = H.FOODS[id].life;
    const b = S.food.find(f => f.id === id && Math.abs(f.life - life) < 1);
    if (b) b.q += q; else S.food.push({ id, q, life });
  };
  H.foodCount = id => H.S.food.reduce((a, f) => a + (f.id === id ? f.q : 0), 0);
  H.takeFood = function (id, q) {
    const S = H.S;
    for (const f of S.food.filter(f => f.id === id).sort((a, b) => a.life - b.life)) {
      const n = Math.min(q, f.q); f.q -= n; q -= n;
    }
    S.food = S.food.filter(f => f.q > 0);
  };
  H.foodDays = () => H.S.food.reduce((a, f) => a + H.FOODS[f.id].kcal * f.q, 0) / 2500;
  H.woodTotal = () => Math.round(H.S.wood.reduce((a, w) => a + w.q, 0));
  H.woodDry = () => Math.round(H.S.wood.reduce((a, w) => a + (w.dry >= .75 ? w.q : 0), 0));
  H.addWood = function (sp, q, dry) {
    const b = H.S.wood.find(w => w.sp === sp && Math.abs(w.dry - dry) < .1);
    if (b) b.q += q; else H.S.wood.push({ sp, q, dry });
  };
  // burn armloads' worth of heat, driest wood first; returns the fraction supplied
  H.burn = function (need) {
    let got = 0;
    for (const w of H.S.wood.slice().sort((a, b) => b.dry - a.dry)) {
      if (got >= need) break;
      const per = H.TREES[w.sp].heat * (.4 + .6 * Math.min(1, w.dry / .75));
      const use = Math.min(w.q, (need - got) / per);
      w.q -= use; got += use * per;
    }
    H.S.wood = H.S.wood.filter(w => w.q > .05);
    return need ? Math.min(1, got / need) : 1;
  };

  // ------------------------------------------------------------ camp
  H.has = id => H.S.builds.some(b => b.id === id && b.done);
  H.near = (id, r) => H.S.builds.find(b => b.id === id && b.done && Math.hypot(b.x + .5 - H.S.x, b.y + .5 - H.S.y) < (r || 3.5));
  H.fireHere = () => H.near('fire') || H.near('cabin', 4) || H.near('leanto', 4);
  H.home = () => H.S.builds.find(b => b.id === 'cabin' && b.done) || H.S.builds.find(b => b.id === 'leanto' && b.done) || H.S.builds.find(b => b.id === 'fire' && b.done);
  H.skill = id => Math.min(5, Math.floor(Math.sqrt((H.S.skills[id] || 0) / 4)));
  const learn = (id, n) => { H.S.skills[id] = (H.S.skills[id] || 0) + (n || 1); };

  // ------------------------------------------------------------ time
  // Advance by some hours. work: 0 rest, 1 normal, 2 heavy
  H.pass = function (hours, work, asleep) {
    const S = H.S;
    while (hours > 0 && !S.over) {
      const h = Math.min(hours, .5); hours -= h;
      S.hour += h;
      S.fed -= h * (2.8 + work * 1.3) * (S.warmth < 60 ? 1.3 : 1);
      S.water -= h * (2.4 + work * 1.2) * (H.temp() > 75 ? 1.5 : 1);
      S.rest += asleep ? h * 12.5 : -h * (2.2 + work * 2);
      if (S.fed < 40 && S.autoEat) H.eat();
      if (S.water < 45) H.drink();
      // warmth, awake: moving about keeps you going
      if (!asleep) {
        let feels = H.temp() + 12 + work * 9 + H.clothes();
        const b = H.near('cabin', 3) || H.near('leanto', 3);
        if (b) feels += b.id === 'cabin' ? 20 : 8;
        if (H.fireHere() && H.woodTotal() > 0 && H.temp() < 50) { feels += 18; H.burn(h * .12); }
        if ((S.weather === 'rain' && !b) || S.weather === 'blizzard') feels -= 15;
        S.warmth += h * (feels >= 50 ? 14 : -(50 - feels) * .42);
      }
      let drain = 0, why = '';
      const bad = (v, w) => { if (v > 0) { drain += v; why = w; } };
      bad(S.fed <= 0 ? (S.reserves > 0 ? 0 : 1.6) : 0, 'starvation');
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
    while (S.fed < 85 && guard++ < 12) {
      const ok = S.food.filter(f => H.FOODS[f.id].kcal > 0 && (!H.FOODS[f.id].raw || H.woodTotal() > 0));
      if (!ok.length) break;
      // fresh things first; reach for something with vitamin C when running low
      ok.sort((a, b) => (S.vitc < 50 ? (H.FOODS[b.id].c || 0) - (H.FOODS[a.id].c || 0) : 0) || a.life - b.life);
      const f = ok[0], d = H.FOODS[f.id];
      if (d.raw) H.burn(.15);
      f.q--; if (!f.q) S.food.splice(S.food.indexOf(f), 1);
      S.fed = Math.min(100, S.fed + d.kcal / 25);
      S.vitc = Math.min(100, S.vitc + (d.c || 0) * .6);
    }
  };

  H.drink = function () {
    const S = H.S;
    const snowMelt = S.stored < 1 && S.snow > .1 && H.woodTotal() > 0 && H.fireHere() && H.count('pot');
    if (snowMelt) { H.burn(.4); S.stored = 2; }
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
    if (S.weather === 'blizzard') H.note('A nor’easter is blowing. Stay close to shelter.', 'bad');
    if (S.weather === 'rain') S.dryDays = 0; else S.dryDays++;
    S.vitc = Math.max(0, S.vitc - 3.2);
    if (S.vitc < 20 && S.vitc > 12) H.note('Your gums ache. You need fresh food or pine needle tea.', 'bad');

    // food keeping
    const frozen = high <= 34;
    for (const f of S.food) {
      const d = H.FOODS[f.id];
      let rate = 1;
      if (frozen && (d.raw || d.cold)) rate = d.raw ? 0 : .5;
      if (d.cold && H.has('cellar')) rate = .12;
      if (!frozen && high > 75) rate *= 1.4;
      f.life -= rate;
    }
    const lost = S.food.filter(f => f.life <= 0);
    if (lost.length) H.note('Spoiled: ' + lost.map(f => `${f.q} ${H.FOODS[f.id].n.toLowerCase()}`).join(', ') + '.', 'bad');
    S.food = S.food.filter(f => f.life > 0);
    // bears and raccoons find food left unprotected
    if (m >= 3 && m <= 10 && !H.has('cellar') && H.foodDays() > 6 && Math.random() < .06) {
      for (const f of S.food) f.q = Math.ceil(f.q * .65);
      H.note('Something big got into your food in the night.', 'bad');
    }

    // keeping a fire going through cold days
    const home = H.home();
    if (home && high < 40) {
      const stove = home.id === 'cabin' && H.count('stove');
      const short = H.burn((stove ? 2 : home.id === 'cabin' ? 3.5 : 4.5) * (high < 25 ? 1.3 : 1)) < .9;
      if (short && !S.outOfWood) H.note('You are running out of firewood.', 'bad');
      S.outOfWood = short;
    }

    // wood seasons, or gets wet
    const shed = H.has('woodshed');
    for (const w of S.wood) {
      if (!shed && (S.weather === 'rain' || S.weather === 'snow')) w.dry = Math.max(0, w.dry - .02);
      else w.dry = Math.min(1, w.dry + .75 / H.TREES[w.sp].cure * (shed ? 1.5 : .8) * (m >= 4 && m <= 8 ? 1.3 : .7));
    }

    // garden
    for (const p of S.plots) {
      if (!p.crop) continue;
      const c = H.CROPS[p.crop];
      if (low <= (c.very ? 18 : c.hardy ? 27 : 33) && !p.dead) { p.dead = true; H.note(`Frost killed the ${c.n.toLowerCase()}.`, 'bad'); }
      if (p.dead) continue;
      p.wet = S.weather === 'rain' ? 3 : Math.max(0, p.wet - (high > 75 ? 1.5 : 1));
      p.weeds = Math.min(1, p.weeds + .07);
      if (high > 48) p.age += (p.wet > 0 ? 1 : .35) * (1 - p.weeds * .6);
      if (!H.has('fence') && p.age > 5 && Math.random() < .018) { p.dead = true; H.note(`Deer ate your ${c.n.toLowerCase()}. A fence would help.`, 'bad'); }
    }

    // snares
    for (const s of S.snares) {
      if (s.catch) continue;
      const winter = H.season() === 3;
      if (Math.random() < (winter ? .18 : .22) + H.skill('trapping') * .02) s.catch = true;
    }
    // maple sap runs when nights freeze and days thaw
    if (S.taps && (m === 2 || m === 3 || m === 1) && low < 31 && high > 36) S.sap = Math.min(S.taps * 3, S.sap + S.taps);
    if (H.onNewDay) H.onNewDay();
  };

  // ------------------------------------------------------------ sleeping
  // Sleep until morning. Returns what the night was like.
  H.sleep = function () {
    const S = H.S, low = H.low();
    const hours = Math.max(5, (30 - S.hour) % 24 || 24); // always wake at dawn
    const cabin = H.near('cabin', 4), lean = !cabin && H.near('leanto', 4), fire = H.fireHere();
    const wild = S.weather === 'blizzard' ? 14 : S.weather === 'rain' && !cabin && !lean ? 14 : 0;
    let feels = low + (cabin ? 24 : lean ? 9 : 0) + H.clothes() + (H.count('blanket') ? 12 : 0) - wild;
    // the fire needed to make up the difference
    let burned = 0, lit = 0;
    if (fire && feels < 55) {
      const stove = cabin && H.count('stove');
      const need = (55 - feels) / (cabin ? (stove ? 7 : 4) : lean ? 3 : 2.5);
      const before = H.woodTotal();
      lit = H.burn(need);
      burned = Math.round(before - H.woodTotal());
      feels += lit * (cabin ? 36 : lean ? 26 : 18);
    }
    H.pass(hours, 0, true);
    if (S.over) return;
    if (feels >= 42) S.warmth = 100;
    else {
      S.warmth = Math.max(0, S.warmth - (42 - feels) * 2.2);
      const hurt = Math.max(0, 34 - feels) * .9;
      S.health -= hurt; S.rest = Math.max(0, S.rest - 30);
      H.note(hurt > 8 ? 'A bitter night. You nearly did not wake up.' : 'You slept cold and badly.', 'bad');
      if (S.health <= 0) return H.die('the cold');
    }
    H.note(`Morning, ${H.date()}. ${H.temp()}°F, ${S.weather}.${burned ? ` Burned ${burned} armloads overnight.` : ''}`);
  };

  H.die = function (cause) {
    if (H.S.over) return;
    H.S.over = true; H.S.cause = cause;
    if (H.onDeath) H.onDeath(cause);
  };

  // ------------------------------------------------------------ actions
  // Each: {label, hours, work, why (reason it cannot be done), run}
  const lacking = (need, tools) => {
    const miss = Object.entries(need || {}).filter(([k, q]) => H.count(k) < q).map(([k, q]) => `${q - H.count(k)} more ${H.ITEMS[k].toLowerCase()}`);
    for (const t of tools || []) if (!H.count(t)) miss.push(H.ITEMS[t].toLowerCase());
    return miss.length ? 'Need ' + miss.join(', ') : '';
  };
  const act = (label, hours, work, run, why) => ({ label, hours, work, run, why: why || '' });
  const pickedKey = (x, y) => y * N + x;
  const fresh = (x, y, days) => !H.S.picked[pickedKey(x, y)] || H.S.day - H.S.picked[pickedKey(x, y)] >= days;
  const mark = (x, y) => { H.S.picked[pickedKey(x, y)] = H.S.day; };
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const got = (id, q) => { H.addFood(id, q); if (q) H.note(`+${q} ${H.FOODS[id].n.toLowerCase()}`, 'good'); };
  const gain = (id, q) => { if (!q) return; H.give(id, q); H.note(`+${q} ${H.ITEMS[id].toLowerCase()}`, 'good'); };

  function treeActions(x, y, t) {
    const S = H.S, out = [], sp = H.TREES[t.sp], m = H.month();
    const axe = H.count('axe'), saw = H.count('saw');
    const hours = axe ? (saw ? 1.5 : 2) : 3.5;
    const fell = fn => () => { setThing(x, y, { t: 'stump' }); fn(); learn('woodcraft'); if (S.rest < 15 && Math.random() < .12) { S.health -= 14; H.note('Exhausted, you let the blade slip. Deep cut.', 'bad'); } };
    out.push(act(`Fell ${sp.n.toLowerCase()} for firewood`, hours, 2, fell(() => {
      const q = 9 + (saw ? 3 : 0) + H.skill('woodcraft');
      H.addWood(t.sp, q, t.sp === 'ash' ? .35 : .1);
      H.note(`+${q} armloads of green ${sp.n.toLowerCase()} (seasons in about ${sp.cure} days)`, 'good');
    })));
    out.push(act(`Fell ${sp.n.toLowerCase()} for logs`, hours, 2, fell(() => { gain('logs', 3 + (saw ? 1 : 0)); gain('boughs', sp.ever ? 4 : 0); })));
    out.push(act('Cut poles and limbs', .7, 1, () => { if (!fresh(x, y, 10)) return H.note('This tree is already trimmed.'); mark(x, y); gain('poles', 3); if (sp.ever) gain('boughs', 4); H.addWood(t.sp, 1, .6); }));
    if (t.sp === 'apple' && (m === 8 || m === 9)) out.push(act('Pick apples', 1, 1, () => { if (!fresh(x, y, 8)) return H.note('Picked clean.'); mark(x, y); got('apples', rnd(3, 6)); }));
    if ((t.sp === 'oak') && (m === 8 || m === 9)) out.push(act('Gather acorns', 1.5, 1, () => { if (!fresh(x, y, 9)) return H.note('Nothing left under this tree.'); mark(x, y); got('acorns', rnd(2, 4)); }));
    if (t.sp === 'beech' && (m === 8 || m === 9)) out.push(act('Gather nuts', 1.5, 1, () => { if (!fresh(x, y, 9)) return H.note('The squirrels got the rest.'); mark(x, y); got('nuts', rnd(1, 3)); }));
    if (t.sp === 'pine') out.push(act('Brew pine needle tea', .5, 0, () => { S.vitc = Math.min(100, S.vitc + 30); H.burn(.3); H.note('Sharp and green. Your body wanted that.', 'good'); }, H.woodTotal() < 1 ? 'Need firewood to boil it' : !H.count('pot') ? 'Need a pot' : ''));
    if (t.sp === 'maple' && (m >= 1 && m <= 3) && !t.tapped) out.push(act('Tap this maple', .5, 1, () => { H.give('taps', -1); setThing(x, y, { t: 'tree', sp: 'maple', tapped: true }); S.taps++; }, H.count('taps') < 1 ? 'Need sap taps' : ''));
    if (t.tapped) out.push(act(`Collect sap (${Math.floor(S.sap)} buckets waiting)`, .5, 1, () => { S.inv.sapb = (S.inv.sapb || 0) + Math.floor(S.sap); S.sap -= Math.floor(S.sap); }, S.sap < 1 ? 'No sap yet. It runs on thawing days after frost.' : ''));
    return out;
  }

  const LOOT = {
    camp() {
      gain('pot', 1); gain('axe', 1); gain('blanket', 1); gain('snare', 3); gain('rounds', 4); gain('rifle', 1);
      got('beans', 3);
      H.note('A collapsed hunting camp: a felling axe, an iron pot, a blanket, wire snares, and a rifle with four rounds.', 'good');
    },
    farm() {
      const S = H.S;
      for (const [k, q] of [['potatoes', 4], ['beans', 6], ['corn', 6], ['squash', 5], ['carrots', 5], ['peas', 5], ['kale', 3]]) S.seeds[k] = (S.seeds[k] || 0) + q;
      gain('saw', 1); gain('jars', 1); gain('hoe', 1);
      H.note('Under the fallen barn: sealed jars of seed, a bucksaw, a hoe and water jugs. The orchard still bears.', 'good');
    },
    logging() { gain('stove', 1); gain('cord', 6); gain('logs', 8); H.note('A rusted logging yard. The bunkhouse stove is sound, and there are cut logs.', 'good'); },
    spring() { H.note('Cold water rises from the rocks. It is safe to drink without boiling.', 'good'); },
  };

  function waterActions(spring) {
    const S = H.S, cap = 2 + H.count('jars') * 10 + H.count('pot') * 4;
    const out = [act(`Fill water (${S.stored.toFixed(1)} of ${cap} L)`, .3, 1, () => {
      if (!spring && H.count('pot') && H.woodTotal() > 0) { H.burn(.3); S.stored = cap; H.note('Filled and boiled.', 'good'); }
      else {
        S.stored = cap;
        if (!spring && Math.random() < .12) { S.health -= 12; S.fed -= 25; H.note('Stream water, unboiled. You are sick for a while.', 'bad'); }
        else H.note('Filled.', 'good');
      }
    })];
    return out;
  }

  H.actionsAt = function (x, y) {
    const S = H.S, out = [], g = H.ground(x, y), t = H.thing(x, y), m = H.month(), winter = H.temp(12) <= 32;
    const b = S.builds.find(b => b.x === x && b.y === y);
    const plot = S.plots.find(p => p.x === x && p.y === y);
    if (b && !b.done) {
      const d = H.BUILDS[b.id];
      const step = Math.min(4, d.hours - b.work);
      out.push(act(`Work on ${d.n.toLowerCase()} (${Math.round(b.work / d.hours * 100)}% done)`, step, 2, () => { b.work += step; if (b.work >= d.hours) { b.done = true; H.note(`The ${d.n.toLowerCase()} is finished.`, 'good'); } }));
    } else if (b) {
      if (b.id === 'cabin' || b.id === 'leanto' || b.id === 'fire') out.push(act('Sleep until morning', 0, 0, H.sleep));
      if (b.id === 'cellar' || b.id === 'woodshed') out.push(act(`${H.BUILDS[b.id].n}: working`, 0, 0, () => H.note(b.id === 'cellar' ? 'Cool and dark. Your roots will keep.' : `${H.woodTotal()} armloads stacked, ${H.woodDry()} dry.`)));
      if (b.id === 'smoker') out.push(act('Smoke meat and fish', 3, 1, () => {
        const meat = Math.min(16, H.foodCount('meat')), fish = Math.min(16 - meat, H.foodCount('fish'));
        H.takeFood('meat', meat); H.takeFood('fish', fish); H.burn(2); H.addFood('smoked_meat', meat); H.addFood('smoked_fish', fish);
        H.note(`Smoked ${meat + fish} portions. They will keep for months.`, 'good');
      }, !H.foodCount('meat') && !H.foodCount('fish') ? 'No fresh meat or fish' : H.woodTotal() < 2 ? 'Need 2 armloads of wood' : ''));
      if (b.id === 'dryer') out.push(act('Set out berries and mushrooms to dry', 1, 0, () => {
        const a = H.foodCount('berries'), c = H.foodCount('mushrooms');
        H.takeFood('berries', a); H.takeFood('mushrooms', c); H.addFood('dried_berries', a); H.addFood('dried_mushrooms', c);
        H.note(`Dried ${a + c} portions.`, 'good');
      }, H.foodCount('berries') + H.foodCount('mushrooms') === 0 ? 'Nothing to dry' : S.weather === 'rain' || winter ? 'Needs a dry, warm day' : ''));
      if (b.id === 'fire' || b.id === 'cabin') {
        if (S.inv.sapb >= 4) out.push(act(`Boil sap into syrup (${S.inv.sapb} buckets)`, 4, 1, () => { const n = Math.floor(S.inv.sapb / 4); S.inv.sapb -= n * 4; H.burn(n * 2); got('syrup', n); }, H.woodTotal() < 2 ? 'Boiling sap takes a lot of wood' : ''));
        if (H.foodCount('acorns')) out.push(act('Leach and grind acorns', 3, 1, () => { const n = Math.min(6, H.foodCount('acorns')); H.takeFood('acorns', n); H.burn(1); got('acorn_meal', n); }, H.woodTotal() < 1 || !H.count('pot') ? 'Need a pot and firewood' : ''));
      }
    }
    if (plot) {
      if (!plot.crop) {
        for (const [id, c] of Object.entries(H.CROPS)) if (S.seeds[id]) out.push(act(`Sow ${c.n.toLowerCase()}${c.months.includes(m) ? '' : ' (wrong time of year)'}`, .5, 1, () => { S.seeds[id]--; Object.assign(plot, { crop: id, age: 0, wet: 2, weeds: 0, dead: false }); }));
      } else {
        const c = H.CROPS[plot.crop];
        if (plot.dead) out.push(act('Clear the dead plants', .5, 1, () => { plot.crop = null; }));
        else if (plot.age >= c.grow) out.push(act(`Harvest ${c.n.toLowerCase()}`, .8, 1, () => {
          got(plot.crop, rnd(...c.yield) + (H.skill('garden') > 2 ? 1 : 0));
          S.seeds[plot.crop] = (S.seeds[plot.crop] || 0) + (Math.random() < .5 ? 2 : 1);
          plot.crop = null; learn('garden');
        }));
        else {
          out.push(act(`Water and weed ${c.n.toLowerCase()} (${Math.round(plot.age / c.grow * 100)}% grown)`, .3, 1, () => { plot.wet = 3; plot.weeds = 0; learn('garden', .3); }));
        }
      }
    }
    if (t && t.t === 'tree') out.push(...treeActions(x, y, t));
    if (t && t.t === 'stump') out.push(act('Grub out stump', 1.5, 2, () => { setThing(x, y, null); H.addWood('oak', 2, .4); }));
    if (t && t.t === 'rock') out.push(act('Pry loose stones', 1, 2, () => { gain('stone', 6); if (Math.random() < .25) setThing(x, y, null); }));
    if (t && t.t === 'bush') {
      if (m >= 5 && m <= 7) out.push(act('Pick berries', 1, 1, () => { if (!fresh(x, y, 7)) return H.note('Already picked.'); mark(x, y); got('berries', rnd(2, 4)); learn('foraging'); }));
      else if (m >= 8 || m === 0) out.push(act('Pick rose hips', .7, 1, () => { if (!fresh(x, y, 20)) return H.note('Already picked.'); mark(x, y); got('rosehips', rnd(1, 3)); }));
      else out.push(act('Strip bark for cordage', 1, 1, () => gain('cord', 2)));
    }
    if (t && t.t === 'cattail') out.push(act('Dig cattail roots', 1.5, 2, () => { if (!fresh(x, y, 12)) return H.note('Dug out.'); mark(x, y); got('cattail', rnd(1, 3)); gain('cord', 1); }, S.snow > .4 || H.low() < 20 ? 'The marsh is frozen' : ''));
    if (t && t.t === 'site') {
      if (!S.found[t.site]) out.push(act(`Search the ${t.name.toLowerCase()}`, 2, 1, () => { S.found[t.site] = true; LOOT[t.site](); }));
      if (t.site === 'spring') out.push(...waterActions(true));
    }
    const snare = S.snares.find(s => s.x === x && s.y === y);
    if (snare) out.push(act(snare.catch ? 'Take the hare from the snare' : 'Check snare (empty)', .3, 1, () => {
      if (!snare.catch) return H.note('Nothing yet.');
      snare.catch = false; got('meat', 2); learn('trapping');
      if (Math.random() < .12) { S.snares.splice(S.snares.indexOf(snare), 1); H.note('The wire is ruined.'); }
    }));
    if (g === G.water) {
      out.push(...waterActions(false));
      out.push(act(winter ? 'Ice fish' : 'Fish', 2, winter ? 2 : 1, () => {
        const n = [0, 1, 2].filter(() => Math.random() < (winter ? .12 : .28) + H.skill('fishing') * .04).length;
        learn('fishing'); if (n) got('fish', n); else H.note('Nothing biting.');
      }, !H.count('rod') ? 'Need a fishing rod' : ''));
    }

    // things to do with an open patch of ground
    if (!t && !b && !plot && !snare && g !== G.water) {
      if (g !== G.rock && g !== G.marsh) out.push(act('Dig a garden bed', 2, 2, () => S.plots.push({ x, y, crop: null, age: 0, wet: 0, weeds: 0 }), !H.count('hoe') ? 'Need a hoe' : S.snow > .3 || H.low() < 24 ? 'The ground is frozen' : ''));
      out.push(act('Set a snare', .5, 1, () => { H.give('snare', -1); S.snares.push({ x, y, catch: false }); }, H.count('snare') < 1 ? 'Need snares' : g !== G.forest && g !== G.marsh ? 'Hares run in woods and marsh' : ''));
      const season = H.season();
      if (season !== 3) {
        out.push(act('Forage around here', 1.5, 1, () => {
          if (!fresh(x >> 2, y >> 2, 6)) return H.note('You have picked this patch over. Go farther.');
          mark(x >> 2, y >> 2); learn('foraging');
          const lv = H.skill('foraging');
          if (m === 3 || m === 4) got(g === G.forest ? 'fiddleheads' : 'greens', rnd(1, 3) + (lv > 2 ? 1 : 0));
          else if (m === 5) got(Math.random() < .5 ? 'berries' : 'greens', rnd(1, 3));
          else if (m === 6 || m === 7) got(g === G.forest && m === 7 ? 'mushrooms' : 'berries', rnd(1, 3));
          else if (m === 8 || m === 9) got(g === G.forest ? 'mushrooms' : 'rosehips', rnd(1, 2));
          else H.note('Too early. Nothing is up yet.');
        }));
      }
      out.push(act('Gather dead wood', 1, 1, () => { H.addWood('birch', g === G.forest ? rnd(2, 4) : 2, S.weather === 'rain' || S.snow > .5 ? .4 : .7); H.note('Dead wood, ready to burn.', 'good'); gain('poles', g === G.forest ? 1 : 0); }));
      if (g === G.forest || g === G.marsh) out.push(act('Collect moss and clay', 1, 1, () => gain('moss', 4), S.snow > .5 ? 'Buried in snow' : ''));
      if (g === G.rock || g === G.sand) out.push(act('Gather stones', 1, 2, () => gain('stone', 5), S.snow > .7 ? 'Buried in snow' : ''));
    }
    return out;
  };

  H.buildAt = function (id, x, y) {
    const S = H.S, d = H.BUILDS[id];
    const why = lacking(d.need, d.tools);
    if (why) return why;
    if (H.ground(x, y) === G.water || H.ground(x, y) === G.marsh || H.thing(x, y) || S.builds.some(b => b.x === x && b.y === y) || S.plots.some(p => p.x === x && p.y === y)) return 'Face a clear, dry spot';
    for (const [k, q] of Object.entries(d.need)) H.give(k, -q);
    const b = { id, x, y, work: 0, done: false };
    S.builds.push(b);
    const first = Math.min(4, d.hours);
    b.work = first;
    if (b.work >= d.hours) { b.done = true; H.note(`The ${d.n.toLowerCase()} is finished.`, 'good'); } else H.note(`You start the ${d.n.toLowerCase()}. Keep working on it.`);
    H.pass(first, 2);
    return '';
  };

  H.craftWhy = id => { const c = H.CRAFTS[id]; return c.once && H.count(id) ? 'You have one' : lacking(c.need); };
  H.craft = function (id) {
    const c = H.CRAFTS[id];
    if (H.craftWhy(id)) return false;
    for (const [k, q] of Object.entries(c.need || {})) H.give(k, -q);
    for (const [k, q] of Object.entries(c.give)) gain(k, q);
    H.pass(c.hours, 1);
    return true;
  };

  // ------------------------------------------------------------ hunting
  H.animals = [];
  H.shoot = function (a) {
    const S = H.S, rifle = H.count('rifle') && H.count('rounds') > 0, bow = H.count('bow') && H.count('arrows') > 0;
    if (!rifle && !bow) return H.note('You have nothing to shoot with.', 'warn');
    const d = Math.hypot(a.x - S.x, a.y - S.y), range = rifle ? 16 : 8;
    if (d > range) return H.note('Too far.', 'warn');
    H.give(rifle ? 'rounds' : 'arrows', -1);
    learn('hunting');
    const chance = (rifle ? .85 : .6) + H.skill('hunting') * .07 - d / range * .35;
    if (Math.random() < chance) {
      H.animals.splice(H.animals.indexOf(a), 1);
      H.pass(3, 2);
      got('meat', 16); gain('hide', 1); gain('cord', 2);
      if (bow && !rifle) H.give('arrows', 1);
    } else { a.flee = 6; H.note('A miss. It bolts.'); }
    if (rifle) H.animals.forEach(o => { o.flee = 8; });
  };
})();
