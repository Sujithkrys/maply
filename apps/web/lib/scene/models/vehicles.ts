/**
 * Vehicles as "architectural model" entourage (docs/product/3d-art-direction.md, asset sources): a compact
 * sedan, a compact SUV, a step-through scooter and a commuter motorcycle, abstracted the way architecture
 * studios dress their renders. Smooth sculpted bodies with soft rolled edges in a satin pearl / warm-grey
 * model finish (dye-able), dark smoked glass, disc wheels, and the lamps reduced to thin soft light lines.
 * No badges, grilles, shut lines or chrome. Front = +Z, origin at the ground centre.
 *
 * Bodies are "pillow" surfaces: a closed side outline (z, y) with a per-edge rounding radius, inflated
 * across the width by a half-width field hw(z, y) through a superellipse edge roll. One smooth, crease-free
 * mesh per volume, and an analytic surface the light lines are projected onto, so they sit ON the body.
 */
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { cachedGeo, finish, glow, latheGeo, put, rb, strut, tubeGeo, worldUV, type Mat } from "./kit";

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
      // the extreme columns close to a point: the superellipse roll is vertical at the outline, so even a
      // hair inside it the surface is already wide, and a wide end column folds against its neighbour
      const last = cols.length - 1;
      for (const s of [1, -1]) cols.forEach((z, i) => { for (const y of colY[i]) pos.push(i === 0 || i === last ? 0 : s * Math.max(0, this.X(z, y)), y, z); });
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


/* ================================================================== entourage materials */
const satinCache = new Map<string, THREE.Material>();
/**
 * The architectural-model finish shared by vehicles and people (lib/scene/models/people.ts): no metal flake,
 * no mirror chrome. "paint" = satin lacquer with a light clear coat (car bodies), "soft" = soft-touch satin
 * with a faint sheen (figures, seats), "dark" = deep satin for tyres, trays and trims.
 */
export function satin(hex: string, kind: "paint" | "soft" | "dark" = "paint") {
  const key = `${kind}|${hex.toUpperCase()}`;
  let m = satinCache.get(key);
  if (!m) {
    const p = new THREE.MeshPhysicalMaterial({ color: hex, metalness: 0, roughness: kind === "paint" ? 0.38 : kind === "soft" ? 0.66 : 0.74 });
    if (kind === "paint") { p.clearcoat = 0.5; p.clearcoatRoughness = 0.24; }
    if (kind === "soft") { p.sheen = 0.5; p.sheenColor.set("#FFF6EA"); p.sheenRoughness = 0.55; }
    p.name = `entourage.${kind}`;
    m = p;
    satinCache.set(key, m);
  }
  return m;
}
/** default model finishes (also the library swatches) */
export const VEHICLE_FINISH = { sedan: "#E6E1D7", suv: "#C8C3B9", scooter: "#DDD6CA", motorbike: "#B9B3A8" } as const;

const TYRE = () => satin("#2C2B2A", "dark");
const TRAY = () => satin("#262626", "dark");
const TRIM = () => satin("#4A4743", "dark");
const CLAD = () => satin("#6A655E", "dark");
const HUB = () => satin("#A29C93", "paint");
const SEAT = () => satin("#4B4743", "soft");
const GLASS = () => finish("quartz.black", "#1D242B", { rough: 0.09, metal: 0.15, flat: true });
const LENS = () => finish("quartz.black", "#2B3239", { rough: 0.12, metal: 0.1, flat: true });
const LED = () => glow("#F6F2EA", 1.7);
const TAIL = () => glow("#B5332B", 1.2);
let linerM: THREE.Material | null = null;
const LINER = () => {
  if (!linerM) { linerM = (satin("#1E1E1E", "dark") as THREE.Material).clone(); linerM.side = THREE.DoubleSide; linerM.name = "entourage.liner"; }
  return linerM;
};

