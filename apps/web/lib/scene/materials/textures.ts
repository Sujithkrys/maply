/**
 * Procedural PBR texture recipes (pure maths, no DOM, no three.js) for the material library.
 * Every recipe is seamless (tileable), works at any resolution and is described in real-world metres:
 * `tile` = the size in metres one copy of the texture covers, so repeat = surface size / tile.
 * Output: sRGB colour, linear roughness (G channel, as three.js reads it) and a tangent-space normal
 * map derived from a height field in metres. Kept import-free so it can be unit-rendered in Node.
 */

export interface MapData { w: number; h: number; data: Uint8ClampedArray; tile: [number, number] }
export interface TexSet { color?: MapData; normal?: MapData; rough?: MapData }
type RGB = [number, number, number];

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
function vnoise(W: number, H: number, px: number, py: number, seed: number, out: Float32Array, amp: number) {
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
function fbm(W: number, H: number, px: number, py: number, oct: number, seed: number, gain = 0.5) {
  const out = new Float32Array(W * H);
  let amp = 1;
  for (let o = 0; o < oct; o++) { vnoise(W, H, px * 2 ** o, py * 2 ** o, seed + o * 977, out, amp); amp *= gain; }
  return norm(out);
}
function norm(f: Float32Array) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < f.length; i++) { const v = f[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
  const k = hi > lo ? 1 / (hi - lo) : 0;
  for (let i = 0; i < f.length; i++) f[i] = (f[i] - lo) * k;
  return f;
}
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a: number, b: number, v: number) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hex = (h: string): RGB => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
const lerp3 = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/* ---------------- cell layouts (tiles, bricks, planks, stones, slats) ---------------- */
interface Row { y0: number; y1: number; cuts: number[] }
interface Cells { id: Int32Array; edge: Float32Array; lu: Float32Array; lv: Float32Array; n: number }

/**
 * Rows of cells. A = length along the rows (px), B = across (px). Rows partition [0, B); cuts are the
 * cell starts within a row (px, wrapping). `vertical` runs the rows along texture Y (slats, columns).
 */
