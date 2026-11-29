/**
 * The street around the plot: open ground outside the rights of way, the hero plot's base lawn, and inside every
 * right of way (plot boundary -> carriageway): covered RCC storm drain with cast-iron grates | interlocking
 * zigzag footpath with terracotta border courses | grass verge with tree pits and guards | precast bevelled kerb
 * | cambered worn asphalt (patch repairs, sealed cracks, wheel-track polish, oil band, edge dust, faded centre
 * dashes, manholes, a painted speed breaker). Corner plots get a proper junction: kerb radii, painted kerbs,
 * curved verges and footpaths, a zebra crossing and stop line. Street lights (one side, ~27 m, feeding
 * k.lamps), PSC electricity poles with sagging conductors and a fenced transformer on the far side, parked cars
 * and two-wheelers. Plus the hard-landscape surfaces the house templates reuse (lawn, paving, stepping stones).
 * OWNER: the street builder (this file + lib/scene/materials/ground.ts, groundFx.ts).
 *
 * Stable entry points:
 *   buildStreet(k, L, rand)     called once by context() in ./site.ts with the shared layout
 *   streetSection(roadM)        the cross-section; ./site.ts derives the layout (ma, mb, sa, sb) from it
 *   buildLawn(k, rect, edge)    a lawn with an edging strip (house templates, the garden layout)
 *   buildVerge(k, x0, x1, z0, z1)  a grass verge strip between footpath and kerb
 *   crossover(k, L, x, w)       a driveway crossover for another lot's gate on the main road's plot side
 *                               (apron over the verge + a ramp against the kerb); for the neighbourhood builder
 *   paving(k, rect, m, y), steppers(k, a, b, m, w)
 *   STREET_PROPS                prototypes for the street's prop kinds (build-plot instantiates them)
 * Street trees go through plantTree() (lib/scene/vegetation): this file decides where, vegetation decides
 * what they look like. Street lights push their lamp points to k.lamps for night lighting.
 * Surfaces inside the right of way are swept along the street axis with their own metre UVs (u along the street,
 * v across), so pavers, kerb joints and decals follow the road on both the main and the side road.
 * World frame: plot centred at the origin, +Z = main road, ground at y = 0. Own random stream: rng(seed + 101).
 */
import * as THREE from "three";
import { rng, type Kit, type Mref } from "@/lib/scene/arch/kit";
import { ring, type Rect } from "@/lib/scene/arch/elements";
import type { MaterialId } from "@/lib/scene/materials";
import { DECAL, type DecalKind } from "@/lib/scene/materials/ground";
import { motorbike, scooter, sedan, suv } from "@/lib/scene/models/vehicles";
import { plantTree, treeTone } from "@/lib/scene/vegetation/props";
import { grassTufts } from "@/lib/scene/vegetation/garden";
import { renderState } from "@/lib/scene/materials";
import { plotSetbacks } from "@/lib/scene/templates";
import type { ContextLayout } from "@/lib/scene/arch/site";

/* ---------------- cross-section ---------------- */
export const FOOTPATH = 1.5, KERB = 0.15;
/** covered storm drain at the plot edge of the footpath band, m */
const DRAIN = 0.45;
/** heights: road edge, verge, footpath / drain top */
const Y_ROAD = -0.05, Y_VERGE = 0.07, Y_FOOT = 0.1;
/** carriageway camber (crown rise per metre from the kerb) */
const CAMBER = 0.02;

export interface StreetSection {
  /** carriageway (asphalt) width, m */
  cw: number;
  /** lawn verge width each side, m */
  verge: number;
  /** footpath + verge + kerb: one side of the right of way, m */
  half: number;
  /** the whole right of way, m */
  row: number;
}

/**
 * Street cross-section inside the road's right of way, from the plot boundary outwards:
 * footpath (drain + pavers) | grass verge (street trees) | kerb | carriageway | kerb | verge | footpath.
 * The asphalt is the layout's carriageway (~62% of the road width, 5.5–8 m) so the street reads calm and green.
 */
export function streetSection(roadM: number): StreetSection {
  const cw = Math.min(8, Math.max(5.5, roadM * 0.62));
  const verge = Math.max(0.6, (roadM - cw) / 2);
  const half = FOOTPATH + verge + KERB;
  return { cw, verge, half, row: 2 * half + cw };
}

/* ---------------- props the street requests ---------------- */
export const STREET_PROP_KINDS = ["scooter", "motorbike", "sedan", "suv"] as const;
export type StreetPropKind = (typeof STREET_PROP_KINDS)[number];
export const STREET_PROPS: Record<StreetPropKind, (color?: string) => THREE.Group> = {
  scooter: (c) => scooter(c),
  motorbike: (c) => motorbike(c),
  sedan: (c) => sedan(c),
  suv: (c) => suv(c),
};

/* ---------------- surfaces the house templates reuse ---------------- */
/** lawn (slightly raised) with a stone edging strip */
export function buildLawn(k: Kit, r: Rect, edge: MaterialId = "kerb") {
  if (r.x1 - r.x0 < 0.4 || r.z1 - r.z0 < 0.4) return;
  k.span("grass.lawn", [r.x0 + 0.06, 0, r.z0 + 0.06], [r.x1 - 0.06, 0.06, r.z1 - 0.06], { cast: false });
  ring(k, edge, r, 0, 0.08, 0.06, 0.005);
}

/** paved area at grade (pavers 40 mm proud of the base) */
export function paving(k: Kit, r: Rect, m: MaterialId, y = 0.04) {
  if (r.x1 - r.x0 < 0.05 || r.z1 - r.z0 < 0.05) return;
  k.span(m, [r.x0, 0, r.z0], [r.x1, y, r.z1], { cast: false });
}

/** stepping stones from a to b (world XZ) */
export function steppers(k: Kit, a: [number, number], b: [number, number], m: MaterialId, w = 0.9) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.floor(len / 0.75));
  const rot = Math.atan2(b[0] - a[0], b[1] - a[1]);
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n;
    k.box(m, [a[0] + (b[0] - a[0]) * f, 0, a[1] + (b[1] - a[1]) * f], [w, 0.08, 0.5], { rotY: rot, c: 0.01, cast: false });
  }
}

/** a grass verge strip (soil bed, grass on top), between the footpath and the kerb */
export function buildVerge(k: Kit, x0: number, x1: number, z0: number, z1: number) {
  k.span("soil", [x0, -0.02, z0], [x1, Y_VERGE - 0.01, z1], { cast: false });
  k.plane("grass.verge", x0, z0, x1, z1, Y_VERGE);
}

/* ================================================================================================
 * sweep geometry: a cross-section profile (o = metres away from the road, y) swept along a path
 * ================================================================================================ */
type P2 = [number, number];
type Prof = [number, number][];
/** a path: points, unit "away from the road" normals, distance along (m) */
interface Path { p: P2[]; n: P2[]; u: number[] }

