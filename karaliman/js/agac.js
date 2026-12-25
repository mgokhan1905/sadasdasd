// Ağaçlar: dal iskeleti büyütülür, uçlarına fotoğraf dokulu dal kartları takılır. Yakındaki ağaç tam ayrıntılı, uzaktaki sade çizilir.
import { THREE, G, V, rng, lerp, clamp, smooth } from './util.js';
import { scene, U, renderer, camera, ufak } from './render.js';
const bir = (r, g, b) => { const d = new Uint8Array(36); for (let i = 0; i < 9; i++) d.set([r, g, b, i < 5 ? 0 : 255], i * 4); const t = new THREE.DataArrayTexture(d, 1, 1, 9); t.needsUpdate = true; return t; };
const tA = { value: bir(70, 80, 40) }, tB = { value: bir(128, 128, 255) };
export async function agacYukle() {
  const gl = renderer.getContext(), H = gl.TEXTURE_2D_ARRAY, L = 9;
  const dizi = async (ad, uz, N, ic, u) => {
    const tex = gl.createTexture(), sv = Math.log2(N) + 1; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(H, tex); gl.texStorage3D(H, sv, ic, N, N, L); renderer.state.reset();
    await Promise.all(Array.from({ length: L }, async (_, i) => {
      const r = await fetch(`agac/${ad}${i}.${uz}`); if (!r.ok) throw Error(`agac/${ad}${i} ${r.status}`); const im = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', resizeWidth: N, resizeHeight: N, resizeQuality: 'high' });
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(H, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texSubImage3D(H, 0, 0, 0, i, N, N, 1, gl.RGBA, gl.UNSIGNED_BYTE, im); im.close(); renderer.state.reset();
    }));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(H, tex); gl.generateMipmap(H); const q = (a, b) => gl.texParameteri(H, a, b); q(gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); q(gl.TEXTURE_MAG_FILTER, gl.LINEAR); q(gl.TEXTURE_WRAP_S, gl.REPEAT); q(gl.TEXTURE_WRAP_T, gl.REPEAT);
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(H, an.TEXTURE_MAX_ANISOTROPY_EXT, G.tel ? 2 : 8); renderer.state.reset();
    const t = new THREE.DataArrayTexture(null, N, N, L), p = renderer.properties.get(t); p.__webglTexture = tex; p.__webglInit = true; p.__version = t.version; u.value = t;
  };
  await Promise.all([dizi('a', 'webp', G.tel ? 512 : 1024, gl.SRGB8_ALPHA8, tA), dizi('b', 'jpg', G.tel ? 256 : 512, gl.RGBA8, tB)]);
}

// ---------- Geometri ----------
const Y1 = V(0, 1, 0);
class Ag { // k: katman, sallanma, evre, kuytuluk
  constructor() { this.p = []; this.n = []; this.u = []; this.k = []; this.i = []; }
  nok(p, n, u, v, k) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v); this.k.push(...k); return this.p.length / 3 - 1; }
  dal(L, kat, kes, kar = .9) { // L: [nokta, yarıçap][]; kabuklu boru
    let up = Math.abs(L[1][0].clone().sub(L[0][0]).normalize().y) > .9 ? V(1, 0, 0) : Y1.clone(), v = 0, once = null; const tk = Math.max(1, Math.round(6.28 * L[0][1] / kar));
    for (let i = 0; i < L.length; i++) { const [c, r] = L[i], d = (L[i + 1]?.[0] || c).clone().sub(L[i - 1]?.[0] || c).normalize(), x = up.clone().addScaledVector(d, -up.dot(d)).normalize(), y = d.clone().cross(x); up = x; if (i) v += c.distanceTo(L[i - 1][0]) / (kar * Math.max(.35, Math.min(1, 6.28 * L[0][1] / kar))); const b = []; for (let j = 0; j <= kes; j++) { const a = j / kes * 6.28319, n = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a)), kk = L[i][2] ? 1 + L[i][2] * (.5 + .5 * Math.sin(a * 5 + 1) * Math.sin(a * 2 + 2)) : 1; b.push(this.nok(c.clone().addScaledVector(n, r * kk), n, j / kes * tk, -v, [kat, clamp((c.y - 1.5) * .11, 0, 1), c.x + c.z, .55 + .45 * smooth(0, 1.2, c.y)])); } if (once) for (let j = 0; j < kes; j++) this.i.push(once[j], once[j + 1], b[j], once[j + 1], b[j + 1], b[j]); once = b; }
  }
  kart(c, up, sag, w, h, kat, mer, kuy, kat2 = 0, egim = 0) { // c: sapın tabanı; ortadan hafif katlı yaprak kartı
    const on = sag.clone().cross(up).normalize(), S = kat2 ? [-1, 0, 1] : [-1, 1], D = egim ? 2 : 1, ev = c.x * 3 + c.z * 5 + c.y, b = [];
    for (let j = 0; j <= D; j++) { const v = j / D, o = c.clone().addScaledVector(up, h * v * .97).addScaledVector(on, -egim * h * v * v); for (const s of S) { const q = o.clone().addScaledVector(sag, s * w / 2).addScaledVector(on, Math.abs(s) * kat2 * w), n = q.clone().sub(mer).normalize(); n.y += .3; n.normalize().multiplyScalar(.75).addScaledVector(on, on.dot(n) > 0 ? .3 : -.3).normalize(); b.push(this.nok(q, n, (s + 1) / 2, 1 - v, [kat, clamp((q.y - 1.5) * .11, 0, 1) + .25 * v + .15 * Math.abs(s), ev, kuy * lerp(.8, 1.08, v)])); } }
    const m = S.length; for (let j = 0; j < D; j++) for (let i = 0; i < m - 1; i++) { const q = j * m + i; this.i.push(b[q], b[q + 1], b[q + m], b[q + 1], b[q + m + 1], b[q + m]); }
  }
  bit() { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['ek', this.k, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}
const dik = (d, r) => { const a = r() * 6.283, x = (Math.abs(d.y) > .9 ? V(1, 0, 0) : Y1).clone().cross(d).normalize(), y = d.clone().cross(x); return x.multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a)); };
function cinar(b, r, det, yak) { // 8,5 m sokak çınarı: 3 m'de çatallanır, yuvarlak taç
  const mer = V(0, 5.6, 0), zarf = p => Math.hypot((p.x - mer.x) / 2.55, (p.y - mer.y) / 2.95, (p.z - mer.z) / 2.55), uc = [];
  const uza = (p, d, l, R, der) => { const n = der ? (der > 1 ? 3 : 5) : 6, L = [[p.clone(), R, 0]]; let q = p.clone(), e = d.clone(); const ps = []; for (let i = 1; i <= n; i++) { e.addScaledVector(dik(e, r), der ? .20 : .07).addScaledVector(Y1, der ? .07 : .1); if (zarf(q) > .82) e.addScaledVector(mer.clone().sub(q).normalize(), .4); e.normalize(); q = q.clone().addScaledVector(e, l / n); const t = i / n; L.push([q, R * lerp(1, der > 1 ? .3 : .5, t)]); ps.push([q, e.clone(), t]); }
    if (!der) { L[0][1] *= 1.6; L[0][2] = .5; L.splice(1, 0, [p.clone().lerp(L[1][0], .22), R * 1.2, .22], [p.clone().lerp(L[1][0], .6), R * 1.03]); } if (R > (yak ? .011 : .05)) b.dal(L, 5, yak ? (der ? der > 1 ? 4 : 7 : 14) : der ? 3 : 6, der ? .7 : 1.1); return ps; };
  const g = uza(V(0, -.05, 0), V(r.range(-.05, .05), 1, r.range(-.05, .05)).normalize(), 3, .2, 0), kok = g.at(-1)[0], N1 = 8;
  for (let i = 0; i < N1; i++) { const a = i / N1 * 6.283 + r.range(-.3, .3), eg = i === 5 ? .12 : i % 2 ? r.range(.9, 1.35) : r.range(.4, .7), d = V(Math.sin(a) * eg, 1, Math.cos(a) * eg).normalize(), k1 = uza(g[i === 5 ? 5 : 4][0].clone().lerp(kok, r()), d, i === 5 ? 3.7 : r.range(2.5, 3.2), .095, 1);
    for (let j = 1; j < k1.length; j++) for (let m = 0; m < (j === k1.length - 1 ? 3 : j > 1 ? 2 : 1); m++) { const [p, e] = k1[j], d2 = e.clone().multiplyScalar(.55).addScaledVector(dik(e, r), .95).addScaledVector(Y1, .12).normalize(), k2 = uza(p, d2, r.range(1, 1.7), .034, 2); for (const [q, f, t] of k2) uc.push([q, f, t]); } for (const [p, e, t] of k1.slice(2)) uc.push([p, e, t]); }
  const kac = det / uc.length; for (const [p, e] of uc) { const n = Math.floor(kac + r()); for (let j = 0; j < n; j++) { const z = zarf(p), dis = p.clone().sub(mer).normalize(), up = e.clone().multiplyScalar(.5).addScaledVector(dik(e, r), .75).addScaledVector(dis, .55).addScaledVector(Y1, r.range(-.5, .2)).normalize(), s = dik(up, r), w = (yak ? .86 : 1.3) * r.range(.7, 1.15); b.kart(p.clone().addScaledVector(up, -w * .12), up, s, w, w, r() < .5 ? 0 : 1, mer, lerp(.36, 1.04, smooth(.35, 1.08, z + .15)) * r.range(.86, 1.12), yak ? .1 : 0, yak ? r.range(.05, .28) : 0); } }
}
function cam(b, r, det, yak) { // fıstık çamı: çıplak gövde, şemsiye taç
  const mer = V(0, 5.4, 0), L = []; let q = V(0, -.05, 0), d = V(r.range(-.12, .12), 1, r.range(-.12, .12)); for (let i = 0; i <= 8; i++) { L.push([q.clone(), lerp(.21, .12, i / 8) * (i ? 1 : 1.5), i ? 0 : .3]); d.x += r.range(-.09, .09); d.z += r.range(-.09, .09); q = q.clone().addScaledVector(d.clone().normalize(), .78); } b.dal(L, 6, yak ? 13 : 6, 1); const uc = [];
  for (let i = 0; i < 13; i++) { const a = i * 2.4 + r.range(-.2, .2), k = L[5 + Math.min(3, i / 3.4 | 0)][0], R = Math.sqrt((i + .7) / 13) * 2.35, u = V(L[8][0].x + Math.sin(a) * R, 7.55 - R * R * .13 + r.range(-.15, .15), L[8][0].z + Math.cos(a) * R), o = k.clone().lerp(u, .55); o.y -= .32; const D = [[k, .075], [k.clone().lerp(o, .55), .06], [o, .046], [o.clone().lerp(u, .6), .034], [u, .018]]; if (yak || i % 2) b.dal(D, 6, yak ? 6 : 3, .6); for (let j = 0; j < (yak ? 7 : 3); j++) { const w = u.clone().add(V(r.range(-.95, .95), r.range(-.05, .32), r.range(-.95, .95))); if (yak) b.dal([[o.clone().lerp(u, r.range(.1, .8)), .02], [w, .008]], 6, 3, .4); uc.push(w); } }
  for (const p of uc) { const n = Math.floor(det / uc.length + r()); for (let j = 0; j < n; j++) { const up = V(r.range(-1, 1), r.range(.35, 1.3), r.range(-1, 1)).add(V(p.x * .22, 0, p.z * .22)).normalize(), w = (yak ? .78 : 1.35) * r.range(.75, 1.2), c = p.clone().add(V(r.range(-.4, .4), r.range(-.12, .1), r.range(-.4, .4))); b.kart(c, up, dik(up, r), w, w * .95, 2, V(p.x * .5, 5.6, p.z * .5), lerp(.45, 1.05, smooth(6.6, 8.1, c.y + up.y * w * .6)) * r.range(.85, 1.12), yak ? .12 : 0); } }
}
function servi(b, r, det, yak) { // ince uzun, alev biçimli
  b.dal([[V(0, -.05, 0), .2, .4], [V(0, .4, 0), .13], [V(.03, 4, 0), .07], [V(0, 7.6, .02), .02]], 7, yak ? 10 : 5, .8); const prof = t => .78 * Math.pow(Math.sin(Math.min(1, t * 3.2 + .28) * 1.571), .8) * Math.pow(1 - t, .62);
  for (let i = 0; i < det; i++) { const t = Math.pow((i + r()) / det, 1.12), y = .35 + t * 7.9, R = prof(t) * r.range(.35, .82), a = i * 2.39996 + r.range(-.3, .3), o = V(Math.sin(a), 0, Math.cos(a)), up = V(o.x * .34, 1, o.z * .34).addScaledVector(dik(Y1, r), .14).normalize(), s = V(o.z, 0, -o.x).applyAxisAngle(Y1, r.range(-.8, .8)), w = (yak ? .74 : 1.15) * (1 - t * .45) * r.range(.8, 1.2), c = V(o.x * R, y - .3, o.z * R); b.kart(c, up, s, w * .95, w * 1.45, 3, V(0, y - .2, 0), lerp(.38, 1.06, smooth(.25, .8, R / Math.max(prof(t), .05))) * r.range(.82, 1.1) * lerp(.75, 1, smooth(0, .2, t)), yak ? .09 : 0); }
}
function hurma(b, r, det, yak) { // Kanarya hurması
  const L = [], eg = r.range(-.35, .35), H = 6.3; for (let i = 0; i <= 10; i++) { const t = i / 10; L.push([V(Math.sin(t * 1.5) * eg, t * H - .05, 0), lerp(.30, .235, t) * (i ? i > 8 ? 1.32 : 1 : 1.35), i ? 0 : .15]); } b.dal(L, 8, yak ? 16 : 7, .95); const T = L[10][0].clone(); T.y += .05;
  const N = yak ? 7 : 3; for (let i = 0; i < det; i++) { const t = i / det, a = i * 2.39996, el = lerp(1.38, -.75, Math.pow(t, .85)) + r.range(-.08, .08), h = V(Math.cos(a), 0, Math.sin(a)), s = V(-Math.sin(a), 0, Math.cos(a)), boy = lerp(2.5, 3.3, Math.sin(t * 3)) * r.range(.9, 1.08), G2 = 1.35 + t * .3, w = .82 * r.range(.85, 1.1); let o = T.clone().addScaledVector(h, .16).addScaledVector(Y1, -t * .3), an = el, once = null; const kuru = t > .9 ? 1.5 : 1; for (let j = 0; j <= N; j++) { const v = j / N, d = h.clone().multiplyScalar(Math.cos(an)).addScaledVector(Y1, Math.sin(an)), n = h.clone().multiplyScalar(-Math.sin(an)).addScaledVector(Y1, Math.cos(an)), sr = [], tw = Math.sin(i * 7.1) * .5 * v, sn = s.clone().applyAxisAngle(d, tw); for (const q of [-1, 0, 1]) { const p = o.clone().addScaledVector(sn, q * w / 2).addScaledVector(n, Math.abs(q) * w * lerp(.22, -.1, v)), nn = n.clone().addScaledVector(sn, -q * .35).addScaledVector(Y1, .25).normalize(); sr.push(b.nok(p, nn, (q + 1) / 2, 1 - v, [4, .35 + v * v * 1.3, i * 1.7, (.62 + .45 * v) * lerp(1.05, .7, t) * kuru])); } if (once) for (const k of [0, 1]) b.i.push(once[k], once[k + 1], sr[k], once[k + 1], sr[k + 1], sr[k]); once = sr; o = o.clone().addScaledVector(d, boy / N); an -= G2 / N; } }
}
function cali(b, r, det, yak) { // maki çalısı: yerden dallanan basık küme
  const mer = V(0, .1, 0), kat = r() < .5 ? 0 : 3; for (let i = 0; i < det; i++) { const a = r() * 6.283, e = Math.acos(r.range(-.05, 1)), R = r.range(.45, 1), k = .8 + .3 * Math.sin(a * 3 + 1) * Math.sin(e), d = V(Math.sin(a) * Math.sin(e), Math.cos(e) * .95, Math.cos(a) * Math.sin(e)), p = d.clone().multiplyScalar(R * k * .8), up = d.clone().addScaledVector(Y1, .5).addScaledVector(dik(d, r), .5).normalize(), w = (yak ? .55 : .95) * r.range(.7, 1.15); b.kart(p, up, dik(up, r), w, w, kat === 3 ? 3 : r() < .5 ? 0 : 1, mer, lerp(.34, .95, R) * lerp(.7, 1.05, d.y) * (kat === 3 ? 1.15 : .8), yak ? .1 : 0, yak ? .15 : 0); }
}
const TUR = { cali: [cali, 2, 150, 34], cinar: [cinar, 3, 980, 210], cam: [cam, 2, 760, 150], servi: [servi, 2, 430, 90], palm: [hurma, 2, 68, 34] };

