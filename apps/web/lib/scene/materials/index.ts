/**
 * Material library (docs/product/3d-quality-spec.md §3). STABLE API used by every builder:
 *   material(id, { world: [w, h] })   -> cached THREE.Material with procedural PBR maps
 *   finishPack(id)                    -> slot -> MaterialId
 *   slotMaterial(doc, slot, opts)     -> the material for a finish slot of a scene document
 *
 * Textures are procedural (./textures.ts), generated lazily on first use, shared between
 * materials and cached. Each map is authored in real-world metres, so:
 *   - material(id) with no repeat/world is "metric": it expects UVs in metres. The studio render
 *     pipeline (applyMetricUV / mergeStatic in ./uv.ts) writes such UVs for every mesh, so tiles,
 *     bricks and planks come out real-size on any box, extrusion or merged geometry.
 *   - material(id, { world: [w, h] }) expects ordinary 0..1 UVs over a w x h metre surface.
 * Builders can use either; inside the studio pipeline both end up real-scale.
 */
import * as THREE from "three";
import { RECIPES, type MapData, type TexSet } from "./textures";
import { GROUND_DEFS, GROUND_IDS } from "./ground";
import { NEIGHBOURHOOD_DEFS, NEIGHBOURHOOD_IDS } from "./neighbourhood";
import { VEGETATION_DEFS, VEGETATION_IDS } from "../vegetation/materials";
import type { SceneDoc } from "@/lib/scene/types";
import { templateById } from "@/lib/scene/templates";

export const MATERIAL_IDS = [
  "paint.white", "paint.warmWhite", "paint.greige", "paint.terracotta", "paint.sage", "paint.charcoal",
  "plaster.texture", "concrete.exposed", "brick.red", "stone.sandstone", "stone.granite.black", "stone.kota",
  "wood.teak", "wood.walnut", "wood.oak.light", "wood.cladding.slats",
  "metal.black", "metal.brushed", "metal.bronze", "glass.clear", "glass.tinted", "glass.frosted",
  "tile.vitrified.600", "tile.vitrified.800", "tile.marble.statuario", "tile.marble.beige", "tile.antiskid.300", "tile.wall.subway", "tile.wall.large",
  "floor.wood.planks", "floor.terrazzo", "roof.mangalore", "roof.membrane",
  // ground surfaces (./ground.ts, owned by the street builder): pavers, lawn, soil, asphalt, kerb
  ...GROUND_IDS,
  "water.pool",
  "fabric.linen.beige", "fabric.linen.grey", "fabric.velvet.green", "fabric.velvet.blue", "leather.tan", "rug.wool",
  "quartz.white", "quartz.black", "ceramic.white", "chrome", "brass", "led.warm", "leaf.green", "bark",
  // additions (render lead): window glass glows warm at night; neutral massing for context buildings
  "glass.window", "paint.massing",
  // environment hooks: neighbourhood (./neighbourhood.ts) and vegetation (lib/scene/vegetation/materials.ts)
  ...NEIGHBOURHOOD_IDS, ...VEGETATION_IDS,
] as const;
export type MaterialId = (typeof MATERIAL_IDS)[number];

export interface MaterialOpts {
  /** explicit texture repeat (multiplies the material's real-scale repeat; expects 0..1 UVs) */
  repeat?: [number, number];
  /** surface size in metres (u, v): repeat is derived from the material's real tile size (expects 0..1 UVs) */
  world?: [number, number];
  /** multiply base colour (e.g. finish variations) */
  tint?: string;
  /** kept for API compatibility; quality is switched globally with setRenderTier() */
  tier?: "lite" | "standard" | "hd";
  /** multiply by the geometry's (linear) vertex colour: one material for many tints (lib/scene/arch/kit.ts) */
  vertexColors?: boolean;
}

type Kind = "std" | "glass" | "water" | "led" | "physical";
/** a library material definition (exported for the ground / neighbourhood / vegetation hooks) */
export interface MaterialDef {
  color: string; rough: number; metal?: number;
  /** colour / variation recipe (its normal + roughness maps are used too unless overridden) */
  map?: string; nmap?: string; rmap?: string;
  nScale?: number; kind?: Kind; opacity?: number; env?: number;
  /** glass: index of refraction (higher = more reflective coated glass); only clear/frosted transmit in HD */
  ior?: number;
  clearcoat?: number; clearcoatRough?: number; sheen?: string; sheenRough?: number; aniso?: number; emissive?: string; emissiveI?: number;
  /** optional post-build hook (shader patches such as world-space ground variation, decal blending); additive, street builder */
  fx?: (m: THREE.MeshStandardMaterial) => void;
  /** label group for the Materials panel */
  group: "paint" | "masonry" | "wood" | "metal" | "glass" | "tile" | "floor" | "roof" | "site" | "fabric" | "misc";
}

