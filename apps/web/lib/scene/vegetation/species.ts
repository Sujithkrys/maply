/**
 * Procedural plant geometry for the plot environment and the object library. Everything is built from two
 * primitives that bake into plain indexed geometry (position, normal, uv, color):
 *   - tapered bark tubes (metric UVs for the library "bark" texture, vertex colour = species bark tint)
 *   - alpha-tested cards mapped into the vegetation atlas (./atlas.ts), vertex colour = per-card tint + fake AO,
 *     normals bent away from the crown centre so a canopy shades like a soft volume
 *
 * Trees grow from a species "envelope" (crown height, spread, flat top, lobes): leaf clusters are sampled in the
 * envelope first, limbs grow from the trunk toward the crown sectors and a branch reaches every cluster, so each
 * species keeps its true silhouette (neem rounded and open, rain tree a wide umbrella, gulmohar flat-topped, mango a
 * dense dark dome, Polyalthia a weeping column, coconut a curved ringed trunk with a frond crown).
 *
 * LOD: 0 = near (full skeleton, 400-650 cards), 1 = mid (trunk + limbs, ~35% of the cards, larger), far trees are
 * impostors (3 crossed quads + a top quad) painted from the near tree itself (paintImpostor). All of it is seeded:
 * the same plot looks the same on every phone.
 */
import * as THREE from "three";
import { rng } from "@/lib/scene/models/kit";
import { RECTS, uvRect, type SpriteId } from "./atlas";

type V = THREE.Vector3;
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const UP = V3(0, 1, 0);

/* ------------------------------------------------------------------ geometry builder */
/** an impostor-paintable quad: sprite pixel (0,0) -> p00, (w,0) -> p10, (0,h) -> p01 (sub = sprite sub-rect in 0..1) */
export interface PQuad { s: SpriteId; sub?: [number, number, number, number]; p00: V; p10: V; p01: V; col: THREE.Color }
export interface Stick { a: V; b: V; r: number }

