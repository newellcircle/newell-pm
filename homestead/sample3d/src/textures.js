// Every surface is painted in code at load time, so there are no image files to license.
import * as THREE from 'three';

export function rng(seed) {
  return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
export function tex(c, rx = 1, ry = 1, color = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;
const speck = (g, r, n, w, h, fn) => { for (let i = 0; i < n; i++) fn(r() * w, r() * h, r); };

// The whole clearing painted once: grass, the worn dirt around the cabin, litter under the trees.
export function ground(season, size, worn, trees) {
  const S = 2048, [c, g] = canvas(S, S), r = rng(7), px = v => (v / size + .5) * S;
  const base = { summer: [92, 34, 27], fall: [48, 36, 30], winter: [210, 18, 80] }[season];
  g.fillStyle = hsl(...base); g.fillRect(0, 0, S, S);
  speck(g, r, 900, S, S, (x, y) => { const rad = 20 + r() * 90, gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, hsl(base[0] + r() * 26 - 13, base[1], base[2] + r() * 14 - 7, .5)); gr.addColorStop(1, hsl(...base, 0)); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); });
  // blades
  speck(g, r, season === 'winter' ? 9000 : 42000, S, S, (x, y) => { g.strokeStyle = season === 'winter' ? hsl(40, 20, 45 + r() * 20, .35) : hsl(base[0] + r() * 30 - 10, base[1] + 6, base[2] + r() * 24 - 10, .75); g.lineWidth = 1 + r(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + r() * 8 - 4, y - 4 - r() * 7); g.stroke(); });
  const dirt = (wx, wz, rad) => {
    const x = px(wx), y = px(wz), R = rad / size * S;
    for (let i = 0; i < 70; i++) {
      const ax = x + (r() - .5) * R * 1.5, ay = y + (r() - .5) * R * 1.5, rr = R * (.2 + r() * .4), gr = g.createRadialGradient(ax, ay, 0, ax, ay, rr);
      const col = season === 'winter' ? [30, 14, 58 + r() * 12] : [28 + r() * 8, 32, 23 + r() * 10];
      gr.addColorStop(0, hsl(...col, .42)); gr.addColorStop(1, hsl(...col, 0)); g.fillStyle = gr; g.fillRect(ax - rr, ay - rr, rr * 2, rr * 2);
    }
    speck(g, r, 160, 1, 1, () => { g.fillStyle = hsl(30, 14, 20 + r() * 24, .6); g.beginPath(); g.arc(x + (r() - .5) * R * 1.6, y + (r() - .5) * R * 1.6, .7 + r() * 1.6, 0, 7); g.fill(); });
  };
  for (const [x, z, rad] of worn) dirt(x, z, rad);
  // fallen leaves and needles
  if (season !== 'winter') for (const t of trees) speck(g, r, season === 'fall' ? 500 : 150, 1, 1, () => {
    const a = r() * 7, d = r() * t.s * 2.4;
    g.fillStyle = t.kind === 'pine' ? hsl(28, 40, 22 + r() * 16, .8) : season === 'fall' ? hsl(8 + r() * 40, 70, 34 + r() * 20, .9) : hsl(45 + r() * 40, 35, 25 + r() * 15, .7);
    g.save(); g.translate(px(t.x + Math.cos(a) * d), px(t.z + Math.sin(a) * d)); g.rotate(r() * 7); g.beginPath(); g.ellipse(0, 0, t.kind === 'pine' ? 6 : 5, t.kind === 'pine' ? 1 : 3, 0, 0, 7); g.fill(); g.restore();
  });
  const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}

