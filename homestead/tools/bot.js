// Balance check: automated players live through a year by calling the same actions the game offers.
require('../src/data.js'); require('../src/sim.js');
const H = globalThis.H, N = H.N;

function all(pred) { const o = []; for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) if (pred(x, y)) o.push([x, y]); const c = N / 2; return o.sort((a, b) => Math.hypot(a[0] - c, a[1] - c) - Math.hypot(b[0] - c, b[1] - c)); }
const stand = (x, y) => { H.pass(Math.min(2, Math.hypot(x - H.S.x, y - H.S.y) / 60), .5); H.S.x = x + .5; H.S.y = y + .5; };
function act(x, y, re) {
  if (H.S.over) return false;
  stand(x, y);
  const a = H.actionsAt(x, y).find(a => re.test(a.label) && !a.why);
  if (!a) return false;
  H.pass(a.hours, a.work); if (!H.S.over) a.run();
  return true;
}
const clear = () => all((x, y) => H.ground(x, y) === H.G.grass && !H.thing(x, y) && !H.S.builds.some(b => b.x === x && b.y === y) && !H.S.plots.some(p => p.x === x && p.y === y))[0];
const nearest = f => all(f).find(Boolean);
const tree = sp => nearest((x, y) => { const o = H.thing(x, y); return o && o.t === 'tree' && sp.includes(o.sp); });
const kind = t => nearest((x, y) => { const o = H.thing(x, y); return o && o.t === t; });

function need(item, q) {
  let guard = 0;
  while (H.count(item) < q && guard++ < 40 && !H.S.over) {
    if (H.S.rest < 25 || H.S.hour > 19) return false;
    if (item === 'stone') { const [x, y] = kind('rock'); act(x, y, /Pry/); }
    else if (item === 'moss') { const [x, y] = nearest((x, y) => H.ground(x, y) === H.G.forest && !H.thing(x, y)); if (!act(x, y, /moss/)) return false; }
    else if (item === 'poles' || item === 'boughs') { const [x, y] = nearest((x, y) => { const o = H.thing(x, y); return o && o.t === 'tree' && (item === 'poles' || H.TREES[o.sp].ever) && (!H.S.picked[y * N + x] || H.S.day - H.S.picked[y * N + x] >= 10); }); act(x, y, /poles/); }
    else if (item === 'logs') { const [x, y] = tree(['pine', 'maple', 'oak', 'birch', 'ash']); act(x, y, /for logs/); }
    else if (item === 'cord') H.craft('cord');
    else return false;
  }
  return H.count(item) >= q;
}
function build(id) {
  const d = H.BUILDS[id];
  let b = H.S.builds.find(b => b.id === id);
  if (!b) {
    for (const t of d.tools || []) if (!H.count(t)) return false;
    for (const [k, q] of Object.entries(d.need)) if (!need(k, q)) return false;
    const [x, y] = clear(); stand(x, y); H.buildAt(id, x, y); b = H.S.builds.find(b => b.id === id);
  }
  while (b && !b.done && H.S.rest > 20 && H.S.hour < 20 && !H.S.over) act(b.x, b.y, /Work on/);
  return b && b.done;
}