function cells(W: number, H: number, rows: Row[], vertical = false): Cells {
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
function gridRows(A: number, B: number, cols: number, rows: number, stagger = 0): Row[] {
  const out: Row[] = [];
  for (let r = 0; r < rows; r++) {
    const y0 = Math.round((r * B) / rows), y1 = Math.round(((r + 1) * B) / rows);
    const off = ((r * stagger) % 1) * (A / cols);
    out.push({ y0, y1, cuts: Array.from({ length: cols }, (_, c) => (off + (c * A) / cols) % A) });
  }
  return out;
}

/* ---------------- output encoders ---------------- */
function colorMap(W: number, H: number, rgb: Float32Array, tile: [number, number]): MapData {
  const d = new Uint8ClampedArray(W * H * 4);
  for (let i = 0, j = 0; i < W * H; i++, j += 3) {
    d[i * 4] = rgb[j] * 255; d[i * 4 + 1] = rgb[j + 1] * 255; d[i * 4 + 2] = rgb[j + 2] * 255; d[i * 4 + 3] = 255;
  }
  return { w: W, h: H, data: d, tile };
}
function roughMap(W: number, H: number, r: Float32Array, tile: [number, number]): MapData {
  const d = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) { const v = clamp01(r[i]) * 255; d[i * 4] = v; d[i * 4 + 1] = v; d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  return { w: W, h: H, data: d, tile };
}
/** height in metres -> tangent-space normal map (OpenGL convention, +V up). `res` = px per metre. */
function normalMap(W: number, H: number, h: Float32Array, res: number, tile: [number, number], gain = 1): MapData {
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
interface Ctx { W: number; H: number; res: number; tile: [number, number]; seed: number }
function ctx(tile: [number, number], res: number, q: number, seed: number): Ctx {
  const r = res * q;
  return { W: Math.max(8, Math.round(tile[0] * r)), H: Math.max(8, Math.round(tile[1] * r)), res: r, tile, seed };
}
function set3(a: Float32Array, i: number, c: RGB, k = 1) { a[i * 3] = clamp01(c[0] * k); a[i * 3 + 1] = clamp01(c[1] * k); a[i * 3 + 2] = clamp01(c[2] * k); }
const cellRand = (seed: number, n: number) => { const r = rng(seed); return Float32Array.from({ length: n * 4 }, () => r()); };

/* wood grain value in [0,1] at metres (xm across, ym along the grain), with a warp field sample w */
function grain(xm: number, w: number, fib: number, rings: number) {
  const t = xm * rings + w;
  const f = t - Math.floor(t);
  // early wood (light, wide) -> late wood (dark, thin line)
  const late = Math.pow(f, 5) + 0.6 * Math.pow(1 - f, 14);
  return clamp01(0.15 + 0.7 * late + (fib - 0.5) * 0.45);
}

/* ---------------- recipes ---------------- */
type Recipe = (q: number) => TexSet;

/** paint / plaster colour variation (greyscale, multiplied by the material colour) */
function wallVar(strength: number, tileM: number, seed: number): Recipe {
  return (q) => {
    const c = ctx([tileM, tileM], 128, q, seed);
    const { W, H } = c;
    const big = fbm(W, H, 3, 3, 5, seed), streak = fbm(W, H, 18, 2, 3, seed + 7), fine = fbm(W, H, 40, 40, 2, seed + 9);
    const rgb = new Float32Array(W * H * 3);
    for (let i = 0; i < W * H; i++) {
      const v = 1 - strength * (0.55 * big[i] + 0.25 * streak[i] + 0.2 * fine[i]);
      set3(rgb, i, [v, v * 0.998, v * 0.994]);
    }
    return { color: colorMap(W, H, rgb, c.tile) };
  };
}
/** micro relief normal only (roller stipple / trowel plaster / powder coat) */
function relief(tileM: number, res: number, depthMm: number, cellsPerTile: number, oct: number, seed: number, swirl = false): Recipe {
  return (q) => {
    const c = ctx([tileM, tileM], res, q, seed);
    const { W, H } = c;
    const n = fbm(W, H, cellsPerTile, cellsPerTile, oct, seed, 0.55);
    const h = new Float32Array(W * H);
    if (swirl) {
      const s = fbm(W, H, cellsPerTile / 4, cellsPerTile / 4, 3, seed + 3);
      for (let i = 0; i < W * H; i++) h[i] = (Math.pow(n[i], 2.2) * 0.7 + Math.abs(Math.sin(s[i] * 9)) * 0.3) * depthMm * 1e-3;
    } else for (let i = 0; i < W * H; i++) h[i] = n[i] * depthMm * 1e-3;
    return { normal: normalMap(W, H, h, c.res, c.tile) };
  };
}

function concrete(seed: number): Recipe {
  return (q) => {
    const c = ctx([2.4, 1.2], 213, q, seed);
    const { W, H, res } = c;
    const L = cells(W, H, gridRows(W, H, 2, 2, 0));
    const R = cellRand(seed, L.n);
    const mott = fbm(W, H, 8, 4, 5, seed + 1), pore = fbm(W, H, 260, 130, 1, seed + 2), stain = fbm(W, H, 20, 3, 3, seed + 3);
    const rgb = new Float32Array(W * H * 3), h = new Float32Array(W * H), r = new Float32Array(W * H);
    const base = hex("#A9A6A0");
    const holes: [number, number][] = [[0.15, 0.25], [0.85, 0.25], [0.15, 0.75], [0.85, 0.75]];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, id = L.id[i];
      let k = 0.9 + 0.08 * R[id * 4] + 0.16 * (mott[i] - 0.5) - 0.05 * stain[i];
      let hh = 0.0015 * mott[i];
      const joint = L.edge[i] < 0.004 * res;
      if (joint) { k *= 0.72; hh -= 0.003; }
      for (const [hx, hy] of holes) {
        const dx = (L.lu[i] - hx) * 1.2 * res, dy = (L.lv[i] - hy) * 0.6 * res;
        const d = Math.sqrt(dx * dx + dy * dy) / res;
        if (d < 0.014) { k *= 0.55 + 0.3 * (d / 0.014); hh -= 0.004 * (1 - d / 0.014); }
      }
      if (pore[i] > 0.86) { k *= 0.8; hh -= 0.0008; }
      set3(rgb, i, base, k / 0.9 * 1.0);
      h[i] = hh;
      r[i] = 0.8 + 0.12 * mott[i] + (joint ? 0.05 : 0);
    }
    return { color: colorMap(W, H, rgb, c.tile), normal: normalMap(W, H, h, res, c.tile), rough: roughMap(W, H, r, c.tile) };
  };
}

function brick(seed: number): Recipe {
  return (q) => {
    const c = ctx([0.96, 1.02], 533, q, seed);
    const { W, H, res } = c;
    const L = cells(W, H, gridRows(W, H, 4, 12, 0.5));
    const R = cellRand(seed, L.n);
    const pal = ["#A4523A", "#9A4A33", "#B05E42", "#8E4430", "#B8694A", "#A85A3E", "#7F3D2B"].map(hex);
    const mortar = hex("#BDB3A3");
    const sp = fbm(W, H, 120, 120, 2, seed + 1), mott = fbm(W, H, 16, 16, 4, seed + 2), sm = fbm(W, H, 60, 60, 2, seed + 3);
    const rgb = new Float32Array(W * H * 3), h = new Float32Array(W * H), r = new Float32Array(W * H);
    const jh = 0.005 * res, bev = 0.004 * res;
    for (let i = 0; i < W * H; i++) {
      const id = L.id[i], e = L.edge[i];
      if (e < jh) {
        set3(rgb, i, mortar, 0.92 + 0.12 * sm[i]);
        h[i] = -0.007 + 0.002 * sm[i];
        r[i] = 0.95;
      } else {
        const p = pal[Math.floor(R[id * 4] * pal.length)];
        // darker burnt ends on some bricks
        const end = R[id * 4 + 1] > 0.7 ? 1 - 0.25 * smooth(0.25, 0, Math.min(L.lu[i], 1 - L.lu[i])) : 1;
        const k = (0.88 + 0.2 * mott[i] + (sp[i] > 0.8 ? -0.12 : sp[i] < 0.12 ? 0.08 : 0)) * end;
        set3(rgb, i, p, k);
        h[i] = smooth(jh, jh + bev, e) * 0.001 + 0.0012 * mott[i] + 0.0006 * sp[i];
        r[i] = 0.82 + 0.1 * sp[i];
      }
    }
    return { color: colorMap(W, H, rgb, c.tile), normal: normalMap(W, H, h, res, c.tile), rough: roughMap(W, H, r, c.tile) };
  };
}

/** irregular-course stone cladding (sandstone) */
function stoneCourses(seed: number, base: string, alt: string): Recipe {
  return (q) => {
    const c = ctx([1.2, 1.2], 427, q, seed);
    const { W, H, res } = c;
    const rnd = rng(seed);
    const heights: number[] = [];
    let tot = 0;
    while (tot < 1.2 - 0.09) { const hh = [0.1, 0.15, 0.2, 0.25, 0.3][Math.floor(rnd() * 5)]; heights.push(hh); tot += hh; }
    const rows: Row[] = [];
    let y = 0;
    heights.forEach((hm, k) => {
      const y1 = k === heights.length - 1 ? H : Math.round(((y + hm) / tot) * H);
      const y0 = Math.round((y / tot) * H);
      const cuts: number[] = [];
      let x = rnd() * 0.3;
      while (x < 1.2 - 0.2) { cuts.push(Math.round((x / 1.2) * W)); x += 0.25 + rnd() * 0.45; }
      rows.push({ y0, y1, cuts });
      y += hm;
    });
    const L = cells(W, H, rows);
    const R = cellRand(seed + 1, L.n);
    const A = hex(base), B = hex(alt), joint = hex("#5E5244");
    const band = fbm(W, H, 2, 14, 4, seed + 2), chis = fbm(W, H, 40, 40, 3, seed + 3), mott = fbm(W, H, 10, 10, 4, seed + 4);
    const rgb = new Float32Array(W * H * 3), h = new Float32Array(W * H), r = new Float32Array(W * H);
    const jh = 0.004 * res;
    for (let i = 0; i < W * H; i++) {
      const id = L.id[i], e = L.edge[i];
      if (e < jh) { set3(rgb, i, joint, 0.8 + 0.2 * chis[i]); h[i] = -0.012; r[i] = 0.95; continue; }
      const t = clamp01(R[id * 4] * 0.8 + 0.35 * (band[i] - 0.5));
      const col = lerp3(A, B, t);
      const k = 0.86 + 0.18 * mott[i] + 0.1 * (band[i] - 0.5) + 0.06 * R[id * 4 + 1];
      set3(rgb, i, col, k);
      const face = (R[id * 4 + 2] - 0.5) * 0.006; // stones sit proud by different amounts
      h[i] = smooth(jh, jh + 0.012 * res, e) * 0.008 + face + 0.004 * chis[i];
      r[i] = 0.78 + 0.15 * chis[i];
    }
    return { color: colorMap(W, H, rgb, c.tile), normal: normalMap(W, H, h, res, c.tile), rough: roughMap(W, H, r, c.tile) };
  };
}

/** generic floor / wall tiles with grout and per-tile variation */
interface TileOpts {
  size: [number, number]; n: [number, number]; base: string; tone: number; grout: string; groutMm: number;
  rough: number; mottle: number; stagger?: number; bevelMm?: number; speck?: number; seed: number; resOverride?: number;
  veins?: { color: string; amount: number; scale: number };
  bumps?: number; // anti-skid micro texture depth (mm)
}
function tiles(o: TileOpts): Recipe {
  return (q) => {
    const tile: [number, number] = [o.size[0] * o.n[0], o.size[1] * o.n[1]];
    const res = o.resOverride ?? Math.min(1024, 512 / Math.max(tile[0], tile[1]));
    const c = ctx(tile, res, q, o.seed);
    const { W, H } = c;
    const L = cells(W, H, gridRows(W, H, o.n[0], o.n[1], o.stagger ?? 0));
    const R = cellRand(o.seed, L.n);
    const base = hex(o.base), grout = hex(o.grout);
    const mott = fbm(W, H, tile[0] * 6, tile[1] * 6, 5, o.seed + 1), fine = fbm(W, H, tile[0] * 80, tile[1] * 80, 2, o.seed + 2);
    let warp: Float32Array | null = null, warp2: Float32Array | null = null, ridge: Float32Array | null = null;
    if (o.veins) {
      warp = fbm(W, H, tile[0] * 1.2, tile[1] * 1.2, 3, o.seed + 3, 0.4);
      warp2 = fbm(W, H, tile[0] * 2.5, tile[1] * 2.5, 5, o.seed + 4, 0.45);
      ridge = fbm(W, H, tile[0] * 1.5, tile[1] * 1.5, 4, o.seed + 5);
    }
    const bump = o.bumps ? fbm(W, H, tile[0] * 400, tile[1] * 400, 1, o.seed + 6) : null;
    const rgb = new Float32Array(W * H * 3), h = new Float32Array(W * H), r = new Float32Array(W * H);
    const jh = (o.groutMm / 2) * 1e-3 * c.res, bev = (o.bevelMm ?? 1.5) * 1e-3 * c.res;
    const vc = o.veins ? hex(o.veins.color) : base;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, id = L.id[i], e = L.edge[i];
      if (e < jh) { set3(rgb, i, grout, 0.95 + 0.1 * fine[i]); h[i] = -0.0015; r[i] = 0.9; continue; }
      let col = base;
      let k = 1 + o.tone * (R[id * 4] - 0.5) * 2 + o.mottle * (mott[i] - 0.5) + (o.speck ?? 0) * (fine[i] - 0.5);
      if (o.veins && warp && warp2 && ridge) {
        // each tile samples a different part of the vein field (like real cut slabs)
        const ox = Math.floor(R[id * 4 + 1] * W), oy = Math.floor(R[id * 4 + 2] * H);
        const j = ((y + oy) % H) * W + ((x + ox) % W);
        const xm = ((x + ox) / c.res) * o.veins.scale, ym = ((y + oy) / c.res) * o.veins.scale;
        const wx = warp[j] - 0.5, wy = warp2[j] - 0.5;
        const t = (xm * 0.8 + ym * 0.45) * 1.3 + wx * 2.0 + wy * 0.35;
        const s = Math.abs(Math.sin(t * Math.PI));
        const fade = smooth(0.25, 0.75, ridge[j]);
        const t2 = (ym * 0.95 - xm * 0.35) * 2.2 + wy * 1.4 + wx * 0.9;
        const s2 = Math.abs(Math.sin(t2 * Math.PI));
        const fade2 = smooth(0.55, 0.9, 1 - ridge[j]);
        const main = ((1 - smooth(0, 0.45, s)) * 0.32 + (1 - smooth(0, 0.08, s)) * 0.6) * fade;
        const thin = (1 - smooth(0, 0.035, s2)) * 0.45 * fade2 + (1 - smooth(0, 0.25, s2)) * 0.12 * fade2;
        const cloud = 0.18 * smooth(0.5, 0.95, warp[j]);
        const v = clamp01((main + thin + cloud) * o.veins.amount);
        col = lerp3(base, vc, v);
      }
      set3(rgb, i, col, k);
      h[i] = smooth(jh, jh + bev, e) * 0.0008 + (bump ? (bump[i] > 0.6 ? o.bumps! * 1e-3 * (bump[i] - 0.6) * 2.5 : 0) : 0) + 0.00008 * mott[i];
      r[i] = o.rough + 0.06 * (mott[i] - 0.5) + (bump ? 0.08 * bump[i] : 0);
    }
    return { color: colorMap(W, H, rgb, c.tile), normal: normalMap(W, H, h, c.res, c.tile), rough: roughMap(W, H, r, c.tile) };
  };
}

