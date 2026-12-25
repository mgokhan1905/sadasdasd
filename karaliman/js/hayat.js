// Şehrin gündelik hayatı: ortaklar, tanıklar, sokak olayları, karşı baskınlar, mekân kadroları, gazino, hikâyeli yolcular
import { sehirAct, sehirKare, manSil } from './sehir.js';
import { G, V, Solid, clamp, dist2, wrap, dampAng, R } from './util.js';
import { sites, places, blocks, XS, ZS, hwX, hwZ, DIST, districtAt } from './city.js';
import { NPC, WEAPONS, crewCar, crime } from './world.js';
import { Car } from './cars.js';
import { Human } from './anim.js';
import { LOOKS } from './humans.js';
import { ui, input, esc } from './ui.js';
import { sfx } from './audio.js';
import { rooms } from './mekan.js';
import { booths } from './sokak.js';
import { dostOl, semtDostu, hafizaAct, updateHafiza, dostIkon, dostSil, sevgi, korku } from './hafiza.js';
import { updateTren } from './tren.js';
import { adaAct, adaIkon, adaSil, updateAda } from './ada.js';
import { gizliAct, updateGizli } from './gizli.js';
import { yasayanAct, yasayanIkon, yasayanKare } from './yasayan.js';
import { evAct, evIkon, evKare } from './evim.js';
import { kirisAct, kirisIkon, kirisKare } from './kiris.js';
import { denizAct, denizIkon, denizSil, updateDeniz } from './deniz.js';
import { durakAct, durakIkon, durakSil, updateDurak } from './durak.js';
import { dukkanAct, updateDukkan, sacEk } from './dukkan.js';
import { S, RACKETS, MISSIONS, guards, active, shop, pageText } from './missions.js';

const P = () => G.player, near = (o, d) => dist2(P(), o) < d;
export const busy = () => active() || G.yaris || G.gece || G.kacak || P().z > 465 || P().z < -1000 || G.kirda(P().x, P().z); // şehir dışında sokak olayı olmaz

// ---------- Ortaklar ----------
export const ORT = {
  hagop: { ad: 'Hagop Usta', is: 'Atölyesi büyür: dükkânda her nokta %10 indirim.' },
  nermin: { ad: 'Nermin Saral', is: 'Muhbir ağı kurar: polis seni daha geç fark eder.' },
  kemal: { ad: 'Demir Kemal', is: 'Hamalları toplar: çatışmada iki adamını çağırırsın.' },
};
export const kac = k => Object.keys(S.ort || {}).filter(r => S.taken[r] && S.ort[r] === k).length;
const acik = k => k === 'hagop' ? 1 : k === 'kemal' ? S.m > 2 : S.m > 4;
export const sad = (k, n) => { S.sad ||= { hagop: 50, nermin: 50, kemal: 50 }; if (n) S.sad[k] = clamp(S.sad[k] + n, 0, 100); return S.sad[k]; };
export const enKirgin = () => Object.keys(ORT).filter(k => k !== 'hagop' || sad('hagop') < 20).reduce((m, k) => sad(k) < sad(m) ? k : m);
const huy = k => { const v = sad(k); return v > 75 ? 'Senin için yanar' : v > 50 ? 'Memnun' : v > 34 ? 'Mesafeli' : 'Kırgın, dikkat et'; };
export async function paylas(id) {
  const r = RACKETS.find(q => q.id === id), L = Object.keys(ORT).filter(acik); if (!L.length) return; if (!S.kml && acik('kemal')) { S.kml = 1; ui.say([['Kemal', 'Ben Demir Kemal. On iki maç kazandım, birini satmadım. Rıza düşünce hamallar beni seçti.'], ['Kemal', 'Bir köşe ver, arkanda kalabalık olsun.']]); }
  const i = await ui.modal(`<h2>${r.ad} kime kalsın?</h2><p>Gelir sana akmaya devam eder. Köşeyi alan ortak sana bağlanır, eli boş kalan küser.</p>` + L.map(k => `<div class="row"><span>${ORT[k].ad}<small>${ORT[k].is} ${huy(k)}.</small></span><em>${kac(k)} nokta</em></div>`).join(''), L.map((k, n) => n ? { t: ORT[k].ad, alt: 1 } : ORT[k].ad));
  S.ort ||= {}; S.ort[id] = L[i]; for (const k of L) sad(k, k === L[i] ? 16 : -7); ui.toast(ORT[L[i]].ad, r.ad + ' artık onda'); G.save();
}
export async function pano() {
  for (; ;) { const L = Object.keys(ORT).filter(acik), it = []; const H = `<h2>Mantar pano</h2><p>${Object.keys(S.taken).length}/6 haraç noktası düştü. Toplam gelir dakikada ₺${Object.keys(S.taken).length * 60}.</p>` + L.map(k => `<div class="row"><span>${ORT[k].ad}<small>${ORT[k].is}</small></span><em>${huy(k)}</em></div><i class="olc"><b style="width:${sad(k)}%"></b></i>`).join('') + RACKETS.filter(r => S.taken[r.id]).map(r => `<div class="row"><span>${r.ad}<small>${ORT[S.ort?.[r.id]]?.ad || 'Sahipsiz'}</small></span></div>`).join('');
    for (const k of L) it.push(`${ORT[k].ad.split(' ')[k === 'kemal' ? 1 : 0]}: zarf (₺400)`); const i = await ui.modal(H, ['Kapat', ...it.map(t => ({ t, alt: 1 }))]); if (!i) return G.save(); if (G.money < 400) { ui.toast('Kasada yeterli para yok', ''); continue; } G.money -= 400; sad(L[i - 1], 11); sfx.ui('para'); }
}
let adamT = 0; const adamlar = [];
export function adamCagir() { if (!kac('kemal') && !G.adamSerbest) return ui.toast('Kemal’in adamı yok', 'Ona bir haraç noktası ver'); if (G.t < adamT) return ui.toast('Adamlar toparlanıyor', `${Math.ceil(adamT - G.t)} saniye`); if (P().car || G.cut) return; adamT = G.t + 150; const p = P(); for (let i = 0; i < Math.min(3, 1 + (kac('kemal') || 1)); i++) { const a = p.a + 2.5 + i * .65, n = mut(p.x + Math.sin(a) * 6, p.z + Math.cos(a) * 6, i ? 'pompali' : 'tabanca'); n.bit = G.t + 90; adamlar.push(n); } ui.bark(adamlar[0], 'Kemal Abi yolladı!'); }
export function mut(x, z, w = 'tabanca', o = {}) { const n = new NPC('thug', x, z, { ally: 1, st: 'combat', weapon: w, hp: 260, acc: .3, d: 'rihtim', ...o }); n.scripted = (q, dt) => { if (!q.foe() && dist2(q, P()) > 5) q.go(P().x, P().z, P().speed > 4 ? 5.6 : 3.2, dt); }; return n; }

