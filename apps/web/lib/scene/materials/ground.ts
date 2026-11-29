/**
 * Ground surfaces of the plot environment: lawn, verge and open-ground grass, laterite soil, asphalt (+ patch
 * repairs), precast kerbs (+ the painted junction kerb), interlocking footpath pavers and the road decal atlas
 * (markings, manholes, drain grates, cracks, wheel tracks, edge dust, speed-breaker paint).
 * OWNER: the street builder (lib/scene/arch/street.ts).
 *
 * Hooks into the material library without touching it:
 *   GROUND_IDS      -> spliced into MATERIAL_IDS (lib/scene/materials/index.ts); add new ids here
 *   GROUND_DEFS     -> merged into the library's material definitions (fx = shader patch, ./groundFx.ts)
 *   GROUND_RECIPES  -> merged into RECIPES (./textures.ts); reference them by key from GROUND_DEFS (map / nmap / rmap)
 * Recipes are pure maths (helpers copied / imported from ./texkit.ts); every map is authored in real-world metres
 * (`tile`). Large ground areas add world-space variation in the shader (groundFx), so 2 m tiles never repeat
 * visibly. "paver.grey" / "paver.terracotta" / "grass.lawn" / "kerb" / "soil" are also used by the house
 * templates' own landscaping (lib/scene/arch/plots.ts, vegetation/garden.ts): keep the ids, improve the look.
 *
 * Palette (docs/product/plot-environment-spec.md §2): lawn #5E7D3E-#6F8B47, straw #9C9662, laterite #8A5A3C /
 * dry #A0694A / murram #B08A64, asphalt #3E3F42, kerb #B9B4AA, pavers #8F8B84 + terracotta #A45A3E.
 */
import { cellRand, cells, clamp01, colorMap, ctx, fbm, gridRows, hex, lerp3, normalMap, rng, roughMap, set3, smooth, type MapData, type Recipe, type RGB } from "./texkit";
import { decalFx, groundFx } from "./groundFx";
import type { MaterialDef } from "./index";

export const GROUND_IDS = [
  "paver.grey", "paver.terracotta", "grass.lawn", "soil", "asphalt", "kerb",
  // street pass (premium environment): open ground, verges, road + kerb details, footpath, decals, street metal
  "grass.verge", "ground.field", "soil.laterite", "asphalt.patch", "kerb.precast", "kerb.painted", "paver.footpath", "road.decal", "metal.galv",
] as const;
export type GroundId = (typeof GROUND_IDS)[number];

