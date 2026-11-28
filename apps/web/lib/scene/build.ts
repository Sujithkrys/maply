/**
 * Geometry helpers for the 3D studio. Everything is built from a handful of SHARED unit
 * geometries scaled per mesh, and materials cached by colour, so scenes stay light
 * (well under 150k triangles) and nothing is re-allocated when objects are added.
 */
import * as THREE from "three";
import type { Unit } from "@/lib/mock";
import type { SceneDoc } from "@/lib/scene/types";

export type V3 = [number, number, number];

export const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 20),
  cylLow: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
  sphere: new THREE.SphereGeometry(0.5, 16, 12),
  cone: new THREE.ConeGeometry(0.5, 1, 16),
};
const taperCache = new Map<string, THREE.CylinderGeometry>();
export function taper(ratio: number) {
  const k = ratio.toFixed(2);
  let g = taperCache.get(k);
  if (!g) { g = new THREE.CylinderGeometry(0.5 * ratio, 0.5, 1, 16); taperCache.set(k, g); }
  return g;
}

export interface MatOpts { rough?: number; metal?: number; opacity?: number; emissive?: string }
const matCache = new Map<string, THREE.MeshStandardMaterial>();
export function mat(color: string, o: MatOpts = {}) {
  const key = `${color}|${o.rough ?? 0.85}|${o.metal ?? 0}|${o.opacity ?? 1}|${o.emissive ?? ""}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color, roughness: o.rough ?? 0.85, metalness: o.metal ?? 0,
      transparent: (o.opacity ?? 1) < 1, opacity: o.opacity ?? 1,
      ...(o.emissive ? { emissive: new THREE.Color(o.emissive), emissiveIntensity: 1.2 } : {}),
    });
    if ((o.opacity ?? 1) < 1) m.depthWrite = false;
    matCache.set(key, m);
  }
  return m;
}
export const GLASS = () => mat("#5B7380", { rough: 0.15, metal: 0.3, opacity: 0.55 });

type M = string | THREE.Material;
const toMat = (m: M) => (typeof m === "string" ? mat(m) : m);
export function mesh(parent: THREE.Object3D, geo: THREE.BufferGeometry, m: M, pos: V3, scale: V3, rot?: V3, shadow = true) {
  const me = new THREE.Mesh(geo, toMat(m));
  me.position.set(...pos);
  me.scale.set(...scale);
  if (rot) me.rotation.set(...rot);
  me.castShadow = shadow;
  me.receiveShadow = true;
  parent.add(me);
  return me;
}

/** box sized [w,h,d] whose BOTTOM sits at pos.y */
export function box(p: THREE.Object3D, size: V3, pos: V3, m: M, rot?: V3, shadow = true) {
  return mesh(p, GEO.box, m, [pos[0], pos[1] + size[1] / 2, pos[2]], size, rot, shadow);
}
/** vertical cylinder radius r, height h, bottom at pos.y */
export function cyl(p: THREE.Object3D, r: number, h: number, pos: V3, m: M, rot?: V3, lowPoly = false) {
  return mesh(p, lowPoly ? GEO.cylLow : GEO.cyl, m, [pos[0], pos[1] + h / 2, pos[2]], [r * 2, h, r * 2], rot);
}
/** centred cylinder (for wheels, rods) */
export function rod(p: THREE.Object3D, r: number, len: number, centre: V3, m: M, rot: V3) {
  return mesh(p, GEO.cylLow, m, centre, [r * 2, len, r * 2], rot);
}
/** tapered cylinder (top radius = ratio * bottom radius) */
export function tcyl(p: THREE.Object3D, r: number, h: number, ratio: number, pos: V3, m: M) {
  return mesh(p, taper(ratio), m, [pos[0], pos[1] + h / 2, pos[2]], [r * 2, h, r * 2]);
}
/** ellipsoid with radii, centred at pos */
export function ball(p: THREE.Object3D, radii: V3, pos: V3, m: M) {
  return mesh(p, GEO.sphere, m, pos, [radii[0] * 2, radii[1] * 2, radii[2] * 2]);
}
export function cone(p: THREE.Object3D, r: number, h: number, pos: V3, m: M) {
  return mesh(p, GEO.cone, m, [pos[0], pos[1] + h / 2, pos[2]], [r * 2, h, r * 2]);
}
/** a straight bar between two points (thin box), useful for frames and railings */
export function bar(p: THREE.Object3D, a: V3, b: V3, t: number, m: M) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const len = Math.hypot(dx, dy, dz);
  const me = new THREE.Mesh(GEO.box, toMat(m));
  me.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  me.scale.set(t, t, len);
  me.lookAt(b[0], b[1], b[2]);
  me.castShadow = true;
  p.add(me);
  return me;
}

const extrudeCache = new Map<string, THREE.ExtrudeGeometry>();
/** gable prism: triangle profile in XY (width w, rise h) extruded along Z by length d, bottom at y */
export function gable(p: THREE.Object3D, w: number, h: number, d: number, pos: V3, m: M) {
  const key = `${w.toFixed(2)}|${h.toFixed(2)}|${d.toFixed(2)}`;
  let g = extrudeCache.get(key);
  if (!g) {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
    g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
    g.translate(0, 0, -d / 2);
    extrudeCache.set(key, g);
  }
  return mesh(p, g, m, pos, [1, 1, 1]);
}

/* ---------------- colour utils ---------------- */
export function mix(a: string, b: string, t: number) {
  return "#" + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
}

/* ---------------- templates -> groups ---------------- */
export interface BuildOpts { dollhouse: boolean }

import { buildPlot } from "@/lib/scene/build-plot";
import { buildFlat } from "@/lib/scene/build-flat";
import type { TemplateId } from "@/lib/scene/templates";

export function buildTemplate(unit: Unit, doc: SceneDoc, opts: BuildOpts): THREE.Group {
  return unit.kind === "plot" ? buildPlot(unit, doc.template as TemplateId, doc.materials, doc) : buildFlat(unit, doc.materials, opts, doc.template);
}
