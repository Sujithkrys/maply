/**
 * Plan sheet: pure data mapping for the "drawing sheet" card (components/plansheet).
 * Everything is derived from the existing mock data and maths, nothing is invented here:
 *  - flats: lib/floorplans.ts (metres), unit carpet / super built-up (lib/mock.ts)
 *  - plots: unit width/depth (ft), road edges (lib/vastu.ts), setbacks + FAR (lib/scene/bylaws.ts)
 *  - sun: lib/scene/sun.ts (sunAt), facing conventions from lib/vastu.ts
 *  - materials: the unit's saved 3D scene (store.scenes) or the template default (lib/scene/templates.ts)
 *  - cost: lib/cost.ts (allInCost, emi, loanFor) with the deal sheet's defaults
 */
import type { Project, Unit } from "@/lib/mock";
import { FLOORPLANS, type FloorPlan, type Room } from "@/lib/floorplans";
import { DIR_DEG, norm, roadEdges, sideBearing, toDir8, upBearing, type Dir8, type Side } from "@/lib/vastu";
import { floorsLabel, plotEnvelope } from "@/lib/scene/bylaws";
import { sunAt } from "@/lib/scene/sun";
import { allInCost, emi, loanFor, type CostBreakdown } from "@/lib/cost";
import { parseApproval } from "@/lib/compliance";
import { defaultDoc } from "@/lib/scene/templates";
import { resolveScheme } from "@/lib/scene/interior/catalog";
import { materialColor, slotMaterialId, type MaterialId } from "@/lib/scene/materials";
import type { SceneDoc } from "@/lib/scene/types";

export const FT = 0.3048;
export const SQFT_PER_M2 = 10.7639;
export const SQFT_PER_SQYD = 9;

/** 12.4 m -> { ft: 40, inch: 8 } */
export function feetInches(m: number) {
  const totalIn = Math.round(m / FT * 12);
  return { ft: Math.floor(totalIn / 12), inch: totalIn % 12 };
}
/** 12.4 m -> "40′ 8″" (feet-inches, as on Indian site drawings) */
export function ftIn(m: number) {
  const { ft, inch } = feetInches(m);
  return inch ? `${ft}′ ${inch}″` : `${ft}′`;
}

/* ---------------- plan ---------------- */
export interface FlatPlanData {
  kind: "flat";
  fp: FloorPlan;
  /** true bearing of the plan's top edge (balcony side) */
  up: number;
  /** x / y break lines for the dimension chains and structural grid (metres) */
  xBreaks: number[];
  yBreaks: number[];
}

export interface PlotNeighbour { no: string; side: Side }
export interface PlotPlanData {
  kind: "plot";
  /** plot size, metres (x = width along the plan's x axis, y = depth) */
  W: number; D: number;
  widthFt: number; depthFt: number;
  up: number;
  /** road edges in plan sides (0 top, 1 right, 2 bottom, 3 left) */
  roads: { side: Side; widthFt: number; main: boolean }[];
  /** setback per plan side, metres */
  setback: Record<Side, number>;
  /** buildable rectangle in plan metres (origin top-left of the plot) */
  env: { x: number; y: number; w: number; h: number };
  neighbours: PlotNeighbour[];
}
export type PlanData = FlatPlanData | PlotPlanData;

const uniqSorted = (xs: number[]) => [...new Set(xs.map((x) => Math.round(x * 100) / 100))].sort((a, b) => a - b);

function flatPlan(unit: Unit, project?: Project): FlatPlanData {
  const fp = FLOORPLANS[unit.flatType ?? "3BHK"];
  // chains: bottom row of rooms (bedrooms) for x, left column for y; always include the outer edges
  const bottom = fp.rooms.filter((r) => Math.abs(r.y + r.h - fp.depth) < 0.01);
  const left = fp.rooms.filter((r) => r.x < 0.01);
  return {
    kind: "flat", fp, up: upBearing(project, unit),
    xBreaks: uniqSorted([0, fp.width, ...bottom.flatMap((r) => [r.x, r.x + r.w])]),
    yBreaks: uniqSorted([0, fp.depth, ...left.flatMap((r) => [r.y, r.y + r.h])]),
  };
}

