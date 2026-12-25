// Görükle haritası: sokak ağı, yapı adaları, kaldırımlar, şeritler ve yol bulma (yalnız hesap)
import { G, V, clamp, R } from './util.js';
import D from './gorukle.js';
import { kirda, kirYol } from './kiyi.js';

const c = v => v / 100, cift = L => { const o = []; for (let i = 0; i < L.length; i += 2) o.push([c(L[i]), c(L[i + 1])]); return o; };
export const SEMT = ['rihtim', 'dumanli', 'neonluk', 'camlitepe', 'eskicarsi'];
export const DIST = {
  rihtim: { ad: 'Göl Kıyısı', renk: '#3f8f9b' }, dumanli: { ad: 'Sanayi', renk: '#b5793a' },
  neonluk: { ad: 'Atatürk Caddesi', renk: '#c23b6b' }, camlitepe: { ad: 'Çamlıca', renk: '#5d8a4e' }, eskicarsi: { ad: 'Eski Köy', renk: '#c9a34a' },
};
export function districtAt(x, z) { return z > 232 ? 'rihtim' : x > 95 && z < -150 ? 'camlitepe' : x < -170 && z < -128 ? 'eskicarsi' : x < -215 ? 'dumanli' : 'neonluk'; }

// ---------- Sokak ağı ----------  düğüm: {x, z, e: [kenar]}, kenar: P noktaları a'dan b'ye, L birikimli uzunluk
export const N = D.N.map(([x, z], i) => ({ i, x: c(x), z: c(z), e: [] }));
export const E = D.E.map(([a, b, hw, tek, ad, cls, t0, t1, p], i) => { const P = cift(p), L = [0]; for (let k = 1; k < P.length; k++) L.push(L[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1])); const e = { i, a, b, hw: c(hw), tek, ad: D.A[ad], cls, t0: c(t0), t1: c(t1), P, L, len: L[L.length - 1], kapi: cls === 5, ana: cls < 2 }; N[a].e.push(e); if (b !== a) N[b].e.push(e); return e; });
const HC = 16, hs = new Map(), hk = (i, j) => (i + 200) * 1000 + j + 200;
for (const e of E) for (let k = 0; k < e.P.length - 1; k++) { const [x0, z0] = e.P[k], [x1, z1] = e.P[k + 1], n = Math.ceil((e.L[k + 1] - e.L[k]) / 8) || 1, g = new Set(); for (let q = 0; q <= n; q++) { const x = x0 + (x1 - x0) * q / n, z = z0 + (z1 - z0) * q / n; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) g.add(hk(Math.floor(x / HC) + a, Math.floor(z / HC) + b)); } for (const h of g) { if (!hs.has(h)) hs.set(h, []); hs.get(h).push(e, k); } }
const izd = (e, k, x, z, o) => { const A = e.P[k], B = e.P[k + 1], dx = B[0] - A[0], dz = B[1] - A[1], l = e.L[k + 1] - e.L[k] || 1, t = clamp(((x - A[0]) * dx + (z - A[1]) * dz) / (l * l), 0, 1), px = A[0] + dx * t, pz = A[1] + dz * t, d = Math.hypot(x - px, z - pz); if (d < o.d) { o.d = d; o.e = e; o.s = e.L[k] + l * t; o.x = px; o.z = pz; o.tx = dx / l; o.tz = dz / l; } };
// En yakın sokak: {e, s, d, x, z, tx, tz, y} — y: a→b yönünün sağında artı
export function sokak(x, z, uygun) { const o = { d: 1e9 }, L = uygun ? null : hs.get(hk(Math.floor(x / HC), Math.floor(z / HC))); if (L) for (let i = 0; i < L.length; i += 2) izd(L[i], L[i + 1], x, z, o); if (o.d > 15) for (const e of E) if (!uygun || uygun(e)) for (let k = 0; k < e.P.length - 1; k++) izd(e, k, x, z, o); o.y = (x - o.x) * -o.tz + (z - o.z) * o.tx; return o; }
export const at = (e, s) => { s = clamp(s, 0, e.len); let k = 0; while (k < e.L.length - 2 && e.L[k + 1] < s) k++; const l = e.L[k + 1] - e.L[k] || 1, t = (s - e.L[k]) / l, A = e.P[k], B = e.P[k + 1]; return { x: A[0] + (B[0] - A[0]) * t, z: A[1] + (B[1] - A[1]) * t, tx: (B[0] - A[0]) / l, tz: (B[1] - A[1]) / l }; };

