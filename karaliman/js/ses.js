// Türkçe seslendirme: cihazın kendi Türkçe sesi, istenirse Claude sesi. Yazı her zaman ekranda kalır
import { G } from './util.js';
import { ekAyar } from './ayar.js';
const S0 = window.speechSynthesis, KAD = /^(Nermin|Zühre|Gülizar|Şirin|Hatice|Zehra|Ayla|Hemşire|Elif|Gelin|Merkez|Kadın|Nine)/;
// [perde, hız, Claude sesi]
const KAR = { Deniz: [1, 1.04, 'rounded'], Hagop: [.72, .92, 'buttery'], Nermin: [1.18, 1.05, 'glassy'], Zühre: [1.04, 1, 'airy'], Selim: [.88, .95, 'buttery'], Kemal: [.82, 1.1, 'rounded'], Saffet: [.58, .86, 'buttery'], Tahir: [.52, .94, 'rounded'], 'Tahir Reis': [.52, .94, 'rounded'], Gülizar: [1.3, .96, 'airy'], Vezneci: [.7, 1.02, 'buttery'], Cevat: [.62, 1, 'rounded'], Rıza: [.66, 1.08, 'rounded'], 'Kör Mehmet': [.6, .84, 'buttery'], Merkez: [1.1, 1.12, 'glassy'], Çocuk: [1.55, 1.1, 'airy'] };
let sesler = [], son = null, tts = null, ttsY = 0, sN = 0, bT = 0, kT = 0, bos = 0; const tara = () => { try { sesler = (S0?.getVoices() || []).filter(v => /^tr([-_]|$)/i.test(v.lang)); } catch { sesler = []; } };
if (S0) { tara(); S0.addEventListener?.('voiceschanged', tara); }
const mod = () => { const m = G.settings.ses; const c = sesler.length && bos < 3 ? 'cihaz' : ''; if (m === 'yok' || !G.settings.vol) return ''; return m === 'claude' && tts ? 'claude' : c; };
export const claudeSes = async () => { if (tts || ttsY) return tts; ttsY = 1; try { tts = await window.claude?.use?.('tts') || null; } catch { tts = null; } return tts; };
const kar = w => { if (KAR[w]) return KAR[w]; let h = 0; for (const c of w) h = (h * 31 + c.charCodeAt(0)) >>> 0; return KAD.test(w) ? [1.1 + h % 5 * .06, .98 + h % 3 * .05, h % 2 ? 'airy' : 'glassy'] : [.66 + h % 7 * .06, .92 + h % 4 * .05, h % 2 ? 'rounded' : 'buttery']; };
function sec(w) { const k = KAD.test(w), p = v => (k ? /yelda|filiz|emel|female|kadın|seda|zeynep/i : /tolga|ahmet|cem|male\b|erkek|can\b/i).test(v.name) ? 2 : v.localService ? 1 : 0; return [...sesler].sort((a, b) => p(b) - p(a))[0]; }
export function sus() { sN++; if (!son) return; const e = son; son = null; try { e === 'claude' ? tts?.stop?.() : S0.cancel(); } catch { /* zaten susmuş */ } }
export function soyle(w, t) {
  sus(); const m = mod(); if (!m || !w || !t || w === 'Manşet') return; const n = sN, [pit, hz, cv] = kar(w), bit = () => { if (n === sN) son = null; }; bT = performance.now() + 2500 + t.length * 130; kT = 0;
  if (m === 'claude') { son = 'claude'; Promise.resolve(tts.speak(t, { voice: cv, rate: Math.max(.7, Math.min(1.5, hz)), language: 'tr' })).then(bit, e => { bit(); if (e?.code === 'not_granted') { tts = null; G.settings.ses = 'yok'; } }); return; }
  const u = new SpeechSynthesisUtterance(t), v = sec(w); if (v) u.voice = v; u.lang = v?.lang || 'tr-TR'; u.pitch = pit; u.rate = hz; u.volume = Math.min(1, G.settings.vol * 1.15); kT = performance.now() + 2200; u.onstart = () => { if (n === sN) { kT = 0; bos = 0; } }; u.onend = u.onerror = bit; u.onboundary = e => { const K = G.konus; if (n === sN && K && K.t === t && e.charIndex) K.s = G.t - e.charIndex / K.h; }; son = u; try { S0.speak(u); } catch { bit(); }
}
// Replik sürüyor mu; ses motoru takılırsa sahne beklemez, üç kez hiç başlamazsa o oturumda yazıyla sürer
export const sesli = () => { const t = performance.now(); if (son && kT && t > kT) { bos++; sus(); } else if (son && t > bT) sus(); return !!son; };
ekAyar.push([() => `<div class="row"><span>Seslendirme<small>${sesler.length ? 'Konuşmalar Türkçe okunur' : 'Bu cihazda Türkçe ses bulunamadı'}</small></span><select id="ssl"><option value="">Cihazın sesi</option><option value="claude">Claude sesi</option><option value="yok">Kapalı</option></select></div>`, () => { const e = document.querySelector('#ssl'); e.value = G.settings.ses || ''; e.onchange = async () => { G.settings.ses = e.value; sus(); const s = e.closest('.row').querySelector('small'); if (e.value === 'claude') { s.textContent = 'Bağlanıyor...'; const v = await claudeSes(); s.textContent = v ? 'Saatlik sınırı vardır, sesler birbirine benzeyebilir' : 'Burada kullanılamıyor, cihazın sesi denenecek'; } if (e.value !== 'yok') soyle('Hagop', 'Hoş geldin evlat. Kontak sende.'); }; }]);
if (G.settings?.ses === 'claude') claudeSes();
