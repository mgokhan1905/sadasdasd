// Araç modelleri, sürüş fiziği, hasar
import { THREE, G, GeoB, Solid, lin, clamp, lerp, damp, V, wrap, R, dist2 } from './util.js';
import { scene, U } from './render.js';
import { knock } from './city.js';

const ch = lin(0xc8c8c4), blk = lin(0x0e0f11), gls = lin(0x0a0f12), CH = [0, .12, 1, 0], PT = [0, .22, .35, 1], BK = [0, .8, 0, 0], GL = [0, .05, .4, 0], inn = lin(0x201a16);
const defs = { // L uzunluk, w yarı genişlik, belt bel çizgisi, hood/deck yükseklikleri, cab: ön cam dibi, tavan ön/arka, arka cam dibi
  sedan: { ad: 'Yelken 1600', L: 4.5, w: .86, hood: .86, belt: .92, deck: .88, roof: 1.42, cab: [.78, .18, -.95, -1.5], fr: .72, wb: 1.32, r: .33, mass: 1.1, power: 9.5, max: 40, grip: 9.5, hp: 100 },
  taksi: { base: 'sedan', ad: 'Taksi', taxi: 1, power: 11.5, max: 45, grip: 11 },
  coupe: { ad: 'Poyraz GT', L: 4.7, w: .92, hood: .84, belt: .9, deck: .9, roof: 1.3, cab: [.62, -.12, -.95, -1.95], fr: .7, wb: 1.42, r: .35, mass: 1.15, power: 15, max: 56, grip: 11, hp: 100, stripe: 1 },
  kucuk: { ad: 'Serçe 850', L: 3.4, w: .72, hood: .82, belt: .9, deck: .9, roof: 1.42, cab: [.72, .32, -.9, -1.4], fr: .62, wb: 1.02, r: .28, mass: .75, power: 8, max: 33, grip: 9.5, hp: 75 },
  luks: { ad: 'Başkent V8', L: 5.3, w: .94, hood: .92, belt: .98, deck: .94, roof: 1.46, cab: [.85, .3, -1.15, -1.7], fr: .78, wb: 1.6, r: .35, mass: 1.5, power: 12, max: 47, grip: 9.5, hp: 140, lux: 1 },
  minibus: { ad: 'Dolmuş', L: 4.7, w: .92, van: 1, belt: 1.2, roof: 2.05, wb: 1.35, r: .34, mass: 1.6, power: 7.5, max: 32, grip: 8, hp: 130 },
  kamyon: { ad: 'Kamyon', L: 6.6, w: 1.1, truck: 1, belt: 1.5, roof: 2.35, wb: 2.05, r: .46, mass: 3, power: 6.5, max: 28, grip: 7.5, hp: 220 },
  polis: { base: 'sedan', ad: 'Ekip Otosu', police: 1, power: 13, max: 48, grip: 11.5, hp: 130 },
};
for (const k in defs) if (defs[k].base) defs[k] = { ...defs[defs[k].base], ...defs[k] }; export const CARS = defs;

