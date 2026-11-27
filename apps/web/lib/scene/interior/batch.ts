/**
 * Static batching for the interior kit. Every built-in element (walls, floors, joinery, fixtures) is
 * added here with a Finish; at the end each Finish becomes ONE merged mesh, so a whole furnished
 * flat is a few dozen draw calls. UVs are written in world metres (box-projected by face normal), and
 * materials are the metric (real-scale) library materials, so tiles, planks and veins are real size and run
 * continuously across rooms.
 *
 * `cut` is the dollhouse section height: architectural pieces are clipped to it (walls, door leaves,
 * tiles, curtains). Free-standing joinery opts out with `clip: false`.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { material, type MaterialId } from "@/lib/scene/materials";

export interface Finish { id: MaterialId; tint?: string }
export type V3 = [number, number, number];

export interface AddOpts {
  /** cast shadows (default true) */
  shadow?: boolean;
  /** "ceiling" meshes hide themselves when the camera is above the ceiling (iso view with walls up) */
  layer?: "main" | "ceiling";
  /** swap U/V (e.g. vertical wood grain on doors and shutters) */
  uvSwap?: boolean;
}
export interface BoxOpts extends AddOpts {
  /** rotation about Y (radians) around the box's own bottom-centre */
  rotY?: number;
  /** clip the top to the section cut (default true) */
  clip?: boolean;
  /** edge radius in metres: uses a rounded box (default 0 = sharp) */
  round?: number;
}

const fkey = (f: Finish) => `${f.id}|${f.tint ?? ""}`;
const _n = new THREE.Vector3();

/** project world-space UVs from position by dominant normal axis (metres) */
function worldUV(g: THREE.BufferGeometry, swap: boolean) {
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const nor = g.getAttribute("normal") as THREE.BufferAttribute;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    _n.fromBufferAttribute(nor, i);
    const ax = Math.abs(_n.x), ay = Math.abs(_n.y), az = Math.abs(_n.z);
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    let u: number, v: number;
    if (ay >= ax && ay >= az) { u = x; v = z; }
    else if (ax >= az) { u = z; v = y; }
    else { u = x; v = y; }
    if (swap) { const t = u; u = v; v = t; }
    uv[i * 2] = u; uv[i * 2 + 1] = v;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

interface Bucket { f: Finish; shadow: boolean; layer: "main" | "ceiling"; geos: THREE.BufferGeometry[] }

export class Batch {
  readonly cut: number;
  private buckets = new Map<string, Bucket>();
  private extras: THREE.Object3D[] = [];
  constructor(cut: number) { this.cut = cut; }

  /** add a geometry already positioned in flat-local coordinates (takes ownership) */
  add(geo: THREE.BufferGeometry, f: Finish, o: AddOpts = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal") g.deleteAttribute(name);
    if (!g.getAttribute("normal")) g.computeVertexNormals();
    worldUV(g, !!o.uvSwap);
    const shadow = o.shadow ?? true, layer = o.layer ?? "main";
    // one mesh per material (and layer): it casts shadows if any of its parts should
    const k = `${fkey(f)}|${layer}`;
    let b = this.buckets.get(k);
    if (!b) { b = { f, shadow, layer, geos: [] }; this.buckets.set(k, b); }
    b.shadow ||= shadow;
    b.geos.push(g);
  }

  /** add a geometry with a transform */
  put(geo: THREE.BufferGeometry, f: Finish, m: THREE.Matrix4, o: AddOpts = {}) {
    geo.applyMatrix4(m);
    this.add(geo, f, o);
  }

  /**
   * Box of size [w, h, d] whose BOTTOM-centre is at pos. Clipped at the section cut unless clip:false.
   * Returns the clipped height (0 if nothing was added).
   */
  box(size: V3, pos: V3, f: Finish, o: BoxOpts = {}): number {
    let [w, h, d] = size;
    const y0 = pos[1];
    if (o.clip !== false && y0 + h > this.cut) h = this.cut - y0;
    if (h < 0.002 || w < 0.001 || d < 0.001) return 0;
    const r = Math.min(o.round ?? 0, w / 2 - 0.0005, h / 2 - 0.0005, d / 2 - 0.0005);
    const geo = r > 0.002 ? new RoundedBoxGeometry(w, h, d, 1, r) : new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Matrix4().makeTranslation(0, h / 2, 0);
    if (o.rotY) m.premultiply(new THREE.Matrix4().makeRotationY(o.rotY));
    m.premultiply(new THREE.Matrix4().makeTranslation(pos[0], y0, pos[2]));
    this.put(geo, f, m, o);
    return h;
  }

  /** axis-aligned box from min/max corners (x0,y0,z0)-(x1,y1,z1) */
  aabb(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, f: Finish, o: BoxOpts = {}) {
    return this.box([Math.abs(x1 - x0), y1 - y0, Math.abs(z1 - z0)], [(x0 + x1) / 2, y0, (z0 + z1) / 2], f, o);
  }

  /** vertical cylinder, bottom at pos.y (clipped) */
  cyl(r: number, h: number, pos: V3, f: Finish, o: BoxOpts & { seg?: number; rTop?: number } = {}) {
    if (o.clip !== false && pos[1] + h > this.cut) h = this.cut - pos[1];
    if (h < 0.002) return 0;
    const g = new THREE.CylinderGeometry(o.rTop ?? r, r, h, o.seg ?? 16);
    this.put(g, f, new THREE.Matrix4().makeTranslation(pos[0], pos[1] + h / 2, pos[2]), o);
    return h;
  }

  /** non-batched objects (lights, special meshes) */
  extra(o: THREE.Object3D) { this.extras.push(o); }

  build(name = "interior"): THREE.Group {
    const g = new THREE.Group();
    g.name = name;
    for (const b of this.buckets.values()) {
      const merged = mergeGeometries(b.geos, false);
      for (const x of b.geos) x.dispose();
      if (!merged) continue;
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, material(b.f.id, b.f.tint ? { tint: b.f.tint } : {}));
      mesh.name = `${name}:${fkey(b.f)}`;
      mesh.castShadow = b.shadow;
      mesh.receiveShadow = true;
      mesh.userData.static = true;
      if (b.layer === "ceiling") hideFromAbove(mesh);
      g.add(mesh);
    }
    for (const e of this.extras) g.add(e);
    if (typeof window !== "undefined" && (window as unknown as { __interiorDebug?: boolean }).__interiorDebug !== false) console.info(`[interior] ${name}: ${g.children.filter((c) => (c as THREE.Mesh).isMesh).length} meshes, ${triCount(g)} tris, ${this.extras.length} extras`);
    return g;
  }
}

/**
 * Ceiling elements must not block the view when the camera looks into the flat from above (walls up,
 * dollhouse off). They skip drawing for any camera above their lowest point (shadow passes are
 * unaffected; ceilings never cast shadows anyway).
 */
export const CEILING_HIDE_Y = 2.55;
function hideFromAbove(mesh: THREE.Mesh) {
  mesh.userData.noMerge = true;
  mesh.castShadow = false;
  mesh.onBeforeRender = (_r, _s, camera) => {
    const cy = camera.matrixWorld.elements[13];
    const my = mesh.matrixWorld.elements[13] + CEILING_HIDE_Y;
    mesh.geometry.setDrawRange(0, cy > my ? 0 : Infinity);
  };
}

/** triangle count of a built group (for budgets / debugging) */
export function triCount(o: THREE.Object3D) {
  let n = 0;
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (!m.isMesh) return;
    const g = m.geometry;
    n += (g.index ? g.index.count : g.getAttribute("position").count) / 3;
  });
  return Math.round(n);
}
