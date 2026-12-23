// Silah modelleri: yontulmuş gövdeler, ayrı sürgü, şarjör ve kol. Namlu -y, üst +z, sağ yan -x.
import { THREE, G, GeoB, NOISE, lin, lerp } from './util.js';

// ext.x: 0 mavilenmiş çelik, 1 ceviz, 2 tırtıklı kabza, 3 parlak metal, 4 cam, 5 mat siyah, 6 karton/kâğıt
export const silahMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .32, metalness: .8 });
silahMat.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ext;varying float vK;varying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=ext.x;vO=position;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vK;varying vec3 vO;${NOISE}`)
    .replace('#include <color_fragment>', `#include <color_fragment>
  float kk=floor(vK+.5),rgh=.34,mtl=.85,hb=0.,yk=smoothstep(3.5,.8,vViewPosition.z);vec2 q=vec2(vO.y,vO.z+vO.x*.7);
  if(kk<.5){float c=vn(q*vec2(60.,900.))*.5+vn(q*vec2(240.,140.))*.5;rgh=.27+.2*c;diffuseColor.rgb*=.8+.5*c;float a=smoothstep(.45,1.,vn(q*50.)*vn(q*310.)*1.8);diffuseColor.rgb+=a*.03;}
  else if(kk<1.5){float w=vn(vec2(vO.y*14.+vn(vO.yz*9.)*2.,(vO.z*1.2+vO.x)*160.)),d=vn(vec2(vO.y*40.,(vO.z+vO.x)*520.));diffuseColor.rgb*=.55+.6*w+.3*d;rgh=.42+.2*d;mtl=0.;hb=d*.0003;}
  else if(kk<2.5){vec2 r=mat2(.707,.707,-.707,.707)*vO.yz*620.;float t=max(abs(sin(r.x)),abs(sin(r.y)));float f=smoothstep(1.2,.3,max(fwidth(r.x),fwidth(r.y)));diffuseColor.rgb*=mix(.8,1.15-.65*smoothstep(.86,1.,t),f);hb=-smoothstep(.8,1.,t)*.0007*f;rgh=.55;mtl=0.;}
  else if(kk<3.5){rgh=.24;mtl=1.;}else if(kk<4.5){rgh=.04;mtl=.1;}else if(kk<5.5){rgh=.72;mtl=.35;}else{rgh=.85;mtl=0.;diffuseColor.rgb*=.85+.3*vn(q*300.);}`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rgh;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mtl;')
    .replace('#include <normal_fragment_maps>', 'if(hb!=0.&&yk>0.){vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);normal=normalize(abs(dt)*normal-sign(dt)*(dFdx(hb)*r1+dFdy(hb)*r2)*yk);}');
};
const CE = lin(0x4a4f58), CK = lin(0x26282c), CV = lin(0x5e3a22), CVK = lin(0x4a2c1c), PA = lin(0x9a9ca0), SY = lin(0x0b0c0d), PR = lin(0xc89a48);

class Sil extends GeoB {
  constructor() { super(); this.grid = 6000; }
  // y boyunca kesit dizisi: [y, cx, cz, yarı en, yarı boy, köşelilik (1 yuvarlak, .3 köşeli)]
  loft(R, col, k = 0, n = 14) {
    const E = [k, 0, 0, 0], pt = (r, i) => { const a = (i + .5) / n * 6.28319, c = Math.cos(a), s = Math.sin(a), e = r[5] ?? 1; return [r[1] + Math.sign(c) * Math.abs(c) ** e * r[3], r[0], r[2] + Math.sign(s) * Math.abs(s) ** e * r[4]]; }, up = R[R.length - 1][0] > R[0][0];
    for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < n; i++) { const A = pt(R[j], i), B = pt(R[j], i + 1), C = pt(R[j + 1], i + 1), D = pt(R[j + 1], i); up ? this.quad(B, A, D, C, col, E) : this.quad(A, B, C, D, col, E); }
    for (const [r, f] of [[R[0], up], [R[R.length - 1], !up]]) if (r[3] > .001) for (let i = 0; i < n; i++) { const o = [r[1], r[0], r[2]]; f ? this.tri(pt(r, i), pt(r, i + 1), o, col, E) : this.tri(pt(r, i + 1), pt(r, i), o, col, E); }
    return this;
  }
  boru(y0, y1, z, r, col = CE, k = 0, n = 14, x = 0) { return this.loft([[y0, x, z, r, r], [y1, x, z, r, r]], col, k, n); }
  // (y, z) düzleminde çokgen, x yönünde kalınlık; kenarı pahlı
  levha(P, x0, x1, col, k = 0, pah = .0015) {
    let al = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; al += a[0] * b[1] - b[0] * a[1]; } if (al < 0) P = P.slice().reverse();
    const E = [k, 0, 0, 0], N = P.length, ic = P.map((p, i) => { const a = P[(i + N - 1) % N], b = P[(i + 1) % N], n = (u, v) => { const x = v[0] - u[0], y = v[1] - u[1], l = Math.hypot(x, y) || 1; return [-y / l, x / l]; }, p1 = n(a, p), p2 = n(p, b), mx = p1[0] + p2[0], my = p1[1] + p2[1], l = Math.max(.6, (mx * mx + my * my) / 2); return [p[0] + mx / l * pah, p[1] + my / l * pah]; }), F = THREE.ShapeUtils.triangulateShape(ic.map(p => new THREE.Vector2(p[0], p[1])), []), v = (p, x) => [x, p[0], p[1]];
    for (const [a, b, c] of F) { this.tri(v(ic[a], x1), v(ic[b], x1), v(ic[c], x1), col, E); this.tri(v(ic[c], x0), v(ic[b], x0), v(ic[a], x0), col, E); }
    for (let i = 0; i < N; i++) { const j = (i + 1) % N; this.quad(v(P[i], x0 + pah), v(P[j], x0 + pah), v(P[j], x1 - pah), v(P[i], x1 - pah), col, E); this.quad(v(P[i], x1 - pah), v(P[j], x1 - pah), v(ic[j], x1), v(ic[i], x1), col, E); this.quad(v(ic[i], x0), v(ic[j], x0), v(P[j], x0 + pah), v(P[i], x0 + pah), col, E); }
    return this;
  }
  kut(y0, y1, z0, z1, w, col = CE, k = 0, x = 0) { return this.levha([[y0, z0], [y1, z0], [y1, z1], [y0, z1]], x - w / 2, x + w / 2, col, k, Math.min(.0012, w * .2, Math.abs(y1 - y0) * .2)); }
  tel(P, r, col = CE, k = 0) { for (let i = 0; i < P.length - 1; i++) this.beam(P[i], P[i + 1], r * 1.8, col, [k, 0, 0, 0]); return this; }
  // tetik ve korkuluğu: y tetik yeri, z gövde altı
  tetik(y, z, b = .062) { const P = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI; P.push([0, y - .012 + Math.cos(a) * b * .5, z - Math.sin(a) ** .7 * .031]); } this.tel(P, .0028, CE); this.levha([[y + .003, z + .004], [y - .005, z + .004], [y - .009, z - .012], [y - .013, z - .023], [y - .009, z - .024], [y - .003, z - .012]], -.0032, .0032, PA, 3, .0008); return this; }
  vida(y, z, x, r = .004) { const s = Math.sign(x); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, b = (i + 1) / 8 * 6.283, p = q => [x + s * .0008, y + Math.cos(q) * r, z + Math.sin(q) * r]; s > 0 ? this.tri(p(a), p(b), [x + .001, y, z], PA, [3, 0, 0, 0]) : this.tri(p(b), p(a), [x - .001, y, z], PA, [3, 0, 0, 0]); } return this; }
}
const kabzaP = [[-.031, .042], [.021, .042], [.032, .03], [.036, .006], [.047, -.03], [.05, -.058], [.002, -.064], [-.008, -.03], [-.02, .004], [-.024, .026]];
const M = {
  tabanca(b, g, s, m) {
    if (g) {
      b.boru(-.19, -.212, .0645, .0076, PA, 3); b.boru(-.2, -.2075, .0645, .0107, CE); b.boru(-.21, -.2125, .0645, .005, SY, 5, 10);
      b.levha([[-.172, .0345], [-.168, .05], [.03, .05], [.044, .046], [.034, .036], [.02, .033], [-.03, .033], [-.06, .0325]], -.0105, .0105, CE); b.levha(kabzaP, -.0098, .0098, CE); for (const q of [-1, 1]) { const P = [[-.02, .032], [.02, .034], [.031, .004], [.043, -.052], [.006, -.056], [-.006, -.03], [-.018, .006]]; b.levha(P, q > 0 ? .009 : -.0155, q > 0 ? .0155 : -.009, CVK, 2, .0025); b.vida(.004, .02, q * .0152); b.vida(.026, -.044, q * .0152); }
      b.tetik(-.036, .034); b.levha([[.028, .05], [.04, .056], [.046, .07], [.04, .073], [.032, .064], [.024, .056]], -.004, .004, CE); b.levha([[-.045, .044], [-.012, .044], [-.01, .049], [-.045, .05]], .0105, .0128, CE); b.levha([[.012, .04], [.03, .044], [.03, .049], [.012, .048]], .0105, .0135, CE);
    }
    if (m) {
      b.loft([[-.203, 0, .0645, .0112, .013, .5], [-.2, 0, .0645, .0118, .0142, .42], [-.1, 0, .0645, .0121, .0146, .42], [.026, 0, .0645, .0121, .0146, .42], [.03, 0, .0645, .0112, .0135, .5]], CE, 0, 20); for (let i = 0; i < 9; i++) { b.kut(.022 - i * .0045, .0199 - i * .0045, .054, .0745, .0252, CK, 5); }
      b.levha([[-.1, .066], [-.062, .066], [-.062, .0775], [-.1, .0775]], -.0127, -.004, SY, 5, .0006); b.kut(-.094, -.066, .0675, .0725, .0245, PA, 3, -.0007); b.levha([[-.196, .078], [-.186, .078], [-.186, .083], [-.193, .083]], -.0015, .0015, CK, 5, .0004); for (const q of [-1, 1]) b.kut(.014, .023, .078, .0835, .005, CK, 5, q * .0048);
    }
    if (s) { b.levha([[-.018, .034], [.013, .036], [.038, -.056], [.008, -.06]], -.0072, .0072, CE); b.levha([[.0, -.0605], [.052, -.0555], [.054, -.063], [.001, -.0685]], -.012, .012, CK, 5); b.boru(-.012, .008, .037, .0045, PR, 3, 8); }
  },
  pompali(b, g, s, m) {
    if (s) { b.boru(-.028, .02, 0, .0102, lin(0xa52a1c), 6, 12); b.boru(.02, .031, 0, .0108, PR, 3, 12); b.boru(-.0275, -.029, 0, .0085, lin(0x7a1c12), 6, 12); }
    if (m) { const R = []; for (let i = 0; i <= 15; i++) { const y = -.275 - i * .0125, o = i % 2 && i > 1 && i < 14; R.push([y, 0, .037, (i === 0 || i === 15 ? .0165 : o ? .0195 : .0222), (i === 0 || i === 15 ? .0165 : o ? .0185 : .021), .75]); } b.loft(R, CV, 1, 16); b.kut(-.16, -.28, .03, .036, .004, CE, 0, .014); b.kut(-.16, -.28, .03, .036, .004, CE, 0, -.014); }
    if (g) {
      b.loft([[-.1, 0, .066, .0135, .0135], [-.15, 0, .066, .0125, .0125], [-.7, 0, .066, .0112, .0112], [-.72, 0, .066, .0112, .0112]], CE, 0, 16); b.boru(-.7195, -.721, .066, .0088, SY, 5, 12); b.boru(-.12, -.645, .037, .0115, CE); b.boru(-.645, -.665, .037, .0132, CE); b.levha([[-.6, .03], [-.615, .03], [-.615, .075], [-.6, .075]], -.006, .006, CE); b.boru(-.705, -.712, .0795, .0024, PR, 3, 8);
      b.loft([[.066, 0, .055, .012, .018, .5], [.058, 0, .055, .0165, .0255, .42], [-.03, 0, .054, .0175, .0285, .42], [-.12, 0, .054, .0175, .0285, .42], [-.135, 0, .056, .015, .024, .5]], CE, 0, 20); b.levha([[-.095, .05], [-.03, .05], [-.03, .068], [-.095, .068]], -.0181, -.01, SY, 5, .0008); b.kut(-.09, -.035, .053, .064, .035, PA, 3, -.0004); b.levha([[-.11, .0235], [-.035, .0235], [-.04, .028], [-.105, .028]], -.009, .009, SY, 5, .001); b.vida(.03, .04, .0176, .005); b.vida(.03, .04, -.0176, .005);
      b.tetik(-.012, .029, .07); b.loft([[.06, 0, .047, .0135, .02, .7], [.075, 0, .04, .0148, .021, .8], [.1, 0, .024, .0155, .0225, .85], [.13, 0, .012, .0165, .026, .8], [.18, 0, .004, .0185, .034, .75], [.25, 0, -.006, .0205, .046, .72], [.31, 0, -.013, .0215, .056, .7]], CV, 1, 18); b.loft([[.31, 0, -.013, .0218, .0565, .7], [.33, 0, -.0145, .0212, .0565, .7], [.334, 0, -.0145, .018, .052, .75]], lin(0x2a1210), 5, 18);
    }
  },
  taramali(b, g, s, m) {
    if (s) { const P = (y, a) => [[y, a], [y - .034, a]]; b.levha([[-.128, .042], [-.166, .042], [-.17, -.03], [-.178, -.09], [-.192, -.15], [-.158, -.158], [-.143, -.095], [-.134, -.03]], -.0108, .0108, CE); for (let i = 0; i < 5; i++) for (const q of [-1, 1]) b.levha([[-.142 - i * .004, .01 - i * .028], [-.164 - i * .005, .012 - i * .028], [-.165 - i * .005, .007 - i * .028], [-.143 - i * .004, .005 - i * .028]], q > 0 ? .0102 : -.0116, q > 0 ? .0116 : -.0102, CK, 5, .0004); b.levha([[-.153, -.156], [-.196, -.147], [-.198, -.154], [-.155, -.163]], -.0135, .0135, CK, 5); b.boru(-.134, -.162, .044, .0045, PR, 3, 8); }
    if (m) { b.boru(-.062, -.07, .066, .0075, CE); b.levha([[-.058, .063], [-.074, .063], [-.074, .07], [-.058, .07]], .016, .046, CE); b.loft([[-.058, .05, .0665, .006, .006], [-.066, .05, .0665, .0085, .0085], [-.074, .05, .0665, .006, .006]], PA, 3, 12); }
    if (g) {
      b.loft([[.056, 0, .058, .015, .015], [.05, 0, .058, .0205, .0205], [-.235, 0, .058, .0205, .0205], [-.24, 0, .058, .018, .018]], CE, 0, 18); b.loft([[-.24, 0, .058, .0168, .0168], [-.395, 0, .058, .0168, .0168], [-.4, 0, .058, .013, .013]], CE, 0, 16); b.boru(-.4, -.44, .058, .0085, CE); b.boru(-.4395, -.441, .058, .0055, SY, 5, 10); b.levha([[-.02, .0705], [-.13, .0705], [-.13, .0775], [-.02, .0775]], .014, .0212, SY, 5, .0006);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const a = j / 6 * 6.283 + (i % 2) * .52, x = Math.cos(a) * .0168, z = .058 + Math.sin(a) * .0168, y = -.262 - i * .0235, N = [Math.cos(a), Math.sin(a)], T = [-Math.sin(a), Math.cos(a)], P = q => [x + N[0] * .0005 + T[0] * Math.cos(q) * .0048, y + Math.sin(q) * .0075, z + N[1] * .0005 + T[1] * Math.cos(q) * .0048]; for (let q = 0; q < 8; q++) this_tri(b, P(q / 8 * 6.283), P((q + 1) / 8 * 6.283), [x + N[0] * .0006, y, z + N[1] * .0006], N); }
      b.levha([[-.118, .048], [-.176, .048], [-.174, .012], [-.122, .012]], -.0145, .0145, CE); b.levha([[.045, .046], [-.13, .046], [-.13, .033], [-.06, .031], [.02, .031], [.045, .036]], -.013, .013, CE); b.levha([[-.018, .034], [.03, .034], [.036, .01], [.052, -.056], [.012, -.064], [.0, -.03], [-.012, .008]], -.0085, .0085, CE); for (const q of [-1, 1]) { b.levha([[-.013, .026], [.027, .026], [.046, -.052], [.014, -.058], [.001, -.028]], q > 0 ? .008 : -.0162, q > 0 ? .0162 : -.008, CVK, 2, .003); b.vida(.02, -.014, q * .016); } b.tetik(-.028, .033);
      b.levha([[.034, .076], [.02, .076], [.022, .089], [.03, .089]], -.007, .007, CK, 5); for (const q of [-1, 1]) b.levha([[-.396, .07], [-.41, .07], [-.407, .088], [-.4, .088]], q > 0 ? .0055 : -.008, q > 0 ? .008 : -.0055, CK, 5, .0004); b.kut(-.4, -.406, .068, .082, .0024, CK, 5);
      for (const q of [-1, 1]) b.tel([[q * .016, .04, .05], [q * .019, .07, .047], [q * .019, .255, .028]], .0036, CE); b.tel([[.019, .255, .028], [.019, .262, .05], [-.019, .262, .05], [-.019, .255, .028]], .0036, CE); b.loft([[.25, 0, .004, .014, .05, .5], [.266, 0, .003, .0165, .054, .5]], CE, 0, 16);
    }
  },
  tufek(b, g, s, m) {
    if (s) { b.levha([[-.086, .034], [-.146, .034], [-.151, -.034], [-.094, -.044]], -.0115, .0115, CE); b.levha([[-.091, -.043], [-.153, -.0325], [-.154, -.04], [-.092, -.051]], -.0135, .0135, CK, 5); b.boru(-.09, -.14, .036, .0045, PR, 3, 8); }
    if (m) { b.boru(.045, -.05, .069, .0115, PA, 3); b.loft([[.05, 0, .069, .0125, .0125], [.075, 0, .069, .0115, .0115], [.08, 0, .069, .007, .007]], CE, 0, 14); b.tel([[.008, .03, .069], [.034, .034, .06], [.047, .044, .046]], .0042, PA, 3); b.loft([[.034, .051, .042, .004, .004], [.04, .051, .042, .0092, .0092], [.048, .051, .042, .0098, .0098], [.056, .051, .042, .005, .005]], CE, 0, 12); }
    if (g) {
      b.loft([[-.42, 0, .049, .012, .012, .8], [-.41, 0, .049, .0165, .0175, .75], [-.3, 0, .047, .0195, .021, .7], [-.15, 0, .044, .0215, .0225, .6], [.0, 0, .043, .0205, .0215, .6], [.045, 0, .04, .0165, .021, .75], [.075, 0, .028, .0155, .023, .85], [.105, 0, .014, .0165, .026, .85], [.15, 0, .006, .0185, .032, .78], [.24, 0, -.004, .021, .046, .72], [.31, 0, -.012, .022, .056, .7]], CV, 1, 20); b.loft([[.012, 0, .03, .009, .006], [.03, 0, .016, .0135, .022, .8], [.05, 0, .002, .0155, .032, .8], [.07, 0, -.012, .0155, .034, .8], [.088, 0, -.024, .0145, .028, .8], [.1, 0, -.034, .01, .014]], CV, 1, 18); b.loft([[.31, 0, -.012, .0222, .0565, .7], [.326, 0, -.0135, .0218, .0565, .7], [.33, 0, -.0135, .019, .053, .75]], lin(0x1c1210), 5, 20);
      b.loft([[-.2, 0, .067, .015, .015], [-.26, 0, .066, .0135, .0135], [-.33, 0, .0645, .011, .011], [-.79, 0, .064, .0086, .0086]], CE, 0, 16); b.loft([[-.785, 0, .064, .0108, .0108], [-.82, 0, .064, .0108, .0108]], CE, 0, 14); b.boru(-.8195, -.821, .064, .006, SY, 5, 10); b.loft([[.05, 0, .066, .0145, .0155, .6], [-.2, 0, .066, .0155, .0165, .6]], CE, 0, 16); b.levha([[-.05, .066], [-.13, .066], [-.13, .08], [-.05, .08]], -.0162, -.006, SY, 5, .0008); b.levha([[-.79, .073], [-.806, .073], [-.8, .09], [-.796, .09]], -.0014, .0014, CK, 5, .0004); b.tetik(-.012, .026, .072);
      const D = .117; b.boru(.04, -.17, D, .0128, CK, 5, 16); b.loft([[-.17, 0, D, .0128, .0128], [-.2, 0, D, .021, .021], [-.255, 0, D, .0215, .0215], [-.257, 0, D, .0185, .0185]], CK, 5, 18); b.loft([[.04, 0, D, .0128, .0128], [.06, 0, D, .0185, .0185], [.1, 0, D, .0185, .0185], [.102, 0, D, .0155, .0155]], CK, 5, 18); b.boru(-.253, -.2545, D, .018, lin(0x20304a), 4, 16); b.boru(.099, .1005, D, .0152, lin(0x1a2438), 4, 16); b.loft([[-.055, 0, D + .018, .009, .009, .5], [-.075, 0, D + .018, .009, .009, .5]], CK, 5, 12); b.loft([[-.057, .018, D, .009, .009, .5], [-.073, .018, D, .009, .009, .5]], CK, 5, 12);
      for (const y of [.012, -.135]) { b.levha([[y, .08], [y - .02, .08], [y - .02, D + .004], [y, D + .004]], -.0075, .0075, CE); b.loft([[y, 0, D, .0155, .0155], [y - .02, 0, D, .0155, .0155]], CE, 0, 16); b.vida(y - .01, D, .0152, .0035); }
      b.tel([[0, -.36, .028], [0, -.37, .018], [0, -.38, .028]], .0022, CE); b.tel([[0, .22, -.046], [0, .23, -.057], [0, .24, -.049]], .0022, CE);
    }
  },
  dinamit(b) { for (const [x, z] of [[-.016, 0], [.016, 0], [0, .027]]) { b.boru(-.12, .08, .01 + z, .0148, lin(0xa52a1c), 6, 14, x); b.boru(.0795, .083, .01 + z, .0125, lin(0xc8b89a), 6, 12, x); b.boru(-.1195, -.123, .01 + z, .0125, lin(0xc8b89a), 6, 12, x); } for (const y of [-.075, .03]) b.loft([[y, 0, .019, .0345, .0325, .85], [y + .02, 0, .019, .0345, .0325, .85]], SY, 5, 18); b.tel([[0, .083, .028], [.004, .11, .032], [-.006, .135, .042], [.004, .155, .05]], .0022, lin(0xd8c89a), 6); },
};
function this_tri(b, p, q, o, N) { b.tri(p, q, o, SY, [5, 0, 0, 0]); const L = b.n.length; if (b.n[L - 9] * N[0] + b.n[L - 7] * N[1] < 0) { b.p.splice(-9, 9, ...q, ...p, ...o); for (let i = 1; i <= 9; i++) b.n[L - i] *= -1; } }
const gunG = {};
// prt: '' tümü, 'g' yalnız gövde, 's' şarjör ya da fişek, 'm' sürgü/pompa/kurma kolu
export function gunGeo(k, prt = '') { const K = k + prt; if (gunG[K]) return gunG[K]; const b = new Sil(), all = !prt; M[k]?.(b, all || prt === 'g', prt === 's' || all && k !== 'pompali', all || prt === 'm'); return gunG[K] = b.build(38); }
export const NAMLU = { tabanca: -.24, pompali: -.74, taramali: -.46, tufek: -.84 };
