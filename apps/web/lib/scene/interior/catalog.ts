/**
 * Flat (interior) template catalog: the four flat templates from docs/product/3d-quality-spec.md §5,
 * each a finish SCHEME for the interior kit plus default colours for the Materials panel.
 * templates.ts (architecture agent) imports FLAT_TEMPLATES; build-flat.ts resolves the scheme.
 * Movable furniture defaults for these templates: flatFurniture() below.
 */
import type { Unit } from "@/lib/mock";
import { FLOORPLANS, type FloorPlan, type RoomKind } from "@/lib/floorplans";
import type { SceneDoc, SceneObject } from "@/lib/scene/types";
import { MATERIAL_IDS, type MaterialId } from "@/lib/scene/materials";
import type { Finish } from "@/lib/scene/interior/batch";

export type FlatTemplateId = "interior-modern" | "interior-warm" | "interior-luxe" | "interior-bare";

export interface FlatTemplateDef {
  id: FlatTemplateId;
  kind: "flat";
  /** Materials-panel colours (SceneDoc.materials); i18n: sceneInterior tpl.<id> / tpl.<id>.desc */
  materials: SceneDoc["materials"];
}

export const FLAT_TEMPLATES: FlatTemplateDef[] = [
  { id: "interior-modern", kind: "flat", materials: { wall: "#F3F1EC", floor: "#E2DCD2", roof: "#9A948A", accent: "#2E3A3F" } },
  { id: "interior-warm", kind: "flat", materials: { wall: "#EFE4D2", floor: "#B98B5E", roof: "#9A948A", accent: "#7A4A2A" } },
  { id: "interior-luxe", kind: "flat", materials: { wall: "#E6E0D7", floor: "#EFEDEA", roof: "#9A948A", accent: "#8C6A43" } },
  { id: "interior-bare", kind: "flat", materials: { wall: "#ECEAE6", floor: "#CFCAC2", roof: "#9A948A", accent: "#555555" } },
];
export const isFlatTemplate = (id: string): id is FlatTemplateId => FLAT_TEMPLATES.some((t) => t.id === id);

/* ---------------- finish schemes ---------------- */
export interface InteriorScheme {
  /** full fit-out (modular kitchen, wardrobes, TV wall, vanity, cove, curtains); false = builder's bare shell */
  furnished: boolean;
  paint: Finish;
  floor: Record<RoomKind, Finish> & { master: Finish };
  /** skirting: a finish, or "floor" to cut it from the floor tile */
  skirting: Finish | "floor";
  threshold: Finish;
  bathWall: Finish;
  bathFloor: Finish;
  backsplash: Finish;
  door: Finish; doorFrame: Finish; mainDoor: Finish; hardware: Finish;
  windowFrame: Finish; sill: Finish; curtain: Finish; sheer: Finish;
  kitchenBase: Finish; kitchenWall: Finish; tall: Finish; counter: Finish;
  wardrobe: Finish; wardrobeInset: Finish;
  joinery: Finish; tvPanel: Finish; tvFeature: Finish; headboard: Finish;
  /**
   * master bedroom headboard wall: upholstered panels, or only the timber ledge and sconces when the
   * default master bed of the template has its own headboard (warm: the wooden platform bed model)
   */
  masterHeadboard?: "panel" | "ledge";
  railing: Finish; planter: Finish;
  cove: boolean;
}

const F = (id: MaterialId, tint?: string): Finish => (tint ? { id, tint } : { id });

const MODERN: InteriorScheme = {
  furnished: true,
  paint: F("paint.warmWhite"),
  floor: {
    living: F("tile.vitrified.800", "#F6EEE4"), dining: F("tile.vitrified.800", "#F6EEE4"), foyer: F("tile.vitrified.800", "#F6EEE4"),
    kitchen: F("tile.vitrified.600"), bedroom: F("floor.wood.planks", "#F2E8DA"), master: F("floor.wood.planks", "#F2E8DA"),
    bath: F("tile.antiskid.300"), balcony: F("floor.wood.planks", "#C9B49A"), utility: F("tile.antiskid.300"), pooja: F("tile.marble.statuario"),
  },
  skirting: "floor", threshold: F("stone.granite.black"),
  bathWall: F("tile.wall.large"), bathFloor: F("tile.antiskid.300"), backsplash: F("tile.wall.subway"),
  door: F("wood.oak.light"), doorFrame: F("wood.oak.light"), mainDoor: F("wood.teak"), hardware: F("metal.black"),
  windowFrame: F("metal.black"), sill: F("stone.granite.black"), curtain: F("fabric.linen.beige"), sheer: F("glass.frosted"),
  kitchenBase: F("paint.sage"), kitchenWall: F("paint.white"), tall: F("paint.white"), counter: F("quartz.white"),
  wardrobe: F("paint.greige"), wardrobeInset: F("wood.oak.light"),
  joinery: F("wood.oak.light"), tvPanel: F("wood.oak.light"), tvFeature: F("wood.oak.light"), headboard: F("fabric.linen.grey"),
  railing: F("metal.black"), planter: F("concrete.exposed"),
  cove: true,
};

