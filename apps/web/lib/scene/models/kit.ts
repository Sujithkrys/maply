/**
 * Modelling kit for the object library (docs/product/3d-quality-spec.md §6).
 *
 * - Geometries are cached by their parameters (mm precision) and carry UVs in METRES, so every
 *   material is requested once with `world: [1, 1]` and textures (wood grain, weave, marble) are real-scale
 *   on every part, whatever its size.
 * - Builders author a plain THREE.Group (easy to read), then `baked()` merges it per material into a
 *   handful of meshes and caches the result per (item, colour). Every placed copy shares those merged
 *   geometries: 1–6 draw calls per object instead of 20–60, and nothing is re-allocated on add.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { material, type MaterialId } from "@/lib/scene/materials";
import { tickWind } from "@/lib/scene/vegetation/wind";

export type V3 = [number, number, number];
export type Mat = THREE.Material;

/* ------------------------------------------------------------------ geometry cache */
const geoCache = new Map<string, THREE.BufferGeometry>();
const mm = (n: number) => Math.round(n * 1000);
export function cachedGeo(key: string, make: () => THREE.BufferGeometry) {
  let g = geoCache.get(key);
  if (!g) { g = make(); geoCache.set(key, g); }
  return g;
}

/**
 * Box-projected UVs in metres (dominant normal axis picks the plane). With `grain`, the longer side of
 * each face runs along V (the library's grain direction) so wood follows boards, legs and rails.
 */
export function worldUV(g: THREE.BufferGeometry, grain = true) {
  const pos = g.getAttribute("position"), nor = g.getAttribute("normal");
  g.computeBoundingBox();
  const s = new THREE.Vector3(); g.boundingBox!.getSize(s);
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const ax = Math.abs(nor.getX(i)), ay = Math.abs(nor.getY(i)), az = Math.abs(nor.getZ(i));
    let u: number, v: number, su: number, sv: number;
    if (ax >= ay && ax >= az) { u = z; v = y; su = s.z; sv = s.y; }
    else if (ay >= az) { u = x; v = z; su = s.x; sv = s.z; }
    else { u = x; v = y; su = s.x; sv = s.y; }
    // library wood grain runs along V: put each face's longer side on V
    if (grain && su > sv * 1.15) { const t = u; u = v; v = t; }
    uv[i * 2] = u; uv[i * 2 + 1] = v;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}

/** Rounded box, centred. r = edge radius (10–40 mm for furniture). */
export function rboxGeo(w: number, h: number, d: number, r = 0.012, seg = r >= 0.02 ? 2 : 1) {
  return cachedGeo(`rb|${mm(w)}|${mm(h)}|${mm(d)}|${mm(r)}|${seg}`, () => {
    // hairline parts (spokes, shut lines, books): a plain box is indistinguishable and 9x cheaper
    if (r < 0.002) return worldUV(new THREE.BoxGeometry(w, h, d));
    const rr = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
    return worldUV(new RoundedBoxGeometry(w, h, d, rr > 0.002 ? seg : 1, Math.max(rr, 0.0005)));
  });
}

/** Soft upholstery block: rounded box with a puffed top and front (smooth normals). */
export function cushionGeo(w: number, h: number, d: number, r = 0.05, puff = 0.025, seg = 3) {
  return cachedGeo(`cu|${mm(w)}|${mm(h)}|${mm(d)}|${mm(r)}|${mm(puff)}|${seg}`, () => {
    const rr = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3);
    let g: THREE.BufferGeometry = new RoundedBoxGeometry(w, h, d, seg, rr);
    g.deleteAttribute("normal"); g.deleteAttribute("uv");
    g = mergeVertices(g, 1e-5);
    const p = g.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const nx = x / (w / 2), ny = y / (h / 2), nz = z / (d / 2);
      const fxz = Math.max(0, 1 - nx * nx) * Math.max(0, 1 - nz * nz);
      const fxy = Math.max(0, 1 - nx * nx) * Math.max(0, 1 - ny * ny);
      p.setY(i, y + puff * fxz * Math.max(0, ny) - puff * 0.35 * fxz * Math.max(0, -ny));
      p.setZ(i, z + puff * 0.6 * fxy * Math.max(0, nz) - puff * 0.3 * fxy * Math.max(0, -nz));
      p.setX(i, x + puff * 0.35 * Math.sign(nx) * Math.max(0, 1 - ny * ny) * Math.max(0, 1 - nz * nz) * Math.abs(nx) ** 4);
    }
    g.computeVertexNormals();
    return worldUV(g, false);
  });
}

/** Lathe from a [radius, y] profile (y up). */
export function latheGeo(key: string, pts: [number, number][], seg = 24) {
  return cachedGeo(`la|${key}|${seg}`, () => {
    const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0001), y)), seg);
    return worldUV(g, false);
  });
}

