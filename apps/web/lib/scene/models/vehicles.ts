/**
 * Vehicles: sedan, SUV, scooter, motorcycle. Bodies are side profiles extruded across the width with a
 * deep rounded bevel (so flanks curve like real panels), a dark-glass greenhouse with body-colour roof and
 * pillars, tyres with sidewall profile, 5-spoke alloys, lamps with emissive DRL / tail strips.
 * Front = +Z, origin at the ground centre.
 */
import * as THREE from "three";
import { M, beam, blackGlass, cachedGeo, cylGeo, carPaint, cush, dye, finish, glow, latheGeo, put, rb, rcylGeo, strut, torusGeo, worldUV, type Mat } from "./kit";

const G = () => new THREE.Group();
type P2 = [number, number];

/** Extrude a side profile (x = along the car, y = up) across width w with a rounded bevel; mapped so profile x -> world +Z. */
function sideExtrude(key: string, pts: () => THREE.Shape, w: number, bevelT: number, bevelS: number, seg = 5, taper?: (y: number) => number) {
  return cachedGeo(`veh|${key}|${w}|${bevelT}|${bevelS}|${taper ? "t" : ""}`, () => {
    const g = new THREE.ExtrudeGeometry(pts(), { depth: w - 2 * bevelT, bevelEnabled: true, bevelThickness: bevelT, bevelSize: bevelS, bevelSegments: seg, curveSegments: 8 });
    g.translate(0, 0, -(w - 2 * bevelT) / 2);
    g.rotateY(-Math.PI / 2); // shape +x -> world +z
    if (taper) {
      // tumblehome: pull the upper part of the section inward
      const p = g.getAttribute("position");
      for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * taper(p.getY(i)));
    }
    g.computeVertexNormals();
    return worldUV(g, false);
  });
}

function shapeFrom(pts: (P2 | ["q", number, number, number, number] | ["arc", number, number, number])[]) {
  const s = new THREE.Shape();
  let first = true;
  for (const p of pts) {
    if (p[0] === "q") { const q = p as ["q", number, number, number, number]; s.quadraticCurveTo(q[1], q[2], q[3], q[4]); }
    else if (p[0] === "arc") { const a = p as ["arc", number, number, number]; s.absarc(a[1], a[2], a[3], Math.PI, 0, true); }
    else { const pp = p as P2; if (first) { s.moveTo(pp[0], pp[1]); first = false; } else s.lineTo(pp[0], pp[1]); }
  }
  s.closePath();
  return s;
}

/* ------------------------------------------------------------------ wheels */
function wheel(g: THREE.Object3D, x: number, y: number, z: number, R: number, w: number, side: number) {
  const rim = R * 0.66;
  const tyre = latheGeo(`tyre|${R}|${w}`, [
    [rim, -w / 2], [R - 0.03, -w / 2], [R - 0.008, -w / 2 + 0.02], [R, -w / 2 + 0.05], [R, w / 2 - 0.05], [R - 0.008, w / 2 - 0.02], [R - 0.03, w / 2], [rim, w / 2], [rim, -w / 2],
  ], 18);
  put(g, tyre, dye("paint.charcoal", "#1C1C1E"), [x, y, z], [0, 0, Math.PI / 2]);
  const alloy = M("metal.brushed");
  // rim barrel + dish, facing outward
  const dish = latheGeo(`dish|${R}`, [[0, 0.0], [rim * 0.25, 0.0], [rim * 0.3, 0.012], [rim * 0.95, 0.02], [rim, 0.0], [rim, -0.08], [0, -0.06]], 16);
  put(g, dish, dye("metal.brushed", "#6E7276"), [x + side * (w / 2 - 0.04), y, z], [0, 0, -side * Math.PI / 2]);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const sp = rb(g, [0.014, rim * 0.95, 0.05], [0, 0, 0], alloy, 0.001);
    sp.position.set(x + side * (w / 2 - 0.02), y + Math.cos(a) * rim * 0.5, z + Math.sin(a) * rim * 0.5);
    sp.rotation.set(a, 0, 0);
  }
  put(g, rcylGeo(rim * 0.22, 0.03, 0.008, 10), alloy, [x + side * (w / 2 - 0.04), y, z], [0, 0, -side * Math.PI / 2]);
  put(g, torusGeo(rim * 0.98, 0.012, 4, 20), alloy, [x + side * (w / 2 - 0.02), y, z], [0, Math.PI / 2, 0]);
  // brake disc behind
  put(g, cylGeo(rim * 0.8, rim * 0.8, 0.012, 12), M("metal.brushed"), [x + side * (w / 2 - 0.1), y, z], [0, 0, -side * Math.PI / 2]);
}

