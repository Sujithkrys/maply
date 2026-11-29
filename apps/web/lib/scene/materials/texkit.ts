/**
 * Shared, import-free building blocks for procedural PBR texture recipes: seeded random, tileable value noise /
 * fbm, cell layouts (tiles, bricks, pavers), map encoders (colour, roughness, height -> normal) and the
 * recipe context. Used by ./textures.ts (core library), ./ground.ts (street + lawn surfaces),
 * ./neighbourhood.ts and lib/scene/vegetation/materials.ts. SHARED + FROZEN: add new helpers in your own
 * module instead of editing this file, so parallel work never collides here.
 */

export interface MapData { w: number; h: number; data: Uint8ClampedArray; tile: [number, number] }
export interface TexSet { color?: MapData; normal?: MapData; rough?: MapData }
export type RGB = [number, number, number];

/* ---------------- random + noise ---------------- */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** adds tileable value noise (lattice px × py cells over the whole texture) into `out` */
export function vnoise(W: number, H: number, px: number, py: number, seed: number, out: Float32Array, amp: number) {
  px = Math.max(1, Math.min(W, Math.round(px)));
  py = Math.max(1, Math.min(H, Math.round(py)));
  const r = rng(seed);
  const L = new Float32Array(px * py);
  for (let i = 0; i < L.length; i++) L[i] = r();
  const x0 = new Int32Array(W), x1 = new Int32Array(W), xt = new Float32Array(W);
  for (let x = 0; x < W; x++) {
    const f = (x / W) * px, i = Math.floor(f), t = f - i;
    x0[x] = i % px; x1[x] = (i + 1) % px; xt[x] = t * t * t * (t * (t * 6 - 15) + 10);
  }
  for (let y = 0; y < H; y++) {
    const f = (y / H) * py, j = Math.floor(f), s = f - j;
    const ty = s * s * s * (s * (s * 6 - 15) + 10);
    const r0 = (j % py) * px, r1 = ((j + 1) % py) * px;
    const o = y * W;
    for (let x = 0; x < W; x++) {
      const a = L[r0 + x0[x]], b = L[r0 + x1[x]], c = L[r1 + x0[x]], d = L[r1 + x1[x]];
      const t = xt[x];
      const top = a + (b - a) * t, bot = c + (d - c) * t;
      out[o + x] += amp * (top + (bot - top) * ty);
    }
  }
}

