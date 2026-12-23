// İki kişilik oyun: ortak tren soygunu ve taksi yarışı. Taşıma katmanı sayfanın canlı odasıdır; durum hep mutlak gönderilir
import { G, Solid, V, clamp, lerp, damp, dampAng, wrap, dist2, R } from './util.js';
import { NPC, WEAPONS, damage } from './world.js';
import { Car } from './cars.js';
import { LOOKS } from './humans.js';
import { Human } from './anim.js';
import { XS, ZS } from './city.js';
import { startMission, RACES, ensureTaxi, active } from './missions.js';
import { ui, input, $, esc } from './ui.js';
import { sfx } from './audio.js';

const P = () => G.player, SUR = 1, HARF = 'ABCDEGHKLMNRSTUYZ', SIL = ['yumruk', 'tabanca', 'pompali', 'taramali', 'tufek', 'dinamit'];
const num = (v, a, b, d = 0) => typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d, yaz = (v, n = 140) => typeof v === 'string' ? v.slice(0, n) : '', y2 = v => Math.round(v * 100) / 100;

// ---------- Taşıma ----------
// Yayında claude odası; yerelde aynı tarayıcının iki sekmesi BroadcastChannel ile konuşur
async function baglan(ad) {
  if (window.claude?.use) { let r = null; try { r = await Promise.race([window.claude.use('room'), new Promise(q => setTimeout(q, 15000, null))]); } catch { /* yok say */ } if (!r) return null; // Adlı oda verilmeyen sayfada herkesin odası kullanılır, aynı kodu taşıyanlar eşleşir
    let o = null; try { o = await r.join(ad); } catch { /* ortak odaya düş */ } const ort = !o, k = new Set(); if (ort) { o = r; for (let i = 0; i < 40 && !r.connected(); i++) await new Promise(q => setTimeout(q, 250)); if (!r.connected()) return null; }
    let koptu = 0; const birak = o.onPeers(() => { }, () => { koptu = 1; }), gonder = p => { for (const q in p) k.add(q); o.presence(p).catch(() => { }); }; if (ort) gonder({ oda: ad });
    return { digerleri: () => o.peers().filter(p => !p.sameTab && p.kind !== 'agent' && (!ort || p.presence?.oda === ad)).map(p => ({ id: p.peer, p: p.presence || {} })), ben: () => o.peers().find(p => p.sameTab)?.peer || '', gonder, ayril: () => { birak?.(); if (ort) o.presence(Object.fromEntries([...k].map(q => [q, null]))).catch(() => { }); else o.leave().catch(() => { }); }, koptu: () => koptu };
  }
  if (!window.BroadcastChannel || window.claude) return null; const c = new BroadcastChannel(ad), id = Math.random().toString(36).slice(2, 10), L = new Map(); let my = {}, bek = 0; const at = () => { bek = 0; c.postMessage({ id, p: my }); }; c.onmessage = e => { const m = e.data; if (!m?.id) return; if (m.git) return L.delete(m.id); const y = !L.has(m.id); L.set(m.id, { p: m.p, t: performance.now() }); if (y) at(); }; const iv = setInterval(at, 1000); at();
  return { digerleri: () => { const t = performance.now(); for (const [k, v] of L) if (t - v.t > 6000) L.delete(k); return [...L].map(([k, v]) => ({ id: k, p: v.p })); }, ben: () => id, gonder: p => { my = { ...my, ...p }; for (const k in my) if (my[k] === null) delete my[k]; if (!bek) { bek = 1; queueMicrotask(at); } }, ayril: () => { clearInterval(iv); c.postMessage({ id, git: 1 }); c.close(); }, koptu: () => 0 };
}

