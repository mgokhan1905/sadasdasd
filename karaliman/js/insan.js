// Gerçekçi insanlar: MakeHuman'dan (CC0) üretilen beden, yüz, kıyafet ve saç parçaları tek örgüde birleşir
import { THREE, G, NOISE, lin, clamp, lerp, smooth, rng } from './util.js';
import { renderer } from './render.js';
let D = null; const P = {}, tA = { value: null }, S = { ten: 0, ust: 1, alt: 2, gomlek: 3, kravat: 4, sac: 5, ayak: 6, sapka: 7, oz: 8, goz: 9, corap: 10, cam: 11 };
export const insanVar = () => !!D;
const T = { i: Int16Array, n: Int8Array, u: Uint16Array, b: Uint8Array }, coz = (s, t) => { const a = atob(s), r = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) r[i] = a.charCodeAt(i); return new T[t](r.buffer); };
const TUR = { pos: 'i', nor: 'n', uv: 'u', si: 'b', sw: 'b', slot: 'b', i0: 'u', i1: 'u', im: 'u', sk: 'b', st: 'b' };
function parca(k) { if (P[k]) return P[k]; const h = D.p[k], o = { n: h.n, nu: h.nu, nm: h.nm, lay: h.lay }; for (const q in h) if (typeof h[q] === 'string') o[q] = coz(h[q], TUR[q] || (q[0] === 'd' ? 'i' : 'n')); D.p[k] = null; return P[k] = o; }

// Dokular tek dizide durur: bütün insanlar tek malzeme kullanır
export async function insanYukle(say) {
  const yol = 'insan/', al = async u => { const r = await fetch(yol + u); if (!r.ok) throw Error(u + ' ' + r.status); return r; }, gl = renderer.getContext(), N = G.tel ? 512 : 1024;
  const veri = al('insan.json').then(r => r.json()), jpg = ['mg', 'mo', 'me', 'fg', 'fo', 'fe', 'mb', 'fb'], d = await veri, K = d.meta.katman; let bit = 0;
  const tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(N) + 1, gl.RGBA8, N, N, K.length); renderer.state.reset();
  const bir = async i => {
    const n = K[i], b = await (await al(n + (jpg.includes(n) ? '.jpg' : '.webp'))).blob(), im = await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', resizeWidth: N, resizeHeight: N, resizeQuality: 'medium' });
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, N, N, 1, gl.RGBA, gl.UNSIGNED_BYTE, im); im.close(); renderer.state.reset(); say?.(++bit / K.length);
  };
  const s = K.map((_, i) => i); await Promise.all(Array.from({ length: 6 }, async () => { while (s.length) await bir(s.shift()); }));
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); const q = (a, b) => gl.texParameteri(gl.TEXTURE_2D_ARRAY, a, b); q(gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); q(gl.TEXTURE_MAG_FILTER, gl.LINEAR); q(gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); q(gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, G.tel ? 2 : 8); renderer.state.reset();
  const t = new THREE.DataArrayTexture(null, N, N, K.length), p = renderer.properties.get(t); p.__webglTexture = tex; p.__webglInit = true; p.__version = t.version; tA.value = t; D = d;
}

