// Girilebilir dükkânlar: kıraathane, berber, lokanta, terzi, sahaf. İç mekân, esnafla sohbet, hizmetler
import { THREE, G, Solid, lin, dist2, dampAng, R } from './util.js';
import { scene } from './render.js';
import { sign, places, districtAt, DIST } from './city.js';
import { hollow, roomBitti, roomLamba, sandalye, rooms } from './mekan.js';
import { NPC, clearWanted } from './world.js';
import { LOOKS } from './humans.js';
import { sfx } from './audio.js';
import { ui } from './ui.js';
import { S, active, RACKETS } from './missions.js';
import { KADRO, KIYAFET, dur, otur, giy, kac } from './hayat.js';
import { korku, sevgi } from './hafiza.js';
import { YAN as YAN1 } from './yan.js';
import { YAN2 } from './yan2.js';

const O = [0, 0, 0, 0], BR = [0, 0, 0, .55], GL = v => [11, 0, v, 0], wood = lin(0x5b3d26), dwood = lin(0x3a2416), brass = lin(0xd8a94a), cream = lin(0xe0d3b4), iron = lin(0x2b2d31), dark = lin(0x17161a), white = lin(0xd8d4c8);
const P = () => G.player;
// blok: kapıların baktığı güney sırasının batı köşesi
export const DUK = {
  kahve: { ad: 'Kıraathane', blok: '4,2', sahip: 'Emin', look: 'emin', tab: 5, ac: [6.5, 24], col: 0x8a7a58, duvar: 0x9aa27e, zemin: 0x8a7a62, tente: 0x2f5d57 },
  berber: { ad: 'Berber', blok: '5,2', sahip: 'Saim', look: 'saim', tab: 6, ac: [8, 21], col: 0x9c8f80, duvar: 0xb9c4c0, zemin: 0xa8a49a, tente: 0x8f2f2a },
  lokanta: { ad: 'Lokanta', blok: '6,3', sahip: 'Nazmiye', look: 'nazmiye', tab: 3, ac: [7, 24], col: 0xa8764e, duvar: 0xc9b48a, zemin: 0x9a8468, tente: 0xb8822e },
  terzi: { ad: 'Terzi', blok: '3,2', sahip: 'Agop', look: 'agop', tab: 9, ac: [8.5, 21], col: 0x7a6a72, duvar: 0x8a7468, zemin: 0x6a4a30, tente: 0x3c4a6b },
  sahaf: { ad: 'Sahaf', blok: '6,5', sahip: 'Leyla', look: 'leyla', tab: 19, ac: [9, 22], col: 0x6f6658, duvar: 0x6a5a44, zemin: 0x5a3e28, tente: 0x4a5a34 },
};
export const dukBlok = Object.fromEntries(Object.entries(DUK).map(([k, d]) => [d.blok, k]));
export const DW = 12.6;

