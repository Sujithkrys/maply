/**
 * Facing & Vastu guidance. Deterministic, computed from mock geometry (layout rects, floor plans).
 * Presented as CULTURAL GUIDANCE only: no scores, no grades. Every check is favourable, neutral or
 * "attention" with a one-line, non-structural remedy. Strings live in lib/i18n/dict/sheets.ts.
 *
 * Conventions (printed on every output):
 *  - Plots: facing = the side of the plot that touches the road.
 *  - Flats: facing = the direction you face when stepping out of the main door.
 *  - North comes from the developer layout (`layout.northDeg`), not a site compass reading.
 *  - 32 padas: each side split into 8, numbered clockwise from the North-East corner (E1 = Shikhi).
 */
import type { Facing, Project, Road, Unit } from "@/lib/mock";
import { FLOORPLANS, type Room } from "@/lib/floorplans";

export type Dir8 = "N" | "NE" | "E" | "SE" | "S" | "SW" | "W" | "NW";
export const DIR8: Dir8[] = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
export const DIR_DEG: Record<Facing, number> = { N: 0, E: 90, S: 180, W: 270 };
const CARD: Facing[] = ["N", "E", "S", "W"];

export const norm = (d: number) => ((d % 360) + 360) % 360;
export const toDir8 = (deg: number): Dir8 => DIR8[Math.round(norm(deg) / 45) % 8];
export const toCardinal = (deg: number): Facing => CARD[Math.round(norm(deg) / 90) % 4];

/** 16-zone reference (22.5° sectors, N = 0°). */
export const VASTU_ZONES = [
  "N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW",
].map((id, i) => ({ id, deg: i * 22.5, useKey: `zone.${id}` }));
export type VastuZone = (typeof VASTU_ZONES)[number];
export const zoneOf = (deg: number) => VASTU_ZONES[Math.round(norm(deg) / 22.5) % 16];

/** Plan sides in clockwise order: 0 = top, 1 = right, 2 = bottom, 3 = left. */
export type Side = 0 | 1 | 2 | 3;
const SIDE_ANGLE = [0, 90, 180, 270];

/**
 * True bearing of the plan's "up" direction.
 * Plots: `northDeg` is the clockwise angle from sheet-up to true north, so up = -northDeg.
 * Flats: the floor plan's top edge (balcony) faces the flat's mock `facing`.
 */
export function upBearing(project: Project | undefined, unit: Unit): number {
  if (unit.kind === "flat") return DIR_DEG[unit.facing[0] ?? "N"];
  return norm(-(project?.layout?.northDeg ?? 0));
}
export const sideBearing = (up: number, side: Side) => norm(up + SIDE_ANGLE[side]);

/** Clockwise position along a side (0..1) -> pada number 1..8. */
export const padaAt = (frac: number) => Math.min(8, Math.max(1, Math.floor(frac * 8) + 1));
/** School-neutral default auspicious entrance padas on each side. */
export const GOOD_PADAS = [3, 4];

const near = (a: number, b: number) => Math.abs(a - b) <= 1;
const overlap = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0);

/** Road edges of a plot, from layout geometry (falls back to mock `facing`). */
export function roadEdges(project: Project | undefined, unit: Unit): { side: Side; road?: Road }[] {
  const r = unit.rect, roads = project?.layout?.roads ?? [];
  const out: { side: Side; road?: Road }[] = [];
  if (r) {
    for (const R of roads) {
      if (near(R.y + R.h, r.y) && overlap(R.x, R.x + R.w, r.x, r.x + r.w) > 0) out.push({ side: 0, road: R });
      else if (near(R.x, r.x + r.w) && overlap(R.y, R.y + R.h, r.y, r.y + r.h) > 0) out.push({ side: 1, road: R });
      else if (near(R.y, r.y + r.h) && overlap(R.x, R.x + R.w, r.x, r.x + r.w) > 0) out.push({ side: 2, road: R });
      else if (near(R.x + R.w, r.x) && overlap(R.y, R.y + R.h, r.y, r.y + r.h) > 0) out.push({ side: 3, road: R });
    }
  }
  if (out.length === 0 && unit.kind === "plot") {
    const up = upBearing(project, unit);
    for (const f of unit.facing) {
      const side = ([0, 1, 2, 3] as Side[]).find((s) => toCardinal(sideBearing(up, s)) === f);
      if (side !== undefined) out.push({ side });
    }
  }
  // primary = the side matching the mock's main road, else the widest road
  const main = unit.facing[0];
  const up = upBearing(project, unit);
  out.sort((a, b) => {
    const am = toCardinal(sideBearing(up, a.side)) === main ? 1 : 0, bm = toCardinal(sideBearing(up, b.side)) === main ? 1 : 0;
    return bm - am || (b.road?.widthFt ?? 0) - (a.road?.widthFt ?? 0);
  });
  return out;
}

