'use strict';
// Menus, house picker, HUD, inventory, dialogue, input, main loop.
(function () {
  const G = window.G;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const UI = G.ui = {};
  let panel = null; // {type, ...}
  let actions = []; // handlers for buttons in the current panel

  const btn = (label, fn, cls) => { actions.push(fn); return `<button data-a="${actions.length - 1}" class="${cls || ''}">${label}</button>`; };

  UI.modal = () => !!panel;
  UI.close = () => { panel = null; $('panel').hidden = true; };
  UI.tab = name => { panel = { type: name }; UI.refresh(); };
  UI.container = (list, title) => { panel = { type: 'inv', list, title }; UI.refresh(); };

  UI.log = (text, cls) => {
    const el = document.createElement('div');
    el.className = 'msg ' + (cls || 'info');
    el.textContent = text;
    $('log').appendChild(el);
    while ($('log').children.length > 7) $('log').firstChild.remove();
    setTimeout(() => el.remove(), 14000);
  };

  UI.show = () => {
    $('menu').hidden = true;
    $('hud').hidden = false;
    $('log').innerHTML = '';
    UI.close();
  };

  // ------------------------------------------------------------ panels
  UI.refresh = function () {
    if (!panel) return;
    actions = [];
    const S = G.S, P = S.player;
    const tabs = [['inv', 'Inventory (I)'], ['craft', 'Crafting (R)'], ['health', 'Health (H)'], ['skills', 'Skills (K)'], ['map', 'Map (M)']];
    let head = tabs.map(([t, n]) => btn(n, () => UI.tab(t), panel.type === t ? 'on' : '')).join('');
    let body = '';
    const stackRow = (s, buttons) => `<div class="row"><span>${esc(G.label(s))}</span><span>${buttons}</span></div>`;

    if (panel.type === 'inv') {
      const carried = P.inv.map(s => {
        const d = G.ITEMS[s.id];
        const verb = d.c === 'food' ? 'Eat' : d.c === 'drink' || d.c === 'water' ? 'Drink' : d.c === 'weapon' || d.dmg ? 'Equip' : d.c === 'wear' || d.c === 'bag' ? 'Wear' : d.c === 'book' ? 'Read' : d.c === 'mat' || d.c === 'junk' || d.c === 'ammo' ? '' : 'Use';
        let b = verb ? btn(verb, () => { G.useItem(s); if (/Eat|Drink|Read/.test(verb)) UI.close(); else UI.refresh(); }) : '';
        if (s.id === 'water_tabs' || s.id === 'bleach' || s.id === 'water_filter') b = btn('Treat water', () => { G.purify(s.id); UI.close(); });
        if (panel.list) b += btn('Store →', () => { G.addStack(panel.list, s); P.inv.splice(P.inv.indexOf(s), 1); UI.refresh(); });
        else b += btn('Drop', () => {
          let pile = S.drops.find(q => q.x === (P.x | 0) && q.y === (P.y | 0));
          if (!pile) S.drops.push(pile = { x: P.x | 0, y: P.y | 0, items: [], name: 'your' });
          pile.items.push(s); P.inv.splice(P.inv.indexOf(s), 1); UI.refresh();
        }, 'ghost');
        return stackRow(s, b);
      }).join('') || '<p class="dim">Nothing.</p>';
      const eq = [];
      if (P.weapon) eq.push(stackRow(P.weapon, btn('Put away', () => { G.addStack(P.inv, P.weapon); P.weapon = null; UI.refresh(); })));
      for (const [slot, s] of Object.entries(P.worn)) eq.push(stackRow(s, btn('Take off', () => { G.addStack(P.inv, s); delete P.worn[slot]; UI.refresh(); })));
      if (P.bag) eq.push(stackRow(P.bag, btn('Take off', () => { G.addStack(P.inv, P.bag); P.bag = null; UI.refresh(); })));
      const water = P.inv.some(s => s.dirty && s.u) ? btn('Boil dirty water', () => { G.purify('boil'); UI.close(); }) : '';
      const wt = G.weight(), cap = G.capacity();
      body = `<div class="cols"><section><h3>You <small class="${wt > cap ? 'bad' : 'dim'}">${wt.toFixed(1)} / ${cap} kg</small></h3>${eq.length ? '<h4>Equipped</h4>' + eq.join('') : ''}<h4>Pack</h4>${carried}${water}</section>`;
      if (panel.list) {
        const take = s => { G.addStack(P.inv, s); panel.list.splice(panel.list.indexOf(s), 1); };
        body += `<section><h3 class="cap">${esc(panel.title)}</h3>${panel.list.map(s => stackRow(s, btn('← Take', () => { take(s); UI.refresh(); }))).join('') || '<p class="dim">Empty.</p>'}${panel.list.length ? btn('Take all (F)', () => { panel.list.slice().forEach(take); UI.refresh(); }) : ''}</section>`;
        panel.takeAll = () => { panel.list.slice().forEach(take); UI.refresh(); };
      }
      body += '</div>';
    } else if (panel.type === 'craft') {
      body = '<h3>Crafting and cooking</h3>' + G.RECIPES.map(r => {
        const need = Object.entries(r.need).map(([id, q]) => `<span class="${G.count(id) >= q ? 'good' : 'bad'}">${q} ${G.ITEMS[id].n}</span>`);
        for (const t of r.tools || []) need.push(`<span class="${G.has(t) ? 'good' : 'bad'}">${t.split('|').map(id => G.ITEMS[id].n).join('/')}</span>`);
        if (r.heat) need.push(`<span class="${G.nearHeat() ? 'good' : 'bad'}">heat</span>`);
        if (r.water) need.push(`${r.water}L water`);
        if (r.level) need.push(`<span class="${G.level(r.skill) >= r.level ? 'good' : 'bad'}">${G.SKILLS[r.skill]} ${r.level}</span>`);
        return `<div class="row"><span>${r.n}<br><small>${need.join(' · ')}</small></span><span>${btn('Make', () => G.craft(r))}</span></div>`;
      }).join('') + btn('Boil dirty water', () => { G.purify('boil'); UI.close(); })
        + '<p class="dim">To barricade a door or window, stand next to it with a hammer, 2 planks and 4 nails, then press E.</p>';
    } else if (panel.type === 'health') {
      const bar = (n, v, invert) => `<div class="row"><span>${n}</span><span class="meter"><i style="width:${Math.round(v)}%;background:${(invert ? v > 65 : v < 35) ? '#e53e3e' : '#48bb78'}"></i></span></div>`;
      body = '<h3>Health</h3>' + bar('Health', P.health) + bar('Hunger', P.hunger, true) + bar('Thirst', P.thirst, true) + bar('Fatigue', P.fatigue, true)
        + bar('Warmth', P.warmth) + bar('Sickness', P.sickness, true) + bar('Pain', P.pain, true)
        + `<p class="dim">Feels like ${S.feels}°F.${P.wet > 20 ? ' You are wet.' : ''}${P.sprain > 0 ? ' Sprain: a splint will help.' : ''}</p><h4>Wounds</h4>`
        + (P.wounds.map((w, i) => `<div class="row"><span class="cap">${w.type}<br><small>${w.bandaged ? 'bandaged' : '<span class="bad">open</span>'} · ${w.clean ? 'cleaned' : 'not cleaned'}${w.infection > 20 ? ' · <span class="bad">infected (needs antibiotics or cleaning)</span>' : ''}</small></span><span>${w.bandaged ? '' : btn('Bandage', () => { G.treat(i, 'bandage'); UI.close(); })}${w.clean ? '' : btn('Disinfect', () => { G.treat(i, 'clean'); UI.close(); })}</span></div>`).join('') || '<p class="dim">None.</p>');
    } else if (panel.type === 'skills') {
      body = '<h3>Skills</h3>' + Object.entries(G.SKILLS).map(([k, n]) => `<div class="row"><span>${n}${P.books[k] ? ' <small class="good">book read: double XP</small>' : ''}</span><b>${G.level(k)}</b></div>`).join('')
        + `<h4>Town reputation</h4><p>${S.reputation > 25 ? 'People speak well of you.' : S.reputation < -25 ? 'People warn each other about you.' : 'Not much of one yet.'}</p>`
        + `<h4>People with you</h4>` + (S.npcs.filter(n => n.recruited).map(n => `<div class="row"><span>${esc(n.name)} <small class="dim">${n.order === 'guard' ? 'keeping watch' : 'following'}</small></span></div>`).join('') || '<p class="dim">Nobody.</p>');
    } else if (panel.type === 'map') {
      body = '<canvas id="minimap" width="660" height="520"></canvas><p class="dim">Blue: you. Orange: your base. Yellow: rumoured supplies. Drag to pan, scroll to zoom.</p>';
    } else if (panel.type === 'sleep') {
      head = '';
      body = `<h3>Sleep</h3><p class="dim">Close and barricade your doors first. Fatigue: ${Math.round(P.fatigue)}%</p>`
        + [1, 4, 8].map(h => btn(`${h} hour${h > 1 ? 's' : ''}`, () => { const rest = panel.rest; UI.close(); G.sleep(h, rest); })).join('');
    } else if (panel.type === 'talk') {
      head = '';
      body = talkBody(panel.npc);
    }
    $('panel').innerHTML = `<header>${head}${btn('Close (Esc)', UI.close, 'close')}</header><div class="body">${body}</div>`;
    $('panel').hidden = false;
    if (panel.type === 'map') mapView($('minimap'), { play: true });
  };

  $('panel').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) actions[+b.dataset.a]();
  });

  UI.sleep = rest => {
    if (G.S.player.fatigue < 15) return UI.log("You're not tired enough to sleep.");
    if (G.S.npcs.some(n => !n.recruited && G.mood(n) === 'hostile' && Math.hypot(n.x - G.S.player.x, n.y - G.S.player.y) < 15)) return UI.log('Not with that going on nearby.', 'bad');
    panel = { type: 'sleep', rest };
    UI.refresh();
  };

  // ------------------------------------------------------------ dialogue
  UI.talk = function (n, demanding) {
    n.met = true;
    const lines = {
      cooperative: ['"Good to see a friendly face."', '"We help each other or nobody makes it."', '"You holding up okay?"'],
      wary: ['"Keep your distance."', '"I don\'t want trouble."', '"What do you want?"'],
      hostile: ['"Walk away."', '"You\'ve got things I need."', '"Don\'t make this hard."'],
      friend: ['"What\'s the plan?"', '"I\'m with you."'],
    }[G.mood(n)];
    const want = demanding ? wantedStack() : null;
    panel = { type: 'talk', npc: n, demanding: !!want, want, say: demanding ? (want ? `"Hand over the ${G.ITEMS[want.id].n.toLowerCase()}. Now."` : '"You got nothing? Then get out of my sight."') : lines[Math.floor(Math.random() * lines.length)], mode: 'main', offer: [], get: [] };
    UI.refresh();
  };
  const wantedStack = () => G.S.player.inv.filter(s => ['food', 'med', 'water', 'drink', 'ammo'].includes(G.ITEMS[s.id].c)).sort((a, b) => G.ITEMS[b.id].v - G.ITEMS[a.id].v)[0];
  const worth = s => G.ITEMS[s.id].v * s.q + (G.ITEMS[s.id].c === 'water' && !s.dirty ? (s.u || 0) * 4 : 0);

  function talkBody(n) {
    const S = G.S, P = S.player, mood = G.mood(n);
    const say = t => { panel.say = t; UI.refresh(); };
    let h = `<h3>${esc(n.name)} <small style="color:${G.MOOD_COLOR[mood]}">${mood}</small>${n.weapon ? ` <small class="dim">carrying: ${G.ITEMS[n.weapon].n.toLowerCase()}</small>` : ''}</h3><p class="say">${esc(panel.say)}</p>`;

    if (panel.demanding) {
      const fight = () => { n.angry = true; n.state = 'fight'; UI.close(); };
      h += btn(`Hand it over`, () => {
        n.inv.push(G.takeOne(P.inv, panel.want)); n.state = 'idle'; n.attitude += 12; n.angry = false; n.trait = Math.max(0, n.trait - .1);
        UI.log(`${n.name} takes it and backs off.`); UI.close(); n.state = 'flee'; n.t = 6;
      });
      h += btn('Refuse', fight, 'bad');
      h += btn('Stare them down', () => {
        const mine = (P.weapon ? G.ITEMS[P.weapon.id].dmg : 4) + P.health / 8 + G.level('melee') * 4 + S.npcs.filter(a => a.recruited).length * 15;
        const theirs = (n.weapon ? G.ITEMS[n.weapon].dmg : 4) + n.hp / 8;
        if (Math.random() * mine > Math.random() * theirs * 1.3) { UI.log(`${n.name} thinks better of it.`, 'good'); n.state = 'flee'; n.t = 10; n.attitude -= 5; UI.close(); } else { UI.log(`${n.name} isn't impressed.`, 'bad'); fight(); }
      });
      return h;
    }

    if (panel.mode === 'main') {
      if (n.recruited) {
        h += btn(n.order === 'guard' ? 'Come with me' : 'Stay here and keep watch', () => {
          n.order = n.order === 'guard' ? 'follow' : 'guard'; n.hx = P.x; n.hy = P.y; say(n.order === 'guard' ? '"I\'ll watch the place."' : '"Right behind you."');
        });
        h += btn('Trade items', () => { panel.mode = 'trade'; UI.refresh(); });
        h += btn('Part ways', () => { n.recruited = false; n.attitude = 10; say('"Good luck out there."'); });
      } else {
        h += btn('Chat', () => {
          if (mood === 'hostile') return say('"I said walk away."');
          if (n.chatted === S.day) return say('"Nothing new since we talked."');
          n.chatted = S.day; n.attitude += mood === 'cooperative' ? 10 : 5; G.skip(10);
          const tips = G.world.bs.filter(b => b.d.s && !S.marks.some(m => m.i === b.i) && b.d.s[0][0] !== 'office' && b.d.s[0][0] !== 'bank');
          if (mood === 'cooperative' && tips.length && Math.random() < .7) {
            const b = tips.sort((a, c) => Math.hypot(a.cx - P.x, a.cy - P.y) - Math.hypot(c.cx - P.x, c.cy - P.y))[Math.floor(Math.random() * Math.min(4, tips.length))];
            S.marks.push({ i: b.i, x: b.cx, y: b.cy, n: b.d.s[0][1] });
            return say(`"Have you tried ${b.d.s[0][1]}? Might be something left." (Marked on your map.)`);
          }
          say(['"My taps went dry. I\'ve been boiling pond water."', '"Lock up at night. People aren\'t themselves."', '"Water heater. Everyone forgets the water heater."', '"I heard coyotes near the woods again."'][Math.floor(Math.random() * 4)]);
        });
        h += btn('Trade', () => { if (mood === 'hostile') return say('"Trade? No."'); panel.mode = 'trade'; UI.refresh(); });
        h += btn('Give something', () => { panel.mode = 'give'; UI.refresh(); });
        h += btn('Ask them to join you', () => {
          if (S.npcs.filter(a => a.recruited).length >= 3) return say('"Looks like you\'ve got enough mouths to feed."');
          if (mood !== 'cooperative' || n.attitude < 25) return say(mood === 'hostile' ? '"Not a chance."' : '"I don\'t know you well enough." (Chat, trade or give them something first.)');
          n.recruited = true; n.raider = false; n.angry = false; n.order = 'follow'; delete S.known[n.id]; S.gone[n.id] = 1;
          say('"Okay. I\'m in. I\'ll need a meal and water every day."');
        });
        h += btn('Threaten', () => {
          S.reputation -= 6; n.attitude -= 30;
          if (n.inv.length && (P.weapon && Math.random() < .55 || Math.random() < .12)) {
            const s = n.inv.pop(); G.addStack(P.inv, s); n.state = 'flee'; n.t = 12; UI.log(`${n.name} drops ${G.label(s)} and runs.`, 'warn'); UI.close();
          } else { n.angry = true; n.state = 'fight'; UI.log(`${n.name} takes that badly.`, 'bad'); UI.close(); }
        }, 'bad');
      }
    } else if (panel.mode === 'give') {
      h += P.inv.map(s => `<div class="row"><span>${esc(G.label(s))}</span><span>${btn('Give 1', () => {
        const one = G.takeOne(P.inv, s); n.inv.push(one);
        const v = worth(one); n.attitude = Math.min(60, n.attitude + v * 2); n.angry = false;
        S.reputation = Math.min(60, S.reputation + v / 3);
        say(v > 3 ? '"Thank you. Really. I won\'t forget it."' : '"...Thanks, I guess."');
      })}</span></div>`).join('') + btn('Back', () => { panel.mode = 'main'; UI.refresh(); });
    } else {
      const { offer, get } = panel;
      const mine = P.inv.filter(s => !offer.includes(s)), theirs = n.inv.filter(s => !get.includes(s));
      const list = (arr, label, to) => arr.map(s => `<div class="row"><span>${esc(G.label(s))}</span><span>${btn(label, () => { to(s); UI.refresh(); })}</span></div>`).join('') || '<p class="dim">—</p>';
      const give = offer.reduce((a, s) => a + worth(s), 0), ask = get.reduce((a, s) => a + worth(s), 0);
      const rate = n.recruited ? 0 : Math.max(.8, 1.35 - n.attitude / 100 + G.desperation() * .7);
      const ok = (offer.length || get.length) && give >= ask * rate;
      h += `<div class="cols"><section><h4>Your pack</h4>${list(mine, 'Offer', s => offer.push(s))}<h4>You offer</h4>${list(offer, 'Undo', s => offer.splice(offer.indexOf(s), 1))}</section>`
        + `<section><h4>Their things</h4>${list(theirs, 'Ask', s => get.push(s))}<h4>You ask for</h4>${list(get, 'Undo', s => get.splice(get.indexOf(s), 1))}</section></div>`
        + `<p class="${ok ? 'good' : 'dim'}">${n.recruited ? 'Swap freely.' : ok ? '"Deal."' : offer.length || get.length ? '"Not enough."' : 'Put items on the table.'}</p>`
        + btn('Trade', () => {
          if (!ok) return say('"Not for that."');
          offer.forEach(s => { P.inv.splice(P.inv.indexOf(s), 1); G.addStack(n.inv, s); });
          get.forEach(s => { n.inv.splice(n.inv.indexOf(s), 1); G.addStack(P.inv, s); });
          if (!n.recruited) { n.attitude += 6; S.reputation += 2; }
          panel.offer = []; panel.get = []; say('"Pleasure."');
        }) + btn('Back', () => { panel.mode = 'main'; panel.offer = []; panel.get = []; UI.refresh(); });
    }
    return h;
  }

  // ------------------------------------------------------------ maps
  let baseMap = null; // whole-town drawing shared by the picker and the in-game map
  function drawBase() {
    if (baseMap) return baseMap;
    const M = window.MAP, S = 1;
    const c = document.createElement('canvas');
    c.width = M.w * S; c.height = M.h * S;
    const x = c.getContext('2d');
    x.fillStyle = '#2c3a2a'; x.fillRect(0, 0, c.width, c.height);
    const path = p => { x.beginPath(); x.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); };
    for (const p of M.yards) { path(p); x.fillStyle = '#35462f'; x.fill(); }
    const colors = { forest: '#24331f', water: '#2b4f68', pool: '#3b7a99', marsh: '#2f463d', lawn: '#43572f', meadow: '#4a5430', farm: '#57502f', lot: '#454545', sand: '#8a8060' };
    for (const [k, p] of M.areas) { path(p); x.fillStyle = colors[k] || '#35462f'; x.fill(); }
    x.lineCap = 'round'; x.lineJoin = 'round';
    for (const s of M.streams) { path(s.p); x.strokeStyle = '#2b4f68'; x.lineWidth = s.w; x.stroke(); }
    for (const r of M.roads) {
      path(r.p);
      x.strokeStyle = r.c === 'rail' ? '#8c7b6b' : /footway|path|track|steps|cycleway/.test(r.c) ? '#6b5d45' : '#8b8d92';
      x.lineWidth = r.w; x.stroke();
    }
    for (const b of M.buildings) { path(b.p); x.closePath(); x.fillStyle = b.s ? '#e0b34c' : b.k === 'house' || b.k === 'apartment' ? '#c9bfae' : '#7d766c'; x.fill(); }
    return baseMap = c;
  }

  const views = { pick: { x: 0, y: 0, z: 0 }, play: { x: 0, y: 0, z: 0 } };
  function mapView(cv, opts) {
    const M = window.MAP, x = cv.getContext('2d');
    const v = opts.play ? views.play : views.pick;
    if (opts.play) { v.x = G.S.player.x; v.y = G.S.player.y; v.z = v.z || 1.2; }
    else if (!v.z) {
      // open on the train station and town centre
      const station = M.buildings.find(b => b.a && /^15\s+Walnut/i.test(b.a));
      v.x = station ? station.p[0] : M.w / 2; v.y = station ? station.p[1] - 150 : M.h / 2; v.z = .9;
    }
    const names = [];
    for (const b of M.buildings) if (b.s) names.push({ x: b.p[0], y: b.p[1], n: b.s[0][1] });
    const streets = [], seen = new Set();
    for (const r of M.roads) if (r.n && r.p.length >= 4) {
      const k = r.n + '|' + (r.p[0] / 300 | 0) + ',' + (r.p[1] / 300 | 0);
      if (!seen.has(k)) { seen.add(k); const i = (r.p.length >> 2) * 2; streets.push({ x: r.p[i], y: r.p[i + 1], n: r.n }); }
    }
    const toScreen = (wx, wy) => [(wx - v.x) * v.z + cv.width / 2, (wy - v.y) * v.z + cv.height / 2];
    const draw = () => {
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.fillStyle = '#14181c'; x.fillRect(0, 0, cv.width, cv.height);
      x.setTransform(v.z, 0, 0, v.z, cv.width / 2 - v.x * v.z, cv.height / 2 - v.y * v.z);
      x.drawImage(drawBase(), 0, 0);
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.textAlign = 'center'; x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,.8)';
      const text = (t, wx, wy, color, font) => { const [sx, sy] = toScreen(wx, wy); if (sx < 0 || sy < 0 || sx > cv.width || sy > cv.height) return; x.font = font; x.strokeText(t, sx, sy); x.fillStyle = color; x.fillText(t, sx, sy); };
      if (v.z > .55) for (const s of streets) text(s.n, s.x, s.y, '#e2e8f0', '11px sans-serif');
      if (v.z > 1.4) for (const n of names) text(n.n, n.x, n.y, '#f6e05e', 'bold 11px sans-serif');
      const dot = (wx, wy, color, r) => { const [sx, sy] = toScreen(wx, wy); x.fillStyle = color; x.beginPath(); x.arc(sx, sy, r, 0, 6.3); x.fill(); x.stroke(); };
      if (opts.play) {
        const S = G.S, home = G.world.bs[S.baseId];
        for (const m of S.marks) { dot(m.x, m.y, '#f6e05e', 5); text(m.n, m.x, m.y - 10 / v.z, '#f6e05e', 'bold 11px sans-serif'); }
        dot(home.cx, home.cy, '#ed8936', 6);
        dot(S.player.x, S.player.y, '#4299e1', 6);
      } else if (opts.selected() !== null) {
        const b = M.buildings[opts.selected()];
        dot(b.p[0], b.p[1], '#f56565', 7);
      }
    };
    let drag = null;
    cv.onpointerdown = e => { drag = { x: e.clientX, y: e.clientY, vx: v.x, vy: v.y, moved: false }; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = e => {
      if (!drag) return;
      const k = cv.width / cv.getBoundingClientRect().width;
      const dx = (e.clientX - drag.x) * k, dy = (e.clientY - drag.y) * k;
      if (Math.hypot(dx, dy) > 4) drag.moved = true;
      v.x = drag.vx - dx / v.z; v.y = drag.vy - dy / v.z; draw();
    };
    cv.onpointerup = e => {
      if (drag && !drag.moved && opts.click) {
        const r = cv.getBoundingClientRect(), k = cv.width / r.width;
        const wx = v.x + ((e.clientX - r.left) * k - cv.width / 2) / v.z, wy = v.y + ((e.clientY - r.top) * k - cv.height / 2) / v.z;
        opts.click(wx, wy);
        draw();
      }
      drag = null;
    };
    cv.onwheel = e => { e.preventDefault(); v.z = Math.max(.2, Math.min(5, v.z * (e.deltaY < 0 ? 1.2 : 1 / 1.2))); draw(); };
    draw();
    return { draw, goto(wx, wy) { v.x = wx; v.y = wy; v.z = 2.4; draw(); } };
  }

  // ------------------------------------------------------------ menus
  const isHome = b => b.k === 'house' || b.k === 'apartment';
  function inPoly(p, x, y) {
    let c = false;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      if ((p[i + 1] > y) !== (p[j + 1] > y) && x < p[i] + (y - p[i + 1]) / (p[j + 1] - p[i + 1]) * (p[j] - p[i])) c = !c;
    }
    return c;
  }

  UI.menu = function () {
    G.paused = true;
    $('hud').hidden = true;
    UI.close();
    const m = $('menu');
    m.hidden = false;
    const best = G.best();
    m.innerHTML = `<div class="card title"><h1>BLACKOUT<span>Hamilton, Massachusetts</span></h1>
      <p>The grid is down. The water is next. See how long you last.</p>
      ${G.hasSave() ? '<button id="continue">Continue</button>' : ''}<button id="new">New survivor</button><button id="how" class="ghost">How to play</button>
      ${best ? `<p class="dim">Longest survival: ${best} days</p>` : ''}
      <p class="credit">Parcels: MassGIS. Roads and buildings: Overture Maps, © OpenStreetMap contributors. All residents are fictional.</p></div>`;
    if ($('continue')) $('continue').onclick = () => { if (!G.load()) UI.log('That save could not be read.', 'bad'); };
    $('new').onclick = picker;
    $('how').onclick = () => help(UI.menu);
  };

  function help(back) {
    $('menu').hidden = false;
    $('menu').innerHTML = `<div class="card"><h2>How to play</h2><div class="keys">
      <b>WASD</b><span>Walk. <b>Shift</b> runs, <b>C</b> sneaks.</span>
      <b>E</b><span>Interact with the nearest thing. <b>1-9</b> picks another action from the list.</span>
      <b>Left click</b><span>Attack or fire toward the mouse. <b>Space</b> shoves.</span>
      <b>I R H K M</b><span>Inventory, crafting, health, skills, map. <b>F</b> takes everything.</span>
      <b>L</b><span>Flashlight. <b>Mouse wheel</b> zooms. <b>Esc</b> pauses.</span></div>
      <p><b>First day:</b> fill every bottle, pot and jug at a sink. Eat the fridge before it spoils. Find a backpack.</p>
      <p><b>After that:</b> drain toilet tanks and basement water heaters, build a rain collector, and boil stream water. Board up your doors before you sleep.</p>
      <p><b>People:</b> the arrow over a head shows their mood (green helpful, yellow wary, red hostile). The longer the blackout lasts, the more of them turn red.</p>
      <button id="back">Back</button></div>`;
    $('back').onclick = back;
  }

  function picker() {
    const M = window.MAP;
    let selected = null, season = 2;
    $('menu').innerHTML = `<div class="card picker"><h2>Pick your house</h2>
      <div class="bar"><input id="addr" list="addrs" placeholder="Type an address, e.g. 12 Union St" autocomplete="off"><datalist id="addrs"></datalist><button id="rand" class="ghost">Surprise me</button></div>
      <canvas id="pickmap" width="760" height="420"></canvas>
      <div class="bar"><span id="chosen" class="dim">Click a house (light tan). Drag to pan, scroll to zoom.</span>
      <label>Season <select id="season">${G.SEASONS.map((s, i) => `<option value="${i}" ${i === 2 ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      <button id="go" disabled>Start here</button><button id="back" class="ghost">Back</button></div></div>`;
    const tidy = a => a.replace(/\s+/g, ' ');
    const homes = M.buildings.map((b, i) => [b, i]).filter(([b]) => isHome(b));
    $('addrs').innerHTML = homes.filter(([b]) => b.a).map(([b]) => `<option value="${esc(tidy(b.a))}">`).join('');
    const view = mapView($('pickmap'), {
      selected: () => selected,
      click(x, y) {
        let hit = homes.find(([b]) => inPoly(b.p, x, y));
        if (!hit) { const near = homes.map(h => [Math.hypot(h[0].p[0] - x, h[0].p[1] - y), h]).sort((a, b) => a[0] - b[0])[0]; if (near && near[0] < 18) hit = near[1]; }
        if (hit) choose(hit[1]);
      },
    });
    function choose(i) {
      selected = i;
      const b = M.buildings[i];
      $('chosen').textContent = `${b.a ? tidy(b.a) : 'Unnumbered house'} · ${b.st || 'house'}${b.yr ? ', built ' + b.yr : ''}`;
      $('chosen').className = '';
      $('go').disabled = false;
    }
    $('addr').onchange = () => {
      const q = $('addr').value.trim().toLowerCase();
      const hit = homes.find(([b]) => b.a && tidy(b.a).toLowerCase() === q) || homes.find(([b]) => b.a && tidy(b.a).toLowerCase().startsWith(q));
      if (hit && q) { choose(hit[1]); view.goto(hit[0].p[0], hit[0].p[1]); }
      else { $('chosen').textContent = 'No home with that address in the mapped area (downtown Hamilton).'; $('chosen').className = 'bad'; }
    };
    $('rand').onclick = () => { const [b, i] = homes[Math.floor(Math.random() * homes.length)]; choose(i); view.goto(b.p[0], b.p[1]); };
    $('season').onchange = e => { season = +e.target.value; };
    $('go').onclick = () => G.newGame(selected, season);
    $('back').onclick = UI.menu;
  }

  UI.death = function (cause, days) {
    UI.close();
    const S = G.S;
    $('menu').hidden = false;
    $('menu').innerHTML = `<div class="card title"><h1>YOU DIED</h1><p>You lasted <b>${days.toFixed(1)} days</b> in Hamilton. Cause: ${esc(cause)}.</p>
      <p class="dim">Places searched: ${S.stats.searched} · People killed: ${S.stats.kills} · Best: ${G.best()} days</p><button id="again">Try again</button></div>`;
    $('again').onclick = UI.menu;
  };

  function pause() {
    G.paused = true;
    $('menu').hidden = false;
    $('menu').innerHTML = `<div class="card title"><h2>Paused</h2><button id="resume">Resume</button><button id="how" class="ghost">How to play</button>
      <button id="base" class="ghost">Make this building my base</button><button id="quit" class="ghost">Save and quit</button></div>`;
    const resume = () => { $('menu').hidden = true; G.paused = false; };
    $('resume').onclick = resume;
    $('how').onclick = () => help(pause);
    $('base').onclick = () => {
      const id = G.world.own(G.S.player.x | 0, G.S.player.y | 0);
      if (id) { G.S.baseId = id - 1; UI.log('This is home now.', 'good'); } else UI.log('Step inside a building first.', 'warn');
      resume();
    };
    $('quit').onclick = () => { G.save(); UI.menu(); };
  }

  // ------------------------------------------------------------ HUD
  let options = [];
  function hud() {
    const S = G.S, P = S.player, w = G.world;
    const meter = (n, v, warn) => `<div class="stat ${warn ? 'warn' : ''}"><label>${n}</label><span class="meter"><i style="width:${Math.round(v)}%"></i></span></div>`;
    $('stats').innerHTML = meter('Health', P.health, P.health < 40) + meter('Water', 100 - P.thirst, P.thirst > 65) + meter('Food', 100 - P.hunger, P.hunger > 65)
      + meter('Rest', 100 - P.fatigue, P.fatigue > 70) + meter('Warmth', P.warmth, P.warmth < 50) + meter('Stamina', P.stamina, P.stamina < 20);
    const flags = [];
    if (P.wounds.some(x => !x.bandaged && x.type !== 'scratch')) flags.push('Bleeding');
    if (P.wounds.some(x => x.infection > 20)) flags.push('Infected');
    if (P.sickness > 20) flags.push('Sick');
    if (P.sprain > 0) flags.push('Sprain');
    if (P.wet > 30) flags.push('Wet');
    if (G.weight() > G.capacity()) flags.push('Overloaded');
    if (P.sneaking) flags.push('Sneaking');
    $('flags').innerHTML = flags.map(f => `<em>${f}</em>`).join('');

    const t = w.themeAt(P.x | 0, P.y | 0);
    let place = '';
    if (t) place = t.name || t.data.a || (t.data.k === 'house' ? 'A house' : t.data.k);
    else place = street(P.x, P.y);
    if (t && P.floor) place += P.floor < 0 ? ' (basement)' : ` (floor ${P.floor + 1})`;
    $('clock').innerHTML = `<b>Day ${S.day}</b> · ${G.clock()}<br>${G.SEASONS[S.season]} · ${G.outdoorTemp()}°F · ${S.weather}<br><span class="place">${esc(String(place).replace(/\s+/g, ' '))}</span>`;
    const ammo = P.weapon && G.ITEMS[P.weapon.id].ammo;
    $('held').textContent = (P.weapon ? G.label(P.weapon) + (ammo ? ` · ${G.count(ammo)} rounds` : '') : 'Bare hands') + (S.lightOn ? ' · flashlight on' : '');

    options = G.action || panel ? [] : G.options();
    $('prompt').innerHTML = options.slice(0, 9).map((o, i) => `<div><kbd>${i ? i + 1 : 'E'}</kbd> ${esc(o.label)}</div>`).join('');
    const a = G.action;
    $('progress').hidden = !a;
    if (a) { $('progress').querySelector('i').style.width = Math.min(100, a.t / a.dur * 100) + '%'; $('progress').querySelector('span').textContent = a.label; }
  }

  function street(px, py) {
    let best = 40, name = 'Hamilton';
    for (const r of window.MAP.roads) {
      if (!r.n) continue;
      for (let i = 0; i + 3 < r.p.length; i += 2) {
        const ax = r.p[i], ay = r.p[i + 1], dx = r.p[i + 2] - ax, dy = r.p[i + 3] - ay, l = dx * dx + dy * dy;
        const t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)) : 0;
        const d = Math.hypot(px - ax - t * dx, py - ay - t * dy);
        if (d < best) { best = d; name = r.n; }
      }
    }
    return name;
  }

  // ------------------------------------------------------------ input and loop
  const mouse = { x: 0, y: 0, down: false };
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    const k = e.key.toLowerCase();
    if (k.startsWith('arrow') || k === ' ' || k === 'tab') e.preventDefault();
    if (!G.S || G.S.over || !$('hud') || $('hud').hidden) return;
    if (k === 'escape') {
      if (panel) UI.close();
      else if (G.paused) { $('menu').hidden = true; G.paused = false; }
      else pause();
      return;
    }
    if (G.paused) return;
    G.keys[k] = true;
    if (e.repeat) return;
    const tab = { i: 'inv', r: 'craft', h: 'health', k: 'skills', m: 'map' }[k];
    if (tab) { if (panel && panel.type === tab) UI.close(); else if (!panel || panel.type !== 'talk') UI.tab(tab); return; }
    if (panel) { if (k === 'f' && panel.takeAll) panel.takeAll(); else if (k === 'e') UI.close(); return; }
    if (k === 'c') G.S.player.sneaking = !G.S.player.sneaking;
    if (k === 'l') G.toggleLight();
    if (k === ' ') G.shove();
    if (k === 'e' && options[0]) options[0].run();
    else if (k >= '2' && k <= '9' && options[+k - 1]) options[+k - 1].run();
  });
  addEventListener('keyup', e => { G.keys[e.key.toLowerCase()] = false; });
  addEventListener('blur', () => { G.keys = {}; mouse.down = false; });

  const canvas = $('game');
  canvas.addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
  canvas.addEventListener('pointerdown', e => { if (e.button === 0) { mouse.x = e.clientX; mouse.y = e.clientY; mouse.down = true; } });
  addEventListener('pointerup', () => { mouse.down = false; });
  canvas.addEventListener('wheel', e => { e.preventDefault(); G.cam.zoom = Math.max(1, Math.min(3, G.cam.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1))); }, { passive: false });

  let last = 0, hudClock = 0;
  G.frame = function (now) {
    const dt = Math.min(.05, (now - last) / 1000 || 0);
    last = now;
    if (G.S && !$('hud').hidden && !G.S.over) {
      const frozen = G.paused || panel;
      if (!frozen) {
        if (mouse.down) {
          const [wx, wy] = G.screenToWorld(mouse.x, mouse.y + 14 * G.cam.zoom);
          G.S.player.face = Math.atan2(wy - G.S.player.y, wx - G.S.player.x);
          G.attack();
        }
        G.update(dt);
      } else if (G.action) G.action = null;
      G.render();
      hudClock -= dt;
      if (hudClock <= 0 || frozen) { hudClock = .12; if (!G.S.over) hud(); }
    }
    requestAnimationFrame(G.frame);
  };

  G.initRender(canvas);
  UI.menu();
  addEventListener('beforeunload', () => { if (G.S && !$('hud').hidden) G.save(); });
  requestAnimationFrame(G.frame);
})();
