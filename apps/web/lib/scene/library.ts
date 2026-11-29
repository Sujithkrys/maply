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
 * Detailed GLB models (`glb`, `model()` below, lib/scene/models/glb.ts): CC0 models in public/models/meshy/.
 * build() stays synchronous: it returns the model once loaded, else a procedural stand-in fitted to the same
 * footprint that is swapped for the model in place when the file arrives. build(c, { glb: false }) returns the
 * stand-in only and never fetches (Lite tier: bytes, GPU texture memory, fps on budget phones).
 * Colour: tintable models (furniture) are recoloured keeping their texture detail; plants and brass ignore it.
 * Production: Claude only emits JSON ops that reference these ids; it never generates geometry.
 */
import * as THREE from "three";
import { baked, glow, latheGeo, put } from "@/lib/scene/models/kit";
import { fitProxy, glbObject, type GlbSpec } from "@/lib/scene/models/glb";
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
  /** set for photo-real GLB assets (public/models/meshy): build() shows a stand-in until the file has loaded */
  glb?: GlbSpec;
  build: (color: string, opts?: BuildOpts) => THREE.Group;
}
export interface BuildOpts {
  /** false: the procedural stand-in only, nothing is fetched (Lite tier). Default: the GLB model. */
  glb?: boolean;
}

type Builder = (c?: string) => THREE.Group;
function item(id: string, category: LibCategory, icon: LibIcon, color: string, size: [number, number, number], fn: Builder, extra: Partial<LibItem> = {}): LibItem {
  return {
    id, category, icon, color, size, ...extra,
    build: (c: string) => {
      const col = (c || color).toUpperCase();
      const g = baked(`${id}|${col}`, () => fn(col === color.toUpperCase() ? undefined : col));
      g.userData.libId = id;
      return g;
    },
  };
}
const OUT = { outdoor: true };
/**
 * Photo-real CC0 model (public/models/meshy, manifest.json). `size` comes from the asset; the stand-in
 * while it loads (or if it cannot load) is the closest procedural item, fitted to the same footprint.
 * Material tuning: see GlbTune in lib/scene/models/glb.ts and the manifest notes.
 */
function model(id: string, category: LibCategory, icon: LibIcon, color: string, spec: GlbSpec, standIn: [string, string] | ((c?: string) => THREE.Object3D), extra: Partial<LibItem> = {}): LibItem {
  return {
    id, category, icon, color, size: spec.size, glb: spec, ...extra,
    build: (c: string, opts?: BuildOpts) => {
      const col = (c || color).toUpperCase();
      const tint = col === color.toUpperCase() ? null : col;
      const proxy = () => {
        if (typeof standIn === "function") return standIn(tint ?? undefined);
        const it = BY_ID.get(standIn[0]);
        return it ? fitProxy(it.build(tint ?? standIn[1]), it.size, spec.size) : new THREE.Group();
      };
      let g: THREE.Group;
      if (opts?.glb === false) {
        g = new THREE.Group();
        g.add(proxy());
      } else g = glbObject(spec, tint, proxy);
      g.userData.libId = id;
      return g;
    },
  };
}
const MESHY = (file: string, size: [number, number, number], tune: GlbSpec["tune"], deco?: GlbSpec["deco"]): GlbSpec => ({ file, size, tune, deco });

/**
 * Lit wicks on the vilakku model: one small flame on the spout tip of every oil cup, on all three tiers
 * (12 + 9 + 7). Measured from the optimised file (item space, metres): the lamp's axis is the column centroid
 * (x -0.003, z 0.028, not the bounding-box centre), the tips are the radial peaks of each tier (every 30, 40 and
 * 51.4 deg), moved 1.2 cm in from the tip, and y is the cup lip there. The flame base sits 4 mm below the lip,
 * in the wick groove. Same flame and glow as the diyas on the mandir; one merged mesh.
 */
