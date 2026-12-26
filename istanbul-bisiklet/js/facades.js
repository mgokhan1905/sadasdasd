// Cepheler: Karaköy'ün açık lisanslı gerçek fotoğraflarından düzleştirilmiş dokular (kaynaklar data/facades.json içinde)
import * as THREE from 'three';
import { D } from './core.js';
const img = async u => { const r = await fetch(u); if (!r.ok) throw Error(u + ' yüklenemedi (' + r.status + ')'); return createImageBitmap(await r.blob()); };
export async function loadFacades(small, tick) {
  while (!D.fac) await new Promise(r => setTimeout(r, 30));
  const n = D.fac.n, S = small ? 512 : 1024, buf = new Uint8Array(S * S * 4 * n), c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true }); let k = 0;
  const one = async i => { const [a, m] = await Promise.all([img(`data/cephe/${i}.webp`), img(`data/cephe/${i}m.webp`)]); x.drawImage(a, 0, 0, S, S); const p = x.getImageData(0, 0, S, S).data; x.drawImage(m, 0, 0, S, S); const q = x.getImageData(0, 0, S, S).data; for (let j = 3; j < p.length; j += 4) p[j] = q[j - 1]; buf.set(p, i * S * S * 4); a.close(); m.close(); tick?.(++k / n); };
  const ids = [...Array(n).keys()]; await Promise.all([...Array(6)].map(async () => { while (ids.length) await one(ids.shift()); }));
  const t = new THREE.DataArrayTexture(buf, S, S, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.anisotropy = small ? 4 : 16; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; return D.facT = t;
}
// tabela yazıları: yalnızca gerçek işletme adları
export function signAtlas(small) {
  const N = D.props.shops, S = small ? 2048 : 4096, CX = 12, CY = 84, per = CX * CY, L = Math.ceil(N.length / per), c = document.createElement('canvas'), buf = new Uint8Array(S * S * L); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true }), w = S / CX, h = S / CY;
  for (let l = 0; l < L; l++) { x.fillStyle = '#000'; x.fillRect(0, 0, S, S); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = l * per; i < Math.min(N.length, (l + 1) * per); i++) { const k = i % per, s = N[i][4]; let fs = h * .74; do { x.font = `700 ${fs}px "Trebuchet MS","Segoe UI",Verdana,sans-serif`; fs *= .94; } while (x.measureText(s).width > w * .93); x.fillText(s, (k % CX + .5) * w, ((k / CX | 0) + .53) * h); } const p = x.getImageData(0, 0, S, S).data; for (let i = 0, o = l * S * S; i < S * S; i++) buf[o + i] = p[i * 4]; }
  const t = new THREE.DataArrayTexture(buf, S, S, L); t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; c.width = 1; return { t, uv: i => { const k = i % per, u = k % CX / CX, v = (k / CX | 0) / CY; return [u, v, u + 1 / CX, v + 1 / CY, i / per | 0]; } };
}
