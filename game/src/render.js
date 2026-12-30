'use strict';
// Isometric canvas renderer.
(function () {
  const G = window.G;
  const HW = 16, HH = 8; // half tile
  const WALL = 30, LOW = 7;
  let cv, ctx;

  const GROUND = ['#55703f', '#6a8a45', '#4a4a4f', '#8b7355', '#2f5d7c', '#4f6b50', '#7d6a42', '#c2b280', '#5c5c60', '#6b625a', '#8a6a48', '#b9bcb8', '#7c7c7a', '#8a9a4e', '#9a988f', '#3f5a33'];
  const SNOW = ['#d9e0e4', '#e6ecef', '#7d8086', '#c9c3b8', '#8fb4c9', '#cbd4d2', '#dcdad0', '#dfd8c2', '#b9bcc0', '#a49e98', null, null, null, '#dde2dc', '#cfd2d2', '#c4ccd0'];
  const FURN = {
    fridge: ['#e2e8f0', 26], freezer: ['#cbd5e0', 14], cooler: ['#90cdf4', 24], cupboard: ['#b7791f', 18], pantry: ['#975a16', 24],
    stove: ['#4a5568', 14], sink: ['#edf2f7', 12], toilet: ['#f7fafc', 9], medcab: ['#fed7d7', 20], dresser: ['#8b5e34', 14],
    wardrobe: ['#6b4423', 26], nightstand: ['#8b5e34', 9], bed: ['#5a7fb5', 8], sofa: ['#7b5c8e', 11], tv: ['#1a202c', 16],
    bookshelf: ['#744210', 26], table: ['#a0774a', 10], desk: ['#8d6e4f', 11], filecab: ['#a0aec0', 18], shelf: ['#9c7a4d', 22],
    register: ['#2d3748', 14], locker: ['#4a6fa5', 26], gunlocker: ['#2c3e50', 26], toolbench: ['#b0532f', 13], toolchest: ['#c53030', 16],
    washer: ['#e2e8f0', 13], waterheater: ['#cbd5e0', 26], crate: ['#b08d57', 13], pew: ['#6f4e2e', 9], altar: ['#d6bc8b', 16],
    haybale: ['#d9b44a', 14], rack: ['#b794a0', 20], fireplace: ['#9b4a3c', 20], firetruck: ['#c81e1e', 24],
  };
  G.FURN = FURN;

  G.initRender = function (canvas) {
    cv = canvas; ctx = cv.getContext('2d');
    const size = () => {
      const r = window.devicePixelRatio || 1;
      cv.width = innerWidth * r; cv.height = innerHeight * r;
      G.cam.dpr = r;
    };
    G.cam = { zoom: 1.7, x: 0, y: 0, dpr: 1 };
    addEventListener('resize', size);
    size();
  };

  const iso = (x, y) => [(x - y) * HW, (x + y) * HH];
  G.screenToWorld = function (sx, sy) {
    const z = G.cam.zoom;
    const [cx, cy] = iso(G.cam.x, G.cam.y);
    const ix = (sx - innerWidth / 2) / z + cx, iy = (sy - innerHeight / 2) / z + cy;
    return [(ix / HW + iy / HH) / 2, (iy / HH - ix / HW) / 2];
  };

  function diamond(sx, sy) {
    ctx.moveTo(sx, sy); ctx.lineTo(sx + HW, sy + HH); ctx.lineTo(sx, sy + HH * 2); ctx.lineTo(sx - HW, sy + HH); ctx.closePath();
  }
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const c = v => Math.max(0, Math.min(255, Math.round(v * f)));
    return `rgb(${c(n >> 16)},${c(n >> 8 & 255)},${c(n & 255)})`;
  }
  // a box standing on tile (sx, sy); inset shrinks its footprint, lift raises it
  function box(sx, sy, h, color, inset, lift) {
    const k = 1 - (inset || 0), w = HW * k, d = HH * k;
    const cy = sy + HH - (lift || 0);
    ctx.fillStyle = shade(color, .62);
    ctx.beginPath(); ctx.moveTo(sx - w, cy); ctx.lineTo(sx, cy + d); ctx.lineTo(sx, cy + d - h); ctx.lineTo(sx - w, cy - h); ctx.fill();
    ctx.fillStyle = shade(color, .8);
    ctx.beginPath(); ctx.moveTo(sx + w, cy); ctx.lineTo(sx, cy + d); ctx.lineTo(sx, cy + d - h); ctx.lineTo(sx + w, cy - h); ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(sx, cy - d - h); ctx.lineTo(sx + w, cy - h); ctx.lineTo(sx, cy + d - h); ctx.lineTo(sx - w, cy - h); ctx.fill();
  }
  // panel on one of the two visible faces of a wall block
  function pane(sx, sy, h, side, color, lo, hi) {
    const cy = sy + HH, s = side ? 1 : -1;
    const ax = sx + s * HW * .85, ay = cy + HH * .15, bx = sx + s * HW * .15, by = cy + HH * .85;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(ax, ay - h * lo); ctx.lineTo(bx, by - h * lo); ctx.lineTo(bx, by - h * hi); ctx.lineTo(ax, ay - h * hi); ctx.fill();
  }

  function person(sx, sy, shirt, face, swing, sneaking, weapon, marker, label, hit) {
    const h = sneaking ? .75 : 1;
    ctx.fillStyle = 'rgba(0,0,0,.3)';
    ctx.beginPath(); ctx.ellipse(sx, sy, 7, 3.5, 0, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#2d3748'; ctx.fillRect(sx - 4, sy - 10 * h, 3, 10 * h); ctx.fillRect(sx + 1, sy - 10 * h, 3, 10 * h);
    ctx.fillStyle = hit ? '#fff' : shirt; ctx.fillRect(sx - 5, sy - 21 * h, 10, 12 * h);
    ctx.fillStyle = '#e0ac84'; ctx.beginPath(); ctx.arc(sx, sy - 25 * h, 4.5, 0, 6.3); ctx.fill();
    const fx = (Math.cos(face) - Math.sin(face)) * .707, fy = (Math.cos(face) + Math.sin(face)) * .354;
    ctx.strokeStyle = weapon ? '#cbd5e0' : '#e0ac84';
    ctx.lineWidth = weapon ? 2 : 2.5;
    const len = (weapon ? 12 : 6) + (swing ? 8 : 0);
    ctx.beginPath(); ctx.moveTo(sx, sy - 15 * h); ctx.lineTo(sx + fx * len * 1.4, sy - 15 * h + fy * len * 1.4); ctx.stroke();
    if (marker) { ctx.fillStyle = marker; ctx.beginPath(); ctx.moveTo(sx - 3, sy - 39); ctx.lineTo(sx + 3, sy - 39); ctx.lineTo(sx, sy - 34); ctx.fill(); }
    if (label) { ctx.font = '7px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText(label, sx, sy - 41); }
  }

  G.render = function () {
    const S = G.S, w = G.world, P = S.player, O = G.O, T = G.T;
    const z = G.cam.zoom, dpr = G.cam.dpr;
    G.cam.x = P.x; G.cam.y = P.y;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#14181c';
    ctx.fillRect(0, 0, cv.width, cv.height);
    const [camx, camy] = iso(P.x, P.y);
    ctx.setTransform(z * dpr, 0, 0, z * dpr, cv.width / 2 - camx * z * dpr, cv.height / 2 - camy * z * dpr);

    const viewW = innerWidth / z / 2 + HW * 2, viewH = innerHeight / z / 2;
    const u0 = Math.floor((camx - viewW) / HW), u1 = Math.ceil((camx + viewW) / HW); // x - y
    const v0 = Math.floor((camy - viewH) / HH) - 2, v1 = Math.ceil((camy + viewH) / HH) + 10; // x + y
    const inBid = w.own(P.x | 0, P.y | 0);
    const floor = P.floor;
    const winter = S.season === 3, snowy = winter && S.snow > .3;

    // ground, batched by colour
    const batches = new Map();
    const cells = [];
    for (let v = v0; v <= v1; v++) {
      for (let u = u0 + ((u0 + v) & 1); u <= u1; u += 2) {
        const x = (u + v) / 2, y = (v - u) / 2;
        if (x < 0 || y < 0 || x >= w.W || y >= w.H) continue;
        const own = w.own(x, y);
        const here = floor && own === inBid;
        let t = floor ? (here ? (floor < 0 ? T.concrete : T.wood) : w.terrain(x, y)) : w.terrain(x, y);
        let color = snowy && !own && SNOW[t] ? SNOW[t] : GROUND[t];
        if (!own && !snowy && S.season === 2 && (t === T.lawn || t === T.grass || t === T.meadow)) color = t === T.lawn ? '#7f8a46' : '#6e7040';
        const jitter = (x * 7 + y * 13) % 5 === 0 ? 1 : 0;
        const key = color + jitter;
        let b = batches.get(key);
        if (!b) batches.set(key, b = { color: jitter ? shade(color, .95) : color, pts: [] });
        const sx = (x - y) * HW, sy = (x + y) * HH;
        b.pts.push(sx, sy);
        cells.push(x, y, sx, sy, own);
      }
    }
    for (const b of batches.values()) {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      for (let i = 0; i < b.pts.length; i += 2) diamond(b.pts[i], b.pts[i + 1]);
      ctx.fill();
    }

    // actors by depth
    const actors = [];
    const visible = e => {
      const d = Math.hypot(e.x - P.x, e.y - P.y);
      if (d > 45) return false;
      if (floor) return false;
      return d < 2 || w.los(P.x, P.y, e.x, e.y, 0, 0);
    };
    for (const n of S.npcs) if (visible(n)) actors.push({ d: n.x + n.y, n });
    for (const a of S.animals) if (visible(a)) actors.push({ d: a.x + a.y, a });
    actors.push({ d: P.x + P.y, me: true });
    actors.sort((a, b) => a.d - b.d);
    let ai = 0;

    const [psx, psy] = iso(P.x, P.y);
    const drawActor = q => {
      if (q.me) {
        person(psx, psy, '#2b6cb0', P.face, P.swing > 0, P.sneaking, !!P.weapon, '#ffffff', null, P.hitT > 0);
      } else if (q.n) {
        const n = q.n, [sx, sy] = iso(n.x, n.y);
        person(sx, sy, n.shirt, n.face, n.swing > 0, false, !!n.weapon, G.MOOD_COLOR[G.mood(n)], n.met ? n.name : null, n.hit > 0);
        n.hit = Math.max(0, (n.hit || 0) - .016);
      } else {
        const a = q.a, [sx, sy] = iso(a.x, a.y);
        ctx.fillStyle = '#8a7a62';
        ctx.fillRect(sx - 8, sy - 9, 15, 6); ctx.fillRect(sx + 5, sy - 13, 6, 6);
        ctx.fillRect(sx - 7, sy - 4, 2, 4); ctx.fillRect(sx + 4, sy - 4, 2, 4);
        ctx.fillStyle = '#fc8181'; ctx.fillRect(sx + 8, sy - 11, 2, 2);
      }
    };

    // objects, back to front (cells are already ordered by x + y)
    for (let i = 0; i < cells.length; i += 5) {
      const x = cells[i], y = cells[i + 1], sx = cells[i + 2], sy = cells[i + 3], own = cells[i + 4];
      while (ai < actors.length && actors[ai].d < x + y + .35) drawActor(actors[ai++]);
      const inside = own && own === inBid;
      let o = w.obj(x, y, inside ? floor : 0, inside ? own : 0);
      if (own && !inside) { drawShell(x, y, sx, sy, own, o); continue; }
      if (floor && !inside) continue;
      switch (o) {
        case O.wall: case O.window: case O.door: case O.boarded: case O.barred: case O.broken: {
          // cutaway: only the walls behind the room stand at full height
          const back = own && (w.own(x - 1, y) !== own || w.own(x, y - 1) !== own) && w.own(x + 1, y + 1) === own;
          const h = back ? WALL : LOW;
          box(sx, sy, h, own ? wallColor(own) : '#777777', 0);
          if (o === O.window || o === O.broken || o === O.boarded) {
            const c = o === O.window ? '#9fd8f5' : o === O.broken ? '#2d3748' : '#8b6b3d';
            pane(sx, sy, h, 0, c, .3, .85); pane(sx, sy, h, 1, c, .3, .85);
          }
          if (o === O.door || o === O.barred) { box(sx, sy, h + 2, o === O.barred ? '#8b6b3d' : '#7b4a23', .25); }
          break;
        }
        case O.open: box(sx, sy, 2, '#7b4a23', .3); break;
        case O.furn: {
          const type = w.furnitureAt(x, y, inside ? floor : 0);
          const [c, h] = FURN[type] || ['#999999', 12];
          box(sx, sy, h, c, type === 'bed' || type === 'firetruck' ? .02 : .2);
          if (type === 'bed') box(sx - 6, sy - 3, 3, '#f7fafc', .6, 8);
          if (type === 'shelf' || type === 'bookshelf' || type === 'pantry' || type === 'rack') {
            pane(sx, sy, h, 0, '#d69e2e', .55, .72); pane(sx, sy, h, 1, '#63a0c8', .22, .4);
          }
          if (type === 'fireplace') pane(sx, sy, h, 1, '#1a202c', .05, .6);
          break;
        }
        case O.tree: {
          const k = G.hash(x, y, 3);
          const pine = k < .45;
          const near = Math.abs(sx - psx) < 22 && sy > psy && sy - psy < 50;
          ctx.globalAlpha = near ? .35 : 1;
          ctx.fillStyle = '#5a4030'; ctx.fillRect(sx - 2, sy - 12, 4, 20);
          const leaf = pine ? (snowy ? '#5d7a6a' : '#2f5233') : winter ? null : S.season === 2 ? ['#b7791f', '#c05621', '#9b2c2c', '#8a8f3a'][Math.floor(k * 97) % 4] : '#3f7a3a';
          if (pine) {
            ctx.fillStyle = leaf; ctx.beginPath(); ctx.moveTo(sx, sy - 46 - k * 14); ctx.lineTo(sx + 13, sy - 6); ctx.lineTo(sx - 13, sy - 6); ctx.fill();
          } else if (leaf) {
            ctx.fillStyle = leaf; ctx.beginPath(); ctx.arc(sx, sy - 22 - k * 8, 12 + k * 5, 0, 6.3); ctx.fill();
          } else {
            ctx.strokeStyle = '#5a4030'; ctx.lineWidth = 1.5; ctx.beginPath();
            ctx.moveTo(sx, sy - 10); ctx.lineTo(sx - 10, sy - 28); ctx.moveTo(sx, sy - 10); ctx.lineTo(sx + 9, sy - 30); ctx.moveTo(sx, sy - 10); ctx.lineTo(sx, sy - 36); ctx.stroke();
          }
          ctx.globalAlpha = 1;
          break;
        }
        case O.car: {
          const c = ['#c53030', '#2b6cb0', '#e2e8f0', '#2d3748', '#2f855a', '#a0aec0'][Math.floor(G.hash(x, y, 9) * 6)];
          box(sx, sy, 8, c, -.35); box(sx, sy, 7, shade6(c), .1, 8);
          break;
        }
        case O.stairs: {
          for (let s = 0; s < 3; s++) box(sx, sy, 3 + s * 4, '#c9a26b', s * .22);
          break;
        }
        case O.collector: box(sx, sy, 14, '#4a5568', .25); box(sx, sy, 2, '#3182ce', .05, 14); break;
        case O.storage: box(sx, sy, 14, '#b08d57', .15); break;
        case O.campfire: {
          box(sx, sy, 3, '#4a4a4a', .4);
          const flick = Math.sin(performance.now() / 90 + x) * 3;
          ctx.fillStyle = '#ed8936'; ctx.beginPath(); ctx.moveTo(sx - 5, sy + 6); ctx.lineTo(sx, sy - 10 - flick); ctx.lineTo(sx + 5, sy + 6); ctx.fill();
          ctx.fillStyle = '#faf089'; ctx.beginPath(); ctx.moveTo(sx - 2, sy + 6); ctx.lineTo(sx, sy - 1 - flick / 2); ctx.lineTo(sx + 2, sy + 6); ctx.fill();
          break;
        }
      }
    }
    while (ai < actors.length) drawActor(actors[ai++]);

    function shade6(c) { return c === '#e2e8f0' ? '#cbd5e0' : c; }
    function wallColor(own) {
      const k = w.bs[own - 1].d.k;
      if (k === 'house' || k === 'apartment') return ['#d8cfc0', '#b8c4c9', '#c9b79c', '#a3a9b5', '#d9d3c7', '#9c6b5c'][own % 6];
      return { shed: '#8a6f4d', barn: '#9b3d2e', garage: '#b9b2a6', church: '#efeae0', school: '#a8604a', fire: '#a0473a', library: '#a8604a' }[k] || '#b7aa98';
    }
    // a building you are not in: walls and roof
    function drawShell(x, y, sx, sy, own, o) {
      const b = w.bs[own - 1], d = b.d;
      const stories = d.k === 'shed' || d.k === 'garage' ? .8 : d.fl || (d.k === 'church' || d.k === 'barn' || d.k === 'school' ? 1.6 : 1.1);
      const H = WALL * stories;
      const near = Math.abs(sx - psx) < 70 && sy + HH > psy - 6 && sy - H < psy && x + y > P.x + P.y - 1;
      ctx.globalAlpha = near ? .22 : 1;
      const south = w.own(x, y + 1) !== own, east = w.own(x + 1, y) !== own;
      if (south || east) {
        box(sx, sy, H, wallColor(own), 0);
        if (o === O.window || o === O.broken || o === O.boarded) {
          const c = o === O.window ? '#6c8ea8' : o === O.broken ? '#1a202c' : '#8b6b3d';
          for (let f = 0; f < Math.floor(stories + .2); f++) {
            if (south) pane(sx, sy - f * WALL, WALL, 0, c, .3, .75);
            if (east) pane(sx, sy - f * WALL, WALL, 1, c, .3, .75);
          }
        }
        if (o === O.door || o === O.barred || o === O.open) {
          const c = o === O.open ? '#1a202c' : o === O.barred ? '#8b6b3d' : '#5b3716';
          if (south) pane(sx, sy, WALL, 0, c, 0, .8);
          if (east) pane(sx, sy, WALL, 1, c, 0, .8);
        }
      }
      const roof = snowy ? '#e8edf0' : d.k === 'house' || d.k === 'apartment' ? ['#5b4a46', '#4a5560', '#6b3f35', '#3f4a45', '#57504a'][own % 5] : d.k === 'barn' ? '#4a4a4a' : d.k === 'shed' ? '#5f4b36' : '#6a6e73';
      // a gentle pitch: tiles further from the footprint edge sit a little higher
      const bw = b.x1 - b.x0, bh = b.y1 - b.y0;
      const rise = bw > bh ? Math.min(y - b.y0, b.y1 - 1 - y) : Math.min(x - b.x0, b.x1 - 1 - x);
      const lift = H + Math.max(0, Math.min(5, rise)) * 3;
      ctx.fillStyle = rise % 2 ? shade(roof, .93) : roof;
      ctx.beginPath(); diamond(sx, sy - lift); ctx.fill();
      if (lift > H && (south || east || w.own(x + 1, y + 1) !== own)) {
        ctx.fillStyle = shade(roof, .7);
        ctx.fillRect(sx - HW, sy + HH - lift, HW * 2, 3);
      }
      ctx.globalAlpha = 1;
    }

    // signs on businesses in view
    ctx.textAlign = 'center';
    ctx.font = 'bold 8px sans-serif';
    for (const b of w.bs) {
      if (!b.d.s || Math.abs(b.cx - P.x) > 45 || Math.abs(b.cy - P.y) > 45 || inBid === b.i + 1) continue;
      const [sx, sy] = iso(b.cx, b.cy);
      b.d.s.slice(0, 4).forEach((s, k) => {
        const tw = ctx.measureText(s[1]).width + 8;
        ctx.fillStyle = 'rgba(20,24,28,.75)'; ctx.fillRect(sx - tw / 2, sy - 62 - k * 11, tw, 10);
        ctx.fillStyle = '#f6e7b4'; ctx.fillText(s[1], sx, sy - 54 - k * 11);
      });
    }
    // dropped items
    for (const d of S.drops) {
      if (Math.abs(d.x - P.x) > 30 || Math.abs(d.y - P.y) > 30 || floor) continue;
      const [sx, sy] = iso(d.x + .5, d.y + .5);
      box(sx, sy - HH, 6, '#8d6e4f', .55);
    }

    // darkness, weather
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const W = innerWidth, H = innerHeight;
    const dark = G.darkness() + (floor < 0 ? .5 : 0);
    if (dark > .02) {
      const lit = S.lightOn ? 9 : 3.2;
      const fire = S.fires.some(f => Math.hypot(f.x - P.x, f.y - P.y) < 6) || S.generatorOn && inBid && S.baseId === inBid - 1;
      const r = (fire ? 11 : lit) * HW * z * 1.5;
      const g = ctx.createRadialGradient(W / 2, H / 2 - 10, r * .25, W / 2, H / 2 - 10, r);
      const a = Math.min(.93, dark);
      g.addColorStop(0, `rgba(6,9,22,${a * .25})`);
      g.addColorStop(1, `rgba(6,9,22,${a})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    if (S.weather !== 'clear' && !inBid) {
      const t = performance.now() / 1000;
      const snow = S.weather === 'snow';
      ctx.strokeStyle = 'rgba(180,200,230,.45)'; ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < 220; i++) {
        const x = (G.hash(i, 1, 0) * W + t * (snow ? 18 : 90)) % W;
        const y = (G.hash(i, 2, 0) * H + t * (snow ? 60 : 700)) % H;
        if (snow) ctx.fillRect(x, y, 2, 2); else { ctx.moveTo(x, y); ctx.lineTo(x - 2, y - 12); }
      }
      ctx.stroke();
    }
    if (P.health < 35) {
      ctx.fillStyle = `rgba(120,0,0,${(35 - P.health) / 100})`;
      ctx.fillRect(0, 0, W, H);
    }
  };
})();