// ---------- Görünüşten parçalara ----------
const TON = [[1, .95, .9], [.9, .82, .75], [1.03, 1, .97], [.78, .67, .58]];
const ozet = (...a) => { let h = 7; for (const v of a) h = (h * 31 + (v | 0) * 17 + 11) >>> 0; h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d) >>> 0; return (h ^ h >>> 13) >>> 0; };
export function sec(o, tonI, sacI) { // hangi yüz, kıyafet, saç
  const f = o.fem, g = f ? 'f' : 'm', h = ozet(o.top, o.bottom, o.shirt, tonI * 7 + sacI, o.stache ? 1 : 0, (o.bulk || 1) * 100, (o.flare || 1) * 100), Y = h >>> 3, w = ozet(o.top, o.bottom, o.shirt) >>> 6, gri = sacI === 3;
  const yuz = o.yuz != null ? o.yuz % (f ? 5 : 7) : (f ? (gri ? 3 : [0, 1, 2, 4][Y % 4]) : gri ? 3 + Y % 2 : (o.bulk || 1) > 1.22 ? [2, 6][Y % 2] : [0, 1, 2, 5, 6][Y % 5]);
  let k = o.kiyafet; if (!k) k = f ? (o.dress ? (o.coat ? 'fs' : w % 3 ? 'fm' : 'ft') : o.coat ? 'fs' : ['fe1', 'fe1', 'fdb', 'fs'][w % 4]) : o.jacket === false ? 'ws' : o.open === false ? 'cs3' : o.tie != null ? (w % 4 ? 'el' : 'db') : ['cs5', 'cs5', 'cs3', 'cs5'][w % 4];
  const sac = o.sacM || (f ? (gri ? 'hb' : ['hl', 'hp', 'hb', 'hk'][(h >>> 9) % 4]) : o.hat ? 'h4' : gri ? ['h4', 'hc'][(h >>> 9) % 2] : ['h1', 'h2', 'h4', 'hc', 'h4', 'hc'][(h >>> 9) % 6]);
  return { g, yuz, k, sac };
}
const IRIS = [[.1, .045, .02], [.13, .065, .028], [.07, .032, .016], [.17, .1, .035], [.1, .045, .02], [.085, .095, .045], [.07, .1, .125]]; // kahve ağırlıklı, arada ela, yeşil, mavi
// Saç altındaki kafa derisi: en yakın saç noktasına uzaklık (saç dibi yumuşasın)
function dip(sac) { if (sac.dip) return sac.dip; const H = new Map(), a = sac.pos, w = .02, key = (x, y, z) => (Math.floor(x / w) + 64) * 65536 + (Math.floor(y / w) + 0) * 256 + Math.floor(z / w) + 64; for (let i = 0; i < sac.n; i++) { const x = a[i * 3] * 1e-4, y = a[i * 3 + 1] * 1e-4, z = a[i * 3 + 2] * 1e-4, k = key(x, y, z), q = H.get(k); if (q) q.push(x, y, z); else H.set(k, [x, y, z]); }
  return sac.dip = (x, y, z) => { let d = 0; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let l = -1; l < 2; l++) { const q = H.get(key(x + i * w, y + j * w, z + l * w)); if (q) for (let m = 0; m < q.length; m += 3) d += smooth(.02, 0, Math.hypot(q[m] - x, q[m + 1] - y, q[m + 2] - z)); } return smooth(.4, 5, d); }; }
