// Ground, water, trees, grass, rocks and the old places in the woods, built a chunk at a time.
import { THREE, mergeGeometries, T, patch, std, paint, mesh, B, C, S, D } from './kit.js';

export const CH = 16;
const H = window.H;

const barkTex = T.tex(T.bark('oak'), 2, 2), birchTex = T.tex(T.bark('birch'), 1, 2), endTex = T.tex(T.endGrain());
const barkMat = patch(std({ map: barkTex }), { tree: true }), birchMat = patch(std({ map: birchTex }), { tree: true });
const leafTex = T.tex(T.foliage('broad')), needle = [T.tex(T.foliage('pine', false)), T.tex(T.foliage('pine', true))];
const leafMat = patch(std({ map: leafTex, alphaTest: .45, side: THREE.DoubleSide, roughness: .8 }), { tree: true, sky: .5 });
const needleMat = patch(std({ map: needle[0], alphaTest: .45, side: THREE.DoubleSide, roughness: .85 }), { tree: true, sky: .65 });
const tuftMat = patch(std({ map: T.tex(T.tuft()), alphaTest: .4, side: THREE.DoubleSide }), { sky: 1 });
const bushMat = patch(std({ map: leafTex, alphaTest: .45, side: THREE.DoubleSide }), { sky: .5 });
const detail = T.tex(T.groundDetail());
const groundMat = std({ map: detail, vertexColors: true, roughness: 1 });
const waterMat = std({ color: 0x3f6f86, roughness: .15, metalness: .25, transparent: true, opacity: .9 });
const stoneMat = std({ roughness: 1, flatShading: true });
export const barkPlain = std({ map: barkTex }), endPlain = std({ map: endTex });

// ------------------------------------------------------------ tree shapes (a few of each, reused)
function card(list, x, y, z, w, h, rx, ry, rz) {
  const g = new THREE.PlaneGeometry(w, h);
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'))); g.translate(x, y, z); list.push(g);
}
function cyl(list, rt, rb, h, x, y, z, rx = 0, rz = 0) {
  const g = new THREE.CylinderGeometry(rt, rb, h, 8);
  if (rx || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz)));
  g.translate(x, y, z); list.push(g);
}
const protos = {};
export function proto(kind, v) {
  const id = kind + v;
  if (protos[id]) return protos[id];
  const r = T.rng(100 + v * 17 + kind.length), wood = [], leaves = [];
  if (kind === 'pine') {
    cyl(wood, .03, .17, 4.3, 0, 2.15, 0);
    for (let tier = 0; tier < 11; tier++) {
      const y = .8 + tier * .34, len = 1.6 - tier * .125;
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * 6.283 + tier * .9 + r() * .7, l = len * (.68 + r() * .5);
        card(leaves, Math.sin(a) * l * .46, y - l * .14 + r() * .22, Math.cos(a) * l * .46, l * .72, l * 1.12, -Math.PI / 2 + .25 + r() * .55, a, r() * .4 - .2);
      }
    }
    for (let i = 0; i < 4; i++) card(leaves, 0, 4.4, 0, .5, .9, 0, i * .8, Math.PI);
  } else {
    const thin = kind === 'birch' ? .6 : 1, squat = kind === 'apple' ? .72 : 1;
    cyl(wood, .1 * thin, .19 * thin, 2.4 * squat, 0, 1.2 * squat, 0);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.13 + r(), up = (1.95 + i * .2) * squat;
      cyl(wood, .022, .07 * thin, 1.4, Math.sin(a) * .4, up, Math.cos(a) * .4, Math.cos(a) * .75, -Math.sin(a) * .75);
    }
    for (let i = 0; i < 95; i++) {
      const u = r() * 6.283, t = Math.acos(2 * r() - 1), d = .5 + Math.cbrt(r()) * .72;
      card(leaves, Math.sin(t) * Math.cos(u) * d * 1.12, (2.95 + Math.cos(t) * d * .85) * squat, Math.sin(t) * Math.sin(u) * d * 1.12, .82, .82, r() * 2 - 1.4, r() * 6.3, r() * 6.3);
    }
  }
  return protos[id] = { wood: mergeGeometries(wood), leaves: mergeGeometries(leaves), mat: kind === 'birch' ? birchMat : barkMat, leafMat: kind === 'pine' ? needleMat : leafMat };
}
export const shapeOf = sp => sp === 'pine' || sp === 'hemlock' ? 'pine' : sp === 'birch' || sp === 'apple' ? sp : 'maple';
const PINES = { pine: '#4f7d55', hemlock: '#3d6a50' };
export function leafColor(sp, v) {
  const d = H.TREES[sp], m = H.month(), c = new THREE.Color();
  if (d.ever) c.set(PINES[sp] || d.leaf);
  else {
    c.set(d.leaf).lerp(new THREE.Color('#9fd06a'), .06);
    if (m === 3) c.lerp(new THREE.Color('#9cbc5c'), .45);
    if (m === 8) c.lerp(new THREE.Color(d.fall), v < .4 ? 1 : v * .5);
    if (m === 9) c.set(d.fall);
  }
  return c.multiplyScalar(.72 + v * .3);
}
export const bare = sp => { const m = H.month(); return !H.TREES[sp].ever && (m >= 10 || m <= 2); };

