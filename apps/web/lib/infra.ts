/**
 * Upcoming-infrastructure layer (MOCK curation for the pilot). Alignments are schematic.
 * Every item carries a status, a source label and an as-of date; nothing is shown as
 * operational unless it is. Replace with a curated per-city table (HMDA, HMRL, NHAI notices).
 */
import { distanceKm } from "@/lib/mock";

export type InfraStatus = "operational" | "construction" | "proposed";
export type InfraKind = "road" | "metro" | "it" | "industry";

export interface InfraItem {
  id: string;
  name: string;
  kind: InfraKind;
  status: InfraStatus;
  source: string;
  asOf: string; // ISO date
  /** [lng, lat] pairs; one point = a site, several = a line */
  coords: [number, number][];
  /** where to put the map label */
  labelAt: [number, number];
}

const C = { lat: 17.385, lng: 78.4867 };
/** schematic arc around the city centre, radius in km, bearings in degrees */
function arc(rKm: number, from: number, to: number, step = 10): [number, number][] {
  const pts: [number, number][] = [];
  for (let b = from; b <= to + 0.01; b += step) {
    const a = (b * Math.PI) / 180;
    pts.push([
      +(C.lng + (rKm * Math.sin(a)) / (111.32 * Math.cos((C.lat * Math.PI) / 180))).toFixed(4),
      +(C.lat + (rKm * Math.cos(a)) / 110.57).toFixed(4),
    ]);
  }
  return pts;
}

const ORR = arc(22, 0, 360, 15);
const RRR_SOUTH = arc(52, 100, 290, 10);

export const INFRA: InfraItem[] = [
  { id: "orr", name: "Outer Ring Road (ORR)", kind: "road", status: "operational", source: "HMDA (mock)", asOf: "2026-11-01", coords: ORR, labelAt: ORR[14] },
  { id: "rrr", name: "Regional Ring Road (RRR), southern part", kind: "road", status: "proposed", source: "NHAI notice (mock)", asOf: "2026-10-15", coords: RRR_SOUTH, labelAt: RRR_SOUTH[11] },
  {
    id: "metro-airport", name: "Metro Phase 2 · Airport line", kind: "metro", status: "construction", source: "HMRL (mock)", asOf: "2026-09-30",
    coords: [[78.378, 17.441], [78.343, 17.415], [78.360, 17.386], [78.395, 17.330], [78.420, 17.270], [78.4294, 17.2403]], labelAt: [78.395, 17.330],
  },
  {
    id: "metro-fd", name: "Metro extension · Raidurg to Kokapet", kind: "metro", status: "proposed", source: "HMRL DPR (mock)", asOf: "2026-08-20",
    coords: [[78.378, 17.441], [78.352, 17.425], [78.336, 17.404], [78.326, 17.392]], labelAt: [78.336, 17.404],
  },
  { id: "hw-park", name: "Hardware Park", kind: "it", status: "operational", source: "TSIIC (mock)", asOf: "2026-11-01", coords: [[78.494, 17.213]], labelAt: [78.494, 17.213] },
  { id: "future-city", name: "Future City (Fourth City)", kind: "industry", status: "proposed", source: "Govt. of Telangana (mock)", asOf: "2026-10-01", coords: [[78.560, 17.090]], labelAt: [78.560, 17.090] },
  { id: "kothur", name: "Kothur Industrial Park", kind: "industry", status: "construction", source: "TSIIC (mock)", asOf: "2026-09-10", coords: [[78.282, 17.143]], labelAt: [78.282, 17.143] },
  { id: "neopolis", name: "Kokapet Neopolis", kind: "it", status: "operational", source: "HMDA (mock)", asOf: "2026-11-01", coords: [[78.335, 17.398]], labelAt: [78.335, 17.398] },
];

/** distance from a point to the nearest vertex of an item (good enough for a schematic layer) */
export function infraDistanceKm(p: { lat: number; lng: number }, item: InfraItem) {
  return Math.min(...item.coords.map(([lng, lat]) => distanceKm(p, { lat, lng })));
}

/** Items within `maxKm` of the project, nearest first. */
export function infraNear(p: { lat: number; lng: number }, maxKm = 40) {
  return INFRA.map((i) => ({ ...i, d: infraDistanceKm(p, i) })).filter((i) => i.d <= maxKm).sort((a, b) => a.d - b.d);
}

export const INFRA_STATUS_COLOR: Record<InfraStatus, string> = {
  operational: "var(--plot-available)",
  construction: "var(--plot-hold)",
  proposed: "var(--text-3)",
};
