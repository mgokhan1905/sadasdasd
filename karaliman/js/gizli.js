// Gizlilik, silah parçaları, yetenek ağacı ve yeni düşman tipleri (zırhlı, nişancı, köpek)
import { THREE, G, Solid, V, clamp, lerp, damp, dampAng, wrap, dist2, R, GeoB, lin } from './util.js';
import { cityMat, lamps, inLamps, sites } from './city.js';
import { NPC, WEAPONS, damage } from './world.js';
import { LOOKS } from './humans.js';
import { Human } from './anim.js';
import { scene, camera } from './render.js';
import { S } from './missions.js';
import { giy } from './hayat.js';
import { sfx } from './audio.js';
import { ui, input, $ } from './ui.js';

const P = () => G.player, near = (o, r) => o && dist2(o, P()) < r, iron = lin(0x24262a);
const bekci = p => p.kind === 'thug' && !p.ally && !p.dead && !p.gone, sakin = p => bekci(p) && p.st === 'idle';

// ---------- Yetenekler ----------
export const DAL = [
  { ad: 'Gölge', L: [['sessiz', 'Sessiz adım', 'Koşarken ayak sesin yarı mesafeden duyulur'], ['golge', 'Gölgeyle bir', 'Karanlıkta ve uzakta daha geç fark edilirsin'], ['cevik', 'Çevik', 'Çömelerek neredeyse yürür gibi gidersin'], ['kopek', 'Köpek dostu', 'Köpekler kokunu zor alır, yanlarına gidip sakinleştirebilirsin']] },
  { ad: 'Silahşor', L: [['bilek', 'Sağlam bilek', 'Geri tepme üçte bir azalır'], ['el', 'Hızlı el', 'Şarjör dörtte bir hızlı değişir'], ['nefes', 'Tutulan nefes', 'Mermiler daha az dağılır'], ['son', 'Son mermiler', 'Şarjörün son üçte biri daha ağır vurur']] },
  { ad: 'Demir', L: [['deri', 'Kalın deri', 'Aldığın hasar yüzde on beş azalır'], ['toparla', 'Çabuk toparlar', 'Canın daha erken ve daha çok dolar'], ['ciger', 'Taksici ciğeri', 'Daha hızlı koşar, daha sert vurursun'], ['ikinci', 'İkinci nefes', 'İki dakikada bir, ölümcül darbeden sonra ayakta kalırsın']] }];
const yS = () => { const y = S.yt; return y && typeof y === 'object' && y.al ? y : S.yt = { al: {}, ses: 0 }; };
export const yt = k => G.gece ? 0 : yS().al[k] ? 1 : 0;
const say = o => Object.keys(o || {}).length;
export const puan = () => Math.min(12, S.m + say(S.taken) + say(S.races) + say(S.dz?.batik) + Math.floor(yS().ses / 5)) - say(yS().al);
export function yetenekSekme(b) {
  const y = yS(), n = puan(); b.innerHTML = `<h3>Yetenekler <small>${n} puan</small></h3><p>Her görev, düşen haraç noktası, kazanılan yarış, bulunan batık ve sessizce halledilen beş adam bir puan getirir.</p><div class="ytk">${DAL.map(d => `<section><h4>${d.ad}</h4>${d.L.map(([k, a, t], i) => { const v = y.al[k], ac = !v && n > 0 && (!i || y.al[d.L[i - 1][0]]); return `<button data-y="${k}" class="${v ? 'var' : ''}" ${ac ? '' : 'disabled'}><b>${a}</b><small>${t}</small><i>${v ? 'Alındı' : ac ? 'Al: 1 puan' : i && !y.al[d.L[i - 1][0]] ? 'Önce üsttekini al' : 'Puan gerek'}</i></button>`; }).join('')}</section>`).join('')}</div>${G.gece ? '<p>Uzun Gece’de yetenekler geçmez.</p>' : ''}`;
  { const q = $('#tabs [data-t="yet"]'); if (q) q.textContent = 'Yetenek' + (n > 0 && !G.gece ? ` (${n})` : ''); }
  b.querySelectorAll('[data-y]').forEach(q => q.onclick = () => { if (puan() < 1) return; yS().al[q.dataset.y] = 1; sfx.ui('ok'); G.save(); yetenekSekme(b); });
}

