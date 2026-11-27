/**
 * Floor-plan analysis for the interior kit (pure maths, plan metres: x right, y down, top = facing).
 * Splits room edges into wall pieces, classifies openings (door / archway / sliding / window) and
 * answers "what is free along this wall" for joinery placement.
 */
import type { FloorPlan, Room, RoomKind } from "@/lib/floorplans";

export type Orient = "h" | "v";
export type Side = "top" | "bottom" | "left" | "right";
export type Iv = [number, number];

/** wall heights (m) */
export const CEIL = 2.9;
export const DOOR_H = 2.1;
export const ARCH_H = 2.4;
/** inner face offset of every wall from its plan line (half an interior wall) */
export const FACE = 0.06;
export const T_INT = 0.12;
export const T_EXT = 0.2;

export type OpeningKind = "door" | "entry" | "arch" | "sliding" | "window";
export interface Opening {
  kind: OpeningKind;
  orient: Orient;
  /** wall line coordinate (y for "h", x for "v") */
  c: number;
  /** span along the wall */
  a: number; b: number;
  /** height range */
  y0: number; y1: number;
  /** rooms on the negative (smaller coordinate) and positive side of the wall line */
  neg: Room | null; pos: Room | null;
  /** for doors with a leaf: the room the leaf swings into */
  into: Room | null;
}

export interface Edge { room: Room; side: Side; orient: Orient; c: number; a: number; b: number; /** inward normal in plan */ n: [number, number] }

export interface WallPiece {
  orient: Orient; c: number; a: number; b: number;
  /** face offsets from the plan line: negative side and positive side (both positive numbers) */
  negOff: number; posOff: number;
  neg: Room | null; pos: Room | null;
  exterior: boolean;
}
export interface RailPiece { orient: Orient; c: number; a: number; b: number; /** outward normal (plan) */ out: [number, number]; room: Room }

const EPS = 0.02;
const near = (a: number, b: number, e = EPS) => Math.abs(a - b) < e;

export function roomAt(plan: FloorPlan, x: number, y: number): Room | null {
  for (const r of plan.rooms) if (x > r.x + 1e-4 && x < r.x + r.w - 1e-4 && y > r.y + 1e-4 && y < r.y + r.h - 1e-4) return r;
  return null;
}

export function edgesOf(r: Room): Edge[] {
  return [
    { room: r, side: "top", orient: "h", c: r.y, a: r.x, b: r.x + r.w, n: [0, 1] },
    { room: r, side: "bottom", orient: "h", c: r.y + r.h, a: r.x, b: r.x + r.w, n: [0, -1] },
    { room: r, side: "left", orient: "v", c: r.x, a: r.y, b: r.y + r.h, n: [1, 0] },
    { room: r, side: "right", orient: "v", c: r.x + r.w, a: r.y, b: r.y + r.h, n: [-1, 0] },
  ];
}

/** point on a wall line at parameter t, offset d along the plan normal (dx, dy) */
export function onLine(orient: Orient, c: number, t: number, d = 0, n: [number, number] = [0, 0]): [number, number] {
  return orient === "h" ? [t + n[0] * d, c + n[1] * d] : [c + n[0] * d, t + n[1] * d];
}

/** sub-intervals of an edge split at every room corner, each with the room on the far side */
export function edgeNeighbours(plan: FloorPlan, e: Edge): { a: number; b: number; other: Room | null }[] {
  const cuts = new Set<number>([e.a, e.b]);
  for (const r of plan.rooms) {
    const lo = e.orient === "h" ? r.x : r.y, hi = e.orient === "h" ? r.x + r.w : r.y + r.h;
    if (lo > e.a + EPS && lo < e.b - EPS) cuts.add(lo);
    if (hi > e.a + EPS && hi < e.b - EPS) cuts.add(hi);
  }
  const ts = [...cuts].sort((p, q) => p - q);
  const out: { a: number; b: number; other: Room | null }[] = [];
  for (let i = 0; i < ts.length - 1; i++) {
    const m = (ts[i] + ts[i + 1]) / 2;
    const [px, py] = onLine(e.orient, e.c, m, -0.08, e.n);
    out.push({ a: ts[i], b: ts[i + 1], other: roomAt(plan, px, py) });
  }
  return out;
}