export function dukkanYap(k, b, sg, X0, Z1) {
  const D = DUK[k], x1 = X0 + DW, z0 = Z1 - 10.6, dc = X0 + 9.6, col = lin(D.col), r = hollow(k, b, { x0: X0, x1, z0, z1: Z1, h: 3.8, H: 7.4, dc, dw: 1.7, dh: 2.6, vit: [X0 + 1.1, X0 + 7.6], col, ext: [0, 0, 0, 0], wall: lin(D.duvar), wallE: O, floor: lin(D.zemin), floorE: k === 'terzi' || k === 'sahaf' || k === 'kahve' ? [9, 0, 0, .4] : [0, 0, 0, .5], ceil: lin(0x9a917e) }), c = r.b, X = v => X0 + v, Z = v => z0 + v;
  // dış cephe: üst kat pencereleri, tente, tabela, vitrin doğramaları
  for (const q of [2.4, 6.3, 10.2]) b.box(X(q), 4.7, Z1 + .05, 1.5, 1.9, .12, lin(0xffffff), [7, q, .7, 0], { cw: 1.5, ch: 1.9 }); b.box(X(DW / 2), 7.4, Z1 - .1, DW + .3, .3, .7, lin(0xcfc4a8)); b.box(X(DW / 2), 4.15, Z1 + .06, DW + .1, .16, .3, lin(0xcfc4a8));
  const tn = lin(D.tente); for (let i = 0; i < 8; i++) { const a = X(.7 + i * .92), e = a + .92, cc = i % 2 ? lin(0xd9cdb0) : tn; b.quad([a, 2.8, Z1 + 1.5], [e, 2.8, Z1 + 1.5], [e, 3.45, Z1], [a, 3.45, Z1], cc, O); b.quad([e, 2.77, Z1 + 1.5], [a, 2.77, Z1 + 1.5], [a, 3.42, Z1], [e, 3.42, Z1], cc, O); b.box((a + e) / 2, 2.6, Z1 + 1.5, .92, .2, .03, cc); }
  sign(sg, D.tab, X(9.6), 3.45, Z1 + .16, 4.2, 1, 's', 0, 0, 1); for (const q of [1.1, 3.27, 5.43, 7.6]) b.box(X(q), .75, Z1 - .2, .09, 2, .12, dwood); b.box(X(4.35), .72, Z1 - .2, 6.7, .08, .5, dwood); b.box(X(4.35), 2.1, Z1 - .2, 6.5, .06, .08, dwood);
  // kapalıyken görünen kapı
  { const g = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.6, .08), new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: .5 })); g.position.set(dc, 1.3 + .15, Z1 - .2); g.visible = false; scene.add(g); r.kapiM = g; r.kapiS = null; }
  const L = (x, y, z, cc, q = 1) => roomLamba(r, X(x), y, Z(z), cc, q * .4), S1 = (x, z, hx, hz, top, o) => Solid.add(X(x) - hx, Z(z) - hz, X(x) + hx, Z(z) + hz, top, o); r.seats = [];
  const masa = (x, z, ort, n = 4, bez) => { c.cyl(X(x), .17, Z(z), .05, .05, .72, 8, iron); c.cyl(X(x), .17, Z(z), .26, .22, .04, 10, iron); c.box(X(x), .88, Z(z), .82, .05, .82, bez ? cream : wood, bez ? O : [0, 0, 0, .4]); if (bez) c.box(X(x), .72, Z(z), .86, .17, .86, lin(bez)); S1(x, z, .42, .42, .93, { thin: true }); for (let i = 0; i < n; i++) { const a = i * Math.PI / 2 + ort, sx = Math.sin(a) * .72, sz = Math.cos(a) * .72; sandalye(c, X(x) + sx, Z(z) + sz, a + Math.PI); r.seats.push({ x: X(x) + sx, z: Z(z) + sz, a: a + Math.PI }); } };
  const avize = (x, z, cc = [1, .74, .42]) => { c.cyl(X(x), 3.05, Z(z), .012, .012, .75, 4, iron); c.cyl(X(x), 2.86, Z(z), .26, .06, .2, 12, lin(0x3f5a48), BR); c.cyl(X(x), 2.83, Z(z), .1, .1, .05, 8, lin(0xffdca0), GL(6)); L(x, 2.7, z, cc, .95); };
  const tablo = (x, y, z, w, h, cc, yan) => { yan ? c.box(X(x), y, Z(z), .05, h, w, dwood) : c.box(X(x), y, Z(z), w, h, .05, dwood); yan ? c.box(X(x) + yan * .03, y + .05, Z(z), .03, h - .1, w - .1, lin(cc)) : c.box(X(x), y + .05, Z(z) + .03, w - .1, h - .1, .03, lin(cc)); };
  if (k === 'kahve') {
    masa(3, 7.6, 0); masa(6.4, 7.2, .78); masa(2.7, 4.3, .4); masa(6.1, 3.9, 0); avize(3, 6); avize(6.6, 6); avize(10, 3.4);
    c.box(X(10.6), .17, Z(2.4), 3, 1, .7, dwood); c.box(X(10.6), 1.17, Z(2.4), 3.1, .06, .8, lin(0xb8b0a0), BR); S1(10.6, 2.4, 1.5, .4, 1.25); c.cyl(X(10.1), 1.23, Z(2.4), .2, .16, .5, 14, brass, [0, 0, 0, .8]); c.cyl(X(10.1), 1.73, Z(2.4), .1, .13, .22, 12, brass, [0, 0, 0, .8]); for (let i = 0; i < 9; i++) c.cyl(X(10.7 + (i % 3) * .16), 1.23, Z(2.25 + Math.floor(i / 3) * .15), .035, .045, .1, 8, lin(i % 2 ? 0x9a3a18 : 0xd8d4c8), [0, 0, 0, .7]);
    c.box(X(10.6), 1.7, Z(.55), 3, .05, .3, wood); for (let i = 0; i < 14; i++) c.cyl(X(9.3 + i * .2), 1.75, Z(.55), .055, .05, .2, 8, lin([0xb8b0a0, 0x8a3a24, 0x4a6a4a][i % 3])); c.box(X(11.8), 1.75, Z(.6), .6, .38, .28, lin(0x6a4326), BR);
    c.cyl(X(4.6), .17, Z(5.9), .3, .26, .95, 14, dark, BR); c.cyl(X(4.6), 1.12, Z(5.9), .09, .09, 2.7, 10, dark); c.box(X(4.6), .5, Z(6.17), .2, .16, .04, lin(0xff7a30), GL(3)); S1(4.6, 5.9, .32, .32, 1.2); // soba
    c.box(X(6.1), .93, Z(3.9), .62, .05, .4, lin(0x4a2a16)); c.box(X(6.1), .98, Z(3.9), .56, .01, .34, lin(0xc9a878)); for (let i = 0; i < 14; i++) c.cyl(X(5.87 + (i % 7) * .075), .985, Z(3.78 + (i > 6 ? .23 : 0)), .024, .024, .02, 8, lin(i % 3 ? 0x2a1a12 : 0xe8dcc0)); // tavla
    tablo(2.4, 1.7, .47, 1, .7, 0x4a6a7a); tablo(4.6, 1.8, .47, .7, .9, 0x7a4a34); tablo(.47, 1.7, 5, 1.2, .8, 0x5a6a48, 1); r.tezgah = { x: X(10.6), z: Z(1.35), a: 0 }; r.on = { x: X(10.4), z: Z(3.7) };
  } else if (k === 'berber') {
    c.box(X(.5), 1.35, Z(5), .06, 1.5, 7, lin(0x9ab0b4), [0, 0, 0, .98]); c.box(X(.62), .9, Z(5), .45, .07, 7.4, white, BR); for (let i = 0; i < 22; i++) c.cyl(X(.6), .97, Z(1.6 + i * .32), .035, .03, .12 + (i % 3) * .05, 7, lin([0x3f6a8a, 0xc9a040, 0x8a3a34, 0xd8d4c8][i % 4]), [0, 0, 0, .8]);
    for (const z of [2.6, 5, 7.4]) { c.cyl(X(1.9), .17, Z(z), .3, .3, .06, 14, iron, BR); c.cyl(X(1.9), .2, Z(z), .08, .08, .35, 8, lin(0xb8b8b8), [0, 0, 0, .9]); c.box(X(1.9), .55, Z(z), .6, .14, .56, lin(0x7a1f1c), [0, 0, 0, .4]); c.box(X(2.18), .69, Z(z), .12, .75, .54, lin(0x7a1f1c), [0, 0, 0, .4]); c.box(X(2.2), 1.46, Z(z), .1, .2, .26, lin(0x7a1f1c)); for (const q of [-.32, .32]) c.box(X(1.86), .86, Z(z + q), .5, .06, .08, white, BR); S1(1.95, z, .32, .3, 1); c.box(X(.6), 2.95, Z(z), .1, .1, .9, lin(0xfff0d8), GL(4)); r.seats.push({ x: X(1.86), z: Z(z), a: -Math.PI / 2, y: .06 }); }
    L(3.4, 3, 3.5, [1, .92, .8], .9); L(3.4, 3, 7, [1, .92, .8], .9); L(9, 3, 5, [1, .85, .65], .8); c.box(X(8.6), 3.6, Z(5), 1.4, .08, .25, lin(0xfff0d8), GL(3.5));
    c.box(X(12), .17, Z(4), .5, .4, 4, dwood); c.box(X(12), .57, Z(4), .55, .1, 4, lin(0x2f5a50)); c.box(X(12.14), .8, Z(4), .1, .5, 4, lin(0x2f5a50)); S1(12, 4, .3, 2, .7); for (const z of [2.7, 4.6]) r.seats.push({ x: X(11.95), z: Z(z), a: -Math.PI / 2, y: .1 });
    c.box(X(6), .17, Z(1), 2.6, .95, .6, dwood); c.box(X(6), 1.12, Z(1), 2.7, .05, .7, white, BR); S1(6, 1, 1.3, .35, 1.2); for (let i = 0; i < 5; i++) c.box(X(5.1 + i * .42), 1.17, Z(1), .34, .12, .26, lin(i % 2 ? 0xd8d4c8 : 0x8fb0b8)); tablo(6, 1.75, .47, .9, 1.1, 0xa8804a); tablo(9.4, 1.6, .47, 1.3, .9, 0x4a5a6a); b.cyl(X(11.6), 1.5, Z1 + .2, .11, .11, 1.1, 12, white, [0, 0, 0, .7]); for (let i = 0; i < 5; i++) b.cyl(X(11.6), 1.56 + i * .22, Z1 + .2, .116, .116, .09, 12, lin(i % 2 ? 0x2a4a9a : 0xb0261c), [0, 0, 0, .7]); r.tezgah = { x: X(3.3), z: Z(5), a: 1.2 }; r.on = { x: X(5), z: Z(5) };
  } else if (k === 'lokanta') {
    masa(2.4, 8, 0, 4, 0xa8322a); masa(5.6, 8, 0, 4, 0xa8322a); masa(2.4, 5.2, 0, 4, 0xa8322a); masa(5.6, 5.2, 0, 4, 0xa8322a); masa(8.9, 5.4, 0, 4, 0xa8322a); avize(3.9, 6.6); avize(8.4, 5.6); avize(5, 1.8, [1, .8, .55]);
    c.box(X(4.6), .17, Z(2.4), 7.2, .85, .9, lin(0x9ab0a8), [0, 0, 0, .5]); c.box(X(4.6), 1.02, Z(2.4), 7.3, .06, 1, lin(0xb8b8b8), [0, 0, 0, .85]); S1(4.6, 2.4, 3.65, .5, 1.2); for (let i = 0; i < 6; i++) { const q = 1.7 + i * 1.12; c.cyl(X(q), 1.08, Z(2.4), .34, .32, .26, 16, lin(0xb06a34), [0, 0, 0, .75]); c.cyl(X(q), 1.31, Z(2.4), .3, .3, .02, 14, lin([0x8a2a14, 0xb8882a, 0x4a6a24, 0xc9b890, 0x7a4a1c, 0x9a3a1c][i])); r.buhar ||= []; r.buhar.push([X(q), 1.4, Z(2.4)]); }
    c.box(X(4.6), .17, Z(.75), 7, .9, .6, dark); for (let i = 0; i < 4; i++) c.box(X(2 + i * 1.7), .45, Z(1.07), .8, .3, .03, lin(0xff8030), GL(1.6)); c.box(X(4.6), 1.9, Z(.6), 6.4, .05, .35, wood); for (let i = 0; i < 24; i++) c.cyl(X(1.6 + i * .26), 1.95, Z(.6), .11, .11, .03 + (i % 4) * .02, 10, white, BR); tablo(11, 1.6, .47, 1.5, 1, 0x3a6a7a); tablo(.47, 1.7, 6.6, 1.4, .9, 0x8a6a3a, 1);
    c.box(X(11.4), .17, Z(2.6), .9, .95, 1.1, dwood); c.box(X(11.4), 1.12, Z(2.6), .5, .35, .45, brass, BR); S1(11.4, 2.6, .45, .55, 1.3); r.tezgah = { x: X(7.2), z: Z(1.55), a: 0 }; r.on = { x: X(7.2), z: Z(3.8) };
  } else if (k === 'terzi') {
    avize(3.4, 6); avize(8.6, 6); avize(6, 2, [1, .85, .6]); for (let s = 0; s < 4; s++) { c.box(X(5), .6 + s * .72, Z(.8), 9, .05, .7, wood); for (let i = 0; i < 19; i++) c.cylAx(X(.9 + i * .46), .78 + s * .72, Z(.85), .14 - (i % 3) * .015, .62, 10, lin([0x2a3448, 0x5a2a24, 0x6a6458, 0x2f4a38, 0x8a6a3a, 0x3a2a3a, 0xa8a090][(i * 3 + s * 5) % 7]), O, 'z'); } S1(5, .8, 4.5, .4, 3);
    c.box(X(4.6), .17, Z(4.2), 3.6, .85, 1.3, dwood); c.box(X(4.6), 1.02, Z(4.2), 3.8, .07, 1.5, wood, BR); S1(4.6, 4.2, 1.9, .75, 1.1); c.box(X(4), 1.09, Z(4.3), 1.7, .015, .9, lin(0x3a4a6a), O, { rot: .15 }); c.box(X(5.7), 1.09, Z(4), .5, .07, .3, lin(0xc9b890)); c.box(X(5.9), 1.09, Z(4.55), .34, .02, .06, lin(0xc8c8c8), BR, { rot: .6 });
    c.box(X(1.4), .17, Z(6), .7, .75, 1.1, dwood); c.box(X(1.4), .92, Z(6), .8, .05, 1.2, wood); c.box(X(1.4), .97, Z(6), .2, .1, .5, dark, BR); c.box(X(1.4), 1.07, Z(6.18), .16, .26, .14, dark, BR); c.box(X(1.4), 1.25, Z(5.98), .14, .1, .5, dark, BR); c.cylAx(X(1.5), 1.2, Z(5.72), .1, .03, 12, brass, BR, 'z'); S1(1.4, 6, .4, .6, 1.2); sandalye(c, X(2.4), Z(6), -Math.PI / 2);
    for (const [x, z, cc] of [[2, 8.9, 0x1c2744], [4.2, 9.1, 0x6a2230], [6.3, 8.9, 0x5a5f58], [11.6, 5.6, 0x8a7a5a]]) { c.cyl(X(x), .17, Z(z), .2, .16, .05, 12, wood); c.cyl(X(x), .2, Z(z), .025, .025, .8, 6, wood); const q = lin(cc); c.cyl(X(x), .85, Z(z), .19, .16, .26, 14, q); c.cyl(X(x), 1.11, Z(z), .16, .22, .3, 14, q); c.cyl(X(x), 1.41, Z(z), .22, .08, .12, 14, q); c.cyl(X(x), 1.53, Z(z), .05, .05, .1, 8, cream); c.box(X(x), 1.12, Z(z) + .2, .05, .36, .02, lin(0xd8d0bc)); S1(x, z, .2, .2, 1.6, { thin: true }); }
    c.box(X(12.1), .3, Z(3), .06, 2, 1.1, lin(0x9ab0b4), [0, 0, 0, .98]); c.box(X(12.14), .22, Z(3), .05, 2.16, 1.26, brass, BR); r.tezgah = { x: X(5.2), z: Z(2.5), a: 0 }; r.on = { x: X(6.9), z: Z(5.6) };
  } else {
    avize(3.2, 6.8, [1, .7, .38]); avize(9, 5, [1, .7, .38]); avize(5.6, 2.2, [1, .7, .38]); const raf = (x, z, w, yan) => { c.box(X(x), .17, Z(z), yan ? .38 : w, 2.7, yan ? w : .38, dwood); for (let s = 0; s < 6; s++) for (let i = 0, n = Math.floor(w / .085); i < n; i++) { const t = (i * 7 + s * 13 + Math.floor(x * 3)) % 11; if (t === 4) continue; const h = .27 + (t % 4) * .025, q = -w / 2 + .06 + i * .085, cc = lin([0x6a2420, 0x2a3a5a, 0x3a5a3a, 0x8a6a34, 0xb8a888, 0x3a2a24, 0x5a3a5a][t % 7]); for (const e of [-1, 1]) yan ? c.box(X(x) + e * .2, .28 + s * .43, Z(z) + q, .06, h, .065, cc) : c.box(X(x) + q, .28 + s * .43, Z(z) + e * .2, .065, h, .06, cc); } S1(x, z, yan ? .22 : w / 2, yan ? w / 2 : .22, 2.9); };
    raf(5.5, .62, 9.4); raf(.72, 5.2, 6, 1); raf(4.2, 5.4, 3.4, 1); raf(12, 3.6, 5, 1); c.box(X(8), .17, Z(3), 2, .85, .9, wood); c.box(X(8), 1.02, Z(3), 2.1, .05, 1, dwood, BR); S1(8, 3, 1.05, .5, 1.1); c.cyl(X(8.6), 1.07, Z(3), .09, .07, .03, 10, brass, BR); c.cyl(X(8.6), 1.1, Z(3), .012, .012, .3, 6, brass); c.cyl(X(8.6), 1.36, Z(3), .15, .08, .13, 12, lin(0x3f7a4a), GL(1.2)); for (let i = 0; i < 5; i++) c.box(X(7.4), 1.07 + i * .05, Z(3.05), .3, .045, .22, lin([0x6a2420, 0x2a3a5a, 0xb8a888, 0x3a5a3a, 0x8a6a34][i]), O, { rot: i * .2 });
    c.box(X(2.5), .17, Z(9), 2.6, .6, .7, wood); S1(2.5, 9, 1.3, .35, .8); for (let i = 0; i < 16; i++) c.box(X(1.4 + (i % 8) * .3), .77 + (i > 7 ? .06 : 0), Z(9), .22, .055, .3, lin([0xb8a888, 0x6a2420, 0x2a3a5a, 0x8a6a34][i % 4]), O, { rot: (i * 5 % 7 - 3) * .06 }); c.box(X(10.6), .17, Z(8.6), .6, .7, .6, dwood); c.box(X(10.6), .87, Z(8.6), .46, .16, .46, wood); c.cyl(X(10.6), 1.03, Z(8.6), .18, .18, .015, 16, dark, BR); c.beam([X(10.75), 1.05, Z(8.45)], [X(10.72), 1.4, Z(8.42)], .03, brass, BR); for (let i = 0; i < 5; i++) c.cylAx(X(10.7 - i * .012), 1.42 + i * .022, Z(8.44 + i * .045), .035 + i * i * .0095, .05, 14, brass, BR, 'z'); S1(10.6, 8.6, .32, .32, 1.1); r.tezgah = { x: X(8), z: Z(1.75), a: 0 }; r.on = { x: X(8), z: Z(4.4) };
  }
  places['d_' + k] = { x: dc, z: Z1 + 1.6 }; roomBitti(r); return r;
}