/** Cylinder with rounded (bevelled) top and bottom edges, bottom at y = 0. */
export function rcylGeo(r: number, h: number, bevel = 0.01, seg = 24, rTop = r) {
  const b = Math.min(bevel, h / 2 - 1e-4, Math.min(r, rTop) - 1e-4);
  const pts: [number, number][] = [[0, 0]];
  const arc = (cx: number, cy: number, a0: number, a1: number) => {
    const n = b > 0.015 ? 3 : 2;
    for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push([cx + Math.cos(a) * b, cy + Math.sin(a) * b]); }
  };
  arc(r - b, b, -Math.PI / 2, 0);
  arc(rTop - b, h - b, 0, Math.PI / 2);
  pts.push([0, h]);
  return latheGeo(`rc|${mm(r)}|${mm(h)}|${mm(b)}|${mm(rTop)}`, pts, seg);
}

/** plain cylinder (centred), radial segments seg */
export function cylGeo(rTop: number, rBot: number, h: number, seg = 16, open = false) {
  return cachedGeo(`cy|${mm(rTop)}|${mm(rBot)}|${mm(h)}|${seg}|${open}`, () => worldUV(new THREE.CylinderGeometry(rTop, rBot, h, seg, 1, open), false));
}

export function sphereGeo(seg = 16) {
  return cachedGeo(`sp|${seg}`, () => worldUV(new THREE.SphereGeometry(0.5, seg, Math.round(seg * 0.75)), false));
}

/** Tube along a polyline (Catmull-Rom smoothed). */
export function tubeGeo(pts: V3[], r: number, radial = 8, tubular = 0, closed = false) {
  const key = `tu|${pts.map((p) => p.map(mm).join(",")).join(";")}|${mm(r)}|${radial}|${tubular}|${closed}`;
  return cachedGeo(key, () => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed, "centripetal");
    const segs = tubular || Math.max(4, Math.round(curve.getLength() / 0.04));
    return worldUV(new THREE.TubeGeometry(curve, Math.min(segs, 64), r, radial, closed), false);
  });
}

/** Extruded shape along Z (depth d, centred), with rounded bevel. */
export function extrudeGeo(key: string, shape: () => THREE.Shape, d: number, bevel = 0.01, bevelSeg = 2, curveSeg = 12) {
  return cachedGeo(`ex|${key}|${mm(d)}|${mm(bevel)}|${bevelSeg}`, () => {
    const g = new THREE.ExtrudeGeometry(shape(), {
      depth: Math.max(0.001, d - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: bevelSeg, curveSegments: curveSeg,
    });
    g.translate(0, 0, -(d - bevel * 2) / 2);
    g.computeVertexNormals();
    return worldUV(g, false);
  });
}

/**
 * Fluted / reeded panel (TV units, sideboards): back face at z = 0, n rounded reeds bulging toward +Z,
 * height h along Y (centred). One cheap extrusion instead of dozens of boxes.
 */
export function flutedGeo(w: number, h: number, d: number, n: number) {
  return cachedGeo(`flute|${mm(w)}|${mm(h)}|${mm(d)}|${n}`, () => {
    const s = new THREE.Shape();
    const a = d * 0.55, base = d - a;
    s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, -base);
    const fw = w / n, k = 4;
    for (let i = n - 1; i >= 0; i--) for (let j = k - 1; j >= 0; j--) {
      const t = j / k, x = -w / 2 + fw * (i + t);
      s.lineTo(x, -base - a * Math.sin(Math.PI * t) ** 0.7);
    }
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 1 });
    g.translate(0, 0, -h / 2);
    g.rotateX(-Math.PI / 2);
    g.computeVertexNormals();
    return worldUV(g, true);
  });
}

/** torus (tyres, rings) lying in the XY plane */
export function torusGeo(R: number, r: number, radial = 10, tubular = 24, arc = Math.PI * 2) {
  return cachedGeo(`to|${mm(R)}|${mm(r)}|${radial}|${tubular}|${arc.toFixed(3)}`, () => worldUV(new THREE.TorusGeometry(R, r, radial, tubular, arc), false));
}

/* ------------------------------------------------------------------ materials */
/** library material in its "metric" form: our UVs are already in metres, so textures are real-scale */
export const M = (id: MaterialId) => material(id);

