// Mermi neye değdi: cam çatlar ve iner, ahşap kıymık, taş toz ve parça, saç kıvılcım verir
import { THREE, G, V, R, clamp, Solid } from './util.js';
import { scene, noReflect } from './render.js';
import { cityMat } from './city.js';

let L = [], lT = -99; const p0 = V(), n0 = V(), M = new THREE.Matrix4(), A = V(), B = V(), C = V(), t0 = V();
const liste = () => { if (G.t - lT < 12 && lT <= G.t && L.length) return L; lT = G.t; L = []; scene.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.material === cityMat && o.geometry.attributes.ext) L.push(o); }); return L; };
// Noktanın üstünde durduğu üçgen: kaplama türü, hücre içi yeri ve rengi
export function yuzey(p, n) {
  for (const m of liste()) {
    if (!m.visible || !m.parent) continue; const g = m.geometry, s = g.boundingSphere; m.updateWorldMatrix(true, false); M.copy(m.matrixWorld).invert(); p0.copy(p).applyMatrix4(M); if (!s || p0.distanceTo(s.center) > s.radius + .3) continue;
    n0.copy(n).transformDirection(M); const a = g.attributes.position.array, q = g.attributes.normal.array, N = a.length / 3; let en = null, ed = -.04;
    for (let i = 0; i < N; i += 3) { const j = i * 3, k = q[j] * n0.x + q[j + 1] * n0.y + q[j + 2] * n0.z; if (k < .75) continue; const d = (a[j] - p0.x) * q[j] + (a[j + 1] - p0.y) * q[j + 1] + (a[j + 2] - p0.z) * q[j + 2]; if (d < ed || d > .3) continue; // öndeki yüzey kazanır
      A.fromArray(a, j); B.fromArray(a, j + 3); C.fromArray(a, j + 6); THREE.Triangle.getBarycoord(p0, A, B, C, t0); if (t0.x < -.01 || t0.y < -.01 || t0.z < -.01) continue; ed = d; en = [i, t0.x, t0.y, t0.z]; }
    if (!en) continue; const [i, u, v, w] = en, U = g.attributes.uv, E = g.attributes.ext, K = g.attributes.color, x = U.getX(i) * u + U.getX(i + 1) * v + U.getX(i + 2) * w, y = U.getY(i) * u + U.getY(i + 1) * v + U.getY(i + 2) * w; const ko = (dx) => { for (const [a, b, P, Q] of [[i, i + 1, A, B], [i + 1, i + 2, B, C], [i, i + 2, A, C]]) { const du = Math.abs(U.getX(a) - U.getX(b)), dv = Math.abs(U.getY(a) - U.getY(b)); if (dx ? du > .5 && dv < .01 : dv > .3 && du < .01) return P.distanceTo(Q) / (dx ? du : dv); } return 3; }; A.fromBufferAttribute(g.attributes.position, i); B.fromBufferAttribute(g.attributes.position, i + 1); C.fromBufferAttribute(g.attributes.position, i + 2);
    return { cw: ko(1), ch: ko(0), on: ed, ty: Math.floor(E.getX(i) + .5), sd: E.getY(i), w: E.getW(i), fx: x - Math.floor(x), fy: y - Math.floor(y), id: Math.floor(x) + '_' + Math.floor(y) + '_' + i, c: [K.getX(i), K.getY(i), K.getZ(i)] };
  } return null;
}
export function malzeme(p, n, b) { // cam | ahsap | metal | tas
  const y = Math.abs(n.y) < .5 && !G.dalis ? yuzey(p, n) : null; if (!y) return { k: b && b.top - b.y0 < 1.6 && Math.max(b.x1 - b.x0, b.z1 - b.z0) < 3.2 ? 'ahsap' : 'tas' }; const { ty, fx, fy, c } = y, mt = ty === 1 || ty === 2 || ty === 12 ? Math.floor(y.sd / 64) : 0;
  if (ty === 2 && fx > .06 && fx < .94 && fy > .12 && fy < .68 || ty === 1 && Math.abs(fx - .5) < .25 && fy > .26 && fy < .78 || ty === 7 && fx > .1 && fx < .9 && fy > .28 && fy < .86) return { k: 'cam', y }; if (ty === 9 || mt === 3) return { k: 'ahsap', y }; if (ty === 3) return { k: 'metal', y };
  if (ty === 0 && c[0] > c[2] * 1.9 && c[0] > c[1] * 1.15 && c[0] < .42) return { k: 'ahsap', y }; if (ty === 0 && y.w > .28) return { k: 'metal', y }; return { k: 'tas', y };
}