// ---------- Oda ----------
let ag = null, rol = '', kod = '', es = '', mac = null, sN = 0, sonSn = 0;
const esi = () => { const L = ag?.digerleri().filter(q => q.p.v === SUR) || []; if (rol === 'kur') { let e = L.find(q => q.id === es) || L.find(q => q.p.rol === 'kat'); es = e?.id || ''; return e; } return L.find(q => q.p.rol === 'kur') || null; };
function birakOda() { if (ag) { ag.ayril(); ag = null; } rol = es = ''; }
const kapat = () => { const b = $('#modal .bt button:last-child'); if (!$('#modal').classList.contains('hid')) b?.click(); };
export async function ortakMenu() {
  if (await ui.modal('<h2>İki kişi</h2><p>Bir arkadaşınla aynı anda oyna: gece trenini birlikte soyun ya da taksilerinizle yarışın. İkinizin de bu sayfayı kendi hesabıyla açabilmesi gerekir. Hikâye kaydına dokunmaz.</p>', ['Oda kur', { t: 'Koda katıl', alt: 1 }, { t: 'Vazgeç', alt: 1 }]).then(i => { rol = ['kur', 'kat', ''][i]; return !rol; })) return;
  if (rol === 'kur') kod = Array.from({ length: 4 }, () => HARF[Math.random() * HARF.length | 0]).join(''); else { let v = ''; const m = ui.modal('<h2>Koda katıl</h2><p>Arkadaşının ekranındaki dört harf.</p><input id="okod" maxlength="4" autocomplete="off" autocapitalize="characters" aria-label="Oda kodu">', ['Katıl', { t: 'Vazgeç', alt: 1 }]); const e = $('#okod'); e.focus(); e.oninput = () => { v = e.value = e.value.toLocaleUpperCase('en').replace(/[^A-Z]/g, ''); }; e.onkeydown = q => { if (q.key === 'Enter') $('#modal .bt button').click(); }; if (await m) return; if (v.length !== 4) { await ui.modal('<h2>Kod eksik</h2><p>Oda kodu dört harftir.</p>', ['Tamam']); return ortakMenu(); } kod = v; }
  const bek = ui.modal('<h2>Bağlanıyor</h2><p>Bu birkaç saniye sürebilir.</p>', ['Vazgeç']); let vaz = 0; bek.then(() => vaz ||= 1); const a = await baglan('kl-' + kod.toLowerCase()); if (vaz) { a?.ayril(); return; } vaz = 2; kapat(); if (!a) { await ui.modal('<h2>Bağlanılamadı</h2><p>Canlı oda burada açılamıyor. Sayfayı claude.ai üzerinde, hesabınla girişliyken açman gerekir.</p>', ['Tamam']); return; }
  ag = a; sonSn = 0; ag.gonder({ v: SUR, rol, t: Date.now(), d: null, o: null }); return lobi();
}
async function lobi() {
  G.lobi = 1; const kur = rol === 'kur', tz = () => { const e = $('#olob'); if (!ag || !G.lobi) return clearInterval(iv); const q = esi(); if (e) e.textContent = ag.koptu() ? 'Bağlantı koptu.' : q ? kur ? 'Arkadaşın geldi. İşi seç.' : 'Bağlandın. Arkadaşın işi seçiyor.' : kur ? 'Arkadaşın bekleniyor...' : 'Oda aranıyor. Kod doğru mu?'; if (!kur && q?.p.d) { const d = q.p.d, sn = num(d.sn, 0, 1e15); if (sn > sonSn && d.es === ag.ben()) { sonSn = sn; clearInterval(iv); basla(d.mod === 'tren' ? 'tren' : 'yaris', num(d.r, 0, 1) | 0, sn); kapat(); } } }, iv = setInterval(tz, 200);
  for (; ;) {
    const p = ui.modal(`<h2>${kur ? 'Oda' : 'Katıldın'}: <span class="okod">${esc(kod)}</span></h2><p id="olob"></p>${kur ? '<p>Kodu arkadaşına söyle. Ana menüden İki kişi, sonra Koda katıl desin.</p>' : ''}`, kur ? ['Tren soygunu', { t: 'Taksi yarışı: ' + RACES[0].ad, alt: 1 }, { t: 'Taksi yarışı: ' + RACES[1].ad, alt: 1 }, { t: 'Odayı kapat', alt: 1 }] : [{ t: 'Ayrıl', alt: 1 }]); tz(); const i = await p; if (mac) { G.lobi = 0; clearInterval(iv); return; }
    if (!kur || i === 3) { G.lobi = 0; clearInterval(iv); birakOda(); return; } const q = esi(); if (!q) { sfx.ui('fail'); continue; } sonSn = Date.now(); const mod = i ? 'yaris' : 'tren', r = Math.max(0, i - 1); ag.gonder({ d: { mod, r, sn: sonSn, es: q.id } }); G.lobi = 0; clearInterval(iv); basla(mod, r, sonSn); return;
  }
}

