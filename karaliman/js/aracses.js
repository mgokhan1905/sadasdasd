// Araç sesi: her motorun kendi silindir düzeni, vites, egzoz patlaması, lastik ve zemin sesi, geçen arabalar
import { G, clamp, lerp } from './util.js';
import { yolYak } from './kiyi.js';

// cyl silindir, b gövde frekansı, h ses parlaklığı, t tıkırtı (dizel), k vuruş düzensizliği, r rölanti ve en yüksek devir
const MOT = {
  sedan: { cyl: 4, b: 105, h: .5, t: .12, k: .1, r: [820, 5400] }, kucuk: { cyl: 2, b: 150, h: .75, t: .3, k: .2, r: [950, 5600] }, coupe: { cyl: 6, b: 92, h: .85, t: .06, k: .06, r: [850, 6400], pat: 1 },
  luks: { cyl: 8, b: 62, h: .32, t: .03, k: .28, r: [620, 4600] }, minibus: { cyl: 4, b: 84, h: .6, t: .75, k: .14, r: [760, 4000] }, kamyon: { cyl: 6, b: 52, h: .55, t: 1, k: .12, r: [560, 2700] },
  ruzgar: { cyl: 2, b: 98, h: 1, t: .1, k: .42, r: [1000, 6600], pat: 1 }, kurye: { cyl: 1, iki: 1, b: 230, h: 1.1, t: .16, k: .12, r: [1300, 7600] }, tekne: { cyl: 4, b: 58, h: .4, t: .8, k: .16, r: [600, 2600] }, surat: { cyl: 8, b: 74, h: .7, t: .1, k: .2, r: [700, 4400] },
};
const mot = c => MOT[c.type] || (c.tekne ? MOT.tekne : MOT[c.d.van ? 'minibus' : c.d.truck ? 'kamyon' : 'sedan']), R0 = 1800, DV = 8;
let A, bus, noise, tam = {}, ben, gecen = [], yol, cak, cay, cig, cig2, dam, iv = 0, dv0 = 0, kes = 0, fren;

// Vites kutusu: geri düşme payı var, sınırda gidip gelmez
export const vitesHiz = (i, max) => max * Math.pow((i + 1) / 4, 1.33);
export function vitesSec(v, f, max) { f = Math.abs(f); while (v < 3 && f > vitesHiz(v, max) * .97) v++; while (v > 0 && f < vitesHiz(v - 1, max) * .8) v--; return v; }

