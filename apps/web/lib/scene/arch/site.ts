/**
 * Site and context kit (spec §4): compound walls, gates, paving, lawns, planters, lights, road,
 * footpath, neighbours and the empty-plot survey props. World frame: plot centred at the origin,
 * +Z = main road, ground at y = 0.
 */
import * as THREE from "three";
import { faceFrame, type Kit, type Mref, type V3 } from "@/lib/scene/arch/kit";
import { DIM, ring, wallLight, type Rect } from "@/lib/scene/arch/elements";
import type { ArchMats } from "@/lib/scene/arch/finish";
import type { MaterialId } from "@/lib/scene/materials";

/* ---------------- deterministic noise ---------------- */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0; s ^= s >>> 13; return (s >>> 0) / 4294967296; };
}

/* ---------------- shrubs & planting ---------------- */
const BLOB = new THREE.IcosahedronGeometry(0.5, 1);
/** clipped shrub cluster (2–4 blobs) centred at x,z, footprint ~ size */
export function shrub(k: Kit, x: number, y: number, z: number, size: number, r: () => number, m: Mref = "leaf.green") {
  const n = 2 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, d = size * 0.25 * r();
    const s = size * (0.55 + r() * 0.35);
    const T = new THREE.Matrix4().compose(new THREE.Vector3(x + Math.cos(a) * d, y + s * 0.38, z + Math.sin(a) * d), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r() * 3, 0)), new THREE.Vector3(s, s * 0.8, s));
    k.geo(m, BLOB, T);
  }
}
/** clipped hedge along a box */
export function hedge(k: Kit, a: V3, b: V3, h: number) {
  k.span("leaf.green", a, [b[0], a[1] + h, b[2]], { c: 0.06 });
}

/** raised planter box with shrubs */
export function planter(k: Kit, x0: number, z0: number, x1: number, z1: number, m: Mref, seed: number, h = 0.45) {
  const t = 0.1;
  ring(k, m, { x0, x1, z0, z1 }, 0, h, t, 0.01);
  k.span("soil", [x0 + t, 0, z0 + t], [x1 - t, h - 0.06, z1 - t], { cast: false });
  const r = rng(seed);
  const long = x1 - x0 > z1 - z0;
  const L = long ? x1 - x0 : z1 - z0;
  const n = Math.max(1, Math.round(L / 0.7));
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n;
    const x = long ? x0 + f * (x1 - x0) : (x0 + x1) / 2, z = long ? (z0 + z1) / 2 : z0 + f * (z1 - z0);
    shrub(k, x, h - 0.08, z, Math.min(0.75, (long ? z1 - z0 : x1 - x0) * 1.1), r);
  }
}

/** bollard light, 600 mm */
export function bollard(k: Kit, x: number, z: number, body: MaterialId = "metal.black") {
  k.cyl(body, [x, 0, z], 0.07, 0.5, { seg: 12 });
  k.cyl("led.warm", [x, 0.5, z], 0.062, 0.06, { seg: 12 });
  k.cyl(body, [x, 0.56, z], 0.08, 0.05, { seg: 12 });
  k.lamps.push([x, 0.55, z]);
}

