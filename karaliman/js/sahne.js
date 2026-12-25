// Sinema: repliğe göre yüz ifadesi, önemli görevlerin açılış sahneleri ve kapanış çekimi
import { V, G, Solid, clamp, lerp, smooth } from './util.js';
import { camera } from './render.js';
import { sites } from './city.js';
import { rooms } from './mekan.js';
import { NPC } from './world.js';
import { ui, input } from './ui.js';
import { sfx } from './audio.js';
import { sesli } from './ses.js';
import { DUYGU } from './duygu.js';

// ---------- İfade ----------
const SOZLUK = [['korku', /yalvar|vurma|öldürme|geliyorlar|kaç(ın|alım)|bizi buldu|dikkat et/i], ['uzgun', /öldü|mezar|kaybet|annem|anam|babam|veda|özle|kimse kalma|yalnız|kanama|boş kaldı|hatıra|affet|utan/i], ['alay', /kusura bakma|beyim|misafir|taksici[.,!?]|herhalde|matematik|çizik görmeye|ne komik/i], ['gul', /teşekkür|sağ ol|afiyet|aferin|hoş geldin|bitti artık|bayram|eline sağlık|fena değil|güzel/i], ['dusun', /belki|düşün|bilmiyorum|galiba|sanırım|\.\.\./i], ['sert', /borç|defter|hesap|para|tahsil|silah|adam(ı|lar)|bu gece|durdur/i]];
const KOTU = /^(Saffet|Tahir|Cevat|Vezneci|Rıza|Gülizar|Nurettin|Reis|Patron|Şakir|Sadık)/;
export const duygu = (w, t, ek) => { if (ek && DUYGU[ek]) return ek; if (/!/.test(t) && KOTU.test(w)) return 'kizgin'; if (/(^|\s)(Durun|Yeter|Kesin|Sus|Hayır)[^.?]*!/.test(t)) return 'kizgin'; for (const [k, r] of SOZLUK) if (r.test(t)) return k; return KOTU.test(w) ? 'alay' : /\?/.test(t) ? 'saskin' : 'duz'; };
const TEPKI = { kizgin: 'sert', uzgun: 'uzgun', korku: 'saskin', alay: 'sert', gul: 'gul', saskin: 'dusun', sert: 'dusun', dusun: 'dusun', duz: 'duz' };
export const yuzAyar = (act, s, d) => { for (const q of Object.values(act)) if (q.h) { q.h.duy = q === s ? d : TEPKI[d] || 'duz'; } };
export const yuzSil = act => { for (const q of Object.values(act)) if (q.h) q.h.duy = null; };

// ---------- Çekim ----------
// Yüz ışığı: kameranın yanından, biraz yukarıdan; gündüz sönük
const iP = V(), iT = V(); export const isikVer = at => { const dx = camera.position.x - at.x, dz = camera.position.z - at.z, l = Math.hypot(dx, dz) || 1, a = Math.atan2(dx, dz) + .75; iT.copy(at); iP.set(at.x + Math.sin(a) * 2.2, at.y + 1, at.z + Math.cos(a) * 2.2); G.isik = { p: iP, t: iT, i: l > 6 || G.inside ? 0 : 1 + 7 * (G.night || 0) }; };
const koy = (p, at, fov, sal = 1) => { const D = V(p.x - at.x, p.y - at.y, p.z - at.z), l = D.length() || 1; D.divideScalar(l); const h = Solid.ray(at, D, l + .25), k = h ? Math.max(.7, h.t - .3) : l; camera.position.copy(at).addScaledVector(D, k); camera.position.y = Math.max(camera.position.y, G.groundY(camera.position.x, camera.position.z) + .2); const n = G.t; camera.lookAt(at.x + Math.sin(n * .8) * .01 * sal, at.y + Math.sin(n * 1.2 + 1) * .01 * sal, at.z); camera.fov = fov; camera.updateProjectionMatrix(); isikVer(at); };
const yum = u => smooth(0, 1, clamp(u, 0, 1)), bak = (n, h = 1.55) => V(n.x, n.y + h * boyu(n), n.z), boyu = n => (n.h.scale || 1) * 1.045;
// Yükseklerden inerek mekânı gösterir
const vinc = (c, a, r0, r1, h0, h1, d = .5) => u => { const k = yum(u), q = a + d * (1 - k), r = lerp(r0, r1, k); koy({ x: c.x + Math.sin(q) * r, y: c.y + lerp(h0, h1, k), z: c.z + Math.cos(q) * r }, V(c.x, c.y + lerp(2.4, 1.4, k), c.z), lerp(52, 40, k)); };
// Ayakkabıdan yüze çıkar: güçlü tanıtım
const boydan = (n, d = .35, r = 1.9) => u => { const k = yum(u * 1.1), a = n.a + d - k * .25, y = lerp(.18, 1.3, k); koy({ x: n.x + Math.sin(a) * lerp(r, r * .82, k), y: n.y + y, z: n.z + Math.cos(a) * lerp(r, r * .82, k) }, bak(n, lerp(.35, 1.54, k)), lerp(46, 36, k)); };
const yuz = (n, d = .4, r = 1.35, h = 1.56) => u => { const a = n.a + d + u * .06, q = r - Math.min(.3, u * .22); koy({ x: n.x + Math.sin(a) * q, y: n.y + h * boyu(n), z: n.z + Math.cos(a) * q }, bak(n, 1.57), 35); };
const omuz = (n, m, y = 1) => u => { const a = Math.atan2(n.x - m.x, n.z - m.z); koy({ x: m.x - Math.sin(a) * .8 + Math.cos(a) * .48 * y, y: m.y + 1.68 * boyu(m), z: m.z - Math.cos(a) * .8 - Math.sin(a) * .48 * y }, bak(n, 1.54), 37 - u * 1.5); };