// ---------- Tanıklar ----------
let tan = null;
G.tanik = (n, at) => { // true dönerse suç hemen işlenmez, tanığın telefona ulaşması beklenir
  { const d = districtAt(P().x, P().z); if (!tan && n < 31 && sevgi(d) > 55) { if (!S.sus) { S.sus = 1; ui.toast('Kimse bir şey görmedi', 'Bu semt seni seviyor'); } return true; } } if (tan) { tan.n += n; if (tan.n > 60) { const k = tan.n; birak(); crime(k, P(), 1); } return true; } if (n > 30) return false;
  const w = G.people.filter(p => p.kind === 'ped' && !p.dead && !p.scripted && p !== at && dist2(p, P()) < 40).sort((a, b) => dist2(a, P()) - dist2(b, P()))[0]; if (!w) return false; const b = booths.filter(q => dist2(q, w) < 90 && Solid.los(V(w.x, 2.2, w.z), V(q.x, 2.6, q.z))).sort((a, c) => dist2(a, w) + (dist2(a, P()) < 14 || (a.x - w.x) * (P().x - w.x) + (a.z - w.z) * (P().z - w.z) > 0 ? 40 : 0) - dist2(c, w) - (dist2(c, P()) < 14 || (c.x - w.x) * (P().x - w.x) + (c.z - w.z) * (P().z - w.z) > 0 ? 40 : 0))[0];
  tan = { w, n, b, t: 0, tel: 0 }; w.stun = 0; w.st = 'yok'; w.a = Math.atan2(w.x - P().x, w.z - P().z); ui.bark(w, 'Polisi arıyorum!'); if (!S.tnk) { S.tnk = 1; ui.toast('Bir tanık telefona koşuyor', 'Yetiş, sustur ya da uzaklaş'); }
  w.scripted = (q, dt, s) => { const T = tan; if (!T || T.w !== q) { q.scripted = null; return; } T.t += dt; const d = dist2(q, P()); if (d < 5 && P().aiming || d < 1.3) { s.hands = 1; s.scared = 1; q.speed = 0; if ((T.kr = (T.kr || 0) + dt) > 1.6) { ui.toast('Tanık vazgeçti', ''); birak(); } return; } if (T.b && !T.tel) { if (q.go(T.b.x, T.b.z, 4.6, dt) || dist2(q, T.b) < 1.3) { T.tel = .01; sfx.at('telefon', q.x, q.z); } } else if (T.b) { T.tel += dt; s.talk = 1; q.face(T.b, dt); } else if (!T.b) { q.go(q.x + Math.sin(q.a) * 5, q.z + Math.cos(q.a) * 5, 4.6, dt); } if (T.tel > 3.5 || T.t > (T.b ? 18 : 10)) { const k = Math.max(13, T.n) / (G.suc || 1); birak(); ui.bark(q, 'Alo, polis mi?'); crime(k, P(), 1); } }; return true;
};
function birak() { const T = tan; tan = null; if (T?.w && !T.w.dead && !T.w.gone) { T.w.scripted = null; T.w.flee(P(), 6); } }

