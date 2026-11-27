/**
 * Interior shell: structural slab, floors per room kind, walls with openings (lintels, sills), dollhouse
 * wall caps, 100 mm skirting, bath wall tiles to 2.1 m, thresholds, ceilings + false-ceiling cove with
 * warm LED and downlights (Walk only), and soft interior lights.
 */
import * as THREE from "three";
import type { Room } from "@/lib/floorplans";
import type { Finish } from "@/lib/scene/interior/batch";
import { CEIL, FACE, T_EXT, edgeNeighbours, edgesOf, openingsOn, rectsMinusOpenings, wallPieces, type Opening } from "@/lib/scene/interior/plan";
import { faceOff, lineRect, prect, wallFrame, wpos, type Ctx } from "@/lib/scene/interior/kit";

/** dollhouse wall-cut caps: a subtle warm dark section colour */
export const CAP: Finish = { id: "paint.greige", tint: "#6B635B" };
const SLAB: Finish = { id: "concrete.exposed" };
const CEILING: Finish = { id: "paint.white" };
const LED: Finish = { id: "led.warm" };

export function floorFinish(c: Ctx, r: Room): Finish {
  if (r.kind === "bath") return c.s.bathFloor;
  if (r.kind === "bedroom") {
    const biggest = c.plan.rooms.filter((q) => q.kind === "bedroom").reduce((a, q) => (q.w * q.h > a.w * a.h ? q : a));
    return biggest.id === r.id ? c.s.floor.master : c.s.floor.bedroom;
  }
  return c.s.floor[r.kind];
}

/** floor top height per room (baths and balconies sit a little lower, as built) */
export const floorTop = (r: Room) => (r.kind === "bath" ? -0.015 : r.kind === "balcony" ? -0.025 : 0);

export function buildShell(c: Ctx) {
  const { plan, b } = c;
  /* slab + floors */
  for (const r of plan.rooms) {
    prect(c, r.x - 0.16, r.y - 0.16, r.x + r.w + 0.16, r.y + r.h + 0.16, -0.2, -0.035, SLAB, { shadow: false, clip: false });
    const t = floorTop(r);
    prect(c, r.x, r.y, r.x + r.w, r.y + r.h, t - 0.03, t, floorFinish(c, r), { shadow: false, clip: false });
  }

  /* walls */
  const { walls } = wallPieces(plan);
  for (const p of walls) {
    const ext = (side: "a" | "b") => {
      void side;
      return Math.max(p.negOff, p.posOff);
    };
    const a = p.a - ext("a"), bb = p.b + ext("b");
    const on = openingsOn(c.ops, p.orient, p.c, a, bb);
    for (const r of rectsMinusOpenings(a, bb, 0, c.H, on)) {
      lineRect(c, p.orient, p.c, r.a, r.b, -p.negOff, p.posOff, r.y0, r.y1, c.s.paint);
      if (c.dollhouse && r.y1 >= c.H - 1e-4) {
        lineRect(c, p.orient, p.c, r.a, r.b, -p.negOff - 0.002, p.posOff + 0.002, c.H, c.H + 0.01, CAP, { shadow: false, clip: false });
      }
    }
  }

  /* skirting, bath tiles, balcony wall finish */
  for (const r of plan.rooms) {
    for (const e of edgesOf(r)) {
      const f = wallFrame(c, e);
      for (const s of edgeNeighbours(plan, e)) {
        if (r.kind === "balcony" && !s.other) continue; // railing side
        const trim = r.kind === "balcony" ? 0 : FACE;
        const a = s.a === e.a ? s.a + trim : s.a, bb = s.b === e.b ? s.b - trim : s.b;
        const on = openingsOn(c.ops, e.orient, e.c, a, bb);
        if (r.kind === "bath") {
          for (const q of rectsMinusOpenings(a, bb, floorTop(r), Math.min(2.1, c.H), on)) f.rect(q.a, q.b, -0.001, 0.009, q.y0, q.y1, c.s.bathWall, { shadow: false });
          continue;
        }
        const sk: Finish = c.s.skirting === "floor" ? floorFinish(c, r) : c.s.skirting;
        for (const q of rectsMinusOpenings(a, bb, floorTop(r), floorTop(r) + 0.1, on)) f.rect(q.a, q.b, -0.001, 0.011, q.y0, q.y1, sk, { shadow: false });
      }
    }
  }

  /* thresholds at doors and openings */
  for (const o of c.ops) {
    if (o.kind === "window") continue;
    const negOff = !o.neg || o.neg.kind === "balcony" ? T_EXT - FACE : FACE;
    const posOff = !o.pos || o.pos.kind === "balcony" ? T_EXT - FACE : FACE;
    lineRect(c, o.orient, o.c, o.a, o.b, -negOff - 0.01, posOff + 0.01, -0.03, 0.004, c.s.threshold, { shadow: false, clip: false });
  }

  if (!c.dollhouse) buildCeilings(c);
  buildLights(c);
}

/**
 * Warm 3000K interior light: a few cheap point lights (no shadows), one per main room, tagged
 * userData.interiorLight with their base intensity so night / Lite can scale or drop them.
 * Dollhouse: low pools under the cut. Walls up: from the ceiling, brighter. Plus a dining pendant.
 */
