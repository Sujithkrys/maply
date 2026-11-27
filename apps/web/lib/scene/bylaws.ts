/**
 * Indicative building envelope for individual residential plots in Telangana (HMDA / DTCP areas).
 * A small, versioned table, simplified from the Telangana Building Rules (GO Ms 168 of 2012, as amended).
 * INDICATIVE ONLY: always verify with the sanctioned rules and the local authority before design.
 */
import type { Project, Unit } from "@/lib/mock";
import { FT, plotGeom, type TemplateId } from "@/lib/scene/templates";

export const BYLAW_TABLE = {
  id: "ts-res-individual",
  version: "2026.1",
  asOf: "2026-10-01",
  source: "GO Ms 168 (2012), amended",
  /** by plot area (sq m, upper bound inclusive): setbacks in metres */
  rows: [
    { maxSqm: 100, front: 1.5, rear: 1.0, side: 0.5, maxHeight: 7, maxFloors: 2, far: 1.75 },
    { maxSqm: 200, front: 2.0, rear: 1.0, side: 1.0, maxHeight: 10, maxFloors: 3, far: 2.0 },
    { maxSqm: 300, front: 3.0, rear: 1.5, side: 1.5, maxHeight: 10, maxFloors: 3, far: 2.0 },
    { maxSqm: 500, front: 3.0, rear: 2.0, side: 2.0, maxHeight: 12, maxFloors: 4, far: 2.25 },
    { maxSqm: Infinity, front: 4.0, rear: 3.0, side: 3.0, maxHeight: 15, maxFloors: 5, far: 2.5 },
  ],
  /** minimum front setback by abutting road width (m) */
  roadFront: [
    { minRoadM: 30, front: 6 },
    { minRoadM: 18, front: 3 },
  ],
} as const;

export interface Envelope {
  authority: "HMDA" | "DTCP";
  areaSqm: number;
  roadM: number;
  front: number; rear: number; left: number; right: number;
  maxHeight: number; maxFloors: number; far: number;
  /** buildable rectangle in world XZ (centre + size) */
  rect: { x: number; z: number; w: number; d: number };
  version: string; asOf: string; source: string;
}

export function authorityOf(project: Project): Envelope["authority"] {
  return /HMDA/i.test(project.approval) ? "HMDA" : "DTCP";
}

export function plotEnvelope(unit: Unit, project: Project): Envelope {
  const g = plotGeom(unit);
  const areaSqm = g.W * g.D;
  const roadM = (unit.roadWidthFt ?? 30) * FT;
  const row = BYLAW_TABLE.rows.find((r) => areaSqm <= r.maxSqm) ?? BYLAW_TABLE.rows[BYLAW_TABLE.rows.length - 1];
  const roadMin = BYLAW_TABLE.roadFront.find((r) => roadM >= r.minRoadM)?.front ?? 0;
  const front = Math.max(row.front, roadMin);
  // a side abutting a road (corner plot) keeps a road-side setback
  const roadSide = Math.max(row.side, Math.min(front, 1.5));
  const left = g.sideRoad === -1 ? roadSide : row.side;
  const right = g.sideRoad === 1 ? roadSide : row.side;
  const rear = row.rear;
  const x0 = -g.W / 2 + left, x1 = g.W / 2 - right;
  const z0 = -g.D / 2 + rear, z1 = g.D / 2 - front;
  return {
    authority: authorityOf(project), areaSqm, roadM,
    front, rear, left, right,
    maxHeight: row.maxHeight, maxFloors: row.maxFloors, far: row.far,
    rect: { x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: Math.max(0, x1 - x0), d: Math.max(0, z1 - z0) },
    version: BYLAW_TABLE.version, asOf: BYLAW_TABLE.asOf, source: BYLAW_TABLE.source,
  };
}

/**
 * What each plot template builds (matches lib/scene/build-plot.ts + lib/scene/arch/plots.ts).
 * Height = ground to the top of the terrace slab, or to the ridge for sloped roofs (parapet and stair room
 * excluded, as in the Telangana rules). Floors count a stilt level.
 */
export const TEMPLATE_SPEC: Partial<Record<TemplateId, { floors: number; bhk: string; height: number }>> = {
  "compact-g": { floors: 1, bhk: "2BHK", height: 3.6 },
  "villa-g1": { floors: 2, bhk: "3BHK", height: 6.7 },
  "duplex-gable": { floors: 2, bhk: "4BHK", height: 9.1 },
  "urban-g2": { floors: 3, bhk: "3BHK", height: 9.2 },
};

export type FitIssue = "footprint" | "height" | "floors" | "far";
export interface TemplateFit { label: string; fits: boolean; issues: FitIssue[]; farUsed: number; builtUpSqm: number }

export const floorsLabel = (floors: number) => (floors <= 1 ? "G" : `G+${floors - 1}`);

export function templateFit(unit: Unit, env: Envelope, tpl: TemplateId): TemplateFit | null {
  const spec = TEMPLATE_SPEC[tpl];
  if (!spec || unit.kind !== "plot") return null;
  const h = plotGeom(unit, tpl).house;
  const r = env.rect, tol = 0.05;
  const issues: FitIssue[] = [];
  if (h.x - h.w / 2 < r.x - r.w / 2 - tol || h.x + h.w / 2 > r.x + r.w / 2 + tol || h.z - h.d / 2 < r.z - r.d / 2 - tol || h.z + h.d / 2 > r.z + r.d / 2 + tol) issues.push("footprint");
  if (spec.height > env.maxHeight) issues.push("height");
  if (spec.floors > env.maxFloors) issues.push("floors");
  const builtUpSqm = h.w * h.d * spec.floors;
  const farUsed = builtUpSqm / env.areaSqm;
  if (farUsed > env.far + 1e-6) issues.push("far");
  return { label: `${floorsLabel(spec.floors)} ${spec.bhk}`, fits: issues.length === 0, issues, farUsed, builtUpSqm };
}