/** solid wood (grain along V): doors, furniture, trims */
function wood(seed: number, light: string, dark: string, rings: number, rough: number): Recipe {
  return (q) => {
    const c = ctx([0.5, 1.0], 512, q, seed);
    const { W, H, res } = c;
    const warp = fbm(W, H, 3, 2, 5, seed), fib = fbm(W, H, 160, 6, 3, seed + 1), knot = fbm(W, H, 6, 3, 3, seed + 2), pores = fbm(W, H, 220, 20, 1, seed + 3);
    const A = hex(light), B = hex(dark);
    const rgb = new Float32Array(W * H * 3), h = new Float32Array(W * H), r = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const g = grain(x / res, warp[i] * 2.6 + knot[i] * 0.8, fib[i], rings);
      set3(rgb, i, lerp3(A, B, g), 0.96 + 0.08 * (knot[i] - 0.5));
      h[i] = -g * 0.00015 - (pores[i] > 0.82 ? 0.0001 : 0);
      r[i] = rough + 0.12 * g;
    }
    return { color: colorMap(W, H, rgb, c.tile), normal: normalMap(W, H, h, res, c.tile), rough: roughMap(W, H, r, c.tile) };
  };
}

/** planks / slats: boards along V, `boardM` wide, cut into random lengths (planks) or continuous (slats) */
function boards(o: { seed: number; light: string; dark: string; boardM: number; count: number; lengthM: number; gapMm: number; gapDepthMm: number; rings: number; rough: number; tone: number; cut: boolean; res: number }): Recipe {
  return (q) => {
    const tile: [number, number] = [o.boardM * o.count, o.lengthM];
    const c = ctx(tile, o.res, q, o.seed);
    const { W, H, res } = c;
    const rnd = rng(o.seed);
    // boards run along Y: build "rows" along Y (vertical layout), each row = one board column
    const rows: Row[] = [];
    for (let b = 0; b < o.count; b++) {
      const x0 = Math.round((b * W) / o.count), x1 = Math.round(((b + 1) * W) / o.count);
      const cuts: number[] = [];
      if (o.cut) {
        let y = rnd() * H;
        const first = y;
        cuts.push(Math.round(y) % H);
        for (;;) { y += (0.45 + rnd() * 0.5) * H; if (y >= first + H - 0.3 * H) break; cuts.push(Math.round(y) % H); }
      } else cuts.push(0);
      rows.push({ y0: x0, y1: x1, cuts });
    }
    const L = cells(W, H, rows, true);
    const R = cellRand(o.seed + 1, L.n);
    const warp = fbm(W, H, tile[0] * 6, tile[1] * 1.2, 5, o.seed + 2), fib = fbm(W, H, tile[0] * 300, tile[1] * 5, 3, o.seed + 3);
    const A = hex(o.light), B = hex(o.dark);
    const rgb = new Float32Array(W * H * 3), h = new Float32Array(W * H), r = new Float32Array(W * H);
    const gh = (o.gapMm / 2) * 1e-3 * res;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, id = L.id[i], e = L.edge[i];
      if (e < gh) { set3(rgb, i, lerp3(B, [0, 0, 0], 0.55)); h[i] = -o.gapDepthMm * 1e-3; r[i] = 0.9; continue; }
      const off = R[id * 4] * 7.3;
      const g = grain(x / res + off, warp[i] * 2.4 + R[id * 4 + 1] * 3, fib[i], o.rings);
      const tone = 1 + o.tone * (R[id * 4 + 2] - 0.5) * 2;
      set3(rgb, i, lerp3(A, B, clamp01(g * 0.85 + R[id * 4 + 3] * 0.25)), tone);
      h[i] = smooth(gh, gh + 0.0025 * res, e) * 0.0008 - g * 0.00012;
      r[i] = o.rough + 0.1 * g;
    }
    return { color: colorMap(W, H, rgb, c.tile), normal: normalMap(W, H, h, res, c.tile), rough: roughMap(W, H, r, c.tile) };
  };
}