// a single tree as its own object, for the one that is falling
export function loneTree(sp) {
  const p = proto(shapeOf(sp), 0), g = new THREE.Group(), w = new THREE.Mesh(p.wood, barkPlain);
  w.castShadow = true; g.add(w);
  if (!bare(sp)) { const m = std({ map: p.leafMat.map, alphaTest: .45, side: THREE.DoubleSide, color: leafColor(sp, .5) }); const l = new THREE.Mesh(p.leaves, m); l.castShadow = true; g.add(l); }
  return g;
}

export function logPile(n, sp) {
  const g = new THREE.Group(), geo = new THREE.CylinderGeometry(.13, .14, .85, 10), mats = [barkPlain, endPlain, endPlain];
  for (let i = 0; i < n; i++) {
    const row = i < 3 ? 0 : i < 5 ? 1 : 2, j = i < 3 ? i : i < 5 ? i - 3 : 0;
    const m = new THREE.Mesh(geo, mats); m.rotation.x = Math.PI / 2; m.position.set(-.28 + j * .28 + row * .14, .14 + row * .23, 0); m.castShadow = true; m.receiveShadow = true; g.add(m);
  }
  return g;
}

export function label(text) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  g.font = '26px system-ui'; c.width = Math.ceil(g.measureText(text).width) + 24; c.height = 40;
  g.font = '26px system-ui'; g.fillStyle = 'rgba(0,0,0,.62)'; g.fillRect(0, 0, c.width, 40); g.fillStyle = '#f2ead8'; g.textBaseline = 'middle'; g.fillText(text, 12, 21);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.tex(c), depthTest: false, transparent: true }));
  s.scale.set(c.width / 85, 40 / 85, 1); s.renderOrder = 10; return s;
}

