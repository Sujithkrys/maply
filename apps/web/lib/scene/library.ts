/**
 * Object library (docs/product/3d-quality-spec.md §6). Every item is modelled at real-world size from the
 * kit in lib/scene/models/** and lib/scene/vegetation/** (rounded/bevelled parts, library materials,
 * leaf cards), front facing +Z, origin at the floor centre.
 *
 * Contract used by placement (SceneCanvas, fit.ts, ai.ts findFreeSpot):
 *   size = [w (x), d (z), h] footprint in metres; build(colour) returns a fresh Group whose meshes share
 *   cached, per-material merged geometry (one bake per item+colour).
 * Names are i18n keys `obj.<id>` (lib/i18n/dict/scene-library.ts; old ids also in the studio dict).
 *
 * Detailed GLB models (`glb`, lib/scene/models/glb.ts): some items also have a CC0 scanned-quality model in
 * public/models/meshy/. build() returns it once it has been preloaded (SceneCanvas preloads the ids in the
 * scene doc, Standard/HD tiers only) and the procedural model until then, on the Lite tier, or if the file
 * fails to load. Colour: the GLB keeps its designed materials, so it is used only for the item's default
 * colour (the "Default" swatch). Picking any other swatch switches that object to the procedural model in
 * the chosen colour; "Default" brings the detailed model back.
 * Production: Claude only emits JSON ops that reference these ids; it never generates geometry.
 */
import * as THREE from "three";
import { baked } from "@/lib/scene/models/kit";
import { glbInstance } from "@/lib/scene/models/glb";
import * as living from "@/lib/scene/models/living";
import * as bedroom from "@/lib/scene/models/bedroom";
import * as kitchen from "@/lib/scene/models/kitchen";
import * as decor from "@/lib/scene/models/decor";
import * as outdoor from "@/lib/scene/models/outdoor";
import * as vehicles from "@/lib/scene/models/vehicles";
import * as people from "@/lib/scene/models/people";
import * as trees from "@/lib/scene/vegetation/trees";
import * as plants from "@/lib/scene/vegetation/plants";

export type LibCategory = "living" | "bedroom" | "kitchen" | "decor" | "plants" | "outdoor" | "vehicles" | "people";
export type LibIcon = "sofa" | "chair" | "table" | "tv" | "rug" | "lamp" | "shelf" | "bed" | "wardrobe" | "desk" | "counter" | "fridge" | "pooja" | "plant" | "frame" | "curtain" | "tree" | "palm" | "car" | "bike" | "swing" | "post" | "tank" | "solar" | "gate" | "wall" | "pergola" | "scooter" | "bollard" | "hedge" | "mirror" | "bunk" | "person";

export interface LibItem {
  id: string;
  category: LibCategory;
  icon: LibIcon;
  /** default colour (also the swatch); passing it to build() gives the designed materials */
  color: string;
  /** footprint [w, d] in metres and height */
  size: [number, number, number];
  /** outdoor items are placed in the plot; indoor items prefer rooms */
  outdoor?: boolean;
  /** extra search words (English); localised names come from the dict */
  tags?: string[];
  /** detailed GLB asset id (public/models/meshy/<glb>.glb), used for the default colour once loaded */
  glb?: string;
  build: (color: string, opts?: BuildOpts) => THREE.Group;
}
export interface BuildOpts {
  /** false forces the procedural model (Lite tier); default: use the GLB when it is loaded */
  glb?: boolean;
}