/** lawn (slightly raised) with a stone edging strip */
export function lawn(k: Kit, r: Rect, edge: MaterialId = "kerb") {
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

/** sump / OHT access: cast-iron lid in a concrete frame, flush with paving */
export function sumpLid(k: Kit, x: number, z: number) {
  k.box("concrete.exposed", [x, 0, z], [0.9, 0.055, 0.9], { cast: false });
  k.box("metal.black", [x, 0.055, z], [0.66, 0.008, 0.66], { cast: false });
  k.cyl("metal.brushed", [x + 0.75, 0, z], 0.08, 0.18, { seg: 10 }); // borewell cap
  k.cyl("metal.black", [x + 0.75, 0.18, z], 0.09, 0.03, { seg: 10 });
}

/** nameplate (granite with brass lettering bars) on a face, local frame */
export function nameplate(k: Kit, u: number, v: number) {
  k.span("stone.granite.black", [u - 0.25, v - 0.16, 0], [u + 0.25, v + 0.16, 0.025], { c: 0.004 });
  const lines = [0.34, 0.22, 0.28];
  lines.forEach((w, i) => k.span("brass", [u - w / 2, v + 0.06 - i * 0.065, 0.025], [u + w / 2, v + 0.085 - i * 0.065, 0.03]));
}

/* ---------------- compound wall & gate ---------------- */
export interface CompoundSpec {
  /** plot interior rect (= plot boundary) */
  W: number; D: number;
  gate: { x: number; w: number };
  /** pedestrian gate centre (front wall), width 1.0 */
  wicket?: number;
  sideRoad: -1 | 0 | 1;
  M: ArchMats;
}

const WT = 0.2;

/** a run of compound wall between two points along one axis, local frame: u along, outward = +w */
function wallRun(k: Kit, len: number, h: number, m: Mref, cap: Mref, pillarEvery: number, feature?: Mref, rail?: MaterialId) {
  if (len < 0.1) return;
  const solid = rail ? Math.min(h, 0.95) : h;
  k.span(m, [0, 0, -WT], [len, solid, 0]);
  if (feature) k.span(feature, [0, 0.12, 0], [len, solid - 0.06, 0.025], { c: 0.004 });
  k.span(cap, [-0.02, solid, -WT - 0.03], [len + 0.02, solid + 0.06, 0.04], { c: 0.008 });
  if (rail) {
    // horizontal flat-bar railing on top of the low wall
    for (let y = solid + 0.16; y < h - 0.02; y += 0.11) k.span(rail, [0, y, -WT / 2 - 0.012], [len, y + 0.05, -WT / 2 + 0.012]);
  }
  const n = Math.max(1, Math.round(len / pillarEvery));
  for (let i = 0; i <= n; i++) {
    const u = (len * i) / n;
    pillar(k, u, h + 0.06, 0.34, m, cap, feature);
  }
}

function pillar(k: Kit, u: number, h: number, s: number, m: Mref, cap: Mref, feature?: Mref) {
  k.span(feature ?? m, [u - s / 2, 0, -WT / 2 - s / 2], [u + s / 2, h, -WT / 2 + s / 2], { c: 0.01 });
  k.span(cap, [u - s / 2 - 0.04, h, -WT / 2 - s / 2 - 0.04], [u + s / 2 + 0.04, h + 0.07, -WT / 2 + s / 2 + 0.04], { c: 0.01 });
}

/** sliding MS gate with laser-cut pattern panels; local frame (u along the wall, opening u0..u1). openFrac slides it towards -u */
export function slidingGate(k: Kit, u0: number, u1: number, h: number, m: MaterialId, openFrac = 0.35, pattern: "slots" | "jaali" | "bars" = "jaali") {
  const w = u1 - u0;
  const off = -w * openFrac;
  const z = -WT - 0.06; // runs on the inside of the wall line
  // track
  k.span("metal.brushed", [u0 - w * 0.8, 0, z - 0.02], [u1, 0.02, z + 0.02], { cast: false });
  const a = u0 + off, b = u1 + off;
  const fw = 0.06;
  k.span(m, [a, 0.08, z - 0.025], [b, 0.08 + fw, z + 0.025]);
  k.span(m, [a, h - fw, z - 0.025], [b, h, z + 0.025]);
  k.span(m, [a, 0.08, z - 0.025], [a + fw, h, z + 0.025]);
  k.span(m, [b - fw, 0.08, z - 0.025], [b, h, z + 0.025]);
  // wheels
  for (const u of [a + 0.25, b - 0.25]) k.hcyl("metal.black", [u, 0.06, z], 0.055, 0.04, Math.PI / 2, { seg: 10 });
  const pw = b - a - 2 * fw, ph = h - 0.08 - 2 * fw;
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.lineTo(pw, 0); s.lineTo(pw, ph); s.lineTo(0, ph); s.closePath();
  if (pattern === "bars") {
    for (let x = 0.05; x < pw - 0.05; x += 0.1) { const p = new THREE.Path(); p.moveTo(x, 0.05); p.lineTo(x + 0.06, 0.05); p.lineTo(x + 0.06, ph - 0.05); p.lineTo(x, ph - 0.05); p.closePath(); s.holes.push(p); }
  } else if (pattern === "slots") {
    const rows = Math.floor((ph - 0.08) / 0.16);
    for (let j = 0; j < rows; j++) {
      const y = 0.06 + j * 0.16;
      const stagger = (j % 2) * 0.18;
      for (let x = 0.06 + stagger; x < pw - 0.36; x += 0.36) { const p = new THREE.Path(); p.moveTo(x, y); p.lineTo(x + 0.3, y); p.lineTo(x + 0.3, y + 0.1); p.lineTo(x, y + 0.1); p.closePath(); s.holes.push(p); }
    }
  } else {
    const c = 0.2, nx = Math.floor((pw - 0.06) / c), ny = Math.floor((ph - 0.06) / c);
    const ox = (pw - nx * c) / 2, oy = (ph - ny * c) / 2;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const cx = ox + (i + 0.5) * c, cy = oy + (j + 0.5) * c, r = c * 0.4;
      const p = new THREE.Path();
      // four-petal "kalpavriksha" style cut: an octagon
      for (let q = 0; q < 8; q++) { const t = (q / 8) * Math.PI * 2 + Math.PI / 8; const rr = q % 2 ? r * 0.62 : r; const X = cx + Math.cos(t) * rr, Y = cy + Math.sin(t) * rr; if (q === 0) p.moveTo(X, Y); else p.lineTo(X, Y); }
      p.closePath(); s.holes.push(p);
    }
  }
  k.extrude(m, s, 0.012, new THREE.Matrix4().makeTranslation(a + fw, 0.08 + fw, z - 0.006), { curveSegments: 2 });
}

