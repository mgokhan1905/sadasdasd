// Motosiklet örgüleri: gövde, çatal ve gidon, telli teker
import { Oto } from './govde.js';
import { lin, lerp, clamp } from './util.js';
const krom = lin(0xc8c8c4), kara = lin(0x0e0f11), ak = lin(0xffffff), alu = lin(0x8b8e91), sele = lin(0x1d1613), koyu = lin(0x24262a), krem = lin(0xe4dcc6);
const KR = [0, .14, 1, 0], BY = [0, .26, .12, 1], MT = [0, .8, 0, 0], AL = [0, .42, .8, 0], DR = [0, .55, 0, 0];
// Kesiti boyunca değişen yumuşak kapalı gövde; L: [z, orta y, yarı en, yarı boy]
const yumru = (b, L, col, e, n = 14, us = 2.3) => {
  const H = L.map(([z, y, w, h]) => Array.from({ length: n }, (_, k) => { const a = k / n * 6.28319, c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** (2 / us) * w, y + Math.sign(s) * Math.abs(s) ** (2 / us) * h, z]; }));
  for (let i = 0; i < L.length - 1; i++) for (let k = 0; k < n; k++) { const q = (k + 1) % n, A = H[i][k], B = H[i][q], y = (L[i][1] + L[i + 1][1]) / 2; b.y(A, B, H[i + 1][q], H[i + 1][k], [A[0] + B[0], (A[1] + B[1]) - 2 * y, 0], col, e); }
  for (const [i, s] of [[0, Math.sign(L[0][0] - L[1][0])], [L.length - 1, Math.sign(L[L.length - 1][0] - L[0][0])]]) { const c = [0, L[i][1], L[i][0]]; for (let k = 0; k < n; k++) { const A = H[i][k], B = H[i][(k + 1) % n]; b.y(A, B, c, c, [0, 0, s], col, e); } }
};
const camurluk = (b, zc, r, R0, a0, a1, w, col, e, n = 14) => { for (let i = 0; i < n; i++) { const A = lerp(a0, a1, i / n), B = lerp(a0, a1, (i + 1) / n), P = (a, x) => [x * w, r + Math.cos(a) * (R0 - Math.abs(x) ** 3 * .03), zc + Math.sin(a) * (R0 - Math.abs(x) ** 3 * .03)]; for (const [x0, x1] of [[-1, -.6], [-.6, 0], [0, .6], [.6, 1]]) { const m = (A + B) / 2, D = [(x0 + x1) * .4, Math.cos(m), Math.sin(m)]; b.y(P(A, x0), P(B, x0), P(B, x1), P(A, x1), D, col, e); b.y(P(A, x0), P(B, x0), P(B, x1), P(A, x1), D.map(q => -q), kara, MT); } } };