/** min-max normalised fractal noise in [0, 1] */
export function fbm(W: number, H: number, px: number, py: number, oct: number, seed: number, gain = 0.5) {
  const out = new Float32Array(W * H);
  let amp = 1;
  for (let o = 0; o < oct; o++) { vnoise(W, H, px * 2 ** o, py * 2 ** o, seed + o * 977, out, amp); amp *= gain; }
  return norm(out);
}
export function norm(f: Float32Array) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < f.length; i++) { const v = f[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
  const k = hi > lo ? 1 / (hi - lo) : 0;
  for (let i = 0; i < f.length; i++) f[i] = (f[i] - lo) * k;
  return f;
}
export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smooth = (a: number, b: number, v: number) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const hex = (h: string): RGB => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
export const lerp3 = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/* ---------------- cell layouts (tiles, bricks, planks, stones, slats) ---------------- */
export interface Row { y0: number; y1: number; cuts: number[] }
export interface Cells { id: Int32Array; edge: Float32Array; lu: Float32Array; lv: Float32Array; n: number }

/**
 * Rows of cells. A = length along the rows (px), B = across (px). Rows partition [0, B); cuts are the
 * cell starts within a row (px, wrapping). `vertical` runs the rows along texture Y (slats, columns).
 */
export function cells(W: number, H: number, rows: Row[], vertical = false): Cells {
  const A = vertical ? H : W;
  const N = W * H;
  const id = new Int32Array(N), edge = new Float32Array(N), lu = new Float32Array(N), lv = new Float32Array(N);
  let base = 0;
  for (const r of rows) {
    const cuts = [...r.cuts].sort((a, b) => a - b);
    const n = cuts.length;
    const k = new Int32Array(A), st = new Float32Array(A), en = new Float32Array(A);
    for (let a = 0; a < A; a++) {
      const aa = a + 0.5;
      let j = n - 1;
      for (let q = 0; q < n; q++) if (cuts[q] <= aa) j = q;
      let s = cuts[j], e = j + 1 < n ? cuts[j + 1] : cuts[0] + A;
      if (aa < cuts[0]) { s = cuts[n - 1] - A; e = cuts[0]; }
      k[a] = j; st[a] = s; en[a] = e;
    }
    for (let b = r.y0; b < r.y1; b++) {
      const bb = b + 0.5, dB = Math.min(bb - r.y0, r.y1 - bb), vB = (bb - r.y0) / (r.y1 - r.y0);
      for (let a = 0; a < A; a++) {
        const aa = a + 0.5;
        const dA = Math.min(aa - st[a], en[a] - aa);
        const i = vertical ? a * W + b : b * W + a;
        id[i] = base + k[a];
        edge[i] = Math.min(dA, dB);
        const u = (aa - st[a]) / (en[a] - st[a]);
        if (vertical) { lu[i] = vB; lv[i] = u; } else { lu[i] = u; lv[i] = vB; }
      }
    }
    base += n;
  }
  return { id, edge, lu, lv, n: base };
}

/** regular grid rows: `rows` rows across B, `cols` cells per row, row r shifted by r * stagger (fraction of a cell) */
export function gridRows(A: number, B: number, cols: number, rows: number, stagger = 0): Row[] {
  const out: Row[] = [];
  for (let r = 0; r < rows; r++) {
    const y0 = Math.round((r * B) / rows), y1 = Math.round(((r + 1) * B) / rows);
    const off = ((r * stagger) % 1) * (A / cols);
    out.push({ y0, y1, cuts: Array.from({ length: cols }, (_, c) => (off + (c * A) / cols) % A) });
  }
  return out;
}

/* ---------------- output encoders ---------------- */
export function colorMap(W: number, H: number, rgb: Float32Array, tile: [number, number]): MapData {
  const d = new Uint8ClampedArray(W * H * 4);
  for (let i = 0, j = 0; i < W * H; i++, j += 3) {
    d[i * 4] = rgb[j] * 255; d[i * 4 + 1] = rgb[j + 1] * 255; d[i * 4 + 2] = rgb[j + 2] * 255; d[i * 4 + 3] = 255;
  }
  return { w: W, h: H, data: d, tile };
}
export function roughMap(W: number, H: number, r: Float32Array, tile: [number, number]): MapData {
  const d = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) { const v = clamp01(r[i]) * 255; d[i * 4] = v; d[i * 4 + 1] = v; d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  return { w: W, h: H, data: d, tile };
}
/** height in metres -> tangent-space normal map (OpenGL convention, +V up). `res` = px per metre. */
export function normalMap(W: number, H: number, h: Float32Array, res: number, tile: [number, number], gain = 1): MapData {
  const d = new Uint8ClampedArray(W * H * 4);
  const k = (res / 2) * gain;
  for (let y = 0; y < H; y++) {
    const yu = ((y - 1 + H) % H) * W, yd = ((y + 1) % H) * W, o = y * W;
    for (let x = 0; x < W; x++) {
      const xl = (x - 1 + W) % W, xr = (x + 1) % W;
      const sx = (h[o + xr] - h[o + xl]) * k;
      const sy = (h[yd + x] - h[yu + x]) * k;
      const inv = 1 / Math.sqrt(sx * sx + sy * sy + 1);
      const i = (o + x) * 4;
      d[i] = (-sx * inv * 0.5 + 0.5) * 255;
      d[i + 1] = (sy * inv * 0.5 + 0.5) * 255;
      d[i + 2] = (inv * 0.5 + 0.5) * 255;
      d[i + 3] = 255;
    }
  }
  return { w: W, h: H, data: d, tile };
}

/* ---------------- recipe helpers ---------------- */
export interface Ctx { W: number; H: number; res: number; tile: [number, number]; seed: number }
export function ctx(tile: [number, number], res: number, q: number, seed: number): Ctx {
  const r = res * q;
  return { W: Math.max(8, Math.round(tile[0] * r)), H: Math.max(8, Math.round(tile[1] * r)), res: r, tile, seed };
}
export function set3(a: Float32Array, i: number, c: RGB, k = 1) { a[i * 3] = clamp01(c[0] * k); a[i * 3 + 1] = clamp01(c[1] * k); a[i * 3 + 2] = clamp01(c[2] * k); }
export const cellRand = (seed: number, n: number) => { const r = rng(seed); return Float32Array.from({ length: n * 4 }, () => r()); };

/** a texture recipe: q = resolution scale (1 = standard, 0.25 for UI swatches) */
export type Recipe = (q: number) => TexSet;
