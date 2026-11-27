/**
 * The five plot templates (spec §4), composed from the kit. Every house is authored with its car porch /
 * stilt bay on the +x side; build-plot mirrors the result when the bay sits on -x (corner plots).
 * World: plot centred at the origin, +z = road, ground y = 0, plinth top = 0.45.
 */
import * as THREE from "three";
import type { Kit, Mref } from "@/lib/scene/arch/kit";
import {
  DIM, boxFrame, cladPanel, column, fins, floorBand, gableRoof, hipRoof, jaali, leanTo, mumty, parapet, pergola, plinth, railing,
  slatPanel, solarHeater, steps, wallLight, type Rect, type RailOpts,
} from "@/lib/scene/arch/elements";
import { WALL_H, door, level, mass, onFace, slab, vent, win } from "@/lib/scene/arch/house";
import { bollard, hedge, lawn, paving, planter, rng, shrub, steppers, sumpLid } from "@/lib/scene/arch/site";
import type { ArchMats } from "@/lib/scene/arch/finish";
import type { PlotGeom } from "@/lib/scene/templates";

export interface Ctx { k: Kit; M: ArchMats; P: PlotGeom; seed: number }

const envRect = (P: PlotGeom): Rect => ({ x0: P.env.x - P.env.w / 2, x1: P.env.x + P.env.w / 2, z0: P.env.z - P.env.d / 2, z1: P.env.z + P.env.d / 2 });
const houseRect = (P: PlotGeom): Rect => ({ x0: P.house.x - P.house.w / 2, x1: P.house.x + P.house.w / 2, z0: P.house.z - P.house.d / 2, z1: P.house.z + P.house.d / 2 });

/** the plot as seen with the bay on +x (mirror of P when the bay is on -x) */
export function canonical(P: PlotGeom): { P: PlotGeom; mirrored: boolean } {
  if (P.bay.x0 + P.bay.x1 >= 2 * P.env.x) return { P, mirrored: false };
  return {
    mirrored: true,
    P: {
      ...P,
      sideRoad: (-P.sideRoad) as -1 | 0 | 1,
      setbacks: { ...P.setbacks, left: P.setbacks.right, right: P.setbacks.left },
      env: { ...P.env, x: -P.env.x }, house: { ...P.house, x: -P.house.x },
      bay: { x0: -P.bay.x1, x1: -P.bay.x0 },
      gate: { ...P.gate, x: -P.gate.x }, wicket: P.wicket === undefined ? undefined : -P.wicket,
    },
  };
}

const railOf = (M: ArchMats): RailOpts => (M.railing.startsWith("glass.") ? { kind: "glass", infill: M.railing, rail: M.rail } : M.railing.startsWith("wood.") ? { kind: "wood", infill: M.railing, rail: M.railing } : { kind: "ms", infill: M.railing, rail: M.railing });

/* ---------------- shared landscaping ---------------- */
/** plot interior base paving (setbacks), inside the compound wall */
function siteBase(c: Ctx) {
  const { W, D } = c.P;
  paving(c.k, { x0: -W / 2 + 0.2, x1: W / 2 - 0.2, z0: -D / 2 + 0.2, z1: D / 2 - 0.2 }, c.M.walk, 0.03);
}

/** driveway from the gate back to zBack (porch / stilt), pavers + sump lid */
function driveway(c: Ctx, zBack: number, xMax: number) {
  const { P, M, k } = c;
  const gx0 = P.gate.x - P.gate.w / 2, x0 = Math.min(gx0, P.bay.x0) - 0.1;
  const r = { x0, x1: Math.min(xMax, P.W / 2 - 0.2), z0: zBack, z1: P.D / 2 - 0.2 };
  paving(k, r, M.drive, 0.045);
  // contrasting border strip
  k.span(M.sill, [r.x0 - 0.12, 0, r.z0], [r.x0, 0.05, r.z1], { cast: false });
  sumpLid(k, r.x1 - 0.65, P.D / 2 - 1.0);
  return r;
}

/** front lawn between the far side wall and the driveway, with planter along the front wall, stepping stones and bollards */
function frontGarden(c: Ctx, zHouse: number, driveX0: number, entry: { x: number; z: number } | null, opts: { hedgeSide?: boolean } = {}) {
  const { P, M, k } = c;
  const r = rng(c.seed + 7);
  const x0 = -P.W / 2 + 0.2, z1 = P.D / 2 - 0.2;
  const L = { x0: x0 + 0.05, x1: driveX0 - 0.35, z0: zHouse + 0.3, z1: z1 - 0.7 };
  if (L.x1 - L.x0 > 0.8 && L.z1 - L.z0 > 0.6) lawn(k, L, M.cap === "roof.mangalore" ? "kerb" : M.cap);
  // planter along the front compound wall (gap at the wicket)
  const wk = P.wicket;
  const segs: [number, number][] = wk !== undefined && wk < driveX0 ? [[x0, wk - 0.7], [wk + 0.7, driveX0 - 0.35]] : [[x0, driveX0 - 0.35]];
  for (const [a, b] of segs) if (b - a > 0.7) planter(k, a + 0.05, z1 - 0.6, b, z1 - 0.02, M.compound, c.seed + Math.round(a * 10));
  if (opts.hedgeSide !== false) hedge(k, [x0 + 0.02, 0, zHouse - 0.2 - Math.min(6, P.house.d * 0.6)], [x0 + 0.45, 0, zHouse - 0.2], 0.9);
  // entry path
  if (entry) {
    const from: [number, number] = wk !== undefined ? [wk, z1 - 0.3] : [driveX0 - 0.6, z1 - 0.8];
    steppers(k, from, [entry.x, entry.z], M.porch === "wood.oak.light" ? "concrete.exposed" : M.porch, 0.85);
    const n = Math.max(1, Math.floor(Math.hypot(entry.x - from[0], entry.z - from[1]) / 1.6));
    for (let i = 1; i <= n; i++) {
      const f = i / (n + 1);
      bollard(k, from[0] + (entry.x - from[0]) * f - 0.65, from[1] + (entry.z - from[1]) * f);
    }
  }
  // flowering planter along the front wall: shrubs dotted with blooms (seen over the wall from the street)
  for (const [a, b] of segs) if (b - a > 0.7) flowers(k, a + 0.2, b - 0.15, z1 - 0.5, z1 - 0.12, 0.5, r, 1.0);
  // a bougainvillea at the lawn's street corner, spilling over the compound wall
  if (L.x1 - L.x0 > 1.2) k.prop("bougainvillea", [x0 + 0.75, 0, z1 - 0.95], r() * 6, 0.85);
  // a few loose shrubs at the lawn corners, by the house a flowering bed
  if (L.x1 - L.x0 > 1.6) {
    shrub(k, L.x0 + 0.45, 0.04, L.z0 + 0.4, 0.8, r);
    shrub(k, L.x1 - 0.35, 0.04, L.z0 + 0.35, 0.6, r);
    for (let x = L.x0 + 1.0; x < L.x1 - 0.7; x += 0.55) shrub(k, x, 0.04, L.z0 + 0.32, 0.5, r);
    flowers(k, L.x0 + 0.85, L.x1 - 0.6, L.z0 + 0.15, L.z0 + 0.5, 0.1, r, 0.9);
  }
  // entrance: a pair of tall planters with clipped shrubs either side of the path
  if (entry) {
    for (const sx of [-1, 1]) {
      const px = entry.x + sx * 0.85, pz = entry.z - 0.25;
      k.cyl("paint.charcoal", [px, 0.03, pz], 0.24, 0.72, { seg: 16, ratio: 1.18 });
      k.cyl("soil", [px, 0.72, pz], 0.25, 0.03, { seg: 16, cast: false });
      k.prop("shrub", [px, 0.7, pz], r() * 6, 0.6);
    }
  }
}