const adam = (look, x, z, a, f, w) => { const n = new NPC(look ? 'ped' : 'thug', x, z, { look, st: 'idle', a, ally: 1 }); n.god = 1; n.scripted = (q, dt, s) => { q.speed = 0; if (q.talk) s.talk = 2; f?.(q, dt, s); }; if (w) n.h.setGun(w); return n; };
const zemin = (x, z, y) => ({ x, z, y: y ?? G.groundY(x, z) });
// Her açılış: c merkez, kur oyuncuları dizer, cek [süre, çekim, kim, söz, ifade]
const ACILIS = {
  'Kaptanın Seyir Defteri': { c: () => zemin(-345, 436), saat: 'İskele deposu, 04.10', kur(c) { const b = adam('riza', c.x, c.z, Math.PI, null, 'pompali'), t = adam(null, c.x + .5, c.z - 2, 0, (q, d, s) => { s.tavir = 'cep'; }), u = adam(null, c.x - 1.6, c.z - 1.7, .6, (q, d, s) => { s.tavir = 'kavus'; }); return { L: [b, t, u], cek: [[3, vinc(c, Math.PI + .5, 24, 8, 11, 2.4)], [2.6, boydan(b)], [0, omuz(b, t), b, 'Rıza', 'Şafakta kalkıyoruz. Güvertede ışık yakan olursa göle atarım.', 'sert'], [0, yuz(t, -.4), t, 'Tayfa', 'Kaptan, taksiciyi de mi bekliyoruz?', 'korku'], [0, yuz(b, .3, 1.15, 1.4), b, 'Rıza', 'Taksici beni bulur. Ben kimseyi beklemem.', 'alay']] }; } },
  'Perde Kapanıyor': { c: () => { const s = rooms.salon.sahne; return { x: s.x, z: s.z, y: G.groundY(s.x, s.z) + (s.y || 0) }; }, saat: 'Yakamoz Gazinosu, son program', kur(c) { const b = adam('gulizar', c.x, c.z, 0, (q, d, s) => { q.y = c.y; s.talk = 1; }), h = adam(null, c.x + 1.1, c.z + 3.4, Math.PI - .2, (q, d, s) => { s.tavir = 'kavus'; }); b.yo = rooms.salon.sahne.y || 0; b.y = c.y; return { L: [b, h], cek: [[3.2, vinc(c, .25, 10, 4.4, 3.4, 1.7, .35)], [2.4, boydan(b, -.35)], [0, yuz(b, .35), b, 'Gülizar', 'Bu gece ışıkları kısmayın. Taksici yüzümü iyi görsün.', 'alay'], [0, yuz(h, .4), h, 'Koruma', 'Arabanız arka kapıda hazır, Gülizar Hanım.', 'duz'], [0, yuz(b, -.3, 1.1, 1.42), b, 'Gülizar', 'Ben sahneyi arka kapıdan terk etmem. Gerekirse perdeyi yakarım.', 'kizgin']] }; } },
  'Mühendisin Hesabı': { c: () => zemin(sites.fabrika.gate.x, sites.fabrika.gate.z + 9), saat: 'Sanayi, gün batımı', kur(c) { const b = adam('cevat', c.x, c.z, .3), m = adam(null, c.x + 1.3, c.z + 1.5, Math.PI + .7, (q, d, s) => { s.tavir = 'bel'; }); return { L: [b, m], cek: [[3, vinc(c, .4, 22, 7, 10, 2)], [2.4, boydan(b, -.4)], [0, omuz(b, m, -1), b, 'Cevat', 'Üç araç, sekiz adam, on dört kilometre. Hata payı sıfır.', 'sert'], [0, yuz(m, .4), m, 'Şoför', 'Mühendis Bey, taksici çıkarsa?', 'saskin'], [0, yuz(b, .35, 1.15), b, 'Cevat', 'O zaman payda büyür. Üstünden geçersin.', 'alay']] }; } },
  'Son Sayfa': { c: () => zemin(sites.kosk.cx, sites.kosk.z0 + 24), saat: 'Çamlıca, gece yarısına bir saat', kur(c) { const b = adam('saffet', c.x, c.z, 0), k = adam(null, c.x - 1.2, c.z + 1.9, 2.5, (q, d, s) => { s.tavir = 'kavus'; }, 'taramali'); return { L: [b, k], cek: [[3.4, vinc(c, .3, 26, 8, 13, 2.2)], [2.6, boydan(b, .4)], [0, yuz(b, -.35), b, 'Saffet', 'Kaptan, assolist, mühendis. Üç sayfa koptu, defter hâlâ kapanmadı.', 'dusun'], [0, omuz(k, b), k, 'Koruma', 'Kapıları kilitleyelim mi, beyim?', 'korku'], [0, yuz(b, .3, 1.1, 1.4), b, 'Saffet', 'Açık bırakın. Misafirin yüzünü görmek isterim.', 'alay']] }; } },
  'Son Vapur': { c: () => { return zemin(174, 345); }, saat: 'Göl iskelesi, 05.00', kur(c) { const b = adam('vezneci', c.x, c.z, .4), k = adam(null, c.x + 1.4, c.z + 1.4, -2.4, (q, d, s) => { s.tavir = 'cep'; }); return { L: [b, k], cek: [[3, vinc(c, .6, 18, 6, 8, 2)], [2.2, boydan(b, -.35)], [0, omuz(b, k), b, 'Vezneci', 'Otuz yıl imza attım. Bir kere bile elim titremedi. Şu an titriyor.', 'korku'], [0, yuz(k, .4), k, 'Adam', 'Çanta vapurda. Kapıyı içeriden kilitleyin.', 'sert'], [0, yuz(b, .3, 1.15), b, 'Vezneci', 'Kasaları hep dışarıdan kilitlerdim ben.', 'uzgun']] }; } },
  'Hasat': { c: () => { const q = G.player; return zemin(q.x + 5, q.z + 5); }, saat: 'Gün doğmadan', kur(c) { const b = adam('nurettin', c.x, c.z, 2.6), k = adam(null, c.x + 1.5, c.z - 1.6, -.7, (q, d, s) => { s.tavir = 'kavus'; }, 'pompali'); return { L: [b, k], cek: [[3, vinc(c, 2.3, 24, 7, 11, 2)], [2.4, boydan(b, .35)], [0, yuz(b, -.35), b, 'Nurettin', 'Bak şu tarlaya. Bugün pazar, pazartesiye beton olacak.', 'alay'], [0, yuz(k, .4), k, 'Adam', 'İçeride hâlâ insan var, Nurettin Bey.', 'korku'], [0, omuz(b, k, -1), b, 'Nurettin', 'Kapıyı bir kere çalın. Açan kurtulur.', 'kizgin']] }; } },
};
export const acilisVar = ad => !!ACILIS[ad]; export const sahneEkle = (ad, o) => { ACILIS[ad] = o; };
const cekim = function* (t, f, n, w, soz, d, L) { let e = 0, gec = 0, T = soz ? 1.5 + soz.length * .056 : t; const T0 = T; if (soz) { ui.line(w, soz, 1); sfx.ui('bos'); for (const q of L) q.talk = q === n; yuzAyar(Object.fromEntries(L.map((q, i) => [i, q])), n, duygu(w, soz, d)); } else { ui.line(); L.forEach(q => { q.talk = false; }); } G.camFn = dt => { e += dt; f(e / T0); }; f(0); while (T > 0 || soz && sesli() && (gec += G.dt) < 9) { T -= G.dt; if (input.skip) { input.skip = 0; break; } yield; } };
// Kötünün tarafı: oyuncu kısa süreliğine oraya taşınır, görünmez; sonra yerine döner
export function* acilisSahnesi(ad) {
  const D = ACILIS[ad], p = G.player; if (!D || G.ortak) return; const car = p.car; if (car && car.tekne) return; if (car) { car.vx = car.vz = 0; p.exit(true); } const c = D.c(), eski = { x: p.x, z: p.z, y: p.y, a: p.a, yaw: G.camYaw }; G.cut = 1; G.karart?.(); document.body.classList.add('cut'); input.skip = 0; p.speed = 0; p.h.root.visible = false; p.x = c.x; p.z = c.z; p.y = c.y;
  const S = D.kur(c); G.sahneL = S.L; ui.card('', ad, D.saat); for (const [t, f, n, w, soz, d] of S.cek) yield* cekim(t, f, n, w, soz, d, S.L); ui.line(); for (const n of S.L) n.remove(); G.sahneL = null; G.karart?.(); Object.assign(p, { x: eski.x, z: eski.z, y: eski.y, a: eski.a }); G.camYaw = eski.yaw; p.h.root.visible = true; if (car && !car.gone && !car.dead) p.enter(car, true); G.camFn = null; G.cut = 0; document.body.classList.remove('cut'); yield;
}
export const sahneSil = () => { if (G.sahneL) { G.sahneL.forEach(n => n.remove()); G.sahneL = null; } const p = G.player; if (p && !p.inCar) p.h.root.visible = true; };

