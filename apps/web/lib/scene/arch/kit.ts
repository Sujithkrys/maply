/**
 * Architecture kit core: a small "geometry recorder" that every parametric element writes into.
 *
 * - Elements are authored in metres in a LOCAL frame (push/pop transforms, e.g. a wall's
 *   u = along the wall, v = up, w = outward normal) and recorded per material.
 * - UVs are recomputed in WORLD metres (box projection per triangle) so every texture is real-scale
 *   and continuous across pieces; meshes use the library's metric materials (`material(id)`).
 *   Sloped roofs pass their own along-slope UVs (uv: "keep").
 * - build() merges everything per material into one mesh each (static architecture = a few dozen
 *   draw calls whatever the template), see spec §7.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { material, type MaterialId } from "@/lib/scene/materials";
import type { VegPropKind } from "@/lib/scene/vegetation/props";
import type { StreetPropKind } from "@/lib/scene/arch/street";
import type { NeighbourhoodPropKind } from "@/lib/scene/arch/neighbourhood";

export type V3 = [number, number, number];
/** a material reference: a library id, optionally tinted (finish variations, user colour picks) */
export type Mref = MaterialId | { id: MaterialId; tint?: string };

export interface AddOpts {
  /** cast shadows (default true; glass, lamps and ground never do) */
  cast?: boolean;
  /** "box" = world-metre box projection (default), "keep" = geometry already has metre UVs */
  uv?: "box" | "keep";
}

const NO_CAST: ReadonlySet<MaterialId> = new Set<MaterialId>(["glass.clear", "glass.tinted", "glass.frosted", "led.warm", "water.pool"]);
const refId = (m: Mref) => (typeof m === "string" ? m : m.id);
/**
 * materials whose tints are baked into a vertex colour instead of a material per tint: every tint of these ids
 * shares ONE material and ONE draw (neighbour paints, Sintex tanks), see Kit.geo / Kit.build
 */
const VERTEX_TINT: ReadonlySet<MaterialId> = new Set<MaterialId>(["paint.exterior", "plastic.tank"]);
const refKey = (m: Mref) => (typeof m === "string" ? m : VERTEX_TINT.has(m.id) ? `${m.id}|vc` : `${m.id}|${m.tint ?? ""}`);

/* ---------- shared source geometries (cloned + transformed on record) ---------- */
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
const cylCache = new Map<string, THREE.BufferGeometry>();
function cylGeo(seg: number, ratio: number) {
  const k = `${seg}|${ratio.toFixed(3)}`;
  let g = cylCache.get(k);
  if (!g) { g = new THREE.CylinderGeometry(0.5 * ratio, 0.5, 1, seg, 1).toNonIndexed(); cylCache.set(k, g); }
  return g;
}
const chamferCache = new Map<string, THREE.BufferGeometry>();
/** box w×h×d centred at origin with every edge chamfered by c (ExtrudeGeometry, 1 bevel segment) */
export function chamferBox(w: number, h: number, d: number, c: number): THREE.BufferGeometry {
  const k = `${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}|${c.toFixed(3)}`;
  let g = chamferCache.get(k);
  if (g) return g;
  c = Math.min(c, w / 3, h / 3, d / 3);
  const iw = w / 2 - c, ih = h / 2 - c, k2 = c * 0.6;
  const s = new THREE.Shape();
  s.moveTo(-iw + k2, -ih); s.lineTo(iw - k2, -ih); s.lineTo(iw, -ih + k2); s.lineTo(iw, ih - k2);
  s.lineTo(iw - k2, ih); s.lineTo(-iw + k2, ih); s.lineTo(-iw, ih - k2); s.lineTo(-iw, -ih + k2); s.closePath();
  g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * c, bevelEnabled: true, bevelThickness: c, bevelSize: c, bevelSegments: 1, curveSegments: 1 });
  g.translate(0, 0, -(d - 2 * c) / 2);
  chamferCache.set(k, g);
  return g;
}

function clean(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src.clone();
  for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal" && name !== "uv") g.deleteAttribute(name);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array((g.attributes.position.count) * 2), 2));
  g.clearGroups();
  return g;
}

/** per-triangle box projection in world metres: walls get (horizontal, y), floors get (x, z) */
function boxUV(g: THREE.BufferGeometry) {
  const p = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    n.subVectors(c, b).cross(a.clone().sub(b));
    const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
    for (let j = 0; j < 3; j++) {
      const v = j === 0 ? a : j === 1 ? b : c;
      if (ay >= ax && ay >= az) uv.setXY(i + j, v.x, v.z);
      else if (ax >= az) uv.setXY(i + j, n.x > 0 ? -v.z : v.z, v.y);
      else uv.setXY(i + j, n.z > 0 ? v.x : -v.x, v.y);
    }
  }
  uv.needsUpdate = true;
}

