// Walls, doors, windows, floors, roofs and everything you put in or around a building.
import { THREE, mergeGeometries, T, patch, std, paint, paintCut, glowMat, mesh, B, C, S, D, part } from './kit.js';
import { label } from './nature.js';

const H = window.H, WALL = 2.1, TH = .2;
const surf = (canvas, color) => patch(std({ map: T.tex(canvas), color: color || 0xffffff, side: THREE.DoubleSide }), { cut: 'wall' });
const logTex = T.bark('log'), clap = T.siding('clap');
const MATS = {
  log: surf(logTex), frame: surf(T.planks(), 0xffe2bd), brick: surf(T.siding('brick')), shop: surf(T.siding('stucco'), 0xe0d2bc),
  clap0: surf(clap, 0xeee8da), clap1: surf(clap, 0xaec4d6), clap2: surf(clap, 0xdac4a0), clap3: surf(clap, 0xbac9a4), clap4: surf(clap, 0xd2a9a0),
};
const floorMat = std({ map: T.tex(T.planks()), color: 0xffffff }), poleMat = std({ map: T.tex(T.planks()), color: 0xb59a80 }), footMat = std({ color: 0x77746b, roughness: 1 });
const roofMats = [0x9a8a80, 0x8a93a6, 0xb06a5c, 0x6f9a80, 0xa89078].map(c => patch(std({ map: T.tex(T.shingles(false), 1, 1), color: c, side: THREE.DoubleSide }), { cut: 'roof' }));
const snowRoof = patch(std({ map: T.tex(T.shingles(true)), side: THREE.DoubleSide }), { cut: 'roof' });
const glass = patch(std({ color: 0x23323f, roughness: .1, metalness: .5, side: THREE.DoubleSide, emissive: 0xffb24a, emissiveIntensity: 0 }), { cut: 'wall' });
const lit = glass.clone(); lit.onBeforeCompile = glass.onBeforeCompile; lit.customProgramCacheKey = glass.customProgramCacheKey;
export const windowLight = lit;

const flameTex = T.tex(T.glow('rgba(255,245,190,1)', 'rgba(255,120,20,.75)'));
const flameMat = new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
function flames(n, spread, rise, size) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) g.add(new THREE.Sprite(flameMat));
  g.userData.update = t => {
    g.visible = H.woodTotal() > 0;
    g.children.forEach((s, i) => { const a = (t * 1.5 + i / n) % 1; s.position.set(Math.sin(i * 5) * spread * (1 - a), a * rise, Math.cos(i * 7) * spread * (1 - a)); s.scale.setScalar((1 - a) * size + .03); });
  };
  return g;
}

// uv that follows real size, so textures do not stretch
function slab(w, h, d, x, y, z) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, pos = g.attributes.position;
  g.translate(x, y, z);
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
    const k = f * 4 + i, px = pos.getX(k), py = pos.getY(k), pz = pos.getZ(k);
    uv.setXY(k, (f < 2 ? pz : px) / 1.6, (f === 2 || f === 3 ? pz : py) / 1.6);
  }
  return g;
}
const push = (map, key, g) => (map.get(key) || map.set(key, []).get(key)).push(g);

const isWall = (x, y) => { const c = H.cell(x, y); return !!(c && c.w); };
const floorOf = (x, y) => { const c = H.cell(x, y); return c && c.f && !c.w ? c.f : null; };

// round logs laid one on another, with their sawn ends showing
const endMat = patch(std({ map: T.tex(T.endGrain()) }), { cut: 'wall' });
const ROW = .235;
function logs(lists, alongX, x, z, from, to, y0, y1) {
  const len = to - from, mid = (from + to) / 2, shift = alongX ? 0 : ROW / 2;
  for (let i = 0; i < 10; i++) {
    const y = .12 + i * ROW + shift;
    if (y < y0 || y > y1) continue;
    const rad = .128 + ((i * 7 + Math.abs(Math.round(x * 3 + z * 5))) % 3) * .005;
    const body = new THREE.CylinderGeometry(rad, rad, len, 9, 1, true);
    const ends = [1, -1].map(s => { const c = new THREE.CircleGeometry(rad, 9); c.rotateX(-s * Math.PI / 2); c.translate(0, s * len / 2, 0); return c; });
    for (const g of [body, ...ends]) {
      if (alongX) g.rotateZ(Math.PI / 2); else g.rotateX(Math.PI / 2);
      g.translate(x + (alongX ? mid : 0), y, z + (alongX ? 0 : mid));
      push(lists, g === body ? MATS.log : endMat, g);
    }
  }
}

