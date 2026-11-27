/**
 * Estimated drive time (no routing API in the pilot).
 *   road km  = straight-line km × factor (1.3 urban, 1.4 peri-urban)
 *   minutes  = road km / typical speed, from a small speed table (off-peak and peak)
 * Always labelled "estimated drive time"; the straight-line distance is shown in small print.
 * Replace with a cached distance-matrix call per project later (docs/research/business/04 §3 M1).
 */
import { distanceKm, type Project } from "@/lib/mock";

export type AreaKind = "urban" | "peri";
export const ROAD_FACTOR: Record<AreaKind, number> = { urban: 1.3, peri: 1.4 };

/** km/h by trip length band. Longer trips use ORR/highways, so they are faster on average. */
const SPEEDS: Record<AreaKind, { upTo: number; off: number; peak: number }[]> = {
  urban: [{ upTo: 5, off: 22, peak: 14 }, { upTo: 15, off: 28, peak: 18 }, { upTo: Infinity, off: 42, peak: 27 }],
  peri: [{ upTo: 5, off: 30, peak: 22 }, { upTo: 15, off: 40, peak: 28 }, { upTo: Infinity, off: 55, peak: 38 }],
};

const HYD_CENTRE = { lat: 17.385, lng: 78.4867 };
/** Projects more than 20 km (straight line) from the city centre count as peri-urban. */
export function areaKind(project: { lat: number; lng: number }): AreaKind {
  return distanceKm(HYD_CENTRE, project) > 20 ? "peri" : "urban";
}

export interface DriveEstimate { straightKm: number; roadKm: number; offPeakMin: number; peakMin: number; factor: number; area: AreaKind }

const roundMin = (m: number) => (m <= 30 ? Math.max(1, Math.round(m)) : Math.round(m / 5) * 5);

export function estimateDrive(from: Project | { lat: number; lng: number }, to: { lat: number; lng: number }, area: AreaKind = areaKind(from)): DriveEstimate {
  const straightKm = distanceKm(from, to);
  const factor = ROAD_FACTOR[area];
  const roadKm = straightKm * factor;
  const band = SPEEDS[area].find((b) => roadKm <= b.upTo)!;
  return {
    straightKm, roadKm, factor, area,
    offPeakMin: roundMin((roadKm / band.off) * 60),
    peakMin: roundMin((roadKm / band.peak) * 60),
  };
}

export const fmtKm = (km: number) => (km < 10 ? km.toFixed(1) : String(Math.round(km)));
