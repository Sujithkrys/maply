/**
 * Garden planting for the plot environment. OWNER: the vegetation builder (lib/scene/vegetation/**).
 *
 * Stable entry points. Plants are recorded as kit props and built by vegetationProps() (./props.ts): one shared
 * foliage material, LOD by distance, merged into a few meshes. Masonry (planter walls, soil) stays in the kit.
 *   plantShrub(k, x, y, z, size, r, m?)          a flowering / foliage shrub (seeded mix of ixora, croton, hibiscus,
 *                                                murraya, golden duranta), footprint ~ size (m)
 *   shrub(k, kind, x, y, z, size, rotY?)         a specific shrub: "ixora" | "croton" | "hibiscus" | "shrub" |
 *                                                "duranta" | "bougainvillea" | "areca" | "topiary"
 *   hedgeRow(k, a, b, h, kind?)                  clipped hedge filling the box a..b (kit-local), height h;
 *                                                kind "ficus" (dark, default) | "duranta" (lime-gold) | "croton"
 *   planter(k, x0, z0, x1, z1, m, seed, h?)       raised masonry planter (m = its finish) planted with shrubs and a
 *                                                trailing ground cover
 *   flowerBed(k, x0, x1, z0, z1, y, r, density?, kind?)  low flowering bed: marigold / periwinkle / wedelia / mixed
 *   groundCover(k, rect, y, kind?)               wedelia / periwinkle carpet over a rect (bed edges, tree pits)
 *   grassTufts(k, rect, y, r, density?, kind?)   tufts over a lawn / verge edge ("lawn") or wild grass on vacant
 *                                                land ("wild"); near the camera only, none on Lite
 *   frontGarden(c, zHouse, driveX0, entry, opts)  the house templates' front-garden layout (lib/scene/arch/plots.ts)
 * Lawn surfaces belong to the street builder (buildLawn in lib/scene/arch/street.ts); trees to ./props.ts.
 */
import { rng, type Kit, type Mref, type V3 } from "@/lib/scene/arch/kit";
import { ring, type Rect } from "@/lib/scene/arch/elements";
import { bollard } from "@/lib/scene/arch/compound";
import { buildLawn, steppers } from "@/lib/scene/arch/street";
import type { Ctx } from "@/lib/scene/arch/plots";
import { areaProp } from "./props";
import type { BedKind, HedgeKind, ShrubKind } from "./species";

/* ---------------- shrubs, hedges, planters ---------------- */
/** footprint (m) of each shrub at scale 1 */
const SPREAD: Record<ShrubKind, number> = { shrub: 1.0, croton: 0.85, hibiscus: 1.45, ixora: 1.0, duranta: 1.0, bougainvillea: 1.7, areca: 1.4, topiary: 0.85 };

/** one shrub of a given kind, footprint ~ size (m) */
export function shrub(k: Kit, kind: ShrubKind, x: number, y: number, z: number, size: number, rotY = 0) {
  k.prop(kind, [x, y, z], rotY, Math.max(0.35, Math.min(1.8, size / SPREAD[kind])));
}

const MIX: [ShrubKind, number][] = [["ixora", 3], ["croton", 2], ["hibiscus", 1.5], ["shrub", 2], ["duranta", 1]];
/** a shrub from the garden mix at x,z (consumes two random numbers: species, rotation) */
export function plantShrub(k: Kit, x: number, y: number, z: number, size: number, r: () => number, m: Mref = "leaf.green") {
  void m;
  let p = r() * MIX.reduce((a, [, w]) => a + w, 0), kind: ShrubKind = "shrub";
  for (const [s, w] of MIX) { if (p < w) { kind = s; break; } p -= w; }
  // hibiscus is a big shrub: only where there is room
  if (kind === "hibiscus" && size < 0.9) kind = "ixora";
  shrub(k, kind, x, y, z, size, r() * Math.PI * 2);
}

/** clipped hedge filling the box from a to b (kit-local, y from a[1]), height h */
export function hedgeRow(k: Kit, a: V3, b: V3, h: number, kind: HedgeKind = "ficus") {
  const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), z0 = Math.min(a[2], b[2]), z1 = Math.max(a[2], b[2]);
  areaProp(k, "hedgeRow", [x0, a[1], z0], [x1, a[1], z1], { h, kind, seed: Math.round((x0 * 7 + z0 * 13) * 10) });
}

/** raised planter box with shrubs and a trailing ground cover */
export function planter(k: Kit, x0: number, z0: number, x1: number, z1: number, m: Mref, seed: number, h = 0.45) {
  const t = 0.1;
  ring(k, m, { x0, x1, z0, z1 }, 0, h, t, 0.01);
  k.span("soil", [x0 + t, 0, z0 + t], [x1 - t, h - 0.06, z1 - t], { cast: false });
  const r = rng(seed);
  const long = x1 - x0 > z1 - z0;
  const L = long ? x1 - x0 : z1 - z0, Wd = long ? z1 - z0 : x1 - x0;
  const n = Math.max(1, Math.round(L / 0.75));
  // a planter reads as designed: one or two species, repeated
  const kinds: ShrubKind[] = [(["ixora", "croton", "duranta", "topiary"] as ShrubKind[])[Math.floor(r() * 4)], (["ixora", "croton", "shrub"] as ShrubKind[])[Math.floor(r() * 3)]];
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n;
    const x = long ? x0 + f * (x1 - x0) : (x0 + x1) / 2, z = long ? (z0 + z1) / 2 : z0 + f * (z1 - z0);
    shrub(k, kinds[i % 2], x, h - 0.06, z, Math.min(0.75, Wd * 1.05), r() * 6.28);
  }
  areaProp(k, "bed", [x0 + t, h - 0.06, z0 + t], [x1 - t, h - 0.06, z1 - t], { kind: "wedelia", seed, density: 0.5 });
}

