/**
 * Vehicles: modern compact sedan, compact SUV, step-through scooter, commuter motorcycle (generic designs,
 * no brands). Front = +Z, origin at the ground centre.
 *
 * Bodies are "pillow" surfaces: a closed side outline (z, y) with a per-edge rounding radius, inflated
 * across the width by a half-width field hw(z, y) through a superellipse edge roll. One smooth, crease-free
 * mesh per panel (hood crown, wrapped nose, tumblehome, shoulder, tucked sills, rolled arch lips), and an
 * analytic surface we can project details onto: lamps, grille, shut lines, cladding and trim are thin
 * conforming patches, so everything sits ON the body instead of floating boxes.
 */
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { M, blackGlass, cachedGeo, carPaint, cylGeo, dye, finish, glow, latheGeo, put, rb, rcylGeo, strut, tubeGeo, worldUV, type Mat, type V3 } from "./kit";

const G = () => new THREE.Group();
type P2 = [number, number];
const sm = THREE.MathUtils.smoothstep;
const clamp = THREE.MathUtils.clamp;
const gauss = (t: number, s: number) => Math.exp(-(t * t) / (s * s));
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/* ================================================================== outlines */
/** closed side outline in (z, y) with a rounding radius per point (how far the edge rolls in) */
class Outline {
  p: P2[] = [];
  r: number[] = [];
  private lp() { return this.p[this.p.length - 1]; }
  private lr() { return this.r[this.r.length - 1]; }
  m(z: number, y: number, r: number) { this.p.push([z, y]); this.r.push(r); return this; }
  l(z: number, y: number, r: number) { return this.m(z, y, r); }
  q(cz: number, cy: number, z: number, y: number, r: number, n = 6) {
    const [z0, y0] = this.lp(), r0 = this.lr();
    for (let i = 1; i <= n; i++) {
      const t = i / n, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t;
      this.m(a * z0 + b * cz + c * z, a * y0 + b * cy + c * y, r0 + (r - r0) * t);
    }
    return this;
  }
  c(c1z: number, c1y: number, c2z: number, c2y: number, z: number, y: number, r: number, n = 8) {
    const [z0, y0] = this.lp(), r0 = this.lr();
    for (let i = 1; i <= n; i++) {
      const t = i / n, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
      this.m(a * z0 + b * c1z + c * c2z + d * z, a * y0 + b * c1y + c * c2y + d * y, r0 + (r - r0) * t);
    }
    return this;
  }
  arc(cz: number, cy: number, R: number, a0: number, a1: number, r: number, n = 12) {
    for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; this.m(cz + R * Math.cos(a), cy + R * Math.sin(a), r); }
    return this;
  }
}

/** polygon helpers for patch outlines (u, v) */
function rrect(u0: number, v0: number, u1: number, v1: number, rad: number, n = 3): P2[] {
  const r = Math.min(rad, (u1 - u0) / 2, (v1 - v0) / 2);
  const out: P2[] = [];
  const corner = (cu: number, cv: number, a0: number) => { for (let i = 0; i <= n; i++) { const a = a0 + (Math.PI / 2) * (i / n); out.push([cu + Math.cos(a) * r, cv + Math.sin(a) * r]); } };
  corner(u1 - r, v0 + r, -Math.PI / 2); corner(u1 - r, v1 - r, 0); corner(u0 + r, v1 - r, Math.PI / 2); corner(u0 + r, v0 + r, Math.PI);
  return out;
}
function polySpan(poly: P2[], u: number): [number, number] | null {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    if ((a[0] - u) * (b[0] - u) > 0 || a[0] === b[0]) continue;
    const v = a[1] + ((u - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
    lo = Math.min(lo, v); hi = Math.max(hi, v);
  }
  return lo <= hi ? [lo, hi] : null;
}

/* ================================================================== pillow surfaces */
interface Seg { az: number; ay: number; bz: number; by: number; r: number }
interface GeoOpts { step?: number; endF?: number; endR?: number; dense?: [number, number, number][]; rows?: [number, number, number]; lines?: number[]; k?: number }
type Hit = { p: THREE.Vector3; n: THREE.Vector3 } | null;

class Pillow {
  segs: Seg[] = [];
  poly: P2[] = [];
  rad: number[] = [];
  zmin = Infinity; zmax = -Infinity;
  constructor(o: Outline, public hw: (z: number, y: number) => number, public n = 3) {
    const p: P2[] = [], r: number[] = [];
    o.p.forEach((q, i) => { const l = p[p.length - 1]; if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > 1e-5) { p.push(q); r.push(o.r[i]); } });
    if (Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 1e-5) { p.pop(); r.pop(); }
    this.poly = p; this.rad = r;
    for (let i = 0; i < p.length; i++) {
      const j = (i + 1) % p.length;
      this.segs.push({ az: p[i][0], ay: p[i][1], bz: p[j][0], by: p[j][1], r: Math.max(0.004, (r[i] + r[j]) / 2) });
      this.zmin = Math.min(this.zmin, p[i][0]); this.zmax = Math.max(this.zmax, p[i][0]);
    }
  }
  /** signed distance to the outline in units of the local rounding radius (>0 inside) */
  q(z: number, y: number) {
    let best = Infinity, inside = false;
    for (const s of this.segs) {
      if ((s.ay > y) !== (s.by > y) && z < s.az + ((y - s.ay) * (s.bz - s.az)) / (s.by - s.ay)) inside = !inside;
      const dz = s.bz - s.az, dy = s.by - s.ay, L2 = dz * dz + dy * dy;
      const t = L2 > 0 ? clamp(((z - s.az) * dz + (y - s.ay) * dy) / L2, 0, 1) : 0;
      const d = Math.hypot(z - s.az - t * dz, y - s.ay - t * dy) / s.r;
      if (d < best) best = d;
    }
    return inside ? best : -best;
  }
  /** half-width of the surface at (z, y): superellipse roll-off near the outline */
  X(z: number, y: number) {
    const q = this.q(z, y), a = Math.min(1, Math.abs(q));
    return Math.sign(q) * Math.pow(1 - Math.pow(1 - a, this.n), 1 / this.n) * this.hw(z, y);
  }
  private vspan(z: number): [number, number, number, number] | null {
    let lo = Infinity, hi = -Infinity, rlo = 0.05, rhi = 0.05;
    for (const s of this.segs) {
      if ((s.az - z) * (s.bz - z) > 0 || s.az === s.bz) continue;
      const y = s.ay + ((z - s.az) / (s.bz - s.az)) * (s.by - s.ay);
      if (y < lo) { lo = y; rlo = s.r; }
      if (y > hi) { hi = y; rhi = s.r; }
    }
    return lo < hi ? [lo, hi, rlo, rhi] : null;
  }
  private hspan(y: number): [number, number] | null {
    let lo = Infinity, hi = -Infinity;
    for (const s of this.segs) {
      if ((s.ay - y) * (s.by - y) > 0 || s.ay === s.by) continue;
      const z = s.az + ((y - s.ay) / (s.by - s.ay)) * (s.bz - s.az);
      lo = Math.min(lo, z); hi = Math.max(hi, z);
    }
    return lo < hi ? [lo, hi] : null;
  }
  private grad(z: number, y: number) {
    const e = 0.002;
    return [(this.X(z, y + e) - this.X(z, y - e)) / (2 * e), (this.X(z + e, y) - this.X(z - e, y)) / (2 * e)];
  }
  private hit(x: number, y: number, z: number, off: number): Hit {
    const [gy, gz] = this.grad(z, y);
    const n = V(Math.sign(x), -gy, -gz).normalize();
    return { p: V(x, y, z).addScaledVector(n, off), n };
  }
  /** point on the side s (+1 = +x) at (z, y), pushed out by off along the normal */
  side(z: number, y: number, s: number, off = 0.003): Hit {
    const x = this.X(z, y);
    if (x < -1e-4) return null;
    const [gy, gz] = this.grad(z, y);
    const n = V(s, -gy, -gz).normalize();
    return { p: V(s * Math.max(0, x), y, z).addScaledVector(n, off), n };
  }
  /** point on the front (dir +1) or rear (dir -1) face at (x, y) */
  end(x: number, y: number, dir: 1 | -1, off = 0.003): Hit {
    const sp = this.hspan(y);
    if (!sp) return null;
    const zb = dir > 0 ? sp[1] : sp[0];
    const ax = Math.abs(x), lim = Math.min(0.9, (sp[1] - sp[0]) * 0.5);
    // march inward from the outline until the surface is wide enough, then bisect
    let b = zb, a = zb, found = false;
    for (let t = 0.01; t <= lim; t += 0.01) { a = zb - dir * t; if (this.X(a, y) >= ax) { found = true; break; } b = a; }
    if (!found) return null;
    for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (this.X(m, y) >= ax) a = m; else b = m; }
    return this.hit(x, y, (a + b) / 2, off);
  }
  /** point on the top at (x, z) */
  top(x: number, z: number, off = 0.003): Hit {
    const sp = this.vspan(z);
    if (!sp) return null;
    let a = sp[1] - Math.min(0.5, (sp[1] - sp[0]) * 0.5), b = sp[1];
    const ax = Math.abs(x);
    if (this.X(z, a) < ax) return null;
    for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (this.X(z, m) >= ax) a = m; else b = m; }
    return this.hit(x, (a + b) / 2, z, off);
  }
  /**
   * A skin over the part of this surface above y = yc (roofs): the outline is clipped at yc and pushed out
   * by `by` along its normal, and the half-width grows by `by`, so the skin sits just proud of the glass.
   */
  cap(yc: number, by: number, n = this.n) {
    const P = this.poly, Rr = this.rad, N = P.length;
    let area = 0;
    for (let i = 0; i < N; i++) { const a = P[i], b = P[(i + 1) % N]; area += a[0] * b[1] - b[0] * a[1]; }
    const sgn = area > 0 ? 1 : -1;
    const o = new Outline();
    for (let i = 0; i < N; i++) {
      const a = P[i], b = P[(i + 1) % N], ia = a[1] >= yc, ib = b[1] >= yc;
      if (ia) {
        const pr = P[(i - 1 + N) % N];
        let nz = (b[1] - pr[1]) * sgn, ny = -(b[0] - pr[0]) * sgn;
        const l = Math.hypot(nz, ny) || 1; nz /= l; ny /= l;
        o.m(a[0] + nz * by, a[1] + ny * by, Rr[i]);
      }
      if (ia !== ib) { const t = (yc - a[1]) / (b[1] - a[1]); o.m(a[0] + t * (b[0] - a[0]), yc, 0.008); }
    }
    return new Pillow(o, (z, y) => this.hw(z, y) + by, n);
  }
  /** the closed, smooth-shaded mesh (both halves merged on the centre seam) */
  geo(key: string, o: GeoOpts = {}) {
    return cachedGeo(`pillow|${key}`, () => {
      const step = o.step ?? 0.1, eF = o.endF ?? 0.25, eR = o.endR ?? 0.25, K = o.k ?? 6;
      const span = this.zmax - this.zmin;
      let zs: number[] = [];
      for (let k = 0; k <= K; k++) { zs.push(this.zmax - Math.min(eF, span / 2) * (k / K) ** 2); zs.push(this.zmin + Math.min(eR, span / 2) * (k / K) ** 2); }
      for (let z = this.zmin + eR; z < this.zmax - eF; z += step) zs.push(z);
      for (const [a, b, s] of o.dense ?? []) for (let z = a; z <= b; z += s) zs.push(z);
      const eps = span * 1e-4;
      zs = zs.map((z) => clamp(z, this.zmin + eps, this.zmax - eps)).sort((a, b) => a - b);
      const cols: number[] = [];
      for (const z of zs) if (!cols.length || z - cols[cols.length - 1] > 0.004) cols.push(z);
      const [KB, KM, KT] = o.rows ?? [3, 3, 5];
      const R = KB + 1 + KM + KT + 1 + (o.lines?.length ?? 0);
      const pos: number[] = [];
      const colY: number[][] = [];
      for (const z of cols) {
        const sp = this.vspan(z)!;
        const [yb, yt, rb_, rt] = sp ?? [0, 0, 0.05, 0.05];
        const h = yt - yb, bb = Math.min(rb_, 0.4 * h), bt = Math.min(rt, 0.4 * h);
        const ys: number[] = [];
        for (let k = 0; k <= KB; k++) ys.push(yb + bb * (k / KB) ** 2);
        for (let k = 1; k <= KM; k++) ys.push(yb + bb + ((h - bb - bt) * k) / (KM + 1));
        for (let k = KT; k >= 0; k--) ys.push(yt - bt * (k / KT) ** 2);
        // fixed feature rows (shoulder creases) so slope breaks stay crisp
        for (const yl of o.lines ?? []) ys.push(clamp(yl, yb, yt));
        ys.sort((p, q) => p - q);
        colY.push(ys);
      }
      for (const s of [1, -1]) cols.forEach((z, i) => { for (const y of colY[i]) pos.push(s * Math.max(0, this.X(z, y)), y, z); });
      const idx: number[] = [];
      const C = cols.length, half = C * R;
      for (let i = 0; i < C - 1; i++) for (let j = 0; j < R - 1; j++) {
        const a = i * R + j, b = (i + 1) * R + j, c = b + 1, d = a + 1;
        idx.push(a, c, b, a, d, c);
        idx.push(half + a, half + b, half + c, half + a, half + c, half + d);
      }
      let g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g = mergeVertices(g, 1e-5);
      g.computeVertexNormals();
      return worldUV(g, false);
    });
  }
}