// ---------- Sokak olayları ----------
let olay = null, oT = 45; const kald = () => { const Y = blocks.filter(b => Math.hypot(b.cx - P().x, b.cz - P().z) < 125); for (let k = 0; k < 60; k++) { const b = R.pick(Y), s = R() < .5, x = s ? R.range(b.x0 + 14, b.x1 - 14) : R.pick([b.x0 + 2, b.x1 - 2]), z = s ? R.pick([b.z0 + 2, b.z1 - 2]) : R.range(b.z0 + 14, b.z1 - 14), d = Math.hypot(x - P().x, z - P().z); if (d > 34 && d < 72) return { x, z, b, s }; } };
const OLAY = {
  kapkac() { const q = kald(); if (!q) return; const v = new NPC('ped', q.x, q.z, { st: 'idle' }), h = new NPC('thug', q.x + 2, q.z, { st: 'yok', weapon: 'yumruk', hp: 50 }); v.scripted = (n, dt, s) => { s.hands = 1; s.talk = 1; n.face(h, dt); }; let yon = R() * 6.28; h.scripted = (n, dt) => { if (n.st === 'combat') { n.scripted = null; return; } const p = P(), d = dist2(n, p); if (d < 22) { const w = Math.atan2(n.x - p.x, n.z - p.z); yon += wrap(w - yon) * Math.min(1, dt * 1.4); } if (n.av > 0) yon += dt * 1.6; n.go(n.x + Math.sin(yon) * 6, n.z + Math.cos(yon) * 6, 5.1, dt); }; ui.bark(v, 'Hırsız! Çantamı aldı!'); ui.toast('Kapkaç!', 'Hırsızı yakala');
    return { ad: 'Kapkaç', L: [v, h], ic: h, t: 60, tick() { if (h.dead || near(h, 1.7) && !P().inCar) { if (!h.dead) { h.scripted = null; h.st = 'idle'; h.stun = 3; h.speed = 0; h.h.hit(1, 0, 'govde', 1); } odul(70, 'Çantayı geri verdin', v); return 1; } } }; },
  ariza() { const q = kald(); if (!q || !q.s) return; const s = q.z < q.b.cz ? -1 : 1, c = new Car(R.pick(['kucuk', 'sedan', 'minibus']), q.x, q.z + s * 3.6, s > 0 ? Math.PI / 2 : -Math.PI / 2); c.keep = 1; c.driver = { npc: 1 }; const n = new NPC('ped', q.x + 2.6, q.z + s * .4, { st: 'idle' }); n.scripted = (o, dt) => o.face(P(), dt, 2); ui.toast('Yolda kalan biri var', 'Motora bakabilirsin'); let is = 0;
    const o = { ad: 'Arıza', L: [n], C: [c], ic: c, t: 120, tick(dt) { const h = c.point(0, c.d.L / 2, 1); if (R() < dt * 9 && !is) G.fx.smoke(h.x, .9, h.z, .4, .8); o.act = near(h, 2.4) && !P().car && !is ? { k: 'E', t: 'Motora bak', fn() { is = .01; P().h.strike('sag', .8); } } : null; if (is) { is += dt; if (is > 1 && !o.v) { o.v = 1; P().h.strike('sol', .8); sfx.at('metal', c.x, c.z); } if (is > 2.2) { c.driver = null; odul(90, 'Motor çalıştı', n); return 1; } } } }; return o; },
  pusu() { if (S.m < 3) return; let b = null; for (let k = 0; k < 40 && !b; k++) { const i = R.int(0, 11), j = R.int(0, 8), d = Math.hypot(XS[i] - P().x, ZS[j] - P().z); if (d > 60 && d < 110) b = [XS[i], ZS[j]]; } if (!b) return; const c = crewCar('sedan', b[0], b[1], Math.atan2(P().x - b[0], P().z - b[1]), 2, { color: 0x16181c }); ui.say([['Merkez', 'Deniz, peşinde siyah bir araba var. Plakası sahte, dikkat et.']]); return { ad: 'Pusu', L: [], C: [c], ic: c, t: 90, tick() { if (c.dead || !c.crew && !G.people.some(p => p.kind === 'thug' && !p.ally && !p.dead && near(p, 80))) { odul(200, 'Pusuyu bozdun'); return 1; } } }; },
};
function odul(n, t, v) { G.money += n; S.iyi = (S.iyi || 0) + (v ? 1 : 0); sfx.ui('para'); ui.toast(t, `₺${n}`); G.iz('iyilik', P().x, P().z); if (v && !v.dead) { v.scripted = null; ui.bark(v, 'Allah razı olsun!'); dostOl(v); } }
function bitir() { const o = olay; olay = null; oT = R.range(70, 130); if (!o) return; for (const n of o.L) if (!n.gone) { n.scripted = null; if (n.kind === 'ped') n.flee({ x: n.x + R.range(-1, 1), z: n.z + 1 }, 2); else if (!n.dead && n.st !== 'combat') { n.kind = 'ped'; n.st = 'walk'; n.flee(P(), 8); } } for (const c of o.C || []) { c.keep = 0; if (!c.crew) continue; if (dist2(c, P()) > 120) c.remove(); } }