// ---------- Silah parçaları ----------
export const PARCA = { sus: ['Susturucu', { tabanca: 700, taramali: 1100, tufek: 1500 }], dur: ['Dürbün', { tabanca: 500, taramali: 800, tufek: 900 }], sarj: ['Geniş şarjör', { tabanca: 400, pompali: 600, taramali: 900, tufek: 900 }], dip: ['Denge dipçiği', { pompali: 500, taramali: 700, tufek: 800 }] };
const pS = () => { const p = S.par; return p && typeof p === 'object' ? p : S.par = {}; }; G.parca = pS; let onb = {}, onbK = '';
export function sil(k) {
  const W = WEAPONS[k], a = G.gece ? null : pS()[k], ye = !G.gece && yS().al; if (!W || W.melee || W.throw) return W; const key = k + JSON.stringify(a || 0) + (ye ? [ye.bilek, ye.el, ye.nefes] : ''); if (onb[k]?.key === key) return onb[k].w; const w = { ...W, tep: [...W.tep] };
  if (a?.sus) { w.snd = 'sus'; w.ses = k === 'tufek' ? 18 : 10; w.dmg *= .92; w.sus = 1; } if (a?.dur) { w.spread *= .7; w.zoom = { tabanca: 38, taramali: 34, tufek: 13 }[k]; } if (a?.sarj) w.mag = { tabanca: 14, pompali: 9, taramali: 45, tufek: 15 }[k]; if (a?.dip) w.tep = w.tep.map((t, i) => i < 2 ? t * .65 : t);
  if (ye?.bilek) w.tep = w.tep.map((t, i) => i < 2 ? t * .67 : t); if (ye?.el) w.dol *= .75; if (ye?.nefes) w.spread *= .7; onb[k] = { key, w }; return w;
}
export async function parcaDukkan(ind = 1) {
  for (; ;) {
    const L = []; for (const k of S.own) for (const p in PARCA) { const f = PARCA[p][1][k]; if (f && !pS()[k]?.[p]) L.push([k, p, Math.round(f * ind / 10) * 10]); } const say = L.length;
    const i = await ui.modal(`<h2>Silah parçaları</h2><p>${say ? 'Susturucu sesi yakın çevrede tutar. Dürbün yakınlaştırır, geniş şarjör daha çok mermi alır, dipçik geri tepmeyi azaltır.' : 'Elindeki silahların bütün parçaları takılı.'} Paran: ₺${Math.round(G.money).toLocaleString('tr-TR')}</p>`, ['Kapat', ...L.map(([k, p, f]) => ({ t: `${WEAPONS[k].ad}: ${k === 'tufek' && p === 'dur' ? 'Uzun dürbün, 12x' : PARCA[p][0]} (₺${f})`, alt: 1 }))]); if (!i) return; const [k, p, f] = L[i - 1];
    if (G.money < f) { ui.toast('Para yetmedi', ''); continue; } G.money -= f; (pS()[k] ||= {})[p] = 1; sfx.ui('para'); gK = ''; if (p === 'sarj') P().mag[k] = sil(k).mag; G.save();
  }
}
// Parçaların modeli silahın üstünde görünür
let gK = '', gM = null; const AG = { tabanca: -.225, pompali: -.72, taramali: -.44, tufek: -.82 };
function parcaModel() {
  const g = P().h.gun, k = P().h.gk, a = !G.gece && k && pS()[k], key = k + JSON.stringify(a || 0) + g.uuid; if (key === gK) return; gK = key; if (gM) { gM.parent?.remove(gM); gM.geometry.dispose(); gM = null; } if (!a || !AG[k]) return; const b = new GeoB(), z = k === 'tabanca' ? .064 : .066; let v = 0;
  if (a.sus) { v = 1; b.cyl(0, AG[k] - .15, z, .017, .017, .16, 10, lin(0x131416)); for (const q of [.03, .07, .11]) b.cyl(0, AG[k] - .15 + q, z, .0185, .0185, .006, 10, iron); }
  if (a.dur) { v = 1; const y = k === 'tabanca' ? -.05 : -.1, h = k === 'tabanca' ? .1 : .115; b.cyl(0, y - .06, h, .016, .016, k === 'tabanca' ? .06 : .16, 10, iron); b.cyl(0, y - .075, h, .021, .017, .02, 10, iron); b.box(0, y, h - .02, .012, .03, .022, iron); }
  if (a.sarj && k !== 'pompali') { v = 1; b.box(0, k === 'tabanca' ? .02 : -.06, k === 'tabanca' ? -.09 : -.13, .024, .03, .05, iron); } if (a.dip) { v = 1; b.box(0, .3, -.004, .05, .025, .1, lin(0x2a1a10)); }
  if (v) { gM = new THREE.Mesh(b.build(), cityMat); g.add(gM); }
}

