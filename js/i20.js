// 776. Sokak'ın sonundaki bebek mavisi, siyah tavanlı i20 N: gaz verir, egzozdan alev atar.
import { W, H } from './world.js';
import { GB, hex } from './geo.js';
import { V } from './view.js';
import { inst, place } from './life.js';
import { S, bang, sound, near } from './ses.js';
export const CAR = { x: 1533.2, z: 276.9, yaw: 0, s: 1.15 };
let car, fl, sm, st; const FL = [], SM = [];
function geo() { const g = new GB(true), b = (x, y, z, w, h, d, c) => g.box(x, y, z, w, h, d, 1, 0, c, 3, c), B = hex('#8ecbf0', 0), K = [.07, .07, .09, 0], G = [.13, .19, .27, 0], R = [.82, .13, .13, 0];
  b(0, .34, 0, 4, .62, 1.78, B); b(1.2, .96, 0, 1.5, .08, 1.6, B); b(0, .26, 0, 4.1, .1, 1.84, R); b(-.5, .96, 0, 2.5, .54, 1.52, G); for (const z of [-.77, .77]) { b(-1.58, .96, z, .5, .52, .07, B); b(-.35, .96, z, .1, .52, .07, K); b(.95, .96, z, .16, .08, .3, K); }
  b(-.6, 1.5, 0, 2.3, .09, 1.5, K); b(-1.92, 1.5, 0, .42, .1, 1.56, K); b(-1.95, .7, 0, .16, .26, 1.6, K); b(2.02, .4, 0, .07, .34, 1.2, K); b(2.04, .3, 0, .08, .06, 1.6, R);
  for (const x of [-1.27, 1.27]) { b(x, 0, 0, .7, .64, 1.86, K); b(x, .16, 0, .36, .34, 1.9, [.62, .64, .67, 0]); } for (const z of [-.66, .66]) { b(2.01, .68, z, .08, .2, .4, [1, .97, .85, .5]); b(-2.01, .74, z, .08, .2, .36, [.95, .12, .12, .5]); } b(-2.08, .2, .5, .22, .16, .24, [.7, .71, .74, 0]); return g.build(); }
function flame() { const g = new GB(true), n = [.25, .95, .2], T = (a, b, c, k) => { for (const q of [[a, b, c], [a, c, b]]) g.i.push(...q.map(v => g.v(...v, n, k, 3))); }; // normal hep yukarı: gölgede kalmadan parlak
  for (const [r, l, c, u] of [[.36, 1.6, [1, .45, .08, .5], 0], [.25, 1.1, [1, .80, .18, .5], .16], [.14, .6, [1, .97, .80, .5], .3]]) for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, e = (i + 1) / 6 * 6.283, A = [0, u + Math.sin(a) * r, Math.cos(a) * r], B = [0, u + Math.sin(e) * r, Math.cos(e) * r]; T(A, B, [-l, u, 0], c); T(A, B, [.16, u, 0], c); } return g.build(); }
function puff() { const g = new GB(true); g.dome(0, 0, 0, .3, [.72, .72, .75, 0], 1, 7); return g.build(); }
export function initCar() { car = inst(geo(), 1); fl = inst(flame(), 3); sm = inst(puff(), 14); for (const m of [fl, sm]) { m.userData.noShadow = true; for (let i = 0; i < m.count; i++) place(m, i, 0, -50, 0, 0, 0, 0, .001); } CAR.y = H(CAR.x, CAR.z) + .06; place(car, 0, CAR.x, CAR.y, CAR.z, CAR.yaw, 0, 0, CAR.s); st = { t0: 3, q: [], rev: 0, near: false }; CAR.st = st; }
export function i20(t, dt, at, on, zoomed) {
  const d = Math.hypot(at[0] - CAR.x, at[1] - CAR.z), o = W.b.find(b => b.id == 12195122)?.o, ds = o ? Math.hypot(at[0] - o.cx, at[1] - o.cz) : 1e9, nr = on && zoomed && d < 230; car.visible = fl.visible = sm.visible = V.px < 1.6;
  if (nr && !st.near) st.t0 = Math.min(st.t0, t + .05); st.near = nr; // yaklaşınca bekletmeden patlat
  if (t > st.t0 && !st.go) { st.go = t; st.q = []; let u = t + .55; for (let i = 0, n = 4 + (Math.random() * 4 | 0); i < n; i++) { st.q.push(u); u += .08 + Math.random() * .17; } st.end = u + .1; }
  if (st.go) { st.rev += ((t < st.go + .55 ? 1 : .25) - st.rev) * Math.min(1, dt * 7); while (st.q.length && t >= st.q[0]) { st.q.shift(); const p = .6 + Math.random() * .4; FL.push({ t, p }); if (FL.length > 3) FL.shift(); for (let k = 0; k < 2; k++) { SM.push({ t, a: Math.random() }); if (SM.length > 14) SM.shift(); } st.n = (st.n || 0) + 1; bang(p); } if (t > st.end) { st.go = 0; st.t0 = t + (nr ? .3 + Math.random() * .6 : 4 + Math.random() * 2); } } else st.rev += (0 - st.rev) * Math.min(1, dt * 3);
  sound(on && zoomed ? near(ds, 100, 400) : 0, nr ? near(d, 30, 230) : 0, st.rev); if (V.px > 1.2 || !on) return; if (d < 900) V.moving = true;
  const c = Math.cos(CAR.yaw), s = -Math.sin(CAR.yaw), P = (x, z) => [CAR.x + (x * c - z * s) * CAR.s, CAR.z + (x * s + z * c) * CAR.s], e = P(-2.2, .5), sh = .012 + st.rev * .03;
  place(car, 0, CAR.x, CAR.y + Math.sin(t * 47) * sh, CAR.z, CAR.yaw, Math.sin(t * 39) * sh * .5, st.rev * .02, CAR.s); car.instanceMatrix.needsUpdate = true;
  for (let i = 0; i < 3; i++) { const f = FL[i], k = f ? (t - f.t) / .17 : 2; place(fl, i, e[0], CAR.y + .34, e[1], CAR.yaw, 0, 0, k < 1 ? f.p * 1.9 * (1 - k * k * .8) : .001); } fl.instanceMatrix.needsUpdate = true;
  for (let i = 0; i < 14; i++) { const f = SM[i], k = f ? (t - f.t) / 1.5 : 2, q = k < 1 ? P(-2.5 - k * (2 + f.a * 2), .5 + (f.a - .5) * 2.2 * k) : e; place(sm, i, q[0], CAR.y + .3 + k * 1.7, q[1], 0, 0, 0, k < 1 ? (.5 + k * 2) * (1 - k * k) : .001); } sm.instanceMatrix.needsUpdate = true;
}
