// Şehrin hafızası: semtlerin korkusu ve sevgisi, dost esnaf, kendi yaptıklarından yazılan sabah gazetesi
import { kepSaat } from './sehir.js';
import { G, Solid, clamp, dist2, wrap, dampAng, R } from './util.js';
import { DIST, XS, ZS, blocks, districtAt } from './city.js';
import { NPC, clearWanted, crime } from './world.js';
import { ui, esc, input } from './ui.js';
import { post } from './render.js';
import { sfx } from './audio.js';
import { S, active, RACKETS } from './missions.js';
import { sad, busy } from './hayat.js';
import { durakHaber } from './durak.js';

const P = () => G.player, SM = ['rihtim', 'dumanli', 'neonluk', 'camlitepe', 'eskicarsi'];
export const haf = () => S.haf ||= { gun: 1, k: {}, s: {}, dost: [], iz: {}, son: [], foto: null };
export const korku = d => haf().k[d] || 0, sevgi = d => haf().s[d] || 0;
const ekle = (o, d, n) => { if (d) o[d] = clamp((o[d] || 0) + n, 0, 100); };
export const uKep = { value: new Float32Array(88) }; // yapı adası başına kapalı kepenk oranı (gölgelendirici okur)

// ---------- İz: ne oldu, nerede, ne kadar ----------
//            korku sevgi haber ağırlığı
const TUR = { sivil: [13, -14, 9], polis: [8, -4, 8], catisma: [1.6, .4, 2], ates: [.7, -.2, 0], patlama: [5, -3, 6], kose: [-12, 20, 14], kayip: [8, -12, 10], iyilik: [-5, 12, 7], gorev: [0, 5, 16], yaris: [0, 4, 7], aranma: [6, -3, 9], hastane: [0, 2, 3], ucret: [0, 1, 1.2], baskin: [-6, 14, 11], durak: [0, 2, 12], tren: [0, 6, 18] };
G.iz = (t, x, z, ek) => {
  const T = TUR[t], h = haf(); if (!T || G.gece || G.menu) return; const d = typeof x === 'string' ? x : districtAt(x, z); ekle(h.k, d, T[0]); ekle(h.s, d, T[1]); const k = t + '|' + d, o = h.iz[k] ||= { t, d, n: 0, w: 0 }; o.n++; o.w += T[2] / Math.sqrt(o.n); if (ek) o.ek = ek;
  if (T[2] > 5 && T[2] >= (h.fw || 0)) { h.fw = T[2]; cek = { t: t === 'patlama' ? .25 : .5, d }; }
};
G.korku = korku; G.sevdir = (d, n) => ekle(haf().s, d, n);
let atesT = 0; G.izAtes = () => { if (G.t - atesT < 2.5) return; atesT = G.t; G.iz('ates', P().x, P().z); };
// haber fotoğrafı: olaydan hemen sonraki kare küçük ve siyah beyaz saklanır
let cek = null; export function haberKare(cv, dt) { if (!cek || G.menu || G.foto || G.tekrar || G.paused || G.modal || post.fade > .05 || (cek.t -= dt) > 0) return; const c = cek; cek = null; try { const w = 300, h = 170, k = document.createElement('canvas'); k.width = w; k.height = h; const g = k.getContext('2d'), s = Math.min(cv.width / w, cv.height / h) * .82; g.drawImage(cv, (cv.width - w * s) / 2, (cv.height - h * s) / 2, w * s, h * s, 0, 0, w, h); const I = g.getImageData(0, 0, w, h), D = I.data, L = []; for (let i = 0; i < D.length; i += 4) L.push(D[i] * .35 + D[i + 1] * .5 + D[i + 2] * .15); const q = [...L].sort((a, b) => a - b), a = q[L.length * .03 | 0], b = Math.max(q[L.length * .97 | 0], a + 30); L.forEach((v, i) => { const e = Math.pow(clamp((v - a) / (b - a), 0, 1), .85) * 235 + ((i % w + (i / w | 0)) % 3 - 1) * 14 + 10; D[i * 4] = D[i * 4 + 1] = D[i * 4 + 2] = e; }); g.putImageData(I, 0, 0); haf().foto = { d: c.d, u: k.toDataURL('image/jpeg', .55) }; } catch { /* kare alınamazsa fotoğrafsız basılır */ } }

