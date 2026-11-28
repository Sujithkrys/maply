/**
 * Flat interiors: furniture-fit check (does an object cross a wall?) and eye-level walk stops.
 * Pure geometry on the floor-plan walls from lib/scene/templates.ts.
 */
import type { Unit } from "@/lib/mock";
import type { RoomKind } from "@/lib/floorplans";
import type { SceneObject } from "@/lib/scene/types";
import { libById } from "@/lib/scene/library";
import { flatGeom, flatWalls, type Pt } from "@/lib/scene/templates";
import { FIXTURES } from "@/lib/scene/interior/fixtures";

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

export interface WalkStop {
  id: string; kind: RoomKind; x: number; z: number; label: string;
  /** world XZ direction to face when the walk starts here (from the overview) */
  heading?: [number, number];
  /**
   * world XZ where the camera stands on arrival (x/z stay the room centre for the floor dot). With `eye`
   * the camera always faces `heading`, whichever way the walk came from.
   */
  eye?: [number, number];
}

type Room = ReturnType<typeof flatGeom>["plan"]["rooms"][number];
type PlanPt = [number, number];

/**
 * Bedroom view: stand where the room allows the longest clear view of the bed (clear of the wardrobe,
 * the walls and the door swing, with no door leaf or wardrobe in the line of sight) and face the bed, so it opens on the bed and its headboard wall, never on
 * the wardrobe or from over the foot of the bed. The bed is assumed against the headboard fixture wall.
 */
function bedroomView(plan: ReturnType<typeof flatGeom>["plan"], r: Room): { eye: PlanPt; aim: PlanPt } | null {
  const fx = FIXTURES[plan.type]?.filter((x) => x.room === r.id) ?? [];
  const hb = fx.find((x) => x.type === "headboard");
  if (!hb) return null;
  // plan point on a wall of the room at distance u along it, plus the inward normal
  const onWall = (side: string, u: number, d: number): PlanPt =>
    side === "left" ? [r.x + d, u] : side === "right" ? [r.x + r.w - d, u] : side === "top" ? [u, r.y + d] : [u, r.y + r.h - d];
  const um = (hb.u0 + hb.u1) / 2;
  const bed = onWall(hb.side, um, 1.1); // bed centre: about half a bed length off the headboard wall
  // keep-out zones: the bed (2.2 x 2.0 m, plus 0.25 m), wardrobes / study desks (0.65 m deep, plus 0.3 m)
  const boxes: [number, number, number, number][] = [];
  const add = (a: PlanPt, b: PlanPt) => boxes.push([Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]);
  add(onWall(hb.side, um - 1.25, 0), onWall(hb.side, um + 1.25, 2.45));
  const solid: [number, number, number, number][] = [];
  for (const x of fx) {
    if (x.type !== "wardrobe" && x.type !== "study") continue;
    add(onWall(x.side, x.u0, 0), onWall(x.side, x.u1, 0.95));
    const p0 = onWall(x.side, x.u0, 0), p1 = onWall(x.side, x.u1, 0.65);
    solid.push([Math.min(p0[0], p1[0]), Math.min(p0[1], p1[1]), Math.max(p0[0], p1[0]), Math.max(p0[1], p1[1])]);
  }
  // door leaves swing up to a leaf width into either room: never stand there or look through there
  const doors: [number, number, number, number][] = plan.doors
    .filter((d) => !d.arch)
    .map((d) => (d.orient === "h" ? [d.x - d.w / 2 - 0.1, d.y - d.w - 0.1, d.x + d.w / 2 + 0.1, d.y + d.w + 0.1] : [d.x - d.w - 0.1, d.y - d.w / 2 - 0.1, d.x + d.w + 0.1, d.y + d.w / 2 + 0.1]));
  const inBox = (x: number, y: number, [x0, y0, x1, y1]: [number, number, number, number]) => x > x0 && x < x1 && y > y0 && y < y1;
  const aim = onWall(hb.side, um, 0.8);
  let best: { p: PlanPt; s: number } | null = null;
  for (let x = r.x + 0.45; x <= r.x + r.w - 0.45 + 1e-6; x += 0.05) {
    for (let y = r.y + 0.45; y <= r.y + r.h - 0.45 + 1e-6; y += 0.05) {
      if (boxes.some((b) => inBox(x, y, b)) || doors.some((b) => inBox(x, y, b))) continue;
      // a clear frame: rays across the middle of the view (+-28 deg) meet no door leaf or wardrobe before the bed
      const d0 = Math.atan2(aim[1] - y, aim[0] - x), far = Math.hypot(aim[0] - x, aim[1] - y);
      let clear = true;
      for (const da of [-28, -14, 0, 14, 28]) {
        const ang = d0 + (da * Math.PI) / 180;
        for (let t = 0.2; t < far && clear; t += 0.1) {
          const px = x + Math.cos(ang) * t, py = y + Math.sin(ang) * t;
          if (doors.some((bx) => inBox(px, py, bx)) || solid.some((bx) => inBox(px, py, bx))) clear = false;
        }
      }
      if (!clear) continue;
      // as far from the bed as the room allows: the whole bed and its headboard wall in frame
      const s = Math.hypot(x - bed[0], y - bed[1]);
      if (!best || s > best.s) best = { p: [x, y], s };
    }
  }
  if (!best) return null;
  // aim at the bed centre, nudged toward the headboard so the headboard wall is in frame
  return { eye: best.p, aim };
}