/** compound wall around the plot with gate, wicket, pillars, lights and nameplate */
export function compound(k: Kit, C: CompoundSpec) {
  const { W, D, M } = C;
  const x0 = -W / 2, x1 = W / 2, z0 = -D / 2, z1 = D / 2;
  const FH = 1.5, SH = 1.8;
  const g0 = C.gate.x - C.gate.w / 2, g1 = C.gate.x + C.gate.w / 2;
  const wk = C.wicket;
  // front (+z): frame origin at (x0, 0, z1) facing +z; u = x - x0
  k.push(faceFrame([x0, 0, z1], "+z"));
  const cuts: [number, number][] = [[g0 - x0 - 0.24, g1 - x0 + 0.24]];
  if (wk !== undefined) cuts.push([wk - x0 - 0.5 - 0.24, wk - x0 + 0.5 + 0.24]);
  cuts.sort((a, b) => a[0] - b[0]);
  let u = 0;
  for (const [a, b] of cuts) { k.at([u, 0, 0], 0, () => wallRun(k, a - u, FH, M.compound, M.cap, 2.6, M.compoundFeature, M.gate)); u = b; }
  k.at([u, 0, 0], 0, () => wallRun(k, W - u, FH, M.compound, M.cap, 2.6, M.compoundFeature, M.gate));
  // gate pillars (bigger), lights, nameplate
  const GP = 0.46, GH = 1.95;
  for (const gu of [g0 - x0 - 0.23, g1 - x0 + 0.23]) {
    pillar(k, gu, GH, GP, M.compound, M.cap, M.compoundFeature);
    k.at([gu, 0, -WT / 2 + GP / 2], 0, () => wallLight(k, 0, 1.55, "metal.black"));
  }
  k.at([g1 - x0 + 0.23, 0, -WT / 2 + 0.23], 0, () => nameplate(k, 0, 1.15));
  slidingGate(k, g0 - x0, g1 - x0, 1.75, M.gate, 0.32, M.gate === "wood.teak" ? "slots" : "jaali");
  if (wk !== undefined) {
    const a = wk - x0 - 0.5, b = wk - x0 + 0.5;
    for (const gu of [a - 0.17, b + 0.17]) pillar(k, gu, GH - 0.1, 0.34, M.compound, M.cap, M.compoundFeature);
    // wicket leaf (hinged, ajar)
    k.at([a, 0, -WT / 2], -0.5, () => {
      k.span(M.gate, [0, 0.08, -0.02], [0.98, 0.14, 0.02]);
      k.span(M.gate, [0, 1.54, -0.02], [0.98, 1.6, 0.02]);
      k.span(M.gate, [0, 0.08, -0.02], [0.05, 1.6, 0.02]);
      k.span(M.gate, [0.93, 0.08, -0.02], [0.98, 1.6, 0.02]);
      for (let u = 0.13; u < 0.9; u += 0.1) k.span(M.gate, [u - 0.015, 0.14, -0.015], [u + 0.015, 1.54, 0.015]);
    });
  }
  k.pop();
  // sides & rear (or front-style when facing a side road)
  const sideRun = (origin: V3, n: "+x" | "-x" | "-z", len: number, road: boolean) => {
    k.push(faceFrame(origin, n));
    wallRun(k, len, road ? FH : SH, M.compound, M.cap, road ? 2.6 : 3.0, road ? M.compoundFeature : undefined, road ? M.gate : undefined);
    k.pop();
  };
  sideRun([x1, 0, z1 - WT], "+x", D - WT, C.sideRoad === 1);
  sideRun([x0, 0, z0], "-x", D - WT, C.sideRoad === -1);
  sideRun([x1 - WT, 0, z0], "-z", W - 2 * WT, false);
}

/* ---------------- road & context ---------------- */
export interface ContextSpec {
  W: number; D: number; roadM: number; sideRoad: -1 | 0 | 1;
  /** neighbour houses (false keeps the street empty) */
  neighbours?: boolean;
  seed: number;
}
export const FOOTPATH = 1.5, KERB = 0.15;

/**
 * Street cross-section inside the road's right of way, from the plot boundary outwards:
 * footpath | lawn verge (street trees) | kerb | carriageway | kerb | verge | footpath.
 * The asphalt is the layout's carriageway (~62% of the road width, 5.5–8 m) so the street reads calm and green.
 */