// ---------- Karşı baskın ----------
let bas = null, bT = 330;
function baskin(dt) {
  if (busy() || S.m < 3) { if (bas) basBitir(); return; } const L = RACKETS.filter(r => S.taken[r.id]); if (!bas) { if (!L.length || (bT -= dt) > 0 || G.wanted.level || G.combatHeat) return; const r = R.pick(L), s = sites[r.id]; const dst = semtDostu(r.d); bas = { r, s, t: dst ? 250 : 170, ek: dst || G.baskinHazir ? 2 : 0 }; G.baskinHazir = 0; if (dst) ui.say([[dst.ad.split(' ')[1], `Deniz, siyah paltolular ${r.ad} tarafına geçti. Erken haber veriyorum, yetişirsin.`]]); else ui.say([[S.ort?.[r.id] === 'kemal' ? 'Kemal' : S.ort?.[r.id] === 'nermin' ? 'Nermin' : 'Hagop', `Konsey’in artıkları ${r.ad} için geliyor. Yetişmezsen köşe elden gider.`]]); ui.toast('Karşı baskın', r.ad); sfx.ui('wanted'); return; }
  const B = bas, c = { x: B.s.cx, z: B.s.cz }; if (!B.L) { B.t -= dt; ui.timer(Math.max(0, B.t)); ui.objective('Karşı baskın', `${B.r.ad} noktasını savun`); G.marker = { ...c, y: 0, ref: B }; if (dist2(P(), c) < 62) { B.L = guards(B.r.id, 7, { hot: 1, min: 16 }); B.A = [0, 1, 2, 3].slice(0, 2 + (B.ek || 0)).map(i => mut(c.x + i * 3 - 1, c.z + 2, i ? 'pompali' : 'tabanca')); ui.timer(null); G.marker = null; } else if (B.t < 0) { G.iz('kayip', B.r.d, 0, B.r.ad); delete S.taken[B.r.id]; const o = S.ort?.[B.r.id]; if (o) { sad(o, -10); delete S.ort[B.r.id]; } ui.card(DIST[B.r.d].ad, 'Köşe elden gitti', B.r.ad + ' yine Konsey’in elinde'); sfx.ui('fail'); basBitir(); } return; }
  const a = B.L.filter(p => !p.dead && !p.gone).length; ui.objective('Karşı baskın', `Baskıncıları temizle (${B.L.length - a}/${B.L.length})`); if (!a) { G.money += 600; G.iz('baskin', B.r.d, 0, B.r.ad); const o = S.ort?.[B.r.id]; if (o) sad(o, 9); ui.card(DIST[B.r.d].ad, 'Köşe sende kaldı', '₺600'); sfx.ui('gorev'); basBitir(); } else if (dist2(P(), c) > 130 || P().dead) { delete S.taken[B.r.id]; if (S.ort) delete S.ort[B.r.id]; ui.toast('Köşeyi bıraktın', B.r.ad + ' düştü'); basBitir(); }
}
function basBitir() { const B = bas; bas = null; bT = R.range(380, 620); B.A?.forEach(n => n.bit = G.t + 5) ; B.A && adamlar.push(...B.A); B.L?.forEach(p => !p.dead && p.remove()); ui.timer(null); ui.objective(); if (!active()) G.marker = null; G.save(); }

