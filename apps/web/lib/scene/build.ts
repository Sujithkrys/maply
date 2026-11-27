/**
 * Geometry helpers for the 3D studio. Everything is built from a handful of SHARED unit
 * geometries scaled per mesh, and materials cached by colour, so scenes stay light
 * (well under 150k triangles) and nothing is re-allocated when objects are added.
 */
import * as THREE from "three";
import type { Unit } from "@/lib/mock";
import type { SceneDoc } from "@/lib/scene/types";
import { flatGeom, flatWalls, plotGeom, type TemplateId } from "@/lib/scene/templates";

export type V3 = [number, number, number];

const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 20),
  cylLow: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
  sphere: new THREE.SphereGeometry(0.5, 16, 12),
  cone: new THREE.ConeGeometry(0.5, 1, 16),
};
const taperCache = new Map<string, THREE.CylinderGeometry>();
function taper(ratio: number) {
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
function mesh(parent: THREE.Object3D, geo: THREE.BufferGeometry, m: M, pos: V3, scale: V3, rot?: V3, shadow = true) {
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

export function buildTemplate(unit: Unit, doc: SceneDoc, opts: BuildOpts): THREE.Group {
  return unit.kind === "plot" ? buildPlot(unit, doc.template as TemplateId, doc.materials) : buildFlat(unit, doc.materials, opts);
}

const GRASS = "#9DAF7A", EARTH = "#D8D0BF", ASPHALT = "#4A4A4F", KERB = "#B8B2A6", NEIGHBOUR = "#C9C4BA";

function buildPlot(unit: Unit, template: TemplateId, M: SceneDoc["materials"]) {
  const g = new THREE.Group();
  const P = plotGeom(unit);
  const { W, D, roadM } = P;
  // ground + plot slab
  box(g, [W + 60, 0.02, D + 60], [0, -0.12, -6], EARTH, undefined, false);
  box(g, [W, 0.08, D], [0, -0.08, 0], GRASS, undefined, false);
  // front road with kerb and centre markings
  const roadZ = D / 2 + 0.6 + roadM / 2;
  box(g, [W + 60, 0.1, 1.2], [0, -0.08, D / 2 + 0.6], KERB, undefined, false);
  box(g, [W + 60, 0.04, roadM], [0, -0.06, roadZ + 0.6], ASPHALT, undefined, false);
  for (let x = -W / 2 - 28; x < W / 2 + 28; x += 4) box(g, [2, 0.01, 0.14], [x, -0.018, roadZ + 0.6], "#EDEAE2", undefined, false);
  if (P.sideRoad) {
    const sx = P.sideRoad * (W / 2 + 0.6 + roadM / 2);
    box(g, [roadM, 0.041, D + 30], [sx + P.sideRoad * 0.6, -0.061, -10], ASPHALT, undefined, false);
    box(g, [1.2, 0.1, D + 30], [P.sideRoad * (W / 2 + 0.6), -0.081, -10], KERB, undefined, false);
  }
  // neighbours: low grey blocks on non-road sides
  const nb = (x: number, z: number, w: number, d: number, h: number) => {
    box(g, [w, 0.08, d], [x, -0.08, z], "#B9B9A0", undefined, false);
    box(g, [w * 0.72, h, d * 0.62], [x, 0, z - d * 0.05], NEIGHBOUR);
  };
  if (P.sideRoad !== -1) nb(-W - 0.4, 0, W, D, 3.2);
  if (P.sideRoad !== 1) nb(W + 0.4, 0, W, D, 6.4);
  nb(0, -D - 0.4, W, D, 3.2);
  nb(P.sideRoad === -1 ? W + 0.4 : -W - 0.4, -D - 0.4, W, D, 6.4);

  // compound wall with gate gap on the road side
  const wallM = mat(mix(M.wall, "#8E8A82", 0.25));
  const cap = mat(mix(M.wall, "#5C5952", 0.45));
  const WH = 1.5, WT = 0.2;
  const seg = (x1: number, z1: number, x2: number, z2: number) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 0.05) return;
    const horiz = Math.abs(z2 - z1) < 1e-6;
    box(g, horiz ? [len, WH, WT] : [WT, WH, len], [(x1 + x2) / 2, 0, (z1 + z2) / 2], wallM);
    box(g, horiz ? [len + 0.04, 0.06, WT + 0.06] : [WT + 0.06, 0.06, len + 0.04], [(x1 + x2) / 2, WH, (z1 + z2) / 2], cap);
  };
  const fx = W / 2 - WT / 2, fz = D / 2 - WT / 2;
  seg(-fx, -fz, fx, -fz);
  seg(-fx, -fz, -fx, fz);
  seg(fx, -fz, fx, fz);
  const g1 = P.gate.x - P.gate.w / 2, g2 = P.gate.x + P.gate.w / 2;
  seg(-fx, fz, g1, fz);
  seg(g2, fz, fx, fz);
  // gate pillars + sliding gate leaves (accent)
  for (const px of [g1, g2]) {
    box(g, [0.35, 1.8, 0.35], [px, 0, fz], wallM);
    box(g, [0.42, 0.08, 0.42], [px, 1.8, fz], cap);
  }
  const gateM = mat(M.accent, { rough: 0.5, metal: 0.4 });
  for (const [a, b] of [[g1 + 0.18, P.gate.x - 0.02], [P.gate.x + 0.02, g2 - 0.18]] as [number, number][]) {
    box(g, [b - a, 0.06, 0.05], [(a + b) / 2, 0.15, fz], gateM);
    box(g, [b - a, 0.06, 0.05], [(a + b) / 2, 1.45, fz], gateM);
    for (let x = a + 0.06; x < b; x += 0.16) box(g, [0.035, 1.3, 0.035], [x, 0.15, fz], gateM);
  }
  // driveway from the gate
  const floorM = mat(M.floor, { rough: 0.7 });
  const H = P.house;
  const front = H.z + H.d / 2;
  if (template !== "empty-plot") box(g, [P.gate.w, 0.02, D / 2 - front], [P.gate.x, 0, (front + D / 2) / 2], floorM, undefined, false);

  if (template === "empty-plot") {
    // survey pegs at the corners
    for (const [x, z] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]]) cyl(g, 0.06, 0.5, [x * 0.98, 0, z * 0.98], "#C2453A");
    return g;
  }
  buildHouse(g, P, template, M);
  return g;
}