/** flower clusters over a bed (x0..x1, z0..z1): small blooms in a seeded mix of pink, white and marigold */
const BLOOM = new THREE.IcosahedronGeometry(1, 0);
const BLOOMS: Mref[] = [{ id: "paint.white", tint: "#E2668C" }, { id: "paint.white", tint: "#F6F1E6" }, { id: "paint.white", tint: "#F0B53E" }, { id: "paint.white", tint: "#C8487A" }];
function flowers(k: Kit, x0: number, x1: number, z0: number, z1: number, y: number, r: () => number, density = 1) {
  const n = Math.max(3, Math.round(((x1 - x0) * (z1 - z0) * 26 + (x1 - x0) * 4) * density));
  const tone = BLOOMS[Math.floor(r() * BLOOMS.length)], alt = BLOOMS[Math.floor(r() * BLOOMS.length)];
  for (let i = 0; i < n; i++) {
    const s = 0.05 + r() * 0.04;
    const T = new THREE.Matrix4().compose(new THREE.Vector3(x0 + r() * (x1 - x0), y + 0.18 + r() * 0.22, z0 + r() * (z1 - z0)), new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 3, r() * 3, 0)), new THREE.Vector3(s, s * 0.8, s));
    k.geo(r() < 0.75 ? tone : alt, BLOOM, T, { cast: false });
  }
}

/** a terrace planter row along a parapet edge */
function terracePlanters(c: Ctx, x0: number, x1: number, z: number, y: number) {
  c.k.at([0, y, 0], 0, () => planter(c.k, x0, z - 0.45, x1, z, c.M.trim, c.seed + 31, 0.5));
}

/** OHT plastic tank on a stand (on the stair room slab) */
function ohtTank(k: Kit, x: number, y: number, z: number) {
  k.cyl("paint.charcoal", [x, y, z], 0.62, 1.15, { seg: 18 });
  for (let i = 1; i <= 3; i++) k.cyl("paint.charcoal", [x, y + i * 0.28, z], 0.635, 0.05, { seg: 18 });
  k.cyl("paint.charcoal", [x, y + 1.15, z], 0.62, 0.12, { seg: 18, ratio: 0.55 });
}

/** downlights under a soffit */
function downlights(k: Kit, x0: number, x1: number, z0: number, z1: number, y: number, pitch = 1.4) {
  for (let x = x0 + pitch / 2; x < x1; x += pitch) for (let z = z0 + pitch / 2; z < z1; z += pitch) {
    k.cyl("led.warm", [x, y - 0.012, z], 0.05, 0.012, { seg: 10 });
    k.lamps.push([x, y - 0.2, z]);
  }
}

/* =====================================================================================
 * 1. Contemporary G+1 villa: white box + teak cladding, cantilever bedroom box over the car porch,
 *    glass balcony, chajjas, sit-out, terrace pergola.
 * ===================================================================================== */