const WARM: InteriorScheme = {
  ...MODERN,
  paint: F("paint.warmWhite"),
  floor: {
    living: F("floor.wood.planks"), dining: F("floor.wood.planks"), foyer: F("tile.marble.beige"),
    kitchen: F("tile.vitrified.600", "#EADFCD"), bedroom: F("floor.wood.planks"), master: F("floor.wood.planks"),
    bath: F("tile.antiskid.300", "#E9DCCB"), balcony: F("paver.terracotta"), utility: F("tile.antiskid.300"), pooja: F("tile.marble.beige"),
  },
  skirting: F("wood.teak"), threshold: F("tile.marble.beige"),
  bathWall: F("tile.wall.subway", "#F1E6D6"), bathFloor: F("tile.antiskid.300", "#E9DCCB"), backsplash: F("tile.wall.subway", "#E8D3B8"),
  door: F("wood.teak"), doorFrame: F("wood.teak"), mainDoor: F("wood.teak"), hardware: F("brass"),
  windowFrame: F("wood.walnut"), sill: F("tile.marble.beige"), curtain: F("fabric.linen.beige", "#E9D2B5"),
  kitchenBase: F("wood.walnut"), kitchenWall: F("paint.warmWhite"), tall: F("wood.walnut"), counter: F("quartz.white"),
  wardrobe: F("wood.walnut"), wardrobeInset: F("fabric.linen.beige"),
  joinery: F("wood.teak"), tvPanel: F("wood.teak"), tvFeature: F("stone.sandstone"), headboard: F("leather.tan"),
  masterHeadboard: "ledge",
  railing: F("metal.black"), planter: F("paver.terracotta"),
};

const LUXE: InteriorScheme = {
  ...MODERN,
  paint: F("paint.greige", "#F6F2EC"),
  floor: {
    living: F("tile.marble.statuario"), dining: F("tile.marble.statuario"), foyer: F("tile.marble.statuario"),
    kitchen: F("tile.marble.beige"), bedroom: F("floor.wood.planks", "#C9BDB2"), master: F("floor.wood.planks", "#BDAEA2"),
    bath: F("tile.antiskid.300", "#D8D2CA"), balcony: F("floor.wood.planks", "#BDAEA2"), utility: F("tile.antiskid.300"), pooja: F("tile.marble.statuario"),
  },
  skirting: F("metal.bronze"), threshold: F("stone.granite.black"),
  bathWall: F("tile.marble.statuario"), bathFloor: F("tile.antiskid.300", "#D8D2CA"), backsplash: F("tile.marble.statuario"),
  door: F("wood.walnut"), doorFrame: F("wood.walnut"), mainDoor: F("wood.walnut"), hardware: F("metal.bronze"),
  windowFrame: F("metal.black"), sill: F("tile.marble.statuario"), curtain: F("fabric.linen.grey", "#E4DED6"),
  kitchenBase: F("paint.charcoal"), kitchenWall: F("paint.greige"), tall: F("paint.charcoal"), counter: F("quartz.white"),
  wardrobe: F("wood.walnut"), wardrobeInset: F("glass.tinted"),
  joinery: F("wood.walnut"), tvPanel: F("wood.walnut"), tvFeature: F("tile.marble.statuario"), headboard: F("fabric.velvet.green"),
  railing: F("metal.bronze"), planter: F("stone.granite.black"),
};

const BARE: InteriorScheme = {
  ...MODERN,
  furnished: false,
  paint: F("paint.white"),
  floor: {
    living: F("tile.vitrified.600"), dining: F("tile.vitrified.600"), foyer: F("tile.vitrified.600"),
    kitchen: F("tile.vitrified.600"), bedroom: F("tile.vitrified.600"), master: F("tile.vitrified.600"),
    bath: F("tile.antiskid.300"), balcony: F("tile.antiskid.300"), utility: F("tile.antiskid.300"), pooja: F("tile.vitrified.600"),
  },
  skirting: "floor", threshold: F("stone.granite.black"),
  bathWall: F("tile.wall.large"), bathFloor: F("tile.antiskid.300"), backsplash: F("tile.wall.subway"),
  door: F("paint.white"), doorFrame: F("wood.teak"), mainDoor: F("wood.teak"), hardware: F("metal.brushed"),
  windowFrame: F("metal.brushed"), sill: F("stone.granite.black"),
  counter: F("stone.granite.black"),
  railing: F("metal.black"),
  cove: false,
};

