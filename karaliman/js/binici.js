// Motosiklet: binici duruşu, yatış, savrulma, park noktaları
import { THREE, G, Solid, clamp, lerp, damp, wrap, dist2, V, R } from './util.js';
import { Human } from './anim.js';
import { pedLook } from './humans.js';
import { NPC, damage, slots } from './world.js';
import { camera } from './render.js';
import { places } from './city.js';
import { zirveYol } from './kiris.js';
import { ui } from './ui.js';
import { sfx } from './audio.js';

const q0 = V(), KN = { ruzgar: [.86, -.36], kurye: [.79, -.22] };
// h: insan; gövdeyle birlikte yatar
export function oturt(c, h, dt, s = {}) {
  const [y, z] = KN[c.type]; c.body.updateWorldMatrix(true, false); h.root.position.copy(c.body.localToWorld(q0.set(0, y - .53 * h.scale, z))); c.body.getWorldQuaternion(h.root.quaternion); h.pose({ speed: 0, sit: 1, motor: c.type === 'kurye' ? 2 : 1, gaz: c.thr, egim: clamp(Math.abs(c.speed) / 34, 0, 1), look: 0, ...s }, dt);
}
const dik = h => { h.root.rotation.set(0, h.root.rotation.y, 0); };
G.motorKare = (c, dt) => { // sync'ten sonra: yapay sürücü
  if (c.bin && (!c.ai && !c.bk || c.gone)) { c.bin.dispose(); c.bin = null; } if (!c.ai && !c.bk || G.tel && !c.bk) return; const d = Math.hypot(c.x - camera.position.x, c.z - camera.position.z); if (!c.bin) { if (d > 110) return; const [l, k] = c.bk || pedLook(R); c.bin = new Human(l, k); } const v = d < 130; c.bin.root.visible = v; if (v) { c.bin.lod(d); oturt(c, c.bin, dt || .016, { look: clamp(-c.steer * 1.5, -.6, .6) }); }
};
G.motorSil = c => { c.bin?.dispose(); c.bin = null; };
G.binDuz = p => { dik(p.h); };
G.oyuncuMotor = (p, c, dt) => { p.h.root.visible = !(G.camFn && p.gizli); p.h.lod(0); oturt(c, p.h, dt, { look: clamp(wrap(G.camYaw - c.a), -1, 1) * (Math.abs(c.speed) < 9 ? 1 : .35) - c.steer * .6 }); };
// Sert çarpışma: binici fırlar
G.motorDus = (c, v, vx, vz) => {
  const P = G.player; c.yat = 1; c.yn = R() < .5 ? 1 : -1; if (c === P.car) {
    if (G.cut || G.god || P.sav > 0) return; P.exit(true); dik(P.h); P.x = c.x; P.z = c.z; P.y = c.y; P.h.root.position.set(P.x, P.y + .35, P.z); P.h.root.rotation.y = P.a = c.a; P.h.root.updateMatrixWorld(true); G.hurtPlayer(clamp((v - 7) * 2.6, 6, 42), null, null, 'govde', 9); if (P.dead) return; P.sav = 2.1; P.h.fall(vx * .75, vz * .75, { x: 0, y: 2.6, z: 0 }); sfx.at('grunt', P.x, P.z);
  } else if (c.ai || c.bk) { const n = new NPC('ped', c.x + Math.cos(c.a) * .8, c.z - Math.sin(c.a) * .8, c.bin ? { look: c.bin.look, key: c.bk?.[1] } : {}); c.ai = c.bk = null; c.driver = null; c.lights = 0; c.script = null; n.stun = 1.6; damage(n, v > 15 ? 60 : 14, c.killer || null, 0, { x: vx * .5, z: vz * .5 }); if (!n.dead) n.flee?.(c, 9); }
};
G.savrulKare = (p, dt) => {
  p.sav -= dt; p.speed = 0; p.h.pose({}, dt); const r = p.h.rag; if (r) { const k = r.p[0], o = { x: k.x, z: k.z }; p.x = o.x; p.z = o.z; p.y = Math.max(G.groundY(p.x, p.z), Math.min(p.y, k.y)); }
  if (p.dead) { p.sav = 0; return; } if (p.sav <= 0) { const q = { x: p.x, z: p.z }; Solid.push(q, .34, p.y > 1 ? p.y : 0); p.x = q.x; p.z = q.z; p.y = G.groundY(p.x, p.z); p.h.up(); p.h.root.position.set(p.x, p.y, p.z); p.h.root.rotation.set(0, p.a, 0); p.h.limp = 4; ui.toast('Düştün', 'Motoru kaldırmak için yanına git'); }
};
export function motorKur() { // her zaman motosiklet bulunan yerler
  const L = zirveYol(), a = L[L.length - 1], b = L[L.length - 2], y = Math.atan2(b.x - a.x, b.z - a.z), g = places.garajOnu || places.garaj, d = (x, z, a, tip) => slots.push({ x, z, a, tip, c: null, used: 0 });
  d(g.x + 9, g.z + 2, Math.PI / 2, 'ruzgar'); d(a.x + Math.cos(y) * 5, a.z - Math.sin(y) * 5, y, 'ruzgar'); d(L[0].x + 5, L[0].z + 2, 0, 'kurye');
}