/* ------------------------------------------------------------------ cars */
interface CarSpec {
  key: string; L: number; W: number; R: number; wheelbase: number; frontAxle: number; track: number;
  body: (P2 | ["q", number, number, number, number] | ["arc", number, number, number])[];
  cabin: (P2 | ["q", number, number, number, number])[];
  cabinW: number; roofY: number; beltY: number;
  aBase: P2; aTop: P2; cTop: P2; cBase: P2; bX: number;
  /** front: headlamp centre (y, z), grille (y bottom, height, z), lower intake z, plate (y, z) */
  front: { lampY: number; lampZ: number; grilleY: number; grilleH: number; grilleZ: number; intakeZ: number; plateY: number; plateZ: number };
  /** rear: tail lamp centre (y, z), plate (y, z), bumper z */
  rear: { tailY: number; tailZ: number; plateY: number; plateZ: number; bumperZ: number };
  suv?: boolean;
}

function car(spec: CarSpec, paint: Mat) {
  const g = G();
  const { W, R, front: F, rear: Rr } = spec;
  const blk = finish("paint.charcoal", "#17181A", { rough: 0.55, flat: true });
  const trim = finish("paint.charcoal", "#202124", { rough: 0.35, flat: true });
  const glass = blackGlass("#0E1318");
  const chrome = M("chrome");
  // greenhouse tumblehome: the cabin narrows ~16% from belt to roof
  const tumble = (y: number) => 1 - 0.2 * THREE.MathUtils.clamp((y - spec.beltY) / (spec.roofY - spec.beltY), 0, 1);
  // body shoulder rolls in a little toward the belt line
  const shoulder = (y: number) => 1 - 0.035 * THREE.MathUtils.clamp((y - (spec.beltY - 0.22)) / 0.22, 0, 1);
  const bodyMesh = put(g, sideExtrude(`${spec.key}.body`, () => shapeFrom(spec.body), W, 0.17, 0.035, 4, shoulder), paint, [0, 0, 0]);
  // find the real body surface (bevels and curves) so lamps, grille and plates sit ON it
  bodyMesh.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  const surf = (x: number, y: number, dir: 1 | -1) => {
    ray.set(new THREE.Vector3(x, y, dir * 10), new THREE.Vector3(0, 0, -dir));
    const h = ray.intersectObject(bodyMesh, false)[0];
    return h ? h.point.z : (dir * spec.L) / 2;
  };
  put(g, sideExtrude(`${spec.key}.cabin`, () => shapeFrom(spec.cabin), spec.cabinW, 0.1, 0.008, 3, tumble), glass, [0, 0, 0]);
  const roofLen = spec.aTop[0] - spec.cTop[0];
  const roofW = spec.cabinW * tumble(spec.roofY) - 0.02;
  rb(g, [roofW, 0.03, roofLen + 0.06], [0, spec.roofY - 0.012, (spec.aTop[0] + spec.cTop[0]) / 2], paint, 0.014);
  // pillars follow the tumblehome (both sides)
  const pillarM = spec.suv ? trim : paint;
  for (const s of [-1, 1]) {
    const X = (y: number) => s * ((spec.cabinW / 2) * tumble(y) - 0.02);
    const pil = (a: P2, b: P2, t: number, t2: number) => beam(g, [X(a[1]), a[1], a[0]], [X(b[1]), b[1], b[0]], t, pillarM, t2, 0.012);
    pil(spec.aBase, spec.aTop, 0.05, 0.07);
    pil(spec.cBase, spec.cTop, 0.05, 0.18);
    pil([spec.bX, spec.beltY], [spec.bX - 0.05, spec.roofY - 0.02], 0.05, 0.08);
    // roof side rail (drip)
    beam(g, [X(spec.roofY - 0.02), spec.roofY - 0.02, spec.aTop[0]], [X(spec.roofY - 0.02), spec.roofY - 0.02, spec.cTop[0]], 0.035, pillarM, 0.035, 0.012);
    // belt chrome strip
    beam(g, [X(spec.beltY) * 1.005, spec.beltY + 0.01, spec.aBase[0] - 0.04], [X(spec.beltY) * 1.005, spec.beltY + 0.01, spec.cBase[0] + 0.04], 0.012, chrome, 0.012, 0.004);
    // mirrors on stalks
    const mz = spec.aBase[0] - 0.1, my = spec.beltY + 0.02;
    rb(g, [0.07, 0.04, 0.08], [s * (W / 2 - 0.05), my - 0.02, mz], trim, 0.01);
    rb(g, [0.17, 0.11, 0.1], [s * (W / 2 + 0.06), my, mz - 0.02], paint, 0.035);
    // door handles + shut lines
    for (const zx of [spec.bX + 0.55, spec.bX - 0.45]) rb(g, [0.012, 0.025, 0.14], [s * (W / 2 - 0.012) * shoulder(spec.beltY - 0.17), spec.beltY - 0.17, zx], chrome, 0.006);
    for (const zx of [spec.bX + 0.95, spec.bX, spec.bX - 0.85]) rb(g, [0.006, spec.beltY - 0.45, 0.005], [s * (W / 2 - 0.003), 0.42, zx], blk, 0.001);
    // side skirt
    rb(g, [0.03, 0.06, spec.wheelbase - 0.85], [s * (W / 2 - 0.03), R - 0.02, spec.frontAxle - spec.wheelbase / 2], blk, 0.01);
  }
  // wheels
  const zf = spec.frontAxle, zr = spec.frontAxle - spec.wheelbase;
  for (const z of [zf, zr]) for (const s of [-1, 1]) wheel(g, s * (spec.track / 2), R, z, R, 0.21, s);
  // front: headlamps (chrome reflector + glass + DRL), grille with chrome bar, intake, plate, fogs
  for (const s of [-1, 1]) {
    const lx = s * (W / 2 - 0.3);
    const hl = rb(g, [0.44, 0.12, 0.1], [0, 0, 0], trim, 0.04);
    const lz = surf(lx, F.lampY, 1) - 0.035;
    hl.position.set(lx, F.lampY, lz); hl.rotation.y = -s * 0.28;
    const lens = rb(g, [0.34, 0.075, 0.02], [0, 0, 0], chrome, 0.025);
    lens.position.set(lx - s * 0.02, F.lampY + 0.005, lz + 0.05); lens.rotation.y = -s * 0.28;
    const drl = rb(g, [0.4, 0.018, 0.02], [0, 0, 0], glow("#F4F7FF", 1.6), 0.008);
    drl.position.set(lx, F.lampY - 0.05, lz + 0.045); drl.rotation.y = -s * 0.28;
    rb(g, [0.12, 0.05, 0.03], [s * (W / 2 - 0.24), 0.3, surf(s * (W / 2 - 0.24), 0.325, 1) - 0.005], glow("#FFF3D6", 0.7), 0.015);
  }
  const gz = surf(0, F.grilleY + F.grilleH / 2, 1) - 0.01;
  rb(g, [0.66, F.grilleH, 0.05], [0, F.grilleY, gz], trim, 0.025);
  for (let i = 1; i < 4; i++) rb(g, [0.6, 0.008, 0.02], [0, F.grilleY + (F.grilleH * i) / 4, gz + 0.02], spec.suv ? trim : chrome, 0.003);
  rb(g, [0.7, 0.014, 0.02], [0, F.grilleY + F.grilleH - 0.02, gz + 0.025], chrome, 0.005);
  rb(g, [0.08, 0.05, 0.02], [0, F.grilleY + F.grilleH / 2 - 0.025, gz + 0.03], chrome, 0.012);
  rb(g, [0.95, 0.09, 0.05], [0, 0.27, surf(0, 0.315, 1) - 0.012], trim, 0.03);
  rb(g, [0.52, 0.12, 0.012], [0, F.plateY, surf(0, F.plateY + 0.06, 1) + 0.004], dye("paint.white", "#F4F4F0"), 0.006);
  // rear: wraparound tail lamps + light bar, plate, bumper, reflectors, exhaust tip
  for (const s of [-1, 1]) {
    const tl = rb(g, [0.42, 0.09, 0.07], [0, 0, 0], glow("#B81E19", 1.1), 0.03);
    tl.position.set(s * (W / 2 - 0.25), Rr.tailY, surf(s * (W / 2 - 0.25), Rr.tailY, -1) + 0.02); tl.rotation.y = s * 0.3;
    rb(g, [0.1, 0.03, 0.02], [s * (W / 2 - 0.22), 0.36, surf(s * (W / 2 - 0.22), 0.375, -1) - 0.004], glow("#7A1410", 0.5), 0.008);
  }
  rb(g, [W - 0.75, 0.025, 0.03], [0, Rr.tailY + 0.01, surf(0, Rr.tailY + 0.022, -1) - 0.008], glow("#B81E19", 0.8), 0.01);
  rb(g, [0.52, 0.12, 0.012], [0, Rr.plateY, surf(0, Rr.plateY + 0.06, -1) - 0.004], dye("paint.white", "#F4F4F0"), 0.006);
  const bz = surf(0, 0.3, -1);
  rb(g, [1.2, 0.08, 0.05], [0, 0.26, bz + 0.012], trim, 0.03);
  strut(g, [0.45, 0.24, bz + 0.1], [0.45, 0.24, bz - 0.03], 0.03, chrome, 12);
  if (spec.suv) {
    // black cladding on arches, roof rails, skid plates
    for (const s of [-1, 1]) {
      for (const z of [zf, zr]) put(g, torusGeo(R + 0.07, 0.04, 6, 20, Math.PI), trim, [s * (W / 2 - 0.035), R, z], [0, Math.PI / 2, 0]);
      const rx = s * (roofW / 2 - 0.08);
      beam(g, [rx, spec.roofY + 0.045, spec.aTop[0] - 0.1], [rx, spec.roofY + 0.045, spec.cTop[0] + 0.1], 0.035, M("metal.brushed"), 0.03, 0.012);
      for (const z of [spec.aTop[0] - 0.12, spec.cTop[0] + 0.12]) rb(g, [0.04, 0.05, 0.06], [rx, spec.roofY, z], trim, 0.01);
    }
    rb(g, [0.8, 0.035, 0.12], [0, 0.24, surf(0, 0.28, 1) - 0.04], M("metal.brushed"), 0.01);
    rb(g, [0.8, 0.035, 0.12], [0, 0.24, bz + 0.04], M("metal.brushed"), 0.01);
  }
  // shadowed underbody so the car never looks hollow from low angles
  rb(g, [W - 0.25, 0.1, spec.L - 0.8], [0, 0.17, 0], blk, 0.02);
  return g;
}