// Motorun birkaç turluk sesi bir kez hesaplanır; devir çalma hızıyla değişir. yuk: gaza basılı hali
function dongu(k, yuk) {
  const ad = k + yuk; if (tam[ad]) return tam[ad]; const m = MOT[k], sr = A.sampleRate, tur = 60 / R0 * (m.iki ? 1 : 2), n = Math.round(tur * DV * sr), B = A.createBuffer(1, n, sr), d = B.getChannelData(0); let s = 7; const rn = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const sil = Array.from({ length: m.cyl }, (_, i) => [1 + (rn() - .5) * m.k * 1.6, (i / m.cyl) + (rn() - .5) * m.k * .5 / m.cyl]);
  for (let c = 0; c < DV; c++) for (const [g, f] of sil) { const t0 = (c + f + (rn() - .5) * .012) * tur, G0 = g * (.92 + rn() * .16), L = Math.min(n, Math.round(sr * .09)), f1 = m.b * (.97 + rn() * .06), at = yuk ? 70 : 95; let lp = 0; const i0 = Math.round(((t0 + tur * DV) % (tur * DV)) * sr);
    for (let i = 0; i < L; i++) { const t = i / sr, e = Math.exp(-t * at) * Math.min(1, t * 1800), w = 6.2832 * t; lp += ((rn() * 2 - 1) - lp) * (yuk ? .32 : .14); let v = Math.sin(w * f1) + .55 * Math.sin(w * f1 * 2.03 + .4) + (yuk ? m.h : m.h * .3) * (.5 * Math.sin(w * f1 * 3.9) + .35 * Math.sin(w * f1 * 6.3)); v = v * e + lp * (yuk ? 1.1 : .55) * Math.exp(-t * 160) * m.h; if (m.t) v += (rn() * 2 - 1) * m.t * .5 * Math.exp(-Math.abs(t - .004) * 900) + Math.sin(w * 1900) * m.t * .22 * Math.exp(-t * 420); d[(i0 + i) % n] += v * G0; } }
  let mx = 0, or = 0; for (let i = 0; i < n; i++) or += d[i]; or /= n; for (let i = 0; i < n; i++) mx = Math.max(mx, Math.abs(d[i] -= or)); for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i] / mx * (yuk ? 2 : 1.3)); return tam[ad] = B;
}
const turu = c => MOT[c.type] ? c.type : c.tekne ? 'tekne' : c.d.van ? 'minibus' : c.d.truck ? 'kamyon' : 'sedan';
function kanal(k, cift) { const g = A.createGain(), f = A.createBiquadFilter(), S = []; f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = 0; for (const y of cift ? [0, 1] : [0]) { const s = A.createBufferSource(), q = A.createGain(); s.buffer = dongu(k, y); s.loop = true; s.connect(q).connect(f); s.start(0, Math.random() * .2); S.push([s, q]); } f.connect(g); return { k, g, f, S, bit() { g.gain.setTargetAtTime(0, A.currentTime, .05); setTimeout(() => { S.forEach(([s]) => s.stop()); g.disconnect(); }, 400); } }; }
const dng = (type, fr, q) => { const s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.frequency.value = fr; f.Q.value = q; g.gain.value = 0; s.connect(f).connect(g).connect(bus); s.start(0, Math.random()); return { s, f, g }; };
export function aracSesKur(ctx, b, nb) { A = ctx; bus = b; noise = nb; yol = dng('lowpass', 500, .4); cak = dng('bandpass', 2600, .7); cay = dng('bandpass', 240, 1.4); cig = dng('bandpass', 1150, 9); cig2 = dng('bandpass', 1900, 12); dam = dng('bandpass', 850, .8); fren = dng('bandpass', 3100, 30); for (let i = 0; i < 3; i++) { const p = A.createStereoPanner ? A.createStereoPanner() : A.createGain(); p.connect(bus); gecen.push({ p, c: null, h: null }); } }

// Zemin: 0 asfalt, 1 toprak ve çakıl, 2 parke
export function zeminTuru(x, z) { if (G.kirda?.(x, z)) { const r = yolYak(x, z, 9); return r && r.d < r.w ? 0 : 1; } return Math.abs(z + 4) < 2 && Math.abs(x) < 484 ? 2 : 0; }
// Devir 0..1: vitesin hız aralığından; vites atarken ve boşta gaz verince de oynar
function devir(c, dt) { const v = Math.abs(c.speed), max = c.d.max, g = c.tekne ? 3 : c.vses = vitesSec(c.vses || 0, v, max), t = c.tekne ? clamp(v / max, 0, 1) * .8 + c.thr * .2 : clamp(v / vitesHiz(g, max), 0, 1.05), bos = c.thr * (c.ctl?.h ? .8 : .28); const r = c.vs > 0 ? t * .7 : Math.max(t * .95, v < 2.5 ? bos : 0); c.rpm = lerp(c.rpm || 0, r, 1 - Math.exp(-(r > c.rpm ? 9 : 6) * dt)); return c.rpm; }
function cal(K, c, dt, kz, dop = 1) { const m = MOT[K.k], t = A.currentTime, r = devir(c, dt), dv = lerp(m.r[0], m.r[1], r) * (1 + Math.sin(G.t * 9 + c.x) * .004), hiz = dv / R0 * dop, y = c.vs > 0 ? 0 : c.thr; for (const [s] of K.S) s.playbackRate.setTargetAtTime(hiz, t, .025); if (K.S[1]) { K.S[0][1].gain.setTargetAtTime(.85 - y * .5, t, .05); K.S[1][1].gain.setTargetAtTime(y * .85, t, .05); } K.f.frequency.setTargetAtTime(420 + r * 2600 + y * 1900 * m.h, t, .05); K.g.gain.setTargetAtTime(kz * (.55 + r * .35 + y * .3), t, .05); return dv; }
function pat(kuv) { const t = A.currentTime, s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(); s.buffer = noise; f.type = 'lowpass'; f.frequency.value = 900 + Math.random() * 900; g.gain.setValueAtTime(.26 * kuv, t); g.gain.exponentialRampToValueAtTime(.001, t + .09); s.connect(f).connect(g).connect(bus); s.start(t, Math.random(), .12); }
export function vitesTik() { if (!A) return; const t = A.currentTime, o = A.createOscillator(), g = A.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(70, t + .06); g.gain.setValueAtTime(.13, t); g.gain.exponentialRampToValueAtTime(.001, t + .08); o.connect(g).connect(bus); o.start(t); o.stop(t + .1); }

