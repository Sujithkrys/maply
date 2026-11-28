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
  /** exteriors: the whole plot (centre + size, ground level), framed by the Top view */
  plot?: { x: number; z: number; w: number; d: number };
}
export interface Shot { pos: Vec3; look: Vec3; fov: number }
export type ShotKind = "iso" | "front" | "top";

const RAD = Math.PI / 180;

/** distance at which a box (corner list) fits `fill` of the frame from direction `dir` */
function fitDistance(corners: Vec3[], look: Vec3, dir: Vec3, fovDeg: number, aspect: number, fill: number, fillY = fill) {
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
    need = Math.max(need, Math.abs(x) / (th * fill) - z, Math.abs(y) / (tv * fillY) - z);
  }
  return need;
}

function corners(s: Subject): Vec3[] {
  const y0 = s.y0 ?? 0;
  const out: Vec3[] = [];
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) for (const y of [y0, y0 + s.h]) out.push([s.x + (dx * s.w) / 2, y, s.z + (dz * s.d) / 2]);
  return out;
}

/** exterior hero eye height (m) for a subject of height h: a person on the far footpath / first-floor window, 5–8 m */
export function heroEye(h: number) {
  // open land (empty plot, h ~1.6) reads from a little higher so the ground plane opens up
  if (h < 3) return 9;
  return Math.min(8, Math.max(5, 3.4 + h * 0.3));
}

/**
 * kind "iso": the hero 3/4 view. Exteriors stand across the street at a human 5–8 m eye height (spec §5),
 * aiming so the house fills ~62% of the frame; interiors (dollhouse) look down at ~50 degrees.
 * "front": long-lens elevation from across the road (eye ~ first-floor level). "top": plan view, for plots
 * framed on the whole plot (house + setbacks + the footpath edge).
 */
export function shotFor(kind: ShotKind, s: Subject, aspect: number, interior: boolean): Shot {
  const y0 = s.y0 ?? 0;
  if (kind === "top") {
    const fov = 30;
    if (interior) {
      const look: Vec3 = [s.x, y0, s.z];
      const d = fitDistance(corners({ ...s, h: 0.01 }), look, [0, 1, 0.0001], fov, aspect, 0.86);
      return { pos: [s.x, y0 + d, s.z + 0.01], look, fov };
    }
    // exteriors: a true, centred top-down plan of the whole plot (compound wall to compound wall, plus a strip of
    // footpath), road at the bottom. Portrait phones keep the chips / Call bar clear: the plot fits ~62% of the
    // height (the tour shifts the projection centre into the free band) and ~92% of the width.
    const P = s.plot ?? { x: s.x, z: s.z + 2.3, w: s.w + 3.6, d: s.d + 8 };
    const t: Subject = { x: P.x, z: P.z + 0.6, w: P.w + 1, d: P.d + 1.4, h: 0 };
    const look: Vec3 = [t.x, y0, t.z];
    // a hair off vertical keeps the orbit controls' up vector stable (road side at the bottom of the frame)
    const dir: Vec3 = [0, 1, 0.004];
    const fx = aspect < 0.7 ? 0.92 : 0.84, fy = aspect < 0.7 ? 0.62 : aspect < 1 ? 0.74 : 0.8;
    const pts = [...corners(t), ...corners(s)];
    const d = fitDistance(pts, look, dir, fov, aspect, fx, fy);
    return { pos: [look[0], look[1] + dir[1] * d, look[2] + dir[2] * d], look, fov };
  }
  if (kind === "front") {
    if (interior) {
      const fov = 20;
      const look: Vec3 = [s.x, y0 + s.h * 0.45, s.z];
      const el = 32 * RAD;
      const dir: Vec3 = [0, Math.sin(el), Math.cos(el)];
      const d = fitDistance(corners(s), look, dir, fov, aspect, 0.86);
      return { pos: [look[0] + dir[0] * d, look[1] + dir[1] * d, look[2] + dir[2] * d], look, fov };
    }
    // a slightly lower, closer long lens: the elevation fills ~3/4 of the frame, horizon low, a touch of ground
    const fov = 24;
    const look: Vec3 = [s.x, y0 + s.h * 0.46, s.z];
    let el = 5 * RAD, d = 0;
    for (let i = 0; i < 3; i++) {
      const dir: Vec3 = [0, Math.sin(el), Math.cos(el)];
      d = fitDistance(corners(s), look, dir, fov, aspect, 0.76);
      // eye at about the house's mid height + 2 m, never a steep look down
      el = Math.asin(Math.min(Math.sin(9 * RAD), Math.max(Math.sin(2 * RAD), (y0 + s.h * 0.5 + 2 - look[1]) / d)));
    }
    const dir: Vec3 = [0, Math.sin(el), Math.cos(el)];
    d = fitDistance(corners(s), look, dir, fov, aspect, 0.76);
    return { pos: [look[0] + dir[0] * d, look[1] + dir[1] * d, look[2] + dir[2] * d], look, fov };
  }
  if (interior) {
    const fov = 38;
    const az = 36 * RAD * (s.side ?? 1);
    // portrait frames look further down on a dollhouse so the plan fills the height too
    const el = (aspect < 1 ? 60 : 48) * RAD;
    const dir: Vec3 = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
    const look: Vec3 = [s.x, y0 + s.h * 0.1, s.z];
    const d = fitDistance(corners(s), look, dir, fov, aspect, 0.94);
    return { pos: [look[0] + dir[0] * d, look[1] + dir[1] * d, look[2] + dir[2] * d], look, fov };
  }
  // exterior hero: 3/4 from the lower-neighbour side, eye height 5–8 m, solved with a couple of fixed-point steps
  // a ~40° horizontal lens at least: portrait phones open the vertical fov (capped) instead of backing away
  const fov = Math.min(62, Math.max(36, (2 * Math.atan(Math.tan(20 * RAD) / aspect)) / RAD));
  const az = 33 * RAD * (s.side ?? 1);
  // aim at the facade's middle (a little forward of the box centre): the house sits on the lower-middle of the
  // frame with sky above, and portrait phones keep a calm band of street below
  const look: Vec3 = [s.x, y0 + s.h * (aspect < 1 ? 0.5 : 0.44), s.z + s.d * 0.08];
  const fill = (aspect < 0.6 ? 0.84 : aspect < 1 ? 0.72 : 0.63) * (s.h < 3 ? 1.1 : 1);
  const eye = y0 + heroEye(s.h);
  let el = 10 * RAD, d = 0;
  const dirOf = (e: number): Vec3 => [Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e)];
  for (let i = 0; i < 4; i++) {
    d = fitDistance(corners(s), look, dirOf(el), fov, aspect, fill);
    el = Math.asin(Math.min(Math.sin(30 * RAD), Math.max(Math.sin(3 * RAD), (eye - look[1]) / d)));
  }
  const dir = dirOf(el);
  d = fitDistance(corners(s), look, dir, fov, aspect, fill);
  const pos: Vec3 = [look[0] + dir[0] * d, look[1] + dir[1] * d, look[2] + dir[2] * d];
  return { pos, look, fov };
}
