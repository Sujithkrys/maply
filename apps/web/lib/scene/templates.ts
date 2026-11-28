/**
 * 3D studio templates (procedural, metres). Pure data + layout maths, no three.js here:
 * lib/scene/build.ts turns these into meshes. Scene orientation: +Z = the unit's facing
 * (road side for plots, balcony side for flats), +Y up, origin at the unit centre.
 */
import type { Facing, Unit } from "@/lib/mock";
import { FLOORPLANS, type FloorPlan, type RoomKind } from "@/lib/floorplans";
import type { SceneDoc, SceneObject } from "@/lib/scene/types";
import { BYLAW_TABLE } from "@/lib/scene/bylaws";
import type { FinishPackId } from "@/lib/scene/materials";
import { FLAT_TEMPLATES, flatFurniture, type FlatTemplateId } from "@/lib/scene/interior/catalog";

export const FT = 0.3048;
export type Pt = [number, number];

export type PlotTemplateId = "villa-g1" | "duplex-gable" | "compact-g" | "urban-g2" | "empty-plot";
export type TemplateId = PlotTemplateId | FlatTemplateId;

export interface TemplateDef {
  id: TemplateId;
  kind: "plot" | "flat";
  /** i18n key: tpl.<id> and tpl.<id>.desc (plots: lib/i18n/dict/scene-arch.ts, flats: the interior namespace) */
  materials: SceneDoc["materials"];
}

/** Plot templates (architecture kit, spec §4). Colours here only seed the Materials panel; the look comes from the finish pack. */
export const PLOT_TEMPLATES: (TemplateDef & { id: PlotTemplateId; kind: "plot" })[] = [
  { id: "villa-g1", kind: "plot", materials: { wall: "#F4F1EA", floor: "#CFC6B6", roof: "#3D3B38", accent: "#8A5A35" } },
  { id: "duplex-gable", kind: "plot", materials: { wall: "#EDE4D3", floor: "#C9BBA4", roof: "#A4513A", accent: "#5B3E2B" } },
  { id: "compact-g", kind: "plot", materials: { wall: "#EFE7DA", floor: "#BDB4A5", roof: "#6E6B66", accent: "#C9A77C" } },
  { id: "urban-g2", kind: "plot", materials: { wall: "#CFC6B8", floor: "#55524E", roof: "#3D3B38", accent: "#8C6A43" } },
  { id: "empty-plot", kind: "plot", materials: { wall: "#DDD5C6", floor: "#BDB4A5", roof: "#6E6B66", accent: "#3A3A3A" } },
];
/** the finish pack each plot template is designed around (it works in all five) */
export const TEMPLATE_PACK: Record<string, FinishPackId> = {
  "villa-g1": "contemporary", "duplex-gable": "warmEarthy", "compact-g": "japandi", "urban-g2": "monochromeLuxe", "empty-plot": "contemporary",
};
export const isPlotTemplate = (id: string): id is PlotTemplateId => PLOT_TEMPLATES.some((t) => t.id === id);

export const TEMPLATES: TemplateDef[] = [...PLOT_TEMPLATES, ...FLAT_TEMPLATES];
export const templateById = (id: string) => TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0];
export const templatesFor = (kind: "plot" | "flat") => TEMPLATES.filter((t) => t.kind === kind);

