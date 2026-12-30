// The camera, lights, weather and the loop that keeps the 3D scene matching the game state.
import { THREE, U, T, std, mesh, B, C } from './kit.js';
import * as N from './nature.js';
import * as Stru from './structures.js';
import * as A from './actors.js';

const H = window.H, CH = N.CH;
const view = H.view = { hover: null, zoom: 1, low: false };
let renderer, scene, camera, canvas, sun, hemi, torch, torchAim, man, bar, hoverMark, targetMark;
let land = null, lastT = 0, clock = 0, face = 0, last = null, weather, rain, seasonKey = '', roofKey = '', falls = [], chips = [], frames = 0, slow = 0;
const chunks = new Map(), buildings = new Map(), cars = [], animals = new Map(), points = [];
let home = null, roofs = null, plots = null, plotKey = '';
const dirty = new Set();
const camDir = new THREE.Vector3(1, .82, 1).normalize();
const lerpAngle = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

const drop = obj => { if (!obj) return; scene.remove(obj); obj.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.isMesh && o.geometry && !o.userData.keep) o.geometry.dispose && !o.isInstancedMesh && o.geometry.dispose(); }); };

H.onFell = (x, y, sp) => { const t = N.loneTree(sp); t.position.set(x + .5, 0, y + .5); scene.add(t); falls.push({ t, age: 0, away: Math.atan2(x + .5 - H.S.x, y + .5 - H.S.y) }); };

function resize() {
  const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
  renderer.setPixelRatio(view.low ? 1 : Math.min(2, devicePixelRatio));
  renderer.setSize(w, h, false);
  const half = 6.8 * view.zoom * Math.max(1, h / w * .9), wide = half * w / h;
  Object.assign(camera, { left: -wide, right: wide, top: half, bottom: -half }); camera.updateProjectionMatrix();
}
view.setLow = low => { view.low = low; sun.castShadow = !low; if (points[0]) points[0].castShadow = !low; torch.castShadow = !low; resize(); };

H.initRender = function (cv) {
  canvas = cv;
  renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x101812);
  camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 200);
  hemi = new THREE.HemisphereLight(0xcfe3ff, 0x6b573c, 1.8);
  sun = new THREE.DirectionalLight(0xfff0d6, 3);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, far: 90 });
  sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
  scene.add(hemi, sun, sun.target);
  // a fixed set of lamps that move to wherever light is needed
  for (let i = 0; i < 6; i++) { const p = new THREE.PointLight(0xff9a45, 0, 14, 1.4); if (!i) { p.castShadow = true; p.shadow.mapSize.set(512, 512); p.shadow.bias = -.006; } scene.add(p); points.push(p); }
  torch = new THREE.SpotLight(0xeaf2ff, 0, 20, .46, .55, 1); torch.castShadow = true; torch.shadow.mapSize.set(1024, 1024); torch.shadow.bias = -.002;
  torchAim = new THREE.Object3D(); torch.target = torchAim; scene.add(torch, torchAim);
  man = A.person(); scene.add(man);
  const square = (color, opacity) => { const g = new THREE.RingGeometry(.6, .69, 4, 1, Math.PI / 4); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false })); m.renderOrder = 5; m.visible = false; scene.add(m); return m; };
  targetMark = square(0xffd34d, .9); hoverMark = square(0xffffff, .3);
  weather = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 4200 }, (_, i) => i % 3 === 1 ? Math.random() * 10 : (Math.random() - .5) * 34), 3)), new THREE.PointsMaterial({ color: 0xffffff, size: 3.2, sizeAttenuation: false, transparent: true, opacity: .85 }));
  const drops = []; for (let i = 0; i < 700; i++) { const x = (Math.random() - .5) * 34, y = Math.random() * 10, z = (Math.random() - .5) * 34; drops.push(x, y, z, x - .06, y - .45, z); }
  rain = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(drops, 3)), new THREE.LineBasicMaterial({ color: 0xaac4e6, transparent: true, opacity: .4 }));
  scene.add(weather, rain);
  bar = document.createElement('div'); bar.id = 'progress'; bar.hidden = true; bar.appendChild(document.createElement('i')); document.getElementById('hud').appendChild(bar);
  addEventListener('resize', resize); resize();
  addEventListener('wheel', e => { if (e.target !== canvas) return; view.zoom = Math.max(.6, Math.min(1.9, view.zoom * (e.deltaY > 0 ? 1.1 : .9))); resize(); }, { passive: true });
  // notice changes to the world
  const setThing = H.setThing, setCell = H.setCell;
  H.setThing = (x, y, v) => { setThing(x, y, v); dirty.add(`c${Math.floor(x / CH)},${Math.floor(y / CH)}`); };
  H.setCell = (x, y, c) => {
    const old = H.cell(x, y), b = (c && c.b !== undefined) ? c.b : old && old.b;
    setCell(x, y, c);
    dirty.add(b !== undefined ? 'b' + b : 'home'); dirty.add(`c${Math.floor(x / CH)},${Math.floor(y / CH)}`);
  };
};