// ---------- Malzeme ----------
const RZG = `float ks=ek.y,sr=.05+.11*uRain;vec3 iw=instanceMatrix[3].xyz;transformed.x+=ks*ks*sr*2.*(sin(uTime*1.1+iw.x*.3)+.4*sin(uTime*2.3+iw.z*.2+position.y*.5));transformed.z+=ks*ks*sr*1.4*sin(uTime*.9+iw.z*.3);if(ek.x<4.5){float w=.35+uRain;transformed+=vec3(sin(uTime*3.1+ek.z),.6*sin(uTime*2.6+ek.z*1.7),cos(uTime*2.8+ek.z*1.3))*.022*w*(1.6-uv.y);}`;
const ALF = `vec4 yr=texture(tA,vec3(vAu,floor(vEk.x+.5)));if(vEk.x<4.5){vec2 ts=vAu*float(textureSize(tA,0).x);float ml=max(0.,.5*log2(max(dot(dFdx(ts),dFdx(ts)),dot(dFdy(ts),dFdy(ts)))));yr.a*=1.+ml*(vEk.x>3.5?.12:.28);}else yr.a=1.;`;
export const agacMat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .6, alphaToCoverage: true });
const golge = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
const ORT = s => { Object.assign(s.uniforms, { uTime: U.uTime, uRain: U.uRain, uWet: U.uWet, tA, tB }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ek;varying vec4 vEk;varying vec2 vAu;uniform float uTime,uRain;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvEk=ek;vAu=uv;${RZG}`); };
golge.onBeforeCompile = s => { ORT(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vEk;varying vec2 vAu;uniform highp sampler2DArray tA;').replace('#include <map_fragment>', `${ALF}if(yr.a<.45)discard;`); };
agacMat.onBeforeCompile = s => {
  ORT(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vEk;varying vec2 vAu;uniform highp sampler2DArray tA,tB;uniform float uWet;vec3 yG;')
    .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
      void RE_Yaprak(const in IncidentLight directLight,const in vec3 geometryPosition,const in vec3 geometryNormal,const in vec3 geometryViewDir,const in vec3 geometryClearcoatNormal,const in PhysicalMaterial material,inout ReflectedLight reflectedLight){RE_Direct_Physical(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
        if(vEk.x<4.5){float g=clamp(-dot(geometryNormal,directLight.direction)*.8+.25,0.,1.),b=pow(max(dot(-geometryViewDir,directLight.direction),0.),4.);reflectedLight.directDiffuse+=directLight.color*yG*(g*.17+b*.26);}} // yaprağın içinden geçen ışık
      #define YAPRAK
      #undef RE_Direct
      #define RE_Direct RE_Yaprak`)
    .replace('#include <map_fragment>', `${ALF}
      bool yap=vEk.x<4.5;if(yap){
      #ifdef ALPHA_TO_COVERAGE
        yr.a=clamp((yr.a-.45)/max(fwidth(yr.a),.0001)+.5,0.,1.);if(yr.a<.02)discard;
      #else
        if(yr.a<.45)discard;yr.a=1.;
      #endif
      }
      vec3 ton=vec3(1.);
      #ifdef USE_INSTANCING_COLOR
        ton=vColor;
      #endif
      float ly=floor(vEk.x+.5);if(ly==2.)yr.rgb=mix(yr.rgb,vec3(.62,.80,.34)*yr.g*1.1,smoothstep(-.02,.12,yr.r-yr.g)*.75);vec3 tr=ly<1.5?vec3(.86,1.16,.84):ly<2.5?vec3(.40,.56,.46):ly<3.5?vec3(.95,1.,.95):ly<4.5?vec3(.66,.66,.72):ly<5.5?vec3(.60,.57,.47)*(.75+.5*yr.g):vec3(.9);diffuseColor=vec4(yr.rgb*(yap?ton:vec3(1.))*tr*vEk.w*(1.-.28*uWet),yr.a);yG=diffuseColor.rgb*vec3(1.35,1.3,.45);`).replace('#include <color_fragment>', '')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=(yap?(vEk.x<1.5?.66:.84):.92)*(1.-.35*uWet);')
    .replace('#include <normal_fragment_maps>', `normal=normalize(vNormal)*(yap?1.:faceDirection);{vec3 ep=-vViewPosition;vec3 q0=dFdx(ep),q1=dFdy(ep);vec2 s0=dFdx(vAu),s1=dFdy(vAu);float dt=s0.x*s1.y-s1.x*s0.y;if(abs(dt)>1e-14){vec3 T=(q0*s1.y-q1*s0.y)*sign(dt),B=(q1*s0.x-q0*s1.x)*sign(dt);float m=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));vec2 e=texture(tB,vec3(vAu,floor(vEk.x+.5))).xy*2.-1.;normal=normalize(normal+(T*e.x+B*e.y)*m*(yap?.6:1.1));}}`);
};