export class GB {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; col: number[] = []; idx: number[] = [];
  quads: PQuad[] | null = null;
  sticks: Stick[] | null = null;
  get n() { return this.pos.length / 3; }
  vert(p: V, n: V, u: number, v: number, c: THREE.Color) {
    this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.uv.push(u, v); this.col.push(c.r, c.g, c.b);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

/** tapered tube along a smooth path: U around (m of circumference), V along (m), so bark is real-scale */
export function tube(gb: GB, pts: V[], r0: number, r1: number, radial: number, segPerM: number, col: THREE.Color, o: { rings?: { every: number; amp: number }; flare?: number; cap?: boolean } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  const len = curve.getLength();
  const segs = Math.max(2, Math.min(40, Math.round(len * segPerM)));
  const frames = curve.computeFrenetFrames(segs, false);
  const P = new THREE.Vector3(), N = new THREE.Vector3();
  const base = gb.n;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, P);
    let rad = r0 + (r1 - r0) * Math.pow(t, 0.75);
    if (o.flare) rad *= 1 + o.flare * Math.pow(Math.max(0, 1 - t * len / 0.6), 2);
    if (o.rings) rad *= 1 + o.rings.amp * Math.pow(Math.abs(Math.sin((t * len / o.rings.every) * Math.PI)), 6);
    for (let j = 0; j <= radial; j++) {
      const ang = (j / radial) * Math.PI * 2;
      N.copy(frames.normals[i]).multiplyScalar(Math.cos(ang)).addScaledVector(frames.binormals[i], Math.sin(ang)).normalize();
      gb.vert(V3(P.x + N.x * rad, P.y + N.y * rad, P.z + N.z * rad), N, (j / radial) * Math.PI * 2 * Math.max(rad, 0.04), t * len, col);
    }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) {
    const a = base + i * (radial + 1) + j, b = a + radial + 1;
    gb.idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  if (gb.sticks) for (let i = 0; i < 6; i++) {
    const a = curve.getPointAt(i / 6), b = curve.getPointAt((i + 1) / 6);
    gb.sticks.push({ a, b, r: r0 + (r1 - r0) * ((i + 0.5) / 6) });
  }
}

export interface CardOpts {
  /** crown centre + radii for bent normals (null = face normal) */
  centre?: V | null; scale?: V; bend?: number;
  /** fixed normal (grass, ground cover: light like the ground) */
  normal?: V;
}
/** one card: base centre p, growing along `up`, `across` roughly sideways; sprite mapped whole (or a sub-rect) */
export function card(gb: GB, s: SpriteId, p: V, up: V, across: V, w: number, h: number, col: THREE.Color, o: CardOpts = {}, sub?: [number, number, number, number]) {
  const u = up.clone().normalize();
  const a = across.clone().addScaledVector(u, -across.dot(u));
  if (a.lengthSq() < 1e-6) a.set(1, 0, 0).addScaledVector(u, -u.x);
  a.normalize();
  const fn = new THREE.Vector3().crossVectors(a, u).normalize();
  const [u0, v0, u1, v1] = uvRect(s);
  const su = sub ?? [0, 0, 1, 1];
  const base = gb.n;
  const corners: [number, number][] = [[-0.5, 0], [0.5, 0], [-0.5, 1], [0.5, 1]];
  const o2 = new THREE.Vector3(), nn = new THREE.Vector3();
  const pts: V[] = [];
  for (const [cx, row] of corners) {
    const v = p.clone().addScaledVector(a, cx * w).addScaledVector(u, row * h);
    pts.push(v);
    if (o.normal) nn.copy(o.normal);
    else if (o.centre) {
      o2.copy(v).sub(o.centre).divide(o.scale ?? new THREE.Vector3(1, 1, 1)).normalize();
      const sgn = fn.dot(o2) < 0 ? -1 : 1;
      nn.copy(o2).lerp(fn.clone().multiplyScalar(sgn), 1 - (o.bend ?? 0.6)).normalize();
    } else nn.copy(fn);
    const fu = su[0] + (cx + 0.5) * (su[2] - su[0]), fv = su[1] + row * (su[3] - su[1]);
    gb.vert(v, nn, u0 + fu * (u1 - u0), v0 + fv * (v1 - v0), col);
  }
  gb.idx.push(base, base + 1, base + 3, base, base + 3, base + 2);
  if (gb.quads) {
    // sprite px: (0,0) = top-left = card top-left (pts[2]); x along `across`, y down toward the base
    gb.quads.push({ s, sub: [su[0], 1 - su[3], su[2], 1 - su[1]], p00: pts[2], p10: pts[3], p01: pts[0], col: col.clone() });
  }
}

/** a random unit vector */
function rdir(r: () => number, out = new THREE.Vector3()) {
  const z = r() * 2 - 1, t = r() * Math.PI * 2, s = Math.sqrt(1 - z * z);
  return out.set(s * Math.cos(t), z, s * Math.sin(t));
}
const pick = <T,>(r: () => number, list: [T, number][]) => {
  const tot = list.reduce((a, [, w]) => a + w, 0);
  let x = r() * tot;
  for (const [v, w] of list) { x -= w; if (x <= 0) return v; }
  return list[list.length - 1][0];
};
/** leaf colour jitter around white: lightness lo..hi, a slight warm / cool shift */
export function jitter(r: () => number, lo = 0.82, hi = 1.12, warm = 0.05) {
  const l = lo + (hi - lo) * r(), w = (r() - 0.5) * 2 * warm;
  return new THREE.Color(l * (1 + w), l, l * (1 - w * 1.5));
}
const rgb = (hex: string) => new THREE.Color(hex);
/** vertex-colour multiplier that turns the library bark texture (mean #5B4636) into the given bark colour */
const BARK_AVG = new THREE.Color("#5B4636");
export const barkTint = (hex: string) => { const c = new THREE.Color(hex); return new THREE.Color(c.r / BARK_AVG.r, c.g / BARK_AVG.g, c.b / BARK_AVG.b); };
/** multiplier that turns the neutral hedge leaf tile (mean ~ #78935C) into the given foliage colour */
const SOLID_AVG = new THREE.Color("#78935C");
export const solidTint = (hex: string) => { const c = new THREE.Color(hex); return new THREE.Color(c.r / SOLID_AVG.r, c.g / SOLID_AVG.g, c.b / SOLID_AVG.b); };

/* ------------------------------------------------------------------ broadleaf trees */
export type TreeSpecies = "neem" | "pongamia" | "mango" | "raintree" | "gulmohar" | "palm" | "ashoka";
export const TREE_SPECIES: TreeSpecies[] = ["neem", "pongamia", "mango", "raintree", "gulmohar", "palm", "ashoka"];

interface Broadleaf {
  H: number; trunkH: number; trunkR: number; lean: number;
  /** crown centre height, horizontal radius, top / bottom half-heights, superellipse exponent */
  cy: number; rx: number; ryTop: number; ryBot: number; e: number;
  limbs: [number, number]; leader: boolean;
  clusters: number; clusterR: number; cardsPer: number; card: number;
  sprites: [SpriteId, number][];
  /** flowering sprite used on clusters in the upper crown (gulmohar) */
  flower?: { s: SpriteId; p: number };
  lobes: number; lobeAmp: number;
  /** card droop (0 = point outward, 1 = hang) and how open the crown is (0 dense .. 1 airy) */
  droop: number; open: number;
  bark: string; leaf: string;
  buttress?: number;
}

const BROAD: Record<Exclude<TreeSpecies, "palm" | "ashoka">, Broadleaf> = {
  neem: { H: 7.2, trunkH: 2.3, trunkR: 0.2, lean: 0.25, cy: 4.75, rx: 2.7, ryTop: 2.3, ryBot: 1.75, e: 2.0, limbs: [5, 6], leader: true, clusters: 46, clusterR: 0.85, cardsPer: 15, card: 0.85, sprites: [["neem", 1]], lobes: 6, lobeAmp: 0.2, droop: 0.32, open: 0.5, bark: "#6A5E55", leaf: "#FFFFFF" },
  pongamia: { H: 6.6, trunkH: 1.9, trunkR: 0.2, lean: 0.3, cy: 4.3, rx: 3.0, ryTop: 2.2, ryBot: 1.45, e: 2.3, limbs: [5, 6], leader: false, clusters: 50, clusterR: 0.9, cardsPer: 15, card: 0.78, sprites: [["pongamia", 1]], lobes: 5, lobeAmp: 0.14, droop: 0.42, open: 0.2, bark: "#7E7468", leaf: "#FFFFFF" },
  mango: { H: 6.8, trunkH: 1.5, trunkR: 0.25, lean: 0.2, cy: 4.0, rx: 3.0, ryTop: 2.75, ryBot: 2.1, e: 2.2, limbs: [5, 6], leader: true, clusters: 58, clusterR: 0.9, cardsPer: 18, card: 0.78, sprites: [["mango", 1]], lobes: 7, lobeAmp: 0.1, droop: 0.4, open: 0.05, bark: "#4E433A", leaf: "#F2F2F2" },
  raintree: { H: 9.0, trunkH: 2.3, trunkR: 0.36, lean: 0.35, cy: 6.3, rx: 6.2, ryTop: 2.7, ryBot: 1.7, e: 2.7, limbs: [6, 7], leader: false, clusters: 72, clusterR: 1.1, cardsPer: 12, card: 0.95, sprites: [["raintree", 1]], lobes: 7, lobeAmp: 0.13, droop: 0.25, open: 0.35, bark: "#5A5048", leaf: "#FFFFFF", buttress: 0.5 },
  gulmohar: { H: 7.4, trunkH: 2.4, trunkR: 0.26, lean: 0.4, cy: 5.6, rx: 4.6, ryTop: 1.85, ryBot: 1.3, e: 3.0, limbs: [6, 7], leader: false, clusters: 58, clusterR: 0.95, cardsPer: 12, card: 0.85, sprites: [["gulmohar", 1]], flower: { s: "gulmoharFlower", p: 0.5 }, lobes: 6, lobeAmp: 0.12, droop: 0.22, open: 0.4, bark: "#9A9285", leaf: "#FFFFFF", buttress: 0.3 },
};

/** nominal height (m) of a species at scale 1: callers scale to the size they want */
export const NOMINAL_H: Record<TreeSpecies, number> = { neem: 7.2, pongamia: 6.6, mango: 6.8, raintree: 9.0, gulmohar: 7.4, palm: 8.6, ashoka: 6.4 };

function seedOf(s: string, v: number) { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return (h + v * 1013) >>> 0; }

function broadleaf(sp: keyof typeof BROAD, lod: 0 | 1, variant: number, gb: { bark: GB; leaf: GB }) {
  const S = BROAD[sp];
  const r = rng(seedOf(sp, variant));
  const barkC = barkTint(S.bark), leafC = rgb(S.leaf);
  // trunk with a lean and a little S-curve
  const la = r() * Math.PI * 2, lean = S.lean * (0.5 + r() * 0.5);
  const T = V3(Math.cos(la) * lean, S.trunkH, Math.sin(la) * lean);
  const trunkPts = [V3(0, -0.08, 0), V3(T.x * 0.15 + (r() - 0.5) * 0.06, S.trunkH * 0.35, T.z * 0.15 + (r() - 0.5) * 0.06), V3(T.x * 0.55, S.trunkH * 0.72, T.z * 0.55), T];
  tube(gb.bark, trunkPts, S.trunkR, S.trunkR * 0.72, lod ? 6 : 10, lod ? 1.5 : 4, barkC, { flare: 0.5 });
  if (S.buttress && !lod) for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + r() * 0.6, d = S.trunkR * (1.4 + r() * 0.6);
    tube(gb.bark, [V3(Math.cos(a) * d * 1.6, -0.05, Math.sin(a) * d * 1.6), V3(Math.cos(a) * d * 0.6, 0.35 * S.buttress, Math.sin(a) * d * 0.6), V3(0, 0.9 * S.buttress + 0.3, 0)], S.trunkR * 0.45, S.trunkR * 0.3, 5, 4, barkC);
  }
  const C = V3(T.x * 0.8, S.cy, T.z * 0.8);
  // envelope radius along a direction, with a few seeded lobes (no two crowns alike)
  const lobes = Array.from({ length: S.lobes }, () => { const d = rdir(r); d.y = Math.abs(d.y) * 0.8 - 0.1; return { d: d.normalize(), a: S.lobeAmp * (0.5 + r()) }; });
  const env = (d: V) => {
    const hz = Math.hypot(d.x, d.z), ry = d.y > 0 ? S.ryTop : S.ryBot;
    let s = 1 / Math.pow(Math.pow(hz / S.rx, S.e) + Math.pow(Math.abs(d.y) / ry, S.e), 1 / S.e);
    let k = -0.06;
    for (const l of lobes) k += l.a * Math.pow(Math.max(0, d.dot(l.d)), 4);
    return s * (1 + k);
  };
  // limbs: from the top of the trunk toward the crown sectors (+ a leader)
  const nL = S.limbs[0] + Math.floor(r() * (S.limbs[1] - S.limbs[0] + 1));
  const limbs: THREE.CatmullRomCurve3[] = [];
  const a0 = r() * Math.PI * 2;
  for (let i = 0; i < nL; i++) {
    const az = a0 + (i / nL) * Math.PI * 2 + (r() - 0.5) * 0.6;
    const dir = V3(Math.cos(az), 0, Math.sin(az));
    // limb bases spread up the trunk (and the leader): no fountain of limbs from one point
    const up = S.leader ? (i / nL) * (S.cy - S.trunkH) * 0.55 : (i / nL) * 0.5 - 0.3;
    const B = T.clone().add(V3(-T.x * 0.1 * (up / S.cy), up + (r() - 0.5) * 0.25, -T.z * 0.1 * (up / S.cy))).addScaledVector(dir, S.trunkR * 0.3);
    const reach = env(V3(dir.x, 0.15, dir.z).normalize()) * (0.55 + r() * 0.15);
    const E = C.clone().addScaledVector(dir, reach).add(V3(0, (r() - 0.3) * S.ryTop * 0.4, 0));
    const M = B.clone().lerp(E, 0.45).add(V3(0, (E.y - B.y) * 0.15 + 0.2, 0)).addScaledVector(dir, -0.1);
    const pts = [B, M, E];
    limbs.push(new THREE.CatmullRomCurve3(pts));
    tube(gb.bark, pts, S.trunkR * (0.55 - up / S.H * 0.25), S.trunkR * 0.16, lod ? 4 : 6, lod ? 1 : 2, barkC);
  }
  if (S.leader) {
    const E = C.clone().add(V3((r() - 0.5) * 0.4, S.ryTop * 0.55, (r() - 0.5) * 0.4));
    const pts = [T.clone().add(V3(0, -0.1, 0)), T.clone().lerp(E, 0.5).add(V3((r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.3)), E];
    limbs.push(new THREE.CatmullRomCurve3(pts));
    tube(gb.bark, pts, S.trunkR * 0.6, S.trunkR * 0.15, lod ? 4 : 6, lod ? 1 : 2, barkC);
  }
  // leaf clusters in the envelope (mostly near the shell; the bottom of the crown is lifted off the trunk)
  const clusters: { p: V; f: number }[] = [];
  const d = new THREE.Vector3();
  let guard = 0;
  while (clusters.length < S.clusters && guard++ < S.clusters * 20) {
    rdir(r, d);
    d.y = d.y * 0.9 + 0.12;
    d.normalize();
    const f = 0.55 + 0.45 * Math.pow(r(), 0.6 - S.open * 0.3);
    const p = C.clone().addScaledVector(d, env(d) * f);
    if (p.y < S.trunkH + 0.35) continue;
    // keep the crown airy: no two clusters too close
    const minD = S.clusterR * (0.55 + S.open * 0.5);
    if (clusters.some((c) => c.p.distanceToSquared(p) < minD * minD)) continue;
    clusters.push({ p, f });
  }
  const scale = V3(S.rx, (S.ryTop + S.ryBot) / 2, S.rx);
  const cOpts: CardOpts = { centre: C, scale, bend: 0.62 };
  const yLo = S.cy - S.ryBot, yHi = S.cy + S.ryTop;
  const sample = new THREE.Vector3();
  for (const cl of clusters) {
    // branch from the nearest limb to the cluster (near LOD)
    if (!lod) {
      let best: V | null = null, bd = Infinity;
      for (const L of limbs) for (const t of [0.35, 0.5, 0.65, 0.8, 0.95]) { L.getPointAt(t, sample); const dd = sample.distanceToSquared(cl.p); if (dd < bd) { bd = dd; best = sample.clone(); } }
      if (best && bd > 0.25) {
        const end = cl.p.clone().lerp(C, 0.08).add(V3(0, -0.15, 0));
        const mid = best.clone().lerp(end, 0.5).add(V3(0, 0.25, 0));
        tube(gb.bark, [best, mid, end], S.trunkR * 0.14, 0.01, 3, 1.3, barkC);
      }
    }
    const top = (cl.p.y - yLo) / (yHi - yLo);
    const flowering = S.flower && top > 0.45 && r() < S.flower.p;
    const n = Math.round(S.cardsPer * (lod ? 0.34 : 1) * (0.75 + r() * 0.5));
    const sz = S.card * (lod ? 1.55 : 1);
    for (let i = 0; i < n; i++) {
      rdir(r, d);
      const q = cl.p.clone().add(V3(d.x * S.clusterR, d.y * S.clusterR * 0.65, d.z * S.clusterR).multiplyScalar(Math.cbrt(r())));
      const out = q.clone().sub(C).divide(scale).normalize();
      const up = out.clone().multiplyScalar(0.7).add(V3((r() - 0.5) * 0.7, 0.45 - S.droop + (r() - 0.5) * 0.5, (r() - 0.5) * 0.7)).normalize();
      const h = sz * (0.8 + r() * 0.4), w = h * (0.9 + r() * 0.2);
      // fake occlusion: darker inside and under the crown, lighter on top
      const inner = 0.5 + 0.5 * Math.min(1, cl.f * 0.9 + 0.12);
      const ao = inner * (0.82 + 0.26 * THREE.MathUtils.clamp((q.y - yLo) / (yHi - yLo), 0, 1));
      const col = jitter(r, 0.86, 1.1).multiply(leafC).multiplyScalar(ao);
      const s = flowering && r() < 0.6 ? S.flower!.s : pick(r, S.sprites);
      card(gb.leaf, s, q.clone().addScaledVector(up, -h * 0.45), up, rdir(r), w, h, col, cOpts);
    }
  }
}

/* ------------------------------------------------------------------ coconut palm */
function coconut(lod: 0 | 1, variant: number, gb: { bark: GB; leaf: GB }) {
  const r = rng(seedOf("palm", variant));
  const la = r() * Math.PI * 2, bend = 0.5 + r() * 0.6;
  const dir = V3(Math.cos(la), 0, Math.sin(la));
  const H = 7.6 + r() * 0.8;
  const T = V3(dir.x * bend, H, dir.z * bend);
  const pts = [V3(0, -0.08, 0), V3(dir.x * bend * 0.04, H * 0.2, dir.z * bend * 0.04), V3(dir.x * bend * 0.25, H * 0.5, dir.z * bend * 0.25), V3(dir.x * bend * 0.62, H * 0.78, dir.z * bend * 0.62), T];
  const trunkC = barkTint("#A69A8A");
  tube(gb.bark, pts, 0.19, 0.13, lod ? 7 : 10, lod ? 2 : 6, trunkC, lod ? { flare: 0.6 } : { rings: { every: 0.12, amp: 0.06 }, flare: 0.6 });
  // crown shaft, nut cluster
  const shaftC = barkTint("#6A5A40");
  tube(gb.bark, [T.clone().add(V3(0, -0.35, 0)), T.clone().add(V3(0, 0.1, 0)), T.clone().add(V3(0, 0.3, 0))], 0.2, 0.12, lod ? 6 : 9, 6, shaftC);
  if (!lod) {
    const nutG = new THREE.IcosahedronGeometry(1, 1);
    const np = nutG.getAttribute("position");
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + r() * 0.4, dd = 0.2 + r() * 0.05;
      const c = T.clone().add(V3(Math.cos(a) * dd, -0.25 - r() * 0.15, Math.sin(a) * dd));
      const col = i % 4 === 0 ? barkTint("#8E7434") : barkTint("#6E7A30");
      const base = gb.bark.n;
      for (let k = 0; k < np.count; k++) {
        const v = V3(np.getX(k), np.getY(k), np.getZ(k));
        gb.bark.vert(v.clone().multiply(V3(0.12, 0.14, 0.12)).add(c), v.clone().normalize(), v.x * 0.3, v.y * 0.3, col);
      }
      for (let k = 0; k < np.count; k++) gb.bark.idx.push(base + k);
    }
    nutG.dispose();
  }
  // fronds: arched ribbons with a V-fold; older (lower) fronds droop more and yellow; two dead fronds hang
  const fronds = lod ? 12 : 17;
  const [u0, v0, u1, v1] = uvRect("palm");
  for (let i = 0; i < fronds + (lod ? 0 : 2); i++) {
    const dead = i >= fronds;
    const a = i * 2.39996 + r() * 0.25;
    const age = dead ? 1.6 : (i % 3) / 2;
    const L = (3.4 + r() * 0.7) * (dead ? 0.8 : 1);
    const elev = dead ? -1.2 : 0.95 - age * 0.8 + (r() - 0.5) * 0.25;
    const fd = V3(Math.cos(a), 0, Math.sin(a));
    const segs = lod ? 6 : 12;
    const path: V[] = [T.clone().add(V3(0, 0.25, 0))];
    let p = path[0].clone(), ang = elev;
    for (let k = 0; k < segs; k++) {
      ang -= (0.3 + age * 0.14) * (6 / segs) * (dead ? 0.3 : 1);
      p = p.clone().addScaledVector(fd, Math.cos(ang) * L / segs).add(V3(0, Math.sin(ang) * L / segs, 0));
      path.push(p);
    }
    const curve = new THREE.CatmullRomCurve3(path);
    const side = V3(-fd.z, 0, fd.x).applyAxisAngle(fd, (r() - 0.5) * 0.6);
    const col = dead ? rgb("#B39A66").multiplyScalar(1.25) : jitter(r, 0.9, 1.08).lerp(new THREE.Color(1.15, 1.08, 0.7), age * 0.22);
    const base = gb.leaf.n;
    const P = new THREE.Vector3(), Tg = new THREE.Vector3(), S = new THREE.Vector3(), N = new THREE.Vector3();
    const width = (t: number) => (dead ? 0.6 : 1.5) * Math.min(1, t * 5) * (1 - Math.pow(t, 3) * 0.75);
    for (let k = 0; k <= segs; k++) {
      const t = k / segs;
      curve.getPointAt(t, P); curve.getTangentAt(t, Tg);
      S.copy(side).addScaledVector(Tg, -side.dot(Tg)).normalize();
      N.crossVectors(Tg, S).normalize();
      if (N.y < 0) N.negate();
      const w = width(t);
      for (const cx of [-1, 0, 1]) {
        const v = P.clone().addScaledVector(S, cx * w * 0.5).addScaledVector(N, (1 - Math.abs(cx)) * w * (dead ? 0.05 : 0.2));
        // bent normals: up and out of the crown, so the crown lights as a volume
        const n = N.clone().lerp(v.clone().sub(T).normalize(), 0.45).normalize();
        gb.leaf.vert(v, n, u0 + t * (u1 - u0), v0 + ((cx + 1) / 2) * (v1 - v0), col);
      }
      if (gb.leaf.quads && k > 0) {
        // impostor: each segment as a parallelogram of the frond sprite
        const a0 = gb.leaf.pos.length / 3 - 6;
        const at = (j: number) => V3(gb.leaf.pos[(a0 + j) * 3], gb.leaf.pos[(a0 + j) * 3 + 1], gb.leaf.pos[(a0 + j) * 3 + 2]);
        gb.leaf.quads.push({ s: "palm", sub: [(k - 1) / segs, 0, k / segs, 1], p00: at(2), p10: at(5), p01: at(0), col: col.clone() });
      }
    }
    for (let k = 0; k < segs; k++) for (let j = 0; j < 2; j++) {
      const a2 = base + k * 3 + j, b2 = a2 + 3;
      gb.leaf.idx.push(a2, a2 + 1, b2 + 1, a2, b2 + 1, b2);
    }
  }
}