/* ================================================================== wheels */
/** soft tyre (rounded shoulders), axis along Y */
function tyreGeo(R: number, w: number, seg = 14, round = false) {
  const h = w / 2, r0 = R * 0.7;
  const pts: [number, number][] = round
    ? [[r0, -h * 0.8], [R - h * 0.55, -h], [R, 0], [R - h * 0.55, h], [r0, h * 0.8]]
    : [[r0, -h * 0.86], [R * 0.86, -h], [R - 0.016, -h * 0.74], [R, 0], [R - 0.016, h * 0.74], [R * 0.86, h], [r0, h * 0.86]];
  return latheGeo(`etyre|${R}|${w}|${seg}|${round}`, pts, seg);
}
/** aero disc: a shallow dome, base at y = 0, bulging toward +Y */
function discGeo(r: number, dome: number, seg = 14) {
  return latheGeo(`edisc|${r}|${dome}|${seg}`, [[r, 0], [r * 0.9, dome * 0.5], [r * 0.45, dome * 0.92], [0, dome]], seg);
}
/** lens-shaped double disc for two-wheelers (both faces visible) */
function lensGeo(r: number, d: number, seg = 14) {
  return latheGeo(`elens|${r}|${d}|${seg}`, [[0, -d], [r * 0.72, -d * 0.7], [r, 0], [r * 0.72, d * 0.7], [0, d]], seg);
}
/** car wheel on side s (outer face toward s * x), axle at (x, y, z) */
function carWheel(g: THREE.Object3D, x: number, y: number, z: number, R: number, w: number, s: number) {
  put(g, tyreGeo(R, w), TYRE(), [x, y, z], [0, 0, Math.PI / 2]);
  put(g, discGeo(R * 0.66, 0.026), HUB(), [x + s * (w / 2 - 0.034), y, z], [0, 0, -s * Math.PI / 2]);
}
/** two-wheeler wheel in the YZ plane at z, tyre width w */
function bikeWheel(g: THREE.Object3D, z: number, R: number, w: number, hubR = R * 0.62) {
  put(g, tyreGeo(R, w, 14, true), TYRE(), [0, R, z], [0, 0, Math.PI / 2]);
  put(g, lensGeo(hubR, w * 0.42), HUB(), [0, R, z], [0, 0, Math.PI / 2]);
}

/* ================================================================== cars */
interface CarDims { L: number; zf: number; zr: number; R: number; w: number; track: number }

/** dark tray + wheel-well liners (the arches read as deep shadow, never hollow), then the four wheels */
function chassis(g: THREE.Object3D, d: CarDims, Ra: number, innerW: number, yBot: number, hTray: number) {
  rb(g, [innerW, hTray, d.L - 1.0], [0, yBot, 0], TRAY(), 0.03, undefined, 1);
  for (const z of [d.zf, d.zr]) {
    const geo = cachedGeo(`eliner|${Ra}|${innerW}`, () => worldUV(new THREE.CylinderGeometry(Ra - 0.012, Ra - 0.012, innerW + 0.36, 12, 1, true, -0.2, Math.PI + 0.4), false));
    put(g, geo, LINER(), [0, d.R, z], [0, 0, Math.PI / 2], undefined, false);
  }
  for (const z of [d.zf, d.zr]) for (const s of [-1, 1]) carWheel(g, s * d.track / 2, d.R, z, d.R, d.w, s);
}
/** a sculpted wheel arch cut into the outline (front-to-rear order), radius Ra around the axle */
function archArc(o: Outline, zc: number, yc: number, Ra: number, ys: number, r: number) {
  const a = Math.asin(clamp((ys - yc) / Ra, -0.9, 0.9));
  o.l(zc + Ra * Math.cos(a), ys, r).arc(zc, yc, Ra, a, Math.PI - a, r * 0.6, 12);
}
/** thin light line across the front (dir 1) or rear (-1) face: [x half-span, y, height] */
function lightLine(g: THREE.Object3D, key: string, body: Pillow, dir: 1 | -1, hx: number, y: number, h: number, m: Mat) {
  endPatch(g, key, body, dir, rrect(-hx, y - h / 2, hx, y + h / 2, h * 0.45, 2), m, 0.005, 16, 1);
}

