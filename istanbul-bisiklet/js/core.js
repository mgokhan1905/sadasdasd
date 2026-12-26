// Veri yükleme, zemin/yol/bina sorguları, ortak yardımcılar
import * as THREE from 'three';
export const G = { time: { value: 0 }, night: { value: 0 }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() },
  zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, cloud: { value: .5 }, cloudCol: { value: new THREE.Color() },
  ground: { value: null }, noise: { value: null }, fogD: { value: 1 / 9000 }, player: { value: new THREE.Vector3() }, treeR: { value: 130 }, wet: { value: 0 }, rain: { value: 0 } };
// Karaköy: yerel metre düzlemi, x doğu, z güney
export const LON0 = 28.9765, LAT0 = 41.0235, MX = 111320 * Math.cos(LAT0 * Math.PI / 180), MZ = 111132, ll = (lo, la) => [(lo - LON0) * MX, -(la - LAT0) * MZ];
export const GA = { x: -2400, z: -2400, w: 6400, h: 4800 };   // zemin maskesinin kapsadığı alan
export const DROP = .22;                       // arazi, yol yüzeyinin bu kadar altında çizilir
export const D = {};
const raw = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Int16Array(u.buffer); };
export const rnd = seed => { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const key = (i, j) => (i + 2000) * 4096 + (j + 2000);
export class Hash {
  constructor(s) { this.s = s; this.m = new Map(); }
  put(k, v) { const a = this.m.get(k); a ? a.push(v) : this.m.set(k, [v]); }
  box(x0, z0, x1, z1, v) { const s = this.s; for (let i = Math.floor(x0 / s); i <= Math.floor(x1 / s); i++) for (let j = Math.floor(z0 / s); j <= Math.floor(z1 / s); j++) this.put(key(i, j), v); }
  at(x, z) { return this.m.get(key(Math.floor(x / this.s), Math.floor(z / this.s))) || none; }
  near(x, z, r) { const s = this.s, o = new Set(); for (let i = Math.floor((x - r) / s); i <= Math.floor((x + r) / s); i++) for (let j = Math.floor((z - r) / s); j <= Math.floor((z + r) / s); j++) { const a = this.m.get(key(i, j)); if (a) for (const v of a) o.add(v); } return o; }
}
const none = [];
export async function load(progress) {
  const files = ['terrain', 'roads', 'buildings', 'props', 'coast', 'far', 'facades'], out = {}; let done = 0;
  const tick = t => progress(++done / 8 * .45, t);
  await Promise.all([...files.map(async f => { const r = await fetch(`data/${f}.json`); if (!r.ok) throw Error(f + ' yüklenemedi (' + r.status + ')'); out[f] = await r.json(); tick('Harita verisi iniyor'); }),
    new Promise((ok, no) => { const im = new Image(); im.onload = () => { D.img = im; tick('Harita verisi iniyor'); ok(); }; im.onerror = () => no(Error('ground.png yüklenemedi')); im.src = 'data/ground.png'; })]);
  const t = out.terrain; D.T = { ...t, h_: t.h, h: raw(t.data) }; D.coast = out.coast; D.props = out.props; D.trees = raw(out.props.trees); D.fac = out.facades; D.meta = out.buildings.meta; const u8 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)); D.cati = u8(out.buildings.cati); D.far = { d: raw(out.far.data), c: u8(out.far.cati), n: out.far.n }; D.inner = out.props.inner;
  // zemin maskesi
  const c = document.createElement('canvas'); c.width = D.img.width / 2 | 0; c.height = D.img.height / 2 | 0; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(D.img, 0, 0, c.width, c.height);
  const px = x.getImageData(0, 0, c.width, c.height).data; D.mw = c.width; D.mh = c.height; D.mask = new Uint8Array(c.width * c.height * 2); for (let i = 0, n = c.width * c.height; i < n; i++) { D.mask[i * 2] = px[i * 4]; D.mask[i * 2 + 1] = px[i * 4 + 1]; }
  c.width = 1;
  // yollar
  const R = out.roads, a = raw(R.data), E = D.edges = []; D.names = R.names; D.adj = Array.from({ length: R.nodes }, () => []); D.segs = new Hash(24); D.cls = R.cls;
  for (let i = 0; i < a.length;) {
    const n = a[i], p = new Float32Array(n * 3), e = { id: E.length, c: R.cls[a[i + 1]], w: a[i + 2] / 10, sw: a[i + 3] / 10, ow: a[i + 4] & 1, br: a[i + 4] & 2, su: a[i + 4] >> 2 & 7, lit: a[i + 4] >> 5 & 1, name: a[i + 5] >= 0 ? R.names[a[i + 5]] : '', a: a[i + 6] | a[i + 7] << 15, b: a[i + 8] | a[i + 9] << 15, p, n, s: new Float32Array(n) };
    for (let k = 0, q = i + 10; k < n; k++, q += 3) { p[k * 3] = a[q] / 10; p[k * 3 + 1] = a[q + 2] / 20; p[k * 3 + 2] = a[q + 1] / 10; if (k) e.s[k] = e.s[k - 1] + Math.hypot(p[k * 3] - p[k * 3 - 3], p[k * 3 + 2] - p[k * 3 - 1]); }
    e.L = e.s[n - 1]; E.push(e); D.adj[e.a].push(e); D.adj[e.b].push(e); i += 10 + n * 3;
    const m = e.w / 2 + e.sw + 1; for (let k = 0; k < n - 1; k++) { const X = p[k * 3], Z = p[k * 3 + 2], X2 = p[k * 3 + 3], Z2 = p[k * 3 + 5]; D.segs.box(Math.min(X, X2) - m, Math.min(Z, Z2) - m, Math.max(X, X2) + m, Math.max(Z, Z2) + m, e.id * 256 + k); }
  }
  // binalar
  const b = raw(out.buildings.data), B = D.blds = []; D.bh = new Hash(32);
  for (let i = 0; i < b.length;) {
    const n = b[i], p = new Float32Array(n * 2); let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, ar = 0;
    for (let k = 0; k < n * 2; k += 2) { const X = p[k] = b[i + 5 + k] / 10, Z = p[k + 1] = b[i + 6 + k] / 10; x0 = Math.min(x0, X); x1 = Math.max(x1, X); z0 = Math.min(z0, Z); z1 = Math.max(z1, Z); }
    for (let k = 0; k < n; k++) { const l = (k + 1) % n; ar += p[k * 2] * p[l * 2 + 1] - p[l * 2] * p[k * 2 + 1]; }
    if (ar < 0) for (let k = 0; k < n >> 1; k++) { const l = n - 1 - k; for (const o of [0, 1]) { const t = p[k * 2 + o]; p[k * 2 + o] = p[l * 2 + o]; p[l * 2 + o] = t; } }
    const o = { id: B.length, p, n, t: b[i + 1], h: b[i + 2] / 20, y0: b[i + 3] / 20, y1: b[i + 4] / 20, x0, z0, x1, z1, area: Math.abs(ar) / 2, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2 };
    B.push(o); D.bh.box(x0, z0, x1, z1, o); i += 5 + n * 2;
  }
}
export function H(x, z) {
  const T = D.T, u = clamp((x - T.x0) / T.cell, 0, T.w - 1.001), v = clamp((z - T.z0) / T.cell, 0, T.h_ - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, h = D.T.h, o = j * T.w + i, p = h[o], q = h[o + 1], r = h[o + T.w], s = h[o + T.w + 1];
  return .05 * (a + b <= 1 ? p + (q - p) * a + (r - p) * b : s + (r - s) * (1 - a) + (q - s) * (1 - b));
}
// >0 kara, <0 deniz (metre)
export function shore(x, z) { const T = D.T, u = clamp((x - T.x0) / 4 - .5, 0, D.mw - 2), v = clamp((z - T.z0) / 4 - .5, 0, D.mh - 2), i = u | 0, j = v | 0, a = u - i, b = v - j, m = D.mask, o = (j * D.mw + i) * 2, w = D.mw * 2; return ((m[o] * (1 - a) + m[o + 2] * a) * (1 - b) + (m[o + w] * (1 - a) + m[o + w + 2] * a) * b - 127) / 127 * 40; }
export function segPoint(x, z, id) { const e = D.edges[id >> 8], k = (id & 255) * 3, p = e.p, dx = p[k + 3] - p[k], dz = p[k + 5] - p[k + 2], t = clamp(((x - p[k]) * dx + (z - p[k + 2]) * dz) / (dx * dx + dz * dz || 1), 0, 1), qx = p[k] + dx * t - x, qz = p[k + 2] + dz * t - z; return { e, k: id & 255, t, d: Math.hypot(qx, qz), y: p[k + 1] + (p[k + 4] - p[k + 1]) * t }; }
export function roadAt(x, z, y = 1e9, extra = 0) {
  let best = null, bs = 1e9; for (const id of D.segs.at(x, z)) { const q = segPoint(x, z, id); if (q.e.br && q.y > y + 1.6) continue; const lim = q.e.w / 2 + q.e.sw + extra; if (q.d > lim) continue; const s = q.d - q.e.w / 2 - (q.e.br && y < 1e8 && Math.abs(q.y - y) < 2.5 ? 50 : 0); if (s < bs) { bs = s; best = q; } } return best;
}
export function nearestRoad(x, z, r = 60, ok = () => 1) { let b = null; for (const id of D.segs.near(x, z, r)) { const q = segPoint(x, z, id); if ((!b || q.d < b.d) && ok(q.e)) b = q; } return b; }
export function edgePoint(e, s, out) { let k = 0; const S = e.s; let lo = 0, hi = e.n - 2; while (lo < hi) { k = lo + hi + 1 >> 1; if (S[k] <= s) lo = k; else hi = k - 1; } k = lo; const t = clamp((s - S[k]) / (S[k + 1] - S[k] || 1), 0, 1), p = e.p, q = k * 3; out.dx = (p[q + 3] - p[q]) / (S[k + 1] - S[k] || 1); out.dz = (p[q + 5] - p[q + 2]) / (S[k + 1] - S[k] || 1); out.x = lerp(p[q], p[q + 3], t); out.y = lerp(p[q + 1], p[q + 4], t); out.z = lerp(p[q + 2], p[q + 5], t); out.g = (p[q + 4] - p[q + 1]) / (S[k + 1] - S[k] || 1); return out; }
export function inside(b, x, z) { if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) return false; let c = false; const p = b.p; for (let i = 0, j = b.n - 1; i < b.n; j = i++) { const xi = p[i * 2], zi = p[i * 2 + 1], xj = p[j * 2], zj = p[j * 2 + 1]; if (zi > z !== zj > z && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; }
export const bldAt = (x, z) => { for (const b of D.bh.at(x, z)) if (inside(b, x, z)) return b; return null; };
// --- dokular
export function tex(size, fn, rep = true, strength = 2) {
  const col = new Uint8Array(size * size * 4), nor = new Uint8Array(size * size * 4), h = new Float32Array(size * size);
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) { const c = fn(x / size, y / size, x, y); col[i * 4] = clamp(c[0] * 255, 0, 255); col[i * 4 + 1] = clamp(c[1] * 255, 0, 255); col[i * 4 + 2] = clamp(c[2] * 255, 0, 255); col[i * 4 + 3] = 255; h[i] = c[3]; }
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) { const dx = (h[y * size + (x + 1) % size] - h[y * size + (x + size - 1) % size]) * strength, dy = (h[(y + 1) % size * size + x] - h[(y + size - 1) % size * size + x]) * strength, l = 1 / Math.hypot(dx, dy, 1); nor[i * 4] = 127.5 - dx * l * 127; nor[i * 4 + 1] = 127.5 - dy * l * 127; nor[i * 4 + 2] = 127.5 + l * 127; nor[i * 4 + 3] = clamp(h[i] * 255, 0, 255); }
  return [col, nor].map((d, k) => { const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (!k) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; });
}
const perm = (() => { const r = rnd(5), a = new Float32Array(65536); for (let i = 0; i < 65536; i++) a[i] = r(); return a; })();
export function vnoise(x, y, p) { const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const f = (u, v) => perm[(((u % p) + p) % p) * 251 + (((v % p) + p) % p) * 773 & 65535]; return lerp(lerp(f(i, j), f(i + 1, j), a), lerp(f(i, j + 1), f(i + 1, j + 1), a), b); }
export function fbm(u, v, p, o = 4) { let s = 0, a = .5, t = 0; for (let k = 0; k < o; k++) { s += a * vnoise(u * p + k * 7, v * p + k * 3, p); t += a; a *= .55; p *= 2; } return s / t; }