const pathLine = (pts: P2[], n: P2, u0 = 0): Path => {
  const u = [u0];
  for (let i = 1; i < pts.length; i++) u.push(u[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { p: pts, n: pts.map(() => n), u };
};
/** arc around c (radius r) from angle a0 to a1; the away normal points at the centre */
const pathArc = (c: P2, r: number, a0: number, a1: number, seg: number): Path => {
  const p: P2[] = [], n: P2[] = [], u: number[] = [];
  for (let i = 0; i <= seg; i++) {
    const a = a0 + ((a1 - a0) * i) / seg, ca = Math.cos(a), sa = Math.sin(a);
    p.push([c[0] + r * ca, c[1] + r * sa]); n.push([-ca, -sa]); u.push(r * Math.abs(a - a0));
  }
  return { p, n, u };
};

/** emit a triangle list (positions; normals computed flat; uvs) into the kit */
function emit(k: Kit, m: Mref, pos: number[], uv: number[], o: { cast?: boolean; keepUV?: boolean } = {}) {
  if (!pos.length) return;
  const nor = new Float32Array(pos.length);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < pos.length; i += 9) {
    a.set(pos[i], pos[i + 1], pos[i + 2]); b.set(pos[i + 3], pos[i + 4], pos[i + 5]); c.set(pos[i + 6], pos[i + 7], pos[i + 8]);
    b.sub(a); c.sub(a); b.cross(c);
    if (b.lengthSq() < 1e-14) b.set(0, 1, 0);
    b.normalize();
    for (let j = 0; j < 3; j++) { nor[i + j * 3] = b.x; nor[i + j * 3 + 1] = b.y; nor[i + j * 3 + 2] = b.z; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  k.geo(m, g, undefined, { uv: o.keepUV === false ? "box" : "keep", cast: o.cast ?? false });
  g.dispose();
}

/**
 * sweep profile(s) along a path; profs[i] belongs to path point i (all the same length), or one profile for all.
 * UV: u = distance along the path, v = distance along the profile from its first point (metres).
 * Faces whose profile runs up / away from the road face up / towards the road.
 */
function sweep(k: Kit, m: Mref, path: Path, prof: Prof | Prof[], o: { cast?: boolean } = {}) {
  const profs: Prof[] = typeof (prof as Prof)[0][0] === "number" ? path.p.map(() => prof as Prof) : (prof as Prof[]);
  const nj = profs[0].length;
  const V = (i: number, j: number): [number, number, number, number, number] => {
    const [px, pz] = path.p[i], [nx, nz] = path.n[i], [oo, y] = profs[i][j];
    let s = 0;
    for (let q = 1; q <= j; q++) s += Math.hypot(profs[i][q][0] - profs[i][q - 1][0], profs[i][q][1] - profs[i][q - 1][1]);
    return [px + nx * oo, y, pz + nz * oo, path.u[i], s];
  };
  const pos: number[] = [], uv: number[] = [];
  const push = (...vs: [number, number, number, number, number][]) => { for (const v of vs) { pos.push(v[0], v[1], v[2]); uv.push(v[3], v[4]); } };
  for (let i = 0; i + 1 < path.p.length; i++) {
    const tx = path.p[i + 1][0] - path.p[i][0], tz = path.p[i + 1][1] - path.p[i][1];
    const up = tz * path.n[i][0] - tx * path.n[i][1] > 0;
    for (let j = 0; j + 1 < nj; j++) {
      const a = V(i, j), b = V(i + 1, j), c = V(i + 1, j + 1), d = V(i, j + 1);
      if (up) push(a, b, c, a, c, d); else push(a, c, b, a, d, c);
    }
  }
  emit(k, m, pos, uv, o);
}

/**
 * a gridded surface o + a*s + b*t (s, t in [0,1]) following the ground height yAt(x, z) + lift.
 * uvRect = [u0, v0, w, h] maps (s, t) into atlas metres (decals); without it the kit box-projects world UVs.
 * jitter roughens the outline (patch repairs).
 */
function surface(k: Kit, m: Mref, o: P2, a: P2, b: P2, yAt: (x: number, z: number) => number, lift: number, na = 1, nb = 1, uvRect?: readonly number[], jitter?: () => number) {
  const P: [number, number, number][][] = [];
  for (let i = 0; i <= na; i++) {
    const row: [number, number, number][] = [];
    for (let j = 0; j <= nb; j++) {
      let s = i / na, t = j / nb;
      if (jitter && (i === 0 || i === na || j === 0 || j === nb)) { s += (jitter() - 0.5) * 0.45 / na; t += (jitter() - 0.5) * 0.6 / nb; }
      const x = o[0] + a[0] * s + b[0] * t, z = o[1] + a[1] * s + b[1] * t;
      row.push([x, yAt(x, z) + lift, z]);
    }
    P.push(row);
  }
  const up = a[1] * b[0] - a[0] * b[1] > 0;
  const pos: number[] = [], uv: number[] = [];
  const V = (i: number, j: number) => {
    const p = P[i][j];
    pos.push(p[0], p[1], p[2]);
    if (uvRect) uv.push(uvRect[0] + (i / na) * uvRect[2], uvRect[1] + (j / nb) * uvRect[3]); else uv.push(0, 0);
  };
  for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) {
    if (up) { V(i, j); V(i + 1, j); V(i + 1, j + 1); V(i, j); V(i + 1, j + 1); V(i, j + 1); }
    else { V(i, j); V(i + 1, j + 1); V(i + 1, j); V(i, j); V(i, j + 1); V(i + 1, j + 1); }
  }
  emit(k, m, pos, uv, { keepUV: !!uvRect });
}

/** a road decal from the atlas (lib/scene/materials/ground.ts DECAL): s along `a`, t along `b` */
function decal(k: Kit, kind: DecalKind, o: P2, a: P2, b: P2, yAt: (x: number, z: number) => number, na = 1, nb = 1, lift = 0.006) {
  surface(k, "road.decal", o, a, b, yAt, lift, na, nb, DECAL[kind]);
}

/** a thin rod from p to q (wires, guard bars, fence rails): a 4-sided prism */
const ROD = new THREE.CylinderGeometry(0.5, 0.5, 1, 4, 1);
const _q = new THREE.Quaternion(), _d = new THREE.Vector3(), _Y = new THREE.Vector3(0, 1, 0);
function rod(k: Kit, m: Mref, p: [number, number, number], q: [number, number, number], r: number, cast = false) {
  _d.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
  const len = _d.length();
  if (len < 1e-4) return;
  _q.setFromUnitVectors(_Y, _d.multiplyScalar(1 / len));
  const M = new THREE.Matrix4().compose(new THREE.Vector3((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2), _q, new THREE.Vector3(r * 2, len, r * 2));
  k.geo(m, ROD, M, { cast });
}

/* ================================================================================================
 * street pieces
 * ================================================================================================ */
/** precast kerb cross-sections (o from the road face, y): standard bevelled, dropped at crossovers */
const KERB_STD: Prof = [[0, Y_ROAD - 0.02], [0, 0.1], [0.035, 0.15], [KERB, 0.15], [KERB, Y_VERGE]];
const KERB_DROP: Prof = [[0, Y_ROAD - 0.02], [0, -0.025], [0.035, 0.0], [KERB, 0.02], [KERB, 0.012]];

interface Side {
  /** a point on the carriageway edge line (the kerb face) and the along / away unit vectors */
  along: P2; away: P2;
  /** the kerb face line: world point at along-coordinate s */
  at: (s: number) => P2;
  /** extents along (s0, s1) */
  s0: number; s1: number;
  /** drop-kerb crossovers along s: [centre, width] */
  cross: [number, number][];
  /** plot side of the main road (drain + crossovers matter most here) */
  plot: boolean;
  kerb: Mref;
}

/** one side of a street: kerb, verge, footpath (border courses + pavers), covered drain with grates */
function streetSide(k: Kit, sd: Side, verge: number, half: number) {
  const { s0, s1 } = sd;
  if (s1 - s0 < 0.3) return;
  const fp0 = KERB + verge, fp1 = half - DRAIN;
  // breakpoints: crossovers drop the kerb (0.6 m splays) and replace the verge with an apron
  const cr = sd.cross.map(([c, w]) => [c - w / 2, c + w / 2] as [number, number]).filter(([a, b]) => b > s0 && a < s1).sort((p, q) => p[0] - q[0]);
  const kPts: number[] = [s0], kProf: Prof[] = [KERB_STD];
  for (const [a, b] of cr) {
    for (const [s, pr] of [[a - 0.6, KERB_STD], [a, KERB_DROP], [b, KERB_DROP], [b + 0.6, KERB_STD]] as [number, Prof][]) {
      if (s > kPts[kPts.length - 1] + 0.01 && s < s1 - 0.01) { kPts.push(s); kProf.push(pr); }
    }
  }
  kPts.push(s1); kProf.push(KERB_STD);
  const P = (ss: number[]) => pathLine(ss.map((s) => sd.at(s)), sd.away, 0);
  sweep(k, sd.kerb, { ...P(kPts), u: kPts.map((s) => s - s0) }, kProf, { cast: false });
  // verge between crossovers; aprons over the crossovers
  let v0 = s0;
  const vergeRun = (a: number, b: number) => {
    if (b - a < 0.05) return;
    sweep(k, "grass.verge", { ...P([a, b]), u: [a, b] }, [[KERB, Y_VERGE], [fp0, Y_VERGE]]);
  };
  for (const [a, b] of cr) {
    vergeRun(v0, a - 0.6);
    const ss = [Math.max(s0, a - 0.6), a, b, Math.min(s1, b + 0.6)];
    const ramp = (y: number): Prof => [[KERB, y], [fp0, Y_FOOT]];
    sweep(k, "paver.footpath", { ...P(ss), u: ss }, [ramp(Y_VERGE), ramp(0.02), ramp(0.02), ramp(Y_VERGE)]);
    v0 = b + 0.6;
  }
  vergeRun(v0, s1);
  // footpath: terracotta border course both sides, zigzag pavers between
  const run = { ...P([s0, s1]), u: [s0, s1] };
  sweep(k, "paver.terracotta", run, [[fp0, Y_VERGE], [fp0, Y_FOOT], [fp0 + 0.11, Y_FOOT]]);
  sweep(k, "paver.footpath", run, [[fp0 + 0.11, Y_FOOT], [fp1 - 0.11, Y_FOOT]]);
  sweep(k, "paver.terracotta", run, [[fp1 - 0.11, Y_FOOT], [fp1, Y_FOOT]]);
  // covered RCC drain: slabs (precast texture joints every 0.6 m) with a lip, the plot-side face down to grade
  sweep(k, "kerb.precast", run, [[fp1, Y_FOOT], [fp1, Y_FOOT + 0.012], [half, Y_FOOT + 0.012], [half, -0.01]]);
  // cast-iron grates every ~6 m
  const yG = () => Y_FOOT + 0.012;
  for (let s = s0 + 2.2; s < s1 - 1; s += 6) {
    if (cr.some(([a, b]) => s > a - 1.2 && s < b + 1.2)) continue;
    const c = sd.at(s);
    const o: P2 = [c[0] + sd.away[0] * (fp1 + 0.02) - sd.along[0] * 0.42, c[1] + sd.away[1] * (fp1 + 0.02) - sd.along[1] * 0.42];
    decal(k, "grate", o, [sd.along[0] * 0.84, sd.along[1] * 0.84], [sd.away[0] * (DRAIN - 0.04), sd.away[1] * (DRAIN - 0.04)], yG, 1, 1, 0.004);
  }
}

/** a carriageway's decals and repairs along one road (s along the road, o across from the `kerbA` side) */
interface Road {
  /** kerb face line A (o = 0), unit along, unit across (towards kerb B) */
  at: (s: number) => P2; along: P2; across: P2;
  s0: number; s1: number; cw: number;
  /** road surface height at world (x, z) */
  y: (x: number, z: number) => number;
  /** skip a stretch (the junction) */
  skip: (s: number) => boolean;
}
const pt = (R: Road, s: number, o: number): P2 => { const c = R.at(s); return [c[0] + R.across[0] * o, c[1] + R.across[1] * o]; };
const vec = (v: P2, k: number): P2 => [v[0] * k, v[1] * k];

function roadDetail(k: Kit, R: Road, r: () => number, opts: { dashes: boolean; manholes: number; cracks: number; patches: number; stains: number; tracks: boolean; focus?: [number, number] }) {
  const { cw, s0, s1 } = R;
  // half of the repairs / cracks land in the focus stretch (the hero frontage: the phone's foreground)
  const at = (i: number, pad: number) => (opts.focus && i % 2 === 0 ? opts.focus[0] + r() * (opts.focus[1] - opts.focus[0]) : s0 + pad + r() * (s1 - s0 - 2 * pad));
  // edge dust against both kerbs (t = 0 at the kerb)
  for (let s = s0; s < s1 - 0.5; s += 4) {
    const L = Math.min(4, s1 - s);
    if (R.skip(s) || R.skip(s + L)) continue;
    const w = 0.55 + r() * 0.25;
    decal(k, "dust", pt(R, s, 0.0), vec(R.along, L), vec(R.across, w), R.y, 1, 2, 0.004);
    const w2 = 0.5 + r() * 0.25;
    decal(k, "dust", pt(R, s + L, cw), vec(R.along, -L), vec(R.across, -w2), R.y, 1, 2, 0.004);
  }
  // wheel-track polish and the darker centre-of-lane oil band
  if (opts.tracks) {
    const lanes = [cw * 0.27, cw * 0.73];
    for (let s = s0; s < s1 - 0.5; s += 6) {
      const L = Math.min(6, s1 - s);
      if (R.skip(s) || R.skip(s + L)) continue;
      for (const lc of lanes) {
        decal(k, "oil", pt(R, s, lc - 0.45), vec(R.along, L), vec(R.across, 0.9), R.y, 1, 2, 0.005);
        for (const d of [-0.85, 0.85]) decal(k, "track", pt(R, s, lc + d - 0.55), vec(R.along, L), vec(R.across, 1.1), R.y, 1, 2, 0.0055);
      }
    }
  }
  // patch repairs: darker fresh asphalt, slightly raised, ragged outline, a sealed seam around
  for (let i = 0; i < opts.patches; i++) {
    const s = at(i, 4);
    if (R.skip(s - 2) || R.skip(s + 3)) continue;
    const L = 1.0 + r() * 2.2, w = 0.7 + r() * 1.3, o = 0.3 + r() * (cw - w - 0.6);
    surface(k, "asphalt.patch", pt(R, s, o), vec(R.along, L), vec(R.across, w), R.y, 0.007, 6, 4, undefined, r);
    decal(k, "patchseam", pt(R, s - 0.06, o - 0.06), vec(R.along, L + 0.12), vec(R.across, w + 0.12), R.y, 3, 2, 0.009);
  }
  // sealed cracks: longitudinal, mostly in the wheel paths and along the crown
  for (let i = 0; i < opts.cracks; i++) {
    const s = at(i, 4);
    if (R.skip(s) || R.skip(s + 5)) continue;
    const L = 2.6 + r() * 3, w = 0.7 + r() * 0.8, o = 0.4 + r() * (cw - w - 0.8);
    decal(k, "crack", pt(R, s, o), vec(R.along, L), vec(R.across, w), R.y, 2, 2, 0.0065);
  }
  // oil stains where vehicles park, near the kerbs
  for (let i = 0; i < opts.stains; i++) {
    const s = s0 + 3 + r() * (s1 - s0 - 6), o = r() < 0.5 ? 0.5 + r() * 1.2 : cw - 1.7 + r() * 1.2;
    if (R.skip(s) || R.skip(s + 2)) continue;
    const L = 0.8 + r() * 1.2;
    decal(k, "stain", pt(R, s, o), vec(R.along, L), vec(R.across, L * (0.6 + r() * 0.4)), R.y, 1, 1, 0.006);
  }
  // faded centre dashes: 3 m dash, 4.5 m gap, along the crown
  if (opts.dashes) {
    for (let s = s0 + 1 + r() * 2; s < s1 - 3; s += 7.5) {
      if (R.skip(s) || R.skip(s + 3)) continue;
      decal(k, "dash", pt(R, s, cw / 2 - 0.06), vec(R.along, 3), vec(R.across, 0.12), R.y, 1, 1, 0.007);
    }
  }
  // round cast-iron manholes (sewer line just off the crown), every ~30 m
  for (let s = s0 + 6 + r() * 10, i = 0; s < s1 - 2 && i < opts.manholes; s += 26 + r() * 8, i++) {
    if (R.skip(s - 1) || R.skip(s + 1)) continue;
    const o = cw / 2 + 0.9 + r() * 0.4;
    decal(k, "manhole", pt(R, s - 0.45, o - 0.45), vec(R.along, 0.9), vec(R.across, 0.9), R.y, 2, 2, 0.008);
  }
}

/** a painted speed breaker across the carriageway at s (hump 2.2 m long, 80 mm high) */
function speedBreaker(k: Kit, R: Road, s: number) {
  const L = 2.2, H = 0.08;
  const hump = (x: number, z: number) => {
    const c = R.at(s);
    const d = (x - c[0]) * R.along[0] + (z - c[1]) * R.along[1];
    const f = Math.min(1, Math.max(0, d / L));
    return R.y(x, z) + H * Math.sin(Math.PI * f) ** 1.3;
  };
  surface(k, "asphalt", pt(R, s, 0.02), vec(R.along, L), vec(R.across, R.cw - 0.04), hump, 0.001, 10, 4);
  // paint: s of the region runs across the road (bands), t along the hump
  const o = pt(R, s, 0.02);
  surface(k, "road.decal", o, vec(R.across, R.cw - 0.04), vec(R.along, L), hump, 0.006, 4, 10, DECAL.speed);
}

/* ---------------- street furniture ---------------- */
/** galvanised octagonal street-light pole (8 m) with a single outreach arm and an LED luminaire */
function streetLight(k: Kit, x: number, z: number, toRoad: P2) {
  const H = 8;
  k.cyl("concrete.exposed", [x, Y_VERGE - 0.02, z], 0.22, 0.25, { seg: 8 });
  k.cyl("metal.galv", [x, 0.2, z], 0.11, 0.5, { seg: 8 });
  k.cyl("metal.galv", [x, 0.2, z], 0.085, H - 0.2, { seg: 8, ratio: 0.55 });
  const tip: [number, number, number] = [x + toRoad[0] * 1.6, H + 0.32, z + toRoad[1] * 1.6];
  rod(k, "metal.galv", [x, H - 0.25, z], [x + toRoad[0] * 0.5, H + 0.2, z + toRoad[1] * 0.5], 0.035, true);
  rod(k, "metal.galv", [x + toRoad[0] * 0.5, H + 0.2, z + toRoad[1] * 0.5], tip, 0.03, true);
  const rot = Math.atan2(toRoad[0], toRoad[1]);
  const hx = x + toRoad[0] * 1.95, hz = z + toRoad[1] * 1.95;
  k.box("metal.galv", [hx, H + 0.24, hz], [0.28, 0.1, 0.68], { rotY: rot, c: 0.02 });
  k.box("led.warm", [hx, H + 0.225, hz], [0.2, 0.02, 0.48], { rotY: rot, cast: false });
  k.lamps.push([hx, H + 0.1, hz]);
}

/** 9 m PSC pole (tapered rectangular), cross-arm with three pin insulators; returns the conductor points */
const PSC = (() => { const g = new THREE.CylinderGeometry(0.5 * Math.SQRT1_2, Math.SQRT2 / 2, 1, 4, 1).rotateY(Math.PI / 4).toNonIndexed(); g.computeVertexNormals(); return g; })();
function pscPole(k: Kit, x: number, z: number, armDir: P2): [number, number, number][] {
  const H = 9;
  const M = new THREE.Matrix4().compose(new THREE.Vector3(x, H / 2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(armDir[0], armDir[1]), 0)), new THREE.Vector3(0.22, H, 0.3));
  k.geo("concrete.exposed", PSC, M);
  const arm = (o: number) => [x + armDir[0] * o, z + armDir[1] * o] as P2;
  const ya = H - 0.45;
  const a0 = arm(-0.85), a1 = arm(0.85);
  rod(k, "metal.black", [a0[0], ya, a0[1]], [a1[0], ya, a1[1]], 0.035);
  // V brace
  for (const o of [-0.6, 0.6]) { const p = arm(o); rod(k, "metal.black", [x, ya - 0.7, z], [p[0], ya, p[1]], 0.018); }
  const out: [number, number, number][] = [];
  for (const o of [-0.72, 0, 0.72]) {
    const p = o === 0 ? ([x, z] as P2) : arm(o), yb = o === 0 ? H + 0.02 : ya + 0.035;
    k.cyl("paint.white", [p[0], yb, p[1]], 0.045, 0.14, { seg: 6 });
    out.push([p[0], yb + 0.13, p[1]]);
  }
  return out;
}

/** a sagging conductor between two points (parabolic catenary, sag as a fraction of the span) */
function wire(k: Kit, a: [number, number, number], b: [number, number, number], sag: number, seg: number) {
  const span = Math.hypot(b[0] - a[0], b[2] - a[2]);
  let prev = a;
  for (let i = 1; i <= seg; i++) {
    const f = i / seg;
    const p: [number, number, number] = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - 4 * sag * span * f * (1 - f), a[2] + (b[2] - a[2]) * f];
    rod(k, "metal.black", prev, p, 0.011);
    prev = p;
  }
}

/** pole-mounted distribution transformer on two PSC poles, with a fenced plinth and a meter / switch box */
function transformer(k: Kit, x: number, z: number, along: P2, away: P2) {
  const P = (s: number, o: number): P2 => [x + along[0] * s + away[0] * o, z + along[1] * s + away[1] * o];
  const rot = Math.atan2(along[0], along[1]);
  for (const s of [-1.25, 1.25]) {
    const p = P(s, 0);
    k.geo("concrete.exposed", PSC, new THREE.Matrix4().compose(new THREE.Vector3(p[0], 4.25, p[1]), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, 0)), new THREE.Vector3(0.2, 8.5, 0.28)));
  }
  // channel platform and the tank with radiator fins, bushings on top
  for (const o of [-0.35, 0.35]) { const a = P(-1.5, o), b = P(1.5, o); rod(k, "metal.black", [a[0], 2.7, a[1]], [b[0], 2.7, b[1]], 0.05); }
  const c = P(0, 0);
  k.box("metal.galv", [c[0], 2.78, c[1]], [1.05, 1.15, 0.8], { rotY: rot + Math.PI / 2, c: 0.03 });
  for (let i = -2; i <= 2; i++) for (const o of [-0.47, 0.47]) { const f = P(i * 0.18, o); k.box("metal.galv", [f[0], 2.86, f[1]], [0.05, 0.85, 0.16], { rotY: rot }); }
  k.box("metal.galv", [c[0], 3.93, c[1]], [1.1, 0.08, 0.86], { rotY: rot + Math.PI / 2 });
  for (const s of [-0.3, 0, 0.3]) { const p = P(s, -0.18); k.cyl("paint.white", [p[0], 4.0, p[1]], 0.05, 0.32, { seg: 6 }); }
  // HT cross-arm and fuses above
  { const a = P(-1.6, 0), b = P(1.6, 0); rod(k, "metal.black", [a[0], 7.6, a[1]], [b[0], 7.6, b[1]], 0.04); }
  for (const s of [-0.9, 0, 0.9]) { const p = P(s, 0); k.cyl("paint.white", [p[0], 7.63, p[1]], 0.05, 0.22, { seg: 6 }); }
  for (const s of [-0.3, 0, 0.3]) { const p = P(s, -0.18), q = P(s * 3, 0); rod(k, "metal.black", [p[0], 4.3, p[1]], [q[0], 7.85, q[1]], 0.01); }
  // meter / LT switch box on the pole
  { const p = P(1.25, -0.25); k.box("metal.galv", [p[0], 1.3, p[1]], [0.5, 0.7, 0.25], { rotY: rot, c: 0.02 }); }
  // plinth fence (2.9 x 1.5 m, 1.8 m) with posts and three rails, plus vertical pickets
  const fx = 1.55, fo = 0.85, fh = 1.8;
  const corners = [P(-fx, -fo), P(fx, -fo), P(fx, fo), P(-fx, fo)];
  k.span("concrete.exposed", [Math.min(...corners.map((q) => q[0])) + 0.1, Y_VERGE - 0.02, Math.min(...corners.map((q) => q[1])) + 0.1], [Math.max(...corners.map((q) => q[0])) - 0.1, 0.16, Math.max(...corners.map((q) => q[1])) - 0.1]);
  for (let e = 0; e < 4; e++) {
    const a = corners[e], b = corners[(e + 1) % 4];
    k.cyl("metal.galv", [a[0], 0.1, a[1]], 0.03, fh, { seg: 6 });
    for (const y of [0.25, 1.05, fh]) rod(k, "metal.galv", [a[0], y, a[1]], [b[0], y, b[1]], 0.014, true);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(len / 0.22);
    for (let i = 1; i < n; i++) {
      const f = i / n, p: [number, number, number] = [a[0] + (b[0] - a[0]) * f, 0.15, a[1] + (b[1] - a[1]) * f];
      rod(k, "metal.galv", p, [p[0], fh - 0.05, p[2]], 0.007, true);
    }
  }
}