const OPP: Record<Side, Side> = { 0: 2, 1: 3, 2: 0, 3: 1 };

function plotPlan(unit: Unit, project: Project): PlotPlanData {
  const widthFt = unit.widthFt ?? unit.rect?.w ?? 40;
  const depthFt = unit.depthFt ?? unit.rect?.h ?? 60;
  const W = widthFt * FT, D = depthFt * FT;
  const edges = roadEdges(project, unit);
  const env = plotEnvelope(unit, project);
  const main = edges[0]?.side ?? 0;
  const roadSides = new Set(edges.map((e) => e.side));
  const sideRoadSet = Math.max(env.left, env.right), sideSet = Math.min(env.left, env.right);
  const setback = {} as Record<Side, number>;
  for (const s of [0, 1, 2, 3] as Side[]) {
    setback[s] = s === main ? env.front : s === OPP[main] ? env.rear : roadSides.has(s) ? sideRoadSet : sideSet;
  }
  const r = unit.rect;
  const neighbours: PlotNeighbour[] = [];
  if (r) {
    const near = (a: number, b: number) => Math.abs(a - b) <= 1;
    const ov = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0) > 1;
    for (const o of project.units) {
      const q = o.rect;
      if (!q || o.id === unit.id) continue;
      if (near(q.y + q.h, r.y) && ov(q.x, q.x + q.w, r.x, r.x + r.w)) neighbours.push({ no: o.no, side: 0 });
      else if (near(q.x, r.x + r.w) && ov(q.y, q.y + q.h, r.y, r.y + r.h)) neighbours.push({ no: o.no, side: 1 });
      else if (near(q.y, r.y + r.h) && ov(q.x, q.x + q.w, r.x, r.x + r.w)) neighbours.push({ no: o.no, side: 2 });
      else if (near(q.x + q.w, r.x) && ov(q.y, q.y + q.h, r.y, r.y + r.h)) neighbours.push({ no: o.no, side: 3 });
    }
  }
  return {
    kind: "plot", W, D, widthFt, depthFt, up: upBearing(project, unit),
    roads: edges.map((e, i) => ({ side: e.side, widthFt: e.road?.widthFt ?? unit.roadWidthFt ?? 30, main: i === 0 })),
    setback,
    env: { x: setback[3], y: setback[0], w: Math.max(0, W - setback[1] - setback[3]), h: Math.max(0, D - setback[0] - setback[2]) },
    neighbours,
  };
}

/* ---------------- sun study ---------------- */
export const SUN_MONTHS = [2, 5, 8, 11] as const; // Mar, Jun, Sep, Dec (15th, as in lib/scene/sun.ts)
/** the study month nearest to a date (today on first render) */
export function nearestSunMonth(d = new Date()) {
  const m = d.getMonth() + (d.getDate() - 15) / 30;
  let best: number = SUN_MONTHS[0], bd = 99;
  for (const s of SUN_MONTHS) { const k = Math.min(Math.abs(s - m), 12 - Math.abs(s - m)); if (k < bd) { bd = k; best = s; } }
  return best;
}
export interface SunSample { hour: number; az: number; alt: number; front: boolean }
export interface SunStudy {
  month: number;
  /** true bearing the studied facade looks towards */
  facadeBearing: number;
  facadeDir: Dir8;
  /** "balcony" for flats, "front" (road-side facade) for plots */
  facade: "balcony" | "front";
  sunrise: number; sunset: number;
  /** hours of meaningful direct sun on that facade (see SUN_INCIDENCE) */
  directHours: number;
  /** the same hours split before / after solar noon */
  amHours: number; pmHours: number;
  /** solar noon altitude (max altitude of the day) */
  noonAlt: number;
  path: SunSample[];
}