// ---------- Asfalt haritası ----------  1 bayt/kare, 0.4 m: kaldırım yüksekliği ve eşya yerleşimi buradan okunur
const AX = -522, AZ = -388, AK = .4, AW = 2610, AH = 1824; let AM = null;
export function asfaltKur() { const k = document.createElement('canvas'); k.width = AW; k.height = AH; const x = k.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, AW, AH); x.setTransform(1 / AK, 0, 0, 1 / AK, -AX / AK, -AZ / AK); x.fillStyle = '#fff'; for (const f of D.F) { x.beginPath(); for (const h of f[6]) for (let i = 0; i < h.length; i += 2) i ? x.lineTo(c(h[i]), c(h[i + 1])) : x.moveTo(c(h[i]), c(h[i + 1])); x.closePath(); x.fill('evenodd'); } x.fillStyle = '#ff0'; for (const f of D.F) for (const [t, p] of f[4]) if (t === 2) { x.beginPath(); for (const h of p) { for (let i = 0; i < h.length; i += 2) i ? x.lineTo(c(h[i]), c(h[i + 1])) : x.moveTo(c(h[i]), c(h[i + 1])); x.closePath(); } x.fill('evenodd'); } AM = new Uint8Array(AW * AH); for (let y = 0; y < AH; y += 256) { const h = Math.min(256, AH - y), d = x.getImageData(0, y, AW, h).data; for (let i = 0; i < AW * h; i++) AM[y * AW + i] = d[i * 4] > 127 ? d[i * 4 + 2] < 128 ? 2 : 1 : 0; } }
const hucre = (x, z) => { const i = Math.floor((x - AX) / AK), j = Math.floor((z - AZ) / AK); return i >= 0 && j >= 0 && i < AW && j < AH ? AM[j * AW + i] : 1; };
export const asfalt = (x, z) => hucre(x, z) === 0, cimMi = (x, z) => hucre(x, z) === 2 && !trioda(x, z);
export const icinde = (b, x, z) => { let r = false; const P = b.kn; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) r = !r; return r; };
export const bos = (x, z, r) => !asfalt(x, z) && !asfalt(x + r, z) && !asfalt(x - r, z) && !asfalt(x, z + r) && !asfalt(x, z - r); // çevresinde asfalt yok