const SCHEMES: Record<FlatTemplateId, InteriorScheme> = { "interior-modern": MODERN, "interior-warm": WARM, "interior-luxe": LUXE, "interior-bare": BARE };

/* ---------------- Materials-panel colours -> finishes ---------------- */
const isMaterialId = (s: string): s is MaterialId => (MATERIAL_IDS as readonly string[]).includes(s);
const hexDist = (a: string, b: string) => {
  const p = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16) || 0;
  return Math.hypot(p(a, 0) - p(b, 0), p(a, 1) - p(b, 1), p(a, 2) - p(b, 2));
};
/** floor presets of the Materials panel (templates.ts MATERIAL_PRESETS.floor) */
const FLOOR_BY_HEX: [string, MaterialId][] = [
  ["#E2DCD2", "tile.marble.statuario"], ["#B98B5E", "floor.wood.planks"], ["#A9A49B", "tile.vitrified.800"],
  ["#9FA28E", "stone.kota"], ["#B0644A", "paver.terracotta"], ["#55524E", "stone.granite.black"],
];
const ACCENT_BY_HEX: [string, MaterialId][] = [
  ["#8A5A35", "wood.teak"], ["#5B3E2B", "wood.walnut"], ["#2A2A2A", "paint.charcoal"],
  ["#2F5D62", "paint.sage"], ["#B08D57", "metal.bronze"], ["#F2F0EA", "paint.white"],
];
const nearestOf = (hex: string, table: [string, MaterialId][]) => table.reduce((b, r) => (hexDist(hex, r[0]) < hexDist(hex, b[0]) ? r : b))[1];

/** best guess at the template when the caller only has doc.materials */
export function templateFromMaterials(M: SceneDoc["materials"]): FlatTemplateId {
  const exact = FLAT_TEMPLATES.find((t) => t.materials.floor.toLowerCase() === M.floor.toLowerCase() && t.materials.wall.toLowerCase() === M.wall.toLowerCase());
  if (exact) return exact.id;
  return FLAT_TEMPLATES.find((t) => t.materials.floor.toLowerCase() === M.floor.toLowerCase())?.id ?? "interior-modern";
}

/**
 * Scheme for a template, with the user's Materials-panel choices applied on top:
 * wall colour tints the paint; a non-default floor replaces dry-room floors; a non-default accent
 * re-finishes doors, TV wall and wardrobes. Values may also be MaterialIds directly.
 */
export function resolveScheme(template: string | undefined, M: SceneDoc["materials"]): InteriorScheme {
  const id: FlatTemplateId = template && isFlatTemplate(template) ? template : templateFromMaterials(M);
  const base = SCHEMES[id];
  const def = FLAT_TEMPLATES.find((t) => t.id === id)!.materials;
  const s: InteriorScheme = { ...base, floor: { ...base.floor } };
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  if (M.wall && !same(M.wall, def.wall)) s.paint = isMaterialId(M.wall) ? F(M.wall) : F("paint.white", M.wall);
  if (M.floor && !same(M.floor, def.floor)) {
    const f = F(isMaterialId(M.floor) ? M.floor : nearestOf(M.floor, FLOOR_BY_HEX));
    for (const k of ["living", "dining", "foyer", "bedroom", "master"] as const) s.floor[k] = f;
  }
  if (M.accent && !same(M.accent, def.accent)) {
    const a = F(isMaterialId(M.accent) ? M.accent : nearestOf(M.accent, ACCENT_BY_HEX));
    s.door = a; s.tvPanel = a; s.joinery = a;
    if (a.id.startsWith("wood.")) { s.mainDoor = a; s.doorFrame = a; }
  }
  return s;
}

/* ---------------- default movable furniture ---------------- */
/**
 * Movable furniture for the flat templates, placed around the BUILT-IN fit-out (wardrobes, kitchen,
 * TV wall and pooja unit are part of the interior kit, so they are not returned here).
 * Positions are explicit per floor-plan type, in plan metres; unknown plans fall back to [].
 * WIRING: templates.ts flatDefaults(unit, template) should return flatFurniture(unit, template).
 */