/* ------------------------------------------------------------------ sedan */
const SD: CarDims = { L: 4.5, zf: 1.38, zr: -1.3, R: 0.33, w: 0.21, track: 1.54 };
function sedanBody() {
  const { zf, zr, R } = SD;
  const o = new Outline().m(2.04, 0.27, 0.06);
  archArc(o, zf, R, 0.378, 0.26, 0.05);
  archArc(o, zr, R, 0.378, 0.26, 0.05);
  o.l(-2.08, 0.28, 0.06)
    .q(-2.235, 0.3, -2.25, 0.5, 0.12, 3)
    .c(-2.262, 0.7, -2.24, 0.9, -2.13, 0.968, 0.15, 4)
    .q(-2.05, 1.0, -1.88, 0.998, 0.13, 3)
    .l(-1.6, 0.986, 0.12)
    .l(1.12, 0.892, 0.12)
    .q(1.82, 0.865, 2.12, 0.765, 0.17, 5)
    .c(2.24, 0.728, 2.272, 0.63, 2.268, 0.52, 0.17, 4)
    .c(2.262, 0.38, 2.22, 0.3, 2.04, 0.27, 0.08, 4);
  const hw = (z: number, y: number) => {
    const plan = 0.885 + 0.008 * gauss(z - zr, 0.5) - 0.07 * sm(z, 1.25, 2.27) - 0.06 * sm(-z, 1.45, 2.26);
    const prof = 1 - 0.035 * clamp((y - 0.78) / 0.2, 0, 1) - 0.05 * clamp((0.55 - y) / 0.3, 0, 1) ** 2;
    return plan * prof;
  };
  return new Pillow(o, hw, 3);
}
function sedanCabin() {
  const o = new Outline()
    .m(1.26, 0.85, 0.01)
    .l(1.18, 0.88, 0.22)
    .c(0.86, 1.1, 0.46, 1.38, 0.04, 1.44, 0.24, 8)
    .q(-0.42, 1.472, -0.86, 1.41, 0.13, 5)
    .c(-1.16, 1.31, -1.46, 1.1, -1.72, 0.996, 0.2, 6)
    .l(-1.79, 0.96, 0.01)
    .l(-1.7, 0.93, 0.01);
  const hw = (z: number, y: number) => {
    const t = clamp((y - 0.9) / 0.56, 0, 1);
    return (0.83 - 0.17 * Math.pow(t, 1.1)) * (1 - 0.05 * sm(-z, 0.5, 1.5) - 0.02 * sm(z, 0.4, 1.0));
  };
  return new Pillow(o, hw, 2.6);
}

export function sedan(c?: string) {
  const g = G();
  const paint = satin(c ?? VEHICLE_FINISH.sedan);
  const body = sedanBody(), cab = sedanCabin();
  put(g, body.geo("esedan.body", { k: 6, step: 0.3, endF: 0.36, endR: 0.34, dense: [[SD.zf - 0.4, SD.zf + 0.4, 0.1], [SD.zr - 0.4, SD.zr + 0.4, 0.1]], rows: [2, 1, 3] }), paint, [0, 0, 0]);
  put(g, cab.geo("esedan.cabin", { k: 4, step: 0.26, endF: 0.3, endR: 0.3, rows: [1, 1, 3] }), GLASS(), [0, 0, 0]);
  // floating roof: a body-colour skin over the glasshouse crown, just proud of the glass
  const roof = cab.cap(1.36, 0.006);
  put(g, roof.geo("esedan.roof", { k: 3, step: 0.22, endF: 0.16, endR: 0.14, rows: [1, 1, 3] }), paint, [0, 0, 0]);
  // light lines: one soft LED line across the nose, a smoked intake slot, a full-width tail line
  lightLine(g, "esedan.drl", body, 1, 0.66, 0.705, 0.016, LED());
  endPatch(g, "esedan.slot", body, 1, rrect(-0.52, 0.37, 0.52, 0.44, 0.03, 2), LENS(), 0.003, 12, 1);
  lightLine(g, "esedan.tail", body, -1, 0.74, 0.872, 0.018, TAIL());
  chassis(g, SD, 0.378, 1.1, 0.2, 0.3);
  return g;
}