const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), ptr = new THREE.Vector2(), hit = new THREE.Vector3();
H.toWorld = function (px, py) {
  ptr.set(px / canvas.clientWidth * 2 - 1, -py / canvas.clientHeight * 2 + 1); ray.setFromCamera(ptr, camera);
  return ray.ray.intersectPlane(plane, hit) ? [hit.x, hit.z] : [0, 0];
};

function reset() {
  for (const c of chunks.values()) { drop(c.ground); drop(c.scenery); }
  for (const b of buildings.values()) drop(b.group);
  for (const v of animals.values()) scene.remove(v);
  for (const c of cars) scene.remove(c);
  drop(home && home.group); drop(roofs); drop(plots);
  chunks.clear(); buildings.clear(); animals.clear(); cars.length = 0; home = roofs = plots = null; seasonKey = plotKey = roofKey = ''; dirty.clear(); falls.forEach(f => scene.remove(f.t)); falls = [];
}

// build what is near, throw away what is far
function stream() {
  const S = H.S, key = [H.month(), Math.round(S.snow * 6), H.high() <= 34].join();
  const changed = key !== seasonKey; seasonKey = key;
  if (changed) N.seasonMaterials();
  const pcx = Math.floor(S.x / CH), pcy = Math.floor(S.y / CH), want = new Set();
  let built = 0;
  const near = [];
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    const cx = pcx + dx, cy = pcy + dy;
    if (cx < 0 || cy < 0 || cx * CH >= H.N || cy * CH >= H.N) continue;
    const d = Math.hypot((cx + .5) * CH - S.x, (cy + .5) * CH - S.y);
    if (d < 38) near.push([d, cx, cy]);
  }
  for (const [d, cx, cy] of near.sort((a, b) => a[0] - b[0])) {
    const id = `c${cx},${cy}`; want.add(id);
    let c = chunks.get(id);
    if (!c) chunks.set(id, c = { ground: null, scenery: null, stale: true });
    if (changed || dirty.has(id)) c.stale = true;
    // spread the work over frames, nearest first
    if (c.stale && (built < 2 || d < 14)) {
      drop(c.ground); drop(c.scenery);
      c.ground = N.ground(cx, cy); c.scenery = N.scenery(cx, cy); scene.add(c.ground, c.scenery); c.stale = false; built++;
    }
  }
  for (const [id, c] of chunks) if (!want.has(id)) { drop(c.ground); drop(c.scenery); chunks.delete(id); }

  H.land.buildings.forEach(b => {
    const d = Math.hypot(b.x + b.w / 2 - S.x, b.y + b.h / 2 - S.y), id = 'b' + b.id;
    let have = buildings.get(b.id);
    if (d > 44) { if (have) { drop(have.group); buildings.delete(b.id); } return; }
    if (d > 38 || (have && !dirty.has(id) && !changed)) return;
    if (have) drop(have.group);
    const tiles = [];
    for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) { const c = H.cell(x, y); if (c) tiles.push([x, y, c]); }
    have = Stru.structure(tiles, b); const roof = Stru.townRoof(b); have.sign = roof.userData.sign; have.group.add(roof); scene.add(have.group); buildings.set(b.id, have);
  });

  if (!home || dirty.has('home') || changed) {
    if (home) drop(home.group);
    const tiles = [];
    for (const [k, c] of H.land.cells) if (c.b === undefined) tiles.push([k % H.N, (k / H.N) | 0, c]);
    home = Stru.structure(tiles, null); scene.add(home.group);
    roofKey = '';
  }
  const rk = Object.keys(S.roofs).join() + changed;
  if (rk !== roofKey) { roofKey = rk; drop(roofs); roofs = Stru.homeRoofs(); scene.add(roofs); }
  dirty.clear();

  const pk = JSON.stringify([S.plots.map(p => [p.x, p.y, p.crop, p.dead, Math.round(p.age), p.wet > 0, p.weeds > .5]), S.snares.map(s => [s.x, s.y, s.catch]), Math.round(S.snow * 3)]);
  if (pk !== plotKey) { plotKey = pk; drop(plots); plots = garden(); scene.add(plots); }
}

