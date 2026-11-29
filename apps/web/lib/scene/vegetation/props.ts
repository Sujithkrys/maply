/**
 * Trees and planting for the plot environment. OWNER: the vegetation builder (lib/scene/vegetation/**).
 *
 * Stable entry points (called by lib/scene/arch/street.ts, neighbourhood.ts and the garden layout):
 *   plantTree(k, kind, pos, opts)  -> one tree at a kit-local position (y = the ground it stands on). Every kind is
 *                                    recorded as a kit prop and built by vegetationProps():
 *                                      "neem" | "pongamia" | "mango" | "raintree" | "gulmohar" | "palm" | "ashoka"
 *                                      "model"  = a mixed avenue species picked from the position (no random draws)
 *                                    opts: rotY, scale, h (target height, m; overrides scale), mulch (soft soil circle
 *                                    at the base, opt-in), guard ("ms" | "brick" tree guard, opt-in)
 *   treeTone(r)                    -> kept for callers (consumes one random number); tone no longer drives colour
 *   vegetationProps(props)         -> build-plot hands over every vegetation prop the kits requested and gets one
 *                                    Object3D back: all planting merged into 4 meshes (bark / foliage x shadow
 *                                    casting or not), LOD chosen per item by distance from the plot centre:
 *                                      Standard  near < 25 m full trees | mid < 60 m clustered | far impostors
 *                                      Lite      near < 15 m            | mid < 35 m            | far impostors,
 *                                                no grass tufts, no ground cover cards, half-resolution atlas
 *                                    Only items within 30 m (Lite 20 m) cast shadows.
 * Positions and the random stream belong to the caller: evaluate opts in a fixed order so scenes stay
 * deterministic (every copy, thumbnail and share link must match).
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Kit, Mref, Prop, V3 } from "@/lib/scene/arch/kit";
import { renderState } from "@/lib/scene/materials";
import { tickWind } from "./wind";
import { barkMaterial, leafDepthMaterial, leafMaterial } from "./shading";
import {
  NOMINAL_H, bedGeo, hedgeGeo, impostorGeo, mulchGeo, shrubGeo, treeGeo, tuftsGeo,
  type BedKind, type GB, type HedgeKind, type ShrubKind, type TreeSpecies,
} from "./species";

/** vegetation items the kits can request as props */
export const VEG_PROP_KINDS = [
  // trees
  "neem", "ashoka", "palm", "pongamia", "mango", "raintree", "gulmohar",
  // shrubs
  "bougainvillea", "shrub", "croton", "hibiscus", "ixora", "duranta", "areca", "topiary",
  // areas (dimensions travel in the prop's extras, see `extras` below)
  "hedgeRow", "bed", "tufts", "mulch",
] as const;
export type VegPropKind = (typeof VEG_PROP_KINDS)[number];
export const isVegProp = (kind: string): kind is VegPropKind => (VEG_PROP_KINDS as readonly string[]).includes(kind);

const TREES: ReadonlySet<string> = new Set<TreeSpecies>(["neem", "ashoka", "palm", "pongamia", "mango", "raintree", "gulmohar"]);
const SHRUBS: ReadonlySet<string> = new Set<ShrubKind>(["bougainvillea", "shrub", "croton", "hibiscus", "ixora", "duranta", "areca", "topiary"]);

/** what plantTree() can plant */
export type TreeKind = TreeSpecies | "model";

export interface PlantTreeOpts {
  /** Y rotation */
  rotY?: number;
  /** uniform scale (1 = the species' nominal size: neem 7.2 m, pongamia 6.6, mango 6.8, rain tree 9, gulmohar 7.4, palm 8.6, ashoka 6.4) */
  scale?: number;
  /** target height (m); overrides scale */
  h?: number;
  /** legacy "model" options (accepted, no longer needed) */
  tone?: Mref;
  near?: boolean;
  r?: () => number;
  /** a soft mulch / soil circle at the base (off by default: the street builds its own tree pits) */
  mulch?: boolean;
  /** a tree guard around the trunk (recorded in the kit: library metal / brick) */
  guard?: "ms" | "brick";
}