export function insanGeo(o, uzak, SK, HR) {
  const ix_ = uzak ? 'i1' : G.tel ? 'im' : 'i0', nx = uzak ? 'nu' : G.tel ? 'nm' : 'n'; // uzak, telefon, tam
  const tonI = Math.max(0, SK.indexOf(o.skin)), sacI = Math.max(0, HR.indexOf(o.hair)), { g, yuz, k, sac } = sec(o, tonI, sacI), f = g === 'f', bk = (o.bulk || 1) - 1, L = [], ek = (n, x) => { const p = parca(n); if (p[ix_].length) L.push([p, x || {}]); };
  ek(g + '_kafa', { yuz, kafa: 1 }); ek(g + '_goz'); ek(g + '_kas', { yuz }); if (!uzak) { ek(g + '_kirpik', { yuz }); ek(g + '_agiz', { yuz, agiz: 1 }); } ek(g + '_ayak'); ek(k, { giysi: 1 }); ek(k + '_ten', { ten: 1 }); ek(sac, { sac: 1 });
  if (o.hat) ek(g + '_' + ({ fedora: 'fedora', kasket: 'kasket', polis: 'polis' }[o.hat] || 'kasket')); if (o.glasses) ek(g + '_gozluk'); if (o.coat) ek(g + '_palto');
  const ton = TON[tonI], c = v => lin(v), top = c(o.top), gm = c(o.shirt ?? 0xe8e0d0), hr = o.hair || HR[0], ay = c(o.shoes ?? 0x1c1512), R = []; const kr = o.tie != null ? c(o.tie) : gm.map(v => v * .7);
  R[S.ten] = ton; R[S.ust] = top; R[S.alt] = c(o.bottom ?? o.top); R[S.gomlek] = gm; R[S.kravat] = kr; R[S.sac] = hr.map(v => v * 1.25); R[S.ayak] = ay.map(v => v * 1.5 + .006); R[S.sapka] = c(o.hatC ?? (o.hat === 'polis' ? 0x1a2438 : 0x2a2420)); R[S.oz] = [.022, .018, .016]; R[S.goz] = IRIS[(ozet(o.top, o.bottom, o.shirt, yuz) >>> 5) % IRIS.length]; R[S.corap] = f ? ton.map((v, i) => v * [.27, .15, .1][i]) : [.03, .03, .035]; R[S.cam] = [.03, .018, .01];
  let n = 0, m = 0; for (const [p] of L) { n += p[nx]; m += p[ix_].length; }
  const ps = new Float32Array(n * 3), nr = new Int8Array(n * 4), uv = new Uint16Array(n * 2), rn = new Uint8Array(n * 4), ex = new Uint8Array(n * 4), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), ix = n > 65535 ? new Uint32Array(m) : new Uint16Array(m), sapY = f ? 1.752 : 1.75, srx = f ? .0745 : .0755, srz = f ? .09 : .104, scz = f ? .004 : -.0135; let v0 = 0, i0 = 0;
  const p4 = (a, b) => (clamp(Math.round(Math.sqrt(a / 1.2) * 15), 0, 15) << 4) | clamp(Math.round(Math.sqrt(b / 1.2) * 15), 0, 15), KR = [p4(gm[0], gm[1]), p4(gm[2], kr[0]), p4(kr[1], kr[2])]; R[12] = top;
  const DP = !uzak && !G.tel ? dip(parca(sac)) : null;
  const RN = R.map(q => q.map(v => Math.round(Math.sqrt(clamp(v / 1.6, 0, 1)) * 255)));
  for (const [p, x] of L) {
    const N = p[nx], dl = x.yuz != null && p['d' + x.yuz], nd = x.yuz != null && p['n' + x.yuz] || p.nor, lay = x.kafa ? D.meta.yuz[g][yuz] : p.lay, cok = p.lay === 8;
    for (let i = 0; i < N; i++) {
      const a = i * 3, b = v0 + i, s = p.slot[i]; let X = p.pos[a] * 1e-4, Y = p.pos[a + 1] * 1e-4, Z = p.pos[a + 2] * 1e-4; if (dl) { X += dl[a] * 1e-4; Y += dl[a + 1] * 1e-4; Z += dl[a + 2] * 1e-4; } let sk = 0; { const ax = Math.abs(X); if (ax > .1 && Y > 1.12 && Y < 1.6) X -= Math.sign(X) * (f ? .009 : .017) * smooth(.1, .19, ax) * smooth(1.12, 1.38, Y); }
      if (x.kafa) { const st = o.stache ? p.st[i] : 0, bd = o.beard ? p.sk[i] : 0; sk = Math.max(st, bd); if (sk) { const t = (st * .0018 + bd * .0022) / 255 / 127; X += nd[a] * t; Y += nd[a + 1] * t; Z += nd[a + 2] * t; } }
      const sd = x.kafa && DP && Y > 1.6 && !(Math.abs(X) > .073 && Y < 1.72 && Z > -.05) && !(Z > .03 && Y < 1.735) ? DP(X, Y, Z) * .62 : 0; // saç dibi
      if (k === 'fs' && Y > 1.44 && Y < 1.63) { const t = smooth(1.44, 1.53, Y) * (x.ten || x.kafa || x.agiz ? smooth(1.63, 1.59, Y) * (Z < .05 ? 1 : 0) : 1), z0 = -.032; if (x.ten || x.kafa || x.agiz) { X *= 1 - .13 * t; Z = z0 + (Z - z0) * (1 - (Z > z0 ? .3 : .1) * t); } else if (x.giysi && s === S.gomlek) { const u = t * smooth(.075, .05, Math.abs(X)) * smooth(1.5, 1.55, Y); X *= 1 + .04 * u; Z = z0 + (Z - z0) * (1 + (Z > z0 ? .16 : .04) * u); } }
      if (x.ten && Y > .8 && Y < 1.54 && Math.abs(X) < .2) { const t = 3.2e-3 / 127 * smooth(.8, .9, Y) * smooth(1.54, 1.49, Y); X -= nd[a] * t; Y -= nd[a + 1] * t; Z -= nd[a + 2] * t; }
      if (x.sac && o.hat && Y > 1.725) { const q = Math.hypot(X / srx, (Z - scz) / srz), t = smooth(1.725, sapY, Y); if (q > .98) { const z = lerp(1, .98 / q, t); X *= z; Z = scz + (Z - scz) * z; } if (Y > 1.77) Y = 1.77 + (Y - 1.77) * .3; }
      if (bk) { let w = 0; for (let j = 0; j < 4; j++) if (p.si[i * 4 + j] < 3) w += p.sw[i * 4 + j] / 255; w *= 1 - smooth(1.36, 1.46, Y) * .8; const gb = Math.exp(-(((Y - 1.1) / .16) ** 2)); X *= 1 + bk * .42 * w; Z = Z * (1 + bk * .62 * w) + (Z > 0 ? bk * .13 * w * gb : 0); }
      ps[b * 3] = X; ps[b * 3 + 1] = Y; ps[b * 3 + 2] = Z; nr[b * 4] = nd[a]; nr[b * 4 + 1] = nd[a + 1]; nr[b * 4 + 2] = nd[a + 2]; uv[b * 2] = p.uv[i * 2]; uv[b * 2 + 1] = 65535 - p.uv[i * 2 + 1];
      const q = RN[s]; for (let j = 0; j < 3; j++) rn[b * 4 + j] = sd > .01 ? Math.round(Math.sqrt(clamp(lerp(R[s][j], hr[j] * [2.2, 2.9, 3.6][j] + .02, sd) / 1.6, 0, 1)) * 255) : q[j]; rn[b * 4 + 3] = sk; ex[b * 4] = s; ex[b * 4 + 1] = lay; ex[b * 4 + 2] = x.agiz && Y > 1.598 ? 2 : cok || p.lay > 18 ? 0 : 1; ex[b * 4 + 3] = s === S.ust || s === S.alt || s === S.gomlek ? s === S.alt ? o.desA || 0 : s === S.gomlek && o.open === undefined ? 0 : o.desen || 0 : sacI; if (s === 12) { rn[b * 4 + 3] = KR[0]; ex[b * 4 + 2] = KR[1]; ex[b * 4 + 3] = KR[2]; }
    }
    si.set(p.si.subarray(0, N * 4), v0 * 4); sw.set(p.sw.subarray(0, N * 4), v0 * 4); const I = p[ix_]; for (let i = 0; i < I.length; i++) ix[i0 + i] = I[i] + v0; v0 += N; i0 += I.length;
  }
  const G2 = new THREE.BufferGeometry(), A = (n2, a, s, z) => G2.setAttribute(n2, new THREE.BufferAttribute(a, s, z)); A('position', ps, 3); A('normal', nr, 4, true); A('duv', uv, 2, true); A('renk', rn, 4, true); A('ek', ex, 4, false); A('skinIndex', si, 4, false); A('skinWeight', sw, 4, true); G2.setIndex(new THREE.BufferAttribute(ix, 1)); G2.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.9); G2.mat = insanMat; return G2;
}

