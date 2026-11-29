/**
 * Library-material hooks for vegetation (bark variants, ground cover, mulch...). OWNER: the vegetation builder
 * (lib/scene/vegetation/**). Foliage itself uses the canvas leaf textures and foliage() materials in ./leaves.ts.
 *
 *   VEGETATION_IDS      -> appended to MATERIAL_IDS (lib/scene/materials/index.ts)
 *   VEGETATION_DEFS     -> merged into the library's material definitions
 *   VEGETATION_RECIPES  -> merged into RECIPES (lib/scene/materials/textures.ts); pure maths built with
 *                          lib/scene/materials/texkit.ts
 * The core "leaf.green" and "bark" materials stay in the library (other code uses them); add variants here.
 */
import type { Recipe } from "../materials/texkit";
import type { MaterialDef } from "../materials";

export const VEGETATION_IDS = [] as const;
export type VegetationMaterialId = (typeof VEGETATION_IDS)[number];
export const VEGETATION_DEFS: Record<VegetationMaterialId, MaterialDef> = {};
export const VEGETATION_RECIPES: Record<string, Recipe> = {};