const WARM = "#FFC88A";
function buildLights(c: Ctx) {
  // at most 5 lights (forward shading cost on phones): the biggest living / bedroom / kitchen spaces
  const rooms = c.plan.rooms
    .filter((r) => (r.kind === "living" || r.kind === "dining" || r.kind === "bedroom" || r.kind === "kitchen") && r.w * r.h > 6)
    .sort((p, q) => q.w * q.h - p.w * p.h)
    .slice(0, 5);
  const y = c.dollhouse ? 2.3 : CEIL - 0.35;
  for (const r of rooms) {
    const area = r.w * r.h;
    const base = (c.dollhouse ? 1.6 : 2.2) * Math.min(6, Math.max(1.5, area / 4));
    const L = new THREE.PointLight(WARM, base, Math.max(r.w, r.h) * 1.1 + 1, 2);
    L.position.set(...wpos(c, [r.x + r.w / 2, r.y + r.h / 2], y));
    L.castShadow = false;
    L.userData.interiorLight = true;
    L.userData.baseIntensity = base;
    c.b.extra(L);
  }
  if (c.dollhouse || !c.s.furnished) return;
  // pendant cluster over the dining table
  const din = c.plan.rooms.find((r) => r.kind === "dining");
  if (!din) return;
  const cx = din.x + din.w / 2, cy = din.y + din.h / 2;
  const long = din.w >= din.h;
  for (const k of [-1, 0, 1]) {
    const p: [number, number] = long ? [cx + k * 0.45, cy] : [cx, cy + k * 0.45];
    const top = CEIL, shadeY = 1.62;
    c.b.cyl(0.004, top - shadeY - 0.2, wpos(c, p, shadeY + 0.2), { id: "metal.black" }, { seg: 6, shadow: false, clip: false, layer: "ceiling" });
    c.b.cyl(0.16, 0.2, wpos(c, p, shadeY), { id: "brass" }, { seg: 24, rTop: 0.03, clip: false, layer: "ceiling" });
    c.b.cyl(0.05, 0.02, wpos(c, p, shadeY - 0.005), LED, { seg: 16, shadow: false, clip: false, layer: "ceiling" });
  }
}

/* ---------------- ceilings, cove, downlights, lights (Walk) ---------------- */
function buildCeilings(c: Ctx) {
  const { plan, b } = c;
  const ceil = { layer: "ceiling" as const, shadow: false, clip: false };
  for (const r of plan.rooms) {
    const coveRoom = c.s.cove && (r.kind === "living" || r.kind === "dining" || r.kind === "foyer");
    const off = faceOff(r);
    const x0 = r.x + off, y0 = r.y + off, x1 = r.x + r.w - off, y1 = r.y + r.h - off;
    prect(c, r.x - 0.1, r.y - 0.1, r.x + r.w + 0.1, r.y + r.h + 0.1, CEIL, CEIL + 0.05, CEILING, ceil);
    if (coveRoom && r.w > 1.4 && r.h > 1.4) {
      // false ceiling band 0.5 m wide, 0.26 m drop, upturned lip and warm LED strip on its inner edge
      const bw = Math.min(0.5, r.w * 0.18, r.h * 0.18), bot = CEIL - 0.26;
      const band = (ax0: number, ay0: number, ax1: number, ay1: number) => prect(c, ax0, ay0, ax1, ay1, bot, bot + 0.08, CEILING, ceil);
      band(x0, y0, x1, y0 + bw); band(x0, y1 - bw, x1, y1);
      band(x0, y0 + bw, x0 + bw, y1 - bw); band(x1 - bw, y0 + bw, x1, y1 - bw);
      const ix0 = x0 + bw, iy0 = y0 + bw, ix1 = x1 - bw, iy1 = y1 - bw;
      const lip = 0.02, lh = bot + 0.08, lt = lh + 0.05;
      prect(c, ix0 - lip, iy0 - lip, ix1 + lip, iy0, lh, lt, CEILING, ceil);
      prect(c, ix0 - lip, iy1, ix1 + lip, iy1 + lip, lh, lt, CEILING, ceil);
      prect(c, ix0 - lip, iy0, ix0, iy1, lh, lt, CEILING, ceil);
      prect(c, ix1, iy0, ix1 + lip, iy1, lh, lt, CEILING, ceil);
      // LED strip glowing just inside the lip
      const g = 0.012;
      prect(c, ix0 - 0.07, iy0 - 0.07, ix1 + 0.07, iy0 - 0.07 + g, lh, lh + g, LED, ceil);
      prect(c, ix0 - 0.07, iy1 + 0.07 - g, ix1 + 0.07, iy1 + 0.07, lh, lh + g, LED, ceil);
      prect(c, ix0 - 0.07, iy0 - 0.07, ix0 - 0.07 + g, iy1 + 0.07, lh, lh + g, LED, ceil);
      prect(c, ix1 + 0.07 - g, iy0 - 0.07, ix1 + 0.07, iy1 + 0.07, lh, lh + g, LED, ceil);
      // downlights in the band
      const step = 1.1;
      const spots: [number, number][] = [];
      for (let x = x0 + 0.6; x <= x1 - 0.5; x += step) { spots.push([x, y0 + bw / 2]); spots.push([x, y1 - bw / 2]); }
      for (const [px, py] of spots) b.cyl(0.035, 0.004, [...wpos(c, [px, py], bot - 0.004)] as [number, number, number], LED, { ...ceil, seg: 12 });
    } else if (r.kind !== "balcony" && r.w * r.h > 2) {
      // simple downlights on the flat ceiling
      const nx = Math.max(1, Math.round(r.w / 1.6)), ny = Math.max(1, Math.round(r.h / 1.6));
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        const px = r.x + (r.w * (i + 0.5)) / nx, py = r.y + (r.h * (j + 0.5)) / ny;
        b.cyl(0.04, 0.004, wpos(c, [px, py], CEIL - 0.004), LED, { ...ceil, seg: 12 });
      }
    }
  }
}

export type { Opening };
