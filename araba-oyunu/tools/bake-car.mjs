// CarConcept (CC-BY 4.0) -> oyuna hazır, LOD'lu ve sıkıştırılmış GLB.
// kullanım: node bake-car.mjs <CarConcept.gltf> <cikti.glb>
import { NodeIO, PropertyType } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { cloneDocument, mergeDocuments, flatten, join, weld, simplify, prune, dedup, unpartition, reorder, quantize } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
await MeshoptDecoder.ready; await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const src = await io.read(process.argv[2]);

// Markaları temizle, malzeme değişkenlerini kaldır.
for (const e of src.getRoot().listExtensionsUsed()) if (/variants|transmission|iridescence/.test(e.extensionName)) e.dispose();
for (const m of src.getRoot().listMaterials()) {
  if (!m.getName()) m.setName('Trim');
  for (const t of [m.getEmissiveTexture(), m.getBaseColorTexture()]) if (t && /Khronos/.test(t.getURI())) {
    if (m.getEmissiveTexture() === t) m.setEmissiveTexture(null).setEmissiveFactor([0, 0, 0]);
    if (m.getBaseColorTexture() === t) m.setBaseColorTexture(null);
  }
}
const RENAME = { 'Interior 1': 'Leather', 'Panel Sides': 'Leather', 'Interior 2': 'Leather', Floormat: 'Leather', Brake: 'Caliper' };
const inSub = (n, re) => { for (let p = n; p && p.getName; p = p.getParentNode?.()) if (re.test(p.getName())) return true; return false; };
const LAMPS = /BodyHeadlights|BodyTaillights$|BodyTurnsignalsRear/;
const groups = {
  body: { keep: n => !inSub(n, /^Wheel|Steering(Cylinder|Emblem|Wheel)|License|Emblem/), simp: 0.9, err: 0.0004 },
  steer: { keep: n => inSub(n, /SteeringWheel|SteeringCylinder/) && !/Emblem/.test(n.getName()) },
  wheel: { keep: n => inSub(n, /^WheelFrontL$/) && !/Brake/.test(n.getName()), zero: true, simp: 0.55, err: 0.004 },
  brake: { keep: n => inSub(n, /^WheelFrontLBrake/), zero: true, simp: 0.5, err: 0.01 },
  body1: { keep: n => !inSub(n, /^Wheel|License|Wipers|Pedal|Emblem|Hood(Interior|Under)|InteriorDoor|InteriorFloor|Handle/), simp: 0.16, err: 0.012 },
  wheel1: { keep: n => inSub(n, /^WheelFrontL$/) && !/Pad/.test(n.getName()), zero: true, simp: 0.1, err: 0.05 },
  body2: { keep: n => !inSub(n, /^Wheel|License|Wipers|Pedal|Emblem|Interior|Handle|Gasket|HoodUnder/), simp: 0.03, err: 0.05 },
};
let out = null;
for (const [name, g] of Object.entries(groups)) {
  const d = cloneDocument(src), root = d.getRoot();
  const drop = [];
  for (const n of root.listNodes()) {
    if (!n.getMesh()) continue;
    if (!g.keep(n)) drop.push(n);
    else {
      if (/Wipers$/.test(n.getName())) n.setExtras({ w: 1 });
      if (/body2/.test(name)) for (const p of n.getMesh().listPrimitives()) p.setAttribute('TEXCOORD_1', null);
    }
  }
  drop.forEach(n => n.setMesh(null));
  if (g.zero) for (const n of root.listNodes()) if (/^WheelFrontL$/.test(n.getName())) n.setTranslation([0, 0, 0]);
  for (const m of root.listMaterials()) if (RENAME[m.getName()]) m.setName(RENAME[m.getName()]);
  // aynı ada gelen malzemeleri birleştir
  const first = {}; for (const m of root.listMaterials()) { const k = m.getName(); if (first[k]) { for (const me of root.listMeshes()) for (const p of me.listPrimitives()) if (p.getMaterial() === m) p.setMaterial(first[k]); } else first[k] = m; }
  await d.transform(prune({ keepLeaves: false }), dedup({ propertyTypes: [PropertyType.ACCESSOR] }), flatten(), weld());
  // cam silecekleri gereksiz yoğun
  if (name === 'body') { const w = root.listNodes().find(n => /Wipers$/.test(n.getName())); if (w) { const { simplifyPrimitive } = await import('@gltf-transform/functions'); for (const p of w.getMesh().listPrimitives()) simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: 0.12, error: 0.05 }); } }
  await d.transform(join({ keepNamed: false }));
  if (g.simp) await d.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: g.simp, error: g.err }));
  await d.transform(prune());
  const sc = root.listScenes()[0]; let tris = 0;
  const holder = d.createNode(name);
  for (const n of sc.listChildren()) { holder.addChild(n); }
  sc.addChild(holder);
  for (const me of root.listMeshes()) for (const p of me.listPrimitives()) { const c = p.getIndices().getCount() / 3; tris += c; }
  console.log(name, 'üçgen:', tris | 0, root.listMeshes().flatMap(m => m.listPrimitives()).map(p => p.getMaterial().getName() + ' ' + p.listSemantics().map(s => s[0] + s.slice(-1)).join('')).join(' | '));
  if (!out) out = d; else { mergeDocuments(out, d); }
}
const R = out.getRoot(), S = R.listScenes();
for (const s of S.slice(1)) { for (const c of s.listChildren()) S[0].addChild(c); s.dispose(); }
R.setDefaultScene(S[0]);
for (const m of R.listMaterials()) { for (const e of m.listExtensions()) m.setExtension(e.extensionName, null); m.setNormalTexture(null).setOcclusionTexture(null).setBaseColorTexture(null).setEmissiveTexture(null).setMetallicRoughnessTexture(null); }
await out.transform(prune({ keepAttributes: true, keepLeaves: true }), dedup(), unpartition(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 13 }));
for (const e of R.listExtensionsUsed()) if (/clearcoat|emissive|webp|transform/.test(e.extensionName)) e.dispose();
out.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(process.argv[3], out);
