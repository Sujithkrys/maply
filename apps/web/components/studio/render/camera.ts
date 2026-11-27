/**
 * Camera composition for the studio (spec §2 Camera): hero 3/4 view with fov 35-40 that frames the
 * subject at ~60% of the frame, front elevation on a long lens, top plan. Pure maths.
 */
import type { Vec3 } from "@/lib/scene/types";

export interface Subject {
  /** centre XZ, footprint size, height (m) */
  x: number; z: number; w: number; d: number; h: number;
  /** base height of the subject (top of ground) */
  y0?: number;
  /** hero side: 1 = from the front-right, -1 = front-left (the side with lower neighbours) */
  side?: number;
}
export interface Shot { pos: Vec3; look: Vec3; fov: number }
export type ShotKind = "iso" | "front" | "top";

const RAD = Math.PI / 180;

/** distance at which a box (corner list) fits `fill` of the frame from direction `dir` */
function fitDistance(corners: Vec3[], look: Vec3, dir: Vec3, fovDeg: number, aspect: number, fill: number) {
  // camera basis
  const f: Vec3 = [-dir[0], -dir[1], -dir[2]];
  let r: Vec3 = [f[2], 0, -f[0]]; // f x up (up = Y), points right
  const rl = Math.hypot(r[0], r[2]) || 1;
  r = [-r[0] / rl, 0, -r[2] / rl];
  const u: Vec3 = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const tv = Math.tan((fovDeg * RAD) / 2), th = tv * aspect;
  let need = 0;
  for (const c of corners) {
    const p: Vec3 = [c[0] - look[0], c[1] - look[1], c[2] - look[2]];
    const x = p[0] * r[0] + p[1] * r[1] + p[2] * r[2];
    const y = p[0] * u[0] + p[1] * u[1] + p[2] * u[2];
    const z = p[0] * f[0] + p[1] * f[1] + p[2] * f[2]; // towards the camera is negative f
    // depth = dist + z; projected |x| / depth <= th * fill
    need = Math.max(need, Math.abs(x) / (th * fill) - z, Math.abs(y) / (tv * fill) - z);
  }
  return need;
}

function corners(s: Subject): Vec3[] {
  const y0 = s.y0 ?? 0;
  const out: Vec3[] = [];
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) for (const y of [y0, y0 + s.h]) out.push([s.x + (dx * s.w) / 2, y, s.z + (dz * s.d) / 2]);
  return out;
}

/**
 * kind "iso": 3/4 hero from the front-right; exteriors sit at 6-12 m eye height, interiors
 * (dollhouse) look down at ~50 degrees. "front": long-lens elevation. "top": plan view.
 */
export function shotFor(kind: ShotKind, s: Subject, aspect: number, interior: boolean): Shot {
  const y0 = s.y0 ?? 0;
  if (kind === "top") {
    const fov = 30;
    const look: Vec3 = [s.x, y0, s.z];
    const d = fitDistance(corners({ ...s, h: 0.01 }), look, [0, 1, 0.0001], fov, aspect, 0.86);
    return { pos: [s.x, y0 + d, s.z + 0.01], look, fov };
  }
  if (kind === "front") {
    const fov = 20;
    const look: Vec3 = [s.x, y0 + s.h * 0.45, s.z];
    const el = (interior ? 32 : 4) * RAD;
    const dir: Vec3 = [0, Math.sin(el), Math.cos(el)];
    const d = fitDistance(corners(s), look, dir, fov, aspect, interior ? 0.86 : 0.7);
    return { pos: [look[0] + dir[0] * d, look[1] + dir[1] * d, look[2] + dir[2] * d], look, fov };
  }
  // hero 3/4
  const fov = 38;
  // exteriors: a flatter 3/4 (26°) and a little higher, so a same-height neighbour on the camera side
  // does not cut into the house
  const az = (interior ? 36 : 26) * RAD * (s.side ?? 1);
  // portrait frames look further down on a dollhouse so the plan fills the height too
  const el = (interior ? (aspect < 1 ? 60 : 48) : 19) * RAD;
  const dir: Vec3 = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
  // aim a little above the middle so the subject sits on the lower thirds with sky above
  const look: Vec3 = [s.x, y0 + s.h * (interior ? 0.1 : 0.4), s.z];
  const d = fitDistance(corners(s), look, dir, fov, aspect, interior ? 0.94 : 0.64);
  const pos: Vec3 = [look[0] + dir[0] * d, look[1] + dir[1] * d, look[2] + dir[2] * d];
  return { pos, look, fov };
}