const W = "#FFFFFF";
/*
 * Albedo calibration (art direction §4; linear reflectance = colour x texture mean):
 *   warm white paint ~0.76 (never pure white), plaster ~0.8, concrete ~0.4, asphalt ~0.06,
 *   lawn ~0.2 rich but muted green (low chroma: photographic, never neon), teak a warm mid-brown.
 */
type Def = MaterialDef;
const DEFS: Record<MaterialId, Def> = {
  ...GROUND_DEFS,
  ...NEIGHBOURHOOD_DEFS,
  ...VEGETATION_DEFS,
  "paint.white": { color: "#F2EDE4", rough: 0.88, map: "wallVar", nmap: "stipple", nScale: 0.6, group: "paint" },
  "paint.warmWhite": { color: "#EFE2CE", rough: 0.88, map: "wallVar", nmap: "stipple", nScale: 0.6, group: "paint" },
  "paint.greige": { color: "#CBC2B4", rough: 0.88, map: "wallVar", nmap: "stipple", nScale: 0.6, group: "paint" },
  "paint.terracotta": { color: "#B8664A", rough: 0.9, map: "wallVar", nmap: "stipple", nScale: 0.6, group: "paint" },
  "paint.sage": { color: "#A6B197", rough: 0.9, map: "wallVar", nmap: "stipple", nScale: 0.6, group: "paint" },
  "paint.charcoal": { color: "#3F3F41", rough: 0.85, map: "wallVar", nmap: "stipple", nScale: 0.6, group: "paint" },
  "paint.massing": { color: "#E4DACA", rough: 0.95, map: "wallVar", group: "paint" },
  "plaster.texture": { color: "#E8E1D5", rough: 0.95, map: "plasterVar", nmap: "plaster", nScale: 1, group: "masonry" },
  "concrete.exposed": { color: W, rough: 1, map: "concrete", group: "masonry" },
  "brick.red": { color: W, rough: 1, map: "brick", nScale: 1.2, group: "masonry" },
  "stone.sandstone": { color: W, rough: 1, map: "sandstone", nScale: 1.2, group: "masonry" },
  "stone.granite.black": { color: W, rough: 1, map: "granite", kind: "physical", clearcoat: 0.4, clearcoatRough: 0.15, group: "masonry" },
  "stone.kota": { color: W, rough: 1, map: "kota", group: "floor" },
  "wood.teak": { color: W, rough: 1, map: "teak", nScale: 0.6, group: "wood" },
  "wood.walnut": { color: W, rough: 1, map: "walnut", nScale: 0.6, group: "wood" },
  "wood.oak.light": { color: W, rough: 1, map: "oak", nScale: 0.6, group: "wood" },
  "wood.cladding.slats": { color: W, rough: 1, map: "slats", group: "wood" },
  "metal.black": { color: "#202123", rough: 0.42, metal: 0.15, nmap: "powder", nScale: 0.5, group: "metal" },
  "metal.brushed": { color: "#C3C5C7", rough: 1, metal: 1, nmap: "brushed", rmap: "brushed", kind: "physical", aniso: 0.6, group: "metal" },
  "metal.bronze": { color: "#7E5B39", rough: 1, metal: 1, nmap: "brushed", rmap: "brushed", kind: "physical", aniso: 0.5, group: "metal" },
  "glass.clear": { color: "#D6E2E5", rough: 0.03, kind: "glass", opacity: 0.22, env: 1.6, group: "glass" },
  "glass.tinted": { color: "#61798A", rough: 0.03, kind: "glass", opacity: 0.6, env: 2.2, ior: 2.0, group: "glass" },
  "glass.frosted": { color: "#E8EDEE", rough: 0.45, kind: "glass", opacity: 0.78, env: 1, group: "glass" },
  "glass.window": { color: "#55707E", rough: 0.03, kind: "glass", opacity: 0.66, env: 2.2, ior: 2.0, group: "glass" },
  "tile.vitrified.600": { color: W, rough: 1, map: "vit600", group: "tile" },
  "tile.vitrified.800": { color: W, rough: 1, map: "vit800", group: "tile" },
  "tile.marble.statuario": { color: W, rough: 1, map: "statuario", kind: "physical", clearcoat: 0.25, clearcoatRough: 0.08, group: "tile" },
  "tile.marble.beige": { color: W, rough: 1, map: "marbleBeige", kind: "physical", clearcoat: 0.2, clearcoatRough: 0.1, group: "tile" },
  "tile.antiskid.300": { color: W, rough: 1, map: "antiskid", group: "tile" },
  "tile.wall.subway": { color: W, rough: 1, map: "subway", nScale: 1.4, group: "tile" },
  "tile.wall.large": { color: W, rough: 1, map: "wallLarge", group: "tile" },
  "floor.wood.planks": { color: W, rough: 1, map: "planks", group: "floor" },
  "floor.terrazzo": { color: W, rough: 1, map: "terrazzo", nmap: "stipple", nScale: 0.3, group: "floor" },
  "roof.mangalore": { color: W, rough: 1, map: "mangalore", nScale: 1.2, group: "roof" },
  "roof.membrane": { color: "#BEB5A7", rough: 0.92, map: "membrane", group: "roof" },
  "water.pool": { color: "#3E93A6", rough: 0.03, nmap: "water", nScale: 0.35, kind: "water", opacity: 0.82, env: 1.5, group: "site" },
  "fabric.linen.beige": { color: "#CDBFA8", rough: 0.95, map: "linen", kind: "physical", sheen: "#E8DFCF", sheenRough: 0.7, group: "fabric" },
  "fabric.linen.grey": { color: "#9C9A96", rough: 0.95, map: "linen", kind: "physical", sheen: "#C8C6C2", sheenRough: 0.7, group: "fabric" },
  "fabric.velvet.green": { color: "#34503E", rough: 0.85, map: "velvet", kind: "physical", sheen: "#7FA58A", sheenRough: 0.4, group: "fabric" },
  "fabric.velvet.blue": { color: "#283F5A", rough: 0.85, map: "velvet", kind: "physical", sheen: "#7A93B8", sheenRough: 0.4, group: "fabric" },
  "leather.tan": { color: "#A06E46", rough: 1, map: "leather", nScale: 0.7, group: "fabric" },
  "rug.wool": { color: "#CBBBA2", rough: 1, map: "wool", group: "fabric" },
  "quartz.white": { color: W, rough: 0.16, map: "quartzWhite", kind: "physical", clearcoat: 0.3, clearcoatRough: 0.1, group: "misc" },
  "quartz.black": { color: W, rough: 0.16, map: "quartzBlack", kind: "physical", clearcoat: 0.3, clearcoatRough: 0.1, group: "misc" },
  "ceramic.white": { color: "#F5F5F3", rough: 0.1, kind: "physical", clearcoat: 0.6, clearcoatRough: 0.05, group: "misc" },
  chrome: { color: "#E2E4E6", rough: 0.06, metal: 1, group: "metal" },
  brass: { color: "#C49B4C", rough: 0.28, metal: 1, group: "metal" },
  "led.warm": { color: "#FFE6BC", rough: 0.5, kind: "led", emissive: "#FFC27A", emissiveI: 2.2, group: "misc" },
  "leaf.green": { color: "#557A40", rough: 0.65, map: "leaf", group: "misc" },
  bark: { color: W, rough: 0.95, map: "bark", group: "misc" },
};