// ------------------------------------------------------------ furniture
const WOOD = '#8d6b45', DARK = '#5f4630', METAL = '#8d9499', BLACK = '#2a2b2e', STONE = '#85827a';
const BOOK = ['#c8453a', '#3f79a8', '#d8b044', '#57995c', '#e6ddc8', '#8d65a8'];
export function furniture(o, facing) {
  const g = new THREE.Group(), geo = [], add = (...p) => geo.push(...p);
  const ups = [];
  switch (o.t) {
    case 'shelf':
      for (const y of [.35, .8, 1.25]) add(B(.86, .05, .42, WOOD, 0, y, 0));
      add(B(.05, 1.3, .42, DARK, -.43, .65, 0), B(.05, 1.3, .42, DARK, .43, .65, 0));
      if (!o.done) for (let i = 0; i < 9; i++) { const h = .14 + (i % 3) * .06; add(i % 2 ? C(.07, .07, h, BOOK[i % 6], -.28 + (i % 3) * .28, .37 + Math.floor(i / 3) * .45 + h / 2, 0) : B(.18, h, .18, BOOK[(i + 2) % 6], -.28 + (i % 3) * .28, .37 + Math.floor(i / 3) * .45 + h / 2, 0)); }
      break;
    case 'cupboard': add(B(.8, .85, .5, '#a8896a', 0, .43, 0), B(.86, .06, .56, DARK, 0, .88, 0), B(.02, .6, .02, DARK, 0, .45, .26), S(.03, METAL, -.08, .5, .26, 6), S(.03, METAL, .08, .5, .26, 6)); break;
    case 'books':
      add(B(.96, 1.7, .08, DARK, 0, .85, -.18), B(.05, 1.7, .4, DARK, -.47, .85, 0), B(.05, 1.7, .4, DARK, .47, .85, 0), B(.96, .05, .4, DARK, 0, 1.7, 0));
      for (let row = 0; row < 4; row++) {
        add(B(.92, .04, .38, WOOD, 0, .08 + row * .4, 0));
        let x = -.42;
        for (let i = 0; x < .4; i++) { const w = .05 + ((i * 7 + row) % 4) * .012, h = .24 + ((i * 5 + row * 3) % 4) * .025; add(B(w, h, .26, BOOK[(i * 7 + row * 3) % 6], x + w / 2, .1 + row * .4 + h / 2, .02)); x += w + .006; }
      }
      if (o.topic) { const mark = mesh([D(.09, '#ffd34d', 0, 0, 0)], glowMat, false); mark.position.y = 2.1; ups.push(t => { mark.visible = !H.S.books[o.topic]; mark.position.y = 2.1 + Math.sin(t * 3) * .06; mark.rotation.y = t; }); g.add(mark); }
      break;
    case 'bed': case 'oldbed':
      add(B(.95, .22, .62, DARK, 0, .16, 0), B(.9, .14, .58, o.t === 'bed' ? '#5f7d48' : '#cfc8b8', 0, .33, 0), B(.2, .08, .46, '#efe9da', -.33, .43, 0), B(.05, .55, .62, DARK, -.48, .28, 0));
      if (o.t !== 'bed') add(B(.55, .06, .6, '#7a5a78', .17, .42, 0));
      break;
    case 'hearth': {
      for (let y = 0; y < 5; y++) for (let i = 0; i < 4; i++) { const x = -.36 + i * .24; if (y < 3 && (i === 1 || i === 2)) continue; add(D(.14, y % 2 ? STONE : '#72706a', x, .1 + y * .18, -.1, i + y)); }
      add(B(1, .08, .5, '#5d5b55', 0, .96, -.1), B(.5, .5, .08, '#141110', 0, .25, -.26));
      for (let y = 0; y < 9; y++) add(D(.14, y % 2 ? '#8d8a80' : '#77746b', -.08, 1.08 + y * .18, -.2, y), D(.14, '#66645c', .1, 1.1 + y * .18, -.2, y * 2));
      const f = flames(10, .16, .4, .34); f.position.set(0, .1, -.04); ups.push(f.userData.update); g.add(f); break; }
    case 'stove': {
      add(B(.55, .5, .45, BLACK, 0, .42, 0), B(.62, .05, .52, '#3c3d42', 0, .7, 0), C(.075, .075, 1.6, BLACK, 0, 1.5, -.1));
      for (const x of [-.22, .22]) for (const z of [-.17, .17]) add(C(.025, .035, .18, BLACK, x, .09, z));
      const ember = mesh([B(.22, .14, .02, '#ff8c2b', 0, .38, .235)], glowMat, false); ups.push(t => { ember.visible = H.woodTotal() > 0; }); g.add(ember); break; }
    case 'sink': add(B(.85, .75, .55, '#9d7a52', 0, .38, 0), B(.9, .08, .6, '#e8ebec', 0, .8, 0), C(.2, .16, .04, '#9aa6ad', 0, .85, .04), C(.025, .025, .32, METAL, 0, 1, -.2), B(.04, .04, .2, METAL, 0, 1.16, -.1)); break;
    case 'pump': {
      add(C(.32, .36, .16, STONE, 0, .08, 0, 0, 0, 0, 12), C(.09, .11, .9, '#8a2f28', 0, .6, 0), C(.04, .04, .26, '#8a2f28', .16, .85, 0, 0, 0, 1.3), C(.12, .12, .06, BLACK, 0, 1.07, 0));
      const arm = new THREE.Group(); arm.add(mesh([C(.025, .025, .62, BLACK, -.27, 0, 0, 0, 0, Math.PI / 2)])); arm.position.y = 1.06; g.add(arm);
      ups.push((t, near) => { arm.rotation.z = -.25 + (near && H.work && H.work.anim === 'pick' ? Math.sin(t * 9) * .4 : 0); }); break; }
    case 'barrel': {
      add(C(.3, .26, .75, '#8d6b45', 0, .38, 0, 0, 0, 0, 14), C(.31, .31, .04, BLACK, 0, .18, 0, 0, 0, 0, 14), C(.31, .31, .04, BLACK, 0, .6, 0, 0, 0, 0, 14));
      const water = mesh([C(.27, .27, .02, '#5fa8c4', 0, .76, 0, 0, 0, 0, 14)]); ups.push(() => { water.visible = H.S.tank > 0; }); g.add(water); break; }
    case 'panel': {
      add(C(.03, .03, .6, METAL, -.35, .3, -.2), C(.03, .03, .6, METAL, .35, .3, -.2), C(.03, .03, .25, METAL, -.35, .12, .25), C(.03, .03, .25, METAL, .35, .12, .25));
      const face = new THREE.Group(), cells = [B(.95, .04, .72, '#22375e', 0, 0, 0)];
      for (let i = -3; i <= 3; i++) cells.push(B(.012, .012, .7, '#9ab0d0', i * .13, .026, 0));
      for (let i = -1; i <= 1; i++) cells.push(B(.93, .012, .012, '#9ab0d0', 0, .027, i * .2));
      face.add(mesh(cells)); const snow = mesh([B(.96, .05, .73, '#e6ecf0', 0, .03, 0)]); face.add(snow);
      face.position.set(0, .45, .02); face.rotation.x = .55; g.add(face); ups.push(() => { snow.visible = H.S.snow > .25; }); break; }
    case 'battery': {
      for (let i = 0; i < 3; i++) add(B(.22, .3, .4, '#2f3338', -.25 + i * .25, .24, 0), C(.025, .025, .06, '#c9ced2', -.3 + i * .25, .42, 0), C(.025, .025, .06, '#b4453a', -.2 + i * .25, .42, 0));
      add(B(.86, .08, .48, WOOD, 0, .05, 0));
      const g1 = mesh([S(.045, '#7ee06a', .37, .42, .2, 8)], glowMat, false), g2 = mesh([S(.045, '#d9493f', .37, .42, .2, 8)], glowMat, false);
      g.add(g1, g2); ups.push(() => { g1.visible = H.S.charge > 4; g2.visible = !g1.visible; }); break; }
    case 'lamp': {
      add(C(.14, .18, .06, METAL, 0, .03, 0), C(.025, .025, 1.55, METAL, 0, .8, 0), C(.08, .2, .16, '#46564e', 0, 1.66, 0, 0, 0, 0, 12));
      const bulb = mesh([S(.09, '#fff0b8', 0, 1.55, 0)], glowMat, false); g.add(bulb); ups.push(() => { bulb.visible = H.S.charge > 0 && H.isDark(); }); break; }
    case 'fire': {
      for (let i = 0; i < 11; i++) add(D(.13, i % 3 ? STONE : '#9a968a', Math.cos(i / 11 * 6.28) * .4, .07, Math.sin(i / 11 * 6.28) * .4, i));
      for (let i = 0; i < 4; i++) add(C(.05, .06, .6, '#5a4332', 0, .11 + i * .015, 0, Math.PI / 2 - .25, i * .8, 0));
      const f = flames(14, .2, .7, .5); f.position.y = .16; ups.push(f.userData.update); g.add(f); break; }
    case 'woodshed': {
      for (const [x, z, h] of [[-.55, -.4, 1.5], [.55, -.4, 1.5], [-.55, .4, 1.2], [.55, .4, 1.2]]) add(C(.05, .06, h, DARK, x, h / 2, z));
      add(B(1.35, .07, 1.05, '#5b4634', 0, 1.42, 0, .34));
      const stack = new THREE.Group(), logs = [];
      for (let row = 0; row < 5; row++) for (let i = 0; i < 6; i++) { const m = mesh([C(.09, .09, .6, '#8a6440', 0, 0, 0, Math.PI / 2), C(.075, .075, .61, '#c99c66', 0, 0, 0, Math.PI / 2)]); m.position.set(-.45 + i * .18 + (row % 2) * .04, .1 + row * .17, 0); stack.add(m); logs.push(m); }
      g.add(stack); ups.push(() => { const n = Math.ceil(H.woodTotal() / 5); logs.forEach((m, i) => { m.visible = i < n; }); }); break; }
    case 'cellar': add(part(new THREE.SphereGeometry(.85, 16, 10, 0, 6.3, 0, 1.55), '#6f7f48', 0, -.12, -.1), B(.62, .62, .12, DARK, 0, .28, .66), B(.48, .52, .14, '#3a2a1c', 0, .26, .67), S(.035, METAL, .14, .28, .75, 6)); break;
    case 'smoker': case 'dryer': {
      add(C(.04, .05, 1.2, DARK, -.5, .6, 0), C(.04, .05, 1.2, DARK, .5, .6, 0), C(.035, .035, 1.15, WOOD, 0, 1.18, 0, 0, 0, Math.PI / 2), C(.03, .03, 1.1, WOOD, 0, .75, 0, 0, 0, Math.PI / 2));
      for (let i = 0; i < 6; i++) add(B(.07, .3, .04, o.t === 'smoker' ? '#9a4a36' : '#5b4fb5', -.36 + i * .145, 1.01, 0), B(.07, .22, .04, o.t === 'smoker' ? '#b98a6a' : '#b5574f', -.32 + i * .14, .62, 0));
      if (o.t === 'smoker') { const f = flames(6, .15, .3, .24); f.position.y = .08; ups.push(f.userData.update); g.add(f); } break; }
    case 'fence': add(C(.07, .09, 1.05, DARK, 0, .52, 0), C(.03, .03, 1, WOOD, 0, .85, 0, 0, 0, Math.PI / 2), C(.03, .03, 1, WOOD, 0, .5, 0, 0, 0, Math.PI / 2), C(.03, .03, 1, WOOD, 0, .85, 0, Math.PI / 2), C(.03, .03, 1, WOOD, 0, .5, 0, Math.PI / 2)); break;
    case 'deadfall': {
      add(C(.025, .025, .35, DARK, .2, .16, .1, 0, 0, -.4), B(.75, .14, .55, '#85867d', -.05, .26, 0, 0, 0, .34));
      const mark = mesh([D(.08, '#ffd34d', 0, .8, 0)], glowMat, false); g.add(mark); ups.push(() => { mark.visible = !!o.catch; }); break; }
  }
  if (geo.length) g.add(mesh(geo));
  g.rotation.y = facing || 0;
  g.userData.update = (t, near) => { for (const u of ups) u(t, near); };
  return g;
}

