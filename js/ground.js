// Zemin dokusu: yollar, parklar, kumsal... Canvas 2D ile, istenen metre/piksel çözünürlüğünde.
import { W, hash, H } from './world.js';
const T = 256, C = { grass: '#6a9143', pave: '#d9c5a0', kerb: '#efe3c8', road: '#8d929c', main: '#7d828e', path: '#dcb98a', sand: '#efd9a2', sq: '#e2d3b8' };
let idx, pats;
const key = (i, j) => i * 1000 + j;
function add(m, box, pad, v) { for (let i = Math.floor((box[0] - pad - W.x0) / T); i <= (box[2] + pad - W.x0) / T; i++) for (let j = Math.floor((box[1] - pad - W.z0) / T); j <= (box[3] + pad - W.z0) / T; j++) { const k = key(i, j); (m.get(k) || m.set(k, []).get(k)).push(v); } }
const bb = p => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of p) { a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); d = Math.max(d, q[1]); } return [a, b, c, d]; };
function speck(cols, n, seed, tuft) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; const x = hash(i, seed) * 128 | 0, y = hash(i, seed + 1) * 128 | 0; if (tuft) { g.fillRect(x, y, 1, 2); g.fillRect(x + 2, y, 1, 2); g.fillRect(x + 1, y + 1, 1, 2); } else g.fillRect(x, y, 1 + (i % 3 == 0), 1); }
  return c;
}
export function initGround() {
  idx = { road: new Map(), b: new Map(), area: new Map() };
  for (const r of W.roads) add(idx.road, bb(r.p), 14, r);
  for (const b of W.b) add(idx.b, bb(b.p), 12, b);
  for (const a of W.areas) add(idx.area, bb(a.r[0]), 2, a);
  pats = { grass: speck(['#5e8a3a', '#80ab52', '#537f34', '#8db55a'], 260, 3, 1), pave: speck(['#c9b38c', '#e6d5b3'], 300, 9), sand: speck(['#dcc48a', '#f8e8ba'], 500, 5), road: speck(['#858a95', '#969ba5'], 220, 13), farm: speck(['#a8954f', '#8aa046'], 500, 17, 1) };
  // kavşak dereceleri (yaya geçitleri)
  const deg = new Map(), k = p => Math.round(p[0] * 10) * 1e6 + Math.round(p[1] * 10);
  for (const r of W.roads) if (r.c < 5) r.p.forEach((p, i) => { const q = k(p); deg.set(q, (deg.get(q) || 0) + (i && i < r.p.length - 1 ? 2 : 1)); });
  for (const r of W.roads) { r.za = deg.get(k(r.p[0])) > 2; r.zb = deg.get(k(r.p[r.p.length - 1])) > 2; }
}
export function paint(cv, x0, z0, size, w, h, all) {
  cv.width = w; cv.height = h; const g = cv.getContext('2d'), s = w / size, hi = s > 1.5;
  const get = m => all ? [...new Set([...m.values()].flat())] : m.get(key(Math.round((x0 - W.x0) / T), Math.round((z0 - W.z0) / T))) || [];
  g.setTransform(s, 0, 0, s, -x0 * s, -z0 * s); g.lineJoin = g.lineCap = 'round';
  const P = {}; if (hi) for (const k in pats) { P[k] = g.createPattern(pats[k], 'repeat'); P[k].setTransform(new DOMMatrix([1 / s, 0, 0, 1 / s, 0, 0])); }
  const ring = r => { r.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); }, poly = rs => { g.beginPath(); rs.forEach(ring); };
  const fill = (c, p) => { g.fillStyle = c; g.fill('evenodd'); if (hi && p) { g.fillStyle = P[p]; g.fill('evenodd'); } };
  const line = p => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); };
  for (const p of W.land) { poly(p); fill(C.grass, 'grass'); }
  for (const p of W.rock) { poly(p); fill('#a39a8b'); }
  for (const p of W.pier) { poly(p); fill('#a87c55'); }
  g.save(); g.beginPath(); for (const p of W.land) p.forEach(ring); g.clip('evenodd');
  const B = get(idx.b), R = get(idx.road), A = get(idx.area);
  // yapıların çevresi: avlu/kaldırım
  g.lineWidth = 9; g.strokeStyle = C.pave; g.fillStyle = C.pave; g.beginPath(); for (const b of B) if (b.y0 < 60) ring(b.p); g.stroke(); g.fill();
  g.lineWidth = 4; g.strokeStyle = '#cdb98d'; g.beginPath(); for (const b of B) if (b.y0 >= 60) ring(b.p); g.stroke();
  const col = { 1: ['#76a848', 'grass'], 2: ['#b3a358', 'farm'], 3: ['#6f9d41', 'grass'], 4: ['#5d8d3a', 'grass'], 5: ['#79a552', 'grass'], 7: ['#e0956a'], 8: ['#cda678', 'sand'], 9: [C.sand, 'sand'], 10: ['#4fc3e0'], 11: ['#c8bda6', 'pave'], 12: [C.sq, 'pave'], 13: ['#8b909b', 'road'] };
  for (const a of A) {
    poly(a.r);
    if (a.k == 6) { pitch(g, a, s); continue; }
    fill(...col[a.k]);
    if (a.k == 12 && hi) { g.save(); g.clip('evenodd'); g.strokeStyle = 'rgb(150 120 80 / .28)'; g.lineWidth = .18; const q = bb(a.r[0]); g.beginPath(); for (let x = Math.ceil(q[0] / 3) * 3; x < q[2]; x += 3) { g.moveTo(x, q[1]); g.lineTo(x, q[3]); } for (let z = Math.ceil(q[1] / 3) * 3; z < q[3]; z += 3) { g.moveTo(q[0], z); g.lineTo(q[2], z); } g.stroke(); g.restore(); }
    if ((a.k == 1 || a.k == 10) && hi) { g.strokeStyle = C.kerb; g.lineWidth = .5; g.stroke(); }
  }
  if (s > .9 && A.some(a => a.k == 13)) { g.strokeStyle = 'rgb(240 214 90 / .8)'; g.lineWidth = .16; g.beginPath(); for (const [x, z, a] of W.slots) { if (x < x0 - 4 || z < z0 - 4 || x > x0 + size + 4 || z > z0 + size + 4) continue; const c = Math.cos(a), n = -Math.sin(a); for (const v of [-1.36, 1.36]) { g.moveTo(x + 2.5 * c - v * n, z + 2.5 * n + v * c); g.lineTo(x - 2.5 * c - v * n, z - 2.5 * n + v * c); } } g.stroke(); }
  // yollar
  const rd = R.filter(r => !r.br).sort((a, b) => b.c - a.c), cw = .8;
  g.lineCap = 'butt'; g.lineCap = 'round';
  for (const r of rd) if (r.c < 4) { line(r.p); g.strokeStyle = r.c == 0 ? '#b9b3a4' : C.pave; g.lineWidth = r.w + (r.c < 3 ? 5 : 3.6); g.stroke(); }
  for (const r of rd) if (r.c < 5) { line(r.p); g.strokeStyle = C.kerb; g.lineWidth = r.w + cw; g.stroke(); }
  for (const r of rd) if (r.c > 4) { line(r.p); g.strokeStyle = r.pr ? '#cfccc4' : r.c == 7 ? '#c5604a' : r.c == 6 ? '#c2a16c' : C.path; g.lineWidth = r.w; g.stroke(); if (r.c == 7 && s > .9) { line(off(r, r.w * .27)); g.strokeStyle = '#4c97cf'; g.lineWidth = r.w * .42; g.stroke(); line(r.p); } if (r.c == 7 && hi) { g.strokeStyle = 'rgb(255 255 255 / .8)'; g.lineWidth = .14; g.setLineDash([2, 2.4]); g.stroke(); g.setLineDash([]); } }
  for (const r of rd) if (r.c < 5) { line(r.p); g.strokeStyle = r.c < 2 ? C.main : C.road; g.lineWidth = r.w; g.stroke(); if (hi) { g.strokeStyle = P.road; g.stroke(); } }
  if (s > .9) {
    g.lineCap = 'butt';
    for (const r of rd) if (r.c < 4 && r.L > 14) {
      line(r.p); g.strokeStyle = 'rgb(255 255 255 / .85)'; g.lineWidth = .22;
      if (r.c < 3 || r.w > 6.4 && r.L > 60) { if (r.ow && r.w > 9) { for (const o of [-1, 1]) { line(off(r, o * r.w / 6)); g.setLineDash([3, 5]); g.stroke(); } } else { g.setLineDash([2.5, 3.5]); g.stroke(); } g.setLineDash([]); }
      if (r.c < 2) for (const o of [-1, 1]) { line(off(r, o * (r.w / 2 - .5))); g.stroke(); }
      if (r.c && hi && r.w > 6 && r.L > 40) for (const e of [r.za && 1, r.zb && -1]) if (e) zebra(g, r, e);
    }
  }
  g.restore();
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; for (const p of W.water) { poly(p); g.fill('evenodd'); } g.globalCompositeOperation = 'source-over';
}
function off(r, o) { return r.p.map((p, i) => { const a = r.p[Math.max(0, i - 1)], b = r.p[Math.min(r.p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - (b[1] - a[1]) / l * o, p[1] + (b[0] - a[0]) / l * o]; }); }
function zebra(g, r, e) {
  const n = r.p.length, a = e > 0 ? r.p[0] : r.p[n - 1], b = e > 0 ? r.p[1] : r.p[n - 2], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 11) return;
  g.save(); g.translate(a[0], a[1]); g.rotate(Math.atan2(b[1] - a[1], b[0] - a[0])); g.fillStyle = '#f4f2ea'; for (let t = -r.w / 2 + .5; t < r.w / 2 - .4; t += 1.1) g.fillRect(6.6, t, 2.6, .6); g.restore();
}
function pitch(g, a, s) {
  const q = bb(a.r[0]); let L = 0, an = 0; a.r[0].forEach((p, i, r) => { const n = r[(i + 1) % r.length], l = Math.hypot(n[0] - p[0], n[1] - p[1]); if (l > L) { L = l; an = Math.atan2(n[1] - p[1], n[0] - p[0]); } });
  const hard = a.s == 2 || a.s == 3 || L < 32; g.fillStyle = hard ? (a.s == 3 ? '#c86b45' : '#4d8fc4') : '#57a345'; g.fill('evenodd');
  if (s < .9) return; const cx = (q[0] + q[2]) / 2, cz = (q[1] + q[3]) / 2; let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  for (const p of a.r[0]) { const x = p[0] - cx, z = p[1] - cz, u = x * Math.cos(an) + z * Math.sin(an), v = -x * Math.sin(an) + z * Math.cos(an); u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  g.save(); g.clip('evenodd'); g.translate(cx, cz); g.rotate(an); field(g, u0, v0, u1, v1, hard); g.restore();
}
export function field(g, u0, v0, u1, v1, hard) {
  if (!hard) { g.fillStyle = '#66b04e'; for (let u = u0; u < u1; u += 12) g.fillRect(u, v0, 6, v1 - v0); }
  const m = hard ? 1 : 2; u0 += m; u1 -= m; v0 += m; v1 -= m; const c = (u0 + u1) / 2, d = (v0 + v1) / 2, h = v1 - v0;
  g.strokeStyle = '#fff'; g.lineWidth = .3; g.strokeRect(u0, v0, u1 - u0, h); g.beginPath(); g.moveTo(c, v0); g.lineTo(c, v1); g.moveTo(c + h * .14, d); g.arc(c, d, h * .14, 0, 7); g.stroke();
  for (const e of [u0, u1]) { const k = e == u0 ? 1 : -1; g.strokeRect(e, d - h * .29, k * h * .24, h * .58); g.strokeRect(e, d - h * .13, k * h * .08, h * .26); }
}
