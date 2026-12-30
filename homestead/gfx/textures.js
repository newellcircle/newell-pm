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
// Foliage is painted in greys so each tree can tint it with its own colour for the season.
export function foliage(kind, snow) {
  const [c, g] = canvas(256, 256), r = rng(kind === 'pine' ? 21 : 22);
  if (kind === 'pine') {
    for (let b = 0; b < 26; b++) {
      const y = 20 + b * 9, len = (1 - Math.abs(b - 16) / 22) * 122;
      for (const s of [-1, 1]) for (let i = 0; i < 70; i++) {
        const t = r(), x = 128 + s * t * len, yy = y + t * 26 + r() * 8;
        g.strokeStyle = snow && r() < .25 && t < .8 ? '#ffffff' : hsl(0, 0, 50 + r() * 42);
        g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, yy); g.lineTo(x + s * (4 + r() * 8), yy + r() * 14 - 4); g.stroke();
      }
    }
  } else {
    for (let i = 0; i < 230; i++) {
      const a = r() * 7, d = Math.sqrt(r()) * 112, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d;
      g.fillStyle = hsl(0, 0, 58 + r() * 42);
      g.save(); g.translate(x, y); g.rotate(r() * 7); g.beginPath(); g.ellipse(0, 0, 14 + r() * 6, 8 + r() * 4, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.moveTo(-12, 0); g.lineTo(12, 0); g.stroke(); g.restore();
    }
  }
  return c;
}
export function tuft() {
  const [c, g] = canvas(128, 128), r = rng(31);
  for (let i = 0; i < 46; i++) {
    const x = 30 + r() * 68, h = 45 + r() * 75;
    g.strokeStyle = hsl(0, 0, 55 + r() * 45);
    g.lineWidth = 3.5; g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + r() * 16 - 8, 128 - h * .6, x + r() * 50 - 25, 128 - h); g.stroke();
  }
  return c;
}
// grain laid over the ground colours
export function groundDetail() {
  const [c, g] = canvas(512, 512), r = rng(7);
  g.fillStyle = '#d6d6d6'; g.fillRect(0, 0, 512, 512);
  const wrap = fn => (x, y) => { for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) fn(x + dx, y + dy); };
  speck(g, r, 220, 512, 512, (x, y) => { const rad = 12 + r() * 46, l = r() < .5 ? 255 : 150; wrap((X, Y) => { const gr = g.createRadialGradient(X, Y, 0, X, Y, rad); gr.addColorStop(0, `rgba(${l},${l},${l},.35)`); gr.addColorStop(1, `rgba(${l},${l},${l},0)`); g.fillStyle = gr; g.fillRect(X - rad, Y - rad, rad * 2, rad * 2); })(x, y); });
  speck(g, r, 5200, 512, 512, (x, y) => { g.strokeStyle = hsl(0, 0, 55 + r() * 45, .8); g.lineWidth = 1 + r(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + r() * 6 - 3, y - 3 - r() * 7); g.stroke(); });
  return c;
}
export function siding(kind) {
  const [c, g] = canvas(256, 256), r = rng(kind.length + 12);
  if (kind === 'brick') {
    g.fillStyle = '#b9a79a'; g.fillRect(0, 0, 256, 256);
    for (let y = 0, row = 0; y < 256; y += 16, row++) for (let x = -(row % 2) * 20; x < 256; x += 40) { g.fillStyle = hsl(10 + r() * 10, 42 + r() * 14, 32 + r() * 14); g.fillRect(x + 1, y + 1, 37, 13); }
  } else if (kind === 'stucco') {
    g.fillStyle = '#d8d0c0'; g.fillRect(0, 0, 256, 256);
    speck(g, r, 2600, 256, 256, (x, y) => { g.fillStyle = hsl(36, 16, 55 + r() * 35, .5); g.fillRect(x, y, 2, 2); });
  } else { // clapboard, painted white so it can be tinted
    g.fillStyle = '#f0f0ee'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 24) { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, y + 20, 256, 4); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, y + 12, 256, 8); }
    speck(g, r, 500, 256, 256, (x, y) => { g.fillStyle = 'rgba(90,80,70,.14)'; g.fillRect(x, y, 2 + r() * 14, 1); });
  }
  return c;
}
export function glow(inner, outer) {
  const [c, g] = canvas(128, 128), gr = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  gr.addColorStop(0, inner); gr.addColorStop(.4, outer); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return c;
}