/** Tasteful presets for the Materials panel (3D surface colours, not UI colours). */
export const MATERIAL_PRESETS: Record<keyof SceneDoc["materials"], { id: string; hex: string }[]> = {
  wall: [
    { id: "white", hex: "#F4F1EA" }, { id: "cream", hex: "#EDE4D3" }, { id: "sand", hex: "#D9C8A9" },
    { id: "sage", hex: "#B9C2A8" }, { id: "terracotta", hex: "#C67B5C" }, { id: "grey", hex: "#B4B1AB" },
  ],
  floor: [
    { id: "marble", hex: "#E2DCD2" }, { id: "oak", hex: "#B98B5E" }, { id: "stone", hex: "#A9A49B" },
    { id: "kota", hex: "#9FA28E" }, { id: "terracotta", hex: "#B0644A" }, { id: "granite", hex: "#55524E" },
  ],
  roof: [
    { id: "charcoal", hex: "#3D3B38" }, { id: "terracotta", hex: "#A4513A" }, { id: "slate", hex: "#5E6670" },
    { id: "white", hex: "#E8E5DE" }, { id: "green", hex: "#5E7360" },
  ],
  accent: [
    { id: "teak", hex: "#8A5A35" }, { id: "walnut", hex: "#5B3E2B" }, { id: "black", hex: "#2A2A2A" },
    { id: "teal", hex: "#2F5D62" }, { id: "brass", hex: "#B08D57" }, { id: "white", hex: "#F2F0EA" },
  ],
};

const BEARING: Record<Facing, number> = { N: 0, E: 90, S: 180, W: 270 };
/** rotationY (radians) that points a +Z arrow towards geographic north in scene space */
export function northAngle(unit: Unit) {
  return (BEARING[unit.facing[0]] * Math.PI) / 180;
}
/** world XZ direction of a compass bearing, given the unit's facing */
export function bearingDir(unit: Unit, bearingDeg: number): Pt {
  const phi = ((bearingDeg - BEARING[unit.facing[0]]) * Math.PI) / 180;
  return [-Math.sin(phi), Math.cos(phi)];
}

/* ---------------- plots ---------------- */
export interface XZRect { x: number; z: number; w: number; d: number }
export interface PlotGeom {
  W: number; D: number; roadM: number;
  /** vehicle gate (front compound wall): centre x + width */
  gate: { x: number; w: number };
  /** pedestrian wicket gate centre x (front wall), if there is room */
  wicket?: number;
  /** side road for corner plots: -1 = -X side, 1 = +X side, 0 none */
  sideRoad: -1 | 0 | 1;
  /** setbacks (m) from the bye-law table (lib/scene/bylaws.ts), and the buildable rectangle they leave */
  setbacks: { front: number; rear: number; left: number; right: number };
  env: XZRect;
  /** ground-floor footprint the template builds (within env) */
  house: XZRect;
  /** car porch / stilt bay on the gate side (x range) */
  bay: { x0: number; x1: number };
}

/** Front/rear/side setbacks for a plot, from the same versioned table plotEnvelope() uses. */
export function plotSetbacks(W: number, D: number, roadM: number, sideRoad: -1 | 0 | 1) {
  const areaSqm = W * D;
  const rows = BYLAW_TABLE.rows;
  const row = rows.find((r) => areaSqm <= r.maxSqm) ?? rows[rows.length - 1];
  const roadMin = BYLAW_TABLE.roadFront.find((r) => roadM >= r.minRoadM)?.front ?? 0;
  const front = Math.max(row.front, roadMin);
  const roadSide = Math.max(row.side, Math.min(front, 1.5));
  return { front, rear: row.rear, left: sideRoad === -1 ? roadSide : row.side, right: sideRoad === 1 ? roadSide : row.side };
}