const PUBLIC: RoomKind[] = ["living", "dining", "foyer", "kitchen"];

export function openings(plan: FloorPlan): Opening[] {
  const out: Opening[] = [];
  const sides = (orient: Orient, x: number, y: number): [Room | null, Room | null] =>
    orient === "h" ? [roomAt(plan, x, y - 0.1), roomAt(plan, x, y + 0.1)] : [roomAt(plan, x - 0.1, y), roomAt(plan, x + 0.1, y)];
  const all = [...plan.doors.map((d) => ({ d, entry: false })), { d: plan.entry, entry: true }];
  for (const { d, entry } of all) {
    const [neg, pos] = sides(d.orient, d.x, d.y);
    const c = d.orient === "h" ? d.y : d.x, t = d.orient === "h" ? d.x : d.y;
    const kinds = [neg?.kind, pos?.kind];
    let kind: OpeningKind = "door";
    let into: Room | null = null;
    if (entry) { kind = "entry"; into = neg ?? pos; }
    else if (kinds.includes("balcony")) kind = "sliding";
    else if (d.arch) kind = "arch";
    else if (neg && pos && PUBLIC.includes(neg.kind) && PUBLIC.includes(pos.kind)) kind = "arch";
    else {
      const pick = (k: RoomKind) => (neg?.kind === k ? neg : pos?.kind === k ? pos : null);
      into = pick("bath") ?? pick("bedroom") ?? pick("utility") ?? pick("pooja") ?? (pos ?? neg);
    }
    const head = kind === "arch" && d.w > 1.1 ? ARCH_H : DOOR_H;
    out.push({ kind, orient: d.orient, c, a: t - d.w / 2, b: t + d.w / 2, y0: 0, y1: head, neg, pos, into });
  }
  for (const w of plan.windows ?? []) {
    const [neg, pos] = sides(w.orient, w.x, w.y);
    const c = w.orient === "h" ? w.y : w.x, t = w.orient === "h" ? w.x : w.y;
    out.push({ kind: "window", orient: w.orient, c, a: t - w.w / 2, b: t + w.w / 2, y0: w.sill ?? 0.9, y1: w.head ?? DOOR_H, neg, pos, into: null });
  }
  return out;
}

/** openings lying on a given wall line and overlapping [a,b] */
export function openingsOn(ops: Opening[], orient: Orient, c: number, a: number, b: number) {
  return ops.filter((o) => o.orient === orient && near(o.c, c, 0.05) && o.b > a + 1e-3 && o.a < b - 1e-3);
}

/**
 * Wall pieces from room edges (each shared edge once). Exterior walls are thicker and grow outward so
 * every room's inner face stays at FACE from its plan line; balcony outer edges become railings.
 */
