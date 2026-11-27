/**
 * Site and context kit (spec §4): compound walls, gates, paving, lawns, planters, lights, road,
 * footpath, neighbours and the empty-plot survey props. World frame: plot centred at the origin,
 * +Z = main road, ground at y = 0.
 */
import * as THREE from "three";
import { faceFrame, type Kit, type Mref, type V3 } from "@/lib/scene/arch/kit";
import { DIM, hipRoof, ring, wallLight, type Rect } from "@/lib/scene/arch/elements";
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
  /** neighbour houses (false on the empty-plot template keeps it calm) */
  neighbours?: boolean;
  seed: number;
}
export const FOOTPATH = 1.5, KERB = 0.15;

/** ground, roads with kerbs, footpaths, markings, neighbours */
export function context(k: Kit, S: ContextSpec) {
  const { W, D, roadM, sideRoad } = S;
  const EXT = 70;
  const fz0 = D / 2, fz1 = D / 2 + FOOTPATH, rz0 = fz1 + KERB, rz1 = rz0 + roadM;
  // side road x-range (corner plots)
  const sx0 = sideRoad ? (sideRoad > 0 ? W / 2 + FOOTPATH + KERB : -W / 2 - FOOTPATH - KERB - roadM) : 0;
  const sx1 = sideRoad ? sx0 + roadM : 0;
  // ground (earth) under everything except the roads
  for (const [z0, z1] of [[-EXT, rz0 - 0.01], [rz1 + 0.01, EXT]]) {
    if (!sideRoad) k.plane("plaster.texture", -EXT, z0, EXT, z1, -0.02);
    else { k.plane("plaster.texture", -EXT, z0, sx0 - 0.01, z1, -0.02); k.plane("plaster.texture", sx1 + 0.01, z0, EXT, z1, -0.02); }
  }
  // main road
  k.plane("asphalt", -EXT, rz0, EXT, rz1, -0.05);
  const runX = (a: number, b: number, fn: (a: number, b: number) => void) => {
    if (!sideRoad) return fn(a, b);
    const c0 = sx0 - FOOTPATH - KERB, c1 = sx1 + FOOTPATH + KERB;
    if (a < c0) fn(a, Math.min(b, c0));
    if (b > c1) fn(Math.max(a, c1), b);
  };
  // footpaths both sides + kerbs
  for (const [p0, p1, kz0, kz1] of [[fz0, fz1, fz1, rz0], [rz1 + KERB, rz1 + KERB + FOOTPATH, rz1, rz1 + KERB]] as [number, number, number, number][]) {
    runX(-EXT, EXT, (a, b) => {
      k.span("paver.grey", [a, -0.02, p0], [b, 0.1, p1], { cast: false });
      k.span("kerb", [a, -0.05, kz0], [b, 0.15, kz1], { c: 0.01, cast: false });
    });
  }
  // centre dashes + edge lines
  for (let x = -EXT + 1; x < EXT - 3; x += 6) {
    if (sideRoad && x + 3 > sx0 - 1 && x < sx1 + 1) continue;
    k.plane("paint.white", x, (rz0 + rz1) / 2 - 0.06, x + 3, (rz0 + rz1) / 2 + 0.06, -0.045);
  }
  runX(-EXT, EXT, (a, b) => { k.plane("paint.white", a, rz0 + 0.25, b, rz0 + 0.35, -0.045); k.plane("paint.white", a, rz1 - 0.35, b, rz1 - 0.25, -0.045); });
  if (sideRoad) {
    k.plane("asphalt", sx0, -EXT, sx1, rz0 - 0.001, -0.05);
    k.plane("asphalt", sx0, rz1 + 0.001, sx1, EXT, -0.05);
    // footpaths + kerbs along the side road, both sides, on both sides of the main road
    for (const [za, zb] of [[-EXT, rz0], [rz1, EXT]]) {
      for (const [a, b] of [[sx0 - KERB - FOOTPATH, sx0 - KERB], [sx1 + KERB, sx1 + KERB + FOOTPATH]]) k.span("paver.grey", [a, -0.02, za], [b, 0.1, zb], { cast: false });
      for (const [a, b] of [[sx0 - KERB, sx0], [sx1, sx1 + KERB]]) k.span("kerb", [a, -0.05, za], [b, 0.15, zb], { c: 0.01, cast: false });
    }
    for (let z = -EXT + 1; z < rz0 - 3; z += 6) k.plane("paint.white", (sx0 + sx1) / 2 - 0.06, z, (sx0 + sx1) / 2 + 0.06, z + 3, -0.045);
  }
  // street-tree hooks along the front footpath (library agent places trees here)
  for (const x of [-W / 2 - 4.5, W / 2 + 4.5, -W * 1.5 - 4, W * 1.5 + 4]) if (!sideRoad || x * sideRoad < W / 2) k.treeSpots.push([x, 0.1, (fz0 + fz1) / 2]);

  // across the main road: a layout park (lawn, hedge behind a low railing wall, shrubs) instead of bare ground
  const pz0 = rz1 + KERB + FOOTPATH, pz1 = pz0 + 24;
  const pr = rng(S.seed + 99);
  runX(-EXT + 4, EXT - 4, (a, b) => {
    k.plane("grass.lawn", a, pz0 + 0.3, b, pz1, 0.004);
    k.span("plaster.texture", [a, 0, pz0 + 0.05], [b, 0.6, pz0 + 0.25]);
    k.span("concrete.exposed", [a, 0.6, pz0], [b, 0.66, pz0 + 0.3], { c: 0.008 });
    for (let x = a + 0.1; x < b - 0.1; x += 2.5) k.span("metal.black", [x, 0.66, pz0 + 0.13], [x + 0.04, 1.3, pz0 + 0.17]);
    k.span("metal.black", [a, 1.26, pz0 + 0.12], [b, 1.3, pz0 + 0.18]);
    hedge(k, [a + 0.2, 0, pz0 + 0.5], [b - 0.2, 0, pz0 + 1.2], 1.0);
    for (let x = a + 3; x < b - 3; x += 7 + pr() * 4) {
      shrub(k, x, 0, pz0 + 3 + pr() * 4, 1.2 + pr() * 0.8, pr);
      k.treeSpots.push([x + 2, 0, pz0 + 4 + pr() * 6]);
    }
    // a walking path through the park
    k.span("paver.grey", [a, -0.01, pz0 + 9], [b, 0.02, pz0 + 10.6], { cast: false });
  });

  if (S.neighbours === false) return;
  const r = rng(S.seed);
  const lots: [number, number, boolean][] = []; // centre x, centre z, faces main road
  for (const ix of [-2, -1, 1, 2]) lots.push([ix * W, 0, true]);
  for (const ix of [-2, -1, 0, 1, 2]) lots.push([ix * W, -D, false]);
  for (const [x, z, front] of lots) {
    if (sideRoad && Math.sign(x) === sideRoad) continue;
    // the lots either side stay calm (flat roofs; the camera-side one single-storey) so the subject reads first
    neighbour(k, x, z, W, D, front, r, z === 0 && Math.abs(x) <= W + 0.01 ? (x > 0 ? 1 : 2) : undefined);
  }
  if (sideRoad) {
    // across the side road: one lot facing it
    const x = sideRoad * (W / 2 + FOOTPATH * 2 + KERB * 2 + roadM + W / 2);
    neighbour(k, x, 0, W, D, true, r);
  }
}

