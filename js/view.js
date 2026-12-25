// Görünüm: izometrik kamera, parça (chunk) yönetimi, gölge haritası ve piksel/tilt-shift son işlemi.
import * as THREE from 'three';
import { W, H, LL, hash, clamp } from './world.js';
import { GB } from './geo.js';
import { U, cityMat, groundMat, treeMat, treeDepth, depthMat, depthInst, glowMat } from './mat.js';
import { building, detail, extras } from './city.js';
import { initGround, paint } from './ground.js';
import { modelMat } from './mat.js';

export const EL = 44 * Math.PI / 180, SE = Math.sin(EL), CE = Math.cos(EL);
export const V = { x: 0, z: 0, px: .35, yaw: 0, tilt: true, blur: 45, follow: false, fy: null, pix: 1, w: 1, h: 1, dirty: true, my: null };
export const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 12000);
export let gl; const D2 = 6000;
export const LITE = matchMedia('(pointer:coarse)').matches; const C = 512, GT = 256, TMAX = LITE ? 24 : 48, DMAX = LITE ? 5e5 : 1.6e6; const chunks = [], gtiles = []; let over, overTex;
const q3 = new THREE.Vector3();

// ---- ağaç çizimleri (4×4 atlas, 64 px)
function atlas() {
  const S = 64, c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), im = g.createImageData(256, 256);
  const put = (i, j, x, y, r, gg, b) => { if (x < 0 || y < 0 || x >= S || y >= S) return; const k = ((j * S + y) * 256 + i * S + x) * 4; im.data[k] = r; im.data[k + 1] = gg; im.data[k + 2] = b; im.data[k + 3] = 255; };
  const PAL = [[[20, 48, 34], [34, 84, 42], [52, 116, 46], [80, 148, 54], [118, 178, 70]], [[20, 52, 44], [30, 78, 52], [46, 107, 62], [72, 140, 76], [104, 170, 92]], [[34, 60, 30], [56, 94, 38], [82, 126, 46], [112, 156, 58], [146, 182, 80]], [[22, 54, 34], [40, 92, 42], [62, 126, 48], [94, 160, 58], [134, 188, 76]]];
  for (let k = 0; k < 4; k++) for (let v = 0; v < 4; v++) {
    const P = PAL[k], seed = k * 10 + v, lum = new Float32Array(S * S).fill(-1), r = i => hash(i, seed + 100), blob = (cx, cy, R, base) => { for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) { if (x < 1 || y < 1 || x > 62 || y > 62) continue; const dx = (x - cx) / R, dy = (y - cy) / R, d = dx * dx + dy * dy, e = 1 + .16 * Math.sin(Math.atan2(dy, dx) * 5 + cx); if (d > e) continue; lum[y * S + x] = d > .74 * e && (dx > -.2 || dy > .1) ? 0 : clamp(.62 + (-dx * .5 - dy * .75) * .55 + base + (hash(x * 7 + y * 131, seed) - .5) * .16, .16, 1); } };
    const tr = (x0, x1, y0, y1) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) put(v, k, x, y, x < (x0 + x1) / 2 ? 128 : 88, x < (x0 + x1) / 2 ? 90 : 60, 56); };
    if (k == 1) { tr(30, 34, 54, 63); for (let l = 0; l < 6; l++) { const y = 50 - l * 8, R = 19 - l * 3; for (let i = -2; i <= 2; i++) blob(32 + i * R * .42 + (r(l * 9 + i) - .5) * 3, y + Math.abs(i) * 1.6, R * .42 + 1.5, -Math.max(0, i) * .1 - .02); } }
    else { const n = k == 2 ? 15 : 26; if (k != 2) tr(29, 35, 48, 63); const cy = k == 2 ? 40 : k == 3 ? 27 : 29, rx = k == 2 ? 23 : k == 3 ? 19 : 22, ry = k == 2 ? 15 : 20; blob(32, cy + 2, Math.min(rx, ry), -.3); const L = Array.from({ length: n }, (_, i) => { const a = i * 2.4 + r(i), d = Math.sqrt((i + .5) / n); return [32 + Math.cos(a) * d * rx * .8, cy + Math.sin(a) * d * ry * .78, 5.4 + r(i + 50) * 2.8]; }).sort((a, b) => b[1] - a[1]); for (const [x, y, R] of L.reverse()) blob(x, y, R, -(y - cy) / ry * .22 - (x - 32) / rx * .12); if (k == 2) for (let i = 0; i < 9; i++) put(v, k, 14 + r(i + 80) * 36 | 0, 32 + r(i + 90) * 18 | 0, 214, 168, 96); }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const l = lum[y * S + x]; if (l < 0) continue; const e = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => lum[(y + b) * S + x + a] < 0); const p = P[e ? 0 : Math.min(4, l * 4.99 | 0)]; put(v, k, x, y, ...p); }
  }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.flipY = true; return t;
}