interface Bucket { ref: Mref; cast: boolean; vc: boolean; geos: THREE.BufferGeometry[] }
const _tc = new THREE.Color();

/** deterministic noise for builders (seeded; every copy of a scene matches) */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0; s ^= s >>> 13; return (s >>> 0) / 4294967296; };
}

/**
 * library items (trees, flowering shrubs, two-wheelers...) a builder asks for; build-plot instantiates them.
 * Each owner declares its own kinds: vegetation (lib/scene/vegetation/props.ts), street, neighbourhood.
 */
export type PropKind = VegPropKind | StreetPropKind | NeighbourhoodPropKind;
export interface Prop { kind: PropKind; pos: V3; rotY: number; scale: number; color?: string }

export class Kit {
  private frame = new THREE.Matrix4();
  private stack: THREE.Matrix4[] = [];
  private buckets = new Map<string, Bucket>();
  /** points of interest for other systems (night lights, street trees) */
  readonly lamps: V3[] = [];
  readonly treeSpots: V3[] = [];
  readonly props: Prop[] = [];
  tris = 0;
  /** while true nothing recorded casts shadows (far context: keeps distant geometry out of the shadow pass) */
  castOff = false;

  /* ---- frames ---- */
  push(m: THREE.Matrix4) { this.stack.push(this.frame.clone()); this.frame.multiply(m); return this; }
  pop() { this.frame = this.stack.pop() ?? new THREE.Matrix4(); return this; }
  /** run fn in a translated / Y-rotated sub-frame */
  at(pos: V3, rotY: number, fn: () => void) {
    this.push(new THREE.Matrix4().makeRotationY(rotY).setPosition(pos[0], pos[1], pos[2]));
    try { fn(); } finally { this.pop(); }
  }
  /** world position of a local point (for lamps etc.) */
  world(p: V3): V3 { const v = new THREE.Vector3(...p).applyMatrix4(this.frame); return [v.x, v.y, v.z]; }

  /** request a library item at a local point (world position + mirroring resolved here) */
  prop(kind: PropKind, pos: V3, rotY = 0, scale = 1, color?: string) {
    const mirrored = this.frame.determinant() < 0;
    this.props.push({ kind, pos: this.world(pos), rotY: mirrored ? -rotY : rotY, scale, color });
    return this;
  }