// ---------- Yapı adaları ve kaldırım halkaları ----------
export const blocks = D.F.map(([sm, tip, oran, , , w, kn], i) => { const Q = cift(kn[0]), l = cift(w), xs = Q.map(q => q[0]), zs = Q.map(q => q[1]), b = { i, id: 'a' + i, d: SEMT[sm], tip, oran, kn: Q, l, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), on: [] }; b.cx = (b.x0 + b.x1) / 2; b.cz = (b.z0 + b.z1) / 2; if (l.length > 2) { let al = 0; for (let k = 0; k < l.length; k++) { const p = l[k], q = l[(k + 1) % l.length]; al += p[0] * q[1] - q[0] * p[1]; } if (al < 0) l.reverse(); b.S = [0]; for (let k = 0; k < l.length; k++) { const p = l[k], q = l[(k + 1) % l.length]; b.S.push(b.S[k] + Math.hypot(q[0] - p[0], q[1] - p[1])); } b.L = b.S[l.length]; } return b; });
export const adalar = blocks.filter(b => b.L > 60); // yürünebilen adalar
// Halkada s noktası: a sokağa bakan yön, t yürüyüş yönü
export function halka(b, s) { s = ((s % b.L) + b.L) % b.L; let k = 0; while (k < b.l.length - 1 && b.S[k + 1] < s) k++; const p = b.l[k], q = b.l[(k + 1) % b.l.length], l = b.S[k + 1] - b.S[k] || 1, t = (s - b.S[k]) / l, tx = (q[0] - p[0]) / l, tz = (q[1] - p[1]) / l; return { x: p[0] + (q[0] - p[0]) * t, z: p[1] + (q[1] - p[1]) * t, tx, tz, a: Math.atan2(tz, -tx), k, s, b }; }
export function halkaS(b, x, z) { let m = 1e9, r = 0; for (let k = 0; k < b.l.length; k++) { const p = b.l[k], q = b.l[(k + 1) % b.l.length], dx = q[0] - p[0], dz = q[1] - p[1], l = b.S[k + 1] - b.S[k] || 1, t = clamp(((x - p[0]) * dx + (z - p[1]) * dz) / (l * l), 0, 1), d = Math.hypot(x - p[0] - dx * t, z - p[1] - dz * t); if (d < m) { m = d; r = b.S[k] + l * t; } } return [r, m]; }
// Kaldırımda yerel eksenli bir durak: at(u, v) sağa u, sokağa doğru v
const yerel = q => { const s = Math.sin(q.a), k = Math.cos(q.a); q.at = (u, v = 0) => ({ x: q.x + u * k + v * s, z: q.z - u * s + v * k }); return q; };
export const kaldirim = (b, s) => yerel(halka(b, s));
export const ada = (x, z, uy = adalar) => uy.reduce((m, b) => { const d = x < b.x0 ? b.x0 - x : x > b.x1 ? x - b.x1 : 0, e = z < b.z0 ? b.z0 - z : z > b.z1 ? z - b.z1 : 0; if (d + e > m[0] + 2) return m; const q = halkaS(b, x, z)[1]; return q < m[0] ? [q, b] : m; }, [1e9, null])[1];
export const yakinKaldirim = (x, z) => { const b = ada(x, z); return kaldirim(b, halkaS(b, x, z)[0]); };
// Oyuncunun çevresinde düz bir kaldırım parçası
export function kaldirimSec(p, r0, r1, uy, duz = 5) { const Y = adalar.filter(b => p.x > b.x0 - r1 && p.x < b.x1 + r1 && p.z > b.z0 - r1 && p.z < b.z1 + r1 && (!uy || uy(b))); if (!Y.length) return null; for (let k = 0; k < 70; k++) { const b = R.pick(Y), s = R() * b.L, q = halka(b, s), d = Math.hypot(q.x - p.x, q.z - p.z); if (d < r0 || d > r1) continue; const m = halka(b, s - duz), n = halka(b, s + duz); if (m.tx * q.tx + m.tz * q.tz < .97 || n.tx * q.tx + n.tz * q.tz < .97) continue; return yerel(q); } return null; }

// Trio Meydan: gerçek yeri haritanın 300 m dışında kalır; oraya en yakın ada ona ayrıldı
export const TRIO = { cx: 447, cz: 284, b: blocks.find(b => b.l.length > 2 && icinde(b, 440, 285)) };
// Trio'nun çukur avlusu: yol seviyesinin 4,4 m altı. Ana merdiven güneyde, dar merdiven iki pubın arasında
export const CUKUR = { d: 4.4, y: -4.25, delik: [[416, 250], [479.8, 250], [479.8, 270.6], [467.6, 290], [456, 290], [456, 304], [437, 304], [437, 290], [436, 290], [436, 300], [417, 300], [417, 290], [416, 290]] };
export function cukurY(x, z) { // çukurda zemin yüksekliği, dışında null
  if (x < 416 || x > 479.8 || z < 250 || z > 304) return null; const y = CUKUR.y;
  if (z < 264) return x > 435 && x < 438.4 ? .15 - 4.4 * clamp((z - 250.5) / 13, 0, 1) : y; if (z < 290) return z < 270.6 || x < 479.8 - (z - 270.6) * 12.2 / 19.4 ? y : null;
  if (x >= 437 && x <= 456) return y; if (z >= 300 || x < 417 || x > 436) return null; return x > 421 && x < 431 ? y + .44 * (z - 290) : y + .44 * Math.min(10, Math.floor(z - 290) + 1);
}
{ const [p, q] = TRIO.b ? D.F[TRIO.b.i][4].map(k => cift(k[1][0])) : [], u = p.findIndex(v => v[0] === 452.06), i = q.findIndex(v => v[0] === 452.69), j = q.findIndex(v => v[0] === 476.24), s = [...q.slice(i + 1), ...q.slice(0, j + 1)]; TRIO.ic = [...p.slice(0, u), ...s, ...p.slice(u + 2)]; } // adanın içi tek parça
export const GAGA = { x0: 370, x1: 393, z0: 293.5, z1: 311.5 }, gagada = (x, z) => x > GAGA.x0 && x < GAGA.x1 && z > GAGA.z0 && z < GAGA.z1; // Trio'nun karşısı
export function trioda(x, z) { const b = TRIO.b; return x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && icinde(b, x, z); }