// ---------- Gazete ----------
const AD = d => DIST[d]?.ad || 'Karaliman', B = {
  sivil: [o => [`${AD(o.d)} yasta`, `${o.n > 1 ? o.n + ' kişi' : 'Bir hemşehrimiz'} sokak ortasında öldürüldü. Esnaf kepenk indirdi, anneler çocukları eve topladı.`], o => ['Katil direksiyonda mı?', `${AD(o.d)} semtinde ${o.n} sivil can verdi. Görgü tanıkları bir taksiciyi tarif ediyor.`]],
  polis: [o => ['Karakola kurşun', `${AD(o.d)} çatışmasında ${o.n} memur vuruldu. Komiserlik izinleri kaldırdı.`]],
  catisma: [o => [o.n > 8 ? 'Sokaklar barut koktu' : 'Yine silah sesi', `${AD(o.d)} semtinde Konsey’in ${o.n} adamı yerde kaldı. Kimse bir şey görmemiş.`], o => ['Konsey kan kaybediyor', `${AD(o.d)} sakinleri dün ${o.n} siyah paltolunun sedyeyle taşındığını saydı.`]],
  patlama: [o => ['Camlar yere indi', `${AD(o.d)} ${o.n > 1 ? o.n + ' patlamayla' : 'bir patlamayla'} sarsıldı. İtfaiye geç kaldı, kahvehane erken.`]],
  kose: [o => [`${o.ek || 'Bir köşe'} düştü`, `Yıllardır haraç toplayan masa devrildi. ${AD(o.d)} esnafı ilk kez kasasını kendisi saydı.`]],
  kayip: [o => ['Konsey geri döndü', `${o.ek || AD(o.d)} yine eski sahiplerinde. Esnaf “Bizi kim koruyacak?” diyor.`]],
  baskin: [o => ['Köşe verilmedi', `${o.ek || AD(o.d)} için gelen baskıncılar eli boş döndü. Mahalleli çatılardan alkışladı.`]],
  iyilik: [o => [o.n > 1 ? 'Kim bu taksici?' : 'Bir iyi haber', `${AD(o.d)} semtinde ${o.n > 1 ? o.n + ' kişiye' : 'darda kalan birine'} yardım eden taksici adını vermeden gitti.`]],
  gorev: [o => [`“${o.ek}”`, `Limanın dilinde tek cümle bu. Dün gece olanları herkes biliyor, kimse anlatmıyor.`]],
  yaris: [o => ['Gece yarışları', `${o.ek || 'Gizli yarışı'} bir taksi kazandı. Trafik müdürlüğü yarışın hiç yapılmadığını açıkladı.`]],
  aranma: [o => ['Sirenler sabaha kadar', `${AD(o.d)} üzerinden geçen kovalamaca ${o.n > 1 ? o.n + ' kez' : ''} şehri uyandırdı. Kaçan araç bulunamadı.`]],
  hastane: [o => ['Acilde bir taksici', 'Yarasını “kapıya çarptım” diye anlattı. Doktorlar kapının dokuz milimetre olduğunu yazdı.']],
  ucret: [o => ['Dürüst taksimetre', `${o.n} yolcu ${AD(o.d)} yolunda para üstünü tam aldı. Belediye olayı araştırıyor.`]],
  durak: [o => [o.ek?.[0] || 'Taksi savaşı', o.ek?.[1] || 'İki durak arasında fiyat savaşı sürüyor.']],
  tren: [o => ['Gece treni soyuldu', 'Altı vagon Sarnıç İstasyonu’na eksik girdi. Makinist yalnız düdüğü hatırlıyor.']],
};
const DUR = [['Vapur seferleri sis yüzünden aksadı', 'Kaptanlar “Sis de bizden” dedi.'], ['Lodos geliyor', 'Çatısı gevşek olanlar bugünden çivilesin.'], ['Hamsi bollaştı', 'Halde kasası on beş liraya indi.'], ['Tramvay yaşlandı', 'Otuz beşinci yaşını yolcularıyla kutladı.'], ['Saat Kulesi dört dakika geri', 'Usta “Şehir ileri gitmesin” diye ayarlamamış.']];
const ILAN = ['Satılık İsviçre saati, sahibinden, garantisiz.', 'Kayıp: gri kedi, adı Komiser. Bulana balık.', 'Terzi çırağı aranıyor. Delik dikmeyi bilen.', 'Piyano dersi verilir. Komşular razı.', 'Acele satılık sandal. Sorulmaması rica olunur.'];
function bas(k) {
  const h = haf(), dost = sad('nermin') >= 45, L = Object.values(h.iz).sort((a, b) => b.w - a.w), M = L.filter(o => B[o.t]).slice(0, 4).map(o => { const [t, y] = R.pick(B[o.t])(o); return { t, y, d: o.d }; }); const dh = durakHaber(); if (dh && !M.some(m => m.t === dh[0])) M.splice(Math.min(M.length, 2), 0, { t: dh[0], y: dh[1] }); while (M.length < 3) { const q = R.pick(DUR); if (!M.some(m => m.t === q[0])) M.push({ t: q[0], y: q[1] }); }
  const kr = SM.reduce((m, d) => korku(d) > korku(m) ? d : m), sv = SM.reduce((m, d) => sevgi(d) > sevgi(m) ? d : m); const yz = korku(kr) > 45 ? (dost ? `Bu gazete taksiciyi sever. Yine de soruyorum: ${AD(kr)} neden akşam altıda ışık söndürüyor?` : `${AD(kr)} korkuyor. Konsey’in yerine geçen de Konsey’dir.`) : sevgi(sv) > 45 ? `${AD(sv)} esnafı dün kapısına bir taksi resmi asmış. Çerçevesi eğri, niyeti düz.` : 'Bu şehir hatırlar. Kimin selam verdiğini de, kimin kapı kırdığını da.';
  h.gun++; h.son.unshift({ g: h.gun, M: M.slice(0, 5), f: M[0].d && h.foto?.d === M[0].d ? h.foto.u : null, y: yz, i: [R.pick(ILAN), R.pick(ILAN)].filter((q, i, a) => a.indexOf(q) === i), hv: G.rain > .4 || G.rainTarget > .4 ? 'Yağmurlu' : R.pick(['Parçalı bulutlu', 'Açık', 'Poyraz']) }); h.son.length = Math.min(h.son.length, 4); h.son.forEach((q, i) => { if (i > 1) q.f = null; }); h.iz = {}; h.foto = null; h.fw = 0;
  for (const d of SM) { if (h.k[d]) h.k[d] *= .72; if (h.s[d]) h.s[d] *= .94; } h.dost.forEach(q => q.sor = 0);
}
export async function gazete(i = 0) {
  const h = haf(), g = h.son[i]; if (!g) return ui.toast('Gazete daha basılmadı', 'Sabah yedide çıkar'); yeni = 0; const [a, ...b] = g.M; sfx.at('kagit', P().x, P().z);
  const r = await ui.modal(`<div class="gz"><header><b>Karaliman Postası</b><span>${g.g}. sayı</span><span>Kasım 1974</span><span>${g.hv}</span><span>75 kuruş</span></header><h2>${esc(a.t)}</h2><div class="gs"><div>${g.f ? `<img src="${g.f}" alt="Olay yerinden kare">` : ''}<p>${esc(a.y)}</p></div><div>${b.map(m => `<h3>${esc(m.t)}</h3><p>${esc(m.y)}</p>`).join('')}</div></div><footer><p><b>Nermin Saral</b> ${esc(g.y)}</p><p><b>Küçük ilanlar</b> ${g.i.map(esc).join(' ')}</p></footer></div>`, ['Katla', ...(h.son[i + 1] ? [{ t: 'Dünkü sayı', alt: 1 }] : [])], 'gzk'); if (r === 1) return gazete(i + 1);
}
let yeni = 0, sonS = -1;
export const gazeteVar = () => yeni;

