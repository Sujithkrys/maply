/**
 * Sun position and lighting mood for the 3D studio. Pure maths, no three.js.
 * Low-precision solar ephemeris (about 0.5 degree, good enough for a concept scene).
 * Times are India Standard Time (UTC+5:30); the date is the 15th of the chosen month.
 */
import type { Unit } from "@/lib/mock";
import { bearingDir } from "@/lib/scene/templates";

const RAD = Math.PI / 180;
const IST_H = 5.5;

export interface SunState { hour: number; month: number }
export interface SunPos { altDeg: number; azDeg: number }

/** Solar altitude and azimuth (degrees, azimuth clockwise from north) at a UTC instant. */
export function sunPosition(lat: number, lng: number, utcMs: number): SunPos {
  const d = utcMs / 86400000 - 10957.5; // days since J2000.0
  const g = (357.529 + 0.98560028 * d) * RAD;
  const q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const e = (23.439 - 0.00000036 * d) * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (((18.697374558 + 24.06570982441908 * d) % 24) + 24) % 24;
  const H = (gmst * 15 + lng) * RAD - ra;
  const phi = lat * RAD;
  const alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.cos(dec) * Math.sin(H), Math.sin(dec) * Math.cos(phi) - Math.cos(dec) * Math.sin(phi) * Math.cos(H));
  return { altDeg: alt / RAD, azDeg: ((az / RAD) % 360 + 360) % 360 };
}

export function istInstant(month: number, hour: number, year = new Date().getFullYear()) {
  return Date.UTC(year, month, 15) + (hour - IST_H) * 3600000;
}

export function sunAt(lat: number, lng: number, s: SunState): SunPos {
  return sunPosition(lat, lng, istInstant(s.month, s.hour));
}

/** Local time (IST hours) just after sunset, when the sky turns to dusk. */
export function duskHour(lat: number, lng: number, month: number) {
  for (let h = 16; h <= 20; h += 1 / 12) if (sunAt(lat, lng, { hour: h, month }).altDeg < -1.5) return Math.round(h * 12) / 12;
  return 18.75;
}

/** Unit vector towards the sun in scene space (+Y up), using the unit's facing as scene north. */
export function sunDir(unit: Unit, p: SunPos): [number, number, number] {
  const [x, z] = bearingDir(unit, p.azDeg);
  const alt = Math.max(-4, p.altDeg) * RAD;
  // below the horizon keep a faint, low "moon/sky" light so the scene stays readable
  const a = p.altDeg < 3 ? Math.max(alt, 8 * RAD) : alt;
  return [x * Math.cos(a), Math.sin(a), z * Math.cos(a)];
}

export const COMPASS16 = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"] as const;
export const compass16 = (azDeg: number) => COMPASS16[Math.round(azDeg / 22.5) % 16];

/* ---------------- lighting mood by altitude ---------------- */
export interface Mood { sky: string; sun: string; sunI: number; hemiI: number; ambI: number; lamps: boolean }
type Key = { alt: number; sky: string; sun: string; sunI: number; hemiI: number; ambI: number };

const LIGHT: Key[] = [
  { alt: -8, sky: "#2C3443", sun: "#8EA2C6", sunI: 0.22, hemiI: 0.32, ambI: 0.12 },
  { alt: -1, sky: "#5D5A6E", sun: "#C99A8A", sunI: 0.45, hemiI: 0.5, ambI: 0.14 },
  { alt: 4, sky: "#EBC49A", sun: "#FFA25E", sunI: 1.25, hemiI: 0.72, ambI: 0.16 },
  { alt: 14, sky: "#F0DCC2", sun: "#FFD3A0", sunI: 1.8, hemiI: 0.95, ambI: 0.18 },
  { alt: 30, sky: "#EEEBE4", sun: "#FFF4E4", sunI: 2.1, hemiI: 1.1, ambI: 0.18 },
  { alt: 90, sky: "#EEEBE4", sun: "#FFFFFF", sunI: 2.2, hemiI: 1.12, ambI: 0.18 },
];
const DARK: Key[] = [
  { alt: -8, sky: "#11151D", sun: "#8EA2C6", sunI: 0.22, hemiI: 0.3, ambI: 0.12 },
  { alt: -1, sky: "#272431", sun: "#C99A8A", sunI: 0.45, hemiI: 0.48, ambI: 0.14 },
  { alt: 4, sky: "#3A2A22", sun: "#FFA25E", sunI: 1.25, hemiI: 0.7, ambI: 0.16 },
  { alt: 14, sky: "#2B231D", sun: "#FFD3A0", sunI: 1.8, hemiI: 0.95, ambI: 0.18 },
  { alt: 30, sky: "#1C1A17", sun: "#FFF4E4", sunI: 2.1, hemiI: 1.1, ambI: 0.18 },
  { alt: 90, sky: "#1C1A17", sun: "#FFFFFF", sunI: 2.2, hemiI: 1.12, ambI: 0.18 },
];

function hex(c: string) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function mixHex(a: string, b: string, t: number) {
  const A = hex(a), B = hex(b);
  return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join("");
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function sunMood(altDeg: number, dark: boolean): Mood {
  const K = dark ? DARK : LIGHT;
  const a = Math.max(K[0].alt, Math.min(90, altDeg));
  let i = 0;
  while (i < K.length - 2 && a > K[i + 1].alt) i++;
  const p = K[i], q = K[i + 1];
  const t = (a - p.alt) / (q.alt - p.alt);
  return {
    sky: mixHex(p.sky, q.sky, t), sun: mixHex(p.sun, q.sun, t),
    sunI: lerp(p.sunI, q.sunI, t), hemiI: lerp(p.hemiI, q.hemiI, t), ambI: lerp(p.ambI, q.ambI, t),
    lamps: altDeg < 2,
  };
}

/** "7:00", "17:30" style label for a decimal hour. */
export function hourLabel(h: number) {
  const hh = Math.floor(h), mm = Math.round((h - hh) * 60);
  return `${hh}:${String(mm === 60 ? 0 : mm).padStart(2, "0")}`;
}
