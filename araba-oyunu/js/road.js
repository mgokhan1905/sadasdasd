// Yol yüzeyi, banketler, kenar taşları, bariyerler, köprü, galeri, start bölgesi.
'use strict';
const COL = (r, g, b) => [r, g, b];
// basit birleşik geometri kurucu
G.GB = class {
  constructor(extra) { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.x = extra ? [] : null; }
  v(x, y, z, nx, ny, nz, u = 0, v = 0, c = [1, 1, 1], e) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(c[0], c[1], c[2]); if (this.x) this.x.push(...(e || [0, 0, 0, 0])); return this.p.length / 3 - 1; }
  quad(a, b, c, d, col, uv = [0, 0, 1, 0, 1, 1, 0, 1], e) { const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, vx = d.x - a.x, vy = d.y - a.y, vz = d.z - a.z; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; const k = this.p.length / 3;[a, b, c, d].forEach((q, i) => this.v(q.x, q.y, q.z, x, y, z, uv[i * 2], uv[i * 2 + 1], col, e)); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  box(cx, cy, cz, sx, sy, sz, ry = 0, col, uvs = 1, m) { const c = Math.cos(ry), s = Math.sin(ry), P = (x, y, z) => { let X = x * sx / 2, Y = y * sy / 2, Z = z * sz / 2; const v = V3(cx + X * c + Z * s, cy + Y, cz - X * s + Z * c); return m ? v.applyMatrix4(m) : v; }, U = (a, b) => [0, 0, a * uvs, 0, a * uvs, b * uvs, 0, b * uvs];
    this.quad(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1), col, U(sx, sy)); this.quad(P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1), col, U(sx, sy)); this.quad(P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), col, U(sz, sy)); this.quad(P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1), col, U(sz, sy)); this.quad(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), col, U(sx, sz)); this.quad(P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1), col, U(sx, sz)); }
  tube(a, b, r0, r1, seg = 8, col, cap) { const d = b.clone().sub(a), L = d.length(); d.divideScalar(L); const x = Math.abs(d.y) > .9 ? V3(1, 0, 0) : V3(0, 1, 0), u = x.cross(d).normalize(), w = d.clone().cross(u), k = this.p.length / 3; for (let i = 0; i <= seg; i++) { const t = i / seg * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), n = V3(u.x * c + w.x * s, u.y * c + w.y * s, u.z * c + w.z * s); this.v(a.x + n.x * r0, a.y + n.y * r0, a.z + n.z * r0, n.x, n.y, n.z, i / seg, 0, col); this.v(b.x + n.x * r1, b.y + n.y * r1, b.z + n.z * r1, n.x, n.y, n.z, i / seg, L, col); if (i < seg) { const q = k + i * 2; this.i.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } } if (cap) { const q = this.v(b.x, b.y, b.z, d.x, d.y, d.z, 0, 0, col); for (let i = 0; i <= seg; i++) { const j = k + i * 2 + 1; this.v(this.p[j * 3], this.p[j * 3 + 1], this.p[j * 3 + 2], d.x, d.y, d.z, 0, 0, col); if (i) this.i.push(q, q + i, q + i + 1); } } }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); if (this.x) g.setAttribute('aG', new THREE.Float32BufferAttribute(this.x, 4)); g.setIndex(this.i); return g; }
  mesh(mat, o = {}) { const m = new THREE.Mesh(this.geo(), mat); m.castShadow = o.cast ?? true; m.receiveShadow = true; m.matrixAutoUpdate = false; if (o.parent) o.parent.add(m); return m; }
};
G.SSR = /* glsl */`
uniform sampler2D gPrevCol,gPrevDepth; uniform mat4 gPrevVP; uniform vec2 gPrevNF;
vec4 ssr(vec3 wp, vec3 R, float jit, float rough){
  float t=.25+jit*.35, pt=0.; const int N=SSR_N; 
  for(int i=0;i<N;i++){ vec3 p=wp+R*t; vec4 c=gPrevVP*vec4(p,1.); if(c.w<=0.) break; vec2 u=c.xy/c.w*.5+.5; if(u.x<0.||u.x>1.||u.y<0.||u.y>1.) break;
    float d=textureLod(gPrevDepth,u,0.).r; float z=gPrevNF.x*gPrevNF.y/(gPrevNF.y-d*(gPrevNF.y-gPrevNF.x)); float df=c.w-z;
    if(df>0. && df<(t-pt)*1.6+.25){ float a=pt,b=t; for(int k=0;k<4;k++){ float m=(a+b)*.5; c=gPrevVP*vec4(wp+R*m,1.); u=c.xy/c.w*.5+.5; d=textureLod(gPrevDepth,u,0.).r; z=gPrevNF.x*gPrevNF.y/(gPrevNF.y-d*(gPrevNF.y-gPrevNF.x)); if(c.w>z) b=m; else a=m; }
      vec2 e=smoothstep(0.,.08,u)*smoothstep(1.,.92,u); vec2 bl=vec2(.0015,.004)*rough*min(t,20.); vec3 s=textureLod(gPrevCol,u,0.).rgb+textureLod(gPrevCol,u+vec2(bl.x,bl.y),0.).rgb+textureLod(gPrevCol,u+vec2(-bl.x,bl.y*2.),0.).rgb; return vec4(min(s/3.,vec3(30.)),e.x*e.y); }
    pt=t; t*=1.32+.06*jit; t+=.12; if(t>140.) break; }
  return vec4(0); }`;