// which way a piece of furniture should turn: its back against a wall
function facing(x, y) {
  if (isWall(x, y - 1)) return 0;
  if (isWall(x - 1, y)) return Math.PI / 2;
  if (isWall(x + 1, y)) return -Math.PI / 2;
  if (isWall(x, y + 1)) return Math.PI;
  return 0;
}

// ------------------------------------------------------------ a set of tiles that belong together
// tiles: [[x, y, cell]]. town: the building record, or null for what you built yourself.
export function structure(tiles, town) {
  const group = new THREE.Group(), lists = new Map(), live = [], doors = [];
  const painted = [], windows = [];
  for (const [x, y, c] of tiles) {
    const cx = x + .5, cz = y + .5;
    // floor: whole tiles indoors, and only the indoor quarters under a wall
    if (c.f && !c.w) push(lists, c.f === 'plank' ? floorMat : poleMat, slab(1, .06, 1, cx, .01, cz));
    else if (c.w) for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
      const f = floorOf(x + dx, y) || floorOf(x, y + dy) || floorOf(x + dx, y + dy);
      if (f) push(lists, f === 'plank' ? floorMat : poleMat, slab(.5, .06, .5, cx + dx * .25, .01, cz + dy * .25));
    }
    if (c.w) {
      const mat = MATS[c.mat === 'clap' ? 'clap' + town.roof : c.mat || 'log'] || MATS.log;
      const arms = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => isWall(x + dx, y + dy));
      const alongX = arms.filter(a => a[0]).length >= arms.filter(a => a[1]).length;
      const isLog = mat === MATS.log;
      const piece = (from, to, y0, y1, m = mat, thick = TH) => { // a run of wall along this tile's main axis
        if (isLog) return logs(lists, alongX, cx, cz, from, to, y0, y1);
        const len = to - from, mid = (from + to) / 2;
        push(lists, m, slab(alongX ? len : thick, y1 - y0, alongX ? thick : len, cx + (alongX ? mid : 0), (y0 + y1) / 2, cz + (alongX ? 0 : mid)));
      };
      const post = () => push(lists, mat, slab(TH + .06, WALL, TH + .06, cx, WALL / 2, cz));
      const corner = !arms.length || (arms.some(a => a[0]) && arms.some(a => a[1]));
      for (const [dx, dy] of arms) if (c.w === 'wall' || (alongX ? !dx : !dy)) {
        // at a corner the logs run a little past each other
        const s = dx || dy, over = isLog && corner ? -.2 * s : 0;
        if (isLog) logs(lists, !!dx, cx, cz, Math.min(over, s * .5), Math.max(over, s * .5), 0, WALL);
        else push(lists, mat, slab(dx ? .5 : TH, WALL, dy ? .5 : TH, cx + dx * .25, WALL / 2, cz + dy * .25));
      }
      if (c.w === 'wall') { if (!arms.length || (!isLog && corner)) post(); }
      else if (c.w === 'window') {
        piece(-.5, .5, 0, .8); piece(-.5, .5, 1.65, WALL); piece(-.5, -.32, .8, 1.65); piece(.32, .5, .8, 1.65);
        windows.push([town ? glass : lit, slab(alongX ? .64 : .04, .85, alongX ? .04 : .64, cx, 1.225, cz)]);
        for (const [w, h, ox, oy] of [[.72, .07, 0, 1.68], [.8, .09, 0, .78], [.04, .85, 0, 1.22], [.64, .04, 0, 1.22]]) painted.push(B(alongX ? w : TH + .08, h, alongX ? TH + .08 : w, '#e3d9c4', cx + (alongX ? ox : 0), oy, cz + (alongX ? 0 : ox)));
      } else {
        piece(-.5, -.4, 0, WALL); piece(.4, .5, 0, WALL); piece(-.4, .4, 1.8, WALL);
        const leaf = new THREE.Group(), geos = [B(.78, 1.78, .07, '#6b4a30', .39, .89, 0), B(.6, .65, .09, '#5a3d28', .39, 1.3, 0), B(.6, .55, .09, '#5a3d28', .39, .48, 0), S(.045, '#c2a75e', .68, .92, .07, 8), S(.045, '#c2a75e', .68, .92, -.07, 8)];
        leaf.add(mesh(geos, paintCut)); leaf.position.set(cx - (alongX ? .39 : 0), 0, cz + (alongX ? 0 : .39)); if (!alongX) leaf.rotation.y = Math.PI / 2;
        group.add(leaf); doors.push({ leaf, cell: c, x: cx, z: cz, base: leaf.rotation.y });
      }
    }
    if (c.obj) {
      const f = furniture(c.obj, town || c.f ? facing(x, y) : 0);
      f.position.set(cx, c.f ? .04 : 0, cz); group.add(f); live.push({ f, x: cx, z: cz });
    }
  }
  for (const [mat, geos] of lists) { const m = new THREE.Mesh(mergeGeometries(geos), mat); m.castShadow = mat !== floorMat && mat !== poleMat; m.receiveShadow = true; group.add(m); }
  if (painted.length) group.add(mesh(painted, paintCut));
  for (const mat of [glass, lit]) { const g = windows.filter(w => w[0] === mat).map(w => w[1]); if (g.length) group.add(new THREE.Mesh(mergeGeometries(g), mat)); }
  return { group, live, doors };
}

