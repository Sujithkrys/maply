/**
 * Modular kitchen generated from the kitchen room shape: primary run on the longest free wall (sink under
 * the window), a parallel or L second run when the room allows, base cabinets with shutters, drawers and
 * profile handles, quartz counter, backsplash, wall cabinets with under-cabinet LED, hob + chimney, and a
 * fridge / tall unit slot. Bare shell gets the builder's granite platform + sink only.
 */
import * as THREE from "three";
import type { Room } from "@/lib/floorplans";
import type { Finish } from "@/lib/scene/interior/batch";
import { CEIL, FACE, edgesOf, freeSpans, openingsOn, rectsMinusOpenings, subtract, type Edge, type Iv } from "@/lib/scene/interior/plan";
import { wallFrame, wpos, type Ctx, type WallFrame } from "@/lib/scene/interior/kit";

const STEEL: Finish = { id: "metal.brushed" };
const STEEL_IN: Finish = { id: "metal.brushed", tint: "#8C9094" };
const CHROME: Finish = { id: "chrome" };
const BLACK: Finish = { id: "metal.black" };
const HOBTOP: Finish = { id: "quartz.black" };
const BRASS: Finish = { id: "brass" };
const KICK: Finish = { id: "paint.charcoal" };
const LED: Finish = { id: "led.warm" };
const MASONRY: Finish = { id: "plaster.texture" };

const SINK_W = 0.82, SINK_D0 = 0.07, SINK_D1 = 0.52, SINK_DEPTH = 0.2;
const BASE_D = 0.56, CTR_H = 0.9, CTR_T = 0.035, WALL_Y0 = 1.5, WALL_Y1 = 2.2, WALL_D = 0.35;

interface Run { f: WallFrame; u0: number; u1: number }

export function buildKitchens(c: Ctx) {
  for (const r of c.plan.rooms) if (r.kind === "kitchen") kitchen(c, r);
}

function longest(sp: Iv[]): Iv | null {
  return sp.reduce<Iv | null>((b, s) => (!b || s[1] - s[0] > b[1] - b[0] ? s : b), null);
}