/* ------------------------------------------------------------------ Polyalthia pendula (mast ashoka) */
function ashoka(lod: 0 | 1, variant: number, gb: { bark: GB; leaf: GB }) {
  const r = rng(seedOf("ashoka", variant));
  const H = 6.2 + r() * 0.5;
  tube(gb.bark, [V3(0, -0.06, 0), V3(0.02, H * 0.35, 0), V3(-0.02, H * 0.7, 0.02), V3(0.01, H - 0.15, 0)], 0.13, 0.025, lod ? 6 : 8, 2, barkTint("#5E544A"), { flare: 0.4 });
  const R = (y: number) => {
    const t = THREE.MathUtils.clamp((y - 0.4) / (H - 0.4), 0, 1);
    return 0.82 * Math.pow(Math.max(0, 1 - Math.pow(t, 1.8)), 0.55) * (t < 0.08 ? 0.75 + t * 3 : 1) + 0.05;
  };
  const centre = V3(0, H / 2, 0), scale = V3(0.8, H / 2, 0.8);
  // a dense weeping curtain: leaf sprays hang almost vertically from the column's surface, tier over tier
  const step = lod ? 0.36 : 0.2;
  for (let y = 0.45; y < H + 0.15; y += step) {
    const Ry = R(y);
    const n = Math.max(3, Math.round((lod ? 6 : 10) * (Ry / 0.8 + 0.25)));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + y * 2.3 + r() * 0.5;
      const out = V3(Math.cos(a), 0, Math.sin(a));
      const rr = Ry * (0.72 + r() * 0.34);
      const h = (lod ? 1.0 : 0.78) * (0.85 + r() * 0.3), w = h * 0.6;
      const p = V3(out.x * rr, y + h * 0.75 + r() * 0.1, out.z * rr);
      const up = out.clone().multiplyScalar(0.12 + r() * 0.12).add(V3((r() - 0.5) * 0.15, -1, (r() - 0.5) * 0.15)).normalize();
      const col = jitter(r, 0.86, 1.06).multiplyScalar(0.7 + 0.3 * Math.min(1, (y + 0.5) / H));
      card(gb.leaf, "ashoka", p, up, V3(-out.z, (r() - 0.5) * 0.3, out.x), w, h, col, { centre, scale, bend: 0.72 });
    }
    // inner fill so the column never reads see-through
    if (!lod && Ry > 0.2) for (let k = 0; k < 3; k++) {
      const a = r() * Math.PI * 2, out = V3(Math.cos(a), 0, Math.sin(a));
      card(gb.leaf, "ashoka", V3(out.x * Ry * 0.35, y + 0.6, out.z * Ry * 0.35), V3(0, -1, 0), V3(-out.z, 0, out.x), 0.5, 0.8, new THREE.Color(0.55, 0.55, 0.55), { centre, scale, bend: 0.5 });
    }
  }
}