// ---------- Malzeme ----------
const uMs = { get value() { return G.q?.msaa ? 1 : 0; } };
export const insanMat = new THREE.MeshStandardMaterial({ roughness: .8, side: THREE.DoubleSide }); insanMat.shadowSide = THREE.FrontSide; insanMat.alphaToCoverage = true;
insanMat.onBeforeCompile = s => {
  s.uniforms.tA = tA; s.uniforms.uMs = uMs;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 duv;attribute vec4 renk,ek;varying vec2 vU;varying vec4 vR;flat varying vec4 vE;varying vec3 vO;varying float vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvN=normal.y;vU=duv;vR=vec4(renk.rgb*renk.rgb*1.6,renk.a);vE=ek;vO=position;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray;uniform sampler2DArray tA;uniform float uMs;varying vec2 vU;varying vec4 vR;flat varying vec4 vE;varying vec3 vO;varying float vN;\n' + NOISE + '\nfloat lum(vec3 c){return dot(c,vec3(.3,.59,.11));}')
    .replace('#include <color_fragment>', `
 vec4 tx=texture(tA,vec3(vU,vE.y));vec3 tl=tx.rgb*tx.rgb*(tx.rgb*.3+.7);int sn=int(vE.x+.5);float rgh=.85,yk=smoothstep(7.,1.5,vViewPosition.z),bmp=0.;vec2 nxy=vec2(0.);vec3 rk=vR.rgb;
 if(sn==0){ diffuseColor.rgb=mix(tl,dot(tl,vec3(.3,.59,.11))*vec3(1.32,.94,.72),smoothstep(.86,.7,vO.y)*.75)*rk;float l=lum(tx.rgb);float ok=1.-smoothstep(.25,.8,fwidth(vU.x)*760.+fwidth(vU.y)*760.);bmp=l*.0005;if(vE.z>1.5)diffuseColor.rgb*=.35;rgh=mix(.56,.44,smoothstep(.75,.9,l));{ float gz=ok>.01?mix(.5,vn(vU*760.),ok):.5,pk=vn(vO.xy*22.+vO.z*9.);bmp+=gz*.00016;rgh+=.09*(gz-.5);diffuseColor.rgb*=mix(vec3(1.),vec3(1.05,.95,.94),pk); } // gözenek, hafif kızarıklık
   rgh-=.1*smoothstep(.03,.0,abs(vO.x))*step(1.63,vO.y)*step(.06,vO.z);
   if(vE.y>2.5&&vE.y<5.5&&vO.z>.07){ vec2 lq=vec2(vO.x/.026,(vO.y-1.6115)/.0105);float lm=smoothstep(1.15,.6,length(lq))*smoothstep(1.38,1.62,tl.r/max(tl.g,.02));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.92,.5,.52),lm*.8);rgh=mix(rgh,.34,lm);vec2 yq=vec2((abs(vO.x)-.043)/.022,(vO.y-1.645)/.02);diffuseColor.rgb*=mix(vec3(1.),vec3(1.05,.84,.82),exp(-dot(yq,yq))*.7); } // ruj ve allık
   float bk=vR.a;if(bk>.01){ vec3 hc=vE.w>2.5?vec3(.25,.235,.215):vE.w>1.5?vec3(.055,.034,.019):vE.w>.5?vec3(.034,.022,.014):vec3(.021,.016,.013);float th=atan(vO.x,vO.z),ns=vn(vO.xy*130.+vO.z*60.);vec2 q=vec2(th*78.+vn(vO.xy*48.)*3.,vO.y*115.);float f1=1.-smoothstep(.5,1.3,fwidth(q.x)),f2=1.-smoothstep(.5,1.3,fwidth(q.x)*2.7);
    float kl=.5+(vn(q)-.5)*.9*f1+(vn(q*vec2(2.7,.9)+7.)-.5)*.9*f2,t=smoothstep(.12,.85,bk+(ns-.5)*.55*(1.-bk*.4)+(kl-.5)*.35);diffuseColor.rgb=mix(diffuseColor.rgb,hc*(.55+.7*kl*kl+.3*ns),t*(.84+.14*smoothstep(.75,.35,kl)));rgh=mix(rgh,.66,t);bmp+=kl*.0011*t*f1; } } // sakal
 else if(sn==5){ float a=tx.a;vec2 du=fwidth(vU)*1024.;a*=1.+max(0.,log2(max(max(du.x,du.y),1.)))*.22;if(vE.y<8.5&&vE.y>7.5){ float kn=vn(vec2(vO.x*2600.+vO.y*900.,vO.y*700.)),kf=smoothstep(1.4,.5,fwidth(vO.x)*2600.);a=min(a,1.)*mix(.72,.42+.62*kn,kf);if(a<mix(.3,.07,uMs))discard;diffuseColor.a=mix(1.,a,uMs);diffuseColor.rgb=rk*.8+.012;rgh=.75; } // kaş
  else { if(a<mix(.32,.06,uMs))discard;diffuseColor.a=mix(1.,smoothstep(.05,.62,a),uMs);float te=min(tx.r*tx.r,.5);diffuseColor.rgb=rk*(.42+te*3.4)+vec3(.006,.0045,.0035);rgh=mix(.62,.4,te*2.);bmp=tx.r*.0009; } }
 else if(sn==8){ if(tx.a<mix(.4,.1,uMs))discard;diffuseColor.a=mix(1.,min(tx.a*1.2,1.),uMs);diffuseColor.rgb=rk;rgh=.5; }
 else if(sn==9){ vec2 c1=vec2(.3525,.1475),c2=vec2(.1475,.3525),e=distance(vU,c1)<distance(vU,c2)?vU-c1:vU-c2;float d=length(e)/.0575,an=atan(e.x,e.y),lf=vn(vec2(an*14.,d*2.5))*.6+vn(vec2(an*31.,d*4.))*.4,yu=smoothstep(1.692,1.683,vO.y);
  vec3 ak=vec3(.62,.58,.54)*mix(vec3(1.),vec3(1.,.8,.76),smoothstep(1.35,2.1,d));vec3 ir=rk*(.55+1.5*lf)*mix(1.5,.75,smoothstep(.3,.95,d))*(1.+.7*smoothstep(.2,-.7,-e.y/.0575));ir*=1.-.75*smoothstep(.78,1.,d);ir=mix(ir,vec3(.004),smoothstep(.37,.3,d));
  diffuseColor.rgb=mix(ir,ak,smoothstep(.94,1.07,d))*mix(.42,1.,yu);rgh=.06; }
 else if(sn==11){ float d=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));if(uMs<.5&&d>.7)discard;diffuseColor.a=mix(1.,.8,uMs);diffuseColor.rgb=rk;rgh=.12; }
 else { float g=tx.r/.6;if(sn==12){ vec3 k=floor(vec3(vR.a*255.,vE.z,vE.w)+.5),hi=floor(k/16.),lo=k-hi*16.;vec3 sg=vec3(hi.x,lo.x,hi.y)/15.,sk=vec3(lo.y,hi.z,lo.z)/15.;rk=mix(rk,sg*sg*1.2,smoothstep(.85,.75,tx.a));rk=mix(rk,sk*sk*1.2,smoothstep(.45,.36,tx.a)); }if(vE.z>.5)nxy=(tx.gb*2.-1.)*vec2(1.,1.);diffuseColor.rgb=rk*g*(.55+.45*g);rgh=sn==12?(tx.a<.4?.55:.86):sn==6?.36:sn==4?.6:sn==7?.9:.86;if(sn!=6){ vec2 wv=vU*620.;float wf=smoothstep(.3,.12,max(fwidth(wv.x),fwidth(wv.y)));float w=sin((wv.x+wv.y)*3.14)*(.7+.3*sin(wv.x*6.28));bmp=w*.00012*wf;diffuseColor.rgb*=1.+w*.07*wf; } if(sn==1||sn==2||sn==3||sn==12){ float ds=sn==12?step(.62,fract((vE.z*7.+vE.w*13.)*.137))*5.:vE.w,dt=smoothstep(.5,.15,fwidth(vO.x*42.)+fwidth(vO.y*42.));vec3 c0=diffuseColor.rgb; // desen: çizgi, ekose, triko, puan, balıksırtı
  if(ds>.5&&ds<1.5)diffuseColor.rgb*=1.-.42*smoothstep(.2,.06,abs(fract(vO.x*42.)-.5))*dt;  else if(ds>1.5&&ds<2.5){ float a=smoothstep(.27,.22,abs(fract(vO.x*17.)-.5)),b=smoothstep(.27,.22,abs(fract(vO.y*17.)-.5));diffuseColor.rgb*=1.12-.3*(a+b)*mix(1.,.55,1.-dt);diffuseColor.rgb+=vec3(.05,.03,.01)*a*b; }  else if(ds>2.5&&ds<3.5)diffuseColor.rgb=mix(c0,c0*.45+vec3(.16,.13,.08),smoothstep(.24,.2,abs(fract(vO.y*15.)-.5)));  else if(ds>3.5&&ds<4.5){ vec2 q=vec2(vO.x+vO.z*.7,vO.y)*24.;q.x+=.5*mod(floor(q.y),2.);diffuseColor.rgb=mix(c0,c0*.3+vec3(.42,.38,.3),smoothstep(.27,.2,length(fract(q)-.5))*mix(.4,1.,dt)); }  else if(ds>4.5){ float z=abs(fract(vO.y*30.)-.5)*.6,l=fract((vO.x+vO.z*.5)*46.+z*3.);diffuseColor.rgb*=.95+.1*smoothstep(.35,.65,l)*dt; }  float bz=vn(vO.xy*vec2(7.,5.)+vO.z*4.);diffuseColor.rgb*=.93+.14*bz;rgh=clamp(rgh+.08*(bz-.5),.05,1.); } }
 { float w=.72+.28*smoothstep(.0,.35,vO.y);diffuseColor.rgb*=sn==0?1.:w;float dn=smoothstep(.05,-.75,vN);diffuseColor.rgb*=1.-dn*(sn==0&&vO.y>1.48&&vO.y<1.6&&vO.z>-.02?.5:.3); } // kapalı yerler: çene altı, koltuk altı, etek ucu`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rgh;')
    .replace('#include <normal_fragment_maps>', `
 { vec3 vp=-vViewPosition,q0=dFdx(vp),q1=dFdy(vp);if(dot(nxy,nxy)>1e-5){ vec2 s0=dFdx(vU),s1=dFdy(vU);vec3 q1p=cross(q1,normal),q0p=cross(normal,q0);vec3 Tn=q1p*s0.x+q0p*s1.x,Bn=q1p*s0.y+q0p*s1.y;float dt=max(dot(Tn,Tn),dot(Bn,Bn));float sc=dt==0.?0.:inversesqrt(dt);normal=normalize(normal-(Tn*nxy.x-Bn*nxy.y)*sc*-1.*mix(.7,1.1,yk)); }
   vec2 db=vec2(dFdx(bmp),dFdy(bmp))*yk;if(dot(db,db)>0.){ vec3 r1=cross(q1,normal),r2=cross(normal,q0);float dt=dot(q0,r1);vec3 gr=sign(dt)*(db.x*r1+db.y*r2);normal=normalize(abs(dt)*normal-gr); } }`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
 if(sn==0){ float nv=1.-saturate(dot(normal,normalize(vViewPosition)));diffuseColor.rgb*=mix(vec3(1.),vec3(1.14,.93,.86),nv*nv); } else if(sn!=5&&sn!=6&&sn!=8&&sn!=9&&sn!=11){ float nv=1.-saturate(dot(normal,normalize(vViewPosition)));diffuseColor.rgb*=1.+.5*nv*nv*nv; }`);
};
