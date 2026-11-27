/**
 * Finish resolution for plot scenes: SceneDoc -> finish pack (materials API) -> the architectural
 * roles the kit needs (plinth, bands, sills, paving ...). Only MaterialIds, never raw colours.
 */
import { isFinishPack, slotMaterialId, type FinishPackId, type FinishSlot, type MaterialId } from "@/lib/scene/materials";
import type { SceneDoc } from "@/lib/scene/types";
import { TEMPLATE_PACK } from "@/lib/scene/templates";
import type { Mref } from "@/lib/scene/arch/kit";

export interface ArchMats {
  pack: FinishPackId;
  wall: Mref;        // main plaster/paint
  wall2: Mref;       // secondary paint (box frames, bands)
  trim: Mref;        // floor bands, coping, chajjas
  plinth: Mref;      // plinth band
  sill: MaterialId;  // window sills, steps nosing
  cladding: Mref;    // slat / brick / concrete cladding panels
  feature: Mref;     // stone or wood feature wall
  frame: MaterialId; // window/door frames
  door: MaterialId;  // main door leaf
  railing: MaterialId; // glass or metal railing infill
  rail: MaterialId;  // handrails, posts
  glass: MaterialId;
  flatRoof: Mref;    // terrace membrane
  tileRoof: Mref;    // Mangalore tiles (sloped roofs)
  fascia: MaterialId;
  pergola: MaterialId;
  column: Mref;
  drive: MaterialId; // driveway pavers
  walk: MaterialId;  // walkway / porch floor
  porch: MaterialId; // verandah / porch floor
  compound: Mref;    // compound wall plaster
  compoundFeature: Mref; // front compound wall cladding
  cap: MaterialId;   // pillar caps / wall coping
  gate: MaterialId;
  jaali: Mref;
  fin: Mref;
}

type Roles = Omit<ArchMats, "pack" | "wall" | "frame" | "door" | "railing" | "cladding" | "feature" | "flatRoof">;

const ROLES: Record<FinishPackId, Roles> = {
  contemporary: {
    wall2: "paint.charcoal", trim: "paint.white", plinth: "stone.granite.black", sill: "stone.granite.black",
    rail: "metal.brushed", glass: "glass.tinted", tileRoof: { id: "roof.mangalore", tint: "#8C8680" }, fascia: "paint.charcoal",
    pergola: "wood.teak", column: "paint.white", drive: "paver.grey", walk: "stone.kota", porch: "stone.kota",
    compound: "plaster.texture", compoundFeature: "stone.sandstone", cap: "concrete.exposed", gate: "metal.black",
    jaali: "paint.charcoal", fin: "wood.teak",
  },
  warmEarthy: {
    wall2: "paint.terracotta", trim: "paint.warmWhite", plinth: "stone.sandstone", sill: "stone.sandstone",
    rail: "metal.black", glass: "glass.tinted", tileRoof: "roof.mangalore", fascia: "wood.teak",
    pergola: "wood.teak", column: "paint.warmWhite", drive: "paver.terracotta", walk: "stone.sandstone", porch: "floor.terrazzo",
    compound: "plaster.texture", compoundFeature: "brick.red", cap: "stone.sandstone", gate: "metal.black",
    jaali: "paint.terracotta", fin: "brick.red",
  },
  monochromeLuxe: {
    wall2: "paint.charcoal", trim: "paint.charcoal", plinth: "stone.granite.black", sill: "stone.granite.black",
    rail: "metal.bronze", glass: "glass.tinted", tileRoof: { id: "roof.mangalore", tint: "#6F6B68" }, fascia: "paint.charcoal",
    pergola: "metal.bronze", column: "paint.charcoal", drive: "paver.grey", walk: "stone.granite.black", porch: "stone.granite.black",
    compound: "paint.greige", compoundFeature: "stone.granite.black", cap: "paint.charcoal", gate: "metal.bronze",
    jaali: "metal.bronze", fin: "metal.bronze",
  },
  keralaTraditional: {
    wall2: "paint.terracotta", trim: "paint.white", plinth: "stone.granite.black", sill: "stone.granite.black",
    rail: "wood.teak", glass: "glass.tinted", tileRoof: "roof.mangalore", fascia: "wood.teak",
    pergola: "wood.teak", column: "wood.teak", drive: "paver.terracotta", walk: "stone.kota", porch: "stone.kota",
    compound: "plaster.texture", compoundFeature: "stone.sandstone", cap: "roof.mangalore", gate: "wood.teak",
    jaali: "brick.red", fin: "wood.teak",
  },
  japandi: {
    wall2: "paint.greige", trim: "paint.warmWhite", plinth: "concrete.exposed", sill: "concrete.exposed",
    rail: "metal.black", glass: "glass.tinted", tileRoof: { id: "roof.mangalore", tint: "#9A948D" }, fascia: "wood.oak.light",
    pergola: "wood.oak.light", column: "concrete.exposed", drive: "paver.grey", walk: "concrete.exposed", porch: "wood.oak.light",
    compound: "plaster.texture", compoundFeature: "concrete.exposed", cap: "concrete.exposed", gate: "metal.black",
    jaali: "wood.oak.light", fin: "wood.oak.light",
  },
};

export { TEMPLATE_PACK };

/** Which pack a doc uses: doc.finish, else the template's own pack. */
export function packOf(template: string, doc?: Partial<SceneDoc>): FinishPackId {
  return isFinishPack(doc?.finish) ? doc.finish : TEMPLATE_PACK[template] ?? "contemporary";
}

/**
 * Resolve the kit's material roles. Slots go through the library's slotMaterialId (per-slot override >
 * a legacy colour the user/AI changed > pack); the architectural roles (bands, sills, paving ...) follow
 * the pack. A custom wall colour tints the white paint, as slotMaterial does.
 */
export function archMats(template: string, doc?: Partial<SceneDoc>, defaults?: SceneDoc["materials"]): ArchMats {
  const pack = packOf(template, doc);
  const R = ROLES[pack];
  const d = { template, materials: doc?.materials ?? defaults ?? { wall: "", floor: "", roof: "", accent: "" }, finish: pack, slots: doc?.slots };
  const slot = (s: FinishSlot) => slotMaterialId(d, s, defaults);
  let wall: Mref = slot("wall");
  const wHex = doc?.materials?.wall;
  if (!doc?.slots?.wall && wall.startsWith("paint.") && wHex && defaults && wHex.toLowerCase() !== defaults.wall.toLowerCase()) wall = { id: "paint.white", tint: wHex };
  // sloped roofs are always clay tiles; the roof slot only switches the flat terrace finish
  const roofSlot = slot("roof");
  const userRoofHex = doc?.materials?.roof;
  const tileRoof: Mref = userRoofHex && defaults && userRoofHex.toLowerCase() !== defaults.roof.toLowerCase() ? { id: "roof.mangalore", tint: userRoofHex } : R.tileRoof;
  return {
    pack, ...R, wall, tileRoof,
    frame: slot("frame"), door: slot("door"), railing: slot("railing"),
    cladding: slot("cladding"), feature: slot("accentWall"),
    flatRoof: roofSlot === "roof.mangalore" ? "roof.membrane" : roofSlot,
  };
}
