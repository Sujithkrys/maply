/**
 * Bathrooms, generated from each bath's shape and door: shower zone at the far end with a glass
 * partition, rain shower and mixer; wall-hung WC on a tiled concealed-cistern ledge; floating vanity with
 * counter basin, mixer and backlit mirror; towel rail. Fixtures are placed by searching free wall spans
 * clear of the door swing and the shower. Bare shell: WC + basin + shower only.
 */
import type { Room } from "@/lib/floorplans";
import type { Finish } from "@/lib/scene/interior/batch";
import { FACE, edgesOf, freeSpans, openingsOn, type Edge, type Opening } from "@/lib/scene/interior/plan";
import { wallFrame, wpos, type Ctx, type WallFrame } from "@/lib/scene/interior/kit";
import { floorTop } from "@/lib/scene/interior/shell";

const CERAMIC: Finish = { id: "ceramic.white" };
const CERAMIC_IN: Finish = { id: "ceramic.white", tint: "#DADDDF" };
const CHROME: Finish = { id: "chrome" };
const GLASS: Finish = { id: "glass.clear" };
const LED: Finish = { id: "led.warm" };
const DRAIN: Finish = { id: "metal.brushed" };

type R = [number, number, number, number]; // plan rect x0,y0,x1,y1
const overlap = (a: R, b: R) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

export function buildBaths(c: Ctx) {
  for (const r of c.plan.rooms) if (r.kind === "bath") bath(c, r);
}

/** plan rect of a footprint against an edge: along [u0,u1], depth [0,d] from the inner face */
function footprint(f: WallFrame, u0: number, u1: number, d: number): R {
  const p = f.at(u0, 0), q = f.at(u1, d);
  return [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])];
}

function bath(c: Ctx, room: Room) {
  const edges = edgesOf(room);
  const door = c.ops.find((o) => o.kind !== "window" && edges.some((e) => e.orient === o.orient && Math.abs(e.c - o.c) < 0.03 && o.b > e.a && o.a < e.b));
  const doorEdge = door ? edges.find((e) => e.orient === door.orient && Math.abs(e.c - door.c) < 0.03)! : edges[0];
  const long: "h" | "v" = room.w >= room.h ? "h" : "v"; // walls along the long axis
  const shortEdges = edges.filter((e) => e.orient !== long);
  // shower at the short end farthest from the door
  const dc = door ? (door.a + door.b) / 2 : 0;
  const doorPt = door ? (door.orient === "h" ? [dc, door.c] : [door.c, dc]) : [room.x, room.y];
  const distTo = (e: Edge) => (e.orient === "h" ? Math.abs(doorPt[1] - e.c) : Math.abs(doorPt[0] - e.c));
  const showerEdge = shortEdges.sort((p, q) => distTo(q) - distTo(p))[0];
  const sf = wallFrame(c, showerEdge);
  const inner = (long === "h" ? room.w : room.h) - 2 * FACE;
  let sd = Math.min(1.0, Math.max(0.8, inner * 0.4));
  // never let the shower reach the door opening (door on a long wall)
  if (door && door.orient === long) {
    const nearEnd = showerEdge.orient === "h" ? null : null;
    void nearEnd;
    const edgeCoord = showerEdge.c;
    const gap = Math.min(Math.abs(door.a - edgeCoord), Math.abs(door.b - edgeCoord)) - FACE - 0.05;
    sd = Math.min(sd, gap);
  }
  const shower: R = footprint(sf, showerEdge.a, showerEdge.b, Math.max(0, sd));

  // door swing zone
  const blocks: R[] = [shower];
  if (door) {
    const lw = door.b - door.a;
    const df = wallFrame(c, doorEdge);
    blocks.push(footprint(df, door.a - 0.05, door.b + 0.05, lw + 0.08));
  }

  /* fixture search */
  type Spot = { f: WallFrame; u: number; rect: R };
  const find = (half: number, depth: number, score: (s: Spot) => number, avoid: Edge[] = []): Spot | null => {
    let best: Spot | null = null, bs = -Infinity;
    for (const e of edges) {
      if (e === showerEdge || avoid.includes(e)) continue;
      const f = wallFrame(c, e);
      for (const [a, b] of freeSpans(c.plan, c.ops, e, { pad: 0.04, minLen: half * 2 })) {
        for (let u = a + half; u <= b - half + 1e-6; u += 0.05) {
          const rect = footprint(f, u - half, u + half, depth);
          if (blocks.some((k) => overlap(k, rect))) continue;
          const sp = { f, u, rect };
          const sc = score(sp);
          if (sc > bs) { bs = sc; best = sp; }
        }
      }
    }
    return best;
  };
  const centre = (r: R): [number, number] => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
  const dDoor = (r: R) => Math.hypot(centre(r)[0] - doorPt[0], centre(r)[1] - doorPt[1]);
  const dShower = (r: R) => Math.hypot(centre(r)[0] - centre(shower)[0], centre(r)[1] - centre(shower)[1]);

  // WC: away from the door, next to the shower, never facing straight into the door
  const wc = find(0.42, 1.0, (s) => -dShower(s.rect) * 0.8 + dDoor(s.rect) * 0.4 - (s.f.e === doorEdge ? 3 : 0) - (s.f.e.orient === doorEdge.orient && s.f.e !== doorEdge ? 0.6 : 0));
  if (wc) { blocks.push(footprint(wc.f, wc.u - 0.42, wc.u + 0.42, 0.62)); wcUnit(c, room, wc.f, wc.u); }
  // vanity: near the door
  const van = find(0.34, 0.5, (s) => -dDoor(s.rect) - (s.f.e === wc?.f.e ? 0.5 : 0));
  if (van) { blocks.push(footprint(van.f, van.u - 0.36, van.u + 0.36, 0.5)); vanityUnit(c, room, van.f, van.u); }
  // towel rail: close to the shower entry
  const tr = find(0.32, 0.1, (s) => -dShower(s.rect));
  if (tr) towelRail(c, tr.f, tr.u);

  showerZone(c, room, sf, sd, door);
}

