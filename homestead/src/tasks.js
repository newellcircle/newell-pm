'use strict';
// Everything you can do with your hands. A task is {label, hours, anim, run, why}; time passes while you hold the button.
(function () {
  const H = globalThis.H, G = H.G;
  const T = (label, base, anim, run, why, book, extra) => Object.assign({ label, hours: base ? H.hours(base, book) : 0, anim, run, why: why || '' }, extra);
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const got = (id, q) => { H.addFood(id, q); if (q) H.note(`+${q} ${H.FOODS[id].n.toLowerCase()}`, 'good'); };
  const gain = (id, q) => { if (!q) return; H.give(id, q); H.note(`+${q} ${H.ITEMS[id].toLowerCase()}`, 'good'); };
  const pk = (x, y) => H.key(x, y);
  const fresh = (x, y, days) => !H.S.picked[pk(x, y)] || H.S.day - H.S.picked[pk(x, y)] >= days;
  const mark = (x, y) => { H.S.picked[pk(x, y)] = H.S.day; };

  H.lacking = function (d) {
    if (d.book && !H.knows(d.book)) return `Read “${H.BOOKS[d.book].n}” first`;
    const miss = Object.entries(d.need || {}).filter(([k, q]) => H.count(k) < q).map(([k, q]) => `${q - H.count(k)} ${H.ITEMS[k].toLowerCase()}`);
    for (const t of d.tools || []) if (!H.count(t)) miss.push(H.ITEMS[t].toLowerCase());
    return miss.length ? 'Need ' + miss.join(', ') : '';
  };
  const spend = need => { for (const [k, q] of Object.entries(need || {})) H.give(k, -q); };

  H.craftTask = function (id) {
    const c = H.CRAFTS[id];
    return T(c.n, c.hours, 'craft', () => { if (H.lacking(c)) return; spend(c.need); for (const [k, q] of Object.entries(c.give)) gain(k, q); }, c.once && H.count(id) ? 'You have one' : H.lacking(c), 'carpentry' === c.book ? 'carpentry' : null);
  };

  // placing one building piece on a tile
  H.pieceTask = function (id, x, y) {
    const d = H.PIECES[id], c = H.cell(x, y), o = H.thing(x, y), S = H.S;
    let why = H.lacking(d);
    const occupied = o || (c && c.b !== undefined) || S.plots.some(p => p.x === x && p.y === y) || [G.water, G.road, G.marsh].includes(H.ground(x, y));
    const me = Math.floor(S.x) === x && Math.floor(S.y) === y;
    if (!why) {
      if (occupied) why = 'Can’t build there';
      else if (d.kind === 'floor' && c && (c.f || c.w || c.obj)) why = 'Already built';
      else if (d.kind === 'wall' && c && (c.w || c.obj)) why = 'Already built';
      else if (d.kind === 'wall' && me) why = 'Step off the spot first';
      else if (d.kind === 'obj' && c && (c.w || c.obj)) why = 'Already built';
      else if (d.kind === 'obj' && me && !['fire', 'deadfall'].includes(id)) why = 'Step off the spot first';
      else if (['bed', 'hearth', 'stove', 'sink'].includes(id) && !(c && c.f)) why = 'Goes on a floor, indoors';
      else if (['fire', 'cellar', 'woodshed', 'panel', 'barrel', 'fence', 'deadfall', 'smoker', 'dryer'].includes(id) && c && c.f) why = 'Goes outdoors';
    }
    return T(`Build ${d.n.toLowerCase()}`, d.hours, 'hammer', () => {
      if (H.lacking(d)) return;
      spend(d.need);
      const cell = Object.assign({}, H.cell(x, y));
      if (d.kind === 'floor') cell.f = id === 'floor' ? 'pole' : 'plank';
      else if (d.kind === 'wall') { cell.w = d.w; cell.mat = d.mat; }
      else cell.obj = { t: id };
      H.setCell(x, y, cell);
    }, why, 'carpentry', { x, y, piece: id });
  };

  function treeTasks(x, y, t, out) {
    const S = H.S, sp = H.TREES[t.sp], m = H.month(), name = sp.n.toLowerCase();
    const base = (H.count('axe') ? 1.3 : 2.2) * (H.count('saw') ? .8 : 1);
    const fell = logs => () => {
      H.setThing(x, y, { t: 'logpile', sp: t.sp, n: logs });
      if (H.onFell) H.onFell(x, y, t.sp);
      if (sp.ever) gain('boughs', 4);
      if (S.rest < 15 && Math.random() < .1) { S.health -= 14; H.note('Exhausted, you let the blade slip. Deep cut.', 'bad'); }
    };
    out.push(T(`Chop down the ${name}`, base, 'chop', fell(4 + (H.count('saw') ? 1 : 0)), '', 'firewood'));
    out.push(T('Cut poles and limbs', .5, 'saw', () => { if (!fresh(x, y, 10)) return H.note('This tree is already trimmed.'); mark(x, y); gain('poles', 4); if (sp.ever) gain('boughs', 4); }, '', 'firewood'));
    if (t.sp === 'apple' && (m === 8 || m === 9)) out.push(T('Pick apples', 1, 'pick', () => { if (!fresh(x, y, 8)) return H.note('Picked clean.'); mark(x, y); got('apples', rnd(3, 6)); }));
    if (t.sp === 'oak' && (m === 8 || m === 9)) out.push(T('Gather acorns', 1.2, 'pick', () => { if (!fresh(x, y, 9)) return H.note('Nothing left under this tree.'); mark(x, y); got('acorns', rnd(2, 4)); }, '', 'foraging'));
    if (t.sp === 'beech' && (m === 8 || m === 9)) out.push(T('Gather nuts', 1.2, 'pick', () => { if (!fresh(x, y, 9)) return H.note('The squirrels got the rest.'); mark(x, y); got('nuts', rnd(1, 3)); }, '', 'foraging'));
    if (t.sp === 'pine') out.push(T('Brew pine needle tea', .5, 'cook', () => { S.vitc = Math.min(100, S.vitc + 30); H.burn(.3); H.note('Sharp and green. Your body wanted that.', 'good'); }, H.woodTotal() < 1 ? 'Need firewood to boil it' : !H.count('pot') ? 'Need a pot' : ''));
    if (t.sp === 'maple' && m >= 1 && m <= 3 && !t.tapped) out.push(T('Tap this maple', .5, 'hammer', () => { H.give('taps', -1); H.setThing(x, y, { t: 'tree', sp: 'maple', tapped: true }); S.taps++; }, H.count('taps') < 1 ? 'Need sap taps' : ''));
    if (t.tapped) out.push(T(`Collect sap (${Math.floor(S.sap)} buckets)`, .4, 'pick', () => { const n = Math.floor(S.sap); S.sapb += n; S.sap -= n; }, S.sap < 1 ? 'Sap runs on thawing days after frost' : ''));
  }

  const SITE = {
    camp() {
      gain('pot', 1); gain('axe', 1); gain('blanket', 1); gain('snare', 3); gain('rounds', 4); gain('rifle', 1); got('canned', 3);
      H.note('A collapsed hunting camp: a felling axe, an iron pot, a blanket, snares and a rifle.', 'good');
    },
    farm() {
      for (const [k, q] of [['potatoes', 4], ['beans', 6], ['corn', 6], ['squash', 5], ['carrots', 5], ['peas', 5], ['kale', 3]]) H.S.seeds[k] = (H.S.seeds[k] || 0) + q;
      gain('jars', 1); gain('hoe', 1);
      H.note('Under the fallen barn: sealed jars of seed, a hoe and water jugs. The orchard still bears.', 'good');
    },
    logging() { gain('cord', 6); gain('logs', 10); gain('planks', 8); H.note('A rusted logging yard with cut logs and a stack of planks.', 'good'); },
  };

  function fill(spring) {
    const S = H.S, cap = H.waterCap();
    return T(`Fill water (${S.stored.toFixed(0)}/${cap} L)`, .25, 'pick', () => {
      S.stored = cap;
      if (spring) return H.note('Filled with clean water.', 'good');
      if (H.count('pot') && H.woodTotal() > 0) { H.burn(.3); H.note('Filled and boiled.', 'good'); }
      else if (Math.random() < .12) { S.health -= 12; S.fed -= 25; H.note('Unboiled water. You are sick for a while.', 'bad'); }
      else H.note('Filled.', 'good');
    });
  }

  const BOX = { shelf: 'Search the shelves', cupboard: 'Search the cupboards' };

  function cellTasks(x, y, c, out) {
    const S = H.S, o = c.obj, town = c.b !== undefined;
    if (c.w === 'door' && c.locked) {
      const bar = H.count('crowbar');
      out.push(T(bar ? 'Pry the door open' : 'Kick the door in', bar ? .1 : .5, 'hammer', () => { c.locked = false; H.setCell(x, y, c); if (!bar && Math.random() < .2) { S.health -= 6; H.note('You hurt your leg on the door.', 'bad'); } }));
    }
    if (o) {
      if (BOX[o.t]) out.push(T(BOX[o.t], .25, 'search', () => {
        const left = [];
        const found = [];
        for (const [id, q] of o.loot) {
          if (H.HEAVY[id] && !S.cars.some(car => car.hot && Math.hypot(car.x - S.x, car.y - S.y) < 14)) { left.push([id, q]); continue; }
          if (id.startsWith('seed:')) { const k = id.slice(5); S.seeds[k] = (S.seeds[k] || 0) + q; found.push(`${q} ${H.CROPS[k].n.toLowerCase()} seed`); }
          else if (H.FOODS[id]) { H.addFood(id, q); found.push(`${q} ${H.FOODS[id].n.toLowerCase()}`); }
          else if (id === 'flashlight' && H.count('flashlight')) { S.flash += 8; found.push('flashlight batteries'); }
          else { H.give(id, q); found.push(`${q} ${H.ITEMS[id].toLowerCase()}`); }
        }
        o.loot = left; o.done = !left.length; H.setCell(x, y, c);
        H.note(found.length ? 'Found ' + found.join(', ') + '.' : left.length ? '' : 'Nothing worth taking.', found.length ? 'good' : 'info');
        if (left.length) H.note(`Too heavy to carry: ${left.map(([id]) => H.ITEMS[id].toLowerCase()).join(', ')}. Get a car running and park it outside.`, 'warn');
      }, o.done ? 'Empty' : ''));
      if (o.t === 'books') {
        if (o.topic) out.push(T(`Borrow “${H.BOOKS[o.topic].n}”`, .1, 'search', () => { S.books[o.topic] = { read: 0 }; H.note(`Borrowed. ${H.BOOKS[o.topic].teach} Open Books (R) to read it.`, 'good'); }, S.books[o.topic] ? 'You have it' : ''));
        else out.push(T('Browse the novels', .5, 'read', () => H.note('A good story. For half an hour the world is as it was.')));
      }
      if (o.t === 'bed' || o.t === 'oldbed') out.push(T('Sleep until morning', 0, 'sleep', H.sleep, '', null, { auto: 'sleep' }));
      if (o.t === 'fire' || o.t === 'stove' || o.t === 'hearth') {
        const nowood = H.woodTotal() < 2 ? 'Need firewood' : '';
        if (S.sapb >= 4) out.push(T(`Boil sap into syrup (${S.sapb} buckets)`, 3, 'cook', () => { const n = Math.floor(S.sapb / 4); S.sapb -= n * 4; H.burn(n * 2); got('syrup', n); }, nowood));
        if (H.foodCount('acorns')) out.push(T('Leach and grind acorns', 2, 'cook', () => { const n = Math.min(6, H.foodCount('acorns')); H.takeFood('acorns', n); H.burn(1); got('acorn_meal', n); }, !H.knows('foraging') ? `Read “${H.BOOKS.foraging.n}” first` : !H.count('pot') ? 'Need a pot' : nowood, 'foraging'));
        if (H.knows('preserving')) {
          const ids = ['meat', 'fish', 'berries', 'apples', 'kale', 'carrots', 'peas', 'squash', 'mushrooms'];
          const have = ids.reduce((a, id) => a + H.foodCount(id), 0), n = Math.min(have, H.count('canjars'), 8);
          out.push(T(`Can food in jars (${n})`, 2, 'cook', () => { let left = n; for (const id of ids) { const q = Math.min(left, H.foodCount(id)); H.takeFood(id, q); left -= q; } H.give('canjars', -n); H.burn(2); got('jarred', n); }, !H.count('pot') ? 'Need a pot' : !H.count('canjars') ? 'Need canning jars' : !have ? 'Nothing fresh to can' : nowood, 'preserving'));
          const m = Math.min(H.foodCount('meat'), H.count('salt') * 4);
          if (H.foodCount('meat')) out.push(T(`Salt meat (${m})`, .8, 'craft', () => { H.takeFood('meat', m); H.give('salt', -Math.ceil(m / 4)); got('salted_meat', m); }, m ? '' : 'Need salt', 'preserving'));
        }
      }
      if (o.t === 'smoker') {
        const meat = Math.min(16, H.foodCount('meat')), fish = Math.min(16 - meat, H.foodCount('fish'));
        out.push(T('Smoke meat and fish', 2.5, 'cook', () => { H.takeFood('meat', meat); H.takeFood('fish', fish); H.burn(2); H.addFood('smoked_meat', meat); H.addFood('smoked_fish', fish); H.note(`Smoked ${meat + fish} portions.`, 'good'); }, !meat && !fish ? 'No fresh meat or fish' : H.woodTotal() < 2 ? 'Need firewood' : ''));
      }
      if (o.t === 'dryer') {
        const a = H.foodCount('berries'), b = H.foodCount('mushrooms');
        out.push(T('Set out food to dry', .8, 'craft', () => { H.takeFood('berries', a); H.takeFood('mushrooms', b); H.addFood('dried_berries', a); H.addFood('dried_mushrooms', b); H.note(`Dried ${a + b} portions.`, 'good'); }, !a && !b ? 'No berries or mushrooms' : S.weather === 'rain' || H.temp(12) <= 32 ? 'Needs a dry, warm day' : ''));
      }
      if (o.t === 'pump' || o.t === 'sink') out.push(o.t === 'sink' && !H.objects('pump').length ? T('Sink: no water', 0, 'pick', () => 0, 'Drive a well and pump first') : fill(true));
      if (o.t === 'barrel') out.push(T(`Take rain water (${Math.floor(S.tank)} L)`, .2, 'pick', () => { const n = Math.min(S.tank, H.waterCap() - S.stored); S.stored += n; S.tank -= n; }, S.tank < 1 ? 'The barrel is dry' : ''));
      if (o.t === 'battery') out.push(T(`Charge the flashlight (bank ${Math.floor(S.charge)})`, .2, 'craft', () => { S.charge -= 8; S.flash = 10; }, !H.count('flashlight') ? 'No flashlight' : S.charge < 8 ? 'Not enough charge' : ''));
      if (o.t === 'deadfall') out.push(T(o.catch ? 'Take the catch' : 'Check the deadfall', .2, 'pick', () => { if (!o.catch) return H.note('Nothing yet.'); o.catch = false; H.setCell(x, y, c); got('meat', 2); }));
    }
    if (!town && S.driving < 0) {
      const what = o ? H.PIECES[o.t] : c.w ? H.PIECES[c.w === 'wall' ? (c.mat === 'frame' ? 'framewall' : 'logwall') : c.w] : H.PIECES.floor;
      out.push(T(`Take apart the ${what.n.toLowerCase()}`, what.hours * .5, 'hammer', () => {
        for (const [k, q] of Object.entries(what.need)) H.give(k, Math.floor(q * (o ? 1 : .5)));
        const next = Object.assign({}, c);
        if (o) delete next.obj; else if (next.w) { delete next.w; delete next.mat; } else { delete next.f; delete S.roofs[H.key(x, y)]; }
        H.setCell(x, y, next);
      }, '', null, { last: true }));
    }
  }

  function carTasks(i, out) {
    const S = H.S, car = S.cars[i];
    if (car.hot) out.push(T('Get in and drive', 0, 'pick', () => { S.driving = i; S.x = car.x; S.y = car.y; }, car.fuel <= 0 ? 'Out of gas' : ''));
    else {
      const knows = H.knows('auto');
      out.push(T('Hot-wire the car', knows ? .3 : 1.2, 'craft', () => { if (knows || Math.random() < .5) { car.hot = true; H.note(`The engine catches. About ${car.fuel} L in the tank.`, 'good'); } else H.note('Sparks, but no start. Try again, or find a book on it.', 'bad'); }, !H.count('screwdriver') ? 'Need a screwdriver' : ''));
    }
    out.push(T(`Pour in fuel (${H.count('fuel')} L)`, .2, 'pick', () => { car.fuel += H.count('fuel'); S.inv.fuel = 0; }, H.count('fuel') <= 0 ? 'No gasoline' : ''));
    out.push(T(`Siphon the tank (${Math.floor(car.fuel)} L)`, .4, 'pick', () => { gain('fuel', Math.floor(car.fuel)); car.fuel = 0; }, !H.count('hose') ? 'Need a siphon hose' : car.fuel < 1 ? 'Empty' : ''));
  }

  // tasks for one tile
  H.tasksAt = function (x, y) {
    const S = H.S, out = [], g = H.ground(x, y), t = H.thing(x, y), c = H.cell(x, y), m = H.month(), winter = H.temp(12) <= 32;
    S.cars.forEach((car, i) => { if (Math.floor(car.x) === x && Math.floor(car.y) === y) carTasks(i, out); });
    const plot = S.plots.find(p => p.x === x && p.y === y);
    if (c) cellTasks(x, y, c, out);
    if (plot) {
      if (!plot.crop) {
        for (const [id, cr] of Object.entries(H.CROPS)) if (S.seeds[id] > 0) out.push(T(`Sow ${cr.n.toLowerCase()}${cr.months.includes(m) ? '' : ' (wrong season)'}`, .4, 'dig', () => { S.seeds[id]--; Object.assign(plot, { crop: id, age: 0, wet: 2, weeds: 0, dead: false }); }, '', 'farming'));
      } else {
        const cr = H.CROPS[plot.crop];
        if (plot.dead) out.push(T('Clear the dead plants', .4, 'dig', () => { plot.crop = null; }, '', 'farming'));
        else if (plot.age >= cr.grow) out.push(T(`Harvest ${cr.n.toLowerCase()}`, .6, 'pick', () => {
          got(plot.crop, rnd(...cr.yield) + (H.knows('farming') ? 2 : 0));
          S.seeds[plot.crop] = (S.seeds[plot.crop] || 0) + (H.knows('farming') ? 2 : Math.random() < .7 ? 1 : 2);
          plot.crop = null;
        }, '', 'farming'));
        else out.push(T(`Water and weed (${Math.round(plot.age / cr.grow * 100)}% grown)`, .25, 'dig', () => { plot.wet = 3; plot.weeds = 0; }, '', 'farming'));
      }
    }
    if (t && t.t === 'tree') treeTasks(x, y, t, out);
    if (t && t.t === 'logpile') {
      const sp = H.TREES[t.sp], name = sp.n.toLowerCase();
      out.push(T(`Split ${name} into firewood (${t.n} logs)`, .35, 'split', () => {
        H.addWood(t.sp, 3, t.sp === 'ash' ? .35 : .1);
        t.n--; H.setThing(x, y, t.n > 0 ? t : { t: 'stump' });
        H.note(`+3 armloads of green ${name}${H.knows('firewood') ? ` (dry in about ${sp.cure} days)` : ''}`, 'good');
      }, '', 'firewood', { repeat: true }));
      out.push(T('Haul the logs', .15, 'pick', () => { gain('logs', t.n); H.setThing(x, y, { t: 'stump' }); }));
    }
    if (t && t.t === 'stump') out.push(T('Grub out the stump', 1.2, 'dig', () => { H.setThing(x, y, null); H.addWood('oak', 2, .4); }));
    if (t && t.t === 'rock') out.push(T('Pry loose stones', .8, 'chop', () => { gain('stone', 6); if (Math.random() < .2) H.setThing(x, y, null); }, '', null, { repeat: true }));
    if (t && t.t === 'bush') {
      if (m >= 5 && m <= 7) out.push(T('Pick berries', .8, 'pick', () => { if (!fresh(x, y, 7)) return H.note('Already picked.'); mark(x, y); got('berries', rnd(2, 4)); }, '', 'foraging'));
      else if (m >= 8 || m === 0) out.push(T('Pick rose hips', .6, 'pick', () => { if (!fresh(x, y, 20)) return H.note('Already picked.'); mark(x, y); got('rosehips', rnd(1, 3)); }, '', 'foraging'));
      out.push(T('Strip bark for cordage', .7, 'saw', () => gain('cord', 2)));
    }
    if (t && t.t === 'cattail') out.push(T('Dig cattail roots', 1.2, 'dig', () => { if (!fresh(x, y, 12)) return H.note('Dug out.'); mark(x, y); got('cattail', rnd(1, 3)); gain('cord', 1); }, S.snow > .4 || H.low() < 20 ? 'The marsh is frozen' : ''));
    if (t && t.t === 'site') {
      if (!S.found[t.site] && SITE[t.site]) out.push(T(`Search the ${t.name.toLowerCase()}`, 1.5, 'search', () => { S.found[t.site] = true; SITE[t.site](); }));
      if (t.site === 'spring') out.push(fill(true));
    }
    const snare = S.snares.find(s => s.x === x && s.y === y);
    if (snare) out.push(T(snare.catch ? 'Take the hare from the snare' : 'Check the snare', .2, 'pick', () => {
      if (!snare.catch) return H.note('Nothing yet.');
      snare.catch = false; got('meat', 2);
      if (Math.random() < .1) { S.snares.splice(S.snares.indexOf(snare), 1); H.note('The snare is ruined.'); }
    }));
    if (g === G.water) {
      out.push(fill(false));
      out.push(T(winter ? 'Ice fish' : 'Fish', 1.5, 'fish', () => {
        const n = [0, 1, 2].filter(() => Math.random() < (winter ? .12 : .28) + (H.knows('trapping') ? .15 : 0)).length;
        if (n) got('fish', n); else H.note('Nothing biting.');
      }, !H.count('rod') ? 'Need a fishing rod' : '', null, { repeat: true }));
    }
    return out;
  };

  // tasks for the open ground you are standing on
  H.groundTasks = function (x, y) {
    const S = H.S, out = [], g = H.ground(x, y), m = H.month(), c = H.cell(x, y);
    const room = H.room(x, y);
    if (room && c.b === undefined && !room.tiles.every(k => S.roofs[k])) {
      const n = room.tiles.length, planks = H.count('planks') >= n, need = planks ? { planks: n, nails: n * 2 } : { poles: n, boughs: n };
      out.push(T(`Roof this room (${n} tiles)`, .3 * n, 'hammer', () => { if (H.lacking({ need })) return; spend(need); for (const k of room.tiles) S.roofs[k] = 1; H.note('A roof overhead. That changes everything.', 'good'); }, H.lacking({ need }), 'carpentry'));
    }
    if (c || H.thing(x, y) || S.plots.some(p => p.x === x && p.y === y) || S.snares.some(s => s.x === x && s.y === y) || g === G.road || g === G.water) return out;
    if (g !== G.rock && g !== G.marsh) out.push(T('Dig a garden bed', 1.5, 'dig', () => S.plots.push({ x, y, crop: null, age: 0, wet: 0, weeds: 0 }), !H.count('hoe') ? 'Need a hoe' : S.snow > .3 || H.low() < 24 ? 'The ground is frozen' : '', 'farming'));
    if (g === G.forest || g === G.marsh) out.push(T('Set a snare', .4, 'craft', () => { H.give('snare', -1); S.snares.push({ x, y, catch: false }); }, H.count('snare') < 1 ? 'Need snares' : ''));
    if (H.season() !== 3) out.push(T('Forage around here', 1.2, 'pick', () => {
      if (!fresh(x >> 2, y >> 2, 6)) return H.note('You have picked this patch over. Go farther.');
      mark(x >> 2, y >> 2);
      const extra = H.knows('foraging') ? 1 : 0, shroom = () => H.knows('foraging') ? got('mushrooms', rnd(2, 3)) : H.note('Mushrooms everywhere, but you can’t tell which would kill you.', 'warn');
      if (m === 3 || m === 4) got(g === G.forest ? 'fiddleheads' : 'greens', rnd(1, 3) + extra);
      else if (m === 5) got(Math.random() < .5 ? 'berries' : 'greens', rnd(1, 3) + extra);
      else if (m === 6 || m === 7) { if (g === G.forest && m === 7) shroom(); else got('berries', rnd(1, 3) + extra); }
      else if (m === 8 || m === 9) { if (g === G.forest) shroom(); else got('rosehips', rnd(1, 2) + extra); }
      else H.note('Too early. Nothing is up yet.');
    }, '', 'foraging', { repeat: false }));
    out.push(T('Gather dead wood', .7, 'pick', () => { H.addWood('birch', g === G.forest ? rnd(2, 4) : 2, S.weather === 'rain' || S.snow > .5 ? .4 : .7); H.note('Dead wood, ready to burn.', 'good'); if (g === G.forest) gain('poles', 1); }));
    if (g === G.forest || g === G.marsh) out.push(T('Collect moss and clay', .7, 'dig', () => gain('moss', 5), S.snow > .5 ? 'Buried in snow' : ''));
    if (g === G.rock || g === G.sand) out.push(T('Gather stones', .7, 'pick', () => gain('stone', 5), S.snow > .7 ? 'Buried in snow' : ''));
    return out;
  };

  H.treatTask = () => T('Treat yourself', .5, 'craft', () => { if (H.count('meds')) H.give('meds', -1); H.S.health = Math.min(100, H.S.health + (H.count('meds') || H.knows('firstaid') ? 30 : 10)); }, !H.count('meds') && !H.knows('firstaid') ? 'Need medicine or a first aid book' : H.S.health > 90 ? 'You are well enough' : '', 'firstaid');

  H.readTask = function (id) {
    const b = H.S.books[id], d = H.BOOKS[id];
    return T(`Reading “${d.n}”`, 0, 'read', () => 0, H.isDark() && !H.lit() ? 'Too dark to read' : '', null, { auto: 'read', book: id, left: d.hours - b.read });
  };
})();