const STEP = 1 / 12; // 5 minutes
/**
 * Sun counts as "direct sun on the facade" only when it strikes the wall at a useful angle:
 * cos(altitude) x cos(angle off the facade normal) >= 0.3, i.e. within about 72 degrees of
 * the wall's normal. Grazing light (the near-overhead midsummer sun on a north wall at 17 N,
 * or the sun skimming along the wall at sunrise) does not count.
 */
export const SUN_INCIDENCE = 0.3;

export function sunStudy(lat: number, lng: number, facadeBearing: number, month: number, facade: SunStudy["facade"]): SunStudy {
  const path: SunSample[] = [];
  let sunrise = 6, sunset = 18, noonAlt = -90, noonH = 12, seenRise = false;
  for (let h = 4; h <= 20.001; h += STEP) {
    const p = sunAt(lat, lng, { hour: h, month });
    if (p.altDeg > noonAlt) { noonAlt = p.altDeg; noonH = h; }
  }
  let am = 0, pm = 0;
  for (let h = 4; h <= 20.001; h += STEP) {
    const p = sunAt(lat, lng, { hour: h, month });
    const diff = Math.abs(((p.azDeg - facadeBearing + 540) % 360) - 180);
    const inc = Math.cos((p.altDeg * Math.PI) / 180) * Math.cos((diff * Math.PI) / 180);
    const front = p.altDeg > 0 && diff < 90 && inc >= SUN_INCIDENCE;
    if (p.altDeg > 0) {
      if (!seenRise) { sunrise = h; seenRise = true; }
      sunset = h;
      path.push({ hour: h, az: p.azDeg, alt: p.altDeg, front });
      if (front) { if (h < noonH) am += STEP; else pm += STEP; }
    }
  }
  const r1 = (x: number) => Math.round(x * 10) / 10;
  return {
    month, facadeBearing, facadeDir: toDir8(facadeBearing), facade,
    sunrise, sunset, directHours: r1(am + pm), amHours: r1(am), pmHours: r1(pm), noonAlt: Math.round(noonAlt), path,
  };
}

/** one-line, all-year reading of the sun study (i18n key under sun.read.*) */
export type SunReading = "shaded" | "morning" | "afternoon" | "winter" | "mixed";
export function sunReading(sun: SunStudy[]): SunReading {
  const am = sun.reduce((a, s) => a + s.amHours, 0), pm = sun.reduce((a, s) => a + s.pmHours, 0);
  const tot = am + pm;
  if (tot / sun.length < 1.5) return "shaded";
  if (am / tot > 0.75) return "morning";
  if (pm / tot > 0.75) return "afternoon";
  const jun = sun.find((s) => s.month === 5)?.directHours ?? 0, dec = sun.find((s) => s.month === 11)?.directHours ?? 0;
  if (dec - jun >= 3) return "winter";
  return "mixed";
}

/* ---------------- areas ---------------- */
export interface AreaRow { key: string; vars?: Record<string, string | number>; m2: number; strong?: boolean; note?: string }

/** i18n key + number for a floor-plan room ("room.bedroom" + n) */
export function roomName(room: Room, rooms: Room[]): { key: string; n?: number } {
  if (room.id === "bd1") return { key: "room.master" };
  const same = rooms.filter((r) => r.kind === room.kind);
  if (same.length > 1) return { key: `room.${room.kind}.n`, n: same.indexOf(room) + 1 };
  return { key: `room.${room.kind}` };
}

function flatAreas(unit: Unit, fp: FloorPlan): { rooms: AreaRow[]; totals: AreaRow[]; planM2: number } {
  const rooms = fp.rooms.map((r) => {
    const nm = roomName(r, fp.rooms);
    return { key: nm.key, vars: nm.n ? { n: nm.n } : undefined, m2: r.w * r.h };
  });
  // the typical plan's room total is kept apart from the declared figures (blueprint schedule only):
  // the drawn rooms are measured to wall centrelines and the type plan is shared by units with different carpets
  const planM2 = fp.rooms.reduce((a, r) => a + r.w * r.h, 0);
  const totals: AreaRow[] = [];
  if (unit.carpetSqft) totals.push({ key: "area.carpet", m2: unit.carpetSqft / SQFT_PER_M2, strong: true });
  if (unit.superSqft) totals.push({ key: "area.super", m2: unit.superSqft / SQFT_PER_M2 });
  return { rooms, totals, planM2 };
}