function terrazzo(seed: number): Recipe {
  return (q) => {
    const c = ctx([0.6, 0.6], 853, q, seed);
    const { W, H, res } = c;
    const rnd = rng(seed);
    const base = hex("#DAD3C8");
    const pal = ["#F4F1EA", "#9C978F", "#4D4A46", "#B66F4E", "#C9B89A", "#7E8B80", "#2E2C2A"].map(hex);
    const rgb = new Float32Array(W * H * 3);
    const mott = fbm(W, H, 6, 6, 4, seed + 1), fine = fbm(W, H, 200, 200, 1, seed + 2);
    for (let i = 0; i < W * H; i++) set3(rgb, i, base, 0.97 + 0.06 * mott[i] + 0.04 * (fine[i] - 0.5));
    const wob = fbm(64, 64, 6, 6, 2, seed + 3);
    const chips = Math.round(0.6 * 0.6 * 5200);
    for (let k = 0; k < chips; k++) {
      const cx = rnd() * W, cy = rnd() * H;
      const rad = (0.0015 + Math.pow(rnd(), 3) * 0.011) * res;
      const col = pal[Math.floor(Math.pow(rnd(), 1.4) * pal.length)];
      const kk = 0.92 + rnd() * 0.12, rot = rnd() * 64;
      const R = Math.ceil(rad * 1.4);
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
        const a = Math.atan2(dy, dx);
        const wr = rad * (0.75 + 0.5 * wob[(Math.floor(((a + Math.PI) / (2 * Math.PI)) * 63 + rot) % 64)]);
        if (dx * dx + dy * dy > wr * wr) continue;
        const x = (Math.floor(cx + dx) + W) % W, y = (Math.floor(cy + dy) + H) % H;
        set3(rgb, y * W + x, col, kk);
      }
    }
    const r = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) r[i] = 0.28 + 0.08 * mott[i];
    return { color: colorMap(W, H, rgb, c.tile), rough: roughMap(W, H, r, c.tile) };
  };
}