/* ---------------- textures (lazy, shared, cached) ---------------- */
const texCache = new Map<string, THREE.Texture | null>();
let maxAniso = 8;
/** called by the canvas once the renderer exists */
export function setMaxAnisotropy(n: number) { maxAniso = Math.max(1, Math.min(8, n)); }

function mapsOf(recipe: string, q = 1): TexSet {
  return RECIPES[recipe](q);
}
const setCache = new Map<string, TexSet>();
/** lite: the environment's half-resolution build (1/4 of the bytes and of the CPU time) */
function getSet(recipe: string, lite = false) {
  const key = lite ? `${recipe}:L` : recipe;
  let s = setCache.get(key);
  if (!s) { s = mapsOf(recipe, lite ? 0.5 : 1); setCache.set(key, s); }
  return s;
}
/** environment surfaces (street, ground, neighbours): Lite builds them at half resolution without normal maps */
const ENV_IDS: ReadonlySet<string> = new Set<string>([...GROUND_IDS, ...NEIGHBOURHOOD_IDS]);
const liteEnv = (id: MaterialId) => tier === "lite" && ENV_IDS.has(id);
function half(m: MapData): MapData {
  const w = Math.max(4, m.w >> 1), h = Math.max(4, m.h >> 1);
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4;
    for (let c = 0; c < 4; c++) {
      const a = ((2 * y) * m.w + 2 * x) * 4 + c, b = a + 4, e = a + m.w * 4, f = e + 4;
      d[o + c] = (m.data[a] + m.data[b] + m.data[e] + m.data[f]) / 4;
    }
  }
  return { w, h, data: d, tile: m.tile };
}
function toTexture(m: MapData, srgb: boolean) {
  const cv = document.createElement("canvas");
  cv.width = m.w; cv.height = m.h;
  cv.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(m.data), m.w, m.h), 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = maxAniso;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.repeat.set(1 / m.tile[0], 1 / m.tile[1]);
  t.userData.tile = m.tile;
  t.userData.bytes = Math.round(m.w * m.h * 4 * 1.34);
  return t;
}
/** base (metric) texture for recipe + channel; null when the recipe has no such map */
function tex(recipe: string, ch: "color" | "normal" | "rough", lite = false): THREE.Texture | null {
  const sfx = lite ? ":L" : "";
  const key = `${recipe}:${ch}${sfx}`;
  if (texCache.has(key)) return texCache.get(key)!;
  // Lite environment: no normal maps (flat ground and far facades read the same at phone size)
  if (lite && ch === "normal") { texCache.set(key, null); return null; }
  const s = getSet(recipe, lite);
  const m = s[ch];
  // roughness carries no fine detail worth the memory: half resolution (1/4 of the bytes)
  const t = m ? toTexture(ch === "rough" ? half(m) : m, ch === "color") : null;
  texCache.set(key, t);
  // all channels of this recipe created? drop the CPU copy
  if (["color", "normal", "rough"].every((c) => texCache.has(`${recipe}:${c}${sfx}`))) setCache.delete(lite ? `${recipe}:L` : recipe);
  return t;
}
function variant(base: THREE.Texture, rep: [number, number]) {
  const t = base.clone();
  const tile = base.userData.tile as [number, number];
  t.repeat.set(rep[0] / tile[0], rep[1] / tile[1]);
  t.userData = { ...base.userData, variantOf: base.uuid };
  return t;
}