function day(plan) {
  const S = H.S, m = H.month();
  const water = () => { const s = H.land.sites.find(s => s.t === 'spring'); if (S.stored < 4) act(s.x, s.y, /Fill/); };
  water();
  if (!H.has('fire')) build('fire');
  for (const s of H.land.sites) if (!S.found[s.t] && S.hour < 16) act(s.x, s.y, /Search/);
  if (!H.has('leanto') && !H.has('cabin')) build('leanto');
  for (const c of ['hoe', 'rod', 'taps', 'jars']) if (!H.count(c) && !H.craftWhy(c)) H.craft(c); else if (!H.count(c) && S.hour < 14) { if (need('cord', 2) && need('poles', 4)) H.craft(c); }
  if (S.found.farm && H.count('hoe') && m >= 3 && m <= 6 && S.plots.length < 14) {
    for (let i = 0; i < 3; i++) { const [x, y] = clear(); act(x, y, /Dig a garden/); }
  }
  for (const p of S.plots) {
    if (S.hour > 18) break;
    if (p.crop) { act(p.x, p.y, /Harvest|Clear/) || (p.wet < 1 || p.weeds > .4) && act(p.x, p.y, /Water and/); }
    else { const want = Object.entries(H.CROPS).filter(([id, c]) => S.seeds[id] && c.months.includes(m)); if (want.length) act(p.x, p.y, new RegExp('Sow ' + want[S.plots.indexOf(p) % want.length][1].n.toLowerCase() + '$')); }
  }
  if (S.plots.length > 4) build('fence');
  if (m >= 4) build('cabin');
  if (H.has('cabin') || m >= 4) build('woodshed');
  if (m >= 6) { build('cellar'); build('smoker'); build('dryer'); }
  // snares
  if (H.count('snare') > 0) { const [x, y] = nearest((x, y) => H.ground(x, y) === H.G.forest && !H.thing(x, y) && !S.snares.some(s => s.x === x && s.y === y)); act(x, y, /Set a snare/); }
  for (const s of S.snares.slice()) if (s.catch) act(s.x, s.y, /Take/);
  // firewood for winter
  let g = 0;
  while (H.woodTotal() < (m >= 3 && m <= 9 ? 150 : 20) && S.hour < 15 && S.rest > 40 && g++ < 2) { const [x, y] = tree(['ash', 'birch', 'maple', 'oak', 'pine']); act(x, y, /for firewood/); }
  if (H.woodDry() < 8) { const [x, y] = clear(); act(x, y, /dead wood/); act(x, y, /dead wood/); }
  // food
  const hunt = () => { if (H.count('rounds') && H.foodDays() < 10 && m >= 8 && m <= 10) H.shoot({ x: S.x + 4, y: S.y, flee: 0 }) ; };
  hunt();
  const apples = m === 8 || m === 9 ? nearest((x, y) => { const o = H.thing(x, y); return o && o.sp === 'apple' && (!S.picked[y * N + x] || S.day - S.picked[y * N + x] >= 8); }) : null;
  if (apples) act(...apples, /apples/);
  g = 0;
  while (S.hour < 18 && S.rest > 25 && H.foodDays() < plan.stock && g++ < 6) {
    if (S.found.camp && H.count('rod') && (g % 2 || m === 11 || m <= 1)) { const [x, y] = nearest((x, y) => H.ground(x, y) === H.G.water); act(x, y, /fish/i); }
    else if (m >= 3 && m <= 9) { const spot = all((x, y) => H.ground(x, y) === H.G.forest && !H.thing(x, y) && (!S.picked[(y >> 2) * N + (x >> 2)] || S.day - S.picked[(y >> 2) * N + (x >> 2)] >= 6))[0]; if (!spot || !act(...spot, /Forage/)) break; }
    else break;
  }
  const bld = id => S.builds.find(b => b.id === id && b.done);
  for (const [id, re] of [['smoker', /Smoke/], ['dryer', /Set out/], ['fire', /syrup|acorns/]]) { const b = bld(id); if (b) act(b.x, b.y, re); }
  if (S.vitc < 45) { const [x, y] = tree(['pine']); act(x, y, /tea/); }
  water(); H.eat();
  const home = H.home(); if (home) stand(home.x, home.y - 1);
  H.sleep();
}

function run(month, seed, idle) {
  H.newState(seed, month);
  let guard = 0;
  while (!H.S.over && H.S.day <= 100 && guard++ < 140) {
    if (idle) { H.sleep(); continue; }
    day({ stock: H.month() >= 5 && H.month() <= 10 ? 45 : 6 });
  }
  return H.S.over ? `died day ${H.S.day} (${H.date()}) of ${H.S.cause}` : `alive day ${H.S.day}, food ${H.foodDays().toFixed(0)}d, wood ${H.woodTotal()}, cabin ${H.has('cabin')}, health ${Math.round(H.S.health)}`;
}
for (const [name, month, idle] of [['April, does nothing', 3, 1], ['April, prepares', 3, 0], ['July, prepares', 6, 0], ['October, prepares', 9, 0]])
  for (const seed of [11, 222, 3333, 44444]) console.log(name.padEnd(22), seed, run(month, seed, idle));
