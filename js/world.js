// Veri + ortak yardımcılar: harita verisini açar, yükseklik ve rastgelelik sağlar.
export const W = {};
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export function hash(a, b = 0) { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export function dec(a) { const o = []; let x = 0, z = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; z += a[i + 1]; o.push([x / 10, z / 10]); } return o; }

export function loadWorld(d) {
  const [x0, z0, x1, z1] = d.bb, [G, nx, nz] = d.g;
  const h = new Int16Array(bytes(d.h).buffer), sd = bytes(d.sd);
  Object.assign(W, { x0, z0, x1, z1, G, nx, nz, h, sd, names: d.names, o: d.o });
  W.roads = d.roads.map(r => ({ c: r[0], w: r[1] / 10, br: r[2], ow: r[3], n: r[4], p: dec(r[5]) })); for (const r of W.roads) if (r.c == 5 && d.names[r.n] == 'Şehit Enver Tok Cadde') { r.w = 6.5; r.pr = 1; } // sahil yürüyüş yolu
  W.b = d.b.map((b, i) => ({ k: b[0], L: b[1], h: b[2] / 10, n: b[3], id: b[4], y0: b[5] / 10, y1: b[6] / 10, p: dec(b[7]).reverse(), s: hash(i, 7), f: b[8] || 0, rc: b[9] || 0, wc: b[10] || 0, ac: b[11] || 0 })).filter(b => b.k >= 0);
  W.areas = d.areas.map(a => ({ k: a[0], s: a[1], r: a[2].map(dec) }));
  for (const k of ['land', 'water', 'rock', 'pier']) W[k] = d[k].map(p => p.map(dec));
  W.places = d.places.map(p => ({ name: p[0], k: p[1], x: p[2], z: p[3], t: p[4] }));
  const tp = new Uint16Array(bytes(d.tp).buffer), tk = bytes(d.tk);
  W.trees = { p: tp, k: tk, n: tk.length };
  shoreData(tp, tk);
  W.gondola = d.gondola; W.pylons = d.pylons; W.race = dec(d.race);
  // köprüler: iki uç arasında düz tabliye
  for (const r of W.roads) {
    r.len = [0]; for (let i = 1; i < r.p.length; i++) r.len.push(r.len[i - 1] + Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1]));
    r.L = r.len[r.len.length - 1];
    if (r.br) { r.ya = H(...r.p[0]) + .7; r.yb = H(...r.p[r.p.length - 1]) + .7; }
  }
}
const inP = (p, x, z) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) != (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; };
function shoreData(tp, tk) {          // otopark yerleri, palmiye sıraları, kıyı kayaları (drone görüntüsü + OSM otopark sınırları)
  const lots = W.areas.filter(a => a.k == 13).map(a => a.r[0]), keep = []; W.slots = []; W.rip = [];
  W.palms = [[571, -50, 562, 18, 9, 0], [640, -23, 682, -21, 8, 4.5], [-608, -735, -611, -585, 11, 0]];
  { const p = []; for (let z = -1110; z <= -565; z += 27) p.push([-604 + (-581 - z) / 557 * 20, z]); W.roads.push({ c: 5, w: 8, br: 0, ow: 0, n: -1, p, pr: 1 }); } // Taşbaşı sahil yolu
  for (const r of W.roads) if (r.c == 3 && r.p.some(q => Math.hypot(q[0] - 1541.2, q[1] - 275.4) < 1) && r.p.some(q => q[0] < 1490)) r.no = 1; // 776. Sokak: i20'nin üstünden trafik geçmesin
  const PR = z => -604 + (-581 - z) / 557 * 20;
  for (let i = 0; i < tk.length; i++) { const x = tp[i * 2] / 4 + W.x0, z = tp[i * 2 + 1] / 4 + W.z0; if (lots.some(p => inP(p, x, z))) { if (hash(i, 91) < .10) keep.push([x, z]); else tk[i] = 255; } else if (x > -663 && x < -630 && z > -902 && z < -842 || z > -1115 && z < -560 && Math.abs(x - PR(z)) < 5.5 || Math.hypot(x - 1532, z - 279) < 10 || Math.hypot(x - 707, z + 3) < 25 || W.palms.some(q => { const l = Math.hypot(q[2] - q[0], q[3] - q[1]), ux = (q[2] - q[0]) / l, uz = (q[3] - q[1]) / l, u = (x - q[0]) * ux + (z - q[1]) * uz; return u > -4 && u < l + 4 && Math.abs((z - q[1]) * ux - (x - q[0]) * uz) < 8; })) tk[i] = 255; }
  for (const p of lots) {
    const add = (x, z, a) => { const c = Math.cos(a), s = -Math.sin(a); for (const [u, v] of [[2.5, 1.2], [2.5, -1.2], [-2.5, 1.2], [-2.5, -1.2]]) if (!inP(p, x + u * c - v * s, z + u * s + v * c)) return; if (keep.some(q => Math.hypot(q[0] - x, q[1] - z) < 3.4) || W.b.some(b => Math.hypot(b.p[0][0] - x, b.p[0][1] - z) < 60 && inP(b.p, x, z))) return; W.slots.push([x, z, a]); };
    if (p.some(q => q[0] < -280 && q[1] < -280)) { for (let r = 22, k = 0; r < 190; r += k++ % 2 ? 11.4 : 5.3) for (let a = 0; a < 6.283; a += 2.75 / r) add(-146 + Math.cos(a) * r, -330 + Math.sin(a) * r, -a); continue; } // Ayışığı: yay biçimli sıralar
    const o = obb(p), a = -Math.atan2(o.ux, -o.uz); for (let v = -o.d / 2 + 3, k = 0; v < o.d / 2; v += k++ % 2 ? 11.2 : 5.3) for (let u = -o.w / 2 + 1.5; u < o.w / 2; u += 2.7) add(o.cx + u * o.ux - v * o.uz, o.cz + u * o.uz + v * o.ux, a);
  }
  for (const l of W.land) for (const r of l) for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let u = 0; u < L; u += 1.5) { const x = a[0] + (b[0] - a[0]) * u / L, z = a[1] + (b[1] - a[1]) * u / L; if (z < -40 && z > -420 && ((x > -300 && x < -128) || (x > 215 && x < 640)) || z < -560 && z > -1200 && x > -605 && x < -560) for (let k = 0; k < 2; k++) { const n = W.rip.length; W.rip.push([x + hash(n, 1) * 4 - (x < -500 ? .5 : 2), z + hash(n, 2) * 4 - 2]); } } }
}
export const LL = (lo, la) => [(lo - W.o[0]) * W.o[2], -(la - W.o[1]) * W.o[3]];
export function H(x, z) {           // zemin yüksekliği (m); deniz 0
  const { x0, z0, G, nx, nz, h } = W, a = clamp((x - x0) / G, 0, nx - 1.001), b = clamp((z - z0) / G, 0, nz - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * nx + i;
  const m = Math.max;
  return ((m(h[k], 0) * (1 - u) + m(h[k + 1], 0) * u) * (1 - v) + (m(h[k + nx], 0) * (1 - u) + m(h[k + nx + 1], 0) * u) * v) / 10;
}
export function isSea(x, z) { const i = Math.round((x - W.x0) / W.G), j = Math.round((z - W.z0) / W.G); return i < 0 || j < 0 || i >= W.nx || j >= W.nz ? z < 0 : W.sd[j * W.nx + i] > 0; }
export function along(r, s) {       // yol üzerinde s metredeki nokta + yön
  const L = r.len; let i = 1; while (i < L.length - 1 && L[i] < s) i++;
  const a = r.p[i - 1], b = r.p[i], d = L[i] - L[i - 1] || 1, t = clamp((s - L[i - 1]) / d, 0, 1);
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), (b[0] - a[0]) / d, (b[1] - a[1]) / d];
}
export const roadY = (r, s, x, z) => r.br ? lerp(r.ya, r.yb, s / r.L) : H(x, z);
export function ground(cx, cz, dy, size) { return { cx, cz, dy, size }; }
export function obb(p) {            // en küçük alanlı dikdörtgen
  let best = null;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1) continue;
    const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (const q of p) { const s = q[0] * ux + q[1] * uz, t = -q[0] * uz + q[1] * ux; a0 = Math.min(a0, s); a1 = Math.max(a1, s); b0 = Math.min(b0, t); b1 = Math.max(b1, t); }
    const A = (a1 - a0) * (b1 - b0); if (!best || A < best.A) best = { A, ux, uz, a0, a1, b0, b1 };
  }
  if (!best) return null; let { A, ux, uz, a0, a1, b0, b1 } = best, w = a1 - a0, d = b1 - b0; const s = (a0 + a1) / 2, t = (b0 + b1) / 2, cx = s * ux - t * uz, cz = s * uz + t * ux;
  if (d > w) { [w, d] = [d, w]; [ux, uz] = [-uz, ux]; }
  return { cx, cz, w, d, ux, uz, A };
}
export function area(p) { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return Math.abs(a / 2); }
