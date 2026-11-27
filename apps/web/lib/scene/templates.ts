/**
 * 3D studio templates (procedural, metres). Pure data + layout maths, no three.js here:
 * lib/scene/build.ts turns these into meshes. Scene orientation: +Z = the unit's facing
 * (road side for plots, balcony side for flats), +Y up, origin at the unit centre.
 */
import type { Facing, Unit } from "@/lib/mock";
import { FLOORPLANS, type FloorPlan, type RoomKind } from "@/lib/floorplans";
import type { SceneDoc, SceneObject } from "@/lib/scene/types";

export const FT = 0.3048;
export type Pt = [number, number];

export type TemplateId =
  | "villa-g1" | "duplex-gable" | "compact-g" | "empty-plot"
  | "interior-modern" | "interior-warm" | "interior-bare";

export interface TemplateDef {
  id: TemplateId;
  kind: "plot" | "flat";
  /** i18n key in studio dict: tpl.<id> and tpl.<id>.desc */
  materials: SceneDoc["materials"];
}

export const TEMPLATES: TemplateDef[] = [
  { id: "villa-g1", kind: "plot", materials: { wall: "#F4F1EA", floor: "#CFC6B6", roof: "#3D3B38", accent: "#8A5A35" } },
  { id: "duplex-gable", kind: "plot", materials: { wall: "#EDE4D3", floor: "#C9BBA4", roof: "#A4513A", accent: "#5B3E2B" } },
  { id: "compact-g", kind: "plot", materials: { wall: "#E9E5DC", floor: "#BDB4A5", roof: "#6E6B66", accent: "#2F5D62" } },
  { id: "empty-plot", kind: "plot", materials: { wall: "#DDD5C6", floor: "#BDB4A5", roof: "#6E6B66", accent: "#3A3A3A" } },
  { id: "interior-modern", kind: "flat", materials: { wall: "#F3F1EC", floor: "#E2DCD2", roof: "#9A948A", accent: "#2E3A3F" } },
  { id: "interior-warm", kind: "flat", materials: { wall: "#EFE4D2", floor: "#B98B5E", roof: "#9A948A", accent: "#7A4A2A" } },
  { id: "interior-bare", kind: "flat", materials: { wall: "#ECEAE6", floor: "#CFCAC2", roof: "#9A948A", accent: "#555555" } },
];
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
export interface PlotGeom {
  W: number; D: number; roadM: number;
  gate: { x: number; w: number };
  /** side road for corner plots: -1 = -X side, 1 = +X side, 0 none */
  sideRoad: -1 | 0 | 1;
  house: { x: number; z: number; w: number; d: number };
}

