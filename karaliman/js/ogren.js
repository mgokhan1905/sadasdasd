// İlk dakikalar: açılış sahnesi, yeri gelince bir kez çıkan ipuçları, görev arasında "sıradaki iş" yönlendirmesi
import { dur, durbunVar } from './durbun.js';
import { G, clamp, lerp, smooth, dist2 } from './util.js';
import { camera } from './render.js';
import { sites, places } from './city.js';
import { sfx } from './audio.js';
import { ui, input, $, esc, gpsTo } from './ui.js';
import { sesli } from './ses.js';
import { ekAyar } from './ayar.js';
import { puan } from './gizli.js';
import { S, active, MISSIONS, RACKETS } from './missions.js';

const P = () => G.player, K = k => input.k[k], tus = L => L.map(k => `<kbd>${k}</kbd>`).join('');
const yakinHasim = r => G.people.find(p => p.kind === 'thug' && !p.ally && !p.dead && p.st === 'idle' && dist2(p, P()) < r);
const kavga = r => G.people.some(p => p.kind === 'thug' && !p.ally && !p.dead && p.st === 'combat' && dist2(p, P()) < r);
const arac = () => P().car && !P().car.tekne ? P().car : null, silahli = () => !['yumruk', 'dinamit'].includes(P().weapon), bos = () => !active() && !G.gece && !G.ortak && !G.fare && !G.yaris && !G.combatHeat && !G.wanted.level;

