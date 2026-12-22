// Prosedürel, iskeletli insan modelleri ve animasyonları
import { THREE, G, GeoB, lin, clamp, lerp, V, rng } from './util.js';
import { scene } from './render.js';

const B = [ // ad, ebeveyn, konum (dik duruş, kollar aşağıda)
  ['hips', -1, 0, .95, 0], ['spine', 0, 0, 1.08, 0], ['chest', 1, 0, 1.25, 0], ['neck', 2, 0, 1.5, 0], ['head', 3, 0, 1.58, .01],
  ['armL', 2, .2, 1.44, 0], ['foreL', 5, .21, 1.16, 0], ['handL', 6, .215, .91, 0], ['armR', 2, -.2, 1.44, 0], ['foreR', 8, -.21, 1.16, 0], ['handR', 9, -.215, .91, 0],
  ['thighL', 0, .095, .92, 0], ['shinL', 11, .1, .5, 0], ['footL', 12, .1, .09, 0], ['thighR', 0, -.095, .92, 0], ['shinR', 14, -.1, .5, 0], ['footR', 15, -.1, .09, 0]];
export const BI = Object.fromEntries(B.map((b, i) => [b[0], i]));

class Skin extends GeoB {
  constructor() { super(); this.si = []; this.sw = []; }
  // rings: [y, cx, cz, rx, rz, renk|fn(açı), [[kemik, ağırlık]...], süper-elips üssü]
  tube(rings, n = 12, caps = 3) {
    const pt = (r, i) => { const a = i / n * 6.28319, e = r[7] || 1, s = Math.sin(a), c = Math.cos(a); return [r[1] + Math.sign(s) * Math.pow(Math.abs(s), e) * r[3], r[0], r[2] + Math.sign(c) * Math.pow(Math.abs(c), e) * r[4]]; };
    const col = (r, i) => typeof r[5] === 'function' ? r[5]((i + .5) / n * 360) : r[5];
    for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) { // yukarıdan aşağıya halkalar
      const a = rings[k], b = rings[k + 1], c = col(b, i); const A = pt(b, i), Bq = pt(b, i + 1), C = pt(a, i + 1), D = pt(a, i);
      this.f(A, Bq, C, c, b, b, a); this.f(A, C, D, c, b, a, a);
    }
    if (caps & 1) { const r = rings[0]; for (let i = 0; i < n; i++) this.f(pt(r, i), pt(r, i + 1), [r[1], r[0], r[2]], col(r, i), r, r, r); }
    if (caps & 2) { const r = rings[rings.length - 1]; for (let i = 0; i < n; i++) this.f(pt(r, i + 1), pt(r, i), [r[1], r[0], r[2]], col(r, i), r, r, r); }
  }
  f(a, b, c, col, ra, rb, rc) { this.tri(a, b, c, col); for (const r of [ra, rb, rc]) { const w = r[6]; this.si.push(w[0][0], w[1]?.[0] ?? 0, 0, 0); this.sw.push(w[0][1], w[1]?.[1] ?? 0, 0, 0); } }
  part(fn, bone) { const n0 = this.p.length / 3; fn(this); for (let i = n0; i < this.p.length / 3; i++) { this.si.push(bone, 0, 0, 0); this.sw.push(1, 0, 0, 0); } }
  done() { const g = this.build(62); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4)); return g; }
}
export const SKINS = [0xc99673, 0xb9825c, 0xd8a884, 0xa06c48].map(lin), HAIR = [0x17110d, 0x2b1b10, 0x3e2a18, 0x6d6a66].map(lin);
const sh = (c, k) => c.map(v => v * k);
export function humanGeo(o) {
  const s = new Skin(), sk = o.skin || SKINS[0], hr = o.hair || HAIR[0], top = lin(o.top), bot = lin(o.bottom ?? o.top), shirt = lin(o.shirt ?? 0xe8e0d0), tie = o.tie != null ? lin(o.tie) : null, shoe = lin(o.shoes ?? 0x1c1512), f = o.fem, w = f ? .9 : 1, bk = o.bulk || 1;
  const open = o.open !== false; // ceket yakası: önde gömlek V'si
  const vee = (lo) => a => { const d = Math.min(a, 360 - a); return open && d < lo ? shirt : top; };
  const H = 0, SP = 1, C = 2;
  // gövde
  const long = o.coat ? .52 : o.dress ? .48 : .80, hem = o.coat ? 1.22 : o.dress ? 1.45 : 1.08;
  s.tube([
    [1.525, 0, -.005, .06 * w, .06, o.dress ? sk : vee(60), [[C, 1]]], [1.5, 0, -.01, .11 * w, .08, vee(50), [[C, 1]], .9], [1.465, 0, -.005, .185 * w, .098 * bk, vee(30), [[C, 1]], .85], [1.40, 0, .005, .2 * w, .118 * bk, vee(30), [[C, 1]], .82],
    [1.28, 0, f ? .022 : .012, .188 * w, (f ? .135 : .125) * bk, vee(15), [[C, .8], [SP, .2]], .82], [1.15, 0, .005, .162 * w * bk, .112 * bk, vee(12), [[SP, .75], [C, .25]], .85], [1.04, 0, .004, (f ? .148 : .16) * bk, .112 * bk, a => o.coat || !o.belt ? top : lin(0x1a1310), [[SP, .5], [H, .5]], .85],
    [.93, 0, 0, (f ? .182 : .172) * (o.dress ? 1 : 1.03), .125 * bk, o.jacket === false && !o.dress ? bot : top, [[H, 1]], .85], [long, 0, 0, .172 * hem, .125 * hem, o.jacket === false && !o.dress ? bot : top, [[H, 1]], .85]], 16, 2);
  if (!o.dress && !o.coat && o.jacket !== false) s.tube([[.95, 0, 0, .165, .118, bot, [[H, 1]], .85], [.86, 0, 0, .16, .115, bot, [[H, 1]], .85]], 12, 2);
  // yaka
  if (open && !o.dress) s.part(b => {
    const RZ = [[1.5, .11 * w, .08, -.01], [1.465, .185 * w, .098 * bk, -.005], [1.4, .2 * w, .118 * bk, .005], [1.28, .188 * w, (f ? .135 : .125) * bk, f ? .022 : .012], [1.15, .162 * w * bk, .112 * bk, .005], [1.04, .16 * bk, .112 * bk, .004]];
    const z = (x, y) => { let k = 0; while (k < 4 && RZ[k + 1][0] > y) k++; const p = RZ[k], q = RZ[k + 1], t = clamp((p[0] - y) / (p[0] - q[0]), 0, 1), rx = lerp(p[1], q[1], t), rz = lerp(p[2], q[2], t); return lerp(p[3], q[3], t) + rz * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / rx, 2.4)), .42) + .009; }, c = sh(top, .74);
    const L = [[1.495, .045, .078], [1.46, .056, .108], [1.40, .052, .108], [1.28, .034, .072], [1.17, .01, .03]];
    for (const q of [1, -1]) for (let k = 0; k < 4; k++) { const [y0, a, e] = L[k], [y1, g, h] = L[k + 1], A = [q * g, y1, z(g, y1)], Bq = [q * h, y1, z(h, y1)], D = [q * e, y0, z(e, y0)], E = [q * a, y0, z(a, y0)]; q > 0 ? b.quad(A, Bq, D, E, c) : b.quad(Bq, A, E, D, c); }
    if (tie) { const Y = [1.487, 1.455, 1.40, 1.3, 1.19], W2 = [.016, .012, .017, .021, .014]; for (let k = 0; k < 4; k++) b.quad([-W2[k + 1], Y[k + 1], z(0, Y[k + 1]) + .002], [W2[k + 1], Y[k + 1], z(0, Y[k + 1]) + .002], [W2[k], Y[k], z(0, Y[k]) + .002], [-W2[k], Y[k], z(0, Y[k]) + .002], tie); }
  }, C);
  // boyun ve baş
  s.tube([[1.62, 0, 0, .052 * w, .056, sk, [[4, .6], [3, .4]]], [1.55, 0, -.004, .054 * w, .057, sk, [[3, 1]]], [1.48, 0, -.012, .066 * w, .064, sk, [[2, .7], [3, .3]]]], 10, 0);
  const HD = 4, face = (y, r) => a => { const d = Math.min(a, 360 - a), back = d > 112; if (y > 1.755) return hr; if (back) return hr; if (y > 1.725 && d > 60) return hr; if (o.beard && y < 1.62 && y > 1.5) return sh(hr, 1.3).map((v, i) => lerp(v, sk[i], .25)); return sk; };
  s.tube([[1.805, 0, -.012, .035, .045, hr, [[HD, 1]]], [1.79, 0, -.012, .062, .075, hr, [[HD, 1]]], [1.76, 0, -.008, .08, .096, face(1.76), [[HD, 1]]], [1.72, 0, -.002, .087, .105, face(1.72), [[HD, 1]]], [1.68, 0, .002, .087, .104, face(1.68), [[HD, 1]]], [1.64, 0, .006, .081, .097, face(1.64), [[HD, 1]]], [1.605, 0, .014, .07, .084, face(1.6), [[HD, 1]]], [1.575, 0, .026, .048, .058, face(1.57), [[HD, 1]]], [1.562, 0, .03, .028, .035, sk, [[HD, 1]]]], 16, 3);
  s.part(b => {
    b.tri([-.012, 1.70, .102], [0, 1.648, .132], [.0, 1.70, .108], sk); b.tri([0, 1.70, .108], [0, 1.648, .132], [.012, 1.70, .102], sk); b.tri([-.018, 1.643, .099], [.018, 1.643, .099], [0, 1.648, .132], sh(sk, .8)); b.tri([-.012, 1.7, .102], [-.018, 1.643, .099], [0, 1.648, .132], sh(sk, .95)); b.tri([.018, 1.643, .099], [.012, 1.7, .102], [0, 1.648, .132], sh(sk, .95));
    for (const q of [-1, 1]) { b.box(q * .034, 1.687, .0985, .026, .011, .008, lin(0xd8d2c6)); b.box(q * .034, 1.687, .1, .011, .011, .009, lin(0x20140c)); b.box(q * .035, 1.706, .1, .036, .008, .009, sh(hr, .9)); b.box(q * .088, 1.66, -.004, .014, .05, .028, sk); }
    b.box(0, 1.612, .094, .044, .009, .008, f ? lin(0xa03328) : sh(sk, .62)); if (o.stache) b.box(0, 1.626, .1, .064, .013, .014, hr); if (o.glasses) { for (const q of [-1, 1]) b.box(q * .036, 1.675, .11, .052, .034, .006, lin(0x0b0b0d), [0, 0, 0, .9]); b.box(0, 1.695, .112, .11, .006, .005, lin(0x1a1410)); }
    if (!f && o.seventies) for (const q of [-1, 1]) b.box(q * .083, 1.635, .03, .012, .062, .022, hr);
    if (o.hat === 'fedora') { const c = lin(o.hatC ?? 0x2a2420); b.cyl(0, 1.765, 0, .155, .16, .012, 18, c); b.cyl(0, 1.775, -.004, .102, .092, .095, 16, c); b.cyl(0, 1.778, -.004, .105, .104, .024, 16, sh(c, .35)); }
    if (o.hat === 'kasket') { const c = lin(o.hatC ?? 0x4a4438); b.cyl(0, 1.755, -.006, .108, .122, .032, 14, c); b.cyl(0, 1.787, -.006, .122, .06, .03, 14, c); b.box(0, 1.752, .11, .13, .014, .075, sh(c, .7)); }
    if (o.hat === 'polis') { const c = lin(0x1a2438); b.cyl(0, 1.755, -.006, .102, .104, .04, 14, c); b.cyl(0, 1.795, 0, .125, .14, .035, 14, c); b.box(0, 1.752, .11, .13, .012, .06, lin(0x0c0c0e), [0, 0, 0, .8]); b.box(0, 1.79, .126, .03, .035, .01, lin(0xe0b850)); }
  }, HD);
  if (f) s.tube([[1.775, 0, -.02, .078, .088, hr, [[HD, 1]]], [1.72, 0, -.034, .1, .094, hr, [[HD, 1]]], [1.64, 0, -.046, .108, .088, sh(hr, .92), [[HD, 1]]], [1.55, 0, -.056, .112, .078, sh(hr, .82), [[HD, .8], [3, .2]]], [1.47, 0, -.066, .104, .07, sh(hr, .72), [[HD, .5], [C, .5]]], [1.425, 0, -.074, .07, .05, sh(hr, .6), [[HD, .4], [C, .6]]]], 16, 3); // omuz hizasında saç
  // kollar
  for (const [q, a, fo, h] of [[1, 5, 6, 7], [-1, 8, 9, 10]]) {
    const slv = o.short ? sk : top, cuff = o.dress || o.short ? sk : shirt;
    s.tube([[1.485, q * .172, 0, .05 * w, .062 * bk, top, [[C, .65], [a, .35]]], [1.45, q * .206, 0, .062 * w, .068 * bk, top, [[a, 1]]], [1.36, q * .213, 0, .054 * w, .06 * bk, top, [[a, 1]]], [1.22, q * .212, 0, .047 * w, .052, slv, [[a, .85], [fo, .15]]], [1.16, q * .212, 0, .045 * w, .05, slv, [[a, .5], [fo, .5]]], [1.10, q * .213, 0, .044 * w, .048, slv, [[a, .12], [fo, .88]]], [.965, q * .215, 0, o.short ? .03 : .04 * w, o.short ? .034 : .043, slv, [[fo, 1]]], [.945, q * .215, 0, .034, .036, cuff, [[fo, 1]]], [.925, q * .215, 0, .027, .03, sk, [[fo, .5], [h, .5]]]], 10, 1);
    s.tube([[.93, q * .215, 0, .024, .03, sk, [[h, 1]]], [.885, q * .216, .004, .022, .042, sk, [[h, 1]]], [.845, q * .214, .006, .02, .04, sk, [[h, 1]]], [.79, q * .21, .008, .013, .03, sk, [[h, 1]]]], 8, 2); s.part(b => b.beam([q * .205, .895, .035], [q * .2, .84, .062], .02, sk, [0, 0, 0, 0]), h);
  }
  // bacaklar (70'ler: İspanyol paça)
  const fl = o.flare ?? 1, leg = o.dress ? sk : bot;
  for (const [q, t, k, ft] of [[1, 11, 12, 13], [-1, 14, 15, 16]]) {
    s.tube([[.94, q * .088, 0, .086, .1 * bk, leg, [[H, .6], [t, .4]]], [.84, q * .094, .002, .088 * w, .1 * bk, leg, [[t, 1]]], [.68, q * .098, .002, .073 * w, .082, leg, [[t, 1]]], [.55, q * .1, .003, .059 * w, .066, leg, [[t, .8], [k, .2]]], [.5, q * .1, .004, .057 * w, .064, leg, [[t, .5], [k, .5]]], [.44, q * .1, 0, .056 * w, .065, leg, [[t, .15], [k, .85]]], [.3, q * .1, -.006, o.dress ? .046 : .056, o.dress ? .055 : .066, leg, [[k, 1]]], [.1, q * .1, o.dress ? 0 : .004, o.dress ? .034 : .062 * fl, o.dress ? .038 : .076 * fl, leg, [[k, .9], [ft, .1]]], [.045, q * .1, o.dress ? 0 : .01, o.dress ? .032 : .066 * fl, o.dress ? .036 : .086 * fl, leg, [[k, .7], [ft, .3]]]], 10, 0);
    s.tube([[.1, q * .1, -.01, .036, .045, shoe, [[ft, 1]]], [.06, q * .1, .035, .046, .105, shoe, [[ft, 1]], .8], [.022, q * .1, .045, .05, .13, shoe, [[ft, 1]], .8], [0, q * .1, .045, .05, .13, sh(shoe, .5), [[ft, 1]], .8]], 12, 3);
  }
  return s.done();
}
const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82 }), shiny = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: .75 });