const SEDAN: CarSpec = {
  key: "sedan2", L: 4.5, W: 1.74, R: 0.31, wheelbase: 2.62, frontAxle: 1.36, track: 1.5,
  body: [
    [-2.1, 0.24], [-1.26 - 0.42, 0.24], ["arc", -1.26, 0.31, 0.38], [1.36 - 0.42, 0.24], ["arc", 1.36, 0.31, 0.38], [2.1, 0.24],
    ["q", 2.24, 0.26, 2.25, 0.42], ["q", 2.26, 0.6, 2.17, 0.69], ["q", 1.8, 0.79, 1.0, 0.86], [-1.35, 0.9], ["q", -1.55, 0.93, -2.02, 0.93],
    ["q", -2.2, 0.9, -2.22, 0.76], ["q", -2.25, 0.4, -2.1, 0.24],
  ],
  cabin: [[1.02, 0.84], ["q", 0.62, 1.18, 0.15, 1.38], ["q", -0.3, 1.44, -0.72, 1.38], ["q", -1.05, 1.24, -1.45, 0.92], [-1.45, 0.84], [1.02, 0.82]],
  cabinW: 1.64, roofY: 1.42, beltY: 0.9,
  aBase: [0.98, 0.87], aTop: [0.15, 1.38], cTop: [-0.7, 1.38], cBase: [-1.4, 0.92], bX: -0.27,
  front: { lampY: 0.65, lampZ: 2.15, grilleY: 0.47, grilleH: 0.12, grilleZ: 2.235, intakeZ: 2.22, plateY: 0.36, plateZ: 2.262 },
  rear: { tailY: 0.82, tailZ: -2.17, plateY: 0.5, plateZ: -2.262, bumperZ: -2.2 },
};

