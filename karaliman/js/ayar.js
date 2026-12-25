// Ayarlar ekranı ve kayıt taşıma pencereleri
import { G } from './util.js';
import { setQuality, fps, boyut } from './render.js';
import { ui, input, $, esc } from './ui.js';
import { kodla, coz, bulut, bulutYaz, tara, ne } from './kayit.js';
import { dokDuzen } from './dokunma.js';
const AD = { dusuk: 'Düşük', orta: 'Orta', yuksek: 'Yüksek', '4k': '4K' };
const sat = (ad, alt, ic) => `<div class="row"><span>${ad}${alt ? `<small>${alt}</small>` : ''}</span>${ic}</div>`, anah = (id, v) => `<button id="${id}" aria-pressed="${!!v}">${v ? 'Açık' : 'Kapalı'}</button>`, kay = (k, t, a, b, d = '') => sat(t, d, `<input type="range" id="s${k}" aria-label="${t}" min="${a}" max="${b}" step=".05" value="${G.settings[k]}">`);
export const ekAyar = []; // başka modüllerin satırları: [html(), bağla()]
export function settings(h, pack) {
  const s = G.settings, oto = s.oto !== 0;
  h.innerHTML = sat('Grafik kalitesi', 'Otomatik: cihazına göre kendisi yükselir ya da düşer', `<select id="sq"><option value="oto">Otomatik (${AD[s.quality]})</option><option value="dusuk">Düşük</option><option value="orta">Orta</option><option value="yuksek">Yüksek</option>${input.tch ? '' : '<option value="4k">4K (güçlü ekran kartı)</option>'}</select>`) + sat('Kare hızını göster', 'Saniyedeki kare, kalite ve çözünürlük', anah('sf', s.fps)) + sat('Pil tasarrufu', 'Saniyede 30 kareyle sınırlar, telefonu serin tutar', anah('sp', s.tas))
    + (input.tch ? sat('Dokunmatik düğmeler', 'Yerlerini, boylarını ve görünürlüğünü ayarla', '<button id="sk">Düzenle</button>') : '')
    + sat('Zorluk', '', '<select id="sd"><option value="0">Sakin</option><option value="1">Dengeli</option><option value="2">Sert</option></select>') + kay('sens', 'Bakış hassasiyeti', .3, 2.5) + kay('vol', 'Ana ses', 0, 1) + kay('music', 'Müzik', 0, 1) + ekAyar.map(e => e[0]()).join('') + sat('Dikey bakışı ters çevir', '', anah('si', s.invert))
    + sat('Kaydı taşı', bulut.acik ? 'Kaydın hesabına özel alanda duruyor, öbür cihazında ana menüde çıkar' : 'Kodu kopyala, öbür cihazda yapıştır', '<button id="sx">Aç</button>');
  $('#sq').value = oto ? 'oto' : s.quality; $('#sd').value = s.diff; $('#sq').onchange = e => { const v = e.target.value; delete s.tavan; s.israr = v !== 'oto' && s.sonK === v ? 1 : 0; s.sonK = v; if (v === 'oto') { s.oto = 1; if (s.quality === '4k') setQuality('yuksek'); } else { s.oto = 0; setQuality(v); } }; $('#sd').onchange = e => s.diff = +e.target.value;
  for (const k of ['sens', 'vol', 'music']) $('#s' + k).oninput = e => { s[k] = +e.target.value; };
  for (const [id, k] of [['sf', 'fps'], ['sp', 'tas'], ['si', 'invert']]) $('#' + id).onclick = e => { s[k] = !s[k]; e.target.textContent = s[k] ? 'Açık' : 'Kapalı'; e.target.setAttribute('aria-pressed', s[k]); if (k === 'tas') s.tavan = undefined; };
  if ($('#sk')) $('#sk').onclick = () => { const gz = ['menu', 'pause', 'modal'].map(q => $('#' + q)).filter(q => !q.classList.contains('hid')); gz.forEach(q => q.classList.add('hid')); dokDuzen(() => { gz.forEach(q => q.classList.remove('hid')); }); };
  $('#sx').onclick = () => tasi(pack, h); ekAyar.forEach(e => e[1]());
}
// Ekran kartı kullanılmıyorsa (tarayıcıda donanım hızlandırma kapalı) hiçbir ayar yetmez: menüde söylenir
export function kartBak(gl) { try { const x = gl.getExtension('WEBGL_debug_renderer_info'), ad = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; if (!/swiftshader|llvmpipe|softpipe|basic render|software/i.test(ad)) return; const e = document.createElement('p'); e.className = 'note kart'; e.setAttribute('role', 'status'); e.innerHTML = '<b>Oyun ekran kartını kullanamıyor, bu yüzden kasar.</b> Tarayıcı ayarlarında “donanım hızlandırma”yı (grafik hızlandırma) aç, sonra tarayıcıyı kapatıp yeniden başlat.'; $('#load').after(e); } catch { /* ad okunamadı */ } }
let el, t0 = 0; export function fpsKare(ms) { if (!G.settings.fps) { if (el) { el.remove(); el = null; } return; } if (ms - t0 < 400) return; t0 = ms; if (!el) { el = document.createElement('div'); el.id = 'fps'; document.body.append(el); } const v = Math.round(fps.v); el.textContent = `${v} kare · ${AD[G.settings.quality]} · ${boyut()}`; el.className = v >= 50 ? '' : v >= 28 ? 'o' : 'k'; }
// Pencere duraklatma ekranının içinde de açılabilir: kendi kutusunda durur
function tasi(pack, h) {
  const p = pack(), kap = document.createElement('div'); kap.className = 'tasi'; const bitir = m => { kap.remove(); if (m) G.kayitAl(m); };
  kap.innerHTML = `<div class="in"><h3>Kaydı taşı</h3>${p ? '<p>Bu cihazdaki kaydın kodu. Kendine mesajla gönder, öbür cihazda aşağıya yapıştır.</p><textarea id="tk" readonly rows="4" aria-label="Kayıt kodu"></textarea><div class="bt"><button id="tc">Kodu kopyala</button></div>' : '<p>Bu cihazda henüz kayıt yok.</p>'}<p style="margin-top:18px">Öbür cihazdan aldığın kod:</p><textarea id="ty" rows="3" aria-label="Yapıştırılacak kod" placeholder="KL ile başlar"></textarea><p class="uy" role="status"></p><div class="bt"><button id="to">Kodu yükle</button><button class="al" id="tv">Kapat</button></div></div>`;
  document.body.append(kap); const uy = t => kap.querySelector('.uy').textContent = t; if (p) kodla(p).then(k => $('#tk').value = k);
  if (p) $('#tc').onclick = async () => { const t = $('#tk'); t.focus(); t.select(); let ok = false; try { await navigator.clipboard.writeText(t.value); ok = true; } catch { try { ok = document.execCommand('copy'); } catch { /* elle kopyalanır */ } } uy(ok ? 'Kopyalandı.' : 'Kod seçili duruyor, elle kopyala.'); };
  let onay = 0; $('#to').onclick = async () => { try { const d = await coz($('#ty').value); if (p && !onay) { onay = 1; $('#to').textContent = 'Evet, değiştir'; return uy(`Bu kod ${d.s.m}. göreve kadar gelmiş bir kayıt. Buradaki kaydın yerine geçecek.`); } bitir(d); } catch { uy('Kod okunamadı. Başından sonuna eksiksiz kopyaladığına bak.'); } }; $('#tv').onclick = () => bitir();
  kap.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') bitir(); };
}
export async function uzakSor() { try { await tara(); } catch { /* eldekiyle sür */ } const u = bulut.uzak; if (!u) return null; const d = await coz(u.kod).catch(() => null); return d; }
export const uzakAd = () => bulut.uzak && `${bulut.uzak.tel ? 'Telefondaki' : 'Bilgisayardaki'} kayıt (${ne(bulut.uzak.t)})`;
export { bulutYaz, bulut };