type Builder = (c?: string) => THREE.Group;
function item(id: string, category: LibCategory, icon: LibIcon, color: string, size: [number, number, number], fn: Builder, extra: Partial<LibItem> = {}): LibItem {
  return {
    id, category, icon, color, size, ...extra,
    build: (c: string, opts?: BuildOpts) => {
      const col = (c || color).toUpperCase();
      if (extra.glb && opts?.glb !== false && col === color.toUpperCase()) {
        const m = glbInstance(extra.glb);
        if (m) { m.userData.libId = id; return m; }
      }
      const g = baked(`${id}|${col}`, () => fn(col === color.toUpperCase() ? undefined : col));
      g.userData.libId = id;
      return g;
    },
  };
}
const OUT = { outdoor: true };
/** procedural fallback for a GLB item: a builder of size `from` stretched to the GLB's measured size `to` */
const fitted = (fn: Builder, from: [number, number, number], to: [number, number, number]): Builder => (c) => {
  const g = new THREE.Group();
  const inner = fn(c);
  inner.scale.set(to[0] / from[0], to[2] / from[2], to[1] / from[1]);
  g.add(inner);
  return g;
};
/** GLB-backed items: footprints are the optimised files' measured bounds (public/models/meshy/manifest.json) */
const S_CHARCOAL: [number, number, number] = [1.85, 0.94, 0.88];
const S_ANTHRACITE: [number, number, number] = [2.0, 0.8, 0.89];
const S_MUSTARD: [number, number, number] = [2.2, 0.9, 0.81];
const S_SWIVEL: [number, number, number] = [0.88, 0.88, 0.77];
const S_BED_UPH: [number, number, number] = [1.85, 2.1, 0.89];
const S_BED_PLAT: [number, number, number] = [1.63, 2.1, 0.93];
const S_MONSTERA: [number, number, number] = [0.92, 0.24, 1.0];

