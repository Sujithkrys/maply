/**
 * Library trees and shrubs (object library ids "neem", "palm", "ashoka", "bougainvillea", "shrub", "hedge", plus the
 * newer species): the same procedural plants the plot environment uses (./species.ts), at their full near LOD,
 * with the shared bark and foliage materials (./shading.ts). Deterministic: every copy and thumbnail matches.
 * Origin at the base, footprint = canopy.
 */
import * as THREE from "three";
import { put } from "@/lib/scene/models/kit";
import { barkMaterial, leafDepthMaterial, leafMaterial } from "./shading";
import { hedgeGeo, shrubGeo, treeGeo, type ShrubKind, type TreeSpecies } from "./species";

function plant(g: { bark: THREE.BufferGeometry; leaf: THREE.BufferGeometry }, scale = 1): THREE.Group {
  const out = new THREE.Group();
  const s: [number, number, number] = [scale, scale, scale];
  if (g.bark.getAttribute("position").count) put(out, g.bark, barkMaterial(), [0, 0, 0], undefined, s);
  // dappled shade: the stricter alpha cut in the shadow pass (mergeStatic keeps it on the merged mesh)
  put(out, g.leaf, leafMaterial(), [0, 0, 0], undefined, s).customDepthMaterial = leafDepthMaterial();
  return out;
}

const tree = (sp: TreeSpecies, scale = 1) => () => plant(treeGeo(sp, 0, 0), scale);
const bush = (kind: ShrubKind, scale = 1) => () => plant(shrubGeo(kind, 0, 0), scale);

/* library ids (saved scenes refer to these) */
export const neemTree = tree("neem", 0.92);
export const coconutPalm = tree("palm", 0.92);
export const ashokaTree = tree("ashoka", 0.97);
export const bougainvillea = bush("bougainvillea", 1.0);
export const roundShrub = bush("shrub", 1.0);

/* newer species */
export const pongamiaTree = tree("pongamia", 0.95);
export const mangoTree = tree("mango", 0.9);
export const rainTree = tree("raintree", 0.85);
export const gulmoharTree = tree("gulmohar", 0.9);
export const crotonShrub = bush("croton");
export const hibiscusShrub = bush("hibiscus");
export const ixoraShrub = bush("ixora");
export const durantaShrub = bush("duranta");
export const topiaryBall = bush("topiary");
export const arecaClump = bush("areca");

/** clipped hedge (default 2 m long) */
export function hedge(len = 2.0, h = 1.1, d = 0.6): THREE.Group {
  const gb = hedgeGeo(len, h, d, "ficus", 0, 606);
  const g = new THREE.Group();
  put(g, gb.geometry(), leafMaterial(), [0, 0, 0]).customDepthMaterial = leafDepthMaterial();
  return g;
}