const VILAKKU_TIPS: [number, number, number][] = [
  [-0.2686, 0.3214, 0.0276], [-0.2344, 0.3212, -0.1025], [-0.1351, 0.3217, -0.1998], [-0.0021, 0.321, -0.2375], [0.126, 0.3169, -0.2063], [0.2211, 0.3222, -0.1166],
  [0.2687, 0.3213, 0.0243], [0.2342, 0.3213, 0.1606], [0.1321, 0.3213, 0.2592], [-0.0006, 0.3216, 0.2932], [-0.1346, 0.3215, 0.2592], [-0.2366, 0.3211, 0.1619],
  [-0.2171, 0.6063, -0.0608], [-0.1086, 0.6065, -0.1775], [0.0379, 0.6061, -0.2054], [0.1788, 0.6063, -0.1167], [0.2321, 0.6065, 0.037], [0.1635, 0.6064, 0.1882],
  [0.0201, 0.6065, 0.2615], [-0.1347, 0.6063, 0.2188], [-0.2302, 0.6066, 0.1006],
  [-0.1971, 0.8006, -0.0209], [-0.0896, 0.8003, -0.1498], [0.078, 0.8013, -0.1497], [0.1873, 0.8015, -0.0206], [0.1478, 0.7997, 0.1513], [-0.0121, 0.8019, 0.2162], [-0.1572, 0.8009, 0.1498],
];
function vilakkuFlames() {
  return baked("vilakkuFlames", () => {
    const g = new THREE.Group();
    const flame = latheGeo("flame", [[0, 0], [0.008, 0.012], [0.006, 0.03], [0, 0.045]], 10), lit = glow("#FFB347", 2.4);
    for (const [x, y, z] of VILAKKU_TIPS) put(g, flame, lit, [x, y - 0.004, z], undefined, [0.85, 0.85, 0.85], false);
    return g;
  });
}

/** brass standing lamp (kuthuvilakku): the procedural model is the stand-in for the diya stand model */
const vilakkuStandIn = (c?: string) => baked(`brassLamp|${c ?? ""}`, () => decor.brassLamp(c));