// ---------- Dost esnaf ----------
const ISIM = ['Nuri', 'Sabiha', 'Agop', 'Mualla', 'Şaban', 'Yorgo', 'Hatice', 'İdris', 'Kirkor', 'Perihan'], IS = ['Berber', 'Bakkal', 'Terzi', 'Fırıncı', 'Saatçi', 'Turşucu', 'Kunduracı', 'Manav', 'Eczacı', 'Çiçekçi'];
export function dostOl(v) {
  const h = haf(); if (h.dost.length > 7 || h.dost.some(q => dist2(q, v) < 60)) return; const L = ISIM.map((a, i) => i).filter(i => !h.dost.some(q => q.i === i)), i = R.pick(L), b = blocks.reduce((m, q) => { const d = Math.hypot(q.cx - v.x, q.cz - v.z); return d < m[0] ? [d, q] : m; }, [1e9, null])[1]; if (!b) return; let p = null; const zs = [b.z0 + 3.2, b.z1 - 3.2];
  for (let k = 0; k < 60 && !p; k++) { const x = clamp(v.x + R.range(-14, 14), b.x0 + 9, b.x1 - 9), z = zs[Math.abs(v.z - zs[0]) < Math.abs(v.z - zs[1]) ? 0 : 1]; if (!Solid.push({ x, z }, .7, 0)) p = { x, z, a: z < b.cz ? Math.PI : 0 }; } if (!p) return;
  const o = { i, ad: `${IS[i]} ${ISIM[i]}`, ...p, d: districtAt(p.x, p.z), sor: 0 }; h.dost.push(o); setTimeout(() => ui.toast(o.ad + ' seni unutmaz', 'Dükkânı artık sana açık'), 2600);
}
const canli = new Map(); let dT = 0;
function dostlar(dt) { if ((dT -= dt) > 0) return; dT = .5; const p = P(), gun = G.hour > 7 && G.hour < 22; for (const o of haf().dost) { const n = canli.get(o), d = dist2(o, p); if (n && (n.gone || n.dead)) { canli.delete(o); if (n.dead) { const L = haf().dost; L.splice(L.indexOf(o), 1); G.iz('sivil', o.x, o.z); ui.toast(o.ad + ' öldü', 'Semt bunu unutmayacak'); return; } continue; } if (!n && d < 60 && d > 5 && gun && !G.gece && !G.deniz && !active()) { const q = new NPC('ped', o.x, o.z, { st: 'idle', a: o.a, look: undefined }); q.dost = o; q.scripted = (e, t, s) => { e.speed = 0; const u = dist2(e, P()); e.a = dampAng(e.a, u < 6 && !P().inCar ? Math.atan2(P().x - e.x, P().z - e.z) : o.a, 4, t); if (u < 9 && !(e.sl > G.t)) { e.sl = G.t + 40; ui.bark(e, G.wanted.level ? 'Çabuk, içeri gel!' : R.pick(['Hoş geldin Deniz!', 'Çayın hazır!', 'Bir şey lazım mı?', 'Allah razı olsun senden.'])); } s.gul = 1; s.talk = u < 9 && e.sl - G.t > 38 ? 1 : 0; }; canli.set(o, q); } else if (n && (d > 85 || !gun || active())) { n.remove(); canli.delete(o); } } }
const IPUC = [
  o => { const L = [...Array(12).keys()].filter(i => !S.pages.includes(i) && !(S.ipucu || []).includes(i)); if (!L.length) return; (S.ipucu ||= []).push(R.pick(L)); return ['“Duvar dibinde kâğıt bulmuşlar”', 'Bir kayıp sayfanın yeri haritana işlendi.']; },
  o => { const r = G.baskinSoyle?.(); return r && ['“Siyah paltolular adres sordu”', `Hedefleri ${r}. Gelecekleri saati biliyorsun, iki adam fazladan bekleyecek.`]; },
  o => { G.wanted.heat = Math.max(0, G.wanted.heat - 20); return ['“Memurlar seni sordu, tanımam dedim”', 'Polisin ilgisi azaldı.']; },
  o => { const p = P(); for (const k of S.own) if (p.ammo[k] !== undefined && k !== 'dinamit') p.ammo[k] += 24; return ['“Bunu tezgâhın altında buldum”', 'Her silahına biraz mermi.']; },
];
async function konus(o) {
  const B2 = ['Hoşça kal', { t: o.sor ? 'Bugünlük bu kadar' : 'Ne var ne yok?', alt: 1 }]; if (G.wanted.level) B2.push({ t: 'Arka odada saklan', alt: 1 }); else B2.push({ t: 'Can tazele (çay)', alt: 1 }); const i = await ui.modal(`<h2>${esc(o.ad)}</h2><p>${AD(o.d)} semtinde seni ${sevgi(o.d) > 45 ? 'herkes ismiyle tanıyor' : korku(o.d) > 45 ? 'görünce sokak boşalıyor, o yine de kapıda' : 'tanıyan ilk kişi'}.</p>`, B2);
  if (i === 1 && !o.sor) { o.sor = 1; const L = [...IPUC]; let r; while (!r && L.length) r = L.splice(R.int(0, L.length - 1), 1)[0](o); await ui.modal(`<h2>${r[0]}</h2><p>${r[1]}</p>`, ['Sağ ol']); } if (i === 2) { const p = P(); if (G.wanted.level) { if ((o.sak || 0) > G.t && o.sak - G.t < 400) return ui.toast('Az önce saklandın', 'Kapıda hâlâ polis var'); if (G.cars.some(c => c.police && dist2(c, p) < 18) || G.people.some(c => c.kind === 'cop' && !c.dead && dist2(c, p) < 18)) return ui.toast('Çok yakınlar', 'Önce gözden kaybol'); o.sak = G.t + 300; G.karart?.(); G.hour = (G.hour + .8) % 24; clearWanted(); ui.toast('Ortalık sakinleşti', o.ad + ' arka kapıyı gösterdi'); } else { p.hp = p.maxHp; ui.toast('Tavşan kanı', 'Can doldu'); } } G.save();
}
export const hafizaAct = () => { const p = P(); if (p.car || active() || G.gece) return null; for (const [o, n] of canli) if (dist2(n, p) < 2.6) return { k: 'E', t: o.ad + ' ile konuş', fn: () => konus(o) }; return null; };
export const semtDostu = d => haf().dost.find(o => o.d === d);
export const dostIkon = () => active() || G.gece ? [] : haf().dost.map(o => ({ x: o.x, z: o.z, t: 'dost', c: '#8fe08a' }));
export const dostSil = () => { canli.clear(); yeni = 0; sonS = -1; };