export function bark(kind) {
  const [c, g] = canvas(256, 512), r = rng(kind === 'birch' ? 3 : 4);
  if (kind === 'birch') {
    g.fillStyle = '#d9d5c8'; g.fillRect(0, 0, 256, 512);
    speck(g, r, 500, 256, 512, (x, y) => { g.fillStyle = r() < .25 ? hsl(30, 8, 15, .85) : hsl(40, 15, 65 + r() * 25, .6); g.fillRect(x, y, 6 + r() * 30, 1 + r() * 3); });
  } else if (kind === 'log') {
    g.fillStyle = '#8f6a45'; g.fillRect(0, 0, 256, 512);
    speck(g, r, 1100, 256, 512, (x, y) => { g.fillStyle = hsl(24 + r() * 14, 25 + r() * 20, 22 + r() * 36, .6); g.fillRect(x, y, 1 + r() * 4, 14 + r() * 70); });
  } else {
    g.fillStyle = '#4a382a'; g.fillRect(0, 0, 256, 512);
    speck(g, r, 1500, 256, 512, (x, y) => { g.fillStyle = hsl(25 + r() * 10, 20 + r() * 15, 10 + r() * 30, .7); g.fillRect(x, y, 2 + r() * 7, 8 + r() * 40); });
  }
  return c;
}
export function endGrain() {
  const [c, g] = canvas(128, 128), r = rng(5);
  g.fillStyle = '#b98f5c'; g.fillRect(0, 0, 128, 128);
  for (let i = 60; i > 2; i -= 5) { g.strokeStyle = hsl(28, 40, 30 + r() * 15, .8); g.lineWidth = 1.5; g.beginPath(); g.arc(64 + r() * 3, 64 + r() * 3, i, 0, 7); g.stroke(); }
  g.strokeStyle = '#4a382a'; g.lineWidth = 9; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.stroke();
  for (let i = 0; i < 4; i++) { g.strokeStyle = hsl(25, 35, 20, .7); g.lineWidth = 2; g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + (r() - .5) * 110, 64 + (r() - .5) * 110); g.stroke(); }
  return c;
}
export function shingles(snow) {
  const [c, g] = canvas(512, 512), r = rng(9);
  g.fillStyle = '#2c2420'; g.fillRect(0, 0, 512, 512);
  for (let y = 0, row = 0; y < 512; y += 42, row++) for (let x = -(row % 2) * 24; x < 512;) {
    const w = 30 + r() * 28;
    g.fillStyle = hsl(22 + r() * 14, 16 + r() * 14, 19 + r() * 16); g.fillRect(x + 1, y, w - 2, 40);
    g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x + 1, y + 36, w - 2, 6);
    x += w;
  }
  speck(g, r, 260, 512, 512, (x, y) => { g.fillStyle = hsl(80, 30, 28, .35); g.beginPath(); g.arc(x, y, 2 + r() * 9, 0, 7); g.fill(); });
  if (snow) { g.fillStyle = 'rgba(235,242,248,.9)'; g.fillRect(0, 0, 512, 512); speck(g, r, 500, 512, 512, (x, y) => { g.fillStyle = hsl(210, 25, 75 + r() * 22, .35); g.beginPath(); g.arc(x, y, 4 + r() * 22, 0, 7); g.fill(); }); }
  return c;
}
export function planks() {
  const [c, g] = canvas(256, 256), r = rng(11);
  for (let x = 0; x < 256; x += 32) {
    g.fillStyle = hsl(28, 34, 26 + r() * 12); g.fillRect(x, 0, 32, 256);
    for (let i = 0; i < 24; i++) { g.strokeStyle = hsl(25, 35, 15 + r() * 20, .5); g.beginPath(); const X = x + r() * 30; g.moveTo(X, 0); g.bezierCurveTo(X + r() * 6 - 3, 80, X + r() * 6 - 3, 170, X, 256); g.stroke(); }
    g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(x, 0, 2, 256);
  }
  return c;
}
// a spray of leaves or needles on a transparent card
export function foliage(kind, season) {
  const [c, g] = canvas(256, 256), r = rng(kind === 'pine' ? 21 : 22);
  if (kind === 'pine') {
    for (let b = 0; b < 26; b++) {
      const y = 20 + b * 9, len = (1 - Math.abs(b - 16) / 22) * 122;
      for (const s of [-1, 1]) for (let i = 0; i < 70; i++) {
        const t = r(), x = 128 + s * t * len, yy = y + t * 26 + r() * 8;
        g.strokeStyle = season === 'winter' && r() < .22 && t < .8 ? '#e4ecf1' : hsl(118 + r() * 30, 26 + r() * 16, 15 + r() * 20);
        g.lineWidth = 2; g.beginPath(); g.moveTo(x, yy); g.lineTo(x + s * (4 + r() * 8), yy + r() * 14 - 4); g.stroke();
      }
    }
  } else {
    for (let i = 0; i < 230; i++) {
      const a = r() * 7, d = Math.sqrt(r()) * 112, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d;
      g.fillStyle = season === 'fall' ? hsl(4 + r() * 44, 70 + r() * 20, 36 + r() * 20) : hsl(82 + r() * 34, 38 + r() * 18, 22 + r() * 24);
      g.save(); g.translate(x, y); g.rotate(r() * 7); g.beginPath(); g.ellipse(0, 0, 13 + r() * 6, 7 + r() * 4, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.moveTo(-12, 0); g.lineTo(12, 0); g.stroke(); g.restore();
    }
  }
  return c;
}
export function tuft(season) {
  const [c, g] = canvas(128, 128), r = rng(31);
  for (let i = 0; i < 46; i++) {
    const x = 30 + r() * 68, h = 45 + r() * 75;
    g.strokeStyle = season === 'winter' ? hsl(40, 30, 48 + r() * 18) : season === 'fall' ? hsl(40 + r() * 20, 45, 32 + r() * 22) : hsl(78 + r() * 34, 40, 24 + r() * 22);
    g.lineWidth = 3; g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + r() * 16 - 8, 128 - h * .6, x + r() * 50 - 25, 128 - h); g.stroke();
  }
  return c;
}
export function glow(inner, outer) {
  const [c, g] = canvas(128, 128), gr = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  gr.addColorStop(0, inner); gr.addColorStop(.4, outer); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return c;
}