// ---------- Silah modelleri: namlu -y, üst +z ----------
const gunG = {}; const gmt = lin(0x24262a), wd = lin(0x54301a);
function gunGeo(k) {
  if (gunG[k]) return gunG[k]; const b = new GeoB(), bar = (y0, y1, z, w, d, c = gmt) => b.box(0, Math.min(y0, y1), z, w, Math.abs(y1 - y0), d, c, [0, 0, 0, 0], { bot: 1 });
  if (k === 'tabanca') { bar(-.02, -.24, .055, .028, .036); bar(-.03, -.1, .02, .024, .05); b.beam([0, -.02, .05], [0, .03, -.055], .036, wd, [0, 0, 0, 0]); }
  if (k === 'pompali') { bar(.06, -.75, .06, .024, .026); bar(-.3, -.72, .032, .024, .024); bar(-.36, -.54, .034, .05, .046, wd); bar(.08, -.14, .05, .04, .07); b.beam([0, .05, .05], [0, .42, -.02], .055, wd, [0, 0, 0, 0]); }
  if (k === 'taramali') { bar(.02, -.3, .055, .042, .05); bar(-.3, -.46, .056, .02, .02); b.beam([0, -.14, .04], [0, -.18, -.16], .034, gmt, [0, 0, 0, 0]); b.beam([0, 0, .05], [0, .04, -.06], .036, wd, [0, 0, 0, 0]); b.beam([0, .02, .06], [0, .28, .02], .022, gmt, [0, 0, 0, 0]); }
  if (k === 'tufek') { bar(.05, -.38, .05, .042, .06, wd); bar(-.36, -.84, .058, .02, .02); bar(.06, -.24, .07, .036, .04); b.beam([0, -.1, .03], [0, -.17, -.13], .036, gmt, [0, 0, 0, 0]); b.beam([0, .05, .05], [0, .4, -.01], .055, wd, [0, 0, 0, 0]); b.cylAx(0, -.02, .105, .001, .01, 4, gmt, [0, 0, 0, 0]); bar(.03, -.16, .105, .03, .03); }
  if (k === 'dinamit') { b.cyl(0, -.12, .02, .03, .03, .2, 8, lin(0xa52a1c)); b.cyl(0, .08, .02, .006, .006, .06, 4, lin(0xd8c89a)); }
  return gunG[k] = b.build(k === 'dinamit' ? 40 : 0);
}
const cache = new Map();
export class Human {
  constructor(look, key) {
    let g = key && cache.get(key); if (!g) { g = humanGeo(look); if (key) cache.set(key, g); }
    this.look = look; this.bones = B.map(b => { const o = new THREE.Bone(); o.name = b[0]; o.rotation.order = 'YXZ'; return o; }); B.forEach((b, i) => { const p = b[1]; this.bones[i].position.set(b[2] - (p < 0 ? 0 : B[p][2]), b[3] - (p < 0 ? 0 : B[p][3]), b[4] - (p < 0 ? 0 : B[p][4])); if (p >= 0) this.bones[p].add(this.bones[i]); });
    this.mesh = new THREE.SkinnedMesh(g, mat); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.add(this.bones[0]); this.mesh.bind(new THREE.Skeleton(this.bones)); this.mesh.boundingSphere = new THREE.Sphere(V(0, 1, 0), 1.7);
    this.root = new THREE.Group(); this.root.add(this.mesh); scene.add(this.root); this.scale = look.fem ? .95 : look.scale || 1; this.mesh.scale.setScalar(this.scale);
    this.gun = new THREE.Mesh(gunGeo('tabanca'), shiny); this.gun.castShadow = true; this.gun.visible = false; this.gun.position.set(0, -.06, .01); this.bones[BI.handR].add(this.gun);
    this.r = B.map(() => [0, 0, 0]); this.ph = Math.random() * 6; this.aimW = 0; this.crW = 0; this.recoil = 0; this.dieT = 0; this.hitT = 0; this.punchT = 0; this.seed = Math.random() * 10; this.hipY = 0; this.dir = Math.random() < .5 ? 1 : -1; this.mv = 0; this.reloadT = 0;
  }
  setGun(k) { this.gun.visible = !!k && k !== 'yumruk'; if (this.gun.visible) this.gun.geometry = gunGeo(k); this.gk = k; }
  muzzle(o) { return this.gun.localToWorld(o.set(0, { tabanca: -.26, pompali: -.77, taramali: -.48, tufek: -.86 }[this.gk] || -.1, .055)); }
  // s: {speed, side, aim, pitch, crouch, dead, sit, talk, hands, scared}
  pose(s, dt) {
    const T = this.t || (this.t = B.map(() => [0, 0, 0])); for (const v of T) v[0] = v[1] = v[2] = 0;
    const sp = s.speed || 0, run = clamp((sp - 2.2) / 3, 0, 1), wk = clamp(sp / 1.3, 0, 1); this.ph += dt * (sp > .1 ? lerp(5.4, 9.8, run) * clamp(sp / lerp(1.5, 5.6, run), .5, 1.35) : 0) * (s.back ? -1 : 1);
    this.aimW = lerp(this.aimW, s.aim ? 1 : 0, 1 - Math.exp(-14 * dt)); this.crW = lerp(this.crW, s.crouch ? 1 : 0, 1 - Math.exp(-10 * dt)); this.recoil *= Math.exp(-12 * dt); this.hitT = Math.max(0, this.hitT - dt * 3.5); this.punchT = Math.max(0, this.punchT - dt); this.reloadT = Math.max(0, this.reloadT - dt);
    const p = this.ph, S = Math.sin(p), C = Math.cos(p), a = this.aimW, cr = this.crW, br = Math.sin(G.t * 1.7 + this.seed) * .02, amp = lerp(.52, .95, run) * wk, set = (n, x, y = 0, z = 0) => { const t = T[BI[n]]; t[0] += x; t[1] += y; t[2] += z; };
    const legs = (q, th, sn) => { const l = Math.sin(p + q), k = Math.max(0, Math.cos(p + q)); set(th, -l * amp - .05 * wk - run * .12, 0, 0); set(sn, (k * lerp(.75, 1.7, run) + .08) * wk, 0, 0); set(th.replace('thigh', 'foot'), (-k * .15 + Math.max(0, -l) * .3) * wk); };
    legs(0, 'thighL', 'shinL'); legs(Math.PI, 'thighR', 'shinR'); set('thighL', 0, .08, .03 * (1 - wk)); set('thighR', 0, -.08, -.03 * (1 - wk));
    let hy = -Math.abs(C) * .0 + (Math.cos(p * 2) * -.018 * wk * (1 + run)) - run * .035;
    set('hips', run * .1, S * .09 * wk, S * .03 * wk); set('spine', run * .08 + br, -S * .1 * wk); set('chest', br * .7 + run * .05, -S * .1 * wk); set('head', -run * .15 - br, S * .08 * wk);
    const sw = lerp(.45, .95, run) * wk * (1 - a);
    set('armL', S * sw + .06, 0, .10); set('armR', -S * sw + .06, 0, -.10); set('foreL', -(.18 + run * 1.15 + Math.max(0, -S) * .3 * wk) * (1 - a)); set('foreR', -(.18 + run * 1.15 + Math.max(0, S) * .3 * wk) * (1 - a));
    if (cr > .01) { hy -= .36 * cr; set('thighL', -1.25 * cr); set('shinL', 1.5 * cr); set('thighR', -.75 * cr); set('shinR', 1.65 * cr); set('footL', -.25 * cr); set('footR', -.6 * cr); set('spine', .3 * cr * (1 - a * .6)); set('head', -.3 * cr * (1 - a)); }
    if (a > .01) { const pt = (s.pitch || 0), long = this.gk !== 'tabanca', rl = this.reloadT > 0 ? Math.sin(Math.min(1, this.reloadT) * 3.14) : 0, rc = this.recoil; set('spine', -pt * .3 * a); set('chest', -pt * .3 * a, long ? -.35 * a : 0); set('head', -pt * .3 * a, long ? .35 * a : 0);
      const ar = -1.5 - pt * .4 - rc * .3 + rl * .5; set('armR', ar * a - .06, (long ? .15 : .18) * a, .1 * a); set('foreR', -(long ? .35 : .05) * a - rc * .2 - rl * .5); set('handR', (long ? .35 : 0) * a); set('armL', (-1.42 - pt * .4) * a - .06, -(long ? .42 : .52) * a, -.1 * a); set('foreL', -(long ? .25 : .12) * a - rl * .8); }
    else if (this.gun.visible && !s.sit && this.gk !== 'tabanca' && this.gk !== 'dinamit') { set('armR', -.35, .1); set('foreR', -.9 * (1 - run * .5)); set('armL', -.5, -.5); set('foreL', -.8 * (1 - run * .6)); }
    if (this.punchT > 0) { const k = Math.sin((1 - this.punchT / .4) * Math.PI), n = this.pn ? 'L' : 'R', y = this.pn ? -1 : 1; set('arm' + n, -1.55 * k, y * .3 * k); set('fore' + n, .3 * k - .6 * (1 - k)); set('chest', .1, y * .5 * k); set(this.pn ? 'armR' : 'armL', -.7, 0); set(this.pn ? 'foreR' : 'foreL', -1.7); }
    if (this.hitT > 0) { set('chest', -.45 * this.hitT, .5 * this.dir * this.hitT); set('head', -.4 * this.hitT); set('spine', -.2 * this.hitT); }
    if (s.talk) { const q = G.t * 2.3 + this.seed; set('head', Math.sin(q * 1.7) * .06, Math.sin(q * .7) * .1); set('armR', -.45 - Math.sin(q) * .22, .1); set('foreR', -1 - Math.sin(q * 1.3) * .35); }
    if (s.hands) { set('armL', -2.5, 0, .25); set('armR', -2.5, 0, -.25); set('foreL', -.5); set('foreR', -.5); }
    if (s.scared) { set('armL', -1.6, -.3); set('armR', -1.6, .3); set('foreL', -1.9); set('foreR', -1.9); set('head', .3); }
    if (s.sit) { hy = -.42; T[11][0] = T[14][0] = -1.45; T[12][0] = T[15][0] = 1.35; T[5][0] = T[8][0] = -.9; T[6][0] = T[9][0] = -.7; }
    if (s.dead) { this.dieT = Math.min(1, this.dieT + dt * 1.9); const e = 1 - Math.pow(1 - this.dieT, 2.2), d = this.dir, q = this.seed; for (let i = 1; i < T.length; i++) for (let k = 0; k < 3; k++) T[i][k] *= 1 - e; this.mesh.rotation.x = -1.5 * e * (q > 4 ? 1 : -1); this.mesh.position.y = .13 * e; hy *= 1 - e; set('armL', -.5 * e, 0, (.7 + q * .08) * e); set('armR', -.3 * e, 0, -(1.3 - q * .06) * e); set('foreL', -.7 * e); set('foreR', -.4 * e); set('thighL', -.2 * e, .3 * e, .2 * e); set('thighR', -.55 * e, -.2 * e, -.1 * e); set('shinR', .9 * e); set('shinL', .2 * e); set('head', .1 * e, d * .7 * e); set('chest', 0, d * .15 * e); } else if (this.dieT) { this.dieT = 0; this.mesh.rotation.x = 0; this.mesh.position.y = 0; }
    const k = 1 - Math.exp(-(s.snap || 20) * dt); this.hipY = lerp(this.hipY, hy, k); this.bones[0].position.y = .95 + this.hipY;
    for (let i = 0; i < T.length; i++) { const r = this.r[i], t = T[i]; r[0] += (t[0] - r[0]) * k; r[1] += (t[1] - r[1]) * k; r[2] += (t[2] - r[2]) * k; this.bones[i].rotation.set(r[0], r[1], r[2]); }
  }
  dispose() { scene.remove(this.root); this.mesh.skeleton.dispose(); }
}