// ---------- Mekân kadroları ----------
export const sabit = (f, s0 = {}) => (n, dt, s) => { n.speed = 0; Object.assign(s, s0); f?.(n, dt, s); };
export const otur = (x, z, a, look) => { const n = new NPC('ped', x, z, { st: 'idle', a, look }); n.th = 9; n.scripted = sabit((q, dt, s) => { s.talk = Math.sin(G.t * .35 + q.x * 3) > .72; }, { sit: 1 }); return n; };
export const dur = (x, z, a, look, f, kind = 'ped') => { const n = new NPC(kind, x, z, { st: 'idle', a, look, ally: kind === 'thug', static: 1 }); n.scripted = sabit(f); return n; };
export const KADRO = {
  salon: { r: 48, at: () => places.gazino, ok: () => (G.hour > 17.5 || G.hour < 4.5) && active()?.i !== 5, kur() {
    const r = rooms.salon, L = [], k = r.seats.map((s, i) => [s, i]).filter(([, i]) => (i * 7) % 5 < (G.q.far > 600 ? 3 : 2)); for (const [s] of k) L.push(otur(s.x, s.z, s.a)); const g = new NPC('ped', r.sahne.x, r.sahne.z, { st: 'idle', a: 0, look: S.m > 5 ? 'sirin' : 'gulizar' }); g.yo = r.sahne.y; g.y = 1; g.scripted = (n, dt, s) => { n.speed = 0; s.talk = Math.sin(G.t * .5) > -.5; n.a = Math.sin(G.t * .6) * .35; s.guard = 0; }; L.push(g); L.push(dur(r.barmen.x, r.barmen.z, r.barmen.a, 'barmen')); L.push(dur(r.kurpiyer.x, r.kurpiyer.z, 0, 'kurpiyer')); return L; } },
  banka: { r: 45, at: () => places.banka, ok: () => G.hour > 8.5 && G.hour < 17.5 && !active(), kur() { const r = rooms.banka, L = [], x = r.dc, z = r.z0 + 11.9; for (const q of [-11.5, -5.4, 5.4, 11.5]) L.push(dur(x + q, z, 0, 'memur')); for (const q of [-5.4, 5.4]) L.push(dur(x + q, z + 2.4, Math.PI)); L.push(dur(x + 3, r.z1 - 2, -2.6, 'polis')); return L; } },
  atolye: { r: 34, at: () => places.garaj, ok: () => !active() && S.m > 1, kur() { const r = rooms.atolye; return [dur(r.x0 + 4, r.z0 + 2.4, Math.PI, S.bol2?.hain === 'hagop' ? 'cem' : 'hagop', (n, dt, s) => { const d = dist2(n, P()); n.a = dampAng(n.a, d < 5 ? Math.atan2(P().x - n.x, P().z - n.z) : Math.PI, 5, dt); if (d > 5 && !n.h.atk && R() < dt * .7) n.h.strike('sag', .7); })]; } },
  pazar: { r: 85, at: () => places.meydan, ok: () => G.hour > 6.5 && G.hour < 14 && G.rain < .6 && !active(), kur() { const M = blocks.find(b => b.id === '4,3'), L = []; for (let i = 0; i < 6; i++) { const x = M.x0 + 9 + i * 4.2, z = M.z0 + 7 + (i % 2) * .6; L.push(dur(x, z - 1.3, 0, null, (n, dt, s) => { s.talk = Math.sin(G.t * .8 + n.x) > .2; if (R() < dt * .025) ui.bark(n, R.pick(['Domatesin hası burada!', 'Gel abla, taze taze!', 'Limon var, limon!', 'Hamsi kapışılıyor!'])); })); if (i % 4 < 3) L.push(dur(x + R.range(-.7, .7), z + 1.7, Math.PI + R.range(-.3, .3))); } for (let i = 0; i < 3; i++) L.push(dur(M.cx - 14 + i * 13, M.cz + 11, R() * 6)); return L; } },
  aksam: { r: 80, at: () => places.meydan, ok: () => G.hour > 17 && G.hour < 23.5 && G.rain < .5 && !active(), kur() { const M = blocks.find(b => b.id === '4,3'), L = []; for (let i = 0; i < 5; i++) { const a = (i * 2 + 1) / 12 * 6.283, x = M.cx + Math.sin(a) * 15, z = M.cz + Math.cos(a) * 15; L.push(otur(x, z, a + Math.PI)); } for (let i = 0; i < 3; i++) { const x = M.cx - 8 + i * 9, z = M.cz + 9; L.push(dur(x, z, 1.57, null, (n, dt, s) => { s.talk = Math.sin(G.t * .7) > 0; }), dur(x + 1.1, z, -1.57, null, (n, dt, s) => { s.talk = Math.sin(G.t * .7) < 0; })); } return L; } },
};
let kT = 0; const kur = {}; function kadrolar(dt) {
  if ((kT -= dt) > 0) return; kT = .4; const p = P(); for (const k in KADRO) { const D = KADRO[k], K = kur[k], at = D.at(), d = Math.hypot(p.x - at.x, p.z - at.z); if (!K) { if (d < D.r && D.ok() && !G.deniz && !G.gece && !((D.kapali || 0) > G.t)) kur[k] = D.kur(); continue; } const kac = G.t - (G.shotT ?? -9) < 1 && Math.hypot(G.shotX - at.x, G.shotZ - at.z) < 45; if (kac || !D.ok() || d > D.r + 25 || G.gece) { delete kur[k]; for (const n of K) { if (n.gone) continue; if (kac && !n.dead) { n.scripted = null; n.yo = 0; n.ally = 0; if (n.kind !== 'ped') { n.remove(); continue; } n.flee({ x: G.shotX, z: G.shotZ }, 12); } else if (d > D.r || kac || G.inside !== k) n.remove(); else { n.scripted = null; n.yo = 0; n.flee(p, 5); } } if (kac) D.kapali = G.t + 90; } }
}
G.baskinSoyle = () => { const L = RACKETS.filter(r => S.taken[r.id]); if (!L.length || bas) return null; const r = R.pick(L); G.baskinHazir = 1; bT = Math.max(bT, 60); return r.ad; };
export const kadroSil = () => { manSil(); dostSil(); durakSil(); denizSil(); adaSil(); for (const k in kur) { kur[k].forEach(n => n.remove()); delete kur[k]; } tan = null; if (olay) { olay.L.forEach(n => n.remove()); olay.C?.forEach(c => c !== P().car && c.remove()); olay = null; } if (bas) { bas = null; } adamlar.length = 0; oT = 45; bT = 330; adamT = 0; };