export function villaG1(c: Ctx) {
  const { k, M, P } = c;
  const E = envRect(P);
  const bx0 = P.bay.x0;
  const wA = bx0 - E.x0, pw = E.x1 - bx0;
  const porchD = Math.min(5.6, E.z1 - E.z0 - 3.5);
  const Y0 = level(0), Y1 = level(1), Y2 = level(2);
  const sit = 1.2, balc = 1.5;
  const A: Rect = { x0: E.x0, x1: bx0, z0: E.z0, z1: E.z1 - sit };
  const B: Rect = { x0: bx0, x1: E.x1, z0: E.z0, z1: E.z1 - porchD };
  const FA: Rect = { x0: E.x0, x1: bx0, z0: E.z0, z1: E.z1 - balc };
  const FB: Rect = { ...E, x0: bx0 };
  const dA = A.z1 - A.z0, dE = E.z1 - E.z0;

  siteBase(c);
  plinth(k, { ...E, x1: bx0 }, M.plinth);
  plinth(k, B, M.plinth);

  // --- ground floor
  const big = wA > 5.2;
  const doorW = big ? 1.2 : 1.05, side = big ? 0.45 : 0;
  const doorU = wA - doorW - side - 0.35;
  const sliderW = Math.max(1.4, Math.min(3.0, doorU - 0.9));
  mass(k, M, {
    r: A, y: Y0, h: WALL_H, omit: [],
    fills: [
      { side: "s", o: door(doorU, doorW + side), kind: "door", sidelight: side || undefined },
      { side: "s", o: door(0.45, sliderW), kind: "slider" },
      { side: "w", o: win(dA * 0.18, 1.5), kind: "window" },
      { side: "w", o: win(dA * 0.55, 1.2), kind: "window", win: { grill: M.frame } },
      { side: "w", o: vent(dA - 1.4), kind: "vent" },
      { side: "n", o: win(0.7, 1.2), kind: "window", win: { grill: M.frame } },
      { side: "n", o: vent(wA - 1.4), kind: "vent" },
      { side: "e", o: win(porchD - sit + 0.5 > dA - 1 ? 0.6 : porchD - sit + 0.6, 1.2), kind: "window" },
    ],
  });
  mass(k, M, {
    r: B, y: Y0, h: WALL_H, omit: ["w"],
    fills: [
      { side: "e", o: win(porchD + 0.8, 1.5), kind: "window" },
      { side: "e", o: vent(dE - 1.3), kind: "vent" },
      { side: "n", o: win(0.6, 1.0), kind: "window", win: { grill: M.frame } },
    ],
  });
  onFace(k, B, "s", Y0, () => { cladPanel(k, 0, pw, 0, WALL_H, M.feature); wallLight(k, pw / 2, 2.1); });
  // porch-facing walls: stone feature on A's east face (in the porch) and B's front
  onFace(k, A, "e", Y0, () => cladPanel(k, 0.05, Math.min(dA, porchD - sit) - 0.05, 0, WALL_H, M.feature));
  // sit-out: floor, steps, wood ceiling, lights
  k.span(M.porch, [E.x0, Y0 - 0.02, A.z1], [bx0, Y0 + 0.01, E.z1], { cast: false });
  k.at([0, 0, E.z1], 0, () => steps(k, E.x0 + wA * 0.35, bx0 - 0.15, Y0, M.porch, M.sill));
  if (wA * 0.35 > 0.9) planter(k, E.x0 + 0.05, E.z1 + 0.02, E.x0 + wA * 0.35 - 0.1, E.z1 + 0.62, M.plinth, c.seed + 11, 0.5);
  k.span(M.pergola, [E.x0, Y1 - DIM.slab - 0.03, A.z1], [bx0, Y1 - DIM.slab, E.z1], { cast: false });
  downlights(k, E.x0, bx0, A.z1, E.z1, Y1 - DIM.slab - 0.03, 1.2);
  onFace(k, A, "s", Y0, () => { wallLight(k, doorU - 0.35, 2.0); wallLight(k, doorU + doorW + side + 0.35, 2.0); });
  // porch: column, wood-slat soffit, lights
  column(k, E.x1 - 0.22, E.z1 - 0.22, 0, Y1 - DIM.slab, M.feature, "square", 0.34);
  k.span(M.pergola, [bx0, Y1 - DIM.slab - 0.03, E.z1 - porchD], [E.x1, Y1 - DIM.slab, E.z1], { cast: false });
  downlights(k, bx0, E.x1, E.z1 - porchD, E.z1, Y1 - DIM.slab - 0.03, 1.5);

  // --- first floor slab + band
  slab(k, E, Y1, M.trim);
  floorBand(k, E, Y1 - DIM.band, M.trim, 0.06);
  const fd = FA.z1 - FA.z0;
  mass(k, M, {
    r: FA, y: Y1, h: WALL_H, omit: ["e"],
    fills: [
      { side: "s", o: door(0.4, Math.min(2.8, wA * 0.55)), kind: "slider" },
      { side: "w", o: win(fd * 0.2, 1.5), kind: "window" },
      { side: "w", o: vent(fd * 0.62), kind: "vent" },
      { side: "n", o: win(0.7, 1.5), kind: "window" },
    ],
  });
  const glassW = Math.min(2.8, wA * 0.55);
  onFace(k, FA, "s", Y1, () => slatPanel(k, 0.4 + glassW + 0.25, wA, 0, WALL_H, M.cladding, M.wall2));
  mass(k, M, {
    r: FB, y: Y1, h: WALL_H,
    fills: [
      { side: "s", o: { u: 0.45, w: pw - 0.9, y: 0.45, h: 1.65 }, kind: "window", win: { chajja: 0, mullions: 2, sill: M.sill } },
      { side: "e", o: win(porchD - 0.8, 1.5), kind: "window" },
      { side: "e", o: win(dE - 2.6, 0.9, 1.65, 0.45), kind: "window", win: { chajja: 0 } },
      { side: "n", o: win(0.5, 1.2), kind: "window" },
    ],
  });
  // cantilever box frame around the bedroom face, with timber fins inside it
  onFace(k, FB, "s", Y1, () => {
    boxFrame(k, -0.05, pw + 0.05, -0.45, WALL_H + DIM.slab + 0.05, 0.6, M.wall2, 0.22);
    fins(k, 0.45, pw - 0.45, 0.45, 2.1, M.fin, 0.12, 0.05, 0.28);
  });
  // stair window fins (east face, rear)
  onFace(k, B, "e", Y0, () => fins(k, dE - 2.75, dE - 1.55, 0.3, WALL_H * 2 + 0.2, M.fin, 0.25, 0.07, 0.3));
  // balcony: floor finish + glass rail
  k.span(M.porch, [E.x0, Y1, FA.z1], [bx0, Y1 + 0.012, E.z1 - 0.03], { cast: false });
  railing(k, [E.x0 + 0.06, E.z1 - 0.06], [bx0 - 0.05, E.z1 - 0.06], Y1, railOf(M));
  railing(k, [E.x0 + 0.06, FA.z1], [E.x0 + 0.06, E.z1 - 0.06], Y1, railOf(M));
  downlights(k, E.x0, bx0, FA.z1, E.z1, Y2 - DIM.slab - 0.01, 1.4);

  // --- roof
  slab(k, E, Y2, M.trim);
  floorBand(k, E, Y2 - DIM.band, M.trim, 0.06);
  k.plane(M.flatRoof, E.x0 + 0.15, E.z0 + 0.15, E.x1 - 0.15, E.z1 - 0.15, Y2 + 0.01);
  parapet(k, E, Y2, M.wall, M.trim);
  const st: Rect = { x0: E.x1 - Math.min(2.7, pw), x1: E.x1, z0: E.z0, z1: E.z0 + 3.6 };
  mumty(k, st, Y2, M.wall, M.trim, M.door, M.frame, "-x");
  ohtTank(k, (st.x0 + st.x1) / 2, Y2 + 2.85, (st.z0 + st.z1) / 2);
  solarHeater(k, E.x0 + 1.4, Y2, E.z0 + 1.3, 0);
  const pg: Rect = { x0: E.x0 + 0.5, x1: bx0 - 0.3, z0: E.z1 - Math.min(3.6, dE * 0.32), z1: E.z1 - 0.5 };
  k.span(M.porch, [pg.x0 - 0.2, Y2 + 0.01, pg.z0 - 0.2], [pg.x1 + 0.2, Y2 + 0.04, pg.z1 + 0.2], { cast: false });
  pergola(k, pg, Y2, 2.6, M.pergola);
  terracePlanters(c, E.x0 + 0.2, bx0 - 0.2, E.z1 - 0.18, Y2);

  // --- site
  const dr = driveway(c, E.z1 - porchD, P.W / 2 - 0.2);
  frontGarden(c, E.z1 + 0.95, dr.x0, { x: E.x0 + wA * 0.6, z: E.z1 + 1.0 });
}

