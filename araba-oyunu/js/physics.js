// Araç dinamiği: 4 tekerlek kombine kayma modeli, yük transferi, motor/şanzıman, ABS/TC, çarpışmalar.
'use strict';
const MASS = 1380, IZ = 2350, WB = 2.795, LF = 1.485, LR = 1.31, TW = 1.96, WR = .38, HCG = .46;
// Direksiyon sınırı: düşük hızda tam kilit (28°, dönüş çapı yaklaşık 12 m), hızlandıkça lastiğin taşıyabildiği açı kadar
const MU = w => lerp(1.55, 1.16, w), steerLim = (sp, wet) => Math.min(.49, WB * MU(wet) * 9.81 / Math.max(sp * sp, 1) + .07);
const GEARS = [0, 3.35, 2.32, 1.74, 1.37, 1.12, .94, .80], FINAL = 3.55, IDLE = 1100, RED = 8600;
const torque = r => { const x = r / 1000; return 730 * clamp(.42 + .19 * x - .0131 * x * x - (x > 7.6 ? (x - 7.6) * .16 : 0), .1, 1.12); };
G.Car = class {
  constructor(tr, te) { this.tr = tr; this.te = te; this.pos = V3(); this.quat = new THREE.Quaternion(); this.L = {}; this.wh = [0, 1, 2, 3].map(i => ({ x: i % 2 ? -TW / 2 : TW / 2, z: i < 2 ? LF : -LR, w: 0, sx: 0, sy: 0, al: 0, st: 0, N: 0, surf: 0, y: 0, load: 0, slip: 0, px: 0, py: 0, pz: 0 })); this.wy = [0, 0, 0, 0]; this.inp = { thr: 0, brk: 0, steer: 0, hb: false, nitro: false }; this.place(0, 0); this.wet = 0; this.assist = 1; this.pw = 1; this.nitro = .5; this.events = []; }
  place(s, l, back) { const t = this.tr, i = t.idx(s); t.at_s(s, l, this.pos); this.yaw = Math.atan2(t.tx[i], t.tz[i]); this.vx = this.vz = this.vy = this.r = 0; this.wh.forEach(w => { w.w = 0; w.sx = w.sy = w.al = w.st = 0; }); this.gear = 1; this.rpm = IDLE; this.steerA = 0; this.ax = this.ay = 0; this.pitch = this.roll = this.heave = 0; this.vp = this.vr = this.vh = 0; this.heat = 0; this.brk = 0; this.hb = false; this.shiftT = 0; this.pop = 0; this.air = 0; this.thr = 0; this.drift = 0; this.slipAng = 0; this.up = V3(0, 1, 0); this.L = t.locate(this.pos.x, this.pos.z); this.pos.y = this.gnd(this.pos.x, this.pos.z); this.orient(); this.nitroOn = false; this.sp = 0; this.hit = 0; }
  settle() { const p = this.pos.clone(), y = this.yaw; this.hold = true; for (let i = 0; i < 90; i++) this.step(1 / 240); this.hold = false; this.pos.x = p.x; this.pos.z = p.z; this.yaw = y; this.gear = 1; this.rpm = IDLE; }
  gnd(x, z, w) { const L = this.tr.locate(x, z, this.L.i, this._L || (this._L = {})), a = Math.abs(L.l); if (w) { const b = L.l < 0 ? L.bl : L.br, k = L.l < 0 ? this.tr.kl[L.i] : this.tr.kr[L.i]; w.surf = a < 6.95 ? 0 : a < 7.85 && k > .2 ? 1 : a > 8.2 && b > 12 ? 3 : 2; } return this.tr.surf(L.i, L.t, L.l); }
  get speed() { return Math.hypot(this.vx, this.vz); }
  step(dt) {
    const I = this.inp, tr = this.tr, sY = Math.sin(this.yaw), cY = Math.cos(this.yaw), fx = sY, fz = cY, rx = -cY, rz = sY; // ileri / sağ
    let vF = this.vx * fx + this.vz * fz, vR = this.vx * rx + this.vz * rz; const sp = this.sp = Math.hypot(vF, vR);
    tr.locate(this.pos.x, this.pos.z, this.L.i, this.L);
    // tekerlek temasları
    let gy = 0; for (const w of this.wh) { w.px = this.pos.x + fx * w.z - rx * w.x; w.pz = this.pos.z + fz * w.z - rz * w.x; w.y = this.gnd(w.px, w.pz, w); gy += w.y / 4; }
    const h = this.wh, gF = (h[0].y + h[1].y) / 2, gR = (h[2].y + h[3].y) / 2, gLf = (h[0].y + h[2].y) / 2, gRt = (h[1].y + h[3].y) / 2, slopeF = (gF - gR) / WB, slopeR = (gRt - gLf) / TW;
    this.vy -= 9.81 * dt; const ny = this.pos.y + this.vy * dt; let ground = false; if (ny <= gy + .015) { if (this.vy < -3.5) this.events.push(['land', -this.vy]); ground = true; const vg = (gy - this.pos.y) / dt; this.vh += clamp(vg - this.vy, 0, 6) * -.05; this.vy = vg > this.vy ? clamp(vg, -30, 12) : this.vy; this.pos.y = gy; if (this.vy > 0 && slopeF * vF < this.vy) this.vy = Math.max(slopeF * vF, 0); } else this.pos.y = ny; this.air = ground ? 0 : this.air + dt;
    // direksiyon: hıza duyarlı sınır + karşı direksiyon yardımı
    const slip = sp > 4 ? Math.atan2(vR, Math.max(vF, .1)) : 0; this.slipAng = slip; const mu0 = MU(this.wet), lim = steerLim(sp, this.wet); let tgt = -I.steer * lim; if (this.assist) { tgt += clamp(-slip, -.5, .5) * .55 * sstep(6, 14, sp) * sstep(.09, .24, Math.abs(slip)); } tgt = clamp(tgt, -.61, .61); const rate = I.rate || lerp(1.25, .55, sstep(8, 45, sp)) * (Math.abs(tgt) < Math.abs(this.steerA) || tgt * this.steerA < 0 ? 1.7 : 1); this.steerA += clamp(tgt - this.steerA, -dt * rate, dt * rate);
    { const t = Math.tan(this.steerA); h[0].st = Math.atan(t / (1 - t * TW / 2 / WB)); h[1].st = Math.atan(t / (1 + t * TW / 2 / WB)); } // Ackermann: iç ön teker daha çok döner; arka tekerler hep düz
    // motor / vites
    const rwR = (h[2].w + h[3].w) / 2, awd = .30; let rev = vF < 1.5 && I.brk > .1 && I.thr < .1; if (this.gear === -1 && (I.thr > .1 || (!rev && vF > -.3 && I.brk < .1))) this.gear = 1; if (rev && vF < .6 && this.gear !== -1) this.gear = -1;
    const ratio = this.gear > 0 ? GEARS[this.gear] * FINAL : 0; let thr = I.thr, brk = I.brk; if (this.hold) { this.gear = 1; this.vx = this.vz = this.r = 0; } if (this.gear === -1) { thr = I.brk; brk = I.thr; }
    const R2 = this.gear === -1 ? -3.4 * FINAL : ratio; const wrpm = Math.abs(rwR * R2) * 9.549; this.rpm = damp(this.rpm, Math.max(IDLE + thr * 2600 * (sp < 4 ? 1 : 0), Math.min(wrpm, RED + 150)), 28, dt);
    if (this.gear > 0) { this.shiftT -= dt; if (this.man) { const go = d => { this.gear += d; this.shiftT = .05; this.pop = .08; this.events.push(['shift', d]); }; if (I.up && this.gear < 7) go(1); else if (I.dn && this.gear > 1 && Math.abs(rwR) * GEARS[this.gear - 1] * FINAL * 9.549 < RED + 300) go(-1); I.up = I.dn = false; } else if (this.shiftT < -.18 && ground) { if (wrpm > RED - 250 && this.gear < 7) { this.gear++; this.shiftT = .055; this.pop = .09; this.events.push(['shift', 1]); } else if (this.gear > 1) { const dn = Math.abs(rwR) * GEARS[this.gear - 1] * FINAL * 9.549; if (dn < 6700 && wrpm < (brk > .2 ? 6100 : 4700)) { this.gear--; this.shiftT = .045; if (brk > .2) this.pop = .07; this.events.push(['shift', -1]); } } } }
    this.pop -= dt; let eng = this.shiftT > 0 ? 0 : torque(Math.max(wrpm, 2600)) * thr * this.pw; if (wrpm > RED + 80) eng = 0; this.nitroOn = I.nitro && this.nitro > 0 && thr > .3 && this.gear > 0; if (this.nitroOn) { this.nitro = Math.max(0, this.nitro - dt * .24); eng *= 1.5; }
    eng -= (1 - thr) * 55 * Math.min(1, wrpm / 5000) * Math.sign(rwR * R2); let Tq = eng * R2 * .9; if (this.gear === -1) Tq = eng * -3.4 * FINAL * .9;
    // yükler
    const vk = sp * sp, down = vk * 1.05, W = MASS * 9.81 + down, trL = MASS * this.ax * HCG / WB, trS = MASS * this.ay * HCG / TW; const Nf = (MASS * 9.81 * LR / WB + down * (1-.62) - trL) / 2, Nr = (MASS * 9.81 * LF / WB + down * .62 + trL) / 2; h[0].N = Nf + trS * .52; h[1].N = Nf - trS * .52; h[2].N = Nr + trS * .48; h[3].N = Nr - trS * .48; // ay>0 sağa ivme -> sol teker yüklenir
    let FX = 0, FZ = 0, MZ = 0, maxS = 0; const hbOn = I.hb && vF > 0; let tcCut = 1; if (!hbOn) { const s = Math.max(h[2].sx, h[3].sx, h[0].sx, h[1].sx); tcCut = this.assist ? clamp(1 - (s - .10) * 7, .12, 1) : clamp(1 - (s - .25) * 3, .3, 1); if (Math.abs(slip) > .12) tcCut *= .92; }
    for (let i = 0; i < 4; i++) {
      const w = h[i], front = i < 2, N = ground ? Math.max(w.N, 60) : 0, st = w.st, c = Math.cos(st), s = Math.sin(st); // yerel hız
      const vf = vF + this.r * -w.x, vr = vR - this.r * w.z; // r>0: sola dönüş (yaw artışı) ; sol teker (x>0) yavaşlar
      const vx = vf * c - vr * s, vy = vr * c + vf * s; // teker eksenleri: +st sola
      const surfMu = w.surf === 0 ? 1 : w.surf === 1 ? .93 : w.surf === 2 ? .56 : .48, mu = mu0 * surfMu * (front ? 1 : 1.14) * lerp(1.06, .93, clamp(N / 9000)); const den = Math.max(Math.abs(vx), 3.2);
      let sx = (w.w * WR - vx) / den; const sT = -Math.atan2(vy, Math.max(Math.abs(vx), 1.2)); w.al += (sT - w.al) * (1 - Math.exp(-dt * Math.max(Math.abs(vx), 4) / (front ? .42 : .34))); let sy = w.al; /* yanal kuvvet lastik esnedikçe kurulur */ w.sx = sx; w.sy = sy; const px = .115, py = front ? .145 : .125, rho = Math.hypot(sx / px, sy / py); const cur = rho < 1e-4 ? 1.65 : (rho < 1 ? Math.sin(1.5708 * Math.pow(rho, .86)) : Math.max(.80, 1 - .11 * (rho - 1) + .012 * (rho - 1) ** 2 * (rho < 4 ? 1 : 0))) / rho;
      let Fx = mu * N * cur * sx / px, Fy = mu * N * cur * sy / py; if (hbOn && !front) { Fy *= .62; } if (sp < 1.2) Fy *= .5;
      // tekerlek dönüşü (yarı örtük)
      let T = Tq * (front ? awd : 1 - awd) / 2 * tcCut, B = 0; const bT = brk * (front ? 3700 : 2250); let bk = bT; if (sx < -.11 && sp > 4) bk *= clamp(1 - (-sx - .11) * 9, .12, 1); if (hbOn && !front) bk = 5200; const Iw = front ? 1.6 : 1.8 + (this.gear > 0 ? .012 * ratio * ratio : .4), k = WR * WR * mu * N * cur / px / den; w.w += dt * (T - Fx * WR) / (Iw + dt * k); B = dt * bk / (Iw + dt * k); if (Math.abs(w.w) <= B) w.w = 0; else w.w -= Math.sign(w.w) * B;
      const drag = w.surf > 1 ? N * (w.surf === 3 ? .16 : .045) * clamp(vf / 4, -1, 1) : 0; const wf = Fx * c + Fy * s - drag, wr = -Fx * s + Fy * c; // gövde ekseni
      FX += wf; FZ += wr; MZ -= wr * w.z + wf * w.x; w.slip = ground ? clamp((rho - 1.05) * .7) * clamp(sp / 5) : 0; w.fx = Fx; maxS = Math.max(maxS, w.slip);
    }
    // sürükleme + slipstream + eğim
    const dr = .60 * (1 - (this.draft || 0) * .36) * sp; FX -= dr * vF + 95 * clamp(vF, -1, 1); FZ -= dr * vR; if (ground) { FX -= MASS * 9.81 * slopeF; FZ -= MASS * 9.81 * slopeR; }
    const af = FX / MASS, ar = FZ / MASS; this.ax = damp(this.ax, af, 14, dt); this.ay = damp(this.ay, ar, 14, dt); this.vx += (fx * af + rx * ar) * dt; this.vz += (fz * af + rz * ar) * dt; this.r += MZ / IZ * dt;
    if (this.assist && ground && !hbOn) { const want = clamp(vF * Math.tan(this.steerA) / WB, -mu0 * 9.81 / Math.max(sp, 3), mu0 * 9.81 / Math.max(sp, 3)); const sR = Math.abs(Math.atan2(vR + this.r * LR, Math.max(vF, 3))); if (sR > .10) this.r += (want - this.r) * clamp((sR - .10) * 9) * 2.4 * dt; } this.r *= 1 - .12 * dt;
    if (sp < .7 && thr < .05 && Math.abs(vF) < .7) { const q = Math.exp(-9 * dt); this.vx *= q; this.vz *= q; this.r *= q; if (brk > .1 && this.gear !== -1) h.forEach(w => w.w = 0); }
    if (sp < 6 && !hbOn && maxS < .3) { const q = (1 - Math.exp(-14 * dt)) * (1 - sstep(2.5, 6, sp)), f1 = this.vx * fx + this.vz * fz, r1 = this.vx * rx + this.vz * rz, rr = f1 * Math.tan(this.steerA) / WB, d = (-rr * LR - r1) * q; this.r = lerp(this.r, rr, q); this.vx += rx * d; this.vz += rz * d; }
    this.pos.x += this.vx * dt; this.pos.z += this.vz * dt; this.yaw = wrapPi(this.yaw + this.r * dt); this.walls(dt);
    this.thr = thr; this.brk = brk; this.hb = hbOn; this.maxSlip = maxS; this.heat = clamp(this.heat + dt * (brk * sp * .0095 - this.heat * .32));
    const dA = Math.abs(slip); this.drift = dA > .16 && sp > 11 && ground ? this.drift + dt * dA * sp * .5 : Math.max(0, this.drift - dt * 14); this.nitro = clamp(this.nitro + dt * (.012 + (dA > .16 && sp > 11 ? .075 * Math.min(dA * 3, 1.4) : 0) + (this.draft || 0) * .05) * (this.nitroOn ? 0 : 1));
    // gövde yayları
    const tp = clamp(-this.ax * .0040, -.055, .05), tr2 = clamp(-this.ay * .0052, -.075, .075); this.vp += ((tp - this.pitch) * 150 - this.vp * 15) * dt; this.pitch += this.vp * dt; this.vr += ((tr2 - this.roll) * 140 - this.vr * 14) * dt; this.roll += this.vr * dt; const bump = (h[0].surf + h[1].surf + h[2].surf + h[3].surf) ? (Math.random() - .5) * Math.min(sp, 40) * .05 * (Math.max(h[0].surf, h[1].surf, h[2].surf, h[3].surf) > 1 ? 1.6 : 1.1) : (Math.random() - .5) * sp * .0045; this.vh += ((-down * 1.1e-6 - this.heave) * 320 - this.vh * 20) * dt + bump * dt * 14; this.heave = clamp(this.heave + this.vh * dt, -.055, .05);
    this.sl = [slopeF, slopeR]; this.gy = gy; this.ground = ground; this.orient(dt);
  }
  orient(dt) {
    const f = V3(Math.sin(this.yaw), 0, Math.cos(this.yaw)), r = V3(-Math.cos(this.yaw), 0, Math.sin(this.yaw)), s = this.sl || [this.tr.slope[this.L.i] || 0, 0]; const n = r.clone().setY(s[1]).cross(f.clone().setY(s[0])).normalize(); if (!dt) this.up.copy(n); else if (this.ground) this.up.lerp(n, 1 - Math.exp(-22 * dt)).normalize();
    const x = V3().crossVectors(this.up, f).normalize(), z = V3().crossVectors(x, this.up); this.quat.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, this.up, z)); if (this.sl) this.wh.forEach((w, i) => { const e = (this.up.y ? -(this.up.x * (w.px - this.pos.x) + this.up.z * (w.pz - this.pos.z)) / this.up.y : 0) + this.pos.y; this.wy[i] = damp(this.wy[i], clamp(w.y - e - (this.air > .05 ? .1 : 0), -.1, .1), 40, dt || 1); });
  }
  impulse(px, pz, jx, jz) { this.vx += jx / MASS; this.vz += jz / MASS; this.r += ((pz) * jx - (px) * jz) / IZ; }
  walls() {
    const L = this.L, sY = Math.sin(this.yaw), cY = Math.cos(this.yaw); this.wall = 0;
    for (const [a, b] of [[1.0, 2.2], [-1.0, 2.2], [1.0, -1.85], [-1.0, -1.85]]) {
      const ox = sY * b + cY * a, oz = cY * b - sY * a; this.tr.locate(this.pos.x + ox, this.pos.z + oz, L.i, this._w || (this._w = {})); const Q = this._w, lim = Q.l < 0 ? Q.bl : Q.br, pen = Math.abs(Q.l) - lim + .08; if (pen <= 0) continue;
      const s = Math.sign(Q.l), nx = Q.tz * s, nz = -Q.tx * s; this.pos.x += nx * pen; this.pos.z += nz * pen; const vx = this.vx + this.r * oz, vz = this.vz - this.r * ox, vn = vx * nx + vz * nz; if (vn >= 0) continue; const rn = oz * nx - ox * nz, k = 1 / (1 / MASS + rn * rn / IZ), j = -(1.22) * vn * k, vt = vx * Q.tx + vz * Q.tz, rt = oz * Q.tx - ox * Q.tz, kt = 1 / (1 / MASS + rt * rt / IZ), jt = clamp(-vt * kt, -.16 * j, .16 * j);
      this.impulse(ox, oz, nx * j + Q.tx * jt, nz * j + Q.tz * jt); this.wall = Math.max(this.wall, -vn); this.wp = [this.pos.x + ox, this.pos.y + .45, this.pos.z + oz, Q.tx * Math.sign(vt), Q.tz * Math.sign(vt), nx, nz]; if (-vn > 1.2) this.events.push(['hit', -vn, ...this.wp]); else if (Math.abs(vt) > 4) this.scrape = .12;
    } this.scrape = Math.max(0, (this.scrape || 0) - .004);
  }
  static collide(A, B) {
    const dx = B.pos.x - A.pos.x, dz = B.pos.z - A.pos.z; if (dx * dx + dz * dz > 30 || Math.abs(A.pos.y - B.pos.y) > 2) return; const sa = Math.sin(A.yaw), ca = Math.cos(A.yaw), sb = Math.sin(B.yaw), cb = Math.cos(B.yaw), R = 1.0; let best = null;
    for (const a of [1.25, .1, -1.0]) for (const b of [1.25, .1, -1.0]) { const ax = A.pos.x + sa * a, az = A.pos.z + ca * a, bx = B.pos.x + sb * b, bz = B.pos.z + cb * b, ex = bx - ax, ez = bz - az, d = Math.hypot(ex, ez); const p = 2 * R + .02 - d; if (p > 0 && (!best || p > best.p)) best = { p, nx: ex / (d || 1), nz: ez / (d || 1), x: (ax + bx) / 2, z: (az + bz) / 2 }; }
    if (!best) return; const { p, nx, nz, x, z } = best; A.pos.x -= nx * p / 2; A.pos.z -= nz * p / 2; B.pos.x += nx * p / 2; B.pos.z += nz * p / 2; const ax = x - A.pos.x, az = z - A.pos.z, bx = x - B.pos.x, bz = z - B.pos.z; const rv = (B.vx + B.r * bz - A.vx - A.r * az) * nx + (B.vz - B.r * bx - A.vz + A.r * ax) * nz; if (rv >= 0) return; const ra = az * nx - ax * nz, rb = bz * nx - bx * nz, j = -1.25 * rv / (2 / MASS + (ra * ra + rb * rb) / IZ * .55); A.impulse(ax * .55, az * .55, -nx * j, -nz * j); B.impulse(bx * .55, bz * .55, nx * j, nz * j);
    if (-rv > 1) { const e = ['hit', -rv * .8, x, A.pos.y + .5, z, sa, ca, nx, nz]; A.events.push(e); B.events.push(e); }
  }
};
// --- Yapay zekâ sürücü ---
G.AI = class {
  constructor(car, o) { this.car = car; this.off = 0; this.skill = o.skill; this.agg = o.agg; this.seed = o.seed; this.stuck = 0; this.t = 0; car.inp.rate = 3.2; this.lineB = (o.seed % 1 - .5) * .8; }
  update(dt, cars, player, mode) {
    const c = this.car, tr = c.tr, L = c.L, n = tr.n, sp = c.sp, I = c.inp; this.t += dt; const ds = tr.len / n; let want = this.lineB, slow = 1e9;
    // önündekiler
    c.draft = 0; for (const o of cars) { if (o === c) continue; let g = o.L.s - L.s; g -= tr.len * Math.round(g / tr.len); if (g > -5 && g < 7 + sp * .75) { const dl = o.L.l - L.l; if (g > 3 && Math.abs(dl) < 1.6 && g < 32) c.draft = Math.max(c.draft, 1 - g / 32); if (Math.abs(dl) < 2.9 || g < 6) { const cl = sp - o.sp; if (g > 4 && (cl > -.5 || g < 12)) { const side = o.L.l > 0.2 ? -1 : o.L.l < -.2 ? 1 : (this.seed * 10 | 0) % 2 ? 1 : -1; const tg = clamp(o.L.l + side * 2.9, -5.3, 5.3), li = tr.line[tr.W(L.i + 8)]; want = tg - li; if (Math.abs(dl) < 1.9 && g < 5.5 + Math.max(0, cl) * .9) slow = Math.min(slow, o.sp + (g - 6.5) * .6); } else if (g <= 4.5 && g > -4.5) { const li = tr.line[tr.W(L.i + 6)]; want = clamp(L.l + (dl > 0 ? -1 : 1) * Math.max(0, 2.7 - Math.abs(dl)) * 1.4, -5.4, 5.4) - li; } } } }
    this.off = damp(this.off, want, 2.2, dt); const ld = 7 + sp * .44, k = tr.W(L.i + Math.round(ld / ds)), l = clamp(tr.line[k] + this.off, -5.6, 5.6), tx = tr.x[k] - tr.tz[k] * l, tz = tr.z[k] + tr.tx[k] * l, dx = tx - c.pos.x, dz = tz - c.pos.z, al = wrapPi(Math.atan2(dx, dz) - c.yaw), D = Math.hypot(dx, dz); const de = Math.atan2(2 * WB * Math.sin(al), D) * 1.12; const lim = steerLim(sp, c.wet); I.steer = clamp(-de / lim, -1, 1);
    const grip = lerp(.98, .845, c.wet); let vt = 99; for (let q = 0; q < 5; q++) vt = Math.min(vt, tr.v[tr.W(L.i + Math.round((2 + sp * .12 * q) / ds))]); let g = 0; if (player && mode === 'race') { let d = player.prog - c.prog; g = clamp(d / 350, -.055, .06); } vt *= (this.skill + g) * grip * (1 + Math.sin(this.t * .31 + this.seed * 9) * .012); const lat = Math.abs(L.l - tr.line[L.i]); if (lat > 2.5) vt *= 1 - (lat - 2.5) * .012; vt = Math.min(vt, slow); const e = vt - sp; I.thr = e > 0 ? clamp(e * .6 + .15) : 0; I.brk = e < -.8 ? clamp(-e * .22) : 0; if (Math.abs(c.slipAng) > .14) I.thr *= .5; I.nitro = this.agg > .5 && c.nitro > .7 && Math.abs(tr.k[tr.W(L.i + 40)]) < .003 && e > 4 || (c.nitroOn && c.nitro > .1 && e > 2);
    if (sp < 2 && mode !== 'wait') this.stuck += dt; else this.stuck = Math.max(0, this.stuck - dt * 2); if (this.stuck > 3) { this.stuck = 0; c.place(L.s + 4, clamp(L.l, -4, 4)); }
  }
};