// ---------- Esnafın kendisi ----------
Object.assign(LOOKS, {
  emin: { top: 0x4a5a48, bottom: 0x3a3632, shirt: 0xd8d0bc, open: false, jacket: false, belt: 1, hair: LOOKS.hagop.hair, stache: 1, skin: LOOKS.kemal.skin, hat: 'kasket', hatC: 0x3a3a34, bulk: 1.12, yuz: 811 },
  saim: { top: 0xd8dcd8, bottom: 0x2a2c34, open: false, hair: LOOKS.deniz.hair, stache: 1, skin: LOOKS.deniz.skin, yuz: 317 },
  nazmiye: { fem: 1, top: 0x7a3a2a, bottom: 0x3a2a24, open: false, dress: 1, hair: LOOKS.cevat.hair, skin: LOOKS.kemal.skin, shoes: 0x2a1c14, yuz: 52 },
  agop: { top: 0x3a3a46, bottom: 0x3a3a46, shirt: 0xe8e2d2, tie: 0x6a2a34, jacket: false, glasses: 1, hair: LOOKS.saffet.hair, skin: LOOKS.nermin.skin, yuz: 905 },
  leyla: { fem: 1, top: 0x4a5a3a, bottom: 0x4a3a2e, shirt: 0xd9c9a0, hair: LOOKS.nermin.hair, skin: LOOKS.deniz.skin, glasses: 0, coat: 1, flare: 1.2, yuz: 640 },
  rifat: { top: 0x5a5448, bottom: 0x4a463e, shirt: 0xe0d8c4, hair: LOOKS.saffet.hair, beard: 1, glasses: 1, hat: 'fedora', hatC: 0x3a342c, skin: LOOKS.nermin.skin, coat: 1, yuz: 77 },
  cemil: { top: 0x1c2744, bottom: 0x1c2744, shirt: 0xe6e0d2, tie: 0x9a8a5a, hair: LOOKS.cevat.hair, skin: LOOKS.nermin.skin, stache: 1, yuz: 431 },
  deniz6: { yuz: 0, sacM: 'h4', top: 0x6a6a66, bottom: 0x44464c, shirt: 0x2c3a52, hair: LOOKS.deniz.hair, skin: LOOKS.deniz.skin, seventies: 1, flare: 1.15, shoes: 0x17110d },
  deniz7: { yuz: 0, sacM: 'h4', top: 0x6a1f2c, bottom: 0x1e1c22, shirt: 0xe6d8b8, hair: LOOKS.deniz.hair, skin: LOOKS.deniz.skin, seventies: 1, flare: 1.25, shoes: 0x101012 },
  deniz9: { yuz: 0, sacM: 'h4', top: 0xe6dfcd, bottom: 0xe0d8c4, shirt: 0x1c1a20, hair: LOOKS.deniz.hair, skin: LOOKS.deniz.skin, seventies: 1, flare: 1.2, shoes: 0xd8d0bc },
  hilmi: { top: 0x6a5a2a, bottom: 0x3a2e28, shirt: 0xc9b070, hair: LOOKS.cevat.hair, skin: LOOKS.kemal.skin, stache: 1, hat: 'fedora', hatC: 0x4a3a20, seventies: 1, yuz: 266 },
  fikret: { top: 0x55585e, bottom: 0x3c3e44, shirt: 0xe4e0d4, tie: 0x2a2a30, glasses: 1, hair: LOOKS.saffet.hair, skin: LOOKS.nermin.skin, yuz: 508 },
  deniz8: { yuz: 0, sacM: 'h4', top: 0x9a8660, bottom: 0x2a2c34, shirt: 0xe0dacb, tie: 0x24303f, coat: 1, hair: LOOKS.deniz.hair, skin: LOOKS.deniz.skin, flare: 1.05, shoes: 0x2a1c12 },
});
const TERZI = [['Gri takım', 'deniz6', 700], ['Bordo kadife ceket', 'deniz7', 1200], ['Trençkot', 'deniz8', 1800], ['Beyaz takım', 'deniz9', 0]];
const SACLAR = [['Temiz tıraş', {}], ['Bıyık', { stache: 1 }], ['Sakal', { beard: 1 }]];
export const sacEk = () => SACLAR[S.sac || 0][1];
// Sıradaki hikâye: ilki bitmeden ikincisi açılmaz; hepsi bitince sonuncusu döner
const hikaye = k => { const L = Object.entries({ ...YAN1, ...YAN2 }).filter(([, y]) => y.duk === k); return L.find(([id]) => !bitti(id)) || L[L.length - 1]; };
export const yanS = () => S.yan ||= {}; const bitti = id => yanS()[id] === 2;
export const acikMi = k => { const [a, e] = DUK[k].ac; return G.hour >= a && G.hour < e && (!active() || active().yan) && !G.gece && !G.ortak; };
export const sahipBul = k => G.people.find(n => n.esnaf === k && !n.dead);

