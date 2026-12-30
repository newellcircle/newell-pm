'use strict';
// Turns the real-world vector data into tiles (1 tile = 1 metre) and builds interiors.
(function () {
  const G = window.G;
  const CH = 32;

  const T = G.T = { grass: 0, lawn: 1, road: 2, dirt: 3, water: 4, marsh: 5, farm: 6, sand: 7, lot: 8, rail: 9,
    wood: 10, tile: 11, concrete: 12, meadow: 13, walk: 14, forest: 15 };
  const O = G.O = { none: 0, wall: 1, window: 2, door: 3, open: 4, furn: 6, tree: 7, car: 8, stairs: 9,
    boarded: 12, collector: 13, campfire: 14, broken: 15, barred: 16, storage: 17 };

  function mulberry(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  G.rngFor = (...n) => mulberry(n.reduce((h, v) => Math.imul(h ^ (v | 0), 0x9E3779B1) + 0x7F4A7C15 | 0, 17));
  const hash = (x, y, s) => {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s | 0, 1274126177) | 0;
    h = Math.imul(h ^ h >>> 13, 1103515245);
    return ((h ^ h >>> 16) >>> 0) / 4294967296;
  };
  G.hash = hash;

  // Calls fn(x, y) for every tile whose centre lies inside the flat polygon [x0,y0,x1,y1,...]
  function fillPoly(p, x0, y0, x1, y1, fn) {
    let minY = Infinity, maxY = -Infinity;
    for (let i = 1; i < p.length; i += 2) { minY = Math.min(minY, p[i]); maxY = Math.max(maxY, p[i]); }
    for (let y = Math.max(y0, Math.floor(minY)); y < Math.min(y1, Math.ceil(maxY)); y++) {
      const cy = y + .5, xs = [];
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        if ((p[i + 1] > cy) !== (p[j + 1] > cy)) xs.push(p[i] + (cy - p[i + 1]) / (p[j + 1] - p[i + 1]) * (p[j] - p[i]));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        for (let x = Math.max(x0, Math.ceil(xs[k] - .5)); x < Math.min(x1, xs[k + 1] - .5); x++) fn(x, y);
      }
    }
  }
  G.fillPoly = fillPoly;

  G.initWorld = function (seed) {
    const M = window.MAP;
    const W = M.w, H = M.h;
    const owner = new Uint16Array(W * H);
    const bs = M.buildings.map((b, i) => {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let k = 0; k < b.p.length; k += 2) {
        x0 = Math.min(x0, b.p[k]); x1 = Math.max(x1, b.p[k]); y0 = Math.min(y0, b.p[k + 1]); y1 = Math.max(y1, b.p[k + 1]);
      }
      return { i, d: b, x0: Math.max(1, Math.floor(x0)), y0: Math.max(1, Math.floor(y0)), x1: Math.min(W - 1, Math.ceil(x1)), y1: Math.min(H - 1, Math.ceil(y1)), n: 0 };
    });
    // biggest first, so overlapping footprints keep the important building whole
    for (const b of bs.slice().sort((a, c) => (c.x1 - c.x0) * (c.y1 - c.y0) - (a.x1 - a.x0) * (a.y1 - a.y0))) {
      fillPoly(b.d.p, 1, 1, W - 1, H - 1, (x, y) => { if (!owner[y * W + x]) { owner[y * W + x] = b.i + 1; b.n++; } });
      b.cx = (b.x0 + b.x1) / 2; b.cy = (b.y0 + b.y1) / 2;
    }

    // bucket vector features by chunk
    const buckets = new Map();
    const bucket = (cx, cy) => {
      const k = cy * 1000 + cx;
      let v = buckets.get(k);
      if (!v) buckets.set(k, v = { areas: [], yards: [], segs: [], builds: [] });
      return v;
    };
    const spread = (x0, y0, x1, y1, fn) => {
      for (let cy = Math.floor(y0 / CH); cy <= Math.floor(y1 / CH); cy++) for (let cx = Math.floor(x0 / CH); cx <= Math.floor(x1 / CH); cx++) fn(bucket(cx, cy));
    };
    const extent = p => {
      let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
      for (let k = 0; k < p.length; k += 2) { a = Math.min(a, p[k]); c = Math.max(c, p[k]); b = Math.min(b, p[k + 1]); d = Math.max(d, p[k + 1]); }
      return [a, b, c, d];
    };
    M.areas.forEach(a => spread(...extent(a[1]), v => v.areas.push(a)));
    M.yards.forEach(p => spread(...extent(p), v => v.yards.push(p)));
    const addLine = (p, w, type) => {
      for (let k = 0; k + 3 < p.length; k += 2) {
        const s = [p[k], p[k + 1], p[k + 2], p[k + 3], w / 2, type];
        const m = w / 2 + 2;
        spread(Math.min(s[0], s[2]) - m, Math.min(s[1], s[3]) - m, Math.max(s[0], s[2]) + m, Math.max(s[1], s[3]) + m, v => v.segs.push(s));
      }
    };
    M.streams.forEach(s => addLine(s.p, s.w, T.water));
    M.roads.forEach(r => addLine(r.p, r.w, r.c === 'rail' ? T.rail : /footway|path|steps|track|cycleway/.test(r.c) ? T.dirt : T.road));
    bs.forEach(b => spread(b.x0, b.y0, b.x1, b.y1, v => v.builds.push(b)));

    const chunks = new Map(), plans = new Map();
    const WORLD = G.world = { W, H, CH, seed, owner, bs, mods: new Map(), buckets };

    const own = (x, y) => x >= 0 && y >= 0 && x < W && y < H ? owner[y * W + x] : 0;

    function segDist(px, py, s) {
      const dx = s[2] - s[0], dy = s[3] - s[1], l = dx * dx + dy * dy;
      const t = l ? Math.max(0, Math.min(1, ((px - s[0]) * dx + (py - s[1]) * dy) / l)) : 0;
      return Math.hypot(px - s[0] - t * dx, py - s[1] - t * dy);
    }
    function roadDist(x, y) {
      let best = 99;
      const cx = Math.floor(x / CH), cy = Math.floor(y / CH);
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const v = buckets.get((cy + j) * 1000 + cx + i);
        if (v) for (const s of v.segs) if (s[5] === T.road) best = Math.min(best, segDist(x, y, s));
      }
      return best;
    }

    // ------------------------------------------------------------ interiors
    const SHOPS = /grocery|convenience|pharmacy|liquor|fire|police|library|school|church|vet|medical|pizza|auto|hardware|community|post|farm|bank|retail|office/;

    function plan(id) { // id = building index
      let p = plans.get(id);
      if (p) return p;
      const b = bs[id], d = b.d;
      const bw = b.x1 - b.x0, bh = b.y1 - b.y0;
      const rng = G.rngFor(seed, id, 7);
      const inside = (x, y) => own(x + b.x0, y + b.y0) === id + 1;
      const edge = (x, y) => {
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (!inside(x + i, y + j)) return true;
        return false;
      };
      p = { id, b, bw, bh, floors: {}, kind: d.k, shops: d.s || null, stairs: -1 };
      const floorList = [0];
      if (d.k === 'house' || d.k === 'apartment') {
        for (let f = 1; f < (d.fl || 1); f++) floorList.push(f);
        if (b.n > 45 && (d.yr && d.yr < 1975 || rng() < .65)) floorList.push(-1);
      }
      const floorTiles = [];
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) if (inside(x, y) && !edge(x, y)) floorTiles.push(y * bw + x);
      if (floorList.length > 1 && floorTiles.length > 8) {
        p.stairs = floorTiles[Math.floor(floorTiles.length * (.4 + rng() * .2))];
      }

      // bays: one per business, split along the long side
      const nb = p.shops && d.k !== 'house' && b.n > 60 ? Math.min(p.shops.length, Math.max(1, Math.floor(Math.max(bw, bh) / 6))) : 1;
      const alongX = bw >= bh;
      p.bayOf = (x, y) => Math.min(nb - 1, Math.floor((alongX ? x / bw : y / bh) * nb));
      p.themes = [];
      for (let i = 0; i < nb; i++) p.themes.push(p.shops ? p.shops[i][0] : d.k);
      p.names = p.themes.map((t, i) => p.shops ? p.shops[i][1] : null);

      for (const f of floorList) p.floors[f] = buildFloor(p, f, nb, alongX, inside, edge, G.rngFor(seed, id, f + 11));
      plans.set(id, p);
      return p;
    }

    function buildFloor(p, f, nb, alongX, inside, edge, rng) {
      const { b, bw, bh } = p, d = b.d;
      const cells = new Uint8Array(bw * bh), inB = new Uint8Array(bw * bh);
      const furn = new Map(), rooms = [];
      const at = (x, y) => y * bw + x;
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
        if (!inside(x, y)) continue;
        inB[at(x, y)] = 1;
        if (edge(x, y)) cells[at(x, y)] = O.wall;
      }
      const free = (x, y) => x >= 0 && y >= 0 && x < bw && y < bh && inB[at(x, y)] && cells[at(x, y)] === O.none;

      // walls between businesses
      if (nb > 1) {
        for (let k = 1; k < nb; k++) {
          const c = Math.ceil((alongX ? bw : bh) * k / nb);
          for (let v = 0; v < (alongX ? bh : bw); v++) {
            const x = alongX ? c : v, y = alongX ? v : c;
            if (inside(x, y)) cells[at(x, y)] = O.wall;
          }
        }
      }

      // rooms by binary splitting
      const open = /grocery|convenience|pharmacy|liquor|library|church|hardware|retail|barn|shed|garage|post/;
      const theme = p.themes[0];
      const roomSize = t => f === -1 ? 999 : d.k === 'house' || d.k === 'apartment' ? 26 + rng() * 18 : open.test(t) ? 1500 : /fire|auto|farm/.test(t) ? 200 : 50;
      let maxRoom = roomSize(theme);
      const split = (x0, y0, x1, y1, depth) => {
        const w = x1 - x0, h = y1 - y0;
        if (depth > 7 || w * h <= maxRoom || (w < 7 && h < 7)) { rooms.push({ x0, y0, x1, y1 }); return; }
        const vertical = w > h ? true : h > w ? false : rng() < .5;
        const c = (vertical ? x0 : y0) + Math.floor((vertical ? w : h) * (.38 + rng() * .24));
        const gaps = [];
        for (let v = vertical ? y0 : x0; v < (vertical ? y1 : x1); v++) {
          const x = vertical ? c : v, y = vertical ? v : c;
          if (!free(x, y)) continue;
          cells[at(x, y)] = O.wall;
          gaps.push([x, y]);
        }
        const good = gaps.filter(([x, y]) => vertical ? free(x - 1, y) && free(x + 1, y) : free(x, y - 1) && free(x, y + 1));
        if (good.length) { const [x, y] = good[Math.floor(rng() * good.length)]; cells[at(x, y)] = O.open; }
        if (vertical) { split(x0, y0, c, y1, depth + 1); split(c + 1, y0, x1, y1, depth + 1); }
        else { split(x0, y0, x1, c, depth + 1); split(x0, c + 1, x1, y1, depth + 1); }
      };
      if (nb === 1) split(1, 1, bw - 1, bh - 1, 0);
      else for (let k = 0; k < nb; k++) {
        const a = k ? Math.ceil((alongX ? bw : bh) * k / nb) + 1 : 1;
        const z = k + 1 < nb ? Math.ceil((alongX ? bw : bh) * (k + 1) / nb) : (alongX ? bw : bh) - 1;
        maxRoom = roomSize(p.themes[k]);
        if (alongX) split(a, 1, z, bh - 1, 3); else split(1, a, bw - 1, z, 3);
      }

      if (p.stairs >= 0) cells[p.stairs] = O.stairs;

      // outside doors and windows (ground floor gets doors)
      const entries = [];
      const perimeter = [];
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
        if (!inB[at(x, y)] || cells[at(x, y)] !== O.wall) continue;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (!own(b.x0 + x + dx, b.y0 + y + dy) && free(x - dx, y - dy)) { perimeter.push({ x, y, dx, dy, r: roadDist(b.x0 + x + dx * 2, b.y0 + y + dy * 2) }); break; }
        }
      }
      if (f === 0) {
        for (let k = 0; k < nb; k++) {
          const mine = perimeter.filter(q => p.bayOf(q.x, q.y) === k).sort((a, c) => a.r - c.r);
          if (!mine.length) continue;
          const front = mine[Math.floor(rng() * Math.min(3, mine.length))];
          cells[at(front.x, front.y)] = O.door; entries.push(front);
          if (d.k !== 'shed' && mine.length > 8) {
            const back = mine[mine.length - 1 - Math.floor(rng() * 3)];
            cells[at(back.x, back.y)] = O.door; entries.push(back);
          }
        }
      }
      if (f >= 0 && d.k !== 'shed') {
        for (const q of perimeter) {
          if (cells[at(q.x, q.y)] === O.wall && G.hash(b.x0 + q.x, b.y0 + q.y, seed + f) < (/grocery|retail|pizza|pharmacy/.test(theme) ? .5 : .24)) cells[at(q.x, q.y)] = O.window;
        }
      }

      // carve doors until every floor tile is reachable
      const start = p.stairs >= 0 && f !== 0 ? p.stairs : entries.length ? at(entries[0].x - entries[0].dx, entries[0].y - entries[0].dy) : cells.findIndex((c, i) => inB[i] && c === O.none);
      const flood = () => {
        const seen = new Uint8Array(bw * bh);
        if (start < 0) return seen;
        const q = [start]; seen[start] = 1;
        while (q.length) {
          const i = q.pop(), x = i % bw, y = (i / bw) | 0;
          for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
            if (nx < 0 || ny < 0 || nx >= bw || ny >= bh) continue;
            const j = at(nx, ny);
            if (seen[j] || !inB[j]) continue;
            const c = cells[j];
            if (c === O.none || c === O.open || c === O.stairs) { seen[j] = 1; q.push(j); }
          }
        }
        return seen;
      };
      // knock through the fewest inner walls to reach any sealed pocket; fill in what cannot be reached
      for (let pass = 0; pass < 80 && start >= 0; pass++) {
        const seen = flood();
        const from = new Int32Array(bw * bh).fill(-2);
        const q = [];
        seen.forEach((v, i) => { if (v) { from[i] = -1; q.push(i); } });
        let found = -1;
        for (let k = 0; k < q.length && found < 0; k++) {
          const i = q[k], x = i % bw, y = (i / bw) | 0;
          for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
            const j = at(nx, ny);
            if (nx < 0 || ny < 0 || nx >= bw || ny >= bh || from[j] !== -2 || !inB[j] || (cells[j] === O.wall && edge(nx, ny))) continue;
            from[j] = i; q.push(j);
            if (cells[j] === O.none) { found = j; break; }
          }
        }
        if (found < 0) break;
        for (let i = found; from[i] >= 0; i = from[i]) if (cells[i] === O.wall) cells[i] = O.open;
      }
      const reached = flood();
      for (let i = 0; i < cells.length; i++) if (inB[i] && !reached[i] && (cells[i] === O.none || cells[i] === O.open)) cells[i] = O.wall;

      furnish(p, f, cells, inB, furn, rooms, flood, rng);
      return { cells, inB, furn, rooms, entries };
    }

    function furnish(p, f, cells, inB, furn, rooms, flood, rng) {
      const { bw, bh } = p;
      const at = (x, y) => y * bw + x;
      let reach = flood().reduce((a, v) => a + v, 0);
      const put = (x, y, type, alongWall) => {
        if (x < 1 || y < 1 || x >= bw - 1 || y >= bh - 1) return false;
        const i = at(x, y);
        if (!inB[i] || cells[i] !== O.none) return false;
        const around = [i - 1, i + 1, i - bw, i + bw];
        if (around.some(j => cells[j] === O.door || cells[j] === O.open || cells[j] === O.stairs)) return false;
        if (alongWall && !around.some(j => cells[j] === O.wall || cells[j] === O.window)) return false;
        cells[i] = O.furn;
        const now = flood().reduce((a, v) => a + v, 0);
        if (now < reach - 1) { cells[i] = O.none; return false; }
        reach = now;
        furn.set(i, type);
        return true;
      };
      const along = (r, list) => {
        const spots = [];
        for (let y = r.y0; y < r.y1; y++) for (let x = r.x0; x < r.x1; x++) spots.push([x, y, rng()]);
        spots.sort((a, b) => a[2] - b[2]);
        let k = 0;
        for (const [x, y] of spots) { if (k >= list.length) break; if (put(x, y, list[k], true)) k++; }
      };
      const rows = (r, type, gap) => { // shop aisles, pews, stacks
        const vertical = (r.x1 - r.x0) > (r.y1 - r.y0);
        for (let y = r.y0 + 2; y < r.y1 - 2; y++) for (let x = r.x0 + 2; x < r.x1 - 2; x++) {
          if ((vertical ? (x - r.x0) : (y - r.y0)) % gap === 2) put(x, y, type, false);
        }
      };
      const sorted = rooms.filter(r => r.x1 > r.x0 && r.y1 > r.y0).sort((a, b) => (b.x1 - b.x0) * (b.y1 - b.y0) - (a.x1 - a.x0) * (a.y1 - a.y0));
      const home = p.kind === 'house' || p.kind === 'apartment';
      const multi = Object.keys(p.floors).length > 0 || (p.b.d.fl || 1) > 1;

      if (home) {
        if (f === -1) {
          sorted.forEach((r, i) => along(r, i ? ['crate', 'shelf'] : ['waterheater', 'washer', 'toolbench', 'shelf', 'shelf', 'crate', 'freezer', 'pantry']));
          return;
        }
        const bedrooms = Math.max(2, Math.min(5, Math.round((p.b.d.rm || 6) / 2) - 1));
        const kinds = f > 0 ? ['bed', 'bed', 'bath', 'bed', 'study'] : multi ? ['living', 'kitchen', 'bath', 'dining', 'study'] : ['living', 'kitchen', 'bed', 'bath'].concat(Array(bedrooms - 1).fill('bed'));
        const sets = {
          living: ['fireplace', 'sofa', 'sofa', 'tv', 'bookshelf'],
          kitchen: ['fridge', 'sink', 'stove', 'cupboard', 'cupboard', 'pantry', 'table'],
          bath: ['toilet', 'sink', 'medcab'],
          bed: ['bed', 'bed', 'dresser', 'wardrobe', 'nightstand'],
          dining: ['table', 'table', 'cupboard', 'bookshelf'],
          study: ['desk', 'bookshelf', 'wardrobe'],
        };
        if (sorted.length < 3 && sorted.length) { // cottages: everything shares the space
          along(sorted[0], f > 0 ? sets.bed.concat('medcab') : ['fridge', 'sink', 'stove', 'cupboard', 'toilet', 'medcab', 'bed', 'dresser', 'sofa', 'fireplace']);
          if (sorted[1]) along(sorted[1], sets.bed);
          return;
        }
        // the bathroom goes in the smallest room
        sorted.forEach((r, i) => {
          const k = i === sorted.length - 1 ? 'bath' : kinds.filter(x => x !== 'bath')[i] || (i % 2 ? 'bed' : 'study');
          r.name = k;
          along(r, sets[k]);
        });
        return;
      }

      if (p.kind === 'shed') { sorted.forEach(r => along(r, ['shelf', 'shelf', rng() < .5 ? 'toolbench' : 'crate'])); return; }
      if (p.kind === 'garage' && !p.shops) { sorted.forEach(r => along(r, ['toolbench', 'shelf', 'shelf', 'crate'])); return; }
      if (p.kind === 'barn' && !p.shops) { sorted.forEach(r => along(r, ['haybale', 'haybale', 'haybale', 'shelf', 'shelf', 'toolbench', 'crate'])); return; }

      sorted.forEach((r, i) => {
        const theme = p.themes[p.bayOf((r.x0 + r.x1) >> 1, (r.y0 + r.y1) >> 1)];
        const first = sorted.findIndex(q => p.themes[p.bayOf((q.x0 + q.x1) >> 1, (q.y0 + q.y1) >> 1)] === theme) === i;
        switch (theme) {
          case 'grocery': along(r, ['cooler', 'cooler', 'cooler', 'cooler', 'cooler', 'crate', 'crate', 'register']); rows(r, 'shelf', 3); break;
          case 'convenience': along(r, ['cooler', 'cooler', 'cooler', 'crate', 'register']); rows(r, 'shelf', 3); break;
          case 'liquor': along(r, ['shelf', 'shelf', 'shelf', 'register', 'shelf']); rows(r, 'shelf', 3); break;
          case 'pharmacy': along(r, ['medcab', 'medcab', 'medcab', 'register', 'shelf']); rows(r, 'shelf', 3); break;
          case 'hardware': along(r, ['crate', 'crate', 'crate', 'shelf', 'register']); rows(r, 'shelf', 3); break;
          case 'retail': along(r, ['rack', 'rack', 'shelf', 'register']); rows(r, 'rack', 4); break;
          case 'library': along(r, ['bookshelf', 'bookshelf', 'bookshelf', 'desk', 'desk']); rows(r, 'bookshelf', 3); break;
          case 'church': along(r, first ? ['altar', 'pantry', 'pantry', 'bookshelf'] : ['desk', 'pantry']); if (first) rows(r, 'pew', 2); break;
          case 'community': along(r, first ? ['pantry', 'pantry', 'pantry', 'table', 'table', 'fridge', 'medcab'] : ['desk', 'desk', 'filecab']); break;
          case 'fire': along(r, first ? ['locker', 'locker', 'locker', 'locker', 'shelf', 'shelf', 'shelf', 'medcab'] : ['fridge', 'table', 'bed', 'locker', 'stove']);
            if (first) for (let k = 0; k < 2; k++) put(r.x0 + 3 + k * 4, (r.y0 + r.y1) >> 1, 'firetruck', false); break;
          case 'police': along(r, i === sorted.length - 1 ? ['gunlocker', 'gunlocker', 'locker'] : ['desk', 'desk', 'locker', 'filecab', 'cupboard']); break;
          case 'school': along(r, i === 0 ? ['pantry', 'pantry', 'fridge', 'table', 'table', 'table', 'table'] : i === 1 ? ['medcab', 'medcab', 'bed', 'desk'] : ['desk', 'desk', 'desk', 'desk', 'locker', 'locker', 'bookshelf']); break;
          case 'medical': along(r, i % 3 === 0 ? ['desk', 'filecab', 'sofa'] : ['medcab', 'bed', 'sink']); break;
          case 'vet': along(r, i % 2 ? ['medcab', 'medcab', 'sink', 'table'] : ['shelf', 'shelf', 'desk']); break;
          case 'pizza': along(r, first ? ['table', 'table', 'table', 'table', 'table', 'register'] : ['cooler', 'cooler', 'pantry', 'stove', 'sink']);
            if (first && sorted.length === 1) along(r, ['cooler', 'pantry', 'stove', 'sink']); break;
          case 'auto': along(r, ['toolchest', 'toolchest', 'shelf', 'shelf', 'desk']); break;
          case 'post': along(r, ['crate', 'crate', 'crate', 'crate', 'crate', 'crate', 'desk']); break;
          case 'farm': along(r, ['haybale', 'haybale', 'shelf', 'shelf', 'shelf', 'toolbench', 'crate']); break;
          case 'bank': along(r, ['desk', 'desk', 'filecab', 'sofa']); break;
          default: along(r, ['desk', 'desk', 'filecab', first ? 'fridge' : 'bookshelf', 'sofa']);
        }
      });
    }

    // ------------------------------------------------------------ chunks
    function chunk(cx, cy) {
      const key = cy * 1000 + cx;
      let c = chunks.get(key);
      if (c) return c;
      const t = new Uint8Array(CH * CH), o = new Uint8Array(CH * CH);
      const x0 = cx * CH, y0 = cy * CH, x1 = x0 + CH, y1 = y0 + CH;
      const v = buckets.get(key) || { areas: [], yards: [], segs: [], builds: [] };
      const set = (x, y, val) => { t[(y - y0) * CH + x - x0] = val; };
      for (const p of v.yards) fillPoly(p, x0, y0, x1, y1, (x, y) => set(x, y, T.lawn));
      for (const [kind, p] of v.areas) fillPoly(p, x0, y0, x1, y1, (x, y) => set(x, y, kind === 'pool' ? T.water : T[kind]));
      const order = { [T.water]: 0, [T.dirt]: 1, [T.road]: 2, [T.rail]: 3 };
      for (const s of v.segs.slice().sort((a, b) => order[a[5]] - order[b[5]])) {
        const [ax, ay, bx, by, r, type] = s;
        const walk = type === T.road && r >= 4 ? r + 1.6 : r;
        for (let y = Math.max(y0, Math.floor(Math.min(ay, by) - walk)); y < Math.min(y1, Math.max(ay, by) + walk); y++) {
          for (let x = Math.max(x0, Math.floor(Math.min(ax, bx) - walk)); x < Math.min(x1, Math.max(ax, bx) + walk); x++) {
            const dd = segDist(x + .5, y + .5, s), i = (y - y0) * CH + x - x0;
            if (dd <= r) t[i] = type;
            else if (dd <= walk && t[i] !== T.road && t[i] !== T.water) t[i] = T.walk;
          }
        }
      }
      // trees, cars
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const i = (y - y0) * CH + x - x0;
        if (own(x, y)) continue;
        const k = t[i];
        const dens = k === T.forest ? .2 : k === T.grass ? .035 : k === T.lawn ? .012 : k === T.marsh ? .03 : k === T.meadow ? .006 : 0;
        if (dens && hash(x, y, seed) < dens && !own(x + 1, y) && !own(x - 1, y) && !own(x, y + 1) && !own(x, y - 1) && !own(x + 1, y + 1) && !own(x - 1, y - 1)) o[i] = O.tree;
        if (k === T.lot && x % 4 === 0 && y % 3 === 0 && hash(x, y, seed + 5) < .3) o[i] = O.car;
      }
      for (const b of v.builds) {
        if (b.n < 6) continue;
        const pl = plan(b.i), fl = pl.floors[0], d = b.d;
        for (let y = Math.max(y0, b.y0); y < Math.min(y1, b.y1); y++) for (let x = Math.max(x0, b.x0); x < Math.min(x1, b.x1); x++) {
          if (own(x, y) !== b.i + 1) continue;
          const i = (y - y0) * CH + x - x0;
          o[i] = fl.cells[(y - b.y0) * pl.bw + x - b.x0];
          t[i] = d.k === 'shed' || d.k === 'barn' || d.k === 'garage' || d.k === 'auto' || d.k === 'fire' ? T.concrete : d.k === 'house' || d.k === 'apartment' || d.k === 'church' || d.k === 'library' ? T.wood : T.tile;
        }
        // keep doorsteps clear
        for (const e of fl.entries) for (let k = 1; k <= 2; k++) {
          const x = b.x0 + e.x + e.dx * k, y = b.y0 + e.y + e.dy * k;
          if (x >= x0 && x < x1 && y >= y0 && y < y1 && !own(x, y)) o[(y - y0) * CH + x - x0] = O.none;
        }
        // a car in some driveways
        if (d.k === 'house' && hash(b.i, 1, seed) < .55 && fl.entries.length) {
          const e = fl.entries[0], side = hash(b.i, 2, seed) < .5 ? 3 : -3;
          const x = b.x0 + e.x + e.dx * 4 + (e.dy ? side : 0), y = b.y0 + e.y + e.dy * 4 + (e.dx ? side : 0);
          if (x >= x0 && x < x1 && y >= y0 && y < y1 && !own(x, y) && t[(y - y0) * CH + x - x0] !== T.road) o[(y - y0) * CH + x - x0] = O.car;
        }
      }
      c = { t, o };
      chunks.set(key, c);
      return c;
    }

    WORLD.plan = plan;
    WORLD.own = own;
    WORLD.roadDist = roadDist;
    WORLD.terrain = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? T.water : chunk(x >> 5, y >> 5).t[(y & 31) * CH + (x & 31)];
    // object at a tile, as seen on a given floor of building bid (0 = outdoors)
    WORLD.obj = function (x, y, f, bid) {
      if (x < 0 || y < 0 || x >= W || y >= H) return O.wall;
      const m = WORLD.mods.get((f || 0) + ',' + x + ',' + y);
      if (m !== undefined) return m;
      if (f && bid) {
        if (own(x, y) !== bid) return O.wall;
        const p = plan(bid - 1), fl = p.floors[f];
        return fl.cells[(y - p.b.y0) * p.bw + x - p.b.x0];
      }
      return chunk(x >> 5, y >> 5).o[(y & 31) * CH + (x & 31)];
    };
    WORLD.set = (x, y, f, code) => WORLD.mods.set((f || 0) + ',' + x + ',' + y, code);
    WORLD.furnitureAt = function (x, y, f) {
      const id = own(x, y);
      if (!id || bs[id - 1].n < 6) return null;
      const p = plan(id - 1), fl = p.floors[f || 0];
      return fl ? fl.furn.get((y - p.b.y0) * p.bw + x - p.b.x0) || null : null;
    };
    WORLD.themeAt = function (x, y) {
      const id = own(x, y);
      if (!id) return null;
      const p = plan(id - 1), bay = p.bayOf(x - p.b.x0, y - p.b.y0);
      return { theme: p.themes[bay], name: p.names[bay], data: p.b.d, plan: p };
    };
    const SOLID = new Set([O.wall, O.window, O.door, O.furn, O.tree, O.car, O.boarded, O.collector, O.broken, O.barred, O.storage]);
    WORLD.solid = function (x, y, f, bid) {
      if (!f && !own(x, y) && WORLD.terrain(x, y) === T.water) return true;
      return SOLID.has(WORLD.obj(x, y, f, bid));
    };
    WORLD.opaque = function (x, y, f, bid) {
      const c = WORLD.obj(x, y, f, bid);
      return c === O.wall || c === O.door || c === O.boarded || c === O.barred;
    };
    WORLD.los = function (x0, y0, x1, y1, f, bid) {
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2.5);
      for (let k = 1; k < n; k++) {
        const x = Math.floor(x0 + (x1 - x0) * k / n), y = Math.floor(y0 + (y1 - y0) * k / n);
        if ((x !== Math.floor(x1) || y !== Math.floor(y1)) && WORLD.opaque(x, y, f, bid)) return false;
      }
      return true;
    };
    // A* over nearby tiles; closed doors are passable at a cost
    WORLD.path = function (sx, sy, tx, ty, limit) {
      sx |= 0; sy |= 0; tx |= 0; ty |= 0;
      const key = (x, y) => y * W + x;
      const open = [{ x: sx, y: sy, g: 0, h: Math.abs(tx - sx) + Math.abs(ty - sy) }];
      const came = new Map([[key(sx, sy), -1]]), cost = new Map([[key(sx, sy), 0]]);
      let n = 0, best = open[0];
      while (open.length && n++ < (limit || 900)) {
        let bi = 0;
        for (let i = 1; i < open.length; i++) if (open[i].g + open[i].h < open[bi].g + open[bi].h) bi = i;
        const c = open[bi]; open[bi] = open[open.length - 1]; open.pop();
        if (c.h < best.h) best = c;
        if (c.h <= 1) { best = c; break; }
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const x = c.x + dx, y = c.y + dy, k = key(x, y);
          const o = WORLD.obj(x, y, 0, 0);
          const door = o === O.door || o === O.barred;
          if (!door && WORLD.solid(x, y, 0, 0)) continue;
          const g = c.g + (door ? 4 : 1);
          if (cost.has(k) && cost.get(k) <= g) continue;
          cost.set(k, g); came.set(k, key(c.x, c.y));
          open.push({ x, y, g, h: Math.abs(tx - x) + Math.abs(ty - y) });
        }
      }
      const path = [];
      for (let k = key(best.x, best.y); came.get(k) !== -1 && came.has(k); k = came.get(k)) path.push([k % W, (k / W) | 0]);
      return path.reverse();
    };
    return WORLD;
  };
})();