/* ------------------------------------------------------------------ tree geometry cache */
export interface TreeGeo { bark: THREE.BufferGeometry; leaf: THREE.BufferGeometry; tris: number }
const treeCache = new Map<string, TreeGeo>();
const quadCache = new Map<string, { quads: PQuad[]; sticks: Stick[]; bark: THREE.Color }>();

function grow(sp: TreeSpecies, lod: 0 | 1, variant: number, gb: { bark: GB; leaf: GB }) {
  if (sp === "palm") coconut(lod, variant, gb);
  else if (sp === "ashoka") ashoka(lod, variant, gb);
  else broadleaf(sp, lod, variant, gb);
}

/** a tree's geometry at a LOD (0 near, 1 mid), 3 variants per species; origin at the trunk base */
export function treeGeo(sp: TreeSpecies, lod: 0 | 1, variant: number): TreeGeo {
  const key = `${sp}|${lod}|${variant % 3}`;
  let t = treeCache.get(key);
  if (t) return t;
  const gb = { bark: new GB(), leaf: new GB() };
  grow(sp, lod, variant % 3, gb);
  const bark = gb.bark.geometry(), leaf = gb.leaf.geometry();
  t = { bark, leaf, tris: (gb.bark.idx.length + gb.leaf.idx.length) / 3 };
  treeCache.set(key, t);
  return t;
}