/** tree pit (laterite + mulch disc) on the verge, with a round MS cage or a honeycomb (jali) brick guard */
const BRICK_OLD: Mref = { id: "brick.red", tint: "#C4B4A8" };
const WHITEWASH: Mref = { id: "paint.white", tint: "#E9E3D8" };
const CAGE_GREEN: Mref = { id: "paint.sage", tint: "#6E8A74" };
function treePit(k: Kit, x: number, z: number, r: number, guard: "ms" | "brick" | "none", variant = 0) {
  k.cyl("soil", [x, Y_VERGE - 0.02, z], r, 0.03, { seg: 14, cast: false });
  if (guard === "brick") {
    // ~1 m honeycomb jali: solid courses alternate with open courses (half-brick gaps), weathered, the odd one
    // whitewashed; the mulch circle shows through the gaps and over the top
    const m: Mref = variant % 3 === 2 ? WHITEWASH : BRICK_OLD;
    const R = 0.4, n = 8, ch = 0.115;
    for (let c = 0; c < 8; c++) {
      const y = Y_VERGE - 0.02 + c * ch;
      if (c % 2 === 0 || c === 7) k.cyl(m, [x, y, z], R + 0.055, ch * 0.92, { seg: 12, cast: c < 2 });
      else for (let i = 0; i < n; i++) {
        const a = ((i + (c % 4 === 1 ? 0 : 0.5)) / n) * Math.PI * 2;
        k.box(m, [x + Math.cos(a) * R, y, z + Math.sin(a) * R], [0.17, ch * 0.92, 0.11], { rotY: -a + Math.PI / 2, cast: false });
      }
    }
  } else if (guard === "ms") {
    const n = 10, R = 0.38;
    const m: Mref = variant % 2 ? CAGE_GREEN : "metal.black";
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, px = x + Math.cos(a) * R, pz = z + Math.sin(a) * R;
      rod(k, m, [px, Y_VERGE, pz], [px, 1.2, pz], 0.008);
    }
    for (const y of [0.35, 0.8, 1.17]) for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
      rod(k, m, [x + Math.cos(a0) * R, y, z + Math.sin(a0) * R], [x + Math.cos(a1) * R, y, z + Math.sin(a1) * R], 0.01);
    }
  }
}