// ---------- Özel yerler ----------  eski ada adları hikâyede kullanılmayı sürdürür
export const OZEL = Object.fromEntries(Object.entries(D.Y).map(([id, q]) => { const [x0, z0, x1, z1] = q.map(c), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; return [id, { id, x0, z0, x1, z1, cx, cz, d: districtAt(cx, cz), open: 1 }]; }));
export const DUKYER = Object.fromEntries(Object.entries(D.D).map(([k, q]) => [k, q.map(c)]));
export const EVLER = D.B.map(([x, z, a, w, d, fl, tip, ac, on]) => ({ x: c(x), z: c(z), a: a / 1000, w: c(w), d: c(d), fl, tip, ac, on })).map(e => trioda(e.x, e.z) || gagada(e.x, e.z) ? { ...e, tip: -1, on: 0 } : e); // Trio adasındaki evler kalkar, sıra numaraları bozulmaz
export const PARK = D.P.map(([ad, x, z, k]) => ({ ad, x: c(x), z: c(z), k }));
export const ham = D;
const EX = [-478, -392, -300, -214, -130, -42, 42, 130, 214, 300, 392, 478], EZ = [-350, -264, -176, -90, -4, 82, 168, 250, 330];
const kvB = {}; export const kv = (i, j) => { const k = i * 9 + j; if (kvB[k]) return kvB[k]; let m = 1e9, r = null; const x = EX[i] * .96, z = EZ[j] * .95; for (const n of N) { if (n.e.length < 3 || n.e.some(e => e.kapi || e.tek)) continue; const d = Math.hypot(n.x - x, n.z - z); if (d < m) { m = d; r = n; } } return kvB[k] = r; }; // hikâye rotaları: plandaki kavşağa en yakın gerçek kavşak
export const blok = id => { if (OZEL[id]) return OZEL[id]; const [i, j] = id.split(',').map(Number), x = (EX[i] + EX[i + 1]) / 2, z = (EZ[j] + EZ[j + 1]) / 2; return ada(x, z, adalar.filter(b => b.tip === 0 && b.on.length > 2)) || ada(x, z); };
export const kavsaklar = N.filter(n => n.e.length > 2 && !n.e.some(e => e.kapi));

// ---------- Şerit ----------  yön: 1 a→b, -1 b→a; sağdan gidilir
export function serit(e, yon) {
  const o = e.tek ? 0 : e.hw > 5.5 ? 2.8 : 2, L = e.len, s0 = (yon > 0 ? e.t0 : e.t1) + 1.5, s1 = Math.max(s0 + .5, L - (yon > 0 ? e.t1 : e.t0) - 1.2), son = yon > 0 ? e.b : e.a;
  const at2 = s => { const p = at(e, yon > 0 ? s : L - s), tx = p.tx * yon, tz = p.tz * yon; return { x: p.x - tz * o, z: p.z + tx * o, a: Math.atan2(tx, tz), tx, tz }; };
  return { e, yon, son, s0, s1, L, at: at2, prog(x, z) { const q = { d: 1e9 }; for (let k = 0; k < e.P.length - 1; k++) izd(e, k, x, z, q); return yon > 0 ? q.s : L - q.s; } };
}
export const cikis = (n, gelen) => { const o = []; for (const e of N[n].e) { if (e === gelen?.e || e.kapi) continue; if (e.a === n) o.push(serit(e, 1)); if (e.b === n && !e.tek) o.push(serit(e, -1)); } if (!o.length && gelen && !gelen.e.tek) o.push(serit(gelen.e, -gelen.yon)); return o; };
export const sonraki = l => { const o = cikis(l.son, l); if (!o.length) return null; const p = l.at(l.L), duz = o.map(q => { const r = q.at(0); return r.tx * p.tx + r.tz * p.tz; }), k = duz.indexOf(Math.max(...duz)); return duz[k] > .7 && R() < .55 ? o[k] : R.pick(o); };
export const rastgeleSerit = p => { for (let k = 0; k < 30; k++) { const e = R.pick(E); if (e.kapi || e.len - e.t0 - e.t1 < 14) continue; const m = at(e, e.len / 2); if (p && Math.hypot(m.x - p.x, m.z - p.z) > 210) continue; return serit(e, e.tek || R() < .5 ? 1 : -1); } return null; };
// Yol kenarı: verilen noktaya en yakın sokağın sağ kenarı {x, z, a}; ileri: yol boyunca kayma
export function yolda(p, ileri = 0, ek = 0, uy = e => !e.kapi) { const q = sokak(p.x, p.z, uy), e = q.e, yon = e.tek ? 1 : q.y >= 0 ? 1 : -1, l = serit(e, yon), s = clamp((yon > 0 ? q.s : e.len - q.s) + ileri, Math.min(l.s0 + 2, l.L / 2), Math.max(l.s1 - 2, l.L / 2)), r = l.at(s); r.x -= r.tz * ek; r.z += r.tx * ek; r.l = l; r.s = s; r.ad = e.ad; return r; }

