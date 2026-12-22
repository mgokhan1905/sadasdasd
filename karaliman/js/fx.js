// Parçacıklar, izli mermi, lastik izi, mermi deliği, patlama
import { THREE, G, V, lerp, clamp, dist2, R, NOISE, Solid } from './util.js';
import { scene, flash, U, noReflect } from './render.js';

class Parts {
  constructor(n, add) {
    this.n = n; this.i = 0; this.d = Array.from({ length: n }, () => ({ l: 0 })); this.p = new Float32Array(n * 3).fill(-99); this.c = new Float32Array(n * 4); this.s = new Float32Array(n * 2);
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('c', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('s', new THREE.BufferAttribute(this.s, 2));
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { H: { value: 800 } }, vertexShader: 'attribute vec4 c;attribute vec2 s;varying vec4 k;varying float r;uniform float H;void main(){k=c;r=s.y;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=min(s.x*H/max(-p.z,.3),600.);gl_Position=projectionMatrix*p;}', fragmentShader: `varying vec4 k;varying float r;${NOISE}void main(){vec2 q=gl_PointCoord-.5;float d=length(q)*2.;float a=smoothstep(1.,.1,d);${add ? '' : 'a*=.45+.9*vn(q*5.+r*40.);'}if(a<.01)discard;gl_FragColor=vec4(k.rgb,k.a*a);}` })); this.m.frustumCulled = false; this.m.renderOrder = add ? 12 : 11; scene.add(this.m);
  }
  add(x, y, z, vx, vy, vz, life, s0, s1, c, a, grav = 0, drag = 0) { const o = this.d[this.i]; this.i = (this.i + 1) % this.n; Object.assign(o, { x, y, z, vx, vy, vz, l: life, L: life, s0, s1, c, a, g: grav, k: drag, r: R() }); }
  update(dt) { for (let i = 0; i < this.n; i++) { const o = this.d[i]; if (o.l <= 0) { if (o.L) { o.L = 0; this.c[i * 4 + 3] = 0; this.p[i * 3 + 1] = -99; } continue; } o.l -= dt; const f = Math.exp(-o.k * dt); o.vx *= f; o.vy = o.vy * f - o.g * dt; o.vz *= f; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; if (o.g > 0 && o.y < .05) { o.y = .05; o.vy *= -.35; o.vx *= .6; o.vz *= .6; } const t = 1 - o.l / o.L; this.p[i * 3] = o.x; this.p[i * 3 + 1] = o.y; this.p[i * 3 + 2] = o.z; this.c[i * 4] = o.c[0]; this.c[i * 4 + 1] = o.c[1]; this.c[i * 4 + 2] = o.c[2]; this.c[i * 4 + 3] = o.a * Math.min(1, t * 8) * (1 - t); this.s[i * 2] = lerp(o.s0, o.s1, t); this.s[i * 2 + 1] = o.r; } for (const k of ['position', 'c', 's']) this.g.attributes[k].needsUpdate = true; this.m.material.uniforms.H.value = innerHeight * .9; }
}
let sm, ad, tr = [], sk, skI = 0, dec, decI = 0, sm4 = new THREE.Matrix4(), flashT = 0, flashI = 0;
const SK = 900, DN = 160;
export function initFx() {
  sm = new Parts(520, false); ad = new Parts(620, true);
  const tg = new THREE.BoxGeometry(.025, .025, 1).translate(0, 0, .5), tm = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3, 1.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }); for (let i = 0; i < 28; i++) { const m = new THREE.Mesh(tg, tm); m.visible = false; m.l = 0; scene.add(m); tr.push(m); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SK * 18), 3)); g.setAttribute('a', new THREE.BufferAttribute(new Float32Array(SK * 6), 1)); sk = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, vertexShader: 'attribute float a;varying float k;void main(){k=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float k;void main(){gl_FragColor=vec4(.01,.01,.01,k);}' })); sk.frustumCulled = false; scene.add(sk); noReflect(sk);
  dec = new THREE.InstancedMesh(new THREE.CircleGeometry(.05, 7), new THREE.MeshBasicMaterial({ color: 0x050505, polygonOffset: true, polygonOffsetFactor: -4 }), DN); dec.frustumCulled = false; for (let i = 0; i < DN; i++) dec.setMatrixAt(i, sm4.makeTranslation(0, -50, 0)); scene.add(dec);
  G.fx = fx; G.explode = explode;
}
const r = (a, b) => R.range(a, b);
export const fx = {
  smoke(x, y, z, sh = .3, s = 1) { const k = sh * lerp(1, .35, G.night); sm.add(x, y, z, r(-.4, .4), r(1, 2), r(-.4, .4), r(1.4, 2.4), .5 * s, 2.6 * s, [k, k, k], .5, 0, .6); },
  tire(x, z) { const k = lerp(.55, .16, G.night); sm.add(x, .25, z, r(-.5, .5), r(.2, .8), r(-.5, .5), r(.6, 1.1), .5, 2, [k, k, k], .28, 0, 1); },
  chimney(p) { const k = lerp(.4, .05, G.night); sm.add(p.x, p.y, p.z, r(.8, 1.8), r(2, 3), r(-.3, .3), 7, 3, 13, [k, k, k], .4, 0, .1); },
  fire(x, y, z, s = 1) { ad.add(x + r(-.3, .3) * s, y, z + r(-.3, .3) * s, r(-.3, .3), r(1.5, 3), r(-.3, .3), r(.35, .7), .9 * s, .2 * s, [2.6, .9, .2], .7); if (R() < .4) this.smoke(x, y + .8, z, .06, 1.2); },
  sparks(x, y, z, n) { for (let i = 0; i < n; i++) ad.add(x, y, z, r(-4, 4), r(1, 5), r(-4, 4), r(.2, .6), .07, .03, [5, 2.8, .9], 1, 12); },
  splash(x, z) { ad.add(x, .1, z, r(-1, 1), r(1, 2), r(-1, 1), .35, .1, .2, [.25, .28, .32], .4, 8); },
  dust(p, n, c = .4) { for (let i = 0; i < 4; i++) sm.add(p.x, p.y, p.z, n.x * 2 + r(-.7, .7), n.y * 2 + r(0, 1), n.z * 2 + r(-.7, .7), r(.4, .8), .1, .7, [c, c * .92, c * .82].map(v => v * lerp(1, .3, G.night)), .5, 0, 2); this.sparks(p.x, p.y, p.z, 3); if (n.y || n.x || n.z) { const m = new THREE.Object3D(); m.position.copy(p).addScaledVector(n, .012); m.lookAt(p.x + n.x * 2, p.y + n.y * 2, p.z + n.z * 2); m.updateMatrix(); dec.setMatrixAt(decI, m.matrix); decI = (decI + 1) % DN; dec.instanceMatrix.needsUpdate = true; } },
  hit(p) { for (let i = 0; i < 5; i++) sm.add(p.x, p.y, p.z, r(-1, 1), r(0, 1.5), r(-1, 1), r(.25, .5), .06, .3, [.16, .008, .008], .7, 5); },
  sweat(x, y, z, d) { for (let i = 0; i < 7; i++) sm.add(x, y, z, d.x * r(.5, 3) + r(-.6, .6), r(.4, 2), d.z * r(.5, 3) + r(-.6, .6), r(.2, .45), .03, .05, [.5, .45, .42], .7, 8); },
  tracer(a, b) { const m = tr.find(t => !t.visible) || tr[0], d = a.distanceTo(b); m.position.copy(a); m.lookAt(b); m.a0 = a.clone(); m.dir = b.clone().sub(a).normalize(); m.D = d; m.s = 0; m.visible = true; m.scale.set(1, 1, .01); },
  muzzle(p, big = 1) { ad.add(p.x, p.y, p.z, 0, 0, 0, .06, .7 * big, .3 * big, [5, 3, 1], 1); sm.add(p.x, p.y, p.z, 0, .5, 0, .5, .15, .7, [.2, .2, .2], .25); this.light(p, 60 * big, .06); },
  light(p, i, t) { flash.position.copy(p); flashI = i; flashT = t; flash.t0 = t; flash.distance = i > 200 ? 45 : 18; },
  skid(a, b, w, k) { const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l * w, nz = dx / l * w, y = .022, P = sk.geometry.attributes.position, A = sk.geometry.attributes.a, i = skI * 6; const q = [[a.x + nx, a.z + nz], [a.x - nx, a.z - nz], [b.x - nx, b.z - nz], [a.x + nx, a.z + nz], [b.x - nx, b.z - nz], [b.x + nx, b.z + nz]]; q.forEach((v, j) => { P.setXYZ(i + j, v[0], y + G.groundY(v[0], v[1]), v[1]); A.setX(i + j, k); }); skI = (skI + 1) % SK; P.needsUpdate = A.needsUpdate = true; },
  jet(x, z) { ad.add(x + r(-.1, .1), .3, z + r(-.1, .1), r(-.7, .7), r(7, 9), r(-.7, .7), 1.1, .3, .9, [.3, .36, .4].map(v => v * lerp(1, .4, G.night)), .5, 11); },
  petals(x, y, z) { for (let i = 0; i < 26; i++) sm.add(x, y, z, r(-2, 2), r(2, 5), r(-2, 2), r(1.5, 3), .12, .1, [.8, .74, .58].map(v => v * lerp(1, .5, G.night)), 1, 3, 1.5); },
};
export function explode(x, y, z, rad, dmg, by, self) {
  for (let i = 0; i < 34; i++) { const a = r(0, 6.28), s = r(1, 9); ad.add(x, y, z, Math.sin(a) * s, r(1, 9), Math.cos(a) * s, r(.4, .9), 2.6, .5, [4.5, 1.7, .4], .8, 2, 2.5); } for (let i = 0; i < 22; i++) sm.add(x + r(-1, 1), y + r(0, 1), z + r(-1, 1), r(-3, 3), r(2, 6), r(-3, 3), r(2, 4), 2, 7, [.05, .045, .04], .75, 0, 1.1); fx.sparks(x, y, z, 34); fx.light(V(x, y + 1.5, z), 900, .5); G.sfx?.boom(x, z);
  const pd = G.player ? dist2(G.player, { x, z }) : 99; G.shake = Math.max(G.shake || 0, clamp(1.6 - pd / 30, 0, 1.4));
  for (const p of G.people) if (p.dead && p.h.rag) { const d = dist2(p, { x, z }); if (d < rad) { const k = 1 - d / rad * .7; p.h.kick((p.x - x) / (d || 1) * 6 * k, 5.5 * k, (p.z - z) / (d || 1) * 6 * k); } }
  for (const p of [...G.people, G.player]) { if (!p || p.dead || p.inCar) continue; const d = dist2(p, { x, z }); if (d < rad) G.damage(p, dmg * (1 - d / rad * .8) * (p === G.player ? .55 : 1), by, false, { x: (p.x - x) / (d || 1), z: (p.z - z) / (d || 1) }, 1); }
  for (const c of [...G.cars]) { if (c === self) continue; const d = Math.hypot(c.x - x, c.z - z); if (d < rad + 1) { const k = 1 - d / (rad + 1); c.killer = by; c.hurt(dmg * k * .8, x, z, 8); c.vx += (c.x - x) / (d || 1) * 9 * k / c.d.mass; c.vz += (c.z - z) / (d || 1) * 9 * k / c.d.mass; c.w += r(-2, 2) * k; if (c === G.player?.car) G.damage(G.player, dmg * k * .3, by); } }
  for (const t of [...(G.goods || [])]) if (dist2(t, { x, z }) < rad) t.hit(dmg); G.noise?.(x, z, 90, by);
}
let ct = 0;
export function updateFx(dt) {
  sm.update(dt); ad.update(dt); flashT = Math.max(0, flashT - dt); flash.intensity = flashT > 0 ? flashI * (flashT / flash.t0) : 0;
  for (const m of tr) if (m.visible) { m.s += 260 * dt; const len = Math.min(7, m.D * .5), h = Math.min(m.s, m.D), t = Math.max(0, m.s - len); if (t >= m.D) { m.visible = false; continue; } m.position.copy(m.a0).addScaledVector(m.dir, t); m.scale.z = Math.max(.01, h - t); }
  if ((ct -= dt) < 0) { ct = .35; for (const c of G.chimneys || []) if (dist2(c, G.player) < 260) fx.chimney(c); }
}