function kitchen(c: Ctx, room: Room) {
  const edges = edgesOf(room);
  const info = edges.map((e) => {
    const spans = freeSpans(c.plan, c.ops, e, { pad: 0.06, windows: false, minLen: 0.3 });
    const win = openingsOn(c.ops, e.orient, e.c, e.a, e.b).some((o) => o.kind === "window");
    return { e, spans, best: longest(spans), win };
  });
  const score = (i: (typeof info)[number]) => (i.best ? i.best[1] - i.best[0] : 0) + (i.win ? 0.35 : 0);
  const prim = [...info].sort((p, q) => score(q) - score(p))[0];
  if (!prim?.best) return;
  const runs: Run[] = [{ f: wallFrame(c, prim.e), u0: prim.best[0], u1: prim.best[1] }];
  const opp = info.find((i) => i.e.orient === prim.e.orient && i.e !== prim.e)!;
  const depth = prim.e.orient === "h" ? room.h : room.w;
  // corner zone of the primary run along adjacent walls
  const cornerCut = (e: Edge): Iv => {
    const primNearLow = prim.e.side === "top" || prim.e.side === "left";
    return primNearLow ? [e.a - 1, e.a + FACE + BASE_D + 0.06] : [e.b - FACE - BASE_D - 0.06, e.b + 1];
  };
  let second: Run | null = null;
  if (opp.best && opp.best[1] - opp.best[0] >= 1.2 && depth - 2 * FACE - 2 * (BASE_D + 0.04) >= 1.05) {
    second = { f: wallFrame(c, opp.e), u0: opp.best[0], u1: opp.best[1] };
  } else {
    let bestL: { e: Edge; s: Iv } | null = null;
    for (const i of info) {
      if (i.e.orient === prim.e.orient) continue;
      const cut = cornerCut(i.e);
      for (const s of i.spans) for (const q of subtract(s, [cut], 0.3)) if (!bestL || q[1] - q[0] > bestL.s[1] - bestL.s[0]) bestL = { e: i.e, s: q };
    }
    // an L return only if it reaches the corner (continuous worktop)
    if (bestL && bestL.s[1] - bestL.s[0] >= 0.9) {
      const cut = cornerCut(bestL.e);
      const touches = Math.abs(bestL.s[0] - cut[1]) < 0.02 || Math.abs(bestL.s[1] - cut[0]) < 0.02;
      if (touches) second = { f: wallFrame(c, bestL.e), u0: bestL.s[0], u1: bestL.s[1] };
    }
  }

  /* tall slot: fridge (+ tall unit) */
  let fridge: { f: WallFrame; u0: number; u1: number } | null = null;
  if (c.s.furnished) {
    if (second && second.u1 - second.u0 >= 2.0 && second.f.e.orient === prim.e.orient) {
      fridge = { f: second.f, u0: second.u1 - 0.78, u1: second.u1 };
      second.u1 -= 0.8;
    } else {
      // any other free wall span >= 0.8 m (not used by runs)
      let cand: { e: Edge; s: Iv } | null = null;
      for (const i of info) {
        if (i.e === prim.e || (second && i.e === second.f.e)) continue;
        const cuts: Iv[] = i.e.orient !== prim.e.orient ? [cornerCut(i.e)] : [];
        for (const s of i.spans) for (const q of subtract(s, cuts, 0.3)) if (q[1] - q[0] >= 0.8 && (!cand || q[1] - q[0] > cand.s[1] - cand.s[0])) cand = { e: i.e, s: q };
      }
      if (cand) {
        // push the fridge into the corner end of the span
        const nearHi = Math.abs(cand.s[1] - (cand.e.b - FACE)) < Math.abs(cand.s[0] - (cand.e.a + FACE));
        fridge = nearHi ? { f: wallFrame(c, cand.e), u0: cand.s[1] - 0.78, u1: cand.s[1] } : { f: wallFrame(c, cand.e), u0: cand.s[0], u1: cand.s[0] + 0.78 };
      } else {
        const r0 = runs[0];
        fridge = { f: r0.f, u0: r0.u1 - 0.78, u1: r0.u1 };
        r0.u1 -= 0.8;
      }
    }
  }

  /* sink under the window on the primary run, hob away from it */
  const r0 = runs[0];
  const win = openingsOn(c.ops, prim.e.orient, prim.e.c, r0.u0, r0.u1).find((o) => o.kind === "window");
  const L0 = r0.u1 - r0.u0;
  let sinkU = win ? (win.a + win.b) / 2 : r0.u0 + L0 * 0.3;
  sinkU = Math.min(Math.max(sinkU, r0.u0 + 0.45), r0.u1 - 0.45);
  let hobU: number | null = null;
  let hobRun = r0;
  if (second && second.u1 - second.u0 >= 1.0 && second.f.e.orient === prim.e.orient) {
    hobRun = second;
    hobU = (second.u0 + second.u1) / 2;
  } else {
    const left = sinkU - r0.u0, right = r0.u1 - sinkU;
    if (Math.max(left, right) >= 1.0) hobU = right > left ? Math.min(sinkU + Math.max(0.95, right / 2), r0.u1 - 0.45) : Math.max(sinkU - Math.max(0.95, left / 2), r0.u0 + 0.45);
    else if (second) { hobRun = second; hobU = (second.u0 + second.u1) / 2; }
  }
  if (second) runs.push(second);

  for (const run of runs) baseRun(c, run, run === r0 ? sinkU : null, run === hobRun ? hobU : null);
  sink(c, r0.f, sinkU);
  if (c.s.furnished && hobU !== null) hob(c, hobRun.f, hobU);
  if (c.s.furnished) {
    for (const run of runs) wallCabinets(c, run, run === hobRun ? hobU : null);
  }
  if (fridge) fridgeUnit(c, fridge.f, fridge.u0, fridge.u1);
}