/* ---------------- extras: dimensions of area props (hedges, beds, tufts) ---------------- */
interface Extra { w?: number; d?: number; h?: number; kind?: string; seed?: number; density?: number; tint?: string }
const extras = new WeakMap<Prop, Extra>();
function propX(k: Kit, kind: VegPropKind, pos: V3, rotY: number, scale: number, x: Extra) {
  k.prop(kind, pos, rotY, scale);
  extras.set(k.props[k.props.length - 1], x);
}
/** record an axis-aligned area prop from two kit-local corners (world AABB resolved here, mirroring included) */
export function areaProp(k: Kit, kind: VegPropKind, a: V3, b: V3, x: Extra) {
  const wa = k.world(a), wb = k.world(b);
  const w = Math.abs(wb[0] - wa[0]), d = Math.abs(wb[2] - wa[2]);
  if (w < 0.05 || d < 0.05) return;
  // the prop position is stored in world space by Kit.prop: pass the local centre
  propX(k, kind, [(a[0] + b[0]) / 2, Math.min(a[1], b[1]), (a[2] + b[2]) / 2], 0, 1, { ...x, w, d });
}

/* ---------------- the stable entry points ---------------- */
/** the old canopy tones (kept so callers' random streams are unchanged; colour now comes from the species) */
const TONES: Mref[] = [{ id: "paint.white", tint: "#6C8A5B" }, { id: "paint.white", tint: "#779466" }, { id: "paint.white", tint: "#829E70" }];
/** a seeded canopy tone (consumes one random number) */
export const treeTone = (r: () => number): Mref => TONES[Math.floor(r() * TONES.length)];

/** avenue mix for "model" trees: neem and pongamia lead, a few gulmohar, mango and rain trees */
const MIX: [TreeSpecies, number][] = [["neem", 0.34], ["pongamia", 0.3], ["gulmohar", 0.13], ["mango", 0.13], ["raintree", 0.1]];
function hash2(x: number, z: number) {
  let h = Math.imul(Math.round(x * 10) | 0, 73856093) ^ Math.imul(Math.round(z * 10) | 0, 19349663);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** plant one tree at pos (kit-local; y = the ground / verge top) */
export function plantTree(k: Kit, kind: TreeKind, pos: V3, o: PlantTreeOpts = {}) {
  const w = k.world(pos);
  let sp: TreeSpecies;
  if (kind === "model") {
    let x = hash2(w[0], w[2]);
    sp = MIX[MIX.length - 1][0];
    for (const [s, p] of MIX) { if (x < p) { sp = s; break; } x -= p; }
  } else sp = kind;
  const scale = o.h ? o.h / NOMINAL_H[sp] : o.scale ?? (kind === "model" ? 1.05 + hash2(w[2], w[0]) * 0.3 : 1);
  const rot = o.rotY ?? hash2(w[0] + 3.3, w[2]) * Math.PI * 2;
  k.prop(sp, pos, rot, scale);
  if (o.mulch) propX(k, "mulch", [pos[0], pos[1] + 0.012, pos[2]], rot, 1, { w: sp === "palm" || sp === "ashoka" ? 1.1 : 1.4 });
  if (o.guard) treeGuard(k, pos, o.guard);
}

/** a tree guard: an MS-bar cage or a low honeycomb brick ring (merged into the kit with library materials) */
function treeGuard(k: Kit, p: V3, kind: "ms" | "brick") {
  const [x, y, z] = p;
  if (kind === "brick") {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      k.box("brick.red", [x + Math.cos(a) * 0.45, y, z + Math.sin(a) * 0.45], [0.26, 0.42, 0.11], { rotY: -a + Math.PI / 2 });
    }
    return;
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    k.cyl("metal.black", [x + Math.cos(a) * 0.36, y, z + Math.sin(a) * 0.36], 0.009, 1.5, { seg: 4 });
  }
  for (const hh of [0.35, 1.45]) for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    k.hcyl("metal.black", [x + Math.cos(a) * 0.333, y + hh, z + Math.sin(a) * 0.333], 0.008, 0.28, -a + Math.PI / 2, { seg: 4 });
  }
}