/* ---------------- shower ---------------- */
function showerZone(c: Ctx, room: Room, f: WallFrame, sd: number, door: Opening | undefined) {
  const e = f.e, ft = floorTop(room);
  const u0 = e.a + FACE, u1 = e.b - FACE, um = (u0 + u1) / 2;
  // linear drain along the shower wall
  f.rect(u0 + 0.1, u1 - 0.1, 0.06, 0.1, ft, ft + 0.002, DRAIN, { shadow: false });
  // rain shower: arm + head; mixer plate; hand shower
  f.rect(um - 0.012, um + 0.012, 0, 0.32, 2.12, 2.14, CHROME);
  c.b.cyl(0.12, 0.012, wpos(c, f.at(um, 0.32), 2.1), CHROME, { seg: 24 });
  f.rect(um - 0.08, um + 0.08, 0.009, 0.02, 0.95, 1.15, CHROME, { round: 0.006 });
  c.b.cyl(0.025, 0.05, wpos(c, f.at(um, 0.045), 1.02), CHROME, { seg: 12 });
  if (sd < 0.7) return;
  if (!c.s.furnished) return;
  // glass partition at the shower boundary, leaving a 600 mm entry on the side nearer the door
  const dc = door ? (door.a + door.b) / 2 : um;
  const doorAlong = door ? (door.orient === e.orient ? dc : door.c) : um;
  const openHigh = doorAlong > um;
  const g0 = openHigh ? u0 : u0 + 0.62, g1 = openHigh ? u1 - 0.62 : u1;
  if (g1 - g0 < 0.4) return;
  f.rect(g0, g1, sd - 0.005, sd + 0.005, ft + 0.03, 2.0, GLASS, { shadow: false });
  f.rect(g0, g1, sd - 0.015, sd + 0.015, ft, ft + 0.03, CHROME);
  // stabiliser bar to the wall
  f.rect(openHigh ? g1 - 0.012 : g0, openHigh ? g1 : g0 + 0.012, 0, sd, 1.98, 2.0, CHROME);
}

