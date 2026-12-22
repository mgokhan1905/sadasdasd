// Kayaları hazırlar, dokuları küçültür ve her şeyi file:// üzerinden de çalışan base64 .js dosyalarına paketler.
// kullanım: node pack-assets.mjs <CarConcept/glTF-WEBP> <ez-tree/src> <car.glb> <trees.glb> <cikti klasörü>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { weld, simplify, prune, dedup, quantize, reorder, mergeDocuments, unpartition } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import draco3d from 'draco3dgltf'; import sharp from 'sharp'; import fs from 'fs';
const [, , CAR, EZ, carGlb, treesGlb, OUT] = process.argv;
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule(), 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const files = {}; let rocks;
for (const i of [1, 2, 3]) {
  const d = await io.read(`${EZ}/app/public/rock${i}.glb`);
  const m = d.getRoot().listMaterials()[0];
  if (i === 1) { const t = m.getBaseColorTexture(), n = m.getNormalTexture(); if (t) files.rock_c = await sharp(t.getImage()).resize(512).webp({ quality: 78 }).toBuffer(); if (n) files.rock_n = await sharp(n.getImage()).resize(512).webp({ quality: 82 }).toBuffer(); }
  d.getRoot().listMaterials().forEach(m => m.dispose()); d.getRoot().listTextures().forEach(t => t.dispose());
  await d.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: .35, error: .01 }), prune({ keepAttributes: true }));
  d.getRoot().listNodes().forEach(n => n.getMesh() && n.setName('rock' + i));
  let t = 0; d.getRoot().listMeshes().forEach(m => m.listPrimitives().forEach(p => t += p.getIndices().getCount() / 3)); console.log('rock' + i, t);
  if (!rocks) rocks = d; else mergeDocuments(rocks, d);
}
const S = rocks.getRoot().listScenes(); for (const s of S.slice(1)) { s.listChildren().forEach(c => S[0].addChild(c)); s.dispose(); }
await rocks.transform(dedup(), unpartition(), reorder({ encoder: MeshoptEncoder }), quantize());
for (const e of rocks.getRoot().listExtensionsUsed()) if (/draco/i.test(e.extensionName)) e.dispose();
rocks.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
files.rocks = Buffer.from(await io.writeBinary(rocks));
files.car = fs.readFileSync(carGlb); files.trees = fs.readFileSync(treesGlb);

// yaprak atlası: saydam bölgelerin rengi kenarlara taşınır (mip sızıntısı olmasın)
const N = 512, atlas = Buffer.alloc(N * 2 * N * 2 * 4);
for (const [name, ax, ay] of [['ash', 0, 0], ['aspen', 1, 0], ['oak', 0, 1], ['pine', 1, 1]]) {
  const src = `${EZ}/lib/assets/leaves/${name}_color.png`;
  const a = await sharp(src).resize(N, N).ensureAlpha().raw().toBuffer();
  let acc = Float32Array.from({ length: N * N * 4 }, (_, i) => { const al = a[(i >> 2) * 4 + 3] / 255; return (i & 3) === 3 ? al : a[i] * al; });
  let mean = [0, 0, 0, 0]; for (let i = 0; i < acc.length; i++) mean[i & 3] += acc[i]; mean = mean.map(v => v / mean[3]);
  const col = new Uint8Array(N * N * 3).fill(0), pre = await sharp(Buffer.from(Uint8Array.from({ length: N * N * 4 }, (_, i) => Math.round((i & 3) === 3 ? acc[i] * 255 : acc[i]))), { raw: { width: N, height: N, channels: 4 } }).blur(6).raw().toBuffer();
  for (let i = 0; i < N * N; i++) {
    const al = a[i * 4 + 3], o = ((ay * N + (i / N | 0)) * N * 2 + ax * N + i % N) * 4, b = pre[i * 4 + 3];
    for (let k = 0; k < 3; k++) { const far = b > 6 ? Math.min(255, pre[i * 4 + k] * 255 / b) : mean[k]; atlas[o + k] = al > 200 ? a[i * 4 + k] : (a[i * 4 + k] * al + far * (255 - al)) / 255; }
    atlas[o + 3] = al;
  }
}
files.leaves = await sharp(atlas, { raw: { width: N * 2, height: N * 2, channels: 4 } }).webp({ quality: 82, alphaQuality: 90, exact: true }).toBuffer();
const jpg = (p, s, q = 78) => sharp(p).resize(s, s).webp({ quality: q }).toBuffer();
const B = EZ + '/lib/assets/bark/', P = EZ + '/app/public/';
Object.assign(files, {
  bark_pine_c: await jpg(B + 'pine_color_1k.jpg', 512), bark_pine_n: await jpg(B + 'pine_normal_1k.jpg', 512), bark_oak_c: await jpg(B + 'oak_color_1k.jpg', 512), bark_oak_n: await jpg(B + 'oak_normal_1k.jpg', 512), bark_birch_c: await jpg(B + 'birch_color_1k.jpg', 512),
  grass_c: await jpg(P + 'grass.jpg', 1024, 72), dirt_c: await jpg(P + 'dirt_color.jpg', 1024, 72), dirt_n: await jpg(P + 'dirt_normal.jpg', 1024, 72),
  car_ao: await jpg(CAR + '/Occlusion.webp', 1024, 80), tireside_n: await jpg(CAR + '/Tireside_N.webp', 512, 85), tireside_c: await jpg(CAR + '/Tireside_C.webp', 512), tiretread_n: await jpg(CAR + '/Tiretread_N.webp', 512, 85),
});
for (const f of ['Powdercoat_N', 'Hex_N', 'Dot_C', 'Dot_N', 'Dash_E']) files[f.toLowerCase()] = fs.readFileSync(`${CAR}/${f}.webp`);
const groups = { 'models.js': ['car', 'trees', 'rocks'], 'textures.js': Object.keys(files).filter(k => !['car', 'trees', 'rocks'].includes(k)) };
for (const [f, ks] of Object.entries(groups)) {
  fs.writeFileSync(`${OUT}/${f}`, 'window.ASSETS=Object.assign(window.ASSETS||{},{\n' + ks.map(k => `${k}:"${files[k].toString('base64')}"`).join(',\n') + '\n});\n');
  console.log(f, (fs.statSync(`${OUT}/${f}`).size / 1e6).toFixed(2) + 'MB', ks.map(k => k + ':' + (files[k].length / 1e3 | 0) + 'k').join(' '));
}