// ---------- Kıyafetler ----------
export const LOOKS = {
  deniz: { top: 0x5a3a24, bottom: 0x2c3646, shirt: 0xc9b58c, hair: HAIR[0], skin: SKINS[0], stache: 0, seventies: 1, flare: 1.15, shoes: 0x3a2417 },
  hagop: { top: 0x37506b, bottom: 0x37506b, open: false, jacket: false, belt: 1, hair: HAIR[3], stache: 1, skin: SKINS[2], hat: 'kasket', hatC: 0x37506b, bulk: 1.15 },
  nermin: { fem: 1, top: 0x8c3b2f, bottom: 0x3b2e2a, shirt: 0xe9dfc8, hair: HAIR[1], skin: SKINS[2], glasses: 1, flare: 1.3, coat: 1 },
  muhasebeci: { top: 0x6d6a5c, bottom: 0x6d6a5c, tie: 0x3a4a3a, hair: HAIR[3], glasses: 1, skin: SKINS[2] },
  riza: { top: 0x1f2c40, bottom: 0x1f2c40, tie: 0x9a7a2a, hat: 'kasket', hatC: 0x141c2a, beard: 1, hair: HAIR[3], skin: SKINS[1], bulk: 1.25, scale: 1.06 },
  gulizar: { fem: 1, top: 0xa11235, dress: 1, hair: HAIR[0], skin: SKINS[2], shoes: 0x8a0f2c },
  cevat: { top: 0x8a8576, bottom: 0x57534a, tie: 0x6a2a20, glasses: 1, coat: 1, hat: 'fedora', hatC: 0x57534a, hair: HAIR[2], skin: SKINS[0], scale: 1.04 },
  saffet: { top: 0xe9e2d0, bottom: 0xe9e2d0, shirt: 0x24201c, tie: 0xa3211f, hair: HAIR[3], stache: 1, skin: SKINS[0], bulk: 1.18, shoes: 0xe0d8c4 },
  polis: { top: 0x24324c, bottom: 0x1b253a, shirt: 0xb9c4d0, tie: 0x141a26, hat: 'polis', skin: SKINS[0], belt: 1 },
};
const THUG = { rihtim: [[0x2e3b46, 0x23282e], [0x4b4a3f, 0x2c2b26], [0x5b3a2a, 0x23282e]], dumanli: [[0x5c5548, 0x3a352c], [0x46503c, 0x2c2f26], [0x6a4a30, 0x2e2a26]], neonluk: [[0x5a1f33, 0x201a22], [0x2a2434, 0x1c1a24], [0x6b5426, 0x241d14]], camlitepe: [[0x1c1d22, 0x1c1d22], [0x26282c, 0x26282c], [0x2c2a28, 0x1e1d1c]] };
export function thugLook(d, r) { const c = r.pick(THUG[d] || THUG.neonluk), i = r.int(0, 9), q = rng(i * 7 + c[0]); return [{ top: c[0], bottom: c[1], shirt: q.pick([0xd8cfb8, 0x9a2a2a, 0x202024, 0xc9a55a]), tie: d === 'camlitepe' ? 0x101012 : null, hat: q.pick([null, null, 'fedora', 'kasket']), hatC: c[1], stache: q() < .5, beard: q() < .25, glasses: q() < .3, skin: q.pick(SKINS), hair: q.pick(HAIR), seventies: 1, flare: 1.15, bulk: q.range(1, 1.2) }, 't' + d + c[0] + i]; }
export function pedLook(r) { const i = r.int(0, 15), q = rng(i * 131 + 5), fem = q() < .45, C = [0xa8683a, 0x5a6e52, 0x8c8262, 0x3f5b70, 0x9a4a3a, 0xc9a45a, 0x7a6a8a, 0xd8ccb0, 0x4a3a30, 0x2f5d57]; return [{ fem, top: q.pick(C), bottom: q.pick(C), shirt: q.pick([0xe8e0d0, 0xc97b4a, 0xd9b75a, 0x8aa0a0]), dress: fem && q() < .5, coat: q() < .25, hat: !fem && q() < .3 ? q.pick(['kasket', 'fedora']) : null, stache: !fem && q() < .5, glasses: q() < .2, skin: q.pick(SKINS), hair: q.pick(HAIR), seventies: 1, flare: q.range(1, 1.4), bulk: q.range(.95, 1.2) }, 'p' + i]; }