export interface PlotRules {
  far: number; maxHeight: number; maxFloors: number; authority: string; version: string; asOf: string; source: string; areaSqm: number;
  /** share of the plot covered by the buildable footprint (after setbacks), % */
  coverPct: number;
  /** built-up the FAR alone allows */
  farM2: number;
  /** what can actually be built: min(FAR area, footprint x floor cap) */
  buildableM2: number;
  /** which limit binds the buildable figure */
  binding: "far" | "floors";
}

function plotAreas(unit: Unit, plan: PlotPlanData, project: Project): { rows: AreaRow[]; rules: PlotRules } {
  const env = plotEnvelope(unit, project);
  const plotM2 = plan.W * plan.D;
  const footM2 = plan.env.w * plan.env.h;
  const farM2 = plotM2 * env.far;
  const byFloors = footM2 * env.maxFloors;
  const buildable = Math.min(farM2, byFloors);
  return {
    rows: [
      { key: "area.plotSqyd", vars: { n: unit.areaSqYd ?? Math.round((plan.widthFt * plan.depthFt) / SQFT_PER_SQYD * 10) / 10 }, m2: plotM2, strong: true },
      { key: "area.footprint", m2: footM2 },
      { key: "area.farAllows", vars: { far: env.far }, m2: farM2 },
      { key: "area.buildAt", vars: { floors: floorsLabel(env.maxFloors) }, m2: buildable, strong: true },
    ],
    rules: {
      far: env.far, maxHeight: env.maxHeight, maxFloors: env.maxFloors, authority: env.authority,
      version: env.version, asOf: env.asOf, source: env.source, areaSqm: plotM2,
      coverPct: plotM2 ? Math.round((footM2 / plotM2) * 100) : 0, farM2, buildableM2: buildable,
      binding: byFloors < farM2 ? "floors" : "far",
    },
  };
}

/* ---------------- materials ---------------- */
export type Hatch = "paint" | "concrete" | "brick" | "stone" | "granite" | "slats" | "wood" | "tile" | "marble" | "terrazzo" | "mangalore" | "membrane" | "metal" | "glass";
export interface MaterialSpec { code: string; slotKey: string; id: MaterialId; color: string; hatch: Hatch }

export function hatchOf(id: string): Hatch {
  if (id.startsWith("paint.")) return "paint";
  if (id === "plaster.texture" || id === "concrete.exposed") return "concrete";
  if (id.startsWith("brick.")) return "brick";
  if (id === "stone.granite.black" || id.startsWith("quartz.")) return "granite";
  if (id.startsWith("stone.")) return "stone";
  if (id === "wood.cladding.slats") return "slats";
  if (id.startsWith("wood.") || id === "floor.wood.planks") return "wood";
  if (id.startsWith("tile.marble.")) return "marble";
  if (id.startsWith("tile.") || id.startsWith("paver.")) return "tile";
  if (id === "floor.terrazzo") return "terrazzo";
  if (id === "roof.mangalore") return "mangalore";
  if (id === "roof.membrane") return "membrane";
  if (id.startsWith("metal.") || id === "brass" || id === "chrome") return "metal";
  if (id.startsWith("glass.")) return "glass";
  return "paint";
}

export interface MaterialsData {
  saved: boolean;
  /** the scene's finish pack (the name the 3D card shows), i18n key pack.* */
  packKey: string;
  /** flats: the interior template, i18n key tpl.* */
  tplKey?: string;
  items: MaterialSpec[];
}