// ---------- Gazino: yirmi bir ve bar ----------
const KG = ['♠', '♥', '♦', '♣'], KS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], cek = () => [R.int(0, 12), R.int(0, 3)];
const say = L => { let t = 0, a = 0; for (const [n] of L) { t += n === 0 ? 11 : Math.min(10, n + 1); if (n === 0) a++; } while (t > 21 && a--) t -= 10; return t; };
const el = (L, gizli) => `<div class="kart">${L.map(([n, s], i) => gizli && i ? '<i class="ters"></i>' : `<i class="${s === 1 || s === 2 ? 'kz' : ''}">${KS[n]}<b>${KG[s]}</b></i>`).join('')}</div>`;
export async function yirmibir() {
  for (; ;) { const B = [50, 200, 1000].filter(b => G.money >= b), i = await ui.modal(`<h2>Yirmi bir</h2><p>Kasanda ₺${Math.round(G.money).toLocaleString('tr-TR')} var. Kurpiyer on yedide durur, yirmi bire ilk elde bir buçuk katı öder.</p>`, ['Masadan kalk', ...B.map(b => ({ t: `₺${b} koy`, alt: 1 }))]); if (!i) return G.save(); let b = B[i - 1]; G.money -= b; const o = [cek(), cek()], k = [cek(), cek()]; const M = (t, bt, ac) => ui.modal(`<h2>${t}</h2><p>Kurpiyer${ac ? ': ' + say(k) : ''}</p>${el(k, !ac)}<p>Sen: ${say(o)}</p>${el(o)}`, bt);
    if (say(o) < 21) for (; ;) { const cift = o.length === 2 && G.money >= b, r = await M(`Ortada ₺${b}`, ['Kart çek', { t: 'Dur', alt: 1 }, ...(cift ? [{ t: 'İkiye katla', alt: 1 }] : [])]); if (r === 1) break; o.push(cek()); if (r === 2) { G.money -= b; b *= 2; break; } if (say(o) >= 21) break; }
    const s = say(o), bj = o.length === 2 && s === 21; if (s <= 21) while (say(k) < 17) k.push(cek()); const q = say(k); let t, kz = 0; if (s > 21) t = 'Battın'; else if (bj && !(k.length === 2 && q === 21)) { t = 'Yirmi bir!'; kz = b * 2.5; } else if (q > 21) { t = 'Kurpiyer battı'; kz = b * 2; } else if (s > q) { t = 'Kazandın'; kz = b * 2; } else if (s === q) { t = 'Berabere'; kz = b; } else t = 'Kurpiyer kazandı'; G.money += kz; sfx.ui(kz > b ? 'para' : 'bos'); await M(t + (kz > b ? `: ₺${kz - b}` : ''), ['Devam'], 1); }
}
export async function bar() { const L = [...Array(12).keys()].filter(i => !S.pages.includes(i) && !(S.ipucu || []).includes(i)); const i = await ui.modal('<h2>Yakamoz Bar</h2><p>Barmen bardağı siliyor. “Ne içersin, ne duymak istersin?”</p>', ['Kalk', { t: 'Ayran (₺20)', alt: 1 }, ...(L.length ? [{ t: 'Kulak kabart (₺150)', alt: 1 }] : [])]); if (i === 1 && G.money >= 20) { G.money -= 20; P().hp = P().maxHp; ui.toast('Afiyet olsun', 'Can doldu'); } if (i === 2) { if (G.money < 150) return ui.toast('Barmen susuyor', 'Para yetmedi'); G.money -= 150; (S.ipucu ||= []).push(R.pick(L)); ui.toast('Bir kayıp sayfanın yeri', 'Haritana işlendi'); } }

// ---------- Kıyafet ----------
export const KIYAFET = [['Kahverengi ceket', 'deniz', () => 1], ['Taksici yeleği', 'deniz2', () => S.fares > 2], ['Siyah deri', 'deniz3', () => S.m > 3], ['Lacivert takım', 'deniz4', () => S.m > 6], ['Beyaz takım', 'deniz5', () => !!S.son]];
export function giy(i) { const p = P(), [, k] = KIYAFET[i] || KIYAFET[0]; S.kiyafet = i; const v = p.h.root.visible; p.h.dispose(); const e = sacEk(); p.h = new Human({ ...LOOKS[k], ...e }, k + ':' + (S.sac || 0)); p.h.setGun(p.weapon); p.h.root.visible = v; }
export async function yatak(baslik = 'Garajın üst köşesi', yazi = 'Dar bir yatak, eski bir radyo, bir dolap.') { const L = KIYAFET.map((k, i) => [k, i]).filter(([k, i]) => k[2]() && i !== (S.kiyafet || 0)); const i = await ui.modal(`<h2>${baslik}</h2><p>${yazi}</p>`, ['Vazgeç', { t: 'Sabaha kadar uyu', alt: 1 }, { t: 'Geceyi bekle', alt: 1 }, ...L.map(([k]) => ({ t: 'Giy: ' + k[0], alt: 1 }))]); if (!i) return; if (i < 3) { G.hour = i === 1 ? 7.5 : 21.5; if (i === 1) G.uyandi = 1; G.rainTarget = R() < .35 ? 1 : 0; P().hp = P().maxHp; ui.toast(i === 1 ? 'Günaydın' : 'Akşam oldu', 'Oyun kaydedildi'); } else giy(L[i - 3][1]); G.save(); }