// ---------- Işık ve karanlık ----------
const zem = []; let kT = 0; export let karanlik = 0;
const noktaY = (i, y) => { const g = G.lampGlow?.geometry.attributes.position, m = G.lampZemin?.geometry.attributes.position; if (g && i < g.count) { g.setY(i, y === null ? lamps[i].y + .1 : y); g.needsUpdate = true; } if (m && i * 6 < m.count) { for (let q = 0; q < 6; q++) m.setY(i * 6 + q, y === null ? .2 : y); m.needsUpdate = true; } };
function sondur(l, t = 150) { if (l.off) return; l.off = 1; l.sT = G.t + t; zem.push(l); const i = lamps.indexOf(l); if (i >= 0) noktaY(i, -60); }
function yak(l) { l.off = 0; const i = lamps.indexOf(l); if (i >= 0) noktaY(i, null); }
const isik = () => { const p = P(); if (G.inside || G.deniz || G.tren) { const k = G.deniz ? 'vapur' : G.tren ? 'tren' : G.inside; return !inLamps.some(l => l.in === k && !l.off && dist2(l, p) < l.r * .8); } return G.night > .5 && !lamps.some(l => !l.off && Math.abs(l.x - p.x) < l.r && dist2(l, p) < l.r * .85); };
// Mermi ya da taş lambaya değdi mi
function lambaVur(o, d, t) { let b = null, bt = t + .6; for (const L of [lamps, inLamps]) for (const l of L) { if (l.off) continue; const x = l.x - o.x, y = l.y - o.y, z = l.z - o.z, q = x * d.x + y * d.y + z * d.z; if (q < 0 || q > bt || q > 70) continue; if (Math.hypot(o.x + d.x * q - l.x, (o.y + d.y * q - l.y) * .8, o.z + d.z * q - l.z) < .5) { b = l; bt = q; } } if (b) kir(b); return b; }
function kir(l) { sondur(l); G.fx.sparks(l.x, l.y, l.z, 10); sfx.at('cam', l.x, l.z); merakCagir(l.x, l.z, 14, 1, 'Ampul mü patladı?'); }
// Şalter: her mekânın kapısında bir kutu
const SAL = []; function salterKur() { const b = new GeoB(); for (const [k, s] of Object.entries(sites)) { if (['tren', 'vapur', 'salon', 'banka'].includes(k) || !s.gate || !s.covers?.length) continue; let q = null; for (let r = 2; r < 7 && !q; r += .8) for (let a = 0; a < 6.28 && !q; a += .5) { const x = s.gate.x + Math.sin(a) * r, z = s.gate.z + Math.cos(a) * r; if (!Solid.near(x, z, .7).length) q = { x, z }; } if (!q) continue; const y = G.groundY(q.x, q.z); b.box(q.x, y, q.z, .12, 1.1, .12, iron); b.box(q.x, y + 1, q.z, .55, .75, .28, lin(0x5a6a5a)); b.box(q.x, y + 1.3, q.z + .15, .2, .24, .02, lin(0xd8b030)); b.box(q.x + .2, y + 1.3, q.z + .17, .05, .2, .06, lin(0xb02a1a)); Solid.add(q.x - .28, q.z - .15, q.x + .28, q.z + .15, y + 1.8, { y0: y }); SAL.push({ ...q, k, s, y }); } const m = new THREE.Mesh(b.build(), cityMat); m.castShadow = true; scene.add(m); }
const lambalar = s => lamps.filter(l => l.x > s.x0 - 9 && l.x < s.x1 + 9 && l.z > s.z0 - 9 && l.z < s.z1 + 9);
function salter(q) { const L = lambalar(q.s); L.forEach(l => sondur(l, 80)); q.t = G.t + 80; q.L = L; sfx.at('kur', q.x, q.z); ui.toast('Işıklar kesildi', L.length ? 'Biri bakmaya gelir' : 'Burada zaten lamba yok'); const n = merakCagir(q.x, q.z, 70, 1, 'Sigorta attı galiba, bakıyorum'); if (n) n.merak.sal = q; }

// ---------- Merak: sese, cesede ya da şaltere bakmaya gelen adam ----------
export function merakla(n, x, z, o = {}) { if (!sakin(n) || n.boss) return 0; n.merak = { x, z, t: o.t || 16, ...o }; n.pw = 0; return 1; }
function merakCagir(x, z, r, k = 1, soz) { const L = G.people.filter(p => sakin(p) && !p.boss && !p.merak && dist2(p, { x, z }) < r).sort((a, b) => dist2(a, { x, z }) - dist2(b, { x, z })).slice(0, k); L.forEach((n, i) => { merakla(n, x + R.range(-.6, .6), z + R.range(-.6, .6)); if (!i && !n.kopek) ui.bark(n, soz || R.pick(['O ses neydi?', 'Kim var orada?', 'Bir şey duydum.', 'Sen bekle, ben bakarım.'])); }); return L[0]; }
function idle(dt, d, Q, s) {
  const m = this.merak; if (this.ally || this.kind !== 'thug' || G.cut || !m && !this.don) return idle0.call(this, dt, d, Q, s);
  if (m) {
    m.t -= dt; if (!m.v) { if (this.static || m.t < 0 || this.go(m.x, m.z, this.kopek ? 4 : 2.3, dt) || dist2(this, m) < 1.1) { m.v = 1; m.t = R.range(3.5, 5.5); m.a = this.static ? Math.atan2(m.x - this.x, m.z - this.z) : this.a; if (m.ceset) cesetBul(this, m.ceset); if (m.sal && dist2(this, m) < 2.5) { m.sal.L.forEach(l => { if (l.off) { yak(l); l.sT = 0; } }); m.sal.t = 0; sfx.at('kur', this.x, this.z); ui.bark(this, 'Tamamdır, geldi.'); } } }
    else { this.a = dampAng(this.a, m.a + Math.sin(m.t * 1.7) * 1.25, 3, dt); if (m.t < 0) { this.merak = null; this.don = this.static || this.pat ? 0 : 14; } }
  } else if ((this.don -= dt) < 0 || this.go(this.home.x, this.home.z, 1.4, dt)) { this.don = 0; }
  this.sense(dt, d, Q); if (this.sus >= 1) this.alert(true); else if (this.sus > .45) this.face(Q, dt, 4);
}
// Fark edilme: ışık, duruş, kılık, tedirginlik ve koku birlikte
function sense(dt, d, Q) {
  const klk = kilik && kilik.site === this.site && !this.boss && !this.kopek;
  if ((this.losT -= dt) < 0) {
    this.losT = .22; const fa = Math.abs(wrap(Math.atan2(Q.x - this.x, Q.z - this.z) - this.a)); let vr = (Q.crouching ? 13 : 24) * (G.night > .5 ? .85 : 1); if (karanlik) vr *= yt('golge') ? .42 : .58; else if (yt('golge')) vr *= .85; if (this.ted > G.t) vr *= 1.25;
    this.see = !Q.dead && !G.cut && (this.kopek && !Q.inCar && d < (yt('kopek') ? 3 : 7.5) || d < vr && (fa < 1.05 || d < 2.2 && !Q.crouching) && Solid.los(V(this.x, this.y + (this.kopek ? .7 : 1.55), this.z), V(Q.x, Q.y + (Q.crouching ? .9 : 1.4), Q.z))); this.cT = (this.cT || 0) + 1; if (this.cT % 3 === 0 && !this.kopek && !this.merak) this.cesetBak();
    if (!this.see && !Q.inCar && !Q.crouching && Q.speed > 4.5 && d < (yt('sessiz') ? 4.5 : 9) && !this.merak && !klk) { merakla(this, Q.x, Q.z); if (R() < .5) ui.bark(this, 'Ayak sesi?'); }
  }
  let k = this.see ? dt * lerp(2.2, .55, clamp(d / 24, 0, 1)) * (Q.crouching ? .7 : 1) * (karanlik ? .75 : 1) * (this.ted > G.t ? 1.5 : 1) * (this.kopek ? .6 : 1) : -dt * .25;
  if (klk && k > 0) k = Q.aiming || suruk || Q.speed > 4.5 ? k : d < 2.6 ? k * .35 : -dt * .25; this.sus = clamp(this.sus + k, 0, 1);
  if (this.kopek && this.sus > .4 && this.see && !(this.hav > G.t)) { this.hav = G.t + 1.6; sfx.at('havla', this.x, this.z); merakCagir(Q.x, Q.z, 22, 1, 'Köpek bir şey aldı.'); }
}
function cesetBak() { for (const c of G.people) if (c.dead && c.kind === 'thug' && !c.kopek && !c.sakli && !c.gorul && c !== suruk?.n) { const d = dist2(c, this); if (d > (G.night > .5 ? 11 : 16) || Math.abs(wrap(Math.atan2(c.x - this.x, c.z - this.z) - this.a)) > 1.1 || !Solid.los(V(this.x, this.y + 1.5, this.z), V(c.x, c.y + .35, c.z))) continue; c.gorul = 1; merakla(this, c.x, c.z, { ceset: c }); ui.bark(this, 'Biri mi yatıyor orada?'); return; } }
function cesetBul(n, c) { sfx.at('islik', n.x, n.z); ui.bark(n, R.pick(['Adamımız düşmüş! Etrafa bakın!', 'Biri var burada! Uyanık olun!'])); if (!G.cesetU) { G.cesetU = 1; ui.toast('Ceset bulundu', 'Bir süre daha dikkatliler. Cesetleri sakla.'); } for (const p of G.people) if (sakin(p) && !p.kopek && dist2(p, n) < 45) { p.ted = G.t + 45; if (p !== n && !p.static && !p.boss && !p.merak) merakla(p, clamp(c.x + R.range(-14, 14), n.x - 16, n.x + 16), c.z + R.range(-12, 12), { t: 12 }); } }