const W = "#FFFFFF";
/* world-space variation presets (linear multipliers) */
const LAWN_FX = groundFx({
  anti: true,
  macro: { a: [0.86, 0.9, 0.84], b: [1.08, 1.06, 1.0], scale: 7 },
  dry: { mul: [1.45, 1.22, 1.1], amt: 0.35, scale: 6 },
  stripe: { width: 0.8, amt: 0.045 },
});
export const GROUND_DEFS: Record<GroundId, MaterialDef> = {
  "paver.grey": { color: W, rough: 1, map: "paverGrey", group: "site" },
  "paver.terracotta": { color: W, rough: 1, map: "paverTerracotta", group: "site" },
  // hero lawn: Bermuda / Mexican grass, rich but muted, mow stripes, dry wear patches
  "grass.lawn": { color: "#EDEBE4", rough: 0.95, map: "grass", group: "site", fx: LAWN_FX },
  // garden / planter soil: moist red-brown laterite mix
  soil: { color: "#E2DCD6", rough: 1, map: "soil", group: "site", fx: groundFx({ anti: true, macro: { a: [0.9, 0.88, 0.86], b: [1.06, 1.04, 1.02], scale: 3 } }) },
  asphalt: {
    // env 0.8: road in shade picks up the sky (cool blue-grey), never a black hole under a tree
    color: W, rough: 1, map: "asphalt", env: 0.8, group: "site",
    fx: groundFx({ anti: true, macro: { a: [0.82, 0.82, 0.83], b: [1.16, 1.14, 1.11], scale: 7 }, dry: { mul: [0.8, 0.8, 0.81], amt: 0.6, scale: 3 } }),
  },
  kerb: { color: "#C6C1B6", rough: 0.88, map: "kerb", group: "site" },
  // street verges: drier, patchier, soil at the kerb and in worn spots (uv.y = metres from the kerb)
  "grass.verge": {
    color: "#F0E8DE", rough: 0.97, map: "grass", group: "site",
    fx: groundFx({
      anti: true, macro: { a: [0.86, 0.87, 0.82], b: [1.1, 1.06, 0.98], scale: 5 },
      dry: { mul: [1.7, 1.45, 1.15], amt: 0.95, scale: 3 }, soil: { color: "#7A5E4A", amt: 0.6, scale: 2.6 }, edge: 0.42,
    }),
  },
  // open ground beyond the lots: dry grass, straw and red laterite, slow macro drift (fades into haze)
  "ground.field": {
    color: "#EDE4DA", rough: 1, map: "grass", group: "site",
    fx: groundFx({
      anti: true, macro: { a: [0.8, 0.8, 0.74], b: [1.12, 1.06, 0.96], scale: 14 },
      dry: { mul: [1.75, 1.45, 1.2], amt: 0.85, scale: 7 }, soil: { color: "#93654A", amt: 0.75, scale: 5 },
    }),
  },
  // bare laterite (vacant plots, tree pits, construction ground): red-brown, murram gravel, tyre-packed patches
  "soil.laterite": {
    color: W, rough: 1, map: "laterite", group: "site",
    fx: groundFx({ anti: true, macro: { a: [0.86, 0.84, 0.82], b: [1.1, 1.06, 1.02], scale: 6 }, dry: { mul: [1.18, 1.12, 1.08], amt: 0.6, scale: 3 } }),
  },
  "asphalt.patch": {
    color: "#A6A4A1", rough: 1, map: "asphalt", env: 0.75, group: "site",
    fx: groundFx({ anti: true, macro: { a: [0.92, 0.92, 0.92], b: [1.04, 1.04, 1.03], scale: 3 } }),
  },
  "kerb.precast": { color: W, rough: 0.9, map: "kerbPrecast", group: "site" },
  "kerb.painted": { color: W, rough: 0.8, map: "kerbPainted", group: "site" },
  "paver.footpath": { color: W, rough: 1, map: "paverZigzag", group: "site", fx: groundFx({ macro: { a: [0.9, 0.9, 0.9], b: [1.06, 1.05, 1.03], scale: 5 } }) },
  "road.decal": { color: W, rough: 0.85, map: "roadDecal", env: 0.4, group: "site", fx: decalFx },
  // galvanised steel (street-light poles, transformer, guards): dull, slightly mottled
  "metal.galv": { color: "#A3A6A8", rough: 0.5, metal: 0.65, nmap: "powder", nScale: 0.3, group: "metal" },
};