// ---------- Maç ----------
function basla(mod, r, sn) {
  mac = { mod, r, sn, kur: rol === 'kur', gT: 0, t: 0, has: 0, hasS: 0, vur: {}, vurS: {}, kuk: new Map(), kam: new Map(), at: 0, atS: null, pt: null, ptS: 0, kal: 0, kalS: 0, sz: null, szS: 0, yok: 0, id: 0 }; G.basla('ortak'); G.ortak = mod; const p = P(); if (!mac.kur) { p.h.dispose(); p.h = new Human(LOOKS.kemal, 'kemal'); p.h.setGun(p.weapon); } ag.gonder({ sn, o: null, e: null, k: null, has: 0, vur: null, pt: null, kal: 0, sz: null, ob: null, bit: null, yh: 0, y: null });
  if (mod === 'tren') { startMission(mac.kur ? G.trenOrtak() : { ad: 'Gece Treni', alt: 'İki kişi', ozel: 2, at: () => p, hour: 23.6, rain: 0, odul: 0, phases: [function* () { G.trende(-57.5); while (true) yield; }] }); } else yarisKur();
  const x = p.x + (mod === 'tren' ? 1.4 : 0); mac.pup = kuklaYap(new NPC('ped', x, p.z, { look: mac.kur ? 'kemal' : 'deniz', st: 'idle' })); mac.pup.ally = 1; mac.pup.ortak = 1; mac.pup.ag = (n, by) => { if (by && by !== p && by.kind === 'thug' && mac && !mac.yerdeO) { mac.has += n * .8; mac.pup.h.hit(0, 0, 'govde', .4); } }; if (mod === 'yaris') mac.pup.h.root.visible = false;
  let e = $('#ort'); if (!e) { e = document.createElement('div'); e.id = 'ort'; $('#hud').append(e); }
}
// Kukla: uzaktan gelen duruma yumuşakça yaklaşan kişi
function kuklaYap(n) {
  n.net = null; n.alert = () => { }; n.scripted = (q, dt, s) => { const o = n.net; if (!o) return; const d = Math.hypot(o.x - n.x, o.z - n.z); if (d > 7) { n.x = o.x; n.z = o.z; } const ox = n.x, oz = n.z; n.x = damp(n.x, o.x, 11, dt); n.z = damp(n.z, o.z, 11, dt); n.a = dampAng(n.a, o.a, 12, dt); n.yo = o.y - G.groundY(n.x, n.z); n.speed = Math.max(o.v, Math.min(7, Math.hypot(n.x - ox, n.z - oz) / Math.max(dt, .001) * .6)) * (1 + 12 * dt); if (o.v < .2 && d < .3) n.speed = 0; s.aim = o.f & 1; s.crouch = o.f & 2 ? 1 : 0; s.pitch = o.p || 0; if (o.f & 8) { s.crouch = 1; s.hands = 1; s.aim = 0; } n.sav = o.f & 1; const w = SIL[o.w] || 'yumruk'; if (w !== n.gw) { n.gw = n.weapon = w; n.h.setGun(w); } }; return n;
}
const kisi = o => Array.isArray(o) ? { x: num(o[0], -3000, 3000), z: num(o[1], -3000, 3000), y: num(o[2], -30, 60), a: num(o[3], -99, 99), v: num(o[4], 0, 60), f: num(o[5], 0, 255) | 0, w: num(o[6], 0, 5) | 0, p: num(o[7], -1.2, 1.2), hp: num(o[8], 0, 100), at: num(o[9], 0, 1e9) } : null;
const hedef = n => { const p = P(), q = mac?.pup; if (!q || !q.net) return p; if (p.yerde || p.dead) return mac.yerdeO ? p : q; return mac.yerdeO ? p : dist2(n, q) < dist2(n, p) * .95 ? q : p; };