/** a soft, neutral neighbour house: plot paving, compound wall, G+1/G+2 mass with windows, parapet */
function neighbour(k: Kit, cx: number, cz: number, W: number, D: number, roadFront: boolean, r: () => number, maxFloors?: number) {
  const paints: Mref[] = ["paint.warmWhite", "paint.greige", "plaster.texture", "paint.white"];
  const wall = paints[Math.floor(r() * paints.length)];
  const floors = Math.min(maxFloors ?? 2, r() < 0.3 ? 1 : 2);
  const sb = 1.2, front = 2.6, rear = 1.2;
  const hw = W - 2 * sb - r() * 0.8, hd = D - front - rear - r() * 1.5;
  const hx = cx + (r() - 0.5) * 0.6;
  const hz = cz + (D / 2 - front - hd / 2);
  const R: Rect = { x0: hx - hw / 2, x1: hx + hw / 2, z0: hz - hd / 2, z1: hz + hd / 2 };
  k.span("concrete.exposed", [cx - W / 2 + 0.1, -0.02, cz - D / 2 + 0.1], [cx + W / 2 - 0.1, 0.02, cz + D / 2 - 0.1], { cast: false });
  if (roadFront) {
    const zf = cz + D / 2 - 0.1;
    const gx = cx + (r() - 0.5) * W * 0.3;
    k.span(wall, [cx - W / 2, 0, zf - 0.1], [gx - 1.6, 1.5, zf + 0.1]);
    k.span(wall, [gx + 1.6, 0, zf - 0.1], [cx + W / 2, 1.5, zf + 0.1]);
    // bar gate (light, see-through) + a couple of shrubs behind the wall
    k.span("metal.black", [gx - 1.6, 0.06, zf - 0.03], [gx + 1.6, 0.12, zf + 0.03]);
    k.span("metal.black", [gx - 1.6, 1.38, zf - 0.03], [gx + 1.6, 1.44, zf + 0.03]);
    for (let x = gx - 1.5; x < gx + 1.55; x += 0.16) k.span("metal.black", [x - 0.012, 0.12, zf - 0.012], [x + 0.012, 1.38, zf + 0.012], { cast: false });
    for (const sx of [-1, 1]) if (Math.abs(gx + sx * 2.6 - cx) < W / 2 - 0.8) shrub(k, gx + sx * 2.6, 0, zf - 0.9, 0.9 + r() * 0.4, r);
  }
  const H = 0.45 + floors * DIM.floor;
  const sloped = maxFloors === undefined && r() < 0.3;
  k.span("concrete.exposed", [R.x0 - 0.05, 0, R.z0 - 0.05], [R.x1 + 0.05, 0.45, R.z1 + 0.05]);
  k.span(wall, [R.x0, 0.45, R.z0], [R.x1, H, R.z1]);
  for (let f = 1; f <= floors; f++) {
    const y = 0.45 + f * DIM.floor - 0.15;
    k.span("paint.white", [R.x0 - 0.06, y, R.z0 - 0.06], [R.x1 + 0.06, y + 0.18, R.z1 + 0.06]);
  }
  if (sloped) {
    k.span("paint.white", [R.x0 - 0.02, H - 0.15, R.z0 - 0.02], [R.x1 + 0.02, H, R.z1 + 0.02]);
    hipRoof(k, R, H, { tile: "roof.mangalore", fascia: "paint.white", soffit: "paint.white", pitchDeg: 24, overhang: 0.6 });
  } else {
    ring(k, wall, R, H, 0.95, 0.15);
    k.plane("roof.membrane", R.x0 + 0.15, R.z0 + 0.15, R.x1 - 0.15, R.z1 - 0.15, H + 0.01);
  }
  // simple windows on every face: recessed dark glass + frame + sill + chajja (no holes, cheap)
  const faces: [V3, "+x" | "-x" | "+z" | "-z", number][] = [
    [[R.x0, 0, R.z1], "+z", hw], [[R.x1, 0, R.z0], "-z", hw], [[R.x1, 0, R.z1], "+x", hd], [[R.x0, 0, R.z0], "-x", hd],
  ];
  for (const [o, n, len] of faces) {
    k.push(faceFrame(o, n));
    for (let f = 0; f < floors; f++) {
      const y0 = 0.45 + f * DIM.floor;
      const nW = Math.max(1, Math.floor(len / 3.6));
      for (let i = 0; i < nW; i++) {
        const ww = 1.2 + Math.round(r()) * 0.3;
        const u = (len * (i + 0.5)) / nW - ww / 2;
        k.span("metal.black", [u - 0.05, y0 + 0.85, 0], [u + ww + 0.05, y0 + 2.15, 0.03], { cast: false });
        k.span("glass.tinted", [u, y0 + 0.9, 0.03], [u + ww, y0 + 2.1, 0.035], { cast: false });
        k.span("concrete.exposed", [u - 0.08, y0 + 0.82, 0], [u + ww + 0.08, y0 + 0.87, 0.08], { cast: false });
        if (f === floors - 1 || r() < 0.5) k.span("paint.white", [u - 0.15, y0 + 2.25, 0], [u + ww + 0.15, y0 + 2.33, 0.45]);
      }
    }
    k.pop();
  }
  if (!sloped && r() < 0.5) k.cyl("paint.charcoal", [R.x1 - 1, H, R.z0 + 1], 0.55, 1.1, { seg: 14 });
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