/* ---------------- base run ---------------- */
function baseRun(c: Ctx, run: Run, sinkU: number | null, hobU: number | null) {
  const { f, u0, u1 } = run;
  const s = c.s;
  // backsplash between counter and wall cabinets (or 0.6 m), cut around the window
  const on = openingsOn(c.ops, f.e.orient, f.e.c, u0, u1);
  for (const q of rectsMinusOpenings(u0, u1, CTR_H, CTR_H + 0.62, on)) f.rect(q.a, q.b, -0.001, 0.008, q.y0, q.y1, s.backsplash, { shadow: false });
  // counter (with 20 mm front overhang), cut around an undermount sink
  const cd = BASE_D + 0.045, c0 = CTR_H - CTR_T;
  const sa = sinkU !== null ? sinkU - SINK_W / 2 : null, sb = sinkU !== null ? sinkU + SINK_W / 2 : null;
  if (sa !== null && sb !== null) {
    f.rect(u0, sa, 0, cd, c0, CTR_H, s.counter, { round: 0.004 });
    f.rect(sb, u1, 0, cd, c0, CTR_H, s.counter, { round: 0.004 });
    f.rect(sa, sb, 0, SINK_D0, c0, CTR_H, s.counter);
    f.rect(sa, sb, SINK_D1, cd, c0, CTR_H, s.counter, { round: 0.004 });
  } else f.rect(u0, u1, 0, cd, c0, CTR_H, s.counter, { round: 0.004 });
  if (!s.furnished) {
    // builder's platform: masonry supports + open shelf, no shutters
    const L = u1 - u0, n = Math.max(2, Math.round(L / 0.9) + 1);
    for (let i = 0; i < n; i++) {
      const u = u0 + ((L - 0.075) * i) / (n - 1);
      f.rect(u, u + 0.075, 0, BASE_D, 0, CTR_H - CTR_T, MASONRY);
    }
    f.rect(u0, u1, 0.02, BASE_D - 0.03, 0.42, 0.45, s.counter);
    return;
  }
  // plinth + carcass
  f.rect(u0, u1, 0, BASE_D - 0.06, 0, 0.1, KICK, { shadow: false });
  if (sa !== null && sb !== null) {
    f.rect(u0, sa, 0, BASE_D - 0.002, 0.1, c0, s.kitchenBase);
    f.rect(sb, u1, 0, BASE_D - 0.002, 0.1, c0, s.kitchenBase);
    f.rect(sa, sb, 0, BASE_D - 0.002, 0.1, CTR_H - SINK_DEPTH - 0.03, s.kitchenBase);
    f.rect(sa, sb, SINK_D1, BASE_D - 0.002, CTR_H - SINK_DEPTH - 0.03, c0, s.kitchenBase);
  } else f.rect(u0, u1, 0, BASE_D - 0.002, 0.1, c0, s.kitchenBase);
  // shutters / drawers
  const L = u1 - u0;
  const n = Math.max(1, Math.round(L / 0.55));
  const w = L / n, gap = 0.003, fd0 = BASE_D - 0.002, fd1 = BASE_D + 0.016;
  for (let i = 0; i < n; i++) {
    const a = u0 + i * w + gap, b = u0 + (i + 1) * w - gap, mid = (a + b) / 2;
    const isHob = hobU !== null && Math.abs(mid - hobU) < w * 0.6;
    const isSink = sinkU !== null && Math.abs(mid - sinkU) < w * 0.6;
    const top = CTR_H - CTR_T - 0.004;
    if (isHob) {
      const hs: [number, number][] = [[0.104, 0.36], [0.364, 0.6], [0.604, top]];
      for (const [h0, h1] of hs) {
        f.rect(a, b, fd0, fd1, h0, h1, s.kitchenBase, { round: 0.003 });
        f.rect(mid - 0.16, mid + 0.16, fd1, fd1 + 0.022, h1 - 0.045, h1 - 0.03, s.hardware, { round: 0.004 });
      }
    } else {
      f.rect(a, b, fd0, fd1, 0.104, top, s.kitchenBase, { round: 0.003 });
      // profile handle along the top of the shutter
      f.rect(a + 0.04, b - 0.04, fd1, fd1 + 0.02, top - 0.045, top - 0.03, s.hardware, { round: 0.004 });
    }
    void isSink;
  }
}

/* ---------------- sink + faucet ---------------- */
function sink(c: Ctx, f: WallFrame, u: number) {
  const top = CTR_H;
  // undermount double bowl (counter is cut around it in baseRun)
  const a = u - SINK_W / 2 + 0.005, b = u + SINK_W / 2 - 0.005, d0 = SINK_D0 + 0.005, d1 = SINK_D1 - 0.005;
  const bot = top - SINK_DEPTH, t = 0.006, mid = u + 0.08;
  const o = { shadow: false } as const;
  f.rect(a, b, d0, d1, bot - t, bot, STEEL_IN, o);
  f.rect(a, a + t, d0, d1, bot, top - CTR_T, STEEL, o);
  f.rect(b - t, b, d0, d1, bot, top - CTR_T, STEEL, o);
  f.rect(a, b, d0, d0 + t, bot, top - CTR_T, STEEL, o);
  f.rect(a, b, d1 - t, d1, bot, top - CTR_T, STEEL, o);
  f.rect(mid - t, mid + t, d0, d1, bot, top - CTR_T - 0.02, STEEL, o);
  for (const du of [(a + mid) / 2 - u, (mid + b) / 2 - u]) c.b.cyl(0.035, 0.002, wpos(c, f.at(u + du, (d0 + d1) / 2), bot), CHROME, { ...o, seg: 14 });
  // faucet: base, riser, arched spout
  const [px, py] = f.at(u - 0.12, 0.035);
  const base = wpos(c, [px, py], top);
  c.b.cyl(0.028, 0.03, base, CHROME, { seg: 16 });
  c.b.cyl(0.014, 0.3, [base[0], top + 0.03, base[2]], CHROME, { seg: 12 });
  const arc = new THREE.TorusGeometry(0.085, 0.013, 8, 16, Math.PI);
  // arc in XY plane, opening downwards; spout points into the room (local +Z after rotY)
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(base[0], top + 0.33, base[2]),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, f.rotY + Math.PI / 2, 0)),
    new THREE.Vector3(1, 1, 1),
  ).multiply(new THREE.Matrix4().makeTranslation(-0.085, 0, 0));
  arc.applyMatrix4(m);
  c.b.add(arc, CHROME);
}