/* ------------------------------------------------------------------ compact SUV */
const SU: CarDims = { L: 4.6, zf: 1.43, zr: -1.33, R: 0.37, w: 0.23, track: 1.6 };
function suvBody() {
  const { zf, zr, R } = SU;
  const o = new Outline().m(2.1, 0.38, 0.06);
  archArc(o, zf, R, 0.425, 0.34, 0.05);
  archArc(o, zr, R, 0.425, 0.34, 0.05);
  o.l(-2.14, 0.38, 0.06)
    .q(-2.29, 0.42, -2.3, 0.62, 0.12, 3)
    .c(-2.31, 0.85, -2.3, 1.02, -2.24, 1.1, 0.13, 4)
    .l(-2.18, 1.12, 0.1)
    .l(1.25, 1.07, 0.12)
    .q(1.95, 1.06, 2.22, 1.0, 0.17, 5)
    .c(2.3, 0.97, 2.322, 0.88, 2.322, 0.78, 0.17, 4)
    .c(2.322, 0.55, 2.3, 0.42, 2.1, 0.38, 0.08, 4);
  const hw = (z: number, y: number) => {
    const plan = 0.93 - 0.065 * sm(z, 1.45, 2.32) - 0.05 * sm(-z, 1.7, 2.3);
    const prof = 1 - 0.03 * clamp((y - 0.98) / 0.14, 0, 1) - 0.04 * clamp((0.7 - y) / 0.35, 0, 1) ** 2;
    return plan * prof;
  };
  return new Pillow(o, hw, 3.2);
}
function suvCabin() {
  const o = new Outline()
    .m(1.35, 1.03, 0.01)
    .l(1.27, 1.06, 0.22)
    .c(0.98, 1.3, 0.66, 1.58, 0.28, 1.68, 0.24, 8)
    .q(-0.7, 1.73, -1.85, 1.7, 0.13, 6)
    .c(-2.02, 1.69, -2.14, 1.62, -2.19, 1.5, 0.16, 4)
    .l(-2.25, 1.14, 0.12)
    .l(-2.22, 1.1, 0.01)
    .l(-2.1, 1.07, 0.01);
  const hw = (z: number, y: number) => {
    const t = clamp((y - 1.08) / 0.62, 0, 1);
    return (0.875 - 0.13 * Math.pow(t, 1.1)) * (1 - 0.025 * sm(-z, 1.2, 2.25) - 0.02 * sm(z, 0.5, 1.1));
  };
  return new Pillow(o, hw, 2.8);
}
/** a band following a wheel arch (u = z, v = y): SUV cladding */
function archBand(zc: number, yc: number, Ra: number, t: number, ys: number): P2[] {
  const a = Math.asin(clamp((ys - yc) / (Ra + t), -0.9, 0.9)), b = Math.asin(clamp((ys - yc) / Ra, -0.9, 0.9));
  const out: P2[] = [];
  for (let i = 0; i <= 12; i++) { const q = a + ((Math.PI - 2 * a) * i) / 12; out.push([zc + (Ra + t) * Math.cos(q), yc + (Ra + t) * Math.sin(q)]); }
  for (let i = 12; i >= 0; i--) { const q = b + ((Math.PI - 2 * b) * i) / 12; out.push([zc + Ra * Math.cos(q), yc + Ra * Math.sin(q)]); }
  return out;
}