/** flowering bed (x0..x1, z0..z1) at height y: low leafy cover with blooms (consumes one random number) */
export function flowerBed(k: Kit, x0: number, x1: number, z0: number, z1: number, y: number, r: () => number, density = 1, kind?: BedKind) {
  const pickK = r();
  const kd: BedKind = kind ?? (pickK < 0.35 ? "marigold" : pickK < 0.65 ? "periwinkle" : "mixed");
  areaProp(k, "bed", [x0, y, z0], [x1, y, z1], { kind: kd, seed: Math.floor(pickK * 1e6), density });
}

/** a carpet of ground cover over a rect */
export function groundCover(k: Kit, rect: Rect, y: number, kind: BedKind = "wedelia") {
  areaProp(k, "bed", [rect.x0, y, rect.z0], [rect.x1, y, rect.z1], { kind, seed: Math.round(rect.x0 * 31 + rect.z0 * 17), density: 0.6 });
}

/**
 * Grass tufts over a rect (lawn edges, verges, vacant plots): "lawn" = short green tufts that soften edges,
 * "wild" = taller straw and green wild grass with seed heads. Near the camera only; none on Lite.
 * tint: optional sRGB multiplier to match a particular lawn.
 */
export function grassTufts(k: Kit, rect: Rect, y: number, r: () => number, density = 1, kind: "lawn" | "wild" = "lawn", tint?: string) {
  areaProp(k, "tufts", [rect.x0, y, rect.z0], [rect.x1, y, rect.z1], { kind, seed: Math.floor(r() * 1e6), density, tint });
}

/* ---------------- the house templates' front garden ---------------- */
/** front lawn between the far side wall and the driveway, with planter along the front wall, stepping stones and bollards */
export function frontGarden(c: Ctx, zHouse: number, driveX0: number, entry: { x: number; z: number } | null, opts: { hedgeSide?: boolean } = {}) {
  const { P, M, k } = c;
  const r = rng(c.seed + 7);
  const x0 = -P.W / 2 + 0.2, z1 = P.D / 2 - 0.2;
  const L = { x0: x0 + 0.05, x1: driveX0 - 0.35, z0: zHouse + 0.3, z1: z1 - 0.7 };
  const lawn = L.x1 - L.x0 > 0.8 && L.z1 - L.z0 > 0.6;
  if (lawn) buildLawn(k, L, M.cap === "roof.mangalore" ? "kerb" : M.cap);
  // planter along the front compound wall (gap at the wicket)
  const wk = P.wicket;
  const segs: [number, number][] = wk !== undefined && wk < driveX0 ? [[x0, wk - 0.7], [wk + 0.7, driveX0 - 0.35]] : [[x0, driveX0 - 0.35]];
  for (const [a, b] of segs) if (b - a > 0.7) planter(k, a + 0.05, z1 - 0.6, b, z1 - 0.02, M.compound, c.seed + Math.round(a * 10));
  // golden duranta along the far side wall
  if (opts.hedgeSide !== false) hedgeRow(k, [x0 + 0.02, 0, zHouse - 0.2 - Math.min(6, P.house.d * 0.6)], [x0 + 0.5, 0, zHouse - 0.2], 0.9, "duranta");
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
  // flowering planter along the front wall: blooms over the wall, seen from the street
  for (const [a, b] of segs) if (b - a > 0.7) flowerBed(k, a + 0.2, b - 0.15, z1 - 0.5, z1 - 0.12, 0.42, r, 1.0);
  // a bougainvillea at the lawn's street corner, spilling over the compound wall
  if (L.x1 - L.x0 > 1.2) k.prop("bougainvillea", [x0 + 0.75, 0, z1 - 0.95], r() * 6, 0.85);
  // lawn corners: a hibiscus and a croton; along the house a border of ixora over a periwinkle bed
  if (L.x1 - L.x0 > 1.6) {
    shrub(k, "hibiscus", L.x0 + 0.55, 0.04, L.z0 + 0.5, 1.1, r() * 6);
    shrub(k, "croton", L.x1 - 0.35, 0.04, L.z0 + 0.35, 0.65, r() * 6);
    for (let x = L.x0 + 1.25; x < L.x1 - 0.75; x += 0.6) shrub(k, "ixora", x, 0.04, L.z0 + 0.3, 0.5, r() * 6);
    flowerBed(k, L.x0 + 0.85, L.x1 - 0.6, L.z0 + 0.12, L.z0 + 0.55, 0.06, r, 0.9, "periwinkle");
  }
  // soft lawn edges: tufts along the edging strip and a light scatter over the lawn
  if (lawn) {
    const e = 0.22;
    for (const R of [{ x0: L.x0, x1: L.x1, z0: L.z1 - e, z1: L.z1 }, { x0: L.x0, x1: L.x0 + e, z0: L.z0, z1: L.z1 }, { x0: L.x1 - e, x1: L.x1, z0: L.z0, z1: L.z1 }])
      grassTufts(k, R, 0.06, r, 2.2);
    grassTufts(k, L, 0.06, r, 0.18);
  }
  // entrance: a pair of tall planters with clipped topiary either side of the path
  if (entry) {
    for (const sx of [-1, 1]) {
      const px = entry.x + sx * 0.85, pz = entry.z - 0.25;
      k.cyl("paint.charcoal", [px, 0.03, pz], 0.24, 0.72, { seg: 16, ratio: 1.18 });
      k.cyl("soil", [px, 0.72, pz], 0.25, 0.03, { seg: 16, cast: false });
      shrub(k, "topiary", px, 0.72, pz, 0.5, r() * 6);
    }
  }
}