const HAVADIS = {
  kahve: ['Limanda gece vardiyasını kestiler. Üç kişiye iş, otuz kişiye çay kaldı.', 'Emekli maaşı çıktı mı burası bayram yeri olur. Bugün değil.', 'Kömürü Dumanlı’dan alırdık. Şimdi alan da yanıyor, satan da.', 'Tavlada bana yetişen kalmadı. Bir Selim vardı, o da saymayı bırakmıyordu.'],
  berber: ['Koltuğa oturan konuşur. Ben yalnızca makası tutarım.', 'Komiser perşembeleri gelir. Aynadan kapıyı kollar.', 'Uzun saç moda oldu, işler yarıya indi. Favori olmasa kapatırdım.', 'Bir adamın korkusunu ensesinden anlarsın. Bu hafta herkesin ensesi terli.'],
  lokanta: ['Kuru fasulye bitti deme bana, bu mahallede ayaklanma çıkar.', 'Matbaacılar gece üçte çorba içer. Haberin tazesi mercimekle gelir.', 'Eskiden Konsey’in adamı hesap ödemezdi. Şimdi tabağını da yıkasın istiyorum.', 'Yağmurlu gecede kapıyı açık tutarım. Islanan insan sıcak yemeği unutmaz.'],
  terzi: ['Ölçü alırken insan yalan söyleyemez. Göbek ortada.', 'Tepeye diktiğim takımların iç cebi hep bir numara büyük olur.', 'Paça genişledi, vicdan daraldı. Moda işte.', 'Kumaş İzmir’den, astar Bursa’dan, dert bizim buradan.'],
  sahaf: ['Bir kitabın arasından en son mektup değil, tapu çıktı.', 'Selim Bey perşembeleri gelirdi. Hep şiir alır, hep hesap kitabı sorardı.', 'Yasak kitap yoktur. Arka rafta duran kitap vardır.', 'Yağmur sahafın düşmanıdır ama müşterisini de o getirir.'],
};
// Sohbetin ilk cümlesi şehrin gerçek hâlinden gelir
function havadis(k) {
  const d = districtAt(P().x, P().z), L = []; if (G.wanted.level) L.push('Dışarıda siren var. Arka tarafa geç, nefes al.'); if (S.son3) L.push('Trenden sonra kimse yüksek sesle konuşmuyor ama herkes gülümsüyor.'); else if (S.son) L.push('Tepedeki köşkün ışıkları söndü. Adını anmıyorlar, elini öpmek istiyorlar.');
  if (korku(d) > 55) L.push('Seni görünce tabureler sessizleşti. İyi bir şey değil bu, Deniz.'); else if (sevgi(d) > 45) L.push('Bu sokakta çayın parası sende kalmasın diyorlar.'); if (kac('kemal')) L.push('Kemal’in çocukları köşede duruyor. Terbiyeliler, şimdilik.'); { const r = RACKETS.filter(q => !S.taken[q.id]); if (r.length && S.m > 1) { const q = R.pick(r); L.push(`Konsey hâlâ ${DIST[q.d].ad} tarafında para topluyor. Adres belli: ${q.ad}.`); } }
  if (G.rain > .4) L.push('Bu yağmur üç gün sürer. Dizim söyledi.'); if (G.hour > 21) L.push('Bu saatte ya uykusuz gelir ya dertli. Sen hangisisin?'); else if (G.hour < 10) L.push('Siftah senden, bereket Allah’tan.');
  const s = S.sohbet ||= {}, n = s[k] = (s[k] || 0) + 1, H = HAVADIS[k]; return [[DUK[k].sahip, L.length && n % 2 ? R.pick(L) : H[n % H.length]], ...(n % 2 && L.length ? [] : [['Deniz', R.pick(['Aklımda tutarım.', 'Eyvallah.', 'Dilin dert görmesin.', 'Bunu ben duymamış olayım.'])]])];
}
const ode = t => { if (G.money < t) { ui.toast('Para yetmedi', ''); return false; } G.money -= t; if (t) sfx.ui('para'); return true; };
async function barbut() {
  const zar = n => '<i style="font:400 58px/1 serif;margin:0 6px">' + '⚀⚁⚂⚃⚄⚅'[n - 1] + '</i>'; for (; ;) {
    const B = [50, 200, 500, ...(bitti('zar') ? [2000] : [])].filter(q => G.money >= q), i = await ui.modal(`<h2>Barbut</h2><p>İki zar atılır, büyük toplam kazanır. Eşitlikte para ortada kalır. Kasanda ₺${Math.round(G.money).toLocaleString('tr-TR')} var.</p>`, ['Masadan kalk', ...B.map(q => ({ t: `₺${q} koy`, alt: 1 }))]); if (!i) return G.save(); const b = B[i - 1], a = [R.int(1, 6), R.int(1, 6)], e = [R.int(1, 6), R.int(1, 6)], f = a[0] + a[1] - e[0] - e[1]; G.money += f > 0 ? b : f < 0 ? -b : 0; sfx.ui(f > 0 ? 'para' : 'bos'); if (await ui.modal(`<h2>${f > 0 ? `Kazandın: ₺${b}` : f < 0 ? `Kaybettin: ₺${b}` : 'Berabere'}</h2><p>Sen</p>${zar(a[0])}${zar(a[1])}<p>Emin</p>${zar(e[0])}${zar(e[1])}`, ['Bir el daha', { t: 'Yeter', alt: 1 }])) return G.save();
  }
}
// Her dükkânın kendi işi: [yazı, yap()]
const ISLER = {
  kahve: () => [[bitti('tavla') ? 'Çay iç (ikram)' : 'Çay iç (₺5)', () => { if (!ode(bitti('tavla') ? 0 : 5)) return; const p = P(); p.hp = Math.min(p.maxHp, p.hp + 30); G.hour = (G.hour + .25) % 24; ui.toast('Tavşan kanı', 'Biraz can doldu'); }], ['Barbut at', barbut]],
  berber: () => SACLAR.map(([ad], i) => [i, ad]).filter(([i]) => i !== (S.sac || 0)).map(([i, ad]) => [`${ad} (${bitti('tiras') ? 'ikram' : '₺60'})`, () => { if (G.wanted.level && !bitti('tanik')) return ui.say([['Saim', 'Kapıda polis varken makas tutmam. Önce şunları atlat.']]); if (!ode(bitti('tiras') ? 0 : 60)) return; S.sac = i; giy(S.kiyafet || 0); G.karart?.(); clearWanted(); G.tiras = G.t + 300; ui.toast('Sıhhatler olsun', 'Polis seni beş dakika boyunca zor tanır'); G.save(); }]),
  lokanta: () => [[bitti('tencere') ? 'Günün yemeği (ikram)' : 'Günün yemeği (₺40)', () => { if (!ode(bitti('tencere') ? 0 : 40)) return; const p = P(); p.hp = p.maxHp; const u = bitti('kepenk') ? 8 : 4; G.tok = G.t + u * 60; ui.toast('Afiyet olsun', `Canın doldu, ${u === 8 ? 'sekiz' : 'dört'} dakika daha dayanıklısın`); }]],
  terzi: () => TERZI.map(([ad, l, f]) => { const i = KIYAFET.findIndex(q => q[1] === l), v = (S.dolap || []).includes(l), u = bitti('takim') ? Math.round(f / 2) : f; return S.kiyafet === i || !f && !bitti('ipek') ? null : [v ? `Giy: ${ad}` : f ? `${ad} (₺${u.toLocaleString('tr-TR')})` : `${ad} (hediye)`, () => { if (!v) { if (!ode(u)) return; (S.dolap ||= []).push(l); } giy(i); G.karart?.(); ui.toast(ad, v ? 'Üstünü değiştirdin' : 'Garajdaki dolaba da eklendi'); G.save(); }]; }).filter(Boolean),
  sahaf: () => { const L = [...Array(12).keys()].filter(i => !S.pages.includes(i) && !(S.ipucu || []).includes(i)), u = bitti('siir') ? 0 : 100; return L.length ? [[`Selim’in izini sor (${u ? '₺' + u : 'ikram'})`, () => { if (!ode(u)) return; (S.ipucu ||= []).push(R.pick(L)); ui.say([['Leyla', 'Son geldiğinde bu haritaya bir yer işaretlemişti. Al, sende kalsın.']]); ui.toast('Bir kayıp sayfanın yeri', 'Haritana işlendi'); G.save(); }]] : []; },
};
async function konus(k) {
  const D = DUK[k], Y = hikaye(k), n = sahipBul(k), ys = Y && yanS()[Y[0]], I = [['Ne var ne yok?', () => { n && (n.talk = 1); ui.say(havadis(k)); setTimeout(() => n && (n.talk = 0), 4200); }]]; if (Y && S.m > 1 && ys !== 2 && !active()) I.push([`Dinle: ${Y[1].ad}`, () => Y[1].basla()]); I.push(...ISLER[k]());
  const i = await ui.modal(`<h2>${D.sahip}</h2><p>${ys === 2 ? Y[1].sonra : D.ad + '. ' + { kahve: 'Soba yanıyor, zar sesleri çay kaşığına karışıyor.', berber: 'Limon kolonyası, talk pudrası ve üç kırmızı koltuk.', lokanta: 'Tencerelerin buharı cama vuruyor.', terzi: 'Raflarda kumaş topları, köşede tıkır tıkır bir makine.', sahaf: 'Kâğıt kokusu. Arkada bir plak ağır ağır dönüyor.' }[k]}</p>`, ['Hoşça kal', ...I.map(q => ({ t: q[0], alt: 1 }))]); if (i) await I[i - 1][1]();
}
export function dukkanAct() { if (P().car || active() && !active().yan) return null; for (const k in DUK) { const n = sahipBul(k); if (n && (dist2(P(), rooms[k].on) < 1.9 || dist2(P(), n) < 2.6) && G.inside === k) return { k: 'E', t: `${DUK[k].sahip} ile konuş`, fn: () => konus(k) }; } return null; }
G.dukkanYakin = r => Object.keys(DUK).some(k => acikMi(k) && dist2(P(), places['d_' + k]) < r);
export const dukkanIkon = () => S.m > 1 && !active() ? Object.keys(DUK).map(k => ({ x: places['d_' + k].x, z: places['d_' + k].z, t: 'esnaf', c: !bitti(hikaye(k)[0]) ? '#ff9ac0' : '#b48ad0' })) : [];

