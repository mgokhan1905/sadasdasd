// Dokunmatik düğmelerin yerini ve boyunu oyuncu belirler
import { G, clamp } from './util.js';
import { ui, $, TB, dokUygula, input } from './ui.js';
export function dokDuzen(bitti) {
  const el = document.createElement('div'); el.id = 'dokd'; let mod = 'y', sec = null; const D = G.settings.dok ||= {};
  el.innerHTML = '<div class="ust"><p>Düğmeyi sürükle, seçip boyunu değiştir.</p><label>Boy<input type="range" min=".7" max="1.7" step=".05" value="1" aria-label="Seçili düğmenin boyu"></label><label>Görünürlük<input type="range" min=".25" max="1" step=".05" aria-label="Düğmelerin görünürlüğü"></label><div><button data-q="mod">Araç düğmeleri</button><button data-q="sil">Sıfırla</button><button data-q="ok" class="kr">Bitti</button></div></div>';
  document.body.append(el); document.body.classList.add('dok'); const T = $('#touch'), gz = T.classList.contains('hid'); T.classList.remove('hid'); const [boy, say] = el.querySelectorAll('input'); say.value = G.settings.dokS ?? .9;
  const goster = () => { for (const b of TB) b.el.style.display = b.m === 'b' || b.m[0] === mod ? '' : 'none'; };
  const sc = b => { sec?.el.classList.remove('sec'); sec = b; b.el.classList.add('sec'); boy.value = D[b.id]?.s || 1; };
  const eski = TB.map(b => [b.el.onpointerdown, b.el.onpointermove, b.el.onpointerup, b.el.onpointercancel]);
  TB.forEach(b => { let t = null; b.el.onpointerdown = e => { e.preventDefault(); b.el.setPointerCapture(e.pointerId); sc(b); const r = b.el.getBoundingClientRect(); t = [e.clientX - r.left, e.clientY - r.top, r.width]; }; b.el.onpointermove = e => { if (!t) return; const w = t[2]; D[b.id] = { ...D[b.id], r: Math.round(clamp(innerWidth - (e.clientX - t[0]) - w, 0, innerWidth - w)), b: Math.round(clamp(innerHeight - (e.clientY - t[1]) - w, 0, innerHeight - w)), s: D[b.id]?.s || 1 }; dokUygula(); }; b.el.onpointerup = b.el.onpointercancel = () => t = null; });
  boy.oninput = () => { if (!sec) return; const q = D[sec.id] || { r: sec.r, b: sec.b }; D[sec.id] = { ...q, s: +boy.value }; dokUygula(); }; say.oninput = () => { G.settings.dokS = +say.value; dokUygula(); };
  el.onclick = e => { const q = e.target.dataset.q; if (q === 'mod') { mod = mod === 'y' ? 'c' : 'y'; e.target.textContent = mod === 'y' ? 'Araç düğmeleri' : 'Yaya düğmeleri'; goster(); } if (q === 'sil') { for (const k in D) delete D[k]; dokUygula(); boy.value = 1; } if (q === 'ok') { sec?.el.classList.remove('sec'); TB.forEach((b, i) => [b.el.onpointerdown, b.el.onpointermove, b.el.onpointerup, b.el.onpointercancel] = eski[i]); if (gz) T.classList.add('hid'); ui.sifirDok(); document.body.classList.remove('dok'); el.remove(); bitti?.(); } };
  dokUygula(); goster();
}