/** the near tree's quads and bark sticks (variant 0), for painting its impostor */
function treeQuads(sp: TreeSpecies) {
  let q = quadCache.get(sp);
  if (q) return q;
  const gb = { bark: new GB(), leaf: new GB() };
  gb.leaf.quads = []; gb.bark.sticks = [];
  grow(sp, 0, 0, gb);
  q = { quads: gb.leaf.quads, sticks: gb.bark.sticks, bark: rgb(sp === "palm" ? "#A69A8A" : sp === "ashoka" ? "#5E544A" : BROAD[sp].bark) };
  quadCache.set(sp, q);
  return q;
}

/* ------------------------------------------------------------------ impostors */
/** world frame of a species' impostor sprites: half width / height of the side view, radius of the top view */
interface ImpFrame { hw: number; h: number; y0: number; R: number; cy: number }
const frameCache = new Map<TreeSpecies, ImpFrame>();
export function impostorFrame(sp: TreeSpecies): ImpFrame {
  let f = frameCache.get(sp);
  if (f) return f;
  const { quads } = treeQuads(sp);
  let hw = 0.5, h = 1, R = 0.5, sy = 0, n = 0;
  for (const q of quads) for (const p of [q.p00, q.p10, q.p01, q.p10.clone().add(q.p01).sub(q.p00)]) {
    hw = Math.max(hw, Math.abs(p.x), Math.abs(p.z)); h = Math.max(h, p.y); R = Math.max(R, Math.hypot(p.x, p.z)); sy += p.y; n++;
  }
  f = { hw: hw * 1.04, h: h * 1.03 + 0.1, y0: -0.1, R: R * 1.04, cy: sy / Math.max(1, n) };
  frameCache.set(sp, f);
  return f;
}

/** canvas px per metre of a species' side / top impostor (shared by the painter and the quads) */
function impScale(sp: TreeSpecies, view: "side" | "top") {
  const F = impostorFrame(sp);
  const [, , w, h] = RECTS[impostorSprite(sp, view)];
  return view === "side" ? Math.min(w / (2 * F.hw), h / (F.h - F.y0)) : Math.min(w, h) / (2 * F.R);
}

const IMP: Partial<Record<SpriteId, [TreeSpecies, "side" | "top"]>> = {
  "imp.neem": ["neem", "side"], "imp.pongamia": ["pongamia", "side"], "imp.mango": ["mango", "side"], "imp.raintree": ["raintree", "side"],
  "imp.gulmohar": ["gulmohar", "side"], "imp.palm": ["palm", "side"], "imp.ashoka": ["ashoka", "side"],
  "top.neem": ["neem", "top"], "top.pongamia": ["pongamia", "top"], "top.mango": ["mango", "top"], "top.raintree": ["raintree", "top"],
  "top.gulmohar": ["gulmohar", "top"], "top.palm": ["palm", "top"], "top.ashoka": ["ashoka", "top"],
};
export const impostorSprite = (sp: TreeSpecies, view: "side" | "top") => `${view === "side" ? "imp" : "top"}.${sp}` as SpriteId;

/**
 * Paint a species' impostor by projecting its near tree (orthographic): bark sticks first, then every card /
 * frond segment back to front with its own vertex colour (pre-tinted sprite copies at a few brightness steps).
 */
