// ez-tree (MIT) ile ağaç türlerini üretir, normallerini/AO'sunu hesaplar ve sıkıştırılmış GLB yazar.
// önce: esbuild ile tree.js -> eztree.cjs (jpg/png boş yüklenir). kullanım: node bake-trees.mjs <eztree.cjs> <cikti.glb>
import { createRequire } from 'module';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { quantize, reorder, weld, unpartition, simplifyPrimitive } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
globalThis.document = { createElementNS: () => ({ addEventListener() { }, removeEventListener() { } }) };
const { Tree } = createRequire(import.meta.url)(process.argv[2]);
const LV = (type, count, size, angle, start, v = .3) => ({ type, billboard: 'double', angle, count, start, size, sizeVariance: v, tint: 0xffffff, alphaTest: .4 });
const L = (a, b, c, d = 1) => ({ 0: a, 1: b, 2: c, 3: d });
const defs = {
  // [yükseklik(m), ayarlar]
  pineA: [15, { seed: 11, type: 'evergreen', levels: 1, angle: { 1: 104, 2: 16, 3: 60 }, children: { 0: 74, 1: 3, 2: 5 }, f: -.004, gn: L(.04, .09, 0, 0), len: L(50, 21, 14), rad: L(1.1, .33, .7, .7), sec: L(10, 5, 8, 6), seg: L(7, 3, 4, 3), start: { 1: .16, 2: .14, 3: .3 }, taper: L(.72, .7, .7, .7), leaves: LV('pine', 13, 5.6, 42, .1, .25) }],
  pineB: [11, { seed: 77, type: 'evergreen', levels: 1, angle: { 1: 96, 2: 16, 3: 60 }, children: { 0: 52, 1: 3, 2: 5 }, f: -.008, gn: L(.09, .12, 0, 0), len: L(40, 21, 14), rad: L(1.1, .36, .7, .7), sec: L(9, 5, 8, 6), seg: L(7, 3, 4, 3), start: { 1: .2, 2: .14, 3: .3 }, taper: L(.72, .7, .7, .7), leaves: LV('pine', 13, 6.4, 45, .1, .3) }],
  // fıstık çamı: şemsiye tepe
  umbrella: [13, { seed: 5, type: 'deciduous', levels: 2, angle: { 1: 58, 2: 44, 3: 60 }, children: { 0: 9, 1: 6, 2: 0 }, f: .004, gn: L(.07, .14, .16, 0), len: L(36, 19, 9), rad: L(1.5, .62, .6, .7), sec: L(9, 6, 4, 3), seg: L(8, 5, 3, 3), start: { 1: .72, 2: .35, 3: .3 }, taper: L(.5, .7, .7, .7), leaves: LV('pine', 13, 6.6, 58, .12, .3) }],
  cypress: [14, { seed: 21, type: 'evergreen', levels: 1, angle: { 1: 38, 2: 16, 3: 60 }, children: { 0: 80, 1: 3, 2: 5 }, f: .02, gn: L(.02, .06, 0, 0), len: L(50, 12, 8), rad: L(.9, .28, .7, .7), sec: L(9, 4, 4, 4), seg: L(6, 3, 3, 3), start: { 1: .04, 2: .1, 3: .3 }, taper: L(.8, .7, .7, .7), leaves: LV('pine', 10, 4.6, 24, .02, .2) }],
  oakA: [12, { seed: 35, type: 'deciduous', levels: 2, angle: { 1: 56, 2: 48, 3: 47 }, children: { 0: 8, 1: 6, 2: 0 }, f: .008, gn: L(.03, .2, .16, .1), len: L(30, 24, 14), rad: L(2.1, .6, .6, .7), sec: L(8, 6, 4, 3), seg: L(8, 5, 3, 3), start: { 1: .36, 2: .14, 3: .1 }, taper: L(.7, .5, .7, .7), leaves: LV('oak', 11, 7.6, 46, .1, .5) }],
  ashA: [14, { seed: 91, type: 'deciduous', levels: 2, angle: { 1: 48, 2: 42, 3: 47 }, children: { 0: 9, 1: 5, 2: 0 }, f: .012, gn: L(.04, .12, .14, .1), len: L(38, 24, 13), rad: L(1.7, .55, .6, .7), sec: L(8, 6, 4, 3), seg: L(8, 5, 3, 3), start: { 1: .3, 2: .16, 3: .1 }, taper: L(.7, .6, .7, .7), leaves: LV('ash', 12, 7.4, 45, .1, .5) }],
  aspen: [13, { seed: 14, type: 'deciduous', levels: 1, angle: { 1: 60, 2: 42, 3: 47 }, children: { 0: 26, 1: 4, 2: 0 }, f: .014, gn: L(.05, .14, .14, .1), len: L(44, 13, 8), rad: L(.95, .4, .6, .7), sec: L(10, 5, 4, 3), seg: L(7, 3, 3, 3), start: { 1: .28, 2: .16, 3: .1 }, taper: L(.75, .6, .7, .7), leaves: LV('aspen', 15, 5.2, 52, .1, .4) }],
  bushA: [2.1, { seed: 3, type: 'deciduous', levels: 1, angle: { 1: 62, 2: 40, 3: 40 }, children: { 0: 14, 1: 4, 2: 0 }, f: .02, gn: L(.1, .22, .2, .1), len: L(3, 11, 6), rad: L(.5, .5, .5, .5), sec: L(4, 4, 3, 3), seg: L(4, 3, 3, 3), start: { 1: .02, 2: .1, 3: .1 }, taper: L(.7, .7, .7, .7), leaves: LV('ash', 9, 5.2, 44, .05, .5) }],
  bushB: [1.6, { seed: 8, type: 'deciduous', levels: 1, angle: { 1: 70, 2: 40, 3: 40 }, children: { 0: 13, 1: 4, 2: 0 }, f: .014, gn: L(.1, .25, .2, .1), len: L(2, 10, 6), rad: L(.5, .45, .5, .5), sec: L(4, 4, 3, 3), seg: L(4, 3, 3, 3), start: { 1: .02, 2: .1, 3: .1 }, taper: L(.7, .7, .7, .7), leaves: LV('oak', 8, 5, 48, .05, .5) }],
};
const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene();
const add = (name, pos, nor, uv, col, idx, simp) => {
  const p = doc.createPrimitive().setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(idx)).setBuffer(buf))
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(pos)).setBuffer(buf))
    .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(nor)).setBuffer(buf))
    .setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(new Float32Array(uv)).setBuffer(buf))
    .setAttribute('COLOR_0', doc.createAccessor().setType('VEC4').setArray(new Uint8Array(col)).setNormalized(true).setBuffer(buf));
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p)));
};
const ATLAS = { ash: [0, 0], aspen: [1, 0], oak: [0, 1], pine: [1, 1] };
for (const [name, [H, o]] of Object.entries(defs)) {
  const t = new Tree(), O = t.options;
  O.seed = o.seed; O.type = o.type;
  Object.assign(O.branch, { levels: o.levels, angle: o.angle, children: o.children, force: { direction: { x: 0, y: 1, z: 0 }, strength: o.f }, gnarliness: o.gn, length: o.len, radius: o.rad, sections: o.sec, segments: o.seg, start: o.start, taper: o.taper, twist: L(0, 0, 0, 0) });
  O.leaves = o.leaves; t.generate();
  const B = t.branches, F = t.leaves;
  let top = 0; for (let i = 1; i < F.verts.length; i += 3) top = Math.max(top, F.verts[i]);
  const s = H / top, nl = F.verts.length / 3, c = [0, 0, 0], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < nl; i++) for (let k = 0; k < 3; k++) { const v = F.verts[i * 3 + k] * s; c[k] += v / nl; lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); }
  const ext = hi.map((h, k) => (h - lo[k]) / 2 + .01);
  const pos = [], nor = [], uv = [], col = [], [ax, ay] = ATLAS[o.leaves.type];
  const conic = o.type === 'evergreen';
  for (let i = 0; i < nl; i++) {
    const p = [0, 1, 2].map(k => F.verts[i * 3 + k] * s);
    // taç hacmine göre yumuşak normal: kart yerine kütle gibi aydınlanır
    let ny = conic ? .35 + .5 * (p[1] / H) : (p[1] - c[1]) / ext[1] + .25;
    let n = [(p[0] - c[0]) / ext[0], ny, (p[2] - c[2]) / ext[2]];
    const l = Math.hypot(...n) || 1; n = n.map(v => v / l);
    pos.push(...p); nor.push(...n);
    const u0 = F.uvs[i * 2], v0 = F.uvs[i * 2 + 1];
    uv.push((ax + .004 + u0 * .992) / 2, (ay + .004 + (1 - v0) * .992) / 2);
    let r; if (conic) { const rm = ext[0] * Math.max(.12, 1 - p[1] / H * .92); r = Math.hypot(p[0] - c[0] * (1 - p[1] / H), p[2] - c[2] * (1 - p[1] / H)) / rm; } else r = Math.hypot((p[0] - c[0]) / ext[0], (p[1] - c[1]) / ext[1], (p[2] - c[2]) / ext[2]);
    const ao = Math.min(1, .28 + .72 * Math.min(1, r) ** 1.3) * (.72 + .28 * Math.min(1, (p[1] - lo[1]) / ext[1]));
    const q = i >> 2, ph = ((q * 7919) % 255);
    col.push(ao * 255 | 0, Math.min(255, (p[1] / H * .5 + .1 + (v0 > .5 ? .4 : 0)) * 255) | 0, ph, 255);
  }
  add(name + '_leaf', pos, nor, uv, col, F.indices);
  const bp = B.verts.map(v => v * s), nb = bp.length / 3, bc = [];
  for (let i = 0; i < nb; i++) { const y = bp[i * 3 + 1] / H; bc.push((.55 + .45 * Math.min(1, 1.2 - y)) * 255 | 0, Math.min(255, Math.max(0, y) * 128) | 0, 0, 255); }
  add(name + '_bark', bp, B.normals, B.uvs, bc, B.indices);
  console.log(name, 'yaprak üçgen', F.indices.length / 3, 'dal üçgen', B.indices.length / 3, 'genişlik', (ext[0] * 2).toFixed(1));
}
await doc.transform(weld(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 13, quantizeNormal: 8, quantizeTexcoord: 12 }), unpartition());
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder }).write(process.argv[3], doc);