// ---------- Hikâyeli yolcular ----------
export const YOLCU = [
  { id: 'nine', ad: 'Ayşe Nine', look: 'nine', soz: ['Hastaneye evladım. Oğlum limanda yaralanmış, vinç düşmüş dediler.', 'Vinç düşmemiş. Konuşmuş da ondan. Ben bilirim, anneyim.'], s: 'Hastaneye geldiniz. Ayşe Nine çıkınından bozuk paraları saymaya başlıyor.', o: [['Taksimetreyi kapat', 'Bu yol benden, teyze.', () => { S.iyi = (S.iyi || 0) + 2; }], ['Ücreti al', 'Hakkındır evladım.', () => { G.money += 80; }]] },
  { id: 'cem', ad: 'Cem', look: 'cem', soz: ['Karaliman Postası’na. Hızlı! Bu makaranın içinde komiserin fotoğrafı var.', 'Nermin Abla görmeden ölürsem beni kovar.'], s: 'Aynada siyah bir araba var. Cem makarayı göğsüne bastırıyor.', o: [['Gaza bas', 'Sıkı tutun, Cem.', () => { sad('nermin', 14); setTimeout(() => G.sokOlay?.('pusu'), 900); }], ['Makarayı sat', 'Konsey iyi para verir...', () => { G.money += 900; sad('nermin', -22); }]] },
  { id: 'elif', ad: 'Elif', look: 'elif', soz: ['Balık haline lütfen. Babamı en son orada görmüşler.', 'Muhasebeciydi. Selim Varol. Tanır mıydınız?'], s: 'Selim’in kızı aynadan sana bakıyor. O gece arabada sen vardın.', o: [['Gerçeği anlat', 'Son yolcumdu. Korkmuyordu, Elif. Rahatlamıştı.', () => { S.elif = 1; S.iyi = (S.iyi || 0) + 2; }], ['Bilmiyorum de', 'Hayır, tanımıyordum.', () => { S.elif = 2; }]] },
  { id: 'gelin', ad: 'Gelin', look: 'gelin', soz: ['Sür! Nereye olursa. Düğün salonundan uzağa.', 'Tepedeki aileye gelin gidiyormuşum. Kimse bana sormadı.'], s: 'Arkadan korna çalan bir düğün konvoyu geliyor. Gelin iskeleyi gösteriyor.', o: [['İskeleye sür', 'Son vapura yetişiriz.', () => { S.gelin = 1; S.iyi = (S.iyi || 0) + 1; G.money += 200; }], ['Geri götür', 'Konuşarak çözün, kızım.', () => { G.money += 400; }]] },
  { id: 'kumar', ad: 'Kumarbaz', look: 'muhasebeci', soz: ['Gazinodan çıktım, üstümde bir şu saat kaldı.', 'İsviçre malı. Ya da... bana öyle dediler.'], s: 'Ücret yerine kol saatini uzatıyor.', o: [['Saati al', 'Bir gün para eder.', () => { const k = R() < .5; G.money += k ? 650 : 5; ui.toast(k ? 'Saat gerçek çıktı' : 'Saat sahte çıktı', k ? '₺650' : '₺5'); }], ['Nakit iste', 'Saat senin kalsın.', () => { G.money += 90; }]] },
  { id: 'kaptan', ad: 'Emekli kaptan', look: 'riza', soz: ['İskeleye, evlat. Vapur görmeden uyuyamıyorum.', 'Son vapurun yükü ağır. Yolcu az, su çizgisi derin. Bir şey taşıyorlar.'], s: 'Kaptan cebinden eski bir sefer çizelgesi çıkarıyor.', o: [['Çizelgeyi iste', 'Bana lazım olabilir, kaptan.', () => { S.cizelge = 1; ui.toast('Sefer çizelgesi alındı', 'Vapurda işine yarayacak'); }], ['İyi geceler dile', 'Rüzgârın bol olsun.', () => { G.money += 60; }]] },
  { id: 'boksor', ad: 'Sülün Osman', look: 'osman', soz: ['Spor salonuna. Kemal’le rövanşım var.', 'Menajer yatmamı istiyor. Yatarsam iki kira çıkar.'], s: 'Osman eldivenlerine bakıyor. “Sen olsan yatar mıydın?”', o: [['“Dövüş”', 'Kaybedersen de ayakta kaybet.', () => { sad('kemal', 14); S.iyi = (S.iyi || 0) + 1; }], ['“Parayı al”', 'Kira kiradır.', () => { G.money += 300; sad('kemal', -8); }]] },
  { id: 'sofor', ad: 'Komiserin şoförü', look: 'cevat', soz: ['Bugün izinliyim, direksiyonu başkası tutsun.', 'Bizimki seni soruyor. Dosyan kalınlaşmış.'], s: 'Şoför elini açıyor: “Beş yüze o dosyayı rafın arkasına düşürürüm.”', o: [['₺500 ver', 'Raf derin olsun.', () => { if (G.money >= 500) { G.money -= 500; G.wanted.heat = 0; S.dosya = 1; ui.toast('Dosyan kayboldu', 'Polis bundan sonra daha geç tepki verir'); } else ui.toast('Para yetmedi', ''); }], ['Reddet', 'Dosyam bende dursun.', () => { }]] },
];
export const yolcuSec = () => { if (G.gece || S.m < 3) return null; S.yolcu ||= []; const L = YOLCU.filter(y => !S.yolcu.includes(y.id) && (y.id !== 'cem' || S.m > 4) && (y.id !== 'boksor' || S.m > 3)); return L.length && (S.fares < 3 && S.fares > 0 || R() < .5) ? L[0] : null; };
export async function yolcuSor(y) { const i = await ui.modal(`<h2>${y.ad}</h2><p>${y.s}</p>`, y.o.map((o, k) => k ? { t: o[0], alt: 1 } : o[0])); S.yolcu.push(y.id); ui.say([['Deniz', y.o[i][1]]]); y.o[i][2](); G.save(); }

