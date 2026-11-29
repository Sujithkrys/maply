/**
 * Real-scale UVs and static merging for the studio render pipeline.
 *
 *  metricUV(geometry, matrix)  -> non-indexed copy whose UVs are in metres ("contour" projection:
 *                                 u runs horizontally along the surface, v runs up it / up the slope;
 *                                 horizontal faces use world X/Z). Smooth surfaces (spheres,
 *                                 cylinders) keep their own UV layout scaled to real size.
 *  applyMetricUV(root)         -> rewrites UVs of every mesh in `root` that uses a library material
 *                                 (in root-local space, so textures stick to objects that move).
 *  mergeStatic(group)          -> bakes all static meshes of a group into one mesh per material
 *                                 (+ metric UVs). Skips InstancedMesh, SkinnedMesh, anything with
 *                                 userData.noMerge / userData.animated on itself or an ancestor.
 *                                 Meshes flagged userData.metricUV keep their own (metric) UVs.
 *  Geometries created here are flagged userData.ownGeo on their mesh (safe to dispose).
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const isLib = (m: THREE.Material) => !!m.userData?.lib;
const twin = (m: THREE.Material) => (m.userData?.metricTwin as THREE.Material | undefined) ?? m;

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _n = new THREE.Vector3();
const _t = new THREE.Vector3(), _bt = new THREE.Vector3(), _p = new THREE.Vector3(), _vn = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/**
 * Returns a NON-INDEXED geometry (same local space as `geo`) with position/normal/uv, where uv is
 * computed from positions transformed by `m` (pass the mesh's matrix relative to the texture space).
 * With `bake`, positions/normals are also transformed (used when merging).
 */
export function metricUV(geo: THREE.BufferGeometry, m: THREE.Matrix4 = new THREE.Matrix4(), bake = false, makeUV = true, keepColor = false): THREE.BufferGeometry {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal" && k !== "uv" && !(keepColor && k === "color")) g.deleteAttribute(k);
  // vertex-coloured materials need the attribute on every merged piece (white = untinted)
  if (keepColor && !g.attributes.color) g.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
  g.morphAttributes = {};
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  g.clearGroups();
  const pos = g.attributes.position as THREE.BufferAttribute;
  const nor = g.attributes.normal as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const nm = new THREE.Matrix3().getNormalMatrix(m);
  const flip = m.determinant() < 0;
  // world-space copy for the projection
  const P = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) { _p.fromBufferAttribute(pos, i).applyMatrix4(m); P[i * 3] = _p.x; P[i * 3 + 1] = _p.y; P[i * 3 + 2] = _p.z; }
  if (makeUV) {
    // real size of the geometry (for smooth surfaces that keep their own layout)
    g.computeBoundingBox();
    const s = new THREE.Vector3();
    m.decompose(_a, new THREE.Quaternion(), s);
    const bb = g.boundingBox!;
    const sx = (bb.max.x - bb.min.x) * Math.abs(s.x), sy = (bb.max.y - bb.min.y) * Math.abs(s.y), sz = (bb.max.z - bb.min.z) * Math.abs(s.z);
    const circ = Math.PI * (sx + sz) / 2 || 1, hgt = sy || 1;
    const origUV = geo.attributes.uv ? (geo.index ? geo.toNonIndexed().attributes.uv : geo.attributes.uv) as THREE.BufferAttribute : null;
    for (let f = 0; f < pos.count; f += 3) {
      _a.fromArray(P, f * 3); _b.fromArray(P, f * 3 + 3); _c.fromArray(P, f * 3 + 6);
      _n.subVectors(_c, _b).cross(_t.subVectors(_a, _b)).normalize();
      if (flip) _n.negate();
      // smooth triangle? (vertex normals deviate from the face normal)
      let smooth = false;
      if (origUV) for (let k = 0; k < 3; k++) { _vn.fromBufferAttribute(nor, f + k).applyMatrix3(nm).normalize(); if (_vn.dot(_n) < 0.985) { smooth = true; break; } }
      if (smooth && origUV) {
        for (let k = 0; k < 3; k++) uv.setXY(f + k, origUV.getX(f + k) * circ, origUV.getY(f + k) * hgt);
        continue;
      }
      if (Math.abs(_n.y) > 0.97) {
        for (let k = 0; k < 3; k++) uv.setXY(f + k, P[(f + k) * 3], -P[(f + k) * 3 + 2]);
      } else {
        _t.crossVectors(UP, _n).normalize();
        _bt.crossVectors(_n, _t).normalize();
        for (let k = 0; k < 3; k++) { _p.fromArray(P, (f + k) * 3); uv.setXY(f + k, _p.dot(_t), _p.dot(_bt)); }
      }
    }
    uv.needsUpdate = true;
  }
  if (bake) {
    pos.array.set(P);
    for (let i = 0; i < nor.count; i++) { _vn.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); nor.setXYZ(i, _vn.x, _vn.y, _vn.z); }
    if (flip) {
      // mirrored transform: restore counter-clockwise winding
      for (const a of [pos, nor, uv]) {
        const n = a.itemSize, arr = a.array as Float32Array;
        for (let f = 0; f < a.count; f += 3) for (let c = 0; c < n; c++) { const i1 = (f + 1) * n + c, i2 = (f + 2) * n + c; const t = arr[i1]; arr[i1] = arr[i2]; arr[i2] = t; }
      }
    }
    pos.needsUpdate = true; nor.needsUpdate = true;
  }
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