/** One stop per room (centre), skipping tiny service rooms. Bedrooms and the dining get a designed view. */
export function walkStops(unit: Unit): WalkStop[] {
  if (unit.kind !== "flat") return [];
  const f = flatGeom(unit);
  const liv = f.plan.rooms.find((r) => r.kind === "living");
  return f.plan.rooms
    .filter((r) => r.w * r.h >= 3 && r.kind !== "utility")
    .map((r) => {
      const [x, z] = f.toWorld(r.x + r.w / 2, r.y + r.h / 2);
      const stop: WalkStop = { id: r.id, kind: r.kind, x, z, label: r.label };
      if (r.kind === "bedroom") {
        const v = bedroomView(f.plan, r);
        if (v) {
          const [ex, ez] = f.toWorld(v.eye[0], v.eye[1]);
          const [ax, az] = f.toWorld(v.aim[0], v.aim[1]);
          const n = Math.hypot(ax - ex, az - ez) || 1;
          stop.eye = [ex, ez];
          stop.heading = [(ax - ex) / n, (az - ez) / n];
        }
      } else if (r.kind === "dining" && liv) {
        // the pendants hang at eye height over the room centre (shell.ts): stand at the living-room end,
        // beside their line, and look down the length of the dining (table, back wall, mandir in a 2BHK)
        const long = r.w >= r.h;
        const toLiv = long ? Math.sign(liv.x + liv.w / 2 - (r.x + r.w / 2)) || -1 : Math.sign(liv.y + liv.h / 2 - (r.y + r.h / 2)) || -1;
        const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
        const side = Math.min(0.35, (long ? r.h : r.w) / 2 - 0.4);
        const eye: PlanPt = long ? [cx + toLiv * (r.w / 2 - 0.5), cy + side] : [cx + side, cy + toLiv * (r.h / 2 - 0.5)];
        const aim: PlanPt = long ? [cx - toLiv * (r.w / 2), cy + side] : [cx + side, cy - toLiv * (r.h / 2)];
        const [ex, ez] = f.toWorld(eye[0], eye[1]);
        const [ax, az] = f.toWorld(aim[0], aim[1]);
        const n = Math.hypot(ax - ex, az - ez) || 1;
        stop.eye = [ex, ez];
        stop.heading = [(ax - ex) / n, (az - ez) / n];
      }
      return stop;
    });
}

/** Where to start the walk: the room nearest the main door. */
export function firstStop(unit: Unit, stops: WalkStop[]) {
  if (!stops.length) return null;
  const f = flatGeom(unit);
  const [ex, ez] = f.toWorld(f.plan.entry.x, f.plan.entry.y);
  return stops.reduce((best, s) => (Math.hypot(s.x - ex, s.z - ez) < Math.hypot(best.x - ex, best.z - ez) ? s : best), stops[0]);
}

/**
 * Where a client's walk begins in a flat: standing at eye level in the living room's balcony-side corner
 * farthest from the dining, looking diagonally across the living room into the dining area, so the room
 * reads end to end (sofa and rug, TV wall, the opening to the dining) and the view is never against a wall
 * or from behind the sofa. Other units (or plans without a living room) start at the room nearest the door.
 */
export function walkStartStop(unit: Unit, stops: WalkStop[]): WalkStop | null {
  const liv = stops.find((s) => s.kind === "living");
  if (unit.kind !== "flat" || !liv) return firstStop(unit, stops);
  const f = flatGeom(unit);
  const L = f.plan.rooms.find((r) => r.kind === "living");
  if (!L) return liv;
  const D = f.plan.rooms.find((r) => r.kind === "dining");
  // plan coordinates (x right, y down; the balcony / facing side is the top edge, y = L.y)
  const goal: [number, number] = D ? [D.x + D.w / 2, D.y + D.h / 2] : [L.x + L.w, L.y + L.h];
  const inset = Math.min(0.75, L.w / 4), back = Math.min(0.6, L.h / 4);
  const cands: [number, number][] = [[L.x + inset, L.y + back], [L.x + L.w - inset, L.y + back]];
  const far = (p: [number, number]) => Math.hypot(p[0] - goal[0], p[1] - goal[1]);
  const pick = far(cands[0]) >= far(cands[1]) ? cands[0] : cands[1];
  // aim a little short of the dining centre: the living room fills most of the frame, the dining shows beyond
  const aim: [number, number] = [pick[0] + (goal[0] - pick[0]) * 0.8, pick[1] + (goal[1] - pick[1]) * 0.8];
  const [px, pz] = f.toWorld(pick[0], pick[1]);
  const [ax, az] = f.toWorld(aim[0], aim[1]);
  const n = Math.hypot(ax - px, az - pz) || 1;
  const heading: [number, number] = [(ax - px) / n, (az - pz) / n];
  // the studio rig stands 0.3 m behind the stop point, looking through it along the heading
  return { ...liv, x: px + heading[0] * 0.3, z: pz + heading[1] * 0.3, heading };
}