/** textures made outside the recipe cache (vegetation atlas, canvas signage): bytes by key, for the budget report */
const extraTex = new Map<string, number>();
export function noteTexture(key: string, bytes: number) { extraTex.set(key, bytes); }
/** per-texture memory report (MB), largest first: for perf reviews */
export function textureReport() {
  return [...[...texCache.entries()].filter(([, t]) => t).map(([k, t]) => [k, t!.userData.bytes as number] as const), ...extraTex.entries()]
    .map(([k, b]) => ({ k, mb: Math.round((b / 1048576) * 100) / 100 })).sort((a, b) => b.mb - a.mb);
}
/** approximate GPU memory of all textures created so far (MB) */
export function textureMemoryMB() {
  let b = 0;
  for (const t of texCache.values()) if (t) b += t.userData.bytes as number;
  for (const v of extraTex.values()) b += v;
  return Math.round((b / 1048576) * 10) / 10;
}

/* ---------------- materials ---------------- */
let tier: "lite" | "standard" | "hd" = "standard";
let night = 0;
const all = new Map<string, THREE.Material>();
const byId = new Map<MaterialId, THREE.Material[]>();

function applyGlass(m: THREE.MeshPhysicalMaterial, d: Def) {
  // only see-through glass (railings, partitions) transmits in HD; window glass stays reflective
  // (a transmissive window just shows the dark, unfurnished inside of the house)
  const hd = tier === "hd" && d.kind === "glass" && !d.ior;
  const glow = d.kind === "glass" && night > 0 ? night : 0;
  // railings (clear glass) stay dark at night; window / tinted / frosted glass glows warm from inside
  const winGlow = m.userData.id === "glass.window" ? 1 : m.userData.id === "glass.tinted" ? 0.6 : m.userData.id === "glass.frosted" ? 0.8 : 0;
  m.transmission = hd ? 1 : 0;
  m.thickness = hd ? 0.012 : 0;
  m.ior = d.ior ?? 1.5;
  m.transparent = !hd;
  m.opacity = hd ? 1 : Math.min(1, (d.opacity ?? 0.3) + glow * winGlow * 0.35);
  m.depthWrite = hd;
  m.emissive.set(glow ? "#FFC98A" : "#000000");
  m.emissiveIntensity = glow * winGlow * 1.6;
  NIGHT_U.value = night;
  m.color.set(d.color);
  if (hd) m.color.lerp(new THREE.Color("#FFFFFF"), d.opacity !== undefined && d.opacity > 0.5 ? 0.2 : 0.7);
  m.needsUpdate = true;
}

/** night 0..1 shared by every glass shader (one uniform object, updated in place) */
const NIGHT_U = { value: 0 };