function skipped(o: THREE.Object3D, root: THREE.Object3D) {
  for (let p: THREE.Object3D | null = o; p && p !== root; p = p.parent) if (p.userData?.noMerge || p.userData?.animated) return true;
  return false;
}

/** rewrite UVs of library-material meshes under `root` to metres (root-local projection). */
export function applyMetricUV(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const rel = new THREE.Matrix4();
  root.traverse((o) => {
    const me = o as THREE.Mesh;
    if (!me.isMesh || (me as THREE.InstancedMesh).isInstancedMesh || Array.isArray(me.material) || !isLib(me.material) || me.userData.metricUV) return;
    rel.multiplyMatrices(inv, me.matrixWorld);
    me.geometry = metricUV(me.geometry, rel, false);
    me.material = twin(me.material);
    me.userData.metricUV = true;
    me.userData.ownGeo = true;
  });
}

export interface MergeStats { before: number; after: number }

/**
 * Merge static meshes of `group` into one mesh per material (+ shadow flags). Library materials
 * get metric UVs on the way. Returns draw-call counts before/after.
 */
export function mergeStatic(group: THREE.Object3D): MergeStats {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const buckets = new Map<string, { mat: THREE.Material; cast: boolean; recv: boolean; depth?: THREE.Material; geos: THREE.BufferGeometry[]; meshes: THREE.Mesh[] }>();
  let before = 0;
  group.traverse((o) => {
    const me = o as THREE.Mesh;
    if (!me.isMesh) return;
    before++;
    if ((me as THREE.InstancedMesh).isInstancedMesh || (me as THREE.SkinnedMesh).isSkinnedMesh || Array.isArray(me.material) || !me.visible) return;
    if (skipped(me, group) || !me.geometry.attributes.position) return;
    if (me.geometry.morphAttributes && Object.keys(me.geometry.morphAttributes).length) return;
    const mat = isLib(me.material) ? twin(me.material) : me.material;
    // a custom shadow-pass material (dappled foliage shade) is part of the bucket and survives the merge
    const depth = me.customDepthMaterial;
    const key = `${mat.uuid}|${me.castShadow ? 1 : 0}${me.receiveShadow ? 1 : 0}|${me.renderOrder}|${depth?.uuid ?? ""}`;
    let b = buckets.get(key);
    if (!b) { b = { mat, cast: me.castShadow, recv: me.receiveShadow, depth, geos: [], meshes: [] }; buckets.set(key, b); }
    const rel = new THREE.Matrix4().multiplyMatrices(inv, me.matrixWorld);
    // meshes flagged metricUV already carry real-scale UVs (builder kits): bake, keep their UVs
    b.geos.push(metricUV(me.geometry, rel, true, isLib(mat) && !me.userData.metricUV, !!(mat as THREE.MeshStandardMaterial).vertexColors));
    b.meshes.push(me);
  });
  let after = before;
  for (const b of buckets.values()) {
    if (b.meshes.length < 2 && !isLib(b.mat)) { b.geos.forEach((g) => g.dispose()); continue; }
    const merged = b.geos.length === 1 ? b.geos[0] : mergeGeometries(b.geos, false);
    if (!merged) { b.geos.forEach((g) => g.dispose()); continue; }
    if (b.geos.length > 1) b.geos.forEach((g) => g.dispose());
    for (const me of b.meshes) me.parent?.remove(me);
    const mesh = new THREE.Mesh(merged, b.mat);
    mesh.castShadow = b.cast; mesh.receiveShadow = b.recv;
    if (b.depth) mesh.customDepthMaterial = b.depth;
    // wind-animated foliage keeps its per-frame hook
    if (b.meshes[0].onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) mesh.onBeforeRender = b.meshes[0].onBeforeRender;
    mesh.renderOrder = b.meshes[0].renderOrder;
    mesh.userData.merged = b.meshes.length;
    mesh.userData.metricUV = true;
    mesh.userData.ownGeo = true;
    group.add(mesh);
    after -= b.meshes.length - 1;
  }
  return { before, after };
}