interface Alt {
  kind: string; /** uniform scale for this replacement (overrides `scale`) */ scale?: number;
  /** colour for this replacement (tintable models keep their texture detail); omitted: the model's own finish */
  color?: string;
}
interface Place {
  kind: string; x: number; y: number; /** plan direction the item's front faces */ face: [number, number]; scale?: number; color?: Partial<Record<FlatTemplateId, string>>;
  /**
   * per-template replacement item, chosen to suit that template's palette (mostly the detailed GLB-backed
   * items): `color` does not apply to them; an Alt may carry its own colour.
   */
  alt?: Partial<Record<FlatTemplateId, Alt>>;
}

const SOFA = { "interior-modern": "#9C9A94", "interior-warm": "#B07A52", "interior-luxe": "#3E5A47" };
// warm: a sand rug, so the mustard sofa stands off the teak floor (a terracotta rug made the room one orange)
const RUG = { "interior-modern": "#CFC5B4", "interior-warm": "#D8C6A8", "interior-luxe": "#B9AFA2" };
// modern: a desaturated light oak (#B48E66 rendered orange next to the detailed models)
const WOOD = { "interior-modern": "#A88E72", "interior-warm": "#7A4A2A", "interior-luxe": "#4A3426" };
const BED = { "interior-modern": "#CFC6B8", "interior-warm": "#8A5A35", "interior-luxe": "#5A3D2B" };
// modern: muted sage, the green accent of the brief (the leather sofa model has no green cushions)
const ACC = { "interior-modern": "#7E8C76", "interior-warm": "#9C6B42", "interior-luxe": "#8C6A43" };
/**
 * Detailed furniture per template (lib/scene/library.ts, GLB-backed):
 *  modern: leather sofa in a mid warm grey (true size, 1.85 m) + a sage velvet tub chair (procedural, fabric
 *          sheen: the glossy leather armchair and the brown leather model tinted sage both looked wrong beside it)
 *  warm:   mustard sofa + wooden platform bed (teak, sand, sandstone); master headboard wall is a ledge
 *  luxe:   fabric sofa in bottle-green velvet (the brief's muted green) + leather swivel chair (walnut, marble, bronze)
 * Every furnished template: a monstera in the living-room corner and one in the foyer facing the living room
 * (seen from the walk start), a brass vilakku in front of / beside the mandir.
 * Kept procedural on purpose: the modern / luxe master bed (the upholstered bed model has a smeared
 * cushion texture at walk height; the procedural bed carries the green runner of the palette), the warm
 * armchair (keeps warm under the 300k flat budget), and the snake plant (1 MB / 24k triangles).
 * Footprints are checked against walls, doors and fixtures.
 */
const SOFA_ALT: Place["alt"] = { "interior-modern": { kind: "sofaCharcoal", color: "#8C8780" }, "interior-warm": { kind: "sofaMustard" }, "interior-luxe": { kind: "sofaAnthracite", color: "#3E5A47" } };
const CHAIR_ALT: Place["alt"] = { "interior-modern": { kind: "accentChair", color: "#7E8C76" }, "interior-luxe": { kind: "armchairLeather" } };
const BED_ALT: Place["alt"] = { "interior-warm": { kind: "bedPlatform" } };