export function updateOrtak(dt) {
  if (!mac) return; const m = mac, p = P(), e = esi(); m.t += dt; const q = e?.p; if (!e || ag.koptu()) { if ((m.yok += dt) > 3.5) return bitir('Ortağın ayrıldı'); } else m.yok = 0;
  const canli = q && q.sn === m.sn; if (canli) {
    const o = kisi(q.o); if (o) { m.pup.net = o; m.pup.speed0 = o.v; m.yerdeO = o.f & 8 ? 1 : 0; const c = m.atS === null ? 0 : Math.min(3, o.at - m.atS); m.atS = o.at; if (c > 0 && o.w) { const W = WEAPONS[SIL[o.w]], mz = m.pup.h.muzzle(V()); if (W?.snd) { m.pup.h.recoil = 1; G.fx.muzzle(mz, .9); G.sfx.shot(W.snd, m.pup.x, m.pup.z); G.fx.tracer(mz, mz.clone().add(V(Math.sin(o.a) * 26, Math.sin(o.p) * 26, Math.cos(o.a) * 26))); } } }
    const k = num(q.kal, 0, 1e6); if (k > m.kalS) { m.kalS = k; if (p.yerde) { p.yerde = 0; p.hp = p.maxHp * .5; p.last = G.t; ui.timer(null); ui.toast('Ayağa kalktın', 'Ortağın yetişti'); } }
    if (Array.isArray(q.pt)) { const n = num(q.pt[0], 0, 1e6); if (n > m.ptS) { m.ptS = n; m.sus = 1; patla0(num(q.pt[1], -3e3, 3e3), num(q.pt[2], -30, 60), num(q.pt[3], -3e3, 3e3), num(q.pt[4], 1, 8, 4), 0, m.pup); m.sus = 0; } }
    if (!m.kur && m.mod === 'tren') misafir(q, dt); if (m.kur && m.mod === 'tren') evSahibi(q);
    const b = q.bit; if (b && !m.bitti) { if (b === 'tamam' && !m.kur) return bitir(null, 'Gece treni sizin', 'Zarfları birlikte indirdiniz'); if (b === 'kaldi') return bitir('Ortağın düştü ya da iş yarım kaldı'); }
  }
  if (m.mod === 'yaris') yarisKare(dt, canli ? q : null);
  if (p.yerde) { p.yerde -= dt; if (m.mod === 'tren') ui.timer(Math.max(0, p.yerde)); if (p.yerde <= 0 || m.yerdeO) { p.yerde = 0; return bitir(m.yerdeO ? 'İkiniz de düştünüz' : 'Kimse yetişemedi'); } }
  const el = $('#ort'); if (el) { const o = m.pup.net, t = !canli || !o ? 'Ortağın bekleniyor' : m.mod === 'yaris' ? '' : m.yerdeO ? 'Ortağın yerde, yanına git' : `Ortağın: %${Math.round(o.hp)}`; if (el.textContent !== t) el.textContent = t; }
  if (mac !== m) return; if ((m.gT -= dt) < 0) { m.gT = 1 / 15; gonder(); }
}
function gonder() {
  const m = mac, p = P(), c = p.car; if (!ag) return; const o = [y2(p.x), y2(p.z), y2(p.y), y2(wrap(p.a)), y2(p.speed || 0), (p.aiming ? 1 : 0) | (p.crouching ? 2 : 0) | (p.dead ? 4 : 0) | (p.yerde ? 8 : 0), SIL.indexOf(p.weapon), y2(G.camPitch), Math.round(p.hp / p.maxHp * 100), m.at]; const s = { o, kal: m.kal, pt: m.pt, yh: m.hazir ? 1 : 0 };
  if (m.mod === 'yaris' && c) s.y = [y2(c.x), y2(c.z), y2(wrap(c.a)), y2(c.speed), m.k || 0, m.fin ? y2(m.fin) : 0, y2(c.vx), y2(c.vz)];
  if (m.mod === 'tren') { if (!m.kur) s.vur = { ...m.vur }; else { s.has = Math.round(m.has); s.sz = m.sz; const L = G.people.filter(n => n.kind === 'thug' && !n.ally && (!n.dead || n.deadT < 4)).sort((a, b) => dist2(a, m.pup) - dist2(b, m.pup)).slice(0, 16); s.e = L.map(n => [n.agId ||= ++m.id, y2(n.x), y2(n.z), y2(n.y), y2(wrap(n.a)), y2(n.speed || 0), (n.st === 'combat' || n.car ? 1 : 0) | (n.crouching ? 2 : 0) | (n.dead ? 4 : 0), SIL.indexOf(n.weapon), n.zirh ? 1 : 0]); s.k = G.cars.filter(q => q.adam && !q.tekne).slice(0, 4).map(q => [q.agId ||= ++m.id, y2(q.x), y2(q.z), y2(q.a), Math.round(clamp(q.hp / q.max, 0, 1) * 100), q.dead ? 1 : 0]); const M = G.marker; s.ob = [m.ob?.[0] || '', m.ob?.[1] || '', M ? [y2(M.x), y2(M.y || 0), y2(M.z)] : 0, m.sure == null ? -1 : Math.round(m.sure * 10) / 10]; } }
  ag.gonder(s);
}
// Kurucu: ortağın vuruşlarını düşmanlara işler
function evSahibi(q) {
  const m = mac, v = q.vur; if (!v || typeof v !== 'object') return; for (const k of Object.keys(v).slice(0, 80)) { const t = num(v[k], 0, 1e6), f = t - (m.vurS[k] || 0); if (f <= .5) continue; m.vurS[k] = t; const id = +k.slice(1), n = G.people.find(n => n.agId === id), c = !n && G.cars.find(c => c.agId === id); if (n && !n.dead) { const a = Math.atan2(n.x - m.pup.x, n.z - m.pup.z); damage(n, f, m.pup, 0, { x: Math.sin(a), z: Math.cos(a) }); } else if (c && !c.dead) { c.killer = P(); c.hurt(f); } }
}
// Misafir: kurucunun dünyasını kuklalarla gösterir
function misafir(q, dt) {
  const m = mac, p = P(); { const h = num(q.has, 0, 1e6), f = h - m.hasS; if (f > 0) { m.hasS = h; if (!p.yerde) { let b = null, bd = 60; for (const n of m.kuk.values()) if (!n.dead && dist2(n, p) < bd) { bd = dist2(n, p); b = n; } G.hurtPlayer(f, b); } } }
  if (Array.isArray(q.e)) { const v = new Set(); for (const o of q.e.slice(0, 20)) { if (!Array.isArray(o)) continue; const id = num(o[0], 1, 1e6) | 0; if (!id) continue; v.add(id); let n = m.kuk.get(id); const s = kisi([o[1], o[2], o[3], o[4], o[5], o[6], o[7], 0, 100, 0]); if (!n) { if (s.f & 4) continue; n = kuklaYap(new NPC('thug', s.x, s.z, { st: 'kukla', d: 'camlitepe', weapon: SIL[s.w] })); n.a = s.a; n.y = s.y; n.agId = id; n.ag = (f, by, part, dir) => { if (n.dead || by !== p) return; m.vur['n' + id] = Math.round(((m.vur['n' + id] || 0) + f) * 10) / 10; n.h.hit(dir?.x || 0, dir?.z || 0, part, .7); ui.mark(part === 'kafa', 0); }; m.kuk.set(id, n); } n.net = s; if (s.f & 4 && !n.dead) { n.dead = true; n.deadT = 0; n.scripted = null; n.sav = 0; n.h.root.position.set(n.x, n.y, n.z); const a = Math.atan2(n.x - p.x, n.z - p.z); n.h.fall(0, 0, { x: Math.sin(a) * 2.4, y: .5, z: Math.cos(a) * 2.4, part: 'govde' }); n.h.setGun(null); sfx.at('grunt', n.x, n.z); } } for (const [id, n] of m.kuk) if (!v.has(id)) { if (!n.dead) n.remove(); m.kuk.delete(id); } }
  if (Array.isArray(q.k)) { const v = new Set(); for (const o of q.k.slice(0, 4)) { if (!Array.isArray(o)) continue; const id = num(o[0], 1, 1e6) | 0, x = num(o[1], -400, 400), z = num(o[2], -1300, -1100), a = num(o[3], -9, 9), hp = num(o[4], 0, 100); v.add(id); let c = m.kam.get(id); if (!c) { c = new Car('kamyon', x, z, a, 0x4a4434); c.keep = 1; c.lights = 1; c.script = () => { }; c.hurt = f => { m.vur['n' + id] = Math.round(((m.vur['n' + id] || 0) + f) * 10) / 10; }; c.update = function (dt) { this.vx = this.vz = 0; this.x = damp(this.x, this.nt[0], 9, dt); this.z = damp(this.z, this.nt[1], 9, dt); this.a = this.nt[2]; this.y = Math.abs(Math.sin(G.t * 9 + id)) * .04; this.spin += 40 * dt; if (this.nt[3] < 35 && R() < dt * 9) { G.fx.smoke(this.x + 2, 1.4, this.z, .15, 1.4); if (this.nt[4]) G.fx.fire(this.x + 1, 1, this.z, 1); } this.sync(dt); }; m.kam.set(id, c); } c.nt = [x, z, a, hp, o[5] ? 1 : 0]; } for (const [id, c] of m.kam) if (!v.has(id)) { c.remove(); m.kam.delete(id); } }
  if (Array.isArray(q.ob)) { ui.objective(yaz(q.ob[0], 60) || 'Gece Treni', yaz(q.ob[1])); const M = q.ob[2]; G.marker = Array.isArray(M) ? { x: num(M[0], -3e3, 3e3), y: num(M[1], -9, 60), z: num(M[2], -3e3, 3e3) } : null; if (!p.yerde) { const t = num(q.ob[3], -1, 999, -1); ui.timer(t < 0 ? null : t); } }
  if (Array.isArray(q.sz)) { const n = num(q.sz[0], 0, 1e6); if (n > m.szS) { m.szS = n; ui.say([[yaz(q.sz[1], 30), yaz(q.sz[2], 200)]]); } }
}
export function ortakAct() { const m = mac, p = P(); if (!m || m.mod !== 'tren') return null; if (p.yerde) return { k: '', t: 'Yerdesin, ortağını bekle', fn() { } }; if (m.yerdeO && dist2(m.pup, p) < 2.4 && Math.abs(m.pup.y - p.y) < 1.6) return { k: 'E', t: 'Ortağını kaldır', fn() { m.kal++; m.yerdeO = 0; sfx.ui('ok'); } }; return null; }

