// Kayıt taşıma: kopyalanabilir kod ve (sayfa izin verirse) kişiye özel bulut kaydı
import { G } from './util.js';
const b64 = u => { let s = ''; for (const c of u) s += String.fromCharCode(c); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const ozet = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36).padStart(7, '0').slice(-5); };
const akit = async (u, T) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(T)).arrayBuffer());
export async function kodla(o) { const u = new TextEncoder().encode(JSON.stringify(o)); let t = 'A', v = u; if (typeof CompressionStream !== 'undefined') { try { v = await akit(u, new CompressionStream('deflate-raw')); t = 'B'; } catch { v = u; } } const g = t + b64(v); return `KL${g}.${ozet(g)}`; }
// Dışarıdan gelen kayıt güvenilir sayılmaz: metinlerdeki işaretler silinir, sayılar denetlenir
const temiz = (v, d = 0) => d > 9 ? null : typeof v === 'string' ? v.replace(/[<>&"'`]/g, '').slice(0, 400) : typeof v === 'number' ? (Number.isFinite(v) ? v : 0) : Array.isArray(v) ? v.slice(0, 400).map(q => temiz(q, d + 1)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => /^[\w-]{1,40}$/.test(k) && k !== '__proto__').slice(0, 400).map(([k, q]) => [k, temiz(q, d + 1)])) : typeof v === 'boolean' ? v : null;
export function denetle(o) { const d = temiz(o); if (!d || !d.s || !(d.s.m >= 1 && d.s.m <= 40) || typeof d.money !== 'number' || typeof d.hour !== 'number' || !Array.isArray(d.s.own)) throw Error('biçim'); d.s.m = Math.floor(d.s.m); return d; }
export async function coz(k) { const m = /KL([AB][\w-]+)\.([a-z0-9]{5})/.exec(String(k).replace(/\s+/g, '')); if (!m || ozet(m[1]) !== m[2]) throw Error('kod'); let u = un64(m[1].slice(1)); if (m[1][0] === 'B') u = await akit(u, new DecompressionStream('deflate-raw')); return denetle(JSON.parse(new TextDecoder().decode(u))); }

// ---------- Bulut: her cihaz kendi belgesine yazar, ötekininkini ezmez ----------
let kol = null, bm = null, son = 0, sonK = '', yaz = false; export const bulut = { acik: false, uzak: null };
const cihaz = () => { try { let c = localStorage.getItem('karaliman-cihaz'); if (!c) localStorage.setItem('karaliman-cihaz', c = 'c' + Math.random().toString(36).slice(2, 10)); return c; } catch { return 'ortak'; } };
export async function bulutKur(bitti) {
  try {
    const [db, us] = await Promise.all([window.claude?.use?.('db'), window.claude?.use?.('user')]); if (!db || !us) return; const id = await us.id(); if (!id) return;
    kol = 'data/users/' + id; bm = db; await tara(); bulut.acik = true; bitti?.();
  } catch { bm = null; /* oturum yok ya da yazma izni yok: kod ile taşıma sürer */ }
}
export async function tara() { if (!bm) return; const q = await bm.collection(kol).get(), ben = cihaz(); let e = null; for (const d of q.docs) { const v = d.data(); if (d.id !== ben && v && typeof v.kod === 'string' && v.t > (e?.t || 0)) e = { t: +v.t, m: +v.m || 1, tel: !!v.tel, kod: v.kod }; } bulut.uzak = e; }
export async function bulutYaz(p, hemen) {
  if (!bm || yaz || !hemen && performance.now() - son < 90000) return; const k = JSON.stringify(p.s) + p.money; if (k === sonK) return; yaz = true; son = performance.now();
  try { await bm.doc(kol + '/' + cihaz()).set({ kod: await kodla(p), t: Date.now(), m: p.s.m, tel: !!G.tel }); sonK = k; bulut.acik = true; } catch { bulut.acik = false; } yaz = false;
}
export const ne = t => { const d = (Date.now() - t) / 60000; return d < 2 ? 'az önce' : d < 60 ? `${Math.round(d)} dakika önce` : d < 1440 ? `${Math.round(d / 60)} saat önce` : `${Math.round(d / 1440)} gün önce`; };
