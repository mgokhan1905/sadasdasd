// Pist: kontrol noktaları -> 2 m aralıklı örnekler, eğim (banking), yarış çizgisi, hız profili ve konum sorgusu.
'use strict';
G.Track = class {
  constructor() {
    const P = [
      [-430, 436, 11], [-200, 446, 8.5], [40, 440, 8], [260, 430, 9], [396, 418, 11], [462, 380, 14], [482, 310, 18], [474, 226, 23], [500, 146, 28], [492, 72, 34], [430, 22, 39], [356, -14, 44], [330, -82, 51], [376, -146, 57], [468, -174, 63],
      [574, -196, 69], [672, -246, 77], [728, -330, 86], [738, -424, 95], [704, -494, 101], [634, -508, 105], [586, -462, 107], [548, -396, 109], [464, -362, 111], [372, -372, 113], [284, -412, 115], [172, -470, 118], [40, -516, 119], [-104, -514, 115],
      [-218, -466, 108], [-292, -384, 100], [-296, -296, 93], [-240, -222, 86], [-196, -150, 80], [-208, -82, 75], [-268, -54, 71], [-346, -66, 68], [-422, -118, 64], [-506, -178, 59], [-600, -196, 55], [-682, -158, 51], [-718, -78, 46], [-726, 16, 40], [-770, 108, 34], [-862, 176, 28],
      [-934, 240, 23], [-958, 318, 19], [-926, 392, 17], [-848, 432, 16], [-700, 446, 15], [-560, 436, 13]];
    const C = new THREE.CatmullRomCurve3(P.map(p => V3(p[0], p[2], p[1])), true, 'centripetal'); C.arcLengthDivisions = 4000;
    const L = C.getLength(), n = this.n = Math.round(L / 2), pts = C.getSpacedPoints(n).slice(0, n);
    const f = k => new Float32Array(n), W = i => (i % n + n) % n; this.W = W;
    let x = f(), y = f(), z = f(); pts.forEach((p, i) => { x[i] = p.x; y[i] = p.y; z[i] = p.z; });
    const smooth = (a, it) => { for (let k = 0; k < it; k++) { const b = a.slice(); for (let i = 0; i < n; i++) a[i] = (b[W(i - 1)] + 2 * b[i] + b[W(i + 1)]) / 4; } };
    smooth(x, 24); smooth(z, 24); smooth(y, 700);
    Object.assign(this, { x, y, z, half: 6.6 }); const s = this.s = new Float32Array(n + 1), tx = this.tx = f(), tz = this.tz = f(), sl = this.slope = f(), k = this.k = f(), bank = this.bank = f();
    for (let i = 0; i < n; i++) { const j = W(i + 1); s[i + 1] = s[i] + Math.hypot(x[j] - x[i], z[j] - z[i]); const a = W(i - 1), dx = x[j] - x[a], dz = z[j] - z[a], l = Math.hypot(dx, dz); tx[i] = dx / l; tz[i] = dz / l; sl[i] = (y[j] - y[a]) / l; }
    this.len = s[n];
    for (let i = 0; i < n; i++) { const a = W(i - 2), b = W(i + 2); k[i] = wrapPi(Math.atan2(tz[b], tx[b]) - Math.atan2(tz[a], tx[a])) / (4 * this.len / n); } // + = sağa dönüş
    smooth(k, 12); for (let i = 0; i < n; i++) bank[i] = -clamp(k[i] * 4.6, -.105, .105); smooth(bank, 40);
    // bayraklar
    const at = (X, Z) => { let b = 0, d = 1e9; for (let i = 0; i < n; i++) { const e = (x[i] - X) ** 2 + (z[i] - Z) ** 2; if (e < d) { d = e; b = i; } } return b; }; this.at = at;
    this.bridge = [at(-846, 436), at(-590, 440)]; this.gallery = [at(-742, 60), at(-905, 206)]; this.start = at(-60, 446); this.pit = [at(-330, 440), at(230, 430)];
    const inR = this.inR = (i, [a, b]) => a <= b ? i >= a && i <= b : i >= a || i <= b;
    // bariyer mesafeleri: viraj dışlarında kaçış alanı
    const bl = this.bl = f().fill(9.2), br = this.br = f().fill(9.2);
    for (let i = 0; i < n; i++) { let m = 0; for (let d = -10; d <= 26; d++) { const q = k[W(i - d)]; if (Math.abs(q) > Math.abs(m)) m = q; } const w = sstep(.011, .021, Math.abs(m)) * 8.5; if (m > 0) bl[i] += w; else br[i] += w; if (inR(i, [W(this.bridge[0] - 25), W(this.bridge[1] + 25)]) || inR(i, [W(this.gallery[0] - 25), W(this.gallery[1] + 25)])) bl[i] = br[i] = 8.2; }
    smooth(bl, 90); smooth(br, 90);
    // kenar taşları
    const kl = this.kl = f(), kr = this.kr = f(); for (let i = 0; i < n; i++) { let q = 0; for (let d = -9; d <= 9; d++) { const v = k[W(i + d)]; if (Math.abs(v) > Math.abs(q)) q = v; } if (Math.abs(q) > .0062) { kl[i] = 1; kr[i] = 1; } } smooth(kl, 6); smooth(kr, 6);
    // yarış çizgisi: eğriliği azaltan gevşetme
    const o = this.line = f(), lim = this.half - 1.45, X = f(), Z = f();
    for (const st of [40, 24, 14, 8, 4, 2]) for (let it = 0; it < (st > 8 ? 120 : 220); it++) for (let ph = 0; ph < 2; ph++) for (let i = ph; i < n; i += 2) {
      const a = W(i - st), b = W(i + st), ax = x[a] - tz[a] * o[a], az = z[a] + tx[a] * o[a], bx = x[b] - tz[b] * o[b], bz = z[b] + tx[b] * o[b];
      const t = ((ax + bx) / 2 - x[i]) * -tz[i] + ((az + bz) / 2 - z[i]) * tx[i]; o[i] = clamp(o[i] + (t - o[i]) * .35, -lim, lim);
    }
    smooth(o, 10); for (let i = 0; i < n; i++) { X[i] = x[i] - tz[i] * o[i]; Z[i] = z[i] + tx[i] * o[i]; }
    const lk = this.lineK = f(), v = this.v = f(); for (let i = 0; i < n; i++) { const a = W(i - 4), b = W(i + 4), h1 = Math.atan2(Z[i] - Z[a], X[i] - X[a]), h2 = Math.atan2(Z[b] - Z[i], X[b] - X[i]); lk[i] = wrapPi(h2 - h1) / Math.hypot(X[b] - X[a], Z[b] - Z[a]) * 2; } smooth(lk, 6);
    // hız profili
    const ds = this.len / n; for (let i = 0; i < n; i++) { let q = 30; const kk = Math.max(Math.abs(lk[i]), 1e-4); for (let t = 0; t < 4; t++) q = Math.sqrt((1.32 + .00013 * q * q) * 9.81 / kk); v[i] = Math.min(q, 88); }
    for (let r = 0; r < 2; r++) for (let i = n - 1; i >= 0; i--) { const j = W(i + 1); v[i] = Math.min(v[i], Math.sqrt(v[j] ** 2 + 2 * (10.5 + sl[i] * 9.81) * ds)); }
    for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { const j = W(i - 1); v[i] = Math.min(v[i], Math.sqrt(v[j] ** 2 + 2 * Math.max(.8, Math.min(8.5, 380 / Math.max(v[j], 8)) - sl[i] * 9.81) * ds)); }
    // hızlı arama ızgarası
    this.gc = 24; this.gn = 140; this.grid = new Int32Array(this.gn * this.gn).fill(-1);
  }
  rough(X, Z) { const c = this.gc, g = this.gn, i = clamp(X / c + g / 2 | 0, 0, g - 1), j = clamp(Z / c + g / 2 | 0, 0, g - 1), q = j * g + i; if (this.grid[q] < 0) this.grid[q] = this.at((i + .5 - g / 2) * c, (j + .5 - g / 2) * c); return this.grid[q]; }
  // en yakın nokta: i örnek, t kesir, l yanal (+sağ), h yol yüzeyi yüksekliği
  locate(X, Z, hint, out = {}) {
    const { n, x, z, tx, tz, W } = this; let i = hint ?? this.rough(X, Z), D = (x[i] - X) ** 2 + (z[i] - Z) ** 2;
    const span = hint === undefined ? 40 : 12; let b = i; for (let d = -span; d <= span; d++) { const j = W(i + d), e = (x[j] - X) ** 2 + (z[j] - Z) ** 2; if (e < D) { D = e; b = j; } } i = b;
    let a = (X - x[i]) * tx[i] + (Z - z[i]) * tz[i]; if (a < 0) { i = W(i - 1); } const j = W(i + 1), sx = x[j] - x[i], sz = z[j] - z[i], t = clamp(((X - x[i]) * sx + (Z - z[i]) * sz) / (sx * sx + sz * sz));
    const TX = lerp(tx[i], tx[j], t), TZ = lerp(tz[i], tz[j], t), L = Math.hypot(TX, TZ), cx = x[i] + sx * t, cz = z[i] + sz * t;
    out.i = i; out.t = t; out.tx = TX / L; out.tz = TZ / L; out.l = (X - cx) * -out.tz + (Z - cz) * out.tx; out.s = this.s[i] + t * (this.s[i + 1] - this.s[i]);
    out.y = lerp(this.y[i], this.y[j], t); out.bank = lerp(this.bank[i], this.bank[j], t); out.slope = lerp(this.slope[i], this.slope[j], t); out.bl = lerp(this.bl[i], this.bl[j], t); out.br = lerp(this.br[i], this.br[j], t); return out;
  }
  // yanal konuma göre yüzey yüksekliği (yol + kenar taşı + banket)
  surf(i, t, l) {
    const j = this.W(i + 1), y = lerp(this.y[i], this.y[j], t), b = lerp(this.bank[i], this.bank[j], t), a = Math.abs(l), h = this.half; const c = clamp(l, -h - 3, h + 3);
    let r = y + c * b + (Math.min(a, h) / h) ** 2 * -.06; const kk = lerp(l < 0 ? this.kl[i] : this.kr[i], l < 0 ? this.kl[j] : this.kr[j], t); if (kk > .05 && a > h - .25 && a < h + 1.15) r += .07 * kk * sstep(h - .25, h + .45, a) * (1 - sstep(h + .9, h + 1.15, a)); else if (a > h + .4) r -= Math.min(.12, (a - h - .4) * .06); return r;
  }
  pos(i, t, l, out = V3()) { const j = this.W(i + 1), TX = lerp(this.tx[i], this.tx[j], t), TZ = lerp(this.tz[i], this.tz[j], t), q = 1 / Math.hypot(TX, TZ); return out.set(lerp(this.x[i], this.x[j], t) - TZ * q * l, this.surf(i, t, l), lerp(this.z[i], this.z[j], t) + TX * q * l); }
  idx(s) { s = (s % this.len + this.len) % this.len; let i = Math.min(this.n - 1, s / this.len * this.n | 0); while (i < this.n - 1 && this.s[i + 1] <= s) i++; while (i > 0 && this.s[i] > s) i--; return i; }
  at_s(s, l, out) { const i = this.idx(s); s = (s % this.len + this.len) % this.len; return this.pos(i, (s - this.s[i]) / (this.s[i + 1] - this.s[i]), l, out); }
};
