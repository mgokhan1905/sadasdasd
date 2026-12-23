// Gece treni: sabit duran vagonlar, akan manzara, tünel, alçak kirişler ve yandan yetişen kamyonlar
import { THREE, G, GeoB, Solid, V, clamp, dist2, dampAng, R, rng, lin } from './util.js';
import { scene, U } from './render.js';
import { cityMat, sites, inLamps } from './city.js';
import { Car } from './cars.js';
import { agacKume } from './agac.js';
import { NPC, damage } from './world.js';
import { ui } from './ui.js';
import { sfx } from './audio.js';

export const TR = { z: -1200, W: 2.15, lo: 1.25, hi: 3.75, kasa: { x: 15, z: -1200 }, mak: { x: 43, z: -1200 }, bas: -60 };
// [x0, x1, yükseklik, tür]; aralar 2 metre: merdiven
const VG = [[-62, -48, 0, 'acik'], [-46, -32, 1, 'kapali'], [-30, -14, 0, 'acik'], [-12, 6, 1, 'yolcu'], [8, 22, 0, 'kasa'], [24, 36, 1, 'kapali'], [38, 45, 0, 'komur']];
const Y = k => k ? TR.hi : TR.lo;
G.trenY = (x, z) => { if (!G.tren || Math.abs(z - TR.z) > TR.W + .2) return 0; for (let i = 0; i < VG.length; i++) { const [a, b, k] = VG[i]; if (x < a) return i ? Y(VG[i - 1][2]) + (Y(k) - Y(VG[i - 1][2])) * clamp((x - VG[i - 1][1]) / 2, 0, 1) : 0; if (x <= b) return Y(k); } return 0; };
{ G.kiyiT = p => { if (!G.tren || p.inCar || Math.abs(p.z - TR.z) > 4) return; p.z = clamp(p.z, TR.z - TR.W + .35, TR.z + TR.W - .35); p.x = clamp(p.x, -61.5, 44.4); }; }