const SUV: CarSpec = {
  key: "suv2", L: 4.6, W: 1.85, R: 0.36, wheelbase: 2.7, frontAxle: 1.4, track: 1.6,
  body: [
    [-2.15, 0.3], [-1.3 - 0.46, 0.3], ["arc", -1.3, 0.36, 0.43], [1.4 - 0.46, 0.3], ["arc", 1.4, 0.36, 0.43], [2.15, 0.3],
    ["q", 2.29, 0.32, 2.3, 0.5], ["q", 2.31, 0.86, 2.2, 0.95], ["q", 1.8, 1.01, 1.08, 1.05], [-1.85, 1.07], ["q", -2.2, 1.07, -2.25, 0.95],
    ["q", -2.3, 0.5, -2.15, 0.3],
  ],
  cabin: [[1.1, 1.03], ["q", 0.78, 1.4, 0.38, 1.6], ["q", 0.1, 1.66, -0.6, 1.66], [-1.75, 1.63], ["q", -2.05, 1.58, -2.15, 1.07], [-2.1, 1.0], [1.1, 0.99]],
  cabinW: 1.76, roofY: 1.66, beltY: 1.07,
  aBase: [1.05, 1.05], aTop: [0.36, 1.62], cTop: [-1.75, 1.63], cBase: [-2.1, 1.07], bX: -0.15,
  front: { lampY: 0.88, lampZ: 2.2, grilleY: 0.56, grilleH: 0.26, grilleZ: 2.28, intakeZ: 2.26, plateY: 0.44, plateZ: 2.305 },
  rear: { tailY: 0.95, tailZ: -2.215, plateY: 0.6, plateZ: -2.3, bumperZ: -2.22 },
  suv: true,
};