/**
 * a driveway crossover for another lot's gate on the main road's PLOT side (centre x, width w): an apron over the
 * verge and a concrete ramp against the kerb (the usual Hyderabad retrofit). For the neighbourhood builder.
 */
export function crossover(k: Kit, L: ContextLayout, x: number, w: number) {
  const { verge, half } = L.st;
  const c0 = L.ma + half;
  const zk = c0 - KERB;
  const run = pathLine([[x - w / 2, zk], [x + w / 2, zk]], [0, -1], x - w / 2);
  sweep(k, "paver.footpath", run, [[0, 0.155], [verge, Y_FOOT + 0.005]]);
  const ramp = pathLine([[x - w / 2 + 0.15, c0], [x + w / 2 - 0.15, c0]], [0, -1], 0);
  // a weathered concrete ramp (darker than fresh concrete: it must not read as a white slab from the camera)
  sweep(k, { id: "concrete.exposed", tint: "#827E77" }, ramp, [[-0.4, Y_ROAD + 0.005], [-0.02, 0.15], [0, 0.152]]);
}

/* ================================================================================================
 * the street
 * ================================================================================================ */
/**
 * Ground, rights of way, junction, street furniture, street trees and parked vehicles. `rand` (the context's
 * shared stream) is no longer consumed here: the street runs on its own seeded stream.
 */