/* ---------------- props -> merged scene geometry ---------------- */
type Bucket = "barkCast" | "leafCast" | "bark" | "leaf";
interface Bands { near: number; mid: number; cast: number; tufts: number }
const BANDS: Record<"std" | "lite", Bands> = {
  std: { near: 25, mid: 60, cast: 30, tufts: 22 },
  lite: { near: 15, mid: 35, cast: 20, tufts: 0 },
};

/** per-tree colour variation: lighter / darker, a little drier or lusher (deterministic from position) */
function treeTint(x: number, z: number) {
  const a = hash2(x + 1.7, z - 2.1), b = hash2(z + 5.3, x);
  const l = 0.88 + a * 0.22;
  const dry = b < 0.18 ? 0.08 : 0;
  return new THREE.Color(l * (1 + dry), l * (1 + dry * 0.5), l * (1 - dry * 1.6));
}

function place(g: THREE.BufferGeometry, m: THREE.Matrix4, tint: THREE.Color | null) {
  const c = g.clone();
  c.applyMatrix4(m);
  if (tint) {
    const col = c.getAttribute("color") as THREE.BufferAttribute;
    for (let i = 0; i < col.count; i++) col.setXYZ(i, col.getX(i) * tint.r, col.getY(i) * tint.g, col.getZ(i) * tint.b);
  }
  return c;
}

/**
 * Build the vegetation props a scene requested: every tree / shrub / hedge / bed / tuft patch merged into four
 * meshes (bark + foliage, shadow-casting or not), LOD per item by distance from the plot centre.
 * Returns null when there is nothing to add.
 */