export function plotGeom(unit: Unit): PlotGeom {
  const W = (unit.widthFt ?? 40) * FT;
  const D = (unit.depthFt ?? 60) * FT;
  const roadM = Math.max(6, (unit.roadWidthFt ?? 30) * FT);
  let sideRoad: -1 | 0 | 1 = 0;
  if (unit.corner && unit.facing[1]) {
    const [dx] = bearingDir(unit, BEARING[unit.facing[1]]);
    sideRoad = dx > 0 ? 1 : -1;
  }
  // setbacks: front 3m, sides 1.5m, rear 2m, clamped for small plots
  const side = W < 9 ? 1 : 1.5;
  const front = D < 12 ? 2 : 3;
  const rear = D < 12 ? 1.2 : 2;
  const w = Math.max(W * 0.55, W - side * 2);
  const d = Math.max(D * 0.5, D - front - rear);
  const z = D / 2 - front - d / 2;
  const gw = Math.min(3.4, W * 0.35);
  const gx = Math.min(W / 2 - gw / 2 - 0.6, W * 0.22);
  return { W, D, roadM, sideRoad, gate: { x: gx, w: gw }, house: { x: 0, z, w, d } };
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
    const g = plotGeom(unit);
    return {
      kind: "plot",
      bounds: { w: g.W + 6, d: g.D + 6 },
      anchors: {
        gate: [g.gate.x, g.D / 2 - 1.4],
        front: [-g.W / 4, g.D / 2 - 1.3],
        garden: [-g.W / 2 + 1.4, g.D / 2 - 1.6],
        rear: [0, -g.D / 2 + 1],
        house: [g.house.x, g.house.z],
        entry: [g.house.x, g.house.z + g.house.d / 2 + 0.8],
      },
      area: { x: 0, z: 0, w: g.W - 0.5, d: g.D - 0.5 },
      blocked: template === "empty-plot" ? [] : [{ x: g.house.x, z: g.house.z, w: g.house.w + 0.6, d: g.house.d + 0.6 }],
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
const obj = (kind: string, x: number, z: number, rotationY = 0, color?: string): SceneObject => ({
  id: newId(), kind, position: [Math.round(x * 10) / 10, 0, Math.round(z * 10) / 10], rotationY, scale: 1, ...(color ? { color } : {}),
});

function plotDefaults(unit: Unit, template: TemplateId): SceneObject[] {
  const g = plotGeom(unit);
  const out: SceneObject[] = [];
  out.push(obj("neem", -g.W / 2 + 1.2, g.D / 2 + 0.35));
  out.push(obj("shrub", g.gate.x - g.gate.w / 2 - 1, g.D / 2 - 0.8));
  out.push(obj("shrub", g.gate.x + g.gate.w / 2 + 0.9, g.D / 2 - 0.8));
  if (template !== "empty-plot") {
    if (g.W > 7) out.push(obj("car", Math.min(g.gate.x, g.W / 2 - 2.4), g.D / 2 - 1.55, Math.PI / 2));
    out.push(obj("palm", g.W / 2 - 1.1, -g.D / 2 + 1.2));
    out.push(obj("plantPot", g.house.x - g.house.w / 2 + 0.8, g.house.z + g.house.d / 2 + 0.5));
  }
  out.push(obj("lampPost", g.W / 2 + 0.6, g.D / 2 + 0.6));
  return out;
}

function flatDefaults(unit: Unit, template: TemplateId): SceneObject[] {
  if (template === "interior-bare") return [];
  const warm = template === "interior-warm";
  const info = sceneInfo(unit);
  const out: SceneObject[] = [];
  const master = info.anchors.bedroom;
  for (const r of info.roomRects ?? []) {
    const { x, z, w, d } = r;
    const back = z - d / 2, front = z + d / 2, left = x - w / 2, right = x + w / 2;
    switch (r.kind) {
      case "living":
        out.push(obj("rug", x, z + 0.2, 0, warm ? "#B9845A" : undefined));
        out.push(obj("sofa3", x, back + 0.6, 0, warm ? "#8C6A4F" : undefined));
        out.push(obj("coffeeTable", x, z + 0.1));
        out.push(obj("tvUnit", x, front - 0.4, Math.PI));
        out.push(obj("armchair", right - 0.7, z + 0.3, -Math.PI / 2));
        out.push(obj("floorLamp", left + 0.4, back + 0.4));
        out.push(obj("plantPot", left + 0.45, front - 0.45));
        break;
      case "bedroom": {
        const isMaster = master && master[0] === x && master[1] === z;
        if (isMaster) {
          out.push(obj("bedKing", x, back + 1.15));
          out.push(obj("sideTable", x - 1.3, back + 0.3));
          out.push(obj("sideTable", x + 1.3, back + 0.3));
          out.push(obj("wardrobe", left + 0.42, front - 1.2, Math.PI / 2));
        } else {
          out.push(obj("bedSingle", left + 0.65, back + 1.1));
          out.push(obj("studyDesk", right - 0.4, z + 0.2, -Math.PI / 2));
          out.push(obj("chair", right - 1.0, z + 0.2, Math.PI / 2));
          out.push(obj("wardrobe", x + 0.3, front - 0.35, Math.PI));
        }
        break;
      }
      case "kitchen":
        out.push(obj("kitchenCounter", x + Math.max(0, w / 2 - 1.3), back + 0.35));
        out.push(obj("fridge", right - 0.45, front - 0.45, Math.PI));
        break;
      case "dining": {
        // the 6-seater (2.4 x 1.9 m with chairs) is scaled down to a 4-seater when the dining bay is narrow
        const long = Math.max(w, d), short = Math.min(w, d);
        const sc = Math.min(1, (short - 0.25) / 1.9, (long - 0.25) / 2.4);
        const t = obj("diningTable6", x, z, w > d ? 0 : Math.PI / 2, warm ? "#7A4A2A" : undefined);
        out.push(sc < 1 ? { ...t, scale: Math.round(sc * 100) / 100 } : t);
        break;
      }
      case "pooja":
        out.push(obj("poojaUnit", x, back + 0.3));
        break;
      case "balcony":
        out.push(obj("plantPot", left + 0.4, z));
        out.push(obj("plantPot", right - 0.4, z));
        out.push(obj("swing", x, z - 0.05, 0));
        break;
      case "foyer":
        out.push(obj("plantPot", right - 0.4, front - 0.4));
        break;
      default:
        break;
    }
  }
  return out;
}

export function defaultTemplateFor(unit: Unit): TemplateId {
  return unit.kind === "plot" ? ((unit.widthFt ?? 40) * FT < 9 ? "compact-g" : "villa-g1") : "interior-modern";
}

export function defaultDoc(unit: Unit, template?: TemplateId): SceneDoc {
  const t = template ?? defaultTemplateFor(unit);
  const def = templateById(t);
  return {
    template: t,
    materials: { ...def.materials },
    objects: unit.kind === "plot" ? plotDefaults(unit, t) : flatDefaults(unit, t),
    updatedAt: Date.now(),
  };
}

/** Switching template: plots keep the user's objects; flats re-furnish from the template. */
export function applyTemplate(unit: Unit, doc: SceneDoc, template: TemplateId): SceneDoc {
  const fresh = defaultDoc(unit, template);
  return unit.kind === "plot" ? { ...fresh, objects: doc.objects } : fresh;
}
