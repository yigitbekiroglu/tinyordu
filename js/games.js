// İki oyun: Uç (fındık topla) ve Yarış (sahil yolu turu).
import * as THREE from 'three';
import { W, H, LL, hash, clamp, lerp } from './world.js';
import { GB, hex, rect } from './geo.js';
import { modelMat } from './mat.js';
import { V, scene, add, centerOn, project } from './view.js';
import { inst, place, carGeo, gliderGeo, setLife } from './life.js';
export const G = { mode: null, keys: {}, on: {} };
const I = [1, 1, 1, 1], emit = (k, ...a) => G.on[k]?.(...a), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
function planeGeo() { const g = new GB(true), b = (x, y, z, w, h, d, c) => g.box(x, y, z, w, h, d, 1, 0, c, 3, c), w = [.97, .97, .95, 0]; b(0, -.7, 0, 5, 1.4, 1.3, I); b(3, -.55, 0, 1.4, 1.1, 1.1, w); b(-3.4, -.35, 0, 2.2, .8, .8, I); b(.3, .7, 0, 1.9, .7, 1, [.16, .24, .36, 0]); b(.6, .25, 0, 1.9, .22, 11, w); for (const s of [-1, 1]) b(.6, .27, s * 4.6, 1.92, .22, 1.8, I); b(-4.1, .1, 0, 1.1, .16, 4, w); b(-4.2, .2, 0, 1, 1.7, .18, I); b(1.4, -1.5, .9, .7, .7, .25, [.1, .1, .1, 0]); b(1.4, -1.5, -.9, .7, .7, .25, [.1, .1, .1, 0]); return g.build(); }
function propGeo() { const g = new GB(true); g.box(3.85, -.12, 0, .12, .24, 3.4, 1, 0, [.15, .13, .13, 0]); g.box(3.9, -.2, 0, .3, .4, .4, 1, 0, [.95, .8, .3, 0]); return g.build(); }
function nutGeo() { const g = new GB(true), S = 12, prof = [[0, -2.6], [1.7, -2.1], [2.5, -.8], [2.55, .5], [1.9, 1.7], [.8, 2.5], [0, 2.9]]; for (let j = 0; j < 6; j++) for (let i = 0; i < S; i++) { const a = i / S * 6.283, b = (i + 1) / S * 6.283, m = (a + b) / 2, [r0, y0] = prof[j], [r1, y1] = prof[j + 1], c = j < 2 ? [.86, .70, .48, .5] : i % 2 ? [.66, .38, .19, .5] : [.74, .45, .23, .5]; const n = [Math.cos(m) * (y1 - y0), r0 - r1, Math.sin(m) * (y1 - y0)], l = Math.hypot(...n); g.quad([Math.cos(a) * r0, y0, Math.sin(a) * r0], [Math.cos(b) * r0, y0, Math.sin(b) * r0], [Math.cos(b) * r1, y1, Math.sin(b) * r1], [Math.cos(a) * r1, y1, Math.sin(a) * r1], n.map(v => v / l), c); } g.under = 1; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, P = (r, y, d) => [Math.cos(a + d) * r, y, Math.sin(a + d) * r]; g.tri(P(1.2, -2.7, -.35), P(1.2, -2.7, .35), P(3.3, .4 + (i % 2) * .8, 0), i % 2 ? [.45, .66, .24, 0] : [.55, .77, .31, 0]); } return g.build(); }
let pl, prop, gli, nuts, cars, mark, blocks, cones; const F = {}, R = {};
// ---------- UÇUŞ
const SPOTS = [[37.88482, 40.98434], [37.87519, 40.99196], [37.88011, 40.98706], [37.8574, 40.9896], [37.924, 40.9821], [37.8964, 40.9806], [37.8823, 40.9841], [37.8691, 40.9877], [37.8762, 40.991], [37.8993, 40.9846], [37.9141, 40.9848], [37.9178, 40.9849], [37.938, 40.984], [37.932, 40.977], [37.8892, 40.978], [37.888, 40.9665], [37.9034, 40.9712], [37.8786, 40.9808], [37.8632, 40.9945], [37.8497, 40.9948], [37.8585, 40.976], [37.8758, 40.9963], [37.8905, 40.9875], [37.908, 40.9775], [37.9205, 40.9735]];
export const NUTS = SPOTS.length;
export function initGames() {
  pl = add(planeGeo(), modelMat); prop = add(propGeo(), modelMat); for (const m of [pl, prop]) { m.visible = false; m.frustumCulled = false; }
  gli = inst(gliderGeo(), 1); gli.setColorAt(0, new THREE.Color(.45, .22, .62)); gli.visible = false; pl.geometry.attributes.aC.needsUpdate = true;
  nuts = inst(nutGeo(), NUTS); nuts.visible = false; F.n = SPOTS.map(q => { const [x, z] = LL(...q); return { x, z, y: H(x, z) + 48, got: false }; });
  cars = inst(carGeo(true), 4); cars.visible = false;['#6f3fb0', '#e0483a', '#f2b632', '#2f86c9'].forEach((c, i) => cars.setColorAt(i, new THREE.Color(...hex(c))));
  track();
}
const tintPlane = () => { const a = pl.geometry.attributes.aC, c = hex('#7a3fc0'); for (let i = 0; i < a.count; i++) if (a.getW(i) > .9) a.setXYZW(i, c[0], c[1], c[2], .5); a.needsUpdate = true; };
export function startFly(kind = 'plane') {
  stop(true); if (!F.tinted) { tintPlane(); F.tinted = 1; } G.mode = 'fly'; F.save = [V.px, V.x, V.z]; const [x, z] = V.f ? [V.f.x, V.f.z] : [0, 0]; Object.assign(F, { kind, x, z, y: H(x, z) + 70, yaw: .4, v: 0, sp: 1, bank: 0, tr: 0, tk: null, t: 0, cnt: 0, done: false }); F.n.forEach(n => n.got = false); nuts.visible = true; V.px = .34; emit('start', 'fly'); emit('nuts', 0);
}
export const setKind = k => { F.kind = k; }; export const kind = () => F.kind || 'plane';
export function trick(k) { if (G.mode == 'fly' && !F.tk) { F.tk = k; F.tr = 0; } }
function fly(dt) {
  const k = G.keys, pg = F.kind == 'glider', turn = (k.l ? 1 : 0) - (k.r ? 1 : 0); F.sp = clamp(F.sp + ((k.u ? 1 : 0) - (k.d ? 1 : 0)) * dt * .9, .55, 2.6); const vmax = (pg ? 24 : 46) * F.sp * (k.b ? 1.6 : 1); F.v = lerp(F.v, vmax, Math.min(1, dt * 1.6)); F.bank = lerp(F.bank, turn, Math.min(1, dt * 5)); F.yaw += F.bank * dt * (pg ? 1.25 : 1.55);
  const fx = Math.cos(F.yaw), fz = -Math.sin(F.yaw); F.x += fx * F.v * dt; F.z += fz * F.v * dt; const m = 60; if (F.x < W.x0 + m || F.x > W.x1 - m || F.z < W.z0 + m || F.z > W.z1 - m) { const to = Math.atan2(-((W.z0 + W.z1) / 2 - F.z), (W.x0 + W.x1) / 2 - F.x); F.yaw += wrap(to - F.yaw) * dt * 3; F.x = clamp(F.x, W.x0, W.x1); F.z = clamp(F.z, W.z0, W.z1); }
  let g = H(F.x, F.z); for (const s of [40, 90, 150, 220]) g = Math.max(g, H(F.x + fx * s, F.z + fz * s) - s * .12); F.y = lerp(F.y, g + 52, Math.min(1, dt * 1.5)); F.y = Math.max(F.y, H(F.x, F.z) + 26); let roll = -F.bank * .75, pitch = 0, y = F.y;
  if (F.tk) { F.tr += dt / (F.tk == 'roll' ? .8 : 1.5); if (F.tr >= 1) { F.tk = null; F.tr = 0; } else if (F.tk == 'roll') roll += F.tr * 6.283; else { pitch = F.tr * 6.283; y += (1 - Math.cos(pitch)) * 14; } }
  pl.visible = prop.visible = !pg; gli.visible = pg; if (pg) { place(gli, 0, F.x, y, F.z, F.yaw, F.tk == 'roll' ? roll : F.bank * -.55, pitch, 1.9); gli.instanceMatrix.needsUpdate = true; } else { E.set(roll, F.yaw, pitch, 'YZX'); pl.matrix.compose(P.set(F.x, y, F.z), Q.setFromEuler(E), S.setScalar(2.3)); prop.matrix.copy(pl.matrix).multiply(M.makeRotationX(F.t * 30)); }
  F.t += dt; G.at = [F.x, F.z]; centerOn(F.x, F.y, F.z); V.moving = true; let best = null, bd = 1e9; F.n.forEach((n, i) => { const d = Math.hypot(n.x - F.x, n.z - F.z); if (!n.got && d < 30) { n.got = true; F.cnt++; emit('nuts', F.cnt); emit('blip', 1); if (F.cnt == NUTS) { F.done = true; emit('flywin', F.t); } } if (!n.got && d < bd) { bd = d; best = n; } const s = n.got ? 0.0001 : 2.5; place(nuts, i, n.x, n.y + Math.sin(F.t * 2 + i) * 2, n.z, F.t * 1.5 + i, .3, .25, s); }); nuts.instanceMatrix.needsUpdate = true;
  emit('flyhud', { t: F.t, sp: F.v * 3.6, alt: F.y, best: best && [...project(best.x, best.y, best.z), bd] });
}
const E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), M = new THREE.Matrix4();
// ---------- YARIŞ
function track() {
  let p = W.race.slice(); const n0 = p.length, o = []; let acc = 0; for (let i = 0; i < n0; i++) { const a = p[i], b = p[(i + 1) % n0], l = Math.hypot(b[0] - a[0], b[1] - a[1]); while (acc < l) { o.push([lerp(a[0], b[0], acc / l), lerp(a[1], b[1], acc / l)]); acc += 4; } acc -= l; }
  p = o; for (let k = 0; k < 7; k++) p = p.map((q, i) => { const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length]; return [(a[0] + q[0] * 2 + b[0]) / 4, (a[1] + q[1] * 2 + b[1]) / 4]; }); const N = p.length;
  R.p = p; R.N = N; R.d = p.map((q, i) => { const b = p[(i + 1) % N], l = Math.hypot(b[0] - q[0], b[1] - q[1]) || 1; return [(b[0] - q[0]) / l, (b[1] - q[1]) / l]; }); R.k = p.map((_, i) => { const a = R.d[(i + N - 3) % N], b = R.d[(i + 3) % N]; return (a[0] * b[1] - a[1] * b[0]) / 24; }); R.len = N * 4;
  const g = new GB(true); g.flat([[-1.6, -1.4], [0, -1.4], [1.6, 0], [0, 1.4], [-1.6, 1.4], [0, 0]], 0, [1, .82, .25, 0]); mark = inst(g.build(), Math.floor(N / 12)); for (let i = 0; i < mark.count; i++) { const j = i * 12, q = p[j], d = R.d[j]; place(mark, i, q[0], H(...q) + .35, q[1], Math.atan2(-d[1], d[0])); } mark.visible = false; mark.userData.noShadow = true;
  const L = []; for (let i = 0; i < N; i++) { let k = 0; for (let j = -5; j < 6; j++) k = Math.max(k, Math.abs(R.k[(i + j + N) % N])); if (k > .011) for (const s of [-1, 1]) L.push([p[i][0] - R.d[i][1] * s * 8, p[i][1] + R.d[i][0] * s * 8, Math.atan2(-R.d[i][1], R.d[i][0]), i % 2]); }
  const b = new GB(true); b.box(0, 0, 0, 3.7, 1, .7, 1, 0, I, 3, I); blocks = inst(b.build(), Math.max(1, L.length)); L.forEach((q, i) => { place(blocks, i, q[0], H(q[0], q[1]), q[1], q[2]); blocks.setColorAt(i, q[3] ? new THREE.Color(.9, .2, .18) : new THREE.Color(1, 1, 1)); }); blocks.visible = false;
  const c = new GB(true), q = p[0], d = R.d[0], y = H(...q); for (let i = 0; i < 16; i++) for (let j = 0; j < 3; j++) { const u = (i - 7.5) * .95, v = j * .95; c.flat(rect(q[0] + d[0] * v - d[1] * u, q[1] + d[1] * v + d[0] * u, .95, .95, d[0], d[1]), y + .3, (i + j) % 2 ? [1, 1, 1, 0] : [.1, .1, .12, 0]); } for (const s of [-1, 1]) c.cyl(q[0] - d[1] * 8.4 * s, q[1] + d[0] * 8.4 * s, y, y + 8, .3, .3, [.9, .9, .92, 0], 3, 6); for (let i = 0; i < 18; i++) for (let j = 0; j < 2; j++) c.box(q[0] - d[1] * (i - 8.5) * .95, y + 6 + j, q[1] + d[0] * (i - 8.5) * .95, .3, 1, .95, d[0], d[1], (i + j) % 2 ? [1, 1, 1, 0] : [.42, .2, .62, 0]); cones = add(c.build(), modelMat); cones.visible = false;
}
export function startRace() {
  stop(true); G.mode = 'race'; const n = R.N, g = (i, back, lat) => { const j = (n - back) % n, q = R.p[j], d = R.d[j]; return { x: q[0] - d[1] * lat, z: q[1] + d[0] * lat, yaw: Math.atan2(-d[1], d[0]), i: j, s: -back, v: 0, lat, vx: 0, vz: 0 }; }; R.c = [g(0, 8, 2), g(1, 5, -2), g(2, 5, 2), g(3, 8, -2)]; R.t = -3.4; R.wrong = false; R.last = 9; for (const m of [cars, mark, blocks, cones]) m.visible = true; setLife(true, false); V.px = .2; emit('start', 'race');
}
function race(dt) {
  R.t += dt; const n = R.N, go = R.t >= 0, cd = Math.ceil(-R.t); if (cd != R.last && cd >= 0 && cd < 4) { emit('count', cd); R.last = cd; } const me = R.c[0], k = G.keys;
  R.c.forEach((c, id) => {
    if (go) if (id && !(c.fin)) { let cv = 0; for (let j = 2; j < 16; j += 2) cv = Math.max(cv, Math.abs(R.k[(c.i + j) % n])); const gap = me.s - c.s, tv = Math.min(37 + id * 1.4 + clamp(gap * .06, -5, 6), 1.9 / Math.sqrt(cv * .16 + .0011)); c.v = lerp(c.v, Math.max(9, tv), dt * (tv < c.v ? 3 : .55)); c.sf = (c.sf ?? c.s) + c.v * dt / 4; const f = ((c.sf % n) + n) % n, a = Math.floor(f), b = (a + 1) % n, t = f - a, d = R.d[a]; let lt = [0, -2.6, 2.6, 0][id] + Math.sin(c.sf * .02 + id) * .8; c.lat = lerp(c.lat, lt, dt); const x = lerp(R.p[a][0], R.p[b][0], t) - d[1] * c.lat, z = lerp(R.p[a][1], R.p[b][1], t) + d[0] * c.lat, y = Math.atan2(-d[1], d[0]); c.yaw += wrap(y - c.yaw) * Math.min(1, dt * 7); c.x = x; c.z = z; c.i = a; c.s = c.sf; if (c.s >= n) { c.fin = R.t; } }
      else if (!id) {
        const st = (k.l ? 1 : 0) - (k.r ? 1 : 0), th = c.fin ? 0 : k.u ? 1 : 0, br = k.d || c.fin; const q = R.p[c.i], d = R.d[c.i]; let lat = -(c.x - q[0]) * d[1] + (c.z - q[1]) * d[0]; const off = Math.abs(lat) > 8.2, mx = off ? 15 : 45; c.v += (th * (c.v < mx ? 13 * (1 - c.v / (mx * 1.12)) : -9) - (br ? (c.v > 0 ? 26 : c.fin ? 0 : 7) : 0) - (th ? 0 : 3.2) * Math.sign(c.v) - (k.b ? 8 : 0)) * dt; if (Math.abs(c.v) < .3 && !th && !br) c.v = 0; c.v = clamp(c.v, k.d && !c.fin ? -8 : 0, 60);
        const sr = clamp(Math.abs(c.v) / 9, 0, 1) * (k.b ? 2.5 : 1.75) / (1 + Math.max(0, c.v - 20) * .022); c.yaw += st * sr * dt * (c.v < 0 ? -1 : 1); c.sl = lerp(c.sl || 0, st * clamp(c.v / 45, 0, 1) * (k.b ? .5 : .13), dt * 5); const g = k.b ? 2.6 : 8, tx = Math.cos(c.yaw) * c.v, tz = -Math.sin(c.yaw) * c.v; c.vx = lerp(c.vx, tx, Math.min(1, dt * g)); c.vz = lerp(c.vz, tz, Math.min(1, dt * g)); c.x += c.vx * dt; c.z += c.vz * dt;
        let b = c.i, bd = 1e9; for (let j = -6; j < 16; j++) { const m = (c.i + j + n) % n, e = Math.hypot(c.x - R.p[m][0], c.z - R.p[m][1]); if (e < bd) { bd = e; b = m; } } let ds = b - c.i; if (ds > n / 2) ds -= n; if (ds < -n / 2) ds += n; c.s += ds; c.i = b; { const q = R.p[b], d = R.d[b]; lat = -(c.x - q[0]) * d[1] + (c.z - q[1]) * d[0]; if (Math.abs(lat) > 12.5) { const e = lat - Math.sign(lat) * 12.5; c.x += d[1] * e; c.z -= d[0] * e; c.v *= .96; } R.wrong = (Math.cos(c.yaw) * d[0] - Math.sin(c.yaw) * d[1]) < -.5 && c.v > 3; }
        for (let o = 1; o < 4; o++) { const e = R.c[o], dx = c.x - e.x, dz = c.z - e.z, l = Math.hypot(dx, dz); if (l < 3.1 && l > .01) { c.x += dx / l * (3.1 - l); c.z += dz / l * (3.1 - l); c.v *= .985; e.v *= .97; } }
        if (c.s >= n && !c.fin) { c.fin = R.t; const pos = 1 + R.c.filter((o, i) => i && o.fin && o.fin < c.fin).length; c.pos = pos; emit('racewin', pos, c.fin); }
      }
    const y = H(c.x, c.z), f = [Math.cos(c.yaw), -Math.sin(c.yaw)]; place(cars, id, c.x, y + .12, c.z, c.yaw + (c.sl || 0), 0, Math.atan2(H(c.x + f[0] * 2, c.z + f[1] * 2) - H(c.x - f[0] * 2, c.z - f[1] * 2), 4), 1.35);
  });
  cars.instanceMatrix.needsUpdate = true; const la = me.v * .55; R.cx = lerp(R.cx ?? me.x, me.x + Math.cos(me.yaw) * la, Math.min(1, dt * 3)); R.cz = lerp(R.cz ?? me.z, me.z - Math.sin(me.yaw) * la, Math.min(1, dt * 3)); if (!go) { R.cx = me.x; R.cz = me.z; } centerOn(R.cx, H(me.x, me.z), R.cz); V.moving = true;
  emit('racehud', { t: Math.max(0, me.fin || R.t), pos: me.fin ? me.pos : 1 + R.c.filter((o, i) => i && o.s > me.s).length, pct: clamp(me.s / n, 0, 1), v: Math.abs(me.v) * 3.6, wrong: R.wrong });
}
export const raceLine = () => R.p; export const raceKm = () => R.len / 1000; export const racers = () => R.c;
export function stop(q) { if (!G.mode) return; const m = G.mode; G.mode = null; G.keys = {}; for (const o of [pl, prop, gli, nuts, cars, mark, blocks, cones]) o.visible = false; setLife(G.life !== false); V.moving = false; if (!q) { V.px = m == 'race' ? .3 : .4; } emit('stop', m); }
export function games(dt) { if (G.mode == 'fly') fly(dt); else if (G.mode == 'race') race(dt); }