export async function initView(canvas, prog) {
  gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); gl.autoClear = false; gl.info.autoReset = false; gl.sortObjects = false;
  U.uSun.value.set(-.52, .74, .43).normalize(); const nx = Math.ceil((W.x1 - W.x0) / C), nz = Math.ceil((W.z1 - W.z0) / C), tick = () => new Promise(r => setTimeout(r));
  initGround(); over = document.createElement('canvas'); const mw = Math.min(4096, gl.capabilities.maxTextureSize), ow = W.x1 - W.x0, oh = W.z1 - W.z0; prog(.35); await tick();
  paint(over, W.x0, W.z0, ow, mw, Math.round(mw * oh / ow), true); overTex = tex(over); prog(.5); await tick();
  // zemin döşemeleri
  for (let j = 0; j < oh / GT; j++) for (let i = 0; i < ow / GT; i++) { const x = W.x0 + i * GT, z = W.z0 + j * GT, u = { uMap: { value: overTex }, uRect: { value: new THREE.Vector4(W.x0, W.z0, ow, oh) } }, m = new THREE.Mesh(gridGeo(x, z), groundMat(u)); m.matrixAutoUpdate = false; m.userData.d = depthMat; scene.add(m); const sd = m.geometry.attributes.aS.array; gtiles.push({ m, x, z, u, t: null, n: 0, used: 0, sea: sd.every(v => v > 0) && !W.rock.concat(W.pier).some(p => p[0].some(q => q[0] > x - 9 && q[0] < x + GT + 9 && q[1] > z - 9 && q[1] < z + GT + 9)) }); }
  prog(.6); await tick();
  const cell = Array.from({ length: nx * nz }, () => ({ b: [], t: [] })), at = (x, z) => cell[clamp((z - W.z0) / C | 0, 0, nz - 1) * nx + clamp((x - W.x0) / C | 0, 0, nx - 1)];
  for (const b of W.b) at(...b.p[0]).b.push(b); const T = W.trees; const clear = [[37.88458, 40.98434, 17], [37.88011, 40.98706, 25], [37.88471, 40.985, 19], [37.85775, 40.9896, 17], [37.87519, 40.9919, 13]].map(q => [...LL(q[0], q[1]), q[2]]); // simge yapıların önü açık kalsın
  for (let i = 0; i < T.n; i++) { const tx = T.p[i * 2] / 4 + W.x0, tz = T.p[i * 2 + 1] / 4 + W.z0; if (T.k[i] == 255 || clear.some(q => Math.hypot(tx - q[0], (tz - q[1]) * .8 ) < q[2])) continue; const c = at(T.p[i * 2] / 4 + W.x0, T.p[i * 2 + 1] / 4 + W.z0); c.t.push(i); }
  treeMat.uniforms.uAt.value = atlas(); const quad = new THREE.PlaneGeometry(1, 1); quad.translate(0, .5, 0);
  let n = 0; for (const c of cell) {
    if (c.b.length) { const g = new GB(); for (const b of c.b) building(g, b); c.m = add(g.build(), cityMat); }
    if (c.t.length) { const N = c.t.length, a = new Float32Array(N * 4), f = new Float32Array(N * 2); let y0 = 1e9, y1 = 0; const bx = new THREE.Box3(); c.t.forEach((i, k) => { const x = T.p[i * 2] / 4 + W.x0, z = T.p[i * 2 + 1] / 4 + W.z0; let kd = T.k[i]; const r = hash(i, 3), y = H(x, z); if (kd == 3) kd = r < .3 ? 1 : 3; else if (kd == 4) kd = 3; const s = [13.5, 15, 7.4, 10.5][kd] * (.76 + .5 * hash(i, 4)); a.set([x, y, z, s], k * 4); f.set([hash(i, 5) * 4 | 0, 3 - kd], k * 2); bx.expandByPoint(q3.set(x, y, z)); }); const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('aI', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aJ', new THREE.InstancedBufferAttribute(f, 2)); g.instanceCount = N; g.boundingSphere = bx.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 14; c.tm = add(g, treeMat, treeDepth); }
    chunks.push(c); if (++n % 24 == 0) { prog(.6 + .35 * n / cell.length); await tick(); }
  }
  { const g = new GB(); extras(g); add(g.build(), cityMat); }
  { const g = new GB(true); let s = 0; const hx = (x, y, z, k) => { g.box(x, y, z, 2.2, 1.6, 1.8, Math.cos(k), Math.sin(k), [.60, .56, .52].map(v => v * (.85 + .3 * hash(k * 99 | 0, 1))), 3); }; for (const p of W.rock) { const r = p[0]; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let u = 0; u < l; u += 2.1) { s++; hx(a[0] + (b[0] - a[0]) * u / l + hash(s, 1) * 2 - 1, -.2 + hash(s, 2) * .7, a[1] + (b[1] - a[1]) * u / l + hash(s, 3) * 2 - 1, s * 1.7); } } } add(g.build(), modelMat); }
  { // sokak lambası parıltısı
    const L = []; for (const r of W.roads) if (r.c < 6) for (let s = 10, k = 0; s < r.L; s += r.c < 3 ? 30 : 42, k++) { const i = r.len.findIndex(v => v >= s), a = r.p[i - 1], b = r.p[i], t = (s - r.len[i - 1]) / (r.len[i] - r.len[i - 1] || 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, o = (k % 2 ? 1 : -1) * r.w * .5, x = a[0] + (b[0] - a[0]) * t - (b[1] - a[1]) / l * o, z = a[1] + (b[1] - a[1]) * t + (b[0] - a[0]) / l * o; L.push(x, r.br ? r.ya + .5 : H(x, z), z); }
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(L), 3)); g.instanceCount = L.length / 3; V.glow = new THREE.Mesh(g, glowMat); V.glow.frustumCulled = false; V.glow.renderOrder = 5; V.glow.userData.noShadow = true; V.glow.visible = false; }
  post(); resize(); addEventListener('resize', resize); prog(1);
  canvas.addEventListener('webglcontextrestored', () => { for (const g of gtiles) if (g.t) drop(g); lastS = ''; });
}
export function add(g, m, d = depthMat, o = scene) { const e = new THREE.Mesh(g, m); e.matrixAutoUpdate = false; e.userData.d = d; e.userData.m = m; o.add(e); return e; }
function tex(c) { const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; return t; }
function gridGeo(x0, z0) {
  const n = GT / W.G, p = [], s = [], nn = [], ix = [], i0 = Math.round((x0 - W.x0) / W.G), j0 = Math.round((z0 - W.z0) / W.G), h = (i, j) => { i = clamp(i, 0, W.nx - 1); j = clamp(j, 0, W.nz - 1); return Math.max(0, W.h[j * W.nx + i]) / 10; };
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const a = i0 + i, b = j0 + j; p.push(x0 + i * W.G, h(a, b), z0 + j * W.G); s.push(W.sd[clamp(b, 0, W.nz - 1) * W.nx + clamp(a, 0, W.nx - 1)] * 2); const dx = (h(a - 1, b) - h(a + 1, b)) / 32, dz = (h(a, b - 1) - h(a, b + 1)) / 32, l = Math.hypot(dx, 1, dz); nn.push(dx / l, 1 / l, dz / l); if (i < n && j < n) { const k = j * (n + 1) + i; ix.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); } }
  // dilim kenarı: harita bittiğinde aşağı inen toprak
  const edge = (A, B, nx, nz) => { const k = p.length / 3; for (const v of [A, B]) { p.push(p[v * 3], p[v * 3 + 1], p[v * 3 + 2], p[v * 3], -90, p[v * 3 + 2]); s.push(s[v], 260, 0, 0); s.length -= 2; nn.push(nx, 0, nz, nx, 0, nz); } ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); };
  for (let k = 0; k < n; k++) { if (z0 + GT >= W.z1) edge(n * (n + 1) + k, n * (n + 1) + k + 1, 0, 1); if (z0 <= W.z0) edge(k, k + 1, 0, -1); if (x0 <= W.x0) edge(k * (n + 1), (k + 1) * (n + 1), -1, 0); if (x0 + GT >= W.x1) edge(k * (n + 1) + n, (k + 1) * (n + 1) + n, 1, 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 1)); g.setAttribute('aN', new THREE.Float32BufferAttribute(nn, 3)); g.setIndex(ix); g.computeBoundingSphere(); return g;
}