/* ---------------- helpers (local copies; texkit stays frozen) ---------------- */
/** RGBA colour map (alpha 0..1 per pixel) */
function colorMapA(W: number, H: number, rgb: Float32Array, a: Float32Array, tile: [number, number]): MapData {
  const d = new Uint8ClampedArray(W * H * 4);
  for (let i = 0, j = 0; i < W * H; i++, j += 3) {
    d[i * 4] = rgb[j] * 255; d[i * 4 + 1] = rgb[j + 1] * 255; d[i * 4 + 2] = rgb[j + 2] * 255; d[i * 4 + 3] = clamp01(a[i]) * 255;
  }
  return { w: W, h: H, data: d, tile };
}
/** periodic value noise at a point (lattice px x py over one period of [0,1)^2) */
function pnoise(x: number, y: number, px: number, py: number, seed: number) {
  const h = (i: number, j: number) => {
    i = ((i % px) + px) % px; j = ((j % py) + py) % py;
    let t = Math.imul(i * 374761393 + j * 668265263 + seed * 2246822519, 1274126177);
    t ^= t >>> 13; t = Math.imul(t, 1103515245); t ^= t >>> 16;
    return (t >>> 0) / 4294967296;
  };
  const fx = x * px, fy = y * py, i = Math.floor(fx), j = Math.floor(fy);
  let u = fx - i, v = fy - j;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const a = h(i, j), b = h(i + 1, j), c = h(i, j + 1), d = h(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const pfbm = (x: number, y: number, px: number, py: number, seed: number) =>
  pnoise(x, y, px, py, seed) * 0.55 + pnoise(x, y, px * 2, py * 2, seed + 1) * 0.3 + pnoise(x, y, px * 4, py * 4, seed + 2) * 0.15;

/** scatter elliptical stones (wrapping) into colour / height / roughness buffers */
function stones(W: number, H: number, n: number, rMin: number, rMax: number, seed: number, rgb: Float32Array, h: Float32Array, r: Float32Array | null, pick: (q: number) => RGB, lift: number, rough = 0.75) {
  const R = rng(seed);
  for (let s = 0; s < n; s++) {
    const cx = R() * W, cy = R() * H, rad = rMin + (rMax - rMin) * R() ** 1.6;
    const el = 0.55 + R() * 0.45, ang = R() * Math.PI;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const col = pick(R()), shade = 0.88 + R() * 0.24;
    const ext = Math.ceil(rad) + 1;
    for (let dy = -ext; dy <= ext; dy++) for (let dx = -ext; dx <= ext; dx++) {
      const lx = (dx * ca + dy * sa) / rad, ly = (-dx * sa + dy * ca) / (rad * el);
      const d2 = lx * lx + ly * ly;
      if (d2 > 1) continue;
      const x = (((Math.floor(cx) + dx) % W) + W) % W, y = (((Math.floor(cy) + dy) % H) + H) % H, i = y * W + x;
      const top = Math.sqrt(1 - d2);
      const k = shade * (0.86 + 0.14 * top);
      rgb[i * 3] = col[0] * k; rgb[i * 3 + 1] = col[1] * k; rgb[i * 3 + 2] = col[2] * k;
      h[i] = Math.max(h[i], top * lift * rad);
      if (r) r[i] = rough;
    }
  }
}

/* ---------------- recipes ---------------- */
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

/** interlocking zigzag pavers (225 x 112 mm unipaver look) in running bond, grey with a few darker / warmer units */
function zigzag(seed: number): Recipe {
  return (q) => {
    const c = ctx([1.2, 0.6], 427, q, seed);
    const { W, H, res } = c;
    const len = 0.2 * res, row = 0.1 * res, amp = 0.012 * res, per = 0.05 * res;
    const nCol = Math.round(W / len), nRow = Math.round(H / row);
    const R = cellRand(seed, nCol * nRow);
    const P = ["#8F8B84", "#9A968E", "#86827B", "#A29E96", "#8C877E"].map(hex), WARM = hex("#9C8C7C"), J = hex("#B5AC98");
    const mott = fbm(W, H, 6, 3, 4, seed + 1), gr = fbm(W, H, 240, 120, 1, seed + 2), st = fbm(W, H, 24, 12, 3, seed + 3);
    const rgb = new Float32Array(W * H * 3), h = new Float32Array(W * H), r = new Float32Array(W * H);
    const tri = (x: number) => { const f = (x / per) % 1; return Math.abs(f * 2 - 1) * 2 - 1; };
    const jw = 0.0028 * res, bev = 0.007 * res;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const yw = y + 0.5 + amp * tri(x + 0.5);
      const rr = ((Math.floor(yw / row) % nRow) + nRow) % nRow;
      const dyEdge = Math.min(yw - Math.floor(yw / row) * row, row - (yw - Math.floor(yw / row) * row)) * 0.72;
      const off = (rr % 2) * len * 0.5;
      const xs = (x + 0.5 + off) % W;
      const cc = Math.floor(xs / len) % nCol;
      const dxEdge = Math.min(xs - cc * len, (cc + 1) * len - xs);
      const e = Math.min(dxEdge, dyEdge);
      const id = rr * nCol + cc;
      if (e < jw) { set3(rgb, i, J, 0.82 + 0.25 * gr[i]); h[i] = -0.004; r[i] = 1; continue; }
      let col = P[Math.floor(R[id * 4] * P.length)];
      if (R[id * 4 + 2] < 0.06) col = WARM;
      const stain = smooth(0.62, 0.85, st[i]) * 0.12;
      set3(rgb, i, col, 0.92 + 0.1 * mott[i] + 0.07 * (gr[i] - 0.5) + 0.07 * (R[id * 4 + 1] - 0.5) - stain);
      h[i] = smooth(jw, jw + bev, e) * 0.004 + 0.0006 * gr[i];
      r[i] = 0.84 + 0.1 * gr[i] - stain;
    }
    return { color: colorMap(W, H, rgb, c.tile), normal: normalMap(W, H, h, res, c.tile), rough: roughMap(W, H, r, c.tile) };
  };
}

/** lawn: thousands of blades over a darker thatch, a little clover and straw; macro variation lives in the shader */
function grass(seed: number): Recipe {
  return (q) => {
    const c = ctx([2, 2], 256, q, seed);
    const { W, H, res } = c;
    const thatch = fbm(W, H, 40, 40, 3, seed);
    const rgb = new Float32Array(W * H * 3), h = new Float32Array(W * H);
    // calibrated against the graded render (AgX look adds ~30% chroma): photographic, never turf-like
    const TH = hex("#4A4C3A"), TH2 = hex("#5D5A44");
    for (let i = 0; i < W * H; i++) { set3(rgb, i, lerp3(TH, TH2, thatch[i])); h[i] = thatch[i] * 0.002; }
    const P = ["#5A6745", "#66744C", "#707D55", "#79845B", "#7F8962", "#878E66", "#616D4A"].map(hex);
    const STRAW = hex("#A39E6A"), YEL = hex("#8F9160");
    const R = rng(seed + 5);
    const n = Math.round(W * H * 0.34);
    const L0 = 0.018 * res, L1 = 0.05 * res;
    for (let b = 0; b < n; b++) {
      const x0 = R() * W, y0 = R() * H, ang = R() * Math.PI * 2, len = L0 + (L1 - L0) * R();
      const q2 = R();
      const col = q2 < 0.07 ? STRAW : q2 < 0.17 ? YEL : P[Math.floor(R() * P.length)];
      const k0 = 0.8 + R() * 0.3;
      const dx = Math.cos(ang), dy = Math.sin(ang), hb = 0.002 + R() * 0.004;
      for (let s = 0; s <= len; s += 0.8) {
        const f = s / len;
        const x = ((Math.floor(x0 + dx * s) % W) + W) % W, y = ((Math.floor(y0 + dy * s) % H) + H) % H, i = y * W + x;
        const k = k0 * (0.78 + 0.32 * f);
        rgb[i * 3] = col[0] * k; rgb[i * 3 + 1] = col[1] * k; rgb[i * 3 + 2] = col[2] * k;
        h[i] = Math.max(h[i], hb * (0.4 + 0.6 * f) + 0.003);
      }
    }
    // clover / broadleaf weed clumps (small, darker, rounder)
    stones(W, H, Math.round(W * H * 0.0012), 1.5, 4, seed + 9, rgb, h, null, (v) => lerp3(hex("#4E6038"), hex("#627446"), v), 0.0004);
    return { color: colorMap(W, H, rgb, c.tile), normal: normalMap(W, H, h, res, c.tile, 0.7) };
  };
}

/** garden soil (beds, planters): moist red-brown laterite with fine crumbs */
function soil(seed: number): Recipe {
  return (q) => {
    const c = ctx([2, 2], 256, q, seed);
    const { W, H, res } = c;
    const m = fbm(W, H, 6, 6, 5, seed), cl = fbm(W, H, 50, 50, 3, seed + 1);
    const A = hex("#5E4434"), B = hex("#7A5842");
    const rgb = new Float32Array(W * H * 3), h = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) {
      set3(rgb, i, lerp3(A, B, clamp01(m[i] * 0.8 + cl[i] * 0.3)), 0.85 + 0.25 * cl[i]);
      h[i] = cl[i] * 0.005;
    }
    stones(W, H, Math.round(W * H * 0.01), 0.8, 2.6, seed + 3, rgb, h, null, (v) => lerp3(hex("#6E4A34"), hex("#A07E62"), v), 0.0006);
    return { color: colorMap(W, H, rgb, c.tile), normal: normalMap(W, H, h, res, c.tile) };
  };
}