function garden() {
  const S = H.S, g = new THREE.Group(), geo = [];
  for (const p of S.plots) {
    const x = p.x + .5, z = p.y + .5;
    geo.push(B(.94, .08, .94, S.snow > .4 ? '#d5dde0' : p.wet > 0 ? '#4a372a' : '#705540', x, .03, z));
    for (let i = -1; i <= 1; i++) geo.push(C(.07, .07, .9, p.wet > 0 ? '#3e2e22' : '#60472f', x + i * .3, .07, z, Math.PI / 2));
    if (!p.crop) continue;
    const grown = Math.min(1, p.age / H.CROPS[p.crop].grow), leaf = p.dead ? '#8a7248' : p.crop === 'corn' ? '#7fa83f' : p.crop === 'kale' ? '#2f6b4a' : '#5b9440';
    const tall = { corn: 1.2, squash: .2, peas: .7, beans: .7, carrots: .3, kale: .45, potatoes: .4 }[p.crop];
    for (const dx of [-.3, 0, .3]) for (const dz of [-.25, .25]) {
      const h = .06 + grown * tall, r = .05 + grown * (p.crop === 'squash' ? .17 : .09);
      geo.push(C(.012, .018, h, leaf, x + dx, .08 + h / 2, z + dz));
      for (let i = 0; i < 4; i++) geo.push(B(r * 2, .012, r * .9, leaf, x + dx + Math.cos(i * 1.6) * r * .7, .1 + h * (.35 + i * .2), z + dz + Math.sin(i * 1.6) * r * .7, 0, -i * 1.6, .3));
      if (grown >= 1 && !p.dead) geo.push(B(.07, .07, .07, p.crop === 'squash' ? '#e08a2c' : p.crop === 'carrots' ? '#e06a2c' : '#e8d36a', x + dx + .06, .12 + h * .3, z + dz + .05));
    }
    if (p.weeds > .5) for (let i = 0; i < 9; i++) geo.push(C(.004, .012, .2, '#8fae58', x + Math.sin(i * 2.3) * .4, .16, z + Math.cos(i * 3.1) * .4));
  }
  for (const s of S.snares) {
    const x = s.x + .5, z = s.y + .5;
    geo.push(C(.025, .03, .45, '#6d523c', x + .2, .2, z, 0, 0, -.25));
    for (let i = 0; i < 12; i++) geo.push(B(.075, .012, .012, '#d8d2c2', x + Math.cos(i / 2) * .13, .2 + Math.sin(i / 2) * .13, z, 0, 0, i / 2 + 1.57));
    if (s.catch) geo.push(B(.3, .16, .18, '#8d7a64', x, .1, z), B(.09, .09, .09, '#ffd34d', x, .8, z));
  }
  if (geo.length) g.add(mesh(geo));
  return g;
}

