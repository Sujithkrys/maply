/**
 * Materials for the neighbourhood context (neighbour houses, compound walls of other lots, vacant plots,
 * the park and the horizon). OWNER: the neighbourhood builder (lib/scene/arch/neighbourhood.ts).
 *
 * Hooks into the material library without touching it:
 *   NEIGHBOURHOOD_IDS      -> appended to MATERIAL_IDS (lib/scene/materials/index.ts)
 *   NEIGHBOURHOOD_DEFS     -> merged into the library's material definitions (use group "site" or "paint")
 *   NEIGHBOURHOOD_RECIPES  -> merged into RECIPES (./textures.ts); recipes are pure maths built with ./texkit.ts
 * Prefer tints of existing library materials ({ id, tint } Mrefs) where a new texture adds nothing.
 * New ids show up in the Studio's Materials data, so name them "<family>.<variant>" (e.g. "paint.distemper").
 *
 *   paint.exterior     weathered exterior emulsion for neighbour houses: same base colour as paint.white (so the
 *                      builder's pastel tints are exact), a little more mottling and soft rain streaks; tinted per
 *                      house (the neighbourhood caps itself at 6 paints + 1 trim)
 *   stone.rubble       random granite rubble masonry with recessed lime-cement joints (others' compound walls)
 *   plastic.tank       ribbed rotomoulded water tank (Sintex): white base, coloured per tank by a vertex tint
 *   backdrop.foliage   far tree-line silhouettes; fog is capped so the strip stays a soft hazed shape
 *   backdrop.tower     distant apartment towers and the water tower: a bay / floor grid, fog capped likewise
 */
import * as THREE from "three";
import { clamp01, colorMap, ctx, fbm, hex, normalMap, rng, roughMap, set3, smooth, type Recipe, type RGB } from "./texkit";
import type { MaterialDef } from "./index";

export const NEIGHBOURHOOD_IDS = ["paint.exterior", "stone.rubble", "plastic.tank", "backdrop.foliage", "backdrop.tower"] as const;
export type NeighbourhoodMaterialId = (typeof NEIGHBOURHOOD_IDS)[number];

/**
 * Far context keeps a little of its own shading however deep the haze: the scene's linear fog is applied as usual
 * (its colour follows the mood) but its factor is capped, so a tree line at 100 m or a tower at 180 m reads as a
 * pale silhouette instead of vanishing into the horizon colour.
 */
function hazeCap(maxFog: number, env: number) {
  return (m: THREE.MeshStandardMaterial) => {
    m.envMapIntensity = env;
    m.side = THREE.DoubleSide;
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace(
        "#include <fog_fragment>",
        /* glsl */ `#ifdef USE_FOG
        #ifdef FOG_EXP2
          float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
        #else
          float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
        #endif
        gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, min( fogFactor, ${maxFog.toFixed(3)} ) );
        #endif`,
      );
    };
    m.customProgramCacheKey = () => `maply-hazecap-${maxFog.toFixed(3)}`;
  };
}

const W = "#FFFFFF";
export const NEIGHBOURHOOD_DEFS: Record<NeighbourhoodMaterialId, MaterialDef> = {
  // base colour = paint.white's, so a tint of target / base lands on the palette colour
  "paint.exterior": { color: "#F2EDE4", rough: 0.92, map: "extWall", nmap: "stipple", nScale: 0.5, group: "paint" },
  "stone.rubble": { color: W, rough: 1, map: "rubble", nScale: 1.1, group: "masonry" },
  // white base: every tank carries its colour as a vertex tint (black, blue, beige; hazed on far roofs)
  "plastic.tank": { color: "#FFFFFF", rough: 0.5, map: "tankRib", nScale: 1, env: 0.8, group: "misc" },
  "backdrop.foliage": { color: "#56683F", rough: 1, group: "site", fx: hazeCap(0.8, 0.2) },
  "backdrop.tower": { color: W, rough: 0.95, map: "towerFacade", group: "site", fx: hazeCap(0.88, 0.3) },
};

/* ---------------- recipes ---------------- */

/** exterior emulsion after a few monsoons: broad mottling, soft vertical rain streaks, a faint fine grain */
function extWall(seed: number): Recipe {
  return (q) => {
    const c = ctx([4, 3], 96, q, seed);
    const { W, H } = c;
    const big = fbm(W, H, 3, 2, 4, seed), streak = fbm(W, H, 26, 2, 3, seed + 7), fine = fbm(W, H, 48, 36, 2, seed + 9);
    const rgb = new Float32Array(W * H * 3);
    for (let i = 0; i < W * H; i++) {
      const y = Math.floor(i / W) / H; // 0 = top of the tile
      // streaks are strongest just below the tile's top (under slab edges / chajjas when floors line up)
      const s = smooth(0.55, 0.85, streak[i]) * (0.6 + 0.4 * (1 - y));
      const v = 1 - 0.07 * big[i] - 0.06 * s - 0.03 * fine[i];
      set3(rgb, i, [v, v * 0.995, v * 0.985]);
    }
    return { color: colorMap(W, H, rgb, c.tile) };
  };
}

