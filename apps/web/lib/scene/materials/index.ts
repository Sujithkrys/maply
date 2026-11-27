/**
 * Material library (see docs/product/3d-quality-spec.md §3). STABLE API used by every builder:
 *   material(id, { world: [w, h] })  -> cached THREE.Material with real-scale texture repeat
 *   finishPack(id)                   -> slot -> MaterialId
 * v0 = flat-colour stub so builders can code against it; the materials agent replaces the internals
 * with procedural CanvasTexture PBR sets (colour + roughness + normal), keeping these signatures.
 */
import * as THREE from "three";

export const MATERIAL_IDS = [
  "paint.white", "paint.warmWhite", "paint.greige", "paint.terracotta", "paint.sage", "paint.charcoal",
  "plaster.texture", "concrete.exposed", "brick.red", "stone.sandstone", "stone.granite.black", "stone.kota",
  "wood.teak", "wood.walnut", "wood.oak.light", "wood.cladding.slats",
  "metal.black", "metal.brushed", "metal.bronze", "glass.clear", "glass.tinted", "glass.frosted",
  "tile.vitrified.600", "tile.vitrified.800", "tile.marble.statuario", "tile.marble.beige", "tile.antiskid.300", "tile.wall.subway", "tile.wall.large",
  "floor.wood.planks", "floor.terrazzo", "roof.mangalore", "roof.membrane", "paver.grey", "paver.terracotta",
  "grass.lawn", "soil", "asphalt", "kerb", "water.pool",
  "fabric.linen.beige", "fabric.linen.grey", "fabric.velvet.green", "fabric.velvet.blue", "leather.tan", "rug.wool",
  "quartz.white", "quartz.black", "ceramic.white", "chrome", "brass", "led.warm", "leaf.green", "bark",
] as const;
export type MaterialId = (typeof MATERIAL_IDS)[number];

export interface MaterialOpts {
  /** explicit texture repeat */
  repeat?: [number, number];
  /** surface size in metres (u, v): repeat is derived from the material's real tile size */
  world?: [number, number];
  /** multiply base colour (e.g. finish variations) */
  tint?: string;
  /** quality tier: "hd" may enable transmission/clearcoat/higher-res maps */
  tier?: "lite" | "standard" | "hd";
}

const BASE: Record<MaterialId, { color: string; rough: number; metal?: number; opacity?: number; emissive?: string }> = {
  "paint.white": { color: "#F2EFE9", rough: 0.92 }, "paint.warmWhite": { color: "#EFE7DA", rough: 0.92 }, "paint.greige": { color: "#CFC6B8", rough: 0.9 },
  "paint.terracotta": { color: "#B8664A", rough: 0.9 }, "paint.sage": { color: "#A9B49A", rough: 0.9 }, "paint.charcoal": { color: "#3A3A3C", rough: 0.88 },
  "plaster.texture": { color: "#E6E0D6", rough: 0.95 }, "concrete.exposed": { color: "#A9A6A0", rough: 0.9 }, "brick.red": { color: "#A0523A", rough: 0.9 },
  "stone.sandstone": { color: "#CDB58C", rough: 0.85 }, "stone.granite.black": { color: "#26272A", rough: 0.35 }, "stone.kota": { color: "#8E9A8C", rough: 0.6 },
  "wood.teak": { color: "#8A5A33", rough: 0.6 }, "wood.walnut": { color: "#5A3D2B", rough: 0.55 }, "wood.oak.light": { color: "#C9A77C", rough: 0.6 }, "wood.cladding.slats": { color: "#9C6B42", rough: 0.65 },
  "metal.black": { color: "#1E1F21", rough: 0.45, metal: 0.6 }, "metal.brushed": { color: "#B8BABC", rough: 0.35, metal: 0.9 }, "metal.bronze": { color: "#8C6A43", rough: 0.35, metal: 0.9 },
  "glass.clear": { color: "#9FB4BE", rough: 0.05, metal: 0.1, opacity: 0.35 }, "glass.tinted": { color: "#4E6670", rough: 0.08, metal: 0.2, opacity: 0.55 }, "glass.frosted": { color: "#E4EAEC", rough: 0.6, opacity: 0.7 },
  "tile.vitrified.600": { color: "#E7E1D6", rough: 0.3 }, "tile.vitrified.800": { color: "#DCD4C6", rough: 0.25 }, "tile.marble.statuario": { color: "#F1EFEC", rough: 0.18 },
  "tile.marble.beige": { color: "#DCCBB0", rough: 0.2 }, "tile.antiskid.300": { color: "#BDB7AC", rough: 0.85 }, "tile.wall.subway": { color: "#F3F1EC", rough: 0.25 }, "tile.wall.large": { color: "#D9D4CB", rough: 0.3 },
  "floor.wood.planks": { color: "#B48A5E", rough: 0.55 }, "floor.terrazzo": { color: "#DAD3C8", rough: 0.4 }, "roof.mangalore": { color: "#A4502F", rough: 0.85 }, "roof.membrane": { color: "#7D7A74", rough: 0.9 },
  "paver.grey": { color: "#9A968E", rough: 0.9 }, "paver.terracotta": { color: "#B7744F", rough: 0.9 },
  "grass.lawn": { color: "#7E9B55", rough: 1 }, soil: { color: "#8B6E4E", rough: 1 }, asphalt: { color: "#3F4044", rough: 0.95 }, kerb: { color: "#B8B2A6", rough: 0.9 }, "water.pool": { color: "#5FA8B8", rough: 0.05, opacity: 0.8 },
  "fabric.linen.beige": { color: "#CDBFA8", rough: 1 }, "fabric.linen.grey": { color: "#9C9A96", rough: 1 }, "fabric.velvet.green": { color: "#3E5A47", rough: 0.85 }, "fabric.velvet.blue": { color: "#2F4A66", rough: 0.85 },
  "leather.tan": { color: "#9A6A44", rough: 0.55 }, "rug.wool": { color: "#C9B9A0", rough: 1 },
  "quartz.white": { color: "#EEECE8", rough: 0.2 }, "quartz.black": { color: "#202022", rough: 0.2 }, "ceramic.white": { color: "#F4F4F2", rough: 0.15 },
  chrome: { color: "#D8DADC", rough: 0.08, metal: 1 }, brass: { color: "#B5913F", rough: 0.3, metal: 1 },
  "led.warm": { color: "#FFE2B0", rough: 0.5, emissive: "#FFC97A" }, "leaf.green": { color: "#4F7A3A", rough: 0.85 }, bark: { color: "#5B4636", rough: 1 },
};

const cache = new Map<string, THREE.Material>();

export function material(id: MaterialId, opts: MaterialOpts = {}): THREE.Material {
  const key = `${id}|${opts.tint ?? ""}|${opts.tier ?? "standard"}`;
  let m = cache.get(key);
  if (!m) {
    const b = BASE[id];
    const color = new THREE.Color(b.color);
    if (opts.tint) color.multiply(new THREE.Color(opts.tint));
    const std = new THREE.MeshStandardMaterial({
      color, roughness: b.rough, metalness: b.metal ?? 0,
      transparent: (b.opacity ?? 1) < 1, opacity: b.opacity ?? 1,
      emissive: b.emissive ? new THREE.Color(b.emissive) : undefined, emissiveIntensity: b.emissive ? 1.2 : 0,
    });
    if ((b.opacity ?? 1) < 1) std.depthWrite = false;
    m = std;
    cache.set(key, m);
  }
  return m;
}

export type FinishSlot = "wall" | "accentWall" | "roof" | "floor" | "frame" | "door" | "railing" | "cladding";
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
  return PACKS[id];
}