function lights(dt, dark, sh) {
  const S = H.S, sources = [];
  const wood = H.woodTotal() > 0, flick = 1 + Math.sin(clock * 13) * .07 + Math.sin(clock * 29) * .05;
  if (wood) for (const [type, color, power, height] of [['fire', 0xff8a33, 16, .8], ['hearth', 0xff8a33, 11, .7], ['stove', 0xff7a28, 6, .7], ['smoker', 0xff8a33, 4, .4]]) for (const o of H.objects(type)) sources.push({ x: o.x + .5, z: o.y + .5, color, power: power * flick * (.12 + dark * .88), height });
  if (S.charge > 0 && dark > .1) for (const o of H.objects('lamp')) sources.push({ x: o.x + .5, z: o.y + .5, color: 0xffe6b0, power: 18 * dark, height: 1.5 });
  const hand = H.handLight();
  if (hand === 'lantern' && dark > .1 && S.driving < 0) sources.push({ x: S.x + .2, z: S.y + .2, color: 0xffc457, power: 14 * dark * flick, height: 1.1, first: -1 });
  // a faint glow so you can always make yourself out
  sources.push({ x: S.x + .5, z: S.y + .5, color: 0x6f86b8, power: 1.1 * dark, height: 1.6 });
  sources.sort((a, b) => (a.first || Math.hypot(a.x - S.x, a.z - S.y)) - (b.first || Math.hypot(b.x - S.x, b.z - S.y)));
  points.forEach((p, i) => { const s = sources[i]; if (!s) { p.intensity = 0; return; } p.position.set(s.x, s.height, s.z); p.color.setHex(s.color); p.intensity = s.power; });
  const driving = S.driving >= 0;
  torch.intensity = dark > .1 && (driving || hand === 'flashlight') ? (driving ? 70 : 36) * dark : 0;
  torch.angle = driving ? .55 : .44; torch.distance = driving ? 28 : 18;
  torch.position.set(S.x + Math.sin(face) * (driving ? 1.3 : .35), driving ? .9 : 1.25, S.y + Math.cos(face) * (driving ? 1.3 : .35));
  torchAim.position.set(S.x + Math.sin(face) * 6, .1, S.y + Math.cos(face) * 6);
  Stru.windowLight.emissiveIntensity = !sh.roof && S.charge > 0 && H.objects('lamp').length ? dark * 1.4 : 0;
}