export function suv(c?: string) {
  const g = G();
  const paint = satin(c ?? VEHICLE_FINISH.suv);
  const body = suvBody(), cab = suvCabin();
  put(g, body.geo("esuv.body", { k: 6, step: 0.3, endF: 0.36, endR: 0.3, dense: [[SU.zf - 0.45, SU.zf + 0.45, 0.11], [SU.zr - 0.45, SU.zr + 0.45, 0.11]], rows: [2, 1, 3] }), paint, [0, 0, 0]);
  put(g, cab.geo("esuv.cabin", { k: 4, step: 0.3, endF: 0.3, endR: 0.22, rows: [1, 1, 3] }), GLASS(), [0, 0, 0]);
  const roof = cab.cap(1.6, 0.006);
  put(g, roof.geo("esuv.roof", { k: 2, step: 0.24, endF: 0.16, endR: 0.12, rows: [1, 1, 3] }), paint, [0, 0, 0]);
  // graphite cladding: arch eyebrows + sill (the one cue that says "SUV")
  for (const z of [SU.zf, SU.zr]) sidePatch(g, `esuv.arch${z}`, body, archBand(z, SU.R, 0.425, 0.095, 0.37), CLAD(), 0.004, 14, 1);
  sidePatch(g, "esuv.sill", body, [[SU.zf - 0.43, 0.37], [SU.zr + 0.43, 0.37], [SU.zr + 0.43, 0.5], [SU.zf - 0.43, 0.5]], CLAD(), 0.004, 8, 1);
  // roof rails: two slim satin bars
  for (const s of [-1, 1]) {
    const pts: [number, number, number][] = [];
    for (const z of [0.1, -0.55, -1.25, -1.85]) { const h = roof.top(s * 0.6, z, 0); if (h) pts.push([s * 0.6, h.p.y + 0.035, z]); }
    if (pts.length > 1) {
      put(g, tubeGeo(pts, 0.014, 5, 8), TRIM(), [0, 0, 0]);
      for (const p of [pts[0], pts[pts.length - 1]]) strut(g, [p[0], p[1] - 0.045, p[2]], p, 0.012, TRIM(), 5);
    }
  }
  lightLine(g, "esuv.drl", body, 1, 0.7, 0.905, 0.018, LED());
  endPatch(g, "esuv.slot", body, 1, rrect(-0.56, 0.5, 0.56, 0.6, 0.04, 2), LENS(), 0.003, 12, 1);
  lightLine(g, "esuv.tail", body, -1, 0.78, 1.0, 0.02, TAIL());
  chassis(g, SU, 0.425, 1.14, 0.26, 0.34);
  return g;
}