/** random rubble: Worley cells (wrapping) = stones; F2 - F1 below a width = mortar; stones domed, joints recessed */
function rubble(seed: number): Recipe {
  return (q) => {
    const c = ctx([1.2, 1.2], 213, q, seed);
    const { W, H, res } = c;
    const R = rng(seed);
    const n = 34;
    const px = new Float32Array(n), py = new Float32Array(n), col: RGB[] = [];
    const PAL = ["#8E8580", "#A1978C", "#77716C", "#9C8B80", "#B3A799", "#6E6863", "#A08F86"].map(hex);
    for (let i = 0; i < n; i++) { px[i] = R() * W; py[i] = R() * H * 0.98; col.push(PAL[Math.floor(R() * PAL.length)]); }
    // stones are flatter than tall (laid in rough courses): squash the y distance
    const sq = 1.55;
    const speck = fbm(W, H, 90, 90, 2, seed + 3), mott = fbm(W, H, 8, 8, 3, seed + 4);
    const MORTAR = hex("#B8B0A3");
    const rgb = new Float32Array(W * H * 3), h = new Float32Array(W * H), r = new Float32Array(W * H);
    const jw = 0.012 * res;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let d1 = 1e9, d2 = 1e9, k1 = 0;
      for (let s = 0; s < n; s++) {
        let dx = Math.abs(x - px[s]); if (dx > W / 2) dx = W - dx;
        let dy = Math.abs(y - py[s]); if (dy > H / 2) dy = H - dy;
        const d = Math.sqrt(dx * dx + dy * dy * sq * sq);
        if (d < d1) { d2 = d1; d1 = d; k1 = s; } else if (d < d2) d2 = d;
      }
      const e = (d2 - d1) * 0.5; // px from the joint centre line
      const i = y * W + x;
      if (e < jw) {
        set3(rgb, i, MORTAR, 0.86 + 0.18 * speck[i]);
        h[i] = -0.006; r[i] = 0.98;
        continue;
      }
      const dome = smooth(jw, jw + 0.05 * res, e);
      set3(rgb, i, col[k1], (0.84 + 0.16 * dome) * (0.9 + 0.14 * mott[i]) * (0.92 + 0.16 * speck[i]));
      h[i] = dome * 0.012 + speck[i] * 0.0012;
      r[i] = 0.78 + 0.12 * speck[i];
    }
    return { color: colorMap(W, H, rgb, c.tile), normal: normalMap(W, H, h, res, c.tile), rough: roughMap(W, H, r, c.tile) };
  };
}

/** water tank ribs: horizontal corrugations every 0.16 m (normal + a slightly lighter crest) */
function tankRib(seed: number): Recipe {
  return (q) => {
    const c = ctx([0.4, 0.32], 160, q, seed);
    const { W, H, res } = c;
    const rgb = new Float32Array(W * H * 3), h = new Float32Array(W * H), r = new Float32Array(W * H);
    const grain = fbm(W, H, 20, 16, 2, seed);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const t = ((y + 0.5) / H) * 2; // two ribs per tile
      const f = t - Math.floor(t);
      const rib = Math.pow(Math.sin(f * Math.PI), 6);
      h[i] = rib * 0.006;
      set3(rgb, i, [1, 1, 1], 0.92 + 0.12 * rib + 0.04 * grain[i]);
      r[i] = 0.55 - 0.1 * rib;
    }
    return { color: colorMap(W, H, rgb, c.tile), normal: normalMap(W, H, h, res, c.tile), rough: roughMap(W, H, r, c.tile) };
  };
}

/** distant apartment facade: 3.0 m floors, 3.6 m bays; dark window bands, pale slab edges, a few lit-looking warm panes */
function towerFacade(seed: number): Recipe {
  return (q) => {
    const c = ctx([7.2, 6], 40, q, seed);
    const { W, H } = c;
    const R = rng(seed);
    const rgb = new Float32Array(W * H * 3);
    const BASE = hex("#DAD3C6"), WIN = hex("#59626A"), SLAB = hex("#EEE9E0"), WARM = hex("#8A7E70");
    const bays = 2, floors = 2;
    const pick = Array.from({ length: bays * floors }, () => R());
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const fy = ((y + 0.5) / H) * floors, fx = ((x + 0.5) / W) * bays;
      const ly = fy - Math.floor(fy), lx = fx - Math.floor(fx);
      const cell = Math.floor(fy) * bays + Math.floor(fx);
      let col = BASE;
      if (ly < 0.07) col = SLAB;
      else if (ly > 0.3 && ly < 0.78 && lx > 0.14 && lx < 0.86) col = pick[cell] < 0.22 ? WARM : WIN;
      set3(rgb, i, col, 0.97 + 0.06 * clamp01(R() - 0.5));
    }
    return { color: colorMap(W, H, rgb, c.tile) };
  };
}

export const NEIGHBOURHOOD_RECIPES: Record<string, Recipe> = {
  extWall: extWall(301),
  rubble: rubble(302),
  tankRib: tankRib(303),
  towerFacade: towerFacade(304),
};