export function plotGeom(unit: Unit, template?: string): PlotGeom {
  const W = (unit.widthFt ?? 40) * FT;
  const D = (unit.depthFt ?? 60) * FT;
  const roadM = Math.max(6, (unit.roadWidthFt ?? 30) * FT);
  let sideRoad: -1 | 0 | 1 = 0;
  if (unit.corner && unit.facing[1]) {
    const [dx] = bearingDir(unit, BEARING[unit.facing[1]]);
    sideRoad = dx > 0 ? 1 : -1;
  }
  const sb = plotSetbacks(W, D, (unit.roadWidthFt ?? 30) * FT, sideRoad);
  const x0 = -W / 2 + sb.left, x1 = W / 2 - sb.right, z0 = -D / 2 + sb.rear, z1 = D / 2 - sb.front;
  const env: XZRect = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: Math.max(3, x1 - x0), d: Math.max(4, z1 - z0) };
  // template footprint (always inside the envelope)
  let house = { ...env };
  if (template === "compact-g") {
    const d = Math.min(env.d, Math.max(7, env.d * 0.72));
    house = { x: env.x, z: z0 + d / 2, w: env.w, d };
  }
  // car porch / stilt bay on the +x side (away from a -x corner road it stays put; on a +x corner it flips)
  const side = sideRoad === 1 ? -1 : 1;
  const bw = template === "urban-g2" ? Math.min(3.2, env.w * 0.5) : Math.min(3.3, Math.max(2.9, env.w * 0.4));
  const bay = side > 0 ? { x0: env.x + env.w / 2 - bw, x1: env.x + env.w / 2 } : { x0: env.x - env.w / 2, x1: env.x - env.w / 2 + bw };
  const gw = Math.min(3.6, W * 0.36);
  const lim = W / 2 - gw / 2 - 0.45;
  const gx = Math.max(-lim, Math.min(lim, (bay.x0 + bay.x1) / 2));
  const wk = gx - side * (gw / 2 + 1.25);
  const wicket = Math.abs(wk) < W / 2 - 0.9 && template !== "empty-plot" ? wk : undefined;
  return { W, D, roadM, sideRoad, setbacks: sb, env, house, bay, gate: { x: gx, w: gw }, wicket };
}

/* ---------------- flats ---------------- */
export interface FlatGeom {
  plan: FloorPlan;
  W: number; D: number;
  /** plan metres (x right, y down, top = facing) -> world XZ (no mirroring) */
  toWorld: (x: number, y: number) => Pt;
}
export function flatGeom(unit: Unit): FlatGeom {
  const plan = FLOORPLANS[unit.flatType ?? "3BHK"];
  const W = plan.width, D = plan.depth;
  return { plan, W, D, toWorld: (x, y) => [W / 2 - x, D / 2 - y] };
}

export interface Seg { a: Pt; b: Pt } // plan coordinates

/** Walls from room edges (deduplicated), with door gaps; balcony outer edges become railings. */
export function flatWalls(plan: FloorPlan): { walls: Seg[]; railings: Seg[] } {
  const k = (n: number) => Math.round(n * 100) / 100;
  const h = new Map<number, Pt[]>(); // y -> [x1,x2][]
  const v = new Map<number, Pt[]>(); // x -> [y1,y2][]
  const railings: Seg[] = [];
  const add = (m: Map<number, Pt[]>, c: number, a: number, b: number) => {
    const key = k(c);
    if (!m.has(key)) m.set(key, []);
    m.get(key)!.push([Math.min(a, b), Math.max(a, b)]);
  };
  for (const r of plan.rooms) {
    const top = r.y, bot = r.y + r.h, left = r.x, right = r.x + r.w;
    if (r.kind === "balcony") {
      railings.push({ a: [left, top], b: [right, top] });
      railings.push({ a: [left, top], b: [left, bot] });
      railings.push({ a: [right, top], b: [right, bot] });
      add(h, bot, left, right);
      continue;
    }
    add(h, top, left, right); add(h, bot, left, right);
    add(v, left, top, bot); add(v, right, top, bot);
  }
  const gaps = [...plan.doors, plan.entry];
  const union = (iv: Pt[]) => {
    const s = [...iv].sort((p, q) => p[0] - q[0]);
    const out: Pt[] = [];
    for (const [a, b] of s) {
      const last = out[out.length - 1];
      if (last && a <= last[1] + 0.01) last[1] = Math.max(last[1], b);
      else out.push([a, b]);
    }
    return out;
  };
  const subtract = (iv: Pt[], cut: Pt[]) => {
    let cur = iv;
    for (const [c1, c2] of cut) {
      const next: Pt[] = [];
      for (const [a, b] of cur) {
        if (c2 <= a || c1 >= b) { next.push([a, b]); continue; }
        if (c1 > a) next.push([a, c1]);
        if (c2 < b) next.push([c2, b]);
      }
      cur = next;
    }
    return cur.filter(([a, b]) => b - a > 0.05);
  };
  const walls: Seg[] = [];
  for (const [y, iv] of h) {
    const cuts = gaps.filter((d) => d.orient === "h" && Math.abs(d.y - y) < 0.05).map((d) => [d.x - d.w / 2, d.x + d.w / 2] as Pt);
    for (const [a, b] of subtract(union(iv), cuts)) walls.push({ a: [a, y], b: [b, y] });
  }
  for (const [x, iv] of v) {
    const cuts = gaps.filter((d) => d.orient === "v" && Math.abs(d.x - x) < 0.05).map((d) => [d.y - d.w / 2, d.y + d.w / 2] as Pt);
    for (const [a, b] of subtract(union(iv), cuts)) walls.push({ a: [x, a], b: [x, b] });
  }
  return { walls, railings };
}

