// Trio Meydan'ın planı: yapı izleri ve merdiven OpenStreetMap'ten, bahçe ve havuz düzeni uydu ve fotoğraflardan; ölçek 1:1, yön gerçek.
// Gerçek koordinat (40.2231 K, 28.8505 D) oyun adasında göle düşer; yapı topluluğu bu yüzden doğu kapısının hemen dışında durur.
import { clamp, lerp, smooth } from './util.js';
export const TX = 630, TZ = 228, TM = .6, TS = 5.1; // yerel sıfır noktası; meydan ve cadde kotu
export const dn = (e, n) => [TX + e, TZ - n]; // metre: doğu, kuzey -> dünya
const cer = (p, q) => { const [x, z] = dn(...p), [u, v] = dn(...q), L = Math.hypot(u - x, v - z), c = (u - x) / L, s = -(v - z) / L; return { x, z, a: Math.atan2(s, c), c, s, L }; }; // ön cephe p'den q'ya; yerel +z meydana bakar
export const B = cer([-24.6, -18.8], [18.5, 24.9]), A = cer([37.7, -4.4], [-28.8, -35.3]), C = cer([16.7, 41.8], [36.1, .2]), SP = cer([-21, -51.4], [-5.5, -87.2]), SK = cer([19.3, -33.4], [-21, -51.4]);
export const yer = (F, x, z) => { const u = x - F.x, v = z - F.z; return [u * F.c - v * F.s, u * F.s + v * F.c]; }, dunya = (F, x, z) => [F.x + x * F.c + z * F.s, F.z - x * F.s + z * F.c];
export const KAV = { x: TX - 65, z: TZ + 22, r: 18.6, y: TS }; // dönel kavşak
// Parsel: kaplamaların çizildiği, arazinin altına indiği alan
export const PAR = [[24, 64], [15, 62], [-4.5, 46], [-40, 9], [-47, -4], [-50.5, -12], [-50.5, -25], [-40, -38], [-32, -53], [-16, -90], [-8, -107], [31.7, -80.5], [59.9, -1.1], [69.4, 27.1], [51.2, 41.9]].map(q => dn(...q));
const X0 = 580, X1 = 702, Z0 = 162, Z1 = 337;
export const trioda = (x, z) => { if (x < X0 || x > X1 || z < Z0 || z > Z1) return false; let c = false; for (let i = 0, j = PAR.length - 1; i < PAR.length; j = i++) { const a = PAR[i], b = PAR[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
export const trioUz = (x, z) => { if (trioda(x, z)) return 0; let m = 1e9; for (let i = 0, j = PAR.length - 1; i < PAR.length; j = i++) { const a = PAR[j], b = PAR[i], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); m = Math.min(m, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)); } return m; };
// Doğal zemin: cadde kavşaktan kuzeydoğuya ve güneye iner, meydan bir kat aşağıdadır
export const dogal = (x, z) => { const u = .7 * (x - KAV.x) - .7 * (z - KAV.z), v = z - KAV.z, h = TM + (TS - TM) * (1 - smooth(30, 90, u)) * (1 - .7 * smooth(14, 72, v)) * (1 - smooth(600, 660, x + v * .4)); return h > KAV.y ? lerp(KAV.y, h, smooth(18.6, 37, Math.hypot(x - KAV.x, z - KAV.z))) : h; }; // önü kavşağa hafif eğimle bağlanır
// Merdiven A bloğunun ekseninde iner: ax 70,4 (cadde) -> 56,2 (meydan)
export const MER = { x0: 56.2, x1: 70.4, z0: 4.4, z1: 9.2 };
export function trioY(x, z) {
  const [bx, bz] = yer(B, x, z); if (bz <= 0 && bz > -15.95 && bx > 0 && bx < B.L) return TM + .15;
  if (bz > 0) { const [ax, az] = yer(A, x, z); if (az > -10) { if (ax < MER.x0) return TM + .15; if (ax < MER.x1) { if (az < 2.6) return TM + .15; const t = (ax - MER.x0) / (MER.x1 - MER.x0); return TM + .15 + (TS - TM) * (az > MER.z0 && az < MER.z1 ? t : Math.min(1, (Math.floor(t * 5) + 1) / 5)); } } }
  return dogal(x, z) + .15;
}
// Yaya yönlendirmesi: meydan içi ile dışı arasında merdiven ya da B ile C arasındaki kuzey geçidi
const ic = (x, z, y) => { if (!trioda(x, z) || y > TM + 3) return false; const [bx, bz] = yer(B, x, z); if (bz > -16 && bz <= 0 && bx > 0 && bx < B.L) return true; const [ax, az] = yer(A, x, z); if (bz <= 0 || az < -10 || ax > 70) return false; const [cx, cz] = yer(C, x, z); return cz > -15.5 || cx < 0; };
const KAP = [[dunya(A, 72, 6.8), dunya(A, 54.6, 6.8)], [dunya(B, 67, -19), dunya(B, 65.5, 2.5)]];
export function trioAra(n, tx, tz) {
  const g = trioda(n.x, n.z), h = trioda(tx, tz); if (!g && !h) return null; const a = ic(n.x, n.z, n.y), b = ic(tx, tz, 0), U = p => Math.hypot(n.x - p[0], n.z - p[1]); const [ax, az] = yer(A, n.x, n.z), mer = az > MER.z0 - .4 && az < MER.z1 + .4 && ax > MER.x0 && ax < 71.4;
  const gec = (x, z) => { const [u, v] = yer(B, x, z); return u > 61.4 && u < 71 && v > -17.8 && v < .6; }; if (mer) return KAP[0][b ? 1 : 0]; if (gec(n.x, n.z)) return gec(tx, tz) ? null : KAP[1][b ? 1 : 0]; if (a === b || gec(tx, tz) && !a) return null; const [d, i] = KAP.map(q => [U(q[a ? 1 : 0]) + Math.hypot(tx - q[a ? 0 : 1][0], tz - q[a ? 0 : 1][1]), q]).sort((p, q) => p[0] - q[0])[0]; const yk = i[a ? 1 : 0]; return U(yk) < 1.8 ? i[a ? 0 : 1] : yk;
}
