// İnsan canlandırma: adım ve el IK'sı, yüz ifadesi, isabet tepkisi, fizikli düşme
import { THREE, G, GeoB, Solid, V, lin, clamp, lerp, smooth, wrap } from './util.js';
import { scene } from './render.js';
import { B, BI, geoFor, humanMat } from './humans.js';

const shiny = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .32, metalness: .8 });
const Q = () => new THREE.Quaternion(), X1 = V(1, 0, 0), Y1 = V(0, 1, 0);

// ---------- Silah modelleri: namlu -y, üst +z ----------
const gunG = {}; const gmt = lin(0x24262a), wd = lin(0x54301a), wd2 = lin(0x3c2010);
function gunGeo(k, prt = '') { // prt: '' tümü, 'g' yalnız gövde, 's' şarjör, 'm' sürgü/pompa/kurma kolu
  const K = k + prt; if (gunG[K]) return gunG[K]; const all = !prt, gv = all || prt === 'g', sj = all || prt === 's', mk = all || prt === 'm', b = new GeoB(), bar = (y0, y1, z, w, d, c = gmt) => b.box(0, Math.min(y0, y1), z, w, Math.abs(y1 - y0), d, c, [0, 0, 0, 0], { bot: 1 }), pipe = (y0, y1, z, r, c = gmt) => b.cyl(0, Math.min(y0, y1), z, r, r, Math.abs(y1 - y0), 10, c), guard = (y, z) => { b.beam([0, y, z], [0, y - .01, z - .035], .007, gmt); b.beam([0, y - .01, z - .035], [0, y - .055, z - .035], .007, gmt); b.beam([0, y - .055, z - .035], [0, y - .06, z], .007, gmt); b.beam([0, y - .03, z], [0, y - .034, z - .022], .006, gmt); };
  if (k === 'tabanca') { if (gv) { pipe(-.12, -.225, .064, .008); bar(.02, -.15, .036, .022, .024); b.beam([0, -.012, .04], [0, .022, -.062], .034, wd); guard(-.03, .03); } if (sj) { b.beam([0, -.004, .02], [0, .02, -.056], .019, gmt); b.beam([0, .02, -.058], [0, .024, -.068], .036, gmt); } if (mk) { bar(.035, -.2, .062, .025, .03); bar(.03, -.02, .08, .006, .006); bar(-.18, -.19, .081, .005, .008); } if (mk) for (let i = 0; i < 4; i++) bar(.028 - i * .007, .025 - i * .007, .062, .027, .02, lin(0x101113)); }
  if (k === 'pompali' && prt === 's') { b.cyl(0, -.03, 0, .0105, .0105, .05, 8, lin(0xa52a1c)); b.cyl(0, .02, 0, .0115, .0115, .012, 8, lin(0xd8a94a)); }
  if (k === 'pompali' && mk) { bar(-.28, -.46, .036, .042, .04, wd); for (let i = 0; i < 5; i++) bar(-.3 - i * .032, -.306 - i * .032, .036, .046, .044, wd2); }
  if (k === 'pompali' && gv) { pipe(.02, -.72, .066, .012); pipe(-.12, -.68, .038, .011); bar(.07, -.13, .054, .036, .062); bar(-.71, -.715, .081, .005, .008); b.beam([0, .05, .045], [0, .13, .01], .036, wd); b.beam([0, .12, .015], [0, .31, -.005], .048, wd); b.beam([0, .305, -.005], [0, .32, -.006], .05, gmt); guard(-.01, .024); }
  if (k === 'taramali' && sj) { b.beam([0, -.13, .035], [0, -.16, -.17], .026, gmt); for (let i = 0; i < 4; i++) b.beam([0, -.137 - i * .006, -.02 - i * .036], [0, -.138 - i * .006, -.026 - i * .036], .029, lin(0x101113)); }
  if (k === 'taramali' && mk) { b.beam([.018, -.06, .066], [.05, -.06, .066], .012, gmt); b.beam([.019, -.03, .066], [.019, -.1, .066], .007, lin(0x08090a)); }
  if (k === 'taramali' && gv) { bar(.05, -.24, .058, .036, .046); pipe(-.24, -.4, .058, .016); pipe(-.4, -.44, .058, .009); for (let i = 0; i < 5; i++) for (const q of [-1, 1]) b.box(q * .014, -.27 - i * .028, .058, .008, .012, .012, lin(0x08090a)); b.beam([0, .0, .035], [0, .03, -.062], .032, wd); b.beam([0, .05, .05], [0, .26, .02], .012, gmt); b.beam([0, .26, .05], [0, .27, -.05], .016, gmt); guard(-.022, .034); bar(-.41, -.415, .078, .005, .016); }
  if (k === 'tufek' && sj) b.beam([0, -.1, .03], [0, -.13, -.07], .028, gmt);
  if (k === 'tufek' && mk) { b.beam([.012, .0, .07], [.05, .012, .06], .009, gmt); b.beam([.05, .012, .06], [.056, .014, .058], .016, gmt); bar(.03, -.05, .07, .034, .018, lin(0x6a6c70)); }
  if (k === 'tufek' && gv) { bar(.05, -.36, .05, .036, .046, wd); pipe(-.3, -.82, .064, .01); bar(-.8, -.81, .082, .005, .016); bar(.06, -.24, .07, .032, .03); b.beam([0, .05, .045], [0, .13, .012], .036, wd); b.beam([0, .12, .015], [0, .31, -.005], .048, wd); pipe(.05, -.2, .115, .014); pipe(-.2, -.24, .115, .019); pipe(.09, .05, .115, .017); bar(-.02, -.04, .092, .012, .03); bar(-.12, -.14, .092, .012, .03); guard(-.015, .028); }
  if (k === 'dinamit') { for (const [x, z] of [[-.016, 0], [.016, 0], [0, .026]]) b.cyl(x, -.12, .01 + z, .015, .015, .2, 8, lin(0xa52a1c)); b.cyl(0, -.05, .02, .036, .036, .02, 10, lin(0x1c1a18)); b.cyl(0, .08, .02, .004, .004, .07, 4, lin(0xd8c89a)); }
  return gunG[K] = b.build(40);
}