// ---------- Işıklar ----------
export const isikli = new Set(); { const Y = N.filter(n => n.e.length >= 3 && n.e.filter(e => e.ana || e.tek).length >= 3 && !n.e.some(e => e.tek && e.len < 16 || e.kapi)); for (const n of Y) { const g = Y.find(m => m.isik && Math.hypot(m.x - n.x, m.z - n.z) < 34); n.isik = g ? g.isik : { k: n.i * 7 % 24 }; isikli.add(n); } }
export const phase = n => { const t = (G.t + n.isik.k) % 24; return t < 10 ? 0 : t < 12 ? 1 : t < 22 ? 2 : 3; };
export const eksen = (tx, tz) => Math.abs(tx) > Math.abs(tz) ? 1 : 0; // 1: doğu-batı

// ---------- Yol bulma ----------
export function nearestNode(p) { let b = null, m = 1e9; for (const n of N) { const d = Math.hypot(n.x - p.x, n.z - p.z); if (d < m) { m = d; b = n; } } return b; }
function sokakYol(a, b) { // uçlar sokağa oturur, arada en kısa yol; tek yöne ters girmek pahalıdır
  const A = sokak(a.x, a.z), B = sokak(b.x, b.z); const kis = (e, s0, s1) => { const o = [], d = s1 > s0 ? 1 : -1; for (let k = d > 0 ? 0 : e.L.length - 1; k >= 0 && k < e.L.length; k += d) if ((e.L[k] - s0) * d > .5 && (s1 - e.L[k]) * d > .5) o.push({ x: e.P[k][0], z: e.P[k][1] }); const u = at(e, s1); o.push({ x: u.x, z: u.z }); return o; };
  if (A.e === B.e && (!A.e.tek || B.s >= A.s - 6 || Math.abs(A.s - B.s) < 60)) return ince([{ x: A.x, z: A.z }, ...kis(A.e, A.s, B.s)], a);
  const M = N.map(() => 1e9), F = [], Q = [], kn = new Uint8Array(N.length), it = (n, d, f) => { if (d < M[n]) { M[n] = d; F[n] = f; Q.push([d, n]); } }; it(A.e.a, A.s * (A.e.tek ? 3 : 1), null); it(A.e.b, A.e.len - A.s, null);
  while (Q.length) { let k = 0; for (let i = 1; i < Q.length; i++) if (Q[i][0] < Q[k][0]) k = i; const [d, n] = Q[k]; Q[k] = Q[Q.length - 1]; Q.pop(); if (kn[n]) continue; kn[n] = 1; if (kn[B.e.a] && kn[B.e.b]) break; for (const e of N[n].e) { const ile = e.a === n; it(ile ? e.b : e.a, d + e.len * (e.tek && !ile ? 3 : 1), { n, e, ile }); } }
  let u = M[B.e.a] + B.s < M[B.e.b] + (B.e.len - B.s) * (B.e.tek ? 3 : 1) ? B.e.a : B.e.b; const Y = []; const bas = u; for (let f = F[u]; f; u = f.n, f = F[u]) Y.unshift(f); const ilk = u === A.e.a && (A.e.a !== A.e.b) ? 0 : A.e.len; const o = [{ x: A.x, z: A.z }, ...kis(A.e, A.s, ilk)]; for (const f of Y) o.push(...kis(f.e, f.ile ? 0 : f.e.len, f.ile ? f.e.len : 0)); o.push(...kis(B.e, bas === B.e.a ? 0 : B.e.len, B.s)); return ince(o, a);
}
const ince = (P, a) => { const o = []; for (const p of P) if (!o.length || Math.hypot(p.x - o[o.length - 1].x, p.z - o[o.length - 1].z) > 5) o.push(p); else if (p === P[P.length - 1]) o[o.length - 1] = p; while (o.length > 1 && Math.hypot(a.x - o[1].x, a.z - o[1].z) < Math.hypot(o[0].x - o[1].x, o[0].z - o[1].z) + 2) o.shift(); return o; };
export function findPath(a, b) { if (kirda(a.x, a.z) || kirda(b.x, b.z)) { const k = kirYol(a, b); return [...(k.g0 ? sokakYol(a, k.g0) : []), ...k.yol, ...(k.g1 ? sokakYol(k.g1, b) : [])]; } return sokakYol(a, b); }
// Kavşaklardan geçen kapalı ya da açık rota; araç takibi için sağ şeride kaydırılır
// Çıkmaza girip geri dönen parçalar atılır
export function rota(L, kap, ofs = 0) { const o = []; for (let i = 0; i < L.length - (kap ? 0 : 1); i++) for (const p of sokakYol(L[i], L[(i + 1) % L.length])) { const n = o.length, d = q => q ? Math.hypot(q.x - p.x, q.z - p.z) : 99; if (d(o[n - 1]) < 5) continue; if (d(o[n - 2]) < 5) o.pop(); else o.push(p); } if (!ofs) return o; return o.map((p, i) => { const n = o[i + 1] || p, m = o[i - 1] || p, dx = n.x - m.x, dz = n.z - m.z, l = Math.hypot(dx, dz) || 1; const ax = p.x - m.x, az = p.z - m.z, bx = n.x - p.x, bz = n.z - p.z, cr = (ax * bz - az * bx) / ((Math.hypot(ax, az) * Math.hypot(bx, bz)) || 1), k = cr > .5 || cr > 0 && ax * bx + az * bz < 0 ? -.7 * ofs : ofs; return { x: p.x - dz / l * k, z: p.z + dx / l * k }; }); } // sağa sert dönüşte köşe geniş alınır
G.gorukle = { N, E, blocks, sokak };