export const LIBRARY: LibItem[] = [
  /* ---------- Living ---------- */
  item("sofa3", "living", "sofa", "#9C9A96", [2.2, 0.95, 0.86], living.sofa3, { tags: ["couch", "three seater"] }),
  item("lsofa", "living", "sofa", "#CDBFA8", [2.8, 1.65, 0.86], living.lsofa, { tags: ["sectional", "chaise", "corner sofa"] }),
  item("armchair", "living", "chair", "#9A6A44", [0.86, 0.86, 0.86], living.armchair, { tags: ["leather", "lounge chair"] }),
  item("accentChair", "living", "chair", "#3E5A47", [0.76, 0.74, 0.74], living.accentChair, { tags: ["tub chair", "velvet"] }),
  item("coffeeTable", "living", "table", "#8A5A33", [1.2, 0.62, 0.48], living.coffeeTable, { tags: ["centre table", "center table"] }),
  item("marbleCoffeeTable", "living", "table", "#F1EFEC", [0.9, 0.9, 0.67], living.marbleCoffeeTable, { tags: ["marble", "round table"] }),
  item("tvUnit", "living", "tv", "#5A3D2B", [1.8, 0.42, 1.45], living.tvUnit, { tags: ["television", "console"] }),
  item("sideboard", "living", "counter", "#5A3D2B", [1.8, 0.45, 1.2], living.sideboard, { tags: ["crockery", "credenza", "buffet"] }),
  item("rug", "living", "rug", "#C9B9A0", [2.4, 1.7, 0.02], living.rug, { tags: ["carpet", "dhurrie"] }),
  item("floorLamp", "living", "lamp", "#CDBFA8", [0.46, 0.46, 1.62], living.floorLamp),
  item("bookshelf", "living", "shelf", "#C9A77C", [1.0, 0.35, 1.9], living.bookshelf, { tags: ["books", "shelves"] }),
  model("sofaCharcoal", "living", "sofa", "#4E4D4C", MESHY("sofa-charcoal.glb", [1.85, 0.94, 0.88], { rough: 0.55, flatten: 0.72, clip: 1.7, gain: 1.45, mul: "#F4E9DC", env: 1.2, tintable: true }), ["sofa3", "#4E4D4C"], { tags: ["couch", "leather sofa", "two seater", "charcoal", "grey"] }),
  model("sofaAnthracite", "living", "sofa", "#3C3D3F", MESHY("sofa-anthracite.glb", [2.0, 0.8, 0.89], { rough: 0.9, flatten: 0.62, clip: 1.6, gain: 1.4, mul: "#F2EBE2", env: 1.2, sheen: "#6E6A66", sheenRough: 0.55, tintable: true }), ["sofa3", "#3C3D3F"], { tags: ["couch", "fabric sofa", "dark grey", "minimal"] }),
  model("sofaMustard", "living", "sofa", "#C99A3B", MESHY("sofa-mustard.glb", [2.2, 0.9, 0.81], { flatten: 0.62, clip: 1.5, sheen: "#E9C982", sheenRough: 0.6, tintable: true }), ["sofa3", "#C99A3B"], { tags: ["couch", "yellow sofa", "fabric sofa", "mustard"] }),
  model("armchairLeather", "living", "chair", "#7A4E33", MESHY("armchair-leather-swivel.glb", [0.88, 0.88, 0.77], { flatten: 0.85, clip: 1.9, tintable: true }), ["armchair", "#7A4E33"], { tags: ["leather", "lounge chair", "swivel chair", "brown"] }),
  /* ---------- Bedroom ---------- */
  item("bedKing", "bedroom", "bed", "#9C9A96", [1.95, 2.15, 1.15], bedroom.bedKing, { tags: ["double bed", "king size"] }),
  item("bedQueen", "bedroom", "bed", "#8A5A33", [1.66, 2.12, 1.05], bedroom.bedQueen, { tags: ["double bed", "queen size"] }),
  item("bedSingle", "bedroom", "bed", "#C9A77C", [1.02, 2.05, 0.92], bedroom.bedSingle, { tags: ["kids bed"] }),
  item("bunkBed", "bedroom", "bunk", "#C9A77C", [1.1, 2.05, 1.75], bedroom.bunkBed, { tags: ["kids", "double decker"] }),
  item("wardrobe", "bedroom", "wardrobe", "#C9A77C", [1.8, 0.6, 2.1], bedroom.wardrobe, { tags: ["almirah", "cupboard"] }),
  item("sideTable", "bedroom", "table", "#5A3D2B", [0.48, 0.4, 0.95], bedroom.sideTable, { tags: ["nightstand", "bedside"] }),
  item("dressingTable", "bedroom", "mirror", "#C9A77C", [1.02, 0.75, 1.8], bedroom.dressingTable, { tags: ["vanity", "mirror"] }),
  item("studyDesk", "bedroom", "desk", "#C9A77C", [1.2, 0.6, 1.12], bedroom.studyDesk, { tags: ["work desk", "table"] }),
  item("studySet", "bedroom", "desk", "#C9A77C", [1.2, 1.2, 1.15], bedroom.studySet, { tags: ["desk and chair", "work from home"] }),
  item("chair", "bedroom", "chair", "#3A3A3C", [0.48, 0.5, 0.9], bedroom.chair),
  item("officeChair", "bedroom", "chair", "#3A3A3C", [0.62, 0.62, 1.15], bedroom.officeChair, { tags: ["desk chair", "swivel"] }),
  model("bedUpholstered", "bedroom", "bed", "#9C9A96", MESHY("bed-upholstered-grey.glb", [1.85, 2.1, 0.89], { rough: 0.92, flatten: 0.7, clip: 1.4, gain: 0.88, mul: "#F3EBDD", sat: 0.6, sheen: "#C8C2B8", sheenRough: 0.7, tintable: true }), ["bedKing", "#9C9A96"], { tags: ["double bed", "king size", "upholstered bed", "grey"] }),
  model("bedPlatform", "bedroom", "bed", "#B48E66", MESHY("bed-wooden-platform.glb", [1.63, 2.1, 0.93], { rough: 0.85, flatten: 0.85, clip: 1.3, gain: 0.86, mul: "#F3EBDD", sat: 0.62, deepen: 0.42 }), ["bedQueen", "#B48E66"], { tags: ["double bed", "queen size", "wooden bed", "platform bed"] }),
  /* ---------- Kitchen & dining ---------- */
  item("kitchenCounter", "kitchen", "counter", "#A9B49A", [2.43, 0.62, 2.22], kitchen.kitchenCounter, { tags: ["modular kitchen", "sink", "hob"] }),
  item("fridge", "kitchen", "fridge", "#B8BABC", [0.7, 0.7, 1.8], kitchen.fridge, { tags: ["refrigerator"] }),
  item("diningTable6", "kitchen", "table", "#8A5A33", [2.62, 1.75, 0.92], kitchen.diningTable6, { tags: ["dining set", "6 seater"] }),
  item("diningChair", "kitchen", "chair", "#8A5A33", [0.46, 0.5, 0.92], kitchen.diningChair),
  /* ---------- Pooja & decor ---------- */
  item("poojaUnit", "decor", "pooja", "#8A5A33", [0.94, 0.48, 1.98], decor.poojaUnit, { tags: ["mandir", "temple"] }),
  item("wallArt", "decor", "frame", "#A9B49A", [0.9, 0.04, 1.6], decor.wallArt, { tags: ["painting", "frame"] }),
  item("curtain", "decor", "curtain", "#CDBFA8", [1.75, 0.12, 2.5], decor.curtain, { tags: ["drapes"] }),
  model("diyaStand", "decor", "lamp", "#B08D57", MESHY("lamp-brass-diya-stand.glb", [0.56, 0.61, 1.05], { rough: 0.5, env: 0.8 }, vilakkuFlames), vilakkuStandIn, { tags: ["diya", "deepam", "vilakku", "brass lamp", "oil lamp", "pooja lamp"] }),
  /* ---------- Plants & trees ---------- */
  item("plantPot", "plants", "plant", "#B8664A", [0.6, 0.6, 1.05], living.plantPot, { tags: ["ficus", "indoor plant"] }),
  item("monstera", "plants", "plant", "#3E6B3A", [1.0, 1.0, 1.2], plants.monstera, { tags: ["indoor plant", "swiss cheese"] }),
  item("snakePlant", "plants", "plant", "#3E6B3A", [0.45, 0.45, 0.95], plants.snakePlant, { tags: ["sansevieria", "indoor plant"] }),
  item("arecaPalm", "plants", "palm", "#6F9150", [1.4, 1.4, 1.75], plants.arecaPalm, { tags: ["indoor palm"] }),
  model("monsteraReal", "plants", "plant", "#3E6B3A", MESHY("plant-monstera.glb", [0.92, 0.24, 1.0], { rough: 0.62 }), ["monstera", "#3E6B3A"], { tags: ["indoor plant", "swiss cheese", "terracotta pot", "monstera"] }),
  model("snakePlantReal", "plants", "plant", "#4F6B3A", MESHY("plant-snake.glb", [0.49, 0.45, 0.9], {}), ["snakePlant", "#3E6B3A"], { tags: ["sansevieria", "indoor plant", "stone pot", "snake plant"] }),
  item("tulsiKota", "plants", "pooja", "#E6E0D6", [0.62, 0.62, 1.35], plants.tulsiKota, { ...OUT, tags: ["tulsi", "holy basil", "brindavan"] }),
  item("neem", "plants", "tree", "#4F7A3A", [4.6, 4.6, 6.8], trees.neemTree, { ...OUT, tags: ["tree", "shade tree"] }),
  item("palm", "plants", "palm", "#6F9150", [4.5, 4.5, 7.6], trees.coconutPalm, { ...OUT, tags: ["coconut", "tree"] }),
  item("ashoka", "plants", "tree", "#3E5E30", [1.5, 1.5, 6.2], trees.ashokaTree, { ...OUT, tags: ["columnar", "polyalthia", "tree"] }),
  item("bougainvillea", "plants", "plant", "#C2287A", [1.9, 1.9, 1.8], trees.bougainvillea, { ...OUT, tags: ["flowering shrub", "flowers"] }),
  item("shrub", "plants", "plant", "#5E7F45", [1.0, 1.0, 0.92], trees.roundShrub, { ...OUT, tags: ["bush"] }),
  item("hedge", "plants", "hedge", "#3F6130", [2.0, 0.6, 1.1], () => trees.hedge(), { ...OUT, tags: ["boundary plants"] }),
  // procedural South Indian species (lib/scene/vegetation/species.ts), added with the plot-environment pass
  item("pongamia", "plants", "tree", "#4A6A36", [5.6, 5.6, 6.3], trees.pongamiaTree, { ...OUT, tags: ["kanuga", "karanj", "shade tree", "tree"] }),
  item("mango", "plants", "tree", "#3B5A2C", [5.4, 5.4, 6.1], trees.mangoTree, { ...OUT, tags: ["mango tree", "fruit tree", "tree"] }),
  item("rainTree", "plants", "tree", "#56703A", [10.5, 10.5, 7.7], trees.rainTree, { ...OUT, tags: ["samanea", "umbrella tree", "shade tree", "tree"] }),
  item("gulmohar", "plants", "tree", "#E0502A", [8.3, 8.3, 6.7], trees.gulmoharTree, { ...OUT, tags: ["flame tree", "delonix", "flowering tree", "tree"] }),
  item("croton", "plants", "plant", "#C9A23A", [0.85, 0.85, 1.05], trees.crotonShrub, { ...OUT, tags: ["variegated shrub", "bush"] }),
  item("hibiscus", "plants", "plant", "#C8283A", [1.45, 1.45, 1.6], trees.hibiscusShrub, { ...OUT, tags: ["mandaram", "flowering shrub", "flowers"] }),
  item("ixora", "plants", "plant", "#D8452E", [1.0, 1.0, 0.85], trees.ixoraShrub, { ...OUT, tags: ["jungle geranium", "flowering shrub", "flowers"] }),
  item("duranta", "plants", "hedge", "#A6B44A", [1.0, 1.0, 0.9], trees.durantaShrub, { ...OUT, tags: ["golden duranta", "bush"] }),
  item("topiary", "plants", "plant", "#3E5E30", [0.85, 0.85, 0.95], trees.topiaryBall, { ...OUT, tags: ["clipped ball", "bush"] }),
  item("arecaClump", "plants", "palm", "#7A8A3E", [1.4, 1.4, 1.9], trees.arecaClump, { ...OUT, tags: ["areca palm", "outdoor palm"] }),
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
const ALIASES: Record<string, string> = { sedan: "car", motorbike: "bike", motorcycle: "bike", coconut: "palm", coconutPalm: "palm", bush: "shrub", tulsi: "tulsiKota", queenBed: "bedQueen", kingBed: "bedKing",
  // ids used by an earlier build of the detailed models
  armchairSwivel: "armchairLeather", brassLamp: "diyaStand", monsteraPot: "monsteraReal" };
const BY_ID = new Map(LIBRARY.map((i) => [i.id, i]));
export const libById = (id: string) => BY_ID.get(id) ?? BY_ID.get(ALIASES[id] ?? "");
/** the GLB asset an object of this kind shows on Standard / HD (null: procedural only) */
export const glbSpecOf = (kind: string): GlbSpec | null => libById(kind)?.glb ?? null;
export const LIB_CATEGORIES: LibCategory[] = ["living", "bedroom", "kitchen", "decor", "plants", "outdoor", "vehicles", "people"];