/** open laterite: Deccan red-brown with dry crust, murram gravel and darker compacted streaks */
function laterite(seed: number): Recipe {
  return (q) => {
    const c = ctx([2, 2], 256, q, seed);
    const { W, H, res } = c;
    const m = fbm(W, H, 5, 5, 5, seed), cl = fbm(W, H, 40, 40, 3, seed + 1), crust = fbm(W, H, 12, 12, 4, seed + 2), str = fbm(W, H, 3, 18, 3, seed + 4);
    // dusty Deccan laterite (chroma held back: the graded render adds ~30%, context stays below the hero's brick)
    const A = hex("#8E6B55"), DRY = hex("#A47F66"), MUR = hex("#B39477"), DK = hex("#735746");
    const rgb = new Float32Array(W * H * 3), h = new Float32Array(W * H), r = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) {
      let col = lerp3(A, DRY, smooth(0.35, 0.8, m[i]));
      col = lerp3(col, MUR, 0.45 * smooth(0.55, 0.85, crust[i]));
      col = lerp3(col, DK, 0.35 * smooth(0.6, 0.9, str[i]));
      set3(rgb, i, col, 0.88 + 0.22 * cl[i]);
      h[i] = cl[i] * 0.006 + crust[i] * 0.004;
      r[i] = 0.95;
    }
    stones(W, H, Math.round(W * H * 0.026), 0.7, 3.2, seed + 3, rgb, h, r, (v) => (v < 0.5 ? lerp3(hex("#7F5E4A"), hex("#B39477"), v * 2) : lerp3(hex("#BCAA90"), hex("#8F8C86"), v * 2 - 1)), 0.0007, 0.9);
    return { color: colorMap(W, H, rgb, c.tile), normal: normalMap(W, H, h, res, c.tile), rough: roughMap(W, H, r, c.tile) };
  };
}