function site(o) {
  const g = new THREE.Group(), geo = [];
  if (o.site === 'camp') {
    geo.push(B(2.2, .08, 1.4, '#6d6248', 0, .5, -.3, .5), B(2.2, .08, 1.1, '#5b5340', 0, .25, .5, -.25), C(.07, .07, 2.6, '#6b4a30', 0, .75, 0, 0, 0, 1.45), C(.06, .06, 1.3, '#6b4a30', 1.1, .5, 0), B(.5, .35, .4, '#7a5a38', -1, .18, .9, 0, .5));
  } else if (o.site === 'farm') {
    for (let i = -6; i <= 6; i++) { geo.push(D(.24, '#77736a', i * .28, .14, -1.3, i), D(.22, '#66625a', i * .28, .12, 1.3, i * 2)); if (Math.abs(i) <= 4) geo.push(D(.23, '#706c63', -1.8, .13, i * .29, i), D(.23, '#77736a', 1.8, .13, i * .29, i)); }
    for (let y = 0; y < 9; y++) geo.push(B(.7 - y * .02, .24, .55, y % 2 ? '#8a4a38' : '#7a3f30', -1.4, .12 + y * .25, -.9, 0, y * .03));
  } else if (o.site === 'logging') {
    geo.push(B(2.4, 1.5, 1.5, '#6d5238', -.3, .75, -.4), B(2.8, .12, 1.9, '#5a3326', -.3, 1.65, -.4, .12), B(.5, 1.05, .05, '#2e2117', -.5, .52, .37));
    for (let i = 0; i < 9; i++) geo.push(C(.14, .14, 2, '#8d6b45', 1.7 + (i % 3) * .3 + Math.floor(i / 3) * .15, .14 + Math.floor(i / 3) * .25, .5, Math.PI / 2));
  } else {
    for (let i = 0; i < 14; i++) geo.push(D(.22, '#7d7f78', Math.cos(i * .45) * .75, .1, Math.sin(i * .45) * .75, i));
    geo.push(C(.66, .66, .06, '#5fa8c4', 0, .09, 0, 0, 0, 0, 20));
  }
  g.add(mesh(geo));
  const l = label(o.name); l.position.y = 2.6; g.add(l);
  return g;
}

// ------------------------------------------------------------ one chunk of countryside
const GROUND = [ // spring, summer, fall, winter
  ['#7f9d50', '#6d9446', '#a0904f', '#9a9276'], ['#64793f', '#546e37', '#86703c', '#776c56'], ['#3f5d5e', '#3b595e', '#3a5258', '#48606a'],
  ['#6c8457', '#61804a', '#8c7f4c', '#85806a'], ['#8f9088', '#8c8d85', '#8a8880', '#87878a'], ['#b7a77c', '#bcab7f', '#ad9d75', '#a59a80'],
  ['#93b25a', '#8cab49', '#bb9f55', '#a89c78'], ['#55524d', '#57534e', '#514d47', '#54545a'],
];
const lin = GROUND.map(r => r.map(h => new THREE.Color(h)));
const SNOW = new THREE.Color('#e6ecf0'), snowOn = [1.05, .85, 0, 1.1, .9, 1, 1.15, .6];

function tileColor(x, y, season, snow, out) {
  const g = H.ground(x, y);
  out.copy(lin[g][season]);
  if (snow > 0) out.lerp(SNOW, Math.min(1, snow * snowOn[g]));
  return out;
}
export function ground(cx, cy) {
  const N = CH * 2, geo = new THREE.PlaneGeometry(CH, CH, N, N);
  geo.rotateX(-Math.PI / 2); geo.translate(cx * CH + CH / 2, 0, cy * CH + CH / 2);
  const pos = geo.attributes.position, uv = geo.attributes.uv, colors = new Float32Array(pos.count * 3), season = H.season(), snow = H.S.snow;
  const a = new THREE.Color(), sum = new THREE.Color(), bank = new THREE.Color('#b0a074');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    sum.setRGB(0, 0, 0);
    let water = 0;
    for (const [dx, dz] of [[-.26, -.26], [.26, -.26], [-.26, .26], [.26, .26]]) {
      const tx = Math.floor(x + dx), tz = Math.floor(z + dz);
      tileColor(tx, tz, season, snow, a); sum.r += a.r / 4; sum.g += a.g / 4; sum.b += a.b / 4;
      if (H.ground(tx, tz) === H.G.water) water++;
    }
    if (water && water < 4) sum.lerp(bank, .35);
    const v = .9 + H.hash(Math.round(x * 2), Math.round(z * 2), 3) * .2;
    colors[i * 3] = sum.r * v; colors[i * 3 + 1] = sum.g * v; colors[i * 3 + 2] = sum.b * v;
    pos.setY(i, water === 4 ? -.16 : water ? -.07 : 0);
    uv.setXY(i, x / 5, z / 5);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3)); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, groundMat); m.receiveShadow = true; return m;
}

