// Arazi: gürültü + pist yönlendirmesi + hidrolik erozyon; parça LOD'lu ağ, ufuk gölgesi ve AO haritaları.
'use strict';
const TN = 1025, TS = 3072, TC = TS / (TN - 1);
G.Terrain = class {
  constructor(track) { this.tr = track; this.h = new Float32Array(TN * TN); }
  coast(x, z) { const a = 505 + 70 * noise2(x / 420 + 3, 1.7) + 24 * noise2(x / 120, 5.1) - z, b = x + 1105 + 60 * noise2(z / 380, 9.3) + 22 * noise2(z / 100, 2.2); const k = 90, h = clamp(.5 + .5 * (b - a) / k); return lerp(b, a, h) - k * h * (1 - h); }
  // işlenmemiş doğal arazi (harita dışında da tanımlı)
  natural(x, z) {
    const d = this.coast(x, z);
    if (d < 0) { // deniz + uzak adalar
      const is = ridged(x / 1500 + 4.3, z / 1500 + 1.2, 6) - .62, far = sstep(1100, 2300, -d); return Math.max(-3 + d * .11, -60) + (is > 0 ? is * 900 * far : 0) * (is > 0 ? 1 : 0);
    }
    const m = sstep(420, 2600, d), wx = fbm(x / 520 + 31, z / 520 + 7, 4) * .16, wz = fbm(x / 520 + 3, z / 520 + 57, 4) * .16, mt = ridged(x / 1150 + 1.7 + wx, z / 1150 + 8.8 + wz, 7), hl = fbm(x / 340, z / 340, 5) * 58;
    return Math.min(d * .16, 9) + d * .035 + Math.max(-4, hl) * sstep(20, 400, d) + Math.pow(Math.max(mt, 0), 1.45) * 760 * m + ridged(x / 420, z / 420, 5) * 95 * sstep(500, 1100, d);
  }
  async build(step) {
    const { h, tr } = this, n = tr.n;
    // piste yönlendirme alanı (kaba ızgara)
    const g = 97, gs = TS / (g - 1), gy = new Float32Array(g * g), gw = new Float32Array(g * g);
    for (let j = 0; j < g; j++) for (let i = 0; i < g; i++) { const X = i * gs - TS / 2, Z = j * gs - TS / 2; let a = 0, w = 0, md = 1e9; for (let k = 0; k < n; k += 6) { const d = (tr.x[k] - X) ** 2 + (tr.z[k] - Z) ** 2, q = 1 / (d * d + 2e5); a += tr.y[k] * q; w += q; if (d < md) md = d; } gy[j * g + i] = a / w; gw[j * g + i] = 1 - sstep(110, 460, Math.sqrt(md)); }
    const bil = (A, X, Z) => { X = clamp((X + TS / 2) / gs, 0, g - 1.001); Z = clamp((Z + TS / 2) / gs, 0, g - 1.001); const i = X | 0, j = Z | 0, u = X - i, v = Z - j, q = j * g + i; return (A[q] * (1 - u) + A[q + 1] * u) * (1 - v) + (A[q + g] * (1 - u) + A[q + g + 1] * u) * v; };
    for (let j = 0; j < TN; j++) {
      for (let i = 0; i < TN; i++) {
        const X = i * TC - TS / 2, Z = j * TC - TS / 2; let y = this.natural(X, Z); const w = bil(gw, X, Z);
        if (w > 0) { const d = this.coast(X, Z), gd = bil(gy, X, Z) + fbm(X / 150 + 9, Z / 150, 5) * 26 + fbm(X / 420, Z / 420 + 5, 3) * 20 - 3; if (d > -10) y = lerp(y, Math.max(gd * sstep(-8, 46, d) + (1 - sstep(-8, 46, d)) * -4, y * .12 * 0 + Math.min(y, 2)), w); }
        // köprü koyu
        const ix = (X + 716) / 92, iz = (Z - 470) / 122, q = Math.sqrt(ix * ix + iz * iz) + noise2(X / 45, Z / 45) * .16; y = lerp(-15, y, sstep(.62, 1.28, q)); h[j * TN + i] = y;
      } if (j % 128 === 0) await step(.05 + .3 * j / TN);
    }
    await this.erode(G.params.has('fast') ? 20000 : 130000, step);
    // pist koridorunu yerleştir
    const acc = new Float32Array(TN * TN), wa = new Float32Array(TN * TN), dist = this.dist = new Float32Array(TN * TN).fill(1e6), R = 66, rc = Math.ceil(R / TC);
    for (let k = 0; k < n; k += 2) {
      const br = tr.inR(k, tr.bridge); const ci = Math.round((tr.x[k] + TS / 2) / TC), cj = Math.round((tr.z[k] + TS / 2) / TC);
      for (let j = Math.max(0, cj - rc); j <= Math.min(TN - 1, cj + rc); j++) for (let i = Math.max(0, ci - rc); i <= Math.min(TN - 1, ci + rc); i++) {
        const dx = i * TC - TS / 2 - tr.x[k], dz = j * TC - TS / 2 - tr.z[k], d2 = dx * dx + dz * dz; if (d2 > R * R) continue; const q = j * TN + i, l = dx * -tr.tz[k] + dz * tr.tx[k], ex = (l > 0 ? tr.br[k] : tr.bl[k]) - 9.2, d = Math.max(0, Math.sqrt(d2) - Math.max(0, ex)); if (br) { if (d < dist[q]) dist[q] = Math.max(d, 1e3); continue; }
        const w = 1 / (d2 * d2 + 60); acc[q] += w * (tr.y[k] + clamp(l, -11, 11) * tr.bank[k]); wa[q] += w; if (d < dist[q] || dist[q] >= 1e3) dist[q] = d;
      }
    }
    const road = this.road = new Float32Array(TN * TN);
    for (let q = 0; q < TN * TN; q++) if (wa[q] > 0 && dist[q] < 900) { const y = acc[q] / wa[q], d = dist[q], D = h[q] - y, w = clamp(13 + Math.abs(D) * .75, 16, 46), t = sstep(12.5, 12.5 + w, d); road[q] = 1 - sstep(12.5, 16, d); h[q] = lerp(y - .45, h[q], t); }
    await step(.62); this.normals(); this.makeAO();
  }
  async erode(drops, step) {
    const h = this.h, r = mulberry(7), N = TN; const I = .06, CAP = 5, DEP = .28, ERO = .32, EV = .018, GR = 5;
    for (let k = 0; k < drops; k++) {
      let x = 4 + r() * (N - 9), y = 4 + r() * (N - 9), dx = 0, dy = 0, v = 1, w = 1, sed = 0;
      for (let t = 0; t < 46; t++) {
        const i = x | 0, j = y | 0, u = x - i, vv = y - j, q = j * N + i, a = h[q], b = h[q + 1], c = h[q + N], d = h[q + N + 1], gx = (b - a) * (1 - vv) + (d - c) * vv, gy = (c - a) * (1 - u) + (d - b) * u, H = a * (1 - u) * (1 - vv) + b * u * (1 - vv) + c * (1 - u) * vv + d * u * vv;
        if (H < 0) break; dx = dx * I - gx * (1 - I); dy = dy * I - gy * (1 - I); const l = Math.hypot(dx, dy); if (l < 1e-6) break; dx /= l; dy /= l; const nx = x + dx, ny = y + dy; if (nx < 3 || ny < 3 || nx > N - 5 || ny > N - 5) break;
        const i2 = nx | 0, j2 = ny | 0, u2 = nx - i2, v2 = ny - j2, q2 = j2 * N + i2, H2 = h[q2] * (1 - u2) * (1 - v2) + h[q2 + 1] * u2 * (1 - v2) + h[q2 + N] * (1 - u2) * v2 + h[q2 + N + 1] * u2 * v2, dh = H2 - H, cap = Math.max(-dh, .02) * v * w * CAP;
        if (sed > cap || dh > 0) { const dep = dh > 0 ? Math.min(dh, sed) : (sed - cap) * DEP; sed -= dep; h[q] += dep * (1 - u) * (1 - vv); h[q + 1] += dep * u * (1 - vv); h[q + N] += dep * (1 - u) * vv; h[q + N + 1] += dep * u * vv; }
        else { const e = Math.min((cap - sed) * ERO, -dh) * .5; sed += e; const s = e / 5; h[q] -= s * 1.4; h[q + 1] -= s; h[q + N] -= s; h[q - 1] -= s * .8; h[q - N] -= s * .8; }
        v = Math.sqrt(Math.max(.01, v * v - dh * GR * .1)); w *= 1 - EV; x = nx; y = ny;
      }
      if (k % 26000 === 0) await step(.35 + .25 * k / drops);
    }
  }
  normals() { const h = this.h, N = TN, nn = this.nrm = new Int8Array(N * N * 4); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = j * N + i, a = h[j * N + Math.max(0, i - 1)], b = h[j * N + Math.min(N - 1, i + 1)], c = h[Math.max(0, j - 1) * N + i], d = h[Math.min(N - 1, j + 1) * N + i], x = (a - b) / (2 * TC), z = (c - d) / (2 * TC), l = 127 / Math.sqrt(x * x + z * z + 1); nn[q * 4] = x * l; nn[q * 4 + 1] = l; nn[q * 4 + 2] = z * l; } }
  blur(src, r) { const N = TN, t = new Float32Array(N * N), o = new Float32Array(N * N), k = 1 / (2 * r + 1); for (let p = 0; p < 2; p++) { const A = p ? t : src, B = p ? o : t, s = p ? N : 1, l = p ? 1 : N; for (let j = 0; j < N; j++) { let a = 0; const b = j * l; for (let d = -r; d <= r; d++) a += A[b + clamp(d, 0, N - 1) * s]; for (let i = 0; i < N; i++) { B[b + i * s] = a * k; a += A[b + Math.min(N - 1, i + r + 1) * s] - A[b + Math.max(0, i - r) * s]; } } } return o; }
  makeAO() { const a = this.blur(this.h, 5), b = this.blur(this.h, 20), o = this.ao = new Float32Array(TN * TN); for (let q = 0; q < o.length; q++) o[q] = clamp(1 - Math.max(0, a[q] - this.h[q]) * .055 - Math.max(0, b[q] - this.h[q]) * .013, .3, 1); }
  at(x, z) { x = clamp((x + TS / 2) / TC, 0, TN - 1.001); z = clamp((z + TS / 2) / TC, 0, TN - 1.001); const i = x | 0, j = z | 0, u = x - i, v = z - j, q = j * TN + i, h = this.h; return (h[q] * (1 - u) + h[q + 1] * u) * (1 - v) + (h[q + TN] * (1 - u) + h[q + TN + 1] * u) * v; }
  near(A, x, z) { const i = clamp(Math.round((x + TS / 2) / TC), 0, TN - 1), j = clamp(Math.round((z + TS / 2) / TC), 0, TN - 1); return A[j * TN + i]; }
  slope(x, z) { const i = clamp(Math.round((x + TS / 2) / TC), 0, TN - 1), j = clamp(Math.round((z + TS / 2) / TC), 0, TN - 1); return 1 - this.nrm[(j * TN + i) * 4 + 1] / 127; }
  // güneş yönünde tek süpürmeyle ufuk gölgesi yüksekliği
  sweep(H, dir) {
    const N = TN, S = new Float32Array(N * N), hx = dir.x, hz = dir.z, M = Math.max(Math.abs(hx), Math.abs(hz)), sx = hx / M, sz = hz / M, drop = Math.hypot(sx, sz) * TC * dir.y / Math.hypot(hx, hz), ix = Math.abs(sx) >= .999; S.fill(-99);
    const f = (A, i, j) => { if (ix) { const a = clamp(j, 0, N - 1.001), b = a | 0, t = a - b; return A[b * N + i] * (1 - t) + A[(b + 1) * N + i] * t; } const a = clamp(i, 0, N - 1.001), b = a | 0, t = a - b; return A[j * N + b] * (1 - t) + A[j * N + b + 1] * t; };
    for (let p = 1; p < N; p++) { const m = ix ? (sx > 0 ? N - 1 - p : p) : (sz > 0 ? N - 1 - p : p); for (let c = 0; c < N; c++) { const i = ix ? m : c, j = ix ? c : m, pi = ix ? i + Math.sign(sx) : i + sx, pj = ix ? j + sz : j + Math.sign(sz); S[j * N + i] = Math.max(f(S, pi, pj), f(H, pi, pj)) - drop; } } return S;
  }
  worldTex(dir, treeH, treeAO, lamp) {
    const N = TN, A = this.sweep(this.h, dir), H = new Float32Array(N * N); for (let q = 0; q < N * N; q++) H[q] = this.h[q] + treeH[q]; const B = this.sweep(H, dir), d = this.wd || (this.wd = new Uint16Array(N * N * 4)), hf = THREE.DataUtils.toHalfFloat;
    for (let q = 0; q < N * N; q++) { d[q * 4] = hf(A[q]); d[q * 4 + 1] = hf(B[q]); d[q * 4 + 2] = hf(this.ao[q] * (1 - treeAO[q])); d[q * 4 + 3] = hf(lamp[q]); }
    if (!this.wt) { this.wt = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.HalfFloatType); this.wt.minFilter = this.wt.magFilter = THREE.LinearFilter; } this.wt.needsUpdate = true; U.gWorld.value = this.wt; U.gWorldSize.value = TS * N / (N - 1);
  }
  mesh(mats) {
    const g = new THREE.Group(), S = 64, NC = (TN - 1) / S; this.chunks = [];
    const idx = [1, 2, 4, 8, 16].map(st => { const a = [], V = S + 1, sk = V * V; for (let j = 0; j < S; j += st) for (let i = 0; i < S; i += st) { const p = j * V + i, q = p + st, r = p + st * V, s = r + st; a.push(p, r, q, q, r, s); } for (let e = 0; e < 4; e++) for (let i = 0; i < S; i += st) { const f = k => e === 0 ? k : e === 1 ? S * V + k : e === 2 ? k * V : k * V + S, p = f(i), q = f(i + st), p2 = sk + e * V + i, q2 = p2 + st; if (e === 0 || e === 3) a.push(p, q, p2, q, q2, p2); else a.push(p, p2, q, q, p2, q2); } return new THREE.BufferAttribute(new Uint16Array(a), 1); });
    for (let cj = 0; cj < NC; cj++) for (let ci = 0; ci < NC; ci++) {
      const V = S + 1, nv = V * V + 4 * V, p = new Float32Array(nv * 3), nn = new Int8Array(nv * 4); let lo = 1e9, hi = -1e9; const put = (k, i, j, dy) => { const q = (cj * S + j) * TN + ci * S + i, y = this.h[q]; p[k * 3] = (ci * S + i) * TC - TS / 2; p[k * 3 + 1] = y - dy; p[k * 3 + 2] = (cj * S + j) * TC - TS / 2; for (let c = 0; c < 3; c++) nn[k * 4 + c] = this.nrm[q * 4 + c]; if (y < lo) lo = y; if (y > hi) hi = y; };
      for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) put(j * V + i, i, j, 0); for (let e = 0; e < 4; e++) for (let i = 0; i < V; i++) put(V * V + e * V + i, e < 2 ? i : e === 2 ? 0 : S, e < 2 ? (e ? S : 0) : i, 7);
      if (hi < -14) continue; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nn, 4, true));
      const cx = (ci + .5) * S * TC - TS / 2, cz = (cj + .5) * S * TC - TS / 2; geo.boundingSphere = new THREE.Sphere(V3(cx, (lo + hi) / 2, cz), Math.hypot(S * TC * .71, (hi - lo) / 2 + 7)); geo.setIndex(idx[0]);
      const m = new THREE.Mesh(geo, mats.terrain); m.receiveShadow = true; m.matrixAutoUpdate = false; m.renderOrder = 2; /* en son: önündekilerin arkasını boyama */ g.add(m); this.chunks.push({ m, cx, cz, l: 0 });
    }
    this.idx = idx;
    // uzak halka
    const M = 300, R = 9000, geo = new THREE.BufferGeometry(), pos = new Float32Array((M + 1) ** 2 * 3), a = []; const map = t => { t = t * 2 - 1; return Math.sign(t) * (Math.abs(t) * .32 + Math.abs(t) ** 3 * .68) * R; };
    for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) { const x = map(i / M), z = map(j / M), q = (j * (M + 1) + i) * 3, e = Math.max(Math.abs(x), Math.abs(z)); pos[q] = x; pos[q + 2] = z; let y; if (e < TS / 2 - 8) y = Math.min(this.at(x, z), this.natural(x, z)) - 12; else y = this.natural(x, z) - 2; pos[q + 1] = y; }
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const e = Math.max(Math.abs(map((i + .5) / M)), Math.abs(map((j + .5) / M))); if (e < TS / 2 - 90) continue; const p = j * (M + 1) + i; if (pos[p * 3 + 1] < -30 && pos[p * 3 + 4] < -30) continue; a.push(p, p + M + 1, p + 1, p + 1, p + M + 1, p + M + 2); }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(a); geo.computeVertexNormals(); const far = new THREE.Mesh(geo, mats.terrain); far.matrixAutoUpdate = false; g.add(far); this.group = g; return g;
  }
  lod(cam) { const k = G.Q === G.QUALITY.dusuk ? .6 : 1; for (const c of this.chunks) { const d = Math.max(0, Math.hypot(cam.x - c.cx, cam.z - c.cz) - 135) / k, l = d < 110 ? 0 : d < 380 ? 1 : d < 850 ? 2 : d < 1500 ? 3 : 4; if (l !== c.l) { c.l = l; c.m.geometry.setIndex(this.idx[l]); } } }
};