export function paintImpostor(c: CanvasRenderingContext2D, id: SpriteId, x: number, y: number, w: number, h: number) {
  const job = IMP[id];
  if (!job) return;
  const [sp, view] = job;
  const { quads, sticks, bark } = treeQuads(sp);
  const F = impostorFrame(sp);
  const src = c.canvas;
  // world -> canvas px
  const sc = impScale(sp, view);
  const proj = (p: V): [number, number] => view === "side" ? [x + w / 2 + p.x * sc, y + h - (p.y - F.y0) * sc] : [x + w / 2 + p.x * sc, y + h / 2 + p.z * sc];
  const depth = (p: V) => (view === "side" ? p.z : p.y);
  c.save();
  c.beginPath(); c.rect(x, y, w, h); c.clip();
  if (view === "side") {
    const bc = `#${bark.getHexString()}`;
    c.lineCap = "round"; c.strokeStyle = bc;
    for (const s of sticks) {
      const [ax, ay] = proj(s.a), [bx, by] = proj(s.b);
      c.lineWidth = Math.max(0.6, s.r * 2 * sc); c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
    }
  }
  const tinted = new Map<string, HTMLCanvasElement>();
  const tintOf = (s: SpriteId, level: number) => {
    const key = `${s}|${level}`;
    let t = tinted.get(key);
    if (t) return t;
    const [sx, sy, sw, sh] = RECTS[s];
    t = document.createElement("canvas"); t.width = sw; t.height = sh;
    const tc = t.getContext("2d")!;
    tc.drawImage(src, sx, sy, sw, sh, 0, 0, sw, sh);
    tc.globalCompositeOperation = "multiply";
    const v = Math.round(Math.min(1, level / 8) * 255);
    tc.fillStyle = `rgb(${v},${v},${v})`; tc.fillRect(0, 0, sw, sh);
    tc.globalCompositeOperation = "destination-in";
    tc.drawImage(src, sx, sy, sw, sh, 0, 0, sw, sh);
    tinted.set(key, t);
    return t;
  };
  const order = quads.map((q) => ({ q, d: depth(q.p00.clone().add(q.p10).add(q.p01).multiplyScalar(1 / 3)) })).sort((a, b) => a.d - b.d);
  for (const { q } of order) {
    const [sx, sy, sw, sh] = RECTS[q.s];
    const sub = q.sub ?? [0, 0, 1, 1];
    const pw = sw * (sub[2] - sub[0]), ph = sh * (sub[3] - sub[1]);
    if (pw < 1 || ph < 1) continue;
    const [X0, Y0] = proj(q.p00), [X1, Y1] = proj(q.p10), [X2, Y2] = proj(q.p01);
    // vertex colour is linear: brightness in display space, 9 steps (0..8 -> 0..1)
    const lum = Math.pow(Math.min(1.2, (q.col.r + q.col.g + q.col.b) / 3), 1 / 2.2);
    const level = Math.max(1, Math.min(8, Math.round(lum * 8)));
    const img = tintOf(q.s, level);
    c.setTransform((X1 - X0) / pw, (Y1 - Y0) / pw, (X2 - X0) / ph, (Y2 - Y0) / ph, X0, Y0);
    c.drawImage(img, sw * sub[0], sh * sub[1], pw, ph, 0, 0, pw, ph);
    c.setTransform(1, 0, 0, 1, 0, 0);
  }
  c.restore();
}

/** far-tree impostor: 3 vertical quads at 60 degrees + a horizontal top quad, normals bent out of the crown */
export function impostorGeo(sp: TreeSpecies): THREE.BufferGeometry {
  const key = `imp|${sp}`;
  const hit = treeCache.get(key);
  if (hit) return hit.leaf;
  const F = impostorFrame(sp);
  const gb = new GB();
  const centre = V3(0, F.cy, 0), scale = V3(F.hw, (F.h - F.y0) / 2, F.hw);
  const white = new THREE.Color(1, 1, 1);
  const ss = impScale(sp, "side"), [, , sw, sh] = RECTS[impostorSprite(sp, "side")];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI;
    card(gb, impostorSprite(sp, "side"), V3(0, F.y0, 0), UP, V3(Math.cos(a), 0, Math.sin(a)), sw / ss, sh / ss, white, { centre, scale, bend: 0.75 });
  }
  const ts = impScale(sp, "top"), [, , tw] = RECTS[impostorSprite(sp, "top")];
  card(gb, impostorSprite(sp, "top"), V3(0, F.cy + (F.h - F.cy) * 0.25, -tw / ts / 2), V3(0, 0, 1), V3(1, 0, 0), tw / ts, tw / ts, white, { normal: UP });
  const g = gb.geometry();
  treeCache.set(key, { bark: g, leaf: g, tris: 8 });
  return g;
}

/* ------------------------------------------------------------------ shrubs */
export type ShrubKind = "shrub" | "croton" | "hibiscus" | "ixora" | "duranta" | "bougainvillea" | "areca" | "topiary";
interface ShrubSpec { H: number; R: number; cards: number; card: number; sprites: [SpriteId, number][]; stems: number; up: number; core?: string; tint?: string }
const SHRUB: Record<ShrubKind, ShrubSpec> = {
  shrub: { H: 0.95, R: 0.5, cards: 210, card: 0.3, sprites: [["ficus", 2], ["pongamia", 1]], stems: 5, up: 0.25, core: "#3A5A2C" },
  croton: { H: 1.05, R: 0.42, cards: 120, card: 0.42, sprites: [["croton", 1]], stems: 4, up: 0.6 },
  hibiscus: { H: 1.6, R: 0.72, cards: 170, card: 0.42, sprites: [["hibiscus", 1], ["pongamia", 1.4]], stems: 6, up: 0.4 },
  ixora: { H: 0.85, R: 0.5, cards: 190, card: 0.3, sprites: [["ixora", 1.3], ["ficus", 1]], stems: 5, up: 0.45, core: "#2F4A24" },
  duranta: { H: 0.9, R: 0.5, cards: 220, card: 0.28, sprites: [["duranta", 1]], stems: 4, up: 0.35, core: "#6E7E32" },
  bougainvillea: { H: 1.7, R: 0.85, cards: 190, card: 0.38, sprites: [["bougain", 1]], stems: 7, up: 0.2 },
  areca: { H: 1.9, R: 0.7, cards: 0, card: 0, sprites: [["areca", 1]], stems: 9, up: 1 },
  topiary: { H: 0.95, R: 0.42, cards: 230, card: 0.24, sprites: [["ficus", 1]], stems: 0, up: 0.2, core: "#2E4A24" },
};
export const SHRUB_H: Record<ShrubKind, number> = Object.fromEntries(Object.entries(SHRUB).map(([k, v]) => [k, v.H])) as Record<ShrubKind, number>;

