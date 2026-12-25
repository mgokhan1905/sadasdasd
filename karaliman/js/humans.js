// Prosedürel, iskeletli insan modelleri: yontulmuş yüz, parmaklar, kumaş ve ten gölgelendirmesi
import { THREE, G, GeoB, lin, clamp, lerp, smooth, rng, NOISE } from './util.js';
import { insanVar, insanGeo } from './insan.js';

export const B = [ // ad, ebeveyn, konum (dik duruş, kollar aşağıda)
  ['hips', -1, 0, .95, 0], ['spine', 0, 0, 1.08, 0], ['chest', 1, 0, 1.25, 0], ['neck', 2, 0, 1.5, 0], ['head', 3, 0, 1.58, .01],
  ['armL', 2, .192, 1.44, 0], ['foreL', 5, .202, 1.16, 0], ['handL', 6, .207, .91, 0], ['armR', 2, -.192, 1.44, 0], ['foreR', 8, -.202, 1.16, 0], ['handR', 9, -.207, .91, 0],
  ['thighL', 0, .095, .92, 0], ['shinL', 11, .1, .5, 0], ['footL', 12, .1, .09, 0], ['thighR', 0, -.095, .92, 0], ['shinR', 14, -.1, .5, 0], ['footR', 15, -.1, .09, 0],
  ['jaw', 4, 0, 1.645, .0], ['lid', 4, 0, 1.686, .069], ['eyeL', 4, .0325, 1.686, .069], ['eyeR', 4, -.0325, 1.686, .069], ['brow', 4, 0, 1.706, .09],
  ['fingL', 7, .205, .806, -.012], ['fin2L', 22, .196, .773, -.018], ['fingR', 10, -.205, .806, -.012], ['fin2R', 24, -.196, .773, -.018],
  ['agizL', 4, .024, 1.6117, .08], ['agizR', 4, -.024, 1.6117, .08], ['dudak', 4, 0, 1.6165, .095],
  ...[['L', 7, 29, 1], ['R', 10, 33, -1]].flatMap(([y, e, n, g]) => [['isa' + y, e, g * .1974, .8018, .0325], ['is2' + y, n, g * .1887, .7755, .0326], ['bas' + y, e, g * .1991, .871, .0279], ['ba2' + y, n + 2, g * .1729, .8602, .0467]])]; // işaret ve başparmak; önce: ağız köşeleri ve üst dudak
export const BI = Object.fromEntries(B.map((b, i) => [b[0], i]));
const KUMAS = 0, TEN = 1, SAC = 2, GOZ = 3, PARLAK = 4;

class Skin extends GeoB {
  constructor() { super(); this.si = []; this.sw = []; this.kd = KUMAS; this.km = new Map(); this.grid = 1400; }
  tri(a, b, c, col, ext, uv) { super.tri(a, b, c, col, [this.km.get(col) ?? this.kd, 0, 0, 0], uv); }
  // rings: [y, cx, cz, rx, rz, renk|fn(açı), [[kemik, ağırlık]...], süper-elips üssü]
  tube(rings, n = 12, caps = 3) {
    if (this.lo) n = Math.max(5, Math.round(n * .55));
    const pt = (r, i) => { const a = i / n * 6.28319, e = r[7] || 1, s = Math.sin(a), c = Math.cos(a); return [r[1] + Math.sign(s) * Math.pow(Math.abs(s), e) * r[3], r[0], r[2] + Math.sign(c) * Math.pow(Math.abs(c), e) * r[4]]; };
    const col = (r, i) => typeof r[5] === 'function' ? r[5]((i + .5) / n * 360) : r[5];
    for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) { // yukarıdan aşağıya halkalar
      const a = rings[k], b = rings[k + 1], c = col(b, i); const A = pt(b, i), Bq = pt(b, i + 1), C = pt(a, i + 1), D = pt(a, i);
      this.f(A, Bq, C, c, b, b, a); this.f(A, C, D, c, b, a, a);
    }
    if (caps & 1) { const r = rings[0]; for (let i = 0; i < n; i++) this.f(pt(r, i), pt(r, i + 1), [r[1], r[0], r[2]], col(r, i), r, r, r); }
    if (caps & 2) { const r = rings[rings.length - 1]; for (let i = 0; i < n; i++) this.f(pt(r, i + 1), pt(r, i), [r[1], r[0], r[2]], col(r, i), r, r, r); }
  }
  f(a, b, c, col, ra, rb, rc) { this.tri(a, b, c, col); [[a, ra], [b, rb], [c, rc]].forEach(([p, r]) => this.w(typeof r[6] === 'function' ? r[6](p) : r[6])); }
  w(l) { this.si.push(l[0][0], l[1]?.[0] ?? 0, l[2]?.[0] ?? 0, l[3]?.[0] ?? 0); this.sw.push(l[0][1], l[1]?.[1] ?? 0, l[2]?.[1] ?? 0, l[3]?.[1] ?? 0); }
  // köşe başına renk ve ağırlık: {p, c, k, w}
  v3(a, b, c) { this.tri(a.p, b.p, c.p, a.c); const n = this.c.length; [a, b, c].forEach((q, i) => { for (let j = 0; j < 3; j++) this.c[n - 9 + i * 3 + j] = q.c[j]; this.w(q.w); }); const k = [a, b, c].filter(q => q.k === SAC).length > 1 ? SAC : a.k === SAC ? b.k : a.k, e = this.e.length; this.e[e - 12] = this.e[e - 8] = this.e[e - 4] = k; }
  grid2(P, W, H, wrapX) { for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - (wrapX ? 0 : 1); i++) { const q = (a, b) => P[b * W + a % W], A = q(i, j), Bq = q(i + 1, j), C = q(i + 1, j + 1), D = q(i, j + 1); this.v3(A, Bq, C); this.v3(A, C, D); } }
  part(fn, bone) { const n0 = this.p.length / 3; fn(this); for (let i = n0; i < this.p.length / 3; i++) { this.si.push(bone, 0, 0, 0); this.sw.push(1, 0, 0, 0); } }
  blob(c, r, n, m, col, k, bone, o = {}) { const P = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const el = lerp(o.e0 ?? -1.57, o.e1 ?? 1.57, j / m), az = lerp(o.a0 ?? -Math.PI, o.a1 ?? Math.PI, i / n), d = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)]; P.push({ p: [c[0] + d[0] * r[0], c[1] + d[1] * r[1], c[2] + d[2] * r[2]], c: typeof col === 'function' ? col(d, el) : col, k, w: [[bone, 1]] }); } this.grid2(P, n + 1, m + 1); }
  done() { const g = this.build(62); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4)); return g; }
}

export const SKINS = [0xc99673, 0xb9825c, 0xd8a884, 0xa06c48].map(lin), HAIR = [0x17110d, 0x2b1b10, 0x3e2a18, 0x6d6a66].map(lin);
const sh = (c, k) => c.map(v => v * k), mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