// --- Zemin malzemeleri ---
G.groundMats = async r => {
  const [grass, dirt, dirtN] = await Promise.all([G.tex('grass_c', { srgb: true }), G.tex('dirt_c', { srgb: true }), G.tex('dirt_n')]);
  const TX = G.Q.tex || 1024, HQ = TX >= 2048, bakeRT = (frag, n = 1024) => { const rt = new THREE.WebGLRenderTarget(n, n, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false }); rt.texture.anisotropy = G.maxAniso; const m = G.pass(/* glsl */`
    const vec2 e=vec2(1./${n}.,0);
    float h1(vec2 p,vec2 P){ p=mod(p,P); vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    vec2 h2(vec2 p,vec2 P){ return vec2(h1(p,P),h1(p+17.3,P+0.)); }
    float vn(vec2 p,vec2 P){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h1(i,P),h1(i+vec2(1,0),P),f.x),mix(h1(i+vec2(0,1),P),h1(i+1.,P),f.x),f.y); }
    float fb(vec2 p,vec2 P,int n){ float s=0.,a=.5; for(int i=0;i<n;i++){ s+=a*vn(p,P); p*=2.; P*=2.; a*=.5; } return s; }
    vec3 wo(vec2 p,vec2 P){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.; float id=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 c=mod(i+g,P); vec2 o2=vec2(h1(c,P),h1(c+.37,P+1.)); vec2 q=g+o2-f; float d=dot(q,q); if(d<a){ b=a; a=d; id=h1(c+.71,P+2.); } else if(d<b) b=d; } return vec3(sqrt(a),sqrt(b),id); }
    `+ frag); G.draw(r, m, rt); r.setRenderTarget(null); m.dispose(); return rt.texture; };
  // kaya: normal.xy, yükseklik, ton
  const rock = bakeRT(/* glsl */`float H(vec2 u){ vec2 w=vec2(fb(u*5.,vec2(5),4),fb(u*5.+2.,vec2(5),4))-.5; vec2 p=u+w*.11; float s=0.; vec3 a=wo(p*vec2(5,8),vec2(5,8)), b=wo(p*vec2(13,17)+a.z,vec2(13,17)); s=a.z*.42+smoothstep(0.,.16,a.y-a.x)*.20+b.z*.15+smoothstep(0.,.2,b.y-b.x)*.09; s+=fb(u*20.,vec2(20),${HQ ? 8 : 6})*.3; ${HQ ? 'vec3 q3=wo(p*vec2(41,53)+b.z,vec2(41,53)); s+=q3.z*.05+smoothstep(0.,.22,q3.y-q3.x)*.045;' : ''} float st=fb(vec2(u.x*3.,u.y*22.+w.x*5.),vec2(3,22),4); return s+st*.22; }
    void main(){ float c=H(uv); vec2 n=vec2(H(uv-e)-H(uv+e),H(uv-e.yx)-H(uv+e.yx))*${(7 * TX / 1024 * (HQ ? .8 : 1)).toFixed(2)}; n/=sqrt(1.+dot(n,n)); o=vec4(n*.5+.5,clamp(c*.85,0.,1.),fb(uv*9.+3.,vec2(9),${HQ ? 8 : 6})); }`, TX);
  // asfalt (3,2 m karo): normal.xy, agrega tonu, yükseklik
  const AN = Math.max(1024, TX), A1 = HQ ? 300 : 150, A2 = HQ ? 520 : 260;
  const asph = bakeRT(/* glsl */`float H(vec2 u){ vec3 a=wo(u*${A1}.,vec2(${A1})), b=wo(u*${A2}.,vec2(${A2})); float s=smoothstep(.75,.1,a.x)*(.35+.65*a.z)+smoothstep(.7,.1,b.x)*.45*b.z; ${AN >= 4096 ? 's+=fb(u*900.,vec2(900),2)*.22;' : ''} return s*(.72+.5*fb(u*24.,vec2(24),3)); }
    void main(){ float h=H(uv); vec2 n=vec2(H(uv-e)-H(uv+e),H(uv-e.yx)-H(uv+e.yx))*${(.75 * AN / 1024 * 150 / A1 * (HQ ? 1.15 : 1)).toFixed(2)}; n/=sqrt(1.+dot(n,n)); vec3 a=wo(uv*${A1}.,vec2(${A1})); o=vec4(n*.5+.5,mix(.35,1.,a.z)*(.5+.5*h),clamp(h*.6,0.,1.)); }`, AN);
  // yol makrosu (24 m karo): kılcal çatlak, katran dolgu, yağ lekesi, iri ton
  const road = bakeRT(/* glsl */`void main(){ vec2 w=vec2(fb(uv*8.,vec2(8),6),fb(uv*8.+4.,vec2(8),6)); vec3 c=wo(uv*5.+w*1.1,vec2(5)), d=wo(uv*17.+w*2.6,vec2(17)), f=wo(uv*48.+w*3.,vec2(48));
      float r1=smoothstep(.50,.60,fb(uv*3.+1.,vec2(3),4)), r2=smoothstep(.52,.62,fb(uv*4.+2.3,vec2(4),4)), jag=vn(uv*260.,vec2(260))-.5;
      float seal=(1.-smoothstep(.013,.019,c.y-c.x+jag*.005))*r1, cr=max((1.-smoothstep(.0,.011,d.y-d.x+jag*.006))*r2,(1.-smoothstep(.0,.028,f.y-f.x))*smoothstep(.60,.68,fb(uv*4.+2.3,vec2(4),4))*.8);
      cr=max(cr,(1.-smoothstep(.0,.004,c.y-c.x))*(1.-r1)*smoothstep(.36,.46,fb(uv*3.+1.,vec2(3),4)));
      vec3 s1=wo(uv*26.,vec2(26)), s2=wo(uv*70.,vec2(70)); float st=smoothstep(.42,.08,s1.x+(fb(uv*90.,vec2(90),3)-.5)*.25)*step(.86,s1.z)+smoothstep(.34,.1,s2.x)*step(.93,s2.z)*.8;
      o=vec4(cr,seal,clamp(st,0.,1.),fb(uv*14.+7.,vec2(14),7)); }`, Math.min(2048, AN));
  const GP = /* glsl */`
    uniform sampler2D tG,tD,tDn,tR; varying vec3 vNw; vec3 gN; float gRough;
    #ifdef VERGE
    varying vec4 vG;
    #endif
    vec4 ground(vec3 p, vec3 n){
      float dist=length(p-cameraPosition), sl=1.-n.y; vec4 m=gNz(p.xz*.0033), m2=gNz(p.xz*.021+.3), m3=gNz(p.xz*.13);
      vec3 g1=gT(tG,p.xz*.31).rgb, g2=gT(tG,p.zx*.047).rgb; vec3 g=mix(g1,g2*1.05,smoothstep(6.,60.,dist)*.65+.15);
      float dry=smoothstep(.40,.62,m.r*.6+m2.r*.4); float lm=dot(g,vec3(.35,.5,.15));
      vec3 grass=mix(g*vec3(1.35,1.75,.82), lm*vec3(2.35,2.0,.92), dry*.72); grass*=.72+.75*m2.g; grass=mix(grass,grass*vec3(.72,.95,.62),smoothstep(.5,.68,m.g)*.7);
      vec3 d1=gT(tD,p.xz*.23).rgb; vec3 dirt=mix(d1,gT(tD,p.zx*.05).rgb,.4)*vec3(1.9,1.75,1.5);
      vec3 dn=gT(tDn,p.xz*.23).xyz*2.-1.;
${HQ ? `      float nr=1.-smoothstep(10.,45.,dist); vec3 dn2=gT(tDn,p.zx*.97).xyz*2.-1.; dn+=dn2*vec3(.8,.8,.8)*nr; { float t=dot(gT(tD,p.zx*.97).rgb,vec3(.33)); dirt*=mix(1.,.45+4.2*t,nr*.75); float u=dot(gT(tG,p.zx*.93).rgb,vec3(.33)); grass*=mix(1.,.5+3.2*u,nr*.6); }` : ''}
      // kaya: üç düzlemli
      // kaya yalnız eğimli ya da karlı yerde okunur: düz çimde 4-7 doku okuması boşa gitmesin
      vec4 r=vec4(.5), rf=vec4(.5); vec3 rn=vec3(0), rn2=vec3(0), rock=vec3(.2), pdx=dFdx(p)*exp2(gBias), pdy=dFdy(p)*exp2(gBias);
      #define gR(u,k,sw) textureGrad(tR,(u)*(k),pdx.sw*(k),pdy.sw*(k))
      #ifndef VERGE
      if(sl>.07||p.y>300.){
      vec3 w=pow(abs(n),vec3(5.)); w/=w.x+w.y+w.z; float rs=.075; vec4 rx=gR(p.zy,rs,zy), ry=gR(p.xz,rs,xz), rz=gR(p.xy,rs,xy); r=rx*w.x+ry*w.y+rz*w.z; rf=abs(n.x)>abs(n.z)?gR(p.zy,.017,zy):gR(p.xy,.017,xy);
      rn=vec3(0,(rx.y*2.-1.),(rx.x*2.-1.))*w.x+vec3(ry.x*2.-1.,0,ry.y*2.-1.)*w.y+vec3(rz.x*2.-1.,rz.y*2.-1.,0)*w.z; rn2=abs(n.x)>abs(n.z)?vec3(0,rf.y*2.-1.,rf.x*2.-1.):vec3(rf.x*2.-1.,rf.y*2.-1.,0);
      rock=mix(vec3(.105,.103,.100),vec3(.345,.330,.305),r.z)*(.62+.75*r.w)*(.7+.55*rf.z);${HQ ? ` { float kn=1.-smoothstep(25.,130.,dist); if(kn>.01){ vec4 ax=gR(p.zy,.41,zy), ay=gR(p.xz,.41,xz), az=gR(p.xy,.41,xy); vec4 q=ax*w.x+ay*w.y+az*w.z; rock*=mix(1.,.55+.95*q.z,kn*.85); rn+=(vec3(0,ax.y*2.-1.,ax.x*2.-1.)*w.x+vec3(ay.x*2.-1.,0,ay.y*2.-1.)*w.y+vec3(az.x*2.-1.,az.y*2.-1.,0)*w.z)*.55*kn; } }` : ''} rock=mix(rock,rock*vec3(1.18,.92,.7),smoothstep(.5,.7,m.b+rf.w*.3)*.5);
      }
      #endif
      vec3 sand=vec3(.60,.50,.355)*(.8+.4*m3.r);
      float kR=smoothstep(.24,.40,sl+(r.z-.5)*.13+(m2.r-.5)*.12); float hi=smoothstep(330.,520.,p.y+m2.r*160.); kR=max(kR,hi*smoothstep(.05,.14,sl)*.8);
      float kD=smoothstep(.07,.17,sl+(m2.g-.5)*.16+(m3.r-.5)*.05); kD=max(kD,smoothstep(.63,.72,m2.r)*.7); float kS=1.-smoothstep(1.4,4.6,p.y+(m2.r-.5)*4.);
      #ifdef VERGE
        kR=0.; kS*=.3; kD=max(kD*.5,vG.y*smoothstep(.15,.6,vG.y+m3.r-.35));
      #endif
      vec3 c=mix(grass,dirt,kD); { float fo=smoothstep(220.,520.,dist)*(1.-kS)*smoothstep(12.,60.,p.y); c=mix(c,vec3(.030,.052,.021)*(.55+1.1*m3.g)*(.7+.6*m2.b),fo*(.55+.4*smoothstep(.35,.6,m2.g))); } c=mix(c,sand,kS); c=mix(c,rock,kR);
      gRough=mix(.96,.82,kR); vec3 N=n; N+=vec3(dn.x,0,dn.y)*(.35+.4*kD)*(1.-kR)*(1.-smoothstep(20.,120.,dist)); N+=(rn*1.05*(1.-smoothstep(60.,420.,dist))+rn2*1.0)*kR;
      // karlı zirveler
      float sn=smoothstep(400.,520.,p.y+m2.r*150.+(r.z-.5)*90.)*smoothstep(.62,.40,sl+(r.z-.5)*.16); c=mix(c,vec3(.8,.85,.92),sn);
      #ifdef VERGE
        // çakıl havuzu
        vec3 gv=mix(vec3(.50,.44,.36),vec3(.70,.64,.55),m3.b)*(.55+.6*gT(tD,p.xz*.9).r*2.2); c=mix(c,gv,vG.x); vec3 gn=gT(tDn,p.xz*.9).xyz*2.-1.; N+=vec3(gn.x,0,gn.y)*1.1*vG.x; gRough=mix(gRough,.95,vG.x);
      #endif
      float wet=gWet*(1.-sn); c*=mix(1.,.55,wet); gRough=mix(gRough,.45,wet*(.4+.6*smoothstep(.1,.0,sl))); c*=mix(.5,1.,smoothstep(-.5,1.6,p.y)); 
      gN=normalize(N); return vec4(c,1.); }`;
  const mk = verge => {
    const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 1 }); if (verge) { m.defines.VERGE = 1; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2; }
    return G.patch(m, 'ground' + verge, s => {
      s.vertexShader = G.rep(s.vertexShader, [['#include <fog_pars_vertex>', '#include <fog_pars_vertex>\nvarying vec3 vNw;\n#ifdef VERGE\nattribute vec4 aG; varying vec4 vG;\n#endif'], ['#include <fog_vertex>', '#include <fog_vertex>\nvNw=normal;\n#ifdef VERGE\nvG=aG;\n#endif']]);
      s.fragmentShader = G.rep(s.fragmentShader, [['#include <fog_pars_fragment>', '#include <fog_pars_fragment>\n' + GP], ['#include <map_fragment>', 'diffuseColor=ground(vWP,normalize(vNw));'], ['#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;'], ['#include <normal_fragment_begin>', 'vec3 normal=normalize((viewMatrix*vec4(gN,0.)).xyz); vec3 nonPerturbedNormal=normal;']]);
    }, { tG: { value: grass }, tD: { value: dirt }, tDn: { value: dirtN }, tR: { value: rock } });
  };
  return { terrain: mk(false), verge: mk(true), tex: { grass, dirt, dirtN, rock, asph, road }, bakeRT };
};