/** asphalt: dark warm-neutral binder with fine granite chips (grey / pinkish / white), polished chips smoother */
function asphalt(seed: number): Recipe {
  return (q) => {
    const c = ctx([2, 2], 256, q, seed);
    const { W, H, res } = c;
    const m = fbm(W, H, 5, 5, 5, seed), fine = fbm(W, H, 160, 160, 2, seed + 1), tr = fbm(W, H, 2, 20, 3, seed + 3);
    const B0 = hex("#2E2E30"), B1 = hex("#39383A");
    const rgb = new Float32Array(W * H * 3), h = new Float32Array(W * H), r = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) {
      set3(rgb, i, lerp3(B0, B1, fine[i]), 0.92 + 0.14 * m[i] - 0.04 * smooth(0.5, 0.9, tr[i]));
      h[i] = 0.0004 * fine[i];
      r[i] = 0.93;
    }
    const pick = (v: number): RGB => (v < 0.6 ? lerp3(hex("#424243"), hex("#575655"), v / 0.6) : v < 0.9 ? lerp3(hex("#5A524E"), hex("#665B54"), (v - 0.6) / 0.3) : lerp3(hex("#6E6C69"), hex("#7E7B77"), (v - 0.9) / 0.1));
    stones(W, H, Math.round(W * H * 0.07), 0.6, 1.9, seed + 7, rgb, h, r, pick, 0.0009, 0.74);
    stones(W, H, Math.round(W * H * 0.003), 1.6, 3.0, seed + 8, rgb, h, r, pick, 0.0009, 0.72);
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

/**
 * precast kerb units (0.6 m) laid along u, v = metres up / across the profile from the road (sweep UVs):
 * per-unit tone, joints, road grime at the foot, a few chipped arrises. painted = alternate black / yellow units.
 */
function kerbUnits(seed: number, painted: boolean): Recipe {
  return (q) => {
    const c = ctx([3.6, 0.6], 200, q, seed);
    const { W, H, res } = c;
    const unit = 0.6 * res, n = Math.round(W / unit);
    const R = cellRand(seed, n);
    const m = fbm(W, H, 18, 3, 4, seed), gr = fbm(W, H, 360, 60, 1, seed + 1), wear = fbm(W, H, 36, 6, 4, seed + 2);
    const C0 = hex("#B9B4AA"), GRIME = hex("#6B655C"), BLK = hex("#1D1D1D"), YEL = hex("#E3B23C");
    const rgb = new Float32Array(W * H * 3), h = new Float32Array(W * H), r = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const v = (H - 1 - y + 0.5) / res; // metres up the profile from the road
      const u = Math.floor(x / unit), ux = x - u * unit;
      const jd = Math.min(ux, unit - ux);
      let col = C0;
      let k = 0.9 + 0.1 * m[i] + 0.06 * (gr[i] - 0.5) + 0.06 * (R[u * 4] - 0.5);
      // painted junction kerb: clean alternating 0.6 m black / yellow units (one per precast unit), light wear
      if (painted) { col = u % 2 ? YEL : BLK; k = 0.9 + 0.06 * gr[i] + 0.06 * (m[i] - 0.5) - 0.08 * smooth(0.82, 0.95, wear[i]); }
      col = lerp3(col, GRIME, (painted ? 0.3 : 0.55) * smooth(0.09, 0.0, v + (gr[i] - 0.5) * 0.03));
      if (jd < 0.004 * res) { k *= 0.6; h[i] = -0.004; } else h[i] = 0.0007 * gr[i] + (wear[i] > 0.8 ? -0.001 : 0);
      set3(rgb, i, col, k);
      r[i] = painted ? 0.66 : 0.9;
    }
    return { color: colorMap(W, H, rgb, c.tile), normal: normalMap(W, H, h, res, c.tile), rough: roughMap(W, H, r, c.tile) };
  };
}

