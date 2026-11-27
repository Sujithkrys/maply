/** Flat scenes: shell, finishes and default furniture. Owned by the interior kit. */
import * as THREE from "three";
import type { Unit } from "@/lib/mock";
import type { SceneDoc } from "@/lib/scene/types";
import { ball, bar, box, cone, cyl, gable, mat, mix, rod, tcyl, GLASS, GEO, mesh, taper, type BuildOpts, type V3 } from "@/lib/scene/build";
import { flatGeom, flatWalls, plotGeom, type TemplateId } from "@/lib/scene/templates";

export function buildFlat(unit: Unit, M: SceneDoc["materials"], opts: BuildOpts) {
  const g = new THREE.Group();
  const F = flatGeom(unit);
  const { plan, W, D } = F;
  // structural slab + a hint of the floor below
  box(g, [W + 0.6, 0.2, D + 0.6], [0, -0.22, 0], "#BDB8AE", undefined, false);
  box(g, [W + 0.6, 0.02, D + 0.6], [0, -0.42, 0], "#A9A49B", undefined, false);
  const tint: Record<string, string> = {
    bath: "#C8CDD0", balcony: "#B48A6A", kitchen: mix(M.floor, "#9A9488", 0.25), utility: "#B9B6AE",
    pooja: mix(M.floor, "#E8D7B0", 0.5), foyer: mix(M.floor, "#FFFFFF", 0.15),
  };
  for (const r of plan.rooms) {
    const [cx, cz] = F.toWorld(r.x + r.w / 2, r.y + r.h / 2);
    const c = tint[r.kind] ?? M.floor;
    box(g, [r.w, 0.04, r.h], [cx, -0.04, cz], mat(c, { rough: r.kind === "bath" ? 0.4 : 0.75 }), undefined, false);
  }
  const { walls, railings } = flatWalls(plan);
  const WH = opts.dollhouse ? 1.1 : 2.9, T = 0.12;
  const wallM = mat(M.wall, { rough: 0.9 });
  const capM = mat(mix(M.wall, "#3A3631", 0.55));
  for (const s of walls) {
    const [ax, az] = F.toWorld(...s.a), [bx, bz] = F.toWorld(...s.b);
    const horiz = Math.abs(az - bz) < 1e-6;
    const len = Math.hypot(bx - ax, bz - az) + T;
    const size: V3 = horiz ? [len, WH, T] : [T, WH, len];
    box(g, size, [(ax + bx) / 2, 0, (az + bz) / 2], wallM);
    box(g, [size[0] + 0.002, 0.012, size[2] + 0.002], [(ax + bx) / 2, WH, (az + bz) / 2], capM, undefined, false);
  }
  // balcony railings: glass + handrail
  const glass = GLASS();
  const railM = mat("#2E2E30", { rough: 0.4, metal: 0.5 });
  for (const s of railings) {
    const [ax, az] = F.toWorld(...s.a), [bx, bz] = F.toWorld(...s.b);
    const horiz = Math.abs(az - bz) < 1e-6;
    const len = Math.hypot(bx - ax, bz - az);
    box(g, horiz ? [len, 1.0, 0.03] : [0.03, 1.0, len], [(ax + bx) / 2, 0, (az + bz) / 2], glass, undefined, false);
    box(g, horiz ? [len, 0.05, 0.07] : [0.07, 0.05, len], [(ax + bx) / 2, 1.0, (az + bz) / 2], railM);
  }
  // main door leaf (accent) at the entry
  const e = plan.entry;
  const [ex, ez] = F.toWorld(e.x, e.y);
  box(g, e.orient === "v" ? [0.06, opts.dollhouse ? 1.1 : 2.1, e.w] : [e.w, opts.dollhouse ? 1.1 : 2.1, 0.06], [ex + (e.orient === "v" ? -0.03 : 0), 0, ez], mat(M.accent, { rough: 0.5 }));
  return g;
}
