/**
 * Time-of-day "look" for the studio renders: sky gradient, haze, sun, image-based light and
 * night state, interpolated by solar altitude (lib/scene/sun.ts gives the altitude).
 * Colours are sRGB hex; intensities are three.js physical units tuned for AgX tone mapping.
 */
export interface Look {
  zenith: string; horizon: string; ground: string; haze: string;
  sun: string; sunI: number;
  /** image-based light: sky dome strength, key softbox colour/strength, warm ground bounce */
  envI: number; key: string; keyI: number; bounce: string; bounceI: number;
  hemiSky: string; hemiGround: string; hemiI: number;
  /** 0 = day, 1 = full night (windows + lamps glow) */
  night: number;
  /** sun disc glow in the visible sky */
  glow: number;
  exposure: number;
}

type K = Look & { alt: number };
const KEYS: K[] = [
  { alt: -10, zenith: "#070C18", horizon: "#1F2A44", ground: "#141518", haze: "#1F2A44", sun: "#8FA7D9", sunI: 0.35, envI: 0.22, key: "#6F86B8", keyI: 0.25, bounce: "#3A2E26", bounceI: 0.05, hemiSky: "#2D3B5C", hemiGround: "#17161A", hemiI: 0.25, night: 1, glow: 0, exposure: 1.25 },
  { alt: -4, zenith: "#1B2850", horizon: "#B9756B", ground: "#2A2423", haze: "#7E6170", sun: "#FF9A6A", sunI: 0.6, envI: 0.4, key: "#F0A27C", keyI: 0.6, bounce: "#5A3A2C", bounceI: 0.15, hemiSky: "#5B6A96", hemiGround: "#3A2C26", hemiI: 0.3, night: 0.85, glow: 0.4, exposure: 1.15 },
  { alt: 2, zenith: "#3F67A8", horizon: "#F0C29A", ground: "#5A4A3C", haze: "#E9CDB2", sun: "#FF9F5A", sunI: 3.0, envI: 0.5, key: "#FFC79A", keyI: 0.8, bounce: "#B88A66", bounceI: 0.55, hemiSky: "#9FB3D6", hemiGround: "#8A6A4E", hemiI: 0.4, night: 0.25, glow: 1, exposure: 1.05 },
  { alt: 9, zenith: "#3D74C0", horizon: "#EED8BE", ground: "#76695A", haze: "#E4DCD0", sun: "#FFC287", sunI: 3.8, envI: 0.65, key: "#FFE0BE", keyI: 0.9, bounce: "#C29670", bounceI: 0.55, hemiSky: "#B6C8E2", hemiGround: "#9B8468", hemiI: 0.3, night: 0, glow: 0.8, exposure: 1.1 },
  { alt: 22, zenith: "#2C68C2", horizon: "#B4CDE8", ground: "#7D7466", haze: "#CCDCEB", sun: "#FFEBD2", sunI: 4.2, envI: 0.75, key: "#FFF4E6", keyI: 0.9, bounce: "#C8B394", bounceI: 0.6, hemiSky: "#C9D8EA", hemiGround: "#A39279", hemiI: 0.2, night: 0, glow: 0.5, exposure: 1.12 },
  { alt: 60, zenith: "#2A66C4", horizon: "#B8D0EA", ground: "#827A6C", haze: "#D0DFEE", sun: "#FFF7EC", sunI: 4.4, envI: 0.75, key: "#FFFFFF", keyI: 0.9, bounce: "#C8B394", bounceI: 0.6, hemiSky: "#CFDCEC", hemiGround: "#A69680", hemiI: 0.2, night: 0, glow: 0.35, exposure: 1.1 },
];

function hx(c: string) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function mixHex(a: string, b: string, t: number) {
  const A = hx(a), B = hx(b);
  return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join("");
}

export function lookAt(altDeg: number): Look {
  const a = Math.max(KEYS[0].alt, Math.min(KEYS[KEYS.length - 1].alt, altDeg));
  let i = 0;
  while (i < KEYS.length - 2 && a > KEYS[i + 1].alt) i++;
  const p = KEYS[i], q = KEYS[i + 1];
  const t = (a - p.alt) / (q.alt - p.alt);
  const out = {} as Look;
  for (const k of Object.keys(p) as (keyof K)[]) {
    if (k === "alt") continue;
    const v = p[k], w = q[k];
    (out as unknown as Record<string, string | number>)[k] = typeof v === "string" ? mixHex(v, w as string, t) : (v as number) + ((w as number) - (v as number)) * t;
  }
  return out;
}
