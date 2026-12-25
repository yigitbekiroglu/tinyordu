// Köşe biriktirici: duvar, çatı, kutu, silindir, kubbe...
import * as THREE from 'three';
export class GB {
  constructor(model) { this.p = []; this.n = []; this.c = []; this.u = []; this.w = []; this.i = []; this.model = model; this.y0 = 0; this.W = [0, .5, 0, 0]; }
  v(x, y, z, n, c, t, u = 0, v = 0, w = this.W) { this.p.push(x, y, z); this.n.push(n[0], n[1], n[2]); this.c.push(c[0], c[1], c[2], this.model ? (c[3] ?? 0) : t / 16); if (!this.model) { this.u.push(u, v); this.w.push(w[0], w[1], w[2], w[3]); } return this.p.length / 3 - 1; }
  tri(a, b, c, col, t = 3, w) { const n = nrm(a, b, c); if (n[1] < -.01 && !this.under) n.forEach((_, i) => n[i] *= -1); const k = [a, b, c].map(q => this.v(q[0], q[1], q[2], n, col, t, q[3] ?? 0, q[4] ?? 0, w)); this.i.push(...k); }
  quad(a, b, c, d, n, col, t = 3, uv = [0, 0, 1, 0, 1, 1, 0, 1], w) { const k = [a, b, c, d].map((q, i) => this.v(q[0], q[1], q[2], n, col, t, uv[i * 2], uv[i * 2 + 1], w)); this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]); }
  wall(ax, az, bx, bz, y0, y1, col, t = 0, base = y0, w4) { const l = Math.hypot(bx - ax, bz - az); if (l < .05) return; const n = [(bz - az) / l, 0, -(bx - ax) / l]; this.quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], n, col, t, [0, y0 - base, l, y0 - base, l, y1 - base, 0, y1 - base], w4 && [l, w4[1], w4[2], w4[3]]); }
  ring(p, y0, y1, col, t, base, w4) { for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; this.wall(a[0], a[1], b[0], b[1], y0, y1, col, t, base, w4); } }
  flat(p, y, col, t = 2, up = 1) { const f = THREE.ShapeUtils.triangulateShape(p.map(q => new THREE.Vector2(q[0], q[1])), []); const k = p.map(q => this.v(q[0], y, q[1], [0, up, 0], col, t, q[0], q[1])); for (const q of f) this.i.push(k[q[0]], k[q[1]], k[q[2]]); }
  prism(p, y0, y1, col, t = 3, top = col, tt = 2, w4) { this.ring(p, y0, y1, col, t, y0, w4 || [1, .5, y1 - y0, 0]); this.flat(p, y1, top, tt); }
  box(cx, y, cz, w, h, d, ux, uz, col, t = 3, top = col, tt = 3, w4) { this.prism(rect(cx, cz, w, d, ux, uz), y, y + h, col, t, top, tt, w4); }
  // yüzleri kapalı küçük kutu, altı da var
  cyl(cx, cz, y0, y1, r0, r1, col, t = 3, seg = 12, cap = true, w4) { const P = r => Array.from({ length: seg }, (_, i) => [cx + Math.cos(i / seg * 6.2832) * r, cz + Math.sin(i / seg * 6.2832) * r]); const a = P(r0), b = P(r1), s = (r0 - r1) / (y1 - y0 || 1), per = 6.2832 * r0; for (let i = 0; i < seg; i++) { const j = (i + 1) % seg, m = (i + .5) / seg * 6.2832, n = norm([Math.cos(m), s, Math.sin(m)]); this.quad([a[i][0], y0, a[i][1]], [a[j][0], y0, a[j][1]], [b[j][0], y1, b[j][1]], [b[i][0], y1, b[i][1]], n, col, t, [i / seg * per, 0, (i + 1) / seg * per, 0, (i + 1) / seg * per, y1 - y0, i / seg * per, y1 - y0], w4 || [per, .5, y1 - y0, 0]); } if (cap && r1 > .05) this.flat(b, y1, col, 3); }
  dome(cx, cz, y, r, col, k = 1, seg = 14, half) { const R = 5; for (let j = 0; j < R; j++) { const a = j / R * 1.5708, b = (j + 1) / R * 1.5708; for (let i = 0; i < seg; i++) { const s = i / seg * 6.2832, e = (i + 1) / seg * 6.2832; const q = (th, ph) => [cx + Math.cos(th) * Math.cos(ph) * r, y + Math.sin(ph) * r * k, cz + Math.sin(th) * Math.cos(ph) * r]; const m = (s + e) / 2, f = (a + b) / 2, cc = i % 2 ? col : col.map(v => v * .93); this.quad(q(s, a), q(e, a), q(e, b), q(s, b), [Math.cos(m) * Math.cos(f), Math.sin(f), Math.sin(m) * Math.cos(f)], cc, 3); } } }
  // kırma çatı (dikdörtgen üstüne)
  hip(cx, cz, w, d, ux, uz, y, h, col, t = 1, inset = .5) { const X = (s, k) => [cx + s * ux - k * uz, cz + s * uz + k * ux], a = w / 2, b = d / 2, e = Math.max(0, a - b * inset * 2); const P = (s, k, yy) => { const q = X(s, k); return [q[0], yy, q[1]]; }; const A = P(-a, -b, y), B = P(a, -b, y), C = P(a, b, y), D = P(-a, b, y), E = P(-e, 0, y + h), F = P(e, 0, y + h), sl = Math.hypot(b, h), s2 = Math.hypot(a - e, h), N = (s, k, l) => { const n = norm([s * ux - k * uz, l, s * uz + k * ux]); return n; }; const nl = b / h;
    this.quad(A, B, F, E, N(0, -1, nl), col, t, [-a, 0, a, 0, e, sl, -e, sl]); this.quad(C, D, E, F, N(0, 1, nl), col, t, [a, 0, -a, 0, -e, sl, e, sl]);
    const nn = (a - e) / h; for (const [p, q, r, s] of [[B, C, F, 1], [D, A, E, -1]]) { const n = a - e < .01 ? [s * ux, 0, s * uz] : N(s, 0, nn); const k = [[p, -b, 0], [q, b, 0], [r, 0, s2]].map(o => this.v(...o[0], n, col, t, o[1], o[2])); this.i.push(...k); } }
  build() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('aN', new THREE.BufferAttribute(Int8Array.from(this.n, v => Math.round(v * 127)), 3, true)); g.setAttribute('aC', new THREE.BufferAttribute(Uint8Array.from(this.c, v => Math.max(0, Math.min(255, Math.round(v * 255)))), 4, true));
    if (!this.model) { g.setAttribute('aU', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('aW', new THREE.Float32BufferAttribute(this.w, 4)); }
    g.setIndex(this.i); g.computeBoundingSphere(); return g;
  }
}
export const rect = (cx, cz, w, d, ux, uz) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [cx + a * w / 2 * ux - b * d / 2 * uz, cz + a * w / 2 * uz + b * d / 2 * ux]);
export const norm = n => { const l = Math.hypot(...n) || 1; return n.map(v => v / l); };
const nrm = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return norm([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]); };
export const hex = (s, a) => { const n = parseInt(s.slice(1), 16), c = [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; if (a !== undefined) c.push(a); return c; };