/* ---------------- anchors (used by placement + mock AI) ---------------- */
export type AnchorId = "gate" | "front" | "garden" | "rear" | "house" | "roof" | "entry" | RoomKind;

export interface SceneInfo {
  kind: "plot" | "flat";
  bounds: { w: number; d: number };
  anchors: Partial<Record<AnchorId, Pt>>;
  /** areas where loose objects may be placed (world XZ rects) */
  roomRects?: { id: string; kind: RoomKind; x: number; z: number; w: number; d: number }[];
  /** placement area (world XZ rect, centre + size) and blocked rects (house footprint) */
  area: { x: number; z: number; w: number; d: number };
  blocked: { x: number; z: number; w: number; d: number }[];
}

export function sceneInfo(unit: Unit, template?: string): SceneInfo {
  if (unit.kind === "plot") {
    const g = plotGeom(unit, template);
    const h = g.house;
    const lawnX = g.bay.x0 > g.env.x ? -g.W / 2 + 1.4 : g.W / 2 - 1.4;
    return {
      kind: "plot",
      bounds: { w: g.W + 6, d: g.D + 6 },
      anchors: {
        gate: [g.gate.x, g.D / 2 - 1.4],
        front: [lawnX * 0.5, g.D / 2 - Math.min(1.3, g.setbacks.front / 2)],
        garden: [lawnX, g.D / 2 - Math.min(1.6, g.setbacks.front / 2)],
        rear: [0, -g.D / 2 + Math.max(0.5, g.setbacks.rear / 2)],
        house: [h.x, h.z],
        entry: [(g.bay.x0 + g.bay.x1) / 2, h.z + h.d / 2 - 1.2],
        roof: [h.x, h.z],
      },
      area: { x: 0, z: 0, w: g.W - 0.5, d: g.D - 0.5 },
      blocked: template === "empty-plot" ? [] : [{ x: h.x, z: h.z, w: h.w + 0.3, d: h.d + 0.3 }],
    };
  }
  const f = flatGeom(unit);
  const anchors: SceneInfo["anchors"] = {};
  const roomRects: NonNullable<SceneInfo["roomRects"]> = [];
  let biggestBed = 0;
  for (const r of f.plan.rooms) {
    const [cx, cz] = f.toWorld(r.x + r.w / 2, r.y + r.h / 2);
    roomRects.push({ id: r.id, kind: r.kind, x: cx, z: cz, w: r.w, d: r.h });
    if (r.kind === "bedroom") {
      if (r.w * r.h > biggestBed) { biggestBed = r.w * r.h; anchors.bedroom = [cx, cz]; }
    } else if (!anchors[r.kind]) anchors[r.kind] = [cx, cz];
  }
  anchors.gate = anchors.entry = f.toWorld(f.plan.entry.x - 0.8, f.plan.entry.y);
  return { kind: "flat", bounds: { w: f.W + 2, d: f.D + 2 }, anchors, roomRects, area: { x: 0, z: 0, w: f.W - 0.2, d: f.D - 0.2 }, blocked: [] };
}