/** thin conforming sheet over a (u, v) outline mapped onto a surface by `surf` (already offset) */
function patchGeo(key: string, surf: (u: number, v: number) => Hit, out: P2[], cols = 10, rows = 2) {
  return cachedGeo(`vpatch|${key}`, () => {
    let umin = Infinity, umax = -Infinity;
    for (const p of out) { umin = Math.min(umin, p[0]); umax = Math.max(umax, p[0]); }
    const e = (umax - umin) * 1e-3;
    const pos: number[] = [], ok: boolean[] = [], nr: THREE.Vector3[] = [];
    for (let i = 0; i <= cols; i++) {
      const u = clamp(umin + ((umax - umin) * i) / cols, umin + e, umax - e);
      const sp = polySpan(out, u);
      for (let j = 0; j <= rows; j++) {
        const h = sp ? surf(u, sp[0] + ((sp[1] - sp[0]) * j) / rows) : null;
        ok.push(!!h);
        pos.push(h ? h.p.x : 0, h ? h.p.y : 0, h ? h.p.z : 0);
        nr.push(h ? h.n : V(0, 1, 0));
      }
    }
    const R = rows + 1, idx: number[] = [];
    const A = V(), B = V(), Cc = V();
    const tri = (a: number, b: number, c: number) => {
      A.fromArray(pos, a * 3); B.fromArray(pos, b * 3).sub(A); Cc.fromArray(pos, c * 3).sub(A);
      if (B.cross(Cc).dot(nr[a]) >= 0) idx.push(a, b, c); else idx.push(a, c, b);
    };
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const a = i * R + j, b = (i + 1) * R + j, c = b + 1, d = a + 1;
      if (ok[a] && ok[b] && ok[c]) tri(a, b, c);
      if (ok[a] && ok[c] && ok[d]) tri(a, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return worldUV(g, false);
  });
}
/** both-side patch: outline in (z, y) on the pillow's flanks */
function sidePatch(g: THREE.Object3D, key: string, body: Pillow, out: P2[], m: Mat, off = 0.003, cols = 10, rows = 2, sides: number[] = [1, -1]) {
  for (const s of sides) put(g, patchGeo(`${key}|${s}|${off}`, (z, y) => body.side(z, y, s, off), out, cols, rows), m, [0, 0, 0], undefined, undefined, false);
}
/** front (+1) / rear (-1) patch: outline in (x, y) */
function endPatch(g: THREE.Object3D, key: string, body: Pillow, dir: 1 | -1, out: P2[], m: Mat, off = 0.003, cols = 10, rows = 2) {
  put(g, patchGeo(`${key}|${dir}|${off}`, (x, y) => body.end(x, y, dir, off), out, cols, rows), m, [0, 0, 0], undefined, undefined, false);
}
const mirrorX = (pts: P2[]): P2[] => pts.map(([u, v]) => [-u, v] as P2).reverse();
/** place a small part on a surface hit, oriented so its +Y follows the normal */
function onSurf(g: THREE.Object3D, h: Hit, geo: THREE.BufferGeometry, m: Mat) {
  if (!h) return;
  const me = put(g, geo, m, [h.p.x, h.p.y, h.p.z], undefined, undefined, false);
  me.quaternion.setFromUnitVectors(V(0, 1, 0), h.n);
}

/* ================================================================== materials */
const RUBBER = () => finish("paint.charcoal", "#18181A", { rough: 0.9, flat: true });
const MATTE = () => finish("paint.charcoal", "#1B1C1E", { rough: 0.62, flat: true });
const GLOSS = () => finish("paint.charcoal", "#08090A", { rough: 0.14, flat: true });
const GLASS = () => blackGlass("#18212A");
const SMOKE = () => blackGlass("#2A3138");
const ALLOY = () => finish("metal.brushed", "#C9CDD2", { rough: 0.26, metal: 0.92, flat: true });
const GUNMETAL = () => finish("metal.brushed", "#4E5258", { rough: 0.32, metal: 0.88, flat: true });
const SILVER = () => finish("metal.brushed", "#AEB2B7", { rough: 0.38, metal: 0.7, flat: true });
const DARKMETAL = () => finish("metal.brushed", "#2A2C2F", { rough: 0.45, metal: 0.7, flat: true });
const PLATE = () => finish("paint.white", "#F2F2EE", { rough: 0.45, flat: true });
const SHUT = () => finish("paint.charcoal", "#0B0B0C", { rough: 0.8, flat: true });
const LED = () => glow("#F2F6FF", 2.2);
const TAIL = () => glow("#C2161A", 1.4);
const TAILGLASS = () => finish("paint.charcoal", "#5A0D10", { rough: 0.12, metal: 0.1, flat: true });
const AMBER = () => glow("#FF9A1F", 1.0);
let linerM: THREE.Material | null = null;
const LINER = () => {
  if (!linerM) { linerM = (finish("paint.charcoal", "#0D0D0E", { rough: 0.95, flat: true }) as THREE.Material).clone(); linerM.side = THREE.DoubleSide; linerM.userData = { derivedFrom: "paint.charcoal" }; }
  return linerM;
};

/* ================================================================== wheels */
/** tyre with bulged sidewall and squared shoulder, axis along Y (rotate to X when placing) */
function tyreGeo(R: number, w: number, rimR: number, seg = 22) {
  const h = w / 2;
  return latheGeo(`vtyre|${R}|${w}|${rimR}`, [
    [rimR - 0.004, -h + 0.012], [rimR + 0.03, -h], [R - 0.05, -h - 0.007], [R - 0.006, -h + 0.02],
    [R - 0.006, h - 0.02], [R - 0.05, h + 0.007], [rimR + 0.03, h], [rimR - 0.004, h - 0.012],
  ], seg);
}
/** alloy face: disc with n tapered windows between spokes, dished toward the hub; outer face at z = 0, extends to -d */
function rimFaceGeo(rimR: number, n: number, d: number, dish: number, split = false) {
  return cachedGeo(`vrim2|${rimR}|${n}|${d}|${dish}|${split}`, () => {
    const outer: THREE.Vector2[] = [];
    const N = n * 3;
    for (let i = 0; i < N; i++) { const a = (-i / N) * Math.PI * 2; outer.push(new THREE.Vector2(rimR * Math.cos(a), rimR * Math.sin(a))); }
    const ri = rimR * 0.34, ro = rimR * 0.86;
    const wi = rimR * (split ? 0.1 : 0.13), wo = rimR * (split ? 0.07 : 0.09);
    const holes: THREE.Vector2[][] = [];
    const P = (r: number, a: number) => new THREE.Vector2(r * Math.cos(a), r * Math.sin(a));
    const count = split ? n * 2 : n;
    for (let i = 0; i < count; i++) {
      const a0 = (i / count) * Math.PI * 2, a1 = ((i + 1) / count) * Math.PI * 2;
      if (split && i % 2 === 1) {
        // narrow slot between the twin arms of a spoke
        const am = (a0 + a1) / 2;
        holes.push([P(ri * 1.7, am - 0.03), P(ro, am - 0.06), P(ro, am + 0.06), P(ri * 1.7, am + 0.03)]);
        continue;
      }
      const b0i = a0 + wi / ri, b1i = a1 - wi / ri, b0o = a0 + wo / ro, b1o = a1 - wo / ro;
      const h = [P(ri, b0i)];
      for (let k = 0; k <= 3; k++) h.push(P(ro, b0o + ((b1o - b0o) * k) / 3));
      h.push(P(ri, b1i));
      holes.push(h);
    }
    // front face (triangulated with the windows) + window walls; the outer edge hides in the tyre
    const pos: number[] = [], idx: number[] = [];
    const all = [outer, ...holes];
    for (const loop of all) for (const v of loop) pos.push(v.x, v.y, 0);
    const faces = THREE.ShapeUtils.triangulateShape(outer, holes);
    const A = V(), B = V(), C = V();
    let flip = false;
    if (faces.length) { const f = faces[0]; A.fromArray(pos, f[0] * 3); B.fromArray(pos, f[1] * 3).sub(A); C.fromArray(pos, f[2] * 3).sub(A); flip = B.cross(C).z < 0; }
    for (const f of faces) idx.push(f[0], flip ? f[2] : f[1], flip ? f[1] : f[2]);
    for (const h of holes) {
      const c = h.reduce((acc, v) => acc.add(v), new THREE.Vector2()).multiplyScalar(1 / h.length);
      const base = pos.length / 3;
      for (const v of h) pos.push(v.x, v.y, 0, v.x, v.y, -d);
      for (let k = 0; k < h.length; k++) {
        const k2 = (k + 1) % h.length, a = base + k * 2, b = base + k2 * 2;
        const e = h[k2].clone().sub(h[k]), toC = c.clone().sub(h[k]);
        // wall normal = (e.y, -e.x) for (a, a+1, b) order; it must face the window centre
        if (e.y * toC.x - e.x * toC.y > 0) idx.push(a, a + 1, b, b, a + 1, b + 1);
        else idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    for (let i = 0; i < pos.length; i += 3) { const r = Math.hypot(pos[i], pos[i + 1]) / rimR; pos[i + 2] -= dish * (1 - r * r); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return worldUV(g, false);
  });
}
/** a car / bike wheel on side s (outer face toward s * x); axle at (x, y, z) */
function wheel(g: THREE.Object3D, x: number, y: number, z: number, R: number, w: number, rimR: number, s: number, face: Mat, o: { spokes?: number; split?: boolean; disc?: boolean; seg?: number } = {}) {
  put(g, tyreGeo(R, w, rimR, o.seg ?? 18), RUBBER(), [x, y, z], [0, 0, Math.PI / 2]);
  const d = 0.022, dish = Math.min(0.03, w * 0.18), outer = w / 2 - 0.012;
  // dark barrel behind the spokes
  put(g, cylGeo(rimR - 0.004, rimR - 0.004, w * 0.6, 16, true), DARKMETAL(), [x + s * (outer - d - dish - w * 0.3 - 0.01), y, z], [0, 0, Math.PI / 2]);
  put(g, cylGeo(rimR - 0.006, rimR - 0.006, 0.004, 16), DARKMETAL(), [x + s * (outer - d - dish - w * 0.6), y, z], [0, 0, Math.PI / 2]);
  if (o.disc !== false) put(g, cylGeo(rimR * 0.68, rimR * 0.68, 0.012, 14), SILVER(), [x + s * (outer - d - dish - 0.02), y, z], [0, 0, Math.PI / 2]);
  put(g, rimFaceGeo(rimR, o.spokes ?? 5, d, dish, o.split), face, [x + s * outer, y, z], [0, s * Math.PI / 2, 0]);
  put(g, cylGeo(rimR * 0.17, rimR * 0.2, 0.024, 10), face, [x + s * (outer - dish - 0.012), y, z], [0, 0, -s * Math.PI / 2]);
}

/* ================================================================== cars */
interface CarDims { L: number; zf: number; zr: number; R: number; w: number; rimR: number; track: number }

/** wheel-well liners + shadowed underbody so the car never looks hollow */
function underbody(g: THREE.Object3D, d: CarDims, Ra: number, hw: number, yBot: number) {
  rb(g, [hw * 2 - 0.5, 0.42, d.L - 0.7], [0, yBot - 0.08, 0], MATTE(), 0.015);
  for (const z of [d.zf, d.zr]) {
    const geo = cachedGeo(`vliner|${Ra}|${hw}`, () => worldUV(new THREE.CylinderGeometry(Ra - 0.012, Ra - 0.012, hw * 2 - 0.04, 12, 1, true, -0.15, Math.PI + 0.3), false));
    put(g, geo, LINER(), [0, d.R, z], [0, 0, Math.PI / 2], undefined, false);
  }
  for (const z of [d.zf, d.zr]) for (const s of [-1, 1]) wheel(g, s * d.track / 2, d.R, z, d.R, d.w, d.rimR, s, ALLOY(), { spokes: 5, split: true });
}

/** side mirror: body-colour cap on a black arm, with an LED repeater */
function mirrors(g: THREE.Object3D, x: number, y: number, z: number, paint: Mat) {
  for (const s of [-1, 1]) {
    rb(g, [0.1, 0.045, 0.1], [s * (x + 0.04), y - 0.045, z + 0.01], MATTE(), 0.015, undefined, 1);
    const cap = rb(g, [0.15, 0.1, 0.085], [0, 0, 0], paint, 0.035, undefined, 1);
    cap.position.set(s * (x + 0.1), y + 0.02, z - 0.02); cap.rotation.set(0, s * 0.18, s * 0.06);
    const rp = rb(g, [0.1, 0.008, 0.01], [0, 0, 0], AMBER(), 0.001);
    rp.position.set(s * (x + 0.11), y + 0.03, z + 0.023); rp.rotation.set(0, s * 0.18, 0);
  }
}

/* ------------------------------------------------------------------ sedan */
const SD: CarDims = { L: 4.5, zf: 1.36, zr: -1.26, R: 0.32, w: 0.205, rimR: 0.218, track: 1.5 };
function sedanBody() {
  const { zf, zr } = SD;
  const Ra = SD.R + 0.05, yc = SD.R, ys = 0.3, a = Math.asin((ys - yc) / Ra);
  const o = new Outline()
    .m(2.1, 0.31, 0.04)
    .l(zf + Ra * Math.cos(a), ys, 0.03)
    .arc(zf, yc, Ra, a, Math.PI - a, 0.018, 14)
    .l(zr + Ra * Math.cos(a), ys, 0.04)
    .arc(zr, yc, Ra, a, Math.PI - a, 0.018, 14)
    .l(-2.13, 0.33, 0.04)
    .q(-2.22, 0.35, -2.238, 0.48, 0.07, 3)
    .c(-2.255, 0.66, -2.252, 0.88, -2.205, 0.965, 0.07, 5)
    .q(-2.17, 1.008, -2.07, 1.004, 0.04, 3)
    .l(-1.82, 0.994, 0.08)
    .l(-1.72, 0.984, 0.05)
    .l(1.08, 0.885, 0.05)
    .l(1.16, 0.876, 0.1)
    .q(1.78, 0.85, 2.1, 0.772, 0.11, 5)
    .c(2.2, 0.765, 2.252, 0.7, 2.258, 0.6, 0.13, 5)
    .c(2.262, 0.48, 2.25, 0.36, 2.1, 0.31, 0.07, 4);
  const ysh = 0.79;
  const hw = (z: number, y: number) => {
    const plan = 0.855 + 0.014 * gauss(z - zr, 0.55) + 0.007 * gauss(z - zf, 0.45) - 0.045 * sm(z, 1.5, 2.25) - 0.035 * sm(-z, 1.6, 2.25);
    // vertical lower door with a slight tuck to the sill; crisp shoulder; upper side leans in to the belt
    const prof = y < ysh ? 1 - 0.045 * Math.pow((ysh - y) / 0.5, 1.8) : 1 - 0.032 * Math.min(1, (y - ysh) / 0.1);
    return plan * prof;
  };
  return new Pillow(o, hw, 4);
}
function sedanCabin() {
  const o = new Outline()
    .m(1.22, 0.84, 0.01)
    .l(1.15, 0.866, 0.25)
    .c(0.85, 1.07, 0.48, 1.34, 0.12, 1.432, 0.25, 8)
    .q(-0.32, 1.482, -0.78, 1.435, 0.1, 6)
    .c(-1.08, 1.35, -1.42, 1.13, -1.74, 0.998, 0.2, 7)
    .l(-1.8, 0.96, 0.01)
    .l(-1.72, 0.94, 0.01);
  const hw = (z: number, y: number) => {
    const t = clamp((y - 0.9) / 0.56, 0, 1);
    return (0.822 - 0.165 * Math.pow(t, 1.15)) * (1 - 0.05 * sm(-z, 0.5, 1.5) - 0.02 * sm(z, 0.4, 1.0));
  };
  return new Pillow(o, hw, 3);
}

export function sedan(c?: string) {
  const g = G();
  const paint = carPaint(c ?? "#B8BCC2");
  const body = sedanBody(), cab = sedanCabin();
  put(g, body.geo("sedan.body", { k: 5, step: 0.2, endF: 0.28, endR: 0.26, dense: [[SD.zf - 0.42, SD.zf + 0.42, 0.095], [SD.zr - 0.42, SD.zr + 0.42, 0.095]], rows: [2, 2, 4], lines: [0.776, 0.79, 0.804] }), paint, [0, 0, 0]);
  put(g, cab.geo("sedan.cabin", { k: 5, step: 0.18, endF: 0.35, endR: 0.35, rows: [1, 1, 4] }), GLASS(), [0, 0, 0]);
  // roof skin (body colour) over the glasshouse: same surface, 5 mm proud, down to the window line
  const roof = cab.cap(1.395, 0.005);
  put(g, roof.geo("sedan.roof", { step: 0.18, endF: 0.14, endR: 0.12, rows: [1, 1, 3] }), paint, [0, 0, 0]);
  // B-pillar piano black + chrome window line
  sidePatch(g, "sedan.bpillar", cab, [[-0.08, 0.93], [0.0, 0.93], [-0.03, 1.4], [-0.11, 1.4]], GLOSS(), 0.003, 2, 4);
  sidePatch(g, "sedan.qpillar", cab, [[-1.22, 0.97], [-1.16, 0.97], [-0.94, 1.38], [-1.0, 1.385]], GLOSS(), 0.003, 2, 4);
  sidePatch(g, "sedan.dlo", cab, [[1.06, 0.895], [-1.55, 0.985], [-1.55, 0.999], [1.06, 0.909]], M("chrome"), 0.004, 16, 1);
  // mirrors, handles, shut lines, dark sill
  mirrors(g, 0.79, 0.95, 0.96, paint);
  for (const z of [0.52, -0.46]) sidePatch(g, `sedan.handle${z}`, body, rrect(z - 0.07, 0.79, z + 0.07, 0.812, 0.01, 2), M("chrome"), 0.004, 4, 1);
  sidePatch(g, "sedan.shutA", body, [[0.965, 0.34], [0.971, 0.34], [1.03, 0.878], [1.024, 0.878]], SHUT(), 0.0015, 1, 8);
  sidePatch(g, "sedan.shutB", body, [[-0.1, 0.31], [-0.094, 0.31], [-0.075, 0.92], [-0.081, 0.92]], SHUT(), 0.0015, 1, 8);
  sidePatch(g, "sedan.shutC", body, [[-0.93, 0.47], [-0.924, 0.47], [-1.0, 0.95], [-1.006, 0.95]], SHUT(), 0.0015, 1, 8);
  sidePatch(g, "sedan.sill", body, [[0.97, 0.296], [-0.88, 0.296], [-0.88, 0.36], [0.97, 0.36]], GLOSS(), 0.003, 12, 2);
  sidePatch(g, "sedan.fuel", body, rrect(-1.6, 0.8, -1.46, 0.89, 0.02, 2), SHUT(), 0.0012, 4, 2, [1]);
  // ---- front: slim LED headlamps joined by a chrome bar, gloss-black grille, lower intake, fogs, plate
  for (const s of [-1, 1]) {
    const hl: P2[] = s > 0 ? [[0.36, 0.665], [0.84, 0.69], [0.82, 0.735], [0.4, 0.725]] : mirrorX([[0.36, 0.665], [0.84, 0.69], [0.82, 0.735], [0.4, 0.725]]);
    endPatch(g, `sedan.hl${s}`, body, 1, hl, SMOKE(), 0.004, 10, 2);
    const drl: P2[] = s > 0 ? [[0.38, 0.71], [0.83, 0.722], [0.82, 0.732], [0.4, 0.724]] : mirrorX([[0.38, 0.71], [0.83, 0.722], [0.82, 0.732], [0.4, 0.724]]);
    endPatch(g, `sedan.drl${s}`, body, 1, drl, LED(), 0.007, 10, 1);
    for (const x of [0.52, 0.66]) onSurf(g, body.end(s * x, 0.688, 1, 0.004), cylGeo(0.026, 0.026, 0.01, 12), M("chrome"));
  }
  endPatch(g, "sedan.bar", body, 1, [[-0.38, 0.69], [0.38, 0.69], [0.38, 0.702], [-0.38, 0.702]], M("chrome"), 0.005, 10, 1);
  // large trapezoid grille (gloss black) with a thin chrome surround, plate inside, slim lower lip
  endPatch(g, "sedan.grille", body, 1, [[-0.6, 0.37], [0.6, 0.37], [0.52, 0.655], [-0.52, 0.655]], GLOSS(), 0.003, 14, 5);
  endPatch(g, "sedan.grilletop", body, 1, [[-0.52, 0.655], [0.52, 0.655], [0.52, 0.667], [-0.52, 0.667]], M("chrome"), 0.005, 10, 1);
  endPatch(g, "sedan.plateF", body, 1, rrect(-0.25, 0.4, 0.25, 0.515, 0.008), PLATE(), 0.008, 6, 1);
  for (const s of [-1, 1]) endPatch(g, `sedan.fang${s}`, body, 1, s > 0 ? [[0.7, 0.38], [0.74, 0.38], [0.8, 0.56], [0.76, 0.56]] : mirrorX([[0.7, 0.38], [0.74, 0.38], [0.8, 0.56], [0.76, 0.56]]), GLOSS(), 0.004, 3, 3);
  for (const s of [-1, 1]) endPatch(g, `sedan.fangled${s}`, body, 1, s > 0 ? [[0.725, 0.4], [0.735, 0.4], [0.785, 0.54], [0.775, 0.54]] : mirrorX([[0.725, 0.4], [0.735, 0.4], [0.785, 0.54], [0.775, 0.54]]), LED(), 0.007, 2, 3);
  // ---- rear: wraparound LED tail lamps + full-width light bar, plate on the boot, black diffuser, reflectors
  for (const s of [-1, 1]) {
    const tl: P2[] = s > 0 ? [[0.36, 0.86], [0.86, 0.845], [0.86, 0.93], [0.36, 0.94]] : mirrorX([[0.36, 0.86], [0.86, 0.845], [0.86, 0.93], [0.36, 0.94]]);
    endPatch(g, `sedan.tl${s}`, body, -1, tl, TAILGLASS(), 0.004, 10, 2);
    const tll: P2[] = s > 0 ? [[0.38, 0.905], [0.86, 0.895], [0.86, 0.909], [0.38, 0.919]] : mirrorX([[0.38, 0.905], [0.86, 0.895], [0.86, 0.909], [0.38, 0.919]]);
    endPatch(g, `sedan.tll${s}`, body, -1, tll, TAIL(), 0.007, 10, 1);
    endPatch(g, `sedan.refl${s}`, body, -1, s > 0 ? rrect(0.62, 0.43, 0.76, 0.455, 0.008) : rrect(-0.76, 0.43, -0.62, 0.455, 0.008), glow("#7A1410", 0.5), 0.004, 4, 1);
  }
  endPatch(g, "sedan.bar.r", body, -1, [[-0.38, 0.908], [0.38, 0.908], [0.38, 0.918], [-0.38, 0.918]], TAIL(), 0.006, 10, 1);
  endPatch(g, "sedan.plateR", body, -1, rrect(-0.25, 0.68, 0.25, 0.795, 0.008), PLATE(), 0.007, 6, 1);
  endPatch(g, "sedan.diff", body, -1, [[-0.7, 0.34], [0.7, 0.34], [0.66, 0.41], [-0.66, 0.41]], GLOSS(), 0.003, 10, 1);
  const tip = body.end(0.42, 0.36, -1, 0.0);
  if (tip) strut(g, [0.42, 0.355, tip.p.z + 0.12], [0.42, 0.355, tip.p.z - 0.01], 0.028, M("chrome"), 12);
  // shark-fin antenna
  const fin = roof.top(0, -0.66, 0);
  if (fin) put(g, cachedGeo("vfin", () => new Pillow(new Outline().m(0.1, 0, 0.02).q(0.02, 0.06, -0.08, 0.065, 0.03).l(-0.1, 0.0, 0.02), () => 0.025, 3).geo("fin", { k: 2, step: 0.05, endF: 0.05, endR: 0.03, rows: [1, 1, 3] })), GLOSS(), [0, fin.p.y - 0.004, -0.66]);
  underbody(g, SD, SD.R + 0.05, 0.84, 0.3);
  return g;
}

/* ------------------------------------------------------------------ compact SUV */
const SU: CarDims = { L: 4.6, zf: 1.42, zr: -1.28, R: 0.345, w: 0.215, rimR: 0.222, track: 1.56 };
function suvBody() {
  const { zf, zr } = SU;
  const Ra = 0.43, yc = 0.345, ys = 0.37, a = Math.asin((ys - yc) / Ra);
  const o = new Outline()
    .m(2.16, 0.4, 0.04)
    .l(zf + Ra * Math.cos(a), ys, 0.03)
    .arc(zf, yc, Ra, a, Math.PI - a, 0.02, 14)
    .l(zr + Ra * Math.cos(a), ys, 0.05)
    .arc(zr, yc, Ra, a, Math.PI - a, 0.02, 14)
    .l(-2.2, 0.42, 0.04)
    .q(-2.28, 0.45, -2.29, 0.6, 0.08, 3)
    .c(-2.3, 0.8, -2.295, 1.0, -2.25, 1.12, 0.06, 4)
    .l(-2.21, 1.135, 0.04)
    .l(1.2, 1.07, 0.05)
    .l(1.28, 1.065, 0.1)
    .q(1.9, 1.055, 2.22, 1.0, 0.1, 5)
    .c(2.29, 0.985, 2.31, 0.92, 2.31, 0.8, 0.1, 4)
    .c(2.31, 0.55, 2.3, 0.44, 2.16, 0.4, 0.07, 4);
  const ysh = 0.96;
  const hw = (z: number, y: number) => {
    const plan = 0.9 + 0.012 * gauss(z - zr, 0.6) + 0.01 * gauss(z - zf, 0.5) - 0.03 * sm(z, 1.8, 2.31) - 0.03 * sm(-z, 1.8, 2.3);
    const prof = y < ysh ? 1 - 0.04 * Math.pow((ysh - y) / 0.58, 1.8) : 1 - 0.03 * Math.min(1, (y - ysh) / 0.1);
    return plan * prof;
  };
  return new Pillow(o, hw, 4);
}
function suvCabin() {
  const o = new Outline()
    .m(1.32, 1.02, 0.01)
    .l(1.24, 1.063, 0.25)
    .c(0.95, 1.3, 0.65, 1.55, 0.3, 1.64, 0.25, 8)
    .q(-0.6, 1.705, -1.8, 1.668, 0.1, 6)
    .c(-1.98, 1.663, -2.1, 1.62, -2.15, 1.52, 0.14, 4)
    .l(-2.225, 1.14, 0.12)
    .l(-2.22, 1.1, 0.01)
    .l(-2.1, 1.08, 0.01);
  const hw = (z: number, y: number) => {
    const t = clamp((y - 1.08) / 0.6, 0, 1);
    return (0.855 - 0.13 * Math.pow(t, 1.1)) * (1 - 0.025 * sm(-z, 1.0, 2.2) - 0.02 * sm(z, 0.5, 1.1));
  };
  return new Pillow(o, hw, 3.5);
}

export function suv(c?: string) {
  const g = G();
  const paint = carPaint(c ?? "#2F3A46");
  const body = suvBody(), cab = suvCabin();
  put(g, body.geo("suv.body", { k: 5, step: 0.22, endF: 0.24, endR: 0.2, dense: [[SU.zf - 0.46, SU.zf + 0.46, 0.13], [SU.zr - 0.46, SU.zr + 0.46, 0.13]], rows: [2, 1, 4], lines: [0.946, 0.96, 0.974] }), paint, [0, 0, 0]);
  put(g, cab.geo("suv.cabin", { k: 5, step: 0.22, endF: 0.35, endR: 0.2, rows: [1, 1, 4] }), GLASS(), [0, 0, 0]);
  // floating roof: gloss-black roof skin + blacked pillars
  const yc = 1.605;
  const roof = cab.cap(yc, 0.005);
  put(g, roof.geo("suv.roof", { k: 4, step: 0.26, endF: 0.14, endR: 0.12, rows: [1, 1, 3] }), GLOSS(), [0, 0, 0]);
  sidePatch(g, "suv.bpillar", cab, [[-0.2, 1.08], [-0.12, 1.08], [-0.16, yc], [-0.24, yc]], GLOSS(), 0.003, 2, 4);
  sidePatch(g, "suv.cpillar", cab, [[-1.42, 1.09], [-1.3, 1.09], [-1.3, yc], [-1.4, yc]], GLOSS(), 0.003, 2, 4);
  sidePatch(g, "suv.dpillar", cab, [[-1.95, 1.1], [-2.2, 1.1], [-2.12, yc - 0.02], [-1.92, yc - 0.02]], GLOSS(), 0.003, 4, 4);
  sidePatch(g, "suv.dlo", cab, [[1.12, 1.083], [-1.95, 1.11], [-1.95, 1.122], [1.12, 1.095]], M("chrome"), 0.004, 14, 1);
  // roof rails on stanchions
  for (const s of [-1, 1]) {
    const pts: V3[] = [];
    for (const z of [0.05, -0.3, -0.8, -1.3, -1.72]) { const h = roof.top(s * 0.56, z, 0); if (h) pts.push([s * 0.56, h.p.y + (z === 0.05 || z === -1.72 ? 0.01 : 0.045), z]); }
    if (pts.length > 2) put(g, tubeGeo(pts, 0.016, 5, 14), SILVER(), [0, 0, 0]);
    for (const z of [0.02, -1.7]) { const h = roof.top(s * 0.56, z, 0); if (h) rb(g, [0.04, 0.05, 0.12], [s * 0.56, h.p.y - 0.01, z], MATTE(), 0.001); }
  }
  mirrors(g, 0.83, 1.12, 1.1, paint);
  for (const z of [0.55, -0.55]) sidePatch(g, `suv.handle${z}`, body, rrect(z - 0.075, 0.975, z + 0.075, 1.0, 0.01, 2), M("chrome"), 0.004, 4, 1);
  sidePatch(g, "suv.shutA", body, [[0.98, 0.6], [0.986, 0.6], [1.06, 1.07], [1.054, 1.07]], SHUT(), 0.0015, 1, 8);
  sidePatch(g, "suv.shutB", body, [[-0.21, 0.4], [-0.204, 0.4], [-0.19, 1.1], [-0.196, 1.1]], SHUT(), 0.0015, 1, 8);
  sidePatch(g, "suv.shutC", body, [[-0.86, 0.62], [-0.854, 0.62], [-0.88, 1.11], [-0.886, 1.11]], SHUT(), 0.0015, 1, 8);
  // chunky black cladding: arches + sills + bumper corners
  const arch = (z: number): P2[] => {
    const out: P2[] = [], Ro = 0.55, Ri = 0.455;
    for (let i = 0; i <= 12; i++) { const a = 0.13 + ((Math.PI - 0.26) * i) / 12; out.push([z + Ro * Math.cos(a), SU.R + Ro * Math.sin(a) * 0.92]); }
    for (let i = 12; i >= 0; i--) { const a = 0.13 + ((Math.PI - 0.26) * i) / 12; out.push([z + (Ri + 0.004) * Math.cos(a), SU.R + (Ri + 0.004) * Math.sin(a)]); }
    return out;
  };
  for (const s of [-1, 1]) {
    for (const z of [SU.zf, SU.zr]) {
      const out = arch(z);
      // split the ring into its two monotone halves (front / rear)
      put(g, patchGeo(`suv.arch|${z}|${s}|a`, (u, v) => body.side(u, v, s, 0.01), out.slice(0, 7).concat(out.slice(19)), 6, 2), MATTE(), [0, 0, 0], undefined, undefined, false);
      put(g, patchGeo(`suv.arch|${z}|${s}|b`, (u, v) => body.side(u, v, s, 0.01), out.slice(6, 20), 6, 2), MATTE(), [0, 0, 0], undefined, undefined, false);
    }
  }
  sidePatch(g, "suv.sill", body, [[SU.zf - 0.44, 0.375], [SU.zr + 0.44, 0.375], [SU.zr + 0.44, 0.5], [SU.zf - 0.44, 0.48]], MATTE(), 0.012, 12, 2);
  sidePatch(g, "suv.sillchrome", body, [[SU.zf - 0.5, 0.49], [SU.zr + 0.5, 0.51], [SU.zr + 0.5, 0.522], [SU.zf - 0.5, 0.502]], SILVER(), 0.016, 12, 1);
  // ---- front: split lamps (LED DRL strip at the top, projector clusters below), large upright grille, skid plate
  for (const s of [-1, 1]) {
    const f = (pts: P2[]) => (s > 0 ? pts : mirrorX(pts));
    endPatch(g, `suv.drlh${s}`, body, 1, f([[0.4, 0.93], [0.86, 0.925], [0.84, 0.965], [0.42, 0.97]]), GLOSS(), 0.004, 10, 1);
    endPatch(g, `suv.drl${s}`, body, 1, f([[0.42, 0.945], [0.85, 0.94], [0.84, 0.954], [0.43, 0.958]]), LED(), 0.007, 10, 1);
    endPatch(g, `suv.hl${s}`, body, 1, f([[0.55, 0.66], [0.86, 0.66], [0.85, 0.79], [0.56, 0.79]]), SMOKE(), 0.004, 8, 2);
    for (const x of [0.63, 0.77]) onSurf(g, body.end(s * x, 0.725, 1, 0.004), cylGeo(0.034, 0.034, 0.012, 12), M("chrome"));
    endPatch(g, `suv.hli${s}`, body, 1, f([[0.57, 0.665], [0.85, 0.665], [0.85, 0.675], [0.57, 0.675]]), LED(), 0.007, 6, 1);
    endPatch(g, `suv.fog${s}`, body, 1, f(rrect(0.62, 0.5, 0.8, 0.6, 0.03)), GLOSS(), 0.004, 6, 2);
    endPatch(g, `suv.fogl${s}`, body, 1, f(rrect(0.66, 0.535, 0.76, 0.565, 0.012)), LED(), 0.007, 4, 1);
  }
  endPatch(g, "suv.grille", body, 1, [[-0.46, 0.6], [0.46, 0.6], [0.5, 0.905], [-0.5, 0.905]], GLOSS(), 0.004, 12, 4);
  endPatch(g, "suv.grilleframe", body, 1, [[-0.5, 0.905], [0.5, 0.905], [0.5, 0.92], [-0.5, 0.92]], SILVER(), 0.006, 10, 1);
  for (const y of [0.66, 0.72, 0.78, 0.84]) endPatch(g, `suv.slat${y}`, body, 1, [[-0.46, y], [0.46, y], [0.46, y + 0.012], [-0.46, y + 0.012]], DARKMETAL(), 0.007, 8, 1);
  endPatch(g, "suv.bumperlow", body, 1, [[-0.82, 0.41], [0.82, 0.41], [0.8, 0.6], [-0.8, 0.6]], MATTE(), 0.003, 12, 2);
  endPatch(g, "suv.skidF", body, 1, [[-0.55, 0.42], [0.55, 0.42], [0.5, 0.48], [-0.5, 0.48]], SILVER(), 0.008, 10, 1);
  endPatch(g, "suv.plateF", body, 1, rrect(-0.25, 0.49, 0.25, 0.6, 0.008), PLATE(), 0.01, 6, 1);
  // ---- rear: C-shaped LED tail lamps + connecting bar, tailgate plate, black bumper with silver skid
  for (const s of [-1, 1]) {
    const f = (pts: P2[]) => (s > 0 ? pts : mirrorX(pts));
    endPatch(g, `suv.tl${s}`, body, -1, f([[0.5, 0.92], [0.88, 0.9], [0.88, 1.06], [0.5, 1.05]]), TAILGLASS(), 0.004, 8, 2);
    endPatch(g, `suv.tlc${s}`, body, -1, f([[0.55, 1.02], [0.87, 1.02], [0.87, 1.034], [0.55, 1.034]]), TAIL(), 0.007, 8, 1);
    endPatch(g, `suv.tlv${s}`, body, -1, f([[0.8, 0.92], [0.86, 0.915], [0.86, 1.03], [0.8, 1.03]]), TAIL(), 0.007, 3, 3);
    sidePatch(g, `suv.tls${s}`, body, [[-2.16, 0.92], [-2.27, 0.92], [-2.26, 1.06], [-2.15, 1.07]], TAILGLASS(), 0.004, 4, 2, [s]);
  }
  endPatch(g, "suv.bar.r", body, -1, [[-0.5, 1.015], [0.5, 1.015], [0.5, 1.027], [-0.5, 1.027]], TAIL(), 0.006, 10, 1);
  endPatch(g, "suv.plateR", body, -1, rrect(-0.25, 0.78, 0.25, 0.895, 0.008), PLATE(), 0.008, 6, 1);
  endPatch(g, "suv.bumperlowR", body, -1, [[-0.85, 0.43], [0.85, 0.43], [0.87, 0.62], [-0.87, 0.62]], MATTE(), 0.006, 12, 2);
  endPatch(g, "suv.skidR", body, -1, [[-0.5, 0.44], [0.5, 0.44], [0.46, 0.5], [-0.46, 0.5]], SILVER(), 0.01, 10, 1);
  for (const s of [-1, 1]) endPatch(g, `suv.refl${s}`, body, -1, s > 0 ? rrect(0.66, 0.55, 0.8, 0.575, 0.008) : rrect(-0.8, 0.55, -0.66, 0.575, 0.008), glow("#7A1410", 0.5), 0.01, 4, 1);
  underbody(g, SU, 0.43, 0.88, 0.38);
  return g;
}

/* ================================================================== two-wheelers */
function bikeWheel(g: THREE.Object3D, z: number, R: number, w: number, rimR: number, face: Mat, disc = true) {
  put(g, tyreGeo(R, w, rimR, 18), RUBBER(), [0, R, z], [0, 0, Math.PI / 2]);
  // alloy: one spoke face per side, sharing the hub
  for (const s of [-1, 1]) put(g, rimFaceGeo(rimR, 5, 0.012, 0.012, false), face, [s * (w / 2 - 0.006), R, z], [0, s * Math.PI / 2, 0]);
  put(g, cylGeo(rimR - 0.003, rimR - 0.003, w - 0.03, 14, true), DARKMETAL(), [0, R, z], [0, 0, Math.PI / 2]);
  put(g, cylGeo(0.035, 0.035, w + 0.03, 10), SILVER(), [0, R, z], [0, 0, Math.PI / 2]);
  if (disc) {
    // petal-ish brake disc + caliper on the left
    put(g, cylGeo(rimR * 0.82, rimR * 0.82, 0.006, 14), SILVER(), [-(w / 2 + 0.012), R, z], [0, 0, Math.PI / 2]);
    rb(g, [0.03, 0.07, 0.05], [-(w / 2 + 0.026), R + rimR * 0.55, z - rimR * 0.45], GUNMETAL(), 0.012, undefined, 1);
  }
}

/** modern step-through scooter */
export function scooter(c?: string) {
  const g = G();
  const paint = carPaint(c ?? "#8E2F2B");
  const blk = MATTE();
  const zf = 0.62, zr = -0.62, Rf = 0.235, Rr = 0.225;
  bikeWheel(g, zf, Rf, 0.09, 0.15, ALLOY());
  bikeWheel(g, zr, Rr, 0.1, 0.13, ALLOY(), false);
  // rear body (side panels + tail), floorboard, front apron, handlebar cowl, seat, front fender
  const rear = new Pillow(new Outline()
    .m(0.06, 0.37, 0.05).q(0.09, 0.56, 0.0, 0.72, 0.07, 4)
    .l(-0.82, 0.77, 0.06)
    .q(-0.99, 0.79, -1.0, 0.7, 0.08, 4)
    .q(-0.99, 0.6, -0.9, 0.555, 0.08, 3)
    .l(-0.46, 0.5, 0.06)
    .q(-0.3, 0.47, -0.22, 0.36, 0.06, 3)
    .l(-0.08, 0.31, 0.05),
  (z, y) => (0.17 - 0.03 * clamp((y - 0.5) / 0.27, 0, 1)) * (1 - 0.3 * sm(-z, 0.7, 1.0)), 3);
  put(g, rear.geo("scooter.rear", { k: 3, step: 0.12, endF: 0.12, endR: 0.16, rows: [2, 2, 3] }), paint, [0, 0, 0]);
  const apron = new Pillow(new Outline()
    .m(0.36, 0.33, 0.03).l(0.47, 0.42, 0.05).q(0.56, 0.5, 0.6, 0.57, 0.06, 3)
    .c(0.66, 0.7, 0.68, 0.86, 0.63, 0.95, 0.09, 5)
    .q(0.6, 1.0, 0.52, 1.0, 0.05, 3)
    .l(0.44, 0.98, 0.04)
    .c(0.41, 0.8, 0.4, 0.55, 0.36, 0.33, 0.03, 4),
  (z, y) => 0.2 - 0.075 * clamp((y - 0.5) / 0.5, 0, 1), 3);
  put(g, apron.geo("scooter.apron", { k: 3, step: 0.1, endF: 0.12, endR: 0.08, rows: [2, 2, 4] }), paint, [0, 0, 0]);
  const floor = new Pillow(new Outline().m(-0.06, 0.29, 0.02).l(0.4, 0.29, 0.02).l(0.43, 0.37, 0.02).l(-0.06, 0.375, 0.02), () => 0.165, 3);
  put(g, floor.geo("scooter.floor", { k: 3, step: 0.2, endF: 0.04, endR: 0.04, rows: [1, 1, 2] }), blk, [0, 0, 0]);
  const cowl = new Pillow(new Outline().m(0.37, 0.97, 0.03).q(0.55, 0.97, 0.63, 1.03, 0.05, 3).q(0.66, 1.1, 0.56, 1.125, 0.05, 3).l(0.4, 1.11, 0.04).q(0.35, 1.06, 0.37, 0.97, 0.03, 3), () => 0.135, 3);
  put(g, cowl.geo("scooter.cowl", { k: 3, step: 0.1, endF: 0.08, endR: 0.06, rows: [1, 1, 3] }), paint, [0, 0, 0]);
  const seat = new Pillow(new Outline()
    .m(0.03, 0.73, 0.03).q(0.07, 0.79, 0.0, 0.82, 0.05, 3)
    .l(-0.34, 0.83, 0.06).q(-0.45, 0.875, -0.56, 0.875, 0.05, 3)
    .l(-0.8, 0.865, 0.06).q(-0.92, 0.86, -0.88, 0.78, 0.05, 3)
    .l(-0.84, 0.75, 0.02),
  (z) => 0.155 - 0.035 * sm(z, -0.3, 0.05), 3);
  put(g, seat.geo("scooter.seat", { k: 3, step: 0.14, endF: 0.08, endR: 0.08, rows: [1, 1, 3] }), dye("leather.tan", "#25221F"), [0, 0, 0]);
  const fender = new Outline();
  for (let i = 0; i <= 8; i++) { const a = 0.25 + (i / 8) * 2.5; fender.m(zf + (Rf + 0.06) * Math.cos(a), Rf + (Rf + 0.06) * Math.sin(a), 0.03); }
  for (let i = 8; i >= 0; i--) { const a = 0.25 + (i / 8) * 2.5; fender.m(zf + (Rf + 0.025) * Math.cos(a), Rf + (Rf + 0.025) * Math.sin(a), 0.03); }
  put(g, new Pillow(fender, () => 0.068, 3).geo("scooter.fender", { k: 3, step: 0.06, endF: 0.04, endR: 0.04, rows: [1, 1, 2] }), paint, [0, 0, 0]);
  // inner leg-shield panel, apron garnish + LED headlamp, indicators
  put(g, patchGeo("scooter.legshield", (x, y) => apron.end(x, y, -1, 0.003), [[-0.15, 0.42], [0.15, 0.42], [0.12, 0.94], [-0.12, 0.94]], 6, 4), blk, [0, 0, 0], undefined, undefined, false);
  put(g, patchGeo("scooter.garnish", (x, y) => apron.end(x, y, 1, 0.003), [[-0.035, 0.6], [0.035, 0.6], [0.06, 0.88], [-0.06, 0.88]], 4, 4), GLOSS(), [0, 0, 0], undefined, undefined, false);
  put(g, patchGeo("scooter.hl", (x, y) => apron.end(x, y, 1, 0.005), [[-0.055, 0.82], [0.055, 0.82], [0.11, 0.88], [0.09, 0.9], [-0.09, 0.9], [-0.11, 0.88]], 6, 2), SMOKE(), [0, 0, 0], undefined, undefined, false);
  put(g, patchGeo("scooter.hlled", (x, y) => apron.end(x, y, 1, 0.008), [[-0.05, 0.835], [0.05, 0.835], [0.1, 0.875], [0.09, 0.885], [-0.09, 0.885], [-0.1, 0.875]], 6, 1), LED(), [0, 0, 0], undefined, undefined, false);
  for (const s of [-1, 1]) put(g, patchGeo(`scooter.ind${s}`, (x, y) => cowl.end(x, y, 1, 0.004), s > 0 ? rrect(0.05, 1.04, 0.12, 1.065, 0.01) : rrect(-0.12, 1.04, -0.05, 1.065, 0.01), 3, 1), AMBER(), [0, 0, 0], undefined, undefined, false);
  // steering: handlebar, grips, levers, mirrors, small instrument screen
  strut(g, [-0.3, 1.1, 0.47], [0.3, 1.1, 0.47], 0.011, SILVER(), 8);
  for (const s of [-1, 1]) {
    strut(g, [s * 0.24, 1.1, 0.47], [s * 0.35, 1.1, 0.47], 0.019, RUBBER(), 10);
    strut(g, [s * 0.15, 1.12, 0.47], [s * 0.21, 1.26, 0.44], 0.006, M("chrome"), 6);
    const mr = rb(g, [0.11, 0.065, 0.025], [0, 0, 0], blk, 0.02, undefined, 1);
    mr.position.set(s * 0.22, 1.25, 0.435); mr.rotation.set(-0.15, 0, s * 0.15);
    strut(g, [s * 0.2, 1.11, 0.5], [s * 0.32, 1.1, 0.53], 0.006, SILVER(), 6);
  }
  const scr = cowl.top(0, 0.48, 0.003);
  if (scr) onSurf(g, scr, cachedGeo("vscr", () => worldUV(new THREE.BoxGeometry(0.16, 0.006, 0.08), false)), blackGlass());
  // fork legs, CVT case (left), muffler (right), tail lamp, grab rail, side stand
  for (const s of [-1, 1]) strut(g, [s * 0.065, Rf, zf], [s * 0.06, 0.62, 0.55], 0.022, MATTE(), 10);
  const cvt = new Pillow(new Outline().m(0.0, 0.33, 0.05).q(0.02, 0.44, -0.12, 0.45, 0.06, 3).l(-0.55, 0.36, 0.06).q(-0.68, 0.3, -0.6, 0.2, 0.05, 3).l(-0.1, 0.21, 0.05), () => 0.05, 3);
  put(g, cvt.geo("scooter.cvt", { k: 3, step: 0.15, endF: 0.06, endR: 0.06, rows: [1, 1, 2] }), GUNMETAL(), [-0.1, 0, 0]);
  put(g, latheGeo("vmuff", [[0, 0], [0.045, 0.01], [0.055, 0.05], [0.055, 0.3], [0.045, 0.34], [0.03, 0.35], [0, 0.35]], 12), MATTE(), [0.13, 0.32, -0.5], [-Math.PI / 2 + 0.25, 0, 0]);
  strut(g, [0.13, 0.4, -0.86], [0.13, 0.41, -0.9], 0.02, M("chrome"), 10);
  const tl = rear.end(0, 0.7, -1, 0.004);
  if (tl) put(g, patchGeo("scooter.tl", (x, y) => rear.end(x, y, -1, 0.004), rrect(-0.08, 0.66, 0.08, 0.73, 0.02), 6, 2), TAIL(), [0, 0, 0], undefined, undefined, false);
  put(g, tubeGeo([[-0.12, 0.8, -0.66], [-0.14, 0.83, -0.86], [0, 0.84, -0.96], [0.14, 0.83, -0.86], [0.12, 0.8, -0.66]], 0.013, 6, 18), GUNMETAL(), [0, 0, 0]);
  strut(g, [-0.11, 0.27, -0.06], [-0.13, 0.16, -0.32], 0.01, MATTE(), 6);
  return g;
}

/** commuter motorcycle */
export function motorbike(c?: string) {
  const g = G();
  const paint = carPaint(c ?? "#2F3A46");
  const blk = MATTE();
  const chrome = M("chrome");
  const zf = 0.68, zr = -0.64, R = 0.305;
  bikeWheel(g, zf, R, 0.085, 0.235, GUNMETAL());
  bikeWheel(g, zr, R, 0.105, 0.235, GUNMETAL(), false);
  // fuel tank with knee recesses + shrouds, side panel, split seat, sharp tail
  const tank = new Pillow(new Outline()
    .m(0.44, 0.84, 0.04).q(0.36, 1.03, 0.12, 1.06, 0.07, 4).q(-0.08, 1.07, -0.2, 0.98, 0.07, 3).l(-0.2, 0.86, 0.03).l(0.1, 0.79, 0.03),
  (z, y) => 0.155 * (1 - 0.28 * clamp((0.93 - y) / 0.13, 0, 1)) * (1 - 0.2 * sm(z, 0.2, 0.45)), 3);
  put(g, tank.geo("bike.tank", { k: 3, step: 0.12, endF: 0.12, endR: 0.08, rows: [2, 1, 4] }), paint, [0, 0, 0]);
  for (const s of [-1, 1]) put(g, patchGeo(`bike.tankpad${s}`, (z, y) => tank.side(z, y, s, 0.003), [[0.25, 0.86], [0.02, 0.84], [-0.1, 0.92], [0.18, 0.97]], 5, 2), blk, [0, 0, 0], undefined, undefined, false);
  const shroud = new Pillow(new Outline().m(0.52, 0.7, 0.02).l(0.46, 0.92, 0.03).l(0.3, 0.88, 0.04).l(0.24, 0.66, 0.03), () => 0.17, 3);
  put(g, shroud.geo("bike.shroud", { k: 3, step: 0.1, endF: 0.05, endR: 0.05, rows: [1, 1, 2] }), paint, [0, 0, 0]);
  const panel = new Pillow(new Outline().m(-0.18, 0.86, 0.03).l(-0.5, 0.82, 0.04).q(-0.5, 0.7, -0.38, 0.62, 0.04, 3).l(-0.14, 0.62, 0.03), () => 0.13, 3);
  put(g, panel.geo("bike.panel", { k: 3, step: 0.12, endF: 0.05, endR: 0.05, rows: [1, 1, 2] }), paint, [0, 0, 0]);
  const seat = new Pillow(new Outline()
    .m(-0.16, 0.86, 0.02).q(-0.2, 0.92, -0.3, 0.93, 0.05, 3).l(-0.56, 0.93, 0.05).q(-0.66, 0.97, -0.84, 0.985, 0.04, 3).l(-0.86, 0.94, 0.02).l(-0.5, 0.84, 0.02),
  (z) => 0.14 - 0.04 * sm(-z, 0.55, 0.85), 3);
  put(g, seat.geo("bike.seat", { k: 3, step: 0.14, endF: 0.06, endR: 0.06, rows: [1, 1, 3] }), dye("leather.tan", "#1F1D1B"), [0, 0, 0]);
  const tail = new Pillow(new Outline().m(-0.5, 0.84, 0.02).l(-0.84, 0.94, 0.03).q(-0.98, 0.98, -1.0, 0.95, 0.02, 2).q(-0.94, 0.86, -0.7, 0.8, 0.03, 3).l(-0.52, 0.78, 0.02), (z) => 0.11 * (1 - 0.5 * sm(-z, 0.7, 1.0)), 3);
  put(g, tail.geo("bike.tail", { k: 3, step: 0.12, endF: 0.04, endR: 0.06, rows: [1, 1, 2] }), paint, [0, 0, 0]);
  put(g, patchGeo("bike.tl", (x, y) => tail.end(x, y, -1, 0.003), rrect(-0.05, 0.9, 0.05, 0.955, 0.012), 4, 1), TAIL(), [0, 0, 0], undefined, undefined, false);
  // headlamp cowl with LED lamp + small visor, instrument pod
  const cowl = new Pillow(new Outline().m(0.56, 0.86, 0.03).q(0.66, 0.92, 0.66, 1.06, 0.05, 3).l(0.58, 1.14, 0.03).l(0.5, 1.1, 0.03).l(0.5, 0.88, 0.03), (z, y) => 0.12 - 0.03 * clamp((y - 1.0) / 0.14, 0, 1), 3);
  put(g, cowl.geo("bike.cowl", { k: 3, step: 0.08, endF: 0.06, endR: 0.04, rows: [1, 1, 3] }), paint, [0, 0, 0]);
  put(g, patchGeo("bike.hl", (x, y) => cowl.end(x, y, 1, 0.004), rrect(-0.075, 0.9, 0.075, 1.02, 0.035), 6, 3), SMOKE(), [0, 0, 0], undefined, undefined, false);
  put(g, patchGeo("bike.hlled", (x, y) => cowl.end(x, y, 1, 0.007), [[-0.07, 0.99], [0.07, 0.99], [0.06, 1.005], [-0.06, 1.005]], 6, 1), LED(), [0, 0, 0], undefined, undefined, false);
  onSurf(g, cowl.end(0, 0.945, 1, 0.004), rcylGeo(0.035, 0.012, 0.004, 14), chrome);
  put(g, patchGeo("bike.visor", (x, y) => cowl.end(x, y, 1, 0.006), [[-0.07, 1.06], [0.07, 1.06], [0.05, 1.13], [-0.05, 1.13]], 4, 2), SMOKE(), [0, 0, 0], undefined, undefined, false);
  rb(g, [0.16, 0.05, 0.1], [0, 1.12, 0.47], blk, 0.02, [-0.4, 0, 0], 1);
  // forks, triple clamp, bars, grips, levers, mirrors, indicators
  for (const s of [-1, 1]) {
    strut(g, [s * 0.075, R, zf], [s * 0.075, 0.62, 0.6], 0.026, SILVER(), 10);
    strut(g, [s * 0.075, 0.62, 0.6], [s * 0.075, 1.04, 0.5], 0.019, chrome, 10);
  }
  rb(g, [0.2, 0.035, 0.07], [0, 1.03, 0.5], GUNMETAL(), 0.012, [-0.4, 0, 0], 1);
  strut(g, [-0.34, 1.1, 0.42], [0.34, 1.1, 0.42], 0.011, blk, 8);
  for (const s of [-1, 1]) {
    strut(g, [s * 0.27, 1.1, 0.42], [s * 0.38, 1.1, 0.42], 0.019, RUBBER(), 10);
    strut(g, [s * 0.16, 1.1, 0.43], [s * 0.22, 1.24, 0.41], 0.006, chrome, 6);
    const mr = rb(g, [0.1, 0.06, 0.025], [0, 0, 0], blk, 0.02, undefined, 1);
    mr.position.set(s * 0.23, 1.23, 0.41); mr.rotation.set(-0.1, 0, s * 0.12);
    strut(g, [s * 0.09, 0.98, 0.58], [s * 0.17, 0.98, 0.58], 0.012, blk, 6);
    rb(g, [0.04, 0.025, 0.05], [s * 0.18, 0.97, 0.58], AMBER(), 0.001);
  }
  // frame, swingarm, shocks
  strut(g, [0, 1.0, 0.5], [0, 0.88, -0.1], 0.026, blk, 8);
  strut(g, [0, 0.96, 0.48], [0, 0.48, 0.32], 0.024, blk, 8);
  strut(g, [0, 0.88, -0.1], [0, 0.45, -0.1], 0.024, blk, 8);
  for (const s of [-1, 1]) {
    strut(g, [s * 0.09, 0.42, -0.08], [s * 0.075, R, zr], 0.022, blk, 8);
    strut(g, [s * 0.1, R + 0.05, zr + 0.08], [s * 0.1, 0.84, -0.5], 0.02, blk, 8);
    put(g, cachedGeo("vspring", () => {
      const pts: V3[] = [];
      for (let i = 0; i <= 28; i++) { const t = i / 28, a = t * Math.PI * 2 * 6; pts.push([Math.cos(a) * 0.028, t * 0.34, Math.sin(a) * 0.028]); }
      return worldUV(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), 28, 0.006, 3), false);
    }), chrome, [s * 0.1, R + 0.1, zr + 0.06]).quaternion.setFromUnitVectors(V(0, 1, 0), V(0, 0.84 - R - 0.05, -0.5 - zr - 0.08).normalize());
  }
  // engine: crankcase, finned cylinder, side cover, sump guard
  const crank = new Pillow(new Outline().m(0.32, 0.42, 0.05).q(0.3, 0.6, 0.12, 0.6, 0.06, 3).l(-0.12, 0.56, 0.05).q(-0.2, 0.42, -0.1, 0.27, 0.06, 3).q(0.1, 0.22, 0.28, 0.3, 0.05, 3), (z, y) => 0.125 - 0.02 * clamp((y - 0.45) / 0.15, 0, 1), 3);
  put(g, crank.geo("bike.crank", { k: 3, step: 0.12, endF: 0.08, endR: 0.08, rows: [1, 1, 3] }), GUNMETAL(), [0, 0, 0]);
  for (const s of [-1, 1]) {
    const cv = crank.side(0.08, 0.42, s, 0.0);
    if (cv) put(g, rcylGeo(0.09, 0.025, 0.012, 18), SILVER(), [cv.p.x, cv.p.y, cv.p.z], [0, 0, -s * Math.PI / 2]);
  }
  for (let i = 0; i < 5; i++) {
    const f = rb(g, [0.17, 0.012, 0.15], [0, 0, 0], DARKMETAL(), 0.001);
    f.position.set(0, 0.6 + i * 0.035, 0.3 + i * 0.012); f.rotation.x = -0.35;
  }
  rb(g, [0.12, 0.05, 0.1], [0, 0.77, 0.36], GUNMETAL(), 0.015, [-0.35, 0, 0], 1);
  // exhaust: header down under the engine to a black-shielded muffler on the right
  put(g, tubeGeo([[0.04, 0.6, 0.38], [0.06, 0.38, 0.42], [0.1, 0.24, 0.25], [0.13, 0.24, -0.05], [0.15, 0.32, -0.3]], 0.022, 6, 16), chrome, [0, 0, 0]);
  const mf = put(g, latheGeo("vbmuff", [[0, 0], [0.04, 0.0], [0.055, 0.04], [0.058, 0.3], [0.05, 0.38], [0.03, 0.4], [0, 0.4]], 12), DARKMETAL(), [0.15, 0.32, -0.3]);
  mf.quaternion.setFromUnitVectors(V(0, 1, 0), V(0, 0.22, -1).normalize());
  rb(g, [0.012, 0.07, 0.24], [0.21, 0.33, -0.46], blk, 0.001, [0.2, 0, 0]);
  // chain guard, fenders, plate hugger, foot pegs, side stand
  rb(g, [0.02, 0.06, 0.58], [-0.1, R + 0.02, -0.33], blk, 0.001);
  const ff = new Outline();
  for (let i = 0; i <= 8; i++) { const a = 0.35 + (i / 8) * 2.1; ff.m(zf + (R + 0.055) * Math.cos(a), R + (R + 0.055) * Math.sin(a), 0.03); }
  for (let i = 8; i >= 0; i--) { const a = 0.35 + (i / 8) * 2.1; ff.m(zf + (R + 0.025) * Math.cos(a), R + (R + 0.025) * Math.sin(a), 0.03); }
  put(g, new Pillow(ff, () => 0.062, 3).geo("bike.ffender", { k: 3, step: 0.08, endF: 0.04, endR: 0.04, rows: [1, 1, 2] }), paint, [0, 0, 0]);
  rb(g, [0.16, 0.012, 0.22], [0, 0.74, -0.86], blk, 0.001, [0.55, 0, 0]);
  rb(g, [0.17, 0.11, 0.006], [0, 0.6, -0.96], PLATE(), 0.001, [0.15, 0, 0]);
  for (const s of [-1, 1]) strut(g, [s * 0.1, 0.34, -0.02], [s * 0.2, 0.34, -0.04], 0.012, RUBBER(), 8);
  strut(g, [-0.1, 0.3, -0.1], [-0.12, 0.22, -0.4], 0.01, blk, 6);
  return g;
}