function mangalore(seed: number): Recipe {
  return (q) => {
    const c = ctx([1.0, 1.02], 512, q, seed);
    const { W, H, res } = c;
    const L = cells(W, H, gridRows(W, H, 4, 3, 0));
    const R = cellRand(seed, L.n);
    const A = hex("#A4502F"), B = hex("#C06A43"), D = hex("#5E2E1D");
    const mott = fbm(W, H, 12, 12, 4, seed + 1), sp = fbm(W, H, 140, 140, 1, seed + 2), dirt = fbm(W, H, 4, 10, 4, seed + 3);
    const rgb = new Float32Array(W * H * 3), h = new Float32Array(W * H), r = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) {
      const id = L.id[i], u = L.lu[i], v = L.lv[i]; // v grows down-slope inside a course
      // two shallow channels per tile, tile surface rising towards its lower edge (it laps over the course below)
      const prof = 0.5 + 0.5 * Math.cos((u * 2 - 0.5) * Math.PI * 2);
      const side = smooth(0, 0.05, Math.min(u, 1 - u));
      const hh = (0.012 * prof + 0.014 * v) * (0.6 + 0.4 * side) + 0.0006 * mott[i];
      h[i] = hh;
      const shadow = 0.55 + 0.45 * smooth(0, 0.2, v); // lip shadow at the top of each course
      const t = clamp01(R[id * 4] * 0.9 + 0.2 * (mott[i] - 0.5));
      let col = lerp3(A, B, t);
      if (R[id * 4 + 1] > 0.82) col = lerp3(col, D, 0.35);
      col = lerp3(col, D, 0.25 * smooth(0.55, 1, dirt[i]));
      set3(rgb, i, col, shadow * (0.92 + 0.14 * prof) * (sp[i] > 0.85 ? 0.88 : 1));
      r[i] = 0.72 + 0.12 * mott[i];
    }
    return { color: colorMap(W, H, rgb, c.tile), normal: normalMap(W, H, h, res, c.tile, 1.4), rough: roughMap(W, H, r, c.tile) };
  };
}

function membrane(seed: number): Recipe {
  return (q) => {
    const c = ctx([2, 2], 256, q, seed);
    const { W, H, res } = c;
    const mott = fbm(W, H, 8, 8, 5, seed), gr = fbm(W, H, 300, 300, 1, seed + 1), streak = fbm(W, H, 3, 20, 3, seed + 2);
    const rgb = new Float32Array(W * H * 3), h = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const lap = (y / res) % 1; // 1 m wide rolls lapped along X
      const seam = lap < 0.012 ? 1 : 0;
      const k = 0.92 + 0.1 * mott[i] - 0.04 * streak[i] + 0.06 * (gr[i] - 0.5) - seam * 0.06;
      set3(rgb, i, [1, 1, 1], k);
      h[i] = 0.0004 * gr[i] + (lap < 0.012 ? 0.0015 : 0);
    }
    return { color: colorMap(W, H, rgb, c.tile), normal: normalMap(W, H, h, res, c.tile) };
  };
}

function pavers(seed: number, pal: string[], joint: string): Recipe {
  return (q) => {
    const c = ctx([1.2, 0.6], 427, q, seed);
    const { W, H, res } = c;
    const L = cells(W, H, gridRows(W, H, 4, 4, 0.5));
    const R = cellRand(seed, L.n);
    const P = pal.map(hex), J = hex(joint);
    const mott = fbm(W, H, 10, 5, 4, seed + 1), gr = fbm(W, H, 200, 100, 1, seed + 2);
    const rgb = new Float32Array(W * H * 3), h = new Float32Array(W * H), r = new Float32Array(W * H);
    const jh = 0.003 * res, bev = 0.006 * res;
    for (let i = 0; i < W * H; i++) {
      const id = L.id[i], e = L.edge[i];
      if (e < jh) { set3(rgb, i, J, 0.9 + 0.2 * gr[i]); h[i] = -0.004; r[i] = 1; continue; }
      const col = P[Math.floor(R[id * 4] * P.length)];
      set3(rgb, i, col, 0.9 + 0.12 * mott[i] + 0.08 * (gr[i] - 0.5) + 0.08 * (R[id * 4 + 1] - 0.5));
      h[i] = smooth(jh, jh + bev, e) * 0.004 + 0.0005 * gr[i];
      r[i] = 0.82 + 0.1 * gr[i];
    }
    return { color: colorMap(W, H, rgb, c.tile), normal: normalMap(W, H, h, res, c.tile), rough: roughMap(W, H, r, c.tile) };
  };
}