/** T-junction proxy: a perpendicular road that ends at the far edge of the plot's road, in line with the plot. */
function tJunction(project: Project | undefined, unit: Unit, side: Side, R?: Road): boolean {
  const r = unit.rect;
  if (!r || !R) return false;
  for (const Q of project?.layout?.roads ?? []) {
    if (Q === R) continue;
    const qcx = Q.x + Q.w / 2, qcy = Q.y + Q.h / 2;
    if (side === 0 && Q.h > Q.w && near(Q.y + Q.h, R.y) && qcx > r.x && qcx < r.x + r.w) return true;
    if (side === 2 && Q.h > Q.w && near(Q.y, R.y + R.h) && qcx > r.x && qcx < r.x + r.w) return true;
    if (side === 1 && Q.w > Q.h && near(Q.x, R.x + R.w) && qcy > r.y && qcy < r.y + r.h) return true;
    if (side === 3 && Q.w > Q.h && near(Q.x + Q.w, R.x) && qcy > r.y && qcy < r.y + r.h) return true;
  }
  return false;
}

export type CheckStatus = "good" | "neutral" | "attention";
/** A translatable line. `dirs` values are direction codes the renderer translates and joins. */
export interface VastuText { key: string; vars?: Record<string, string | number>; dirs?: Record<string, string[]>; keys?: Record<string, string> }
export interface VastuCheck { id: string; labelKey: string; status: CheckStatus; text: VastuText; remedy?: VastuText }
export interface PadaSide { side: Side; dir: Facing; good: number[]; door?: number }

export interface VastuResult {
  /** 8-way facing (plots: main road side; flats: main door direction) */
  facing: Dir8;
  /** convention key: def.plot / def.flat */
  defKey: "def.plot" | "def.flat";
  roadSides: Dir8[];
  corner: boolean;
  /** flats: main-door direction; plots: null */
  door: Dir8 | null;
  /** flats: balcony direction */
  balcony: Dir8 | null;
  up: number;
  headline: VastuText;
  checks: VastuCheck[];
  padas: PadaSide[];
  /** flats: room -> 16-zone id */
  roomZones: { room: Room; zone: string; dir: Dir8 }[];
  /** back-compat: 3-4 short points (headline + first non-good checks) */
  points: VastuText[];
}

const roomCentre = (r: Room) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
/** bearing of a point from the plan centre, given the plan's up bearing */
function planBearing(up: number, cx: number, cy: number, x: number, y: number) {
  return norm(up + (Math.atan2(x - cx, -(y - cy)) * 180) / Math.PI);
}

/** Flat main-door side + clockwise position (from the floor plan's entry door). */
export function flatDoor(unit: Unit): { side: Side; frac: number } | null {
  if (unit.kind !== "flat" || !unit.flatType) return null;
  const fp = FLOORPLANS[unit.flatType], e = fp.entry;
  if (e.orient === "v") return e.x >= fp.width / 2 ? { side: 1, frac: e.y / fp.depth } : { side: 3, frac: (fp.depth - e.y) / fp.depth };
  return e.y <= fp.depth / 2 ? { side: 0, frac: e.x / fp.width } : { side: 2, frac: (fp.width - e.x) / fp.width };
}

export function mainDoorDir(unit: Unit): Facing | null {
  const d = flatDoor(unit);
  return d ? toCardinal(sideBearing(upBearing(undefined, unit), d.side)) : null;
}

/** Display facing of a unit (8-way). Flats use the main-door convention. */
export function unitFacing(project: Project | undefined, unit: Unit): Dir8 {
  if (unit.kind === "flat") {
    const d = flatDoor(unit);
    return d ? toDir8(sideBearing(upBearing(project, unit), d.side)) : (unit.facing[0] ?? "N");
  }
  const e = roadEdges(project, unit)[0];
  return e ? toDir8(sideBearing(upBearing(project, unit), e.side)) : (unit.facing[0] ?? "N");
}

const EAST_NORTH: Dir8[] = ["N", "NE", "E"];
const padStr = (dir: string) => GOOD_PADAS.map((n) => `${dir}${n}`).join("–");