/* ---------------- default documents ---------------- */
let n = 0;
export const newId = () => `o${Date.now().toString(36)}${(n++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;
/** template-seeded objects get a "t" id so a template switch can replace them and keep the user's own */
const seedId = () => `t${Date.now().toString(36)}${(n++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const obj = (kind: string, x: number, z: number, rotationY = 0, color?: string): SceneObject => ({
  id: seedId(), kind, position: [Math.round(x * 10) / 10, 0, Math.round(z * 10) / 10], rotationY, scale: 1, ...(color ? { color } : {}),
});

/** Loose objects for plot templates (trees, car, pots). The architecture itself lives in lib/scene/build-plot.ts. */
function plotDefaults(unit: Unit, template: TemplateId): SceneObject[] {
  const g = plotGeom(unit, template);
  const out: SceneObject[] = [];
  const side = g.bay.x0 > g.env.x ? 1 : -1; // bay side
  const fy = g.D / 2; // front boundary
  // street light on the footpath
  out.push(obj("lampPost", side * (g.W / 2 - 0.6), fy + 1.15));
  if (template === "empty-plot") {
    out.push(obj("neem", -side * (g.W / 2 + 0.2), fy + 0.75));
    return out;
  }
  const h = g.house, bayX = (g.bay.x0 + g.bay.x1) / 2;
  const hz1 = h.z + h.d / 2;
  // car in the porch / stilt bay / carport, nose to the gate
  if (template === "urban-g2") out.push(obj("car", bayX, hz1 - 2.7, 0));
  else if (template === "compact-g") out.push(obj("car", bayX, g.env.z + g.env.d / 2 - 2.45, 0));
  else out.push(obj("car", bayX, hz1 - 2.8, 0));
  // trees frame the house from the sides and rear, never in front of the facade (the hero and front cameras look
  // at the road-facing elevation from either front corner): a shade tree in a rear corner (its canopy shows
  // above / beside the house as a backdrop) and columnar ashokas along the far side wall, set back to the
  // rear half of the house, when the setback allows
  // corner plots: the side-road elevation is on show too, so the trees go to the other side
  const ts = g.sideRoad ? -g.sideRoad : -side;
  const rear = -g.D / 2;
  const rx = ts * (g.W / 2 - Math.min(1.6, g.W * 0.18));
  if (g.setbacks.rear >= 1.2 && template !== "compact-g") out.push(obj("neem", rx, rear + Math.max(1, g.setbacks.rear * 0.6)));
  else out.push(obj("ashoka", rx, rear + 0.8));
  const far = ts < 0 ? g.setbacks.left : g.setbacks.right;
  if (far >= 1.5) for (const f of [0.72, 0.95]) out.push(obj("ashoka", ts * (g.W / 2 - far / 2 - 0.1), h.z + h.d / 2 - h.d * f));
  return out;
}

export function defaultTemplateFor(unit: Unit): TemplateId {
  return unit.kind === "plot" ? ((unit.widthFt ?? 40) * FT < 7.5 ? "urban-g2" : "villa-g1") : "interior-modern";
}

export function defaultDoc(unit: Unit, template?: TemplateId): SceneDoc {
  const t = template ?? defaultTemplateFor(unit);
  const def = templateById(t);
  return {
    template: t,
    materials: { ...def.materials },
    ...(unit.kind === "plot" && TEMPLATE_PACK[t] ? { finish: TEMPLATE_PACK[t] } : {}),
    objects: unit.kind === "plot" ? plotDefaults(unit, t) : flatFurniture(unit, t),
    updatedAt: Date.now(),
  };
}

/** Switching template: plots keep the user's objects; flats re-furnish from the template. */
export function applyTemplate(unit: Unit, doc: SceneDoc, template: TemplateId): SceneDoc {
  const fresh = defaultDoc(unit, template);
  // plots: replace the previous template's seeded objects, keep everything the user added
  return unit.kind === "plot" ? { ...fresh, objects: [...doc.objects.filter((o) => !o.id.startsWith("t")), ...fresh.objects] } : fresh;
}