// ---------- Cam çatlağı ve kırılan cam ----------
const N = 56; let cm, ck, cl, ci = 0; const kirik = [], o = new THREE.Object3D();
function kur() {
  const g = new THREE.PlaneGeometry(1, 1); ck = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2); g.setAttribute('k', ck); cl = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); g.setAttribute('l', cl);
  cm = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, uniforms: { gece: { value: 0 } }, vertexShader: 'attribute vec2 k;attribute vec4 l;varying vec2 v,q;varying vec4 s;void main(){v=uv*2.-1.;q=k;s=l;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 v,q;varying vec4 s;uniform float gece;
    float h(float n){return fract(sin(n*91.7+q.y*47.3)*4375.5);}
    void main(){float r=length(v),a=atan(v.y,v.x)/6.28319+.5;if(r>1.||v.x<-s.x||v.x>s.y||v.y<-s.z||v.y>s.w)discard;float n=q.x>.5?23.:13.,i=floor(a*n),f=fract(a*n);
      float e=.98-.62*pow(mix(h(i),h(mod(i+1.,n)),f),1.6)-.16*step(.5,h(i+5.))*(1.-abs(f*2.-1.));float w=fwidth(r)*1.2;
      float az=f-.5-(h(i+30.)-.5)*.7-(h(i+floor(r*7.)+60.)-.5)*.16;float isin=(1.-smoothstep(.0,.010+w,abs(az)*r*6.283/n))*step(r,.45+.55*h(i+9.));
      float hr=.16+.10*floor(r*5.)+.05*h(i+floor(r*5.)*7.);float hal=(1.-smoothstep(.004,.012+w,abs(r-hr-.05*abs(f-.5))))*step(.45,h(i+floor(r*5.)*3.+80.))*step(r,.7);
      float cz=max(isin,hal)*(1.-r*.75);float gk=1.-gece*.72;vec3 c=vec3(.72,.80,.82)*gk;float al=cz*.7;al=max(al,1.-smoothstep(.02,.05,r));
      if(q.x>.5){float de=1.-smoothstep(e-w,e,r);float kn=(1.-smoothstep(.004,.010+w,abs(r-e)));c=mix(vec3(.012,.013,.015),vec3(.42,.52,.54)*gk,kn);al=max(de*.86,kn*.6);al=max(al,cz*step(e,r)*.6);}
      if(al<.02)discard;gl_FragColor=vec4(c,al);}` }), N); cm.frustumCulled = false; for (let i = 0; i < N; i++) cm.setMatrixAt(i, M.makeTranslation(0, -60, 0)); scene.add(cm); noReflect(cm);
}
function camKoy(p, n, kind, s, y) { if (!cm) kur(); o.position.copy(p).addScaledVector(n, .014 + kind * .004); o.lookAt(p.x + n.x, p.y + n.y, p.z + n.z); o.scale.setScalar(s); o.updateMatrix(); cm.setMatrixAt(ci, o.matrix); ck.setXY(ci, kind, R() * 50); { const [x0, x1, y0, y1] = y.ty === 2 ? [.06, .94, .13, .67] : y.ty === 7 ? [.1, .9, .28, .86] : [.24, .76, .26, .79], h = 2 / s; cl.setXYZW(ci, (y.fx - x0) * y.cw * h, (x1 - y.fx) * y.cw * h, (y.fy - y0) * y.ch * h, (y1 - y.fy) * y.ch * h); cl.needsUpdate = true; } cm.instanceMatrix.needsUpdate = ck.needsUpdate = true; cm.material.uniforms.gece.value = G.night; ci = (ci + 1) % N; }
function camVur(p, n, y, guc) {
  let k = kirik.find(k => k.id === y.id && Math.hypot(k.x - p.x, k.y - p.y, k.z - p.z) < 1.5); if (k?.in) { G.fx.cam(p.x, p.y, p.z, 4); return; } if (!k) { k = { id: y.id, x: p.x, y: p.y, z: p.z, n: 0 }; kirik.push(k); if (kirik.length > 60) kirik.shift(); } k.n += guc;
  if (k.n >= (y.ty === 2 ? 3 : 2)) { k.in = 1; camKoy(p, n, 1, y.ty === 2 ? 2.8 : 1.3, y); for (let i = 0; i < 3; i++) G.fx.cam(p.x + n.x * .1, p.y - i * .3 + .2, p.z + n.z * .1, 14, n.x * 1.2, n.z * 1.2); G.sfx.at('cam', p.x, p.z); setTimeout(() => G.sfx.at('cam', p.x, p.z), 160); } else { camKoy(p, n, 0, y.ty === 2 ? 1.3 : .8, y); G.fx.cam(p.x, p.y, p.z, 5, n.x, n.z); G.sfx.at('tas', p.x, p.z); }
}
export function isabet(p, n, b, guc = 1) { const m = malzeme(p, n, b); if (m.y?.on > .001) p = p.clone().addScaledVector(n, m.y.on); if (m.k === 'cam') camVur(p, n, m.y, guc); else G.fx.parca(p, n, m.k, m.y?.c); return m.k; }
export const kirikTemiz = () => { kirik.length = 0; if (cm) { for (let i = 0; i < N; i++) cm.setMatrixAt(i, M.makeTranslation(0, -60, 0)); cm.instanceMatrix.needsUpdate = true; } };
G.isabet = isabet;