function grass(seed: number): Recipe {
  return (q) => {
    const c = ctx([2, 2], 256, q, seed);
    const { W, H, res } = c;
    const patch = fbm(W, H, 3, 3, 5, seed), dry = fbm(W, H, 6, 6, 4, seed + 1);
    const b1 = fbm(W, H, 260, 60, 2, seed + 2), b2 = fbm(W, H, 60, 260, 2, seed + 3), clump = fbm(W, H, 40, 40, 2, seed + 4);
    // muted, rich lawn greens (photographic, not neon): modest chroma, a little dry straw and dark clumps
    const G1 = hex("#5B7A47"), G2 = hex("#7E9A5D"), Y = hex("#A09D6E"), Dk = hex("#42583A");
    const rgb = new Float32Array(W * H * 3), h = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) {
      const blade = Math.max(b1[i], b2[i]);
      let col = lerp3(G1, G2, clamp01(patch[i] * 0.9 + (blade - 0.5) * 0.6));
      col = lerp3(col, Y, 0.45 * smooth(0.6, 0.95, dry[i]));
      col = lerp3(col, Dk, 0.5 * smooth(0.55, 0.15, blade * 0.6 + clump[i] * 0.4));
      set3(rgb, i, col, 0.95 + 0.1 * clump[i]);
      h[i] = blade * 0.004 + clump[i] * 0.003;
    }
    return { color: colorMap(W, H, rgb, c.tile), normal: normalMap(W, H, h, res, c.tile, 0.6) };
  };
}

function soil(seed: number): Recipe {
  return (q) => {
    const c = ctx([2, 2], 256, q, seed);
    const { W, H, res } = c;
    const m = fbm(W, H, 6, 6, 5, seed), cl = fbm(W, H, 50, 50, 3, seed + 1), pb = fbm(W, H, 220, 220, 1, seed + 2);
    const A = hex("#7A5E43"), B = hex("#9B7B59"), P = hex("#BDB1A0");
    const rgb = new Float32Array(W * H * 3), h = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) {
      let col = lerp3(A, B, clamp01(m[i] * 0.8 + cl[i] * 0.3));
      if (pb[i] > 0.86) col = lerp3(col, P, 0.7);
      set3(rgb, i, col, 0.85 + 0.25 * cl[i]);
      h[i] = cl[i] * 0.006 + (pb[i] > 0.86 ? 0.003 : 0);
    }
    return { color: colorMap(W, H, rgb, c.tile), normal: normalMap(W, H, h, res, c.tile) };
  };
}

function asphalt(seed: number): Recipe {
  return (q) => {
    const c = ctx([2, 2], 256, q, seed);
    const { W, H, res } = c;
    const m = fbm(W, H, 5, 5, 5, seed), a1 = fbm(W, H, 300, 300, 1, seed + 1), a2 = fbm(W, H, 180, 180, 1, seed + 2), tr = fbm(W, H, 2, 24, 3, seed + 3);
    const base = hex("#45464A");
    const rgb = new Float32Array(W * H * 3), h = new Float32Array(W * H), r = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) {
      let k = 0.85 + 0.25 * m[i] - 0.08 * smooth(0.5, 0.9, tr[i]);
      if (a1[i] > 0.82) k *= 1.35; else if (a2[i] < 0.14) k *= 0.7;
      set3(rgb, i, base, k);
      h[i] = (a1[i] > 0.75 ? 0.002 : 0) + 0.0012 * a2[i];
      r[i] = 0.88 - (a1[i] > 0.82 ? 0.15 : 0);
    }
    return { color: colorMap(W, H, rgb, c.tile), normal: normalMap(W, H, h, res, c.tile), rough: roughMap(W, H, r, c.tile) };
  };
}

function kerb(seed: number): Recipe {
  return (q) => {
    const c = ctx([1, 1], 256, q, seed);
    const { W, H, res } = c;
    const m = fbm(W, H, 8, 8, 4, seed), gr = fbm(W, H, 160, 160, 1, seed + 1);
    const rgb = new Float32Array(W * H * 3), h = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const j = (x / res) % 0.5 < 0.006;
      set3(rgb, i, [1, 1, 1], (0.9 + 0.1 * m[i] + 0.05 * (gr[i] - 0.5)) * (j ? 0.7 : 1));
      h[i] = j ? -0.004 : 0.0006 * gr[i];
    }
    return { color: colorMap(W, H, rgb, c.tile), normal: normalMap(W, H, h, res, c.tile) };
  };
}

function ripples(seed: number): Recipe {
  return (q) => {
    const c = ctx([3, 3], 170, q, seed);
    const { W, H, res } = c;
    const a = fbm(W, H, 6, 6, 4, seed), b = fbm(W, H, 14, 10, 3, seed + 1);
    const h = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) h[i] = (a[i] * 0.7 + b[i] * 0.3) * 0.02;
    return { normal: normalMap(W, H, h, res, c.tile) };
  };
}

/** plain-weave fabric: greyscale colour variation (slubs) + weave relief */
function weave(seed: number, threadMm: number, depthMm: number, slub: number): Recipe {
  return (q) => {
    const c = ctx([0.06, 0.06], 4267, q, seed);
    const { W, H, res } = c;
    const t = threadMm * 1e-3 * res;
    const r1 = rng(seed);
    const nx = Math.max(2, Math.round(W / t)), ny = Math.max(2, Math.round(H / t));
    const sx = Float32Array.from({ length: nx }, () => r1()), sy = Float32Array.from({ length: ny }, () => r1());
    const m = fbm(W, H, 4, 4, 3, seed + 1);
    const rgb = new Float32Array(W * H * 3), h = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const fx = (x / W) * nx, fy = (y / H) * ny;
      const ix = Math.floor(fx), iy = Math.floor(fy);
      const over = (ix + iy) % 2 === 0; // warp over weft
      const px = Math.sin((fx - ix) * Math.PI), py = Math.sin((fy - iy) * Math.PI);
      const hv = over ? 0.6 + 0.4 * py * px : 0.4 * px + 0.3 * py;
      const thread = over ? sx[ix] : sy[iy];
      const k = 0.9 + 0.1 * hv - slub * (thread > 0.88 ? 0.12 : thread < 0.08 ? -0.08 : 0) + 0.06 * (m[i] - 0.5);
      set3(rgb, i, [1, 1, 1], k);
      h[i] = hv * depthMm * 1e-3;
    }
    return { color: colorMap(W, H, rgb, c.tile), normal: normalMap(W, H, h, res, c.tile, 0.7) };
  };
}