function buildHouse(g: THREE.Group, P: ReturnType<typeof plotGeom>, template: TemplateId, M: SceneDoc["materials"]) {
  const { x, z, w, d } = P.house;
  const wallM = mat(M.wall, { rough: 0.9 });
  const slabM = mat(mix(M.wall, "#FFFFFF", 0.35), { rough: 0.8 });
  const plinthM = mat(mix(M.floor, "#6B655B", 0.35));
  const roofM = mat(M.roof, { rough: 0.75 });
  const accentM = mat(M.accent, { rough: 0.55 });
  const frameM = mat("#2E2E30", { rough: 0.5, metal: 0.4 });
  const glass = GLASS();
  const PL = 0.45, FH = 3.1, ST = 0.18;
  const floors = template === "compact-g" ? 1 : 2;
  const front = z + d / 2, back = z - d / 2, left = x - w / 2, right = x + w / 2;

  box(g, [w + 0.3, PL, d + 0.3], [x, 0, z], plinthM);
  // porch steps towards the gate side
  const doorX = Math.max(left + 1.2, Math.min(right - 1.2, P.gate.x));
  for (let i = 0; i < 3; i++) box(g, [1.8, PL - i * 0.15, 0.32], [doorX, 0, front + 0.3 + (2 - i) * 0.32 - 0.32], plinthM);

  const win = (cx: number, cy: number, cz: number, ww: number, wh: number, axis: "z" | "x") => {
    // frame + glass slightly proud of the wall face
    const t = 0.06;
    if (axis === "z") {
      box(g, [ww + 0.12, wh + 0.12, t], [cx, cy - 0.06, cz], frameM, undefined, false);
      box(g, [ww, wh, t + 0.02], [cx, cy, cz + 0.005], glass, undefined, false);
      box(g, [ww + 0.3, 0.06, 0.18], [cx, cy - 0.1, cz + 0.06], slabM, undefined, false);
    } else {
      box(g, [t, wh + 0.12, ww + 0.12], [cx, cy - 0.06, cz], frameM, undefined, false);
      box(g, [t + 0.02, wh, ww], [cx + 0.005, cy, cz], glass, undefined, false);
    }
  };

  for (let f = 0; f < floors; f++) {
    const y0 = PL + f * (FH + ST);
    box(g, [w, FH, d], [x, y0, z], wallM);
    box(g, [w + 0.5, ST, d + 0.5], [x, y0 + FH, z], slabM);
    // front facade
    if (f === 0) {
      box(g, [1.1, 2.2, 0.08], [doorX, y0, front + 0.01], accentM, undefined, false);
      box(g, [1.3, 0.1, 0.12], [doorX, y0 + 2.2, front + 0.02], frameM, undefined, false);
      const wx = doorX > x ? left + w * 0.3 : right - w * 0.3;
      win(wx, y0 + 0.9, front + 0.02, Math.min(2.4, w * 0.35), 1.4, "z");
    } else {
      // full-height glazing behind the balcony
      const gw = Math.min(w * 0.6, 4.2);
      win(x, y0 + 0.25, front + 0.02, gw, 2.4, "z");
      win(right - Math.min(1.1, w * 0.12), y0 + 0.9, front + 0.02, 0.9, 1.3, "z");
    }
    // side windows
    for (const zz of [z + d * 0.22, z - d * 0.22]) {
      win(right + 0.02, y0 + 0.9, zz, 1.2, 1.3, "x");
      win(left - 0.02, y0 + 0.9, zz, 1.2, 1.3, "x");
    }
    // rear windows
    box(g, [1.4, 1.2, 0.06], [x - w * 0.2, y0 + 1, back - 0.02], glass, undefined, false);
  }
  const topY = PL + floors * (FH + ST);

  if (floors === 2) {
    // first-floor balcony with glass railing
    const by = PL + FH + ST;
    const bw = Math.min(w * 0.7, 5);
    box(g, [bw, ST, 1.3], [x, by - ST, front + 0.65], slabM);
    box(g, [bw, 1.0, 0.04], [x, by, front + 1.28], glass, undefined, false);
    box(g, [bw + 0.04, 0.05, 0.08], [x, by + 1.0, front + 1.28], frameM, undefined, false);
    for (const s of [-1, 1]) box(g, [0.04, 1.0, 1.25], [x + s * (bw / 2), by, front + 0.65], glass, undefined, false);
  }

  if (template === "duplex-gable") {
    const rise = Math.min(2.6, w * 0.28);
    gable(g, w + 0.9, rise, d + 0.9, [x, topY, z], roofM);
    // eaves fascia
    box(g, [w + 0.95, 0.12, d + 0.95], [x, topY - 0.06, z], mat(mix(M.roof, "#000000", 0.25)));
  } else {
    // flat roof: parapet ring
    const PH = 1.0, PT = 0.15;
    box(g, [w + 0.5, PH, PT], [x, topY, z + d / 2 + 0.25 - PT / 2], wallM);
    box(g, [w + 0.5, PH, PT], [x, topY, z - d / 2 - 0.25 + PT / 2], wallM);
    box(g, [PT, PH, d + 0.5], [x - w / 2 - 0.25 + PT / 2, topY, z], wallM);
    box(g, [PT, PH, d + 0.5], [x + w / 2 + 0.25 - PT / 2, topY, z], wallM);
    box(g, [w + 0.2, 0.04, d + 0.2], [x, topY, z], roofM, undefined, false);
    box(g, [w + 0.58, 0.08, 0.24], [x, topY + PH, z + d / 2 + 0.2], accentM);
  }
  // stair block (mumty) for G+1 types
  if (floors === 2) {
    const sw = Math.min(2.8, w * 0.3), sd = Math.min(3.6, d * 0.32);
    const sx = right - sw / 2 - 0.1, sz = back + sd / 2 + 0.1;
    if (template === "duplex-gable") {
      box(g, [sw, 2.2, 0.25], [sx, PL, back - 0.12], wallM);
    } else {
      box(g, [sw, 2.6, sd], [sx, topY, sz], wallM);
      box(g, [sw + 0.3, 0.14, sd + 0.3], [sx, topY + 2.6, sz], slabM);
      box(g, [0.9, 2.1, 0.06], [sx - sw * 0.15, topY, sz + sd / 2 + 0.01], accentM, undefined, false);
    }
  } else {
    // compact: porch canopy
    box(g, [2.4, 0.12, 1.4], [doorX, PL + 2.6, front + 0.7], slabM);
    for (const s of [-1, 1]) cyl(g, 0.08, 2.6, [doorX + s * 1.05, PL, front + 1.25], accentM);
  }
}