// ---------- Fizikli düşme (Verlet noktaları) ----------
const RP = ['thighL', 'thighR', 'neck', null, 'armL', 'armR', 'foreL', 'foreR', null, null, 'shinL', 'shinR', 'footL', 'footR'], RR = [.1, .1, .08, .1, .07, .07, .05, .05, .045, .045, .065, .065, .06, .06];
const LK = [[0, 1], [0, 4], [1, 5], [0, 5], [1, 4], [4, 5], [2, 4], [2, 5], [2, 0], [2, 1], [3, 2], [3, 4], [3, 5], [4, 6], [6, 8], [5, 7], [7, 9], [0, 10], [10, 12], [1, 11], [11, 13]];
class Ragdoll {
  constructor(h, vx, vz, im) {
    h.root.updateWorldMatrix(true, true); this.h = h; const sc = h.scale;
    this.p = RP.map((n, i) => { const o = V(); if (n) return h.bones[BI[n]].getWorldPosition(o); return h.bones[BI[i === 3 ? 'head' : i === 8 ? 'handL' : 'handR']].localToWorld(i === 3 ? o.set(0, .12, .01) : o.set(0, -.08, 0)); });
    const s = 1 / 60; this.o = this.p.map((p, i) => { const up = i < 2 || i > 9 ? .45 : i === 3 ? 1.35 : 1, k = im?.part === 'bacak' ? (i > 9 ? 1.5 : .35) : im?.part === 'kafa' ? (i === 3 ? 1.9 : up * .7) : up; return p.clone().sub(V(vx * .8 + (im?.x || 0) * k + (Math.random() - .5) * .5, (im?.y || 0) * k, vz * .8 + (im?.z || 0) * k + (Math.random() - .5) * .5).multiplyScalar(s)); });
    this.l = LK.map(([a, b]) => [a, b, this.p[a].distanceTo(this.p[b])]); this.t = 0; this.acc = 0; this.still = 0; this.sc = sc;
  }
  sub() {
    const { p, o } = this, g = -9.8 / 3600; let mv = 0;
    for (let i = 0; i < 14; i++) { const a = p[i], b = o[i], vx = (a.x - b.x) * .992, vy = (a.y - b.y) * .996, vz = (a.z - b.z) * .992; b.copy(a); a.x += vx; a.y += vy + g; a.z += vz; mv = Math.max(mv, Math.abs(vx) + Math.abs(vy) + Math.abs(vz)); }
    const f = this.front(); // diz geriye, dirsek öne kırılmasın
    for (const [h, k, a, s] of [[0, 10, 12, 1], [1, 11, 13, 1], [4, 6, 8, -1], [5, 7, 9, -1]]) { const mx = (p[h].x + p[a].x) / 2, my = (p[h].y + p[a].y) / 2, mz = (p[h].z + p[a].z) / 2, d = ((p[k].x - mx) * f.x + (p[k].y - my) * f.y + (p[k].z - mz) * f.z) * s; if (d < .02) { const q = (.02 - d) * .35 * s; p[k].addScaledVector(f, q); p[a].addScaledVector(f, -q * .5); } }
    for (let n = 0; n < 7; n++) {
      for (const [a, b, L] of this.l) { const A = p[a], C = p[b], dx = C.x - A.x, dy = C.y - A.y, dz = C.z - A.z, d = Math.hypot(dx, dy, dz) || 1e-5, k = (d - L) / d * .5; A.x += dx * k; A.y += dy * k; A.z += dz * k; C.x -= dx * k; C.y -= dy * k; C.z -= dz * k; }
      for (const [a, b, L] of [[12, 13, .16], [10, 11, .15], [3, 0, .55], [8, 0, .2], [9, 1, .2], [12, 0, .4], [13, 1, .4]]) { const d = p[a].distanceTo(p[b]); if (d < L) { const k = (L - d) / (d || 1) * .4, v = p[a].clone().sub(p[b]).multiplyScalar(k); p[a].add(v); p[b].sub(v); } }
      for (let i = 0; i < 14; i++) { const a = p[i], r = RR[i], y = this.gy[i] + r; if (a.y < y) { a.y = y; const b = o[i]; b.x += (a.x - b.x) * .32; b.z += (a.z - b.z) * .32; b.y = a.y; } }
    }
    for (let i = 0; i < 14; i++) if (this.nr) Solid.push(p[i], RR[i], p[i].y - .3, 0);
    return mv;
  }
  front() { const p = this.p, x = p[4].clone().sub(p[5]).add(p[0]).sub(p[1]), u = p[2].clone().multiplyScalar(2).sub(p[0]).sub(p[1]); return x.cross(u).normalize(); }
  step(dt) {
    if (this.still > 40 || this.t > 9) return false; this.t += dt; this.acc = Math.min(this.acc + dt, .1);
    this.nr = Solid.near(this.p[0].x, this.p[0].z, 1.6).length > 0; this.gy = this.p.map(q => Math.max(G.groundY(q.x, q.z), this.nr ? Solid.topAt(q.x, q.z, q.y) : 0));
    while (this.acc > 0) { this.acc -= 1 / 60; const m = this.sub(); this.still = m < .0035 ? this.still + 1 : 0; } this.apply(); return true;
  }
  apply() {
    const h = this.h, s = this.sc, mid = this.p[0].clone().add(this.p[1]).multiplyScalar(.5), r = h.root; r.position.set(mid.x, G.groundY(mid.x, mid.z), mid.z); r.rotation.y = 0;
    const L = this.p.map(q => q.clone().sub(r.position).divideScalar(s)), sub = (a, b) => L[a].clone().sub(L[b]); const hm = L[0].clone().add(L[1]).multiplyScalar(.5), sm = L[4].clone().add(L[5]).multiplyScalar(.5);
    const bas = (x, up, q) => { const z = x.clone().cross(up).normalize(), y = z.clone().cross(x.clone().normalize()).normalize(); return q.setFromRotationMatrix(M4.makeBasis(x.clone().normalize(), y, z)); };
    const up = sm.clone().sub(hm), qH = bas(sub(0, 1), up, Q()), qC = bas(sub(4, 5), L[2].clone().sub(hm), Q()), qS = qH.clone().slerp(qC, .5), b = h.bones; b[0].position.copy(hm).add(V(0, .03, 0).applyQuaternion(qH));
    const cy = Y1.clone().applyQuaternion(qC), hd = sub(3, 2).normalize(), qHd = Q().setFromUnitVectors(cy, hd).multiply(qC), qN = qC.clone().slerp(qHd, .5), loc = (i, p, c) => b[i].quaternion.copy(p).invert().multiply(c);
    b[0].quaternion.copy(qH); loc(1, qH, qS); loc(2, qS, qC); loc(3, qC, qN); loc(4, qN, qHd);
    const limb = (i, par, a, k, e, sg) => { const u1 = sub(k, a).normalize(), u2 = sub(e, k).normalize(); let z = u2.clone().addScaledVector(u1, -u1.dot(u2)).multiplyScalar(sg); const fz = V(0, 0, 1).applyQuaternion(par), l = z.length(); z.addScaledVector(fz.addScaledVector(u1, -u1.dot(fz)), Math.max(0, .35 - l)); z.normalize(); const y1 = u1.clone().negate(), x = y1.clone().cross(z).normalize(); z = x.clone().cross(y1); const q1 = Q().setFromRotationMatrix(M4.makeBasis(x, y1, z)), y2 = u2.clone().negate(), z2 = x.clone().cross(y2).normalize(), x2 = y2.clone().cross(z2), q2 = Q().setFromRotationMatrix(M4.makeBasis(x2, y2, z2)); loc(i, par, q1); loc(i + 1, q1, q2); b[i + 2].quaternion.setFromAxisAngle(X1, sg < 0 ? .55 : -.25); };
    limb(5, qC, 4, 6, 8, 1); limb(8, qC, 5, 7, 9, 1); limb(11, qH, 0, 10, 12, -1); limb(14, qH, 1, 11, 13, -1);
  }
}
const M4 = new THREE.Matrix4();

