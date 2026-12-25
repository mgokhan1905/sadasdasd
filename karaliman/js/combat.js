// Oyuncunun yakın çatışması: siper, üstünden atlama, yumruk dizisi, blok, sessiz alt etme, araca biniş
import { G, Solid, V, clamp, damp, dampAng, wrap, dist2, R, smooth } from './util.js';
import { damage, WEAPONS } from './world.js';
import { sfx } from './audio.js';
import { ui, input } from './ui.js';

// ---------- Siper ----------
// Her siper dönük bir kutudur: duvar, sandık, duran araba
const local = (c, x, z) => { const s = Math.sin(c.a), k = Math.cos(c.a), dx = x - c.cx, dz = z - c.cz; return [dx * k - dz * s, dx * s + dz * k]; };
const dirW = (c, l, f) => { const s = Math.sin(c.a), k = Math.cos(c.a); return [l * k + f * s, -l * s + f * k]; };
export function findCover(p, yaw, reach = 1.5) {
  const L = Solid.near(p.x, p.z, reach).filter(b => !b.thin && b.y0 < .5 && b.top - p.y > .72).map(b => b.o ? { cx: b.o.cx, cz: b.o.cz, a: Math.atan2(b.o.s, b.o.c), hx: b.o.hx, hz: b.o.hz, top: b.top, b } : ({ cx: (b.x0 + b.x1) / 2, cz: (b.z0 + b.z1) / 2, a: 0, hx: (b.x1 - b.x0) / 2, hz: (b.z1 - b.z0) / 2, top: b.top, b }));
  for (const c of G.cars) if (!c.dead && Math.hypot(c.vx, c.vz) < .4 && Math.hypot(c.x - p.x, c.z - p.z) < 5) L.push({ cx: c.x, cz: c.z, a: c.a, hx: c.d.w + .04, hz: c.d.L / 2 + .04, top: c.y + Math.min(1.3, c.d.roof), car: c });
  let best = null, bs = 1e9; for (const c of L) {
    const [l, f] = local(c, p.x, p.z), ol = Math.abs(l) - c.hx, of = Math.abs(f) - c.hz, side = ol > of, nl = side ? Math.sign(l) || 1 : 0, nf = side ? 0 : Math.sign(f) || 1, half = side ? c.hz : c.hx, d = Math.hypot(Math.max(0, ol), Math.max(0, of)); if (d > reach || half < .38) continue;
    const [nx, nz] = dirW(c, nl, nf), look = -(Math.sin(yaw) * nx + Math.cos(yaw) * nz), sc = d - look * .7; if (sc < bs) { bs = sc; const t = side ? f : l; best = { ...c, nl, nf, half, thick: 2 * (side ? c.hx : c.hz), t: clamp(t, -half + .15, half - .15), nx, nz, low: c.top - p.y < 1.5, x0: c.car?.x, z0: c.car?.z }; }
  } return best;
}
const at = (c, t, off) => { const s = c.nl !== 0, l = s ? c.nl * (c.hx + off) : t, f = s ? t : c.nf * (c.hz + off), [x, z] = dirW(c, l, f); return { x: c.cx + x, z: c.cz + z }; };
export const P2 = {
  takeCover() { const c = findCover(this, G.camYaw); if (!c) return false; this.cv = c; this.pk = 0; this.crouching = c.low; this.cvAway = 0; sfx.step(false); return true; },
  leaveCover(crouch) { if (!this.cv) return; this.cv = null; this.pk = 0; this.blind = 0; this.peek = 0; this.crouching = !!crouch; },
  // Siperdeyken hareket. ix/iz dünya ekseninde; poz için durum döner
  coverMove(dt, wx, wz, mv, run, W) {
    const c = this.cv, tx = dirW(c, c.nl ? 0 : 1, c.nl ? 1 : 0), al = wx * tx[0] + wz * tx[1], aw = wx * c.nx + wz * c.nz, p0 = at(c, c.t, .4);
    if (G.cut || this.dead || c.b?.dead || c.car && (c.car.dead || Math.hypot(c.car.x - c.x0, c.car.z - c.z0) > .25) || Math.hypot(p0.x - this.x, p0.z - this.z) > 2.6 || run && mv > .5) { this.leaveCover(); return null; }
    this.cvAway = aw > .7 ? this.cvAway + dt : 0; if (this.cvAway > .22) { this.leaveCover(); return null; }
    const fx = Math.sin(G.camYaw), fz = Math.cos(G.camYaw), into = -(fx * c.nx + fz * c.nz), aim = !W.melee && input.aim && this.h.reloadT <= 0, lim = Math.max(0, c.half - .18), sideC = Math.sign(fx * tx[0] + fz * tx[1]) || 1;
    // kenar seçimi: hangi uca yakınsa oradan bakılır
    const eR = lim - c.t, eL = c.t + lim, e = eR < eL ? 1 : -1, near = Math.min(eR, eL) < (aim ? 1.3 : .25), edge = near && (!c.low || Math.min(eR, eL) < .3 && into < .55);
    let peek = 0; if (aim && into > -.25) { if (edge) { peek = e; c.t = damp(c.t, e * lim, 14, dt); } } else if (mv > .1) { c.t = clamp(c.t + al * 2.3 * dt, -lim, lim); if (Math.abs(al) > .2) this.cvS = Math.sign(al); }
    this.pk = damp(this.pk, peek ? 1 : 0, 13, dt); if (peek) this.pkS = peek; const q = at(c, c.t + this.pk * (this.pkS || 1) * .62, .4); const ox = this.x, oz = this.z; this.x = damp(this.x, q.x, 15, dt); this.z = damp(this.z, q.z, 15, dt); if (Solid.push(this, .3, this.y) && Math.hypot(q.x - this.x, q.z - this.z) > .5) c.t = clamp(c.t - Math.sign(al || 1) * dt * 2.5, -lim, lim);
    this.speed = damp(this.speed, Math.min(2.3, Math.hypot(this.x - ox, this.z - oz) / Math.max(dt, .001)), 12, dt); this.peek = peek || (aim && c.low && into > -.25 ? 2 : 0);
    // omuz: sağ kenarda sağdan, solda soldan
    const rgt = -Math.cos(G.camYaw) * tx[0] + Math.sin(G.camYaw) * tx[1]; if (near) this.sh = Math.sign(rgt * e) || 1; else if (this.cvS && mv > .1) this.sh = Math.sign(rgt * this.cvS) || 1;
    const wall = Math.atan2(-c.nx, -c.nz), blind = !aim && !W.melee && !W.throw && input.fire && this.h.reloadT <= 0; this.blind = damp(this.blind || 0, blind ? 1 : 0, 14, dt); this.aiming = aim && (c.low || peek !== 0 || into < -.1); this.crouching = c.low ? !(this.aiming && (this.peek === 2 || into < -.1)) || peek !== 0 && into < .55 : false;
    this.a = dampAng(this.a, this.aiming || blind ? G.camYaw : c.low ? wall : wall + Math.PI, 13, dt); const mvD = Math.atan2((this.x - ox), (this.z - oz));
    return { speed: this.speed, dir: wrap(mvD - this.a), aim: this.aiming, pitch: this.aiming || this.blind > .3 ? G.camPitch : 0, crouch: this.crouching, cover: !this.aiming, lean: this.aiming && peek ? clamp(rgt * peek, -1, 1) * .8 : 0, blind: this.blind };
  },
  vault() { // alçak siperin üstünden
    const c = this.cv || findCover(this, G.camYaw, .9); if (!c || !c.low || c.thick > 2.3 || !this.cv && (Math.sin(G.camYaw) * c.nx + Math.cos(G.camYaw) * c.nz) > -.6) return false; const q = at({ ...c, nl: -c.nl, nf: -c.nf }, c.t, .5), t = { ...q }; if (Solid.push(t, .3, this.y) && Math.hypot(t.x - q.x, t.z - q.z) > .35) return false;
    this.leaveCover(); this.vt = { t: 0, x0: this.x, z0: this.z, x1: q.x, z1: q.z, y: this.y, top: c.top, d: c.thick > 1.4 ? .72 : .56 }; sfx.step(true); return true;
  },
  vaulting(dt) { const v = this.vt; v.t += dt; const u = clamp(v.t / v.d, 0, 1), e = smooth(0, 1, u); this.x = v.x0 + (v.x1 - v.x0) * e; this.z = v.z0 + (v.z1 - v.z0) * e; this.y = v.y + Math.sin(Math.min(1, u * 1.05) * Math.PI) * Math.max(.5, v.top - v.y - .35); this.a = dampAng(this.a, Math.atan2(v.x1 - v.x0, v.z1 - v.z0), 16, dt); this.ma = this.a; this.vy = 0; if (u >= 1) { this.vt = null; { const y = Math.max(G.groundY(this.x, this.z), Solid.topAt(this.x, this.z, this.y)); if (this.y - y < 1.2) this.y = y; } sfx.step(true); } return { speed: 1, air: 1 }; },

  // ---------- Yumruk dizisi ----------
  melee(dt, W) {
    const M = this.mk, press = input.fire && W.melee || this.kF; this.guard = !!(W.melee && input.aim && !M); if (this.guard && !this.gOn) this.gT = G.t; this.gOn = this.guard;
    if (M) { M.t += dt; const T = M.T; if (T && !T.dead) { this.a = dampAng(this.a, Math.atan2(T.x - this.x, T.z - this.z), 18, dt); const d = dist2(this, T); if (M.t < M.d * M.at && d > 1.02) { const s = Math.min(d - 1, dt * 5.5); this.x += (T.x - this.x) / d * s; this.z += (T.z - this.z) / d * s; Solid.push(this, .34, this.y); } } if (!M.done && M.t >= M.d * M.at) { M.done = 1; this.land(M); } if (press && !this.fl2 && M.t > M.d * .3) M.next = 1; this.fl2 = press; if (M.t >= M.d) { this.mk = null; this.cmT = G.t; if (M.next || press) this.swing(W, M.i + 1); } return; }
    if (press && this.cd < 0) this.swing(W, G.t - (this.cmT ?? -9) < .5 ? (this.cmI ?? -1) + 1 : 0); this.fl2 = press;
  },
  swing(W, i) {
    const fx = Math.sin(this.speed > .5 ? this.ma ?? this.a : G.camYaw), fz = Math.cos(this.speed > .5 ? this.ma ?? this.a : G.camYaw); let T = null, bs = 1e9; for (const p of G.people) { if (p.dead || p.ally || p.gone) continue; const d = dist2(p, this); if (d > 2.7 || Math.abs(p.y - this.y) > 1) continue; const c = ((p.x - this.x) * fx + (p.z - this.z) * fz) / (d || 1), s = d - c * 1.1 + (p.kind === 'ped' ? 1.5 : 0); if (c > -.4 && s < bs) { bs = s; T = p; } }
    if (T && T.kind === 'thug' && T.st === 'idle' && !T.kopek && Math.abs(wrap(T.a - Math.atan2(T.x - this.x, T.z - this.z))) < 1.35 && !T.boss) return this.takedown(T);
    const gun = !W.melee; i = gun ? 2 : i % 4; const K = [['sol', .32, 17, .42], ['sag', .34, 21, .42], ['kroşe', .42, 28, .5], [T && T.hp < 45 ? 'tekme' : 'aparkat', .52, 42, .46]][i]; this.mk = { i, t: 0, k: K[0], d: K[1], dmg: K[2] + (gun ? 8 : 0), at: K[3], T }; this.cmI = i; this.cd = .05; this.h.strike(K[0], K[1] + .08); sfx.whiz(); if (gun) this.cd = .5; noiseSoft(this);
  },
  land(M) {
    const T = M.T; if (!T || T.dead || dist2(T, this) > 1.75) return; const d = { x: Math.sin(this.a), z: Math.cos(this.a) }, ctr = T.open > G.t; if (T.guard > G.t && !ctr && M.i < 3) { sfx.at('metal', T.x, T.z); T.h.hit(d.x, d.z, 'kol', .4); return; }
    sfx.at('punch', T.x, T.z); G.fx.sweat?.(T.x, T.y + 1.6, T.z, d); G.shake = Math.max(G.shake || 0, M.i > 2 ? .5 : .22); T.stun = Math.max(T.stun || 0, M.i > 2 ? 1 : .5); T.x += d.x * .16; T.z += d.z * .16; damage(T, M.dmg * (ctr ? 1.8 : 1) * (G.yt?.('ciger') ? 1.25 : 1), this, 0, d, 0, M.k === 'tekme' ? 'govde' : 'kafa', M.i > 2 ? 4.2 : 2.6); if (T.dead) this.finisher(T);
  },
  finisher() { if (!G.people.some(p => p.kind !== 'ped' && !p.ally && !p.dead && p.st === 'combat' && dist2(p, this) < 45)) G.slow = .55; },
  takedown(T) { this.td = { T, t: 0 }; T.stun = 3; T.held = 1; this.mk = null; this.leaveCover(); noiseSoft(this); },
  taking(dt) {
    const D = this.td, T = D.T; D.t += dt; if (T.gone || T.dead && D.t < .7) { this.td = null; return {}; } const fx = Math.sin(T.a), fz = Math.cos(T.a); this.x = damp(this.x, T.x - fx * .42, 12, dt); this.z = damp(this.z, T.z - fz * .42, 12, dt); this.a = dampAng(this.a, T.a, 14, dt); this.speed = 0; if (!D.a && D.t > .28) { D.a = 1; sfx.at('punch', T.x, T.z); T.h.hit(-fx, -fz, 'kafa', 1.2); }
    if (D.t > .85 && !T.dead) { T.quiet = 1; T.held = 0; damage(T, 9999, this, 0, { x: -fx, z: -fz }, 0, 'govde', .7); ui.toast('Sessizce halledildi', ''); G.sessizSay?.(); } if (D.t > 1.1) this.td = null; return { reach: 1, guard: 1, crouch: D.t > .85 };
  },

  // ---------- Araca biniş ve iniş ----------
  board(c) { if (this.bd || this.car) return; const s = (this.x - c.x) * Math.cos(c.a) - (this.z - c.z) * Math.sin(c.a) > 0 ? 1 : -1; this.leaveCover(); this.bd = { c, s, t: 0, w: 0 }; },
  boarding(dt) {
    const B = this.bd, c = B.c; if (c.d.motor && dist2(this, c) < 1.6 && Math.hypot(c.vx, c.vz) < 7 && !c.dead) { this.enter(c); return null; } const p = c.point(B.s * (c.d.w + .42), .15); if (c.dead || Math.hypot(c.vx, c.vz) > 7 || dist2(p, this) > 5 || G.cut) { this.bd = null; return null; } const d = dist2(p, this); if (!B.on && d > .16 && B.w < .9) { B.w += dt; const v = Math.min(d, 4.6 * dt); this.a = dampAng(this.a, Math.atan2(p.x - this.x, p.z - this.z), 14, dt); this.x += (p.x - this.x) / d * v; this.z += (p.z - this.z) / d * v; this.speed = 3.6; return { speed: 3.6 }; }
    if (!B.on) { B.on = 1; sfx.at('door', c.x, c.z); } B.t += dt; this.speed = 0; const u = clamp((B.t - .2) / .36, 0, 1), q = c.point(B.s * (c.d.w + .42 - u * .62), .15); this.x = q.x; this.z = q.z; this.a = dampAng(this.a, c.a + (u < .2 ? -B.s * 1.57 : 0), 14, dt); if (B.t > .56) { this.bd = null; this.enter(c); return null; } return { reach: u < .3 ? 1 : 0, sit: u > .55, crouch: u > .1 && u <= .55 };
  },
  alight(c) { this.al = { t: 0, x: this.x, z: this.z, c }; },
  alighting(dt) { const L = this.al; L.t += dt; const u = clamp(L.t / .42, 0, 1), q = L.c.point(0, .15), e = smooth(0, 1, u); this.x = q.x + (L.x - q.x) * (.35 + .65 * e); this.z = q.z + (L.z - q.z) * (.35 + .65 * e); if (u >= 1) this.al = null; return { sit: u < .3, crouch: u >= .3 && u < .75, speed: 1 }; },
};
const noiseSoft = p => { for (const q of G.people) if (q.kind === 'ped' && !q.dead && !q.scripted && q.st === 'walk' && dist2(q, p) < 9 && R() < .5) q.flee({ x: p.x, z: p.z }, 6); };
export { WEAPONS };