// ---------- Döngü ----------
let kT = 0, sT = 0, selT = 0; export function updateHafiza(dt) {
  if (G.gece) return; dostlar(dt); const h = haf(), hr = G.hour; if (sonS >= 0 && hr >= 7 && (sonS < 7 || hr < sonS - 1)) { bas(); G.durakSabah?.(); yeni = 1; } sonS = hr; if (yeni === 1 && !busy() && !G.cut && !G.combatHeat) { yeni = 2; if (G.uyandi) { G.uyandi = 0; setTimeout(() => !G.modal && !G.menu && gazete(), 500); } else ui.toast('Karaliman Postası çıktı', input.tch ? 'Menüden oku' : 'J ile oku'); }
  if ((sT -= dt) < 0) { sT = 6; for (const d of SM) if (h.k[d]) h.k[d] = Math.max(0, h.k[d] - .12); if (G.wanted.level > 2 && !h.ar) { h.ar = 1; G.iz('aranma', P().x, P().z); } if (!G.wanted.level) h.ar = 0; }
  if ((kT -= dt) < 0) { kT = .5; for (let j = 0; j < 8; j++) for (let i = 0; i < 11; i++) { const d = districtAt((XS[i] + XS[i + 1]) / 2, (ZS[j] + ZS[j + 1]) / 2); let t = clamp((korku(d) - 28) / 55, 0, .9) - clamp(sevgi(d) / 400, 0, .2); t = Math.max(t, kepSaat(G.hour)); const q = j * 11 + i; uKep.value[q] += clamp(t - uKep.value[q], -.02, .02); } }
  if ((selT -= dt) < 0 && !active()) { selT = 1.5; const p = P(), d = districtAt(p.x, p.z), k = korku(d), s = sevgi(d); if (!p.inCar && !G.inside) for (const n of G.people) { if (n.kind !== 'ped' || n.dead || n.scripted || n.sl || n.st !== 'walk' || dist2(n, p) > 9) continue; if (k > 55 && R() < .5) { n.sl = 1; ui.bark(n, R.pick(['O taksici!', 'Yolunu değiştir.', 'Bakma, yürü.'])); n.flee(p, 5); break; } if (s > 35 && k < 50 && R() < .35) { n.sl = 1; n.pause = 2; ui.bark(n, R.pick(['Kolay gelsin Deniz!', 'Selamünaleyküm!', 'Eline sağlık!', 'Bizden çay para almazlar sana.'])); break; } } }
}
export function sehirSekme() {
  const h = haf(), bar = (t, v, c) => `<div class="row"><span>${t}</span><em>${Math.round(v)}</em></div><i class="olc"><b style="width:${v}%;background:${c}"></b></i>`; return `<section><h3>Semtler seni nasıl biliyor</h3>${SM.map(d => `<h4>${AD(d)}</h4>${bar('Sevgi', sevgi(d), '#8fe08a')}${bar('Korku', korku(d), '#d85a3a')}`).join('')}</section><section><h3>Dost esnaf ${h.dost.length}/8</h3>${h.dost.map(o => `<div class="row"><span>${esc(o.ad)}<small>${AD(o.d)}. ${o.sor ? 'Bugün konuştunuz' : 'Söyleyecek bir şeyi var'}</small></span></div>`).join('') || '<p>Sokakta darda kalana yardım et. Unutmazlar: ipucu verir, polisten saklar, baskını önceden haber ederler.</p>'}<h3 style="margin-top:26px">Gazete</h3>${h.son.map((g, i) => `<div class="row"><span>${esc(g.M[0].t)}<small>${g.g}. sayı</small></span><button data-gz="${i}">Oku</button></div>`).join('') || '<p>İlk sayı sabah yedide çıkar.</p>'}</section>`;
}
