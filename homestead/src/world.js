'use strict';
// Land, road, town and homestead surroundings. The same seed always gives the same world.
(function () {
  const H = globalThis.H;
  const N = H.N = 240;
  const G = H.G = { grass: 0, forest: 1, water: 2, marsh: 3, rock: 4, sand: 5, meadow: 6, road: 7 };
  H.HOME = { x: 72, y: 120 };
  H.TOWN = { x: 176, y: 120 };

  H.rng = function (a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  };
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

  const NAMES = {
    hardware: 'Dunlap’s Hardware', grocery: 'Village Grocery', restaurant: 'The Kettle Diner', pharmacy: 'Corner Pharmacy', library: 'Town Library',
    sporting: 'Bait and Tackle', thrift: 'Second Chance Thrift', gas: 'Filling Station', feed: 'Feed and Seed',
  };
  const BOXES = { hardware: ['shelf', 9], grocery: ['shelf', 7], restaurant: ['cupboard', 4], pharmacy: ['shelf', 4], sporting: ['shelf', 4], thrift: ['shelf', 4], gas: ['shelf', 3], feed: ['shelf', 4], home: ['cupboard', 3] };

  H.makeWorld = function (seed) {
    const ground = new Uint8Array(N * N), things = new Map(), cells = new Map(), r = H.rng(seed);
    const at = (x, y) => y * N + x;
    const inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const wood = noise(x / 14, y / 14, seed), wet = noise(x / 9, y / 9, seed + 1), rock = noise(x / 7, y / 7, seed + 2);
      let g = wood > .46 ? G.forest : wood < .26 ? G.meadow : G.grass;
      if (rock > .8) g = G.rock;
      if (wet > .82 && g !== G.rock) g = G.marsh;
      ground[at(x, y)] = g;
    }
    const disc = (cx, cy, rad, type, edge) => {
      for (let y = Math.floor(cy - rad - 2); y <= cy + rad + 2; y++) for (let x = Math.floor(cx - rad - 2); x <= cx + rad + 2; x++) {
        if (!inside(x, y)) continue;
        const d = Math.hypot(x - cx, y - cy);
        if (d <= rad) ground[at(x, y)] = type;
        else if (edge !== undefined && d <= rad + 1.3 && ground[at(x, y)] !== G.water) ground[at(x, y)] = edge;
      }
    };
    const hx = H.HOME.x, hy = H.HOME.y, tx = H.TOWN.x, ty = H.TOWN.y;
    for (let y = 0; y < N; y++) disc(hx - 22 + Math.sin(y / 13 + seed % 7) * 8 + noise(y / 6, 1, seed) * 6, y, 1.2, G.water, G.sand);
    disc(hx + 14, hy + 40, 8, G.water, G.marsh);

    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const g = ground[at(x, y)], k = hash(x, y, seed + 3), kind = hash(x, y, seed + 4);
      if (g === G.forest && k < .24) {
        const stand = noise(x / 11, y / 11, seed + 5);
        const pool = stand < .38 ? ['pine', 'hemlock', 'pine', 'birch'] : stand > .62 ? ['oak', 'beech', 'oak', 'ash'] : ['maple', 'maple', 'birch', 'ash'];
        things.set(at(x, y), { t: 'tree', sp: pool[Math.floor(kind * pool.length)] });
      } else if (g === G.grass && k < .025) things.set(at(x, y), { t: 'tree', sp: ['birch', 'pine', 'maple', 'ash'][Math.floor(kind * 4)] });
      else if ((g === G.grass && k < .045) || (g === G.meadow && k < .04)) things.set(at(x, y), { t: 'bush' });
      else if (g === G.rock && k < .3) things.set(at(x, y), { t: 'rock' });
      else if (g === G.marsh && k < .3) things.set(at(x, y), { t: 'cattail' });
    }
    const clear = (x0, y0, x1, y1, g) => {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inside(x, y)) { things.delete(at(x, y)); if (g !== undefined) ground[at(x, y)] = g; }
    };
    clear(hx - 7, hy - 7, hx + 7, hy + 7, G.grass);

    // the road from your clearing to town
    const roadY = x => Math.round(hy + Math.sin((x - hx) / 17) * 5 * Math.max(0, Math.min(1, (tx - 30 - x) / 20, (x - hx - 8) / 20)));
    for (let x = hx + 5; x <= tx + 40; x++) {
      const y = roadY(x);
      clear(x, y - 3, x, y + 3);
      for (let k = -1; k <= 1; k++) ground[at(x, y + k)] = G.road;
    }
    // town: grassed, with a main street and a cross street
    clear(tx - 30, ty - 40, tx + 40, ty + 40, G.grass);
    for (let x = tx - 30; x <= tx + 40; x++) for (let k = -1; k <= 1; k++) ground[at(x, ty + k)] = G.road;
    for (let y = ty - 40; y <= ty + 40; y++) for (let k = -1; k <= 1; k++) ground[at(tx + 4 + k, y)] = G.road;

    const buildings = [];
    function place(kind, x, y, w, h, side) { // side: which wall has the door
      const id = buildings.length, b = { id, kind, name: NAMES[kind] || 'House', x, y, w, h, roof: Math.floor(r() * 5) };
      const door = side === 's' ? [x + (w >> 1), y + h - 1] : side === 'n' ? [x + (w >> 1), y] : side === 'e' ? [x + w - 1, y + (h >> 1)] : [x, y + (h >> 1)];
      b.door = door;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const cx = x + i, cy = y + j, edge = i === 0 || j === 0 || i === w - 1 || j === h - 1, corner = (i === 0 || i === w - 1) && (j === 0 || j === h - 1);
        const c = { b: id, f: 'plank' };
        if (edge) {
          c.w = 'wall'; c.mat = kind === 'home' ? 'clap' : kind === 'library' || kind === 'pharmacy' ? 'brick' : 'shop';
          if (!corner && (i + j) % 3 === 1) c.w = 'window';
          if (cx === door[0] && cy === door[1]) { c.w = 'door'; c.locked = kind !== 'library' && r() < (kind === 'home' ? .55 : .7); }
        }
        things.delete(at(cx, cy)); ground[at(cx, cy)] = G.grass;
        cells.set(at(cx, cy), c);
      }
      // a path from the door to the street
      const [dx, dy] = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[side];
      for (let i = 1; i < 9; i++) { const px = door[0] + dx * i, py = door[1] + dy * i; if (!inside(px, py) || ground[at(px, py)] === G.road) break; ground[at(px, py)] = G.sand; things.delete(at(px, py)); }
      buildings.push(b);
      return b;
    }
    // shops along the middle of main street
    place('grocery', tx - 16, ty - 11, 9, 8, 's');
    place('hardware', tx - 6, ty - 12, 8, 9, 's');
    place('library', tx + 9, ty - 13, 11, 10, 's');
    place('pharmacy', tx + 22, ty - 9, 7, 6, 's');
    place('restaurant', tx - 16, ty + 4, 9, 7, 'n');
    place('thrift', tx - 5, ty + 4, 6, 6, 'n');
    place('sporting', tx + 9, ty + 4, 7, 6, 'n');
    place('feed', tx + 18, ty + 4, 7, 7, 'n');
    place('gas', tx + 29, ty + 4, 6, 5, 'n');
    // houses: along the cross street and the ends of main street
    const homes = [];
    for (const yy of [ty - 38, ty - 29, ty - 21, ty + 14, ty + 23, ty + 32]) {
      for (const [xx, side] of [[tx - 10, 'e'], [tx - 2 - 1, 'e'], [tx + 8, 'w'], [tx + 17, 'w']]) homes.push([xx, yy, side]);
    }
    for (const xx of [tx - 28, tx - 22, tx + 31]) homes.push([xx, ty - 8, 's'], [xx, ty + 3, 'n']);
    homes.forEach(([x, y, side], i) => {
      if (i === 29) return;
      place('home', x, y, 5 + (i % 2), 5 + (i % 3 === 0 ? 1 : 0), side);
    });

    // furniture: containers against the inside of the walls
    const rand = list => list[Math.floor(r() * list.length)];
    for (const b of buildings) {
      const spots = [];
      for (let j = 1; j < b.h - 1; j++) for (let i = 1; i < b.w - 1; i++) {
        const x = b.x + i, y = b.y + j;
        const against = i === 1 || j === 1 || i === b.w - 2 || j === b.h - 2;
        if (against && Math.abs(x - b.door[0]) + Math.abs(y - b.door[1]) > 2) spots.push([x, y]);
      }
      for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
      if (b.kind === 'library') {
        const topics = Object.keys(H.BOOKS);
        // shelves in rows so the library reads as full of books
        let n = 0;
        for (let j = 1; j < b.h - 2; j += 2) for (let i = 1; i < b.w - 1; i++) {
          if (i === (b.w >> 1)) continue;
          const x = b.x + i, y = b.y + j;
          const c = cells.get(at(x, y));
          c.obj = { t: 'books' };
          if (i % 2 === 1 && n < topics.length) c.obj.topic = topics[n++];
        }
        continue;
      }
      const [type, count] = BOXES[b.kind];
      b.boxes = spots.slice(0, Math.min(count, spots.length)).map(([x, y]) => { const c = cells.get(at(x, y)); c.obj = { t: type, loot: [] }; return c.obj; });
      if (b.kind === 'home') { const s = spots[count]; if (s) cells.get(at(...s)).obj = { t: 'oldbed' }; }
    }
    // loot: sparse and random, plus a few things that are always somewhere
    const roll = table => { let n = r() * table.reduce((a, e) => a + e[3], 0); for (const e of table) if ((n -= e[3]) < 0) return e; return table[0]; };
    for (const b of buildings) for (const box of b.boxes || []) {
      const n = r() < (b.kind === 'home' ? .45 : .2) ? 0 : r() < .7 ? 1 : 2;
      for (let i = 0; i < n; i++) { const [id, lo, hi] = roll(H.LOOT[b.kind]); box.loot.push([id, lo + Math.floor(r() * (hi - lo + 1))]); }
    }
    for (const [kind, id, q] of H.SURE) {
      const boxes = buildings.filter(b => b.kind === kind).flatMap(b => b.boxes);
      rand(boxes).loot.push([id, q]);
    }

    // places people left behind, around your end of the road
    const sites = [];
    const site = (t, name, ang, dist) => {
      const x = Math.round(hx + Math.cos(ang) * dist), y = Math.round(hy + Math.sin(ang) * dist);
      disc(x, y, 3.5, G.meadow); clear(x - 3, y - 3, x + 3, y + 3);
      things.set(at(x, y), { t: 'site', site: t, name }); sites.push({ t, x, y, name });
      return [x, y];
    };
    const a0 = r();
    site('camp', 'Old hunting camp', 1.2 + a0, 30);
    const [fx, fy] = site('farm', 'Cellar hole of an old farm', 2.7 + a0 * .5, 40);
    for (let i = 0; i < 9; i++) things.set(at(fx - 4 + (i % 3) * 3, fy + 4 + Math.floor(i / 3) * 3), { t: 'tree', sp: 'apple' });
    site('spring', 'Spring', 4.4 + a0 * .6, 22);
    site('logging', 'Abandoned logging yard', 5.4 + a0 * .4, 38);
    sites.push({ t: 'town', x: tx, y: ty, name: 'The town' });
    // abandoned cars in town
    const cars = [[tx - 11, ty + 1], [tx + 15, ty - 2], [tx + 4, ty - 24], [tx + 26, ty + 1], [tx + 4, ty + 27], [tx - 25, ty + 1]].map(([x, y], i) => ({ x: x + .5, y: y + .5, dir: i % 2 ? 0 : 2, hue: i, fuel: Math.round(3 + r() * 14), hot: false }));
    return { ground, things, cells, sites, buildings, cars };
  };
})();
