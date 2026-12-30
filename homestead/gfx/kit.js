// Shared building blocks: materials, shader tweaks and simple shapes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as T from './textures.js';

export { THREE, mergeGeometries, T };

// values every patched shader reads
export const U = {
  uPlayer: { value: new THREE.Vector2() }, uTarget: { value: new THREE.Vector2(-99, -99) },
  uShake: { value: new THREE.Vector3(-99, -99, 0) }, uCut: { value: new THREE.Vector4(1, 1, 0, 0) },
};

// opts.tree: see through trees in front of you. opts.cut: lower your walls / lift your roof. opts.sky: light thin cards from above.
export function patch(mat, opts) {
  const key = JSON.stringify(opts);
  mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vFade; varying vec3 vW; uniform vec2 uPlayer; uniform vec2 uTarget; uniform vec3 uShake;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vFade = 0.;
        ${opts.tree ? `
        #ifdef USE_INSTANCING
          vec2 o = vec2(instanceMatrix[3][0], instanceMatrix[3][2]), rel = o - uPlayer;
          float ahead = dot(rel, vec2(.7071)), side = abs(dot(rel, vec2(.7071, -.7071)));
          if (ahead > .3 && ahead < 7.5 && side < 1.8) vFade = 1.;
          if (distance(o, uTarget) < .45 && side > .45) vFade = 0.;
          if (distance(o, uShake.xy) < .4) transformed.x += uShake.z * max(position.y, 0.);
        #endif` : ''}
        vec4 wp = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        vW = (modelMatrix * wp).xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFade; varying vec3 vW; uniform vec2 uPlayer; uniform vec4 uCut;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        ${opts.tree ? 'if (vFade > .5 && mod(floor(gl_FragCoord.x) + 2. * floor(gl_FragCoord.y), 5.) > .5) discard;' : ''}
        ${opts.cut ? `if (vW.x > uCut.x && vW.x < uCut.z && vW.z > uCut.y && vW.z < uCut.w) {
          ${opts.cut === 'roof' ? 'discard;' : 'if (vW.y > .42 && vW.x + vW.z > uPlayer.x + uPlayer.y + .35) discard;'}
        }` : ''}`);
    if (opts.sky) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n normal = normalize(mix(normal, (viewMatrix * vec4(0., 1., 0., 0.)).xyz, ${opts.sky.toFixed(2)}));`);
  };
  return mat;
}

export const std = o => new THREE.MeshStandardMaterial(Object.assign({ roughness: .95, metalness: 0 }, o));
// one material for all painted objects: colour comes from the geometry
export const paint = std({ vertexColors: true, roughness: .85 });
export const paintCut = patch(std({ vertexColors: true, roughness: .85, side: THREE.DoubleSide }), { cut: 'wall' });
export const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });

const col = new THREE.Color();
// a shape with a colour baked in, placed and turned: ready to merge
export function part(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
  g.translate(x, y, z);
  col.set(color);
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
export const B = (w, h, d, color, x, y, z, rx, ry, rz) => part(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz);
export const C = (rt, rb, h, color, x, y, z, rx, ry, rz, seg = 8) => part(new THREE.CylinderGeometry(rt, rb, h, seg), color, x, y, z, rx, ry, rz);
export const S = (r, color, x, y, z, seg = 10) => part(new THREE.SphereGeometry(r, seg, seg - 2), color, x, y, z);
export const D = (r, color, x, y, z, ry = 0) => part(new THREE.DodecahedronGeometry(r, 0), color, x, y, z, 0, ry, 0);
export function mesh(geos, mat = paint, cast = true) {
  const m = new THREE.Mesh(geos.length === 1 ? geos[0] : mergeGeometries(geos, false), mat);
  m.castShadow = cast; m.receiveShadow = true; return m;
}