// ---------- İpuçları ----------
// t: klavye metni, d: dokunmatik metni, k: tuşlar, on: ne zaman çıkar, ok: yapılınca kapanır, sn: en çok kaç saniye durur
export const IPUCU = [
  { id: 'sur', k: ['W', 'A', 'S', 'D'], t: 'Taksiyi sür', d: 'Sağdaki Gaz ile sür, soldaki çubukla dön', on: () => arac() && S.m < 1, ok: m => (m.y = (m.y || 0) + Math.abs(arac()?.speed || 0) * G.dt) > 30, sn: 25 },
  { id: 'yol', t: 'Haritadaki sarı çizgi en kısa yolu gösterir', on: () => arac() && G.marker && dist2(P(), G.marker) > 45 && gor('sur'), sn: 7 },
  { id: 'dur', k: ['S'], t: 'Yaklaştın: yavaşla ve işaretin yanında dur', d: 'Yaklaştın: Fren ile işaretin yanında dur', on: () => arac() && G.marker && active() && dist2(P(), G.marker) < 42 && Math.abs(arac().speed) > 6, ok: () => Math.abs(arac()?.speed || 0) < 2.5, sn: 9 },
  { id: 'fren', k: ['Boşluk'], t: 'El freni: keskin virajda kuyruğu kaydırır', d: 'El freni keskin virajda kuyruğu kaydırır', on: () => arac() && Math.abs(arac().speed) > 14 && gor('yol'), ok: () => K('Space'), sn: 9 },
  { id: 'arka', k: ['X'], t: 'Basılı tut: arkana bak', on: () => arac() && !input.tch && G.cars.some(c => c.foe && !c.dead && dist2(c, P()) < 45), ok: () => K('KeyX'), sn: 9 },
  { id: 'gaz', t: 'Peşindekini direğe, duvara ya da başka bir arabaya sıkıştır; hasar alan araba duman çıkarır', on: () => arac() && G.cars.some(c => c.foe && !c.dead && dist2(c, P()) < 22) && (input.tch || gor('arka')), sn: 9 },
  { id: 'kos', k: ['Shift'], t: 'Basılı tut: koş', d: 'Koş düğmesi aç kapa çalışır', on: () => !P().car && G.marker && dist2(P(), G.marker) > 30 && !G.combatHeat, ok: () => P().speed > 4.2, sn: 9 },
  { id: 'durbun', k: ['Tekerlek', 'Shift'], t: 'Yakınlaş, nefesini tut: dürbün sabitlenir', d: 'Yakınlık düğmesi yaklaştırır, Nefes dürbünü sabitler', on: () => durbunVar(), ok: () => dur.tut, sn: 10 },
  { id: 'siper', k: ['C'], t: 'Duvarın, sandığın ya da arabanın arkasına yaslan', d: 'Siper düğmesi duvara, sandığa ya da arabaya yaslar', on: () => !P().car && G.combatHeat && !P().cv && kavga(40), ok: () => P().cv, sn: 12 },
  { id: 'cikis', k: ['Sağ tık'], t: 'Siperden doğrulup nişan al, bırakınca yine gizlenirsin', d: 'Nişan ile siperden doğrul, yeniden basınca gizlen', on: () => P().cv && G.combatHeat && silahli(), ok: () => P().aiming, sn: 11 },
  { id: 'sarjor', k: ['R'], t: 'Şarjör azaldı, siperde değiştir', d: 'Şarjör azaldı, siperde değiştir', on: () => silahli() && (P().mag[P().weapon] ?? 9) < 3 && P().ammo[P().weapon] > 0, ok: () => P().h.reloadT > 0 || K('KeyR'), sn: 8 },
  { id: 'can', t: 'Ağır yaralısın. Siperde birkaç saniye vurulmazsan canının bir kısmı geri gelir', on: () => P().hp < P().maxHp * .45 && !P().dead && G.combatHeat, sn: 8, ac: 1 },
  { id: 'yumruk', k: ['Sol tık', 'Sağ tık'], t: 'Dizi hâlinde vur, tam vurulacakken blokla: karşılık fırsatı doğar', d: 'Ateş ile dizi hâlinde vur, tam vurulacakken Nişan ile blokla', on: () => !P().car && P().weapon === 'yumruk' && kavga(5), sn: 10 },
  { id: 'sessiz', k: ['C', 'F'], t: 'Çömelip arkasından yaklaş, sessizce alt et', d: 'Siper ile çömel, arkasından yaklaşınca çıkan düğmeye bas', on: () => !P().car && S.m > 1 && yakinHasim(17) && !G.combatHeat, ok: () => P().crouching, sn: 11 },
  { id: 'tas', k: ['Z'], t: 'Taş at: ses nöbetçiyi oraya çeker', d: 'Taş düğmesi: ses nöbetçiyi oraya çeker', on: () => P().crouching && yakinHasim(20) && gor('sessiz'), ok: () => K('KeyZ'), sn: 9 },
  { id: 'polis', t: 'Polis peşinde. Haritadaki kırmızı alanın dışına çık ve gözden uzak dur', on: () => G.wanted.level > 0, sn: 10, ac: 1 },
  { id: 'dukkan', t: 'Mavi ışık Hagop Usta’nın garajı: silah, zırh, motor ve dinlenme', on: () => S.m > 1 && bos() && dist2(P(), places.garaj) < 60, sn: 9 },
  { id: 'harita', k: ['M'], t: 'Haritayı aç, bir yere tıkla: yol çizilir', d: 'Küçük haritaya değil, menüdeki Harita sekmesine bak; dokunduğun yere yol çizilir', on: () => S.m > 1 && bos() && gor('dukkan'), ok: () => K('KeyM'), sn: 10 },
  { id: 'taksi', k: ['T'], t: 'Taksimetreyi aç: müşteri taşı, para ve hikâye topla', d: 'Müşteri düğmesi taksimetreyi açar', on: () => S.m > 1 && bos() && arac()?.d.taxi && gor('harita'), ok: () => G.fare, sn: 10 },
  { id: 'radyo', k: ['Q'], t: 'Radyo istasyonunu değiştir', d: 'Radyo düğmesi istasyonu değiştirir', on: () => S.m > 0 && arac() && !G.combatHeat && gor('dukkan') && gor('taksi'), ok: () => K('KeyQ'), sn: 7 },
  { id: 'harac', t: 'Haritadaki haraç noktaları Konsey’in kasası. Düşürürsen patronun adamı azalır, sana gelir kalır', on: () => S.m > 1 && bos() && RACKETS.some(r => !S.taken[r.id] && dist2(P(), { x: sites[r.id].cx, z: sites[r.id].cz }) < 130), sn: 10 },
  { id: 'yetenek', k: ['Esc'], t: 'Yetenek puanın var: menüde Yetenek sekmesinden harca', d: 'Yetenek puanın var: menüde Yetenek sekmesinden harca', on: () => S.m > 1 && bos() && puan() > 0, sn: 9 },
  { id: 'esnaf', t: 'Işığı yanan dükkânlara girebilirsin. Esnaf şehirde ne döndüğünü bilir', on: () => S.m > 1 && bos() && !P().car && G.dukkanYakin?.(30), sn: 9 },
  { id: 'foto', k: ['B', 'N'], t: 'Foto modu ve son anların tekrarı', on: () => S.m > 3 && bos() && !input.tch && gor('taksi'), sn: 8 },
];
const G0 = () => G.settings.ogr ||= {}, gor = id => G0()[id];
let ac = null, ara = 2, tik = 0;
const goster = m => { const e = $('#ogr'); if (!m) { e.className = ''; return; } e.innerHTML = (m.k && !input.tch ? `<span>${tus(m.k)}</span>` : '') + `<p>${esc(input.tch && m.d || m.t)}</p>`; e.className = 'on'; sfx.ui('tik'); };
const kapat = ok => { G0()[ac.id] = 1; const e = $('#ogr'); if (ok) e.classList.add('ok'); e.classList.remove('on'); ac = null; ara = ok ? 1.6 : 2.6; };
export function ogrenSil() { ac = null; ara = 2.5; const e = $('#ogr'); if (e) e.className = ''; }
ekAyar.push([() => `<div class="row"><span>İpuçları<small>Yeri gelince bir kez çıkar</small></span><button id="sip" aria-pressed="${G.settings.ip !== 0}">${G.settings.ip !== 0 ? 'Açık' : 'Kapalı'}</button><button id="sit">Baştan göster</button></div>`, () => { const s = G.settings, b = $('#sip'); b.onclick = () => { s.ip = s.ip === 0 ? 1 : 0; b.textContent = s.ip ? 'Açık' : 'Kapalı'; b.setAttribute('aria-pressed', !!s.ip); if (!s.ip) ogrenSil(); }; $('#sit').onclick = e => { s.ogr = {}; s.ip = 1; b.textContent = 'Açık'; e.target.textContent = 'Tamam'; }; }]);