// ---------- Etkileşim ve güncelleme ----------
export function hayatAct() {
  const p = P(); if (olay?.act) return olay.act; { const h = denizAct() || evAct() || yasayanAct() || kirisAct(); if (h) return h; } { const h = sehirAct(); if (h) return h; } if (p.car) return null; { const h = dukkanAct(); if (h) return h; } { const h = adaAct() || hafizaAct() || durakAct(); if (h) return h; } if (tan && near(tan.w, 2.8) && !tan.tel) return { k: 'E', t: 'Tanığı sustur (₺40)', fn() { if (G.money < 40) return ui.toast('Para yetmedi', ''); G.money -= 40; ui.bark(tan.w, 'Ben bir şey görmedim.'); birak(); } };
  if (active() || G.gece) return null; const s = rooms.salon, a = rooms.atolye; if (kur.salon && near(s.masa, 2.2)) return { k: 'E', t: 'Yirmi bir oyna', fn: yirmibir }; if (kur.salon && near(s.bar, 2.4)) return { k: 'E', t: 'Bara yanaş', fn: bar };
  if (S.m > 1) { if (near(a.pano, 1.8)) return { k: 'E', t: 'Panoya bak', fn: pano }; if (near(a.yatak, 1.8)) return { k: 'E', t: 'Dinlen, üstünü değiştir', fn: () => yatak() }; if (kur.atolye && near({ x: a.x0 + 4, z: a.z0 + 2.6 }, 2.3)) return { k: 'E', t: S.bol2?.hain === 'hagop' ? 'Çırakla konuş' : 'Hagop Usta’yla konuş', fn: shop }; } return null;
}
G.sokOlay = k => { if (olay || G.gece) return; olay = OLAY[k]?.() || null; };
export const olayIkon = () => { const o = []; if (olay && !olay.ic.gone) o.push({ x: olay.ic.x, z: olay.ic.z, t: 'olay', c: '#ff8a4a' }); if (tan) o.push({ x: tan.w.x, z: tan.w.z, t: 'tanik', c: '#ff4a3a', far: 1 }); if (!active() && !G.gece) { if (S.m > 1) o.push({ x: places.gazino.x, z: places.gazino.z - 16, t: 'gazino', c: '#d85a9a' }); } return o.concat(dostIkon(), durakIkon(), adaIkon(), kirisIkon(), evIkon(), yasayanIkon()); };
let sT = 0; export function updateHayat(dt) { kirisKare(dt); sehirKare(dt); evKare(dt); yasayanKare(dt);
  updateHafiza(dt); updateDurak(dt); updateAda(dt); updateDeniz(dt); updateGizli(dt); updateTren(dt); kadrolar(dt); baskin(dt); for (let i = adamlar.length - 1; i >= 0; i--) { const n = adamlar[i]; if (n.dead || n.gone || G.t > n.bit) { if (!n.dead && !n.gone) { if (dist2(n, P()) < 45 && G.combatHeat) { n.bit = G.t + 6; continue; } n.remove(); } adamlar.splice(i, 1); } }
  if (tan && (tan.w.dead || tan.w.gone)) tan = null; if (olay) { olay.t -= dt; if (olay.tick(dt) || olay.t < 0 || dist2(P(), olay.ic) > 150 || busy()) bitir(); } else if (!busy() && S.m > 1 && !bas && !G.inside && !G.fare && !G.wanted.level && (oT -= dt) < 0) { oT = 20; G.sokOlay(R.pick(['kapkac', 'ariza', 'kapkac', 'pusu'])); }
  if ((sT += dt) > 240) { sT = 0; if (Object.keys(S.taken).length > 1) for (const k in ORT) if (acik(k) && !kac(k)) sad(k, -3); }
  const h = rooms.atolye.hatira; if (h) h.forEach((m, i) => m.visible = S.m > [3, 5, 7, 8][i]); G.suc = (1 - .15 * kac('nermin')) * (S.dosya ? .8 : 1); updateDukkan(dt);
}
