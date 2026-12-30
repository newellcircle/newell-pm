'use strict';
// Direct control: walk or drive with the keys, hold the button to work.
(function () {
  const H = window.H, SAVE = 'homestead_save_v2';
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const keys = {};
  let tasks = [], choice = 0, holding = false, auto = null, path = null, menu = false, last = 0, hudT = 0, animalT = 0, scanT = 0, shown = '';
  let face = [1, 0], picked = null, done = {}, building = null;
  const WORK_RATE = 1 / 8, IDLE_RATE = 1 / 40; // game hours per real second
  H.work = null; H.target = null; H.placing = false;

  H.save = function () {
    if (!H.S || H.S.over) return;
    try { localStorage.setItem(SAVE, JSON.stringify(H.S)); } catch (e) { /* storage blocked: play without saving */ }
  };
  const loadSaved = () => { try { return JSON.parse(localStorage.getItem(SAVE)); } catch (e) { return null; } };
  const clearSave = () => { try { localStorage.removeItem(SAVE); } catch (e) { /* ignore */ } };

  // ------------------------------------------------------------ moving
  function direction() {
    let dx = 0, dy = 0;
    if (keys.KeyW || keys.ArrowUp) { dx--; dy--; }
    if (keys.KeyS || keys.ArrowDown) { dx++; dy++; }
    if (keys.KeyA || keys.ArrowLeft) { dx--; dy++; }
    if (keys.KeyD || keys.ArrowRight) { dx++; dy--; }
    return [dx, dy];
  }
  function move(dt) {
    const S = H.S;
    let [dx, dy] = direction();
    if (dx || dy) path = null;
    else if (path && path.length) {
      const [tx, ty] = path[0];
      if (Math.hypot(tx - S.x, ty - S.y) < .15) { path.shift(); return; }
      dx = tx - S.x; dy = ty - S.y;
    }
    H.walking = !!(dx || dy);
    if (!H.walking) return;
    const m = Math.hypot(dx, dy); dx /= m; dy /= m;
    face = [Math.round(dx), Math.round(dy)];
    picked = null;
    const driving = S.driving >= 0, car = driving ? S.cars[S.driving] : null;
    let speed = 4.2 * (S.snow > .5 ? .75 : 1) * (S.rest < 10 || S.health < 25 ? .6 : 1) * (H.isDark() && !H.lit() ? .55 : 1);
    if (driving) {
      const road = H.ground(Math.floor(S.x), Math.floor(S.y)) === H.G.road;
      speed = (road ? 15 : 6) * (S.snow > .5 ? .65 : 1);
      if (car.fuel <= 0) { H.walking = false; return; }
      car.dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 0 : 2) : (dy > 0 ? 1 : 3);
    }
    const free = (x, y) => driving ? [-.3, .3].every(a => [-.3, .3].every(b => !H.solid(x + a, y + b, true))) : !H.solid(x, y);
    const nx = S.x + dx * speed * dt, ny = S.y + dy * speed * dt, bx = S.x, by = S.y;
    if (free(nx, S.y)) S.x = nx;
    if (free(S.x, ny)) S.y = ny;
    if (driving) {
      car.x = S.x; car.y = S.y;
      car.fuel = Math.max(0, car.fuel - Math.hypot(S.x - bx, S.y - by) * (H.knows('auto') ? .012 : .018));
      if (car.fuel <= 0) H.note('The engine coughs and dies. Out of gas.', 'bad');
    }
  }
  function leaveCar() {
    const S = H.S, car = S.cars[S.driving];
    for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [-1, -1]]) {
      const x = car.x + dx * 1.1, y = car.y + dy * 1.1;
      if (!H.solid(x, y)) { S.driving = -1; S.x = x; S.y = y; face = [-dx, -dy]; return; }
    }
    H.note('No room to open the door here.', 'warn');
  }

  // a simple path for click-to-walk
  function findPath(tx, ty) {
    const N = H.N, S = H.S, start = H.key(Math.floor(S.x), Math.floor(S.y)), from = new Map([[start, start]]), q = [start];
    for (let i = 0; i < q.length && q.length < 7000; i++) {
      const k = q[i], x = k % N, y = (k / N) | 0;
      if ((x === tx && y === ty) || (H.solid(tx, ty) && Math.abs(x - tx) + Math.abs(y - ty) === 1)) {
        const out = [];
        for (let j = k; j !== start; j = from.get(j)) out.unshift([j % N + .5, ((j / N) | 0) + .5]);
        return out;
      }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nk = H.key(x + dx, y + dy);
        if (!from.has(nk) && !H.solid(x + dx, y + dy)) { from.set(nk, k); q.push(nk); }
      }
    }
    return null;
  }

  // ------------------------------------------------------------ what you can do right now
  const taskId = tk => `${tk.x},${tk.y},${tk.label.replace(/\(.*?\)/g, '')}`;
  const reach = (x, y) => Math.hypot(x + .5 - H.S.x, y + .5 - H.S.y) < 1.75;
  function scan() {
    const S = H.S, px = Math.floor(S.x), py = Math.floor(S.y);
    let list = [], target = null;
    H.placing = !!building;
    if (S.driving >= 0) {
      list = [{ label: 'Get out of the car', hours: 0, anim: 'pick', why: '', run: leaveCar, x: px, y: py }];
    } else if (building === 'remove') {
      const t = picked && reach(...picked) ? picked : [px + face[0], py + face[1]];
      target = t;
      list = H.tasksAt(t[0], t[1]).filter(f => f.last).map(f => Object.assign(f, { x: t[0], y: t[1] }));
    } else if (building) {
      let t = picked && reach(...picked) ? picked : null;
      if (!t) t = [px + face[0], py + face[1]];
      target = t;
      list = [Object.assign(H.pieceTask(building, t[0], t[1]), { x: t[0], y: t[1], repeat: false })];
    } else {
      const tiles = [];
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const x = px + dx, y = py + dy;
        if (!reach(x, y)) continue;
        const found = H.tasksAt(x, y).filter(f => !f.last);
        if (!found.length) continue;
        // prefer what you face, then what is nearest, then anything over plain floor
        let score = Math.hypot(x + .5 - (S.x + face[0]), y + .5 - (S.y + face[1])) + 0;
        if (picked && picked[0] === x && picked[1] === y) score = -1;
        tiles.push({ x, y, found, score });
      }
      tiles.sort((a, b) => a.score - b.score);
      if (tiles[0]) { target = [tiles[0].x, tiles[0].y]; list = tiles[0].found.map(f => Object.assign(f, { x: tiles[0].x, y: tiles[0].y })); }
      for (const f of H.groundTasks(px, py)) list.push(Object.assign(f, { x: px, y: py }));
      if (S.health < 70) list.push(Object.assign(H.treatTask(), { x: px, y: py }));
    }
    tasks = list; H.target = target;
    if (choice >= tasks.length) choice = 0;
    drawTasks();
  }
  function drawTasks() {
    const sig = JSON.stringify([choice, building, tasks.map(t => [t.label, t.why, t.hours.toFixed(1)])]);
    if (sig === shown) return;
    shown = sig;
    const box = $('tasks'); box.textContent = '';
    if (building === 'remove') box.append(el('p', 'note', 'Taking apart: face or click a piece you built, then hold Space. Esc stops.'));
    else if (building) {
      const d = H.PIECES[building];
      box.append(el('p', 'note', `Placing: ${d.n}. ${Object.entries(d.need).map(([k, q]) => `${H.count(k)}/${q} ${H.ITEMS[k].toLowerCase()}`).join(' · ')}. Click or face a spot, then hold Space. Esc stops.`));
    }
    tasks.slice(0, 8).forEach((tk, i) => {
      const b = el('button', 'task' + (i === choice ? ' sel' : ''));
      b.append(el('kbd', '', String(i + 1)), el('span', '', tk.label));
      const sub = tk.why || (tk.auto ? 'press once' : tk.hours ? `${tk.hours < 1 ? Math.round(tk.hours * 60) + ' min' : tk.hours.toFixed(1) + ' h'} · hold` : 'press');
      b.append(el('small', tk.why ? 'why' : '', sub));
      b.addEventListener('pointerdown', e => { e.preventDefault(); choice = i; press(); });
      box.append(b);
    });
  }

  // ------------------------------------------------------------ doing it
  function press() {
    if (menu || !H.S || H.S.over) return;
    const tk = tasks[choice];
    if (!tk) return;
    if (auto) { auto = null; return; }
    path = null;
    if (tk.why) return H.note(tk.why + '.', 'warn');
    if (tk.auto === 'sleep') { auto = { kind: 'sleep', t: 0, x: tk.x, y: tk.y }; return; }
    if (tk.auto === 'read') { auto = { kind: 'read', book: tk.book, x: tk.x, y: tk.y }; return; }
    if (!tk.hours) { tk.run(); shown = ''; return scan(); }
    holding = true;
  }
  const release = () => { holding = false; };

  function work(dt) {
    const S = H.S;
    H.work = null;
    if (auto) {
      const d = direction();
      if (d[0] || d[1]) { auto = null; return false; }
      if (auto.kind === 'sleep') {
        auto.t += dt; H.work = { anim: 'sleep', x: auto.x, y: auto.y, progress: null };
        if (auto.t > 2.2) { auto = null; H.sleep(); H.save(); shown = ''; }
        return true;
      }
      const b = S.books[auto.book], info = H.BOOKS[auto.book];
      if (H.isDark() && !H.lit()) { H.note('Too dark to read any more.', 'warn'); auto = null; return false; }
      const hours = dt * .4; // a book goes by in about ten seconds
      b.read += hours; H.pass(hours, 0);
      H.work = { anim: 'read', x: auto.x, y: auto.y, progress: Math.min(1, b.read / info.hours) };
      if (b.read >= info.hours) { b.done = true; auto = null; shown = ''; H.note(`Finished “${info.n}”. ${info.teach}`, 'good'); H.save(); }
      return true;
    }
    if (!holding) return false;
    const tk = tasks[choice];
    if (!tk || tk.why || !tk.hours || direction().some(v => v)) return false;
    const id = taskId(tk);
    const hours = Math.min(dt * WORK_RATE, tk.hours);
    done[id] = (done[id] || 0) + hours;
    H.pass(hours, 2);
    face = [Math.sign(tk.x + .5 - S.x), Math.sign(tk.y + .5 - S.y)];
    H.work = { anim: tk.anim, x: tk.x, y: tk.y, progress: Math.min(1, done[id] / tk.hours) };
    if (done[id] >= tk.hours && !S.over) {
      delete done[id];
      tk.run();
      if (!tk.repeat) holding = false;
      shown = ''; scan();
    }
    return true;
  }

  // ------------------------------------------------------------ wildlife
  function wildlife(dt) {
    const S = H.S, season = H.season(), inTown = Math.hypot(S.x - H.TOWN.x, S.y - H.TOWN.y) < 45;
    animalT -= dt;
    if (animalT <= 0) {
      animalT = 2.5;
      H.animals = H.animals.filter(a => Math.hypot(a.x - S.x, a.y - S.y) < 34);
      const want = inTown ? 1 : season === 2 ? 6 : season === 3 ? 2 : 4;
      if (H.animals.length < want && Math.random() < .5) {
        const a = Math.random() * 7, r = 15 + Math.random() * 10, x = S.x + Math.cos(a) * r, y = S.y + Math.sin(a) * r;
        if (!H.solid(x, y) && !H.cell(Math.floor(x), Math.floor(y)) && H.ground(Math.floor(x), Math.floor(y)) !== H.G.water) H.animals.push({ type: Math.random() < (season === 2 ? .55 : .35) ? 'deer' : 'hare', x, y, t: 0, dx: 0, dy: 0, flee: 0 });
      }
    }
    for (const a of H.animals) {
      const d = Math.hypot(a.x - S.x, a.y - S.y) || .1;
      if (d < (a.type === 'deer' ? 6 : 4) && H.walking) a.flee = 2.5;
      if (S.driving >= 0 && d < 12) a.flee = 2.5;
      a.t -= dt; a.flee -= dt;
      if (a.flee > 0) { a.dx = (a.x - S.x) / d * 5; a.dy = (a.y - S.y) / d * 5; }
      else if (a.t <= 0) { a.t = 1 + Math.random() * 4; const r = Math.random() * 7, s = Math.random() < .6 ? 0 : .8; a.dx = Math.cos(r) * s; a.dy = Math.sin(r) * s; }
      const nx = a.x + a.dx * dt, ny = a.y + a.dy * dt;
      a.moving = !!(a.dx || a.dy);
      if (!H.solid(nx, ny) && !H.cell(Math.floor(nx), Math.floor(ny))) { a.x = nx; a.y = ny; a.face = a.dx - a.dy >= 0 ? 1 : -1; } else a.t = 0;
    }
  }

  function click(px, py) {
    if (!H.S || H.S.over || menu) return;
    const S = H.S;
    auto = null;
    for (const a of H.animals) {
      const [ax, ay] = H.toWorld(px, py + 14);
      if (S.driving < 0 && !building && Math.hypot(a.x - ax, a.y - ay) < 1.3) { H.shoot(a); shown = ''; return; }
    }
    if (S.driving >= 0) return;
    const [wx, wy] = H.toWorld(px, py), x = Math.floor(wx), y = Math.floor(wy);
    if (x < 0 || y < 0 || x >= H.N || y >= H.N) return;
    picked = [x, y]; choice = 0;
    if (!reach(x, y)) path = findPath(x, y);
    else face = [Math.sign(x + .5 - S.x), Math.sign(y + .5 - S.y)];
    scan();
  }

  // ------------------------------------------------------------ menus
  function closeMenu() { $('menu').hidden = true; menu = false; }
  function openMenu(title, note) {
    const box = $('menu'); box.textContent = '';
    const head = el('div', 'head'); head.append(el('h3', '', title));
    const x = el('button', 'x', '✕'); x.onclick = closeMenu; head.append(x); box.append(head);
    if (note) box.append(el('p', 'note', note));
    box.hidden = false; menu = true; holding = false;
    return box;
  }
  function entry(box, label, sub, why, run) {
    const b = el('button', 'act'); b.append(el('span', '', label), el('small', why ? 'why' : '', why || sub || '')); b.disabled = !!why;
    b.onclick = () => { closeMenu(); run(); shown = ''; };
    box.append(b);
  }
  const needs = d => Object.entries(d.need || {}).map(([k, q]) => `${H.count(k)}/${q} ${H.ITEMS[k].toLowerCase()}`).join(' · ');
  function buildMenu() {
    const box = openMenu('Build', 'Pick a piece, then place it tile by tile. Walls around floors make a room; step inside and roof it.');
    entry(box, 'Take something apart', 'Get some of the materials back', '', () => { building = 'remove'; picked = null; });
    for (const [id, d] of Object.entries(H.PIECES)) entry(box, d.n, `${needs(d)}${d.note ? '. ' + d.note : ''}`, H.lacking(d) && `${needs(d)}. ${H.lacking(d)}`, () => { building = id; picked = null; });
  }
  function craftMenu() {
    building = null;
    const box = openMenu('Make');
    for (const [id, d] of Object.entries(H.CRAFTS)) {
      const tk = H.craftTask(id);
      entry(box, d.n, `${needs(d)} · ${tk.hours.toFixed(1)} h`, tk.why && `${needs(d)}. ${tk.why}`, () => {
        // crafting is done where you stand: keep holding Space
        tasks = [Object.assign(tk, { x: Math.floor(H.S.x) + face[0], y: Math.floor(H.S.y) + face[1] })]; choice = 0; crafting = true; shown = ''; drawTasks();
        H.note(`Hold Space to ${d.n.toLowerCase()}.`, 'warn');
      });
    }
  }
  let crafting = false;
  function bookMenu() {
    const S = H.S, ids = Object.keys(S.books);
    const box = openMenu('Books', ids.length ? 'Reading needs daylight or a light. Move to stop; your place is kept.' : 'You have no books. The library in town is full of them.');
    for (const id of ids) {
      const b = S.books[id], d = H.BOOKS[id];
      entry(box, d.n, b.done ? `Read. ${d.teach}` : `${Math.round(b.read / d.hours * 100)}% of ${d.hours} h. ${d.teach}`, b.done ? d.teach : H.readTask(id).why, () => { auto = { kind: 'read', book: id, x: Math.floor(S.x) + 1, y: Math.floor(S.y) }; });
    }
  }
  function guide() {
    const S = H.S, m = H.month();
    const box = openMenu('Almanac', `${H.MONTHS[m]}: ${H.ALMANAC[m]}`);
    const list = (title, items) => { box.append(el('h4', '', title)); const ul = el('ul'); items.forEach(n => ul.append(el('li', '', n))); box.append(ul); };
    const next = [];
    if (!H.objects('fire').length && !H.objects('hearth').length) next.push('Pry stones from boulders and build a campfire.');
    if (!S.found.camp) next.push('Find the old hunting camp for an axe and a pot.');
    if (!S.found.farm) next.push('Find the old farm’s cellar hole. Someone may have saved seed.');
    if (!Object.keys(S.books).length) next.push('Follow the road to town and borrow books from the library.');
    if (!Object.keys(S.roofs).length) next.push('Build floors and walls, then stand inside and roof the room.');
    if (H.woodDry() < 60) next.push(`Firewood: ${H.woodDry()} dry armloads. Aim for 150 by November.`);
    if (H.foodDays() < 20) next.push(`Food put by: ${H.foodDays().toFixed(0)} days.`);
    list('What to do next', next.slice(0, 5));
    list('Places', H.land.sites.map(site => {
      const dx = (site.x - S.x) - (site.y - S.y), dy = (site.x - S.x) + (site.y - S.y);
      const way = ['right', 'lower right', 'down', 'lower left', 'left', 'upper left', 'up', 'upper right'][(Math.round(Math.atan2(dy / 2, dx) / (Math.PI / 4)) + 8) % 8];
      const d = Math.hypot(site.x - S.x, site.y - S.y);
      return `${site.name}: ${d < 8 ? 'right here' : `${way}, ${d < 25 ? 'close by' : d < 60 ? 'a fair walk' : 'far off (follow the road)'}`}`;
    }));
    list('Planting', Object.values(H.CROPS).map(c => `${c.n}: sow ${c.months.map(i => H.MONTHS[i].slice(0, 3)).join(', ')}${c.very ? ' (shrugs off frost)' : c.hardy ? ' (takes light frost)' : ''}`));
    list('Controls', ['WASD or arrows: walk or drive. Click: walk there.', 'Space (hold): do the chosen job. 1–8 or Tab: choose.', 'B build · C make · R books · L light · Q eat and drink', 'Mouse wheel: zoom. V: graphics quality.', 'Click an animal to shoot it. Time runs faster while you work.']);
  }

  // ------------------------------------------------------------ panels
  const BARS = [['health', 'Health'], ['fed', 'Food'], ['water', 'Water'], ['warmth', 'Warmth'], ['rest', 'Rest'], ['vitc', 'Vitamins'], ['reserves', 'Body fat']];
  function refresh() {
    const S = H.S;
    if (!S) return;
    const h = Math.floor(S.hour), mi = String(Math.floor((S.hour % 1) * 6) * 10).padStart(2, '0'), [rise, set] = H.daylight();
    $('date').textContent = `${H.date()} · year ${Math.floor((S.startMonth + Math.floor((S.day - 1) / H.DAYS_PER_MONTH)) / 12) + 1}`;
    $('clock').textContent = `${(h % 12) || 12}:${mi} ${h < 12 ? 'am' : 'pm'} · ${H.temp()}°F · ${S.weather}`;
    const left = set - S.hour;
    $('tonight').textContent = H.isDark() ? (H.handLight() ? 'Dark. Your light is on.' : 'Pitch dark.') : `Dark in ${Math.max(0, left).toFixed(0)} h · low ${H.low()}°F`;
    for (const [k] of BARS) { const b = $('bar-' + k); b.style.width = S[k] + '%'; b.parentElement.classList.toggle('low', S[k] < 30); }
    $('wood').textContent = `${H.woodDry()} dry / ${H.woodTotal()}`;
    $('foodd').textContent = `${H.foodDays().toFixed(1)} days`;
    $('waterd').textContent = `${S.stored.toFixed(0)} L`;
    const inv = $('inv'); inv.textContent = '';
    const row = (a, b) => { const r = el('div', 'row'); r.append(el('span', '', a), el('span', '', b)); inv.append(r); };
    const power = H.objects('battery').length;
    if (power) row('Battery bank', `${Math.floor(S.charge)} / ${power * 40}`);
    if (S.driving >= 0) row('Fuel in car', `${S.cars[S.driving].fuel.toFixed(1)} L`);
    if (H.count('flashlight')) row('Flashlight', `${S.flash.toFixed(1)} h${S.lightOn ? '' : ' (off)'}`);
    const food = {}; for (const f of S.food) { food[f.id] = food[f.id] || { q: 0, life: f.life }; food[f.id].q += f.q; food[f.id].life = Math.min(food[f.id].life, f.life); }
    for (const [id, f] of Object.entries(food)) row(H.FOODS[id].n, `${f.q}${f.life < 6 ? ` · ${Math.ceil(f.life)}d left` : ''}`);
    for (const [k, v] of Object.entries(S.inv)) if (v > 0 && H.ITEMS[k] && k !== 'flashlight') row(H.ITEMS[k], String(Math.round(v)));
    if (S.sapb) row('Buckets of sap', String(S.sapb));
    const seeds = Object.entries(S.seeds).filter(([, v]) => v > 0);
    if (seeds.length) row('Seed', seeds.map(([k, v]) => `${H.CROPS[k].n.toLowerCase()} ${v}`).join(', '));
  }
  H.onNote = function (text, cls) {
    if (!text) return;
    const log = $('log'), p = el('p', cls || 'info', text);
    log.append(p);
    while (log.children.length > 4) log.firstChild.remove();
    setTimeout(() => p.classList.add('old'), cls === 'month' ? 15000 : 7000);
  };
  H.onNewDay = () => H.save();
  H.onDeath = function (cause) {
    clearSave(); closeMenu(); holding = false; auto = null;
    const S = H.S;
    $('deathtext').textContent = `You died of ${cause} on ${H.date()}, after ${S.day} days and ${S.winters} winter${S.winters === 1 ? '' : 's'}.`;
    $('death').hidden = false;
  };

  // ------------------------------------------------------------ start and loop
  function begin() {
    $('title').hidden = true; $('death').hidden = true; $('hud').hidden = false;
    $('log').textContent = ''; H.animals = []; path = auto = building = picked = null; holding = false; done = {}; shown = '';
    for (const e of H.S.log.slice(-2)) H.onNote(e.text, e.cls);
    refresh(); scan();
  }
  window.addEventListener('load', () => {
    H.initRender($('cv'));
    const bars = $('bars');
    for (const [k, n] of BARS) { const r = el('div', 'bar'), t = el('div', 'track'), f = el('div', 'fill'); f.id = 'bar-' + k; t.append(f); r.append(el('span', '', n), t); bars.append(r); }
    const saved = loadSaved();
    $('continue').hidden = !saved;
    $('continue').onclick = () => { H.load(saved); begin(); };
    for (const b of document.querySelectorAll('[data-month]')) b.onclick = () => { H.newState((Math.random() * 1e6) | 0, +b.dataset.month); begin(); H.save(); };
    $('again').onclick = () => location.reload();
    const graphics = () => { $('b-gfx').textContent = `Graphics: ${H.view.low ? 'low' : 'high'} (V)`; };
    H.onGraphics = graphics;
    const act = { KeyV: () => { H.view.chosen = true; H.view.setLow(!H.view.low); graphics(); }, KeyB: buildMenu, KeyC: craftMenu, KeyR: bookMenu, KeyG: guide, KeyL: () => { H.S.lightOn = !H.S.lightOn; }, KeyQ: () => { H.eat(); H.drink(); } };
    for (const [id, code] of [['b-build', 'KeyB'], ['b-craft', 'KeyC'], ['b-books', 'KeyR'], ['b-light', 'KeyL'], ['b-meal', 'KeyQ'], ['b-guide', 'KeyG'], ['b-gfx', 'KeyV']]) $(id).onclick = e => { e.currentTarget.blur(); act[code](); refresh(); };
    const cv = $('cv');
    cv.addEventListener('pointerdown', e => click(e.offsetX, e.offsetY));
    cv.addEventListener('pointermove', e => { const [x, y] = H.toWorld(e.offsetX, e.offsetY); H.view.hover = [Math.floor(x), Math.floor(y)]; });
    window.addEventListener('keydown', e => {
      if (!H.S || H.S.over) return;
      if (e.code === 'Space' || e.code === 'Tab' || e.code.startsWith('Arrow')) e.preventDefault();
      keys[e.code] = true;
      if (/^(Key[WASD]|Arrow)/.test(e.code)) { crafting = false; if (menu) closeMenu(); }
      if (e.code === 'Escape') { if (menu) closeMenu(); else { building = null; picked = null; path = null; auto = null; crafting = false; } shown = ''; }
      else if (e.code === 'Space' || e.code === 'KeyE') { if (!e.repeat) press(); }
      else if (e.code === 'Tab') { choice = tasks.length ? (choice + 1) % tasks.length : 0; shown = ''; drawTasks(); }
      else if (/^Digit[1-8]$/.test(e.code)) { const i = +e.code.slice(5) - 1; if (tasks[i]) { choice = i; shown = ''; drawTasks(); } }
      else if (act[e.code]) { if (menu) closeMenu(); else act[e.code](); }
    });
    window.addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Space' || e.code === 'KeyE') release(); });
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; release(); });
    window.addEventListener('pagehide', () => H.save());
    requestAnimationFrame(loop);
  });

  function loop(t) {
    const dt = Math.min(.05, (t - last) / 1000 || 0); last = t;
    const S = H.S;
    H.walking = false;
    if (S && !S.over && !$('hud').hidden) {
      if (!menu && !document.hidden) {
        const busy = work(dt);
        if (!busy) { move(dt); H.pass(dt * IDLE_RATE, H.walking && S.driving < 0 ? .5 : 0); }
        wildlife(dt);
        scanT -= dt;
        if (scanT <= 0 && !holding && !auto && !(crafting && !H.walking)) { scanT = .15; scan(); }
      }
      hudT -= dt;
      if (hudT <= 0) { hudT = .25; refresh(); }
    }
    H.draw(t);
    requestAnimationFrame(loop);
  }
})();