/**
 * Lit windows (night): each pane carries an optional per-vertex mpWin = (brightness, warmth, curtain), written
 * by the night scan (lib/scene/nightLights.ts). Panes vary in brightness (some dark, a few bright), colour
 * temperature (~2700-3500K) and a few show drawn curtains (soft vertical folds). A lit pane turns nearly
 * opaque so it reads as a glowing room, not a see-through hole; panes without the attribute keep the
 * plain warm glow (flats, library glass).
 */
function windowGlass(m: THREE.Material) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.mpNight = NIGHT_U;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>
      attribute vec3 mpWin;
      varying vec3 vMpWin;
      varying vec3 vMpW;`)
      .replace("#include <project_vertex>", `#include <project_vertex>
      vMpWin = mpWin;
      vMpW = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
      uniform float mpNight;
      varying vec3 vMpWin;
      varying vec3 vMpW;
      float mpH(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float mpN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mpH(i), mpH(i + vec2(1.0, 0.0)), f.x), mix(mpH(i + vec2(0.0, 1.0)), mpH(i + vec2(1.0, 1.0)), f.x), f.y); }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      // assigned panes carry z = 0.25 (open) or 0.75 (curtains); anything else = no data
      float mpHas = step(0.1, vMpWin.z) * step(vMpWin.z, 0.9) * step(0.0001, vMpWin.x);
      float mpLit = 1.0;
      if (mpHas > 0.5) {
        mpLit = vMpWin.x;
        // colour temperature: amber 2700K .. soft 3500K (relative to the base warm glow)
        totalEmissiveRadiance *= mix(vec3(1.06, 0.9, 0.72), vec3(0.97, 1.04, 1.16), vMpWin.y) * mpLit;
        // the room behind: a lamp hot-spot and darker corners, from a slow world-space noise
        float along = vMpW.x + vMpW.z;
        totalEmissiveRadiance *= 0.78 + 0.42 * mpN(vec2(along * 0.9, vMpW.y * 1.3));
        // drawn curtains: soft vertical folds, a little dimmer and warmer
        if (vMpWin.z > 0.5) totalEmissiveRadiance *= vec3(1.0, 0.9, 0.78) * (0.62 + 0.3 * pow(0.5 + 0.5 * sin(along * 26.0 + mpH(floor(vMpW.yy)) * 6.0), 2.0));
      }`)
      .replace("#include <opaque_fragment>", `#include <opaque_fragment>
      #ifndef USE_TRANSMISSION
      float maplyF = pow( 1.0 - saturate( abs( dot( normal, normalize( vViewPosition ) ) ) ), 4.0 );
      gl_FragColor.a = mix( gl_FragColor.a, 1.0, maplyF * 0.85 );
      // lit panes read as glowing rooms (nearly opaque); dark panes stay reflective glass
      gl_FragColor.a = mix( gl_FragColor.a, 0.94, mpHas * smoothstep(0.3, 0.85, mpNight) * smoothstep(0.08, 0.5, mpLit) * step(0.001, dot(totalEmissiveRadiance, vec3(1.0))) );
      #endif`);
  };
  m.customProgramCacheKey = () => "maply-glass-win";
  // geometry without the attribute reads (0, 0, 0) = "no data" (three sets this generic value per draw)
  (m as THREE.Material & { defaultAttributeValues?: Record<string, number[]> }).defaultAttributeValues = { mpWin: [0, 0, 0] };
}

/** Fresnel: glass gets more opaque (= reflective) at grazing angles, so facades read as glass, not holes */
function fresnelAlpha(m: THREE.Material) {
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      "#include <opaque_fragment>",
      `#include <opaque_fragment>
      #ifndef USE_TRANSMISSION
      float maplyF = pow( 1.0 - saturate( abs( dot( normal, normalize( vViewPosition ) ) ) ), 4.0 );
      gl_FragColor.a = mix( gl_FragColor.a, 1.0, maplyF * 0.85 );
      #endif`,
    );
  };
  m.customProgramCacheKey = () => "maply-glass";
}