// ---- hedefler ve son işlem
let rtA, rtB, rtC, sm, fsq, fs, fcam, mInk, mBlur; const SMN = 3072;
function post() {
  const T = (w, h, d, f = THREE.NearestFilter) => { const r = new THREE.WebGLRenderTarget(w, h, { minFilter: f, magFilter: f, depthBuffer: !!d }); if (d) { r.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); r.depthTexture.minFilter = r.depthTexture.magFilter = THREE.NearestFilter; } return r; };
  rtA = T(2, 2, 1); rtB = T(2, 2, 0, THREE.LinearFilter); rtC = T(2, 2, 0, THREE.LinearFilter); const N = Math.min(LITE ? 2048 : SMN, gl.capabilities.maxTextureSize); sm = T(N, N, 1); U.uSM.value = sm.depthTexture;
  fs = new THREE.Scene(); fcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); fsq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); fsq.frustumCulled = false; fs.add(fsq); const vs = `varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`, sh = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: 'varying vec2 v;' + f, depthTest: false, depthWrite: false });
  mInk = sh({ tC: { value: null }, tD: { value: null }, r: { value: new THREE.Vector2() }, px: U.uPx, uN: U.uN }, `uniform sampler2D tC,tD; uniform vec2 r; uniform float px,uN; float D(vec2 o){return texture2D(tD,v+o*r).r*${(12000 - 1).toFixed(1)};}
   void main(){ vec3 c=texture2D(tC,v).rgb; float d=D(vec2(0.)),a=D(vec2(1.,0.)),b=D(vec2(-1.,0.)),e=D(vec2(0.,1.)),f=D(vec2(0.,-1.)); float T=px*3.2+.55; float far=max(max(a,b),max(e,f))-d; float fade=1.-smoothstep(1.3,3.,px); float k=smoothstep(T,T*1.5,far); if(d<11990.)c=mix(c,c*vec3(.33,.34,.46),k*.85*fade);
   float cr=max(abs(a+b-2.*d),abs(e+f-2.*d)); if(k<.1)c*=1.-.16*fade*smoothstep(px*.7,px*1.4,cr);
   float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.12); c=c/(1.+max(vec3(0.),c-.82)*.9); vec2 q=mod(floor(v/r),2.); float di=(q.x+q.y*2.-mod(q.x*q.y,2.)*2.)/3.-.5; c=floor(c*26.+.5+di*.5)/26.; gl_FragColor=vec4(c,1.); }`);
  mBlur = sh({ t: { value: null }, dir: { value: new THREE.Vector2() }, f: { value: .5 }, s: { value: 0 } }, `uniform sampler2D t; uniform vec2 dir; uniform float f,s; void main(){ float k=smoothstep(.13,.62,abs(v.y-f)); vec2 o=dir*k*s; vec4 c=texture2D(t,v)*.16; float w=.16; for(int i=1;i<8;i++){float g=exp(-float(i*i)/22.)*.16; c+=(texture2D(t,v+o*float(i))+texture2D(t,v-o*float(i)))*g; w+=2.*g;} c/=w; if(dir.x==0.)c.rgb=mix(c.rgb,c.rgb*1.06,k); gl_FragColor=vec4(c.rgb,1.); }`);
}
function pass(m, t) { fsq.material = m; gl.setRenderTarget(t); gl.render(fs, fcam); }
export function resize() {
  const w = V.w = innerWidth || 800, h = V.h = innerHeight || 600, dpr = Math.min(devicePixelRatio || 1, cap); gl.setPixelRatio(dpr); gl.setSize(w, h, false); V.dpr = dpr;
  const k = V.k = dpr / V.pix, rw = V.rw = Math.ceil(w * k / dpr * Math.min(dpr, 1.5)), rh = V.rh = Math.ceil(h * k / dpr * Math.min(dpr, 1.5)); V.rs = rw / w; rtA.setSize(rw, rh); rtB.setSize(Math.round(w * dpr), Math.round(h * dpr)); rtC.setSize(Math.round(w * dpr), Math.round(h * dpr)); mInk.uniforms.r.value.set(1 / rw, 1 / rh); V.dirty = true;
}
let cap = 2; export const lowRes = v => { cap = v; resize(); };
export const setPix = p => { V.pix = p; resize(); };
const F = new THREE.Vector3(), R = new THREE.Vector3(), UP = new THREE.Vector3(), foc = new THREE.Vector3(); let lastS = '', sceneSun = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 6000);
export function project(x, y, z) { const dx = x - V.x, dz = z - V.z, c = Math.cos(V.yaw), s = Math.sin(V.yaw), r = dx * c + dz * s, f = -dx * s + dz * c; return [V.w / 2 + r / V.px, V.h / 2 + (f * SE - y * CE) / V.px]; }
export function unproject(sx, sy) { const r = (sx - V.w / 2) * V.px, f = (sy - V.h / 2) * V.px / SE, c = Math.cos(V.yaw), s = Math.sin(V.yaw); return [V.x + r * c - f * s, V.z + r * s + f * c]; }
export function pickGround(sx, sy) { const [x, z] = unproject(sx, sy), fx = -Math.sin(V.yaw), fz = Math.cos(V.yaw), t = CE / SE; for (let h = 620; h >= 0; h -= 4) { const X = x + fx * h * t, Z = z + fz * h * t; if (H(X, Z) >= h - 4) return [X, H(X, Z), Z]; } return [x, 0, z]; }
export function centerOn(x, y, z) { const t = y * CE / SE; V.x = x + Math.sin(V.yaw) * t; V.z = z - Math.cos(V.yaw) * t; }
export function limit() { V.px = clamp(V.px, .09, 9); V.x = clamp(V.x, W.x0, W.x1); V.z = clamp(V.z, W.z0 - 700, W.z1); }