export function sedan(c?: string) { return car(SEDAN, carPaint(c ?? "#B8BCC2")); }
export function suv(c?: string) { return car(SUV, carPaint(c ?? "#2F3A46")); }

/* ------------------------------------------------------------------ two-wheelers */
function twoWheel(g: THREE.Object3D, z: number, R: number, w: number, spokes = 5) {
  const rim = R * 0.62;
  const tyre = latheGeo(`tyre2|${R}|${w}`, [[rim, -w / 2], [R - 0.025, -w / 2], [R, -w / 4], [R, w / 4], [R - 0.025, w / 2], [rim, w / 2], [rim, -w / 2]], 18);
  put(g, tyre, dye("paint.charcoal", "#1C1C1E"), [0, R, z], [0, 0, Math.PI / 2]);
  put(g, rcylGeo(rim, w * 0.7, 0.01, 16), dye("metal.brushed", "#55585C"), [-(w * 0.35), R, z], [0, 0, -Math.PI / 2]);
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const sp = rb(g, [w * 0.75, rim * 0.95, 0.03], [0, 0, 0], M("metal.brushed"), 0.001);
    sp.position.set(0, R + Math.cos(a) * rim * 0.5, z + Math.sin(a) * rim * 0.5); sp.rotation.x = a;
  }
  put(g, rcylGeo(rim * 0.25, w + 0.04, 0.006, 16), M("metal.brushed"), [-(w + 0.04) / 2, R, z], [0, 0, -Math.PI / 2]);
}