function bodyGeo(d) {
  const b = new GeoB(), w = d.w, h = d.L / 2, W = lin(0xffffff), wb = d.wb;
  const loft = (st, col, e) => { // [z, yarı genişlik, alt, üst]
    const sec = ([z, ww, y0, y1]) => [[0, y0, z], [ww * .86, y0, z], [ww * .97, y0 + .1, z], [ww, y0 + (y1 - y0) * .5, z], [ww * .985, y1 - .12, z], [ww * .93, y1 - .03, z], [ww * .8, y1, z], [0, y1 + .025, z]];
    for (let i = 0; i < st.length - 1; i++) { const A = sec(st[i]), B = sec(st[i + 1]); for (let k = 0; k < 7; k++) { const m = v => [-v[0], v[1], v[2]]; b.quad(B[k], A[k], A[k + 1], B[k + 1], col, e); b.quad(m(A[k]), m(B[k]), m(B[k + 1]), m(A[k + 1]), col, e); } }
    const cap = (s, f) => { const S = sec(s), c = [0, (s[2] + s[3]) / 2, s[0]]; for (let k = 0; k < 7; k++) { const p = S[k], q = S[k + 1], P = [-p[0], p[1], p[2]], Q = [-q[0], q[1], q[2]]; if (f) { b.tri(q, p, c, col, e); b.tri(P, Q, c, col, e); } else { b.tri(p, q, c, col, e); b.tri(Q, P, c, col, e); } } }; cap(st[0], 1); cap(st[st.length - 1], 0);
  };
  const wheels = () => { for (const z of [wb, -wb]) for (const s of [-1, 1]) { const r = d.r * 1.22, n = 12; for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + Math.PI * i / n, c = -Math.PI / 2 + Math.PI * (i + 1) / n, x = s * (w + .012), P = (q, rr, xx = x) => [xx, d.r + Math.cos(q) * rr, z + Math.sin(q) * rr]; const o = [P(a, r), P(c, r), P(c, r + .05, x + s * .02), P(a, r + .05, x + s * .02)]; s < 0 ? b.quad(o[0], o[1], o[2], o[3], ch, CH) : b.quad(o[1], o[0], o[3], o[2], ch, CH); const t = [[x, d.r, z], P(a, r), P(c, r)]; s < 0 ? b.tri(t[0], t[2], t[1], blk, BK) : b.tri(t[0], t[1], t[2], blk, BK); } } };
  const green = (yb, yr, z, w1, w2, pil = PT) => { // cam kabin: z=[ön dip, ön tavan, arka tavan, arka dip]
    const p = (x, y, zz) => [x, y, zz], a = [p(w1, yb, z[0]), p(w2, yr, z[1]), p(w2, yr, z[2]), p(w1, yb, z[3])], m = v => [-v[0], v[1], v[2]];
    b.quad(m(a[0]), a[0], a[1], m(a[1]), gls, GL); b.quad(a[3], m(a[3]), m(a[2]), a[2], gls, GL); b.quad(a[0], a[3], a[2], a[1], gls, GL); b.quad(m(a[3]), m(a[0]), m(a[1]), m(a[2]), gls, GL);
    for (const f of [v => v, m]) { b.beam(f(a[0]), f(a[1]), .07, W, pil); b.beam(f(a[3]), f(a[2]), .09, W, pil); const t = .5, mz = lerp(z[1], z[2], t), bz = lerp(z[0], z[3], t); b.beam(f(p(w1 + .004, yb, bz)), f(p(w2 + .004, yr, mz)), .06, W, pil); b.beam(f(a[0]), f(a[3]), .035, ch, CH); }
    const g = .05, rr = [[z[1] + .08, w2 * .9, yr - .02, yr + .03], [z[1] - .1, w2 + .02, yr - .03, yr + .075], [z[2] + .15, w2 + .02, yr - .03, yr + .08], [z[2] - .1, w2 * .92, yr - .02, yr + .03]]; loft(rr.reverse(), d.taxi || !d.police ? W : lin(0xe8e6de), d.police ? [0, .3, .2, 0] : PT);
  };
  const lights = (yh, zf, zr, x, hr) => { for (const s of [-1, 1]) { b.cylAx(s * x, yh, zf, hr + .025, .08, 14, ch, CH, 'z'); b.cylAx(s * x, yh, zf + .02, hr, .08, 14, lin(0xfff0cc), [1, .1, 0, 0], 'z'); b.box(s * x, yh - .07, zr, .24, .13, .06, lin(0xb01810), [2, .3, 0, 0]); b.box(s * (x - .18), yh - .07, zr, .1, .13, .05, lin(0xd8d0c0), BK); } };
  if (!d.van && !d.truck) {
    const f = d.fr; loft([[-h, w * .82, .34, d.deck - .1], [-h + .12, w * .93, .27, d.deck - .02], [-h + .6, w, .24, d.deck + .01], [d.cab[3], w, .22, d.belt], [0, w, .22, d.belt], [d.cab[0], w, .22, d.belt - .01], [h - 1, w * .985, .24, d.hood], [h - .35, w * .96, .27, d.hood - .05], [h - .08, w * .9, .3, d.hood - .11], [h, w * .8, .36, d.hood - .18]], W, PT);
    green(d.belt - .02, d.roof, d.cab, w * .9, w * .74); wheels(); const yh = f - .06; lights(yh, h - .02, -h - .01, w * .68, .1);
    b.box(0, yh - .1, h - .02, w * .92, .2, .05, blk, BK); for (let i = 0; i < 6; i++) b.box(0, yh - .09 + i * .033, h + .01, w * .9, .012, .02, ch, CH); for (const s of [1, -1]) { b.box(0, .36, s * (h + .06), w * 1.94, .1, .1, ch, CH, { bot: 1 }); for (const x of [-.5, .5]) b.box(x, .32, s * (h + .11), .07, .19, .05, ch, CH); for (const q of [-1, 1]) b.box(q * w * .95, .36, s * (h - .08), .08, .1, .3, ch, CH); }
    for (const s of [-1, 1]) { b.box(s * (w + .002), .54, 0, .02, .025, d.L * .84, ch, CH); for (const z of [.1, -.75]) if (!(d.stripe && z < 0)) b.box(s * (w + .01), d.belt - .16, z, .03, .025, .14, ch, CH); for (const z of [d.cab[0] - .1, -.42]) b.beam([s * (w + .003), .3, z], [s * (w * .985), d.belt - .06, z], .012, blk, BK); b.beam([s * w * .92, d.belt + .02, d.cab[0] - .2], [s * (w + .14), d.belt + .1, d.cab[0] - .16], .02, ch, CH); b.box(s * (w + .14), d.belt + .06, d.cab[0] - .16, .13, .09, .04, ch, CH); }
    b.box(0, .5, -h - .02, .5, .12, .02, lin(0xe6e0cc), BK); b.cylAx(-.45, .27, -h, .035, .2, 8, blk, BK, 'z');
    if (d.stripe) { for (const s of [-.2, .2]) { b.box(s, d.hood + .012, h - .72, .2, .015, 1.1, blk, BK); b.box(s, d.roof + .08, -.55, .2, .008, .75, blk, BK); } b.box(0, d.deck + .02, -h + .2, w * 1.5, .1, .16, W, PT); b.box(0, d.hood + .02, h - .95, .3, .1, .5, blk, BK); } if (d.lux) { b.box(0, d.hood - .13, h + .02, w * .5, .16, .08, ch, CH); b.box(0, d.hood - .02, h - .1, .03, .1, .1, ch, CH); }
    if (d.taxi) { b.box(0, d.roof + .08, -.4, .5, .17, .2, lin(0xffd257), [5, .4, 0, 0]); for (const s of [-1, 1]) for (let i = 0; i < 22; i++) for (let k = 0; k < 2; k++) if ((i + k) % 2) b.box(s * (w + .006), .6 + k * .07, -1.6 + i * .15, .02, .07, .15, blk, BK, { skip: 'nstb' }); }
    if (d.police) { b.box(0, d.roof + .07, -.4, .9, .05, .24, blk, BK); b.cyl(-.3, d.roof + .12, -.4, .1, .07, .15, 10, lin(0xc01818), [3, .2, 0, 0]); b.cyl(.3, d.roof + .12, -.4, .1, .07, .15, 10, lin(0x1838c0), [4, .2, 0, 0]); for (const s of [-1, 1]) b.box(s * (w + .008), .4, -.2, .02, .4, 1.5, lin(0xe8e6de), [0, .3, .2, 0]); }
  } else if (d.van) {
    loft([[-h, w * .9, .36, 1.2], [-h + .15, w, .28, 1.24], [0, w, .26, 1.24], [h - .4, w, .28, 1.24], [h - .06, w * .93, .3, 1.16], [h, w * .84, .36, 1.05]], W, PT); green(1.2, d.roof, [h - .12, h - .5, -h + .15, -h + .05], w * .96, w * .87, [0, .3, .2, 0]); wheels(); lights(.78, h - .01, -h - .01, w * .66, .11); for (const s of [1, -1]) b.box(0, .38, s * (h + .05), w * 1.9, .13, .1, ch, CH); for (const s of [-1, 1]) { b.box(s * (w + .002), 1.05, 0, .02, .1, d.L * .92, lin(0xe8e0cc), BK); for (const z of [-1.2, -.3, .6]) b.beam([s * w * .97, 1.2, z], [s * w * .88, d.roof, z], .05, lin(0xe8e0cc), BK); } b.box(0, d.roof + .08, -.3, w * 1.3, .1, 2.6, ch, CH); for (let i = 0; i < 3; i++) b.box(-.4 + i * .4, d.roof + .16, -.8 + i * .55, .5, .28, .5, lin([0x6b4a30, 0x4a5560, 0x8a5a30][i]), BK);
  } else {
    loft([[.9, w * .96, .5, 1.5], [1.6, w * .98, .45, 1.5], [h - .9, w * .92, .45, 1.42], [h - .1, w * .74, .5, 1.28], [h, w * .66, .56, 1.2]], W, PT); green(1.46, d.roof, [h - 1.15, h - 1.4, 1.02, .95], w * .9, w * .8); b.box(0, .6, -1.2, 1, .28, 4.4, blk, BK); b.box(0, .9, -1.35, w * 2.05, .12, 4.1, lin(0x5b3d26), BK); for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) b.box(s * w, 1.04 + i * .24, -1.35, .06, .18, 4.1, lin(0x7a5434), BK); for (let i = 0; i < 5; i++) b.box(s * (w + .03), .95, -3.2 + i * .95, .05, 1.05, .08, blk, BK); } b.box(0, 1.04, -3.38, w * 2, .9, .06, lin(0x7a5434), BK); b.box(0, 1.04, .68, w * 2, 1.2, .06, lin(0x7a5434), BK);
    const tp = lin(0x54583c); for (let i = 0; i < 8; i++) { const a = Math.PI * i / 8, c = Math.PI * (i + 1) / 8, P = (q, z) => [Math.cos(q) * w * 1.02, 1.95 + Math.sin(q) * .75, z]; b.quad(P(a, .7), P(a, -3.4), P(c, -3.4), P(c, .7), tp, BK); b.tri(P(a, .7), P(c, .7), [0, 1.95, .7], tp, BK); b.tri(P(c, -3.4), P(a, -3.4), [0, 1.95, -3.4], tp, BK); } wheels(); lights(1, h - .04, -h - .1, w * .62, .12); b.box(0, .8, h - .01, w * .8, .36, .05, blk, BK); for (let i = 0; i < 5; i++) b.box(0, .83 + i * .065, h + .02, w * .78, .02, .02, ch, CH); b.box(0, .52, h + .1, w * 1.9, .16, .12, ch, CH);
  }
  b.box(0, .2, 0, w * 1.6, .1, d.L * .86, blk, BK, { bot: 1 }); return b.build(38);
}
function wheelGeo(r) { const b = new GeoB(), t = lin(0x101012); b.cylAx(0, 0, 0, r, .2, 18, t, BK); for (const s of [-1, 1]) { b.cylAx(s * .085, 0, 0, r * .66, .05, 16, ch, [0, .25, .9, 0]); b.cylAx(s * .1, 0, 0, r * .3, .06, 10, ch, CH); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; b.cylAx(s * .112, Math.cos(a) * r * .46, Math.sin(a) * r * .46, r * .1, .01, 6, blk, BK); } } return b.build(40); }