export function motorGovde(d, type, az) {
  const b = new Oto(), P = {}, t = (p, r, c = koyu, e = DR, n = az ? 4 : 8) => b.boru(p, r, r, c, e, n), wb = d.wb, r = d.r;
  if (type === 'kurye') { // basamaklı kurye motoru, arkada sandık
    yumru(b, [[-.86, .62, .05, .05], [-.8, .62, .13, .1], [-.55, .58, .17, .16], [-.25, .52, .17, .17], [-.05, .45, .14, .14], [.02, .42, .08, .1]], ak, BY);
    b.yuz((u, v) => { const x = (u - .5) * 2, y = .3 + v * .52; return [x * lerp(.19, .15, v), y, .36 + v * .1 - x * x * .07]; }, 10, 8, [0, .1, 1], ak, BY); b.yuz((u, v) => { const x = (u - .5) * 2, y = .3 + v * .52; return [x * lerp(.19, .15, v), y, .345 + v * .1 - x * x * .07]; }, 10, 8, [0, 0, -1], krem, DR);
    b.box(0, .27, .16, .34, .05, .44, ak, BY); b.box(0, .32, .16, .3, .012, .4, kara, MT); t([[0, .82, .45], [0, .3, .36]], .035, ak, BY); t([[0, .3, .3], [0, .3, -.4]], .04);
    yumru(b, [[-.62, .74, .1, .04], [-.55, .755, .14, .055], [-.2, .75, .13, .055], [.0, .745, .08, .04]], sele, DR); yumru(b, [[-.5, .33, .1, .09], [-.2, .33, .13, .11], [-.05, .33, .09, .08]], alu, AL, 10);
    b.boru([[.13, .24, -.12], [.15, .22, -.4], [.15, .28, -.82]], .035, .035, krom, KR, 8); for (const s of [-1, 1]) t([[s * .12, .56, -.6], [s * .1, r, -wb]], .022, krom, KR);
    b.box(0, .82, -.66, .46, .36, .42, krem, DR); b.box(0, 1.18, -.66, .48, .035, .44, ak, BY); b.box(0, .92, -.66, .464, .06, .424, ak, BY); b.box(0, .77, -.6, .3, .05, .36, koyu, DR); b.box(0, 1.1, -.447, .1, .035, .012, krom, KR);
    b.box(0, .6, -.885, .13, .05, .03, lin(0x8a1010), [2, .15, 0, 0]); b.box(0, .4, -.9, .17, .13, .01, lin(0xe6e2d4), [0, .45, 0, 0]);
  } else { // Rüzgâr 350
    const zu = [[0, .86, .47], [0, .84, .3], [0, .8, 0], [0, .76, -.32], [0, .78, -.72]]; t(zu, .021); for (const s of [-1, 1]) { t([[0, .78, .46], [s * .07, .5, .36], [s * .1, .25, .26], [s * .1, .22, -.12], [s * .09, .44, -.2], [s * .09, .74, -.34], [s * .1, .74, -.74]], .016); t([[s * .1, .42, -.16], [s * .105, .35, -.42], [s * .11, r, -wb]], .02); b.boru([[s * .125, .7, -.56], [s * .12, .36, -wb + .02]], .017, .017, krom, KR, 6); if (!az) for (let i = 0; i < 9; i++) b.torna([[-.006, .036], [.006, .036]], s * .1235, .42 + i * .026, -wb + .037 + i * .0125, 8, krom, KR, 1); }
    yumru(b, [[.4, .87, .035, .04], [.36, .885, .1, .075], [.25, .895, .148, .105], [.08, .885, .15, .11], [-.08, .86, .118, .09], [-.17, .845, .075, .06], [-.19, .84, .04, .04]], ak, BY, az ? 10 : 20, 2.5); b.box(0, .985, .2, .07, .02, .07, krom, KR);
    for (const s of [-1, 1]) yumru(b, [[.24, .885, .002, .035], [.1, .88, .002, .05], [-.05, .865, .002, .03]].map(([z, y, w, h]) => [z, y, w, h]).map(q => q), kara, DR, 8);
    yumru(b, [[-.16, .855, .07, .025], [-.2, .86, .1, .04], [-.4, .845, .125, .05], [-.62, .855, .13, .052], [-.68, .87, .12, .05], [-.72, .88, .09, .035]], sele, DR, az ? 8 : 16); yumru(b, [[-.66, .85, .12, .06], [-.76, .885, .125, .075], [-.86, .9, .1, .06], [-.93, .905, .045, .03]], ak, BY, az ? 8 : 16);
    yumru(b, [[.24, .33, .1, .08], [.16, .33, .16, .125], [-.02, .33, .17, .135], [-.16, .35, .15, .1], [-.2, .36, .08, .06]], alu, AL, az ? 8 : 14); for (const s of [-1, 1]) { b.torna([[0, .105], [.014, .1], [.024, .07], [.026, 0]], s * .165, .33, .06, az ? 8 : 18, krom, KR, 0, s); b.torna([[0, .075], [.012, .07], [.02, 0]], s * .15, .35, -.1, az ? 8 : 14, alu, AL, 0, s); }
    for (let i = 0; i < (az ? 4 : 10); i++) b.box(0, .44 + i * (az ? .06 : .024), .14 + i * .003, i > 7 ? .2 : .23, .011, .2, i > 7 ? krom : alu, AL); b.box(0, .44, .14, .15, .25, .14, koyu, DR); b.box(0, .69, .16, .14, .05, .13, alu, AL); b.boru([[.03, .6, .04], [.07, .6, -.06]], .028, .028, koyu, AL, 8); yumru(b, [[-.04, .6, .05, .05], [-.16, .6, .07, .075], [-.2, .6, .05, .05]], kara, DR, 10);
    for (const s of [-1, 1]) { b.boru([[s * .06, .62, .22], [s * .08, .58, .33], [s * .11, .4, .36], [s * .15, .25, .26], [s * .165, .23, .05], [s * .17, .25, -.2]], .021, .021, krom, KR, az ? 5 : 9); b.boru([[s * .17, .25, -.16], [s * .175, .265, -.3], [s * .185, .31, -.62], [s * .19, .335, -.88]], .038, .038, krom, KR, az ? 6 : 12); b.box(s * .2, .33, -.12, .11, .022, .035, kara, DR); }
    camurluk(b, -wb, r, r + .045, -1.75, .35, .07, ak, BY, az ? 7 : 16); for (const s of [-1, 1]) yumru(b, [[-.36, .6, .004, .02], [-.3, .61, .012, .09], [-.2, .62, .012, .1], [-.13, .62, .004, .06]].map(q => q), koyu, DR, 8);
    b.torna([[0, .036], [-.03, .032], [-.036, 0]], 0, .8, -.93, 12, lin(0x8a1010), [2, .15, 0, 0], 1); b.box(0, .58, -.99, .17, .13, .01, lin(0xe6e2d4), [0, .45, 0, 0]); t([[0, .72, -.95], [0, .6, -.985]], .01, krom, KR, 5);
  }
  const g = b.build(40); g.userData = { P }; return g;
}
// Direksiyonla dönen ön takım: başlık noktası çevresinde (0, by, bz)
export const BAS = { ruzgar: [.82, .47], kurye: [.8, .46] };
export function catal(d, type, az) {
  const b = new Oto(), [by, bz] = BAS[type], wz = d.wb - bz, wy = d.r - by, k = type === 'kurye', g = k ? .2 : .21, gen = k ? .3 : .33;
  for (const s of [-1, 1]) { b.boru([[s * .085, .06, -.01], [s * .085, wy * .5, wz * .5], [s * .085, wy, wz]], k ? .016 : .02, k ? .016 : .02, k ? krom : alu, k ? KR : AL, az ? 5 : 8); if (!k) b.boru([[s * .085, wy * .45, wz * .45], [s * .085, wy * .98, wz * .98]], .027, .027, koyu, DR, az ? 5 : 8); }
  for (const y of k ? [0] : [.05, -.12]) b.box(0, y, -y * .3 + .0, .23, .03, .07, alu, AL);
  b.boru([[-gen, g, -.16], [-gen * .62, g + .015, -.08], [-.08, g - .06, 0], [.08, g - .06, 0], [gen * .62, g + .015, -.08], [gen, g, -.16]], .0125, .0125, krom, KR, az ? 5 : 8, 1); b.box(0, .05, -.02, .07, g - .09, .05, alu, AL);
  for (const s of [-1, 1]) { b.boru([[s * (gen - .1), g + .006, -.128], [s * (gen + .02), g, -.166]], .019, .019, kara, DR, 8); b.boru([[s * (gen - .13), g + .005, -.09], [s * (gen + .01), g - .01, -.11]], .006, .006, krom, KR, 5); b.boru([[s * (gen - .14), g + .02, -.1], [s * (gen - .06), g + .15, -.12]], .005, .005, krom, KR, 5); b.torna([[0, .05], [-.008, .048], [-.016, 0]], s * (gen - .05), g + .19, -.12, 14, kara, DR, 1, -1); b.torna([[0, 0.046], [-.001, 0]], s * (gen - .05), g + .19, -.122, 14, krom, [0, .05, 1, 0], 1, 1); }
  const lz = k ? .07 : .1, ly = k ? .1 : .03; b.torna([[-.1, 0], [-.1, .03], [-.06, .068], [0, .083], [.012, .086, krom, KR], [.02, .078, krom, KR]].map(q => q), 0, ly, lz, az ? 9 : 20, k ? ak : kara, k ? BY : DR, 1); b.torna([[.012, .078], [.026, .05], [.032, 0]], 0, ly, lz, az ? 9 : 20, lin(0xf4ecd8), [1, .08, 0, 0], 1);
  if (!k) for (const s of [-1, 1]) { b.torna([[0, .038], [.012, .038], [.013, 0]], s * .045, g - .02, -.0, 12, krom, KR, 1, -1); b.torna([[.013, .033], [.0135, 0]], s * .045, g - .02, -.0, 12, lin(0xdedace), DR, 1, -1); }
  camurluk(b, wz, wy, d.r + .035, -1.35, .95, .058, ak, BY, az ? 6 : 13); const h = b.build(40); return h;
}
export function telTeker(r, type, az) {
  const b = new Oto(), k = type === 'kurye', W = k ? .045 : .05, jr = r * (k ? .72 : .76), n = az ? 14 : 30;
  for (const s of [-1, 1]) { b.torna([[0, r], [W * .55, r * .99], [W * .9, r * .95], [W, r * .89], [W * .9, r * .82], [W * .7, jr], [W * .6, jr * .97, krom, KR], [W * .72, jr * .94, krom, KR], [W * .5, jr * .9, krom, KR], [0, jr * .9, krom, KR]], 0, 0, 0, n, lin(0x141416), MT, 0, s); b.torna([[0, r * .1], [W * 1.05, r * .1], [W * 1.1, r * .17], [W * 1.25, r * .17], [W * 1.3, r * .05], [W * 1.3, 0]], 0, 0, 0, az ? 8 : 16, alu, AL, 0, s); }
  const m = k ? 5 : az ? 10 : 32; for (let i = 0; i < m; i++) { const s = i % 2 ? 1 : -1, a = i / m * 6.28319, c = a + (k ? 0 : (i % 4 < 2 ? .5 : -.5)), R1 = jr * .92; b.boru([[s * W * (k ? 0 : .9), Math.cos(a) * r * .15, Math.sin(a) * r * .15], [0, Math.cos(c) * R1, Math.sin(c) * R1]], k ? .012 : .0024, k ? .02 : .0024, k ? alu : krom, k ? AL : KR, k ? 6 : 3, 0); }
  if (!az) for (let i = 0; i < 40; i++) { const P = (t, u) => [u, Math.cos(t) * (r + .001) - Math.abs(u) * .06 * Math.cos(t), Math.sin(t) * (r + .001) - Math.abs(u) * .06 * Math.sin(t)], a = i / 40 * 6.28319; b.y(P(a, -W * .5), P(a + .03, -W * .5), P(a + .09, W * .5), P(a + .06, W * .5), [0, Math.cos(a), Math.sin(a)], lin(0x050506), MT); }
  return b.build(38);
}