let g = null, akan = [], kiris, tunel, zem, rayM, yol = 0, kT = 12, tT = 0, sT = 0; const O = [0, 0, 0, 0];
const iron = lin(0x24262b), wood = lin(0x5b3d26), dk = lin(0x6d4a2e), pas = lin(0x6a3a28), GL = k => [5, 0, k, 0];
function vagonlar() {
  const b = new GeoB(), S = sites.tren = { k: 'tren', cx: -8, cz: TR.z, x0: -61, x1: 44, z0: TR.z - TR.W, z1: TR.z + TR.W, gate: { x: -60, z: TR.z }, covers: [] }, W = TR.W, z = TR.z;
  const siper = (x, dz, y, hx, hz, h, col, e) => { b.box(x, y, z + dz, hx * 2, h, hz * 2, col, e || O); Solid.add(x - hx, z + dz - hz, x + hx, z + dz + hz, y + h, { y0: y - .5 }); S.covers.push({ x, z: z + dz, hx, hz }); };
  const boji = x => { b.box(x, .3, z, 2.6, .35, 2.2, iron); for (const s of [-1, 1]) for (const q of [-.8, .8]) b.cylAx(x + q, .42, z + s * .85, .42, .14, 16, iron, [0, .4, .8, 0], 'z'); };
  VG.forEach(([a, c, k, t], i) => {
    const m = (a + c) / 2, L = c - a; boji(a + 2.2); boji(c - 2.2); b.box(m, .85, z, L, .4, W * 2, iron);
    if (t === 'acik' || t === 'kasa') { b.box(m, TR.lo - .1, z, L, .1, W * 2, dk, [9, 0, 0, .35]); for (const s of [-1, 1]) { b.box(m, TR.lo, z + s * (W - .05), L, .5, .1, t === 'kasa' ? lin(0x3a4440) : pas); for (let x = a + .5; x < c; x += 2.2) b.box(x, TR.lo - .3, z + s * W, .12, .9, .08, iron); } }
    else if (t === 'kapali') { b.box(m, 1.2, z, L, 2.35, W * 2 - .1, i === 1 ? pas : lin(0x3d4a3a), [3, 2, 0, 0]); for (let x = a + 1; x < c; x += 1.5) for (const s of [-1, 1]) b.box(x, 1.2, z + s * (W - .02), .1, 2.35, .06, iron); for (const s of [-1, 1]) b.box(m, 1.35, z + s * (W + .02), 2.6, 2, .08, lin(0x4a2a1c)); b.box(m, 3.55, z, L + .3, .2, W * 2 + .1, lin(0x35322e)); b.box(m, 3.72, z, L, .05, 1, dk, [9, 0, 0, .35]); }
    else if (t === 'yolcu') { b.box(m, 1.2, z, L, 2.35, W * 2 - .1, lin(0x6a1f1c)); for (const s of [-1, 1]) for (let x = a + 1.4; x < c - .6; x += 2.05) { b.box(x, 2.15, z + s * (W - .02), 1.35, .95, .06, lin(0xffcf8a), GL(1.6)); b.box(x, 2.1, z + s * (W + .01), 1.5, .07, .08, lin(0xc9a55a)); } for (const s of [-1, 1]) b.box(m, 1.85, z + s * W, L, .08, .04, lin(0xc9a55a)); b.box(m, 3.55, z, L + .3, .2, W * 2 + .1, lin(0x4a4640)); }
    else { b.box(m, 1.15, z, L, .1, W * 2, dk); for (const s of [-1, 1]) b.box(m, TR.lo, z + s * W, L, .9, .12, iron); }
    if (i < VG.length - 1) { const n = VG[i + 1], y0 = Y(k), y1 = Y(n[2]); for (let q = 0; q < 8; q++) { const u = (q + .5) / 8, y = y0 + (y1 - y0) * u; b.box(c + 2 * u, y - .12, z, .3, .1, 1.7, iron); } for (const s of [-1, 1]) b.beam([c - .1, y0 + .9, z + s * .85], [c + 2.1, y1 + .9, z + s * .85], .06, lin(0xc9a55a)); b.box(c + 1, .75, z, 2.2, .2, .3, iron); }
  });
  const kas = lin(0x8a6338), kasE = [3, 2, 0, 0]; siper(-57, .9, TR.lo, .8, .6, 1.15, kas, kasE); siper(-53, -1, TR.lo, .8, .6, 1.15, kas, kasE); siper(-50, .8, TR.lo, .6, .6, 1.1, lin(0x3f5a6a));
  siper(-43, -.9, TR.hi, .7, .5, 1.1, iron); siper(-39, .9, TR.hi, .9, .5, 1.1, lin(0x4a4640)); siper(-35, -.8, TR.hi, .6, .5, 1.1, iron); siper(-27, -1, TR.lo, 1, .6, 1.2, kas, kasE); siper(-23.5, 1, TR.lo, .9, .6, 1.2, kas, kasE); siper(-19, -.9, TR.lo, .9, .7, 1.15, lin(0x3f5a6a)); siper(-16, 1, TR.lo, .6, .6, 1.1, kas, kasE);
  siper(-9, .9, TR.hi, .8, .5, 1.1, lin(0x4a4640)); siper(-4, -.9, TR.hi, .8, .5, 1.1, lin(0x4a4640)); siper(2, .8, TR.hi, .8, .5, 1.1, iron); siper(10.5, -1, TR.lo, .7, .6, 1.15, kas, kasE); siper(19.5, 1, TR.lo, .8, .6, 1.15, kas, kasE); siper(27, .9, TR.hi, .7, .5, 1.1, iron); siper(32, -.9, TR.hi, .8, .5, 1.1, iron);
  // kasa
  { const x = TR.kasa.x; b.box(x, TR.lo, z + 1.15, 1.9, 1.75, 1.3, lin(0x2c3a36), [0, .4, .7, 0]); b.box(x, TR.lo + .2, z + .48, 1.5, 1.35, .06, lin(0x3f524c), [0, .3, .8, 0]); b.cylAx(x + .3, TR.lo + .95, z + .42, .22, .08, 14, lin(0xc9a55a), [0, .3, 1, 0], 'z'); Solid.add(x - .95, z + .5, x + .95, z + 1.8, TR.lo + 1.75, { y0: 1 }); S.covers.push({ x, z: z + 1.15, hx: .95, hz: .65 }); }
  // kömür ve lokomotif
  for (const s of [-1, 1]) { b.box(40.4, TR.lo, z + s * 1.5, 3.4, 1, 1, lin(0x0c0c0e)); Solid.add(38.7, z + s * 1.5 - .5, 42.1, z + s * 1.5 + .5, TR.lo + 1, { y0: 1 }); }
  { const x = 46; b.box(x + 1.5, 1.2, z, 3.6, 2.9, W * 2, lin(0x171b20)); Solid.add(45, z - W, 49, z + W, 6, { y0: 0 }); for (const s of [-1, 1]) b.box(x + 1.5, 2.7, z + s * (W + .01), 1.6, .9, .06, lin(0xffb866), GL(2)); b.box(x + 1.4, 4.1, z, 4.4, .18, W * 2 + .4, lin(0x20242a)); b.cylAx(x + 8.4, 2.35, z, 1.15, 10, 22, lin(0x14171b), [0, .4, .7, 0], 'x'); for (const q of [5, 8, 11]) b.cylAx(x + q, 2.35, z, 1.2, .16, 22, lin(0xc9a55a), [0, .25, 1, 0], 'x'); b.cyl(x + 11.6, 3.3, z, .42, .55, 1.5, 14, iron); b.cyl(x + 7, 3.4, z, .5, .4, .7, 14, lin(0xc9a55a), [0, .25, 1, 0]); b.box(x + 8, .75, z, 13, .45, W * 1.7, iron); for (const q of [4, 6.4, 8.8]) for (const s of [-1, 1]) b.cylAx(x + q, .95, z + s * 1.05, .95, .18, 20, lin(0x7a1f1c), [0, .4, .5, 0], 'z'); for (const s of [-1, 1]) b.beam([x + 3.6, .95, z + s * 1.22], [x + 9.4, .95, z + s * 1.22], .14, lin(0xb8b8b0)); b.cylAx(x + 13.5, 2.5, z, .4, .35, 16, lin(0xfff0cc), GL(9), 'x'); b.quad([x + 13.6, .9, z - 1.6], [x + 13.6, .9, z + 1.6], [x + 15, .2, z + 1.4], [x + 15, .2, z - 1.4], lin(0x7a1f1c)); }
  for (const [x, k, q] of [[-55, 0, 1], [-39, 1, .8], [-22, 0, 1.1], [-3, 1, .9], [15, 0, 1.4], [30, 1, .9], [39.2, 0, .7]]) { const y = Y(k); b.beam([x, y, z - W + .1], [x, y + 2.7, z - W + .1], .07, iron); b.box(x, y + 2.6, z - W + .3, .26, .3, .26, lin(0xffc878), GL(7)); inLamps.push({ x, y: y + 2.6, z: z - W + .4, r: 9, c: [1, .68, .38], k: q, in: 'tren' }); }
  const m = new THREE.Mesh(b.build(35), cityMat); m.castShadow = m.receiveShadow = true; return m;
}
const mesh = (b, o = {}) => { const m = new THREE.Mesh(b.build(35), cityMat); m.castShadow = !o.ns; m.frustumCulled = false; return m; };
export function trenKur() {
  if (g) return; g = new THREE.Group(); g.add(vagonlar()); const z = TR.z, r = rng(77);
  // zemin: kayan desen
  { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#4c5634'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { x.fillStyle = ['#3d472a', '#5b643c', '#6a6844', '#39402a', '#7a7250'][r.int(0, 4)]; x.globalAlpha = .35; const s = r.range(2, 12), a = r() * 256, d = r() * 256; for (const e of [0, 256]) for (const f of [0, 256]) x.fillRect(a - e + s, d - f + s, s, s * .6); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(60, 40); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; zem = t; const m = new THREE.Mesh(new THREE.PlaneGeometry(960, 640).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: t })); m.position.set(0, -.12, z); m.receiveShadow = true; g.add(m); }
  { const b = new GeoB(); b.box(0, -.12, z, 420, .16, 5, lin(0x5a544a)); for (const s of [-1, 1]) b.box(0, .12, z + s * .85, 420, .12, .1, lin(0x8a8a88), [0, .3, .9, 0]); const m = mesh(b, { ns: 1 }); m.receiveShadow = true; g.add(m); const t = new GeoB(); for (let i = -140; i < 140; i++) t.box(i * 1.2, .03, z, .32, .1, 3, lin(0x33261a)); rayM = mesh(t, { ns: 1 }); g.add(rayM); }
  // iki katman manzara: yakın ağaç ve direkler, uzak tepeler
  const kat = (per, kop, hiz, f) => { const b = new GeoB(); f(b); const ge = b.build(35); for (let i = 0; i < kop; i++) { const m = new THREE.Mesh(ge, cityMat); m.frustumCulled = false; g.add(m); akan.push({ m, per, i, kop, hiz }); } };
  const sv = [], cm = [], ilk = akan.length; kat(200, 3, 1, b => { for (let i = 0; i < 5; i++) { const x = i * 40; b.cyl(x, 0, z + 9, .14, .1, 7.5, 6, wood); b.box(x, 6.8, z + 9, .1, .12, 1.8, wood); } for (let i = 0; i < 62; i++) { const x = r() * 200, s = r() < .5 ? 1 : -1, d = 13 + r() * r() * 95, wz = z + s * d, k = r.range(.8, 1.7); if (r() < .7) (r() < .45 ? sv : cm).push({ x, y: -.1, z: wz, s: k * .7, rot: x, yak: d < 32 }); else b.cyl(x, -.3, wz, 1.6 * k, .7 * k, 1.5 * k, 6, lin(0x6a6358)); } for (const [x, d] of [[60, 48], [150, -66]]) { b.box(x, 0, z + d, 9, 3.2, 6, lin(0xb8a888)); b.box(x, 3.2, z + d, 10, .5, 7, lin(0x7a3a28)); b.box(x - 2, 1.1, z + d - Math.sign(d) * 3.03, 1, 1.1, .06, lin(0xffc070), GL(4)); } }); for (const a of akan.slice(ilk)) for (const [k, L] of [['servi', sv], ['cam', cm]]) for (const y of [true, false]) { const T = L.filter(t => t.yak === y); if (T.length) a.m.add(...agacKume(k, T, y && !G.tel)); }
  kat(600, 2, .22, b => { for (const s of [-1, 1]) { let p = null; for (let i = 0; i <= 40; i++) { const u = i / 40 * 6.2832, h = 34 + 16 * Math.sin(u * 2 + s) + 11 * Math.sin(u * 5) + 6 * Math.sin(u * 9 + 1), q = [i * 15, h, z + s * 230]; if (p) { const e = v => [v[0], -2, z + s * 130]; s > 0 ? b.quad(e(q), e(p), p, q, lin(0x33412f)) : b.quad(e(p), e(q), q, p, lin(0x33412f)); } p = q; } } });
  { const b = new GeoB(); for (const s of [-1, 1]) b.box(0, 0, z + s * 4.2, .4, 6.4, .4, lin(0x8a2a22)); b.box(0, 5.15, z, .45, .6, 9, lin(0xc9b040)); for (const s of [-1, 0, 1]) b.box(-.25, 5.3, z + s * 1.6, .06, .3, .5, lin(0xff4030), GL(6)); kiris = mesh(b); kiris.visible = false; g.add(kiris); }
  { tunel = new THREE.Group(); const b = new GeoB(); for (const s of [-1, 1]) { const A = [-200, 0, z + s * 4], B = [200, 0, z + s * 4], C = [200, 7.6, z + s * 4], D = [-200, 7.6, z + s * 4]; s < 0 ? b.quad(A, B, C, D, lin(0x4a453e), [4, 1, 0, 0]) : b.quad(B, A, D, C, lin(0x4a453e), [4, 1, 0, 0]); } b.quad([-200, 7.6, z - 4], [200, 7.6, z - 4], [200, 7.6, z + 4], [-200, 7.6, z + 4], lin(0x2c2925)); tunel.add(mesh(b, { ns: 1 })); const h = new GeoB(); for (let i = -9; i < 9; i++) { for (const s of [-1, 1]) h.box(i * 20, 0, z + s * 3.8, .6, 7.6, .4, lin(0x5a5348)); h.box(i * 20, 7.2, z, .6, .4, 8, lin(0x5a5348)); h.box(i * 20 + 10, 5.2, z - 3.9, .5, .3, .2, lin(0xffb060), GL(5)); } const m = mesh(h, { ns: 1 }); m.halka = 1; tunel.add(m); tunel.visible = false; g.add(tunel); }
  g.visible = false; scene.add(g);
}
export function trenAc(o = {}) { trenKur(); G.tren = 1; g.visible = true; kT = 14; tT = o.tunel || 0; kiris.visible = false; tunel.visible = tT > 0; g.traverse(q => q.updateMatrixWorld()); }
export function trendenIn() { if (!G.tren) return; G.tren = 0; G.tunel = 0; g.visible = false; }
export const trenHiz = v => TR.v = v;
export function updateTren(dt) {
  if (!G.tren) return; const p = G.player, v = TR.v ?? 21; yol += v * dt; zem.offset.x = yol / 16 % 1; rayM.position.x = -(yol % 1.2); for (const a of akan) { const L = a.per * a.kop; a.m.position.x = ((a.i * a.per - yol * a.hiz) % L + L) % L - L / 2; }
  tunel.children[1].position.x = -(yol % 20); if (tT > 0 && (tT -= dt) <= 0) { tunel.visible = false; kT = 10; } G.tunel = tT > 0 ? 1 : 0; for (const a of akan) a.m.visible = !G.tunel;
  if ((sT -= dt * v / 21) < 0) { sT = .62; sfx.at('tren', p.x + 3, TR.z); } if (!G.cut && v > 5) G.shake = Math.max(G.shake || 0, .035); if (v > 5 && !G.tunel && R() < dt * 16) G.fx.buhar?.(57.6, 5, TR.z, -v * .8);
  if (kiris.visible) { kiris.position.x -= v * dt; const x = kiris.position.x; for (const q of [p, ...G.people]) { if (q.dead || q.inCar || q.y < 3.2 || q.crouching || Math.abs(q.x - x) > .7 || Math.abs(q.z - TR.z) > 3 || q.kv === kiris.n) continue; q.kv = kiris.n; if (q === p && G.cut) continue; damage(q, q === p ? 45 : 200, null, 1, { x: -1, z: 0 }); sfx.at('metal', q.x, q.z); if (q === p) ui.toast('Kiriş!', 'Çatıdayken C ile eğil'); } if (x < -110) kiris.visible = false; }
  else if (!G.tunel && v > 5 && !G.cut && (kT -= dt) < 0) { kT = R.range(13, 20); kiris.visible = true; kiris.position.x = 115; kiris.n = (kiris.n || 0) + 1; if (p.y > 2.8) ui.toast('Alçak kiriş geliyor', 'Eğil: C'); sfx.at('vapur', 60, TR.z); }
}
// Yandaki toprak yoldan yetişen kamyon: kasasında silahlı adamlar
export function kamyon(yan, n, o = {}) {
  const c = new Car('kamyon', -95, TR.z + yan * 7.5, Math.PI / 2, 0x4a4434); c.keep = 1; c.hx = o.x ?? 0; c.lights = 1; c.adam = []; c.t0 = R() * 6;
  c.script = (q, dt) => { q.t0 += dt; const hed = q.dead ? -160 : G.player.x + Math.sin(q.t0 * .5) * 7 + q.hx; q.vx = q.vz = 0; q.gx = clamp((q.gx || 0) + clamp((hed - q.x) * .5 - (q.gx || 0), -9 * dt, 9 * dt), -16, 14); q.x += q.gx * dt; q.z = TR.z + yan * (7.5 + Math.sin(q.t0 * .8) * .6); q.spin += 40 * dt; if (R() < dt * 9) G.fx.tire(q.x - 3, q.z); if (q.dead && q.x < -120) q.remove(); };
  c.update = function (dt) { this.a = Math.PI / 2 + Math.cos(this.t0 * .8) * .03 * yan; this.y = Math.abs(Math.sin(this.t0 * 9)) * .04; if (this.hp < this.max * .35 && R() < dt * 9) { G.fx.smoke(this.x + 2, 1.4, this.z, .15, 1.4); if (this.dead) G.fx.fire(this.x + 1, 1, this.z, 1); } if (this.dead && !this.boom) { this.boom = 2; G.explode(this.x, .8, this.z, 5, 60, this.killer, this); this.adam.slice().forEach(a => damage(a, 999, this.killer)); this.mat.u.uDirt.value = 1; } this.sync(dt); };
  for (let i = 0; i < n; i++) { const a = new NPC('thug', c.x, c.z, { st: 'yok', weapon: ['taramali', 'tabanca', 'pompali'][i % 3], hp: 60, acc: .2, d: 'rihtim' }); a.h.setGun(a.weapon); a.alert = () => { }; a.car = c; a.scripted = (e, dt, s) => { const p = c.point(i % 2 ? .5 : -.5, -.6 - i * .9); e.x = p.x; e.z = p.z; e.y = c.y + 1.15; e.speed = 0; const T = G.ortakHedef(e), d = dist2(e, T); e.a = dampAng(e.a, Math.atan2(T.x - e.x, T.z - e.z), 8, dt); if (G.cut || T.dead || d > 45) return; s.aim = 1; if (e.cd < 0) { e.fire(T, d, .8); e.bu = (e.bu ?? 4) - 1; if (e.bu <= 0) { e.bu = R.int(3, 6); e.cd = R.range(1.2, 2.4); } else e.cd = e.weapon === 'taramali' ? .11 : .7; } }; c.adam.push(a); }
  c.remove = function () { this.adam.slice().forEach(q => !q.gone && q.remove()); Car.prototype.remove.call(this); };
  return c;
}