// ---------- Kapanış ----------
const SON = { 'Kaptanın Seyir Defteri': 'İskelenin ilk sessiz sabahı.', 'Perde Kapanıyor': 'Neonlar söndü. Şarkı içimde kaldı.', 'Mühendisin Hesabı': 'Sanayi’de bugün duman yok.', 'Son Sayfa': 'Defter bitti. Şehir bitmedi.', 'Vezne': 'Kasalar açıldı. Asıl kapı şimdi açılıyor.', 'Son Vapur': 'Deniz her şeyi alır, hesabı hariç.', 'Gece Treni': 'Raylar soğuyor. Gölyazı bekliyor.', 'Sarnıç': 'Su durulunca dibi görünür.', 'Keçi Yolu': 'Yukarıdan bakınca herkes küçük.', 'Hasat': 'Yedi baca. Yedisi de tütüyor.' };
export const sonEkle = (ad, t) => { SON[ad] = t; };
let kap = null; export function kapanis(ad) { // son sözle geriye ve yukarı açılan çekim; tuşla geçilir
  const p = G.player; if (!SON[ad] || G.ortak || p.dead || G.deniz || G.tren || G.cut || G.modal || p.car && (p.car.tekne || Math.abs(p.car.speed) > 4)) return; const o = p.car || p; kap = { t: 0, a: o.a + .5, x: o.x, z: o.z }; G.cut = 1; document.body.classList.add('cut'); input.skip = 0; p.speed = 0; p.h.duy = 'dusun'; if (p.car) p.car.vx = p.car.vz = 0; ui.line('Deniz', SON[ad], 1);
  G.camFn = dt => { if (!kap) return; const T = kap.t += dt, k = yum((T - 1.6) / 4.6), a = kap.a - T * .05, r = lerp(p.car ? 5 : 1.7, 15, k); koy({ x: p.x + Math.sin(a) * r, y: p.y + lerp(1.55, 9.5, k), z: p.z + Math.cos(a) * r }, V(p.x, p.y + lerp(1.52, 1.1, k), p.z), lerp(36, 52, k)); if (T > 6.4 || input.skip && T > .4) kapanisBit(); };
}
export function kapanisBit() { if (!kap) return; kap = null; input.skip = 0; G.player.h.duy = null; ui.line(); G.camFn = null; G.cut = 0; document.body.classList.remove('cut'); }