function materials(unit: Unit, saved?: SceneDoc): MaterialsData {
  const doc = saved ?? defaultDoc(unit);
  const spec = (code: string, slotKey: string, id: MaterialId): MaterialSpec => ({ code, slotKey, id, color: materialColor(id), hatch: hatchOf(id) });
  if (unit.kind === "plot") {
    const accent = slotMaterialId(doc, "cladding");
    return {
      saved: !!saved, packKey: `pack.${doc.finish ?? "contemporary"}`,
      items: [spec("M-01", "slot.wall", slotMaterialId(doc, "wall")), spec("M-02", "slot.cladding", accent), spec("M-03", "slot.roof", slotMaterialId(doc, "roof"))],
    };
  }
  const s = resolveScheme(doc.template, doc.materials);
  return {
    saved: !!saved, packKey: `pack.${doc.finish ?? "contemporary"}`, tplKey: `tpl.${doc.template}`,
    items: [spec("M-01", "slot.wall", s.paint.id), spec("M-02", "slot.floor", s.floor.living.id), spec("M-03", "slot.joinery", s.joinery.id)],
  };
}

/* ---------------- cost ---------------- */
/** the deal sheet's defaults (app/app/compare) */
export const LOAN = { rate: 8.5, years: 20, down: 20 };
export interface CostGroup { key: "price" | "charges" | "gst" | "duties"; amount: number }
export interface CostData { listed: number; total: number; groups: CostGroup[]; breakdown: CostBreakdown; emi: number; loan: number }

function cost(unit: Unit): CostData {
  const c = allInCost(unit);
  const sum = (...ks: string[]) => c.lines.filter((l) => ks.includes(l.key)).reduce((a, l) => a + l.amount, 0);
  const groups: CostGroup[] = [
    { key: "price", amount: sum("base", "plc", "floorRise") },
    { key: "charges", amount: sum("club", "corpus") },
    { key: "gst", amount: sum("gst") },
    { key: "duties", amount: sum("stamp", "transfer", "registration") },
  ];
  const loan = loanFor(c, LOAN.down);
  return { listed: unit.price, total: c.total, groups: groups.filter((g) => g.amount > 0), breakdown: c, emi: emi(loan, LOAN.rate, LOAN.years), loan };
}

/* ---------------- everything ---------------- */
export interface PlanSheetData {
  unit: Unit;
  project: Project;
  plan: PlanData;
  sun: SunStudy[];
  areas: { rooms: AreaRow[]; totals: AreaRow[]; planM2?: number };
  sunRead: SunReading;
  plotRules?: PlotRules;
  materials: MaterialsData;
  cost: CostData;
  compliance: { rera: string; reraSite: string; approval: string; authority: string | null; kind: string; mock: boolean };
}

export function planSheetData(unit: Unit, project: Project, savedScene?: SceneDoc): PlanSheetData {
  const plan = unit.kind === "plot" ? plotPlan(unit, project) : flatPlan(unit, project);
  const facadeBearing = plan.kind === "flat"
    ? DIR_DEG[unit.facing[0] ?? "N"]
    : norm(sideBearing(plan.up, plan.roads.find((r) => r.main)?.side ?? 0));
  const sun = SUN_MONTHS.map((m) => sunStudy(project.lat, project.lng, facadeBearing, m, plan.kind === "flat" ? "balcony" : "front"));
  let areas: PlanSheetData["areas"], plotRules: PlotRules | undefined;
  if (plan.kind === "flat") areas = flatAreas(unit, plan.fp);
  else {
    const a = plotAreas(unit, plan, project);
    areas = { rooms: [], totals: a.rows };
    plotRules = a.rules;
  }
  const ap = parseApproval(project.approval);
  return {
    unit, project, plan, sun, sunRead: sunReading(sun), areas, plotRules,
    materials: materials(unit, savedScene),
    cost: cost(unit),
    compliance: { rera: project.rera, reraSite: project.reraSite, approval: ap.raw, authority: ap.authority, kind: ap.kind, mock: ap.mock },
  };
}