// ---------- Baş: enine kesitler + yüz hatları için kabartma ----------
const PROF = [[1.555, .004, .035, .02], [1.562, .036, .07, -.02], [1.575, .05, .085, -.04], [1.595, .061, .0915, -.06], [1.615, .069, .094, -.078], [1.635, .0745, .0945, -.092], [1.66, .078, .094, -.102], [1.685, .08, .0935, -.108], [1.71, .0815, .097, -.11], [1.74, .08, .0935, -.107], [1.77, .073, .079, -.098], [1.795, .055, .05, -.078], [1.808, .034, .025, -.05], [1.815, .002, -.012, -.014]];
const prof = y => { let k = 0; while (k < PROF.length - 2 && PROF[k + 1][0] < y) k++; const a = PROF[k], b = PROF[k + 1], t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1); return [1, 2, 3].map(i => lerp(a[i], b[i], t)); };
const ROWS = [1.555, 1.562, 1.57, 1.578, 1.586, 1.594, 1.6, 1.606, 1.6112, 1.6122, 1.6155, 1.619, 1.6225, 1.629, 1.636, 1.642, 1.647, 1.653, 1.66, 1.668, 1.675, 1.681, 1.687, 1.693, 1.7, 1.707, 1.714, 1.724, 1.737, 1.752, 1.767, 1.782, 1.796, 1.807, 1.815];
const ROWL = [1.555, 1.575, 1.6, 1.6225, 1.645, 1.67, 1.69, 1.714, 1.745, 1.775, 1.8, 1.815];
const g2 = (x, y, cx, cy, sx, sy) => Math.exp(-(((Math.abs(x) - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);
function head(s, o, sk, hr, HD) {
  const q = rng((o.yuz ?? Math.round(((o.top || 0) * 7 + (o.bottom || 0) * 3 + sk[0] * 1e4 + hr[0] * 1e5 + (o.fem ? 9 : 0)))) >>> 0), f = o.fem, v = (a, b) => lerp(a, b, q());
  const F = { nose: f ? v(.7, 1) : v(.95, 1.45), nw: f ? v(.8, .95) : v(.95, 1.3), jaw: f ? v(-.3, .15) : v(.3, 1.3), brow: f ? .25 : v(.7, 1.5), chin: f ? v(.5, .9) : v(.7, 1.5), wide: v(.955, 1.035), cheek: v(.6, 1.4), part: q() < .5 ? 1 : -1, vol: v(.7, 1.2), yas: (hr[0] > .1 ? 1 : v(.05, .55)) * (f ? .45 : 1), goz: v(.13, .25), kas: v(-1, 1), dud: v(.8, 1.2), cil: q() < .3 ? 1 : 0, iz: !f && q() < .22 ? (q() < .5 ? 1 : -1) : 0 };
  const rows = s.lo ? ROWL : ROWS, N = s.lo ? 14 : 48, P = [], lip = f ? mix(sk, lin(0xa8332c), .75) : mix(sh(sk, .8), lin(0x9a4a3e), .35), dark = lin(0x1c0806);
  const hairAt = (a, y, sg = 1) => { const d = a * 57.3, side = o.seventies ? 1.636 : 1.662; let h = d < 34 ? 1.754 : d < 58 ? lerp(1.754, 1.728, (d - 34) / 24) : d < 66 ? lerp(1.728, side, (d - 58) / 8) : d < 80 ? side : d < 104 ? 1.702 : lerp(1.62, 1.588, clamp((d - 104) / 30, 0, 1)); if (f) { const hb = 1.762 - .024 * clamp(sg * F.part * d / 30 * .5 + .3, 0, 1); h = d < 30 ? hb : lerp(hb, 1.598, Math.pow(clamp((d - 30) / 66, 0, 1), 1.5)); } return y - h; };
  for (const y of rows) { const [w0, zf, zb] = prof(y); for (let i = 0; i < N; i++) {
    const t = (i / N) * 2 - 1, a0 = Math.PI * t * (.36 + .64 * t * t), a = Math.abs(a0), c0 = -.01, sn = Math.sin(a0), cs = Math.cos(a0); let x = sn * w0 * F.wide, z = c0 + cs * ((cs > 0 ? zf : -zb) - (cs > 0 ? c0 : -c0)); let d = 0, col = sk, k = TEN;
    if (cs > 0 && !s.lo || cs > .5) {
      const nr = y > 1.646 ? clamp((1.704 - y) / .054, 0, 1) : clamp((y - 1.637) / .009, 0, 1); d += .024 * F.nose * nr * Math.exp(-((x / (.0088 * F.nw * (1 + (1.7 - y) * 5))) ** 2)) + .0075 * F.nw * g2(x, y, .0125 * F.nw, 1.6495, .0065, .0065);
      d += -.0125 * g2(x, y, .0325, 1.686, .0165, .0115) + .0065 * F.brow * g2(x, y, .029, 1.7075, .023, .0068) + .005 * F.cheek * g2(x, y, .047, 1.661, .019, .013) - .0045 * F.cheek * g2(x, y, .047, 1.628, .016, .015) - .002 * g2(x, y, .026, 1.64, .008, .012);
      d += F.dud * .0062 * g2(x, y, .0055, 1.6172, .013, .0042) + F.dud * .0066 * g2(x, y, 0, 1.6055, .016, .0044) - .0035 * g2(x, y, 0, 1.6117, .024, .0016) + .007 * F.chin * g2(x, y, 0, 1.577, .017, .011) - .0045 * g2(x, y, 0, 1.5945, .02, .005);
      { const A = F.yas, ay = Math.abs(x); // yaş çizgileri: burun-ağız kıvrımı, göz altı torbası, alın, kaş arası, burun kanadı ve filtrum
        const nl = ay - (.0165 + (1.65 - y) * .36), fold = y < 1.652 && y > 1.606 ? Math.exp(-((nl / .0042) ** 2)) * smooth(1.606, 1.616, y) * smooth(1.654, 1.644, y) : 0; d += -.0022 * (.35 + A) * fold + .0016 * (.4 + A) * Math.exp(-(((nl - .007) / .006) ** 2)) * (y < 1.65 && y > 1.612 ? 1 : 0);
        d += .0026 * A * g2(x, y, .033, 1.6715, .014, .0045) - .0014 * A * g2(x, y, .034, 1.665, .015, .003); if (y > 1.712 && y < 1.75) d += .0011 * A * Math.sin((y - 1.712) * 560) * smooth(.05, .02, ay); d -= .0016 * A * g2(x, y, .0065, 1.706, .003, .009);
        d += -.0016 * g2(x, y, 0, 1.6275, .0045, .006) + .0012 * g2(x, y, .0065, 1.6275, .003, .006) + .002 * g2(x, y, .026, 1.6985, .015, .004); const kan = g2(x, y, .0085, 1.6425, .004, .003); col = mix(col, sh(sk, .3), Math.min(1, kan * .85)); col = mix(col, sh(sk, .74), Math.min(1, fold * (.18 + A * .4) + .38 * A * g2(x, y, .033, 1.668, .015, .004)));
        if (F.cil && col !== lip) col = mix(col, mix(sk, lin(0x8a4a2a), .55), .34 * smooth(.55, .8, Math.sin(x * 900 + y * 410) * Math.sin(y * 760 - x * 320)) * g2(x, y, .02, 1.66, .035, .02)); if (F.iz && Math.sign(x) === F.iz) { const e = Math.abs(ay - .045 - (y - 1.64) * .5); if (e < .0035 && y > 1.62 && y < 1.668) { d -= .0012; col = mix(sk, lin(0xe0b0a0), .5); } } }
      const ax = Math.abs(x); { const ust = 1.6192 + .0024 * Math.exp(-(((ax - .0065) / .005) ** 2)) - ax * .06; if (y > 1.6012 && y < ust && ax < .0245 - Math.abs(y - 1.6117) * 1.05) col = y > 1.6117 ? sh(lip, .86) : mix(lip, sh(sk, 1.04), .16); } col = mix(col, mix(sk, lin(0xb04434), .5), .3 * g2(x, y, .043, 1.655, .02, .016) + .35 * g2(x, y, 0, 1.647, .012, .01)); col = mix(col, sh(sk, .52), .62 * g2(x, y, .029, 1.6925, .02, .0095)); col = mix(col, sh(sk, .7), .34 * g2(x, y, .014, 1.684, .006, .016) + .5 * g2(x, y, 0, 1.5965, .02, .0045) + .3 * g2(x, y, .017, 1.66, .005, .014) + .42 * smooth(1.578, 1.558, y)); if (y > 1.705) col = mix(col, mix(sk, lin(0xd8a860), .3), .18);
      if (!f && y < 1.638) { const st = smooth(1.638, 1.622, y) * smooth(1.35, .9, a) * (col === lip ? 0 : 1); col = mix(col, mix(sk, hr, .55), st * (o.beard ? 0 : .3)); }
    }
    if (o.beard && y < 1.64 && a < 1.5 && !((x / .0265) ** 2 + ((y - 1.6112) / .0098) ** 2 < 1) && y > 1.56) { col = sh(hr, 1.15); k = SAC; d += .006 * smooth(1.64, 1.61, y); }
    if ((o.stache || o.beard) && cs > 0 && y > 1.6195 && y < 1.6365 && Math.abs(x) < .036) { col = hr; k = SAC; d += .0075; }
    x += sn * .004 * F.jaw * Math.exp(-(((y - 1.597) / .018) ** 2)) * smooth(.5, 1, a) * smooth(2.1, 1.6, a);
    const h = hairAt(a, y, Math.sign(a0)); if (h > 0) { const cap = o.hat && y > 1.735; col = sh(hr, .82 + .36 * q()); k = SAC; const th = (cap ? .001 : o.hat ? .006 : (f ? .013 : o.seventies ? .015 : .009) * F.vol) * smooth(0, .02, h); d += th; if (!o.hat) { x += sn * th * .3; if (y > 1.75 && a < 1.4 && !f) d += .009 * F.vol * smooth(1.75, 1.785, y) * (1 + .5 * F.part * Math.sign(x) * smooth(0, .03, Math.abs(x))); } }
    const top = h > 0 && y > 1.77 && !o.hat ? .010 * F.vol * smooth(1.77, 1.81, y) : 0, L = Math.hypot(sn, cs); x += sn / L * d; z += cs / L * d;
    // çene kemiği: ağız çizgisinin altı çene ile açılır
    let jw = 0; if (y <= 1.6112) { const wm = clamp(1 - (x / .03) ** 2, 0, 1), wj = smooth(1.75, .8, a); jw = cs > 0 ? lerp(wm, wj, smooth(0, .022, 1.6112 - y)) : 0; }
    if (!s.lo && y === 1.6112 && Math.abs(x) < .0205) col = dark; if (!s.lo && y === 1.6122 && Math.abs(x) < .0205) col = dark;
    let W = jw > .01 ? [[BI.jaw, jw], [HD, 1 - jw]] : [[HD, 1]]; if (!s.lo && cs > 0 && y > 1.585 && y < 1.64) { const ck = .85 * Math.exp(-(((Math.abs(x) - .0235) / .012) ** 2) - ((y - 1.6117) / .013) ** 2), ud = y > 1.6117 ? .9 * Math.exp(-((x / .018) ** 2) - ((y - 1.615) / .007) ** 2) : 0, r = (1 - ck) * (1 - ud); if (ck + ud > .02) W = [[x > 0 ? BI.agizL : BI.agizR, ck], [BI.dudak, ud * (1 - ck)], [BI.jaw, jw * r], [HD, (1 - jw) * r]]; }
    P.push({ p: [x, y + top, z], c: col, k, w: W });
  } }
  s.grid2(P, N, rows.length, true);
  // kulak
  for (const e of [-1, 1]) s.blob([e * .0835 * F.wide, 1.667, -.012], [.0085, .029, .017], s.lo ? 5 : 9, s.lo ? 3 : 6, sh(sk, .93), TEN, HD); if (!s.lo) for (const e of [-1, 1]) { s.blob([e * .0895 * F.wide, 1.669, -.006], [.0042, .0175, .009], 7, 4, sh(sk, .55), TEN, HD); s.blob([e * .0832 * F.wide, 1.6435, -.008], [.0058, .0085, .0095], 7, 4, sh(sk, .93), TEN, HD); }
  if (s.lo) { s.kd = GOZ; s.part(b => { for (const e of [-1, 1]) b.box(e * .0325, 1.681, .079, .02, .01, .006, lin(0x2a1c14)); s.kd = SAC; for (const e of [-1, 1]) b.box(e * .033, 1.703, .092, .034, .007, .008, hr); }, HD); s.kd = KUMAS; return; }
  // göz küresi, iris, kapak, kaş
  const iris = lin(q.pick([0x3a2212, 0x3a2212, 0x4a3018, 0x4d5a3a, 0x3f5564]));
  for (const [e, bn] of [[1, BI.eyeL], [-1, BI.eyeR]]) {
    const cx = e * .0325, cy = 1.686, cz = .069, r = .0125, RG = [0, .19, .2, .46, .48, .8, 1.25, 1.7], CL = [0x050403, 0x050403, 0, 0, 0xa79e93, 0xa39a90, 0x86736a, 0x8a6a60], P2 = []; RG.forEach((t, j) => { for (let i = 0; i <= 14; i++) { const an = i / 14 * 6.28319; P2.push({ p: [cx - Math.sin(t) * Math.cos(an) * r, cy + Math.sin(t) * Math.sin(an) * r, cz + Math.cos(t) * r * (t < .5 ? 1.03 : 1)], c: j === 2 ? iris : j === 3 ? sh(iris, .45) : lin(CL[j]), k: GOZ, w: [[bn, 1]] }); } }); s.grid2(P2, 15, RG.length);
    const lc = sh(sk, .86); s.blob([cx, cy, cz], [.0146, .0141, .0146], 10, 6, (d, el) => el < F.goz + (f ? .16 : .08) ? lin(0x120a08) : el < F.goz + .45 ? lc : sh(sk, .72), TEN, BI.lid, { e0: F.goz, e1: 1.5, a0: -1.5, a1: 1.5 }); s.blob([cx, cy, cz], [.0142, .0138, .0142], 10, 5, (d, el) => el > -.5 ? mix(sh(sk, .7), lin(0x9a4a40), .25) : sh(sk, .86), TEN, HD, { e0: -1.5, e1: -.3, a0: -1.5, a1: 1.5 });
    const P3 = [], KN = 11; for (let j = 0; j < 2; j++) for (let i = 0; i < KN; i++) { const t = i / (KN - 1), xx = e * lerp(.0125, .0545, t), th = (f ? .0042 : .0078) * Math.min(1, .45 + t * 3) * (1 - t * .8), dis = (i % 2 ? .0011 : -.0004) * (f ? .5 : 1), yy = 1.7025 + Math.sin(t * 2.5) * (f ? .009 : .0055) + F.kas * .0016 * (1 - t) + (j ? th + dis : -dis), [w1, zf] = prof(yy), zz = -.01 + (zf + .01) * Math.sqrt(1 - (xx / w1) ** 2) + .0085 + (1 - t) * .002 * F.brow; P3.push({ p: [xx, yy, zz], c: mix(sh(hr, .9), sk, .12 + .2 * (1 - Math.min(1, t * 4)) + .25 * t * t), k: SAC, w: [[BI.brow, 1]] }); } if (e > 0) s.grid2(P3, KN, 2); else s.grid2([...P3.slice(0, KN).reverse(), ...P3.slice(KN).reverse()], KN, 2);
  }
}

const cacheG = new Map();
export function humanGeo(o, lo) {
  if (insanVar()) return insanGeo(o, lo, SKINS, HAIR); // aşağısı: dosyalar inmezse kullanılan yedek model
  const s = new Skin(); s.lo = lo; const sk = o.skin || SKINS[0], hr = o.hair || HAIR[0], top = lin(o.top), bot = lin(o.bottom ?? o.top), shirt = lin(o.shirt ?? 0xe8e0d0), tie = o.tie != null ? lin(o.tie) : null, shoe = lin(o.shoes ?? 0x1c1512), f = o.fem, w = f ? .9 : 1, bk = o.bulk || 1;
  const open = o.open !== false; // ceket yakası: önde gömlek V'si
  const vee = () => top, inner = sh(top, .3), skirt = k => p => { const t = smooth(.0, .07, Math.abs(p[0])) * k; return [[p[0] > 0 ? 11 : 14, t], [0, 1 - t]]; };
  const H = 0, SP = 1, C = 2;
  // gövde: boyundan omuza eğimle iner (sırt kası), RT hem gövde hem yaka için
  const bl = f ? .148 : .162, RT = [[1.541, .061 * w, .06, -.017], [1.523, .078 * w, .068, -.015], [1.504, .113 * w, .077, -.012], [1.482, .153 * w, .088, -.008], [1.453, .182 * w, .102 * bk, -.002], [1.4, .193 * w, .118 * bk, .005]];
  const RZ = [...RT, [1.28, .188 * w, (f ? .135 : .125) * bk, f ? .022 : .012], [1.15, bl * w * bk, .112 * bk, .005], [1.04, .16 * bk, .112 * bk, .004]];
  const z = (x, y) => { let k = 0; while (k < RZ.length - 2 && RZ[k + 1][0] > y) k++; const p = RZ[k], q = RZ[k + 1], t = clamp((p[0] - y) / (p[0] - q[0]), 0, 1), rx = lerp(p[1], q[1], t), rz = lerp(p[2], q[2], t); return lerp(p[3], q[3], t) + rz * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / rx, 2.4)), .42) + .009; };
  const long = o.coat ? .52 : o.dress ? .48 : .80, hem = o.coat ? 1.26 : o.dress ? 1.45 : 1.13, eg = long < .7 ? skirt(.93) : o.jacket === false ? [[H, 1]] : skirt(.5);
  s.tube([
    ...RT.map((r, i) => [r[0], 0, r[3], r[1], r[2], i > 1 ? top : o.dress ? sk : open ? shirt : top, [[C, 1]], [1, .97, .94, .9, .86, .82][i]]),
    [1.28, 0, f ? .022 : .012, .188 * w, (f ? .135 : .125) * bk, vee(15), [[C, .8], [SP, .2]], .82], [1.15, 0, .005, bl * w * bk, .112 * bk, vee(12), [[SP, .75], [C, .25]], .85], [1.04, 0, .004, (f ? .148 : .16) * bk, .112 * bk, a => o.coat || !o.belt ? top : lin(0x1a1310), [[SP, .5], [H, .5]], .85],
    [.93, 0, 0, (f ? .182 : .172) * (o.dress ? 1 : 1.03), .125 * bk, o.jacket === false && !o.dress ? bot : top, [[H, 1]], .85], ...(long < .7 ? [[.8, 0, 0, .178, .134 * bk, top, skirt(.55), .85], [.66, 0, 0, .176 * lerp(1, hem, .55), .132 * lerp(1, hem, .65), top, skirt(.86), .88]] : []), [long, 0, 0, .172 * hem, .125 * hem, o.jacket === false && !o.dress ? bot : top, eg, .85], [long + .03, 0, 0, .172 * hem * .93, .125 * hem * .92, inner, eg, .85]], 20, 2);
  if (!o.dress && !o.coat && o.jacket !== false) s.tube([[.95, 0, 0, .165, .118, bot, [[H, 1]], .85], [.86, 0, 0, .16, .115, bot, [[H, 1]], .85]], 12, 2);
  // yaka
  if (open && !o.dress) s.part(b => {
    const c = sh(top, .82);
    const V0 = [[1.537, .042, .055], [1.495, .052, .094], [1.45, .05, .112], [1.425, .046, .118], [1.42, .045, .098], [1.33, .029, .074], [1.25, .016, .05], [1.17, .001, .02]], L = [];
    for (let k = 0; k < V0.length - 1; k++) { const n = lo ? 1 : 2; for (let i = 0; i < n; i++) L.push(V0[k].map((v, j) => lerp(v, V0[k + 1][j], i / n))); } L.push(V0[V0.length - 1]); const m = L.length - 1;
    for (const q of [1, -1]) for (let k = 0; k < m; k++) { const N = lo ? 1 : 3; for (let i = 0; i < N; i++) { const P = (r, t) => { const x = lerp(r[1], r[2], t); return [q * x, r[0], z(x, r[0]) + .004 - .004 * t]; }, A = P(L[k + 1], i / N), Bq = P(L[k + 1], (i + 1) / N), D = P(L[k], (i + 1) / N), E = P(L[k], i / N); q > 0 ? b.quad(A, Bq, D, E, c) : b.quad(Bq, A, E, D, c); } }
    for (let k = 0; k < m; k++) { const [y0, a] = L[k], [y1, g] = L[k + 1], n = lo ? 2 : 6; for (let i = 0; i < n; i++) { const t0 = i / n * 2 - 1, t1 = (i + 1) / n * 2 - 1, bare = !tie && o.seventies && y1 > 1.41 && Math.abs(t0 + t1) < 1.3 - (1.53 - y1) * 9, P = (t, w2, y) => [t * w2, y, z(t * w2, y) - .005]; b.quad(P(t0, g + .004, y1), P(t1, g + .004, y1), P(t1, a + .004, y0), P(t0, a + .004, y0), bare ? sk : shirt); } }
    if (!lo) for (const q of [1, -1]) { const wd = o.seventies && !tie ? 1.35 : 1, tip = [q * .05 * wd, 1.46 - .012 * (wd - 1) * 3, z(.05, 1.46) + .008], a2 = [q * .008, 1.508, z(.008, 1.508) + .006], b2 = [q * .034, 1.55, .05], c2 = [q * .064, 1.546, .02]; const cc = sh(shirt, 1.05); if (q > 0) { b.tri(a2, tip, c2, cc); b.tri(a2, c2, b2, cc); } else { b.tri(a2, c2, tip, cc); b.tri(a2, b2, c2, cc); } } // gömlek yakası
    if (!lo) { const bt = sh(top, .35); for (const y of [1.145, 1.05]) b.box(.008, y, z(.008, y) - .004, .015, .015, .006, bt); for (const q of [1, -1]) b.box(q * .098, .985, .1 * bk, .075, .008, .03, sh(top, .6)); if (o.jacket !== false) b.box(.1, 1.33, z(.1, 1.33) - .008, .05, .006, .012, sh(top, .6)); }
    if (tie) { const Y = [1.487, 1.455, 1.40, 1.3, 1.19], W2 = [.016, .012, .017, .021, .014]; for (let k = 0; k < 4; k++) b.quad([-W2[k + 1], Y[k + 1], z(0, Y[k + 1]) + .002], [W2[k + 1], Y[k + 1], z(0, Y[k + 1]) + .002], [W2[k], Y[k], z(0, Y[k]) + .002], [-W2[k], Y[k], z(0, Y[k]) + .002], tie); }
  }, C);
  // kapalı gömlek ve tulum: yaka, düğme patı, cepler
  if (!open && !o.dress && !lo) s.part(b => { const c = sh(top, .84), d = sh(top, .55), bt = lin(0xb8a888), Y = [1.505, 1.46, 1.41, 1.34, 1.27, 1.2, 1.13, 1.06]; for (let k = 0; k < Y.length - 1; k++) { b.quad([-.017, Y[k + 1], z(.017, Y[k + 1]) - .003], [.017, Y[k + 1], z(.017, Y[k + 1]) - .003], [.017, Y[k], z(.017, Y[k]) - .003], [-.017, Y[k], z(.017, Y[k]) - .003], c); if (k) b.box(0, Y[k] - .035, z(0, Y[k] - .035) - .002, .012, .012, .005, bt); }
    for (const q of [1, -1]) { const a2 = [q * .006, 1.507, z(.006, 1.507) + .003], tip = [q * .054, 1.462, z(.054, 1.462) + .006], b2 = [q * .034, 1.551, .05], c2 = [q * .066, 1.546, .016]; if (q > 0) { b.tri(a2, tip, c2, c); b.tri(a2, c2, b2, c); } else { b.tri(a2, c2, tip, c); b.tri(a2, b2, c2, c); } const x0 = q * .055, x1 = q * .122, P = (x, y) => [x, y, z(x, y) - .004]; const e = [P(x0, 1.27), P(x1, 1.27), P(x1, 1.352), P(x0, 1.352)]; if (q > 0) b.quad(...e, c); else b.quad(e[1], e[0], e[3], e[2], c); const g = [P(x0, 1.348), P(x1, 1.348), P(x1, 1.358), P(x0, 1.358)]; g.forEach(v => v[2] += .003); if (q > 0) b.quad(...g, d); else b.quad(g[1], g[0], g[3], g[2], d); } }, C);
  s.km.set(sk, TEN); s.km.set(hr, SAC); s.km.set(shoe, PARLAK);
  // boyun, baş, aksesuar
  const HD = 4; s.tube([[1.625, 0, -.02, .055 * w, .056, sk, [[4, .7], [3, .3]]], [1.585, 0, -.017, .0565 * w, .059, sh(sk, .86), [[4, .4], [3, .6]]], [1.555, 0, -.016, .058 * w, .059, sh(sk, .84), [[4, .2], [3, .8]]], [1.53, 0, -.016, .061 * w, .06, sh(sk, .9), [[3, .8], [2, .2]]], [1.475, 0, -.012, .075 * w, .066, sk, [[2, .8], [3, .2]]]], 14, 0);
  head(s, o, sk, hr, HD);
  s.part(b => { if (o.glasses) { s.kd = PARLAK; const g = lin(0x0b0b0d), c = lin(0x2a1a10); for (const q of [-1, 1]) { b.cylAx(q * .0355, 1.6835, .099, .0262, .004, lo ? 7 : 16, c, [0, 0, 0, 0], 'z'); b.cylAx(q * .0355, 1.6835, .1015, .0225, .0035, lo ? 7 : 16, g, [0, 0, 0, 0], 'z'); b.beam([q * .06, 1.692, .099], [q * .0835, 1.692, .083], .006, c); b.beam([q * .0835, 1.692, .083], [q * .088, 1.682, -.01], .005, c); } b.box(0, 1.6865, .1045, .02, .005, .005, c); s.kd = KUMAS; }
    if (o.hat === 'fedora') { const c = lin(o.hatC ?? 0x2a2420); b.cyl(0, 1.757, 0, .155, .16, .012, 18, c); b.cyl(0, 1.775, -.004, .108, .096, .1, 16, c); b.cyl(0, 1.778, -.004, .105, .104, .024, 16, sh(c, .35)); }
    if (o.hat === 'kasket') { const c = lin(o.hatC ?? 0x4a4438); b.cyl(0, 1.755, -.006, .1, .112, .03, 18, c); b.cyl(0, 1.787, -.006, .112, .05, .026, 18, c); b.box(0, 1.752, .11, .13, .014, .075, sh(c, .7)); }
    if (o.hat === 'polis') { const c = lin(0x1a2438); b.cyl(0, 1.755, -.006, .102, .104, .04, 14, c); b.cyl(0, 1.795, 0, .125, .14, .035, 14, c); b.box(0, 1.752, .11, .13, .012, .06, lin(0x0c0c0e), [0, 0, 0, .8]); b.box(0, 1.79, .126, .03, .035, .01, lin(0xe0b850)); }
  }, HD);
  // kollar ve parmaklı eller
  for (const [q, a, fo, h, f1, f2] of [[1, 5, 6, 7, 22, 23], [-1, 8, 9, 10, 24, 25]]) {
    const slv = o.short ? sk : top, cuff = o.dress || o.short ? sk : shirt;
    s.tube([[1.473, q * .148 * w, -.004, .02, .04, top, [[C, .9], [a, .1]]], [1.466, q * .161 * w, -.003, .033, .052 * bk, top, [[C, .6], [a, .4]]], [1.446, q * .176 * w, 0, .043 * w, .06 * bk, top, [[a, .8], [C, .2]]], [1.405, q * .19 * w, 0, .0485 * w, .061 * bk, top, [[a, 1]]], [1.33, q * .203 * w, 0, .0475 * w, .056 * bk, top, [[a, 1]]], [1.22, q * .212, 0, .047 * w, .052, slv, [[a, .85], [fo, .15]]], [1.16, q * .212, -.003, .046 * w, .051, slv, [[a, .5], [fo, .5]]], [1.10, q * .213, 0, .044 * w, .048, slv, [[a, .12], [fo, .88]]], [.965, q * .215, 0, o.short ? .03 : .04 * w, o.short ? .034 : .043, slv, [[fo, 1]]], [.945, q * .215, 0, .033, .036, cuff, [[fo, 1]]], [.925, q * .215, 0, .025, .029, sk, [[fo, .5], [h, .5]]]], 12, 1);
    s.tube([[.932, q * .215, 0, .0205, .026, sk, [[h, .6], [fo, .4]]], [.905, q * .216, .002, .019, .032, sk, [[h, 1]]], [.875, q * .216, .004, .0175, .0405, sk, [[h, 1]]], [.848, q * .216, .004, .0145, .0405, sk, [[h, 1]]]], 10, 2);
    if (lo) s.tube([[.852, q * .216, .004, .012, .036, sk, [[f1, 1]]], [.813, q * .216, .004, .011, .034, sk, [[f1, .5], [f2, .5]]], [.773, q * .216, .004, .008, .028, sk, [[f2, 1]]]], 8, 2);
    else for (const [z, L] of [[.032, .066], [.0135, .076], [-.005, .072], [-.0225, .058]]) s.tube([[.856, q * .216, z + .001, .0098, .0098, sk, [[f1, .6], [h, .4]]], [.83, q * .216, z, .0092, .0092, sk, [[f1, 1]]], [.813, q * .216, z, .0092, .009, sk, [[f1, .5], [f2, .5]]], [.852 - L * .8, q * .2155, z, .0082, .0082, sk, [[f2, 1]]], [.852 - L, q * .215, z, .0045, .005, sk, [[f2, 1]]]], 6, 2);
    s.part(b => { b.beam([q * .208, .902, .03], [q * .199, .868, .053], .021, sk); b.beam([q * .199, .868, .053], [q * .194, .838, .06], .0165, sk); }, h);
  }
  // bacaklar (70'ler: İspanyol paça)
  const fl = o.flare ?? 1, leg = o.dress ? sk : bot;
  for (const [q, t, k, ft] of [[1, 11, 12, 13], [-1, 14, 15, 16]]) {
    s.tube([...(long < .7 ? [] : [[.94, q * .088, 0, .086, .1 * bk, leg, [[H, .6], [t, .4]]], [.84, q * .094, .002, .086 * w, .096 * bk, leg, [[t, 1]]]]), [.68, q * .098, .002, .073 * w, .082, leg, [[t, 1]]], [.55, q * .1, .003, .059 * w, .066, leg, [[t, .8], [k, .2]]], [.5, q * .1, .004, .057 * w, .064, leg, [[t, .5], [k, .5]]], [.44, q * .1, 0, .056 * w, .065, leg, [[t, .15], [k, .85]]], [.3, q * .1, -.006, o.dress ? .046 : .056, o.dress ? .055 : .066, leg, [[k, 1]]], [.1, q * .1, o.dress ? 0 : .004, o.dress ? .034 : .062 * fl, o.dress ? .038 : .076 * fl, leg, [[k, .9], [ft, .1]]], [.045, q * .1, o.dress ? 0 : .01, o.dress ? .032 : .066 * fl, o.dress ? .036 : .086 * fl, leg, [[k, .7], [ft, .3]]]], 10, 0);
    s.tube([[.1, q * .1, -.01, .036, .045, shoe, [[ft, 1]]], [.06, q * .1, .035, .046, .105, shoe, [[ft, 1]], .8], [.022, q * .1, .045, .05, .13, shoe, [[ft, 1]], .8], [0, q * .1, .045, .05, .13, sh(shoe, .5), [[ft, 1]], .8]], 12, 3);
  }
  if (f) { const c1 = sh(hr, .95), c2 = sh(hr, .8), c3 = sh(hr, .65); for (const c of [c1, c2, c3]) s.km.set(c, SAC); s.tube([[1.775, 0, -.026, .078, .086, hr, [[HD, 1]]], [1.72, 0, -.04, .1, .092, hr, [[HD, 1]]], [1.64, 0, -.05, .108, .086, c1, [[HD, 1]]], [1.55, 0, -.058, .112, .076, c2, [[HD, .8], [3, .2]]], [1.47, 0, -.066, .104, .07, c2, [[HD, .5], [C, .5]]], [1.425, 0, -.074, .07, .05, c3, [[HD, .4], [C, .6]]]], 18, 3); } // omuz hizasında saç
  return s.done();
}
// Yakın model yalnız gerektiğinde üretilir; ısıtma sırası ikisini de boş anlarda hazırlar
export function geoFor(look, key) { let g = key && cacheG.get(key); if (!g) { let y = null; g = { get 0() { return y ||= humanGeo(look, false); }, 1: humanGeo(look, true), get hazir() { return !!y; } }; if (key) cacheG.set(key, g); } return g; }
let isi = null; const THN = new Set();
export function isitThug(d) { if (THN.has(d) || !THUG[d]) return; THN.add(d); for (const c of THUG[d]) for (let i = 0; i < 10; i++) isi?.push([1, () => thugLook(d, { pick: () => c, int: () => i })]); }
// Bir adım: bir modelin uzak ya da yakın hali. yalniz=1 iken yalnız uzaklar (kısa iş)
export function isit(yalniz, az) {
  if (!isi) { isi = []; for (let i = 0; i < (G.tel ? 16 : 24); i++) isi.push([1, () => pedLook({ int: () => i })]); for (const k in LOOKS) isi.push([1, () => [LOOKS[k], k]]); }
  while (isi.length) { const j = isi.findIndex(q => q[0]), i = j >= 0 ? j : 0, q = isi[i]; if (j < 0 && yalniz) return false; const [l, k] = q[1](); if (q[0]) { const v = cacheG.has(k); geoFor(l, k); q[0] = 0; if (v) continue; return true; } isi.splice(i, 1); const g = geoFor(l, k); if (g.hazir || az && k[0] !== 'p') continue; g[0]; return true; } return false;
}