export function vastuFor(unit: Unit, project?: Project): VastuResult {
  const up = upBearing(project, unit);
  const checks: VastuCheck[] = [];

  if (unit.kind === "plot") {
    const edges = roadEdges(project, unit);
    const dirs8 = edges.map((e) => toDir8(sideBearing(up, e.side)));
    const facing = dirs8[0] ?? (unit.facing[0] ?? "N");
    const corner = edges.length > 1 || !!unit.corner;
    const padas: PadaSide[] = edges.map((e) => ({ side: e.side, dir: toCardinal(sideBearing(up, e.side)), good: GOOD_PADAS }));
    const mainPadas = padStr(padas[0]?.dir ?? toCardinal(DIR_DEG[unit.facing[0] ?? "N"]));
    const w = unit.widthFt ?? unit.rect?.w ?? 0, d = unit.depthFt ?? unit.rect?.h ?? 0, area = unit.areaSqYd ?? (w * d) / 9;
    const goodRoad = dirs8.some((x) => EAST_NORTH.includes(x));
    const cards = padas.map((p) => p.dir);

    checks.push(goodRoad
      ? { id: "road", labelKey: "cl.road", status: "good", text: { key: "c.road.good", dirs: { dirs: dirs8 } } }
      : { id: "road", labelKey: "cl.road", status: "neutral", text: { key: "c.road.ok", dirs: { dirs: dirs8 } }, remedy: { key: "r.road", vars: { padas: mainPadas } } });
    checks.push(!corner
      ? { id: "corner", labelKey: "cl.corner", status: "neutral", text: { key: "c.corner.no" } }
      : goodRoad
        ? { id: "corner", labelKey: "cl.corner", status: "good", text: { key: "c.corner.good", dirs: { dirs: dirs8 } } }
        : { id: "corner", labelKey: "cl.corner", status: "neutral", text: { key: "c.corner.ok", dirs: { dirs: dirs8 } }, remedy: { key: "r.corner" } });
    const tj = edges.some((e) => tJunction(project, unit, e.side, e.road));
    checks.push(tj
      ? { id: "tj", labelKey: "cl.tj", status: "attention", text: { key: "c.tj.hit" }, remedy: { key: "r.tj" } }
      : { id: "tj", labelKey: "cl.tj", status: "good", text: { key: "c.tj.none" } });
    const ratio = w && d ? Math.max(w, d) / Math.min(w, d) : 1;
    checks.push(ratio <= 2
      ? { id: "shape", labelKey: "cl.shape", status: "good", text: { key: "c.shape.good", vars: { w, d } } }
      : { id: "shape", labelKey: "cl.shape", status: "neutral", text: { key: "c.shape.long", vars: { w, d } }, remedy: { key: "r.shape" } });
    checks.push(w >= 30
      ? { id: "ne", labelKey: "cl.ne", status: "good", text: { key: "c.ne.good" } }
      : { id: "ne", labelKey: "cl.ne", status: "neutral", text: { key: "c.ne.tight" }, remedy: { key: "r.ne" } });
    const swRoads = cards.includes("S") && cards.includes("W");
    checks.push(swRoads
      ? { id: "sw", labelKey: "cl.sw", status: "neutral", text: { key: "c.sw.road" }, remedy: { key: "r.sw" } }
      : { id: "sw", labelKey: "cl.sw", status: "good", text: { key: "c.sw.good" } });
    checks.push({ id: "pada", labelKey: "cl.pada", status: "good", text: { key: "c.pada", vars: { padas: padas.map((p) => padStr(p.dir)).join(", ") } } });
    checks.push(area >= 130
      ? { id: "tpl", labelKey: "cl.tpl", status: "good", text: { key: "c.tpl.good" } }
      : { id: "tpl", labelKey: "cl.tpl", status: "neutral", text: { key: "c.tpl.tight" }, remedy: { key: "r.tpl" } });
    checks.push({ id: "slope", labelKey: "cl.slope", status: "neutral", text: { key: "c.slope" }, remedy: { key: "r.slope" } });

    const headline: VastuText = { key: `hl.plot.${facing}`, vars: { padas: mainPadas } };
    return {
      facing, defKey: "def.plot", roadSides: dirs8, corner, door: null, balcony: null, up, headline, checks, padas, roomZones: [],
      points: [headline, ...checks.filter((c) => c.status !== "good").map((c) => c.text)].slice(0, 4),
    };
  }

  // ---- flats ----
  const fp = unit.flatType ? FLOORPLANS[unit.flatType] : undefined;
  const door = flatDoor(unit);
  const doorDir = door ? toDir8(sideBearing(up, door.side)) : (unit.facing[0] ?? "N");
  const doorCard = door ? toCardinal(sideBearing(up, door.side)) : (unit.facing[0] ?? "N");
  const doorPada = door ? padaAt(door.frac) : 0;
  const balcony = toDir8(up);
  const cx = (fp?.width ?? 0) / 2, cy = (fp?.depth ?? 0) / 2;
  const roomZones = (fp?.rooms ?? []).map((room) => {
    const c = roomCentre(room), b = planBearing(up, cx, cy, c.x, c.y);
    return { room, zone: zoneOf(b).id, dir: toDir8(b) };
  });
  const pada = `${doorCard}${doorPada}`;
  const goodDoor = EAST_NORTH.includes(doorDir) || GOOD_PADAS.includes(doorPada);
  checks.push(goodDoor
    ? { id: "door", labelKey: "cl.door", status: "good", text: { key: "c.door.good", vars: { pada }, dirs: { dir: [doorDir] } } }
    : { id: "door", labelKey: "cl.door", status: "neutral", text: { key: "c.door.ok", vars: { pada }, dirs: { dir: [doorDir] } }, remedy: { key: "r.door" } });
  checks.push(EAST_NORTH.includes(balcony)
    ? { id: "bal", labelKey: "cl.bal", status: "good", text: { key: "c.bal.good", dirs: { dir: [balcony] } } }
    : { id: "bal", labelKey: "cl.bal", status: "neutral", text: { key: "c.bal.ok", dirs: { dir: [balcony] } } });
  const kit = roomZones.find((z) => z.room.kind === "kitchen");
  if (kit) {
    checks.push(kit.dir === "SE" || kit.dir === "NW"
      ? { id: "kit", labelKey: "cl.kit", status: "good", text: { key: "c.kit.good", vars: { zone: kit.zone } } }
      : kit.dir === "NE"
        ? { id: "kit", labelKey: "cl.kit", status: "attention", text: { key: "c.kit.other", vars: { zone: kit.zone } }, remedy: { key: "r.kit" } }
        : { id: "kit", labelKey: "cl.kit", status: "neutral", text: { key: "c.kit.other", vars: { zone: kit.zone } }, remedy: { key: "r.kit" } });
  }
  const mb = roomZones.find((z) => z.room.id === "bd1");
  if (mb) {
    checks.push(mb.dir === "SW"
      ? { id: "mb", labelKey: "cl.mb", status: "good", text: { key: "c.mb.good", vars: { zone: mb.zone } } }
      : { id: "mb", labelKey: "cl.mb", status: "neutral", text: { key: "c.mb.other", vars: { zone: mb.zone } }, remedy: { key: "r.mb" } });
  }
  const pj = roomZones.find((z) => z.room.kind === "pooja");
  checks.push(!pj
    ? { id: "pj", labelKey: "cl.pj", status: "neutral", text: { key: "c.pj.none" } }
    : EAST_NORTH.includes(pj.dir)
      ? { id: "pj", labelKey: "cl.pj", status: "good", text: { key: "c.pj.good", vars: { zone: pj.zone } } }
      : { id: "pj", labelKey: "cl.pj", status: "neutral", text: { key: "c.pj.other", vars: { zone: pj.zone } }, remedy: { key: "r.pj" } });
  const wcNE = roomZones.some((z) => z.room.kind === "bath" && ["NNE", "NE", "ENE"].includes(z.zone));
  checks.push(wcNE
    ? { id: "wc", labelKey: "cl.wc", status: "attention", text: { key: "c.wc.ne" }, remedy: { key: "r.wc" } }
    : { id: "wc", labelKey: "cl.wc", status: "good", text: { key: "c.wc.good" } });
  const centreRoom = fp?.rooms.find((r) => cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h);
  if (centreRoom) {
    checks.push(centreRoom.kind === "bath"
      ? { id: "ctr", labelKey: "cl.ctr", status: "attention", text: { key: "c.ctr.bath" }, remedy: { key: "r.ctr" } }
      : { id: "ctr", labelKey: "cl.ctr", status: "good", text: { key: "c.ctr.good", keys: { room: `room.${centreRoom.kind}` } } });
  }
  const headline: VastuText = { key: `hl.flat.${doorCard}`, vars: { pada } };
  return {
    facing: doorDir, defKey: "def.flat", roadSides: [], corner: false, door: doorDir, balcony, up, headline, checks,
    padas: door ? [{ side: door.side, dir: doorCard, good: GOOD_PADAS, door: doorPada }] : [],
    roomZones, points: [headline, ...checks.filter((c) => c.status !== "good").map((c) => c.text)].slice(0, 4),
  };
}

/** Bearing in degrees (0 = N, clockwise) and distance-preserving local offset in km. */
export function bearingKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const kx = 111.32 * Math.cos((a.lat * Math.PI) / 180);
  const dx = (b.lng - a.lng) * kx, dy = (b.lat - a.lat) * 110.57;
  const deg = ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
  return { dx, dy, deg };
}
