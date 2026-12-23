// Nişancı tüfeğinin dürbünü: göz hizası kamera, yakınlık kademeleri, nefes, mesafe ölçer
import { G, V, Solid, clamp, damp } from './util.js';
import { hitPerson } from './world.js';
import { input } from './ui.js';
import { sfx } from './audio.js';

const T30 = Math.tan(Math.PI / 6), $ = q => document.querySelector(q);
export const dur = { on: 0, a: 0, i: 0, kat: 4, nefes: 1, bitik: 0, tut: 0, m: 0, mT: 0 };
const uzun = () => !!(!G.gece && G.parca?.().tufek?.dur), kademe = () => uzun() ? [4, 8, 12] : [4, 8];
export const durFov = () => 2 * Math.atan(T30 / dur.kat) * 180 / Math.PI;
export const durbunVar = () => dur.on;
export function yakinlik(d = 1, dongu) { const K = kademe(), n = dongu ? (dur.i + 1) % K.length : clamp(dur.i + d, 0, K.length - 1); if (n !== dur.i) sfx.ui('tik'); dur.i = n; }
// Uzaktaki insanlar dürbünle bakılınca yakındaymış gibi ayrıntılı çizilir
G.durUzak = (n, d) => { if (!dur.on || d < 14) return d; const p = G.player, x = (n.x - p.x) / d, z = (n.z - p.z) / d; return x * Math.sin(G.camYaw) + z * Math.cos(G.camYaw) > Math.cos(.62 / dur.kat + 1.2 / d) ? d / dur.kat : d; };

// Kamera karesi: dürbündeyse kamerayı yerleştirir ve 1 döner
export function durbunKam(dt, p, aim, kam, goz) {
  const ist = aim && p.weapon === 'tufek' && !G.cut && !p.dead; dur.a = damp(dur.a, ist ? 1 : 0, ist ? 16 : 26, dt); const on = ist && dur.a > .72 ? 1 : 0;
  if (on !== dur.on) { dur.on = on; dur.kat = kademe()[dur.i = Math.min(dur.i, kademe().length - 1)]; document.body.classList.toggle('durbun', !!on); sfx.ui('tik'); }
  dur.kat = damp(dur.kat, kademe()[dur.i] || 4, 12, dt); const tut = on && input.k.ShiftLeft && !dur.bitik; dur.tut = tut ? 1 : 0; dur.nefes = clamp(dur.nefes + (tut ? -dt / 4.5 : dt / 6), 0, 1); if (dur.nefes <= 0) dur.bitik = 1; else if (dur.nefes > .4) dur.bitik = 0; if (!on) return 0;
  const t = G.t, sal = .0034 * (tut ? .1 : dur.bitik ? 1.7 : 1) * (p.speed > .4 ? 2.6 : 1) * (p.cv ? .55 : 1) * (p.h.limp > 0 ? 1.5 : 1); dur.s = damp(dur.s ?? sal, sal, 7, dt); const y = G.camYaw + dur.s * (Math.sin(t * .83) + .45 * Math.sin(t * 2.1 + 1)), e = G.camPitch + dur.s * (.8 * Math.sin(t * 1.27 + .6) + .3 * Math.sin(t * 3.1)), f = V(Math.sin(y) * Math.cos(e), Math.sin(e), Math.cos(y) * Math.cos(e));
  kam.position.set(p.x + f.x * .12, goz, p.z + f.z * .12); kam.lookAt(V().copy(kam.position).addScaledVector(f, 10)); p.h.root.visible = false;
  let h = hitPerson(kam.position, f, 180, p); if (h && Solid.ray(kam.position, f, h.t - .3)) h = null; p.onFoe = h && h.p.kind !== 'ped' && !h.p.ally;
  if ((dur.mT -= dt) < 0) { dur.mT = .12; const r = Solid.ray(kam.position, f, 400), g = f.y < -.002 ? (kam.position.y - G.groundY(p.x, p.z)) / -f.y : 1e9; dur.m = Math.min(r ? r.t : 1e9, h ? h.t : 1e9, g); } return 1;
}
let e1 = '', dg = null;
export function durbunHud() {
  const el = $('#dur'); if (!dur.on) return; el.classList.toggle('hot', !!G.player.onFoe); $('#dur .nf').style.transform = `scaleX(${dur.nefes.toFixed(3)})`; el.classList.toggle('bt', !!dur.bitik); const s = (dur.m > 400 ? '---' : Math.round(dur.m)) + '|' + kademe()[dur.i]; if (s !== e1) { e1 = s; const [m, k] = s.split('|'); $('#dur .ms').textContent = m + ' m'; $('#dur .kt').textContent = k + 'x'; }
}
// Telefonda dürbündeyken iki düğmenin adı ve işi değişir
export function durbunDugme() { if (dg === dur.on) return; dg = dur.on; for (const b of document.querySelectorAll('#btns button')) { b.dataset.ad ||= b.textContent; const y = { Koş: 'Nefes', Silah: 'Yakınlık' }[b.dataset.ad]; if (y) b.textContent = dur.on ? y : b.dataset.ad; if (['Adam', 'Islık', 'Taş', 'Zıpla'].includes(b.dataset.ad)) b.classList.toggle('dgz', !!dur.on); } }