/* ================================================================== two-wheelers */
/** modern step-through scooter */
export function scooter(c?: string) {
  const g = G();
  const paint = satin(c ?? VEHICLE_FINISH.scooter);
  const zf = 0.62, zr = -0.62, Rf = 0.235, Rr = 0.225;
  bikeWheel(g, zf, Rf, 0.095);
  bikeWheel(g, zr, Rr, 0.105);
  // rear pod (side panels + tail), floorboard, front apron, handlebar cowl, seat, front fender
  const rear = new Pillow(new Outline()
    .m(0.06, 0.37, 0.05).q(0.09, 0.56, 0.0, 0.72, 0.08, 4)
    .l(-0.82, 0.77, 0.08)
    .q(-0.99, 0.79, -1.0, 0.7, 0.1, 4)
    .q(-0.99, 0.6, -0.9, 0.555, 0.09, 3)
    .l(-0.46, 0.5, 0.07)
    .q(-0.3, 0.47, -0.22, 0.36, 0.06, 3)
    .l(-0.08, 0.31, 0.05),
  (z, y) => (0.17 - 0.03 * clamp((y - 0.5) / 0.27, 0, 1)) * (1 - 0.3 * sm(-z, 0.7, 1.0)), 2.6);
  put(g, rear.geo("escooter.rear2", { k: 3, step: 0.12, endF: 0.12, endR: 0.16, rows: [1, 2, 3] }), paint, [0, 0, 0]);
  const apron = new Pillow(new Outline()
    .m(0.36, 0.33, 0.03).l(0.47, 0.42, 0.05).q(0.56, 0.5, 0.6, 0.57, 0.06, 3)
    .c(0.66, 0.7, 0.68, 0.86, 0.63, 0.95, 0.09, 5)
    .q(0.6, 1.0, 0.52, 1.0, 0.05, 3)
    .l(0.44, 0.98, 0.04)
    .c(0.41, 0.8, 0.4, 0.55, 0.36, 0.33, 0.03, 4),
  (z, y) => 0.2 - 0.075 * clamp((y - 0.5) / 0.5, 0, 1), 2.6);
  put(g, apron.geo("escooter.apron2", { k: 3, step: 0.09, endF: 0.1, endR: 0.08, rows: [1, 2, 3] }), paint, [0, 0, 0]);
  const floor = new Pillow(new Outline().m(-0.06, 0.29, 0.02).l(0.4, 0.29, 0.02).l(0.43, 0.37, 0.02).l(-0.06, 0.375, 0.02), () => 0.165, 3);
  put(g, floor.geo("escooter.floor", { k: 2, step: 0.25, endF: 0.04, endR: 0.04, rows: [1, 1, 1] }), TRIM(), [0, 0, 0]);
  const cowl = new Pillow(new Outline().m(0.37, 0.97, 0.03).q(0.55, 0.97, 0.63, 1.03, 0.05, 3).q(0.66, 1.1, 0.56, 1.125, 0.05, 3).l(0.4, 1.11, 0.04).q(0.35, 1.06, 0.37, 0.97, 0.03, 3), () => 0.135, 2.6);
  put(g, cowl.geo("escooter.cowl", { k: 2, step: 0.12, endF: 0.08, endR: 0.06, rows: [1, 1, 2] }), paint, [0, 0, 0]);
  const seat = new Pillow(new Outline()
    .m(0.03, 0.73, 0.03).q(0.07, 0.79, 0.0, 0.82, 0.05, 3)
    .l(-0.34, 0.83, 0.06).q(-0.45, 0.875, -0.56, 0.875, 0.05, 3)
    .l(-0.8, 0.865, 0.06).q(-0.92, 0.86, -0.88, 0.78, 0.05, 3)
    .l(-0.84, 0.75, 0.02),
  (z) => 0.155 - 0.035 * sm(z, -0.3, 0.05), 2.6);
  put(g, seat.geo("escooter.seat", { k: 2, step: 0.16, endF: 0.08, endR: 0.08, rows: [1, 1, 2] }), SEAT(), [0, 0, 0]);
  const fender = new Outline();
  for (let i = 0; i <= 6; i++) { const a = 0.3 + (i / 6) * 2.4; fender.m(zf + (Rf + 0.06) * Math.cos(a), Rf + (Rf + 0.06) * Math.sin(a), 0.03); }
  for (let i = 6; i >= 0; i--) { const a = 0.3 + (i / 6) * 2.4; fender.m(zf + (Rf + 0.025) * Math.cos(a), Rf + (Rf + 0.025) * Math.sin(a), 0.03); }
  put(g, new Pillow(fender, () => 0.068, 3).geo("escooter.fender", { k: 2, step: 0.08, endF: 0.03, endR: 0.03, rows: [1, 1, 1] }), paint, [0, 0, 0]);
  // light lines: a slim headlamp line on the apron, a tail line
  put(g, patchGeo("escooter.hl", (x, y) => apron.end(x, y, 1, 0.005), rrect(-0.085, 0.845, 0.085, 0.865, 0.009, 2), 6, 1), LED(), [0, 0, 0], undefined, undefined, false);
  put(g, patchGeo("escooter.tl", (x, y) => rear.end(x, y, -1, 0.005), rrect(-0.08, 0.69, 0.08, 0.708, 0.008, 2), 6, 1), TAIL(), [0, 0, 0], undefined, undefined, false);
  // steering: one bar with soft grips, a single fork, the drive case
  strut(g, [-0.31, 1.1, 0.47], [0.31, 1.1, 0.47], 0.013, TRIM(), 6);
  for (const s of [-1, 1]) strut(g, [s * 0.24, 1.1, 0.47], [s * 0.35, 1.1, 0.47], 0.02, SEAT(), 8);
  for (const s of [-1, 1]) strut(g, [s * 0.062, Rf, zf], [s * 0.058, 0.62, 0.55], 0.02, TRIM(), 8);
  const cvt = new Pillow(new Outline().m(0.0, 0.33, 0.05).q(0.02, 0.44, -0.12, 0.45, 0.06, 3).l(-0.55, 0.36, 0.06).q(-0.68, 0.3, -0.6, 0.2, 0.05, 3).l(-0.1, 0.21, 0.05), () => 0.05, 3);
  put(g, cvt.geo("escooter.cvt", { k: 2, step: 0.2, endF: 0.06, endR: 0.06, rows: [1, 1, 1] }), TRIM(), [-0.1, 0, 0]);
  return g;
}

