/**
 * Time-of-day "look" for the studio renders: sky gradient, clouds, horizon silhouette, haze, sun,
 * image-based light and night state, interpolated by solar altitude (lib/scene/sun.ts gives it).
 * Colours are sRGB hex; intensities are three.js physical units tuned for the Maply look
 * (AgX + grade, render/Pipeline.tsx).
 *
 * Art direction (docs/product/3d-art-direction.md §1-3): a warm key clearly brighter than a cool,
 * blue-grey sky fill (sun:shade ~4-5:1 by day so shadows read), deep blue zenith to a warm hazy
 * horizon, a few soft clouds, a distant tree-line so the horizon is never an empty line, and a
 * deep (not flat navy) night with a moon, stars and warm practical light.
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
  /** distant tree-line / hills colour (before aerial haze) */
  far: string;
  /** cloud colour (sun side) and cover 0..1 */
  cloud: string; clouds: number;
  /** soft front fill when the sun is behind the facade (photographer's fill card) */
  fill: string; fillI: number;
}

type K = Look & { alt: number };
const KEYS: K[] = [
  // night: deep indigo zenith, a faint warm city glow on the horizon, cool moonlight, warm lamps
  { alt: -10, zenith: "#02050E", horizon: "#1A2440", ground: "#0C0E14", haze: "#161E33", sun: "#AFC2E6", sunI: 0.28, envI: 0.14, key: "#5D74A8", keyI: 0.12, bounce: "#2A2220", bounceI: 0.04, hemiSky: "#33415F", hemiGround: "#141210", hemiI: 0.12, night: 1, glow: 0, exposure: 1.5, far: "#070A12", cloud: "#1B2238", clouds: 0.25, fill: "#8FA6D6", fillI: 0.06 },
  // blue hour
  { alt: -4, zenith: "#0E1D45", horizon: "#C27A62", ground: "#221E20", haze: "#6E5468", sun: "#FF9468", sunI: 0.45, envI: 0.3, key: "#E7997A", keyI: 0.35, bounce: "#4A3226", bounceI: 0.1, hemiSky: "#4E5F94", hemiGround: "#2E2420", hemiI: 0.2, night: 0.85, glow: 0.45, exposure: 1.2, far: "#1D1C2C", cloud: "#C9837A", clouds: 0.35, fill: "#9FB0D8", fillI: 0.2 },
  // sun on the horizon: amber key, peach horizon
  { alt: 2, zenith: "#2C559C", horizon: "#F6BC88", ground: "#5A4636", haze: "#F0C59C", sun: "#FF9A4E", sunI: 3.4, envI: 0.28, key: "#FFBE8A", keyI: 0.45, bounce: "#B07E58", bounceI: 0.4, hemiSky: "#8EA7D2", hemiGround: "#7A5C42", hemiI: 0.26, night: 0.2, glow: 1, exposure: 1.12, far: "#5C5A62", cloud: "#FFC9A0", clouds: 0.4, fill: "#FFD9B8", fillI: 0.35 },
  // golden hour (~6-10 degrees): warm low key, cool blue shadows
  { alt: 9, zenith: "#2A63B4", horizon: "#F2CFA6", ground: "#76664F", haze: "#EACDAB", sun: "#FFBC78", sunI: 4.3, envI: 0.3, key: "#FFD3A4", keyI: 0.45, bounce: "#BE8E64", bounceI: 0.42, hemiSky: "#9DB5DA", hemiGround: "#8E765A", hemiI: 0.2, night: 0, glow: 0.85, exposure: 1.12, far: "#55685E", cloud: "#FFE4C6", clouds: 0.4, fill: "#FFE2C4", fillI: 0.55 },
  // morning / afternoon
  { alt: 22, zenith: "#2662BE", horizon: "#A8C6E8", ground: "#7D7466", haze: "#C6D6E9", sun: "#FFDDB0", sunI: 4.7, envI: 0.32, key: "#FFF0DC", keyI: 0.45, bounce: "#C2A884", bounceI: 0.42, hemiSky: "#9EB8D9", hemiGround: "#9C8A70", hemiI: 0.14, night: 0, glow: 0.5, exposure: 1.08, far: "#5B7468", cloud: "#FFFFFF", clouds: 0.38, fill: "#FFEEDC", fillI: 0.9 },
  // midday
  { alt: 60, zenith: "#2260C0", horizon: "#AFCBEA", ground: "#827A6C", haze: "#C9D9EB", sun: "#FFE8C8", sunI: 4.9, envI: 0.34, key: "#FFFFFF", keyI: 0.45, bounce: "#C2A884", bounceI: 0.42, hemiSky: "#A6BEDD", hemiGround: "#A08E74", hemiI: 0.14, night: 0, glow: 0.35, exposure: 1.04, far: "#61786C", cloud: "#FFFFFF", clouds: 0.34, fill: "#FFF0E0", fillI: 0.85 },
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