/** a shrub at LOD 0 / 1 (0 = full), 2 variants; origin at the base */
export function shrubGeo(kind: ShrubKind, lod: 0 | 1, variant: number): TreeGeo {
  const key = `sh|${kind}|${lod}|${variant % 2}`;
  let t = treeCache.get(key);
  if (t) return t;
  const S = SHRUB[kind];
  const r = rng(seedOf(kind, variant % 2));
  const gb = { bark: new GB(), leaf: new GB() };
  const stemC = barkTint(kind === "bougainvillea" ? "#6B5A3E" : "#5E5440");
  const centre = V3(0, S.H * 0.55, 0), scale = V3(S.R, S.H * 0.5, S.R);
  const cOpts: CardOpts = { centre, scale, bend: 0.65 };
  const d = new THREE.Vector3();
  if (kind === "areca") {
    // clump of slender ringed canes with arching frond sprays
    for (let i = 0; i < (lod ? 5 : S.stems); i++) {
      const a = i * 2.39996 + r() * 0.4, o = V3(Math.cos(a), 0, Math.sin(a));
      const h = 1.0 + r() * 0.9, lean = 0.1 + r() * 0.18;
      const b = o.clone().multiplyScalar(0.08), tp = V3(o.x * (0.08 + lean), h, o.z * (0.08 + lean));
      if (!lod) tube(gb.bark, [b, b.clone().lerp(tp, 0.5), tp], 0.016, 0.011, 4, 3, barkTint("#8C9648"));
      for (let f = 0; f < 6; f++) {
        // fronds sheathe the cane from mid-height up, arching out
        const fa = a + (f - 2.5) * 0.7 + r() * 0.3, fo = V3(Math.cos(fa), 0, Math.sin(fa));
        const at = b.clone().lerp(tp, 0.45 + (f / 5) * 0.55);
        const up = fo.clone().multiplyScalar(0.85).add(V3(0, 0.35 + (f / 5) * 0.4 + r() * 0.2, 0)).normalize();
        card(gb.leaf, "areca", at.add(V3(0, -0.1, 0)), up, V3(-fo.z, 0, fo.x), 0.7, 1.0, jitter(r, 0.85, 1.05), cOpts);
      }
    }
  } else {
    if (!lod) for (let i = 0; i < S.stems; i++) {
      const a = (i / S.stems) * Math.PI * 2 + r() * 0.5, o = V3(Math.cos(a), 0, Math.sin(a));
      const tip = V3(o.x * S.R * 0.6, S.H * (0.55 + r() * 0.3), o.z * S.R * 0.6);
      tube(gb.bark, [V3(0, 0, 0), V3(o.x * S.R * 0.2, S.H * 0.3, o.z * S.R * 0.2), tip], 0.022, 0.008, 4, 4, stemC);
    }
    if (S.core) {
      // a dark leafy core so dense shrubs never look hollow (low-poly, hedge texture)
      const ico = new THREE.IcosahedronGeometry(1, lod ? 1 : 2);
      const ip = ico.getAttribute("position");
      const [u0, v0, u1, v1] = uvRect("hedgeSolid");
      const cc = solidTint(S.core);
      // triplanar per triangle: each facet shows a ~0.45 m window of the leaf tile around its own centre
      const tri = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], fnrm = new THREE.Vector3(), cen = new THREE.Vector3();
      const scl = V3(S.R * 0.78, S.H * 0.4, S.R * 0.78), off = V3(0, S.H * 0.48, 0);
      for (let k = 0; k < ip.count; k += 3) {
        for (let j = 0; j < 3; j++) tri[j].set(ip.getX(k + j), ip.getY(k + j), ip.getZ(k + j));
        const wp = tri.map((v) => v.clone().multiply(scl).add(off));
        fnrm.subVectors(wp[1], wp[0]).cross(wp[2].clone().sub(wp[0])).normalize();
        cen.copy(wp[0]).add(wp[1]).add(wp[2]).multiplyScalar(1 / 3);
        const ax = Math.abs(fnrm.x), ay = Math.abs(fnrm.y), az = Math.abs(fnrm.z);
        const base = gb.leaf.n;
        for (let j = 0; j < 3; j++) {
          const d2 = wp[j].clone().sub(cen);
          const [pu, pv] = ay >= ax && ay >= az ? [d2.x, d2.z] : ax >= az ? [d2.z, d2.y] : [d2.x, d2.y];
          const fu = THREE.MathUtils.clamp(0.5 + pu / 0.45, 0.02, 0.98), fv = THREE.MathUtils.clamp(0.5 + pv / 0.45, 0.02, 0.98);
          gb.leaf.vert(wp[j], tri[j].clone().normalize(), u0 + fu * (u1 - u0), v0 + fv * (v1 - v0), cc.clone().multiplyScalar(0.7 + 0.3 * (tri[j].y * 0.5 + 0.5)));
        }
        gb.leaf.idx.push(base, base + 1, base + 2);
      }
      ico.dispose();
    }
    const n = Math.round(S.cards * (lod ? 0.3 : 1));
    for (let i = 0; i < n; i++) {
      rdir(r, d);
      d.y = Math.abs(d.y) * (0.6 + S.up * 0.4) + d.y * 0.2;
      d.normalize();
      const shell = kind === "topiary" || kind === "duranta" ? 0.92 + r() * 0.08 : 0.55 + 0.45 * Math.cbrt(r());
      const q = V3(d.x * S.R * shell, S.H * 0.5 + d.y * S.H * 0.5 * shell, d.z * S.R * shell);
      if (kind === "bougainvillea") q.add(V3(d.x * 0.15, Math.sin(Math.atan2(d.z, d.x) * 3) * 0.12, d.z * 0.15));
      const up = d.clone().multiplyScalar(0.6).add(V3((r() - 0.5) * 0.6, S.up + (r() - 0.5) * 0.4, (r() - 0.5) * 0.6)).normalize();
      const h = S.card * (lod ? 1.6 : 1) * (0.8 + r() * 0.4);
      const ao = 0.62 + 0.38 * shell * (0.85 + 0.15 * (q.y / S.H));
      const col = jitter(r, 0.86, 1.1).multiplyScalar(ao);
      card(gb.leaf, pick(r, S.sprites), q.clone().addScaledVector(up, -h * 0.4), up, rdir(r), h * 0.95, h, col, cOpts);
    }
  }
  t = { bark: gb.bark.geometry(), leaf: gb.leaf.geometry(), tris: (gb.bark.idx.length + gb.leaf.idx.length) / 3 };
  treeCache.set(key, t);
  return t;
}

/* ------------------------------------------------------------------ clipped hedges */
export type HedgeKind = "ficus" | "duranta" | "croton";
/** hedge core colour (the leaf tile is neutral: solidTint turns it into the hedge's own green) */
const HEDGE_CORE: Record<HedgeKind, string> = { ficus: "#4A6436", duranta: "#8E9C40", croton: "#5E6A34" };
const HEDGE_CARDS: Record<HedgeKind, [SpriteId, number][]> = { ficus: [["ficus", 1]], duranta: [["duranta", 1]], croton: [["croton", 1], ["ficus", 1]] };

/**
 * A clipped hedge along x: length L, height H, depth D (base centre at the origin). A rounded, softly lumpy core
 * tiled with the dense leaf texture (one tile per ~0.4 m cell), plus leaf cards breaking the outline
 * (near: 30 / m2, mid: 6 / m2, far: core only).
 */