// ---------- Islık ve taş ----------
let isT = 0, taT = 0; const taslar = []; let tasG, tasM;
export function islik() { const p = P(); if (p.car || p.dead || G.dalis || G.t < isT) return; isT = G.t + 1.8; sfx.at('islik', p.x, p.z); merakCagir(p.x, p.z, 19, 1); for (const q of G.people) if (q.kind === 'ped' && !q.scripted && !q.dead && dist2(q, p) < 7) q.pause = 1.5; }
export function tasAt() { const p = P(); if (p.car || p.dead || G.dalis || suruk || G.t < taT) return; taT = G.t + 1.1; tasG ||= new THREE.IcosahedronGeometry(.055, 0); tasM ||= new THREE.MeshStandardMaterial({ color: 0x8a8478, roughness: .9 }); const d = V(); camera.getWorldDirection(d); const m = new THREE.Mesh(tasG, tasM); m.position.set(p.x + d.x * .5, p.y + 1.6, p.z + d.z * .5); scene.add(m); taslar.push({ m, v: V(d.x * 17, d.y * 17 + 3.2, d.z * 17), t: 6 }); p.h.strike('kroşe', .45); p.a = G.camYaw; sfx.whiz(); }
function tasKare(dt) {
  for (let i = taslar.length - 1; i >= 0; i--) { const t = taslar[i], q = t.m.position; t.t -= dt; t.v.y -= 13 * dt; const o = q.clone(); q.addScaledVector(t.v, dt); if (!t.d) { const l = q.distanceTo(o), dir = q.clone().sub(o).divideScalar(l || 1); if (lambaVur(o, dir, l)) t.d = 1; } const c = { x: q.x, z: q.z }, h = Solid.push(c, .06, q.y - .2), y = Math.max(G.groundY(q.x, q.z), Solid.topAt(q.x, q.z, q.y)) + .05; if (h) { q.x = c.x; q.z = c.z; t.v.x *= -.3; t.v.z *= -.3; } if (q.y < y) { q.y = y; t.v.multiplyScalar(.45); t.v.y = Math.abs(t.v.y) * .6; if (h || t.v.length() < .4) t.t = Math.min(t.t, 2); } if ((h || q.y <= y + .001) && !t.d) { t.d = 1; sfx.at('tas', q.x, q.z); merakCagir(q.x, q.z, 17, 2); } if (t.t < 0) { scene.remove(t.m); taslar.splice(i, 1); } }
}

