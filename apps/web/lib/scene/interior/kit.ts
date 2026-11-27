/**
 * Shared context for the interior kit builders: plan -> world mapping and plan-space box helpers.
 * Plan metres: x right, y down (top = facing). World: x' = W/2 - x, z' = D/2 - y, +Y up.
 */
import * as THREE from "three";
import type { FloorPlan, Room } from "@/lib/floorplans";
import type { InteriorScheme } from "@/lib/scene/interior/catalog";
import { Batch, type BoxOpts, type Finish } from "@/lib/scene/interior/batch";
import { FACE, T_EXT, edgesOf, type Edge, type Opening, type Orient } from "@/lib/scene/interior/plan";

export interface Ctx {
  plan: FloorPlan;
  W: number; D: number;
  b: Batch;
  s: InteriorScheme;
  ops: Opening[];
  dollhouse: boolean;
  /** height walls are built to (cut in dollhouse, ceiling otherwise) */
  H: number;
}

export function makeCtx(plan: FloorPlan, s: InteriorScheme, ops: Opening[], dollhouse: boolean, H: number): Ctx {
  return { plan, W: plan.width, D: plan.depth, b: new Batch(dollhouse ? H : Infinity), s, ops, dollhouse, H };
}

export const wx = (c: Ctx, px: number) => c.W / 2 - px;
export const wz = (c: Ctx, py: number) => c.D / 2 - py;

/** axis-aligned plan rectangle [x0,x1] x [y0,y1] from height h0 to h1 */
export function prect(c: Ctx, x0: number, y0: number, x1: number, y1: number, h0: number, h1: number, f: Finish, o: BoxOpts = {}) {
  return c.b.aabb(wx(c, x0), h0, wz(c, y0), wx(c, x1), h1, wz(c, y1), f, o);
}

/** a box against a wall line: along [a,b], normal offsets [n0,n1] from the line c */
export function lineRect(c: Ctx, orient: Orient, line: number, a: number, b: number, n0: number, n1: number, h0: number, h1: number, f: Finish, o: BoxOpts = {}) {
  const lo = line + Math.min(n0, n1), hi = line + Math.max(n0, n1);
  return orient === "h" ? prect(c, a, lo, b, hi, h0, h1, f, o) : prect(c, lo, a, hi, b, h0, h1, f, o);
}

/** offset of a room's inner wall face from the edge line */
export const faceOff = (r: Room) => (r.kind === "balcony" ? T_EXT - FACE : FACE);

/**
 * Local frame against a room edge: u along the wall, d = depth into the room from the inner face.
 * frame.rect(u0,u1,d0,d1,h0,h1) places an axis-aligned box.
 */
export interface WallFrame {
  e: Edge;
  /** plan point at (u, d) */
  at: (u: number, d: number) => [number, number];
  rect: (u0: number, u1: number, d0: number, d1: number, h0: number, h1: number, f: Finish, o?: BoxOpts) => number;
  /** world-space rotation about Y that turns local +Z (furniture front) to face into the room */
  rotY: number;
}
export function wallFrame(c: Ctx, e: Edge, off = faceOff(e.room)): WallFrame {
  const sgn = e.n[0] + e.n[1]; // +1 when the room is on the positive side
  const at = (u: number, d: number): [number, number] => (e.orient === "h" ? [u, e.c + sgn * (off + d)] : [e.c + sgn * (off + d), u]);
  const rect = (u0: number, u1: number, d0: number, d1: number, h0: number, h1: number, f: Finish, o: BoxOpts = {}) =>
    lineRect(c, e.orient, e.c, Math.min(u0, u1), Math.max(u0, u1), sgn * (off + d0), sgn * (off + d1), h0, h1, f, o);
  // plan direction n -> world (-nx, -ny); rotation that maps +Z to that = atan2(dx, dz)
  const rotY = Math.atan2(-e.n[0], -e.n[1]);
  return { e, at, rect, rotY };
}

export function edge(r: Room, side: Edge["side"]) {
  return edgesOf(r).find((e) => e.side === side)!;
}

export function roomById(c: Ctx, id: string) {
  return c.plan.rooms.find((r) => r.id === id);
}

/** world position of a plan point at height y */
export function wpos(c: Ctx, p: [number, number], y = 0): [number, number, number] {
  return [wx(c, p[0]), y, wz(c, p[1])];
}

export const M4 = {
  t: (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z),
  ry: (a: number) => new THREE.Matrix4().makeRotationY(a),
  rx: (a: number) => new THREE.Matrix4().makeRotationX(a),
  rz: (a: number) => new THREE.Matrix4().makeRotationZ(a),
  s: (x: number, y: number, z: number) => new THREE.Matrix4().makeScale(x, y, z),
};
/** compose: applied right-to-left like math (last arg first) */
export function chain(...ms: THREE.Matrix4[]) {
  const out = new THREE.Matrix4();
  for (const m of ms) out.multiply(m);
  return out;
}