export function updateOgren(dt) {
  sirada(dt); if (G.settings.ip === 0 || G.ortak) { if (ac) ogrenSil(); return; }
  if (ac) { if (G.cut || P().dead) return ogrenSil(); ac.s += dt; if (ac.s > .8 && ac.m.ok?.(ac)) return kapat(1); if (ac.s > ac.m.sn) kapat(0); return; }
  if ((ara -= dt) > 0 || G.cut || P().dead || G.fade > .3) return; if ((tik -= dt) > 0) return; tik = .25;
  for (const m of IPUCU) if (!gor(m.id) && (!ui.saying || m.ac || m.ok) && m.on()) { ac = { id: m.id, m, s: 0 }; goster(m); return; }
}

// ---------- Görev arasında ne yapacağını hep bil ----------
let sT = 0, sOn = 0;
function sirada(dt) {
  if ((sT -= dt) > 0) return; sT = .5; const M = MISSIONS[S.m], ol = bos() && !G.cut && S.m > 0 && M && !P().car?.tekne && Math.abs(P().z) < 470;
  if (ui.sira && !ol) { ui.objective(); sOn = 0; return; } if (!ol || !ui.bos && !ui.sira) { sOn = 0; return; }
  const a = M.at(), d = Math.round(dist2(P(), a) / 10) * 10; ui.objective('Sıradaki iş', `${M.ad}: ${d < 12 ? 'başlamak için ' + (input.tch ? 'düğmeye bas' : 'E’ye bas') : 'sarı işarete git, ' + d + ' m'}`); ui.bos = 0; ui.sira = 1;
  if (!sOn) { sOn = 1; if (!G.gps && !G.marker && S.sonYol !== S.m) { S.sonYol = S.m; gpsTo({ x: a.x, z: a.z }); } }
}

// ---------- Açılış ----------
const bak = (x, y, z, X, Y, Z, f) => { camera.position.set(x, y, z); camera.lookAt(X, Y, Z); if (camera.fov !== f) { camera.fov = f; camera.updateProjectionMatrix(); } };
export function* acilis(t) {
  G.cut = 1; document.body.classList.add('cut'); input.skip = 0; const vx = Math.sin(t.a), vz = Math.cos(t.a), gz = sites.gazino.gate; let bitti = 0;
  const CEK = [
    { s: 6.2, w: 'Deniz', t: 'Görükle’de herkesin bir borcu var. Kimi paraya borçlu, kimi korkuya.', f: u => { const e = smooth(0, 1, u); bak(lerp(20, 78, e), lerp(33, 20, e), lerp(486, 446, e), lerp(120, 168, e), lerp(6, 11, e), lerp(290, 240, e), 48); }, b: () => ui.card('Kasım 1974', 'Görükle, Bursa', 'Yağmurlu bir gece') },
    { s: 6, w: 'Deniz', t: 'Ben geceleri direksiyondayım. Sormam, duymam, görmem.', f: u => { const e = smooth(0, 1, u); bak(gz.x - lerp(34, 22, e), lerp(9, 2.2, e), gz.z + lerp(15, 9, e), gz.x + 4, lerp(8, 6.5, e), gz.z - 6, 50); } },
    { s: 6.4, w: 'Deniz', t: 'On iki yıl böyle geçti. Ta ki o gece, arka koltuğa yanlış adam binene kadar.', f: u => { const e = smooth(0, 1, u), a = lerp(.55, 1.25, e), r = lerp(7.2, 3.6, e), c = Math.cos(a), s = Math.sin(a); bak(t.x + (vx * c + vz * s) * r, t.y + lerp(.75, 1.35, e), t.z + (vz * c - vx * s) * r, t.x + vx * .3, t.y + 1.0, t.z + vz * .3, lerp(40, 34, e)); }, g: () => { t.vx = vx * 5; t.vz = vz * 5; } },
  ];
  for (const c of CEK) {
    let e = 0, gec = 0; c.b?.(); ui.line(c.w, c.t, 1); G.camFn = dt => { e += dt; c.f(clamp(e / (c.s + 1.5), 0, 1)); }; c.f(0); G.karart?.();
    while (e < c.s || sesli() && (gec += G.dt) < 5) { c.g?.(); if (input.skip) { input.skip = 0; bitti = 1; break; } yield; } if (bitti) break;
  }
  ui.line(); G.camFn = null; G.cut = 0; document.body.classList.remove('cut'); G.camYaw = t.a; G.camPitch = -.05; t.vx = vx * 4; t.vz = vz * 4; G.karart?.();
}