const dyeCache = new Map<string, THREE.Material>();
const avgCache = new Map<string, THREE.Color | null>();
/** mean linear colour of a texture (canvas / image / data), sampled on a 16x16 downscale */
function mapAverage(t: THREE.Texture): THREE.Color | null {
  if (avgCache.has(t.uuid)) return avgCache.get(t.uuid)!;
  let out: THREE.Color | null = null;
  try {
    const img = t.image as CanvasImageSource & { width: number; height: number };
    if (img && img.width && typeof document !== "undefined") {
      const cv = document.createElement("canvas");
      cv.width = cv.height = 16;
      const cx = cv.getContext("2d", { willReadFrequently: true })!;
      cx.drawImage(img, 0, 0, 16, 16);
      const d = cx.getImageData(0, 0, 16, 16).data;
      const acc = new THREE.Color(0, 0, 0), tmp = new THREE.Color();
      for (let i = 0; i < 256; i++) { tmp.setRGB(d[i * 4] / 255, d[i * 4 + 1] / 255, d[i * 4 + 2] / 255, THREE.SRGBColorSpace); acc.r += tmp.r; acc.g += tmp.g; acc.b += tmp.b; }
      out = new THREE.Color(acc.r / 256, acc.g / 256, acc.b / 256);
    }
  } catch { out = null; }
  avgCache.set(t.uuid, out);
  return out;
}
/** A library material recoloured by the user (object colour picker / AI "make the sofa blue"). */
export function dye(id: MaterialId, hex: string) {
  const key = `${id}|${hex}`;
  let m = dyeCache.get(key);
  if (!m) {
    const base = M(id) as THREE.MeshStandardMaterial;
    const c = base.clone();
    c.userData = { derivedFrom: id };
    // keep the texture detail but let the chosen colour lead: a white-ish map is multiplied by `color`
    // library colour maps carry their own albedo (material colour is white): divide by the map's mean
    // so the dyed surface averages to the chosen colour while keeping the weave / grain detail
    const target = new THREE.Color(hex);
    const avg = c.map ? mapAverage(c.map) : null;
    c.color = avg ? new THREE.Color(Math.min(4, target.r / Math.max(avg.r, 0.02)), Math.min(4, target.g / Math.max(avg.g, 0.02)), Math.min(4, target.b / Math.max(avg.b, 0.02))) : target;
    m = c;
    dyeCache.set(key, m);
  }
  return m;
}
/** a library material with its own colour and surface response (screens, car glass, plastics) */
export function finish(id: MaterialId, hex: string, o: { rough?: number; metal?: number; flat?: boolean } = {}) {
  const key = `fin|${id}|${hex}|${o.rough ?? ""}|${o.metal ?? ""}|${o.flat ?? false}`;
  let m = dyeCache.get(key);
  if (!m) {
    const c = (M(id) as THREE.MeshStandardMaterial).clone();
    c.userData = { derivedFrom: id };
    c.color = new THREE.Color(hex);
    if (o.flat) { c.map = null; c.normalMap = null; c.roughnessMap = null; c.bumpMap = null; }
    if (o.rough !== undefined) c.roughness = o.rough;
    if (o.metal !== undefined) c.metalness = o.metal;
    m = c;
    dyeCache.set(key, m);
  }
  return m;
}
/** glossy black glass (screens, hobs, car windows): no texture speckle */
export const blackGlass = (hex = "#0D1013") => finish("quartz.black", hex, { rough: 0.07, metal: 0.1, flat: true });
/** default colour -> designed library material; anything else -> dyed copy */
export const pick = (c: string | undefined, def: string, id: MaterialId) => (!c || c.toLowerCase() === def.toLowerCase() ? M(id) : dye(id, c));

const paintCache = new Map<string, THREE.Material>();
/** automotive paint: clear-coated physical material in the chosen colour */
export function carPaint(hex: string) {
  let m = paintCache.get(hex);
  if (!m) {
    m = new THREE.MeshPhysicalMaterial({ color: hex, metalness: 0.45, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 });
    paintCache.set(hex, m);
  }
  return m;
}

/** emissive accent (tail-lamps, LED strips) derived from the library LED */
const glowCache = new Map<string, THREE.Material>();
export function glow(hex: string, intensity = 1.4) {
  const key = `${hex}|${intensity}`;
  let m = glowCache.get(key);
  if (!m) {
    const c = (M("led.warm") as THREE.MeshStandardMaterial).clone();
    c.userData = { derivedFrom: "led.warm" };
    c.color = new THREE.Color(hex); c.emissive = new THREE.Color(hex); c.emissiveIntensity = intensity; c.map = null; c.emissiveMap = null;
    m = c;
    glowCache.set(key, m);
  }
  return m;
}