export function streetSection(roadM: number) {
  const cw = Math.min(8, Math.max(5.5, roadM * 0.62));
  const verge = Math.max(0.6, (roadM - cw) / 2);
  const half = FOOTPATH + verge + KERB;
  return { cw, verge, half, row: 2 * half + cw };
}

/* the context is an "architectural model": warm off-white massing, soft sage trees; the hero is in full colour */
const MODEL: Mref[] = [{ id: "paint.white", tint: "#F3EDE3" }, { id: "paint.white", tint: "#EFE9DF" }, { id: "paint.white", tint: "#F5F1E9" }];
const MODEL_TRIM: Mref = { id: "paint.white", tint: "#E3DCD0" };
const MODEL_ROOF: Mref = { id: "paint.white", tint: "#DFD9CF" };
const MODEL_PAVE: Mref = { id: "paver.grey", tint: "#F2E9DA" };
const FOOT_PAVE: Mref = { id: "paver.grey", tint: "#F6EEE2" };
const TREE: Mref[] = [{ id: "paint.white", tint: "#6C8A5B" }, { id: "paint.white", tint: "#779466" }, { id: "paint.white", tint: "#829E70" }];
const TREE_FAR: Mref[] = [{ id: "paint.white", tint: "#93AE8C" }, { id: "paint.white", tint: "#9DB697" }, { id: "paint.white", tint: "#88A584" }];

const BLOB_LO = new THREE.IcosahedronGeometry(1, 1);
const BLOB_HI = new THREE.IcosahedronGeometry(1, 2);

/** a soft "model" tree: slim trunk + 3 overlapping canopy blobs (≈ 300 tris far, ≈ 1k near) */
export function modelTree(k: Kit, x: number, z: number, h: number, r: () => number, tone: Mref, near = false, y = 0) {
  const geo = near ? BLOB_HI : BLOB_LO;
  k.cyl("bark", [x, y, z], Math.max(0.08, h * 0.022), h * 0.55, { seg: 7, ratio: 0.7 });
  const cr = h * (0.25 + r() * 0.04);
  const cy = y + h - cr * 0.9;
  const blob = (dx: number, dy: number, dz: number, s: number) => {
    const T = new THREE.Matrix4().compose(new THREE.Vector3(x + dx, cy + dy, z + dz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r() * 6, 0)), new THREE.Vector3(s, s * 0.78, s));
    k.geo(tone, geo, T);
  };
  // a cloud-like crown: a core and four lobes around and below it
  blob(0, cr * 0.1, 0, cr * 0.78);
  const a = r() * Math.PI * 2, n = near ? 6 : 3;
  for (let i = 0; i < n; i++) {
    const t = a + (i / n) * Math.PI * 2 + r() * 0.5;
    const out = near ? 0.66 + r() * 0.12 : 0.62;
    blob(Math.cos(t) * cr * out, cr * (near ? (i % 2 ? 0.15 : -0.3) : -0.25) + (r() - 0.5) * cr * 0.15, Math.sin(t) * cr * out, cr * (near ? 0.42 + r() * 0.14 : 0.58 + r() * 0.12));
  }
}

/** a far tree mass: wide, low, overlapping canopy blobs sitting on the ground (no trunk), for the horizon band */
function treeBand(k: Kit, x: number, z: number, h: number, r: () => number, tone: Mref) {
  for (let i = 0; i < 3; i++) {
    const s = h * (0.42 + r() * 0.18);
    const T = new THREE.Matrix4().compose(new THREE.Vector3(x + (i - 1) * h * 0.45 + r(), h - s * 0.8 - (i === 1 ? 0 : h * 0.15), z + (r() - 0.5) * 2), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r() * 6, 0)), new THREE.Vector3(s * 1.15, s * 0.85, s));
    k.geo(tone, BLOB_LO, T, { cast: false });
  }
}

