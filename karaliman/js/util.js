// Ortak durum, matematik, çarpışma ızgarası ve geometri kurucu
import * as THREE from '../vendor/three.module.min.js';
export { THREE };

// Tüm modüllerin paylaştığı oyun durumu
export const G = {
  t: 0, dt: 0, hour: 21.5, night: 1, rain: 0, wet: 0, rainTarget: 0,
  cars: [], people: [], pickups: [], fx: null, money: 150,
  settings: { quality: 'orta', sens: 1, vol: 0.8, music: 0.7, diff: 1, invert: false },
};

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const wrap = a => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
export const dampAng = (a, b, k, dt) => a + wrap(b - a) * (1 - Math.exp(-k * dt));
export const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export function rng(seed) {
  let s = seed >>> 0;
  const r = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.range = (a, b) => a + r() * (b - a);
  r.int = (a, b) => Math.floor(a + r() * (b - a + 1));
  r.pick = arr => arr[Math.floor(r() * arr.length)];
  return r;
}
export const R = rng(Date.now());
const _c = new THREE.Color();
export const lin = hex => { _c.setHex(hex); return [_c.r, _c.g, _c.b]; };

// ---------- Durağan çarpışma dünyası (eksen hizalı kutular, hash ızgara) ----------
const CELL = 20, grid = new Map();
const key = (i, j) => (i + 500) * 2000 + (j + 500);
let stamp = 0;
export const Solid = {
  all: [],
  // Döndürülmüş yapı kurulurken don = {x, z, a}: kutu o çerçevede verilir, eğik kutu (o) olarak saklanır
  add(x0, z0, x1, z1, top, o = {}) {
    const b = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y0: o.y0 || 0, top, s: 0, ...o };
    if (don.on) { const mx = (b.x0 + b.x1) / 2, mz = (b.z0 + b.z1) / 2, hx = (b.x1 - b.x0) / 2, hz = (b.z1 - b.z0) / 2, c = don.c, s = don.s, cx = don.x + mx * c + mz * s, cz = don.z - mx * s + mz * c, ex = Math.abs(c) * hx + Math.abs(s) * hz, ez = Math.abs(s) * hx + Math.abs(c) * hz; b.o = { cx, cz, c, s, hx, hz }; b.x0 = cx - ex; b.x1 = cx + ex; b.z0 = cz - ez; b.z1 = cz + ez; }
    this.all.push(b);
    for (let i = Math.floor(b.x0 / CELL); i <= Math.floor(b.x1 / CELL); i++)
      for (let j = Math.floor(b.z0 / CELL); j <= Math.floor(b.z1 / CELL); j++) {
        const k = key(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(b);
      }
    return b;
  },
  remove(b) {
    b.dead = true;
    for (let i = Math.floor(b.x0 / CELL); i <= Math.floor(b.x1 / CELL); i++)
      for (let j = Math.floor(b.z0 / CELL); j <= Math.floor(b.z1 / CELL); j++) {
        const l = grid.get(key(i, j)); const n = l ? l.indexOf(b) : -1; if (n >= 0) l.splice(n, 1);
      }
  },
  near(x, z, r, out = []) {
    out.length = 0; stamp++;
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++)
      for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) {
        const l = grid.get(key(i, j)); if (!l) continue;
        for (const b of l) if (b.s !== stamp) { b.s = stamp; if (x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1 && (!b.o || egikte(b.o, x, z, r))) out.push(b); }
      }
    return out;
  },
  // Daireyi kutulardan dışarı iter; temas varsa {nx,nz,d,b} döner
  push(p, r, y = 0, step = 0.35) {
    let hit = null;
    for (const b of this.near(p.x, p.z, r, _near)) {
      if (b.top <= y + step || b.y0 > y + 1.7) continue;
      if (b.o) { const h = egikIt(b.o, p, r); if (h && (!hit || h.d > hit.d)) hit = { ...h, b }; continue; }
      const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1);
      let dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
      if (d >= r) continue;
      let nx, nz, dep;
      if (d > 1e-4) { nx = dx / d; nz = dz / d; dep = r - d; }
      else {
        const l = p.x - b.x0, rr = b.x1 - p.x, t = p.z - b.z0, bb = b.z1 - p.z, m = Math.min(l, rr, t, bb);
        nx = m === l ? -1 : m === rr ? 1 : 0; nz = nx ? 0 : m === t ? -1 : 1; dep = m + r;
      }
      p.x += nx * dep; p.z += nz * dep;
      if (!hit || dep > hit.d) hit = { nx, nz, d: dep, b };
    }
    if (p.z > 900 || p.z < -1000) G.kiyi?.(p, r); else if (p.x > 515 || p.x < -515 || p.z < -380) return G.kirKiyi?.(p, r) || hit; return hit;
  },
  topAt(x, z, y) { // ayağın altındaki en yüksek kutu
    let h = -1e9; for (const b of this.near(x, z, 0.2, _near2)) if (b.top <= y + 0.36 && b.top > h) h = b.top; return h;
  },
  // Işın: en yakın kesişme {t, b, n}
  ray(o, d, max, ignoreLow = 0) {
    let best = null, bt = max; stamp++;
    let i = Math.floor(o.x / CELL), j = Math.floor(o.z / CELL);
    const si = Math.sign(d.x), sj = Math.sign(d.z);
    let tx = si ? ((si > 0 ? (i + 1) * CELL : i * CELL) - o.x) / d.x : 1e9, tz = sj ? ((sj > 0 ? (j + 1) * CELL : j * CELL) - o.z) / d.z : 1e9;
    const dx = si ? CELL / Math.abs(d.x) : 1e9, dz = sj ? CELL / Math.abs(d.z) : 1e9;
    let t = 0;
    while (t < bt) {
      const l = grid.get(key(i, j));
      if (l) for (const b of l) {
        if (b.s === stamp || b.thin || b.top < ignoreLow) continue; b.s = stamp;
        const r = slab(o, d, b, bt); if (r) { bt = r.t; best = { t: bt, b, n: r.n }; }
      }
      if (tx < tz) { t = tx; tx += dx; i += si; } else { t = tz; tz += dz; j += sj; }
    }
    return best;
  },
  los(a, b) { const d = V(b.x - a.x, b.y - a.y, b.z - a.z), l = d.length(); return !this.ray(a, d.divideScalar(l || 1), l - 0.2); },
};
const _near = [], _near2 = [];
// Yapı döndürme çerçevesi: yerel (x, z) -> dünya
export const don = { on: 0, x: 0, z: 0, a: 0, c: 1, s: 0 };
export function dondur(x, z, a, f) { Object.assign(don, { on: 1, x, z, a, c: Math.cos(a), s: Math.sin(a) }); try { return f(); } finally { don.on = 0; } }
export const donXZ = (x, z) => [don.x + x * don.c + z * don.s, don.z - x * don.s + z * don.c];
const egikte = (o, x, z, r) => { const dx = x - o.cx, dz = z - o.cz; return Math.abs(dx * o.c - dz * o.s) < o.hx + r && Math.abs(dx * o.s + dz * o.c) < o.hz + r; };
function egikIt(o, p, r) { const dx = p.x - o.cx, dz = p.z - o.cz, u = dx * o.c - dz * o.s, v = dx * o.s + dz * o.c, cu = clamp(u, -o.hx, o.hx), cv = clamp(v, -o.hz, o.hz); let nu = u - cu, nv = v - cv, d = Math.hypot(nu, nv), dep; if (d >= r) return null; if (d > 1e-4) { nu /= d; nv /= d; dep = r - d; } else { const e = o.hx - Math.abs(u), f = o.hz - Math.abs(v); if (e < f) { nu = Math.sign(u) || 1; nv = 0; dep = e + r; } else { nu = 0; nv = Math.sign(v) || 1; dep = f + r; } } const nx = nu * o.c + nv * o.s, nz = -nu * o.s + nv * o.c; p.x += nx * dep; p.z += nz * dep; return { nx, nz, d: dep }; }
function slab(o, d, b, max) {
  if (b.o) { const q = b.o, dx = o.x - q.cx, dz = o.z - q.cz, r = slab({ x: dx * q.c - dz * q.s, y: o.y, z: dx * q.s + dz * q.c }, { x: d.x * q.c - d.z * q.s, y: d.y, z: d.x * q.s + d.z * q.c }, { x0: -q.hx, x1: q.hx, z0: -q.hz, z1: q.hz, y0: b.y0, top: b.top }, max); if (r) r.n.set(r.n.x * q.c + r.n.z * q.s, r.n.y, -r.n.x * q.s + r.n.z * q.c); return r; }
  let t0 = 0, t1 = max, ax = 0, sg = 0;
  const f = (oo, dd, lo, hi, a) => {
    if (Math.abs(dd) < 1e-8) return oo > lo && oo < hi;
    let u = (lo - oo) / dd, v = (hi - oo) / dd, s = -1; if (u > v) { [u, v] = [v, u]; s = 1; }
    if (u > t0) { t0 = u; ax = a; sg = s; } if (v < t1) t1 = v; return t0 <= t1;
  };
  if (!f(o.x, d.x, b.x0, b.x1, 0) || !f(o.y, d.y, b.y0, b.top, 1) || !f(o.z, d.z, b.z0, b.z1, 2) || t0 <= 0) return null;
  return { t: t0, n: V(ax === 0 ? sg : 0, ax === 1 ? sg : 0, ax === 2 ? sg : 0) };
}