/* ------------------------------------------------------------------ placement helpers */
export function put(parent: THREE.Object3D, geo: THREE.BufferGeometry, m: Mat, pos: V3, rot?: V3, scale?: V3, shadow = true) {
  const me = new THREE.Mesh(geo, m);
  me.position.set(...pos);
  if (rot) me.rotation.set(...rot);
  if (scale) me.scale.set(...scale);
  me.castShadow = shadow;
  me.receiveShadow = true;
  parent.add(me);
  return me;
}
/** rounded box [w,h,d] with its BOTTOM at pos.y */
export function rb(p: THREE.Object3D, size: V3, pos: V3, m: Mat, r = 0.012, rot?: V3, seg?: number) {
  return put(p, rboxGeo(size[0], size[1], size[2], r, seg), m, [pos[0], pos[1] + size[1] / 2, pos[2]], rot);
}
/** cushion [w,h,d] with its BOTTOM at pos.y */
export function cush(p: THREE.Object3D, size: V3, pos: V3, m: Mat, r = 0.05, puff = 0.025, rot?: V3, seg = 3) {
  return put(p, cushionGeo(size[0], size[1], size[2], r, puff, seg), m, [pos[0], pos[1] + size[1] / 2, pos[2]], rot);
}
/** vertical rounded cylinder, bottom at pos.y */
export function rc(p: THREE.Object3D, r: number, h: number, pos: V3, m: Mat, bevel = 0.006, seg = 20, rTop = r) {
  return put(p, rcylGeo(r, h, bevel, seg, rTop), m, pos);
}
/** straight cylinder between two points */
export function strut(p: THREE.Object3D, a: V3, b: V3, r: number, m: Mat, seg = 10, rB = r) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const len = va.distanceTo(vb);
  const me = put(p, cylGeo(r, rB, len, seg), m, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);
  me.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.sub(va).normalize());
  return me;
}
/** square-section bar between two points (rounded) */
export function beam(p: THREE.Object3D, a: V3, b: V3, t: number, m: Mat, t2 = t, r = 0.004) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const len = va.distanceTo(vb);
  const me = put(p, rboxGeo(t, len, t2, r), m, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);
  me.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.sub(va).normalize());
  return me;
}

/** seeded PRNG (mulberry32): models look identical every time they are built */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------------ baking */
interface BakedPart { geo: THREE.BufferGeometry; mat: Mat; cast: boolean }
const bakeCache = new Map<string, BakedPart[]>();

function mergeGroup(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const names = Object.keys(geos[0].attributes).filter((n) => geos.every((g) => g.getAttribute(n)));
  const prepared = geos.map((g) => {
    const ni = g.index ? g.toNonIndexed() : g.clone();
    for (const n of Object.keys(ni.attributes)) if (!names.includes(n)) ni.deleteAttribute(n);
    ni.morphAttributes = {};
    return ni;
  });
  const merged = mergeGeometries(prepared, false);
  prepared.forEach((g) => g.dispose());
  return merged ?? geos[0];
}

/**
 * Build once per key, merge meshes per material (transforms baked relative to the root), and hand out
 * a fresh Group of meshes that share the merged geometries. Root position must be the floor centre.
 */
export function baked(key: string, build: () => THREE.Object3D): THREE.Group {
  let parts = bakeCache.get(key);
  if (!parts) {
    const root = build();
    root.updateMatrixWorld(true);
    const buckets = new Map<string, { mat: Mat; cast: boolean; geos: THREE.BufferGeometry[] }>();
    root.traverse((o) => {
      const me = o as THREE.Mesh;
      if (!me.isMesh) return;
      const m = me.material as Mat;
      const k = `${m.uuid}|${me.castShadow}`;
      let b = buckets.get(k);
      if (!b) { b = { mat: m, cast: me.castShadow, geos: [] }; buckets.set(k, b); }
      const g = me.geometry.clone();
      if (!g.getAttribute("uv")) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.getAttribute("position").count * 2), 2));
      g.applyMatrix4(me.matrixWorld);
      b.geos.push(g);
    });
    parts = [...buckets.values()].map((b) => {
      const geo = b.geos.length === 1 ? b.geos[0] : mergeGroup(b.geos);
      if (b.geos.length > 1) b.geos.forEach((g) => g.dispose());
      geo.computeBoundingSphere(); geo.computeBoundingBox();
      return { geo, mat: b.mat, cast: b.cast };
    });
    bakeCache.set(key, parts);
  }
  const g = new THREE.Group();
  for (const p of parts) {
    const me = new THREE.Mesh(p.geo, p.mat);
    me.castShadow = p.cast;
    me.receiveShadow = true;
    if (p.mat.userData.wind) me.onBeforeRender = tickWind;
    // geometry is shared, already merged and already in metric UVs: tell the studio pipeline
    // (applyMetricUV / mergeStatic) to leave it alone
    me.userData.metricUV = true;
    me.userData.noMerge = true;
    me.userData.libShared = true;
    g.add(me);
  }
  return g;
}

/** triangle count of a built object (dev showroom / budgets) */
export function triCount(o: THREE.Object3D) {
  let n = 0;
  o.traverse((x) => {
    const me = x as THREE.Mesh;
    if (!me.isMesh) return;
    const g = me.geometry;
    n += (g.index ? g.index.count : g.getAttribute("position").count) / 3;
  });
  return Math.round(n);
}