const stoneGeo = new THREE.DodecahedronGeometry(1, 0), tuftGeo = new THREE.PlaneGeometry(1, 1), stumpGeo = new THREE.CylinderGeometry(.17, .22, .34, 10), dummy = new THREE.Object3D(), tint = new THREE.Color();
tuftGeo.translate(0, .48, 0);
function instanced(geo, mat, list, cast = true) {
  const m = new THREE.InstancedMesh(geo, mat, list.length);
  list.forEach((e, i) => {
    dummy.position.set(e.x, e.y || 0, e.z); dummy.rotation.set(0, e.ry || 0, 0); dummy.scale.set(e.sx || e.s || 1, e.sy || e.s || 1, e.sz || e.s || 1); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
    if (e.color) m.setColorAt(i, e.color);
  });
  m.castShadow = cast; m.receiveShadow = true; m.computeBoundingSphere(); return m;
}

export function scenery(cx, cy) {
  const g = new THREE.Group(), trees = {}, tufts = [], stones = [], stumps = [], waters = [], bushes = [], berries = [], reeds = [];
  const season = H.season(), m = H.month(), snow = H.S.snow;
  const tuftColor = () => new THREE.Color(snow > .3 || season === 3 ? '#b39c68' : season === 2 ? '#b3a04c' : '#86b04a');
  for (let y = cy * CH; y < cy * CH + CH; y++) for (let x = cx * CH; x < cx * CH + CH; x++) {
    if (x < 0 || y < 0 || x >= H.N || y >= H.N) continue;
    const o = H.thing(x, y), gr = H.ground(x, y), v = H.hash(x, y, 7), v2 = H.hash(x, y, 9), px = x + .5, pz = y + .5;
    if (gr === H.G.water) waters.push([x, y]);
    const built = H.cell(x, y) || H.S.plots.some(p => p.x === x && p.y === y);
    if (!built && (gr === H.G.grass || gr === H.G.meadow || gr === H.G.forest || gr === H.G.marsh) && snow < .85) {
      const n = gr === H.G.meadow ? 3 : v > .55 ? 1 : 0;
      for (let i = 0; i < n; i++) {
        const s = (.18 + H.hash(x, y, 30 + i) * .26) * (gr === H.G.meadow ? 1.3 : 1), tx = x + H.hash(x, y, 40 + i), tz = y + H.hash(x, y, 50 + i), color = tuftColor().multiplyScalar(.8 + H.hash(x, y, 60 + i) * .35);
        tufts.push({ x: tx, z: tz, ry: v * 6, sx: s * 1.2, sy: s, color }, { x: tx, z: tz, ry: v * 6 + 1.6, sx: s * 1.2, sy: s, color });
      }
    }
    if (!built && !o && gr !== H.G.water && gr !== H.G.road && v2 > .9) stones.push({ x: x + v, z: y + H.hash(x, y, 11), y: .02, s: .04 + H.hash(x, y, 12) * .09, ry: v * 9, color: new THREE.Color(snow > .5 ? '#cfd6da' : '#8d8a80') });
    if (!o) continue;
    if (o.t === 'tree') {
      const shape = shapeOf(o.sp), variant = v < .5 ? 0 : 1, id = shape + variant;
      (trees[id] || (trees[id] = { shape, variant, list: [] })).list.push({ x: px + (v - .5) * .2, z: pz + (v2 - .5) * .2, ry: v * 6.3, s: .85 + v2 * .32, sp: o.sp, v });
      if (o.tapped) g.add(mesh([C(.13, .11, .24, '#aab2b8', px + .28, .55, pz + .2)]));
    } else if (o.t === 'stump') stumps.push({ x: px, z: pz, y: .17 });
    else if (o.t === 'logpile') { const p = logPile(o.n, o.sp); p.position.set(px, 0, pz); p.rotation.y = v * 3; g.add(p); }
    else if (o.t === 'rock') for (let i = 0; i < 3; i++) stones.push({ x: px + H.hash(x, i, 13) * .6 - .3, z: pz + H.hash(y, i, 14) * .6 - .3, y: .14, s: .22 + H.hash(x, y, 15 + i) * .24, ry: i * 2 + v, color: new THREE.Color(snow > .5 ? '#c3cace' : i ? '#8b8c84' : '#77786f') });
    else if (o.t === 'bush') {
      const color = new THREE.Color(m >= 8 && m <= 9 ? '#a0803a' : m <= 2 || m >= 10 ? '#8a7058' : '#6f9f48');
      for (let i = 0; i < 8; i++) bushes.push({ x: px + Math.sin(i * 2.4) * .22, z: pz + Math.cos(i * 2.4) * .22, y: .22 + (i % 3) * .14, ry: i * 1.3, s: .5, color });
      const dot = m >= 5 && m <= 7 ? '#5b4fb5' : m >= 8 || m === 0 ? '#c0392b' : null;
      if (dot) for (let i = 0; i < 9; i++) berries.push({ x: px + Math.sin(i * 2.1) * .34, z: pz + Math.cos(i * 2.7) * .34, y: .2 + H.hash(x, i, 16) * .4, s: .035, color: new THREE.Color(dot) });
    } else if (o.t === 'cattail') for (let i = 0; i < 6; i++) reeds.push({ x: px + H.hash(x, i, 17) - .5, z: pz + H.hash(y, i, 18) - .5, s: .8 + H.hash(x, y, 19 + i) * .5 });
    else if (o.t === 'site') { const s = site(o); s.position.set(px, 0, pz); g.add(s); }
  }
  for (const t of Object.values(trees)) {
    const p = proto(t.shape, t.variant);
    g.add(instanced(p.wood, p.mat, t.list));
    const leafy = t.list.filter(e => !bare(e.sp));
    if (leafy.length) { for (const e of leafy) e.color = leafColor(e.sp, e.v); g.add(instanced(p.leaves, p.leafMat, leafy)); }
  }
  if (tufts.length) g.add(instanced(tuftGeo, tuftMat, tufts, false));
  if (stones.length) g.add(instanced(stoneGeo, stoneMat, stones));
  if (stumps.length) g.add(instanced(stumpGeo, [barkPlain, endPlain, endPlain], stumps));
  if (bushes.length) g.add(instanced(tuftGeo, bushMat, bushes));
  if (berries.length) g.add(instanced(stoneGeo, stoneMat, berries, false));
  if (reeds.length) {
    const reed = mergeGeometries([S(.001, '#000000', 0, 0, 0, 4), C(.012, .018, .7, season === 1 ? '#6f8f45' : '#b09a5c', 0, .35, 0), C(.04, .04, .18, '#5d3c25', 0, .66, 0)].slice(1));
    g.add(instanced(reed, paint, reeds));
  }
  if (waters.length) {
    const ice = H.high() <= 34;
    const geo = mergeGeometries(waters.map(([x, y]) => { const q = new THREE.PlaneGeometry(1, 1); q.rotateX(-Math.PI / 2); q.translate(x + .5, ice ? -.02 : -.07, y + .5); return q; }));
    const w = new THREE.Mesh(geo, ice ? std({ color: 0xcfe0e8, roughness: .3 }) : waterMat); w.receiveShadow = true; g.add(w);
  }
  return g;
}

export function seasonMaterials() {
  needleMat.map = needle[H.season() === 3 || H.S.snow > .4 ? 1 : 0];
}