/** commuter motorcycle */
export function motorbike(c?: string) {
  const g = G();
  const paint = satin(c ?? VEHICLE_FINISH.motorbike);
  const eng = satin("#77726B", "dark");
  const zf = 0.68, zr = -0.64, R = 0.3;
  bikeWheel(g, zf, R, 0.09, R * 0.66);
  bikeWheel(g, zr, R, 0.105, R * 0.66);
  // sculpted teardrop tank, side panel under the seat, slim tail cowl
  const tank = new Pillow(new Outline()
    .m(0.45, 0.86, 0.05).q(0.46, 0.99, 0.3, 1.02, 0.08, 4)
    .q(0.1, 1.045, -0.06, 0.96, 0.08, 4)
    .l(-0.07, 0.87, 0.04)
    .q(0.2, 0.8, 0.45, 0.86, 0.05, 4),
  (z, y) => (0.145 - 0.04 * clamp((y - 0.96) / 0.08, 0, 1)) * (1 - 0.3 * sm(-z, -0.06, 0.1)), 2.4);
  put(g, tank.geo("ebike2.tank", { k: 3, step: 0.11, endF: 0.08, endR: 0.06, rows: [1, 1, 2] }), paint, [0, 0, 0]);
  const panel = new Pillow(new Outline()
    .m(0.02, 0.62, 0.04).l(0.0, 0.88, 0.04).l(-0.5, 0.9, 0.05)
    .q(-0.62, 0.9, -0.6, 0.8, 0.04, 3).l(-0.2, 0.62, 0.04),
  () => 0.1, 2.6);
  put(g, panel.geo("ebike2.panel", { k: 2, step: 0.2, endF: 0.05, endR: 0.06, rows: [1, 1, 2] }), paint, [0, 0, 0]);
  const tail = new Pillow(new Outline()
    .m(-0.5, 0.86, 0.04).l(-0.56, 0.93, 0.04).l(-0.8, 0.95, 0.05)
    .q(-0.9, 0.95, -0.9, 0.9, 0.04, 3).q(-0.86, 0.85, -0.74, 0.84, 0.03, 3),
  (z) => 0.1 - 0.04 * sm(-z, 0.55, 0.9), 2.6);
  put(g, tail.geo("ebike2.tail", { k: 2, step: 0.12, endF: 0.05, endR: 0.05, rows: [1, 1, 2] }), paint, [0, 0, 0]);
  const seat = new Pillow(new Outline()
    .m(-0.04, 0.9, 0.03).q(-0.05, 0.965, -0.14, 0.965, 0.05, 3)
    .l(-0.6, 0.96, 0.05).q(-0.68, 0.955, -0.67, 0.92, 0.03, 3)
    .l(-0.1, 0.88, 0.02),
  (z) => 0.125 - 0.025 * sm(-z, 0.3, 0.65), 2.6);
  put(g, seat.geo("ebike2.seat", { k: 2, step: 0.16, endF: 0.05, endR: 0.05, rows: [1, 1, 2] }), SEAT(), [0, 0, 0]);
  // engine: one softly rounded block, warm graphite
  const block = new Pillow(new Outline()
    .m(0.28, 0.28, 0.08).q(0.36, 0.48, 0.28, 0.7, 0.08, 3)
    .l(0.04, 0.76, 0.08).q(-0.16, 0.62, -0.17, 0.44, 0.08, 3)
    .q(-0.14, 0.24, 0.06, 0.22, 0.08, 3),
  (z, y) => 0.1 - 0.025 * clamp((y - 0.5) / 0.25, 0, 1), 2.4);
  put(g, block.geo("ebike2.engine", { k: 2, step: 0.12, endF: 0.06, endR: 0.06, rows: [1, 1, 2] }), eng, [0, 0, 0]);
  // exhaust, frame spine, swingarm + shock, fork, bar
  put(g, tubeGeo([[0.1, 0.3, 0.27], [0.13, 0.23, 0.08], [0.15, 0.28, -0.3], [0.16, 0.42, -0.7]], 0.028, 6, 9), TRIM(), [0, 0, 0]);
  put(g, tubeGeo([[0.0, 1.0, 0.5], [0.0, 0.88, 0.3], [0.0, 0.8, 0.0]], 0.028, 5, 6), TRIM(), [0, 0, 0]);
  for (const s2 of [-1, 1]) strut(g, [s2 * 0.09, R, zr], [s2 * 0.08, 0.42, -0.1], 0.022, TRIM(), 6);
  strut(g, [-0.09, 0.36, -0.42], [-0.09, 0.84, -0.32], 0.02, TRIM(), 6);
  for (const s2 of [-1, 1]) strut(g, [s2 * 0.07, R, zf], [s2 * 0.065, 1.0, 0.5], 0.022, TRIM(), 6);
  strut(g, [-0.36, 1.12, 0.44], [0.36, 1.12, 0.44], 0.012, TRIM(), 6);
  for (const s2 of [-1, 1]) strut(g, [s2 * 0.27, 1.12, 0.44], [s2 * 0.37, 1.12, 0.44], 0.019, SEAT(), 6);
  strut(g, [0, 1.0, 0.5], [0, 1.12, 0.44], 0.02, TRIM(), 6);
  // front fender, round headlamp pod with a soft LED face, tail line
  const fender = new Outline();
  for (let i = 0; i <= 6; i++) { const a = 0.35 + (i / 6) * 1.9; fender.m(zf + (R + 0.055) * Math.cos(a), R + (R + 0.055) * Math.sin(a), 0.03); }
  for (let i = 6; i >= 0; i--) { const a = 0.35 + (i / 6) * 1.9; fender.m(zf + (R + 0.025) * Math.cos(a), R + (R + 0.025) * Math.sin(a), 0.03); }
  put(g, new Pillow(fender, () => 0.06, 3).geo("ebike2.fender", { k: 2, step: 0.08, endF: 0.03, endR: 0.03, rows: [1, 1, 1] }), paint, [0, 0, 0]);
  put(g, latheGeo("ebike2.lamp", [[0, -0.06], [0.06, -0.05], [0.085, 0.0], [0.08, 0.04], [0.0, 0.045]], 12), paint, [0, 1.0, 0.6], [Math.PI / 2, 0, 0]);
  put(g, discGeo(0.066, 0.01, 12), LED(), [0, 1.0, 0.643], [Math.PI / 2, 0, 0], undefined, false);
  put(g, patchGeo("ebike2.tl", (x, y) => tail.end(x, y, -1, 0.004), rrect(-0.045, 0.895, 0.045, 0.912, 0.008, 2), 4, 1), TAIL(), [0, 0, 0], undefined, undefined, false);
  return g;
}