// ---------- Uzak görünüş ----------  ağacın kendisi bir kez küçük resme çizilir; çok uzakta tek yüz olarak durur
const HU = 512; let atlas = null; const ufk = {};
function resimle(gs) { // gs: [[ad, geometri]]
  const kx = 4, ky = Math.ceil(gs.length / kx), rt = new THREE.WebGLRenderTarget(kx * HU, ky * HU, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 }); atlas = rt.texture;
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { tA }, vertexShader: 'attribute vec4 ek;varying vec4 vEk;varying vec2 vAu;varying vec3 vN;void main(){vEk=ek;vAu=uv;vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec4 vEk;varying vec2 vAu;varying vec3 vN;uniform highp sampler2DArray tA;void main(){${ALF}if(yr.a<.4)discard;float ly=floor(vEk.x+.5);if(ly==2.)yr.rgb=mix(yr.rgb,vec3(.62,.80,.34)*yr.g*1.1,smoothstep(-.02,.12,yr.r-yr.g)*.75);vec3 tr=ly<1.5?vec3(.86,1.16,.84):ly<2.5?vec3(.40,.56,.46):ly<3.5?vec3(.95,1.,.95):ly<4.5?vec3(.66,.66,.72):ly<5.5?vec3(.60,.57,.47)*(.75+.5*yr.g):vec3(.9);gl_FragColor=vec4(sqrt(clamp(yr.rgb*tr*vEk.w*(.8+.25*vN.y),0.,1.)),1.);}` });
  const sc = new THREE.Scene(), cm = new THREE.OrthographicCamera(-1, 1, 1, 0, -40, 40), er = renderer.getRenderTarget(), ac = renderer.autoClear, cc0 = renderer.getClearColor(new THREE.Color()).clone(), ca = renderer.getClearAlpha(), sh = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false; renderer.autoClear = false; renderer.setClearColor(new THREE.Color(.2, .235, .12), 0); renderer.setRenderTarget(rt); renderer.clear();
  gs.forEach(([ad, g], i) => { g.computeBoundingBox(); const B = g.boundingBox, w = Math.max(-B.min.x, B.max.x, -B.min.z * .8, B.max.z * .8), h = B.max.y, X = i % kx, Y = Math.floor(i / kx); Object.assign(cm, { left: -w, right: w, top: h, bottom: 0 }); cm.updateProjectionMatrix(); const o = new THREE.Mesh(g, m); o.frustumCulled = false; sc.add(o); rt.viewport.set(X * HU + 4, Y * HU + 4, HU - 8, HU - 8); rt.scissor.set(X * HU, Y * HU, HU, HU); rt.scissorTest = true; renderer.setRenderTarget(rt); renderer.render(sc, cm); sc.remove(o); const q = new THREE.PlaneGeometry(2 * w, h); q.translate(0, h / 2, 0); const u = q.attributes.uv; for (let k = 0; k < 4; k++) u.setXY(k, (X * HU + 4 + u.getX(k) * (HU - 8)) / (kx * HU), (Y * HU + 4 + u.getY(k) * (HU - 8)) / (ky * HU)); const yc = new Float32Array(8); for (let k = 0; k < 4; k++) { yc[k * 2] = q.attributes.position.getX(k) / w; yc[k * 2 + 1] = q.attributes.position.getY(k) / h; } q.setAttribute('yc', new THREE.BufferAttribute(yc, 2)); ufk[ad] = q; });
  renderer.setRenderTarget(er); renderer.autoClear = ac; renderer.setClearColor(cc0, ca); renderer.shadowMap.enabled = sh;
}
const ufkMat = new THREE.MeshLambertMaterial({ alphaToCoverage: true, side: THREE.DoubleSide });
ufkMat.onBeforeCompile = s => { s.uniforms.at = { value: atlas }; s.uniforms.uWet = U.uWet;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 yc;varying vec2 vU,vY;varying vec3 vR,vT;').replace('#include <project_vertex>', `vec3 o=instanceMatrix[3].xyz;float sx=length(instanceMatrix[0].xyz),sy=length(instanceMatrix[1].xyz);vec2 d=cameraPosition.xz-o.xz;d/=max(length(d),.01);vT=vec3(d.x,0.,d.y);vR=vec3(d.y,0.,-d.x);vU=uv;vY=yc;float ay=fract(o.x*.37+o.z*.61)<.5?-1.:1.;vR*=1.;vec3 wp=o+vR*position.x*sx*ay+vec3(0.,position.y*sy,0.);vR*=ay;vec4 mvPosition=viewMatrix*vec4(wp,1.);gl_Position=projectionMatrix*mvPosition;`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vU,vY;varying vec3 vR,vT;uniform sampler2D at;uniform float uWet;').replace('#include <color_fragment>', `vec4 yr=texture2D(at,vU);vec2 ts=vU*vec2(textureSize(at,0));float ml=max(0.,.5*log2(max(dot(dFdx(ts),dFdx(ts)),dot(dFdy(ts),dFdy(ts)))));yr.a*=1.+ml*.22;
      #ifdef ALPHA_TO_COVERAGE
        yr.a=clamp((yr.a-.42)/max(fwidth(yr.a),.0001)+.5,0.,1.);if(yr.a<.02)discard;
      #else
        if(yr.a<.42)discard;yr.a=1.;
      #endif
      diffuseColor=vec4(yr.rgb*yr.rgb*vColor*(.72+.4*vY.y)*(1.-.28*uWet),yr.a);`).replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(normalize(vR*vY.x*.9+vec3(0.,.25+vY.y*.9,0.)+vT*.55),0.)).xyz);'); };

// ---------- Yerleştirme ----------
const hep = [], obek = {}; let bx = 0, by = 0, bz = 0, ax = 1e9, az = 1e9, say = 0, eq = null; const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = V(), p3 = V(), cc = new THREE.Color();
export const agacVar = k => k in TUR;
const geo = {}, sira = [];
const geoAl = k => geo[k] ||= Array.from({ length: TUR[k][1] }, (_, v) => [[1, G.tel ? TUR[k][2] * .5 : TUR[k][2]], [0, TUR[k][3]]].map(([yak, det]) => { const b = new Ag(); TUR[k][0](b, rng(k.length * 37 + v * 101 + 5), det, yak); return b.bit(); }));
const orgu = (g, n, ad) => { const im = new THREE.InstancedMesh(g, agacMat, n); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); im.customDepthMaterial = golge; im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.ad = ad; return im; };
const yer = o => { const h = Math.abs(Math.sin(o.x * 12.9 + o.z * 78.2) * 43758.5) % 1, h2 = h * 91.7 % 1; return { h, m: new THREE.Matrix4().compose(p3.set(o.x, o.y, o.z), q.setFromAxisAngle(Y1, o.rot || 0), s3.set(o.s * (.95 + .1 * h), o.s * (.92 + .16 * h2), o.s * (.95 + .1 * h))), c: cc.setRGB(1, 1, 1).lerp(h2 < .5 ? new THREE.Color(1.22, 1.08, .72) : new THREE.Color(.84, .96, .86), h * .7).toArray().map((v, i) => o.renk ? o.renk[i] : v) }; };
export const agacSil = (x, z, r) => { for (let i = sira.length; i--;) if (Math.hypot(sira[i][1].x - x, sira[i][1].z - z) < r) sira.splice(i, 1); }; // açıklık: ilk kareden önce çağrılır
export const agacEk = (k, o) => sira.push([k, o]); // ilk karede örgülere girer
export function agacKur(inst) { for (const k in TUR) for (const o of inst[k] || []) agacEk(k, o); for (const k in TUR) geoAl(k); }
export function agacKume(k, L, yak) { const o = []; for (let v = 0; v < TUR[k][1]; v++) { const T = L.filter((_, i) => i % TUR[k][1] === v); if (!T.length) continue; const im = orgu(geoAl(k)[v][yak ? 0 : 1], T.length, k); T.forEach((t, i) => { const y = yer(t); y.m.toArray(im.instanceMatrix.array, i * 16); im.instanceColor.array.set(y.c, i * 3); }); o.push(im); } return o; } // bir gruba bağlı duran ağaçlar (tren manzarası)
const ufukOrgu = (ad, n) => { const im = new THREE.InstancedMesh(ufk[ad], ufkMat, n); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); im.frustumCulled = false; im.count = 0; im.ad = ad + 'z'; scene.add(im); return im; };
function yerles() { if (!atlas) resimle(Object.keys(TUR).flatMap(k => geoAl(k).map((g, v) => [k + v, g[0]]))); const say = {}; for (const [k] of sira) say[k] = (say[k] || 0) + 1; for (const k in say) obek[k] = geoAl(k).map((g, v) => g.map((q2, l) => { const im = orgu(q2, say[k], k + v + (l ? 'u' : 'y')); im.count = 0; scene.add(im); return im; }).concat(ufukOrgu(k + v, say[k]))); for (const [k, o] of sira) { const y = yer(o); hep.push({ x: o.x, y: o.y, z: o.z, m: y.m, c: y.c, k: obek[k][Math.floor(y.h * TUR[k][1])] }); } sira.length = 0; }
export const agacBilgi = () => Object.values(obek).flat(2).map(m => [m.ad, m.geometry.index.count / 3, m.count]);
const fr = new THREE.Frustum(), kr = new THREE.Sphere();
export function agacGuncelle() { // yakın/uzak ayrımı; arkada kalan uzak ağaç çizilmez
  const c = camera.position; camera.getWorldDirection(p3); const dn = p3.x * bx + p3.z * bz + p3.y * by; if (++say < 8 && eq === G.q && Math.hypot(c.x - ax, c.z - az) < 3 && dn > .9992) return; bx = p3.x; by = p3.y; bz = p3.z; say = 0; ax = c.x; az = c.z; eq = G.q; if (sira.length) yerles(); if (!hep.length) return;
  const Q = G.q || {}, YK = !Q.shadow ? 7 : Q.uhd ? 58 : Q.msaa > 2 ? 48 : G.tel ? 20 : 34, UZ = Math.max(Q.far || 700, 900), RZ = G.rz ?? (!Q.shadow ? 60 : Q.uhd ? 230 : Q.msaa > 2 ? 200 : 130), B = Object.values(obek).flat(2); for (const m of B) m.count = 0; camera.updateMatrixWorld(); fr.setFromProjectionMatrix(mt.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  if (!G.tren) for (const t of hep) { const d = Math.hypot(t.x - c.x, t.z - c.z); if (d > UZ) continue; if (d > 45) { kr.center.set(t.x, t.y + 5, t.z); kr.radius = 14 + d * .09; if (!fr.intersectsSphere(kr)) continue; } const yk = d < YK + (t.yk ? 4 : 0); t.yk = yk; const m = t.k[yk ? 0 : d < RZ ? 1 : 2], i = m.count++; t.m.toArray(m.instanceMatrix.array, i * 16); m.instanceColor.array.set(t.c, i * 3); }
  for (const m of B) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }
}