/** Activa-style scooter */
export function scooter(c?: string) {
  const g = G();
  const paint = carPaint(c ?? "#8E2F2B");
  const blk = dye("paint.charcoal", "#1A1A1C");
  const R = 0.25;
  twoWheel(g, 0.62, R, 0.1);
  twoWheel(g, -0.6, R, 0.11);
  // rear body cowl (side profile extruded with a deep round bevel)
  put(g, sideExtrude("scooter.rear", () => shapeFrom([[-0.85, 0.42], [-0.1, 0.36], ["q", 0.05, 0.4, 0.05, 0.55], [-0.2, 0.68], [-0.75, 0.7], ["q", -0.95, 0.68, -0.92, 0.52]]), 0.36, 0.1, 0.02, 5), paint, [0, 0, 0]);
  // floorboard
  rb(g, [0.32, 0.06, 0.48], [0, 0.32, 0.18], blk, 0.02);
  // front apron + leg shield
  put(g, sideExtrude("scooter.apron", () => shapeFrom([[0.42, 0.34], [0.6, 0.6], ["q", 0.66, 0.9, 0.56, 1.0], [0.45, 1.0], ["q", 0.45, 0.7, 0.36, 0.38]]), 0.4, 0.12, 0.02, 5), paint, [0, 0, 0]);
  rb(g, [0.34, 0.5, 0.03], [0, 0.4, 0.38], blk, 0.04, [0.32, 0, 0]);
  // front fender over the wheel
  put(g, torusGeo(R + 0.04, 0.05, 8, 16, Math.PI * 0.75), paint, [0, R, 0.62], [Math.PI * 0.05, Math.PI / 2, 0]).scale.set(1.2, 1, 1);
  // fork
  for (const s of [-1, 1]) strut(g, [s * 0.06, R, 0.62], [s * 0.05, 0.85, 0.5], 0.02, M("metal.brushed"), 8);
  // handlebar cowl + headlamp + bars + grips + mirrors
  rb(g, [0.5, 0.13, 0.22], [0, 0.98, 0.5], paint, 0.05, [-0.2, 0, 0]);
  rb(g, [0.2, 0.08, 0.04], [0, 1.0, 0.62], M("chrome"), 0.03);
  rb(g, [0.17, 0.05, 0.02], [0, 1.015, 0.64], glow("#F4F7FF", 1.4), 0.02);
  strut(g, [-0.34, 1.02, 0.46], [0.34, 1.02, 0.46], 0.012, M("metal.brushed"), 8);
  for (const s of [-1, 1]) {
    strut(g, [s * 0.27, 1.02, 0.46], [s * 0.36, 1.02, 0.46], 0.018, blk, 10);
    strut(g, [s * 0.2, 1.05, 0.48], [s * 0.25, 1.25, 0.45], 0.006, M("chrome"), 6);
    rb(g, [0.1, 0.06, 0.02], [s * 0.25, 1.24, 0.45], blk, 0.015);
  }
  // seat
  cush(g, [0.3, 0.1, 0.72], [0, 0.69, -0.42], dye("leather.tan", "#2A2524"), 0.05, 0.02);
  // tail lamp, grab rail, exhaust, kick stand
  rb(g, [0.2, 0.05, 0.04], [0, 0.6, -0.92], glow("#C0201B", 1.1), 0.015);
  beam(g, [-0.15, 0.74, -0.7], [-0.15, 0.74, -0.92], 0.022, M("metal.brushed"), 0.022, 0.008);
  beam(g, [0.15, 0.74, -0.7], [0.15, 0.74, -0.92], 0.022, M("metal.brushed"), 0.022, 0.008);
  beam(g, [-0.15, 0.74, -0.92], [0.15, 0.74, -0.92], 0.022, M("metal.brushed"), 0.022, 0.008);
  strut(g, [0.16, 0.3, -0.25], [0.16, 0.36, -0.85], 0.04, M("metal.black"), 10);
  strut(g, [0.16, 0.36, -0.85], [0.16, 0.37, -0.95], 0.03, M("chrome"), 10);
  strut(g, [-0.1, 0.3, -0.05], [-0.2, 0.0, -0.1], 0.012, blk, 6);
  return g;
}

