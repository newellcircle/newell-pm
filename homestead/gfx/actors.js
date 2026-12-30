// You, the animals and the cars.
import { THREE, std, paint, glowMat, mesh, B, C, S, D, part } from './kit.js';

const H = window.H;
const skin = std({ color: 0xd2a07a, roughness: .7 }), jacket = std({ color: 0x8c3b2e }), jeans = std({ color: 0x35435a }), boots = std({ color: 0x3a2a1e }), pack = std({ color: 0x5d5a3c }), cap = std({ color: 0x2f4a3c }), hair = std({ color: 0x3f2a1a });
const M = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; };
const box = (w, h, d, mat, x, y, z) => M(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
const capsule = (r, len, mat, y) => M(new THREE.CapsuleGeometry(r, len, 4, 10), mat, 0, y, 0);
const joint = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

export function person() {
  const man = new THREE.Group(), body = joint(man, 0, 0, 0), hips = joint(body, 0, .86, 0);
  hips.add(box(.32, .17, .2, jeans, 0, 0, 0), box(.34, .05, .22, boots, 0, .08, 0));
  const torso = joint(hips, 0, .06, 0), chest = capsule(.17, .27, jacket, .3); chest.scale.set(1.12, 1, .78); torso.add(chest);
  torso.add(box(.3, .36, .16, pack, 0, .34, -.19), box(.26, .1, .18, pack, 0, .14, -.2), box(.04, .4, .02, pack, -.12, .34, .135), box(.04, .4, .02, pack, .12, .34, .135));
  const head = joint(torso, 0, .63, 0), hat = M(new THREE.SphereGeometry(.134, 20, 12, 0, 6.3, 0, 1.5), cap, 0, .085, -.004), brim = box(.15, .02, .1, cap, 0, .1, .14);
  head.add(M(new THREE.SphereGeometry(.125, 20, 16), skin, 0, .06, 0), hat, brim, M(new THREE.SphereGeometry(.128, 16, 12, 0, 6.3, 1.2, 1.3), hair, 0, .055, -.018), box(.022, .022, .01, boots, -.042, .07, .119), box(.022, .022, .01, boots, .042, .07, .119), box(.03, .045, .035, skin, 0, .035, .125));
  const limb = (parent, x, y, up, low, rad, m1, m2, end) => {
    const a = joint(parent, x, y, 0); a.add(capsule(rad, up - rad, m1, -up / 2));
    const b = joint(a, 0, -up, 0); b.add(capsule(rad * .85, low - rad, m2, -low / 2));
    const e = joint(b, 0, -low, 0); e.add(end); return { a, b, e };
  };
  const armL = limb(torso, -.255, .49, .29, .28, .062, jacket, jacket, M(new THREE.SphereGeometry(.052), skin));
  const armR = limb(torso, .255, .49, .29, .28, .062, jacket, jacket, M(new THREE.SphereGeometry(.052), skin));
  const legL = limb(hips, -.1, -.05, .39, .38, .082, jeans, jeans, box(.13, .11, .25, boots, 0, 0, .05));
  const legR = limb(hips, .1, -.05, .39, .38, .082, jeans, jeans, box(.13, .11, .25, boots, 0, 0, .05));

  // tools, held in the right hand
  const tool = geos => { const g = new THREE.Group(); g.add(mesh(geos)); g.rotation.x = -Math.PI / 2; g.visible = false; armR.e.add(g); return g; };
  const handle = (len) => C(.018, .022, len, '#a4784a', 0, -len / 2 + .06, 0);
  const tools = {
    axe: tool([handle(.72), B(.035, .13, .2, '#aab2b8', 0, -.62, .07)]),
    hammer: tool([handle(.36), B(.06, .06, .17, '#8d9499', 0, -.3, .01)]),
    hoe: tool([handle(.95), B(.16, .03, .11, '#8d9499', 0, -.88, .06)]),
    saw: tool([B(.04, .1, .06, '#8d6b45', 0, 0, 0), B(.012, .55, .12, '#c6ccd0', 0, -.3, .02)]),
    rod: tool([C(.008, .02, 1.5, '#8d6b45', 0, -.65, 0), C(.002, .002, .8, '#dfe6ea', 0, -1.4, .3, -1.1)]),
    book: tool([B(.22, .02, .15, '#7a3f30', -.06, -.05, .04), B(.2, .024, .13, '#efe6cf', -.06, -.045, .045)]),
    pot: tool([C(.09, .07, .1, '#2a2b2e', 0, -.1, .02), C(.082, .082, .01, '#6b5a40', 0, -.05, .02)]),
  };
  const lantern = new THREE.Group(); lantern.add(mesh([C(.06, .06, .03, '#3a3d42', 0, -.06, 0), C(.06, .06, .03, '#3a3d42', 0, -.2, 0)]), mesh([C(.045, .045, .11, '#ffc457', 0, -.13, 0)], glowMat, false)); armL.e.add(lantern);
  const flash = mesh([C(.03, .025, .18, '#3a3d42', 0, -.02, .08, Math.PI / 2)]); armL.e.add(flash);

  let phase = 0, walkAmt = 0;
  const easeOut = x => 1 - (1 - x) * (1 - x);
  // anim: what you are doing; returns true on the frame a blow lands
  let struck = false;
  man.userData.pose = (dt, t, anim, walking) => {
    walkAmt += ((walking && !anim ? 1 : 0) - walkAmt) * Math.min(1, dt * 9);
    if (walking) phase += dt * 8.5;
    const w = walkAmt, s = Math.sin(phase), breathe = Math.sin(t * 1.8);
    body.position.set(0, 0, 0); body.rotation.set(0, 0, 0);
    hips.position.y = .86 + Math.abs(Math.cos(phase)) * .045 * w - .02 * w;
    torso.rotation.set(.09 * w + breathe * .012, -s * .1 * w, 0);
    head.rotation.set(-.04 * w, s * .06 * w, 0);
    for (const [leg, dir] of [[legL, 1], [legR, -1]]) { leg.a.rotation.set(s * dir * .65 * w, 0, 0); leg.b.rotation.set((Math.max(0, -Math.cos(phase) * dir) * .95 + .04) * w, 0, 0); }
    for (const [arm, dir, side] of [[armL, -1, -1], [armR, 1, 1]]) { arm.a.rotation.set(s * dir * .5 * w + breathe * .02, 0, side * .1); arm.b.rotation.set(-.2 - .3 * w, 0, 0); }
    for (const k in tools) tools[k].visible = false;
    const show = name => { tools[name].visible = true; };
    const arms = (a, b, spread) => { for (const [arm, side] of [[armL, -1], [armR, 1]]) { arm.a.rotation.set(a, 0, -side * spread); arm.b.rotation.set(b, 0, 0); } };
    const crouch = (depth, lean) => { hips.position.y = .86 - depth; torso.rotation.x = lean; legL.a.rotation.x = -depth * 2.6; legL.b.rotation.x = depth * 4; legR.a.rotation.x = -depth * 1.4; legR.b.rotation.x = depth * 3.4; };
    let blow = false;
    if (anim === 'chop' || anim === 'split' || anim === 'hammer') {
      const period = anim === 'hammer' ? .55 : .95, k = (t % period) / period;
      const swing = k < .55 ? easeOut(k / .55) : k < .7 ? 1 - (k - .55) / .15 : 0, after = k >= .7 ? 1 - (k - .7) / .3 : k >= .55 ? (k - .55) / .15 : 0;
      if (anim === 'hammer') {
        show('hammer'); crouch(.1, .25 + after * .1);
        armR.a.rotation.set(-.9 - swing * .9, 0, -.1); armR.b.rotation.set(-.6 - swing, 0, 0); armL.a.rotation.set(-.7, 0, .2); armL.b.rotation.set(-.8, 0, 0);
      } else {
        show('axe');
        const split = anim === 'split';
        torso.rotation.set(.12 + after * (split ? .55 : .3), split ? 0 : -swing * .75 + after * .35, 0); head.rotation.set(.05, split ? 0 : swing * .45 - after * .2, 0);
        arms(-1.25 - swing * (split ? 1.6 : .75) + after * (split ? .7 : .15), -.35 - swing * .85 + after * .2, .36);
        legL.a.rotation.x = -.3; legL.b.rotation.x = .3; legR.a.rotation.x = .25; legR.b.rotation.x = .12; hips.position.y = .82 - after * (split ? .14 : .05);
      }
      if (k >= .68 && !struck) { struck = true; blow = true; }
      if (k < .2) struck = false;
    } else if (anim === 'dig') {
      show('hoe'); const k = Math.sin(t * 6); crouch(.08, .38 + k * .12); arms(-.85 - k * .4, -.35, .28);
    } else if (anim === 'saw') {
      show('saw'); const k = Math.sin(t * 9); crouch(.12, .35); armR.a.rotation.set(-.8 + k * .3, 0, -.15); armR.b.rotation.set(-.7 - k * .4, 0, 0); armL.a.rotation.set(-.9, 0, .25); armL.b.rotation.set(-.5, 0, 0);
    } else if (anim === 'pick' || anim === 'search') {
      const k = Math.sin(t * 7); crouch(anim === 'pick' ? .3 : .16, anim === 'pick' ? .75 : .45); arms(-1.15, -.3, .12); armL.a.rotation.x += k * .25; armR.a.rotation.x -= k * .25; head.rotation.x = .25;
    } else if (anim === 'craft' || anim === 'cook') {
      const k = Math.sin(t * 8); crouch(.14, .3); arms(-.7, -1.1, .05); armR.b.rotation.x += k * .25; armL.b.rotation.x -= k * .2; head.rotation.x = .3; if (anim === 'cook') show('pot');
    } else if (anim === 'read') {
      hips.position.y = .2; torso.rotation.x = .12; head.rotation.x = .35;
      for (const [leg, side] of [[legL, -1], [legR, 1]]) { leg.a.rotation.set(-1.45, side * .12, 0); leg.b.rotation.set(.35, 0, 0); }
      arms(-.55, -1.35, .06); show('book');
    } else if (anim === 'fish') {
      show('rod'); armR.a.rotation.set(-.8 + Math.sin(t) * .06, 0, -.1); armR.b.rotation.set(-.5, 0, 0); armL.a.rotation.set(-.6, 0, .3); armL.b.rotation.set(-.8, 0, 0);
    } else if (anim === 'sleep') {
      body.rotation.x = -Math.PI / 2; body.position.set(0, .48, .8); torso.rotation.x = breathe * .02; arms(0, -.1, .05);
    }
    const hand = H.handLight();
    const busy = !!anim;
    lantern.visible = hand === 'lantern' && !busy && H.isDark(); flash.visible = hand === 'flashlight' && !busy && H.isDark();
    if (lantern.visible || flash.visible) { armL.a.rotation.set(flash.visible ? -.7 : -.15, 0, .08); armL.b.rotation.set(flash.visible ? -.6 : -.3, 0, 0); }
    const coat = !!H.count('coat'); jacket.color.setHex(coat ? 0x8a6436 : 0x8c3b2e);
    cap.color.setHex(H.S.warmth < 50 || H.S.snow > .3 ? 0xa8392f : 0x2f4a3c);
    return blow;
  };
  return man;
}

export function animal(type) {
  const g = new THREE.Group(), winter = H.season() === 3, legs = [];
  if (type === 'deer') {
    const coat = winter ? '#7d6a58' : '#9a6b3f';
    g.add(mesh([part(new THREE.CapsuleGeometry(.22, .5, 4, 10), coat, 0, .82, 0, Math.PI / 2), C(.08, .13, .42, coat, 0, 1.08, .42, .6), B(.16, .17, .3, coat, 0, 1.28, .62), S(.04, '#1d1a18', 0, 1.27, .79, 6),
      C(.012, .02, .28, '#d9cbb0', -.1, 1.46, .55, 0, 0, .5), C(.012, .02, .28, '#d9cbb0', .1, 1.46, .55, 0, 0, -.5), C(.008, .012, .16, '#d9cbb0', -.18, 1.55, .56, .5, 0, -.3), C(.008, .012, .16, '#d9cbb0', .18, 1.55, .56, .5, 0, .3), S(.09, '#efe8da', 0, .9, -.47, 8)]));
    for (const [x, z] of [[-.13, .26], [.13, .26], [-.13, -.26], [.13, -.26]]) { const l = new THREE.Group(); l.add(mesh([C(.035, .025, .66, coat, 0, -.33, 0), B(.05, .07, .06, '#2a2420', 0, -.65, 0)])); l.position.set(x, .68, z); g.add(l); legs.push(l); }
  } else {
    const coat = winter ? '#eef0f0' : '#8d7a64';
    g.add(mesh([S(.15, coat, 0, .18, 0), S(.09, coat, 0, .31, .14, 8), C(.02, .025, .17, coat, -.035, .45, .1, -.2), C(.02, .025, .17, coat, .035, .45, .1, -.2), S(.05, '#f2efe8', 0, .2, -.15, 6)]));
  }
  let phase = 0;
  g.userData.pose = (dt, moving) => {
    if (moving) phase += dt * (type === 'deer' ? 9 : 14);
    legs.forEach((l, i) => { l.rotation.x = moving ? Math.sin(phase + (i === 0 || i === 3 ? 0 : Math.PI)) * .6 : 0; });
    if (type === 'hare') g.position.y = moving ? Math.abs(Math.sin(phase)) * .2 : 0;
  };
  return g;
}

const CARS = ['#9c3b32', '#2f5d86', '#d8d5cc', '#3f6b4a', '#c08a2e', '#4a4c52'];
export function car(v) {
  const g = new THREE.Group(), col = CARS[v.hue % CARS.length], wheels = [];
  const geo = [B(.86, .4, 1.9, col, 0, .48, 0), B(.8, .12, .5, col, 0, .72, .66), B(.82, .34, .9, '#7f9aab', 0, .86, -.14), B(.84, .07, .82, col, 0, 1.07, -.16), B(.9, .14, .1, '#3a3d42', 0, .34, .97), B(.9, .14, .1, '#3a3d42', 0, .34, -.97)];
  for (const x of [-.415, .415]) for (const z of [.31, -.16, -.58]) geo.push(B(.035, .36, .05, col, x, .87, z));
  for (const x of [-.28, .28]) geo.push(B(.18, .1, .03, '#e8e6d8', x, .55, .96), B(.16, .08, .03, '#8a1f1a', x, .55, -.96));
  g.add(mesh(geo));
  for (const [x, z] of [[-.43, .62], [.43, .62], [-.43, -.62], [.43, -.62]]) { const w = mesh([C(.23, .23, .16, '#17181a', 0, 0, 0, 0, 0, Math.PI / 2, 14), C(.11, .11, .18, '#aab2b8', 0, 0, 0, 0, 0, Math.PI / 2, 8)]); w.position.set(x, .23, z); g.add(w); wheels.push(w); }
  const lamps = mesh([B(.19, .11, .02, '#fff3b0', -.28, .55, .98), B(.19, .11, .02, '#fff3b0', .28, .55, .98)], glowMat, false); g.add(lamps);
  g.userData = { lamps };
  g.scale.setScalar(1.12);
  return g;
}