// Kaldırım durağından bordüre uzaklık; yol kenarına çekilmiş araç yeri
export const bordur = q => { let v = 0; while (v < 4 && !asfalt(q.x + v * Math.sin(q.a), q.z + v * Math.cos(q.a))) v += .15; return v; };
export const kenarda = (q, u = 0) => { const p = q.at(u, bordur(q) + 1.15); return { x: p.x, z: p.z, a: q.a - Math.PI / 2 }; };
// Verilen noktaya en yakın düz kaldırım parçası (hep aynı yeri verir)
export function duzYer(x, z, duz = 5, uy) { let m = 1e9, r = null; for (const b of adalar) { if (b.L < duz * 2.2 || uy && !uy(b) || x < b.x0 - 150 || x > b.x1 + 150 || z < b.z0 - 150 || z > b.z1 + 150) continue; for (let s = 0; s < b.L; s += 3) { const q = halka(b, s), d = Math.hypot(q.x - x, q.z - z); if (d >= m) continue; let ok = 1; for (let u = -duz; u <= duz && ok; u += duz / 2) { const t = halka(b, s + u); ok = t.tx * q.tx + t.tz * q.tz > .985; } if (ok) { m = d; r = q; } } } return r && yerel(r); }
// Bir çizginin m metre ilerisi: { x, z, a, i } (i: sıradaki nokta)
export function boyunca(P, m) { let k = 1; for (; k < P.length - 1; k++) { const d = Math.hypot(P[k].x - P[k - 1].x, P[k].z - P[k - 1].z); if (m <= d) break; m -= d; } const A = P[k - 1], B = P[k], l = Math.hypot(B.x - A.x, B.z - A.z) || 1; m = Math.min(m, l); return { x: A.x + (B.x - A.x) / l * m, z: A.z + (B.z - A.z) / l * m, a: Math.atan2(B.x - A.x, B.z - A.z), i: k }; }
