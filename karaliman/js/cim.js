// Kameranın çevresinde büyüyen çimen: parklarda biçilmiş, adada uzun ve kuru
import { THREE, G, Solid, rng, clamp } from './util.js';
import { cimMi } from './harita.js';
import { uSade, suzme } from './zemin.js'; let szN = 0;
import { scene, U, noReflect, camera } from './render.js';
export const cimler = [], cimsiz = []; // [x0, x1, z0, z1, y] çim alanları ve üstlerindeki patikalar
const TAV = 5200, ARA = .5; let im = null, ex = 1e9, ez = 1e9, eq = null; const uKam = { value: new THREE.Vector4() };
function kur() {
  const p = [], n = [], c = [], ix = [], r = rng(12); // bir öbek: 8 yaprak, her biri 3 üçgen
  for (let k = 0; k < 8; k++) { const a = r() * 6.28, R = r() * .2, x = Math.sin(a) * R, z = Math.cos(a) * R, y = r() * 6.28, dx = Math.cos(y) * .0065, dz = Math.sin(y) * .0065, h = .6 + r() * .55, ex = (r() - .5) * .5 * h, ez = (r() - .5) * .5 * h, i = p.length / 3; const t = .8 + r() * .4, s = r() < .16; // s: sararmış yaprak
    for (const [f, w] of [[0, 1], [.55, .8], [1, 0]]) for (const s2 of w ? [-1, 1] : [0]) { p.push(x + dx * s2 * w + ex * f * f * .5, h * f, z + dz * s2 * w + ez * f * f * .5); n.push(ex * .5, 1, ez * .5); const q = (.42 + .75 * f) * t; c.push(q * (s ? 1.7 : 1), q * (s ? 1.12 : 1), q * (s ? 1.1 : 1)); } ix.push(i, i + 1, i + 2, i + 1, i + 3, i + 2, i + 2, i + 3, i + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix);
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { uTime: U.uTime, uKam, uRain: U.uRain }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime,uRain;uniform vec4 uKam;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(normal.x,1.,normal.z);').replace('#include <begin_vertex>', `vec3 transformed=position;{vec3 o=instanceMatrix[3].xyz;float d=distance(o.xz,uKam.xz);transformed*=1.-smoothstep(uKam.w*.6,uKam.w,d);float e=position.y*position.y*(1.+uRain*1.6);transformed.x+=e*(.10*sin(uTime*1.7+o.x*.35+o.z*.2)+.05*sin(uTime*4.3+o.x*1.7));transformed.z+=e*.07*sin(uTime*2.1+o.z*.4);}`); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal*=faceDirection;'); }; // çift yüzde ışık tersine dönmesin
  im = new THREE.InstancedMesh(g, m, TAV); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(TAV * 3), 3); im.frustumCulled = false; im.receiveShadow = true; im.count = 0; scene.add(im); noReflect(im);
}
const h2 = (a, b) => { let h = Math.imul(a, 374761393) + Math.imul(b, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const icinde = (L, x, z, p) => L.find(q => x > q[0] - p && x < q[1] + p && z > q[2] - p && z < q[3] + p);
export function cimGuncelle() {
  uSade.value = G.q?.shadow ? 0 : 1; { const n = G.tel ? 2 : G.q?.far > 1000 ? 8 : 4; if (n !== szN) suzme(szN = n); }
  const q = G.q, R = !q?.shadow ? 0 : q.msaa > 2 || q.uhd ? 22 : G.tel ? 11 : 15, c = camera.position; if (!im) { if (!R) return; kur(); }
  im.visible = R > 0 && !G.inside && !G.dalis && im.count > 0; uKam.value.set(c.x, 0, c.z, R); if (!R || q === eq && Math.hypot(c.x - ex, c.z - ez) < 2) return; ex = c.x; ez = c.z; eq = q;
  const kr = G.kirda(c.x, c.z), ada = kr || c.z > 1000 && c.z < 1500, yer = kr ? G.cimKir : G.cimAda, yak = ada ? null : cimler.filter(t => c.x > t[0] - R && c.x < t[1] + R && c.z > t[2] - R && c.z < t[3] + R); let n = 0; const M = im.instanceMatrix.array, C = im.instanceColor.array;
  const kent = !ada && Math.abs(c.x) < 530 && c.z < 342 && c.z > -388; if ((c.y < 60 || kr) && (ada || kent || yak.length)) { const i0 = Math.floor((c.x - R) / ARA), i1 = Math.ceil((c.x + R) / ARA), j0 = Math.floor((c.z - R) / ARA), j1 = Math.ceil((c.z + R) / ARA), A = ARA * (R > 20 ? 1 : 1);
    for (let i = i0; i <= i1 && n < TAV; i++) for (let j = j0; j <= j1 && n < TAV; j++) { const a = h2(i, j), b = h2(j + 911, i - 77), x = (i + a) * A, z = (j + b) * A; if ((x - c.x) ** 2 + (z - c.z) ** 2 > R * R) continue; let y, s, e = h2(i + 5, j + 9); if (ada) { y = yer?.(x, z); if (y == null || e < (kr ? .12 : .35)) continue; s = kr ? .09 + .3 * e * e : .16 + .3 * e; } else { const t = icinde(yak, x, z, -.12); if (!t && !(kent && cimMi(x, z) && !Solid.near(x, z, .12).length) || icinde(cimsiz, x, z, .1)) continue; y = t ? t[4] : .15; s = .055 + .075 * e; } if (ada && Solid.near(x, z, .3).length) continue;
      const w = a * 6.28, cs = Math.cos(w), sn = Math.sin(w), g = ada ? .85 : 1.35, o = n * 16; M[o] = cs * g; M[o + 1] = 0; M[o + 2] = -sn * g; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = s; M[o + 6] = 0; M[o + 7] = 0; M[o + 8] = sn * g; M[o + 9] = 0; M[o + 10] = cs * g; M[o + 11] = 0; M[o + 12] = x; M[o + 13] = y - .01; M[o + 14] = z; M[o + 15] = 1; const v = .8 + .4 * b; if (ada) { const k = kr ? .52 + .3 * a : 1; C[n * 3] = .27 * v * k; C[n * 3 + 1] = (kr ? .27 : .25) * v * k; C[n * 3 + 2] = .085 * v * k; } else { C[n * 3] = .085 * v; C[n * 3 + 1] = .15 * v; C[n * 3 + 2] = .028 * v; } n++; } }
  im.count = n; im.visible = n > 0 && !G.inside && !G.dalis; im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true;
}