// ---------- Taksi yarışı ----------
function yarisKur() {
  const m = mac, r = RACES[m.r] || RACES[0], L = r.n.map(([i, j]) => ({ x: XS[i], z: ZS[j] })), a = Math.atan2(L[1].x - L[0].x, L[1].z - L[0].z), s = Math.sin(a), k = Math.cos(a), yan = m.kur ? 2.4 : -2.4; m.ad = r.ad; m.p = L.slice(1); m.k = 0; m.go = 4; m.sa = 0; m.hazir = 1; G.noTraffic = G.noTram = G.yaris = 1; G.noPolice = 1; for (const q of [...G.cars]) if (q.ai) q.remove(); const c = ensureTaxi(), x = L[0].x + s * 18, z = L[0].z + k * 18; Object.assign(c, { x: x + k * yan, z: z - s * yan, a, vx: 0, vz: 0, w: 0 }); if (P().car !== c) P().enter(c, 1); G.camYaw = a;
  const g = m.oc = new Car('taksi', x - k * yan, z + s * yan, a, 0x2f6a9a); g.keep = 1; g.god = 1; g.lights = 1; g.ram = 1; g.script = () => { }; g.nt = [g.x, g.z, a, 0, 0, 0, 0, 0]; g.hurt = () => { }; g.update = function (dt) { const n = this.nt, yas = Math.min(.25, performance.now() / 1e3 - (this.ntT || 0)), tx = n[0] + n[6] * yas, tz = n[1] + n[7] * yas; if (Math.hypot(tx - this.x, tz - this.z) > 14) { this.x = tx; this.z = tz; } this.x = damp(this.x, tx, 10, dt); this.z = damp(this.z, tz, 10, dt); this.a = dampAng(this.a, n[2], 10, dt); this.vx = n[6]; this.vz = n[7]; this.spin += n[3] * dt * 2.6; this.sync(dt); this.vx = this.vz = 0; };
}
const kal = (k, o) => { const p = mac.p; if (k >= p.length) return -1; let d = dist2(o, p[k]); for (let i = k + 1; i < p.length; i++) d += dist2(p[i], p[i - 1]); return d; };
function yarisKare(dt, q) {
  const m = mac, c = P().car, g = m.oc; if (!c || c.dead) { if (c?.dead || !m.dis) { m.dis = 1; ensureTaxi(); } } if (Array.isArray(q?.y)) { const n = q.y.map(v => num(v, -3e3, 3e3)); if (n[0] !== g.nt[0] || n[1] !== g.nt[1]) g.ntT = performance.now() / 1e3; g.nt = n; m.ok = n[4] | 0; m.of = n[5]; }
  if (m.go > 0) { if (c) c.vx = c.vz = 0; if (!q || q.yh !== 1) { ui.objective(m.ad, 'Ortağın bekleniyor'); return; } const o = Math.ceil(m.go); m.go -= dt; ui.objective(m.ad, m.go > .4 ? `Hazır ol... ${Math.ceil(m.go)}` : 'Bas gaza!'); if (Math.ceil(m.go) !== o) sfx.ui('tik'); return; }
  if (!m.fin) { m.sa += dt; ui.timer(m.sa); const t = m.p[m.k]; G.marker = { ...t, y: 0, ref: t }; if (c && dist2(c, t) < 16) { m.k++; sfx.ui('al'); if (m.k >= m.p.length) { m.fin = m.sa; G.marker = null; sfx.ui('gorev'); } } }
  const ben = m.fin ? -1 : kal(m.k, P()), oo = m.of ? -1 : kal(m.ok || 0, g); ui.objective(m.ad, m.fin ? 'Bitirdin, ortağın yolda' : `${ben <= oo ? 1 : 2}. sıra, kapı ${m.k + 1}/${m.p.length}`);
  if (m.fin && m.of || (m.fin || m.of) && (m.son = (m.son || 0) + dt) > 45) { const f = v => v ? `${Math.floor(v / 60)}:${String((v % 60).toFixed(1)).padStart(4, '0')}` : 'bitiremedi', w = m.fin && (!m.of || m.fin <= m.of); if ((m.bek = (m.bek || 0) + dt) > 1) bitir(null, w ? 'Kazandın' : 'Ortağın kazandı', `Sen ${f(m.fin)}, ortağın ${f(m.of)}`); }
}