/** soft organic greyscale variation + relief (velvet nap, leather grain, wool pile, leaves, quartz) */
function organic(o: { seed: number; tileM: number; res: number; px: number; oct: number; amp: number; depthMm: number; ridged?: boolean; speck?: number; roughBase?: number; roughAmp?: number; light?: number }): Recipe {
  return (q) => {
    const c = ctx([o.tileM, o.tileM], o.res, q, o.seed);
    const { W, H, res } = c;
    const n = fbm(W, H, o.px, o.px, o.oct, o.seed), big = fbm(W, H, 3, 3, 3, o.seed + 1);
    const sp = o.speck ? fbm(W, H, o.px * 4, o.px * 4, 1, o.seed + 2) : null;
    const rgb = new Float32Array(W * H * 3), h = new Float32Array(W * H), r = new Float32Array(W * H);
    const lt = o.light ?? 0;
    for (let i = 0; i < W * H; i++) {
      let v = o.ridged ? 1 - Math.abs(2 * n[i] - 1) : n[i];
      if (o.ridged) v = Math.pow(v, 3);
      let k = 1 - o.amp * (1 - v) * 0.6 - o.amp * 0.4 * big[i] + lt;
      if (sp && o.speck) { if (sp[i] > 0.86) k += o.speck; else if (sp[i] < 0.1) k -= o.speck * 0.7; }
      set3(rgb, i, [1, 1, 1], k);
      h[i] = (o.ridged ? -v : v) * o.depthMm * 1e-3;
      r[i] = (o.roughBase ?? 0.6) + (o.roughAmp ?? 0) * (v - 0.5);
    }
    return { color: colorMap(W, H, rgb, c.tile), normal: o.depthMm ? normalMap(W, H, h, res, c.tile) : undefined, rough: o.roughAmp ? roughMap(W, H, r, c.tile) : undefined };
  };
}

function quartz(seed: number, base: string, fleck: string, fleck2: string): Recipe {
  return (q) => {
    const c = ctx([0.6, 0.6], 853, q, seed);
    const { W, H } = c;
    const a = fbm(W, H, 140, 140, 1, seed), b = fbm(W, H, 90, 90, 2, seed + 1), m = fbm(W, H, 5, 5, 4, seed + 2);
    const B = hex(base), F = hex(fleck), F2 = hex(fleck2);
    const rgb = new Float32Array(W * H * 3);
    for (let i = 0; i < W * H; i++) {
      let col = B;
      if (a[i] > 0.83) col = lerp3(B, F, 0.75); else if (b[i] < 0.12) col = lerp3(B, F2, 0.6);
      set3(rgb, i, col, 0.98 + 0.04 * m[i]);
    }
    return { color: colorMap(W, H, rgb, c.tile) };
  };
}

function granite(seed: number): Recipe {
  return (q) => {
    const c = ctx([0.8, 0.8], 640, q, seed);
    const { W, H } = c;
    const a = fbm(W, H, 200, 200, 2, seed), b = fbm(W, H, 120, 120, 2, seed + 1), m = fbm(W, H, 6, 6, 4, seed + 2);
    const B = hex("#232427"), L = hex("#8A8885"), Dk = hex("#0E0E10"), Br = hex("#4A3F38");
    const rgb = new Float32Array(W * H * 3), r = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) {
      let col = B;
      if (a[i] > 0.8) col = lerp3(B, L, 0.55 + 0.4 * (a[i] - 0.8) * 5);
      else if (b[i] < 0.18) col = Dk;
      else if (b[i] > 0.86) col = Br;
      set3(rgb, i, col, 0.95 + 0.1 * m[i]);
      r[i] = 0.22 + (a[i] > 0.8 ? -0.1 : 0) + 0.05 * m[i];
    }
    return { color: colorMap(W, H, rgb, c.tile), rough: roughMap(W, H, r, c.tile) };
  };
}

function brushed(seed: number): Recipe {
  return (q) => {
    const c = ctx([0.3, 0.3], 853, q, seed);
    const { W, H, res } = c;
    const s = fbm(W, H, 2, 260, 2, seed), s2 = fbm(W, H, 6, 520, 1, seed + 1);
    const h = new Float32Array(W * H), r = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) { h[i] = (s[i] * 0.6 + s2[i] * 0.4) * 0.00002; r[i] = 0.28 + 0.14 * s2[i]; }
    return { normal: normalMap(W, H, h, res, c.tile), rough: roughMap(W, H, r, c.tile) };
  };
}

function bark(seed: number): Recipe {
  return (q) => {
    const c = ctx([0.5, 1], 256, q, seed);
    const { W, H, res } = c;
    const f = fbm(W, H, 9, 2, 5, seed), g = fbm(W, H, 40, 12, 3, seed + 1);
    const A = hex("#4E3B2C"), B = hex("#7A6450");
    const rgb = new Float32Array(W * H * 3), h = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) {
      const ridge = Math.pow(1 - Math.abs(2 * f[i] - 1), 2);
      set3(rgb, i, lerp3(A, B, clamp01(ridge * 0.8 + g[i] * 0.3)));
      h[i] = (ridge * 0.012 + g[i] * 0.003);
    }
    return { color: colorMap(W, H, rgb, c.tile), normal: normalMap(W, H, h, res, c.tile) };
  };
}