const baseMat = () => {
  const u = { uPaint: { value: new THREE.Color() }, uL: { value: new THREE.Vector4() }, uDirt: { value: 0 } }, m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1 });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u, { uTime: U.uTime, uNight: U.uNight }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ext;flat varying vec4 vE;varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=ext;vP=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nflat varying vec4 vE;varying vec3 vP;uniform vec3 uPaint;uniform vec4 uL;uniform float uTime,uNight,uDirt;`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nfloat k=floor(vE.x+.5);diffuseColor.rgb*=mix(vec3(1.),uPaint,step(.5,vE.w));float ds=uDirt*(.55+.45*sin(vP.x*9.+vP.z*7.)*sin(vP.y*11.+vP.z*3.));diffuseColor.rgb*=1.-ds*.8;vec3 em=vec3(0.);if(k==1.)em=vec3(1.,.85,.6)*uL.x*5.;if(k==2.)em=vec3(1.,.05,.02)*(uL.x*.7+uL.y*3.5);if(k==3.)em=vec3(1.,.05,.03)*uL.z*step(0.,sin(uTime*14.))*14.;if(k==4.)em=vec3(.05,.2,1.)*uL.z*step(0.,-sin(uTime*14.))*16.;if(k==5.)em=vec3(1.,.72,.2)*uL.w*(.15+uNight*2.2);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(vE.y,.8,ds);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vE.z*(1.-ds);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=em;'); };
  m.customProgramCacheKey = () => 'car'; m.u = u; return m;
};
let beamMat, wMat; const geos = {}, wg = {};
export const PAINT = [0x9c2f22, 0x2f5a52, 0xc9a24a, 0x3c5878, 0xd9cfb6, 0x6b3f2a, 0x4a5a34, 0x8a8d8c, 0x1c2026, 0xb5622c].map(c => c);
let blobMat;
export class Car {
  constructor(type, x, z, a, color) {
    const d = this.d = defs[type]; this.type = type; geos[type] ||= bodyGeo(d); wg[d.r] ||= wheelGeo(d.r);
    if (!beamMat) { beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uNight: U.uNight }, vertexShader: 'varying vec2 v;varying float d;void main(){v=uv;vec4 p=modelViewMatrix*vec4(position,1.);d=-p.z;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 v;varying float d;uniform float uNight;void main(){vec2 p=vec2((v.x-.5)*2.,v.y);float a=0.;for(int i=0;i<2;i++){float x=p.x+(i==0?.22:-.22);a+=exp(-pow(x/(.10+p.y*.5),2.)*2.)*smoothstep(0.,.10,p.y)*pow(1.-p.y,1.6);}gl_FragColor=vec4(vec3(1.,.78,.48)*a*.34*uNight*exp(-d*.006),1.);}' }); wMat = baseMat(); blobMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;void main(){vec2 p=abs(v-.5)*2.;float a=(1.-smoothstep(.55,1.,p.x))*(1.-smoothstep(.7,1.,p.y));gl_FragColor=vec4(0.,0.,0.,a*.62);}' }); }
    this.color = color ?? (d.taxi ? 0xe0a51c : d.police ? 0x1d2b48 : d.truck ? R.pick([0x3f5a6a, 0x7a3a28]) : R.pick(PAINT)); this.mat = baseMat(); this.mat.u.uPaint.value.setHex(this.color);
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); this.mesh = new THREE.Mesh(geos[type], this.mat); this.mesh.castShadow = this.mesh.receiveShadow = true; this.body.add(this.mesh);
    this.wheels = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([s, f]) => { const w = new THREE.Mesh(wg[d.r], wMat); w.position.set(s * (d.w - .07), d.r, f * d.wb); w.rotation.order = 'YXZ'; w.castShadow = true; this.root.add(w); return w; });
    this.beam = new THREE.Mesh(new THREE.PlaneGeometry(9, 17).rotateX(-Math.PI / 2).rotateY(Math.PI), beamMat); this.beam.position.set(0, .2, d.L / 2 + 8.6); this.root.add(this.beam); const bl = new THREE.Mesh(new THREE.PlaneGeometry(d.w * 2.5, d.L * 1.12).rotateX(-Math.PI / 2), blobMat); bl.position.y = .03; this.root.add(bl); this.blob = bl;
    this.x = x; this.z = z; this.a = a; this.y = 0; this.vx = this.vz = this.w = 0; this.steer = 0; this.hp = d.hp * 1; this.max = d.hp; this.thr = 0; this.roll = this.pitch = this.rv = this.pv = 0; this.spin = 0; this.slip = 0; this.lights = 0; this.siren = 0; this.brake = 0; this.dents = 0; this.ctl = { t: 0, s: 0, h: 0 }; this.rpm = 0; this.pos = V(x, 0, z);
    scene.add(this.root); G.cars.push(this); this.sync(0);
  }
  get speed() { return this.vx * Math.sin(this.a) + this.vz * Math.cos(this.a); }
  get dead() { return this.hp <= 0; }
  point(fx, fz, y = 0) { const s = Math.sin(this.a), c = Math.cos(this.a); return V(this.x + fz * s + fx * c, y, this.z + fz * c - fx * s); }
  update(dt) {
    const d = this.d, s = Math.sin(this.a), c = Math.cos(this.a), C = this.ctl, up = this.tune || 0; let f = this.vx * s + this.vz * c, l = this.vx * c - this.vz * s; // l: sol
    const t = this.dead ? 0 : clamp(C.t, -1, 1), max = d.max * (1 + up * .07), wet = 1 - G.wet * .16; let grip = d.grip * wet * (C.h ? .42 : 1) * (this.gripK || 1), acc = 0; this.brake = 0;
    if (t > 0) acc = f < -.5 ? 22 * t : d.power * (1 + up * .12) * t * (this.boost || 1) * clamp(1.08 - f / max, 0, 1); else if (t < 0) { if (f > .8) { acc = 24 * t; this.brake = 1; } else acc = 7.5 * t * clamp(1 + f / 11, 0, 1); }
    f += acc * dt; f -= f * (.045 + (t ? 0 : .22)) * dt; if (C.h) { f -= Math.sign(f) * Math.min(Math.abs(f), 7 * dt); this.brake = 1; } if (!t && Math.abs(f) < .25) f = 0;
    const af = Math.abs(f), ms = lerp(.62, .13, clamp(af / 34, 0, 1)); this.steer = damp(this.steer, clamp(C.s, -1, 1) * ms, 9, dt);
    let tw = f * Math.tan(this.steer) / (d.wb * 2); const mw = (grip * 1.25 + (C.h ? 11 : 0)) / Math.max(af, 3); tw = clamp(tw * (C.h ? 1.7 : 1), -mw, mw); this.w = damp(this.w, tw, C.h ? 5 : 9, dt); this.a += this.w * dt;
    const s2 = Math.sin(this.a), c2 = Math.cos(this.a), vx = f * s + l * c, vz = f * c - l * s; f = vx * s2 + vz * c2; l = vx * c2 - vz * s2; const g = grip * 2.1 * dt, l0 = l; l = Math.abs(l) < g ? l * Math.exp(-14 * dt) : l - Math.sign(l) * g; this.slip = Math.abs(l0) + (this.brake && af > 6 ? 2.5 : 0) + (t > .8 && af < 5 && d.power > 10 ? 2 : 0);
    this.vx = f * s2 + l * c2; this.vz = f * c2 - l * s2; this.x += this.vx * dt; this.z += this.vz * dt; this.thr = Math.abs(t); this.latv = l0;
    // gövde yaylanması
    const ra = clamp(-this.w * f * .006, -.09, .09), pa = clamp(-acc * .0035, -.05, .06); this.rv += ((ra - this.roll) * 90 - this.rv * 9) * dt; this.pv += ((pa - this.pitch) * 90 - this.pv * 9) * dt; this.roll += this.rv * dt; this.pitch += this.pv * dt; this.spin += (C.h ? 0 : f) / d.r * dt;
    // sabit engeller
    const r = d.w + .08; for (const q of [d.L / 2 - r, 0, -d.L / 2 + r]) { const p = this.point(0, q), ox = p.x, oz = p.z; for (const b of Solid.near(p.x, p.z, r, _n)) if (b.knock && af > 4) { knock(b, this.vx, this.vz); this.vx *= .93; this.vz *= .93; this.hurt(1.5, b.x0, b.z0); }
      const h = Solid.push(p, r, 0, .3); if (h) { this.x += p.x - ox; this.z += p.z - oz; const vn = this.vx * h.nx + this.vz * h.nz; if (vn < 0) { const J = -vn * 1.25; this.vx += h.nx * J; this.vz += h.nz * J; const tx = -h.nz, tz = h.nx, vt = this.vx * tx + this.vz * tz; this.vx -= tx * vt * .06; this.vz -= tz * vt * .06; this.w += (q * (s * h.nz * 0 + (c * h.nx - s * h.nz))) * J * .05; if (vn < -3) this.crash(-vn, p.x - h.nx * r, p.z - h.nz * r); } } }
    // zemin yüksekliği (kaldırım)
    const gy = (this.x, G.groundY(this.x, this.z)); this.y = damp(this.y, gy, 16, dt); this.sync(dt);
    if (this.hp < this.max * .35 && !this.gone) { if ((this.sm = (this.sm || 0) - dt) < 0) { this.sm = .09; const p = this.point(0, d.L / 2 - .7, .9); G.fx?.smoke(p.x, p.y, p.z, this.dead ? .05 : .25, 1.4); if (this.hp < this.max * .15) G.fx?.fire(p.x, p.y, p.z, .5); } if (this.hp > 0 && this.hp < this.max * .15) this.hp -= dt * 5; if (this.dead && !this.boom) { this.boom = 1; this.bt = .1; } }
    if (this.boom === 1 && (this.bt -= dt) < 0) { this.boom = 2; this.mat.u.uDirt.value = 1; this.lights = 0; this.siren = 0; G.explode?.(this.x, .8, this.z, 6.5, 120, this.killer, this); this.vx += R.range(-2, 2); this.vz += R.range(-2, 2); this.w += R.range(-2, 2); this.burn = 9; }
    if (this.burn > 0) { this.burn -= dt; if (R() < dt * 26) { const p = this.point(R.range(-.5, .5), R.range(-1, 1.4), .9); G.fx?.fire(p.x, p.y, p.z, 1.1); } }
  }
  crash(v, x, z) { G.fx?.sparks(x, .6, z, Math.min(14, v)); G.sfx?.crash(clamp(v / 18, .15, 1), x, z); this.hurt(v * v * .045 * (this.armor || 1), x, z, v); if (this === G.player?.car) G.shake = Math.max(G.shake || 0, clamp(v / 22, 0, 1)); this.hitAt = G.t; }
  hurt(n, x, z, v = n * .3) { if (this.god) return; this.hp -= n; if (x !== undefined && v > 2 && this.dents < 14) this.dent(x, z, clamp(v * .018, .05, .32)); }
  dent(x, z, k) { // gerçek zamanlı kaporta deformasyonu
    this.dents++; if (!this.own) { this.own = 1; this.mesh.geometry = this.mesh.geometry.clone(); } const p = this.mesh.geometry.attributes.position, dx = x - this.x, dz = z - this.z, s = Math.sin(this.a), c = Math.cos(this.a), lx = clamp(dx * c - dz * s, -this.d.w, this.d.w), lz = clamp(dx * s + dz * c, -this.d.L / 2, this.d.L / 2), rr = 1.05;
    for (let i = 0; i < p.count; i++) { const px = p.getX(i), py = p.getY(i), pz = p.getZ(i), q = Math.hypot(px - lx, pz - lz, (py - .6) * .7); if (q < rr) { const m = (1 - q / rr) * k * (.7 + .6 * Math.sin(px * 17 + py * 23 + pz * 13)), L = Math.hypot(px, pz) || 1; p.setXYZ(i, px - px / L * m, py - m * .25, pz - pz / L * m); } } p.needsUpdate = true;
  }
  sync() { this.root.position.set(this.x, this.y, this.z); this.root.rotation.y = this.a; this.body.rotation.set(this.pitch, 0, this.roll); this.pos.set(this.x, this.y, this.z); this.wheels.forEach((w, i) => { w.rotation.set(this.spin, i < 2 ? this.steer : 0, 0); }); const L = this.mat.u.uL.value, on = !this.dead && (this.lights || this.siren) && G.night > .25 ? 1 : 0; L.set(on, this.brake && !this.dead ? 1 : 0, this.siren && !this.dead ? 1 : 0, this.dead ? 0 : 1); this.beam.visible = !!on; }
  remove() { if (this.gone) return; this.gone = true; scene.remove(this.root); if (this.own) this.mesh.geometry.dispose(); this.beam.geometry.dispose(); this.blob.geometry.dispose(); this.mat.dispose(); const i = G.cars.indexOf(this); if (i >= 0) G.cars.splice(i, 1); }
}
const _n = [];
export function collideCars() {
  const C = G.cars; for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) { const a = C[i], b = C[j]; if (Math.abs(a.x - b.x) > 8 || Math.abs(a.z - b.z) > 8) continue; const ra = a.d.w, rb = b.d.w;
    for (const q of [a.d.L / 2 - ra, 0, -a.d.L / 2 + ra]) { const p = a.point(0, q); for (const e of [b.d.L / 2 - rb, 0, -b.d.L / 2 + rb]) { const o = b.point(0, e); let dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz); const R0 = ra + rb; if (d >= R0 || d < 1e-4) continue; dx /= d; dz /= d; const ma = a.d.mass, mb = b.d.mass, k = mb / (ma + mb), dep = R0 - d; a.x += dx * dep * k; a.z += dz * dep * k; b.x -= dx * dep * (1 - k); b.z -= dz * dep * (1 - k); p.x += dx * dep * k; p.z += dz * dep * k;
      const rv = (a.vx - b.vx) * dx + (a.vz - b.vz) * dz; if (rv < 0) { const J = -rv * 1.2 * ma * mb / (ma + mb); a.vx += dx * J / ma; a.vz += dz * J / ma; b.vx -= dx * J / mb; b.vz -= dz * J / mb; const cr = (c, oo, s) => c.w += oo * (Math.cos(c.a) * dx - Math.sin(c.a) * dz) * s * J / c.d.mass * .09; cr(a, q, 1); cr(b, e, -1); if (rv < -2.5) { const x = (p.x + o.x) / 2, z = (p.z + o.z) / 2; a.lastHit = b; b.lastHit = a; a.killer = b.driver; b.killer = a.driver; const n = rv * rv * .035 * (b.d.mass / a.d.mass > 1.6 ? 1.4 : 1); a.crash(-rv * .8, x, z); b.hurt(n * (b.armor || 1), x, z, -rv); b.hitAt = G.t; } } } } }
}
