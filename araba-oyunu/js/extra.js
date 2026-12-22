// Sürüş çizgisi, tekrar kaydı, yarış öncesi tanıtım çekimi, şampiyona takvimi, havai fişek.
'use strict';
G.CUP = [['safak', 0], ['ogle', 1], ['gunbatimi', 0], ['gece', 1]]; G.PTS = [25, 18, 15, 12, 10, 8, 6, 4];
// Yol üstünde ideal çizgi: yeşil gaz, sarı kes, kırmızı fren
G.RLine = class {
  constructor(tr, scene) {
    const n = tr.n, P = [], A = [], I = [], v = V3(); for (let i = 0; i <= n; i++) { const w = tr.W(i); for (const o of [-.30, .30]) { tr.pos(w, 0, tr.line[w] + o, v); P.push(v.x, v.y + .025, v.z); A.push(i === n ? tr.len : tr.s[w], tr.v[w], o > 0 ? 1 : -1); } if (i < n) { const q = i * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(A, 3)); g.setIndex(I); this.u = { s0: { value: 0 }, sp: { value: 0 }, br: { value: 1 }, len: { value: tr.len }, gr: { value: 1 } };
    const m = this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, uniforms: this.u, vertexShader: 'attribute vec3 aS; varying vec3 a; void main(){ a=aS; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 a; uniform float s0,sp,br,len,gr; void main(){ float d=mod(a.x-s0,len); float k=smoothstep(5.,14.,d)*(1.-smoothstep(80.,150.,d)); if(k<.01) discard; float c=fract((a.x+abs(a.z)*-.9)/3.2); float w=fwidth(a.x/3.2)+.02; float ch=smoothstep(0.,w,c)*(1.-smoothstep(.62-w,.62,c)); ch=mix(ch,.62,smoothstep(.2,.6,w)); float r=sp/(a.y*gr); vec3 col=mix(vec3(.05,.75,.18),vec3(1.,.62,.02),smoothstep(.90,1.0,r)); col=mix(col,vec3(1.,.05,.02),smoothstep(1.0,1.10,r)); gl_FragColor=vec4(col*br,k*ch*.62*(1.-smoothstep(.8,1.,abs(a.z))*.6)); }' }));
    m.frustumCulled = false; m.layers.set(1); m.renderOrder = 3; m.visible = false; scene.add(m);
  }
};
// 30 Hz durum kaydı; tekrar izlerken araçlara geri yazılır
const RF = 28; G.Replay = class {
  constructor() { this.clear(); }
  clear() { this.ch = []; this.n = 0; this.acc = 1; }
  get dur() { return Math.max(0, (this.n - 1) / 30); }
  rec(dt, cars) {
    this.acc += dt; if (this.acc < 1 / 30 || this.n > 27000) return; this.acc = Math.min(this.acc - 1 / 30, 1 / 30); const N = cars.length, C = 300; this.N = N; if (this.n % C === 0) this.ch.push(new Float32Array(C * N * RF)); const a = this.ch[this.ch.length - 1]; let o = (this.n % C) * N * RF;
    for (const c of cars) { a.set([c.pos.x, c.pos.y, c.pos.z, c.quat.x, c.quat.y, c.quat.z, c.quat.w, c.steerA, c.heave, c.pitch, c.roll, ...c.wy, c.vx, c.vz, c.rpm, c.thr, c.brk, c.gear, (c.nitroOn ? 1 : 0) + (c.hb ? 2 : 0), c.wh[0].w, c.wh[2].w, c.wh[0].slip, c.wh[1].slip, c.wh[2].slip, c.wh[3].slip], o); o += RF; } this.n++;
  }
  apply(t, cars) {
    const f = clamp(t * 30, 0, this.n - 1.001), i = Math.floor(f), k = f - i, C = 300, N = this.N, at = j => [this.ch[j / C | 0], (j % C) * N * RF]; const [A, a0] = at(i), [B, b0] = at(Math.min(this.n - 1, i + 1)), q2 = this.q2 || (this.q2 = new THREE.Quaternion());
    cars.forEach((c, m) => { const a = a0 + m * RF, b = b0 + m * RF, L = o => A[a + o] + (B[b + o] - A[a + o]) * k; const far = Math.hypot(B[b] - A[a], B[b + 2] - A[a + 2]) > 12; const G_ = far ? o => A[a + o] : L; c.pos.set(G_(0), G_(1), G_(2)); c.quat.set(A[a + 3], A[a + 4], A[a + 5], A[a + 6]).slerp(q2.set(B[b + 3], B[b + 4], B[b + 5], B[b + 6]), far ? 0 : k);
      c.steerA = L(7); c.heave = L(8); c.pitch = L(9); c.roll = L(10); for (let j = 0; j < 4; j++) c.wy[j] = L(11 + j); c.vx = L(15); c.vz = L(16); c.rpm = L(17); c.thr = L(18); c.brk = L(19); c.gear = A[a + 20]; const fl = A[a + 21]; c.nitroOn = !!(fl & 1); c.hb = !!(fl & 2); c.sp = Math.hypot(c.vx, c.vz); const F = V3(0, 0, 1).applyQuaternion(c.quat); c.yaw = Math.atan2(F.x, F.z); c.r = 0; c.ax = c.ay = 0; c.hit = 0; c.scrape = 0; c.shiftT = 0; c.pop = 0; c.ground = true; c.events.length = 0; c.maxSlip = 0;
      c.tr.locate(c.pos.x, c.pos.z, undefined, c.L); const rx = -Math.cos(c.yaw), rz = Math.sin(c.yaw); c.wh.forEach((w, j) => { w.st = j < 2 ? c.steerA : 0; w.w = L(j < 2 ? 22 : 23); w.slip = L(24 + j); c.maxSlip = Math.max(c.maxSlip, w.slip); w.px = c.pos.x + F.x * w.z - rx * w.x; w.pz = c.pos.z + F.z * w.z - rz * w.x; w.y = c.gnd(w.px, w.pz, w); }); });
  }
  save(cars) { return cars.map(c => { const o = {}; for (const k in c) if (typeof c[k] === 'number' || typeof c[k] === 'boolean') o[k] = c[k]; return { o, p: c.pos.clone(), q: c.quat.clone(), L: { ...c.L }, wy: [...c.wy], w: c.wh.map(w => ({ ...w })) }; }); }
  load(cars, S) { cars.forEach((c, i) => { const s = S[i]; Object.assign(c, s.o); c.pos.copy(s.p); c.quat.copy(s.q); Object.assign(c.L, s.L); c.wy = s.wy; c.wh.forEach((w, j) => Object.assign(w, s.w[j])); }); }
};
// Tanıtım çekimi: [kamera başı, sonu, bakış başı, sonu, fov] ; noktalar [s, yanal, yükseklik]
G.introShots = tr => { const b = (tr.s[tr.W(tr.bridge[0])] + tr.s[tr.W(tr.bridge[1])]) / 2, g = tr.s[tr.start]; const p = ([s, l, h]) => { const v = tr.at_s((s + tr.len * 2) % tr.len, clamp(l, -60, 60), V3()); v.y += h; return v; };
  return [[[b - 210, 34, 20], [b - 120, 20, 9], [b, 0, 14], [b + 40, 0, 10], 52], [[1960, 8, 3.2], [2060, 11, 10], [2140, 0, 1], [2230, -20, 34], 58], [[g - 92, 5.4, .55], [g - 40, 5.4, .8], [g - 60, 0, .7], [g + 30, 0, 3], 50]].map(a => [...a.slice(0, 4).map(p), a[4]]); };
G.firework = (fx, x, y, z) => { const h = Math.random() * 6.28, c = [6 + 6 * Math.sin(h), 6 + 6 * Math.sin(h + 2.1), 6 + 6 * Math.sin(h + 4.2)]; for (let i = 0; i < 110; i++) { const u = Math.random() * 2 - 1, a = Math.random() * 6.283, s = Math.sqrt(1 - u * u), v = 13 + Math.random() * 4; fx.add(2, x, y, z, Math.cos(a) * s * v, u * v + 5, Math.sin(a) * s * v, .10, 0, 1.1 + Math.random() * .8, ...c, 1); } };