export const LIBRARY: LibItem[] = [
  /* ---------- Living ---------- */
  item("sofa3", "living", "sofa", "#9C9A96", [2.2, 0.95, 0.86], living.sofa3, { tags: ["couch", "three seater"] }),
  item("lsofa", "living", "sofa", "#CDBFA8", [2.8, 1.65, 0.86], living.lsofa, { tags: ["sectional", "chaise", "corner sofa"] }),
  item("sofaCharcoal", "living", "sofa", "#56585B", S_CHARCOAL, fitted((c) => living.sofa3(c ?? "#56585B"), [2.2, 0.95, 0.86], S_CHARCOAL), { glb: "sofa-charcoal", tags: ["couch", "leather", "grey", "two seater", "loveseat"] }),
  item("sofaAnthracite", "living", "sofa", "#3A3B3E", S_ANTHRACITE, fitted((c) => living.sofa3(c ?? "#3A3B3E"), [2.2, 0.95, 0.86], S_ANTHRACITE), { glb: "sofa-anthracite", tags: ["couch", "dark", "black", "minimal", "two seater"] }),
  item("sofaMustard", "living", "sofa", "#C8964A", S_MUSTARD, fitted((c) => living.sofa3(c ?? "#C8964A"), [2.2, 0.95, 0.86], S_MUSTARD), { glb: "sofa-mustard", tags: ["couch", "yellow", "ochre", "three seater"] }),
  item("armchair", "living", "chair", "#9A6A44", [0.86, 0.86, 0.86], living.armchair, { tags: ["leather", "lounge chair"] }),
  item("armchairSwivel", "living", "chair", "#7A4A2E", S_SWIVEL, fitted(living.armchair, [0.86, 0.86, 0.86], S_SWIVEL), { glb: "armchair-leather-swivel", tags: ["leather", "lounge chair", "swivel", "recliner"] }),
  item("accentChair", "living", "chair", "#3E5A47", [0.76, 0.74, 0.74], living.accentChair, { tags: ["tub chair", "velvet"] }),
  item("coffeeTable", "living", "table", "#8A5A33", [1.2, 0.62, 0.48], living.coffeeTable, { tags: ["centre table", "center table"] }),
  item("marbleCoffeeTable", "living", "table", "#F1EFEC", [0.9, 0.9, 0.67], living.marbleCoffeeTable, { tags: ["marble", "round table"] }),
  item("tvUnit", "living", "tv", "#5A3D2B", [1.8, 0.42, 1.45], living.tvUnit, { tags: ["television", "console"] }),
  item("sideboard", "living", "counter", "#5A3D2B", [1.8, 0.45, 1.2], living.sideboard, { tags: ["crockery", "credenza", "buffet"] }),
  item("rug", "living", "rug", "#C9B9A0", [2.4, 1.7, 0.02], living.rug, { tags: ["carpet", "dhurrie"] }),
  item("floorLamp", "living", "lamp", "#CDBFA8", [0.46, 0.46, 1.62], living.floorLamp),
  item("bookshelf", "living", "shelf", "#C9A77C", [1.0, 0.35, 1.9], living.bookshelf, { tags: ["books", "shelves"] }),
  /* ---------- Bedroom ---------- */
  item("bedKing", "bedroom", "bed", "#9C9A96", [1.95, 2.15, 1.15], bedroom.bedKing, { tags: ["double bed", "king size"] }),
  item("bedQueen", "bedroom", "bed", "#8A5A33", [1.66, 2.12, 1.05], bedroom.bedQueen, { tags: ["double bed", "queen size"] }),
  item("bedUpholstered", "bedroom", "bed", "#A7A9AB", S_BED_UPH, fitted((c) => bedroom.bedKing(c ?? "#A7A9AB"), [1.95, 2.15, 1.15], S_BED_UPH), { glb: "bed-upholstered-grey", tags: ["double bed", "king size", "upholstered", "grey"] }),
  item("bedPlatform", "bedroom", "bed", "#B9764A", S_BED_PLAT, fitted((c) => bedroom.bedQueen(c ?? "#B9764A"), [1.66, 2.12, 1.05], S_BED_PLAT), { glb: "bed-wooden-platform", tags: ["double bed", "queen size", "wooden", "platform"] }),
  item("bedSingle", "bedroom", "bed", "#C9A77C", [1.02, 2.05, 0.92], bedroom.bedSingle, { tags: ["kids bed"] }),
  item("bunkBed", "bedroom", "bunk", "#C9A77C", [1.1, 2.05, 1.75], bedroom.bunkBed, { tags: ["kids", "double decker"] }),
  item("wardrobe", "bedroom", "wardrobe", "#C9A77C", [1.8, 0.6, 2.1], bedroom.wardrobe, { tags: ["almirah", "cupboard"] }),
  item("sideTable", "bedroom", "table", "#5A3D2B", [0.48, 0.4, 0.95], bedroom.sideTable, { tags: ["nightstand", "bedside"] }),
  item("dressingTable", "bedroom", "mirror", "#C9A77C", [1.02, 0.75, 1.8], bedroom.dressingTable, { tags: ["vanity", "mirror"] }),
  item("studyDesk", "bedroom", "desk", "#C9A77C", [1.2, 0.6, 1.12], bedroom.studyDesk, { tags: ["work desk", "table"] }),
  item("studySet", "bedroom", "desk", "#C9A77C", [1.2, 1.2, 1.15], bedroom.studySet, { tags: ["desk and chair", "work from home"] }),
  item("chair", "bedroom", "chair", "#3A3A3C", [0.48, 0.5, 0.9], bedroom.chair),
  item("officeChair", "bedroom", "chair", "#3A3A3C", [0.62, 0.62, 1.15], bedroom.officeChair, { tags: ["desk chair", "swivel"] }),
  /* ---------- Kitchen & dining ---------- */
  item("kitchenCounter", "kitchen", "counter", "#A9B49A", [2.43, 0.62, 2.22], kitchen.kitchenCounter, { tags: ["modular kitchen", "sink", "hob"] }),
  item("fridge", "kitchen", "fridge", "#B8BABC", [0.7, 0.7, 1.8], kitchen.fridge, { tags: ["refrigerator"] }),
  item("diningTable6", "kitchen", "table", "#8A5A33", [2.62, 1.75, 0.92], kitchen.diningTable6, { tags: ["dining set", "6 seater"] }),
  item("diningChair", "kitchen", "chair", "#8A5A33", [0.46, 0.5, 0.92], kitchen.diningChair),
  /* ---------- Pooja & decor ---------- */
  item("poojaUnit", "decor", "pooja", "#8A5A33", [0.94, 0.48, 1.98], decor.poojaUnit, { tags: ["mandir", "temple"] }),
  item("brassLamp", "decor", "lamp", "#C9A044", [0.56, 0.61, 1.05], decor.brassLamp, { glb: "lamp-brass-diya-stand", tags: ["vilakku", "kuthuvilakku", "samai", "diya", "deepam", "oil lamp", "brass", "pooja"] }),
  item("wallArt", "decor", "frame", "#A9B49A", [0.9, 0.04, 1.6], decor.wallArt, { tags: ["painting", "frame"] }),
  item("curtain", "decor", "curtain", "#CDBFA8", [1.75, 0.12, 2.5], decor.curtain, { tags: ["drapes"] }),
  /* ---------- Plants & trees ---------- */
  item("plantPot", "plants", "plant", "#B8664A", [0.6, 0.6, 1.05], living.plantPot, { tags: ["ficus", "indoor plant"] }),
  item("monstera", "plants", "plant", "#3E6B3A", [1.0, 1.0, 1.2], plants.monstera, { tags: ["indoor plant", "swiss cheese"] }),
  item("monsteraPot", "plants", "plant", "#3E6B3A", S_MONSTERA, fitted(plants.monstera, [1.0, 1.0, 1.2], S_MONSTERA), { glb: "plant-monstera", tags: ["indoor plant", "swiss cheese", "terracotta", "against wall"] }),
  item("snakePlant", "plants", "plant", "#3E6B3A", [0.49, 0.45, 0.9], plants.snakePlant, { glb: "plant-snake", tags: ["sansevieria", "indoor plant"] }),
  item("arecaPalm", "plants", "palm", "#6F9150", [1.4, 1.4, 1.75], plants.arecaPalm, { tags: ["indoor palm"] }),
  item("tulsiKota", "plants", "pooja", "#E6E0D6", [0.62, 0.62, 1.35], plants.tulsiKota, { ...OUT, tags: ["tulsi", "holy basil", "brindavan"] }),
  item("neem", "plants", "tree", "#4F7A3A", [4.6, 4.6, 6.8], trees.neemTree, { ...OUT, tags: ["tree", "shade tree"] }),
  item("palm", "plants", "palm", "#6F9150", [4.5, 4.5, 7.6], trees.coconutPalm, { ...OUT, tags: ["coconut", "tree"] }),
  item("ashoka", "plants", "tree", "#3E5E30", [1.5, 1.5, 6.2], trees.ashokaTree, { ...OUT, tags: ["columnar", "polyalthia", "tree"] }),
  item("bougainvillea", "plants", "plant", "#C2287A", [1.9, 1.9, 1.8], trees.bougainvillea, { ...OUT, tags: ["flowering shrub", "flowers"] }),
  item("shrub", "plants", "plant", "#5E7F45", [1.0, 1.0, 0.92], trees.roundShrub, { ...OUT, tags: ["bush"] }),
  item("hedge", "plants", "hedge", "#3F6130", [2.0, 0.6, 1.1], () => trees.hedge(), { ...OUT, tags: ["boundary plants"] }),
  /* ---------- Vehicles ---------- */
  item("car", "vehicles", "car", "#E6E1D7", [1.85, 4.5, 1.46], vehicles.sedan, { ...OUT, tags: ["sedan"] }),
  item("suv", "vehicles", "car", "#C8C3B9", [1.95, 4.6, 1.78], vehicles.suv, { ...OUT, tags: ["jeep"] }),
  item("scooter", "vehicles", "scooter", "#DDD6CA", [0.72, 1.9, 1.3], vehicles.scooter, { ...OUT, tags: ["activa", "two wheeler"] }),
  item("bike", "vehicles", "bike", "#B9B3A8", [0.76, 2.0, 1.3], vehicles.motorbike, { ...OUT, tags: ["motorcycle", "two wheeler"] }),
  /* ---------- People (architectural scale figures) ---------- */
  item("personStanding", "people", "person", "#8E98A4", [0.5, 0.35, 1.76], people.personStanding, { ...OUT, tags: ["person", "people", "man", "figure"] }),
  item("personWalking", "people", "person", "#D6C8B2", [0.5, 0.75, 1.66], people.personWalking, { ...OUT, tags: ["person", "people", "woman", "walking", "figure"] }),
  item("coupleWalking", "people", "person", "#B98E74", [1.05, 0.75, 1.76], people.coupleWalking, { ...OUT, tags: ["couple", "people", "walking"] }),
  item("familyGroup", "people", "person", "#A2AB9B", [1.45, 0.7, 1.76], people.familyGroup, { ...OUT, tags: ["family", "people", "parents", "child"] }),
  item("childPlaying", "people", "person", "#A2AB9B", [0.6, 0.95, 1.15], people.childPlaying, { ...OUT, tags: ["child", "kid", "ball", "people"] }),
  item("elderWithStick", "people", "person", "#B8AE9F", [0.55, 0.6, 1.7], people.elderWithStick, { ...OUT, tags: ["elder", "grandfather", "walking stick", "people"] }),
  item("personSeated", "people", "person", "#D6C8B2", [0.5, 0.75, 1.32], people.personSeated, { ...OUT, tags: ["sitting", "seated", "person", "people"] }),
  /* ---------- Outdoor ---------- */
  item("swing", "outdoor", "swing", "#8A5A33", [2.1, 1.35, 2.25], outdoor.swing, { ...OUT, tags: ["jhula", "oonjal"] }),
  item("bench", "outdoor", "chair", "#8A5A33", [1.6, 0.6, 0.86], outdoor.bench, { ...OUT, tags: ["garden bench", "seat"] }),
  item("pergola", "outdoor", "pergola", "#8A5A33", [3.2, 3.2, 2.72], outdoor.pergola, { ...OUT, tags: ["gazebo", "shade"] }),
  item("lampPost", "outdoor", "post", "#1E1F21", [0.4, 0.4, 4.05], outdoor.lampPost, { ...OUT, tags: ["street light"] }),
  item("lawnLamp", "outdoor", "lamp", "#1E1F21", [0.15, 0.15, 0.74], outdoor.lawnLamp, { ...OUT, tags: ["garden light", "post light"] }),
  item("bollard", "outdoor", "bollard", "#5A5C5F", [0.22, 0.22, 0.78], outdoor.bollard, { ...OUT, tags: ["pathway light"] }),
  item("waterTank", "outdoor", "tank", "#26272A", [1.2, 1.2, 1.52], outdoor.waterTank, { ...OUT, tags: ["sintex", "overhead tank"] }),
  item("solarPanel", "outdoor", "solar", "#1F3550", [2.05, 1.65, 1.0], outdoor.solarPanel, { ...OUT, tags: ["solar", "pv"] }),
  item("gate", "outdoor", "gate", "#1E1F21", [3.96, 0.44, 1.96], outdoor.gate, { ...OUT, tags: ["main gate", "sliding gate"] }),
  item("wallSegment", "outdoor", "wall", "#E6E0D6", [3.06, 0.36, 1.62], outdoor.wallSegment, { ...OUT, tags: ["compound wall", "boundary"] }),
];

/** renamed ids keep working for saved scenes and templates */
const ALIASES: Record<string, string> = { sedan: "car", motorbike: "bike", motorcycle: "bike", coconut: "palm", coconutPalm: "palm", bush: "shrub", tulsi: "tulsiKota", queenBed: "bedQueen", kingBed: "bedKing" };
const BY_ID = new Map(LIBRARY.map((i) => [i.id, i]));
export const libById = (id: string) => BY_ID.get(id) ?? BY_ID.get(ALIASES[id] ?? "");
/**
 * The GLB asset an object of this kind/colour would show (null: procedural only). Matches build():
 * only the item's default colour (or no colour) uses the GLB.
 */
export function glbOf(kind: string, color?: string): string | null {
  const it = libById(kind);
  if (!it?.glb) return null;
  return !color || color.toUpperCase() === it.color.toUpperCase() ? it.glb : null;
}
export const LIB_CATEGORIES: LibCategory[] = ["living", "bedroom", "kitchen", "decor", "plants", "outdoor", "vehicles", "people"];