/** ground, street (footpaths, verges, trees), the park across the road, neighbours and a soft tree-line horizon */
export function context(k: Kit, S: ContextSpec) {
  const { W, D, roadM, sideRoad } = S;
  const EXT = 70;
  const st = streetSection(roadM);
  const { cw, verge, half, row } = st;
  const ma = D / 2, mb = D / 2 + row; // main road right of way (z)
  // side road right of way (x) for corner plots
  const sa = sideRoad > 0 ? W / 2 : -W / 2 - row, sb = sa + row;
  const tr = rng(S.seed + 17);

  // ground (lawn) everywhere outside the rights of way
  const groundZ = (z0: number, z1: number) => {
    if (!sideRoad) k.plane("grass.lawn", -EXT, z0, EXT, z1, -0.02);
    else { k.plane("grass.lawn", -EXT, z0, sa, z1, -0.02); k.plane("grass.lawn", sb, z0, EXT, z1, -0.02); }
  };
  groundZ(-EXT, ma); groundZ(mb, EXT);

  // run a band along x, cut at the side road's right of way
  const runX = (fn: (a: number, b: number) => void) => {
    if (!sideRoad) return fn(-EXT, EXT);
    fn(-EXT, sa); fn(sb, EXT);
  };
  // one side of a street: bands at offsets [o0,o1] from the plot-side edge of the right of way
  type Band = [number, number, "foot" | "verge" | "kerb"];
  const bandsFrom = (o: number, dir: 1 | -1): Band[] => {
    const f = (a: number, b: number) => (dir > 0 ? [o + a, o + b] : [o + row - b, o + row - a]) as [number, number];
    return [[...f(0, FOOTPATH), "foot"], [...f(FOOTPATH, FOOTPATH + verge), "verge"], [...f(FOOTPATH + verge, half), "kerb"]] as Band[];
  };
  const bandBox = (kind: Band[2], x0: number, x1: number, z0: number, z1: number) => {
    if (kind === "foot") k.span(FOOT_PAVE, [x0, -0.02, z0], [x1, 0.1, z1], { cast: false });
    else if (kind === "verge") {
      k.span("soil", [x0, -0.02, z0], [x1, 0.07, z1], { cast: false });
      k.plane("grass.lawn", x0, z0, x1, z1, 0.08);
    } else k.span("kerb", [x0, -0.05, z0], [x1, 0.15, z1], { c: 0.01, cast: false });
  };
  // main road: both sides' bands + carriageway + centre dashes
  for (const [a, b, kind] of [...bandsFrom(ma, 1), ...bandsFrom(ma, -1)]) runX((x0, x1) => bandBox(kind, x0, x1, a, b));
  const c0 = ma + half, c1 = c0 + cw;
  k.plane("asphalt", -EXT, c0, EXT, c1, -0.05);
  for (let x = -EXT + 1; x < EXT - 3; x += 7) {
    if (sideRoad && x + 3 > sa && x < sb) continue;
    k.plane("paint.white", x, (c0 + c1) / 2 - 0.05, x + 2.5, (c0 + c1) / 2 + 0.05, -0.045);
  }
  if (sideRoad) {
    const s0 = sa + half, s1 = s0 + cw;
    for (const [a, b, kind] of [...bandsFrom(sa, 1), ...bandsFrom(sa, -1)]) {
      bandBox(kind, a, b, -EXT, ma);
      bandBox(kind, a, b, mb, EXT);
    }
    k.plane("asphalt", s0, -EXT, s1, c0 - 0.001, -0.0505);
    k.plane("asphalt", s0, c1 + 0.001, s1, EXT, -0.0505);
    for (let z = -EXT + 1; z < ma - 3; z += 7) k.plane("paint.white", (s0 + s1) / 2 - 0.05, z, (s0 + s1) / 2 + 0.05, z + 2.5, -0.045);
    // the junction: paved corners outside the two carriageways
    for (const [x0, x1] of [[sa, s0], [s1, sb]]) for (const [z0, z1] of [[ma, c0], [c1, mb]]) k.span(FOOT_PAVE, [x0, -0.02, z0], [x1, 0.1, z1], { cast: false });
  }

  // street trees on the plot-side verge, a regular rhythm that keeps the hero frontage clear: a slender library
  // ashoka flanks the plot (not on the camera side), soft model trees continue along the street
  const vz = ma + FOOTPATH + verge / 2;
  const clearOf = (x: number) => !sideRoad || x < sa - 1.5 || x > sb + 1.5;
  // the hero camera stands on the side road's side (corner plots) or +x: no flank tree in its line of sight
  const camSide = sideRoad || 1;
  for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) {
    const x = sx * (W / 2 + 2.4 + i * 8.5);
    if (!clearOf(x) || (i === 0 && sx === camSide)) continue;
    if (i === 0) k.prop("ashoka", [x, 0.08, vz], tr() * 6, 0.95 + tr() * 0.1);
    else modelTree(k, x, vz, 6.5 + tr() * 1.5, tr, TREE[Math.floor(tr() * TREE.length)], i < 3, 0.08);
    k.treeSpots.push([x, 0.08, vz]);
  }
  // the far verge: model trees, clear of the hero's foreground and the front-elevation corridor
  const vzFar = mb - FOOTPATH - verge / 2;
  // the hero camera stands over the far footpath / the park edge on its side: keep that wedge open
  const heroClear = (x: number, near: number, far: number) => (x * camSide > 0 ? Math.abs(x) < W / 2 + far : Math.abs(x) < W / 2 + near);
  for (let x = -EXT + 8 + tr() * 3; x < EXT - 8; x += 8 + tr() * 2) {
    if (heroClear(x, 14, 30) || !clearOf(x) || Math.abs(x) > 48) continue;
    modelTree(k, x, vzFar, 6 + tr() * 1.5, tr, TREE[Math.floor(tr() * TREE.length)], false, 0.08);
  }
  if (sideRoad) {
    // side-road verge trees (plot side), skipping the junction
    const vx = sa + (sideRoad > 0 ? FOOTPATH + verge / 2 : row - FOOTPATH - verge / 2);
    for (let z = ma - 4, i = 0; z > -EXT + 6; z -= 9, i++) {
      if (i === 0) k.prop("neem", [vx, 0.08, z], tr() * 6, 0.95);
      else modelTree(k, vx, z, 6.5 + tr() * 1.5, tr, TREE[Math.floor(tr() * TREE.length)], i < 2, 0.08);
    }
  }

  // two parked two-wheelers at the kerb in front of the neighbours
  const kz = ma + FOOTPATH + verge + KERB + 0.55;
  for (const [x, rot] of [[-(W * 1.05), 0.5], [W * 1.55 + 1.2, -0.45]] as [number, number][]) if (clearOf(x)) k.prop("scooter", [x, -0.05, kz], rot, 1);

  // across the main road: the layout park (low wall + railing, hedge, lawn, a path loop, tree clumps away from the front-elevation corridor)
  const pz0 = mb, pz1 = pz0 + 28;
  const pr = rng(S.seed + 99);
  runX((a, b) => {
    a += 0.2; b -= 0.2;
    k.plane("grass.lawn", a, pz0 + 0.3, b, pz1, 0.004);
    k.span(MODEL[0], [a, 0, pz0 + 0.05], [b, 0.55, pz0 + 0.25]);
    k.span(MODEL_TRIM, [a, 0.55, pz0], [b, 0.61, pz0 + 0.3], { c: 0.008 });
    for (let x = a + 0.1; x < b - 0.1; x += 2.5) k.span("metal.black", [x, 0.61, pz0 + 0.13], [x + 0.04, 1.15, pz0 + 0.17]);
    k.span("metal.black", [a, 1.11, pz0 + 0.12], [b, 1.15, pz0 + 0.18]);
    // park hedge; opposite the plot it drops to a low flowering border so the front elevation looks over it
    const cx0 = -W / 2 - 4, cx1 = W / 2 + 4;
    if (b <= cx0 || a >= cx1) hedge(k, [a + 0.2, 0, pz0 + 0.5], [b - 0.2, 0, pz0 + 1.2], 0.9);
    else {
      if (cx0 - a > 0.5) hedge(k, [a + 0.2, 0, pz0 + 0.5], [cx0, 0, pz0 + 1.2], 0.9);
      if (b - cx1 > 0.5) hedge(k, [cx1, 0, pz0 + 0.5], [b - 0.2, 0, pz0 + 1.2], 0.9);
      const l0 = Math.max(a + 0.2, cx0), l1 = Math.min(b - 0.2, cx1);
      hedge(k, [l0, 0, pz0 + 0.55], [l1, 0, pz0 + 1.15], 0.4);
    }
    k.span(MODEL_PAVE, [a, -0.01, pz0 + 6], [b, 0.025, pz0 + 7.6], { cast: false });
    for (let x = a + 3; x < b - 3; x += 6 + pr() * 4) {
      if (heroClear(x, 8, 30) || Math.abs(x) > 48) continue;
      const z = pz0 + 9 + pr() * 12;
      modelTree(k, x, z, 7 + pr() * 3, pr, TREE[Math.floor(pr() * TREE.length)]);
      if (pr() < 0.5) modelTree(k, x + 2.5, z + 3 + pr() * 2, 6 + pr() * 2, pr, TREE[Math.floor(pr() * TREE.length)]);
      if (pr() < 0.6) shrub(k, x - 1.5, 0, pz0 + 3 + pr() * 1.5, 1.1 + pr() * 0.6, pr);
    }
  });
  // distant soft tree-line closing the horizon (beyond the park, behind the rear lots, past the street ends)
  const lineZ = (z: number, dz: number) => {
    for (let x = -EXT - 4; x < EXT + 4; x += 9 + tr() * 4) treeBand(k, x, z + dz * tr(), 7 + tr() * 4, tr, TREE_FAR[Math.floor(tr() * TREE_FAR.length)]);
  };
  lineZ(pz1 + 4, 8);
  lineZ(-1.5 * D - 14, -10);
  for (const sx of [-1, 1]) {
    const x0 = sx * (2.5 * W + 8);
    for (let z = -1.5 * D - 6; z < ma - 1; z += 7 + tr() * 4) {
      if (sideRoad && (x0 > sa - 4 && x0 < sb + 4)) continue;
      treeBand(k, x0 + sx * tr() * 5, z, 6 + tr() * 4, tr, TREE_FAR[Math.floor(tr() * TREE_FAR.length)]);
    }
  }

  if (S.neighbours === false) return;
  const r = rng(S.seed);
  const front = Math.max(3.5, Math.min(5, D * 0.22));
  for (const ix of [-2, -1, 1, 2]) {
    const x = ix * W;
    if (sideRoad && Math.sign(x) === sideRoad) continue;
    // the lots either side stay single-storey and set back, so the hero reads first
    neighbour(k, x, 0, W, D, 1, r, Math.abs(ix) === 1 ? 1 : 2, front + (ix === camSide ? 2.6 : Math.abs(ix) === 1 ? 0.8 : 0), Math.abs(ix) === 1);
  }
  for (const ix of [-2, -1, 0, 1, 2]) {
    const x = ix * W;
    if (sideRoad && Math.sign(x) === sideRoad && ix !== 0) continue;
    neighbour(k, x, -D, W, D, -1, r, ix === 0 ? 1 : 2, front);
  }
  if (sideRoad) neighbour(k, sideRoad > 0 ? sb + W / 2 : sa - W / 2, 0, W, D, 1, r, 1, front + 0.8);
}