  /* ---- recording ---- */
  geo(m: Mref, src: THREE.BufferGeometry, local?: THREE.Matrix4, o: AddOpts = {}) {
    const g = clean(src);
    const mat = local ? this.frame.clone().multiply(local) : this.frame;
    g.applyMatrix4(mat);
    if (mat.determinant() < 0) {
      // mirrored frame: flip winding so faces stay outward
      const p = g.attributes.position as THREE.BufferAttribute, n = g.attributes.normal as THREE.BufferAttribute, u = g.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i += 3) for (const at of [p, n, u]) {
        const s = at.itemSize;
        for (let k = 0; k < s; k++) { const t = at.array[(i + 1) * s + k]; (at.array as Float32Array)[(i + 1) * s + k] = at.array[(i + 2) * s + k]; (at.array as Float32Array)[(i + 2) * s + k] = t; }
      }
    }
    if (o.uv !== "keep") boxUV(g);
    const cast = !this.castOff && (o.cast ?? !NO_CAST.has(refId(m)));
    const vc = VERTEX_TINT.has(refId(m));
    if (vc) {
      // the tint travels as a (linear) vertex colour: one material + one draw for every tint of this id
      _tc.set(typeof m === "string" || !m.tint ? "#FFFFFF" : m.tint);
      const n = g.attributes.position.count, col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { col[i * 3] = _tc.r; col[i * 3 + 1] = _tc.g; col[i * 3 + 2] = _tc.b; }
      g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    }
    const key = `${refKey(m)}|${cast ? 1 : 0}`;
    let bk = this.buckets.get(key);
    if (!bk) { bk = { ref: m, cast, vc, geos: [] }; this.buckets.set(key, bk); }
    bk.geos.push(g);
    this.tris += g.attributes.position.count / 3;
    return this;
  }

  /** box sized [w,h,d] whose BOTTOM-centre sits at pos; c = edge chamfer (m) */
  box(m: Mref, pos: V3, size: V3, o: AddOpts & { c?: number; rotY?: number } = {}) {
    const [w, h, d] = size;
    if (w <= 0.001 || h <= 0.001 || d <= 0.001) return this;
    const T = new THREE.Matrix4().makeTranslation(pos[0], pos[1] + h / 2, pos[2]);
    if (o.rotY) T.multiply(new THREE.Matrix4().makeRotationY(o.rotY));
    if (o.c && o.c > 0.002) return this.geo(m, chamferBox(w, h, d, o.c), T, o);
    return this.geo(m, UNIT_BOX, T.multiply(new THREE.Matrix4().makeScale(w, h, d)), o);
  }
  /** box spanning two corners (min, max) */
  span(m: Mref, a: V3, b: V3, o: AddOpts & { c?: number } = {}) {
    const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]);
    const y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
    const z0 = Math.min(a[2], b[2]), z1 = Math.max(a[2], b[2]);
    return this.box(m, [(x0 + x1) / 2, y0, (z0 + z1) / 2], [x1 - x0, y1 - y0, z1 - z0], o);
  }
  /** vertical cylinder, bottom at pos; ratio = top radius / bottom radius */
  cyl(m: Mref, pos: V3, r: number, h: number, o: AddOpts & { seg?: number; ratio?: number } = {}) {
    const T = new THREE.Matrix4().makeTranslation(pos[0], pos[1] + h / 2, pos[2]).multiply(new THREE.Matrix4().makeScale(r * 2, h, r * 2));
    return this.geo(m, cylGeo(o.seg ?? 16, o.ratio ?? 1), T, o);
  }
  /** horizontal cylinder centred at c, axis along X (rotY turns it) */
  hcyl(m: Mref, c: V3, r: number, len: number, rotY = 0, o: AddOpts & { seg?: number } = {}) {
    const T = new THREE.Matrix4().makeTranslation(...c).multiply(new THREE.Matrix4().makeRotationY(rotY)).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2)).multiply(new THREE.Matrix4().makeScale(r * 2, len, r * 2));
    return this.geo(m, cylGeo(o.seg ?? 12, 1), T, o);
  }
  /** a flat shape (XY, metres) extruded by depth along +Z, placed with a local matrix */
  extrude(m: Mref, shape: THREE.Shape, depth: number, local?: THREE.Matrix4, o: AddOpts & { curveSegments?: number } = {}) {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: o.curveSegments ?? 6 });
    this.geo(m, g, local, o);
    g.dispose();
    return this;
  }
  /** a horizontal quad (top surface) from (x0,z0) to (x1,z1) at height y */
  plane(m: Mref, x0: number, z0: number, x1: number, z1: number, y: number, o: AddOpts = {}) {
    const g = new THREE.PlaneGeometry(Math.abs(x1 - x0), Math.abs(z1 - z0)).toNonIndexed();
    g.rotateX(-Math.PI / 2);
    g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
    this.geo(m, g, undefined, { cast: false, ...o });
    g.dispose();
    return this;
  }

  /** merge everything per material into a group */
  build(name = "arch"): THREE.Group {
    const g = new THREE.Group();
    g.name = name;
    for (const bk of this.buckets.values()) {
      const merged = bk.geos.length === 1 ? bk.geos[0] : mergeGeometries(bk.geos, false);
      if (!merged) continue;
      merged.computeBoundingSphere();
      merged.computeBoundingBox();
      const id = refId(bk.ref);
      // UVs are already in metres -> the library's metric material (texture repeat = 1 / real tile size)
      const me = new THREE.Mesh(merged, material(id, bk.vc ? { vertexColors: true } : typeof bk.ref === "string" ? {} : { tint: bk.ref.tint }));
      me.userData.metricUV = true;
      me.name = `${name}:${refKey(bk.ref)}`;
      me.castShadow = bk.cast;
      me.receiveShadow = !id.startsWith("led.");
      me.userData.materialId = id;
      if (id.startsWith("glass.")) { me.userData.glass = true; me.renderOrder = 1; }
      if (id === "led.warm") me.userData.lamp = true;
      g.add(me);
      if (bk.geos.length > 1) for (const s of bk.geos) s.dispose();
    }
    g.userData.tris = this.tris;
    g.userData.lamps = this.lamps;
    g.userData.treeSpots = this.treeSpots;
    return g;
  }
}

/** frame for a wall face: origin at the wall's left end (seen from outside), u along the wall, v up, w = outward normal */
export function faceFrame(origin: V3, normal: "+x" | "-x" | "+z" | "-z"): THREE.Matrix4 {
  const n = normal === "+x" ? new THREE.Vector3(1, 0, 0) : normal === "-x" ? new THREE.Vector3(-1, 0, 0) : normal === "+z" ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 0, -1);
  const up = new THREE.Vector3(0, 1, 0);
  const u = new THREE.Vector3().crossVectors(up, n);
  return new THREE.Matrix4().makeBasis(u, up, n).setPosition(origin[0], origin[1], origin[2]);
}