function build(id: MaterialId, rep: [number, number] | null, tint?: string, lite = false): THREE.Material {
  const d = DEFS[id];
  const color = new THREE.Color(d.color);
  if (tint) color.multiply(new THREE.Color(tint));
  const pick = (recipe: string | undefined, ch: "color" | "normal" | "rough") => {
    if (!recipe) return null;
    const b = tex(recipe, ch, lite);
    return b && rep ? variant(b, rep) : b;
  };
  const map = pick(d.map, "color");
  const normalMap = pick(d.nmap ?? d.map, "normal");
  const roughnessMap = pick(d.rmap ?? d.map, "rough");
  const common = {
    color, roughness: roughnessMap ? Math.max(d.rough, 0.001) : d.rough, metalness: d.metal ?? 0,
    map, normalMap, roughnessMap,
    normalScale: new THREE.Vector2(d.nScale ?? 1, d.nScale ?? 1),
    envMapIntensity: d.env ?? 1,
  };
  let m: THREE.MeshStandardMaterial;
  if (d.kind === "glass" || d.kind === "water" || d.kind === "physical") {
    const p = new THREE.MeshPhysicalMaterial({ ...common, side: d.kind === "glass" ? THREE.DoubleSide : THREE.FrontSide });
    if (d.clearcoat) { p.clearcoat = d.clearcoat; p.clearcoatRoughness = d.clearcoatRough ?? 0.1; }
    if (d.sheen) { p.sheen = 1; p.sheenColor.set(d.sheen); p.sheenRoughness = d.sheenRough ?? 0.5; }
    if (d.aniso) { p.anisotropy = d.aniso; }
    if (d.kind === "glass") { p.userData.id = id; windowGlass(p); applyGlass(p, d); }
    if (d.kind === "water") { p.transparent = true; p.opacity = d.opacity ?? 0.8; p.depthWrite = false; fresnelAlpha(p); }
    m = p;
  } else {
    m = new THREE.MeshStandardMaterial(common);
    if (d.kind === "led") { m.emissive.set(d.emissive ?? "#FFC27A"); m.emissiveIntensity = d.emissiveI ?? 2; }
  }
  if (normalMap && d.kind === "glass") m.normalMap = null;
  d.fx?.(m); // environment hook (MaterialDef.fx), e.g. lib/scene/materials/ground.ts
  m.name = id;
  m.userData.lib = id;
  m.userData.metric = !rep;
  return m;
}

export function material(id: MaterialId, opts: MaterialOpts = {}): THREE.Material {
  if (!DEFS[id]) id = "paint.white";
  let rep: [number, number] | null = null;
  if (opts.world || opts.repeat) {
    const w = opts.world ?? [1, 1], r = opts.repeat ?? [1, 1];
    rep = [Math.round(w[0] * r[0] * 20) / 20 || 1, Math.round(w[1] * r[1] * 20) / 20 || 1];
  }
  const lite = liteEnv(id);
  const key = `${id}|${opts.tint ?? ""}|${rep ? rep.join("x") : "m"}${opts.vertexColors ? "|vc" : ""}${lite ? "|L" : ""}`;
  let m = all.get(key);
  if (!m) {
    m = build(id, rep, opts.tint, lite);
    if (opts.vertexColors) { m.vertexColors = true; m.userData.vertexColors = true; }
    if (rep) m.userData.metricTwin = material(id, { tint: opts.tint, vertexColors: opts.vertexColors });
    all.set(key, m);
    const list = byId.get(id) ?? [];
    list.push(m);
    byId.set(id, list);
  }
  return m;
}

/** the metric (real-scale UV) version of a library material, or the material itself */
export function metricTwin(m: THREE.Material): THREE.Material {
  return (m.userData.metricTwin as THREE.Material | undefined) ?? m;
}
export function isLibraryMaterial(m: THREE.Material) { return !!m.userData.lib; }
export function isMetric(m: THREE.Material) { return m.userData.lib && m.userData.metric === true; }

/**
 * Global render state for the cached materials:
 *  - tier "hd" turns glass into real transmissive glass (Render HD only)
 *  - night 0..1 makes window glass and LEDs glow warm
 */
/** current global render state (tier, night 0..1): read by the post pipeline each frame */
export function renderState() { return { tier, night }; }

export function setRenderState(s: { tier?: "lite" | "standard" | "hd"; night?: number }) {
  const t = s.tier ?? tier, n = Math.round((s.night ?? night) * 20) / 20;
  if (t === tier && n === night) return;
  tier = t; night = n;
  for (const [id, list] of byId) {
    const d = DEFS[id];
    for (const m of list) {
      if (d.kind === "glass") applyGlass(m as THREE.MeshPhysicalMaterial, d);
      else if (d.kind === "led") (m as THREE.MeshStandardMaterial).emissiveIntensity = (d.emissiveI ?? 2) * (1 + night * 0.8);
    }
  }
}