/**
 * A soft "architectural model" neighbour: warm off-white massing (upper floor set back to a terrace),
 * simple punched windows with trim and chajjas, a lawn front yard with a low wall, hedge and a model tree.
 * face: +1 = front on +z (main road), -1 = front on -z (the rear lots face the next street).
 */
function neighbour(k: Kit, cx: number, cz: number, W: number, D: number, face: 1 | -1, r: () => number, floors: 1 | 2, front: number, near = false) {
  const tone = MODEL[Math.floor(r() * MODEL.length)];
  const sb = 1.3, rear = 1.6;
  const hw = W - 2 * sb - r() * 0.6;
  const hd = Math.min(D - front - rear, 10.5 + r() * 2.5);
  const hx = cx + (r() - 0.5) * 0.5;
  const zf = cz + face * D / 2; // lot frontage line
  const zh = zf - face * front; // house front face
  const R: Rect = face > 0 ? { x0: hx - hw / 2, x1: hx + hw / 2, z0: zh - hd, z1: zh } : { x0: hx - hw / 2, x1: hx + hw / 2, z0: zh, z1: zh + hd };
  // lot: lawn, a paved drive to the house
  k.plane("grass.lawn", cx - W / 2 + 0.12, cz - D / 2 + 0.12, cx + W / 2 - 0.12, cz + D / 2 - 0.12, 0.012);
  const driveRight = r() < 0.5;
  const gx = driveRight ? R.x1 - 1.5 : R.x0 + 1.5;
  k.span(MODEL_PAVE, [gx - 1.35, 0, Math.min(zf, zh)], [gx + 1.35, 0.03, Math.max(zf, zh)], { cast: false });
  // low front wall with a gate gap, a hedge just behind it showing over the top
  const wz = zf - face * 0.12;
  for (const [a, b] of [[cx - W / 2, gx - 1.5], [gx + 1.5, cx + W / 2]]) {
    if (b - a < 0.3) continue;
    k.span(tone, [a, 0, wz - 0.1], [b, 0.85, wz + 0.1]);
    k.span(MODEL_TRIM, [a, 0.85, wz - 0.13], [b, 0.91, wz + 0.13]);
    if (b - a > 1.2) hedge(k, [a + 0.25, 0, wz - face * 0.75], [b - 0.25, 0, wz - face * 0.25], 1.15);
  }
  // party hedges along the lot sides (front yard only)
  for (const sx of [-1, 1]) {
    const x = cx + sx * (W / 2 - 0.35);
    hedge(k, [x - 0.25, 0, Math.min(zf, zh) + 0.2], [x + 0.25, 0, Math.max(zf, zh) - 0.2], 1.0);
  }
  // massing
  const H1 = DIM.plinth + DIM.floor;
  k.span(MODEL_TRIM, [R.x0 - 0.05, 0, R.z0 - 0.05], [R.x1 + 0.05, DIM.plinth, R.z1 + 0.05]);
  k.span(tone, [R.x0, DIM.plinth, R.z0], [R.x1, H1, R.z1]);
  let top = H1;
  let R2: Rect | null = null;
  if (floors === 2) {
    // first floor set back from the front (a terrace) and pulled in on one side
    const back = 2.2 + r() * 1.4, pull = r() < 0.5 ? hw * 0.22 : 0;
    R2 = face > 0 ? { x0: R.x0 + (driveRight ? 0 : pull), x1: R.x1 - (driveRight ? pull : 0), z0: R.z0, z1: R.z1 - back }
      : { x0: R.x0 + (driveRight ? 0 : pull), x1: R.x1 - (driveRight ? pull : 0), z0: R.z0 + back, z1: R.z1 };
    k.span(MODEL_TRIM, [R.x0 - 0.08, H1 - 0.16, R.z0 - 0.08], [R.x1 + 0.08, H1 + 0.02, R.z1 + 0.08]);
    k.span(tone, [R2.x0, H1, R2.z0], [R2.x1, H1 + DIM.floor, R2.z1]);
    ring(k, tone, R, H1, 0.95, 0.15);
    top = H1 + DIM.floor;
  }
  const RT = R2 ?? R;
  ring(k, tone, RT, top, 0.9, 0.15);
  k.span(MODEL_TRIM, [RT.x0 - 0.03, top + 0.9, RT.z0 - 0.03], [RT.x1 + 0.03, top + 0.95, RT.z0 + 0.15]);
  k.span(MODEL_TRIM, [RT.x0 - 0.03, top + 0.9, RT.z1 - 0.15], [RT.x1 + 0.03, top + 0.95, RT.z1 + 0.03]);
  k.plane(MODEL_ROOF, RT.x0 + 0.15, RT.z0 + 0.15, RT.x1 - 0.15, RT.z1 - 0.15, top + 0.01);
  if (R2) k.plane(MODEL_ROOF, R.x0 + 0.15, R.z0 + 0.15, R.x1 - 0.15, R.z1 - 0.15, H1 + 0.01);
  // punched windows: tinted glass inset, a trim surround and a slim chajja
  const win = (rect: Rect, y0: number) => {
    const faces: [V3, "+x" | "-x" | "+z" | "-z", number][] = [
      [[rect.x0, 0, rect.z1], "+z", rect.x1 - rect.x0], [[rect.x1, 0, rect.z0], "-z", rect.x1 - rect.x0],
      [[rect.x1, 0, rect.z1], "+x", rect.z1 - rect.z0], [[rect.x0, 0, rect.z0], "-x", rect.z1 - rect.z0],
    ];
    for (const [o, n, len] of faces) {
      k.push(faceFrame(o, n));
      const nW = Math.max(1, Math.floor(len / 3.8));
      for (let i = 0; i < nW; i++) {
        const ww = 1.3 + Math.round(r()) * 0.4;
        const u = (len * (i + 0.5)) / nW - ww / 2;
        k.span(MODEL_TRIM, [u - 0.1, y0 + 0.8, 0], [u + ww + 0.1, y0 + 2.2, 0.04], { cast: false });
        k.span("glass.tinted", [u, y0 + 0.9, 0.04], [u + ww, y0 + 2.1, 0.045], { cast: false });
        k.span(MODEL_TRIM, [u - 0.25, y0 + 2.28, 0], [u + ww + 0.25, y0 + 2.36, 0.5]);
      }
      k.pop();
    }
  };
  win(R, DIM.plinth);
  if (R2) win(R2, H1);
  // greenery in front: a model tree in the yard + soft shrubs by the house
  const tx = driveRight ? R.x0 + 1.4 : R.x1 - 1.4;
  modelTree(k, tx, (zf + zh) / 2 - face * 0.3, 5.2 + r() * 1.6, r, TREE[Math.floor(r() * TREE.length)], near);
  for (const s of [0.3, 0.62]) shrub(k, R.x0 + (R.x1 - R.x0) * s, 0, zh + face * 0.6, 0.9 + r() * 0.4, r);
}

/* ---------------- empty plot props ---------------- */
/** survey peg: timber stake with a painted tip */
export function peg(k: Kit, x: number, z: number) {
  k.box("wood.teak", [x, 0, z], [0.05, 0.55, 0.05]);
  k.box("paint.terracotta", [x, 0.55, z], [0.055, 0.08, 0.055]);
}
/** boundary stone: concrete marker, painted */
export function boundaryStone(k: Kit, x: number, z: number) {
  k.box("concrete.exposed", [x, 0, z], [0.18, 0.55, 0.18], { c: 0.015 });
  k.box("paint.white", [x, 0.55, z], [0.185, 0.1, 0.185], { c: 0.01 });
  k.box("paint.terracotta", [x, 0.65, z], [0.185, 0.05, 0.185], { c: 0.008 });
}
/** survey string line between two pegs at height y */
export function stringLine(k: Kit, a: [number, number], b: [number, number], y = 0.42) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const rot = Math.atan2(b[0] - a[0], b[1] - a[1]);
  k.box("paint.white", [(a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2], [0.008, 0.008, len], { rotY: rot, cast: false });
}