// ---------- İnsan ----------
const L1 = .42, L2 = .41, tq = Array.from({ length: 12 }, Q), v1 = V(), v2 = V(), v3 = V(), v4 = V(), v5 = V(), v6 = V();
// -y ekseni f'ye, +z ekseni u'ya bakan dönüş
function face(f, u, q) { v4.copy(f).normalize().negate(); v5.copy(u).addScaledVector(v4, -u.dot(v4)).normalize(); v6.crossVectors(v4, v5); return q.setFromRotationMatrix(M4.makeBasis(v6, v4, v5)); }
// Ses şekli: [çene, genişlik (+yayvan, -yuvarlak), üst dudak]
const SES = { a: [.15, .1, .5], e: [.1, .6, .45], ı: [.05, .35, .2], i: [.045, .9, .3], o: [.1, -.85, .2], ö: [.09, -.9, .3], u: [.045, -1, .2], ü: [.04, -1, .3], m: [0, .05, -.5], b: [0, 0, -.6], p: [0, 0, -.6], f: [.025, .15, .6], v: [.025, .1, .6], ş: [.03, -.55, .5], ç: [.03, -.5, .5], c: [.035, -.45, .5], j: [.03, -.5, .5], s: [.02, .45, .3], z: [.02, .4, .3], l: [.06, .2, .2], r: [.05, .1, .2], t: [.03, .3, .2], d: [.035, .3, .2], n: [.035, .25, .2], y: [.035, .6, .2], k: [.05, .15, .2], g: [.05, .15, .2], ğ: [.06, .1, .2], h: [.08, .1, .3] }, SUS = [0, 0, 0];
const MIRIL = 'valla ben sana dedim oğlum o iş öyle olmaz, sabah gel konuşuruz. bu liman kimseye yar olmadı ki abi... geçen gün gördüm, bizim köşede bekliyordu; ';
const ses = (t, i) => SES[(t[Math.floor(i)] || ' ').toLocaleLowerCase('tr')] || SUS;
let uretT = 0; // yakın modeller aynı karede yığılmaz, arada uzak hali görünür
export class Human {
  constructor(look, key) {
    this.geo = geoFor(look, key); this.look = look; this.bones = B.map(b => { const o = new THREE.Bone(); o.name = b[0]; o.rotation.order = 'YXZ'; return o; });
    B.forEach((b, i) => { const p = b[1]; this.bones[i].position.set(b[2] - (p < 0 ? 0 : B[p][2]), b[3] - (p < 0 ? 0 : B[p][3]), b[4] - (p < 0 ? 0 : B[p][4])); if (p >= 0) this.bones[p].add(this.bones[i]); });
    this.mesh = new THREE.SkinnedMesh(this.geo[1], humanMat); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.add(this.bones[0]); this.mesh.bind(new THREE.Skeleton(this.bones)); this.mesh.boundingSphere = new THREE.Sphere(V(0, 1, 0), 1.9);
    this.root = new THREE.Group(); this.root.add(this.mesh); scene.add(this.root); this.scale = look.fem ? .95 : look.scale || 1; this.mesh.scale.setScalar(this.scale);
    this.gun = new THREE.Mesh(gunGeo('tabanca'), shiny); this.gun.castShadow = true; this.gun.visible = false; this.gun.position.set(.021, -.055, .0); this.bones[BI.handR].add(this.gun); this.agz = [0, 0, 0]; this.dis = this.hizT = 0; this.reloadD = 1; this.cyc = 0; this.browY = this.bones[BI.brow].position.y;
    this.r = B.map(() => [0, 0, 0]); this.ph = Math.random(); this.aimW = this.crW = this.recoil = this.hitT = this.punchT = this.reloadT = this.hipY = this.runW = this.wkW = this.airW = this.gdW = this.cryW = this.cvW = 0; this.seed = Math.random() * 10; this.atk = null; this.rag = null; this.hx = this.hz = 0; this.limp = 0; this.dirS = 0; this.lookS = this.lookP = 0; this.blk = Math.random() * 4; this.jw = 0; this.armW = [0, 0]; this.lean = 0; this.lx = 0; this.sway = 0;
  }
  lod(d) { const az = G.settings.quality === 'dusuk'; let y = d < (az ? 12 : 24) ? 0 : 1; if (!y && !this.geo.hazir) { const t = performance.now(); if (t < uretT || az && G.combatHeat) y = 1; else { this.geo[0]; uretT = performance.now() + (az ? 600 : 180); } } const g = this.geo[y]; if (this.mesh.geometry !== g) this.mesh.geometry = g; }
  setGun(k) { this.gun.visible = !!k && k !== 'yumruk'; if (this.gun.visible) this.gun.geometry = gunGeo(k); const o = this.gk; this.gk = this.gun.visible ? k : null; if (this.pr) this.pr.forEach(m => m.visible = false); this.cyc = 0; if (this.gk && o !== k) this.cek = 1; }
  reload(d) { this.reloadT = this.reloadD = d; this.dus = 0; }
  // şarjör, sürgü ve pompa ayrı parça olarak yalnız yakında ve oynarken çizilir
  parca(rl, near) {
    const k = this.gk, on = near && k && k !== 'dinamit' && (rl >= 0 || this.cyc > 0 || this.recoil > .06); if (!on) { if (this.po) { this.po = 0; this.pr.forEach(m => m.visible = false); if (k) this.gun.geometry = gunGeo(k); } return; }
    if (!this.pr) { this.pr = [0, 0, 0].map(() => { const m = new THREE.Mesh(gunGeo('tabanca', 's'), shiny); m.castShadow = true; return m; }); this.gun.add(this.pr[0], this.pr[1]); this.bones[BI.handL].add(this.pr[2]); }
    const [mg, sl, el] = this.pr; if (this.po !== k) { this.po = k; this.gun.geometry = gunGeo(k, 'g'); mg.geometry = el.geometry = gunGeo(k, 's'); sl.geometry = gunGeo(k, 'm'); } const pm = k === 'pompali'; sl.visible = true;
    mg.visible = !pm && (rl < .24 || rl > .66); el.visible = rl >= 0 && (pm ? rl > .3 && rl < .78 : rl > .42 && rl <= .66 || rl > .16 && rl < .3); if (pm) { el.position.set(-.012, -.1, .035); el.rotation.set(1.2, 0, 0); } else { el.position.set(-.02, -.14, .02); el.rotation.set(-1.1, 0, .2); }
    if (!pm && rl >= .3 && !this.dus) { this.dus = 1; el.updateWorldMatrix(true, false); G.dusur?.(gunGeo(k, 's'), shiny, el.matrixWorld, 0, -.4, 0, 9); }
    const c = this.cyc > 0 ? Math.sin(clamp((1 - this.cyc) * 1.5 - .25, 0, 1) * Math.PI) : 0, back = pm ? c * .12 : Math.max(rl > .8 && rl < .91 ? smooth(.8, .86, rl) : 0, clamp(this.recoil * 1.6 - .6, 0, 1)) * { tabanca: .042, taramali: .05, tufek: .07 }[k]; sl.position.y = back;
  }
  muzzle(o) { this.gun.updateWorldMatrix(true, false); return this.gun.localToWorld(o.set(0, { tabanca: -.24, pompali: -.74, taramali: -.46, tufek: -.84 }[this.gk] || -.1, .062)); }
  // yön: dünya ekseninde darbe; bölge: 'kafa' | 'kol' | 'bacak' | 'govde'
  hit(dx, dz, part, k = 1) { const a = this.root.rotation.y, l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; this.hx = (dx * Math.cos(a) - dz * Math.sin(a)); this.hz = (dx * Math.sin(a) + dz * Math.cos(a)); this.hitT = 1; this.hitK = k; this.part = part; if (part === 'bacak') this.limp = 5; }
  strike(k, dur) { this.atk = { k, t: 0, d: dur }; }
  fall(vx, vz, im) { if (!this.rag) { if (this.geo.hazir) this.mesh.geometry = this.geo[0]; this.mesh.boundingSphere.radius = 2.6; this.rag = new Ragdoll(this, vx, vz, im); this.bones[BI.jaw].rotation.x = .12; this.bones[BI.lid].rotation.x = .55; } }
  kick(x, y, z) { if (!this.rag) return; const r = this.rag; r.still = 0; r.t = Math.min(r.t, 5); r.o.forEach(o => { o.x -= x / 60 * (.7 + Math.random() * .6); o.y -= y / 60 * (.7 + Math.random() * .6); o.z -= z / 60 * (.7 + Math.random() * .6); }); }
  up() { this.rag = null; this.mesh.boundingSphere.radius = 1.9; this.bones[0].position.set(0, .95, 0); }
  // s: {speed, dir, aim, pitch, crouch, dead, sit, talk, hands, scared, guard, cover, lean, air, carry, look, blind}
  pose(s, dt) {
    if (this.rag) { this.rag.step(dt); return; } if (s.dead) { this.fall(0, 0, null); return; }
    const T = this.t || (this.t = B.map(() => [0, 0, 0])); for (const v of T) v[0] = v[1] = v[2] = 0; const ease = (n, to, k) => this[n] = lerp(this[n], to, 1 - Math.exp(-k * dt));
    const sp = s.speed || 0, run = ease('runW', clamp((sp - 1.9) / 3.4, 0, 1), 9), wk = ease('wkW', clamp(sp / .7, 0, 1), 11), a = ease('aimW', s.aim ? 1 : 0, 15), cr = ease('crW', s.crouch ? 1 : 0, 10), air = ease('airW', s.air ? 1 : 0, 14), gd = ease('gdW', s.guard ? 1 : 0, 11), cv = ease('cvW', s.cover ? 1 : 0, 9), ln = ease('lean', s.lean || 0, 11);
    this.recoil *= Math.exp(-(this.gk === 'pompali' || this.gk === 'tufek' ? 8 : 13) * dt); this.cyc = Math.max(0, this.cyc - dt / .52); this.cek = Math.max(0, (this.cek || 0) - dt / .34); this.hitT = Math.max(0, this.hitT - dt * 2.6); this.limp = Math.max(0, this.limp - dt); this.reloadT = Math.max(0, this.reloadT - dt); if (this.punchT > 0 && !this.atk) this.strike(this.pn ? 'sol' : 'sag', .42); this.punchT = 0;
    const set = (n, x, y = 0, z = 0) => { const t = T[BI[n]]; t[0] += x; t[1] += y; t[2] += z; }, br = Math.sin(G.t * 1.6 + this.seed) * .022, K = this.atk; if (K && (K.t += dt) > K.d) this.atk = null;
    // --- adım: ayak yörüngesi + iki kemikli çözüm ---
    const cyc = lerp(clamp(.55 + sp * .52, .6, 1.5), 2.95, run), st = lerp(.62, .37, run), tr = Math.min(cyc * st, lerp(.66, .92, run)) * (1 - cr * .25); this.ph = (this.ph + dt * sp / cyc) % 1; this.dirS += wrap((s.dir || 0) - this.dirS) * (1 - Math.exp(-10 * dt)); const cd = Math.cos(this.dirS), sd = Math.sin(this.dirS), P = this.ph, S = Math.sin(P * 6.28319), C2 = Math.cos(P * 12.56637);
    this.sway = Math.sin(G.t * .45 + this.seed) * (1 - wk) * (1 - a) * (1 - cr) * (1 - gd); let hy = -.012 - wk * lerp(.03, .055, run) - C2 * wk * lerp(.016, .034, run) - .4 * cr - .05 * gd - .035 * a * (1 - cr); const lim = this.limp > 0 ? .5 : 0;
    const kick = K?.k === 'tekme' ? Math.sin(clamp(K.t / K.d, 0, 1) * Math.PI) : 0; const hipX = this.sway * .028 - (cr > .5 ? 0 : 0);
    const leg = (i, th, sg, o) => { const f = (P + o) % 1; let fz, up, pt; if (f < st) { const u = f / st; fz = tr * (.5 - u); up = smooth(.62, 1, u) * lerp(.045, .1, run); pt = u < .15 ? -.32 * (1 - u / .15) * (1 - run) : smooth(.6, 1, u) * .75; } else { const u = (f - st) / (1 - st), e = u * u * (3 - 2 * u); fz = tr * (e - .5); up = Math.sin(Math.pow(u, .8) * Math.PI) * lerp(.085, .36, run) + (1 - u) * lerp(.045, .1, run); pt = lerp(.85, -.3 * (1 - run), u); } if (lim && sg > 0) up *= .4;
      let fx = fz * sd; fz = fz * cd; const id = 1 - wk; fz *= wk; fx *= wk; up *= wk; pt *= wk * (cd > -.2 ? 1 : -.4); fz += id * sg * .03 + (cr * (sg > 0 ? .2 : -.2) + a * (sg > 0 ? .13 : -.13) * (1 - cr) + gd * (sg > 0 ? .16 : -.16)) * (1 - wk * .8); fx += sg * (.02 + .045 * a + .05 * gd + .06 * cr) - hipX; if (cr > .01 && sg < 0) { pt += .75 * cr * (1 - wk * .4); up += .05 * cr; } if (air > .01) { up += air * (sg > 0 ? .34 : .16); fz += air * (sg > 0 ? .16 : -.14); pt += .5 * air; } if (kick && sg < 0) { fz = lerp(fz, .72, kick); up = lerp(up, .82, kick); pt = lerp(pt, -.6, kick); }
      const d = Math.max(.12, .92 + hy - .09 - up), lz = Math.atan2(fx, d), dd = Math.hypot(d, fx), D = clamp(Math.hypot(dd, fz), .2, L1 + L2 - .002), al = Math.acos(clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1)), be = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2), -1, 1)), x = -(Math.atan2(fz, dd) + al); set(th, x, 0, lz); T[i + 1][0] += be; T[i + 2][0] += pt - x - be; T[i + 2][1] += sg * .16 * (1 - run); };
    leg(11, 'thighL', 1, 0); leg(14, 'thighR', -1, .5);
    set('hips', 0, 0, S * .035 * wk + this.sway * .03); set('spine', run * .17 * cd + br * .6 + cr * .34 + gd * .1 + .1 * air, -S * lerp(.06, .13, run) * wk, -S * .03 * wk - this.sway * .04 - ln * .22); set('chest', br * .8 + run * .07 * cd + cr * .12, -S * lerp(.06, .15, run) * wk, -this.sway * .02 - ln * .2); set('neck', -run * .1); set('head', -run * .12 * cd - br - cr * .38 * (1 - a * .4), S * lerp(.08, .2, run) * wk, ln * .3);
    const sw = lerp(.42, .85, run) * wk; set('armL', S * sw + .05 - br, 0, .09 + run * .06); set('armR', -S * sw + .05 - br, 0, -.09 - run * .06); set('foreL', -.2 - run * 1.25 - Math.max(0, -S) * .35 * wk, 0, 0); set('foreR', -.2 - run * 1.25 - Math.max(0, S) * .35 * wk, 0, 0); if (cr > .01) { set('armL', -.35 * cr); set('armR', -.35 * cr); set('foreL', -.7 * cr); set('foreR', -.7 * cr); }
    if (air > .01) { set('armL', -.5 * air, 0, .5 * air); set('armR', -.5 * air, 0, -.5 * air); }
    if (this.hitT > 0) { const k = this.hitT * this.hitT * (this.hitK || 1), w = this.part; set('chest', this.hz * .42 * k, (w === 'kol' ? .6 : .3) * Math.sign(this.hx || 1) * k, -this.hx * .38 * k); set('spine', this.hz * .25 * k, 0, -this.hx * .2 * k); set('head', this.hz * (w === 'kafa' ? .8 : -.2) * k, 0, -this.hx * (w === 'kafa' ? .6 : -.1) * k); if (w === 'bacak') { hy -= .13 * k; set('spine', .35 * k); } }
    const long = this.gk && this.gk !== 'tabanca' && this.gk !== 'dinamit', p = s.pitch || 0; if (a > .01) { set('chest', -p * .22 * a, (long ? -.55 : -.12) * a); set('spine', -p * .16 * a); set('head', -p * .5 * a, (long ? .55 : .12) * a, long ? -.12 * a : 0); }
    if (gd > .01) { set('chest', .06 * gd, -.4 * gd); set('head', .12 * gd, .38 * gd); }
    if (K) { const u = clamp(K.t / K.d, 0, 1), e = Math.sin(smooth(.12, .85, u) * Math.PI), c = K.k; set('chest', c === 'aparkat' ? -.25 * e : .08 * e, (c === 'sol' ? -.35 : c === 'tekme' ? .3 : 1) * e); if (c === 'tekme') set('spine', -.4 * e); set('spine', c === 'aparkat' ? .3 * (1 - e) * smooth(0, .3, u) : 0, (c === 'sol' ? -.1 : .3) * e); }
    if (s.talk) { const q = G.t * 1.9 + this.seed; set('head', Math.sin(q * 1.7) * .05, Math.sin(q * .7) * .1, Math.sin(q * .9) * .04); set('chest', 0, Math.sin(q * .5) * .05); if (!this.gk) { const g = smooth(-.2, .8, Math.sin(q * .55)); set('armR', -.42 * g - Math.sin(q) * .12, .15 * g); set('foreR', -1.05 * g - Math.sin(q * 1.3) * .25); set('handR', 0, 0, -.35 * g); } }
    if (s.hands) { set('armL', -2.5, 0, .25); set('armR', -2.5, 0, -.25); set('foreL', -.5); set('foreR', -.5); } if (s.scared) { set('armL', -1.6, -.3); set('armR', -1.6, .3); set('foreL', -1.9); set('foreR', -1.9); set('head', .3); }
    if (s.sit) { hy = -.42; T[11][0] = T[14][0] = -1.45; T[12][0] = T[15][0] = 1.35; T[11][2] = .1; T[14][2] = -.1; T[13][0] = T[16][0] = .1; }
    // bakış
    const lk = s.look == null || a > .5 ? 0 : clamp(s.look, -1.2, 1.2) * (1 - run * .4); this.lookS += (lk - this.lookS) * (1 - Math.exp(-6 * dt)); this.lookP += ((s.lookP || 0) - this.lookP) * (1 - Math.exp(-6 * dt)); set('neck', -this.lookP * .3, this.lookS * .35); set('head', -this.lookP * .5, this.lookS * .55); set('chest', 0, this.lookS * .1);
    this.expr(s, dt, T, a, gd);
    const k0 = 1 - Math.exp(-22 * dt), kl = 1 - Math.exp(-42 * dt); this.hipY = lerp(this.hipY, hy, k0); this.bones[0].position.set(hipX, .95 + this.hipY, 0);
    for (let i = 0; i < T.length; i++) { const r = this.r[i], t = T[i], k = i > 10 && i < 17 ? kl : i > 16 && i < 21 ? 1 : k0; r[0] += (t[0] - r[0]) * k; r[1] += (t[1] - r[1]) * k; r[2] += (t[2] - r[2]) * k; this.bones[i].rotation.set(r[0], r[1], r[2]); }
    this.arms(s, dt, a, cr, gd, cv, run, wk, S, long, p, K);
  }
  expr(s, dt, T, a, gd) { // göz kırpma, bakış kayması, çene, kaş, parmak
    this.blk -= dt; if (this.blk < -.13) this.blk = 1.4 + Math.random() * 4; const bl = this.blk < 0 ? Math.sin(-this.blk / .13 * Math.PI) : 0, pain = this.hitT; T[BI.lid][0] = Math.max(bl * .78, pain * .5, a * .16) - (s.scared ? .22 : 0) - .02;
    if (Math.random() < dt * 1.1) this.sac = (Math.random() - .5) * .35; T[BI.eyeL][1] = T[BI.eyeR][1] = clamp((s.look || 0) - this.lookS, -.4, .4) * .8 + (this.sac || 0) * (1 - a); T[BI.eyeL][0] = T[BI.eyeR][0] = -(s.lookP || 0) * .2;
    let o = SUS, soru = 0; if (s.talk) { const K = s.talk === 2 ? G.konus : null; if (K) { const i = (G.t - K.s) * K.h; if (i < K.t.length) { const a = ses(K.t, i), b = ses(K.t, i + 1), f = i % 1; o = [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)]; } soru = K.t.includes('?') ? 1 : K.t.includes('!') ? -1 : 0; } else o = ses(MIRIL, (G.t * 13 + this.seed * 40) % MIRIL.length); }
    const ac = Math.max(pain * .16, s.scared ? .1 : 0, this.atk ? .07 : 0), M = this.agz, km = 1 - Math.exp(-30 * dt); M[0] += (Math.max(o[0], ac) - M[0]) * km; M[1] += (o[1] - M[1]) * km; M[2] += (o[2] - M[2]) * km; T[BI.jaw][0] = this.jw = M[0]; { const g = s.gul || 0, kz = Math.max(a, gd) * .5 + (soru < 0 ? .4 : 0), w = M[1], bL = this.bones[BI.agizL], bR = this.bones[BI.agizR], bD = this.bones[BI.dudak], px = (w > 0 ? .0042 * w : .0085 * w) + g * .004, pz = w < 0 ? -w * .0055 : -w * .0015, py = g * .0045 - kz * .0022 - M[0] * .012; bL.position.set(.024 + px, 1.6117 - 1.58 + py, .07 + pz); bR.position.set(-.024 - px, 1.6117 - 1.58 + py, .07 + pz); bD.position.set(0, 1.6165 - 1.58 + M[2] * .0022, .085 + (w < 0 ? -w * .005 : 0)); }
    const an = Math.max(a, gd, pain); this.bones[BI.brow].position.y = this.browY - an * .0032 + (s.scared ? .005 : 0) + (s.talk ? Math.sin(G.t * 1.3 + this.seed) * .002 : 0) + soru * .0032;
    const g = this.gk ? 1.25 : gd || this.atk ? 1.45 : s.scared ? .6 : .32, l = this.gk && (a > .2 || this.cryW > .3) ? .95 : gd || this.atk ? 1.45 : .32; T[BI.fingR][2] = g; T[BI.fin2R][2] = g * 1.05; T[BI.fingL][2] = -l; T[BI.fin2L][2] = -l * 1.05;
  }
  arms(s, dt, a, cr, gd, cv, run, wk, S, long, p, K) {
    const b = this.bones, u = K ? clamp(K.t / K.d, 0, 1) : 0; const carry = this.cryW = lerp(this.cryW, this.gk && this.gk !== 'dinamit' && !s.sit && (long || s.carry || cv > .5) ? 1 : 0, 1 - Math.exp(-9 * dt)); let wR = Math.max(a, carry, gd, s.blind || 0), wL = Math.max(a, carry * (1 - (this.gk === 'tabanca' ? run * .9 : 0)), gd); if (K && K.k !== 'tekme') { wR = Math.max(wR, smooth(0, .15, u) * smooth(1, .85, u)); wL = Math.max(wL, wR * .9); } if (s.reach) wR = Math.max(wR, s.reach); const rl = this.reloadT > 0 && this.gk ? 1 - this.reloadT / this.reloadD : -1; this.parca(rl, this.mesh.geometry !== this.geo[1]); if (rl >= 0) { wR = 1; wL = 1; }
    this.armW[0] += (wL - this.armW[0]) * (1 - Math.exp(-20 * dt)); this.armW[1] += (wR - this.armW[1]) * (1 - Math.exp(-20 * dt)); if (this.armW[0] < .01 && this.armW[1] < .01) { this.hL = this.hR = null; return; }
    // göğsün kök uzayındaki konumu ve dönüşü
    const qC = tq[0].copy(b[0].quaternion).multiply(b[1].quaternion), pC = v1.copy(b[1].position).applyQuaternion(b[0].quaternion).add(b[0].position); const t = v2.copy(b[2].position).applyQuaternion(qC); pC.add(t); qC.multiply(b[2].quaternion); const N = V(0, .25, 0).applyQuaternion(qC).add(pC);
    // dik duran bir çerçevede hedefler
    const cp = Math.cos(p), sn = Math.sin(p), F = V(0, sn, cp), U = V(0, cp, -sn), rc = this.recoil * ({ tabanca: 1.1, pompali: 2.1, taramali: .6, tufek: 1.7 }[this.gk] || 1), at = (x, y, z) => V(N.x + x, N.y + y * cp + z * sn, N.z + z * cp - y * sn), fr = (x, y, z) => V(N.x + x, N.y + y, N.z + z);
    let pR, fR, uR = U.clone(), pL, fL, uL = U.clone();
    const bob = Math.sin(this.ph * 12.566) * .018 * wk, blind = s.blind || 0;
    { const ra = long ? at(-.09, .012 - rc * .005, .235 - rc * .055) : at(-.02, .085 + rc * .035, .47 - rc * .05), fa = F.clone().addScaledVector(U, rc * (long ? .06 : .22)); const down = long ? V(.62 - run * .2, -.42 + run * .75 + cv * 1.2, .62) : V(.18, -.55 + cv * 1.5, .8), rb = long ? fr(-.17 + run * .03, -.36 + run * .1 + bob + cv * .08, .17) : fr(-.05, -.3 + bob + cv * .14, .27);
      if (this.cek > 0) rb.y -= .3 * this.cek * this.cek; if (this.cek > 0) ra.y -= .22 * this.cek * this.cek; pR = rb.lerp(ra, a); fR = down.normalize().lerp(fa, a).normalize(); uR = V(0, 1, .1).lerp(U, a); if (blind) { pR.lerp(fr(-.12, .42, .3), blind); fR.lerp(F, blind).normalize(); }
      const gu = uR.clone().addScaledVector(fR, -uR.dot(fR)).normalize(), side = fR.clone().cross(gu); if (long) { const g = this.gk === 'taramali' ? .13 : lerp(.24, .21, a) - (this.gk === 'pompali' && this.cyc > 0 ? Math.sin(clamp((1 - this.cyc) * 1.5 - .25, 0, 1) * Math.PI) * .12 : 0); pL = pR.clone().addScaledVector(fR, g).addScaledVector(gu, -.03).addScaledVector(side, -.024); fL = fR.clone(); uL = side.clone().negate(); } else { pL = pR.clone().addScaledVector(side, -.055).addScaledVector(gu, -.035).addScaledVector(fR, -.03); fL = fR.clone().addScaledVector(side, .55).normalize(); uL = gu.clone(); }
      if (rl >= 0) { const des = pL.clone(), pm = this.gk === 'pompali', eg = pm ? .7 : smooth(0, .15, rl) * smooth(1, .85, rl); fR.addScaledVector(V(.3, long ? .3 : .42, 0), .7 * eg).normalize(); uR.addScaledVector(V(-.55, 0, 0), eg).normalize(); // silah yana yatar
        const g3 = uR.clone().addScaledVector(fR, -uR.dot(fR)).normalize(), sd3 = fR.clone().cross(g3), nk = (y, z, x = 0) => pR.clone().addScaledVector(fR, y).addScaledVector(g3, z).addScaledVector(sd3, x), pk = fr(.19, -.58, .04);
        const KF = pm ? [[0, nk(.12, -.06, -.02)], [.3, pk], [.36, pk], [.66, nk(.1, -.07)], [.8, nk(.13, -.045)], [1, nk(.12, -.06, -.02)]] : { tabanca: [[0, des], [.15, nk(.0, -.13)], [.2, nk(.0, -.13)], [.3, nk(.0, -.24)], [.42, pk], [.46, pk], [.62, nk(.0, -.2)], [.67, nk(.0, -.11)], [.79, nk(.0, .05, -.03)], [.86, nk(-.05, .05, -.03)], [.92, nk(-.05, .06, -.05)], [1, des]] }[this.gk] || [[0, des], [.15, nk(.13, -.15)], [.2, nk(.13, -.15)], [.3, nk(.13, -.28)], [.42, pk], [.46, pk], [.62, nk(.13, -.24)], [.68, nk(.13, -.14)], [.8, nk(.04, .05, -.06)], [.87, nk(-.03, .05, -.06)], [.92, nk(-.02, .06, -.08)], [1, des]];
        let q = 0; while (q < KF.length - 2 && KF[q + 1][0] < rl) q++; const [t0, A] = KF[q], [t1, C] = KF[q + 1]; pL = A.clone().lerp(C, smooth(0, 1, (rl - t0) / (t1 - t0))); fL = V(-.35, .45, .6).normalize(); uL = V(-.3, .5, -.6); if (rl > .4 && rl < .7 || pm) { const e = Math.sin(clamp((rl - .62) / .1, 0, 1) * Math.PI); pR.addScaledVector(g3, .018 * e); } } }
    if (!this.gk || K) { const sp2 = this.gk ? 0 : 1, gR = fr(-.1, .0, .25), gL = fr(.09, .03, .33); if (sp2) { pR = gR; pL = gL; } fR = V(.12, .72, .62); fL = V(-.12, .7, .65); uR = V(.75, -.2, -.6); uL = V(-.75, -.2, -.6);
      if (K && K.k !== 'tekme') { const w = smooth(0, .22, u), e = smooth(.2, .42, u) * smooth(.95, .5, u), L = K.k === 'sol', tgt = K.k === 'kroşe' ? fr(.02, .1, .48) : K.k === 'aparkat' ? fr(-.02, .14, .4) : fr(L ? .0 : -.0, .08, .6), pull = K.k === 'kroşe' ? fr(-.42, .02, .16) : K.k === 'aparkat' ? fr(-.16, -.5, .12) : fr(L ? .16 : -.2, -.06, .06), base = L ? pL : pR; base.lerp(pull, w * (1 - e)); if (K.k === 'kroşe' && e > 0) base.lerp(fr(-.4, .1, .42), Math.sin(e * Math.PI) * .7); base.lerp(tgt, e); const fw = K.k === 'kroşe' ? V(.85, .05, .5) : K.k === 'aparkat' ? V(0, .9, .4) : V(0, .08, 1); (L ? fL : fR).lerp(fw, e).normalize(); (L ? uL : uR).lerp(V(L ? -1 : 1, 0, 0), e * .8); } }
    if (s.reach) { pR = fr(-.12, -.32, .5); fR = V(0, -.1, 1); uR = V(1, 0, 0); }
    this.ik(5, 1, qC, pC, pL, V(.55, -1, -.25), this.armW[0], face(fL, uL, tq[8])); this.ik(8, -1, qC, pC, pR, long && a > .5 ? V(-.8, -.75, -.1) : V(-.55, -1, -.25), this.armW[1], face(fR, uR, tq[9]));
  }
  ik(i, sd, qC, pC, Tg, pole, w, hq) {
    const b = this.bones, S = v2.set(b[i].position.x, b[i].position.y, b[i].position.z).applyQuaternion(qC).add(pC), l1 = .2802, l2 = .2501, d = v3.copy(Tg).sub(S); let D = d.length(); d.divideScalar(D || 1); D = clamp(D, .12, l1 + l2 - .004);
    const e = pole.addScaledVector(d, -pole.dot(d)).normalize(), c = (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), u1 = d.clone().multiplyScalar(c).addScaledVector(e, Math.sqrt(Math.max(0, 1 - c * c))), u2 = d.clone().multiplyScalar(D).addScaledVector(u1, -l1).normalize();
    const z = u2.clone().addScaledVector(u1, -u1.dot(u2)); if (z.lengthSq() < 1e-5) z.copy(e).negate(); z.normalize(); const y = u1.clone().negate(), x = y.clone().cross(z), q1 = tq[1].setFromRotationMatrix(M4.makeBasis(x, y, z)), y2 = u2.clone().negate(), z2 = x.clone().cross(y2), q2 = tq[2].setFromRotationMatrix(M4.makeBasis(x, y2, z2));
    const la = tq[3].copy(qC).invert().multiply(q1), lf = tq[4].copy(q1).invert().multiply(q2); b[i].quaternion.slerp(la, w); b[i + 1].quaternion.slerp(lf, w); const qh = tq[5].copy(qC).multiply(b[i].quaternion).multiply(b[i + 1].quaternion).invert().multiply(hq); b[i + 2].quaternion.slerp(qh, w);
  }
  dispose() { scene.remove(this.root); this.mesh.skeleton.dispose(); }
}
