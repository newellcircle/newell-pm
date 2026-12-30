'use strict';
// Isometric drawing, including watching the work being done.
(function () {
  const H = window.H, TW = 64, TH = 32, WALL = 36;
  let cv, c, W, Hh, dpr = 1;
  const view = H.view = { camX: 0, camY: 0, hover: null, flakes: [], chips: [], falls: [] };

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
  H.onFell = (x, y, sp) => view.falls.push({ x, y, sp, t: 0 });

  const mix = (a, b, t) => {
    const n = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16));
    const A = n(a), B = n(b);
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
  };
  const GROUND = [ // spring, summer, fall, winter
    ['#7d9c52', '#6f9447', '#a39150', '#9a9276'], ['#5f7a41', '#4d6a35', '#86703c', '#776c56'], ['#4b7d9c', '#457b98', '#47708c', '#55788c'],
    ['#6c8457', '#61804a', '#8c7f4c', '#85806a'], ['#8f9088', '#8c8d85', '#8a8880', '#87878a'], ['#b7a77c', '#bcab7f', '#ad9d75', '#a59a80'],
    ['#8fae58', '#8aa84a', '#bb9f55', '#a89c78'], ['#5b5a58', '#5e5c59', '#58554f', '#5a5a5c'],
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
    if (o.t === 'tree') {
      const hit = H.work && H.work.x === x && H.work.y === y && (H.work.anim === 'chop' || H.work.anim === 'saw');
      tree(px + (hit ? Math.sin(t / 40) * 1.6 : 0), py, o.sp, x, y, t, fade);
      if (hit) { // the notch deepens as you work
        const d = 2 + H.work.progress * 6;
        poly([[px - 3, py - 9], [px - 3 + d, py - 6], [px - 3, py - 3]], '#e0b878');
      }
    }
    else if (o.t === 'logpile') for (let i = 0; i < o.n; i++) {
      const row = i < 3 ? 0 : i < 5 ? 1 : 2, j = i < 3 ? i : i < 5 ? i - 3 : 0, ox = -16 + j * 11 + row * 6, oy = 6 - row * 6 + j * 3;
      line(px + ox, py + oy, px + ox + 12, py + oy - 12, '#6d523c', 7); ell(px + ox, py + oy, 3.6, 3.6, '#d5ae72');
    }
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


  // a box standing on a tile, offsets and half-sizes in tiles
  function tbox(px, py, u, v, hx, hy, h, top, left, right) { return box(px + (u - v) * TW / 2, py + (u + v) * TH / 2, hx, hy, h, top, left, right); }

  const WALLS = { log: ['#93714b', '#765a3c', '#a5825a'], frame: ['#c2a272', '#a48657', '#d4b788'], clap: ['#d8d4c6', '#b5b1a5', '#e6e2d5'], shop: ['#b9a58c', '#998871', '#cbb89e'], brick: ['#a35a45', '#864735', '#b4705b'] };
  const CLAP = ['#d8d4c6', '#a9bccb', '#cbb9a0', '#b9c4a8', '#c9a9a2'];
  const ROOFS = ['#5a4a44', '#4a4f5a', '#6a3f37', '#3f5548', '#66584a'];

  function wall(cell, x, y, px, py, low) {
    let [lit, shade, top] = WALLS[cell.mat || 'log'];
    if (cell.mat === 'clap') { const k = H.land.buildings[cell.b].roof; lit = CLAP[k]; shade = mix(lit, '#000000', .16); top = mix(lit, '#ffffff', .2); }
    const h = low ? 8 : WALL, cy = py + TH / 2;
    const P = box(px, cy, .5, .5, h, top, lit, shade);
    if (cell.mat === 'log' || cell.mat === 'clap') for (let z = 6; z < h; z += 6) { line(...P(-.5, .5, z), ...P(.5, .5, z), mix(lit, '#000000', .22), 1); line(...P(.5, .5, z), ...P(.5, -.5, z), mix(shade, '#000000', .22), 1); }
    if (cell.mat === 'brick') for (let z = 5; z < h; z += 5) line(...P(-.5, .5, z), ...P(.5, .5, z), '#c99a8a', .7);
    if (!low && cell.w === 'window') {
      const night = H.isDark() && H.S.charge > 0 && cell.b === undefined, glass = night ? '#ffcf6b' : '#31495a';
      for (const [a, b] of [[[-.25, .5], [.25, .5]], [[.5, .25], [.5, -.25]]]) {
        poly([P(a[0], a[1], 12), P(b[0], b[1], 12), P(b[0], b[1], 27), P(a[0], a[1], 27)], glass);
        line(...P(a[0], a[1], 19), ...P(b[0], b[1], 19), '#e6ddc8', 1.5);
      }
    }
    if (cell.w === 'door') for (const [a, b] of [[[-.3, .5], [.2, .5]], [[.5, .2], [.5, -.3]]]) {
      poly([P(a[0], a[1], 0), P(b[0], b[1], 0), P(b[0], b[1], Math.min(h, 28)), P(a[0], a[1], Math.min(h, 28))], cell.locked ? '#5a3826' : '#2e2117');
      if (cell.locked && h > 20) ell(...P((a[0] + b[0] * 3) / 4, (a[1] + b[1] * 3) / 4, 14), 2, 2, '#d9c27a');
    }
  }
  function roof(cell, x, y, px, py) {
    let col = '#5c4a38', z = WALL;
    if (cell && cell.b !== undefined) {
      const b = H.land.buildings[cell.b];
      col = b.kind === 'home' ? ROOFS[b.roof] : b.kind === 'library' ? '#46564e' : '#55504b';
      const edge = Math.min(y - b.y, b.y + b.h - 1 - y);
      z += edge * 7;
      col = y - b.y < b.h / 2 ? mix(col, '#ffffff', .07 + edge * .02) : mix(col, '#000000', .06);
    }
    if (H.S.snow > .25) col = mix(col, '#e9eef1', .82);
    if (cell && cell.b !== undefined) { // close the gaps between the steps of a pitched roof
      const l = [px - TW / 2, py + TH / 2 - z], m = [px, py + TH - z], r = [px + TW / 2, py + TH / 2 - z];
      poly([l, m, [m[0], m[1] + 8], [l[0], l[1] + 8]], mix(col, '#000000', .16));
      poly([m, r, [r[0], r[1] + 8], [m[0], m[1] + 8]], mix(col, '#000000', .28));
    }
    diamond(px, py - z, col);
    line(px - TW / 2, py + TH / 2 - z, px, py + TH - z, mix(col, '#000000', .25), 1.2);
  }

  function furniture(o, px, py, t) {
    const cy = py + TH / 2, wood = H.woodTotal() > 0, snow = H.S.snow > .2;
    switch (o.t) {
      case 'shelf': tbox(px, cy, 0, 0, .4, .22, 24, '#8d6b45', '#6d523c', '#7a5c42');
        if (!o.done) for (let i = 0; i < 5; i++) tbox(px, cy - 25, -.3 + i * .15, 0, .05, .08, 5 + (i % 3) * 2, '#cfd3d6', ['#b4493c', '#3f6e93', '#c59a3a', '#4e8250', '#8c6aa0'][i], '#777'); break;
      case 'cupboard': tbox(px, cy, 0, 0, .36, .28, 22, '#b79a74', '#96795a', '#a8896a'); line(px - 4, cy - 14, px - 4, cy - 8, '#3a2a1c', 2); break;
      case 'books': tbox(px, cy, 0, 0, .46, .2, 30, '#8a5f3c', '#5f3f28', '#70492f');
        for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) {
          const u = -.4 + i * .1, bx = px + (u - .2) * TW / 2, by = cy + (u + .2) * TH / 2 - 7 - row * 9;
          line(bx, by, bx, by - 6, ['#c8453a', '#3f79a8', '#d8b044', '#57995c', '#e6ddc8', '#8d65a8'][(i * 7 + row * 3) % 6], 2.6);
        }
        if (o.topic && !H.S.books[o.topic]) ell(px, cy - 40 + Math.sin(t / 400) * 2, 3.5, 3.5, '#ffd34d'); break;
      case 'bed': case 'oldbed': { const P = tbox(px, cy, 0, 0, .46, .3, 9, o.t === 'bed' ? '#6d8a55' : '#d9d2c2', '#6d523c', '#7a5c42');
        poly([P(-.42, -.26, 11), P(-.18, -.26, 11), P(-.18, .26, 11), P(-.42, .26, 11)], '#efe9da'); break; }
      case 'hearth': { const P = tbox(px, cy, 0, 0, .42, .3, 26, '#8a8880', '#6b6a63', '#7a7971'); tbox(px, cy - 26, 0, -.1, .15, .12, 18, '#8a8880', '#6b6a63', '#7a7971');
        poly([P(-.22, .3, 2), P(.22, .3, 2), P(.22, .3, 17), P(-.22, .3, 17)], '#1f1a17'); if (wood) flame(...P(0, .32, 3), t, .8); break; }
      case 'stove': tbox(px, cy, 0, 0, .28, .24, 17, '#4a4b4e', '#2a2b2e', '#38393c'); line(px + 3, cy - 20, px + 3, cy - 46, '#2a2b2e', 6);
        if (wood) ell(px - 8, cy - 3, 3.5, 3, '#ff8c2b'); break;
      case 'sink': tbox(px, cy, 0, 0, .4, .25, 17, '#e8ebec', '#8d6b45', '#9d7a52'); ell(px, cy - 18, 11, 5, '#9aa6ad'); line(px, cy - 18, px, cy - 27, '#cfd6da', 2.5); line(px, cy - 27, px + 6, cy - 24, '#cfd6da', 2.5); break;
      case 'pump': tbox(px, cy, 0, 0, .25, .25, 5, '#8a8880', '#6b6a63', '#7a7971'); line(px, cy - 5, px, cy - 28, '#7a2f28', 6); line(px, cy - 25, px + 12, cy - 22, '#7a2f28', 3); line(px, cy - 28, px - 13, cy - 33 + (H.work && H.work.anim === 'pick' ? Math.sin(t / 120) * 7 : 0), '#2a2b2e', 3); break;
      case 'barrel': tbox(px, cy, 0, 0, .24, .24, 24, H.S.tank > 0 ? '#5fa8c4' : '#3a2a1c', '#7a5c42', '#8d6b45'); line(px - 15, cy - 10, px, cy - 3, '#2a2b2e', 2); line(px, cy - 3, px + 15, cy - 10, '#2a2b2e', 2); break;
      case 'panel': { line(px - 14, cy + 2, px - 14, cy - 12, '#777', 3); line(px + 14, cy + 6, px + 14, cy - 8, '#777', 3);
        const P = [[px - 26, cy - 14], [px + 2, cy - 36], [px + 28, cy - 16], [px, cy + 4]]; poly(P, snow ? '#dfe6ea' : '#22375e');
        for (let i = 1; i < 4; i++) line(px - 26 + i * 7, cy - 14 - i * 5.5, px + i * 7, cy + 4 - i * 5.5, '#8fa6c8', .8); break; }
      case 'battery': for (let i = 0; i < 3; i++) tbox(px, cy, -.22 + i * .22, 0, .09, .2, 13, '#c9ced2', '#2f3338', '#3c4147'); ell(px + 12, cy - 16, 2.5, 2.5, H.S.charge > 4 ? '#7ee06a' : '#d9493f'); break;
      case 'lamp': { const on = H.S.charge > 0 && H.isDark(); line(px, cy, px, cy - 30, '#5a5c60', 3); ell(px, cy - 33, 6, 6, on ? '#ffe9a0' : '#c9ced2'); break; }
      case 'fire': for (let i = 0; i < 8; i++) ell(px + Math.cos(i * .8) * 14, cy + Math.sin(i * .8) * 7, 4, 3, '#7c7d75');
        line(px - 9, cy + 2, px + 9, cy - 3, '#4a3524', 4); line(px - 8, cy - 3, px + 8, cy + 3, '#5a4332', 4); if (wood) flame(px, cy, t, 1.1); break;
      case 'woodshed': { const n = Math.min(15, Math.ceil(H.woodTotal() / 8));
        for (let i = 0; i < n; i++) ell(px - 18 + (i % 5) * 8, cy + 4 - Math.floor(i / 5) * 8 + (i % 5) * 2.5, 4.5, 4.2, H.woodDry() > H.woodTotal() / 2 ? '#c99c66' : '#8f7a4e');
        line(px - 27, cy - 4, px - 27, cy - 36, '#6d523c', 4); line(px + 25, cy + 10, px + 25, cy - 26, '#6d523c', 4);
        poly([[px - 33, cy - 37], [px + 1, cy - 50], [px + 33, cy - 27], [px - 1, cy - 14]], snow ? '#e8eef2' : '#5b4634'); break; }
      case 'cellar': ell(px, cy, 30, 17, snow ? '#e3e9ec' : '#6b7c45'); ell(px, cy - 6, 24, 13, snow ? '#eef3f5' : '#77894e'); poly([[px - 8, cy + 12], [px + 10, cy + 4], [px + 10, cy - 8], [px - 8, cy]], '#4a3524'); break;
      case 'smoker': case 'dryer': line(px - 20, cy - 2, px - 20, cy - 28, '#6d523c', 3); line(px + 20, cy + 4, px + 20, cy - 22, '#6d523c', 3); line(px - 22, cy - 28, px + 22, cy - 22, '#8d6b45', 3);
        for (let i = 0; i < 4; i++) line(px - 13 + i * 9, cy - 26 + i * 1.4, px - 13 + i * 9, cy - 14 + i * 1.4, o.t === 'smoker' ? '#9a4a36' : '#5b4fb5', 3.5);
        if (o.t === 'smoker' && wood) flame(px, cy + 4, t, .6); break;
      case 'fence': line(px, cy, px, cy - 18, '#7a5a3c', 5); line(px - 16, cy - 8, px + 16, cy - 8, '#a5825a', 2); line(px - 16, cy - 14, px + 16, cy - 14, '#a5825a', 2); break;
      case 'deadfall': line(px - 4, cy + 4, px + 2, cy - 8, '#6d523c', 3); poly([[px - 14, cy - 8], [px + 4, cy - 17], [px + 16, cy - 7], [px - 2, cy + 1]], '#85867d'); if (o.catch) ell(px, cy - 22, 3, 3, '#ffd34d'); break;
    }
  }

  function plot(p, px, py) {
    diamond(px, py - TH / 2, H.S.snow > .4 ? '#d5dde0' : p.wet > 0 ? '#54402e' : '#6e543a');
    for (let i = -2; i <= 2; i++) line(px - 16 + i * 5, py - 2 + i * 3, px + 8 + i * 5, py + i * 3 - 2, 'rgba(0,0,0,.22)', 1);
    if (!p.crop) return;
    const g = Math.min(1, p.age / H.CROPS[p.crop].grow), col = p.dead ? '#8a7248' : p.crop === 'corn' ? '#7fa83f' : p.crop === 'kale' ? '#2f6b4a' : '#5b9440';
    for (const [dx, dy] of [[-13, 0], [0, -7], [13, 0], [0, 7], [0, 0]]) {
      const h = 3 + g * (p.crop === 'corn' ? 26 : p.crop === 'squash' ? 6 : 12);
      line(px + dx, py + dy, px + dx, py + dy - h, col, 2); ell(px + dx, py + dy - h, 2 + g * (p.crop === 'squash' ? 7 : 4), 2 + g * 3, col);
      if (g >= 1 && !p.dead) ell(px + dx + 2, py + dy - h * .5, 2.5, 2.5, p.crop === 'squash' ? '#e08a2c' : p.crop === 'carrots' ? '#e06a2c' : '#e8d36a');
    }
    if (p.weeds > .5) for (let i = 0; i < 5; i++) line(px - 14 + i * 7, py + 3, px - 12 + i * 7, py - 4, '#8fae58', 1.5);
  }

  const CARS = ['#9c3b32', '#2f5d86', '#d8d5cc', '#3f6b4a', '#c08a2e', '#4a4c52'];
  function car(v, i, px, py, t) {
    const along = v.dir % 2 === 0, col = CARS[v.hue % CARS.length], hx = along ? .85 : .45, hy = along ? .45 : .85;
    ell(px, py + 4, 42, 18, 'rgba(0,0,0,.3)');
    for (const s of [-1, 1]) for (const q of [-1, 1]) { const u = along ? s * .58 : q * .42, w = along ? q * .42 : s * .58; ell(px + (u - w) * 32, py + (u + w) * 16 - 4, 7, 8, '#17181a'); }
    box(px, py - 5, hx, hy, 14, mix(col, '#ffffff', .15), col, mix(col, '#000000', .2));
    const back = [1, 1, -1, -1][v.dir] * -.12;
    box(px + (along ? back : 0) * 32 - (along ? 0 : back) * 32, py - 19 + back * 16, along ? .45 : .4, along ? .4 : .45, 13, mix(col, '#ffffff', .25), '#4b6b7d', '#3d5a6b');
    if (H.S.driving === i && H.isDark()) { const [dx, dy] = [[1, 0], [0, 1], [-1, 0], [0, -1]][v.dir]; for (const s of [-.25, .25]) { const u = dx * .9 + dy * s, w = dy * .9 + dx * s; ell(px + (u - w) * 32, py + (u + w) * 16 - 12, 3.5, 3.5, '#fff3b0'); } }
    if (H.S.driving === i) for (let k = 0; k < 2; k++) { const a = (t / 700 + k / 2) % 1, [dx, dy] = [[1, 0], [0, 1], [-1, 0], [0, -1]][v.dir]; ell(px - (dx - dy) * 32 - a * 8, py - (dx + dy) * 16 - 6 - a * 10, 3 + a * 5, 3 + a * 4, `rgba(200,200,200,${.35 * (1 - a)})`); }
  }

  // you, doing whatever you are doing
  function person(px, py, t) {
    const S = H.S, w = H.work, coat = H.count('coat') ? '#8a6436' : '#2f5d7c', walk = H.walking ? Math.sin(t / 90) * 4 : 0;
    let f = 1;
    if (w) f = (w.x - w.y) - (S.x - S.y - 0) >= -.2 ? 1 : -1;
    const anim = w ? w.anim : null;
    if (anim === 'sleep') { ell(px, py, 18, 7, 'rgba(0,0,0,.3)'); line(px - 14, py - 4, px + 8, py - 4, coat, 11); ell(px + 15, py - 5, 6, 5.5, '#d5a67f'); c.fillStyle = '#dfe8f5'; c.font = '13px system-ui'; const a = (t / 1400) % 1; c.fillText('z', px + 18 + a * 8, py - 14 - a * 18); return; }
    const sit = anim === 'read', bend = anim === 'dig' || anim === 'pick' || anim === 'search' || anim === 'split' ? 1 : 0;
    const beat = (t % 700) / 700, swing = beat < .65 ? -2.2 + beat * .3 : -2.0 + (beat - .65) / .35 * 3.0; // wind up, then strike
    ell(px, py + 1, 10, 4, 'rgba(0,0,0,.3)');
    if (sit) { line(px - 3, py - 8, px + 10 * f, py - 5, '#3b3a36', 4); line(px + 10 * f, py - 5, px + 11 * f, py, '#3b3a36', 4); }
    else { line(px - 3, py - 12, px - 4 - walk, py, '#3b3a36', 4); line(px + 3, py - 12, px + 4 + walk, py, '#3b3a36', 4); }
    const lean = bend ? 6 * f + Math.sin(t / 160) * 1.5 : (anim === 'chop' && beat > .65 ? 3 * f : 0), drop = sit ? 6 : bend ? 4 : 0;
    const hipY = py - 13 + drop, shX = px + lean, shY = py - 26 + drop + (bend ? 2 : 0);
    line(px, hipY, shX, shY, coat, 11);
    ell(shX - 6 * f, shY + 6, 4, 6, '#6b4c2e'); // pack
    ell(shX + lean * .3, shY - 7, 5.5, 6, '#d5a67f');
    ell(shX + lean * .3, shY - 11, 6, 3.5, S.warmth < 50 || S.snow > .3 ? '#a8392f' : '#5a3d28');
    const arm = (hx, hy) => { line(shX, shY + 3, hx, hy, coat, 3.8); ell(hx, hy, 2.4, 2.4, '#d5a67f'); };
    const tool = (hx, hy, ang, len, head) => { const ex = hx + Math.cos(ang) * len * f, ey = hy + Math.sin(ang) * len; line(hx, hy, ex, ey, '#8d6b45', 2.6); head(ex, ey); };
    if (anim === 'chop' || anim === 'split') {
      const ang = anim === 'split' ? swing + .5 : swing * .8, hx = shX + Math.cos(ang) * 9 * f, hy = shY + 4 + Math.sin(ang) * 9;
      arm(hx, hy); tool(hx, hy, ang, 14, (ex, ey) => poly([[ex - 4, ey - 4], [ex + 5 * f, ey - 2], [ex + 4 * f, ey + 5], [ex - 3, ey + 3]], '#c6ccd0'));
    } else if (anim === 'hammer') {
      const a = (t % 420) / 420, ang = a < .6 ? -1.8 : -1.8 + (a - .6) / .4 * 2.4, hx = shX + 9 * f, hy = shY + 5 + Math.sin(ang) * 5;
      arm(hx, hy); tool(hx, hy, ang, 9, (ex, ey) => line(ex - 3, ey - 2, ex + 3, ey + 2, '#c6ccd0', 4.5));
    } else if (anim === 'dig') {
      const k = Math.sin(t / 160), hx = shX + (9 + k * 3) * f, hy = shY + 9 + k * 3;
      arm(hx, hy); tool(hx, hy, 1.05 + k * .2, 16, (ex, ey) => line(ex - 4, ey, ex + 4, ey, '#c6ccd0', 4));
    } else if (anim === 'saw') {
      const k = Math.sin(t / 110) * 6, hx = shX + (10 + k) * f, hy = shY + 9; arm(hx, hy); line(hx, hy, hx + 14 * f, hy + 2, '#c6ccd0', 2.5);
    } else if (anim === 'read') {
      const hx = shX + 9 * f, hy = shY + 9; arm(hx, hy); poly([[hx - 7, hy - 5], [hx, hy - 2], [hx, hy + 5], [hx - 7, hy + 2]], '#efe6cf'); poly([[hx + 7, hy - 5], [hx, hy - 2], [hx, hy + 5], [hx + 7, hy + 2]], '#ddd2b6');
      if ((t % 2600) < 250) line(hx, hy - 2, hx + 5, hy - 7, '#efe6cf', 2);
    } else if (anim === 'fish') {
      const hx = shX + 8 * f, hy = shY + 8; arm(hx, hy); line(hx, hy, hx + 20 * f, hy - 16, '#8d6b45', 2); line(hx + 20 * f, hy - 16, hx + 27 * f, py + 2 + Math.sin(t / 500) * 2, '#dfe6ea', .7); ell(hx + 27 * f, py + 2 + Math.sin(t / 500) * 2, 2.5, 2, '#d9493f');
    } else if (anim === 'cook' || anim === 'craft') {
      const k = Math.sin(t / 130) * 3; arm(shX + (9 + k) * f, shY + 10); arm(shX + (7 - k) * f, shY + 11);
      if (anim === 'cook') { ell(shX + 10 * f, shY + 14, 5, 3, '#2a2b2e'); ell(shX + 10 * f, shY + 8 - (t / 60 % 8), 2, 2.5, 'rgba(230,230,230,.5)'); }
    } else if (bend) {
      const k = Math.sin(t / 130) * 3; arm(shX + (7 + k) * f, shY + 13); arm(shX + (4 - k) * f, shY + 14);
    } else { arm(shX - 8 + walk, shY + 12); arm(shX + 8 - walk, shY + 12); }
    const hand = H.handLight();
    if (hand && H.isDark() && !w) ell(shX + 9 - walk, shY + 13, 3, 3, hand === 'lantern' ? '#ffc457' : '#eef6ff');
  }

  // chips, dirt and sparks from the work
  function particles(dt, t) {
    const w = H.work;
    const kind = w && { chop: '#d8b27a', split: '#d8b27a', saw: '#e3c798', dig: '#6e543a', hammer: '#ffd98a' }[w.anim];
    if (kind && Math.random() < dt * 22) view.chips.push({ x: w.x + .5 + (Math.random() - .5) * .4, y: w.y + .5 + (Math.random() - .5) * .4, z: 10 + Math.random() * 8, vx: (Math.random() - .5) * 1.6, vy: (Math.random() - .5) * 1.6, vz: 25 + Math.random() * 45, life: .7, col: kind });
    for (const p of view.chips) { p.life -= dt; p.vz -= 160 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z = Math.max(0, p.z + p.vz * dt); c.fillStyle = p.col; c.fillRect(sx(p.x, p.y) - 1.5, sy(p.x, p.y) - p.z - 1.5, 3, 3); }
    view.chips = view.chips.filter(p => p.life > 0);
  }
  function falling(f, px, py) {
    const a = Math.min(1, f.t / 1.1) ** 2 * 1.5;
    c.save(); c.translate(px, py); c.rotate(a); c.globalAlpha = Math.max(0, 1 - Math.max(0, f.t - 1.1) * 2);
    line(0, -6, 0, -44, '#5a4332', 6);
    const d = H.TREES[f.sp];
    if (d.ever) for (let i = 0; i < 4; i++) poly([[-20 + i * 4, -24 - i * 13], [0, -46 - i * 13], [20 - i * 4, -24 - i * 13]], d.leaf);
    else { ell(0, -46, 18, 16, H.season() === 3 ? '#6e5a47' : d.leaf); ell(-9, -35, 13, 11, H.season() === 3 ? '#6e5a47' : d.leaf); }
    c.restore(); c.globalAlpha = 1;
  }

  let lastT = 0;
  H.draw = function (t) {
    const S = H.S;
    if (!S) return;
    const dt = Math.min(.05, (t - lastT) / 1000 || 0); lastT = t;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    view.camX = (S.x - S.y) * TW / 2; view.camY = (S.x + S.y) * TH / 2 - 20;
    c.fillStyle = '#101812'; c.fillRect(0, 0, W, Hh);
    const season = H.season(), snow = S.snow, frozen = H.high() <= 34;
    const R = Math.ceil((W / TW + Hh / TH) / 2) + 5, cx = Math.floor(S.x), cy = Math.floor(S.y);

    const visible = [];
    for (let s = cx + cy - R * 2; s <= cx + cy + R * 2 + 6; s++) {
      const mid = (s + cx - cy) / 2; // the column of this diagonal that sits under the player
      for (let x = Math.max(0, Math.floor(mid) - R); x <= Math.min(H.N - 1, Math.ceil(mid) + R); x++) {
        const y = s - x;
        if (y < 0 || y >= H.N) continue;
        const px = sx(x, y), py = sy(x, y);
        if (px < -TW * 2 || px > W + TW * 2 || py < -TH * 2 || py > Hh + 130) continue;
        const g = H.ground(x, y), v = H.hash(x, y, 7), cell = H.cell(x, y);
        let col = mix(GROUND[g][season], v < .5 ? '#000000' : '#ffffff', Math.abs(v - .5) * (g === H.G.road ? .05 : .12));
        if (g === H.G.water) col = frozen ? '#c3dbe4' : mix(col, '#ffffff', Math.max(0, Math.sin(t / 700 + x * .9 + y * .6)) * .1);
        else if (snow > 0) col = mix(col, '#e9eef1', Math.min(1, snow * (g === H.G.road ? .55 : g === H.G.forest ? .8 : 1.15)));
        if (cell && cell.f) col = mix(cell.f === 'pole' ? '#8a6a45' : '#b08a5c', v < .5 ? '#000000' : '#ffffff', .05);
        diamond(px, py, col);
        if (cell && cell.f) line(px - TW / 4, py + TH / 4, px + TW / 4, py + TH * 3 / 4, 'rgba(0,0,0,.18)', 1);
        else if (snow < .3 && g !== H.G.water && g !== H.G.rock && g !== H.G.road && v > .72) {
          const gx = px - 10 + H.hash(x, y, 8) * 20, gy = py + 10 + v * 12;
          line(gx, gy, gx - 2, gy - 4, mix(col, '#000000', .2), 1); line(gx + 3, gy, gx + 4, gy - 4, mix(col, '#ffffff', .15), 1);
        }
        visible.push([x, y, px, py, cell]);
      }
    }
    for (const p of S.plots) plot(p, sx(p.x + .5, p.y + .5), sy(p.x + .5, p.y + .5));
    for (const s of S.snares) {
      const px = sx(s.x + .5, s.y + .5), py = sy(s.x + .5, s.y + .5);
      c.strokeStyle = '#d8d2c2'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(px, py - 6, 6, 7, 0, 0, 7); c.stroke(); line(px + 6, py - 6, px + 13, py + 2, '#6d523c', 3);
      if (s.catch) { ell(px, py - 2, 8, 5, '#8d7a64'); ell(px, py - 20, 3, 3, '#ffd34d'); }
    }
    const outline = (x, y, col, fill) => { const px = sx(x, y), py = sy(x, y); c.beginPath(); c.moveTo(px, py); c.lineTo(px + TW / 2, py + TH / 2); c.lineTo(px, py + TH); c.lineTo(px - TW / 2, py + TH / 2); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } c.strokeStyle = col; c.lineWidth = 2; c.stroke(); };
    if (H.target) outline(H.target[0], H.target[1], '#ffd34d', H.placing ? 'rgba(255,211,77,.22)' : null);
    if (view.hover) outline(view.hover[0], view.hover[1], 'rgba(255,255,255,.35)');

    // your own room is shown cut away: no roof, front walls lowered
    const open = new Set(), sh = H.shelter();
    if (sh.room) { for (const k of sh.room.tiles) open.add(k); for (const k of sh.room.walls) open.add(k); }
    const here = H.cell(cx, cy), bid = here && here.b;
    const me = S.x + S.y;
    const list = [], roofs = [];
    for (const [x, y, px, py, cell] of visible) {
      const o = H.thing(x, y), k = H.key(x, y), inRoom = open.has(k) || (bid !== undefined && cell && cell.b === bid);
      if (o) {
        const fade = o.t === 'tree' && x + y + 1 > me && x + y - me < 6 && Math.abs((x - y) - (S.x - S.y)) < 2;
        list.push([x + y + 1, () => thing(o, px, py + TH / 2, x, y, t, fade)]);
      }
      if (!cell) continue;
      if (cell.w) {
        const low = inRoom ? x + y + 1 > me - .5 : (cell.w === 'door' && !cell.locked && Math.hypot(x + .5 - S.x, y + .5 - S.y) < 1.4);
        list.push([x + y + 1, () => wall(cell, x, y, px, py, low)]);
      }
      if (cell.obj) list.push([x + y + 1.01, () => furniture(cell.obj, px, py, t)]);
      if (!inRoom) {
        let covered = cell.b !== undefined || S.roofs[k];
        if (!covered && cell.w) covered = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([dx, dy]) => S.roofs[H.key(x + dx, y + dy)]);
        if (covered) roofs.push([x + y + 1.02, () => roof(cell, x, y, px, py)]);
      }
    }
    S.cars.forEach((v, i) => { if (Math.abs(v.x - S.x) < R && Math.abs(v.y - S.y) < R) list.push([v.x + v.y + .2, () => car(v, i, sx(v.x, v.y), sy(v.x, v.y), t)]); });
    for (const a of H.animals) list.push([a.x + a.y, () => animal(a, sx(a.x, a.y), sy(a.x, a.y), t)]);
    if (S.driving < 0) list.push([me + .05, () => person(sx(S.x, S.y), sy(S.x, S.y), t)]);
    for (const f of view.falls) { f.t += dt; list.push([f.x + f.y + 1.1, () => falling(f, sx(f.x + .5, f.y + .5), sy(f.x + .5, f.y + .5))]); }
    view.falls = view.falls.filter(f => f.t < 1.6);
    list.concat(roofs).sort((a, b) => a[0] - b[0]).forEach(e => e[1]());
    particles(dt, t);

    // night is black: you see only what a light reaches
    const [rise, set] = H.daylight(), h = S.hour;
    const dark = Math.max(0, Math.min(.985, h < rise ? (rise - h) * .9 : h > set ? (h - set) * .8 : 0));
    if (S.weather !== 'clear') { c.fillStyle = 'rgba(90,100,115,.18)'; c.fillRect(0, 0, W, Hh); }
    if (dark > 0) {
      const off = view.dark || (view.dark = document.createElement('canvas'));
      if (off.width !== cv.width || off.height !== cv.height) { off.width = cv.width; off.height = cv.height; }
      const d = off.getContext('2d');
      d.setTransform(dpr, 0, 0, dpr, 0, 0); d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, W, Hh);
      d.fillStyle = `rgba(2,4,14,${dark})`; d.fillRect(0, 0, W, Hh);
      d.globalCompositeOperation = 'destination-out';
      const glow = (lx, ly, r, a) => { d.save(); d.translate(lx, ly); d.scale(1, .62); const gr = d.createRadialGradient(0, 0, 4, 0, 0, r); gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(.55, `rgba(0,0,0,${a * .8})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = gr; d.fillRect(-r, -r, r * 2, r * 2); d.restore(); };
      glow(sx(S.x, S.y), sy(S.x, S.y) - 16, 48, .5); // just enough to make yourself out
      for (const l of H.lights()) glow(sx(l.x, l.y), sy(l.x, l.y) - 10, l.r * TW * .72 * (1 + Math.sin(t / 130 + l.x) * .015), .93);
      c.drawImage(off, 0, 0, W, Hh);
    }
    if (H.work && H.work.progress !== null) {
      const px = sx(S.x, S.y), py = sy(S.x, S.y) - 62;
      c.fillStyle = '#000b'; c.fillRect(px - 26, py, 52, 8); c.fillStyle = '#e2b14c'; c.fillRect(px - 25, py + 1, 50 * H.work.progress, 6);
    }
    if (S.weather === 'rain' && !sh.roof) for (const f of view.flakes) { const x = f.x * W, y = ((f.y + t / 900 * f.s) % 1) * Hh; line(x, y, x - 3, y + 11, 'rgba(180,200,230,.45)', 1); }
    else if ((S.weather === 'snow' || S.weather === 'blizzard') && !sh.roof) {
      const bl = S.weather === 'blizzard';
      for (let i = 0; i < (bl ? 260 : 130); i++) { const f = view.flakes[i], x = ((f.x + (bl ? t / 2600 : Math.sin(t / 1500 + i) * .01)) % 1) * W, y = ((f.y + t / (bl ? 3000 : 9000) * f.s) % 1) * Hh; ell(x, y, f.s * 1.6, f.s * 1.6, `rgba(255,255,255,${.85 - dark * .5})`); }
      if (bl) { c.fillStyle = `rgba(220,228,235,${.25 * (1 - dark)})`; c.fillRect(0, 0, W, Hh); }
    }
  };
})();