export function vegetationProps(props: Prop[], opts: { lite?: boolean; cam?: [number, number] } = {}): THREE.Object3D | null {
  const list = props.filter((p) => isVegProp(p.kind));
  if (!list.length) return null;
  const lite = opts.lite ?? renderState().tier === "lite";
  // detail follows the hero camera too: a verge tree next to the camera is drawn at full LOD (shadows stay
  // banded around the plot centre)
  const cam = opts.cam;
  const lodDist = (x: number, z: number) => Math.min(Math.hypot(x, z), cam ? Math.hypot(x - cam[0], z - cam[1]) * 1.25 : Infinity);
  const B = BANDS[lite ? "lite" : "std"];
  const out: Record<Bucket, THREE.BufferGeometry[]> = { barkCast: [], leafCast: [], bark: [], leaf: [] };
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), t = new THREE.Vector3();
  const add = (geo: THREE.BufferGeometry, cast: boolean, isBark: boolean, tint: THREE.Color | null) => {
    out[isBark ? (cast ? "barkCast" : "bark") : cast ? "leafCast" : "leaf"].push(place(geo, m, tint));
  };
  const addGB = (gb: GB, cast: boolean) => { if (gb.idx.length) { const g = gb.geometry(); add(g, cast, false, null); g.dispose(); } };
  let seq = 0;
  for (const p of list) {
    const [x, y, z] = p.pos;
    const dist = lodDist(x, z);
    const cast = Math.hypot(x, z) < B.cast;
    // Lite: no full-skeleton trees; clustered trees up to 35 m, impostors beyond
    const lod: 0 | 1 | 2 = dist < B.near ? (lite ? 1 : 0) : dist < B.mid ? 1 : 2;
    const ex = extras.get(p) ?? {};
    seq++;
    if (TREES.has(p.kind)) {
      const sp = p.kind as TreeSpecies;
      m.compose(t.set(x, y, z), q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, p.rotY), s.setScalar(p.scale));
      const tint = treeTint(x, z);
      if (lod === 2) { add(impostorGeo(sp), false, false, tint); continue; }
      const variant = Math.floor(hash2(x - 9.1, z + 4.4) * 3);
      const g = treeGeo(sp, lod, variant);
      add(g.bark, cast, true, null);
      add(g.leaf, cast, false, tint);
    } else if (SHRUBS.has(p.kind)) {
      if (lod === 2 && (lite || dist > B.mid * 1.4)) continue;
      m.compose(t.set(x, y, z), q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, p.rotY), s.setScalar(p.scale));
      const g = shrubGeo(p.kind as ShrubKind, lod ? 1 : 0, Math.floor(hash2(x, z) * 2));
      if (lod === 0) add(g.bark, cast, true, null);
      add(g.leaf, cast && dist < B.cast * 0.7, false, treeTint(x, z));
    } else if (p.kind === "hedgeRow") {
      // long hedges are cut into ~5 m pieces so each piece takes its own LOD
      const W = ex.w ?? 1, D = ex.d ?? 0.6, H = ex.h ?? 1;
      const alongX = W >= D, L = alongX ? W : D, Dp = alongX ? D : W;
      const n = Math.max(1, Math.round(L / 5));
      for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n - 0.5;
        const cx = x + (alongX ? f * L : 0), cz = z + (alongX ? 0 : f * L);
        const d2 = lodDist(cx, cz);
        const l2: 0 | 1 | 2 = d2 < B.near ? (lite ? 1 : 0) : d2 < B.mid && !lite ? 1 : 2;
        m.compose(t.set(cx, y, cz), q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, alongX ? 0 : Math.PI / 2), s.setScalar(1));
        addGB(hedgeGeo(L / n + 0.002, H, Dp, (ex.kind as HedgeKind) ?? "ficus", l2, (ex.seed ?? seq) * 13 + i), d2 < B.cast * 0.6);
      }
    } else if (p.kind === "bed") {
      if (lod === 2) continue;
      m.compose(t.set(x, y, z), q.identity(), s.setScalar(1));
      addGB(bedGeo(ex.w ?? 1, ex.d ?? 0.4, (ex.kind as BedKind) ?? "mixed", lod, (ex.seed ?? seq) * 7, lite ? (ex.density ?? 1) * 0.6 : ex.density ?? 1), false);
    } else if (p.kind === "tufts") {
      if (!B.tufts || dist > B.tufts + Math.max(ex.w ?? 0, ex.d ?? 0) / 2) continue;
      m.compose(t.set(x, y, z), q.identity(), s.setScalar(1));
      const tint = ex.tint ? new THREE.Color(ex.tint) : undefined;
      // thin out with distance so the cost stays where the camera looks
      const fade = THREE.MathUtils.clamp(1.3 - dist / B.tufts, 0.25, 1);
      addGB(tuftsGeo(ex.w ?? 1, ex.d ?? 1, ex.kind === "wild", (ex.seed ?? seq) * 5, (ex.density ?? 1) * fade, tint), false);
    } else if (p.kind === "mulch") {
      if (lod === 2) continue;
      m.compose(t.set(x, y, z), q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, p.rotY), s.setScalar(1));
      addGB(mulchGeo((ex.w ?? 1.4) / 2), false);
    }
  }
  const g = new THREE.Group();
  g.name = "vegetation";
  let tris = 0;
  for (const [name, geos] of Object.entries(out) as [Bucket, THREE.BufferGeometry[]][]) {
    if (!geos.length) continue;
    const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (geos.length > 1) geos.forEach((x) => x.dispose());
    if (!merged) continue;
    merged.computeBoundingSphere(); merged.computeBoundingBox();
    const isBark = name.startsWith("bark");
    const me = new THREE.Mesh(merged, isBark ? barkMaterial() : leafMaterial(lite));
    // leaf shadows: a stricter alpha cut in the shadow pass so crowns cast dappled shade, not solid blots
    if (!isBark && name === "leafCast") me.customDepthMaterial = leafDepthMaterial(lite);
    me.name = `vegetation:${name}`;
    me.castShadow = name.endsWith("Cast");
    me.receiveShadow = true;
    me.userData.noMerge = true;
    me.userData.metricUV = true;
    // fresh merged geometry, owned by this mesh: the studio disposes it on rebuild
    me.userData.ownGeo = true;
    me.userData.vegetation = true;
    if (!isBark) me.onBeforeRender = tickWind;
    tris += (merged.index ? merged.index.count : merged.getAttribute("position").count) / 3;
    g.add(me);
  }
  g.userData.tris = tris;
  // dev / review hook: what the planting costs (read by the budget check in the review scripts)
  if (typeof window !== "undefined" && process.env.NODE_ENV !== "production") (window as unknown as { __vegStats?: unknown }).__vegStats = { tier: lite ? "lite" : "std", tris, draws: g.children.length, items: list.length, meshes: g.children.map((c) => `${c.name}:${((c as THREE.Mesh).geometry.index?.count ?? 0) / 3}`) };
  return g;
}