/* ---------------- WC ---------------- */
function wcUnit(c: Ctx, room: Room, f: WallFrame, u: number) {
  const ft = floorTop(room);
  if (c.s.furnished) {
    // tiled concealed-cistern ledge with a stone top
    f.rect(u - 0.42, u + 0.42, 0, 0.18, ft, 1.02, c.s.bathWall);
    f.rect(u - 0.43, u + 0.43, 0, 0.2, 1.02, 1.04, c.s.counter, { round: 0.004 });
    f.rect(u - 0.11, u + 0.11, 0.18, 0.19, 0.78, 0.94, CHROME, { round: 0.006 });
  } else {
    f.rect(u - 0.2, u + 0.2, 0, 0.17, 0.62, 1.0, CERAMIC, { round: 0.04, clip: false });
  }
  const d0 = c.s.furnished ? 0.18 : 0.17;
  // wall-hung bowl and seat
  f.rect(u - 0.18, u + 0.18, d0, d0 + 0.52, 0.12, 0.4, CERAMIC, { round: 0.11, clip: false });
  f.rect(u - 0.185, u + 0.185, d0 + 0.01, d0 + 0.5, 0.4, 0.43, CERAMIC, { round: 0.014, clip: false });
  f.rect(u - 0.12, u + 0.12, d0 + 0.12, d0 + 0.42, 0.4305, 0.4315, CERAMIC_IN, { shadow: false, clip: false });
  // health faucet beside the WC
  f.rect(u + 0.3, u + 0.34, 0, 0.06, 0.62, 0.7, CHROME, { round: 0.008 });
}

/* ---------------- vanity ---------------- */
function vanityUnit(c: Ctx, room: Room, f: WallFrame, u: number) {
  void room;
  const s = c.s;
  if (s.furnished) {
    f.rect(u - 0.32, u + 0.32, 0, 0.46, 0.42, 0.82, s.joinery, { round: 0.006, clip: false });
    f.rect(u - 0.3, u + 0.3, 0.46, 0.462, 0.6, 0.605, { id: "paint.charcoal" }, { shadow: false, clip: false });
    f.rect(u - 0.33, u + 0.33, 0, 0.48, 0.82, 0.84, s.counter, { round: 0.004, clip: false });
    f.rect(u - 0.22, u + 0.22, 0.1, 0.42, 0.84, 0.97, CERAMIC, { round: 0.05, clip: false });
    f.rect(u - 0.18, u + 0.18, 0.14, 0.38, 0.971, 0.972, CERAMIC_IN, { shadow: false, clip: false });
    // mixer
    c.b.cyl(0.018, 0.26, wpos(c, f.at(u, 0.06), 0.84), CHROME, { seg: 12, clip: false });
    f.rect(u - 0.012, u + 0.012, 0.06, 0.2, 1.07, 1.095, CHROME, { round: 0.008, clip: false });
    // backlit mirror
    f.rect(u - 0.31, u + 0.31, 0.01, 0.02, 1.12, 1.92, LED, { shadow: false });
    f.rect(u - 0.3, u + 0.3, 0.02, 0.035, 1.13, 1.91, CHROME, { shadow: false });
  } else {
    // wall-hung basin on a pedestal
    f.rect(u - 0.25, u + 0.25, 0, 0.42, 0.68, 0.84, CERAMIC, { round: 0.05, clip: false });
    f.rect(u - 0.2, u + 0.2, 0.06, 0.36, 0.841, 0.842, CERAMIC_IN, { shadow: false, clip: false });
    f.rect(u - 0.09, u + 0.09, 0.02, 0.2, 0, 0.68, CERAMIC, { round: 0.04, clip: false });
    c.b.cyl(0.016, 0.14, wpos(c, f.at(u, 0.04), 0.84), CHROME, { seg: 10, clip: false });
    f.rect(u - 0.25, u + 0.25, 0.005, 0.012, 1.2, 1.8, CHROME, { shadow: false });
  }
}

function towelRail(c: Ctx, f: WallFrame, u: number) {
  f.rect(u - 0.3, u + 0.3, 0.06, 0.08, 1.02, 1.04, CHROME, { round: 0.009 });
  for (const s of [-1, 1]) f.rect(u + s * 0.28 - 0.01, u + s * 0.28 + 0.01, 0, 0.07, 1.02, 1.04, CHROME);
  // folded towel
  f.rect(u - 0.22, u + 0.22, 0.045, 0.095, 0.62, 1.045, { id: "fabric.linen.grey", tint: "#F4F1EC" }, { round: 0.015 });
}

void openingsOn;