/* ---------------- hob ---------------- */
function hob(c: Ctx, f: WallFrame, u: number) {
  const d = 0.29;
  f.rect(u - 0.38, u + 0.38, d - 0.25, d + 0.25, CTR_H, CTR_H + 0.008, HOBTOP, { shadow: false, round: 0.003 });
  const burners: [number, number, number][] = [[-0.22, -0.1, 0.07], [0.22, -0.1, 0.07], [-0.2, 0.12, 0.055], [0.2, 0.12, 0.055], [0, 0.01, 0.085]];
  for (const [du, dd, r] of burners) {
    const p = wpos(c, f.at(u + du, d + dd), CTR_H + 0.008);
    c.b.cyl(r, 0.012, p, BLACK, { seg: 18 });
    c.b.cyl(r * 0.5, 0.02, p, BRASS, { seg: 14 });
  }
  // chimney: hood + duct
  f.rect(u - 0.45, u + 0.45, 0, 0.5, 1.62, 1.74, BLACK, { round: 0.006 });
  f.rect(u - 0.45, u + 0.45, 0.47, 0.5, 1.6, 1.62, { id: "glass.tinted" }, { shadow: false });
  f.rect(u - 0.15, u + 0.15, 0, 0.26, 1.74, CEIL, BLACK);
}

/* ---------------- wall cabinets ---------------- */
function wallCabinets(c: Ctx, run: Run, hobU: number | null) {
  const { f, u0, u1 } = run;
  const s = c.s;
  const wins = openingsOn(c.ops, f.e.orient, f.e.c, u0, u1).filter((o) => o.y1 > WALL_Y0).map((o) => [o.a - 0.08, o.b + 0.08] as Iv);
  const cuts = [...wins];
  if (hobU !== null) cuts.push([hobU - 0.46, hobU + 0.46]);
  for (const [a, b] of subtract([u0, u1], cuts, 0.35)) {
    f.rect(a, b, 0, WALL_D - 0.002, WALL_Y0, WALL_Y1, s.kitchenWall);
    const n = Math.max(1, Math.round((b - a) / 0.5)), w = (b - a) / n;
    for (let i = 0; i < n; i++) {
      const sa = a + i * w + 0.003, sb = a + (i + 1) * w - 0.003;
      f.rect(sa, sb, WALL_D - 0.002, WALL_D + 0.016, WALL_Y0 + 0.003, WALL_Y1 - 0.003, s.kitchenWall, { round: 0.003 });
      f.rect(sa + 0.03, sb - 0.03, WALL_D + 0.016, WALL_D + 0.034, WALL_Y0 + 0.03, WALL_Y0 + 0.045, s.hardware, { round: 0.004 });
    }
    // under-cabinet LED
    f.rect(a + 0.02, b - 0.02, WALL_D - 0.07, WALL_D - 0.05, WALL_Y0 - 0.006, WALL_Y0, LED, { shadow: false });
  }
}

/* ---------------- fridge + tall unit ---------------- */
function fridgeUnit(c: Ctx, f: WallFrame, u0: number, u1: number) {
  const o = { clip: false } as const;
  f.rect(u0, u1, 0.02, 0.7, 0, 1.82, STEEL, { ...o, round: 0.02 });
  f.rect(u0 + 0.01, u1 - 0.01, 0.7, 0.705, 1.18, 1.185, KICK, { ...o, shadow: false });
  const hu = u0 + 0.06;
  f.rect(hu - 0.012, hu + 0.012, 0.705, 0.745, 1.25, 1.6, CHROME, { ...o, round: 0.008 });
  f.rect(hu - 0.012, hu + 0.012, 0.705, 0.745, 0.75, 1.1, CHROME, { ...o, round: 0.008 });
  // loft cabinet above the fridge, up to 2.2 m
  f.rect(u0, u1, 0, 0.6, 1.9, WALL_Y1, c.s.tall, { round: 0.003 });
}