export function aracSes(dt) {
  const P = G.player, c = P?.car, t = A.currentTime, S = (n, v, k = .06) => n.g.gain.setTargetAtTime(v, t, k), on = c && !c.dead && !G.menu;
  if (on) { const k = turu(c), m = MOT[k]; if (!ben || ben.k !== k) { ben?.bit(); ben = kanal(k, 1); ben.g.connect(bus); } cal(ben, c, dt, .3); if (c.vses !== c.vses0) { if (c.vses > c.vses0) { vitesTik(); if (m.pat && c.thr > .7) pat(.7); } c.vses0 = c.vses; }
    if (m.pat && dv0 > .5 && c.thr < .1 && c.rpm > .45 && (kes -= dt) < 0) { kes = .05 + Math.random() * .2; pat(.35 + Math.random() * .5); } dv0 = c.thr < .1 ? dv0 * Math.exp(-1.6 * dt) : c.rpm; } else if (ben) { ben.bit(); ben = null; }
  // lastik ve zemin
  const v = on && !c.tekne ? Math.abs(c.speed) : 0, z = on ? zeminTuru(c.x, c.z) : 0, h = clamp(v / 32, 0, 1), sl = on ? clamp((c.slip - 3) / 7, 0, 1) : 0, ku = 1 - G.wet * .75; iv += v * dt;
  S(yol, z === 1 ? h * .3 : h * h * .2 + h * .05); yol.f.frequency.setTargetAtTime(260 + v * 22, t, .1); S(cak, (z === 1 ? h * .16 : 0) + G.wet * h * .17 + (z === 1 ? sl * .2 : 0)); cak.f.frequency.value = G.wet > .4 && z !== 1 ? 4200 : 2300; S(cay, z === 2 ? Math.min(1, h * 2) * .5 * (.6 + .4 * Math.sin(iv * 9)) : 0, .012);
  const p = c?.d.truck || c?.d.van ? .78 : c?.d.motor ? 1.25 : 1; S(cig, z === 1 ? 0 : sl * .5 * ku, .035); S(cig2, z === 1 ? 0 : sl * .2 * ku, .035); cig.f.frequency.setTargetAtTime((900 + sl * 320 + Math.sin(t * 31) * 26) * p, t, .03); cig2.f.frequency.setTargetAtTime((1620 + sl * 420) * p, t, .03); S(dam, on ? G.rain * .11 : 0, .3); S(fren, on && c.brake && v > .8 && v < 6 && (c.d.truck || c.d.van || c.hp < c.max * .5) ? .3 : 0, .08);
  // yakından geçen arabalar: uzaklık, yön ve hızla kayan perde
  const L = G.menu ? [] : G.cars.filter(q => q !== c && !q.dead && (q.driver || q.ai || q.foe) && Math.hypot(q.x - P.x, q.z - P.z) < 48).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z)).slice(0, 3);
  for (const e of gecen) if (e.c && !L.includes(e.c)) { e.h.bit(); e.c = e.h = null; }
  for (const q of L) { let e = gecen.find(e => e.c === q); if (!e) { e = gecen.find(e => !e.c); if (!e) continue; e.c = q; e.h = kanal(turu(q)); e.h.g.connect(e.p); }
    const dx = q.x - P.x, dz = q.z - P.z, d = Math.hypot(dx, dz) || 1, yak = -((q.vx - (c?.vx || 0)) * dx + (q.vz - (c?.vz || 0)) * dz) / d; cal(e.h, q, dt, .42 * Math.pow(clamp(1 - d / 48, 0, 1), 2) * (c ? .7 : 1), clamp(1 + yak / 300, .82, 1.2)); e.p.pan?.setTargetAtTime(clamp((-dx * Math.cos(G.camYaw || 0) + dz * Math.sin(G.camYaw || 0)) / d * .8, -1, 1), t, .06); }
}
export const aracSesDurum = () => ({ ben: ben?.k, hiz: ben?.S[0][0].playbackRate.value, gecen: gecen.filter(e => e.c).length, tam: Object.keys(tam).length });
export { dongu as _dongu };