/* =====================================================================================
 * 2. Duplex with sloped roof: Mangalore tile hip roof with deep eaves, tiled verandah lean-to on
 *    round columns, brick/stone cladding, timber windows with louvers and grills.
 * ===================================================================================== */
export function duplexGable(c: Ctx) {
  const { k, M, P } = c;
  const E = envRect(P);
  const bx0 = P.bay.x0, pw = E.x1 - bx0, wA = bx0 - E.x0;
  const ver = 2.4, porchD = Math.min(5.4, E.z1 - E.z0 - 3.5);
  const Y0 = level(0), Y1 = level(1), Y2 = level(2);
  const A: Rect = { x0: E.x0, x1: bx0, z0: E.z0, z1: E.z1 - ver };
  const B: Rect = { x0: bx0, x1: E.x1, z0: E.z0, z1: E.z1 - porchD };
  const F: Rect = { ...E, z1: E.z1 - ver };
  const dA = A.z1 - A.z0, dF = F.z1 - F.z0;
  const roofOpts = { tile: M.tileRoof, fascia: M.fascia, soffit: M.trim } as const;

  siteBase(c);
  plinth(k, { ...E, x1: bx0 }, M.plinth);
  plinth(k, B, M.plinth);
  const doorU = Math.max(0.6, wA / 2 - 0.6);
  mass(k, M, {
    r: A, y: Y0, h: WALL_H,
    fills: [
      { side: "s", o: door(doorU, 1.2), kind: "door" },
      { side: "s", o: win(0.35, Math.min(1.5, doorU - 0.7)), kind: "window", win: { grill: M.rail, chajja: 0 } },
      { side: "s", o: win(doorU + 1.65, Math.min(1.5, wA - doorU - 2.0)), kind: "window", win: { grill: M.rail, chajja: 0 } },
      { side: "w", o: win(dA * 0.15, 1.5), kind: "window", win: { grill: M.rail, louvers: M.frame } },
      { side: "w", o: win(dA * 0.55, 1.2), kind: "window", win: { grill: M.rail } },
      { side: "n", o: win(0.8, 1.2), kind: "window", win: { grill: M.rail } },
      { side: "e", o: win(0.8, 1.0), kind: "window", win: { grill: M.rail, chajja: 0 } },
    ],
  });
  mass(k, M, {
    r: B, y: Y0, h: WALL_H, omit: ["w"],
    fills: [
      { side: "e", o: win(porchD + 0.6, 1.2), kind: "window", win: { grill: M.rail } },
      { side: "e", o: vent(E.z1 - E.z0 - 1.3), kind: "vent" },
      { side: "n", o: win(0.6, 1.0), kind: "window", win: { grill: M.rail } },
    ],
  });
  onFace(k, B, "s", Y0, () => cladPanel(k, 0, pw, 0, WALL_H, M.cladding));
  onFace(k, A, "s", Y0, () => { cladPanel(k, 0.0, 0.3, 0, WALL_H, M.cladding); wallLight(k, doorU - 0.3, 2.0); wallLight(k, doorU + 1.5, 2.0); });
  // verandah floor + steps + columns
  k.span(M.porch, [E.x0, Y0 - 0.02, A.z1], [bx0, Y0 + 0.01, E.z1], { cast: false });
  k.at([0, 0, E.z1], 0, () => steps(k, E.x0 + doorU - 0.4, E.x0 + doorU + 1.6, Y0, M.porch, M.sill));
  if (doorU - 0.5 > 0.8) planter(k, E.x0 + 0.05, E.z1 + 0.02, E.x0 + doorU - 0.5, E.z1 + 0.62, M.plinth, c.seed + 11, 0.5);
  if (bx0 - (E.x0 + doorU + 1.7) > 0.8) planter(k, E.x0 + doorU + 1.7, E.z1 + 0.02, bx0 - 0.1, E.z1 + 0.62, M.plinth, c.seed + 12, 0.5);
  // first floor (over everything behind the verandah; cantilevers over the porch)
  slab(k, F, Y1, M.trim);
  floorBand(k, F, Y1 - DIM.band, M.trim, 0.05);
  const fu = (F.x1 - F.x0);
  mass(k, M, {
    r: F, y: Y1, h: WALL_H,
    fills: [
      { side: "s", o: win(0.5, 1.5), kind: "window", win: { louvers: M.frame, chajja: 0 } },
      { side: "s", o: win(fu / 2 - 0.75, 1.5), kind: "window", win: { chajja: 0 } },
      { side: "s", o: win(fu - 2.0, 1.5), kind: "window", win: { louvers: M.frame, chajja: 0 } },
      { side: "w", o: win(dF * 0.2, 1.5), kind: "window", win: { chajja: 0 } },
      { side: "w", o: win(dF * 0.62, 1.2), kind: "window", win: { chajja: 0 } },
      { side: "e", o: win(dF * 0.25, 1.5), kind: "window", win: { chajja: 0 } },
      { side: "e", o: win(dF * 0.7, 1.2), kind: "window", win: { chajja: 0 } },
      { side: "n", o: win(1.0, 1.2), kind: "window", win: { chajja: 0 } },
      { side: "n", o: vent(fu - 1.6), kind: "vent" },
    ],
  });
  // columns: porch corner under the cantilever, and the verandah row
  column(k, E.x1 - 0.2, F.z1 - 0.2, 0, Y1 - DIM.slab, M.column, "round", 0.3, M.plinth);
  // hip roof with deep eaves over the first floor
  const wp = Y2 - 0.02;
  k.span(M.trim, [F.x0 - 0.02, Y2 - DIM.slab, F.z0 - 0.02], [F.x1 + 0.02, Y2, F.z1 + 0.02]);
  if (F.x1 - F.x0 < 8.2) {
    // narrow plots: a road-facing gable (ridge front-to-back), built in a frame turned 90°
    k.push(new THREE.Matrix4().makeRotationY(Math.PI / 2));
    gableRoof(k, { x0: -F.z1, x1: -F.z0, z0: F.x0, z1: F.x1 }, wp, { ...roofOpts, pitchDeg: 30, overhang: 0.7 }, M.wall);
    k.pop();
    // gable vent (timber louvre) in the front triangle
    k.at([(F.x0 + F.x1) / 2, wp + 0.55, F.z1], 0, () => {
      k.span(M.fascia, [-0.45, 0, 0], [0.45, 0.55, 0.04]);
      for (let y = 0.07; y < 0.5; y += 0.09) k.span(M.frame, [-0.4, y, 0.04], [0.4, y + 0.035, 0.08]);
    });
  } else hipRoof(k, F, wp, { ...roofOpts, pitchDeg: 24, overhang: 0.8 });
  // verandah + porch lean-to (tiled), high edge against the first-floor wall
  const yHigh = Y1 + 0.35;
  const yLow = leanTo(k, E.x0 - 0.35, E.x1 + 0.35, F.z1, ver + 0.45, yHigh, { ...roofOpts, pitchDeg: 20 });
  const colTop = (z: number) => yHigh - (yHigh - yLow) * ((z - F.z1) / (ver + 0.45)) - 0.12;
  const zc = E.z1 - 0.22;
  const nCol = Math.max(2, Math.round(wA / 2.4) + 1);
  for (let i = 0; i < nCol; i++) {
    const x = E.x0 + 0.22 + ((bx0 - 0.2 - (E.x0 + 0.22)) * i) / (nCol - 1);
    column(k, x, zc, Y0, colTop(zc) - Y0, M.column, "round", 0.26, M.plinth);
  }
  column(k, E.x1 - 0.2, zc, 0, colTop(zc), M.column, "round", 0.28, M.plinth);
  // beam under the lean-to eave
  k.span(M.fascia, [E.x0, colTop(zc) - 0.02, zc - 0.1], [E.x1, colTop(zc) + 0.12, zc + 0.1]);
  downlights(k, E.x0 + 0.3, bx0, F.z1, E.z1 - 0.3, colTop(zc) - 0.05, 1.3);
  // a brass bell lamp pair at the door is overkill; keep a wall light on the porch column
  k.at([E.x1 - 0.2, 0, zc + 0.15], 0, () => wallLight(k, 0, 1.9));

  const dr = driveway(c, F.z1 - (porchD - ver), P.W / 2 - 0.2);
  frontGarden(c, E.z1 + 0.95, dr.x0, { x: E.x0 + doorU + 0.6, z: E.z1 + 1.0 });
}