export function dukkanKur() {
  for (const [ad, l] of TERZI) KIYAFET.push([ad, l, () => (S.dolap || []).includes(l)]);
  for (const k in DUK) {
    const D = DUK[k], r = rooms[k]; KADRO[k] = { r: 40, at: () => places['d_' + k], ok: () => acikMi(k), kur() {
      const L = [], t = r.tezgah, n = dur(t.x, t.z, t.a, D.look, (q, dt, s) => { const d = dist2(q, P()); q.a = dampAng(q.a, d < 6 ? Math.atan2(P().x - q.x, P().z - q.z) : t.a, 5, dt); if (d < 6) s.look = 0; else s.oku = Math.sin(G.t * .4) > 0; if (!q.talk) s.tavir = k === 'berber' ? 'bel' : 'tezgah'; if (d < 5 && !q.selam) { q.selam = 1; ui.bark(q, bitti(Object.keys(YAN1).find(y => YAN1[y].duk === k)) ? R.pick(['Hoş geldin evladım!', 'Gel, yerin hazır!', 'Bak kim gelmiş!']) : R.pick(['Hoş geldin.', 'Buyur, geç.', 'Kapıyı ört, soğuk giriyor.'])); } }); n.esnaf = k; L.push(n);
      const m = r.seats.filter((_, i) => (i * 7 + Math.floor(G.hour)) % 5 < (k === 'kahve' ? 3 : 2)).slice(0, G.q.far > 600 ? 8 : 5); m.forEach((s, i) => { const q = otur(s.x, s.z, s.a); if (s.y) q.yo = s.y; if (k === 'kahve' && i % 4 === 1) q.tavir = 'gazete'; L.push(q); }); if (k === 'sahaf' || k === 'terzi') { const q = dur(r.x0 + (k === 'sahaf' ? 2.4 : 8.4), r.z0 + (k === 'sahaf' ? 6.4 : 8), k === 'sahaf' ? -1.57 : 0, null, (e, dt, s) => { s.oku = 1; s.tavir = k === 'sahaf' ? 'gazete' : 'kavus'; }); L.push(q); } return L;
    } };
  }
}
let dT = 0; export function updateDukkan(dt) {
  G.suc *= G.tiras > G.t ? .55 : 1; const k = G.inside, r = DUK[k] && rooms[k]; if (r?.buhar && Math.random() < dt * 5) { const [x, y, z] = r.buhar[Math.floor(Math.random() * r.buhar.length)]; G.fx.smoke(x, y, z, .35, .16); }
  if ((dT -= dt) > 0) return; dT = .5; for (const q in DUK) { const o = rooms[q], ac = acikMi(q) || G.inside === q; if (ac === !o.kapiS) continue; if (ac) { Solid.remove(o.kapiS); o.kapiS = null; } else o.kapiS = Solid.add(o.dc - .85, o.z1 - .4, o.dc + .85, o.z1, 2.6); o.kapiM.visible = !ac; }
}