// ---------- Malzeme: kumaş kıvrımı, ten, saç teli, ıslak göz ----------
export const humanMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82 });
humanMat.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ext; varying vec3 vO; flat varying float vK;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position; vK=ext.x;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; flat varying float vK;\n' + NOISE + `
float gs(float y,float c,float s){y=(y-c)/s;return exp(-y*y);}
float kivrim(vec3 p){ float arm=smoothstep(.165,.19,abs(p.x))*step(.9,p.y), az=atan(abs(p.x)-(p.y<.86?.1:arm*.21),p.z);
 float j=.22+arm*(gs(p.y,1.16,.07)*1.1+gs(p.y,.98,.05)*.8+gs(p.y,1.4,.05)*.5)+(1.-arm)*(gs(p.y,1.02,.07)*.7+gs(p.y,.86,.06)*.8+gs(p.y,.5,.08)*1.+gs(p.y,.14,.07)*1.1+gs(p.y,1.36,.05)*.35);
 float a=vn(vec2(az*1.3+p.y*5.+sign(p.x)*3.,p.y*19.+az*3.4)),b=vn(vec2(az*3.6-p.y*7.,p.y*33.+7.)); a=1.-abs(a*2.-1.); return j*(a*a*.7+b*.3); }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
 float yk=smoothstep(18.,5.,vViewPosition.z), hh=0.; vec2 dh=vec2(0.); vec3 ox=dFdx(vO), oy=dFdy(vO);
 if(vK<.5){ if(yk>0.){ hh=kivrim(vO); dh=vec2(kivrim(vO+ox)-hh,kivrim(vO+oy)-hh)*.0043; diffuseColor.rgb*=mix(1.,.82+.3*hh,yk); } diffuseColor.rgb*=1.+(vn(vO.xy*vec2(700.,380.)+vO.z*500.)-.5)*.14*smoothstep(5.,1.5,vViewPosition.z); diffuseColor.rgb*=1.-.35*gs(vO.y,1.31,.1)*smoothstep(.12,.16,abs(vO.x))*step(abs(vO.x),.185); }
 else if(vK<1.5){ float m=vn(vO.xy*55.+vO.z*40.),q=vn(vO.xy*420.+vO.z*260.); diffuseColor.rgb*=.93+.1*m+.06*q*smoothstep(3.,1.,vViewPosition.z); diffuseColor.rgb*=1.-.45*gs(vO.y,1.535,.022)*step(abs(vO.x),.1); if(vO.y>1.55&&vViewPosition.z<3.5){ vec2 g=vec2(atan(vO.x,vO.z+.02)*52.,vO.y*620.); vec2 g1=g*vec2(3.2,1.); float n=vn(g1)*.6+vn(g1*2.7)*.4; dh=vec2(vn(g1+dFdx(g1))*.6+vn((g1+dFdx(g1))*2.7)*.4-n,vn(g1+dFdy(g1))*.6+vn((g1+dFdy(g1))*2.7)*.4-n)*.00042*smoothstep(3.5,1.2,vViewPosition.z)*step(fwidth(g1.y),1.4); } }
 else if(vK<2.5){ float a=atan(vO.x,vO.z+.01); vec2 q=vec2(a*46.+vO.y*24.,vO.y*16.); float n=vn(q); dh=vec2(vn(vec2(q.x+dFdx(q.x),q.y))-n,vn(vec2(q.x+dFdy(q.x),q.y))-n)*.0022*step(length(ox),.004)*step(fwidth(q.x),2.); diffuseColor.rgb*=.7+.6*n; }`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n float dudk=step(1.6005,vO.y)*step(vO.y,1.6215)*step(abs(vO.x),.0235)*step(.08,vO.z); float tz=gs(vO.y,1.655,.035)*smoothstep(.022,.0,abs(vO.x))+gs(vO.y,1.735,.02)*smoothstep(.05,.0,abs(vO.x));\n roughnessFactor=vK<.5?.86:vK<1.5?mix(.52-.1*tz*step(.06,vO.z),.3,dudk):vK<2.5?.46:vK<3.5?.06:.28;')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
 if(yk>0.&&dot(dh,dh)>0.){ vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx); float dt=dot(sx,r1); vec3 gr=sign(dt)*(dh.x*r1+dh.y*r2)*yk; normal=normalize(abs(dt)*normal-gr); }`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
 if(vK>.5&&vK<1.5){ float nv=1.-saturate(dot(normal,normalize(vViewPosition))); diffuseColor.rgb*=mix(vec3(1.),vec3(1.12,.94,.88),nv); }`);
};

// ---------- Kıyafetler ----------
export const LOOKS = {
  deniz: { yuz: 0, sacM: 'h4', kiyafet: 'cs5', top: 0x5a3a24, bottom: 0x2c3646, shirt: 0xc9b58c, hair: HAIR[0], skin: SKINS[0], stache: 0, seventies: 1, flare: 1.15, shoes: 0x3a2417 },
  hagop: { yuz: 3, top: 0x37506b, bottom: 0x37506b, open: false, jacket: false, belt: 1, hair: HAIR[3], stache: 1, skin: SKINS[2], hat: 'kasket', hatC: 0x37506b, bulk: 1.15 },
  nermin: { yuz: 1, sacM: 'hp', fem: 1, top: 0x8c3b2f, bottom: 0x3b2e2a, shirt: 0xe9dfc8, hair: HAIR[1], skin: SKINS[2], glasses: 1, flare: 1.3, coat: 1 },
  muhasebeci: { top: 0x6d6a5c, bottom: 0x6d6a5c, tie: 0x3a4a3a, hair: HAIR[3], glasses: 1, skin: SKINS[2] },
  riza: { yuz: 5, kiyafet: 'el', top: 0x1f2c40, bottom: 0x1f2c40, tie: 0x9a7a2a, hat: 'kasket', hatC: 0x141c2a, beard: 1, hair: HAIR[3], skin: SKINS[1], bulk: 1.25, scale: 1.06 },
  gulizar: { fem: 1, yuz: 0, sacM: 'hk', kiyafet: 'fm', top: 0xa11235, dress: 1, hair: HAIR[0], skin: SKINS[2], shoes: 0x8a0f2c },
  cevat: { kiyafet: 'el', top: 0x8a8576, bottom: 0x57534a, tie: 0x6a2a20, glasses: 1, coat: 1, hat: 'fedora', hatC: 0x57534a, hair: HAIR[2], skin: SKINS[0], scale: 1.04 },
  saffet: { yuz: 4, sacM: 'h4', kiyafet: 'el', top: 0xe9e2d0, bottom: 0xe9e2d0, shirt: 0x24201c, tie: 0xa3211f, hair: HAIR[3], stache: 1, skin: SKINS[0], bulk: 1.18, shoes: 0xe0d8c4 },
  riza2: { yuz: 5, kiyafet: 'cs5', top: 0xe6e2d6, bottom: 0x1c2436, hair: HAIR[3], beard: 1, skin: SKINS[1], hat: 'kasket', hatC: 0xf0ece0 },
  kemal: { top: 0x3a3f36, bottom: 0x2a2622, shirt: 0xd9d2c0, open: false, hair: HAIR[0], beard: 1, skin: SKINS[1], bulk: 1.32, scale: 1.07 },
  osman: { top: 0x7a2a24, bottom: 0x2a2c34, open: false, hair: HAIR[1], skin: SKINS[0], bulk: 1.28, scale: 1.04 },
  sirin: { yuz: 1, sacM: 'hl', fem: 1, top: 0x1f6a6a, dress: 1, hair: HAIR[1], skin: SKINS[0], shoes: 0x123c3c },
  nine: { fem: 1, top: 0x4a4038, dress: 1, coat: 1, hair: HAIR[3], skin: SKINS[2] },
  elif: { yuz: 2, sacM: 'hl', fem: 1, top: 0x2f4a6a, bottom: 0x3a3a40, shirt: 0xe9dfc8, hair: HAIR[0], skin: SKINS[2], flare: 1.25, coat: 1 },
  gelin: { yuz: 0, sacM: 'hb', kiyafet: 'ft', fem: 1, top: 0xf2ece0, dress: 1, hair: HAIR[1], skin: SKINS[0], shoes: 0xe8e0d0 },
  cem: { top: 0x6a6f3a, bottom: 0x3a4660, shirt: 0xd8cfae, hair: HAIR[2], skin: SKINS[0], glasses: 1, flare: 1.3 },
  barmen: { top: 0x1a1a1e, bottom: 0x1a1a1e, shirt: 0xf0eade, tie: 0x7a1626, hair: HAIR[0], stache: 1, skin: SKINS[0] },
  kurpiyer: { yuz: 0, sacM: 'hp', kiyafet: 'fdb', fem: 1, top: 0x5a1424, bottom: 0x17171b, shirt: 0xf0eade, tie: 0x17171b, hair: HAIR[0], skin: SKINS[2] },
  memur: { top: 0x4a4e56, bottom: 0x3a3e46, tie: 0x2a4a3a, glasses: 1, hair: HAIR[2], skin: SKINS[0] },
  vezneci: { top: 0x23262c, bottom: 0x23262c, shirt: 0xe8e2d2, tie: 0x9a7a2a, coat: 1, glasses: 1, hair: HAIR[3], skin: SKINS[0], bulk: 1.06, scale: 1.05 },
  deniz2: { yuz: 0, sacM: 'h4', top: 0x7a6a3a, bottom: 0x3a3630, shirt: 0xb9c4cc, hair: HAIR[0], skin: SKINS[0], hat: 'kasket', hatC: 0x3a3630, seventies: 1, flare: 1.1, shoes: 0x2a1c12 },
  deniz3: { yuz: 0, sacM: 'h4', top: 0x15151a, bottom: 0x22242c, shirt: 0x8a2a24, hair: HAIR[0], skin: SKINS[0], seventies: 1, flare: 1.15, shoes: 0x101012 },
  deniz4: { kiyafet: 'db', yuz: 0, sacM: 'h4', top: 0x1c2744, bottom: 0x1c2744, shirt: 0xe6e0d2, tie: 0x8a1c2a, hair: HAIR[0], skin: SKINS[0], shoes: 0x17110d },
  deniz5: { yuz: 0, sacM: 'h4', top: 0xe9e2d0, bottom: 0xe9e2d0, shirt: 0x1f1c1a, hair: HAIR[0], skin: SKINS[0], seventies: 1, flare: 1.15, shoes: 0xd8d0bc },
  zuhre: { yuz: 4, sacM: 'hb', fem: 1, top: 0x2a4a5e, bottom: 0x2c2f38, shirt: 0xe6dcc4, hair: HAIR[0], skin: SKINS[1], coat: 1, flare: 1.1, shoes: 0x1c1714 },
  tahir: { top: 0x2c2018, bottom: 0x1d1c20, shirt: 0x8a1c22, hair: HAIR[3], beard: 1, skin: SKINS[1], hat: 'kasket', hatC: 0x17130f, bulk: 1.24, scale: 1.06, coat: 1 },
  kaptan: { top: 0x23304a, bottom: 0x2a2c34, shirt: 0xe6e0d2, hair: HAIR[3], beard: 1, stache: 1, skin: SKINS[1], hat: 'kasket', hatC: 0x1a2236, bulk: 1.12 },
  zirhli: { top: 0x4a4436, bottom: 0x33322c, shirt: 0x3a3a3e, open: false, hat: 'polis', hatC: 0x26282c, stache: 1, skin: SKINS[1], hair: HAIR[0], bulk: 1.3, belt: 1 },
  coban: { top: 0x7a5a34, bottom: 0x4a4438, shirt: 0xc9b58c, open: false, hair: HAIR[1], stache: 1, skin: SKINS[1], hat: 'kasket', hatC: 0x5a4a34 },
  muhtar: { top: 0x5a5a50, bottom: 0x3c3c36, shirt: 0xf0eade, tie: 0x3a4a3a, hair: HAIR[3], glasses: 1, skin: SKINS[2], bulk: 1.2 },
  zehra: { yuz: 1, sacM: 'hb', fem: 1, top: 0x6a7a3a, bottom: 0x4a3a30, shirt: 0xe8dcc0, hair: HAIR[1], skin: SKINS[1], flare: 1.2, shoes: 0x2a1c14 },
  sakir: { yuz: 4, kiyafet: 'el', top: 0x26332c, bottom: 0x26332c, shirt: 0xe8e2d2, tie: 0x7a1626, glasses: 1, hair: HAIR[3], skin: SKINS[2], scale: 1.02, shoes: 0x14100c },
  nurettin: { yuz: 3, top: 0xe9e2d0, bottom: 0xe4dcc8, shirt: 0x23262c, tie: 0x8a6a2a, hair: HAIR[3], stache: 1, skin: SKINS[0], hat: 'fedora', hatC: 0xe9e2d0, bulk: 1.12, shoes: 0xf0eade },
  fenerci: { yuz: 3, top: 0x2f3d4a, bottom: 0x3a3832, shirt: 0xd8d0ba, coat: 1, hair: HAIR[3], beard: 1, skin: SKINS[1], hat: 'kasket', hatC: 0x22303c, shoes: 0x1c1714 },
  ayla: { yuz: 2, sacM: 'hl', fem: 1, top: 0xb5642e, bottom: 0x33405a, shirt: 0xf0e4cc, hair: HAIR[0], skin: SKINS[0], flare: 1.35, shoes: 0x3a2417 },
  kadir: { yuz: 1, top: 0x4e5a3a, bottom: 0x4a3c30, shirt: 0xc97a3a, hair: HAIR[1], glasses: 1, stache: 1, skin: SKINS[2], seventies: 1, flare: 1.3 },
  ferit: { yuz: 2, top: 0xa5342a, bottom: 0x2c3a52, open: false, jacket: false, belt: 1, hair: HAIR[0], skin: SKINS[2], hat: 'kasket', hatC: 0xa5342a },
  makinist: { top: 0x2c3a52, bottom: 0x2c3a52, open: false, jacket: false, belt: 1, hair: HAIR[1], stache: 1, skin: SKINS[2], hat: 'kasket', hatC: 0x1c2434 },
  ismet: { top: 0x5a5648, bottom: 0x3a3832, shirt: 0xd0c6ae, hair: HAIR[3], beard: 1, skin: SKINS[1], coat: 1, hat: 'kasket', hatC: 0x33312c },
  polis: { yuz: 2, kiyafet: 'el', top: 0x24324c, bottom: 0x1b253a, shirt: 0xb9c4d0, tie: 0x141a26, hat: 'polis', skin: SKINS[0], belt: 1 },
};
const THUG = { rihtim: [[0x2e3b46, 0x23282e], [0x4b4a3f, 0x2c2b26], [0x5b3a2a, 0x23282e]], dumanli: [[0x5c5548, 0x3a352c], [0x46503c, 0x2c2f26], [0x6a4a30, 0x2e2a26]], neonluk: [[0x5a1f33, 0x201a22], [0x2a2434, 0x1c1a24], [0x6b5426, 0x241d14]], camlitepe: [[0x1c1d22, 0x1c1d22], [0x26282c, 0x26282c], [0x2c2a28, 0x1e1d1c]] };
export function thugLook(d, r) { const c = r.pick(THUG[d] || THUG.neonluk), i = r.int(0, 9), q = rng(i * 7 + c[0]); return [{ top: c[0], bottom: c[1], shirt: q.pick([0xd8cfb8, 0x9a2a2a, 0x202024, 0xc9a55a]), tie: d === 'camlitepe' ? 0x101012 : null, hat: q.pick([null, null, 'fedora', 'kasket']), hatC: c[1], stache: q() < .5, beard: q() < .25, glasses: q() < .3, skin: q.pick(SKINS), hair: q.pick(HAIR), seventies: 1, flare: 1.15, bulk: q.range(1, 1.2) }, 't' + d + c[0] + i]; }
export function pedLook(r) { const i = r.int(0, G.tel ? 15 : 23), q = rng(i * 131 + 5), fem = q() < .45, C = [0x8a2f3a, 0x31506e, 0xb87a2e, 0x6d7f8c, 0x3d4a2c, 0xa8683a, 0x5a6e52, 0x8c8262, 0x3f5b70, 0x9a4a3a, 0xc9a45a, 0x7a6a8a, 0xd8ccb0, 0x4a3a30, 0x2f5d57]; const L = [{ fem, top: q.pick(C), bottom: q.pick([0x3a3a40, 0x4a3a30, 0x2c3646, 0x5a5648, 0x33302c, 0x6a5a44, 0x2a2c34, 0x4a4e56, 0x3b2e2a, 0x24303c]), shirt: q.pick([0xe8e0d0, 0xc97b4a, 0xd9b75a, 0x8aa0a0]), dress: fem && q() < .5, coat: q() < .25, hat: !fem && q() < .3 ? q.pick(['kasket', 'fedora']) : null, stache: !fem && q() < .5, glasses: q() < .2, skin: q.pick(SKINS), hair: q.pick(HAIR), seventies: 1, flare: q.range(1, 1.4), bulk: q.range(.95, 1.2), beard: !fem && q() < .18, desen: q() < .5 ? q.pick(fem ? [1, 3, 4, 4] : [1, 2, 3]) : 0, desA: q() < .22 ? 5 : 0, scale: fem ? undefined : q.range(.96, 1.05), shoes: q.pick([0x1c1512, 0x3a2417, 0x5a3a24, 0x24262c]) }, 'p' + i]; if (L[0].coat && L[0].desen === 3) L[0].desen = 5; return L; }