// ---------- Ceset taşıma, saklama ve kılık ----------
export let suruk = null, kilik = null; const ortu = []; let orG;
const kasa = () => { for (const s of Object.values(sites)) for (const c of s.covers || []) if (Math.abs(c.x - P().x) < c.hx + 1.5 && Math.abs(c.z - P().z) < c.hz + 1.5) return c; return null; };
const bagaj = () => G.cars.find(c => !c.dead && !c.tekne && !c.d.truck && Math.abs(c.speed) < .5 && dist2(c.point(0, -c.d.L / 2 - .5), P()) < 1.7);
function birak() { if (suruk) { suruk.n.h.rag && (suruk.n.h.rag.t = 6, suruk.n.h.rag.still = 0); suruk = null; G.suruk = 0; } }
function ort(n) { if (!orG) { const b = new GeoB(), c = lin(0x4a4a3a), r = [[-.95, 0, -.5], [.95, 0, -.5], [.95, 0, .5], [-.95, 0, .5]], t = [[-.6, .36, -.2], [.65, .3, -.24], [.6, .32, .22], [-.62, .38, .2]]; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; b.quad(r[j], r[i], t[i], t[j], c, [0, 0, 0, 0]); } b.quad(t[3], t[2], t[1], t[0], c, [0, 0, 0, 0]); orG = b.build(); } const m = new THREE.Mesh(orG, cityMat); m.position.set(n.x, G.groundY(n.x, n.z) + .02, n.z); m.rotation.y = R() * 6.28; m.castShadow = true; scene.add(m); ortu.push({ m, t: G.t + 90 }); }
export function kilikBirak(q) { if (!kilik) return; kilik = null; giy(S.kiyafet || 0); gK = ''; if (!q) ui.toast('Kılığın düştü', 'Artık seni tanıyorlar'); }
export function gizliAct() {
  const p = P(); if (p.car || G.dalis || p.dead) return null;
  if (suruk) { const b = bagaj(); if (b) return { k: 'E', t: 'Bagaja koy', fn() { const n = suruk.n; birak(); n.remove(); sfx.at('door', b.x, b.z); ui.toast('Ceset saklandı', ''); } }; if (kasa()) return { k: 'E', t: 'Üstünü ört', fn() { const n = suruk.n; birak(); n.sakli = 1; ort(n); n.remove(); sfx.at('al', p.x, p.z); ui.toast('Ceset saklandı', ''); } }; return { k: 'E', t: 'Bırak', fn: birak }; }
  const q = SAL.find(q => near(q, 1.9)); if (q && !(q.t > G.t)) { const v = G.people.some(n => sakin(n) && n.site === q.k); if (v || G.night > .5) return { k: 'E', t: 'Şalteri indir', fn: () => salter(q) }; }
  if (yt('kopek')) { const k = G.people.find(n => n.kopek && sakin(n) && near(n, 2.2)); if (k) return { k: 'E', t: 'Köpeği sakinleştir', fn() { k.h.kac = 1; k.dead = true; k.deadT = 0; k.don = 0; sfx.at('inle', k.x, k.z); ui.toast('Köpek uzaklaştı', ''); } }; }
  if (!G.people.some(n => sakin(n) && near(n, 70)) || G.people.some(n => bekci(n) && n.st === 'combat' && near(n, 45))) return null;
  const c = G.people.find(n => n.dead && n.kind === 'thug' && !n.kopek && n.h.rag && near(n, 1.7) && Math.abs(n.y - p.y) < 1.5); if (!c) return null;
  if (c.quiet && !kilik && !c.boss && !c.zirh && c.site) return { k: 'E', t: 'Kıyafetini giy', fn() { const l = c.h.look, D = LOOKS.deniz; const L = { ...l, fem: D.fem, yuz: D.yuz, sacM: D.sacM, hair: D.hair, skin: D.skin, beard: 0, stache: 0, bulk: D.bulk, scale: D.scale }; const v = p.h.root.visible; p.h.dispose(); p.h = new Human(L, 'klk' + [l.top, l.bottom, l.shirt, l.hat]); p.h.setGun(p.weapon); p.h.root.visible = v; kilik = { site: c.site }; gK = ''; c.soyuldu = 1; c.quiet = 0; ui.toast('Kılık değiştirdin', 'Silah doğrultma, koşma, çok yaklaşma'); } };
  return { k: 'E', t: 'Cesedi sürükle', fn() { suruk = { n: c }; G.suruk = 1; p.leaveCover(); c.deadT = 0; } };
}
function surukKare() {
  if (!suruk) return; const p = P(), n = suruk.n, r = n.h.rag; if (n.gone || !r || p.car || p.dead || p.aiming || input.fire || p.speed > 4.5 || G.cut || p.vt || dist2(n, p) > 3.2) return birak();
  n.deadT = 0; r.t = Math.min(r.t, 2); r.still = 0; const s = Math.sin(p.a), k = Math.cos(p.a), y = p.y + (p.crouching ? .45 : .62); for (const [i, l] of [[4, .16], [5, -.16]]) { const a = r.p[i]; a.set(lerp(a.x, p.x - s * .42 + k * l, .5), lerp(a.y, y, .5), lerp(a.z, p.z - k * .42 - s * l, .5)); r.o[i].copy(a); }
}

