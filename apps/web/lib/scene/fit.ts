/**
 * Flat interiors: furniture-fit check (does an object cross a wall?) and eye-level walk stops.
 * Pure geometry on the floor-plan walls from lib/scene/templates.ts.
 */
import type { Unit } from "@/lib/mock";
import type { RoomKind } from "@/lib/floorplans";
import type { SceneObject } from "@/lib/scene/types";
import { libById } from "@/lib/scene/library";
import { flatGeom, flatWalls, type Pt } from "@/lib/scene/templates";

/** Wall-mounted items legitimately touch walls; rugs sit under everything. */
const SKIP = new Set(["wallArt", "curtain", "rug"]);
const HALF_WALL = 0.06;
/** forgive small overlaps (skirting, snapping) */
const TOL = 0.05;

export function worldWalls(unit: Unit): [Pt, Pt][] {
  if (unit.kind !== "flat") return [];
  const f = flatGeom(unit);
  return flatWalls(f.plan).walls.map((s) => [f.toWorld(s.a[0], s.a[1]), f.toWorld(s.b[0], s.b[1])]);
}

/** Liang-Barsky: does segment p->q intersect the axis-aligned box |x|<=hx, |z|<=hz? */
function segHitsBox(p: Pt, q: Pt, hx: number, hz: number) {
  let t0 = 0, t1 = 1;
  const dx = q[0] - p[0], dz = q[1] - p[1];
  const clip = (pp: number, qq: number) => {
    if (Math.abs(pp) < 1e-9) return qq >= 0;
    const r = qq / pp;
    if (pp < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
    else { if (r < t0) return false; if (r < t1) t1 = r; }
    return true;
  };
  return clip(-dx, p[0] + hx) && clip(dx, hx - p[0]) && clip(-dz, p[1] + hz) && clip(dz, hz - p[1]) && t0 <= t1;
}

/** ids of objects whose footprint crosses a wall */
export function wallClashes(unit: Unit, objects: SceneObject[], walls = worldWalls(unit)): Set<string> {
  const out = new Set<string>();
  if (!walls.length) return out;
  for (const o of objects) {
    if (SKIP.has(o.kind)) continue;
    const it = libById(o.kind);
    if (!it || it.outdoor) continue;
    const hx = (it.size[0] * o.scale) / 2 + HALF_WALL - TOL;
    const hz = (it.size[1] * o.scale) / 2 + HALF_WALL - TOL;
    if (hx <= 0 || hz <= 0) continue;
    const c = Math.cos(-o.rotationY), s = Math.sin(-o.rotationY);
    // into the object's local frame (three.js rotation about +Y)
    const local = (p: Pt): Pt => {
      const x = p[0] - o.position[0], z = p[1] - o.position[2];
      return [x * c + z * s, -x * s + z * c];
    };
    if (walls.some(([a, b]) => segHitsBox(local(a), local(b), hx, hz))) out.add(o.id);
  }
  return out;
}

export interface WalkStop { id: string; kind: RoomKind; x: number; z: number; label: string }

/** One stop per room (centre), skipping tiny service rooms. */
export function walkStops(unit: Unit): WalkStop[] {
  if (unit.kind !== "flat") return [];
  const f = flatGeom(unit);
  return f.plan.rooms
    .filter((r) => r.w * r.h >= 3 && r.kind !== "utility")
    .map((r) => {
      const [x, z] = f.toWorld(r.x + r.w / 2, r.y + r.h / 2);
      return { id: r.id, kind: r.kind, x, z, label: r.label };
    });
}

/** Where to start the walk: the room nearest the main door. */
export function firstStop(unit: Unit, stops: WalkStop[]) {
  if (!stops.length) return null;
  const f = flatGeom(unit);
  const [ex, ez] = f.toWorld(f.plan.entry.x, f.plan.entry.y);
  return stops.reduce((best, s) => (Math.hypot(s.x - ex, s.z - ez) < Math.hypot(best.x - ex, best.z - ez) ? s : best), stops[0]);
}