// ---------- Geometri kurucu: konum, normal, uv, renk ve vec4 'ext' ----------
export class GeoB {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.e = []; }
  tri(a, b, c, col, ext = [0, 0, 0, 0], uv) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    [a, b, c].forEach((q, i) => { this.p.push(q[0], q[1], q[2]); this.n.push(nx, ny, nz); uv ? this.u.push(uv[i][0], uv[i][1]) : this.u.push(0, 0); this.c.push(...col); this.e.push(...ext); });
  }
  quad(a, b, c, d, col, ext, uv = [[0, 0], [1, 0], [1, 1], [0, 1]]) { this.tri(a, b, c, col, ext, [uv[0], uv[1], uv[2]]); this.tri(a, c, d, col, ext, [uv[0], uv[2], uv[3]]); }
  // Kutu: merkez x,z; taban y. opt.side/top ile farklı ext; cw/ch pencere hücresi ölçüsü
  box(x, y, z, sx, sy, sz, col, ext = [0, 0, 0, 0], o = {}) {
    const hx = sx / 2, hz = sz / 2, a = o.rot || 0, ca = Math.cos(a), sa = Math.sin(a), cw = o.cw || 1, ch = o.ch || 1;
    const P = (px, py, pz) => [x + px * ca + pz * sa, y + py, z - px * sa + pz * ca];
    const tc = o.top || col, te = o.topExt || (ext[0] === 5 || ext[0] === 6 || ext[0] > 7 || ext[3] ? ext : [0, ext[1], 0, 0]);
    const nu = w => o.cw ? Math.max(1, Math.round(w / cw)) : w, nv = o.ch ? Math.max(1, Math.round(sy / ch)) : sy, v0 = o.v0 || 0;
    const uv = w => [[0, v0], [nu(w), v0], [nu(w), v0 + nv], [0, v0 + nv]], sk = o.skip || '';
    if (!sk.includes('s')) this.quad(P(-hx, 0, hz), P(hx, 0, hz), P(hx, sy, hz), P(-hx, sy, hz), col, ext, uv(sx));
    if (!sk.includes('n')) this.quad(P(hx, 0, -hz), P(-hx, 0, -hz), P(-hx, sy, -hz), P(hx, sy, -hz), col, ext, uv(sx));
    if (!sk.includes('e')) this.quad(P(hx, 0, hz), P(hx, 0, -hz), P(hx, sy, -hz), P(hx, sy, hz), col, ext, uv(sz));
    if (!sk.includes('w')) this.quad(P(-hx, 0, -hz), P(-hx, 0, hz), P(-hx, sy, hz), P(-hx, sy, -hz), col, ext, uv(sz));
    if (!sk.includes('t')) this.quad(P(-hx, sy, hz), P(hx, sy, hz), P(hx, sy, -hz), P(-hx, sy, -hz), tc, te, [[0, 0], [sx, 0], [sx, sz], [0, sz]]);
    if (o.bot) this.quad(P(-hx, 0, -hz), P(hx, 0, -hz), P(hx, 0, hz), P(-hx, 0, hz), col, te);
    return this;
  }
  cyl(x, y, z, r0, r1, h, n, col, ext = [0, 0, 0, 0], cap = true) {
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.28319, b = (i + 1) / n * 6.28319;
      const A = [x + Math.sin(a) * r0, y, z + Math.cos(a) * r0], B = [x + Math.sin(b) * r0, y, z + Math.cos(b) * r0], C = [x + Math.sin(b) * r1, y + h, z + Math.cos(b) * r1], D = [x + Math.sin(a) * r1, y + h, z + Math.cos(a) * r1];
      this.quad(A, B, C, D, col, ext); if (cap && r1 > 0.01) this.tri(D, C, [x, y + h, z], col, ext);
    }
    return this;
  }
  // Yatay eksen (x) boyunca disk/silindir — tekerlek, far
  cylAx(x, y, z, r, len, n, col, ext, ax = 'x') {
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.28319, b = (i + 1) / n * 6.28319, h = len / 2;
      const P = (s, an) => ax === 'x' ? [x + s, y + Math.cos(an) * r, z + Math.sin(an) * r] : [x + Math.sin(an) * r, y + Math.cos(an) * r, z + s];
      const Q = s => ax === 'x' ? [x + s, y, z] : [x, y, z + s];
      if (ax === 'x') { this.quad(P(h, a), P(-h, a), P(-h, b), P(h, b), col, ext); this.tri(Q(h), P(h, a), P(h, b), col, ext); this.tri(Q(-h), P(-h, b), P(-h, a), col, ext); }
      else { this.quad(P(-h, a), P(h, a), P(h, b), P(-h, b), col, ext); this.tri(Q(h), P(h, b), P(h, a), col, ext); this.tri(Q(-h), P(-h, a), P(-h, b), col, ext); }
    }
    return this;
  }
  beam(a, b, w, col, ext) { // iki nokta arasında ince kiriş
    const A = V(...a), B = V(...b), d = B.clone().sub(A).normalize(), s = V().crossVectors(d, Math.abs(d.y) > .95 ? V(1, 0, 0) : V(0, 1, 0)).normalize().multiplyScalar(w / 2), t = V().crossVectors(s, d).normalize().multiplyScalar(w / 2);
    const c = (P, i, j) => [P.x + s.x * i + t.x * j, P.y + s.y * i + t.y * j, P.z + s.z * i + t.z * j];
    const k = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) { const [m, n] = [k[i], k[(i + 1) % 4]]; this.quad(c(A, ...n), c(A, ...m), c(B, ...m), c(B, ...n), col, ext); }
    this.quad(c(A, -1, -1), c(A, 1, -1), c(A, 1, 1), c(A, -1, 1), col, ext); this.quad(c(B, -1, 1), c(B, 1, 1), c(B, 1, -1), c(B, -1, -1), col, ext);
    return this;
  }
  // Çerçevede kurulan parçayı döndürüp hedefe ekler
  kat(q) { const { x, z, c, s } = don; for (let i = 0; i < q.p.length; i += 3) { const a = q.p[i], b = q.p[i + 2], n = q.n[i], m = q.n[i + 2]; this.p.push(x + a * c + b * s, q.p[i + 1], z - a * s + b * c); this.n.push(n * c + m * s, q.n[i + 1], -n * s + m * c); } for (const k of 'uce') for (const v of q[k]) this[k].push(v); return this; }
  build(crease = 0) {
    const g = new THREE.BufferGeometry();
    if (crease) this.creased(crease, this.grid);
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('ext', new THREE.Float32BufferAttribute(this.e, 4));
    g.computeBoundingSphere(); return g;
  }
  creased(deg, q0 = 500) { // belirli açıdan küçük kenarları yumuşat
    const m = new Map(), cs = Math.cos(deg * Math.PI / 180), n0 = this.n.slice(), N = this.p.length / 3;
    const k = i => Math.round(this.p[i * 3] * q0) + "_" + Math.round(this.p[i * 3 + 1] * q0) + "_" + Math.round(this.p[i * 3 + 2] * q0);
    for (let i = 0; i < N; i++) { const q = k(i); m.has(q) ? m.get(q).push(i) : m.set(q, [i]); }
    for (const l of m.values()) for (const i of l) {
      let x = 0, y = 0, z = 0;
      for (const j of l) if (n0[i * 3] * n0[j * 3] + n0[i * 3 + 1] * n0[j * 3 + 1] + n0[i * 3 + 2] * n0[j * 3 + 2] > cs) { x += n0[j * 3]; y += n0[j * 3 + 1]; z += n0[j * 3 + 2]; }
      const L = Math.hypot(x, y, z) || 1; this.n[i * 3] = x / L; this.n[i * 3 + 1] = y / L; this.n[i * 3 + 2] = z / L;
    }
  }
}

export const NOISE = /* glsl */`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}
`;
