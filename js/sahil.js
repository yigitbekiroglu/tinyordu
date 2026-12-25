// Sahil: otoparklar, palmiyeler, tenteler, kıyı kayaları; stadyumda taraftar ve maç.
import * as THREE from 'three';
import { W, H, LL, hash, obb, isSea } from './world.js';
import { GB, hex } from './geo.js';
import { modelMat } from './mat.js';
import { scene, V } from './view.js';
import { inst, place, carGeo, manGeo } from './life.js';
const K = new THREE.Color(), tint = (m, i, h) => m.setColorAt(i, K.setRGB(...hex(h))), PI2 = Math.PI * 2;
const CARS = ['#f4f4f2', '#f4f4f2', '#ffffff', '#f4f4f2', '#cfd3d6', '#8d949b', '#2b2f36', '#2b2f36', '#f4f4f2', '#e9eaea', '#5b6168', '#cfd3d6', '#ffffff', '#1f2329', '#a5abb0', '#f4f4f2', '#b8372e', '#2d5f9e'];

function palm(g, x, z, k) {
  const y = H(x, z), h = 4.6 + hash(k, 5) * 1.8, a0 = hash(k, 6) * 6, tr = [.52, .40, .28, 0]; g.cyl(x, z, y - .3, y + h, .42, .28, tr, 3, 6); g.cyl(x, z, y + h - .7, y + h + .2, .6, .4, [.60, .46, .28, 0], 3, 6);
  for (let i = 0; i < 11; i++) { const a = a0 + i / 11 * PI2, up = i % 2 ? 1.1 : .35, c = i % 3 ? [.33, .55, .24, 0] : [.44, .66, .28, 0], ux = Math.cos(a), uz = Math.sin(a), P = (r, dy, s) => [x + ux * r - uz * s, y + h + dy, z + uz * r + ux * s], n = [ux * .3, .9, uz * .3];
    for (const [q, e] of [[P(.1, .1, -.15), 1], [0, 0]]) if (e) { const A = P(.1, .1, -.2), B = P(.1, .1, .2), C = P(1.8, up, .55), D = P(1.8, up, -.55), E = P(3.4, up - 1.5, .12), F = P(3.4, up - 1.5, -.12); g.quad(A, B, C, D, n, c); g.quad(D, C, B, A, n, c); g.quad(D, C, E, F, n, c); g.quad(F, E, C, D, n, c); } }
}
export function tent(g, b, o, y) { // gergi membran: ortası yüksek, köşeleri direkli
  const big = o.A > 300 && o.cx > 600, R = big ? 21 : 10.5, h = big ? 9.5 : 6.5, N = 36, S = 6, w = [.95, .96, .97], pt = (i, s) => { const a = i / N * PI2, f = s / S, c = Math.cos(a * 6), r = R * f * (1 + .13 * c * f * f), e = h * (1 - f * f * .62) - (1 - c) * .5 * h * .26 * f ** 3 + (c > .9 ? 0 : .4) * f; return [o.cx + Math.cos(a) * r, y + e, o.cz + Math.sin(a) * r]; };
  g.cyl(o.cx, o.cz, y - .5, y + .35, R * .82, R * .82, hex('#cfc4b0'), 3, 24);
  for (let i = 0; i < N; i++) for (let s = 0; s < S; s++) { const A = pt(i, s), B = pt(i + 1, s), C = pt(i + 1, s + 1), D = pt(i, s + 1), a = (i + .5) / N * PI2, k = (s + .5) / S * .55; g.quad(A, B, C, D, [Math.cos(a) * k, Math.sqrt(1 - k * k), Math.sin(a) * k], w.map(v => v * ([1, .95, .87, .80, .87, .95][i % 6] - .05 * (s / S)))); }
  for (let i = 0; i < 6; i++) { const p = pt(i * 6, S); g.cyl(p[0], p[2], y - .5, p[1], .3, .3, hex('#8d959c'), 3, 6); }
  b.top = y + h;
}
function tasbasi(g) { // kilise avlusu ve istinat duvarı, sahildeki gölgelikler, iskele ve iki direkli tekne
  const st = [.62, .59, .54, 0], pv = [.78, .74, .66, 0], wh = [.96, .96, .95, 0], dk = [.17, .17, .20, 0], gr = [.30, .48, .22, 0], y = 16.4, B = (x, yy, z, w, h, d, c, t = c) => g.box(x, yy, z, w, h, d, 1, 0, c, 3, t, 3);
  g.prism([[-661, -900], [-634, -899], [-632, -846], [-661, -844]], 4, y, st, 3, pv, 3); for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) B(-657 + i * 5, y, -868 + j * 5.6, 5, .04, 5.6, [.71, .66, .58, 0]);
  B(-633, y, -872.5, .7, .9, 53, st, pv); B(-646.5, y, -845.2, 28, .9, .7, st, pv); for (const z of [-854, -864, -886]) { B(-632.3, 6, z, 1.1, 4, 4, dk); B(-632.3, 10, z, 1.1, .8, 2.8, dk); B(-632.3, 10.8, z, 1.1, .5, 1.6, dk); B(-632.4, 11.5, z, 1.2, .4, 5, pv); }
  B(-660, y, -861.6, 1.1, 4.4, 1.1, wh); B(-660, y, -857, 1.1, 4.4, 1.1, wh); B(-660, y + 4.4, -859.3, 1.3, 1, 6, wh); B(-660, y + 5.4, -859.3, 1.4, .8, 3, wh);
  [[-637, -851], [-637, -858], [-644, -848.5], [-655, -848.5], [-636.5, -868], [-650, -849]].forEach(([x, z], i) => { if (i % 3 == 1) { g.cyl(x, z, y, y + 5.4, 1.1, .1, [.20, .38, .22, 0], 3, 7); } else g.dome(x, z, y, 1.3, gr, 1, 8); }); g.cyl(-647, -858, y, y + 2, .3, .25, [.5, .36, .24, 0], 3, 6); g.dome(-647, -858, y + 1.8, 2.6, [.45, .60, .24, 0], .9, 9);
  for (let i = 0; i < 6; i++) { const z = -874 + i * 5.2, x = -596, h = H(x, z); for (const e of [-2, 2]) g.cyl(x + e, z, h, h + (e < 0 ? 4.2 : 3), .1, .1, [.8, .8, .82, 0], 3, 5); { const a = [x - 2.2, h + 4.2, z], b = [x + 2.4, h + 3, z - 2.3], c = [x + 2.4, h + 3, z + 2.3]; for (const q of [[a, b, c], [a, c, b]]) g.i.push(...q.map(v => g.v(...v, [.1, .99, .1], [1, 1, 1, 0], 3))); } }
  B(-572, 1.1, -779.5, 50, .5, 5, [.70, .66, .60, 0], [.80, .76, .69, 0]); B(-545.5, 1.1, -777.5, 9, .5, 13, [.70, .66, .60, 0], [.80, .76, .69, 0]); for (let i = 0; i < 12; i++) for (const e of [-1, 1]) { B(-594 + i * 4.2, -1, -779.5 + e * 2.3, .5, 2.2, .5, [.45, .42, .38, 0]); B(-594 + i * 4.2, 1.6, -779.5 + e * 2.35, .14, 1.1, .14, wh); } for (const e of [-1, 1]) B(-572, 2.6, -779.5 + e * 2.35, 46, .12, .12, wh);
  const X = -534, Z = -778, hull = k => [[-3.4 * k, -10 * k], [0, -14.5 * k], [3.4 * k, -10 * k], [3.6 * k, 7 * k], [2.8 * k, 11 * k], [-2.8 * k, 11 * k], [-3.6 * k, 7 * k]].map(([a, b]) => [X + a, Z + b]); g.prism(hull(.92), -.5, .8, [.20, .24, .30, 0]); g.prism(hull(1), .8, 2.6, wh, 3, [.70, .54, .38, 0], 3); B(X, 2.6, Z + 1.5, 5.4, 2.3, 13, wh); B(X, 3.3, Z + 1.5, 5.5, .9, 12, [.22, .30, .38, 0]); B(X, 4.9, Z + 1.5, 6, .25, 14, [.92, .90, .84, 0]); for (const e of [-1, 1]) for (let i = 0; i < 5; i++) B(X + e * 2.7, 5.1, Z - 4 + i * 2.8, .12, 1.9, .12, wh); B(X, 7, Z + 1.5, 5.8, .2, 12.4, [.93, .93, .90, 0]);
  for (const [z, h] of [[-7.5, 15], [4.5, 17]]) { g.cyl(X, Z + z, 2.6, h, .2, .12, [.55, .40, .26, 0], 3, 6); B(X, h * .68, Z + z, 6, .16, .16, [.55, .40, .26, 0]); B(X, h * .86, Z + z, 4, .14, .14, [.55, .40, .26, 0]); } B(X, 14.6, Z + 5.6, .1, 1.3, 2, [.85, .12, .14, 0]);
}
let CR = null;
export function initShore() {
  { // otopark araçları (hareketsiz)
    const s = W.slots.filter((_, i) => hash(i, 41) > .06), m = new THREE.InstancedMesh(carGeo(), modelMat, s.length); s.forEach((q, i) => { place(m, i, q[0], H(q[0], q[1]) + .05, q[1], q[2] + (hash(i, 42) < .5 ? Math.PI : 0)); tint(m, i, CARS[hash(i, 43) * CARS.length | 0]); }); m.computeBoundingSphere(); scene.add(m); W.lotCars = m; }
  { const g = new GB(true); let k = 0; // palmiyeler ve kıyı kayaları
    for (const [ax, az, bx, bz, st, off] of W.palms) { const l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l; for (let u = 0; u <= l; u += st) for (const s of off ? [-off, off] : [0]) palm(g, ax + ux * u - uz * s, az + uz * u + ux * s, k++); }
    for (const [x, z] of W.rip) { k++; const c = .8 + .35 * hash(k, 1), a = hash(k, 2) * 6; g.box(x, -.6 + hash(k, 3) * .5, z, 1.6 + hash(k, 4) * 1.3, 1.3 + hash(k, 7) * .9, 1.4 + hash(k, 8), Math.cos(a), Math.sin(a), [.50 * c, .49 * c, .47 * c, 0]); }
    tasbasi(g); const m = new THREE.Mesh(g.build(), modelMat); m.matrixAutoUpdate = false; scene.add(m); }
  const b = W.b.find(b => b.id == 12195122); if (!b) return; const o = b.o || obb(b.p), y = b.base ?? H(o.cx, o.cz), A = o.w / 2, D = o.d / 2;
  const S = (k, t) => { const cs = Math.cos(t), sn = Math.sin(t), X = Math.sign(cs) * Math.abs(cs) ** .62 * A * k, Z = Math.sign(sn) * Math.abs(sn) ** .62 * D * k; return [o.cx + X * o.ux - Z * o.uz, o.cz + X * o.uz + Z * o.ux]; };
  const P = []; let id = 0; for (let r = 0; r < 13; r++) { const k = .618 + r * .0215, yy = y + 1.6 + (k - .6) / .3 * 13.4; let d = 0, q = S(k, 0); for (let i = 1; i <= 1440; i++) { const t = i / 1440 * PI2, p = S(k, t); d += Math.hypot(p[0] - q[0], p[1] - q[1]); q = p; if (d > 1.45) { d = 0; id++; if (hash(id, 51) > .05) P.push([p[0], yy, p[1], Math.atan2(p[1] - o.cz, o.cx - p[0]), t]); } } }
  const crowd = inst(manGeo(), P.length), CC = ['#6a2c91', '#6a2c91', '#5a2383', '#7d3fa8', '#ffffff', '#f4f2f8', '#ffffff', '#2c2933', '#c9b6da'], G = new THREE.Group();
  P.forEach((p, i) => { place(crowd, i, p[0], p[1], p[2], p[3], 0, 0, 1.12); const stripe = Math.floor(p[4] / PI2 * 40) % 5 == 0; tint(crowd, i, stripe ? (i % 2 ? '#ffffff' : '#6a2c91') : CC[hash(i, 52) * CC.length | 0]); });
  const fg = new GB(true); fg.cyl(0, 0, 0, 4.6, .07, .07, [.85, .85, .87, 0], 3, 5); fg.box(1.5, 2.9, 0, 3, 1.7, .08, 1, 0, [1, 1, 1, 1]); fg.box(1.5, 3.5, 0, 3.02, .5, .1, 1, 0, [1, 1, 1, 0]); const FL = P.filter((_, i) => hash(i, 53) < .016), flags = inst(fg.build(), FL.length); FL.forEach((p, i) => { place(flags, i, p[0], p[1] + 1, p[2], p[3]); tint(flags, i, i % 4 ? '#6a2c91' : '#8d5cab'); });
  const F = [[-46, 0], [-32, -20], [-34, -7], [-34, 7], [-32, 20], [-16, -14], [-19, 0], [-16, 14], [-4, -19], [-3, 4], [-6, 19]], T = []; for (const s of [1, -1]) F.forEach((f, i) => T.push([f[0] * s, f[1] * s, i ? (s > 0 ? '#6a2c91' : '#e8c33a') : (s > 0 ? '#3aa86b' : '#e2622e')])); T.push([3, -9, '#15161a']); const team = inst(manGeo(), T.length); T.forEach((q, i) => tint(team, i, q[2]));
  for (const m of [crowd, flags]) { m.computeBoundingSphere(); m.frustumCulled = true; } for (const m of [crowd, flags, team]) G.add(m); scene.add(G); CR = { P, FL, T, crowd, flags, team, G, o, y };
}
export function shore(t, on) {
  W.lotCars.visible = V.px < 2.6; if (!CR) return; const { P, FL, T, o, y } = CR; CR.G.visible = V.px < 2; if (V.px > .9 || !on || Math.hypot(V.x - o.cx, V.z - o.cz) > 330) { if (CR.set) return; } CR.set = 1;
  for (let i = 0; i < P.length; i++) { const p = P[i], w = Math.max(0, Math.cos(p[4] - t * .7)) ** 40, j = hash(i, 54) < .35 ? Math.abs(Math.sin(t * 5 + i)) * .28 : 0; place(CR.crowd, i, p[0], p[1] + j + w * .9, p[2], p[3], 0, 0, 1.12); } CR.crowd.instanceMatrix.needsUpdate = true;
  FL.forEach((p, i) => place(CR.flags, i, p[0], p[1] + 1, p[2], p[3] + Math.sin(t * 2.4 + i) * .7, 0, Math.sin(t * 3 + i * 2) * .22)); CR.flags.instanceMatrix.needsUpdate = true;
  T.forEach((q, i) => { const k = i % 11 ? 1 : .25, X = q[0] + Math.sin(t * .35 + i * 1.7) * 5 * k + Math.sin(t * .21) * 7 * k, Z = q[1] + Math.cos(t * .29 + i * 2.3) * 4 * k, yaw = Math.sin(t * .3 + i) * 3; place(CR.team, i, o.cx + X * o.ux - Z * o.uz, y + .85 + Math.abs(Math.sin(t * 7 + i)) * .1, o.cz + X * o.uz + Z * o.ux, yaw, 0, 0, 1.15); }); CR.team.instanceMatrix.needsUpdate = true;
}