function buildFlat(unit: Unit, M: SceneDoc["materials"], opts: BuildOpts) {
  const g = new THREE.Group();
  const F = flatGeom(unit);
  const { plan, W, D } = F;
  // structural slab + a hint of the floor below
  box(g, [W + 0.6, 0.2, D + 0.6], [0, -0.22, 0], "#BDB8AE", undefined, false);
  box(g, [W + 0.6, 0.02, D + 0.6], [0, -0.42, 0], "#A9A49B", undefined, false);
  const tint: Record<string, string> = {
    bath: "#C8CDD0", balcony: "#B48A6A", kitchen: mix(M.floor, "#9A9488", 0.25), utility: "#B9B6AE",
    pooja: mix(M.floor, "#E8D7B0", 0.5), foyer: mix(M.floor, "#FFFFFF", 0.15),
  };
  for (const r of plan.rooms) {
    const [cx, cz] = F.toWorld(r.x + r.w / 2, r.y + r.h / 2);
    const c = tint[r.kind] ?? M.floor;
    box(g, [r.w, 0.04, r.h], [cx, -0.04, cz], mat(c, { rough: r.kind === "bath" ? 0.4 : 0.75 }), undefined, false);
  }
  const { walls, railings } = flatWalls(plan);
  const WH = opts.dollhouse ? 1.1 : 2.9, T = 0.12;
  const wallM = mat(M.wall, { rough: 0.9 });
  const capM = mat(mix(M.wall, "#3A3631", 0.55));
  for (const s of walls) {
    const [ax, az] = F.toWorld(...s.a), [bx, bz] = F.toWorld(...s.b);
    const horiz = Math.abs(az - bz) < 1e-6;
    const len = Math.hypot(bx - ax, bz - az) + T;
    const size: V3 = horiz ? [len, WH, T] : [T, WH, len];
    box(g, size, [(ax + bx) / 2, 0, (az + bz) / 2], wallM);
    box(g, [size[0] + 0.002, 0.012, size[2] + 0.002], [(ax + bx) / 2, WH, (az + bz) / 2], capM, undefined, false);
  }
  // balcony railings: glass + handrail
  const glass = GLASS();
  const railM = mat("#2E2E30", { rough: 0.4, metal: 0.5 });
  for (const s of railings) {
    const [ax, az] = F.toWorld(...s.a), [bx, bz] = F.toWorld(...s.b);
    const horiz = Math.abs(az - bz) < 1e-6;
    const len = Math.hypot(bx - ax, bz - az);
    box(g, horiz ? [len, 1.0, 0.03] : [0.03, 1.0, len], [(ax + bx) / 2, 0, (az + bz) / 2], glass, undefined, false);
    box(g, horiz ? [len, 0.05, 0.07] : [0.07, 0.05, len], [(ax + bx) / 2, 1.0, (az + bz) / 2], railM);
  }
  // main door leaf (accent) at the entry
  const e = plan.entry;
  const [ex, ez] = F.toWorld(e.x, e.y);
  box(g, e.orient === "v" ? [0.06, opts.dollhouse ? 1.1 : 2.1, e.w] : [e.w, opts.dollhouse ? 1.1 : 2.1, 0.06], [ex + (e.orient === "v" ? -0.03 : 0), 0, ez], mat(M.accent, { rough: 0.5 }));
  return g;
}
