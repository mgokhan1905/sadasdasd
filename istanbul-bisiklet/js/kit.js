// Prosedürel model yapı taşları
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const m4 = new THREE.Matrix4(), e = new THREE.Euler(), qq = new THREE.Quaternion(), v = new THREE.Vector3(), s3 = new THREE.Vector3(), C = new THREE.Color();
export class Kit {
  constructor() { this.g = []; this.m = new THREE.Matrix4(); }
  at(x = 0, y = 0, z = 0, ry = 0, s = 1) { this.m.compose(v.set(x, y, z), qq.setFromEuler(e.set(0, ry, 0)), s3.setScalar(s)); return this; }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    m4.compose(v.set(x, y, z), qq.setFromEuler(e.set(rx, ry, rz)), s3.set(sx, sy, sz)).premultiply(this.m); g.applyMatrix4(m4); if (sx * sy * sz < 0) { const p = g.attributes; for (const a of [p.position, p.normal]) for (let i = 0; i < a.count; i += 3) for (let k = 0; k < 3; k++) { const t = a.array[i * 3 + 3 + k]; a.array[i * 3 + 3 + k] = a.array[i * 3 + 6 + k]; a.array[i * 3 + 6 + k] = t; } }
    C.set(color); const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = C.r; c[i * 3 + 1] = C.g; c[i * 3 + 2] = C.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); this.g.push(g); return this; }
  box(c, x, y, z, w, h, d, rx, ry, rz) { return this.add(box, c, x, y, z, rx, ry, rz, w, h, d); }
  cyl(c, x, y, z, r, h, r2 = r, seg = 16, rx, ry, rz) { return this.add(new THREE.CylinderGeometry(r2, r, h, seg), c, x, y, z, rx, ry, rz); }
  ball(c, x, y, z, r, sy = r, sz = r, seg = 16) { return this.add(new THREE.SphereGeometry(1, seg, seg * .75 | 0), c, x, y, z, 0, 0, 0, r, sy, sz); }
  dome(c, x, y, z, r, k = 1, seg = 28) { return this.add(new THREE.SphereGeometry(1, seg, 12, 0, Math.PI * 2, 0, Math.PI / 2), c, x, y, z, 0, 0, 0, r, r * k, r); }
  lathe(c, pts, x = 0, y = 0, z = 0, seg = 24) { return this.add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg), c, x, y, z); }
  tube(c, a, b, r, seg = 8, r2 = r) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r2, r, d.length(), seg); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return this.add(g, c, ...A.add(B).multiplyScalar(.5).toArray()); }
  geo() { const g = mergeGeometries(this.g); this.g = []; return g; }
  mesh(mat, sc, shadow = true) { const m = new THREE.Mesh(this.geo(), mat); m.castShadow = m.receiveShadow = shadow; sc?.add(m); return m; }
}
const box = new THREE.BoxGeometry(1, 1, 1);
