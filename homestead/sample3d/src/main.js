import * as THREE from 'three';
import * as T from './textures.js';

const $ = id => document.getElementById(id);
const state = { season: 'summer', night: 0, wantNight: false, torch: true, chops: 0, fallT: -1, x: 1.6, z: 2.2, face: Math.PI * .75, chopping: false, walking: 0, zoom: 1 };

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x9fb4c0, 55, 90);
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 200);
const resize = () => { renderer.setSize(innerWidth, innerHeight); const h = 6.6 * state.zoom * Math.max(1, innerHeight / innerWidth * .9), w = h * innerWidth / innerHeight; Object.assign(camera, { left: -w, right: w, top: h, bottom: -h }); camera.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();

const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x6b573c, 1.8);
const sun = new THREE.DirectionalLight(0xfff0d6, 2.6);
sun.position.set(-14, 22, 9);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, far: 70 });
sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
scene.add(hemi, sun, sun.target);

const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: .95, metalness: 0 }, o));
const mesh = (geo, mat, x = 0, y = 0, z = 0, cast = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; return m; };
const box = (w, h, d, mat, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
const r = T.rng(42);

// ------------------------------------------------------------ shared materials
const barkMat = std({ map: T.tex(T.bark('oak'), 2, 1), bumpMap: T.tex(T.bark('oak'), 2, 1, false), bumpScale: 3 });
const birchMat = std({ map: T.tex(T.bark('birch'), 1, 1) });
const logMat = std({ map: T.tex(T.bark('log'), 3, 1), bumpMap: T.tex(T.bark('log'), 3, 1, false), bumpScale: 2 });
const endMat = std({ map: T.tex(T.endGrain()) });
const plankMat = std({ map: T.tex(T.planks(), 1, 1) });
const stoneMats = [0x8d8a80, 0x777469, 0x9a968a, 0x66645c].map(c => std({ color: c, roughness: 1, flatShading: true }));
const roofMat = std({ map: T.tex(T.shingles(false), 2, 1.4), bumpMap: T.tex(T.shingles(false), 2, 1.4, false), bumpScale: 2 });
const leafCard = kind => std({ map: T.tex(T.foliage(kind, 'summer')), alphaTest: .45, side: THREE.DoubleSide, roughness: .8 });
// thin cards are lit as if they face the sky, otherwise half of them render black
function skyLit(mat, amount) {
  mat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n normal = normalize(mix(normal, (viewMatrix * vec4(0., 1., 0., 0.)).xyz, ${amount.toFixed(2)}));`); };
  mat.customProgramCacheKey = () => 'sky' + amount;
  return mat;
}
const pineMat = skyLit(leafCard('pine'), .65), broadMat = skyLit(leafCard('broad'), .5);
// see-through copies, used for a tree standing between you and the camera
const ghosts = new Map();
function ghost(mat) {
  if (Array.isArray(mat)) return mat.map(ghost);
  if (!ghosts.has(mat)) { const c = mat.clone(); c.onBeforeCompile = mat.onBeforeCompile; c.customProgramCacheKey = mat.customProgramCacheKey; c.transparent = true; c.opacity = .2; c.alphaTest = .05; c.depthWrite = false; ghosts.set(mat, c); }
  return ghosts.get(mat);
}

// ------------------------------------------------------------ ground
const SIZE = 60;
const trees = [];
const worn = [[0, -1, 3.6], [1.6, 1.6, 2.4], [3.6, 3.2, 1.8], [-3.4, 1.6, 1.8], [2.6, 5, 1.4], [3.4, 7, 1.3], [4.4, 9, 1.3], [5.4, 11, 1.2]];
const floorMat = std({ roughness: 1 });
const floor = mesh(new THREE.PlaneGeometry(SIZE, SIZE), floorMat, 0, 0, 0, false);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// ------------------------------------------------------------ cabin
function log(len, rad, x, y, z, alongX) {
  const g = new THREE.CylinderGeometry(rad, rad * (.93 + r() * .1), len, 12);
  const m = mesh(g, [logMat, endMat, endMat], x, y, z);
  if (alongX) m.rotation.z = Math.PI / 2; else m.rotation.x = Math.PI / 2;
  m.rotateY(r() * 6);
  return m;
}
const cabin = new THREE.Group();
const W = 5, D = 4, ROWS = 9, R = .14;
const doorX = -.6, winX = 1.3;
for (let i = 0; i < ROWS; i++) {
  const y = R + i * R * 1.8, ext = .55;
  // front wall, broken by the door and a window
  const gaps = [[doorX - .55, doorX + .55, i < 7], [winX - .5, winX + .5, i >= 3 && i < 7]].filter(g => g[2]).sort((a, b) => a[0] - b[0]);
  let from = -W / 2 - ext / 2;
  for (const [a, b] of gaps) { cabin.add(log(a - from, R, (a + from) / 2, y, D / 2, true)); from = b; }
  cabin.add(log(W / 2 + ext / 2 - from, R, (W / 2 + ext / 2 + from) / 2, y, D / 2, true));
  cabin.add(log(W + ext, R, 0, y, -D / 2, true));
  for (const sx of [-1, 1]) {
    if (sx === 1 && i >= 3 && i < 7) { cabin.add(log(D / 2 - .2, R, sx * W / 2, y + R * .9, -D / 4 - .35, false)); cabin.add(log(D / 2 - .2, R, sx * W / 2, y + R * .9, D / 4 + .35, false)); }
    else cabin.add(log(D + ext, R, sx * W / 2, y + R * .9, 0, false));
  }
}
const H = ROWS * R * 1.8 + .1;
const trim = std({ color: 0x6b4a30 }), pane = std({ color: 0x1b2630, roughness: .15, metalness: .4, emissive: 0xffb24a, emissiveIntensity: 0 });
function window_(x, y, z, ry) {
  const g = new THREE.Group();
  g.add(box(.9, .9, .06, pane, 0, 0, 0));
  for (const [w, h, px, py] of [[1.06, .1, 0, .48], [1.14, .14, 0, -.5], [.1, 1, -.5, 0], [.1, 1, .5, 0], [.05, .9, 0, 0], [.9, .05, 0, 0]]) g.add(box(w, h, .14, trim, px, py, .02));
  g.position.set(x, y, z); g.rotation.y = ry; return g;
}
cabin.add(window_(winX, 1.3, D / 2, 0), window_(W / 2, 1.3, 0, Math.PI / 2));
const door = box(1.0, 1.75, .09, plankMat, doorX, .9, D / 2);
cabin.add(door, box(1.2, .14, .2, trim, doorX, 1.85, D / 2), box(.1, 1.8, .2, trim, doorX - .56, .9, D / 2), box(.1, 1.8, .2, trim, doorX + .56, .9, D / 2),
  mesh(new THREE.SphereGeometry(.045), std({ color: 0xb59a55, metalness: .8, roughness: .35 }), doorX + .32, .9, D / 2 + .09),
  box(1.3, .12, .6, plankMat, doorX, .06, D / 2 + .42));
// gable roof
const rise = 1.35, slope = Math.atan2(rise, D / 2 + .5), run = Math.hypot(rise, D / 2 + .5);
for (const s of [-1, 1]) {
  const p = box(W + 1, .1, run + .05, [trim, trim, roofMat, trim, trim, trim], 0, H + rise / 2, s * (D / 2 + .5) / 2);
  p.rotation.x = s * slope; cabin.add(p);
}
cabin.add(log(W + 1.05, .09, 0, H + rise + .05, 0, true));
const gable = new THREE.Shape([new THREE.Vector2(-D / 2, 0), new THREE.Vector2(D / 2, 0), new THREE.Vector2(0, rise - .2)]);
const gableTex = T.tex(T.planks(), .8, .8);
for (const s of [-1, 1]) { const m = mesh(new THREE.ShapeGeometry(gable), std({ map: gableTex, side: THREE.DoubleSide }), s * W / 2, H - .08, 0); m.rotation.y = s * Math.PI / 2; cabin.add(m); }
// fieldstone chimney
const stone = (x, y, z, s) => { const m = mesh(new THREE.DodecahedronGeometry(s, 0), stoneMats[r() * 4 | 0], x, y, z); m.scale.set(1.15, .75, 1); m.rotation.set(r(), r() * 6, r()); return m; };
for (let y = .1; y < H + rise + .5; y += .17) for (const dx of [-.22, .02, .26]) for (const dz of [-.18, .18]) cabin.add(stone(-W / 2 - .32 + dx * (y > H ? .8 : 1) + r() * .05, y, dz + r() * .05 - .5, .15));
cabin.position.set(0, 0, -2.4);
scene.add(cabin);
const smoke = [];
const smokeMat = new THREE.SpriteMaterial({ map: T.tex(T.glow('rgba(225,225,225,.55)', 'rgba(200,200,200,.25)')), transparent: true, depthWrite: false });
for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(smokeMat.clone()); s.userData.a = i / 14; scene.add(s); smoke.push(s); }

// ------------------------------------------------------------ woodpile, fire, stump
const firewood = new THREE.Group();
for (let row = 0; row < 4; row++) for (let i = 0; i < 9 - (row % 2); i++) {
  const m = mesh(new THREE.CylinderGeometry(.11, .12, .55, 7), [logMat, endMat, endMat], -.9 + i * .23 + (row % 2) * .11, .12 + row * .19, r() * .06);
  m.rotation.x = Math.PI / 2; m.rotateY(r() * 6); firewood.add(m);
}
firewood.position.set(3.5, 0, -1.4); firewood.rotation.y = -Math.PI / 2;
scene.add(firewood);

const fire = new THREE.Group();
for (let i = 0; i < 11; i++) fire.add(stone(Math.cos(i / 11 * 6.28) * .48, .08, Math.sin(i / 11 * 6.28) * .48, .15));
for (let i = 0; i < 4; i++) { const m = mesh(new THREE.CylinderGeometry(.06, .07, .7, 7), [logMat, endMat, endMat], 0, .13 + i * .02, 0); m.rotation.set(Math.PI / 2 - .25, 0, 0); m.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), i * .8); fire.add(m); }
const flameTex = T.tex(T.glow('rgba(255,245,190,1)', 'rgba(255,120,20,.75)'));
const flames = [];
for (let i = 0; i < 16; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.userData = { a: r(), x: r() - .5, z: r() - .5 }; fire.add(s); flames.push(s); }
const fireLight = new THREE.PointLight(0xff8a33, 6, 14, 1.6);
fireLight.position.set(0, .75, 0); fireLight.castShadow = true; fireLight.shadow.mapSize.set(1024, 1024); fireLight.shadow.bias = -.004;
fire.add(fireLight);
fire.position.set(-3.3, 0, 1.7);
scene.add(fire);

// ------------------------------------------------------------ trees
const cardGeo = new THREE.PlaneGeometry(1, 1);
function cards(mat, list) {
  const m = new THREE.InstancedMesh(cardGeo, mat, list.length), d = new THREE.Object3D(), col = new THREE.Color();
  list.forEach((c, i) => {
    d.position.copy(c.p); d.rotation.set(c.rx, c.ry, c.rz, 'YXZ'); d.scale.set(c.w, c.h, 1); d.updateMatrix(); m.setMatrixAt(i, d.matrix);
    const v = .8 + r() * .35; m.setColorAt(i, col.setRGB(v, v, v));
  });
  m.castShadow = true; m.receiveShadow = true; return m;
}
function tree(kind, x, z, s) {
  const g = new THREE.Group(), list = [], V = (a, b, c) => new THREE.Vector3(a, b, c);
  if (kind === 'pine') {
    g.add(mesh(new THREE.CylinderGeometry(.04 * s, .2 * s, 4.6 * s, 9), barkMat, 0, 2.3 * s, 0));
    for (let tier = 0; tier < 13; tier++) {
      const y = (.8 + tier * .31) * s, len = (1.75 - tier * .118) * s, n = 8;
      for (let i = 0; i < n; i++) {
        const a = i / n * 6.283 + tier * .9 + r() * .7, l = len * (.68 + r() * .5);
        // a drooping bough: the card lies nearly flat, pointing out from the trunk
        list.push({ p: V(Math.sin(a) * l * .46, y - l * .14 + r() * .22, Math.cos(a) * l * .46), rx: -Math.PI / 2 + .25 + r() * .55, ry: a, rz: r() * .4 - .2, w: l * .66, h: l * 1.1 });
      }
    }
    for (let i = 0; i < 6; i++) list.push({ p: V(0, 4.75 * s, 0), rx: 0, ry: i, rz: Math.PI, w: .5 * s, h: .9 * s });
    g.add(cards(pineMat, list));
  } else {
    const mat = kind === 'birch' ? birchMat : barkMat, th = kind === 'birch' ? .6 : 1;
    g.add(mesh(new THREE.CylinderGeometry(.11 * s * th, .21 * s * th, 2.6 * s, 10), mat, 0, 1.3 * s, 0));
    for (let i = 0; i < 6; i++) {
      const a = i * 1.13 + r(), up = 2.1 + i * .22, b = mesh(new THREE.CylinderGeometry(.025 * s, .075 * s * th, 1.5 * s, 6), mat, Math.sin(a) * .42 * s, up * s, Math.cos(a) * .42 * s);
      b.rotation.set(Math.cos(a) * .75, 0, -Math.sin(a) * .75); g.add(b);
    }
    for (let i = 0; i < 190; i++) {
      const u = r() * 6.283, v = Math.acos(2 * r() - 1), d = .55 + Math.cbrt(r()) * .75;
      list.push({ p: V(Math.sin(v) * Math.cos(u) * d * 1.15 * s, (3.25 + Math.cos(v) * d * .85) * s, Math.sin(v) * Math.sin(u) * d * 1.15 * s), rx: r() * 2 - 1.4, ry: r() * 6.3, rz: r() * 6.3, w: .72 * s, h: .72 * s });
    }
    const leaves = cards(broadMat, list); leaves.userData.leaves = true; g.add(leaves);
  }
  g.position.set(x, 0, z); g.rotation.y = r() * 6;
  scene.add(g);
  trees.push({ g, x, z, s, kind });
  return g;
}
// the one you can fell
const target = tree('maple', 3.9, 2.8, .95);
for (const [k, x, z, s] of [['pine', -5.6, -4.6, 1.25], ['pine', -3.6, -6.6, 1.05], ['maple', -.6, -7.2, 1.15], ['pine', 2.4, -6.8, 1.3], ['birch', 4.8, -5.6, 1], ['pine', 6.6, -3.4, 1.15], ['birch', -7, -.8, 1.05], ['pine', -8.4, 2.6, 1.2], ['maple', 8, .6, 1.1], ['pine', 9.2, 4.4, 1], ['birch', -6, 6, .85], ['pine', -9.6, -4.4, 1], ['pine', 8, -7.6, 1.1], ['maple', -9, -8, 1.2], ['pine', -1, -10.4, 1.2], ['birch', 5.4, -10, 1], ['pine', 11.6, -1.6, 1.25], ['maple', -11.6, 6, 1], ['pine', 10.4, 9, .9], ['pine', -3, 11, .9]]) tree(k, x, z, s);
for (let i = 0; i < 46; i++) { const a = r() * 6.283, d = 13 + r() * 12; tree(['pine', 'pine', 'maple', 'birch'][r() * 4 | 0], Math.cos(a) * d, Math.sin(a) * d, .8 + r() * .5); }

// ------------------------------------------------------------ undergrowth
const tuftMat = skyLit(std({ map: T.tex(T.tuft('summer')), alphaTest: .4, side: THREE.DoubleSide }), 1);
const tufts = [];
const clearOf = (x, z, pad) => !worn.some(([wx, wz, rad]) => Math.hypot(x - wx, z - wz) < rad * pad) && !(Math.abs(x) < 3.4 && z > -5 && z < .2);
while (tufts.length < 1500) {
  const x = (r() - .5) * 30, z = (r() - .5) * 30;
  if (!clearOf(x, z, .8)) continue;
  const h = .14 + r() * .22, ry = r() * 6.3;
  tufts.push({ p: new THREE.Vector3(x, h / 2 - .01, z), rx: 0, ry, rz: 0, w: h * 1.2, h }, { p: new THREE.Vector3(x, h / 2 - .01, z), rx: 0, ry: ry + 1.6, rz: 0, w: h * 1.2, h });
}
const grass = cards(tuftMat, tufts); grass.castShadow = false; scene.add(grass);
for (let i = 0; i < 130; i++) { const x = (r() - .5) * 26, z = (r() - .5) * 26; if (clearOf(x, z, .7)) scene.add(stone(x, .02, z, .05 + r() * r() * .2)); }

// ------------------------------------------------------------ you
const skin = std({ color: 0xd2a07a, roughness: .7 }), jacket = std({ color: 0x8c3b2e }), jeans = std({ color: 0x35435a }), boots = std({ color: 0x3a2a1e, roughness: .7 }), pack = std({ color: 0x5d5a3c }), hair = std({ color: 0x3f2a1a }), cap = std({ color: 0x2f4a3c });
const cap3 = (rad, len, mat, y) => mesh(new THREE.CapsuleGeometry(rad, len, 4, 10), mat, 0, y, 0);
const joint = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
const man = new THREE.Group(); scene.add(man);
const hips = joint(man, 0, .86, 0);
hips.add(box(.32, .17, .2, jeans, 0, 0, 0), box(.34, .05, .22, boots, 0, .08, 0));
const torso = joint(hips, 0, .06, 0);
const chest = cap3(.17, .27, jacket, .3); chest.scale.set(1.12, 1, .78); torso.add(chest);
torso.add(box(.3, .36, .16, pack, 0, .34, -.19), box(.26, .1, .18, pack, 0, .14, -.2), box(.04, .4, .02, pack, -.12, .34, .135), box(.04, .4, .02, pack, .12, .34, .135));
const head = joint(torso, 0, .63, 0);
head.add(mesh(new THREE.SphereGeometry(.125, 20, 16), skin, 0, .06, 0), mesh(new THREE.SphereGeometry(.134, 20, 12, 0, 6.3, 0, 1.5), cap, 0, .085, -.004), box(.15, .02, .1, cap, 0, .1, .14),
  mesh(new THREE.SphereGeometry(.128, 16, 12, 0, 6.3, 1.2, 1.3), hair, 0, .055, -.018), box(.022, .022, .01, boots, -.042, .07, .119), box(.022, .022, .01, boots, .042, .07, .119), box(.03, .045, .035, skin, 0, .035, .125));
const limb = (parent, x, y, upper, lower, rad, m1, m2, end) => {
  const a = joint(parent, x, y, 0); a.add(cap3(rad, upper - rad, m1, -upper / 2));
  const b = joint(a, 0, -upper, 0); b.add(cap3(rad * .85, lower - rad, m2, -lower / 2));
  const e = joint(b, 0, -lower, 0); e.add(end);
  return { a, b, e };
};
const armL = limb(torso, -.255, .49, .29, .28, .062, jacket, jacket, mesh(new THREE.SphereGeometry(.052), skin));
const armR = limb(torso, .255, .49, .29, .28, .062, jacket, jacket, mesh(new THREE.SphereGeometry(.052), skin));
const legL = limb(hips, -.1, -.05, .39, .38, .082, jeans, jeans, box(.13, .11, .25, boots, 0, 0, .05));
const legR = limb(hips, .1, -.05, .39, .38, .082, jeans, jeans, box(.13, .11, .25, boots, 0, 0, .05));
const axe = new THREE.Group();
axe.add(mesh(new THREE.CylinderGeometry(.018, .022, .72, 8), std({ color: 0xa4784a }), 0, -.3, 0), box(.035, .13, .2, std({ color: 0xaab2b8, metalness: .85, roughness: .3 }), 0, -.62, .07));
axe.rotation.x = -Math.PI / 2; axe.position.z = .02; armR.e.add(axe);

const torch = new THREE.SpotLight(0xeaf2ff, 0, 17, .42, .55, 1.1);
torch.castShadow = true; torch.shadow.mapSize.set(1024, 1024); torch.shadow.bias = -.002; torch.shadow.camera.near = .3;
const torchAim = new THREE.Object3D(); man.add(torch, torchAim); torch.position.set(0, 1.25, .35); torchAim.position.set(0, .1, 5); torch.target = torchAim;

// ------------------------------------------------------------ chips, snow, the felled tree
const chips = [], chipGeo = new THREE.BoxGeometry(.05, .016, .032), chipMat = std({ color: 0xe0bd85 });
function spray() {
  for (let i = 0; i < 12; i++) {
    const m = mesh(chipGeo, chipMat, target.position.x + (state.x - target.position.x) * .14, .75 + r() * .12, target.position.z + (state.z - target.position.z) * .14, false);
    m.userData = { v: new THREE.Vector3((r() - .5) * 2.4, 1 + r() * 2, (r() - .5) * 2.4), life: 4 };
    scene.add(m); chips.push(m);
  }
}
const notch = mesh(new THREE.SphereGeometry(.14, 10, 8), std({ color: 0xd8b27a }), 3.9, .72, 2.8, false); notch.visible = false; scene.add(notch);
const flakes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 2400 }, (_, i) => i % 3 === 1 ? r() * 9 : (r() - .5) * 28), 3)), new THREE.PointsMaterial({ color: 0xffffff, size: 3.5, sizeAttenuation: false, transparent: true, opacity: .85 }));
scene.add(flakes);
const felled = new THREE.Group(); felled.visible = false; scene.add(felled);
felled.add(mesh(new THREE.CylinderGeometry(.19, .22, .34, 12), [barkMat, endMat, endMat], 0, .17, 0));
for (let i = 0; i < 5; i++) { const m = mesh(new THREE.CylinderGeometry(.14, .15, 1.1, 10), [barkMat, endMat, endMat], .75 + (i % 3) * .3 - (i > 2 ? -.15 : 0), .14 + (i > 2 ? .24 : 0), .2); m.rotation.x = Math.PI / 2; felled.add(m); }
felled.position.set(3.9, 0, 2.8);

// ------------------------------------------------------------ seasons
const painted = {};
function setSeason(s) {
  state.season = s;
  const p = painted[s] || (painted[s] = {
    ground: T.ground(s, SIZE, worn, trees), pine: T.tex(T.foliage('pine', s)), broad: T.tex(T.foliage('broad', s)), tuft: T.tex(T.tuft(s)), roof: T.tex(T.shingles(s === 'winter'), 2, 1.4),
  });
  floorMat.map = p.ground; pineMat.map = p.pine; broadMat.map = p.broad; tuftMat.map = p.tuft; roofMat.map = p.roof;
  for (const [solid, see] of ghosts) see.map = solid.map;
  for (const t of trees) t.g.traverse(o => { if (o.userData.leaves) o.visible = s !== 'winter'; });
  stoneMats.forEach((m, i) => m.color.setHex((s === 'winter' ? [0xc9d0d4, 0xaeb5ba, 0xdde3e6, 0x8d9296] : [0x8d8a80, 0x777469, 0x9a968a, 0x66645c])[i]));
  flakes.visible = s === 'winter';
  for (const b of document.querySelectorAll('[data-season]')) b.classList.toggle('on', b.dataset.season === s);
}

// ------------------------------------------------------------ input
const keys = {};
let holdChop = false;
const nearTree = () => !felled.visible && state.fallT < 0 && Math.hypot(state.x - target.position.x, state.z - target.position.z) < 1.5;
const reset = () => { state.chops = 0; state.fallT = -1; felled.visible = false; notch.visible = false; target.visible = true; target.rotation.set(0, target.rotation.y, 0); };
const actions = { KeyN: () => { state.wantNight = !state.wantNight; }, KeyL: () => { state.torch = !state.torch; }, Digit1: () => setSeason('summer'), Digit2: () => setSeason('fall'), Digit3: () => setSeason('winter'), KeyT: reset };
addEventListener('keydown', e => { keys[e.code] = true; if (e.code === 'Space') e.preventDefault(); if (!e.repeat && actions[e.code]) actions[e.code](); });
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; holdChop = false; });
addEventListener('wheel', e => { state.zoom = Math.max(.55, Math.min(1.8, state.zoom * (e.deltaY > 0 ? 1.1 : .9))); resize(); }, { passive: true });
for (const b of document.querySelectorAll('[data-key]')) b.onclick = () => { b.blur(); actions[b.dataset.key](); };
$('chop').addEventListener('pointerdown', e => { e.preventDefault(); holdChop = true; });
addEventListener('pointerup', () => { holdChop = false; });
// click or tap the ground to walk there
let goal = null;
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
renderer.domElement.addEventListener('pointerdown', e => { ptr.set(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1); ray.setFromCamera(ptr, camera); const hit = ray.intersectObject(floor)[0]; if (hit) goal = hit.point; });

const solids = () => [...trees.filter(t => !(t.g === target && felled.visible)).map(t => [t.x, t.z, .34 * t.s]), [-3.3, 1.7, .6], [3.5, -1.4, .7]];
const blocked = (x, z) => (Math.abs(x) < 3.1 && z > -4.6 && z < -.15) || (Math.abs(x) > 13 || Math.abs(z) > 13) || solids().some(([a, b, rad]) => Math.hypot(x - a, z - b) < rad + .2);

// ------------------------------------------------------------ frame
let last = performance.now(), clock = 0, phase = 0, struck = false;
const camDir = new THREE.Vector3(1, .82, 1).normalize();
const lerpAngle = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
export function step(dt) {
  clock += dt;
  // walking: keys are relative to the screen
  let ix = 0, iy = 0;
  if (keys.KeyW || keys.ArrowUp) iy++;
  if (keys.KeyS || keys.ArrowDown) iy--;
  if (keys.KeyD || keys.ArrowRight) ix++;
  if (keys.KeyA || keys.ArrowLeft) ix--;
  let dx = ix - iy, dz = -ix - iy;
  if (ix || iy) goal = null;
  else if (goal) { dx = goal.x - state.x; dz = goal.z - state.z; if (Math.hypot(dx, dz) < .12) { goal = null; dx = dz = 0; } }
  const want = (keys.Space || holdChop) && nearTree();
  const moving = !want && (dx || dz);
  if (moving) {
    const m = Math.hypot(dx, dz), nx = state.x + dx / m * 2.6 * dt, nz = state.z + dz / m * 2.6 * dt;
    if (!blocked(nx, state.z)) state.x = nx;
    if (!blocked(state.x, nz)) state.z = nz;
    state.face = lerpAngle(state.face, Math.atan2(dx, dz), 1 - Math.pow(.0005, dt));
  }
  state.chopping = want;
  state.walking += ((moving ? 1 : 0) - state.walking) * Math.min(1, dt * 9);
  if (moving) phase += dt * 8.5;
  if (want) state.face = lerpAngle(state.face, Math.atan2(target.position.x - state.x, target.position.z - state.z), Math.min(1, dt * 10));
  man.position.set(state.x, 0, state.z); man.rotation.y = state.face;

  // pose
  const w = state.walking, s = Math.sin(phase), breathe = Math.sin(clock * 1.8);
  hips.position.y = .86 + Math.abs(Math.cos(phase)) * .045 * w - .02 * w;
  torso.rotation.set(.09 * w + breathe * .012, -s * .1 * w, 0);
  head.rotation.set(-.04 * w, s * .06 * w, 0);
  for (const [leg, dir] of [[legL, 1], [legR, -1]]) { leg.a.rotation.set(s * dir * .65 * w, 0, 0); leg.b.rotation.x = (Math.max(0, -Math.cos(phase) * dir) * .95 + .04) * w; leg.e.rotation.x = -s * dir * .15 * w; }
  for (const [arm, dir, side] of [[armL, -1, -1], [armR, 1, 1]]) { arm.a.rotation.set(s * dir * .5 * w + breathe * .02, 0, side * .1); arm.b.rotation.set(-.2 - .3 * w, 0, 0); }
  torso.position.y = .06;
  if (want) {
    const t = (clock % .95) / .95;
    // wind up slowly, strike fast, hold a moment
    const swing = t < .55 ? easeOut(t / .55) : t < .7 ? 1 - ((t - .55) / .15) * 1 : 0;
    const follow = t >= .7 ? 1 - (t - .7) / .3 : t >= .55 ? (t - .55) / .15 : 0;
    torso.rotation.set(.12 + follow * .3, -swing * .75 + follow * .35, 0);
    head.rotation.set(.05, swing * .45 - follow * .2, 0);
    for (const [arm, side] of [[armL, -1], [armR, 1]]) {
      arm.a.rotation.set(-1.25 - swing * .75 + follow * .15, 0, -side * .36);
      arm.b.rotation.set(-.35 - swing * .85 + follow * .2, 0, 0);
    }
    legL.a.rotation.x = -.3; legL.b.rotation.x = .3; legR.a.rotation.x = .25; legR.b.rotation.x = .12; hips.position.y = .82 - follow * .05;
    if (t >= .68 && !struck) {
      struck = true; spray(); state.chops++; notch.visible = true; notch.scale.setScalar(.4 + state.chops * .09);
      notch.position.set(target.position.x + Math.sin(state.face + Math.PI) * .13, .74, target.position.z + Math.cos(state.face + Math.PI) * .13);
      if (state.chops >= 8) { state.fallT = 0; notch.visible = false; }
    }
    if (t < .2) struck = false;
  } else struck = false;

  // the tree shudders under each blow, then goes over
  if (state.fallT >= 0 && !felled.visible) {
    state.fallT += dt;
    const k = Math.min(1, state.fallT / 2.2), away = state.face;
    target.rotation.set(Math.cos(away) * k * k * 1.52, target.rotation.y, -Math.sin(away) * k * k * 1.52);
    if (state.fallT > 2.9) { target.visible = false; felled.visible = true; }
  } else {
    const shake = want && struck ? Math.sin(clock * 55) * .018 : 0;
    target.rotation.z = shake; target.rotation.x = 0;
  }
  for (let i = chips.length - 1; i >= 0; i--) {
    const m = chips[i], u = m.userData; u.life -= dt;
    if (m.position.y > .02) { u.v.y -= 9 * dt; m.position.addScaledVector(u.v, dt); m.rotation.x += dt * 9; m.rotation.z += dt * 7; } else m.position.y = .015;
    if (u.life < 0) { scene.remove(m); chips.splice(i, 1); }
  }

  // day and night
  state.night += ((state.wantNight ? 1 : 0) - state.night) * Math.min(1, dt * 2.5);
  const n = state.night, winter = state.season === 'winter', fall = state.season === 'fall';
  const day = new THREE.Color(winter ? 0xbac8d6 : fall ? 0xc3b49a : 0x9fbccb), dark = new THREE.Color(0x03060d);
  scene.background = day.lerp(dark, n); scene.fog.color.copy(scene.background);
  sun.intensity = (winter ? 2.1 : 3.4) * (1 - n) + .16 * n;
  sun.color.set(winter ? 0xeaf0ff : fall ? 0xffdca8 : 0xfff0d6).lerp(new THREE.Color(0x7d9cd8), n);
  hemi.intensity = (winter ? 1.3 : 1.9) * (1 - n) + .13 * n;
  renderer.toneMappingExposure = winter ? .88 : 1;
  const flick = 1 + Math.sin(clock * 13) * .08 + Math.sin(clock * 29) * .06;
  fireLight.intensity = (1.5 + n * 13) * flick;
  fireLight.position.x = Math.sin(clock * 9) * .03;
  torch.intensity = state.torch ? n * 34 : 0;
  pane.emissiveIntensity = n * 1.5;
  for (const f of flames) {
    const a = (clock * 1.4 + f.userData.a) % 1;
    f.position.set(f.userData.x * .35 * (1 - a), .16 + a * .75, f.userData.z * .35 * (1 - a));
    f.scale.setScalar((1 - a) * .55 + .06); f.material.opacity = (1 - a) * .85;
  }
  for (const p of smoke) {
    const a = (clock * .12 + p.userData.a) % 1;
    p.position.set(-W / 2 - .3 + a * 1.9 + Math.sin(a * 9 + clock) * .15, H + rise + .5 + a * 2.6, -2.9 - a * .4);
    p.scale.setScalar(.35 + a * 1.3); p.material.opacity = (1 - a) * .6 * (1 - n * .75);
  }
  if (flakes.visible) {
    const pos = flakes.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) { let y = pos.getY(i) - dt * .9; if (y < 0) y += 9; pos.setY(i, y); pos.setX(i, pos.getX(i) + Math.sin(clock + i) * dt * .12); }
    pos.needsUpdate = true;
    flakes.material.opacity = .85 - n * .55;
  }

  // see through whatever stands in front of you
  for (const t of trees) {
    const rx = t.x - state.x, rz = t.z - state.z, near = (rx + rz) * .707, side = Math.abs(rx - rz) * .707;
    const hide = near > .2 && near < 6 * t.s && side < 1.7 * t.s && !(t.g === target && (nearTree() || state.fallT >= 0));
    const marked = t.g === target && near > .2 && side < 1.5;
    if (!!t.hidden !== (hide || marked)) {
      t.hidden = hide || marked;
      t.g.traverse(o => { if (!o.isMesh) return; o.userData.solid = o.userData.solid || o.material; o.material = t.hidden ? ghost(o.userData.solid) : o.userData.solid; });
    }
  }
  const focus = new THREE.Vector3(state.x * .6, .9, state.z * .6 - .5);
  camera.position.copy(focus).addScaledVector(camDir, 40); camera.lookAt(focus);
  $('hint').textContent = felled.visible ? 'Down it goes. Press T to stand the tree back up.' : state.fallT >= 0 ? 'Timber!' : nearTree() ? `Hold Space to chop (${state.chops}/8)` : 'Walk to the marked maple on the right and chop it down.';
  marker.visible = !felled.visible && state.fallT < 0;
  marker.material.opacity = .45 + Math.sin(clock * 3) * .2;
}
function easeOut(x) { return 1 - (1 - x) * (1 - x); }
const marker = new THREE.Mesh(new THREE.RingGeometry(.5, .57, 40), new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, depthWrite: false }));
marker.rotation.x = -Math.PI / 2; marker.position.set(3.9, .02, 2.8); scene.add(marker);

setSeason('summer');
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (!window.sample.paused) { step(dt); renderer.render(scene, camera); }
  requestAnimationFrame(frame);
}
// lets a test drive the scene at its own pace
window.sample = { state, setSeason, paused: false, run(sec) { for (let i = 0; i < sec * 30; i++) step(1 / 30); renderer.render(scene, camera); }, key(k, v) { keys[k] = v; } };
requestAnimationFrame(frame);
$('loading').hidden = true;