export function hedgeGeo(L: number, H: number, D: number, kind: HedgeKind, lod: 0 | 1 | 2, seed: number): GB {
  const gb = new GB();
  const r = rng(seed);
  const rad = Math.min(0.14, H * 0.22, D * 0.3);
  const half = V3(L / 2, H / 2, D / 2);
  const inner = half.clone().subScalar(rad);
  const core = solidTint(HEDGE_CORE[kind]);
  const [u0, v0, u1, v1] = uvRect("hedgeSolid");
  const cell = lod === 2 ? 0.8 : 0.42;
  const noise = (p: V) => Math.sin(p.x * 3.1 + seed) * Math.sin(p.y * 4.3 + p.z * 2.7) * 0.5 + Math.sin(p.x * 7.7 + p.z * 5.1 + seed * 0.3) * 0.25;
  const faces: [V, V, V, number, number][] = [
    [V3(1, 0, 0), V3(0, 0, -1), V3(0, 1, 0), D, H], [V3(-1, 0, 0), V3(0, 0, 1), V3(0, 1, 0), D, H],
    [V3(0, 0, 1), V3(1, 0, 0), V3(0, 1, 0), L, H], [V3(0, 0, -1), V3(-1, 0, 0), V3(0, 1, 0), L, H],
    [V3(0, 1, 0), V3(1, 0, 0), V3(0, 0, -1), L, D],
  ];
  for (const [n, du, dv, su, sv] of faces) {
    const nu = Math.max(1, Math.round(su / cell)), nv = Math.max(1, Math.round(sv / cell));
    // grid on the box face, projected onto the rounded box (bottom edge stays square on the ground), lumpy
    const P: V[] = [], N: V[] = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const c = n.clone().multiply(half).addScaledVector(du, (i / nu - 0.5) * su).addScaledVector(dv, (j / nv - 0.5) * sv);
      const cl = V3(THREE.MathUtils.clamp(c.x, -inner.x, inner.x), THREE.MathUtils.clamp(c.y, -half.y, inner.y), THREE.MathUtils.clamp(c.z, -inner.z, inner.z));
      const dir = c.clone().sub(cl);
      const nn = dir.lengthSq() > 1e-8 ? dir.normalize() : n.clone();
      const q = cl.add(nn.clone().multiplyScalar(rad)).add(V3(0, H / 2, 0));
      if (q.y > 0.06) q.addScaledVector(nn, noise(q) * 0.035);
      q.y = Math.max(-0.02, q.y);
      P.push(q); N.push(nn);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const base = gb.n;
      const ids = [j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i, (j + 1) * (nu + 1) + i + 1];
      const flip = r() < 0.5;
      ids.forEach((id, k) => {
        const fu = k % 2 ? 0.995 : 0.005, fv = k >= 2 ? 0.995 : 0.005;
        const ao = 0.5 + 0.5 * THREE.MathUtils.clamp(P[id].y / H, 0, 1);
        gb.vert(P[id], N[id], u0 + (flip ? 1 - fu : fu) * (u1 - u0), v0 + fv * (v1 - v0), core.clone().multiplyScalar(ao));
      });
      gb.idx.push(base, base + 1, base + 3, base, base + 3, base + 2);
    }
  }
  if (lod < 2) {
    const area = 2 * L * H + L * D + 2 * D * H;
    const n = Math.round(area * (lod === 0 ? 30 : 6));
    const ctr = V3(0, H / 2, 0);
    for (let i = 0; i < n; i++) {
      const pickF = r() * area;
      let p: V, nrm: V;
      if (pickF < L * D) { p = V3((r() - 0.5) * L, H, (r() - 0.5) * D); nrm = V3(0, 1, 0); }
      else if (pickF < L * D + 2 * L * H) { const s = r() < 0.5 ? -1 : 1; p = V3((r() - 0.5) * L, r() * H, s * D / 2); nrm = V3(0, 0, s); }
      else { const s = r() < 0.5 ? -1 : 1; p = V3(s * L / 2, r() * H, (r() - 0.5) * D); nrm = V3(s, 0, 0); }
      p.y = Math.max(0.06, p.y);
      const up = nrm.clone().multiplyScalar(0.8).add(rdir(r).multiplyScalar(0.7)).add(V3(0, 0.3, 0)).normalize();
      const h = (lod === 0 ? 0.24 : 0.4) * (0.8 + r() * 0.4);
      const col = jitter(r, 0.8, 1.05).multiplyScalar(0.75 + 0.25 * p.y / H);
      card(gb, pick(r, HEDGE_CARDS[kind]), p.clone().addScaledVector(up, -h * 0.35), up, rdir(r), h, h, col, { centre: ctr, scale: half, bend: 0.6 });
    }
  }
  return gb;
}

/* ------------------------------------------------------------------ beds, ground cover, tufts, mulch */
export type BedKind = "marigold" | "periwinkle" | "wedelia" | "ixora" | "mixed";
/** a planted bed over w x d (centred at the origin, base at y = 0): low leafy cards with flowers, facing up */
export function bedGeo(w: number, d: number, kind: BedKind, lod: 0 | 1, seed: number, density = 1): GB {
  const gb = new GB();
  const r = rng(seed);
  const n = Math.max(4, Math.round(w * d * (lod ? 9 : 34) * density + (w + d) * (lod ? 2 : 6)));
  const sprites: [SpriteId, number][] = kind === "mixed" ? [["marigold", 1], ["periwinkle", 1], ["wedelia", 0.6]] : kind === "ixora" ? [["ixora", 1], ["ficus", 0.4]] : [[kind, 1], ["wedelia", kind === "wedelia" ? 0 : 0.25]];
  for (let i = 0; i < n; i++) {
    const p = V3((r() - 0.5) * w * 0.94, 0, (r() - 0.5) * d * 0.94);
    const a = r() * Math.PI * 2;
    const up = V3(Math.cos(a) * 0.55, 1, Math.sin(a) * 0.55).normalize();
    const h = (lod ? 0.42 : 0.3) * (0.8 + r() * 0.45);
    card(gb, pick(r, sprites), p.addScaledVector(up, -0.04), up, V3(-Math.sin(a), 0, Math.cos(a)), h * 1.1, h, jitter(r, 0.85, 1.1), { normal: V3(0, 1, 0).lerp(up, 0.35).normalize() });
  }
  return gb;
}

/** grass tufts over w x d: crossed cards, normals up so they light like the lawn they sit on */
export function tuftsGeo(w: number, d: number, wild: boolean, seed: number, density = 1, tint?: THREE.Color): GB {
  const gb = new GB();
  const r = rng(seed);
  const n = Math.max(1, Math.round(w * d * (wild ? 7 : 4) * density));
  const N = V3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const p = V3((r() - 0.5) * w, -0.02, (r() - 0.5) * d);
    const h = (wild ? 0.34 : 0.2) * (0.7 + r() * 0.7), a = r() * Math.PI;
    const col = jitter(r, 0.85, 1.1);
    if (tint) col.multiply(tint);
    const s: SpriteId = wild && r() < 0.6 ? "grassDry" : "grass";
    for (const k of [0, 1]) {
      const ang = a + k * Math.PI / 2;
      card(gb, s, p, V3((r() - 0.5) * 0.2, 1, (r() - 0.5) * 0.2), V3(Math.cos(ang), 0, Math.sin(ang)), h * 0.55, h, col, { normal: N });
    }
  }
  return gb;
}

/** a soft mulch / soil circle (radius R) at a tree base */
export function mulchGeo(R: number): GB {
  const gb = new GB();
  card(gb, "mulch", V3(0, 0, -R), V3(0, 0, 1), V3(1, 0, 0), 2 * R, 2 * R, new THREE.Color(1, 1, 1), { normal: V3(0, 1, 0) });
  return gb;
}