// ---------- Düşman tipleri ----------
const ACIK = ['r1', 'balik', 'n1', 'n2', 'd1', 'd2', 'liman', 'fabrika', 'kosk', 'koy', 'sarnic'];
export function tipler(L, k, o) {
  const lev = G.gece ? 9 : S.m, s = sites[k]; if (!L.length || o.sade) return L; const zr = L.filter(n => n.weapon === 'pompali' || n.weapon === 'taramali');
  if (lev >= 6 && L.length >= 6 && zr.length) for (const n of zr.slice(0, lev >= 12 ? 2 : 1)) zirhla(n);
  if (lev >= 7 && ACIK.includes(k) && L.length >= 6) { const n = L.find(q => !q.zirh && !q.boss && q.weapon === 'tabanca'); if (n) nisanciYap(n, s); }
  if (lev >= 4 && ACIK.includes(k) && L.length >= 5) { const h = L.find(q => !q.zirh && !q.keskin) || L[0], d = kopekKoy(h.x + 1, h.z + .8, k); d.sahip = h; if (o.hot) d.st = 'combat'; L.push(d); } return L;
}
function zirhla(n) { n.zirh = 1; n.hp = n.maxHp = n.hp * 1.3; const v = n.h.gk; n.h.dispose(); n.h = new Human(LOOKS.zirhli, 'zirhli'); const b = new GeoB(), c = lin(0x565b60), e = lin(0x3a3e43); const E0 = [0, 0, 0, .5]; loftY(b, [[.27, .005, .15, .125], [.2, .01, .215, .17], [.02, .012, .222, .182], [-.16, .005, .205, .172], [-.2, .005, .2, .165]], c); b.box(0, -.1, .172, .24, .24, .022, e, E0); b.box(0, -.1, -.19, .26, .26, .022, e, E0); for (const s of [-1, 1]) b.box(s * .235, .13, 0, .07, .1, .18, e, E0); const m = new THREE.Mesh(b.build(), cityMat); m.castShadow = true; n.h.bones[2].add(m); if (v) n.h.setGun(v); }
// Nişancı: yüksekte durur, ateşten önce dürbünü parlar
const isn = new THREE.LineBasicMaterial({ color: 0xff4a30, transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending });
function nisanciYap(n, s) { let b = null, bs = -1; for (const c of s.covers) { const y = Solid.topAt(c.x, c.z, 9), g = G.groundY(c.x, c.z), h = y - g; if (h < 1.1 || h > 6.5 || Math.min(c.hx, c.hz) < .4 || dist2(c, P()) < 18) continue; const q = h * 3 + dist2(c, s.gate || s) * .1; if (q > bs) { bs = q; b = { x: c.x, z: c.z, h }; } } n.keskin = 1; n.weapon = 'tufek'; n.static = true; n.pat = null; n.acc = .5; if (b) { n.x = n.tx = b.x; n.z = n.tz = b.z; n.yo = b.h; n.y = G.groundY(b.x, b.z) + b.h; n.home = { x: b.x, z: b.z, a: Math.atan2((s.gate || s).x - b.x, (s.gate || s).z - b.z) }; n.a = n.home.a; } if (n.st === 'combat') n.h.setGun('tufek'); }
function keskin(n, dt, d, Q, s) {
  if (G.cut || Q.dead) return cizgi(n); if ((n.losT -= dt) < 0) { n.losT = .15; n.see = d < 120 && n.canSee(Q); if (n.see) { n.lastSee = G.t; const N = G.kn ||= {}; N.x = Q.x; N.z = Q.z; N.t = G.t; } } n.face(Q, dt, 6); s.aim = 1; s.pitch = clamp(Math.atan2(Q.y - n.y, d), -.7, .3); n.speed = 0;
  if (!n.see || n.cd > 0) { n.sarj = 0; return cizgi(n); } n.sarj = (n.sarj || 0) + dt; const top = [2.6, 2.1, 1.6][G.settings.diff]; cizgi(n, Q, n.sarj / top); if (!n.uy && n.sarj > .1) { n.uy = 1; ui.toast('Nişancı', 'Çizgiyi görünce siper al'); }
  if (n.sarj > top) { n.sarj = 0; n.cd = R.range(2.4, 3.6); n.sinT = 1.2; n.fire(Q, Math.min(d, 28), Q.speed > 4 ? .5 : 1.2); cizgi(n); }
}
function cizgi(n, Q, k = 0) { if (!Q) { if (n.cz) n.cz.visible = false; return; } if (!n.cz) { n.cz = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)), isn); n.cz.frustumCulled = false; scene.add(n.cz); } n.cz.visible = k > .08; const a = n.cz.geometry.attributes.position, m = n.h.muzzle(V()); a.setXYZ(0, m.x, m.y, m.z); a.setXYZ(1, Q.x + Math.sin(G.t * 5) * .3 * (1 - k), Q.y + 1.15, Q.z); a.needsUpdate = true; isn.opacity = .25 + k * .6; }

