/** Shared helpers for picking a flattering light and a quality tier (editor + client viewer). */
import type { Unit } from "@/lib/mock";
import { duskHour, sunAt, sunDir } from "@/lib/scene/sun";

/** the daytime hour (IST) that puts the most sun on a plot's road-facing front; 10:00 otherwise */
export function heroHour(unit: Unit, lat: number, lng: number, month: number) {
  if (unit.kind !== "plot") return 10;
  let best = 10, score = -Infinity;
  for (const h of [9, 10, 11, 14, 15, 16]) {
    const p = sunAt(lat, lng, { hour: h, month });
    if (p.altDeg < 18) continue;
    const d = sunDir(unit, p); // scene +Z = the road-facing front
    const sc = d[2] - Math.abs(d[0]) * 0.25 + (h === 10 ? 0.05 : 0);
    if (sc > score) { score = sc; best = h; }
  }
  return score > 0.15 ? best : 10;
}

/** late-afternoon hour with the sun ~6 degrees up (warm, long shadows) */
export function goldenHour(lat: number, lng: number, month: number) {
  let best = 17.25, err = Infinity;
  for (let h = 15; h <= 18.75; h += 0.25) {
    const e = Math.abs(sunAt(lat, lng, { hour: h, month }).altDeg - 6);
    if (e < err) { err = e; best = h; }
  }
  return best;
}

/** an hour after dusk: dark-blue sky, windows and lamps glowing */
export function nightHour(lat: number, lng: number, month: number) {
  return Math.min(21, duskHour(lat, lng, month) + 1);
}

/** budget phones (deviceMemory <= 4 GB or <= 4 cores) get the Lite tier */
export function detectLowEnd() {
  if (typeof navigator === "undefined") return false;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const cores = navigator.hardwareConcurrency;
  return (typeof mem === "number" && mem <= 4) || (typeof cores === "number" && cores > 0 && cores <= 4);
}