// ------------------------------------------------------------ roofs
// A gable roof over a rectangle of tiles (x0..x1, y0..y1 are wall-centre coordinates)
export function gable(x0, y0, x1, y1, wallMat, roofIndex) {
  const g = new THREE.Group(), alongX = x1 - x0 >= y1 - y0;
  const len = (alongX ? x1 - x0 : y1 - y0) + .7, half = (alongX ? y1 - y0 : x1 - x0) / 2 + .42, rise = half * .55, slope = Math.atan2(rise, half), run = Math.hypot(rise, half);
  const mat = H.S.snow > .25 ? snowRoof : roofMats[roofIndex % roofMats.length];
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(slab(len, .09, run + .05, 0, 0, 0), mat);
    p.position.set(0, WALL + rise / 2, s * half / 2); p.rotation.x = s * slope; p.castShadow = p.receiveShadow = true; g.add(p);
  }
  g.add(mesh([C(.08, .08, len, '#4d3a2c', 0, WALL + rise + .03, 0, 0, 0, Math.PI / 2)], patchRoofPaint));
  const end = new THREE.Shape([new THREE.Vector2(-(half - .42), 0), new THREE.Vector2(half - .42, 0), new THREE.Vector2(0, rise - .12)]);
  for (const s of [-1, 1]) {
    const geo = new THREE.ShapeGeometry(end), uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 1.6, uv.getY(i) / 1.6);
    const m = new THREE.Mesh(geo, wallMat); m.position.set(s * (len / 2 - .35), WALL - .02, 0); m.rotation.y = s * Math.PI / 2; m.castShadow = true; g.add(m);
  }
  g.position.set((x0 + x1) / 2, 0, (y0 + y1) / 2);
  if (!alongX) g.rotation.y = Math.PI / 2;
  return g;
}
const patchRoofPaint = patch(std({ vertexColors: true }), { cut: 'roof' });
export function townRoof(b) {
  const g = gable(b.x + .5, b.y + .5, b.x + b.w - .5, b.y + b.h - .5, MATS[b.kind === 'home' ? 'clap' + b.roof : b.kind === 'library' || b.kind === 'pharmacy' ? 'brick' : 'shop'], b.kind === 'home' ? b.roof : b.kind === 'library' ? 3 : 1);
  if (b.kind !== 'home') { const l = label(b.name); l.position.set(b.door[0] + .5, 3.4, b.door[1] + .5); const out = new THREE.Group(); out.add(g, l); out.userData.sign = l; return out; }
  return g;
}
// roofs over the rooms you have built
export function homeRoofs() {
  const group = new THREE.Group(), left = new Set(Object.keys(H.S.roofs).map(Number)), N = H.N;
  while (left.size) {
    const first = left.values().next().value, todo = [first]; left.delete(first);
    for (let i = 0; i < todo.length; i++) for (const d of [1, -1, N, -N]) if (left.delete(todo[i] + d)) todo.push(todo[i] + d);
    const xs = todo.map(k => k % N), ys = todo.map(k => (k / N) | 0), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    if (todo.length === (x1 - x0 + 1) * (y1 - y0 + 1)) group.add(gable(x0 - .5, y0 - .5, x1 + 1.5, y1 + 1.5, MATS.log, 0));
    else {
      const mat = H.S.snow > .25 ? snowRoof : roofMats[0], cells = new Set();
      for (const k of todo) for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) cells.add(k + dx + dy * N);
      const m = new THREE.Mesh(mergeGeometries([...cells].map(k => slab(1.02, .1, 1.02, k % N + .5, WALL + .06, ((k / N) | 0) + .5))), mat); m.castShadow = true; group.add(m);
    }
  }
  return group;
}