// ---------- Köpek ----------
let kpG; function kopekG() {
  if (kpG) return kpG; const c = lin(0x3a2a1c), k = lin(0x15120f), t = lin(0x7a5230), g = f => { const b = new GeoB(); f(b); return b.build(); };
  return kpG = {
    gov: g(b => { loft(b, [[-.44, .6, .05, .06], [-.4, .59, .1, .12], [-.26, .585, .105, .125], [-.08, .59, .1, .12], [.06, .575, .12, .155], [.22, .575, .13, .175], [.34, .6, .105, .15], [.4, .63, .06, .08]], i => i > 2 && i < 5 ? k : i > 5 ? t : c); loft(b, [[.24, .66, .085, .1], [.34, .76, .075, .09], [.45, .87, .065, .075]], () => c); loft(b, [[.315, .735, .083, .098], [.35, .77, .08, .094]], () => lin(0x9a2a1a)); loft(b, [[-.42, .63, .035, .035], [-.54, .56, .032, .032], [-.68, .5, .026, .03], [-.8, .52, .01, .012]], () => k); }),
    bas: g(b => { loft(b, [[-.1, .02, .05, .055], [-.05, .025, .078, .082], [.04, .02, .076, .078], [.1, 0, .055, .06], [.14, -.015, .04, .045], [.24, -.03, .032, .036], [.265, -.03, .014, .016]], i => i > 2 ? k : c); b.box(0, -.025, .262, .03, .024, .016, lin(0x0a0a0a)); for (const s of [-1, 1]) { b.tri([s * .03, .08, -.02], [s * .078, .06, -.045], [s * .062, .19, -.045], k); b.tri([s * .078, .06, -.045], [s * .03, .08, -.02], [s * .062, .19, -.045], k); b.tri([s * .03, .08, -.02], [s * .035, .07, -.075], [s * .062, .19, -.045], k); b.tri([s * .035, .07, -.075], [s * .03, .08, -.02], [s * .062, .19, -.045], k); b.box(s * .045, .035, .086, .018, .016, .012, lin(0xd89a3a)); } }),
    bac: g(b => { loft(b, [[-.03, .06, .05, .075], [.1, .01, .045, .065], [.22, 0, .03, .036], [.4, 0, .024, .026], [.44, .01, .03, .036]].map(q => [-q[0] + .06, q[1] * .3, q[2], q[3]]), i => i > 1 ? t : c, 1); b.box(0, -.405, .025, .058, .035, .1, k); }) };
}
const loftY = (b, H, c) => loft(b, H, () => c, 1);
// Halkalardan gövde: [eksen, kayma, yarıçap x, yarıçap y]; dik=1 ise y ekseni boyunca
function loft(b, H, col, dik) { const n = 10, p = (h, i) => { const a = i / n * Math.PI * 2, x = Math.cos(a) * h[2], y = Math.sin(a) * h[3]; return dik ? [x, h[0], h[1] + y] : [x, h[1] + y, h[0]]; }; for (let j = 0; j < H.length - 1; j++) for (let i = 0; i < n; i++) { const A = p(H[j], i), B = p(H[j], i + 1), C = p(H[j + 1], i + 1), D = p(H[j + 1], i); b.quad(A, B, C, D, col(j)); } for (const [h, f] of [[H[0], 1], [H[H.length - 1], 0]]) for (let i = 1; i < n - 1; i++) f ? b.tri(p(h, 0), p(h, i + 1), p(h, i), col(0)) : b.tri(p(h, 0), p(h, i), p(h, i + 1), col(H.length - 2)); }
class KopekH {
  constructor(n) { const g = kopekG(), M = q => { const m = new THREE.Mesh(q, cityMat); m.castShadow = true; return m; }; this.n = n; this.root = new THREE.Group(); this.root.add(M(g.gov)); this.bas = M(g.bas); this.bas.position.set(0, .86, .46); this.root.add(this.bas); this.b = [[-.09, .24], [.09, .24], [-.08, -.34], [.08, -.34]].map(([x, z]) => { const m = M(g.bac); m.position.set(x, .5, z); m.scale.setScalar(1.17); this.root.add(m); return m; }); this.bones = [new THREE.Object3D()]; this.look = {}; this.gun = { visible: false }; this.mesh = this.root.children[0]; this.scale = 1; this.rag = null; this.limp = this.reloadT = this.recoil = this.cyc = 0; this.seed = R() * 9; this.f = 0; this.sic = 0; scene.add(this.root); }
  hit() { sfx.at('inle', this.n.x, this.n.z); } fall() { this.kac = 1; sfx.at('inle', this.n.x, this.n.z); } setGun() { } reload() { } strike() { } lod() { } kick() { } up() { } muzzle(o) { return o.copy(this.root.position); } dispose() { scene.remove(this.root); }
  pose(s, dt) {
    const n = this.n; let v = s.speed || 0; if (s.dead) { n.fa ??= Math.atan2(n.x - G.player.x, n.z - G.player.z); n.a = dampAng(n.a, n.fa, 5, dt); v = 7; n.x += Math.sin(n.a) * v * dt; n.z += Math.cos(n.a) * v * dt; if (Solid.push(n, .3, n.y)) n.fa += dt * 5; n.y = G.groundY(n.x, n.z); if (n.deadT > 5 || dist2(n, G.player) > 45) n.remove(); }
    this.f += dt * (v > 3 ? 13 : 7); this.sic = Math.max(0, this.sic - dt * 2.4); const a = Math.min(1, v / 1.2) * (v > 3 ? .85 : .42), g = v > 3; this.b.forEach((m, i) => m.rotation.x = Math.sin(this.f + (g ? (i > 1 ? 2.4 : 0) + (i % 2) * .5 : i === 0 || i === 3 ? 0 : Math.PI)) * a); this.root.rotation.x = (g ? Math.sin(this.f) * .09 : 0) - Math.sin(this.sic * Math.PI) * .5; this.bas.rotation.x = n.sus > .3 || n.st === 'combat' ? -.05 : .25 + Math.sin(G.t * .8 + this.seed) * .25; this.bas.rotation.y = Math.sin(G.t * .6 + this.seed) * (v > 3 ? 0 : .4);
  }
}
export function kopekKoy(x, z, site) { const n = new NPC('thug', x, z, { site, weapon: 'yumruk', look: 'deniz', hp: 36 }); n.h.dispose(); n.h = new KopekH(n); n.kopek = 1; n.geri = 0; n.boy = .95; n.armed = false; return n; }
function kopekIdle(n, dt) { const h = n.sahip; if (n.merak || n.don || !h || h.dead || h.st !== 'idle') return 0; const x = h.x + Math.cos(h.a) * 1 - Math.sin(h.a) * .3, z = h.z - Math.sin(h.a) * 1 - Math.cos(h.a) * .3; if (Math.hypot(x - n.x, z - n.z) > .7) n.go(x, z, h.speed > .3 ? 2.4 : 1.6, dt); return 1; }
function kopekSavas(n, dt, d, Q, s) { const T = Q.inCar ? null : Q; if (G.cut || Q.dead) return; if (!(n.hav > G.t)) { n.hav = G.t + R.range(1.4, 3); sfx.at('havla', n.x, n.z); } if (!T || Math.abs(Q.y - n.y) > 1.3) { const a = G.t * .4 + n.th; n.go(Q.x + Math.sin(a) * 5, Q.z + Math.cos(a) * 5, 5, dt); return; } if ((n.geri -= dt) > 0) { const a = Math.atan2(n.x - Q.x, n.z - Q.z) + .7; n.go(n.x + Math.sin(a) * 4, n.z + Math.cos(a) * 4, 5, dt); return; } if (d > 1.15) n.go(Q.x, Q.z, d > 6 ? 7.4 : 6.2, dt); else n.face(Q, dt); if (d < 1.7 && n.cd < 0) { n.cd = R.range(2.2, 3); n.h.sic = 1; n.isir = .22; } if (n.isir > 0 && (n.isir -= dt) <= 0 && d < 1.8) { if (Q.guard === true) { n.stun = 1.4; sfx.at('inle', n.x, n.z); } else { damage(Q, 6, n, 0, { x: Math.sin(n.a), z: Math.cos(n.a) }, 0, 'bacak'); Q.h.limp = .6; n.geri = 1.6; sfx.at('punch', n.x, n.z); } } }