/* ---------------- finish packs ---------------- */
export type FinishSlot = "wall" | "accentWall" | "roof" | "floor" | "frame" | "door" | "railing" | "cladding";
export const FINISH_SLOTS: FinishSlot[] = ["wall", "accentWall", "cladding", "roof", "floor", "frame", "door", "railing"];
export const FINISH_PACKS = ["contemporary", "warmEarthy", "monochromeLuxe", "keralaTraditional", "japandi"] as const;
export type FinishPackId = (typeof FINISH_PACKS)[number];

const PACKS: Record<FinishPackId, Record<FinishSlot, MaterialId>> = {
  contemporary: { wall: "paint.white", accentWall: "wood.cladding.slats", roof: "roof.membrane", floor: "tile.vitrified.800", frame: "metal.black", door: "wood.teak", railing: "glass.clear", cladding: "wood.cladding.slats" },
  warmEarthy: { wall: "paint.warmWhite", accentWall: "stone.sandstone", roof: "roof.mangalore", floor: "floor.terrazzo", frame: "wood.teak", door: "wood.teak", railing: "metal.black", cladding: "brick.red" },
  monochromeLuxe: { wall: "paint.greige", accentWall: "stone.granite.black", roof: "roof.membrane", floor: "tile.marble.statuario", frame: "metal.bronze", door: "wood.walnut", railing: "glass.tinted", cladding: "concrete.exposed" },
  keralaTraditional: { wall: "paint.white", accentWall: "wood.teak", roof: "roof.mangalore", floor: "stone.kota", frame: "wood.teak", door: "wood.teak", railing: "wood.teak", cladding: "stone.sandstone" },
  japandi: { wall: "paint.warmWhite", accentWall: "wood.oak.light", roof: "roof.membrane", floor: "floor.wood.planks", frame: "wood.oak.light", door: "wood.oak.light", railing: "metal.black", cladding: "wood.oak.light" },
};

export function finishPack(id: FinishPackId): Record<FinishSlot, MaterialId> {
  return PACKS[id] ?? PACKS.contemporary;
}
export const isFinishPack = (v: unknown): v is FinishPackId => typeof v === "string" && (FINISH_PACKS as readonly string[]).includes(v);

/** Materials the Materials panel offers for each slot (per-slot overrides). */
export const SLOT_CHOICES: Record<FinishSlot, MaterialId[]> = {
  wall: ["paint.white", "paint.warmWhite", "paint.greige", "paint.sage", "paint.terracotta", "paint.charcoal", "plaster.texture", "concrete.exposed"],
  accentWall: ["wood.cladding.slats", "stone.sandstone", "brick.red", "stone.granite.black", "concrete.exposed", "wood.teak", "wood.oak.light", "paint.charcoal"],
  cladding: ["wood.cladding.slats", "brick.red", "stone.sandstone", "concrete.exposed", "wood.oak.light", "stone.granite.black"],
  roof: ["roof.membrane", "roof.mangalore", "concrete.exposed"],
  floor: ["tile.vitrified.800", "tile.vitrified.600", "tile.marble.statuario", "tile.marble.beige", "floor.wood.planks", "floor.terrazzo", "stone.kota", "paver.grey"],
  frame: ["metal.black", "metal.bronze", "metal.brushed", "wood.teak", "wood.oak.light"],
  door: ["wood.teak", "wood.walnut", "wood.oak.light", "paint.charcoal", "metal.black"],
  railing: ["glass.clear", "glass.tinted", "metal.black", "metal.brushed", "wood.teak"],
};

/** legacy colour slots in SceneDoc.materials -> finish slot */
const LEGACY: Partial<Record<FinishSlot, keyof SceneDoc["materials"]>> = { wall: "wall", floor: "floor", roof: "roof", door: "accent" };

/** sRGB colour of a material (for swatches and nearest-match) */
export function materialColor(id: MaterialId): string {
  return SWATCH_HEX[id] ?? DEFS[id].color;
}
const SWATCH_HEX: Partial<Record<MaterialId, string>> = {
  "concrete.exposed": "#A9A6A0", "brick.red": "#A4523A", "stone.sandstone": "#CDB58C", "stone.granite.black": "#26272A", "stone.kota": "#8C998D",
  "wood.teak": "#8A5A33", "wood.walnut": "#523726", "wood.oak.light": "#C9A77C", "wood.cladding.slats": "#9C6B42",
  "tile.vitrified.600": "#E7E1D6", "tile.vitrified.800": "#DCD4C6", "tile.marble.statuario": "#EFEDEA", "tile.marble.beige": "#DCCBB0", "tile.antiskid.300": "#BDB7AC",
  "tile.wall.subway": "#F3F1EC", "tile.wall.large": "#D9D4CB", "floor.wood.planks": "#B48A5E", "floor.terrazzo": "#D5CEC2", "roof.mangalore": "#A4502F",
  "paver.grey": "#9A968E", "paver.terracotta": "#B7744F", "grass.lawn": "#6A8550", soil: "#8B6E4E", asphalt: "#45464A", "quartz.white": "#ECEAE6", "quartz.black": "#222224", bark: "#5B4636",
};