let ltile = 0, frame = 0, details = [];
export function render(t, before) {
  limit(); frame++; const c = Math.cos(V.yaw), s = Math.sin(V.yaw); R.set(c, 0, s); UP.set(s * SE, CE, -c * SE); F.set(s * CE, -SE, -c * CE);
  const up = V.px * V.w / V.rw; // piksel ızgarasına oturt: kaydırırken titremesin
  let a = V.x * c + V.z * s, b = (V.x * s - V.z * c) * SE; a = Math.round(a / up) * up; b = Math.round(b / up) * up / SE; const X = a * c + b * s, Z = a * s - b * c;
  cam.left = -V.rw * up / 2; cam.right = -cam.left; cam.top = V.rh * up / 2; cam.bottom = -cam.top; cam.near = 1; cam.far = 12000; cam.position.set(X, 0, Z).addScaledVector(F, -D2); cam.up.copy(UP); cam.lookAt(X, 0, Z); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  U.uT.value = t; U.uPx.value = up; U.uR.value.copy(R); U.uK.value = 1 / CE; if (V.glow) V.glow.visible = U.uN.value > .03;
  const [fx, fy, fz] = pickGround(V.w / 2, V.h / 2); foc.set(fx, fy, fz); V.f = foc; tilesFor(up); detailsFor(up);
  gl.info.reset(); shadowPass(up, before);
  gl.setRenderTarget(rtA); gl.setClearColor(U.uN.value > .5 ? 0x0a1022 : 0xa9d3dc, 1); gl.clear(); gl.render(scene, cam); if (V.glow?.visible) { fsGlow.children.length || fsGlow.add(V.glow); gl.render(fsGlow, cam); }
  mInk.uniforms.tC.value = rtA.texture; mInk.uniforms.tD.value = rtA.depthTexture;
  if (!V.tilt) pass(mInk, null); else { pass(mInk, rtB); const m = mBlur.uniforms, st = V.blur / 100 * V.h * .0052; m.s.value = st; m.f.value = V.fy ?? .5; m.t.value = rtB.texture; m.dir.value.set(1 / V.w, 0); pass(mBlur, rtC); m.t.value = rtC.texture; m.dir.value.set(0, 1 / V.h); pass(mBlur, null); }
}
const fsGlow = new THREE.Scene();
function shadowPass(up) {
  const r = Math.min(5200, Math.hypot(V.rw * up / 2, V.rh * up / 2 / SE) * 1.04 + 50), sun = U.uSun.value, N = sm.width, tx = 2 * r / N, cm = sceneSun;
  const k = [foc.x, foc.y, foc.z, r, sun.x, V.moving ? frame >> 1 : V.alive ? frame / 14 | 0 : 0, details.length].map(v => Math.round(v * 4)).join(); if (k === lastS) return; lastS = k;
  const z = sun, x = new THREE.Vector3(z.z, 0, -z.x).normalize(), y = new THREE.Vector3().crossVectors(z, x); const a = Math.round(foc.dot(x) / tx) * tx, b = Math.round(foc.dot(y) / tx) * tx, d = foc.dot(z); const p = new THREE.Vector3().addScaledVector(x, a).addScaledVector(y, b).addScaledVector(z, d);
  cm.left = cm.bottom = -r; cm.right = cm.top = r; cm.near = 1; cm.far = 8000; cm.up.copy(y); cm.position.copy(p).addScaledVector(z, 4000); cm.lookAt(p); cm.updateProjectionMatrix(); cm.updateMatrixWorld(); U.uSMM.value.multiplyMatrices(cm.projectionMatrix, cm.matrixWorldInverse); U.uST.value = tx; U.uLR.value.set(z.z, 0, -z.x).normalize(); U.uLK.value = 1;
  const old = []; scene.traverse(o => { if (!o.isMesh) return; old.push(o, o.material, o.visible); if (o.userData.noShadow) o.visible = false; else o.material = o.isInstancedMesh ? depthInst : o.userData.d || depthMat; });
  gl.setRenderTarget(sm); gl.setClearColor(0xffffff, 1); gl.clear(); gl.render(scene, cm); for (let i = 0; i < old.length; i += 3) { old[i].material = old[i + 1]; old[i].visible = old[i + 2]; }
}
function tilesFor(up) { // yakında 0,25 m/px zemin dokusu; en çok 60 doku bellekte
  const need = []; if (up < 1.15) for (const g of gtiles) { if (g.sea) continue; const cx = g.x + GT / 2, cz = g.z + GT / 2, [sx, sy] = project(cx, H(cx, cz), cz), m = GT * .8 / V.px + 60; if (sx > -m && sx < V.w + m && sy > -m && sy < V.h + m) need.push([Math.hypot(sx - V.w / 2, sy - V.h / 2), g]); }
  need.sort((a, b) => a[0] - b[0]); let made = 0; for (const [, g] of need.slice(0, TMAX - 4)) { g.used = frame; const n = up < .55 && !LITE || up < .22 ? 1024 : 512; if ((!g.t || g.n < n) && made < 1) { made++; if (g.t) g.t.dispose(); else ltile++; g.n = n; const c = document.createElement('canvas'); paint(c, g.x, g.z, GT, n, n); g.t = tex(c); g.t.onUpdate = () => { c.width = c.height = 1; }; g.u.uMap.value = g.t; g.u.uRect.value.set(g.x, g.z, GT, GT); } }
  if (ltile > TMAX) for (const g of gtiles.filter(g => g.t && g.used < frame - 5).sort((a, b) => a.used - b.used).slice(0, ltile - TMAX + 4)) drop(g);
}
function drop(g) { g.t.dispose(); g.t = null; g.n = 0; ltile--; g.u.uMap.value = overTex; g.u.uRect.value.set(W.x0, W.z0, W.x1 - W.x0, W.z1 - W.z0); }
function detailsFor(up) {
  const nx = Math.ceil((W.x1 - W.x0) / C); let made = 0; for (let i = 0; i < chunks.length; i++) { const c = chunks[i]; if (!c.b.length) continue; const cx = W.x0 + (i % nx + .5) * C, cz = W.z0 + ((i / nx | 0) + .5) * C, [sx, sy] = project(cx, H(cx, cz), cz), m = C * .75 / V.px, on = up < .5 && sx > -m && sx < V.w + m && sy > -m && sy < V.h + m; if (on && !c.d && made < 1) { made++; const g = new GB(true); for (const b of c.b) detail(g, b); c.d = g.i.length ? add(g.build(), modelMat) : { visible: false }; c.dn = g.p.length / 3; c.du = frame; details.push(c); } if (c.d) { c.d.visible = on; if (on) c.du = frame; } }
  let sum = details.reduce((s, c) => s + c.dn, 0); if (sum > DMAX || up > 1.5) { details.sort((a, b) => a.du - b.du); while (details.length && details[0].du < frame - 5 && (sum > DMAX || up > 1.5)) { const c = details.shift(); sum -= c.dn; if (c.d.geometry) { scene.remove(c.d); c.d.geometry.dispose(); } c.d = null; } }
}
export const overview = () => over;