/** commuter motorcycle */
export function motorbike(c?: string) {
  const g = G();
  const paint = carPaint(c ?? "#2F3A46");
  const blk = dye("paint.charcoal", "#1A1A1C");
  const chrome = M("chrome");
  const R = 0.3;
  twoWheel(g, 0.66, R, 0.09, 5);
  twoWheel(g, -0.64, R, 0.11, 5);
  // forks + headlamp + bars
  for (const s of [-1, 1]) strut(g, [s * 0.07, R, 0.66], [s * 0.07, 0.95, 0.46], 0.022, chrome, 10);
  put(g, latheGeo("hl", [[0, 0], [0.08, 0], [0.085, 0.04], [0.07, 0.09], [0, 0.1]], 18), blk, [0, 0.96, 0.52], [Math.PI / 2, 0, 0]);
  put(g, rcylGeo(0.072, 0.012, 0.004, 20), glow("#F4F7FF", 1.3), [0, 0.96, 0.62], [Math.PI / 2, 0, 0]);
  strut(g, [-0.36, 1.08, 0.4], [0.36, 1.08, 0.4], 0.012, chrome, 8);
  for (const s of [-1, 1]) {
    strut(g, [s * 0.28, 1.08, 0.4], [s * 0.38, 1.08, 0.4], 0.018, blk, 10);
    strut(g, [s * 0.2, 1.08, 0.42], [s * 0.26, 1.28, 0.4], 0.006, chrome, 6);
    rb(g, [0.09, 0.06, 0.02], [s * 0.26, 1.27, 0.4], blk, 0.015);
  }
  // frame + engine
  strut(g, [0, 0.9, 0.42], [0, 0.55, -0.05], 0.03, blk, 8);
  strut(g, [0, 0.82, 0.3], [0, 0.82, -0.5], 0.025, blk, 8);
  rb(g, [0.26, 0.3, 0.42], [0, 0.32, 0.05], dye("metal.brushed", "#55585C"), 0.04);
  for (let i = 0; i < 4; i++) rb(g, [0.3, 0.012, 0.3], [0, 0.5 + i * 0.03, 0.12], dye("metal.brushed", "#6E7276"), 0.004);
  // tank (extruded profile), side panels, seat, tail
  put(g, sideExtrude("bike.tank", () => shapeFrom([[0.42, 0.86], ["q", 0.3, 1.04, 0.0, 1.02], [-0.18, 0.9], [-0.15, 0.82], [0.35, 0.8]]), 0.32, 0.12, 0.02, 5), paint, [0, 0, 0]);
  rb(g, [0.24, 0.18, 0.3], [0, 0.62, -0.28], paint, 0.04);
  cush(g, [0.26, 0.08, 0.62], [0, 0.84, -0.42], blk, 0.04, 0.015);
  rb(g, [0.16, 0.06, 0.3], [0, 0.82, -0.84], paint, 0.03, [0.2, 0, 0]);
  rb(g, [0.12, 0.04, 0.03], [0, 0.84, -0.98], glow("#C0201B", 1.1), 0.012);
  // exhaust + chain guard + rear shocks + fender
  strut(g, [0.12, 0.28, 0.1], [0.16, 0.35, -0.75], 0.04, chrome, 12, 0.045);
  rb(g, [0.03, 0.08, 0.6], [-0.1, 0.3, -0.35], blk, 0.01);
  for (const s of [-1, 1]) strut(g, [s * 0.12, 0.32, -0.62], [s * 0.12, 0.78, -0.48], 0.022, chrome, 8);
  put(g, torusGeo(R + 0.03, 0.04, 6, 14, Math.PI * 0.7), paint, [0, R, 0.66], [0, Math.PI / 2, 0]);
  return g;
}

