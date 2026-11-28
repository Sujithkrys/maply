/** Shared helpers for picking a flattering light and a quality tier (editor + client viewer). */
import type { Unit } from "@/lib/mock";
import { duskHour, sunAt, sunDir } from "@/lib/scene/sun";

/**
 * How well the sun lights a plot's road-facing front (scene +Z) at an hour: the front component of the sun
 * direction, 1 = straight on, 0 = grazing, < 0 = backlit (the fill card takes over, render/SunRig.tsx).
 */
export function frontLight(unit: Unit, lat: number, lng: number, month: number, hour: number) {
  const p = sunAt(lat, lng, { hour, month });
  if (p.altDeg < 1) return -2;
  return sunDir(unit, p)[2];
}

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

/**
 * The best-lit morning hour for a plot (the "Morning" chip): of 7:30-11:30, the hour that puts the most sun on
 * the front with the sun at least ~24 degrees up (a true morning look, not an early golden hour). A front that faces away from the sun all morning gets the
 * hour with the most raking side light (least backlit) instead of a flat, fully backlit 9:30.
 */
export function morningHour(unit: Unit, lat: number, lng: number, month: number) {
  if (unit.kind !== "plot") return 10;
  let best = 9.5, score = -Infinity;
  for (let h = 7.5; h <= 11.5; h += 0.25) {
    const p = sunAt(lat, lng, { hour: h, month });
    // a real morning light (blue sky, neutral-warm sun): low suns read as golden hour
    if (p.altDeg < 24) continue;
    // front light first; a slightly higher sun breaks ties (crisper, less amber)
    const sc = sunDir(unit, p)[2] + 0.04 * Math.min(1, (p.altDeg - 24) / 30);
    if (sc > score + 1e-6) { score = sc; best = h; }
  }
  return best;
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