/* =====================================================================================
 * 3. Compact ground-floor home: single storey, porch canopy with jaali screen, pergola carport,
 *    garden with lawn and swing; terrace with stair room and solar heater.
 * ===================================================================================== */
export function compactG(c: Ctx) {
  const { k, M, P } = c;
  const E = envRect(P), H = houseRect(P);
  const bx0 = P.bay.x0, wA = bx0 - E.x0, pw = E.x1 - bx0;
  const Y0 = level(0), Y1 = level(1);
  const cpD = Math.max(4.6, Math.min(5.2, E.z1 - H.z0 - 3));
  const A: Rect = { x0: E.x0, x1: bx0, z0: H.z0, z1: H.z1 };
  const B: Rect = { x0: bx0, x1: E.x1, z0: H.z0, z1: Math.min(H.z1, E.z1 - cpD) };
  const dA = A.z1 - A.z0;

  siteBase(c);
  plinth(k, A, M.plinth);
  if (B.z1 - B.z0 > 1.5) plinth(k, B, M.plinth);
  const doorU = wA - 1.55;
  const winW = Math.max(1.2, Math.min(2.4, doorU - 1.6));
  mass(k, M, {
    r: A, y: Y0, h: WALL_H,
    fills: [
      { side: "s", o: door(doorU, 1.05), kind: "door" },
      { side: "s", o: { u: 0.55, w: winW, y: 0.45, h: 1.65 }, kind: "window", win: { chajja: 0, mullions: 2 } },
      { side: "w", o: win(dA * 0.18, 1.5), kind: "window" },
      { side: "w", o: win(dA * 0.6, 1.2), kind: "window" },
      { side: "n", o: win(0.8, 1.2), kind: "window", win: { grill: M.rail } },
      { side: "n", o: vent(wA - 1.3), kind: "vent" },
      ...(B.z1 - B.z0 > 1.5 && A.z1 > B.z1 + 1.5 ? [{ side: "e" as const, o: win(0.4, 1.0), kind: "window" as const, win: { chajja: 0 } }] : []),
    ],
  });
  if (B.z1 - B.z0 > 1.5) mass(k, M, { r: B, y: Y0, h: WALL_H, omit: ["w"], fills: [{ side: "e", o: win((B.z1 - B.z0) / 2 - 0.5, 1.0), kind: "window", win: { grill: M.rail } }, { side: "s", o: door(pw / 2 - 0.45, 0.9), kind: "door" }] });
  void B;
  // facade: window in a timber box frame, full-height slat panel, door
  onFace(k, A, "s", Y0, () => {
    boxFrame(k, 0.4, 0.55 + winW + 0.15, 0.3, 2.25, 0.35, M.fin, 0.1);
    const s0 = 0.55 + winW + 0.45, s1 = doorU - 0.35;
    if (s1 - s0 > 0.4) slatPanel(k, s0, s1, 0, WALL_H, M.cladding, M.wall2, 0.09, 0.04);
    wallLight(k, doorU + 1.05 + 0.3, 2.05);
  });
  // deep "floating" eave over a raised sit-out, jaali privacy screen in front of the door
  const ez = A.z1, eD = 1.45;
  k.span(M.trim, [E.x0 - 0.15, Y1 - 0.28, ez - 0.02], [bx0 + 0.02, Y1, ez + eD], { c: 0.015 });
  k.span(M.plinth, [E.x0, 0, ez], [bx0, Y0 - 0.02, ez + eD - 0.1], { c: 0.01 });
  k.span(M.porch, [E.x0, Y0 - 0.02, ez], [bx0, Y0 + 0.01, ez + eD - 0.1], { cast: false });
  downlights(k, E.x0, bx0, ez, ez + eD, Y1 - 0.28, 1.2);
  const jx0 = Math.max(E.x0 + 1.4, bx0 - 1.75), jx1 = bx0 - 0.08;
  k.at([0, 0, ez + eD - 0.12], 0, () => jaali(k, jx0, jx1, Y0, Y1 - 0.28, M.jaali, 0, 0.06, 0.22, "diamond"));
  const sx1 = jx0 - 0.1, sx0 = Math.max(E.x0 + 0.1, sx1 - 1.2);
  k.at([0, 0, ez + eD - 0.1], 0, () => steps(k, sx0, sx1, Y0, M.porch, M.sill));
  // small planter on the sit-out edge, left
  if (sx0 - E.x0 > 1.0) k.at([0, Y0, 0], 0, () => planter(k, E.x0 + 0.15, ez + eD - 0.6, sx0 - 0.15, ez + eD - 0.15, M.trim, c.seed + 9, 0.4));
  // roof
  slab(k, H, Y1, M.trim);
  floorBand(k, H, Y1 - 0.3, M.trim, 0.08, 0.3);
  k.plane(M.flatRoof, H.x0 + 0.15, H.z0 + 0.15, H.x1 - 0.15, H.z1 - 0.15, Y1 + 0.01);
  parapet(k, H, Y1, M.wall, M.trim, 1.0);
  const st: Rect = { x0: E.x0, x1: E.x0 + 2.4, z0: H.z0, z1: H.z0 + 3.3 };
  mumty(k, st, Y1, M.wall, M.trim, M.door, M.frame, "+x");
  ohtTank(k, (st.x0 + st.x1) / 2, Y1 + 2.85, (st.z0 + st.z1) / 2);
  solarHeater(k, H.x1 - 1.4, Y1, H.z0 + 1.3, 0);
  terracePlanters(c, H.x0 + 2.8, H.x1 - 0.2, H.z1 - 0.18, Y1);
  const tp: Rect = { x0: H.x0 + 2.9, x1: Math.min(H.x1 - 0.5, H.x0 + 2.9 + 3.4), z0: H.z1 - 3.2, z1: H.z1 - 0.8 };
  if (tp.x1 - tp.x0 > 1.5) {
    k.span(M.porch, [tp.x0 - 0.2, Y1 + 0.01, tp.z0 - 0.2], [tp.x1 + 0.2, Y1 + 0.04, tp.z1 + 0.2], { cast: false });
    pergola(k, tp, Y1, 2.5, M.pergola, true, 0.2);
  }
  // pergola carport (posts + timber slats) in front of the store
  const cp: Rect = { x0: bx0 + 0.15, x1: E.x1 - 0.1, z0: B.z1 + 0.05, z1: E.z1 - 0.05 };
  pergola(k, cp, 0, 2.55, M.pergola, true, 0.22);
  const dr = driveway(c, B.z1, P.W / 2 - 0.2);
  frontGarden(c, H.z1 + eD - 0.25, dr.x0, { x: (sx0 + sx1) / 2, z: ez + eD + 0.9 });
}

