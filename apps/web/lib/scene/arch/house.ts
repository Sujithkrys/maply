/**
 * House massing helpers: a "mass" is one rectangular storey volume with walls, punched openings and the
 * units that fill them. Templates compose masses, slabs, bands, roofs and features.
 * Sides: s = +z (road / front), n = -z (rear), e = +x, w = -x.
 */
import { faceFrame, type Kit, type Mref } from "@/lib/scene/arch/kit";
import { DIM, mainDoor, slidingDoor, wallPanel, windowUnit, type Opening, type Rect, type WindowOpts } from "@/lib/scene/arch/elements";
import type { ArchMats } from "@/lib/scene/arch/finish";

export type Side = "s" | "n" | "e" | "w";

export interface Fill {
  side: Side;
  /** u measured along the FULL face from its left end seen from outside */
  o: Opening;
  kind: "window" | "door" | "slider" | "vent" | "open";
  win?: Partial<WindowOpts>;
  /** sidelight width for main doors */
  sidelight?: number;
}

/** length of a rect face */
export const faceLen = (r: Rect, side: Side) => (side === "s" || side === "n" ? r.x1 - r.x0 : r.z1 - r.z0);

/** push the frame of a face at height y (u from the left end seen from outside, w outward) */
export function onFace(k: Kit, r: Rect, side: Side, y: number, fn: () => void) {
  const f = side === "s" ? faceFrame([r.x0, y, r.z1], "+z") : side === "n" ? faceFrame([r.x1, y, r.z0], "-z") : side === "e" ? faceFrame([r.x1, y, r.z1], "+x") : faceFrame([r.x0, y, r.z0], "-x");
  k.push(f);
  try { fn(); } finally { k.pop(); }
}

/** u (along face) of a world x/z coordinate on that face */
export function uOf(r: Rect, side: Side, c: number) {
  return side === "s" ? c - r.x0 : side === "n" ? r.x1 - c : side === "e" ? r.z1 - c : c - r.z0;
}

export interface MassSpec {
  r: Rect;
  /** storey floor level */
  y: number;
  /** wall height (floor to slab soffit) */
  h: number;
  wall?: Mref;
  /** per-side wall finish override */
  sideWall?: Partial<Record<Side, Mref>>;
  fills?: Fill[];
  /** sides without a wall (abutting another mass or open) */
  omit?: Side[];
  t?: number;
}

/** walls with openings + the units in them */
export function mass(k: Kit, M: ArchMats, S: MassSpec) {
  const t = S.t ?? DIM.wall;
  const fills = S.fills ?? [];
  const winDefaults: WindowOpts = { frame: M.frame, glass: M.glass, sill: M.sill, trim: M.trim, chajja: DIM.chajja, t };
  for (const side of ["s", "n", "e", "w"] as Side[]) {
    if (S.omit?.includes(side)) continue;
    const len = faceLen(S.r, side);
    const trim = side === "e" || side === "w" ? t : 0; // side walls sit between front and rear walls
    const mine = fills.filter((f) => f.side === side);
    onFace(k, S.r, side, S.y, () => {
      k.at([trim, 0, 0], 0, () => wallPanel(k, S.sideWall?.[side] ?? S.wall ?? M.wall, len - 2 * trim, S.h, t, mine.map((f) => ({ ...f.o, u: f.o.u - trim }))));
      for (const f of mine) {
        if (f.kind === "window" || f.kind === "vent") windowUnit(k, f.o, { ...winDefaults, ...(f.kind === "vent" ? { chajja: 0.3, mullions: 0, curtain: false, louvers: M.frame } : {}), ...f.win });
        else if (f.kind === "door") mainDoor(k, f.o, { leaf: M.door, frame: M.door === "wood.teak" ? "wood.walnut" : "wood.teak", t, sidelight: f.sidelight ? { glass: M.glass, w: f.sidelight } : undefined, grooves: "h" });
        else if (f.kind === "slider") slidingDoor(k, f.o, M.frame, M.glass, t, f.win?.curtain !== false);
      }
    });
  }
}

/** floor/roof slab over a rect, top at y (thickness DIM.slab) */
export function slab(k: Kit, r: Rect, y: number, m: Mref, over = 0) {
  k.span(m, [r.x0 - over, y - DIM.slab, r.z0 - over], [r.x1 + over, y, r.z1 + over], { c: over > 0 ? 0.012 : 0 });
}

/** storey floor levels: plinth top + n × floor-to-floor */
export const level = (n: number, base: number = DIM.plinth) => base + n * DIM.floor;
/** wall height under the next slab */
export const WALL_H = DIM.floor - DIM.slab;

/* opening helpers */
export const win = (u: number, w: number, h = DIM.lintel - DIM.sill, sill: number = DIM.sill): Opening => ({ u, w, y: sill, h });
export const door = (u: number, w: number, h: number = DIM.lintel): Opening => ({ u, w, y: 0, h });
export const vent = (u: number, w = 0.6): Opening => ({ u, w, y: 1.65, h: 0.45 });