// ---------- Kurulum ve kare ----------
let idle0; export function gizliKur() {
  const N = NPC.prototype, sv = N.combat, al = N.alert, gt = N.go, rm = N.remove; idle0 = N.idle; N.sense = sense; N.cesetBak = cesetBak;
  N.idle = function (dt, d, Q, s) { if (this.kopek && !G.cut && kopekIdle(this, dt)) { this.sense(dt, d, Q); if (this.sus >= 1) this.alert(true); return; } return idle.call(this, dt, d, Q, s); };
  N.combat = function (dt, d, Q, s) { if (this.kopek) return kopekSavas(this, dt, d, Q, s); if (this.keskin && !this.ally) return keskin(this, dt, d, Q, s); return sv.call(this, dt, d, Q, s); };
  N.alert = function (a) { const v = this.st; al.call(this, a); if (v !== 'combat' && this.st === 'combat') { this.merak = null; if (this.kopek) sfx.at('havla', this.x, this.z); if (kilik && kilik.site === this.site) kilikBirak(); } };
  N.go = function (x, z, sp, dt) { return gt.call(this, x, z, this.zirh ? sp * .72 : sp, dt); }; N.remove = function () { if (this.cz) { scene.remove(this.cz); this.cz.geometry.dispose(); this.cz = null; } rm.call(this); };
  G.lambaVur = lambaVur; G.sessizSay = () => { if (!G.gece) yS().ses = (yS().ses || 0) + 1; }; G.tipler = tipler; G.sil = sil; G.yt = yt; salterKur(); const e = document.createElement('div'); e.id = 'golg'; $('#hud').append(e);
}
export const salterler = SAL;
let gY = ''; export function updateGizli(dt) {
  if ((kT -= dt) < 0) { kT = .2; karanlik = isik() ? 1 : 0; for (let i = zem.length - 1; i >= 0; i--) if (!zem[i].off || G.t > zem[i].sT || G.t < zem[i].sT - 200) { if (zem[i].off) yak(zem[i]); zem.splice(i, 1); } for (let i = ortu.length - 1; i >= 0; i--) if (G.t > ortu[i].t || G.t < ortu[i].t - 100) { scene.remove(ortu[i].m); ortu.splice(i, 1); } const p = P(); if (kilik && (G.gece || !sites[kilik.site] || dist2(p, { x: sites[kilik.site].cx, z: sites[kilik.site].cz }) > 95)) kilikBirak(1); parcaModel(); const v = G.gerilim = !p.car && G.people.some(n => sakin(n) && near(n, 50)), t = !v || G.cut ? '' : [kilik ? 'Kılık değiştirdin' : '', karanlik ? 'Karanlıktasın' : ''].filter(Boolean).join(' · '); if (t !== gY) { gY = t; $('#golg').textContent = t; $('#golg').style.opacity = t ? 1 : 0; } }
  for (const n of G.people) if (n.cz && (n.dead || n.st !== 'combat')) n.cz.visible = false; surukKare(); tasKare(dt);
}