/* =====================================================================================
 * 4. Stilt + 2 urban home (narrow plots): stilt parking with core, double-height box frame with
 *    vertical fins, recessed glass balconies, stone feature wall, terrace garden with pergola.
 * ===================================================================================== */
export function urbanG2(c: Ctx) {
  const { k, M, P } = c;
  const E = envRect(P);
  const bx0 = P.bay.x0, wL = bx0 - E.x0, pw = E.x1 - bx0;
  const YS = 0.15, Y1 = YS + 2.85, Y2 = Y1 + DIM.floor, Y3 = Y2 + DIM.floor;
  const rec = 1.3;
  const dE = E.z1 - E.z0;

  siteBase(c);
  // stilt floor (just above the drive), core with stair/lift lobby at the rear
  k.span(M.drive, [E.x0, 0, E.z0], [E.x1, YS, E.z1], { c: 0.01, cast: false });
  const core: Rect = { x0: E.x0, x1: E.x0 + Math.min(3.0, wL + 0.4), z0: E.z0, z1: E.z0 + Math.min(4.6, dE * 0.38) };
  mass(k, M, { r: core, y: YS, h: Y1 - DIM.slab - YS, fills: [{ side: "s", o: door(0.5, 1.05), kind: "door" }, { side: "e", o: vent(1.0), kind: "vent" }] });
  onFace(k, core, "s", YS, () => { cladPanel(k, 1.75, core.x1 - core.x0, 0, Y1 - DIM.slab - YS, M.feature); wallLight(k, 1.75 + 0.3, 1.9); });
  // stilt columns (rectangular)
  const colX = [E.x0 + 0.2, bx0, E.x1 - 0.2];
  const colZ: number[] = [];
  for (let z = E.z1 - 0.25; z > core.z1 - 0.1; z -= 4.2) colZ.push(z);
  for (const x of colX) for (const z of colZ) k.box(M.column, [x, YS, z], [0.3, Y1 - DIM.slab - YS, 0.45], { c: 0.012 });
  k.box(M.column, [E.x1 - 0.2, YS, E.z0 + 0.25], [0.3, Y1 - DIM.slab - YS, 0.45], { c: 0.012 });
  k.box(M.column, [E.x1 - 0.2, YS, (E.z0 + core.z1) / 2], [0.3, Y1 - DIM.slab - YS, 0.45], { c: 0.012 });
  // stilt ceiling + lights; slatted screen on the far side
  k.span(M.pergola, [E.x0, Y1 - DIM.slab - 0.03, E.z0], [E.x1, Y1 - DIM.slab, E.z1], { cast: false });
  downlights(k, E.x0 + 0.4, E.x1, core.z1, E.z1, Y1 - DIM.slab - 0.03, 1.6);
  onFace(k, { ...E, x1: E.x0 + 0.01 }, "w", YS, () => slatPanel(k, core.z1 - E.z0 + 0.2, dE - 0.4, 0.1, Y1 - DIM.slab - YS - 0.1, M.fin, M.wall2, 0.12, 0.05));

  // floors 1 and 2: left part recessed for balconies, right part in a double-height frame
  for (const [y, i] of [[Y1, 0], [Y2, 1]] as [number, number][]) {
    slab(k, E, y, M.trim);
    const L: Rect = { x0: E.x0, x1: bx0, z0: E.z0, z1: E.z1 - rec };
    const R: Rect = { ...E, x0: bx0 };
    const dL = L.z1 - L.z0;
    mass(k, M, {
      r: L, y, h: WALL_H, omit: ["e"],
      fills: [
        { side: "s", o: door(0.35, Math.max(1.6, wL - 0.7)), kind: "slider" },
        { side: "w", o: win(dL * 0.3, 1.2), kind: "window", win: { chajja: 0.45 } },
        { side: "w", o: vent(dL * 0.7), kind: "vent" },
        { side: "n", o: win(0.6, 1.2), kind: "window" },
      ],
    });
    mass(k, M, {
      r: R, y, h: WALL_H,
      fills: [
        { side: "s", o: { u: 0.35, w: pw - 0.7, y: 0.15, h: 2.25 }, kind: "window", win: { chajja: 0, mullions: 2 } },
        { side: "e", o: win(dE * 0.22, 1.5), kind: "window", win: { chajja: 0.45 } },
        { side: "e", o: { u: dE * 0.58, w: 0.6, y: 0.3, h: 2.0 }, kind: "window", win: { chajja: 0 } },
        { side: "n", o: win(0.5, 1.0), kind: "window" },
        { side: "w", o: win(0.25, Math.min(0.8, rec - 0.45), 2.0, 0.1), kind: "window", win: { chajja: 0, curtain: false } },
      ],
      sideWall: { w: M.wall },
    });
    // stone strip on the east face, full height (one pass)
    if (i === 0) onFace(k, R, "e", Y1, () => cladPanel(k, dE * 0.58 - 0.5, dE * 0.58 + 1.1, -0.2, 2 * DIM.floor + 0.2, M.feature, 0.035));
    // balcony floor + glass rail + soffit lights
    k.span(M.porch, [E.x0, y, L.z1], [bx0, y + 0.012, E.z1 - 0.03], { cast: false });
    railing(k, [E.x0 + 0.06, E.z1 - 0.06], [bx0 - 0.08, E.z1 - 0.06], y, railOf(M));
    railing(k, [E.x0 + 0.06, L.z1 + 0.02], [E.x0 + 0.06, E.z1 - 0.06], y, railOf(M));
    downlights(k, E.x0, bx0, L.z1, E.z1, y + DIM.floor - DIM.slab - 0.01, 1.4);
    floorBand(k, { ...E, x1: bx0 }, y - DIM.band, M.wall2, 0.05);
  }
  // double-height box frame with vertical fins
  onFace(k, { ...E, x0: bx0 }, "s", Y1, () => {
    boxFrame(k, -0.1, pw + 0.05, -0.35, 2 * DIM.floor + 0.1, 0.7, M.wall2, 0.24);
    fins(k, 0.3, pw - 0.3, -0.1, 2 * DIM.floor - 0.15, M.fin, 0.4, 0.06, 0.32);
  });
  // feature: stone on the side wall of the balconies (return of the right block)
  onFace(k, { ...E, x0: bx0 }, "w", Y1, () => cladPanel(k, dE - rec + 0.02, dE - 0.02, -0.3, 2 * DIM.floor - 0.2, M.feature, 0.02));

  // roof: terrace garden
  slab(k, E, Y3, M.trim);
  floorBand(k, E, Y3 - DIM.band, M.trim, 0.06);
  k.plane(M.flatRoof, E.x0 + 0.15, E.z0 + 0.15, E.x1 - 0.15, E.z1 - 0.15, Y3 + 0.01);
  parapet(k, E, Y3, M.wall, M.trim, 1.1);
  const st: Rect = { x0: core.x0, x1: core.x1, z0: E.z0, z1: E.z0 + 3.6 };
  mumty(k, st, Y3, M.wall, M.trim, M.door, M.frame, "+z");
  ohtTank(k, (st.x0 + st.x1) / 2, Y3 + 2.85, (st.z0 + st.z1) / 2);
  solarHeater(k, E.x1 - 1.3, Y3, E.z0 + 1.25, 0);
  const lawnR: Rect = { x0: E.x0 + 0.5, x1: E.x1 - 0.5, z0: E.z1 - Math.min(5.0, dE * 0.42), z1: E.z1 - 0.7 };
  k.at([0, Y3 + 0.02, 0], 0, () => lawn(k, lawnR, M.sill));
  pergola(k, { x0: lawnR.x0 + 0.2, x1: lawnR.x1 - 0.2, z0: lawnR.z0 + 0.3, z1: lawnR.z0 + Math.min(2.6, (lawnR.z1 - lawnR.z0) * 0.6) }, Y3, 2.5, M.pergola);
  terracePlanters(c, E.x0 + 0.2, E.x1 - 0.2, E.z1 - 0.18, Y3);
  k.at([0, Y3, 0], 0, () => planter(k, E.x1 - 0.65, lawnR.z0 - 1.6, E.x1 - 0.2, lawnR.z0 - 0.1, M.trim, c.seed + 5, 0.5));

  const dr = driveway(c, E.z1 - 0.01, P.W / 2 - 0.2);
  // planter strip + small garden in front of the core side
  frontGarden(c, E.z1 + 0.25, dr.x0, null, { hedgeSide: false });
  if (bx0 - 0.2 - (E.x0 + 1.7) > 0.8) planter(k, E.x0 + 1.7, E.z1 + 0.05, bx0 - 0.25, E.z1 + 0.6, M.plinth, c.seed + 13, 0.5);
  k.at([0, 0, 0], 0, () => steppers(k, [P.wicket ?? E.x0 + 1, P.D / 2 - 0.4], [E.x0 + 1.0, E.z1 - 0.3], M.walk === "stone.granite.black" ? "stone.kota" : M.walk, 0.8));
}