// ---------- Bitiş ----------
async function bitir(neden, baslik, alt) {
  const m = mac; if (!m || m.bitti) return; m.bitti = 1; if (m.kur && m.mod === 'tren' || neden) ag?.gonder({ bit: neden ? 'kaldi' : 'tamam' }); sfx.ui(neden ? 'fail' : 'gorev'); mac = null; const p = P(); p.yerde = 0; const a = ag && !ag.koptu() && neden !== 'Ortağın ayrıldı'; const i = await ui.modal(`<h2>${esc(neden ? 'Olmadı' : baslik)}</h2><p>${esc(neden ? neden + '.' : alt + '.')}</p>`, a ? ['Odaya dön', { t: 'Ana menü', alt: 1 }] : ['Ana menü']);
  temizle(m); G.menuye(); if (a && !i) { ag.gonder({ d: null, bit: null, sn: 0, o: null }); lobi(); } else birakOda();
}
function temizle(m) { for (const n of m.kuk.values()) n.remove(); for (const c of m.kam.values()) c.remove(); m.pup?.remove(); m.oc?.remove(); G.noTraffic = G.noTram = G.yaris = G.noPolice = 0; ui.timer(null); ui.objective(); G.marker = null; const e = $('#ort'); if (e) e.textContent = ''; }
// Oyuncu menüye kendisi dönerse
export function ortakBirak() { if (!mac) return; const m = mac; mac = null; P().yerde = 0; temizle(m); birakOda(); }