H.draw = function (now) {
  const S = H.S;
  if (!renderer) return;
  const dt = Math.min(.05, (now - lastT) / 1000 || 0); lastT = now; clock += dt;
  if (!S) return;
  if (H.land !== land) { reset(); land = H.land; face = Math.PI / 4; last = null; }
  U.uPlayer.value.set(S.x, S.y);
  stream();

  // which way you face
  const driving = S.driving >= 0, w = H.work;
  if (last && Math.hypot(S.x - last[0], S.y - last[1]) > .001 && Math.hypot(S.x - last[0], S.y - last[1]) < 2) face = lerpAngle(face, Math.atan2(S.x - last[0], S.y - last[1]), Math.min(1, dt * 14));
  const anim = w ? w.anim : null;
  if (w && anim !== 'read' && anim !== 'sleep' && Math.hypot(w.x + .5 - S.x, w.y + .5 - S.y) > .2) face = lerpAngle(face, Math.atan2(w.x + .5 - S.x, w.y + .5 - S.y), Math.min(1, dt * 10));
  last = [S.x, S.y];
  man.visible = !driving;
  man.position.set(S.x, H.cell(Math.floor(S.x), Math.floor(S.y))?.f ? .04 : 0, S.y); man.rotation.y = face;
  if (anim === 'sleep') man.position.set(w.x + .5, H.cell(w.x, w.y)?.obj ? .42 : .02, w.y + .5), man.rotation.y = Math.PI / 2;
  const blow = man.userData.pose(dt, clock, anim, H.walking);

  // chips and dirt from the work
  const chipColor = { chop: 0xe0bd85, split: 0xe0bd85, saw: 0xe3c798, dig: 0x6e543a, hammer: 0xffd98a }[anim];
  if (w && chipColor && (blow || ((anim === 'saw' || anim === 'dig') && Math.random() < dt * 9))) {
    for (let i = 0; i < (blow ? 11 : 3); i++) {
      const m = new THREE.Mesh(chipGeo, chipMats[chipColor] || (chipMats[chipColor] = std({ color: chipColor })));
      const tx = w.x + .5, tz = w.y + .5; m.position.set(tx + (S.x - tx) * .2, anim === 'chop' ? .8 : .25, tz + (S.y - tz) * .2);
      m.userData = { v: new THREE.Vector3((Math.random() - .5) * 2.4, 1 + Math.random() * 2, (Math.random() - .5) * 2.4), life: 2.5 };
      scene.add(m); chips.push(m);
    }
  }
  for (let i = chips.length - 1; i >= 0; i--) {
    const m = chips[i], u = m.userData; u.life -= dt;
    if (m.position.y > .02) { u.v.y -= 9 * dt; m.position.addScaledVector(u.v, dt); m.rotation.x += dt * 9; m.rotation.z += dt * 7; } else m.position.y = .015;
    if (u.life < 0) { scene.remove(m); chips.splice(i, 1); }
  }
  U.uShake.value.set(w ? w.x + .5 : -99, w ? w.y + .5 : -99, anim === 'chop' || anim === 'saw' ? Math.sin(clock * 55) * .004 : 0);
  U.uTarget.value.set(H.target ? H.target[0] + .5 : -99, H.target ? H.target[1] + .5 : -99);
  for (let i = falls.length - 1; i >= 0; i--) {
    const f = falls[i]; f.age += dt;
    const k = Math.min(1, f.age / 1.8);
    f.t.rotation.set(Math.cos(f.away) * k * k * 1.5, 0, -Math.sin(f.away) * k * k * 1.5);
    if (f.age > 2.5) { scene.remove(f.t); falls.splice(i, 1); }
  }

  // cut away the building you are in
  const sh = H.shelter(), cut = U.uCut.value, here = H.cell(Math.floor(S.x), Math.floor(S.y));
  cut.set(1, 1, 0, 0);
  if (here && here.b !== undefined) { const b = H.land.buildings[here.b]; cut.set(b.x - .8, b.y - .8, b.x + b.w + .8, b.y + b.h + .8); }
  else if (sh.room) { const xs = sh.room.tiles.map(k => k % H.N), ys = sh.room.tiles.map(k => (k / H.N) | 0); cut.set(Math.min(...xs) - 1.6, Math.min(...ys) - 1.6, Math.max(...xs) + 2.6, Math.max(...ys) + 2.6); }

  for (const [id, b] of buildings) if (b.sign) b.sign.visible = !(here && here.b === id);

  // doors swing open as you come up to them
  for (const set of [home, ...buildings.values()]) {
    if (!set) continue;
    for (const d of set.doors) { const open = !d.cell.locked && Math.hypot(d.x - S.x, d.z - S.y) < 1.5; d.leaf.rotation.y = lerpAngle(d.leaf.rotation.y, d.base + (open ? 1.7 : 0), Math.min(1, dt * 8)); }
    for (const e of set.live) if (Math.hypot(e.x - S.x, e.z - S.y) < 30) e.f.userData.update(clock, Math.hypot(e.x - S.x, e.z - S.y) < 2);
  }
  S.cars.forEach((v, i) => {
    let g = cars[i];
    if (!g) { g = cars[i] = A.car(v); scene.add(g); g.rotation.y = [Math.PI / 2, 0, -Math.PI / 2, Math.PI][v.dir]; }
    g.visible = Math.hypot(v.x - S.x, v.y - S.y) < 40;
    g.position.set(v.x, 0, v.y); g.rotation.y = lerpAngle(g.rotation.y, [Math.PI / 2, 0, -Math.PI / 2, Math.PI][v.dir], Math.min(1, dt * 9));
    g.userData.lamps.visible = S.driving === i && H.isDark();
  });
  if (driving) face = cars[S.driving].rotation.y;
  for (const a of H.animals) {
    let g = animals.get(a);
    if (!g) { g = A.animal(a.type); animals.set(a, g); scene.add(g); }
    g.userData.pose(dt, a.moving);
    g.position.x = a.x; g.position.z = a.y;
    if (a.moving) g.rotation.y = lerpAngle(g.rotation.y, Math.atan2(a.dx, a.dy), Math.min(1, dt * 8));
  }
  for (const [a, g] of animals) if (!H.animals.includes(a)) { scene.remove(g); animals.delete(a); }

  // sun, sky and night
  const [rise, set] = H.daylight(), h = S.hour;
  const dark = Math.max(0, Math.min(1, h < rise ? (rise - h) * .9 : h > set ? (h - set) * .8 : 0));
  const dayFrac = Math.max(0, Math.min(1, (h - rise) / (set - rise))), arc = Math.sin(dayFrac * Math.PI), season = H.season();
  const dull = S.weather === 'clear' ? 0 : S.weather === 'cloudy' ? .45 : .65, low = 1 - Math.min(1, arc * 1.6);
  sun.position.set(S.x - 16 + dayFrac * 10, 9 + arc * 17, S.y + 14 - dayFrac * 20); sun.target.position.set(S.x, 0, S.y);
  sun.color.set(season === 3 ? 0xeaf0ff : season === 2 ? 0xffdca8 : 0xfff0d6).lerp(tmp.set(0xff9a55), low * .6).lerp(tmp.set(0x7d9cd8), dark);
  sun.intensity = (season === 3 ? 2.1 : 3.2) * (1 - dark) * (1 - dull * .7) * (.55 + .45 * arc) + .07 * dark;
  hemi.intensity = (season === 3 ? 1.3 : 1.8) * (1 - dark) * (1 - dull * .15) + .06 * dark;
  hemi.color.set(dull ? 0xc8d2dc : 0xcfe3ff);
  scene.background.set(season === 3 ? 0xbac8d6 : 0x9fbccb).lerp(tmp.set(0x02040a), dark);
  renderer.toneMappingExposure = S.snow > .5 ? .86 : 1;
  lights(dt, dark, sh);

  // weather follows you, but not indoors
  const snowing = S.weather === 'snow' || S.weather === 'blizzard';
  weather.visible = snowing && !sh.roof; rain.visible = S.weather === 'rain' && !sh.roof;
  if (weather.visible) {
    const pos = weather.geometry.attributes.position, fast = S.weather === 'blizzard' ? 4 : 1;
    for (let i = 0; i < pos.count; i++) { let y = pos.getY(i) - dt * .9 * fast; if (y < 0) y += 10; pos.setY(i, y); let x = pos.getX(i) + Math.sin(clock + i) * dt * .12 + (fast > 1 ? dt * 5 : 0); if (x > 17) x -= 34; pos.setX(i, x); }
    pos.needsUpdate = true; weather.position.set(S.x, 0, S.y); weather.material.opacity = .85 - dark * .6;
  }
  if (rain.visible) { rain.position.set(S.x, -((clock * 11) % 3), S.y); rain.material.opacity = .4 - dark * .25; }

  const mark = (m, t) => { m.visible = !!t; if (t) m.position.set(t[0] + .5, .09, t[1] + .5); };
  mark(targetMark, H.target); mark(hoverMark, view.hover);

  focus.set(S.x, .9, S.y);
  camera.position.copy(focus).addScaledVector(camDir, 45); camera.lookAt(focus);
  if (w && w.progress !== null) {
    tmp3.set(S.x, 2.25, S.y).project(camera);
    bar.hidden = false; bar.style.left = `${(tmp3.x + 1) / 2 * canvas.clientWidth}px`; bar.style.top = `${(1 - tmp3.y) / 2 * canvas.clientHeight}px`; bar.firstChild.style.width = `${w.progress * 100}%`;
  } else bar.hidden = true;
  renderer.render(scene, camera);
  H.stats = renderer.info.render;

  // drop the expensive effects if this computer cannot keep up
  if (!view.low && !view.chosen && !document.hidden) {
    frames++; if (dt >= .042) slow++;
    if (frames >= 150) { if (slow > 100) { view.setLow(true); H.note('Graphics set to low to keep things smooth. Press V to change.', 'warn'); if (H.onGraphics) H.onGraphics(); } frames = slow = 0; }
  }
};
const focus = new THREE.Vector3(), tmp = new THREE.Color(), tmp3 = new THREE.Vector3(), chipGeo = new THREE.BoxGeometry(.05, .016, .032), chipMats = {};