export function buildStreet(k: Kit, L: ContextLayout, _rand: () => number) {
  void _rand;
  const { W, D, sideRoad, EXT, ma, mb, sa, sb, camSide, clearOf, heroClear } = L;
  const { cw, verge, half } = L.st;
  const r = rng(L.seed + 101);
  const R = Math.max(4, half + 0.5); // kerb radius at the junction

  /* ---- ground: open field outside the rights of way, a kept lawn under the hero plot ---- */
  const groundZ = (z0: number, z1: number) => {
    if (!sideRoad) k.plane("ground.field", -EXT, z0, EXT, z1, -0.02);
    else { k.plane("ground.field", -EXT, z0, sa, z1, -0.02); k.plane("ground.field", sb, z0, EXT, z1, -0.02); }
  };
  groundZ(-EXT, ma); groundZ(mb, EXT);
  k.plane("grass.lawn", -W / 2, -D / 2, W / 2, ma, -0.012);

  /* ---- the hero's gate (same rule as templates.plotGeom) and default lamp post ---- */
  const sbk = plotSetbacks(W, D, L.roadM, sideRoad);
  const ex0 = -W / 2 + sbk.left, ex1 = W / 2 - sbk.right, envX = (ex0 + ex1) / 2, envW = Math.max(3, ex1 - ex0);
  const bSide = sideRoad === 1 ? -1 : 1;
  const bw = Math.min(3.3, Math.max(2.9, envW * 0.4));
  const bayC = bSide > 0 ? envX + envW / 2 - bw / 2 : envX - envW / 2 + bw / 2;
  const gw = Math.min(3.6, W * 0.36), lim = W / 2 - gw / 2 - 0.45;
  const gateX = Math.max(-lim, Math.min(lim, bayC));
  const lampX = bSide * (W / 2 - 0.6);

  /* ---- main road ---- */
  const c0 = ma + half, c1 = c0 + cw;
  const s0 = sa + half, s1 = s0 + cw; // side carriageway (corner plots)
  const yMain = (_x: number, z: number) => Y_ROAD + CAMBER * Math.max(0, Math.min(z - c0, c1 - z));
  // side road: crowned, flattening over 4 m into the main road's edge
  const ySide = (x: number, z: number) => {
    const d = z < c0 ? c0 - z : z - c1;
    const f = Math.min(1, Math.max(0, d / 4));
    return Y_ROAD + f * CAMBER * Math.max(0, Math.min(x - s0, s1 - x));
  };
  const inJ = (x: number) => !!sideRoad && x > s0 - R - 0.2 && x < s1 + R + 0.2;
  const xRuns: [number, number][] = sideRoad ? [[-EXT, s0 - R], [s1 + R, EXT]] : [[-EXT, EXT]];

  // carriageway (crowned)
  sweep(k, "asphalt", pathLine([[-EXT, c0], [EXT, c0]], [0, 1], -EXT), [[0, Y_ROAD], [cw / 2, Y_ROAD + (CAMBER * cw) / 2], [cw, Y_ROAD]]);
  // both sides of the main road
  for (const [xa, xb] of xRuns) {
    streetSide(k, {
      along: [1, 0], away: [0, -1], at: (s) => [s, c0], s0: xa, s1: xb, plot: true, kerb: "kerb.precast",
      cross: xa < gateX && gateX < xb ? [[gateX, gw + 0.6]] : [],
    }, verge, half);
    streetSide(k, { along: [1, 0], away: [0, 1], at: (s) => [s, c1], s0: xa, s1: xb, plot: false, kerb: "kerb.precast", cross: [] }, verge, half);
  }
  const main: Road = { at: (s) => [s, c0], along: [1, 0], across: [0, 1], s0: -EXT + 2, s1: EXT - 2, cw, y: yMain, skip: (s) => inJ(s) };
  roadDetail(k, main, r, { dashes: true, manholes: 5, cracks: 12, patches: 7, stains: 6, tracks: true, focus: [-W / 2 - 14, W / 2 + 14] });

  /* ---- side road and the junction (corner plots) ---- */
  if (sideRoad) {
    for (const [za, zb, sgn] of [[-EXT, c0, -1], [c1, EXT, 1]] as [number, number, 1 | -1][]) {
      const prof = [[0, Y_ROAD], [cw / 2, Y_ROAD + (CAMBER * cw) / 2], [cw, Y_ROAD]] as Prof, flat = [[0, Y_ROAD], [cw / 2, Y_ROAD], [cw, Y_ROAD]] as Prof;
      const zs = sgn < 0 ? [za, zb - 4, zb] : [za, za + 4, zb];
      sweep(k, "asphalt", pathLine(zs.map((z) => [s0, z] as P2), [1, 0], za), sgn < 0 ? [prof, prof, flat] : [flat, prof, prof]);
      const ra = sgn < 0 ? za : c1 + R, rb = sgn < 0 ? c0 - R : zb;
      // the side road's plot-side kerb faces the plot (-x for a +x side road)
      for (const [xk, ax] of [[s0, -1], [s1, 1]] as [number, 1 | -1][]) {
        streetSide(k, { along: [0, 1], away: [ax, 0], at: (s) => [xk, s], s0: ra, s1: rb, plot: false, kerb: "kerb.precast", cross: [] }, verge, half);
      }
      const side: Road = { at: (s) => [s0, s], along: [0, 1], across: [1, 0], s0: ra + 1, s1: rb - 1, cw, y: ySide, skip: () => false };
      roadDetail(k, side, r, { dashes: true, manholes: 2, cracks: 3, patches: 2, stains: 2, tracks: sgn < 0 });
    }
    // four rounded corners: road fill, painted kerb arc, verge arc, footpath fill up to the square boundary
    for (const qx of [-1, 1] as const) for (const qz of [-1, 1] as const) {
      const K: P2 = [qx < 0 ? s0 : s1, qz < 0 ? c0 : c1];
      const W2 = (u: number, v: number): P2 => [K[0] + qx * u, K[1] + qz * v];
      const C = W2(R, R);
      // angles of the arc from the main-road tangent point (u = R, v = 0) to the side-road one (u = 0, v = R)
      const aA = Math.atan2(K[1] - C[1], 0), aB = Math.atan2(0, K[0] - C[0]);
      let a0 = aA, a1 = aB;
      if (a1 - a0 > Math.PI) a1 -= 2 * Math.PI; else if (a0 - a1 > Math.PI) a1 += 2 * Math.PI;
      const seg = 10;
      const arcPts = (rr: number) => pathArc(C, rr, a0, a1, seg).p;
      // road fill: fan from the corner point
      {
        const pts = arcPts(R), pos: number[] = [];
        for (let i = 0; i < seg; i++) {
          const a = pts[i], b = pts[i + 1];
          const tri: [number, number, number][] = [[K[0], Y_ROAD, K[1]], [a[0], Y_ROAD, a[1]], [b[0], Y_ROAD, b[1]]];
          const ux = tri[1][0] - tri[0][0], uz = tri[1][2] - tri[0][2], vx = tri[2][0] - tri[0][0], vz = tri[2][2] - tri[0][2];
          if (uz * vx - ux * vz < 0) [tri[1], tri[2]] = [tri[2], tri[1]];
          for (const p of tri) pos.push(...p);
        }
        emit(k, "asphalt", pos, new Array((pos.length / 3) * 2).fill(0), { keepUV: false });
      }
      const kerbArc = pathArc(C, R, a0, a1, seg);
      sweep(k, "kerb.painted", kerbArc, KERB_STD);
      sweep(k, "grass.verge", pathArc(C, R - KERB, a0, a1, seg), [[0, Y_VERGE], [verge, Y_VERGE]]);
      // footpath: from the verge arc out to the square right-of-way corner (pavers, box UVs)
      {
        const rf = R - KERB - verge;
        const inner = pathArc(C, rf, a0, a1, seg).p; // from (u=R, v=KERB+verge) to (u=KERB+verge, v=R)
        const outer: P2[] = [W2(R, half), W2(half, half), W2(half, R)];
        const contour = [...inner, ...outer.reverse()];
        const shape = contour.map(([x, z]) => new THREE.Vector2(x, z));
        const tris = THREE.ShapeUtils.triangulateShape(shape, []);
        const pos: number[] = [];
        for (const t of tris) {
          const tri = t.map((i) => [contour[i][0], Y_FOOT, contour[i][1]] as [number, number, number]);
          const ux = tri[1][0] - tri[0][0], uz = tri[1][2] - tri[0][2], vx = tri[2][0] - tri[0][0], vz = tri[2][2] - tri[0][2];
          if (uz * vx - ux * vz < 0) [tri[1], tri[2]] = [tri[2], tri[1]];
          for (const p of tri) pos.push(...p);
        }
        emit(k, "paver.footpath", pos, new Array((pos.length / 3) * 2).fill(0), { keepUV: false });
        // the drop to the verge
        sweep(k, "paver.terracotta", pathArc(C, rf, a0, a1, seg), [[0, Y_VERGE], [0, Y_FOOT], [0.11, Y_FOOT]]);
      }
    }
    // zebra crossing + stop line on the side road, on the plot side of the junction
    const zc = c0 - R - 0.6;
    for (let x = s0 + 0.35; x < s1 - 0.6; x += 1.0) decal(k, "dash", [x, zc], [0, -2.8], [0.5, 0], ySide, 2, 1, 0.007);
    decal(k, "dash", [s0 + cw / 2 + 0.1, zc - 3.6], [cw / 2 - 0.3, 0], [0, -0.3], ySide, 2, 1, 0.007);
  }

  /* ---- speed breaker: near the junction (corner plots) or down the street on the far side of the frame ---- */
  {
    const xs = sideRoad ? (sideRoad > 0 ? s1 + R + 6 : s0 - R - 8.2) : -camSide * (W / 2 + 13);
    speedBreaker(k, main, xs);
    for (const d of [-9, 6]) decal(k, "dash", [xs + d, c0 + 0.25], [0.12, 0], [0, cw - 0.5], yMain, 1, 4, 0.007);
  }

  /* ---- street lights: plot side, ~27 m apart from the hero's own lamp post ---- */
  const lights: number[] = [];
  for (const n of [-2, -1, 1, 2]) {
    const x = lampX + n * 27;
    if (Math.abs(x) > EXT - 4 || !clearOf(x) || inJ(x) || Math.abs(x - gateX) < gw) continue;
    lights.push(x);
    streetLight(k, x, c0 - KERB - 0.35, [0, 1]);
  }
  // the far side, staggered half a bay (so the road in front of the hero gets a pool at night), outside the
  // hero camera's own footing
  const farLights: number[] = [];
  for (const n of [-2, -1, 0, 1]) {
    const x = lampX + 13.5 + n * 27;
    if (Math.abs(x) > EXT - 4 || !clearOf(x) || inJ(x) || heroClear(x, 1.5, 24)) continue;
    farLights.push(x);
    streetLight(k, x, c1 + KERB + 0.35, [0, -1]);
  }
  // one far-side light just off the hero's frontage on the side away from the camera: its pool lands on the road
  // in the hero frame at night (the hero's own lamp post lights only the footpath at the gate)
  {
    const x = -camSide * (W / 2 + 5.5);
    if (Math.abs(x) < EXT - 4 && clearOf(x) && !inJ(x) && !farLights.some((l) => Math.abs(l - x) < 10)) {
      farLights.push(x);
      streetLight(k, x, c1 + KERB + 0.35, [0, -1]);
    }
  }
  if (sideRoad) {
    const xl = sideRoad > 0 ? s0 - KERB - 0.35 : s1 + KERB + 0.35;
    for (const z of [c0 - R - 9, c0 - R - 36]) if (z > -EXT + 4) streetLight(k, xl, z, [sideRoad > 0 ? 1 : -1, 0]);
  }

  /* ---- far-side electricity line positions (drawn below; trees keep clear) ---- */
  const xt = -camSide * (W / 2 + 34);
  const polesX: number[] = [];
  for (let x = -EXT + 5 + r() * 4; x < EXT - 4; x += 31 + r() * 6) {
    if (heroClear(x, 9, 26) || !clearOf(x) || inJ(x) || Math.abs(x - xt) < 4 || farLights.some((l) => Math.abs(l - x) < 4)) continue;
    polesX.push(x);
  }

  /* ---- street trees: plot-side verge, irregular rhythm, pits and guards; far verge outside the hero wedge ---- */
  const vz = c0 - KERB - verge / 2;
  const pitR = Math.min(0.6, verge / 2 - 0.05);
  for (const sx of [-1, 1]) {
    let x = sx * (W / 2 + 2.2 + r() * 0.8);
    for (let i = 0; i < 7 && Math.abs(x) < EXT - 6; i++, x += sx * (8 + r() * 3.5)) {
      if (!clearOf(x) || inJ(x) || (i === 0 && (sx === camSide || sideRoad))) continue;
      if (lights.some((l) => Math.abs(l - x) < 3) || Math.abs(x - gateX) < gw / 2 + 1.5) continue;
      // the slot beside the hero: an open pongamia (light, dappled shade on the road in the foreground)
      if (i === 0) plantTree(k, "pongamia", [x, Y_VERGE, vz], { rotY: r() * 6, h: 6.2 + r() * 0.6 });
      else plantTree(k, "model", [x, Y_VERGE, vz], { h: 6.5 + r() * 2, r, tone: treeTone(r), near: i < 3 });
      k.treeSpots.push([x, Y_VERGE, vz]);
      if (Math.abs(x) < 42) treePit(k, x, vz, pitR, i === 0 ? "none" : i % 2 ? "brick" : "ms", i + (sx > 0 ? 1 : 0));
      if (r() < 0.55) decal(k, "leaves", [x - 0.9 + r() * 0.6, c0 + 0.05], [1.5, 0], [0, 1.2 + r() * 0.6], yMain, 1, 2, 0.0068);
    }
  }
  // soft verge edges near the hero: grass tufts along the kerb and the footpath border (Standard only)
  if (renderState().tier !== "lite") {
    // own stream: the tier must not shift anything else in the layout
    const rt = rng(L.seed + 107);
    const zk = c0 - KERB, zf = c0 - KERB - verge;
    for (let x = -20; x < 20; x += 4) {
      if (!clearOf(x) || !clearOf(x + 4) || inJ(x) || inJ(x + 4) || Math.abs(x + 2 - gateX) < gw / 2 + 2.5) continue;
      grassTufts(k, { x0: x, x1: x + 4, z0: zk - 0.28, z1: zk - 0.02 }, Y_VERGE, rt, 0.9, "lawn");
      grassTufts(k, { x0: x, x1: x + 4, z0: zf + 0.02, z1: zf + 0.22 }, Y_VERGE, rt, 0.6, "lawn");
    }
  }
  const vzFar = c1 + KERB + verge / 2;
  for (let x = -EXT + 8 + r() * 3; x < EXT - 8; x += 8 + r() * 3) {
    if (heroClear(x, 14, 30) || !clearOf(x) || inJ(x) || Math.abs(x) > 48) continue;
    if (polesX.some((p) => Math.abs(p - x) < 2.5) || farLights.some((p) => Math.abs(p - x) < 2.5) || Math.abs(x - xt) < 3.5) continue;
    plantTree(k, "model", [x, Y_VERGE, vzFar], { h: 6 + r() * 2, r, tone: treeTone(r), near: false });
    treePit(k, x, vzFar, pitR, "none");
  }
  if (sideRoad) {
    const vx = sideRoad > 0 ? s0 - KERB - verge / 2 : s1 + KERB + verge / 2;
    for (let z = c0 - R - 4, i = 0; z > -EXT + 6; z -= 8.5 + r() * 2, i++) {
      if (Math.abs(z - (c0 - R - 9)) < 2.5 || Math.abs(z - (c0 - R - 36)) < 2.5) continue;
      if (i === 0) plantTree(k, "neem", [vx, Y_VERGE, z], { rotY: r() * 6, scale: 0.95 });
      else plantTree(k, "model", [vx, Y_VERGE, z], { h: 6.5 + r() * 1.5, r, tone: treeTone(r), near: i < 2 });
      if (z > -30) treePit(k, vx, z, pitR, i % 2 ? "brick" : "none", i);
    }
  }

  /* ---- electricity: PSC poles with three sagging conductors on the far side, out of the hero's sight wedge,
         and one fenced transformer structure down the street ---- */
  {
    const zp = c1 + KERB + 0.35;
    const poles = polesX.map((x) => ({ x, pts: pscPole(k, x, zp, [0, 1]) }));
    for (let i = 0; i + 1 < poles.length; i++) {
      const a = poles[i], b = poles[i + 1];
      if (b.x - a.x > 42 || (xt > a.x && xt < b.x)) continue;
      for (let c = 0; c < 3; c++) wire(k, a.pts[c], b.pts[c], 0.025, 10);
    }
    if (Math.abs(xt) < EXT - 6 && clearOf(xt) && !inJ(xt)) transformer(k, xt, c1 + KERB + 1.05, [1, 0], [0, 1]);
  }

  /* ---- parked vehicles at the plot-side kerb, in front of the neighbours (never in the hero's sight line) ---- */
  const kz = c0 + 0.95;
  const ox = -camSide;
  // mid-value satin colours (albedo <= 0.6: never glowing white toys), 0.8 m+ between two-wheelers and cars,
  // the near car well outside the hero frame's edge
  const CARS = ["#8C9094", "#6B3434", "#2F3C52", "#5C5F63"];
  const cc = Math.floor(r() * CARS.length);
  const park: [string, number, number, string?][] = [
    ["sedan", ox * (W / 2 + 15), Math.PI / 2, CARS[cc]],
    ["suv", ox * (W / 2 + 22), Math.PI / 2, CARS[(cc + 2) % CARS.length]],
    ["scooter", ox * (W / 2 + 2.4), 0.5 * ox, "#8C9094"],
    ["motorbike", camSide * (W / 2 + 16), -0.45 * camSide, "#5C5F63"],
    ["scooter", camSide * (W / 2 + 18.4), -0.5 * camSide, "#2F3C52"],
  ];
  const liteTier = renderState().tier === "lite";
  for (const [kind, x, rot, col] of park) {
    if (!clearOf(x) || inJ(x) || Math.abs(x - gateX) < gw) continue;
    // Lite: only the vehicles that can show in the hero frame (each colour is its own draw)
    if (liteTier && Math.abs(x) > W / 2 + 12) continue;
    const z = kind === "sedan" || kind === "suv" ? kz : c0 + 0.55;
    k.prop(kind as StreetPropKind, [x, yMain(x, z), z], rot, 1, col);
  }
}
