/**
 * Detailed library models from optimised GLB files (public/models/meshy/<id>.glb, built by
 * scripts/optimize-meshy.mjs: meshopt-compressed, quantised, WebP textures; CC0, see CREDITS.md).
 *
 * The library contract is synchronous (LibItem.build(colour) returns a Group right away), so GLBs are an
 * async upgrade on top of the procedural model:
 *   1. the canvas calls preloadGlb(ids) for the GLB-backed items present in the scene doc;
 *   2. until an asset is ready, build() returns the procedural model (no gaps, no placeholder boxes);
 *   3. when it is ready, listeners fire once (subscribeGlb); the canvas rebuilds only the affected objects
 *      and invalidates the frame (and the one-shot contact / baked shadows).
 * Each file is fetched and parsed once per session (de-duplicated in-flight). Instances are clones that
 * SHARE the template's geometry, materials and textures, so they are never disposed per object (same rule
 * as baked() procedural models). A failed fetch / parse is remembered: that item keeps its procedural model.
 * Nothing here runs on the server: preloadGlb() is a no-op without `window`, and the loader is imported lazily.
 */
import * as THREE from "three";
import type { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export const GLB_BASE = "/models/meshy/";

/** per-asset runtime options (file name = id) */
const ASSETS: Record<string, { foliage?: boolean }> = {
  "sofa-charcoal": {}, "sofa-anthracite": {}, "sofa-mustard": {}, "armchair-leather-swivel": {},
  "bed-upholstered-grey": {}, "bed-wooden-platform": {}, "lamp-brass-diya-stand": {},
  // thin leaf blades need both faces
  "plant-monstera": { foliage: true }, "plant-snake": { foliage: true },
};
export const GLB_ASSET_IDS = Object.keys(ASSETS);

type State = "loading" | "ready" | "error";
interface Entry { state: State; template?: THREE.Group; bytes: number; promise: Promise<void> }
const entries = new Map<string, Entry>();
const listeners = new Set<() => void>();
let version = 0;

const DEV = process.env.NODE_ENV !== "production";
function emit() {
  version++;
  if (DEV && typeof window !== "undefined") {
    let loaded = 0, pending = 0, failed = 0, bytes = 0;
    for (const e of entries.values()) { if (e.state === "ready") loaded++; else if (e.state === "loading") pending++; else failed++; bytes += e.bytes; }
    (window as unknown as { __maplyGlb?: object }).__maplyGlb = { loaded, pending, failed, bytes, ids: [...entries].map(([k, e]) => `${k}:${e.state}`) };
  }
  listeners.forEach((l) => l());
}

let loaderP: Promise<GLTFLoader> | null = null;
function loader() {
  loaderP ??= Promise.all([
    import("three/examples/jsm/loaders/GLTFLoader.js"),
    import("three/examples/jsm/libs/meshopt_decoder.module.js"),
  ]).then(async ([{ GLTFLoader }, { MeshoptDecoder }]) => {
    await MeshoptDecoder.ready;
    const l = new GLTFLoader();
    l.setMeshoptDecoder(MeshoptDecoder);
    return l;
  });
  return loaderP;
}

/** one-time preparation of a loaded scene into a template: floor-centre origin, shadows, material sides */
function prepare(id: string, scene: THREE.Object3D): THREE.Group {
  const opt = ASSETS[id] ?? {};
  const root = new THREE.Group();
  root.name = `glb:${id}`;
  // keep the file's node transforms: quantisation stores its dequantisation scale/offset on the node
  root.add(scene);
  root.updateMatrixWorld(true);
  // the optimiser already puts the origin at the floor centre; re-centre defensively if a file is off
  const box = new THREE.Box3().setFromObject(scene);
  const c = box.getCenter(new THREE.Vector3());
  if (Math.abs(c.x) > 0.01 || Math.abs(c.z) > 0.01 || Math.abs(box.min.y) > 0.01) {
    scene.position.x -= c.x; scene.position.z -= c.z; scene.position.y -= box.min.y;
  }
  scene.traverse((o) => {
    const me = o as THREE.Mesh;
    if (!me.isMesh) return;
    me.castShadow = true;
    me.receiveShadow = true;
    // the studio pipeline must leave these meshes alone (no metric UV rewrite, no merge, no dispose)
    me.userData.metricUV = true;
    me.userData.noMerge = true;
    me.userData.libShared = true;
    for (const m of (Array.isArray(me.material) ? me.material : [me.material]) as THREE.MeshStandardMaterial[]) {
      m.userData.glb = id;
      // Meshy exports everything double-sided; solid furniture is closed, so render front faces only
      // (half the fragment work, no self-shadow acne on back faces). Leaves keep both sides.
      m.side = opt.foliage ? THREE.DoubleSide : THREE.FrontSide;
      m.shadowSide = opt.foliage ? THREE.DoubleSide : null;
      for (const t of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap, m.aoMap]) if (t) t.anisotropy = 4;
      m.needsUpdate = true;
    }
  });
  root.userData.noMerge = true;
  root.userData.glb = id;
  root.updateMatrixWorld(true);
  return root;
}

async function fetchOne(id: string, e: Entry) {
  const res = await fetch(`${GLB_BASE}${id}.glb`);
  if (!res.ok) throw new Error(`GLB ${id}: HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  e.bytes = buf.byteLength;
  const l = await loader();
  const gltf = await l.parseAsync(buf, GLB_BASE);
  e.template = prepare(id, gltf.scene);
  e.state = "ready";
}

/**
 * Start loading these assets (unknown ids are ignored). Resolves when all of them have settled
 * (ready or failed). Already loaded / in-flight assets are not fetched again.
 */
export function preloadGlb(ids: Iterable<string>): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  const waits: Promise<void>[] = [];
  for (const id of ids) {
    if (!(id in ASSETS)) continue;
    let e = entries.get(id);
    if (!e) {
      const entry: Entry = { state: "loading", bytes: 0, promise: Promise.resolve() };
      entry.promise = fetchOne(id, entry)
        .catch((err) => {
          entry.state = "error";
          entry.template = undefined;
          if (DEV) console.warn(`[glb] ${id} failed, keeping the procedural model`, err);
        })
        .finally(emit);
      entries.set(id, entry);
      e = entry;
      emit();
    }
    waits.push(e.promise);
  }
  return Promise.all(waits).then(() => undefined);
}

export const glbReady = (id: string) => entries.get(id)?.state === "ready";
/** true while this asset has not settled yet (not requested counts as pending) */
export const glbPending = (id: string) => id in ASSETS && entries.get(id)?.state !== "ready" && entries.get(id)?.state !== "error";

/** a fresh instance (shared geometry / materials) of a loaded asset, or null if not loaded */
export function glbInstance(id: string): THREE.Group | null {
  const e = entries.get(id);
  if (!e || e.state !== "ready" || !e.template) return null;
  const g = e.template.clone(true);
  g.userData = { noMerge: true, libShared: true, glb: id };
  return g;
}

/** change notifications (an asset became ready or failed) */
export function subscribeGlb(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; }
export const glbVersion = () => version;