G.Road = class {
  constructor(tr, te, gm, scene) { Object.assign(this, { tr, te, gm, scene }); this.lamps = []; }
  P(i, l, y = 0) { const t = this.tr, k = t.W(i); const v = t.pos(k, 0, l); v.y += y; return v; }
  async build(step) {
    const { tr, te, gm, scene } = this, n = tr.n, CH = 96; const g = this.group = new THREE.Group(); scene.add(g);
    this.mats(); await step(.7);
    for (let c = 0; c < n; c += CH) {
      const a = c, b = Math.min(n, c + CH);
      this.ribbon(a, b, [-6.95, -6.6, -4.4, -2.2, 0, 2.2, 4.4, 6.6, 6.95], this.m.road, g);
      for (const sd of [-1, 1]) { this.verge(a, b, sd, g); this.kerb(a, b, sd, g); this.rail(a, b, sd, g); }
    }
    await step(.74); this.bridge(g); this.gallery(g); await step(.76); this.startArea(g); this.signs(g); this.lampPosts(g); await step(.78);
  }
  mats() {
    const S = THREE.MeshStandardMaterial, M = this.m = {}, gm = this.gm;
    M.road = G.patch(new S({ roughness: .9, metalness: 0 }), 'road' + G.Q.ssr, s => {
      s.defines = { ...(s.defines || {}) }; s.vertexShader = G.rep(s.vertexShader, [['#include <fog_pars_vertex>', '#include <fog_pars_vertex>\nattribute vec2 uv2_; varying vec2 vL; varying float vLn; attribute float aLn;'], ['#include <fog_vertex>', '#include <fog_vertex>\nvL=uv2_; vLn=aLn;']]);
      s.fragmentShader = G.rep(s.fragmentShader, [['#include <fog_pars_fragment>', `#include <fog_pars_fragment>
        varying vec2 vL; varying float vLn; uniform sampler2D tA; uniform float sLen,sS; float rR; vec3 rN; float rW;
        ${G.Q.ssr ? '#define SSR_N ' + G.Q.ssr + '\n' + G.SSR : ''}
        float bx(float x,float a,float b){ float w=fwidth(x)*.75+1e-4; return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x)); }
        vec3 rip(vec2 p){ vec2 n=vec2(0); for(int k=0;k<2;k++){ vec2 q=p*(3.2+float(k)*1.7)+float(k)*5.3, i=floor(q), f=fract(q)-.5; vec4 h=textureLod(gNoise,(i+.5)/512.,0.); float t=fract(gTime*1.3+h.a*7.); vec2 c=f-(vec2(textureLod(gNoise,(i+.5+vec2(71,13))/512.,0.).a,textureLod(gNoise,(i+.5+vec2(19,97))/512.,0.).a)-.5)*.5; float d=length(c), r=t*.42; n+=c/max(d,.02)*sin((d-r)*46.)*exp(-abs(d-r)*22.)*(1.-t); } return vec3(n,0); }`],
      ['#include <map_fragment>', `
        vec2 q=vWP.xz; float dist=length(vWP-cameraPosition); float l=vL.x, st=vL.y, al=abs(l);
        vec4 a1=texture(tA,q*.62), a2=texture(tA,q*.062+.2); vec4 m=gNz(q*.012), m2=gNz(q*.11); 
        float base=mix(.052,.088,a1.z*.75+a2.z*.25)*(.78+.5*m.g); 
        // yama ve ek yerleri
        vec2 pc=vec2(floor((l+7.)/3.5),floor(st/17.)); float ph=textureLod(gNoise,(pc+.5)/512.,0.).a; base*=mix(1.,.72+.5*ph,step(.72,ph)*.8); 
        float seam=bx(abs(l),-.02,.02)*.5*step(.25,m2.g); base*=1.-seam*.55; base*=1.-a2.w*.38*smoothstep(60.,8.,dist)*smoothstep(.42,.6,m.g);
        // lastik izi tutmuş yarış çizgisi
        float rb=exp(-pow((l-vLn)/1.55,2.)); float tw=exp(-pow((abs(l-vLn)-.78)/.30,2.)); base*=1.-(rb*.26+tw*.24)*(.7+.5*m2.r);
        float dust=smoothstep(4.6,6.8,al+(m2.r-.5)*1.6); vec3 c=mix(vec3(base)*vec3(1.02,1.,.97), vec3(.17,.15,.12)*(.6+.8*a1.z), dust*.42);
        float w=smoothstep(.32,.52,m2.g+.17+(a1.z-.5)*.2); float ln=bx(al,6.12,6.30);
        // start: dama + grid
        float ds=st-sS; ds-=sLen*floor(ds/sLen+.5); float ck=bx(ds,0.,1.8)*step(al,6.12)*step(.5,abs(mod(floor(ds/.6)+floor((l+30.)/.6),2.)-0.)); vec3 pc2=vec3(.74);
        float gs=-ds-6.; if(gs>-4.&&gs<76.){ float row=floor(gs/9.), f=gs-row*9.; float side=mod(row,2.)<.5?-1.:1.; float bl=l-side*2.7; ln=max(ln,step(row,7.5)*step(-.1,row)*max(bx(f,0.,.16)*bx(bl,-1.35,1.35),bx(f,0.,1.6)*(bx(bl,-1.35,-1.21)+bx(bl,1.21,1.35)))); }
        c=mix(c,pc2*(.8+.3*a1.z),ln*w*.88); if(abs(ds)<3.) c=mix(c,vec3(.75),ck*.9*w); else ck=0.;
        // ıslaklık
        float pud=smoothstep(.50,.62,m.r*.62+gNz(q*.035).g*.46+(al-3.)*.012)*gWet; float film=gWet*(1.-dust*.4); 
        c*=mix(1.,.46,film); rR=mix(mix(.84,.72,tw),.22,film*.9); rR=mix(rR,.035,pud); rW=max(pud,film*.6);
        vec3 tn=vec3(a1.xy*2.-1.,0.); tn*=(1.-smoothstep(8.,70.,dist))*.75*(1.-pud)*(1.-film*.45); tn.xy+=(m2.rg-.5)*.03; if(gRain>.01&&dist<45.) tn+=rip(q)*.16*gRain*(pud*.8+film*.25)*(1.-dist/45.);
        rN=vec3(tn.x,0.,tn.y); diffuseColor=vec4(c,1.);`],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor=rR;'],
      ['#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nvec3 geoN_=normal; normal=normalize(normal+(viewMatrix*vec4(rN,0.)).xyz);'],
      ['#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n' + (G.Q.ssr ? `if(gWet>.02){ vec3 rv=reflect(-geometryViewDir,normalize(mix(geoN_,normal,.55))); vec3 wr=((vec4(rv,0.))*viewMatrix).xyz; wr.y=max(wr.y,.01); float jt=fract(52.98*fract(dot(gl_FragCoord.xy+mod(gFrame,8.)*5.588,vec2(.0671,.00584)))); vec4 sr=ssr(vWP+vec3(0,.02,0),normalize(wr),jt,rR*3.); radiance=mix(radiance,sr.rgb,sr.a*smoothstep(.0,.25,rW)*(1.-rR*.9)); }` : '')]]);
    }, { tA: { value: gm.tex.asph }, sLen: { value: this.tr.len }, sS: { value: this.tr.s[this.tr.start] } });
    M.kerb = G.patch(new S({ roughness: .62 }), 'kerb', s => { s.vertexShader = G.rep(s.vertexShader, [['#include <fog_pars_vertex>', '#include <fog_pars_vertex>\nattribute vec2 uv2_; varying vec2 vL;'], ['#include <fog_vertex>', '#include <fog_vertex>\nvL=uv2_;']]); s.fragmentShader = G.rep(s.fragmentShader, [['#include <fog_pars_fragment>', '#include <fog_pars_fragment>\nvarying vec2 vL;'], ['#include <map_fragment>', 'float kq=fract(vL.y/3.2); float kw=fwidth(vL.y/3.2)+.004; float kc=smoothstep(.5-kw,.5+kw,kq)*(1.-smoothstep(1.-kw,1.,kq))+(1.-smoothstep(0.,kw,kq))*.0; vec4 kn=gNz(vWP.xz*.21), k2=gNz(vWP.xz*.03); vec3 kcol=mix(vec3(.60,.035,.03),vec3(.78,.77,.74),kc); kcol=mix(kcol,vec3(.10,.095,.09),clamp(smoothstep(.45,.75,kn.g)*.75+smoothstep(.45,.65,k2.r)*.35,0.,.85)); diffuseColor=vec4(kcol*mix(1.,.6,gWet),1.);'], ['#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.7,.18,gWet);']]); });
    M.steel = new S({ color: 0xb9bec2, roughness: .42, metalness: .85, side: THREE.DoubleSide, vertexColors: true });
    const worn = (key, o, sc) => G.patch(new S(o), 'worn' + key, s => { s.fragmentShader = G.rep(s.fragmentShader, [['#include <color_fragment>', `#include <color_fragment>\n{ vec4 a=gNz(vWP.xz*${sc}+vWP.y*vec2(.13,.09)), b=gNz(vec2((vWP.x+vWP.z)*.35,vWP.y*.035)); diffuseColor.rgb*=.72+.5*a.g; diffuseColor.rgb*=1.-.35*smoothstep(.45,.75,b.g); diffuseColor.rgb*=mix(1.,.62,gWet); }`]]); });
    M.conc = worn('c', { color: 0xffffff, roughness: .88, vertexColors: true }, '.07'); M.concD = worn('c', { color: 0xffffff, roughness: .88, vertexColors: true, side: THREE.DoubleSide }, '.07');
    M.paint = new S({ color: 0xffffff, roughness: .45, metalness: .1, vertexColors: true });
    M.glow = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true }); M.rubber = new S({ color: 0xffffff, roughness: .85 });
  }
  strip(a, b, ls, dy, mat, parent, uvs = true, cast = false) { // ls(i) -> yanal konum listesi
    const tr = this.tr, p = [], uv = [], ln = [], ix = []; const m = ls(a).length;
    for (let i = a; i <= b; i++) { const L = ls(i), w = tr.W(i), s = i >= tr.n ? tr.len : tr.s[i]; L.forEach((l, k) => { const v = this.P(i, l, dy); p.push(v.x, v.y, v.z); uv.push(l, s); ln.push(tr.line[w]); }); }
    for (let i = 0; i < b - a; i++) for (let k = 0; k < m - 1; k++) { const q = i * m + k; ix.push(q, q + 1, q + m, q + 1, q + m + 1, q + m); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv2_', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aLn', new THREE.Float32BufferAttribute(ln, 1)); g.setIndex(ix); g.computeVertexNormals(); const ms = new THREE.Mesh(g, mat); ms.receiveShadow = true; ms.castShadow = cast; ms.matrixAutoUpdate = false; parent.add(ms); return ms;
  }
  ribbon(a, b, L, mat, g) { this.strip(a, b, () => L, 0, mat, g); }
  kerb(a, b, sd, g) { const tr = this.tr, K = sd < 0 ? tr.kl : tr.kr; let s = -1; for (let i = a; i <= b; i++) { const on = K[tr.W(i)] > .06 && i < b; if (on && s < 0) s = i; if (!on && s >= 0) { const L = [6.32, 6.5, 6.75, 7.0, 7.35, 7.62, 7.82]; this.strip(s, i, () => sd > 0 ? L : L.map(v => -v).reverse(), .012, this.m.kerb, g); s = -1; } } }
  on(i, r) { return this.tr.inR(this.tr.W(i), r); }
  verge(a, b, sd, g) {
    const { tr, te } = this, B = sd < 0 ? tr.bl : tr.br, p = [], ag = [], ix = []; let row = -1, prev = false;
    for (let i = a; i <= b; i++) { const w = tr.W(i), on = !tr.inR(w, tr.bridge); const bb = B[w], gr = sstep(11, 13, bb), L = [6.6, 7.3, 8.2, lerp(8.2, bb, .35), lerp(8.2, bb, .7), bb, bb + 1.6, bb + 3.7];
      L.forEach((l, k) => { const v = this.P(i, l * sd, -.035); if (k >= 5) { const t = te.at(v.x, v.z); v.y = k === 7 ? t - .35 : k === 6 ? lerp(v.y, Math.max(t, v.y - .3), .5) : v.y; } p.push(v.x, v.y, v.z); ag.push(k >= 2 && k <= 5 ? gr * (k === 2 ? .4 : 1) : 0, k < 2 ? .75 : k === 2 ? .35 : .1, 0, 0); });
      row++; if (i > a && on && prev) for (let k = 0; k < 7; k++) { const q = (row - 1) * 8 + k; if (sd > 0) ix.push(q, q + 1, q + 8, q + 1, q + 9, q + 8); else ix.push(q, q + 8, q + 1, q + 1, q + 8, q + 9); } prev = on; }
    if (!ix.length) return; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('aG', new THREE.Float32BufferAttribute(ag, 4)); geo.setIndex(ix); geo.computeVertexNormals(); const m = new THREE.Mesh(geo, this.gm.verge); m.receiveShadow = true; m.matrixAutoUpdate = false; g.add(m);
  }
  rail(a, b, sd, g) {
    const { tr, m } = this, B = sd < 0 ? tr.bl : tr.br, W = new G.GB(), st = 2; const prof = [[.42, .0], [.47, .075], [.55, .085], [.595, .02], [.645, .02], [.69, .085], [.77, .075], [.82, .0]];
    this.posts = this.posts || [];
    for (let i = a; i < b; i += st) { const j = Math.min(i + st, b), wi = tr.W(i); if (this.on(i, tr.bridge) || this.on(i, tr.gallery) || this.on(i, tr.pit)) continue; const c = [.82, .84, .86];
      for (let k = 0; k < 7; k++) { const A = prof[k], C = prof[k + 1], f = (q, r) => this.P(q, sd * (B[tr.W(q)] - r[1]), r[0]); const p1 = f(i, A), p2 = f(j, A), p3 = f(j, C), p4 = f(i, C); sd > 0 ? W.quad(p1, p2, p3, p4, c) : W.quad(p2, p1, p4, p3, c); }
      const v = this.P(i, sd * (B[wi] + .1)); this.posts.push([v.x, v.y + .38, v.z, Math.atan2(tr.tx[wi], tr.tz[wi]), i % 8 === 0]); }
    if (W.i.length) W.mesh(m.steel, { parent: g });
  }
  bridge(g) {
    const { tr, m } = this, [a, b] = tr.bridge, C = new G.GB(), S = new G.GB(), c = [.62, .60, .57], w = 8.9;
    for (let i = a - 3; i < b + 3; i += 1) { const q = (l, y, k) => this.P(k, l, y), j = i + 1; for (const s of [-1, 1]) { const F = (l1, y1, l2, y2) => s > 0 ? C.quad(q(l1 * s, y1, i), q(l1 * s, y1, j), q(l2 * s, y2, j), q(l2 * s, y2, i), c) : C.quad(q(l1 * s, y1, j), q(l1 * s, y1, i), q(l2 * s, y2, i), q(l2 * s, y2, j), c);
      const E = (l1, y1, l2, y2) => s > 0 ? C.quad(q(l1 * s, y1, i), q(l2 * s, y2, i), q(l2 * s, y2, j), q(l1 * s, y1, j), c) : C.quad(q(l2 * s, y2, i), q(l1 * s, y1, i), q(l1 * s, y1, j), q(l2 * s, y2, j), c);
      F(8.2, .0, 8.3, .82); E(6.7, -.02, 8.3, .0); E(8.3, .82, 8.65, .82); E(8.65, .82, 9.3, -.5); E(9.3, -.5, 6, -1.9); E(6, -1.9, 0, -2.1);
      } if (i % 2 === 0) for (const s of [-1, 1]) { const p = this.P(i, 8.5 * s, .8), r = this.P(i, 8.5 * s, 1.35), e = this.P(i + 2, 8.5 * s, 1.35), p2 = this.P(i, 8.5 * s, 1.08), e2 = this.P(i + 2, 8.5 * s, 1.08); S.tube(p, r, .035, .035, 5, [.9, .9, .92]); S.tube(r, e, .05, .05, 6, [.9, .9, .92]); S.tube(p2, e2, .03, .03, 5, [.9, .9, .92]); } }
    // kuleler ve kablolar
    const L = b - a; this.towers = [];
    for (const f of [.27, .73]) { const i = Math.round(a + L * f), t = this.P(i, 0), ry = Math.atan2(tr.tx[tr.W(i)], tr.tz[tr.W(i)]), top = 46; const wh = [.86, .85, .82];
      for (const s of [-1, 1]) { const b0 = this.P(i, 12.5 * s), b1 = this.P(i, 10.2 * s, 0), m1 = this.P(i, 3.0 * s, top * .7), tt = this.P(i, 1.3 * s, top); b0.y = -16; C.tube(b0, b1, 1.9, 1.5, 12, wh); C.tube(b1, m1, 1.5, 1.05, 12, wh); C.tube(m1, tt, 1.05, .8, 12, wh, true);
        for (let k = 1; k <= 11; k++) for (const d of [-1, 1]) { const e = i + d * k * 4; if (e < a - 6 || e > b + 6) continue; S.tube(this.P(i, 1.6 * s, top * (.66 + .03 * k)), this.P(e, 8.75 * s, .8), .06, .06, 5, [.95, .95, .97]); } }
      const c1 = this.P(i, -10, -2.6), c2 = this.P(i, 10, -2.6); C.tube(c1, c2, 1.1, 1.1, 8, wh); const q = this.P(i, 0, top * .7); C.box(q.x, q.y, q.z, 5.5, 1.2, 1.5, ry, wh); const z = this.P(i, 0, top + .6); this.lamps.push({ x: z.x, y: z.y, z: z.z, beacon: 1 }); }
    for (let i = a + 6; i < b; i += 24) { const p = this.P(i, 0, -2), q = p.clone(); q.y = -16; if (Math.abs(i - (a + L * .27)) > 14 && Math.abs(i - (a + L * .73)) > 14) C.tube(q, p, 1.3, 1.3, 12, c); }
    C.mesh(m.concD, { parent: g }); S.mesh(m.paint, { parent: g });
  }
  gallery(g) {
    const { tr, m } = this, [a, b] = tr.gallery, C = new G.GB(), GL = this.glow = new G.GB(), c = [.66, .62, .56], H = 6.1, W = 8.9;
    const F = (i, j, l1, y1, l2, y2, fl) => { const A = this.P(i, l1, y1), B = this.P(j, l1, y1), D = this.P(j, l2, y2), E = this.P(i, l2, y2); fl ? C.quad(B, A, E, D, c) : C.quad(A, B, D, E, c); };
    for (let i = a; i < b; i++) { const j = i + 1; F(i, j, -8.3, -.4, -8.5, H, true); F(i, j, -8.5, H, W, H, true); F(i, j, W, H, W + .1, H + 1.1, true); F(i, j, W + .1, H + 1.1, -13, H + 1.5, true); F(i, j, 8.25, -.3, 8.35, .8, false); F(i, j, 8.35, .8, 8.75, .8, false); F(i, j, 8.75, .8, 8.9, -1.6, false);
      F(i, j, -13, H + 1.5, -13.4, -2, true);
      if ((i - a) % 3 === 0) { const p = this.P(i, 8.55, H / 2), r = Math.atan2(tr.tx[tr.W(i)], tr.tz[tr.W(i)]); C.box(p.x, p.y, p.z, .62, H + .2, .85, r, c); const q = this.P(i, 0, H - .25); C.box(q.x, q.y, q.z, 17.2, .5, .6, r, c); }
      if ((i - a) % 6 === 2) { const p = this.P(i, -4.6, H - .1), r = Math.atan2(tr.tx[tr.W(i)], tr.tz[tr.W(i)]); GL.box(p.x, p.y, p.z, .34, .1, 2.6, r, [9, 7.4, 5]); this.lamps.push({ x: p.x, y: p.y, z: p.z, r: 11, k: 1.5, on: 1 }); } }
    for (const [i, d] of [[a, -1], [b, 1]]) { const A = (l, y) => this.P(i, l, y); const q = [A(-14.5, -3), A(-8.3, -3), A(-8.3, H + 2.2), A(-14.5, H + 2.2)], r = [A(-14.5, H), A(9.3, H), A(9.3, H + 2.2), A(-14.5, H + 2.2)]; if (d > 0) { q.reverse(); r.reverse(); } C.quad(...q, c); C.quad(...r, c); }
    C.mesh(m.concD, { parent: g });
  }
  startArea(g) {
    const { tr, m } = this, C = new G.GB(), P = new G.GB(), GL = this.glow; const [a, b] = tr.pit;
    // sponsorlu beton duvar + tel örgü
    const boards = this.boards = new G.GB(); const cells = 8;
    for (let i = a; i < b; i += 2) for (const s of [-1, 1]) { const l = (s < 0 ? tr.bl : tr.br)[tr.W(i)] * s, A = this.P(i, l, 0), B = this.P(i + 2, l, 0), o = this.P(i, l + s * .32, 0), o2 = this.P(i + 2, l + s * .32, 0); const up = (v, y) => V3(v.x, v.y + y, v.z); const c = [.78, .77, .74]; const k = ((i - a) / 2 | 0), cell = Math.floor(k / 3) * 5 % cells, f = (k % 3) / 3, u0 = f, u1 = f + 1 / 3, y0 = 1 - (cell + 1) / cells, y1 = 1 - cell / cells;
      if (s > 0) { boards.quad(up(A, .12), up(B, .12), up(B, 1.05), up(A, 1.05), [1, 1, 1], [1 - u0, y0, 1 - u1, y0, 1 - u1, y1, 1 - u0, y1]); C.quad(up(A, 1.05), up(B, 1.05), up(o2, 1.05), up(o, 1.05), c); C.quad(up(A, -.2), up(B, -.2), up(B, .12), up(A, .12), c); C.quad(up(o2, -.5), up(o, -.5), up(o, 1.05), up(o2, 1.05), c); }
      else { boards.quad(up(B, .12), up(A, .12), up(A, 1.05), up(B, 1.05), [1, 1, 1], [u1, y0, u0, y0, u0, y1, u1, y1]); C.quad(up(B, 1.05), up(A, 1.05), up(o, 1.05), up(o2, 1.05), c); C.quad(up(B, -.2), up(A, -.2), up(A, .12), up(B, .12), c); C.quad(up(o, -.5), up(o2, -.5), up(o2, 1.05), up(o, 1.05), c); }
      if (i % 4 === a % 4) P.tube(up(this.P(i, l + s * .16), 1), up(this.P(i, l + s * .16), 3.6), .045, .045, 6, [.35, .36, .38]); }
    const fence = new G.GB(); for (let i = a; i < b; i += 2) for (const s of [-1, 1]) { const l = ((s < 0 ? tr.bl : tr.br)[tr.W(i)] + .16) * s, A = this.P(i, l, 1.05), B = this.P(i + 2, l, 1.05); fence.quad(A, B, V3(B.x, B.y + 2.5, B.z), V3(A.x, A.y + 2.5, A.z), [1, 1, 1], [0, 0, 32, 0, 32, 20, 0, 20]); }
    const ft = G.ctex(G.canvas(64, 64, (x, w) => { x.clearRect(0, 0, w, w); x.strokeStyle = '#99a0a6'; x.lineWidth = 6; x.beginPath(); x.moveTo(0, 0); x.lineTo(64, 64); x.moveTo(64, 0); x.lineTo(0, 64); x.stroke(); })); const fm = fence.mesh(new THREE.MeshStandardMaterial({ map: ft, transparent: true, opacity: .8, roughness: .5, metalness: .6, side: THREE.DoubleSide, depthWrite: false }), { parent: g, cast: false });
    // start takı
    const i0 = tr.start, ry = Math.atan2(tr.tx[i0], tr.tz[i0]); const dk = [.09, .10, .12];
    for (const s of [-1, 1]) for (const d of [-.7, .7]) { const p = this.P(i0, 9.9 * s), q = V3(tr.tx[i0] * d, 0, tr.tz[i0] * d); p.add(q); P.tube(V3(p.x, p.y - .5, p.z), V3(p.x, p.y + 8.6, p.z), .16, .16, 8, dk); if (d < 0) for (let y = 0; y < 8; y += 1.1) { const r = V3(p.x - q.x * 2, p.y + y + 1.1, p.z - q.z * 2); P.tube(V3(p.x, p.y + y, p.z), r, .06, .06, 5, dk); } }
    for (const [d, y] of [[-.7, 6.6], [.7, 6.6], [-.7, 8.6], [.7, 8.6]]) { const p = this.P(i0, -10), q = this.P(i0, 10); for (const v of [p, q]) { v.x += tr.tx[i0] * d; v.z += tr.tz[i0] * d; v.y += y; } P.tube(p, q, .12, .12, 8, dk); }
    const scr = G.ctex(G.canvas(2048, 256, (x, w, h) => { x.fillStyle = '#0b0d12'; x.fillRect(0, 0, w, h); const gr = x.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#ff3b1f'); gr.addColorStop(.5, '#ff7a1a'); gr.addColorStop(1, '#ff3b1f'); x.fillStyle = gr; x.fillRect(0, h - 18, w, 18); x.fillStyle = '#fff'; x.font = '900 italic 150px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('SAHİL HALKASI GP', w / 2, h / 2 - 8); for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) for (const o of [0, w - 240]) { x.fillStyle = (i + j) % 2 ? '#fff' : '#111'; x.fillRect(o + i * 40, j * 40, 40, 40); } }), { rep: false });
    const sb = new G.GB(), q = this.P(i0, 0, 7.6), A = this.P(i0, -9.2, 6.75), B = this.P(i0, 9.2, 6.75), T = V3(tr.tx[i0], 0, tr.tz[i0]); for (const d of [-1, 1]) { const a1 = A.clone().addScaledVector(T, d * .86), b1 = B.clone().addScaledVector(T, d * .86); a1.y = b1.y = q.y - .85; const a2 = a1.clone(), b2 = b1.clone(); a2.y += 1.75; b2.y += 1.75; d < 0 ? sb.quad(a1, b1, b2, a2, [1, 1, 1]) : sb.quad(b1, a1, a2, b2, [1, 1, 1]); } sb.mesh(new THREE.MeshStandardMaterial({ map: scr, emissiveMap: scr, emissive: 0xffffff, emissiveIntensity: .7, roughness: .4 }), { parent: g });
    // start ışıkları
    this.lights = []; for (let k = 0; k < 5; k++) { const p = this.P(i0, (k - 2) * 1.15, 6.05).addScaledVector(T, -.9); P.box(p.x, p.y, p.z, .8, .95, .3, ry, [.03, .03, .035]); const mt = new THREE.MeshBasicMaterial({ color: 0x120000 }), s = new THREE.Mesh(new THREE.CircleGeometry(.3, 20), mt); s.position.copy(p).addScaledVector(T, -.17); s.rotation.y = ry + Math.PI; g.add(s); this.lights.push(mt); }
    // tribünler (kuzey) + seyirci
    this.crowd = []; const r = mulberry(4);
    for (const off of [-34, 8, 50]) { const i = tr.W(i0 + off), rot = Math.atan2(tr.tx[i], tr.tz[i]), T2 = V3(tr.tx[i], 0, tr.tz[i]), N2 = V3(tr.tz[i], 0, -tr.tx[i]), o = this.P(i, -13.5); const at = (x, y, z) => o.clone().addScaledVector(T2, x).addScaledVector(N2, z).add(V3(0, y, 0)); const Wd = 34, R = 11;
      for (let k = 0; k < R; k++) { const c = at(0, 1.2 + k * .48, k * .85 + .4); C.box(c.x, c.y - .9, c.z, .85, 1.8 + .48, Wd * 2, rot, [.5, .5, .52]); for (let x = -Wd + .8; x < Wd - .8; x += .62) if (r() < .84) { const p = at(x + r() * .15, 1.45 + k * .48, k * .85 + .35); this.crowd.push([p.x, p.y, p.z, rot - Math.PI / 2 + (r() - .5) * .5, r()]); } }
      for (let x = -Wd; x <= Wd; x += Wd / 3) { P.tube(at(x, 0, R * .85 + .8), at(x, 11.2, R * .85 + .8), .22, .22, 8, [.82, .83, .85]); P.tube(at(x, 11.2, R * .85 + .8), at(x, 9.6, -1.6), .16, .10, 8, [.82, .83, .85]); }
      const q1 = at(-Wd - 1, 11.5, R * .85 + 2), q2 = at(Wd + 1, 11.5, R * .85 + 2), q3 = at(Wd + 1, 9.7, -2.4), q4 = at(-Wd - 1, 9.7, -2.4), u = v => V3(v.x, v.y + .22, v.z); const rc = off === 8 ? [.62, .06, .05] : [.85, .86, .88]; P.quad(q1, q2, q3, q4, rc); P.quad(u(q4), u(q3), u(q2), u(q1), rc); P.quad(q4, q3, u(q3), u(q4), rc); P.quad(q2, q1, u(q1), u(q2), rc);
      const bk = at(0, 3.4, R * .85 + .9); C.box(bk.x, bk.y, bk.z, .2, 7, Wd * 2, rot, [.4, .42, .45]); }
    // pit binası (deniz tarafı)
    { const i = tr.W(i0 + 6), rot = Math.atan2(tr.tx[i], tr.tz[i]), T2 = V3(tr.tx[i], 0, tr.tz[i]), N2 = V3(-tr.tz[i], 0, tr.tx[i]), o = this.P(i, 13); const at = (x, y, z) => o.clone().addScaledVector(T2, x).addScaledVector(N2, z).add(V3(0, y, 0)); const b1 = at(0, 1.6, 5); C.box(b1.x, b1.y, b1.z, 9, 5.2, 88, rot, [.88, .88, .87]); const b2 = at(0, 5.6, 5.6); P.box(b2.x, b2.y, b2.z, 7.6, 2.8, 84, rot, [.05, .07, .09]); const b3 = at(0, 7.25, 4.4); C.box(b3.x, b3.y, b3.z, 12, .45, 92, rot, [.9, .9, .9]);
      for (let k = -7; k <= 7; k++) { const d = at(k * 5.7, 1.45, .46); P.box(d.x, d.y, d.z, .12, 2.9, 4.3, rot, k % 2 ? [.75, .08, .05] : [.14, .16, .2]); const w = at(k * 5.7, 5.7, 1.7); GL.box(w.x, w.y, w.z, .1, 1.5, 4.6, rot, U.gNight.value ? [2.2, 1.6, .9] : [.25, .3, .36]); } const tw = at(-50, 5, 6); C.box(tw.x, tw.y, tw.z, 7, 15, 7, rot, [.86, .86, .85]); const tg = at(-50, 14, 6); P.box(tg.x, tg.y, tg.z, 9.4, 3, 9.4, rot, [.05, .07, .09]); const tr2 = at(-50, 15.8, 6); C.box(tr2.x, tr2.y, tr2.z, 10.6, .5, 10.6, rot, [.9, .9, .9]); }
    C.mesh(m.conc, { parent: g }); P.mesh(m.paint, { parent: g });
    this.boardTex = G.ctex(G.canvas(1024, 1024, (x, w, h) => { const B = [['ANKA MOTOR', '#d8232a', '#fff'], ['KARTAL LASTİK', '#101318', '#ffd21a'], ['BORA ENERJİ', '#0b6fd6', '#fff'], ['TOROS YAĞLARI', '#f2f2ee', '#c8102e'], ['MARTI KARGO', '#ffb400', '#141414'], ['YILDIZ TELEKOM', '#14213d', '#7fd1ff'], ['DEFNE SU', '#e9f5f4', '#0a7d74'], ['ÇINAR SİGORTA', '#1d5c36', '#fff']]; const H = h / 8; B.forEach(([t, a, b], i) => { x.fillStyle = a; x.fillRect(0, i * H, w, H); x.fillStyle = b; x.font = '900 italic 82px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, w / 2 + 30, i * H + H / 2 + 4, w - 160); x.beginPath(); x.moveTo(30, i * H + H - 26); x.lineTo(62, i * H + 26); x.lineTo(94, i * H + 26); x.lineTo(62, i * H + H - 26); x.fill(); }); }));
    this.crowdMesh(g, r);
  }
  crowdMesh(g, r) {
    const B = new G.GB(); B.box(0, .3, 0, .42, .62, .26, 0, [1, 1, 1]); B.box(0, .74, 0, .2, .24, .2, 0, [.95, .72, .56]); B.box(0, .87, -.01, .22, .08, .22, 0, [.12, .08, .05]); B.box(-.27, .42, .1, .1, .1, .34, 0, [.95, .72, .56]); B.box(.27, .42, .1, .1, .1, .34, 0, [.95, .72, .56]);
    const mt = G.patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }), 'crowd', s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float gTime; attribute float aH;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float e=smoothstep(.55,.95,sin(gTime*.7+aH*3.+instanceMatrix[3].x*.05)); transformed.y+=abs(sin(gTime*(5.+aH*2.)+aH*40.))*.22*e*step(.35,aH); if(abs(position.x)>.2&&position.y>.3) transformed.y+=.45*e*step(.5,aH); }'); });
    const C = this.crowd, im = new THREE.InstancedMesh(B.geo(), mt, C.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(), pal = [0xd7263d, 0xf4f4f2, 0x1b998b, 0x2e86de, 0xf5a623, 0x222831, 0xe84a5f, 0x99b898, 0xffffff, 0xc0392b, 0x34495e]; const ah = new Float32Array(C.length); C.forEach((p, i) => { q.setFromAxisAngle(V3(0, 1, 0), p[3]); M.compose(V3(p[0], p[1], p[2]), q, V3(1, .92 + p[4] * .16, 1)); im.setMatrixAt(i, M); im.setColorAt(i, c.set(pal[p[4] * 97 % pal.length | 0])); ah[i] = p[4]; }); im.geometry.setAttribute('aH', new THREE.InstancedBufferAttribute(ah, 1)); im.receiveShadow = true; im.castShadow = false; im.computeBoundingSphere(); im.layers.set(1); g.add(im);
  }
  signs(g) {
    const { tr, m } = this, n = tr.n, P = new G.GB(), ch = new G.GB(), tires = []; const T = new G.GB();
    const ct = G.ctex(G.canvas(512, 256, (x) => { x.fillStyle = '#e9e9e6'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#c4141b'; for (let i = 0; i < 2; i++) { const o = i * 256; x.beginPath(); x.moveTo(o + 40, 20); x.lineTo(o + 130, 20); x.lineTo(o + 220, 128); x.lineTo(o + 130, 236); x.lineTo(o + 40, 236); x.lineTo(o + 130, 128); x.fill(); } }));
    let last = -99; for (let i = 0; i < n; i += 1) { const k = tr.k[i]; if (Math.abs(k) > .0125 && !tr.inR(i, tr.bridge) && !tr.inR(i, tr.gallery) && !tr.inR(i, tr.pit)) {
      const s = k > 0 ? -1 : 1, b = (s < 0 ? tr.bl : tr.br)[i];
      if (i - last > 9) { last = i; const p = this.P(i, s * (b + 1)), d = V3(tr.tx[i], 0, tr.tz[i]), A = p.clone().addScaledVector(d, -1.7), B = p.clone().addScaledVector(d, 1.7); P.tube(A.clone().add(V3(0, -.6, 0)), A.clone().add(V3(0, 1.1, 0)), .05, .05, 6, [.6, .6, .6]); P.tube(B.clone().add(V3(0, -.6, 0)), B.clone().add(V3(0, 1.1, 0)), .05, .05, 6, [.6, .6, .6]); const y = v => V3(0, v, 0); const q1 = A.clone().add(y(1)), q2 = B.clone().add(y(1)), q3 = B.clone().add(y(2.1)), q4 = A.clone().add(y(2.1)); if (s > 0) ch.quad(q1, q2, q3, q4, [1, 1, 1], [0, 0, 1, 0, 1, 1, 0, 1]); else ch.quad(q2, q1, q4, q3, [1, 1, 1], [1, 0, 0, 0, 0, 1, 1, 1]); }
      if (b > 14.5) for (const o of [0, .5]) { const p = tr.pos(i, o, s * (b - .55)); for (let h = 0; h < 4; h++) tires.push([p.x, p.y + .13 + h * .25, p.z, (i % 6 < 3) ? 0xb3161c : h % 2 ? 0x15161a : 0xd8d8d4]); const p2 = tr.pos(i, o + .25, s * (b - .1)); tires.push([p2.x, p2.y + 1.0, p2.z, 0x15161a]); } } }
    // fren tabelaları
    const bt = G.ctex(G.canvas(768, 256, x => { x.fillStyle = '#f4f4f1'; x.fillRect(0, 0, 768, 256); x.fillStyle = '#111'; x.font = '900 130px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';['150', '100', '50'].forEach((t, i) => { x.fillText(t, i * 256 + 128, 112); for (let k = 0; k <= 2 - i; k++) x.fillRect(i * 256 + 24, 188 + k * 22, 208, 12); }); })), BB = new G.GB();
    for (let i = 0; i < n; i++) { const j = tr.W(i + 75); let mn = 99; for (let d = 0; d < 6; d++) mn = Math.min(mn, tr.v[tr.W(j + d)]); let ap = true; for (let d = -30; d <= 30; d++) if (tr.v[tr.W(j + d)] < tr.v[j] - .001) { ap = false; break; } if (!ap || tr.v[i] - tr.v[j] < 14 || (this._lb && i - this._lb < 60)) continue; this._lb = i; const s = tr.k[j] > 0 ? -1 : 1;[75, 50, 25].forEach((d, e) => { const w = tr.W(j - d); if (tr.inR(w, tr.gallery) || tr.inR(w, tr.bridge)) return; const b = (s < 0 ? tr.bl : tr.br)[w], A = this.P(w, s * (b + .5), 1.1), B = this.P(w, s * (b + 1.9), 1.1); const u = V3(0, 1.4, 0), q3 = B.clone().add(u), q4 = A.clone().add(u), u0 = e / 3, u1 = (e + 1) / 3; s > 0 ? BB.quad(A, B, q3, q4, [1, 1, 1], [u0, 0, u1, 0, u1, 1, u0, 1]) : BB.quad(B, A, q4, q3, [1, 1, 1], [u0, 0, u1, 0, u1, 1, u0, 1]); P.tube(A.clone().add(V3(0, -1.6, 0)), q4, .04, .04, 5, [.6, .6, .6]); P.tube(B.clone().add(V3(0, -1.6, 0)), q3, .04, .04, 5, [.6, .6, .6]); }); }
    BB.mesh(G.patch(new THREE.MeshStandardMaterial({ map: bt, roughness: .6, side: THREE.DoubleSide }), 'sign', s => { s.fragmentShader = G.rep(s.fragmentShader, [['#include <map_fragment>', '#include <map_fragment>\nif(!gl_FrontFacing) diffuseColor.rgb=vec3(.30,.31,.32);']]); }), { parent: g }); ch.mesh(G.patch(new THREE.MeshStandardMaterial({ map: ct, roughness: .6, side: THREE.DoubleSide }), 'sign', s => { s.fragmentShader = G.rep(s.fragmentShader, [['#include <map_fragment>', '#include <map_fragment>\nif(!gl_FrontFacing) diffuseColor.rgb=vec3(.30,.31,.32);']]); }), { parent: g });
    // yol kenarı büyük panolar
    const big = this.boards; for (const [X, Z, s, w] of [[330, 428, -1, 0], [600, -205, 1, 1], [660, -250, -1, 2], [200, -455, 1, 3], [80, -505, -1, 4], [-80, -516, 1, 5], [-390, -95, 1, 6], [-700, -30, -1, 7], [-560, -190, 1, 0], [495, 190, 1, 2]]) { const i = tr.at(X, Z), b = (s < 0 ? tr.bl : tr.br)[i] + 5.2, d = V3(tr.tx[i], 0, tr.tz[i]), p = this.P(i, s * b); p.y = Math.max(p.y, this.te.at(p.x, p.z)); const R = V3(-tr.tz[i], 0, tr.tx[i]), fw = d.clone().addScaledVector(R, s * .45).normalize(), dir = V3(-fw.z, 0, fw.x); const A = p.clone().addScaledVector(dir, -4.5), B = p.clone().addScaledVector(dir, 4.5), y0 = 2.6, y1 = 4.9, q = (v, y) => V3(v.x, p.y + y, v.z), c0 = 1 - (w + 1) / 8, c1 = 1 - w / 8; big.quad(q(A, y0), q(B, y0), q(B, y1), q(A, y1), [1, 1, 1], [0, c0, 1, c0, 1, c1, 0, c1]); for (const v of [A.clone().lerp(B, .15), A.clone().lerp(B, .85)]) P.tube(q(v, -2.5), q(v, 4.9), .13, .13, 8, [.3, .31, .33]); }
    big.mesh(G.patch(new THREE.MeshStandardMaterial({ map: this.boardTex, roughness: .6, side: THREE.DoubleSide }), 'sign', s => { s.fragmentShader = G.rep(s.fragmentShader, [['#include <map_fragment>', '#include <map_fragment>\nif(!gl_FrontFacing) diffuseColor.rgb=vec3(.30,.31,.32);']]); }), { parent: g }); P.mesh(m.paint, { parent: g });
    const M = new THREE.Matrix4(), c = new THREE.Color(); { const t = new THREE.InstancedMesh(new THREE.TorusGeometry(.24, .125, 7, 12).rotateX(Math.PI / 2), m.rubber, Math.max(1, tires.length)); tires.forEach((q, i) => { t.setMatrixAt(i, M.makeTranslation(q[0], q[1], q[2])); t.setColorAt(i, c.set(q[3])); }); t.castShadow = t.receiveShadow = true; t.computeBoundingSphere(); g.add(t); }
    { const ps = this.posts, t = new THREE.InstancedMesh(new THREE.BoxGeometry(.12, 1.0, .16), m.steel2 = new THREE.MeshStandardMaterial({ color: 0x9aa0a4, roughness: .5, metalness: .7 }), ps.length), rf = ps.filter(p => p[4]), re = new THREE.InstancedMesh(new THREE.BoxGeometry(.1, .14, .1), new THREE.MeshStandardMaterial({ color: 0xff5a1f, emissive: 0xff3a08, emissiveIntensity: .35 }), rf.length); const q = new THREE.Quaternion(), up = V3(0, 1, 0), one = V3(1, 1, 1); ps.forEach((p, i) => t.setMatrixAt(i, M.compose(V3(p[0], p[1], p[2]), q.setFromAxisAngle(up, p[3]), one))); rf.forEach((p, i) => re.setMatrixAt(i, M.compose(V3(p[0], p[1] + .56, p[2]), q.setFromAxisAngle(up, p[3]), one))); t.castShadow = t.receiveShadow = true; t.computeBoundingSphere(); re.computeBoundingSphere(); g.add(t, re); }
  }
  lampPosts(g) {
    const { tr, m } = this, P = new G.GB(), GL = this.glow, n = tr.n; this.heads = []; let k = 0;
    for (let i = 8; i < n - 6; i += 21) { if (tr.inR(i, tr.gallery)) continue; const dense = tr.inR(i, tr.bridge) || tr.inR(i, [tr.W(tr.pit[0]), tr.pit[1]]); if (!dense && k++ % 2) continue; const s = tr.k[i] > .002 ? -1 : tr.k[i] < -.002 ? 1 : (i / 21 | 0) % 2 ? 1 : -1, b = tr.inR(i, tr.bridge) ? 8.9 : (s < 0 ? tr.bl : tr.br)[i] + .7, f = this.P(i, s * b), t = this.P(i, s * b, 8.4), e = this.P(i, s * (b - 3), 9.1), ry = Math.atan2(tr.tx[i], tr.tz[i]); f.y -= 1; P.tube(f, t, .11, .075, 8, [.42, .44, .46]); P.tube(t, e, .07, .05, 6, [.42, .44, .46]); P.box(e.x, e.y, e.z, .9, .13, .34, ry, [.3, .31, .33]); this.heads.push([e.x, e.y - .09, e.z, ry]); this.lamps.push({ x: e.x, y: e.y, z: e.z, r: 17, k: 1.15 }); }
    P.mesh(m.paint, { parent: g }); GL.mesh(m.glow, { parent: g, cast: false });
    const im = this.headMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(.7, .05, .26), new THREE.MeshBasicMaterial({ color: 0xffffff }), this.heads.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(); this.heads.forEach((p, i) => im.setMatrixAt(i, M.compose(V3(p[0], p[1], p[2]), q.setFromAxisAngle(V3(0, 1, 0), p[3]), V3(1, 1, 1)))); im.computeBoundingSphere(); g.add(im);
  }
  lampMap() { // lamba havuzlarını dünya haritasına yaz
    const o = new Float32Array(TN * TN); for (const L of this.lamps) { if (!L.r) continue; const ci = (L.x + TS / 2) / TC, cj = (L.z + TS / 2) / TC, r = Math.ceil(L.r / TC); for (let j = Math.max(0, cj - r | 0); j <= Math.min(TN - 1, cj + r + 1); j++) for (let i = Math.max(0, ci - r | 0); i <= Math.min(TN - 1, ci + r + 1); i++) { const d2 = ((i - ci) ** 2 + (j - cj) ** 2) * TC * TC, h = 8; o[j * TN + i] += L.k * (h * h * h * h) / (d2 + h * h) ** 2 * 1.1 * sstep(L.r, L.r * .6, Math.sqrt(d2)) * 2.2; } } return o;
  }
};
