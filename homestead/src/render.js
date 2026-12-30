'use strict';
// Isometric drawing.
(function () {
  const H = window.H, TW = 64, TH = 32;
  let cv, c, W, Hh, dpr = 1;
  const view = H.view = { camX: 0, camY: 0, hover: null, flakes: [] };

  H.initRender = function (canvas) {
    cv = canvas; c = cv.getContext('2d');
    const size = () => { dpr = Math.min(2, window.devicePixelRatio || 1); W = cv.clientWidth; Hh = cv.clientHeight; cv.width = W * dpr; cv.height = Hh * dpr; };
    window.addEventListener('resize', size); size();
    for (let i = 0; i < 260; i++) view.flakes.push({ x: Math.random(), y: Math.random(), s: .5 + Math.random() });
  };
  const sx = (x, y) => (x - y) * TW / 2 - view.camX + W / 2;
  const sy = (x, y) => (x + y) * TH / 2 - view.camY + Hh / 2;
  H.toWorld = function (px, py) {
    const a = (px - W / 2 + view.camX) / (TW / 2), b = (py - Hh / 2 + view.camY) / (TH / 2);
    return [(a + b) / 2, (b - a) / 2];
  };

  const mix = (a, b, t) => {
    const n = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16));
    const A = n(a), B = n(b);
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
  };
  const GROUND = [ // spring, summer, fall, winter
    ['#7d9c52', '#6f9447', '#a39150', '#9a9276'], ['#5f7a41', '#4d6a35', '#86703c', '#776c56'], ['#4b7d9c', '#457b98', '#47708c', '#55788c'],
    ['#6c8457', '#61804a', '#8c7f4c', '#85806a'], ['#8f9088', '#8c8d85', '#8a8880', '#87878a'], ['#b7a77c', '#bcab7f', '#ad9d75', '#a59a80'],
    ['#8fae58', '#8aa84a', '#bb9f55', '#a89c78'],
  ];

  function diamond(px, py, fill) {
    c.fillStyle = fill; c.beginPath();
    c.moveTo(px, py - .5); c.lineTo(px + TW / 2 + 1, py + TH / 2); c.lineTo(px, py + TH + .5); c.lineTo(px - TW / 2 - 1, py + TH / 2); c.fill();
  }
  function poly(pts, fill) { c.fillStyle = fill; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fill(); }
  function ell(x, y, rx, ry, fill) { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); }
  function line(x1, y1, x2, y2, col, w) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }

  // a box standing on the ground: centre (px,py), half-size in tiles, height in px
  function box(px, py, hx, hy, h, top, left, right) {
    const P = (u, v, z) => [px + (u - v) * TW / 2, py + (u + v) * TH / 2 - z];
    poly([P(-hx, hy, 0), P(hx, hy, 0), P(hx, hy, h), P(-hx, hy, h)], left);
    poly([P(hx, hy, 0), P(hx, -hy, 0), P(hx, -hy, h), P(hx, hy, h)], right);
    poly([P(-hx, -hy, h), P(hx, -hy, h), P(hx, hy, h), P(-hx, hy, h)], top);
    return P;
  }

  function tree(px, py, sp, x, y, t, fade) {
    const d = H.TREES[sp], v = H.hash(x, y, 9), s = .85 + v * .35, m = H.month(), snow = H.S.snow;
    ell(px, py + 2, 18 * s, 8 * s, 'rgba(0,0,0,.22)');
    c.globalAlpha = fade ? .3 : 1;
    line(px, py, px, py - 24 * s, sp === 'birch' ? '#e4e0d4' : '#5a4332', sp === 'apple' ? 6 : 5 * s);
    if (sp === 'birch') for (let i = 1; i < 4; i++) line(px - 2, py - i * 7 * s, px + 1, py - i * 7 * s, '#4a4640', 1);
    const sway = Math.sin(t / 900 + v * 9) * (H.S.weather === 'blizzard' ? 4 : 1);
    if (d.ever) {
      for (let i = 0; i < 4; i++) {
        const top = py - (34 + i * 13) * s, w = (21 - i * 4) * s;
        poly([[px - w, top + 14 * s], [px + sway * i / 3, top - 8 * s], [px + w, top + 14 * s]], i % 2 ? d.leaf : mix(d.leaf, '#000000', .14));
        if (snow > .2) poly([[px - w * .5, top + 3 * s], [px + sway * i / 3, top - 8 * s], [px + w * .5, top + 3 * s]], '#e8eef2');
      }
    } else {
      const bare = m <= 2 || m === 11 || (m === 3 && H.S.day % H.DAYS_PER_MONTH < 4) || (m === 10);
      if (bare) {
        for (const [dx, dy] of [[-14, -40], [13, -42], [-7, -52], [6, -54], [0, -58]]) {
          line(px, py - 22 * s, px + dx * s + sway, py + dy * s, sp === 'birch' ? '#8d867c' : '#5d4a3c', 2);
        }
      } else {
        let col = d.leaf;
        if (m === 8) col = v < .4 ? d.fall : mix(d.leaf, d.fall, v * .5);
        if (m === 9) col = d.fall;
        if (m === 3) col = mix('#a8c768', d.leaf, .3);
        ell(px - 9 * s + sway, py - 34 * s, 14 * s, 12 * s, mix(col, '#000000', .18));
        ell(px + 9 * s + sway, py - 36 * s, 14 * s, 12 * s, mix(col, '#000000', .08));
        ell(px + sway, py - 47 * s, 16 * s, 14 * s, col);
        ell(px - 4 * s + sway, py - 51 * s, 7 * s, 5 * s, mix(col, '#ffffff', .14));
        if (sp === 'apple' && (m === 8 || m === 9)) for (let i = 0; i < 6; i++) ell(px - 14 + H.hash(x, i, 2) * 28, py - 28 - H.hash(y, i, 3) * 26, 2, 2, '#c8352c');
      }
    }
    c.globalAlpha = 1;
    if (t && H.S && H.thing(x, y) && H.thing(x, y).tapped) box(px + 7, py - 6, .06, .06, 8, '#c9ced2', '#8d9499', '#a7adb2');
  }

  function thing(o, px, py, x, y, t, fade) {
    const m = H.month(), snow = H.S.snow;
    if (o.t === 'tree') tree(px, py, o.sp, x, y, t, fade);
    else if (o.t === 'stump') { box(px, py, .11, .11, 7, '#c9a36c', '#5a4332', '#6d523c'); }
    else if (o.t === 'bush') {
      const col = m >= 8 && m <= 9 ? '#8b6b34' : m <= 2 || m >= 10 ? '#6e5a47' : '#4c7a3a';
      ell(px - 7, py - 6, 10, 8, col); ell(px + 7, py - 6, 10, 8, mix(col, '#000000', .1)); ell(px, py - 11, 10, 8, mix(col, '#ffffff', .08));
      const dots = m >= 5 && m <= 7 ? '#5b4fb5' : m >= 8 || m === 0 ? '#c0392b' : null;
      if (dots) for (let i = 0; i < 5; i++) ell(px - 12 + H.hash(x, i, 4) * 24, py - 3 - H.hash(y, i, 5) * 13, 1.8, 1.8, dots);
      if (snow > .2) ell(px, py - 17, 9, 3, '#e8eef2');
    } else if (o.t === 'rock') { ell(px - 5, py - 4, 13, 8, '#77786f'); ell(px + 9, py - 1, 8, 5, '#8b8c84'); ell(px - 7, py - 8, 7, 4, snow > .2 ? '#e8eef2' : '#9a9b92'); }
    else if (o.t === 'cattail') for (let i = 0; i < 5; i++) {
      const dx = -14 + i * 7, h = 16 + H.hash(x + i, y, 6) * 10;
      line(px + dx, py + (i % 2) * 5, px + dx + 2, py - h, m >= 9 || m <= 3 ? '#a58f55' : '#64833e', 1.5);
      line(px + dx + 2, py - h, px + dx + 2.5, py - h + 7, '#5d3c25', 3.5);
    } else if (o.t === 'site') {
      if (o.site === 'camp') { box(px, py, .9, .7, 14, '#6e5136', '#59412c', '#4a3524'); line(px - 20, py - 16, px + 26, py - 30, '#7a5a3c', 5); }
      else if (o.site === 'farm') { box(px, py, 1.3, 1, 8, '#4a4740', '#77736a', '#66625a'); box(px - 30, py - 4, .2, .2, 34, '#8a4a38', '#7a3f30', '#63332a'); }
      else if (o.site === 'logging') { box(px, py, 1.1, .8, 22, '#7b4a2a', '#8a6a48', '#6d5238'); for (let i = 0; i < 4; i++) line(px + 34, py + 14 - i * 6, px + 62, py - i * 6, '#8d6b45', 6); }
      else { ell(px, py + 6, 26, 13, '#7d7f78'); ell(px, py + 5, 18, 9, '#5fa8c4'); ell(px - 5, py + 3, 5, 2, '#cfeaf2'); }
      c.font = '12px system-ui'; c.textAlign = 'center'; c.fillStyle = 'rgba(0,0,0,.6)';
      const w = c.measureText(o.name).width + 12; c.fillRect(px - w / 2, py - 66, w, 17); c.fillStyle = '#f2ead8'; c.fillText(o.name, px, py - 53);
    }
  }

  function flame(px, py, t, big) {
    const f = Math.sin(t / 90) * 2 + Math.sin(t / 53) * 1.5;
    poly([[px - 6 * big, py], [px, py - (16 + f) * big], [px + 6 * big, py]], '#e8701f');
    poly([[px - 3 * big, py], [px + 1, py - (9 - f) * big], [px + 3 * big, py]], '#ffd34d');
  }

  function building(b, px, py, t) {
    const d = H.BUILDS[b.id], p = b.done ? 1 : b.work / d.hours, lit = H.woodTotal() > 0;
    if (!b.done) {
      for (const [u, v] of [[-.4, -.4], [.4, -.4], [.4, .4], [-.4, .4]]) line(px + (u - v) * 32, py + (u + v) * 16, px + (u - v) * 32, py + (u + v) * 16 - 10 - 24 * p, '#b58c5a', 3);
      for (let i = 0; i < Math.ceil(p * 4); i++) line(px - 24, py + 2 - i * 5, px, py + 14 - i * 5, '#8d6b45', 4);
      c.fillStyle = '#000a'; c.fillRect(px - 18, py - 46, 36, 6); c.fillStyle = '#e2b14c'; c.fillRect(px - 17, py - 45, 34 * p, 4);
      return;
    }
    if (b.id === 'fire') {
      for (let i = 0; i < 8; i++) ell(px + Math.cos(i * .8) * 14, py + Math.sin(i * .8) * 7, 4, 3, '#7c7d75');
      line(px - 9, py + 2, px + 9, py - 3, '#4a3524', 4); line(px - 8, py - 3, px + 8, py + 3, '#5a4332', 4);
      if (lit) flame(px, py, t, 1.1);
    } else if (b.id === 'leanto') {
      line(px - 28, py - 2, px - 28, py - 34, '#6d523c', 4); line(px + 2, py - 17, px + 2, py - 49, '#6d523c', 4);
      poly([[px - 31, py - 36], [px + 2, py - 52], [px + 32, py - 4], [px - 1, py + 12]], H.S.snow > .2 ? '#cfd9cf' : '#3f6040');
      for (let i = 1; i < 5; i++) line(px - 31 + i * 8, py - 36 + i * 11, px + 2 + i * 7, py - 52 + i * 11, '#2e4a31', 2);
    } else if (b.id === 'cabin') {
      const P = box(px, py, .85, .7, 34, '#6d523c', '#93714b', '#765a3c');
      for (let z = 6; z < 34; z += 6) { line(...P(-.85, .7, z), ...P(.85, .7, z), '#6b5034', 1.5); line(...P(.85, .7, z), ...P(.85, -.7, z), '#57412b', 1.5); }
      const roof = H.S.snow > .2 ? '#e8eef2' : '#4d4038';
      poly([P(-.95, .82, 33), P(.95, .82, 33), P(.95, 0, 58), P(-.95, 0, 58)], roof);
      poly([P(.95, .82, 33), P(.95, -.82, 33), P(.95, 0, 58)], '#8a6a48');
      poly([P(-.3, .7, 0), P(.08, .7, 0), P(.08, .7, 24), P(-.3, .7, 24)], '#3a2a1c');
      const night = H.S.hour < 6 || H.S.hour > 18;
      poly([P(.85, .25, 12), P(.85, -.2, 12), P(.85, -.2, 24), P(.85, .25, 24)], night && lit ? '#ffcf6b' : '#2c3b44');
      const [cx, cy] = P(-.55, -.2, 52); box(cx, cy + 8, .1, .1, 22, '#55534d', '#77746a', '#66635a');
      if (lit) for (let i = 0; i < 4; i++) { const a = (t / 1400 + i / 4) % 1; ell(cx + a * 22 + Math.sin(t / 500 + i) * 3, cy - 14 - a * 40, 4 + a * 8, 3 + a * 6, `rgba(210,210,210,${.4 * (1 - a)})`); }
    } else if (b.id === 'woodshed') {
      const n = Math.min(12, Math.ceil(H.woodTotal() / 5));
      for (let i = 0; i < n; i++) ell(px - 18 + (i % 4) * 10, py + 4 - Math.floor(i / 4) * 8 + (i % 4) * 3, 5, 4.5, '#b98f5c');
      line(px - 27, py - 4, px - 27, py - 36, '#6d523c', 4); line(px + 25, py + 10, px + 25, py - 26, '#6d523c', 4);
      poly([[px - 33, py - 37], [px + 1, py - 50], [px + 33, py - 27], [px - 1, py - 14]], H.S.snow > .2 ? '#e8eef2' : '#5b4634');
    } else if (b.id === 'cellar') {
      ell(px, py, 30, 17, H.S.snow > .2 ? '#e3e9ec' : '#6b7c45'); ell(px, py - 6, 24, 13, H.S.snow > .2 ? '#eef3f5' : '#77894e');
      poly([[px - 8, py + 12], [px + 10, py + 4], [px + 10, py - 8], [px - 8, py]], '#4a3524');
    } else if (b.id === 'smoker' || b.id === 'dryer') {
      line(px - 20, py - 2, px - 20, py - 28, '#6d523c', 3); line(px + 20, py + 4, px + 20, py - 22, '#6d523c', 3); line(px - 22, py - 28, px + 22, py - 22, '#8d6b45', 3);
      for (let i = 0; i < 4; i++) line(px - 13 + i * 9, py - 26 + i * 1.4, px - 13 + i * 9, py - 14 + i * 1.4, b.id === 'smoker' ? '#9a4a36' : '#5b4fb5', 3.5);
      if (b.id === 'smoker' && lit) flame(px, py + 4, t, .6);
    } else if (b.id === 'fence') { box(px, py, .1, .1, 20, '#b58c5a', '#7a5a3c', '#66492f'); }
  }

  function plot(p, px, py) {
    diamond(px, py - TH / 2, H.S.snow > .4 ? '#d5dde0' : p.wet > 0 ? '#54402e' : '#6e543a');
    if (H.has('fence')) { // rails along the two back edges
      for (const dx of [-32, 32]) { line(px + dx, py, px + dx, py - 13, '#7a5a3c', 3); line(px + dx, py - 10, px, py - 26, '#a5825a', 2); }
      line(px, py - 16, px, py - 29, '#7a5a3c', 3);
    }
    for (let i = -2; i <= 2; i++) line(px - 16 + i * 5, py - 2 + i * 3, px + 8 + i * 5, py - 14 + i * 3 + 12, 'rgba(0,0,0,.25)', 1);
    if (!p.crop) return;
    const g = Math.min(1, p.age / H.CROPS[p.crop].grow), col = p.dead ? '#8a7248' : p.crop === 'corn' ? '#7fa83f' : p.crop === 'kale' ? '#2f6b4a' : '#5b9440';
    for (const [dx, dy] of [[-13, 0], [0, -7], [13, 0], [0, 7], [0, 0]]) {
      const h = 3 + g * (p.crop === 'corn' ? 26 : p.crop === 'squash' ? 6 : 12);
      line(px + dx, py + dy, px + dx, py + dy - h, col, 2); ell(px + dx, py + dy - h, 2 + g * (p.crop === 'squash' ? 7 : 4), 2 + g * 3, col);
      if (g >= 1 && !p.dead) ell(px + dx + 2, py + dy - h * .5, 2.5, 2.5, p.crop === 'squash' ? '#e08a2c' : p.crop === 'carrots' ? '#e06a2c' : '#e8d36a');
    }
    if (p.weeds > .5) for (let i = 0; i < 5; i++) line(px - 14 + i * 7, py + 3, px - 12 + i * 7, py - 4, '#8fae58', 1.5);
  }

  function person(px, py, t) {
    const S = H.S, walk = H.walking ? Math.sin(t / 90) * 4 : 0, coat = H.count('coat') ? '#8a6436' : '#2f5d7c';
    ell(px, py + 1, 10, 4, 'rgba(0,0,0,.3)');
    line(px - 3, py - 12, px - 4 - walk, py, '#3b3a36', 4); line(px + 3, py - 12, px + 4 + walk, py, '#3b3a36', 4);
    line(px, py - 26, px, py - 13, coat, 11);
    line(px - 6, py - 23, px - 9 + walk, py - 13, coat, 3.5); line(px + 6, py - 23, px + 9 - walk, py - 13, coat, 3.5);
    ell(px - 6, py - 20, 4, 6, '#6b4c2e'); // pack
    ell(px, py - 33, 5.5, 6, '#d5a67f');
    ell(px, py - 37, 6, 3.5, S.warmth < 50 || S.snow > .3 ? '#a8392f' : '#5a3d28');
  }

  function animal(a, px, py, t) {
    const hop = a.moving ? Math.abs(Math.sin(t / 100)) : 0, f = a.face || 1;
    if (a.type === 'deer') {
      ell(px, py + 1, 14, 5, 'rgba(0,0,0,.25)');
      for (const dx of [-9, -4, 5, 10]) line(px + dx, py - 14, px + dx + (a.moving ? Math.sin(t / 90 + dx) * 3 : 0), py, '#6d4c30', 2.5);
      ell(px, py - 18 - hop * 2, 14, 8, H.season() === 3 ? '#7d6a58' : '#9a6b3f');
      line(px + 10 * f, py - 20, px + 15 * f, py - 30, '#8a5f39', 5); ell(px + 17 * f, py - 32, 5.5, 3.5, '#8a5f39');
      line(px + 14 * f, py - 35, px + 11 * f, py - 43, '#d9cbb0', 1.5); line(px + 16 * f, py - 35, px + 19 * f, py - 43, '#d9cbb0', 1.5);
      ell(px - 14 * f, py - 20, 3, 4, '#efe8da');
    } else {
      const col = H.season() === 3 ? '#eef0f0' : '#8d7a64';
      ell(px, py - 5 - hop * 6, 7, 5, col); ell(px + 6 * f, py - 10 - hop * 6, 4, 3.5, col);
      line(px + 6 * f, py - 12 - hop * 6, px + 4 * f, py - 19 - hop * 6, col, 2.5);
    }
  }

  H.draw = function (t) {
    const S = H.S;
    if (!S) return;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    view.camX = (S.x - S.y) * TW / 2; view.camY = (S.x + S.y) * TH / 2 - 20;
    c.fillStyle = '#101812'; c.fillRect(0, 0, W, Hh);
    const season = H.season(), snow = S.snow, frozen = H.high() <= 34;
    const R = Math.ceil((W / TW + Hh / TH) / 2) + 4, cx = Math.floor(S.x), cy = Math.floor(S.y);

    const visible = [];
    for (let s = cx + cy - R * 2; s <= cx + cy + R * 2 + 4; s++) {
      for (let x = Math.max(0, Math.floor((s - 1) / 2) - R); x <= Math.min(H.N - 1, Math.ceil(s / 2) + R); x++) {
        const y = s - x;
        if (y < 0 || y >= H.N) continue;
        const px = sx(x, y), py = sy(x, y);
        if (px < -TW * 2 || px > W + TW * 2 || py < -TH * 2 || py > Hh + 90) continue;
        const g = H.ground(x, y), v = H.hash(x, y, 7);
        let col = mix(GROUND[g][season], v < .5 ? '#000000' : '#ffffff', Math.abs(v - .5) * .12);
        if (g === H.G.water) col = frozen ? '#c3dbe4' : mix(col, '#ffffff', Math.max(0, Math.sin(t / 700 + x * .9 + y * .6)) * .1);
        else if (snow > 0) col = mix(col, '#e9eef1', Math.min(1, snow * (g === H.G.forest ? .8 : 1.15)));
        diamond(px, py, col);
        if (snow < .3 && g !== H.G.water && g !== H.G.rock && v > .72) {
          const gx = px - 10 + H.hash(x, y, 8) * 20, gy = py + 10 + v * 12;
          line(gx, gy, gx - 2, gy - 4, mix(col, '#000000', .2), 1); line(gx + 3, gy, gx + 4, gy - 4, mix(col, '#ffffff', .15), 1);
          if (g === H.G.meadow && (S.startMonth !== undefined) && H.month() >= 4 && H.month() <= 7 && v > .92) ell(gx, gy - 5, 1.6, 1.6, v > .96 ? '#f4e36b' : '#f1f1ee');
        }
        visible.push([x, y, px, py]);
      }
    }
    for (const p of S.plots) plot(p, sx(p.x + .5, p.y + .5), sy(p.x + .5, p.y + .5));
    for (const s of S.snares) {
      const px = sx(s.x + .5, s.y + .5), py = sy(s.x + .5, s.y + .5);
      c.strokeStyle = '#d8d2c2'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(px, py - 6, 6, 7, 0, 0, 7); c.stroke(); line(px + 6, py - 6, px + 13, py + 2, '#6d523c', 3);
      if (s.catch) { ell(px, py - 2, 8, 5, '#8d7a64'); ell(px, py - 20, 3, 3, '#ffd34d'); }
    }
    const hv = view.hover;
    if (hv) { const px = sx(hv[0], hv[1]), py = sy(hv[0], hv[1]); c.strokeStyle = view.placing ? '#ffd34d' : 'rgba(255,255,255,.55)'; c.lineWidth = 2; c.beginPath(); c.moveTo(px, py); c.lineTo(px + TW / 2, py + TH / 2); c.lineTo(px, py + TH); c.lineTo(px - TW / 2, py + TH / 2); c.closePath(); c.stroke(); }

    // everything that stands up, sorted back to front
    const list = [], me = S.x + S.y;
    for (const [x, y, px, py] of visible) {
      const o = H.thing(x, y);
      if (o) {
        const fade = o.t === 'tree' && x + y + 1 > me && x + y - me < 6 && Math.abs((x - y) - (S.x - S.y)) < 2;
        list.push([x + y + 1, () => thing(o, px, py + TH / 2, x, y, t, fade)]);
      }
    }
    for (const b of S.builds) list.push([b.x + b.y + 1, () => building(b, sx(b.x + .5, b.y + .5), sy(b.x + .5, b.y + .5), t)]);
    for (const a of H.animals) list.push([a.x + a.y, () => animal(a, sx(a.x, a.y), sy(a.x, a.y), t)]);
    list.push([me, () => person(sx(S.x, S.y), sy(S.x, S.y), t)]);
    list.sort((a, b) => a[0] - b[0]).forEach(e => e[1]());

    // night, with light from fires
    const [rise, set] = H.DAYLIGHT[H.month()], h = S.hour;
    const dark = Math.max(0, Math.min(.74, h < rise ? (rise - h) * .6 : h > set ? (h - set) * .5 : 0));
    if (dark > 0 || S.weather !== 'clear') {
      if (S.weather !== 'clear') { c.fillStyle = 'rgba(90,100,115,.18)'; c.fillRect(0, 0, W, Hh); }
      if (dark > 0) {
        const lights = [[sx(S.x, S.y), sy(S.x, S.y) - 20, 90]];
        if (H.woodTotal() > 0) for (const b of S.builds) if (b.done && (b.id === 'fire' || b.id === 'cabin' || b.id === 'smoker')) lights.push([sx(b.x + .5, b.y + .5), sy(b.x + .5, b.y + .5) - 10, b.id === 'fire' ? 210 : 150]);
        const off = view.dark || (view.dark = document.createElement('canvas'));
        if (off.width !== cv.width || off.height !== cv.height) { off.width = cv.width; off.height = cv.height; }
        const d = off.getContext('2d');
        d.setTransform(dpr, 0, 0, dpr, 0, 0); d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, W, Hh);
        d.fillStyle = `rgba(8,12,34,${dark})`; d.fillRect(0, 0, W, Hh);
        d.globalCompositeOperation = 'destination-out';
        for (const [lx, ly, r] of lights) { const gr = d.createRadialGradient(lx, ly, 5, lx, ly, r); gr.addColorStop(0, 'rgba(0,0,0,.7)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = gr; d.fillRect(lx - r, ly - r, r * 2, r * 2); }
        c.drawImage(off, 0, 0, W, Hh);
      }
    }
    // weather
    if (S.weather === 'rain') for (const f of view.flakes) { const x = f.x * W, y = ((f.y + t / 900 * f.s) % 1) * Hh; line(x, y, x - 3, y + 11, 'rgba(180,200,230,.45)', 1); }
    else if (S.weather === 'snow' || S.weather === 'blizzard') {
      const bl = S.weather === 'blizzard';
      for (let i = 0; i < (bl ? 260 : 130); i++) {
        const f = view.flakes[i], x = ((f.x + (bl ? t / 2600 : Math.sin(t / 1500 + i) * .01)) % 1) * W, y = ((f.y + t / (bl ? 3000 : 9000) * f.s) % 1) * Hh;
        ell(x, y, f.s * 1.6, f.s * 1.6, 'rgba(255,255,255,.85)');
      }
      if (bl) { c.fillStyle = 'rgba(220,228,235,.25)'; c.fillRect(0, 0, W, Hh); }
    }
  };
})();
