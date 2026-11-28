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
  /** designed views: camera pitch in degrees (negative looks down); default a slight -9.5 */
  pitch?: number;
  /**
   * portrait screens (phones): a view from further back (bedrooms: deeper into the corner, the bed centre in the
   * middle of the frame, looking a little down), since a tall frame is narrow even with the wider lens
   */
  tall?: { eye: [number, number]; heading: [number, number]; pitch?: number };
}

type Room = ReturnType<typeof flatGeom>["plan"]["rooms"][number];
type PlanPt = [number, number];

/**
 * Bedroom view: stand where the room allows the longest clear view of the bed (clear of the wardrobe,
 * the walls and the door swing, with no door leaf or wardrobe in the line of sight) and face the bed, so it opens on the bed and its headboard wall, never on
 * the wardrobe or from over the foot of the bed. The bed is assumed against the headboard fixture wall.
 */
function bedroomView(plan: ReturnType<typeof flatGeom>["plan"], r: Room, tall = false): { eye: PlanPt; aim: PlanPt } | null {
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
    // 0.3 m past both ends too: standing beside a wardrobe's end panel puts it across a side of the frame
    add(onWall(x.side, x.u0 - 0.3, 0), onWall(x.side, x.u1 + 0.3, 0.95));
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
  // 0.75 m off every wall: closer, a wall or door jamb beside the camera fills a side of the (wide) frame. A
  // portrait frame is narrow, so it may stand 0.45 m off the walls, further from the bed.
  const inset = tall ? 0.45 : 0.75;
  for (let x = r.x + inset; x <= r.x + r.w - inset + 1e-6; x += 0.05) {
    for (let y = r.y + inset; y <= r.y + r.h - inset + 1e-6; y += 0.05) {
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
  // aim at the bed centre, nudged toward the headboard so the headboard wall is in frame (portrait: the bed
  // centre itself, so its footprint fills the narrow frame)
  return { eye: best.p, aim: tall ? bed : aim };
}

/**
 * Pooja room: it is too small to stand in, so look into it from the room outside its door (the shrine and the
 * vilakku in front of it framed by the arch), up to 1.2 m back from the opening, looking slightly down at the shrine.
 */
function poojaView(plan: ReturnType<typeof flatGeom>["plan"], r: Room): { eye: PlanPt; aim: PlanPt } | null {
  const fx = FIXTURES[plan.type]?.find((x) => x.room === r.id && x.type === "pooja");
  const on = (a: number, lo: number, hi: number) => a > lo - 1e-6 && a < hi + 1e-6;
  const door = plan.doors.find((d) => (d.orient === "h" ? (Math.abs(d.y - r.y) < 1e-6 || Math.abs(d.y - r.y - r.h) < 1e-6) && on(d.x, r.x, r.x + r.w) : (Math.abs(d.x - r.x) < 1e-6 || Math.abs(d.x - r.x - r.w) < 1e-6) && on(d.y, r.y, r.y + r.h)));
  if (!door) return null;
  // outward direction through the door
  const out: PlanPt = door.orient === "h" ? [0, Math.abs(door.y - r.y) < 1e-6 ? -1 : 1] : [Math.abs(door.x - r.x) < 1e-6 ? -1 : 1, 0];
  // as far back as 1.2 m, but never inside a door leaf's swing (the 3BHK main door opens into the kitchen right
  // there) nor looking through one
  const swings = [...plan.doors, plan.entry].filter((d) => !d.arch && d !== door)
    .map((d) => (d.orient === "h" ? [d.x - d.w / 2 - 0.1, d.y - d.w - 0.1, d.x + d.w / 2 + 0.1, d.y + d.w + 0.1] : [d.x - d.w - 0.1, d.y - d.w / 2 - 0.1, d.x + d.w + 0.1, d.y + d.w / 2 + 0.1]));
  const blocked = (x: number, y: number) => swings.some(([x0, y0, x1, y1]) => x > x0 && x < x1 && y > y0 && y < y1);
  // the line of sight may also come in a little off the door's axis (a diagonal view through the opening)
  const side: PlanPt = [Math.abs(out[1]), Math.abs(out[0])];
  let eye: PlanPt = [door.x + out[0] * 0.6, door.y + out[1] * 0.6], score = -Infinity;
  for (const d of [1.3, 1.2, 1.0, 0.85, 0.7]) {
    for (const o of [0, -0.25, 0.25, -0.4, 0.4]) {
      if (Math.abs(o) > door.w / 2) continue;
      const p: PlanPt = [door.x + out[0] * d + side[0] * o, door.y + out[1] * d + side[1] * o];
      let clear = true;
      for (let t = 0; t <= 1 && clear; t += 0.04) if (blocked(p[0] + (door.x - p[0]) * t, p[1] + (door.y - p[1]) * t)) clear = false;
      const sc = d - 0.6 * Math.abs(o);
      if (clear && sc > score) { score = sc; eye = p; }
    }
  }
  // the shrine centre on its wall, else the far side of the room
  let aim: PlanPt = [door.x - out[0] * (door.orient === "h" ? r.h : r.w), door.y - out[1] * (door.orient === "h" ? r.h : r.w)];
  if (fx) {
    const um = (fx.u0 + fx.u1) / 2;
    aim = fx.side === "left" ? [r.x, um] : fx.side === "right" ? [r.x + r.w, um] : fx.side === "top" ? [um, r.y] : [um, r.y + r.h];
  }
  return { eye, aim };
}

/**
 * Kitchen: face the counter run. kitchen.ts puts the primary run on the wall with the longest stretch free of
 * doors (a window wins ties); stand as far from it as the room allows, clear of every door leaf's swing and with
 * no leaf in the line of sight, so the stop never opens on an open door or a void beyond it.
 */
function kitchenView(plan: ReturnType<typeof flatGeom>["plan"], r: Room): { eye: PlanPt; aim: PlanPt } | null {
  const all = [...plan.doors, plan.entry];
  type Wall = { side: "left" | "right" | "top" | "bottom"; free: number; mid: PlanPt; inward: PlanPt };
  const sides: Wall[] = (["top", "bottom", "left", "right"] as const).map((side) => {
    const h = side === "top" || side === "bottom";
    const c = side === "top" ? r.y : side === "bottom" ? r.y + r.h : side === "left" ? r.x : r.x + r.w;
    const a = h ? r.x : r.y, b = h ? r.x + r.w : r.y + r.h;
    // longest stretch of this wall between doors
    const cuts = all.filter((d) => (d.orient === "h") === h && Math.abs((h ? d.y : d.x) - c) < 1e-6)
      .map((d) => [(h ? d.x : d.y) - d.w / 2, (h ? d.x : d.y) + d.w / 2]).sort((p, q) => p[0] - q[0]);
    let free = 0, at = a, best: [number, number] = [a, a];
    for (const [c0, c1] of [...cuts, [b, b]]) { if (c0 - at > free) { free = c0 - at; best = [at, c0]; } at = Math.max(at, c1); }
    const win = (plan.windows ?? []).some((w) => (w.orient === "h") === h && Math.abs((h ? w.y : w.x) - c) < 1e-6 && (h ? w.x : w.y) > a && (h ? w.x : w.y) < b);
    const m = (best[0] + best[1]) / 2;
    const mid: PlanPt = h ? [m, c] : [c, m];
    const inward: PlanPt = side === "top" ? [0, 1] : side === "bottom" ? [0, -1] : side === "left" ? [1, 0] : [-1, 0];
    return { side, free: free + (win ? 0.35 : 0), mid, inward };
  });
  const run = sides.sort((p, q) => q.free - p.free)[0];
  if (!run || run.free < 1) return null;
  const aim: PlanPt = [run.mid[0] + run.inward[0] * 0.3, run.mid[1] + run.inward[1] * 0.3];
  const swings = all.filter((d) => !d.arch)
    .map((d) => (d.orient === "h" ? [d.x - d.w / 2 - 0.1, d.y - d.w - 0.1, d.x + d.w / 2 + 0.1, d.y + d.w + 0.1] : [d.x - d.w - 0.1, d.y - d.w / 2 - 0.1, d.x + d.w + 0.1, d.y + d.w / 2 + 0.1]));
  const blocked = (x: number, y: number) => swings.some(([x0, y0, x1, y1]) => x > x0 && x < x1 && y > y0 && y < y1);
  let best: { p: PlanPt; s: number } | null = null;
  for (let x = r.x + 0.6; x <= r.x + r.w - 0.6 + 1e-6; x += 0.05) {
    for (let y = r.y + 0.6; y <= r.y + r.h - 0.6 + 1e-6; y += 0.05) {
      if (blocked(x, y)) continue;
      const d0 = Math.atan2(aim[1] - y, aim[0] - x), far = Math.hypot(aim[0] - x, aim[1] - y);
      let clear = true;
      for (const da of [-30, -15, 0, 15, 30]) {
        const ang = d0 + (da * Math.PI) / 180;
        for (let t = 0.2; t < far && clear; t += 0.1) if (blocked(x + Math.cos(ang) * t, y + Math.sin(ang) * t)) clear = false;
      }
      if (clear && (!best || far > best.s)) best = { p: [x, y], s: far };
    }
  }
  return best && best.s > 1.2 ? { eye: best.p, aim } : null;
}

/** dining seen from the living room through the opening between them (the pendants stay clear of the lens) */
function diningView(plan: ReturnType<typeof flatGeom>["plan"], r: Room, liv: Room): { eye: PlanPt; aim: PlanPt } | null {
  const shared = (d: (typeof plan.doors)[number]) => d.arch && (d.orient === "v"
    ? (Math.abs(d.x - r.x) < 1e-6 || Math.abs(d.x - r.x - r.w) < 1e-6) && (Math.abs(d.x - liv.x) < 1e-6 || Math.abs(d.x - liv.x - liv.w) < 1e-6) && d.y > r.y && d.y < r.y + r.h
    : (Math.abs(d.y - r.y) < 1e-6 || Math.abs(d.y - r.y - r.h) < 1e-6) && (Math.abs(d.y - liv.y) < 1e-6 || Math.abs(d.y - liv.y - liv.h) < 1e-6) && d.x > r.x && d.x < r.x + r.w);
  const arch = plan.doors.find(shared);
  if (!arch) return null;
  // into the living room, 1 m back from the opening and a little off its centre line toward the balcony side,
  // so the table is seen slightly from the side and the far end of the dining is in frame
  if (arch.orient === "v") {
    const toLiv = Math.sign(liv.x + liv.w / 2 - arch.x) || -1;
    const eye: PlanPt = [arch.x + toLiv * 1.0, arch.y - 0.2];
    const far = toLiv < 0 ? r.x + r.w : r.x;
    return { eye, aim: [far, r.y + r.h / 2 + 0.05] };
  }
  const toLiv = Math.sign(liv.y + liv.h / 2 - arch.y) || -1;
  const eye: PlanPt = [arch.x - 0.2, arch.y + toLiv * 1.0];
  const far = toLiv < 0 ? r.y + r.h : r.y;
  return { eye, aim: [r.x + r.w / 2 + 0.05, far] };
}

/** One stop per room (centre), skipping tiny service rooms (a pooja room gets a view through its door). */
export function walkStops(unit: Unit): WalkStop[] {
  if (unit.kind !== "flat") return [];
  const f = flatGeom(unit);
  const liv = f.plan.rooms.find((r) => r.kind === "living");
  const aimFrom = (stop: WalkStop, v: { eye: PlanPt; aim: PlanPt }, pitch?: number) => {
    const [ex, ez] = f.toWorld(v.eye[0], v.eye[1]);
    const [ax, az] = f.toWorld(v.aim[0], v.aim[1]);
    const n = Math.hypot(ax - ex, az - ez) || 1;
    stop.eye = [ex, ez];
    stop.heading = [(ax - ex) / n, (az - ez) / n];
    if (pitch !== undefined) stop.pitch = pitch;
  };
  return f.plan.rooms
    .filter((r) => (r.w * r.h >= 3 && r.kind !== "utility") || (r.kind === "pooja" && !!poojaView(f.plan, r)))
    .map((r) => {
      const [x, z] = f.toWorld(r.x + r.w / 2, r.y + r.h / 2);
      const stop: WalkStop = { id: r.id, kind: r.kind, x, z, label: r.label };
      if (r.kind === "bedroom") {
        const v = bedroomView(f.plan, r);
        if (v) aimFrom(stop, v);
        const t = bedroomView(f.plan, r, true);
        if (v && t) {
          const tall = { ...stop };
          aimFrom(tall, t, -15);
          stop.tall = { eye: tall.eye!, heading: tall.heading!, pitch: tall.pitch };
        }
      } else if (r.kind === "kitchen") {
        const v = kitchenView(f.plan, r);
        if (v) aimFrom(stop, v, -14);
      } else if (r.kind === "pooja") {
        const v = poojaView(f.plan, r);
        if (v) aimFrom(stop, v, -15);
      } else if (r.kind === "dining" && liv && diningView(f.plan, r, liv)) {
        // the pendants hang at eye height over the table (shell.ts): look in from the living room, past the
        // opening, slightly down so the table top reads
        aimFrom(stop, diningView(f.plan, r, liv)!, -13);
      } else if (r.kind === "dining" && liv) {
        // no opening to the living room: stand at the living-room end, beside the pendants' line, and look
        // down the length of the dining (table, back wall, mandir in a 2BHK)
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