let patla0; export function ortakKur() {
  const N = NPC.prototype, id = N.idle, cb = N.combat, ob = ui.objective, tm = ui.timer, ln = ui.line; patla0 = G.explode; N.kukla = () => { };
  N.idle = function (dt, d, Q, s) { if (mac?.kur && this.kind === 'thug' && !this.ally) { Q = hedef(this); d = dist2(this, Q); } return id.call(this, dt, d, Q, s); }; N.combat = function (dt, d, Q, s) { if (mac?.kur && this.kind === 'thug' && !this.ally) { Q = hedef(this); d = dist2(this, Q); } return cb.call(this, dt, d, Q, s); };
  ui.objective = function (t, p) { if (mac?.kur) mac.ob = [t || '', p || '']; return ob.call(this, t, p); }; ui.timer = function (t) { if (mac?.kur && !P().yerde) mac.sure = t; return tm.call(this, t); }; ui.line = function (w, t, k) { if (mac?.kur && w) mac.sz = [(mac.sz?.[0] || 0) + 1, w, t]; return ln.call(this, w, t, k); };
  G.explode = (x, y, z, r, d, by, c) => { if (mac && !mac.sus) mac.pt = [(mac.pt?.[0] || 0) + 1, y2(x), y2(y), y2(z), r]; return patla0(x, y, z, r, d, by, c); };
  G.ortakHedef = n => mac?.kur ? hedef(n) : P(); G.ortakAtis = () => { if (mac) mac.at++; }; G.ortakBitti = (f, b, a) => { if (mac) bitir(f, b, a); };
  G.ortakDus = () => { const m = mac, p = P(); if (!m || m.mod !== 'tren') return 0; if (m.yerdeO || !m.pup.net) { bitir('İkiniz de düştünüz'); p.hp = 1; p.yerde = 1; return 1; } p.hp = 1; p.yerde = 25; p.leaveCover?.(); p.vt = p.td = p.mk = null; p.aiming = false; ui.toast('Yere düştün', 'Ortağın seni kaldırabilir'); return 1; };
}
export const ortakDurum = () => ({ mac, ag, rol, kod });