/* ---------------- road decal atlas ---------------- */
/** atlas regions in atlas metres (u0, v0 from the bottom-left, w, h); the atlas covers 2 m x 1 m */
export const DECAL = {
  manhole: [0, 0, 0.5, 0.5],
  grate: [0.5, 0, 0.5, 0.25],
  stain: [0.5, 0.25, 0.25, 0.25],
  speed: [0, 0.5, 0.5, 0.5],
  dash: [1.0, 0, 1.0, 0.125],
  crack: [1.0, 0.125, 1.0, 0.375],
  track: [1.0, 0.5, 0.5, 0.25],
  oil: [1.5, 0.5, 0.5, 0.25],
  dust: [1.0, 0.75, 1.0, 0.25],
  patchseam: [0.75, 0.25, 0.25, 0.25],
  leaves: [0.5, 0.5, 0.5, 0.5],
} as const satisfies Record<string, readonly [number, number, number, number]>;
export type DecalKind = keyof typeof DECAL;
export const DECAL_TILE: [number, number] = [2, 1];

function roadDecal(seed: number): Recipe {
  return (q) => {
    const res = 512 * q;
    const W = Math.round(DECAL_TILE[0] * res), H = Math.round(DECAL_TILE[1] * res);
    const rgb = new Float32Array(W * H * 3), a = new Float32Array(W * H), h = new Float32Array(W * H);
    const R = rng(seed);
    /** paint a region: fn(s, t, i) with s,t in [0,1] (t = 0 at the region's bottom) */
    const region = (k: DecalKind, fn: (s: number, t: number, i: number) => void) => {
      const [u0, v0, w, hh] = DECAL[k];
      const x0 = Math.round(u0 * res), x1 = Math.round((u0 + w) * res), y0 = Math.round(H - (v0 + hh) * res), y1 = Math.round(H - v0 * res);
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) fn((x + 0.5 - x0) / (x1 - x0), (y1 - (y + 0.5)) / (y1 - y0), y * W + x);
    };
    const put = (i: number, c: RGB, k = 1) => set3(rgb, i, c, k);

    // manhole: cast-iron cover with a raised stud grid and rings, in a concrete collar
    const IRON = hex("#3A3733"), IRONHI = hex("#58544E"), RUST = hex("#5C4030"), COLLAR = hex("#8E8A82"), GAP = hex("#1E1C1A");
    region("manhole", (s, t, i) => {
      const x = s * 2 - 1, y = t * 2 - 1, rr = Math.hypot(x, y);
      const n = pnoise(s, t, 9, 9, 3), fine = pnoise(s, t, 60, 60, 4);
      if (rr > 0.98) { a[i] = 0; return; }
      a[i] = smooth(0.98, 0.93, rr);
      if (rr > 0.84) { put(i, COLLAR, 0.8 + 0.25 * fine - 0.15 * n); h[i] = 0.002 * fine; return; }
      if (rr > 0.8) { put(i, GAP); h[i] = -0.006; return; }
      const stud = (Math.abs(((x * 7 + 50) % 1) - 0.5) + Math.abs(((y * 7 + 50) % 1) - 0.5)) < 0.28;
      const ring = Math.abs(rr - 0.72) < 0.025 || Math.abs(rr - 0.3) < 0.025;
      const plate = rr < 0.27;
      const raised = (stud && !plate && rr < 0.69) || ring;
      let c = raised ? IRONHI : IRON;
      c = lerp3(c, RUST, 0.45 * smooth(0.55, 0.8, n));
      put(i, c, 0.9 + 0.2 * fine);
      h[i] = raised ? 0.003 : plate ? 0.0015 : 0;
    });

    // drain grate: iron frame and bars over dark slots
    region("grate", (s, t, i) => {
      const fine = pnoise(s, t, 60, 30, 5), n = pnoise(s, t, 8, 4, 6);
      a[i] = Math.min(smooth(0, 0.015, s), smooth(1, 0.985, s), smooth(0, 0.03, t), smooth(1, 0.97, t));
      const frame = s < 0.06 || s > 0.94 || t < 0.12 || t > 0.88;
      const slot = !frame && ((s * 14) % 1) > 0.42;
      if (slot) { put(i, GAP, 0.5); h[i] = -0.02; return; }
      put(i, lerp3(frame ? IRON : IRONHI, RUST, 0.4 * smooth(0.5, 0.8, n)), 0.9 + 0.2 * fine);
      h[i] = frame ? 0.002 : 0.001;
    });

    // oil / water stain: a soft dark blob with a darker rim
    region("stain", (s, t, i) => {
      const x = s * 2 - 1, y = t * 2 - 1, rr = Math.hypot(x, y * 1.3) + (pnoise(s, t, 5, 5, 7) - 0.5) * 0.5;
      a[i] = 0.55 * smooth(0.85, 0.3, rr) + 0.12 * smooth(0.9, 0.75, rr) * smooth(0.6, 0.75, rr);
      put(i, hex("#18181A"));
    });

    // speed-breaker paint: alternate yellow / black bands across the road, worn on the wheel paths
    const YEL = hex("#E3B23C"), BLK = hex("#1D1D1D"), ASP = hex("#3E3F42");
    region("speed", (s, t, i) => {
      const band = Math.floor(s * 16) % 2 === 0;
      const wear = pnoise(s, t, 20, 6, 8), fine = pnoise(s, t, 90, 40, 9);
      const worn = wear + 0.2 * Math.max(0, 1 - Math.abs(((s * 2) % 1) - 0.5) * 4) > 0.86;
      a[i] = Math.min(smooth(0, 0.04, t), smooth(1, 0.96, t)) * (worn ? 0.15 : 0.95);
      put(i, worn ? ASP : band ? YEL : BLK, 0.88 + 0.2 * fine);
    });

    // lane dash: off-white thermoplastic, soft rough edges, worn holes (faded ~40-60%)
    const PAINT = hex("#E4E1D8");
    region("dash", (s, t, i) => {
      const e = pnoise(s, t, 64, 4, 10), wear = pnoise(s, t, 40, 3, 11), sp = pnoise(s, t, 300, 20, 12);
      const edge = Math.min(smooth(0.02, 0.05, s), smooth(0.98, 0.95, s), smooth(0.12, 0.2 + 0.08 * e, t), smooth(0.88, 0.8 - 0.08 * e, t));
      a[i] = edge * (0.82 - 0.55 * smooth(0.45, 0.75, wear) - 0.25 * smooth(0.55, 0.8, sp));
      put(i, PAINT, 0.9 + 0.1 * sp);
      h[i] = 0.0008 * edge;
    });

    // sealed cracks: wandering longitudinal crack + branches, a thin dark core in a wider tar over-band
    {
      const [u0, v0, w, hh] = DECAL.crack;
      const x0 = u0 * res, ry0 = H - (v0 + hh) * res, rw = w * res, rh = hh * res;
      const core = new Float32Array(W * H), band = new Float32Array(W * H);
      const stamp = (cx: number, cy: number, rc: number, rb: number, fade: number) => {
        const ext = Math.ceil(rb) + 1;
        for (let dy = -ext; dy <= ext; dy++) for (let dx = -ext; dx <= ext; dx++) {
          const x = Math.floor(cx) + dx, y = Math.floor(cy) + dy;
          if (x < x0 + 2 || x >= x0 + rw - 2 || y < ry0 + 2 || y >= ry0 + rh - 2) continue;
          const d = Math.hypot(dx, dy), i = y * W + x;
          core[i] = Math.max(core[i], smooth(rc + 0.8, rc - 0.2, d) * fade);
          band[i] = Math.max(band[i], smooth(rb, rb * 0.6, d) * fade);
        }
      };
      const walk = (x: number, y: number, ang: number, len: number, rc: number, rb: number, depth: number) => {
        for (let s = 0; s < len; s += 0.6) {
          ang += (R() - 0.5) * 0.18;
          x += Math.cos(ang) * 0.6; y += Math.sin(ang) * 0.6;
          const f = Math.min(1, s / 12, (len - s) / 12);
          stamp(x, y, rc * (0.6 + 0.4 * f), rb, f);
          if (depth < 2 && R() < 0.006) walk(x, y, ang + (R() < 0.5 ? 1 : -1) * (0.6 + R() * 0.8), len * (0.15 + R() * 0.25), rc * 0.7, rb * 0.8, depth + 1);
        }
      };
      // sealed cracks read at 15-30 m: a ~25 mm tar seal band with a soft, lower-contrast core (grey, never black)
      walk(x0 + rw * 0.04, ry0 + rh * 0.5, (R() - 0.5) * 0.2, rw * 0.92, 2.4, 8.5, 0);
      walk(x0 + rw * 0.3, ry0 + rh * 0.25, 0.25, rw * 0.35, 1.8, 6.5, 1);
      region("crack", (_s, _t, i) => {
        a[i] = Math.max(core[i] * 0.55, band[i] * 0.34);
        put(i, core[i] > 0.5 ? hex("#262628") : hex("#2E2E30"));
        h[i] = -0.003 * core[i];
      });
    }

    // wheel-track polish (lighter) and centre oil band (darker): soft across t, periodic along s
    region("track", (s, t, i) => {
      const n = pfbm(s, t, 16, 2, 13);
      // subtle polish: a third of the old contrast, broken up along the length so it never reads as a lane
      const run = smooth(0.25, 0.75, pfbm(s, 0.5, 3, 1, 21));
      a[i] = Math.pow(Math.sin(Math.PI * t), 1.2) * (0.08 + 0.1 * n) * (0.35 + 0.65 * run);
      put(i, hex("#5E5B57"), 0.95 + 0.1 * pnoise(s, t, 120, 8, 14));
    });
    region("oil", (s, t, i) => {
      const n = pfbm(s, t, 12, 2, 15);
      a[i] = Math.pow(Math.sin(Math.PI * t), 1.4) * (0.16 + 0.18 * n) * (0.5 + 0.5 * smooth(0.3, 0.7, pfbm(s, 0.5, 3, 1, 22)));
      put(i, hex("#1E1E20"));
    });

    // road-edge dust and fines against the kerb (t = 0 at the kerb), irregular edge, grit and leaf litter
    const DUST = hex("#A08667"), GRIT = hex("#7A6650"), LEAF = hex("#6E5A36");
    region("dust", (s, t, i) => {
      const e = 0.3 + 0.45 * pfbm(s, 0, 10, 1, 16);
      const fine = pnoise(s, t, 300, 40, 17), sp = pnoise(s, t, 180, 24, 18);
      a[i] = 0.9 * smooth(e, 0, t) * (0.7 + 0.3 * fine) * Math.min(1, smooth(0.995, 0.97, t) + 1);
      let c = lerp3(DUST, GRIT, smooth(0.6, 0.9, sp));
      if (sp > 0.88 && t < e * 0.8) c = LEAF;
      put(i, c, 0.85 + 0.25 * fine);
    });

    // patch seam: a tar line around the patch rim (used as a frame decal around asphalt patches)
    region("patchseam", (s, t, i) => {
      const d = Math.min(s, 1 - s, t, 1 - t);
      a[i] = smooth(0.0, 0.02, d) * smooth(0.07, 0.03, d) * (0.3 + 0.25 * pnoise(s, t, 30, 30, 19));
      put(i, hex("#2A2A2C"));
    });

    // leaf litter (neem / pongamia leaves) under avenue trees
    region("leaves", (s, t, i) => {
      const x = s * 2 - 1, y = t * 2 - 1, rr = Math.hypot(x, y);
      a[i] = 0;
      put(i, LEAF);
      void rr;
    });
    {
      const [u0, v0, w, hh] = DECAL.leaves;
      const x0 = u0 * res, y0 = H - (v0 + hh) * res, rw = w * res;
      const LP = ["#6E5A36", "#8A7440", "#5C6234", "#9A6E3A", "#4E5A30"].map(hex);
      for (let n = 0; n < 1400; n++) {
        const cx = x0 + rw * (0.08 + 0.84 * R()), cy = y0 + rw * (0.08 + 0.84 * R());
        const dx = (cx - x0) / rw * 2 - 1, dy = (cy - y0) / rw * 2 - 1;
        if (dx * dx + dy * dy > 0.85 && R() < 0.8) continue;
        const ang = R() * Math.PI, L = 3 + R() * 5, Wd = 1 + R() * 1.4, col = LP[Math.floor(R() * LP.length)], k = 0.8 + R() * 0.35;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        for (let yy = -L; yy <= L; yy++) for (let xx = -L; xx <= L; xx++) {
          const lx = (xx * ca + yy * sa) / L, ly = (-xx * sa + yy * ca) / Wd;
          if (lx * lx + ly * ly > 1) continue;
          const i = (Math.floor(cy) + yy) * W + Math.floor(cx) + xx;
          a[i] = 0.92; set3(rgb, i, col, k); h[i] = 0.0006;
        }
      }
    }
    void R;
    const tile = DECAL_TILE;
    // colour + alpha only: the decal's own relief is painted in (a normal map would cost another 2.8 MB)
    void h;
    return { color: colorMapA(W, H, rgb, a, tile) };
  };
}

export const GROUND_RECIPES: Record<string, Recipe> = {
  paverGrey: pavers(53, ["#A19D95", "#8F8B83", "#B1ADA4", "#979289"], "#C2B8A3"),
  paverTerracotta: pavers(54, ["#B0623F", "#A45A3E", "#BC7350", "#9A5436"], "#CDBFA6"),
  paverZigzag: zigzag(55),
  grass: grass(61),
  soil: soil(62),
  laterite: laterite(65),
  asphalt: asphalt(63),
  kerb: kerb(64),
  kerbPrecast: kerbUnits(66, false),
  kerbPainted: kerbUnits(67, true),
  roadDecal: roadDecal(68),
};