/* =====================================================================================
 * 5. Empty plot: levelled earth, survey pegs on the buildable envelope with string lines,
 *    boundary stones at the corners, plot board. (Board text is added by build-plot.)
 * ===================================================================================== */
export function emptyPlot(c: Ctx) {
  const { k, P } = c;
  const { W, D } = P;
  k.span("soil", [-W / 2 + 0.02, -0.02, -D / 2 + 0.02], [W / 2 - 0.02, 0.025, D / 2 - 0.02], { cast: false });
  // a gravel approach strip at the front (where the gate would be)
  k.span("paver.grey", [P.gate.x - P.gate.w / 2, -0.02, D / 2 - 1.2], [P.gate.x + P.gate.w / 2, 0.035, D / 2], { cast: false });
  for (const [x, z] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]] as [number, number][]) {
    const sx = Math.sign(x), sz = Math.sign(z);
    k.box("concrete.exposed", [x - sx * 0.1, 0, z - sz * 0.1], [0.2, 0.6, 0.2], { c: 0.015 });
    k.box("paint.white", [x - sx * 0.1, 0.6, z - sz * 0.1], [0.205, 0.1, 0.205], { c: 0.01 });
    k.box("paint.terracotta", [x - sx * 0.1, 0.7, z - sz * 0.1], [0.205, 0.05, 0.205], { c: 0.008 });
  }
  const E = envRect(P);
  const pts: [number, number][] = [[E.x0, E.z0], [E.x1, E.z0], [E.x1, E.z1], [E.x0, E.z1]];
  for (const [x, z] of pts) {
    k.box("wood.teak", [x, 0, z], [0.05, 0.55, 0.05]);
    k.box("paint.terracotta", [x, 0.55, z], [0.056, 0.07, 0.056]);
  }
  for (let i = 0; i < 4; i++) {
    const a = pts[i], b = pts[(i + 1) % 4];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    k.box("paint.white", [(a[0] + b[0]) / 2, 0.4, (a[1] + b[1]) / 2], [0.01, 0.01, len], { rotY: Math.atan2(b[0] - a[0], b[1] - a[1]), cast: false });
  }
  // plot boundary marked with a low string at the line too (pegs every ~3 m)
  const edge = (a: [number, number], b: [number, number]) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.round(len / 3));
    for (let i = 1; i < n; i++) { const f = i / n; k.box("wood.teak", [a[0] + (b[0] - a[0]) * f, 0, a[1] + (b[1] - a[1]) * f], [0.04, 0.35, 0.04]); }
    k.box("paint.terracotta", [(a[0] + b[0]) / 2, 0.3, (a[1] + b[1]) / 2], [0.008, 0.008, len], { rotY: Math.atan2(b[0] - a[0], b[1] - a[1]), cast: false });
  };
  const B: [number, number][] = [[-W / 2 + 0.1, -D / 2 + 0.1], [W / 2 - 0.1, -D / 2 + 0.1], [W / 2 - 0.1, D / 2 - 0.1], [-W / 2 + 0.1, D / 2 - 0.1]];
  for (let i = 0; i < 4; i++) edge(B[i], B[(i + 1) % 4]);
  // plot board on two posts near the front (board face is added by build-plot)
  const bx = -P.gate.x * 0.4 - (P.gate.x === 0 ? 1 : 0), bz = D / 2 - 0.6;
  for (const dx of [-0.55, 0.55]) k.box("metal.black", [bx + dx, 0, bz], [0.06, 1.9, 0.06]);
  k.box("metal.black", [bx, 1.05, bz - 0.04], [1.32, 0.86, 0.03]);
  // a couple of shrubs at the front edge so the land doesn't read as a void
  const r = rng(c.seed + 3);
  shrub(k, -W / 2 + 0.8, 0, D / 2 - 0.6, 0.8, r);
  shrub(k, W / 2 - 0.8, 0, D / 2 - 0.6, 0.7, r);
  return { board: { x: bx, y: 1.48, z: bz - 0.02, w: 1.24, h: 0.78 } };
}

export const PLOT_BUILDERS: Record<string, (c: Ctx) => unknown> = {
  "villa-g1": villaG1, "duplex-gable": duplexGable, "compact-g": compactG, "urban-g2": urbanG2, "empty-plot": emptyPlot,
};
