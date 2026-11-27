/**
 * Facing & Vastu helpers. Deterministic, computed from mock geometry.
 * Vastu is presented as CULTURAL PREFERENCE guidance, never as engineering or legal advice.
 * Explanation strings live in lib/i18n/dict/sheets.ts (keys returned here).
 */
import type { Facing, Unit } from "@/lib/mock";
import { FLOORPLANS } from "@/lib/floorplans";

const ORDER: Facing[] = ["N", "E", "S", "W"];
const rot = (f: Facing, steps: number) => ORDER[(ORDER.indexOf(f) + steps + 4) % 4];
export const DIR_DEG: Record<Facing, number> = { N: 0, E: 90, S: 180, W: 270 };

/** Primary facing (main road side for plots; balcony side for flats) and all open sides. */
export function facingLabel(unit: Unit): { primary: Facing; all: Facing[]; key: string } {
  const primary = unit.facing[0] ?? "N";
  return { primary, all: unit.facing, key: `facing.${primary}` };
}

/** Road sides of a plot (flats have none). */
export function roadSides(unit: Unit): Facing[] {
  return unit.kind === "plot" ? [...unit.facing] : [];
}

export function isCorner(unit: Unit): boolean {
  return unit.kind === "plot" && (!!unit.corner || unit.facing.length > 1);
}

/**
 * Main-door direction of a flat, derived from its floor plan: the plan's top edge faces the
 * flat's facing, so an entry on the right edge opens 90° clockwise from it, etc.
 */
export function mainDoorDir(unit: Unit): Facing | null {
  if (unit.kind !== "flat" || !unit.flatType) return null;
  const fp = FLOORPLANS[unit.flatType];
  const e = fp.entry;
  const f = unit.facing[0] ?? "N";
  if (e.orient === "v") return e.x >= fp.width / 2 ? rot(f, 1) : rot(f, -1);
  return e.y <= fp.depth / 2 ? f : rot(f, 2);
}

/** 16-zone reference (22.5° sectors, N = 0°). Uses are generic cultural guidance. */
export const VASTU_ZONES = [
  { id: "N", deg: 0 }, { id: "NNE", deg: 22.5 }, { id: "NE", deg: 45 }, { id: "ENE", deg: 67.5 },
  { id: "E", deg: 90 }, { id: "ESE", deg: 112.5 }, { id: "SE", deg: 135 }, { id: "SSE", deg: 157.5 },
  { id: "S", deg: 180 }, { id: "SSW", deg: 202.5 }, { id: "SW", deg: 225 }, { id: "WSW", deg: 247.5 },
  { id: "W", deg: 270 }, { id: "WNW", deg: 292.5 }, { id: "NW", deg: 315 }, { id: "NNW", deg: 337.5 },
].map((z) => ({ ...z, useKey: `zone.${z.id}` }));
export type VastuZone = (typeof VASTU_ZONES)[number];

export interface VastuPoint { key: string; vars?: Record<string, string> }
export interface VastuResult {
  score: number;          // 0-100, cultural preference only
  gradeKey: "grade.high" | "grade.good" | "grade.fair";
  facing: Facing;
  roadSides: Facing[];
  corner: boolean;
  door: Facing | null;
  points: VastuPoint[];   // 3-4 explanation keys (sheets dict)
}

const FACING_SCORE: Record<Facing, number> = { E: 88, N: 86, W: 72, S: 66 };
const DOOR_SCORE: Record<Facing, number> = { E: 92, N: 90, W: 74, S: 64 };

export function vastuFor(unit: Unit): VastuResult {
  const { primary } = facingLabel(unit);
  const corner = isCorner(unit);
  const sides = roadSides(unit);
  const door = mainDoorDir(unit);
  const points: VastuPoint[] = [{ key: `v.facing.${primary}` }];
  let score: number;

  if (unit.kind === "plot") {
    score = FACING_SCORE[primary];
    if (corner) {
      const favoured = sides.includes("E") || sides.includes("N");
      score += favoured ? 6 : 2;
      points.push({ key: favoured ? "v.corner.good" : "v.corner" });
    }
    points.push({ key: "v.ne" }, { key: primary === "S" || primary === "W" ? "v.sw.plot" : "v.se" });
  } else {
    score = Math.round(FACING_SCORE[primary] * 0.55 + (door ? DOOR_SCORE[door] : 75) * 0.45);
    if (door) points.push({ key: `v.door.${door}` });
    points.push({ key: "v.se" }, { key: "v.sw" });
  }
  score = Math.max(40, Math.min(98, score));
  const gradeKey = score >= 85 ? "grade.high" : score >= 72 ? "grade.good" : "grade.fair";
  return { score, gradeKey, facing: primary, roadSides: sides, corner, door, points: points.slice(0, 4) };
}

/** Bearing in degrees (0 = N, clockwise) and distance-preserving local offset in km. */
export function bearingKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const kx = 111.32 * Math.cos((a.lat * Math.PI) / 180);
  const dx = (b.lng - a.lng) * kx, dy = (b.lat - a.lat) * 110.57;
  const deg = ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
  return { dx, dy, deg };
}