const LAYOUTS: Record<FloorPlan["type"], Place[]> = {
  "3BHK": [
    // living: TV wall on the bedroom-side wall (y = 6), sofa facing it
    { kind: "rug", x: 3.75, y: 3.85, face: [0, 1], color: RUG },
    { kind: "sofa3", x: 3.75, y: 2.6, face: [0, 1], color: SOFA, alt: SOFA_ALT },
    { kind: "coffeeTable", x: 3.75, y: 3.75, face: [0, 1], color: WOOD },
    { kind: "armchair", x: 1.35, y: 3.9, face: [1, 0], color: ACC, alt: CHAIR_ALT },
    { kind: "floorLamp", x: 5.5, y: 2.05, face: [0, 1] },
    // monstera fan turned 45 deg out of the corner (x = 0, y = 6), facing the sofa; clear of the window
    // curtain stack (window y 2.95-4.45) by ~0.4 m
    { kind: "monsteraReal", x: 0.55, y: 5.42, face: [1, -1], scale: 1.15 },
    // dining
    { kind: "diningTable6", x: 7.35, y: 5.2, face: [0, 1], scale: 0.7, color: WOOD },
    // foyer: monstera against the kitchen-side wall (x = 9), facing the living room, between the kitchen door
    // (y 2.45-3.35) and the dining wall (y = 4.4)
    { kind: "monsteraReal", x: 8.8, y: 3.9, face: [-1, 0], scale: 0.9 },
    // master: bed head on the exterior wall x = 0
    { kind: "bedKing", x: 1.17, y: 8.35, face: [1, 0], color: BED, alt: BED_ALT },
    { kind: "sideTable", x: 0.3, y: 7.1, face: [1, 0], color: WOOD },
    { kind: "sideTable", x: 0.3, y: 9.6, face: [1, 0], color: WOOD },
    { kind: "rug", x: 2.25, y: 8.35, face: [1, 0], scale: 0.85, color: RUG },
    // bedroom 2: bed head on x = 9.4
    { kind: "bedKing", x: 8.42, y: 8.4, face: [-1, 0], scale: 0.85, color: BED },
    { kind: "sideTable", x: 9.1, y: 7.3, face: [-1, 0], color: WOOD },
    { kind: "chair", x: 6.85, y: 9.75, face: [0, 1] },
    // bedroom 3: single bed on x = 9.4
    { kind: "bedSingle", x: 10.5, y: 8.75, face: [1, 0], color: BED },
    { kind: "sideTable", x: 9.7, y: 9.6, face: [1, 0], color: WOOD },
    { kind: "chair", x: 11.6, y: 9.75, face: [0, 1] },
    // pooja room (x 11-12.4, y 4.4-6): vilakku on the mandir's axis (x 11.7, also the arch's), 0.35 m in front of
    // the shrine cabinet (front y 5.49), as a kuthuvilakku stands; 0.25 m clear of the arch wall
    { kind: "diyaStand", x: 11.7, y: 4.92, face: [0, -1], scale: 0.7 },
    // balcony
    { kind: "swing", x: 1.35, y: 0.7, face: [0, -1], color: WOOD },
  ],
  "2BHK": [
    { kind: "rug", x: 3.75, y: 3.85, face: [0, 1], color: RUG },
    { kind: "sofa3", x: 3.75, y: 2.6, face: [0, 1], color: SOFA, alt: SOFA_ALT },
    { kind: "coffeeTable", x: 3.75, y: 3.75, face: [0, 1], color: WOOD },
    { kind: "armchair", x: 1.3, y: 3.2, face: [1, 0], color: ACC, alt: CHAIR_ALT },
    { kind: "floorLamp", x: 4.75, y: 1.85, face: [0, 1] },
    { kind: "monsteraReal", x: 0.55, y: 5.42, face: [1, -1], scale: 1.15 },
    { kind: "diningTable6", x: 6.9, y: 5.2, face: [0, 1], scale: 0.7, color: WOOD },
    // the mandir is in the dining (x 8.65-9.55 on y = 6): vilakku at its left side, framing it instead of standing
    // in the dining circulation; its back cups 3 cm off the wall face (y 5.94)
    { kind: "diyaStand", x: 8.4, y: 5.65, face: [0, -1], scale: 0.85 },
    { kind: "bedKing", x: 1.17, y: 8.0, face: [1, 0], color: BED, alt: BED_ALT },
    { kind: "sideTable", x: 0.3, y: 6.75, face: [1, 0], color: WOOD },
    { kind: "sideTable", x: 0.3, y: 9.25, face: [1, 0], color: WOOD },
    { kind: "bedKing", x: 9.02, y: 7.95, face: [-1, 0], scale: 0.85, color: BED },
    { kind: "sideTable", x: 9.7, y: 6.85, face: [-1, 0], color: WOOD },
    { kind: "chair", x: 6.9, y: 9.25, face: [0, 1] },
    { kind: "swing", x: 1.35, y: 0.7, face: [0, -1], color: WOOD },
  ],
};

let seq = 0;
const fid = () => `o${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

export function flatFurniture(unit: Unit, template: string): SceneObject[] {
  if (template === "interior-bare") return [];
  const plan = FLOORPLANS[unit.flatType ?? "3BHK"];
  const tid: FlatTemplateId = isFlatTemplate(template) ? template : "interior-modern";
  const W = plan.width, D = plan.depth;
  return (LAYOUTS[plan.type] ?? []).map((p) => {
    // plan (x right, y down) -> world XZ: x' = W/2 - x, z' = D/2 - y (see templates.ts flatGeom)
    const rot = Math.atan2(-p.face[0], -p.face[1]);
    const alt = p.alt?.[tid];
    const color = alt ? alt.color : p.color?.[tid];
    return {
      id: fid(), kind: alt?.kind ?? p.kind,
      position: [Math.round((W / 2 - p.x) * 100) / 100, 0, Math.round((D / 2 - p.y) * 100) / 100],
      rotationY: Math.round(rot * 1e4) / 1e4, scale: alt?.scale ?? p.scale ?? 1,
      ...(color ? { color } : {}),
    };
  });
}