/* ---------------- registry ---------------- */
export const RECIPES: Record<string, Recipe> = {
  wallVar: wallVar(0.07, 4, 11),
  plasterVar: wallVar(0.16, 2.5, 12),
  stipple: relief(0.5, 512, 0.25, 70, 3, 13),
  plaster: relief(1, 512, 1.4, 14, 5, 14, true),
  powder: relief(0.2, 1280, 0.04, 60, 2, 15),
  concrete: concrete(21),
  brick: brick(22),
  sandstone: stoneCourses(23, "#D2BA8E", "#B8946A"),
  kota: tiles({ size: [0.6, 0.6], n: [2, 2], base: "#8C998D", tone: 0.05, grout: "#6E7469", groutMm: 1.5, rough: 0.5, mottle: 0.22, speck: 0.06, seed: 24, veins: { color: "#6F7F78", amount: 0.45, scale: 1.4 }, resOverride: 427 }),
  granite: granite(25),
  teak: wood(31, "#9A6538", "#5E3A1E", 34, 0.5),
  walnut: wood(32, "#6B4A33", "#33221A", 28, 0.45),
  oak: wood(33, "#D2B286", "#A47E52", 40, 0.5),
  slats: boards({ seed: 34, light: "#A87346", dark: "#6E4527", boardM: 0.1, count: 12, lengthM: 2.4, gapMm: 18, gapDepthMm: 16, rings: 36, rough: 0.55, tone: 0.07, cut: false, res: 213 }),
  planks: boards({ seed: 35, light: "#C29B6C", dark: "#8E6840", boardM: 0.15, count: 8, lengthM: 2.4, gapMm: 1.5, gapDepthMm: 1, rings: 30, rough: 0.42, tone: 0.06, cut: true, res: 426 }),
  vit600: tiles({ size: [0.6, 0.6], n: [4, 4], base: "#E7E1D6", tone: 0.018, grout: "#CFC7BA", groutMm: 3, rough: 0.22, mottle: 0.05, speck: 0.03, seed: 41, resOverride: 213 }),
  vit800: tiles({ size: [0.8, 0.8], n: [3, 3], base: "#DCD4C6", tone: 0.02, grout: "#C4BBAC", groutMm: 3, rough: 0.18, mottle: 0.06, speck: 0.025, seed: 42, veins: { color: "#C9BDA8", amount: 0.35, scale: 0.9 }, resOverride: 213 }),
  statuario: tiles({ size: [0.8, 0.8], n: [2, 2], base: "#F3F1EE", tone: 0.008, grout: "#DCD8D2", groutMm: 2, rough: 0.12, mottle: 0.03, seed: 43, veins: { color: "#7D7A77", amount: 0.85, scale: 1.0 }, resOverride: 640 }),
  marbleBeige: tiles({ size: [0.8, 0.8], n: [2, 2], base: "#DCCBB0", tone: 0.015, grout: "#CDBFA8", groutMm: 2, rough: 0.14, mottle: 0.08, seed: 44, veins: { color: "#A88B68", amount: 0.6, scale: 1.2 }, resOverride: 640 }),
  antiskid: tiles({ size: [0.3, 0.3], n: [4, 4], base: "#BDB7AC", tone: 0.03, grout: "#9E978B", groutMm: 3, rough: 0.8, mottle: 0.1, speck: 0.08, seed: 45, bumps: 0.6, resOverride: 427 }),
  subway: tiles({ size: [0.15, 0.075], n: [8, 8], base: "#F3F1EC", tone: 0.012, grout: "#C9C5BE", groutMm: 2, rough: 0.12, mottle: 0.02, stagger: 0.5, bevelMm: 6, seed: 46, resOverride: 427 }),
  wallLarge: tiles({ size: [0.6, 1.2], n: [2, 2], base: "#D9D4CB", tone: 0.02, grout: "#C2BCB2", groutMm: 2, rough: 0.3, mottle: 0.1, seed: 47, veins: { color: "#BFB8AC", amount: 0.4, scale: 0.8 }, resOverride: 213 }),
  terrazzo: terrazzo(48),
  mangalore: mangalore(51),
  membrane: membrane(52),
  paverGrey: pavers(53, ["#A19D95", "#8F8B83", "#B1ADA4", "#979289"], "#C2B8A3"),
  paverTerracotta: pavers(54, ["#B7744F", "#A9663F", "#C4825A", "#9C5B39"], "#CDBFA6"),
  grass: grass(61),
  soil: soil(62),
  asphalt: asphalt(63),
  kerb: kerb(64),
  water: ripples(65),
  linen: weave(71, 0.9, 0.25, 1),
  velvet: organic({ seed: 72, tileM: 0.5, res: 512, px: 40, oct: 3, amp: 0.1, depthMm: 0.05 }),
  leather: organic({ seed: 73, tileM: 0.3, res: 853, px: 50, oct: 3, amp: 0.12, depthMm: 0.25, ridged: true, roughBase: 0.5, roughAmp: 0.25 }),
  wool: organic({ seed: 74, tileM: 0.25, res: 1024, px: 70, oct: 2, amp: 0.22, depthMm: 1.2, roughBase: 1 }),
  leaf: organic({ seed: 75, tileM: 0.6, res: 427, px: 10, oct: 4, amp: 0.28, depthMm: 0 }),
  quartzWhite: quartz(76, "#EEECE8", "#C8C4BE", "#FFFFFF"),
  quartzBlack: quartz(77, "#1F1F21", "#5A5856", "#0B0B0C"),
  brushed: brushed(78),
  bark: bark(79),
};
export type RecipeId = keyof typeof RECIPES;

const memo = new Map<string, TexSet>();
/** generate (cached) maps for a recipe; q = resolution scale (1 = standard, 0.25 for swatches) */
export function recipeMaps(id: string, q = 1): TexSet {
  const key = `${id}@${q}`;
  let s = memo.get(key);
  if (!s) { s = RECIPES[id](q); memo.set(key, s); }
  return s;
}