function dist(a: string, b: string) {
  const A = new THREE.Color(a), B = new THREE.Color(b);
  return (A.r - B.r) ** 2 * 0.3 + (A.g - B.g) ** 2 * 0.59 + (A.b - B.b) ** 2 * 0.11;
}

/** which MaterialId a finish slot resolves to for a document (override > legacy colour > pack) */
export function slotMaterialId(doc: Pick<SceneDoc, "finish" | "slots" | "materials" | "template">, slot: FinishSlot, legacyDefault: SceneDoc["materials"] | undefined = legacyDefaults(doc.template)): MaterialId {
  const o = doc.slots?.[slot];
  if (o && DEFS[o as MaterialId]) return o as MaterialId;
  const packId = PACKS[doc.finish ?? "contemporary"][slot];
  const leg = LEGACY[slot];
  const hexv = leg ? doc.materials?.[leg] : undefined;
  // a legacy colour that differs from the template default is a user / AI choice: honour it
  if (leg && hexv && legacyDefault && hexv.toLowerCase() !== legacyDefault[leg]?.toLowerCase()) {
    const cands = SLOT_CHOICES[slot];
    let best = cands[0], bd = Infinity;
    for (const c of cands) { const dd = dist(materialColor(c), hexv); if (dd < bd) { bd = dd; best = c; } }
    return best;
  }
  return packId;
}

/**
 * Material for a finish slot of a scene document. Builders call this instead of reading colours:
 *   slotMaterial(doc, "wall") / slotMaterial(doc, "roof", { world: [w, d] })
 * Resolution: doc.slots override > custom legacy colour (doc.materials differs from the template's
 * default, e.g. AI "paint the walls sage") > finishPack(doc.finish ?? "contemporary").
 */
export function slotMaterial(doc: Pick<SceneDoc, "finish" | "slots" | "materials" | "template">, slot: FinishSlot, opts: MaterialOpts = {}): THREE.Material {
  const def = legacyDefaults(doc.template);
  const id = slotMaterialId(doc, slot, def);
  const wall = doc.materials?.wall;
  if (slot === "wall" && id.startsWith("paint.") && !doc.slots?.wall && wall && def && wall.toLowerCase() !== def.wall?.toLowerCase()) {
    // exact custom paint colour: tint the white paint (base ~0.95) towards the requested colour
    return material("paint.white", { ...opts, tint: wall });
  }
  return material(id, opts);
}
function legacyDefaults(template: string | undefined): SceneDoc["materials"] | undefined {
  return template ? templateById(template)?.materials : undefined;
}

/* ---------------- swatches for the UI ---------------- */
const swatchCache = new Map<string, string>();
/** small data-URL preview of a material's texture (for Materials panel tiles) */
export function materialSwatch(id: MaterialId, size = 56): string {
  const key = `${id}@${size}`;
  const hit = swatchCache.get(key);
  if (hit) return hit;
  if (typeof document === "undefined") return "";
  const d = DEFS[id];
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  const c = cv.getContext("2d")!;
  c.fillStyle = materialColor(id);
  c.fillRect(0, 0, size, size);
  if (d.map) {
    const s = RECIPES[d.map](0.25).color;
    if (s) {
      const src = document.createElement("canvas");
      src.width = s.w; src.height = s.h;
      src.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(s.data), s.w, s.h), 0, 0);
      // show ~1.2 m of the surface so tiles/bricks read at a glance
      const pxPerM = s.w / s.tile[0], want = Math.min(s.w, s.h, pxPerM * 1.2);
      c.drawImage(src, 0, 0, want, want, 0, 0, size, size);
      if (d.color !== W) { c.globalCompositeOperation = "multiply"; c.fillStyle = d.color; c.fillRect(0, 0, size, size); c.globalCompositeOperation = "source-over"; }
    }
  }
  if (d.kind === "glass" || d.metal) {
    const g = c.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, "rgba(255,255,255,.55)"); g.addColorStop(0.5, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(0,0,0,.18)");
    c.fillStyle = g; c.fillRect(0, 0, size, size);
  }
  const url = cv.toDataURL("image/png");
  swatchCache.set(key, url);
  return url;
}

export { applyMetricUV, mergeStatic, metricUV } from "./uv";