export function wallPieces(plan: FloorPlan): { walls: WallPiece[]; rails: RailPiece[] } {
  const seen = new Set<string>();
  const walls: WallPiece[] = [];
  const rails: RailPiece[] = [];
  for (const r of plan.rooms) {
    for (const e of edgesOf(r)) {
      for (const s of edgeNeighbours(plan, e)) {
        const key = `${e.orient}|${e.c.toFixed(2)}|${s.a.toFixed(2)}|${s.b.toFixed(2)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const other = s.other;
        // this room sits on the side the inward normal points to
        const thisIsPos = e.n[0] + e.n[1] > 0;
        if (r.kind === "balcony" && !other) {
          rails.push({ orient: e.orient, c: e.c, a: s.a, b: s.b, out: [-e.n[0], -e.n[1]], room: r });
          continue;
        }
        if (r.kind === "balcony" && other?.kind === "balcony") continue;
        // the "inside" room keeps FACE; the outer side (nothing, or a balcony) gets the extra thickness
        const outerIsOther = !other || other.kind === "balcony";
        const outerIsThis = r.kind === "balcony";
        const exterior = outerIsOther || outerIsThis;
        const big = T_EXT - FACE;
        let negOff = FACE, posOff = FACE;
        if (exterior) {
          const outerOnPos = outerIsThis ? thisIsPos : !thisIsPos;
          if (outerOnPos) posOff = big; else negOff = big;
        }
        const neg = thisIsPos ? other : r, pos = thisIsPos ? r : other;
        walls.push({ orient: e.orient, c: e.c, a: s.a, b: s.b, negOff, posOff, neg, pos, exterior });
      }
    }
  }
  return { walls, rails };
}

/** [a,b] minus cut intervals */
export function subtract(iv: Iv, cuts: Iv[], minLen = 0.02): Iv[] {
  let cur: Iv[] = [iv];
  for (const [c1, c2] of cuts) {
    const next: Iv[] = [];
    for (const [a, b] of cur) {
      if (c2 <= a || c1 >= b) { next.push([a, b]); continue; }
      if (c1 > a) next.push([a, c1]);
      if (c2 < b) next.push([c2, b]);
    }
    cur = next;
  }
  return cur.filter(([a, b]) => b - a > minLen);
}

/**
 * Rectangles (along-wall span x height span) covering [a,b] x [y0,y1] minus openings.
 * Used for walls, tiles, skirting and paint faces.
 */
export function rectsMinusOpenings(a: number, b: number, y0: number, y1: number, ops: { a: number; b: number; y0: number; y1: number }[]): { a: number; b: number; y0: number; y1: number }[] {
  const ts = new Set<number>([a, b]);
  for (const o of ops) { if (o.a > a && o.a < b) ts.add(o.a); if (o.b > a && o.b < b) ts.add(o.b); }
  const xs = [...ts].sort((p, q) => p - q);
  const out: { a: number; b: number; y0: number; y1: number }[] = [];
  for (let i = 0; i < xs.length - 1; i++) {
    const p = xs[i], q = xs[i + 1];
    if (q - p < 0.005) continue;
    const m = (p + q) / 2;
    const cuts = ops.filter((o) => o.a < m && o.b > m).map((o) => [o.y0, o.y1] as Iv);
    for (const [h0, h1] of subtract([y0, y1], cuts, 0.004)) {
      const last = out[out.length - 1];
      // merge with the previous column when heights match (fewer boxes)
      if (last && Math.abs(last.b - p) < 1e-6 && Math.abs(last.y0 - h0) < 1e-6 && Math.abs(last.y1 - h1) < 1e-6) last.b = q;
      else out.push({ a: p, b: q, y0: h0, y1: h1 });
    }
  }
  return out;
}

/** free spans along a room edge (inner face), excluding openings (padded) */
export function freeSpans(plan: FloorPlan, ops: Opening[], e: Edge, opts: { pad?: number; windows?: boolean; minLen?: number } = {}): Iv[] {
  const pad = opts.pad ?? 0.08;
  const on = openingsOn(ops, e.orient, e.c, e.a, e.b).filter((o) => opts.windows !== false || o.kind !== "window");
  // inner corners: the perpendicular walls eat FACE at each end
  return subtract([e.a + FACE, e.b - FACE], on.map((o) => [o.a - pad, o.b + pad] as Iv), opts.minLen ?? 0.3);
}

/** the side of a door's wall line a room is on: +1 if the room is on the positive side */
export function sideSign(o: { orient: Orient; c: number }, r: Room) {
  const mid = o.orient === "h" ? r.y + r.h / 2 : r.x + r.w / 2;
  return mid > o.c ? 1 : -1;
}
