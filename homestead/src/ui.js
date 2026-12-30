'use strict';
// Input, movement, wildlife, panels and the main loop.
(function () {
  const H = window.H, SAVE = 'homestead_save';
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const keys = {};
  let path = null, after = null, busy = null, menu = false, last = 0, hudT = 0, animalT = 0;

  // ------------------------------------------------------------ saving
  H.save = function () {
    if (!H.S || H.S.over) return;
    try { localStorage.setItem(SAVE, JSON.stringify(H.S)); } catch (e) { /* storage blocked: play without saving */ }
  };
  const loadSaved = () => { try { return JSON.parse(localStorage.getItem(SAVE)); } catch (e) { return null; } };
  const clearSave = () => { try { localStorage.removeItem(SAVE); } catch (e) { /* ignore */ } };

  // ------------------------------------------------------------ moving
  const blocked = (x, y) => {
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || y < 0 || x >= H.N || y >= H.N) return true;
    if (H.ground(x, y) === H.G.water && H.high() > 34) return true;
    const o = H.thing(x, y);
    if (o && (o.t === 'tree' || o.t === 'rock')) return true;
    const b = H.S.builds.find(b => b.x === x && b.y === y);
    return !!b && b.id !== 'fire';
  };
  const beside = (x, y) => Math.max(Math.abs(Math.floor(H.S.x) - x), Math.abs(Math.floor(H.S.y) - y)) <= 1;

  // shortest path to any square next to (tx,ty)
  function findPath(tx, ty) {
    const N = H.N, start = Math.floor(H.S.y) * N + Math.floor(H.S.x), from = new Int32Array(N * N).fill(-1), q = [start];
    from[start] = start;
    for (let i = 0; i < q.length && q.length < 9000; i++) {
      const k = q[i], x = k % N, y = (k / N) | 0;
      const there = x === tx && y === ty, next = Math.max(Math.abs(x - tx), Math.abs(y - ty)) === 1 && (blocked(tx, ty) || H.S.plots.some(p => p.x === tx && p.y === ty) || H.view.placing);
      if (there || next) {
        const out = [];
        for (let j = k; j !== start; j = from[j]) out.unshift([j % N + .5, ((j / N) | 0) + .5]);
        return out;
      }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        const nx = x + dx, ny = y + dy, nk = ny * N + nx;
        if (nx < 0 || ny < 0 || nx >= N || ny >= N || from[nk] >= 0 || blocked(nx, ny)) continue;
        if (dx && dy && (blocked(x + dx, y) || blocked(x, y + dy))) continue;
        from[nk] = k; q.push(nk);
      }
    }
    return null;
  }

  function move(dt) {
    const S = H.S;
    let dx = 0, dy = 0;
    if (keys.KeyW || keys.ArrowUp) { dx--; dy--; }
    if (keys.KeyS || keys.ArrowDown) { dx++; dy++; }
    if (keys.KeyA || keys.ArrowLeft) { dx--; dy++; }
    if (keys.KeyD || keys.ArrowRight) { dx++; dy--; }
    let speed = 4.2 * (S.snow > .5 ? .75 : 1) * (S.rest < 10 || S.health < 25 ? .6 : 1);
    if (dx || dy) { path = after = null; closeMenu(); }
    else if (path && path.length) {
      const [tx, ty] = path[0], d = Math.hypot(tx - S.x, ty - S.y);
      if (d < .12) { path.shift(); if (!path.length) { const f = after; path = after = null; if (f) f(); } return move(0); }
      dx = tx - S.x; dy = ty - S.y; speed = Math.min(speed, d / Math.max(dt, .001));
    }
    H.walking = !!(dx || dy);
    if (!H.walking) return;
    const m = Math.hypot(dx, dy), nx = S.x + dx / m * speed * dt, ny = S.y + dy / m * speed * dt;
    if (!blocked(nx, S.y)) S.x = nx;
    if (!blocked(S.x, ny)) S.y = ny;
  }

  // ------------------------------------------------------------ wildlife
  function wildlife(dt) {
    const S = H.S, season = H.season();
    animalT -= dt;
    if (animalT <= 0) {
      animalT = 2.5;
      H.animals = H.animals.filter(a => Math.hypot(a.x - S.x, a.y - S.y) < 34);
      const want = season === 2 ? 6 : season === 3 ? 2 : 4;
      if (H.animals.length < want && Math.random() < .5) {
        const a = Math.random() * 7, r = 15 + Math.random() * 10, x = S.x + Math.cos(a) * r, y = S.y + Math.sin(a) * r;
        if (!blocked(x, y) && H.ground(Math.floor(x), Math.floor(y)) !== H.G.water) H.animals.push({ type: Math.random() < (season === 2 ? .55 : .35) ? 'deer' : 'hare', x, y, t: 0, dx: 0, dy: 0, flee: 0 });
      }
    }
    for (const a of H.animals) {
      const d = Math.hypot(a.x - S.x, a.y - S.y), wary = (a.type === 'deer' ? 6.5 : 4.5) - H.skill('hunting') * .5;
      if (d < wary && H.walking) a.flee = 2.5;
      a.t -= dt; a.flee -= dt;
      if (a.flee > 0) { a.dx = (a.x - S.x) / d * 5; a.dy = (a.y - S.y) / d * 5; }
      else if (a.t <= 0) { a.t = 1 + Math.random() * 4; const r = Math.random() * 7, s = Math.random() < .6 ? 0 : .8; a.dx = Math.cos(r) * s; a.dy = Math.sin(r) * s; }
      const nx = a.x + a.dx * dt, ny = a.y + a.dy * dt;
      a.moving = !!(a.dx || a.dy);
      if (!blocked(nx, ny)) { a.x = nx; a.y = ny; a.face = a.dx - a.dy >= 0 ? 1 : -1; } else a.t = 0;
    }
  }

  // ------------------------------------------------------------ actions and menus
  function closeMenu() { if (menu) { $('menu').hidden = true; menu = false; } }
  function choices(title, list, note) {
    const box = $('menu');
    box.textContent = '';
    const head = el('div', 'head'); head.append(el('h3', '', title));
    const x = el('button', 'x', '✕'); x.onclick = closeMenu; head.append(x);
    box.append(head);
    if (note) box.append(el('p', 'note', note));
    for (const a of list) {
      const b = el('button', 'act');
      b.append(el('span', '', a.label));
      const sub = a.why || a.sub || (a.hours ? `${a.hours} h` : '');
      if (sub) b.append(el('small', a.why ? 'why' : '', sub));
      b.disabled = !!a.why;
      b.onclick = () => { closeMenu(); start(a); };
      box.append(b);
    }
    box.hidden = false; menu = true;
  }
  function start(a) {
    if (a.now) return a.run();
    if (!a.hours) { a.run(); return refresh(); }
    busy = { a, t: 0, len: Math.min(2.2, .35 + a.hours * .25) };
    $('busy').hidden = false; $('busylabel').textContent = `${a.label}…`;
  }
  function finish() {
    const a = busy.a; busy = null; $('busy').hidden = true;
    H.pass(a.hours, a.work);
    if (!H.S.over) a.run();
    refresh();
  }
  function openTile(x, y) {
    const list = H.actionsAt(x, y), o = H.thing(x, y), b = H.S.builds.find(b => b.x === x && b.y === y), p = H.S.plots.find(p => p.x === x && p.y === y);
    const G = ['Grass', 'Forest floor', 'Water', 'Marsh', 'Ledge', 'Stream bank', 'Meadow'];
    const title = b ? H.BUILDS[b.id].n : p ? 'Garden bed' : o ? (o.t === 'tree' ? H.TREES[o.sp].n : o.name || { stump: 'Stump', bush: 'Bush', rock: 'Boulders', cattail: 'Cattails' }[o.t]) : G[H.ground(x, y)];
    if (!list.length) return;
    choices(title, list);
  }
  function goTo(x, y, then) {
    closeMenu();
    if (busy) return;
    if (beside(x, y) && !(H.view.placing && Math.floor(H.S.x) === x && Math.floor(H.S.y) === y)) { path = after = null; return then && then(); }
    const p = findPath(x, y);
    if (!p) return H.note('You can’t get there from here.', 'warn');
    path = p; after = then || null;
    if (!p.length) { path = after = null; if (then) then(); }
  }

  function click(px, py) {
    if (!H.S || H.S.over || busy) return;
    const [wx, wy] = H.toWorld(px, py);
    for (const a of H.animals) {
      const [ax, ay] = H.toWorld(px, py + 14);
      if (Math.hypot(a.x - ax, a.y - ay) < 1.3) return choices(a.type === 'deer' ? 'White-tailed deer' : 'Snowshoe hare', [{ label: 'Take the shot', now: true, run: () => { H.shoot(a); refresh(); }, sub: H.count('rifle') && H.count('rounds') ? `Rifle, ${H.count('rounds')} rounds` : H.count('bow') ? `Bow, ${H.count('arrows')} arrows` : '', why: (H.count('rifle') && H.count('rounds')) || (H.count('bow') && H.count('arrows')) ? '' : 'Need a bow or a rifle. Snares catch hares.' }]);
    }
    const x = Math.floor(wx), y = Math.floor(wy);
    if (x < 0 || y < 0 || x >= H.N || y >= H.N) return;
    if (H.view.placing) {
      const id = H.view.placing;
      return goTo(x, y, () => { H.view.placing = null; const why = H.buildAt(id, x, y); if (why) H.note(why, 'warn'); refresh(); });
    }
    const interesting = H.thing(x, y) || H.S.builds.some(b => b.x === x && b.y === y) || H.S.plots.some(p => p.x === x && p.y === y) || H.S.snares.some(s => s.x === x && s.y === y) || H.ground(x, y) === H.G.water;
    goTo(x, y, interesting ? () => openTile(x, y) : null);
  }

  // act on the ground you are standing on, or the most useful thing next to you
  function around() {
    if (busy) return;
    const x = Math.floor(H.S.x), y = Math.floor(H.S.y), list = H.actionsAt(x, y).slice(), seen = new Set(list.map(a => a.label));
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy;
      const has = H.thing(nx, ny) || H.S.builds.some(b => b.x === nx && b.y === ny) || H.S.plots.some(p => p.x === nx && p.y === ny) || H.ground(nx, ny) === H.G.water;
      if (!has) continue;
      for (const a of H.actionsAt(nx, ny)) if (!seen.has(a.label)) { seen.add(a.label); list.push(a); }
    }
    list.push({ label: 'Sleep on the ground', hours: 0, sub: H.count('blanket') ? 'Wrapped in your blanket' : 'No blanket', run: H.sleep });
    choices('Here and within reach', list);
  }

  function buildMenu() {
    choices('Build', Object.entries(H.BUILDS).map(([id, d]) => {
      const miss = Object.entries(d.need).filter(([k, q]) => H.count(k) < q);
      const tools = (d.tools || []).filter(t => !H.count(t));
      return {
        label: d.n, now: true,
        sub: `${Object.entries(d.need).map(([k, q]) => `${H.count(k)}/${q} ${H.ITEMS[k].toLowerCase()}`).join(' · ')} · ${d.hours} h. ${d.note}`,
        why: miss.length || tools.length ? `${d.n}: need ${miss.map(([k, q]) => `${q - H.count(k)} ${H.ITEMS[k].toLowerCase()}`).concat(tools.map(t => H.ITEMS[t].toLowerCase())).join(', ')}` : '',
        run: () => { H.view.placing = id; H.note(`Click a clear spot for the ${d.n.toLowerCase()}. Esc to cancel.`, 'warn'); },
      };
    }));
  }
  function craftMenu() {
    choices('Make', Object.entries(H.CRAFTS).map(([id, d]) => ({
      label: d.n, now: true, why: H.craftWhy(id), sub: `${Object.entries(d.need || {}).map(([k, q]) => `${q} ${H.ITEMS[k].toLowerCase()}`).join(' · ')} · ${d.hours} h`,
      run: () => { busy = { a: { hours: 0, work: 0, run: () => H.craft(id) }, t: 0, len: 1 }; $('busy').hidden = false; $('busylabel').textContent = `${d.n}…`; },
    })));
  }
  function guide() {
    const S = H.S, m = H.month();
    choices('Almanac', [], `${H.MONTHS[m]}: ${H.ALMANAC[m]}`);
    const box = $('menu');
    const next = [];
    if (!H.fireHere() && !H.has('fire')) next.push('Pry 3 stones from boulders, gather dead wood, and build a campfire.');
    if (!H.has('leanto') && !H.has('cabin')) next.push('Cut poles and boughs from evergreens for a lean-to.');
    if (!S.found.camp) next.push('Find the old hunting camp: it may have an axe and a pot.');
    if (!S.found.farm) next.push('Find the old farm’s cellar hole. Someone there may have saved seed.');
    if (S.found.farm && !S.plots.length) next.push('Dig garden beds in April or May.');
    if (!H.has('cabin')) next.push('Build a cabin before December.');
    if (H.woodDry() < 60 && m >= 3) next.push(`Firewood for winter: you have ${H.woodDry()} dry armloads. Aim for 150 by November.`);
    if (H.foodDays() < 20 && m >= 6 && m <= 9) next.push(`Food for winter: about ${H.foodDays().toFixed(0)} days put by. Dry, smoke and store.`);
    box.append(el('h4', '', 'What to do next'));
    const ul = el('ul'); next.slice(0, 5).forEach(n => ul.append(el('li', '', n))); box.append(ul);
    box.append(el('h4', '', 'Places you have heard of'));
    const where = el('ul');
    for (const site of H.land.sites) {
      const dx = (site.x - S.x) - (site.y - S.y), dy = (site.x - S.x) + (site.y - S.y); // as seen on screen
      const way = ['right', 'lower right', 'down', 'lower left', 'left', 'upper left', 'up', 'upper right'][(Math.round(Math.atan2(dy / 2, dx) / (Math.PI / 4)) + 8) % 8];
      const d = Math.hypot(site.x - S.x, site.y - S.y);
      where.append(el('li', '', `${site.name}: ${d < 6 ? 'right here' : `${way}, ${d < 22 ? 'close by' : d < 40 ? 'a fair walk' : 'far off'}`}`));
    }
    box.append(where);
    box.append(el('h4', '', 'Planting'));
    const pl = el('ul'); Object.values(H.CROPS).forEach(c => pl.append(el('li', '', `${c.n}: sow ${c.months.map(i => H.MONTHS[i].slice(0, 3)).join(', ')}${c.very ? ' (shrugs off frost)' : c.hardy ? ' (takes light frost)' : ' (frost kills it)'}`))); box.append(pl);
    box.append(el('h4', '', 'Controls'));
    box.append(el('p', 'note', 'Click to walk, click a thing to use it. WASD to move. E: things here. B: build. C: make. Click an animal to shoot. Time passes while you play, and pauses while a menu is open.'));
  }

  // ------------------------------------------------------------ panels
  const BARS = [['health', 'Health'], ['fed', 'Food'], ['water', 'Water'], ['warmth', 'Warmth'], ['rest', 'Rest'], ['vitc', 'Vitamins'], ['reserves', 'Body fat']];
  function refresh() {
    const S = H.S;
    if (!S) return;
    const h = Math.floor(S.hour), mi = String(Math.floor((S.hour % 1) * 6) * 10).padStart(2, '0');
    $('date').textContent = `${H.date()} · year ${Math.floor((S.startMonth + Math.floor((S.day - 1) / H.DAYS_PER_MONTH)) / 12) + 1}`;
    $('clock').textContent = `${(h % 12) || 12}:${mi} ${h < 12 ? 'am' : 'pm'} · ${H.temp()}°F · ${S.weather}`;
    $('tonight').textContent = `Tonight’s low ${H.low()}°F`;
    for (const [k] of BARS) { const b = $('bar-' + k); b.style.width = S[k] + '%'; b.parentElement.classList.toggle('low', S[k] < 30); }
    $('wood').textContent = `${H.woodDry()} dry / ${H.woodTotal()} armloads`;
    $('foodd').textContent = `${H.foodDays().toFixed(1)} days`;
    $('waterd').textContent = `${S.stored.toFixed(1)} L`;
    const inv = $('inv'); inv.textContent = '';
    const row = (a, b) => { const r = el('div', 'row'); r.append(el('span', '', a), el('span', '', b)); inv.append(r); };
    const food = {}; for (const f of S.food) food[f.id] = food[f.id] || { q: 0, life: f.life }, food[f.id].q += f.q, food[f.id].life = Math.min(food[f.id].life, f.life);
    for (const [id, f] of Object.entries(food)) row(H.FOODS[id].n, `${f.q}${f.life < 6 ? ` · ${Math.ceil(f.life)}d left` : ''}`);
    for (const [k, v] of Object.entries(S.inv)) if (v > 0 && H.ITEMS[k]) row(H.ITEMS[k], String(v));
    if (S.inv.sapb) row('Buckets of sap', String(S.inv.sapb));
    const seeds = Object.entries(S.seeds).filter(([, v]) => v > 0);
    if (seeds.length) row('Seed', seeds.map(([k, v]) => `${H.CROPS[k].n.toLowerCase()} ${v}`).join(', '));
  }
  H.onNote = function (text, cls) {
    const log = $('log');
    const p = el('p', cls || 'info', text);
    log.append(p);
    while (log.children.length > 6) log.firstChild.remove();
    setTimeout(() => p.classList.add('old'), cls === 'month' ? 16000 : 7000);
  };
  H.onNewDay = () => H.save();
  H.onDeath = function (cause) {
    clearSave();
    closeMenu(); busy = null; $('busy').hidden = true;
    const S = H.S;
    $('deathtext').textContent = `You died of ${cause} on ${H.date()}, after ${S.day} days and ${S.winters} winter${S.winters === 1 ? '' : 's'}.`;
    $('death').hidden = false;
  };

  // ------------------------------------------------------------ start
  function begin() {
    $('title').hidden = true; $('death').hidden = true; $('hud').hidden = false;
    $('log').textContent = ''; H.animals = []; path = after = busy = null; H.view.placing = null;
    for (const e of H.S.log.slice(-3)) H.onNote(e.text, e.cls);
    refresh();
  }
  window.addEventListener('load', () => {
    H.initRender($('cv'));
    const bars = $('bars');
    for (const [k, n] of BARS) { const r = el('div', 'bar'); const t = el('div', 'track'); const f = el('div', 'fill'); f.id = 'bar-' + k; t.append(f); r.append(el('span', '', n), t); bars.append(r); }
    const saved = loadSaved();
    $('continue').hidden = !saved;
    $('continue').onclick = () => { H.load(saved); begin(); };
    for (const b of document.querySelectorAll('[data-month]')) b.onclick = () => { H.newState((Math.random() * 1e6) | 0, +b.dataset.month); begin(); H.save(); };
    $('again').onclick = () => location.reload();
    $('b-here').onclick = around; $('b-build').onclick = buildMenu; $('b-craft').onclick = craftMenu; $('b-guide').onclick = guide;
    $('b-eat').onclick = () => { H.S.autoEat = !H.S.autoEat; $('b-eat').textContent = `Auto-eat: ${H.S.autoEat ? 'on' : 'off'}`; };
    $('b-meal').onclick = () => { H.eat(); H.drink(); refresh(); };
    const cv = $('cv');
    cv.addEventListener('pointerdown', e => click(e.offsetX, e.offsetY));
    cv.addEventListener('pointermove', e => { const [x, y] = H.toWorld(e.offsetX, e.offsetY); H.view.hover = [Math.floor(x), Math.floor(y)]; });
    window.addEventListener('keydown', e => {
      if (!H.S || H.S.over) return;
      keys[e.code] = true;
      if (e.code === 'Escape') { closeMenu(); H.view.placing = null; path = after = null; }
      else if (e.code === 'KeyE') menu ? closeMenu() : around();
      else if (e.code === 'KeyB') menu ? closeMenu() : buildMenu();
      else if (e.code === 'KeyC') menu ? closeMenu() : craftMenu();
    });
    window.addEventListener('keyup', e => { keys[e.code] = false; });
    window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
    window.addEventListener('pagehide', () => H.save());
    requestAnimationFrame(loop);
  });

  function loop(t) {
    const dt = Math.min(.05, (t - last) / 1000 || 0); last = t;
    const S = H.S;
    if (S && !S.over && !$('hud').hidden) {
      if (busy) {
        busy.t += dt; $('busyfill').style.width = Math.min(100, busy.t / busy.len * 100) + '%';
        if (busy.t >= busy.len) finish();
      } else if (!menu && !document.hidden) {
        move(dt); wildlife(dt);
        H.pass(dt / 30, H.walking ? .5 : 0); // half a minute of play is an hour
      }
      hudT -= dt;
      if (hudT <= 0) { hudT = .25; refresh(); }
    }
    H.draw(t);
    requestAnimationFrame(loop);
  }
})();
