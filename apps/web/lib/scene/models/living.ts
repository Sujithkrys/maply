/** Living room: sofas, chairs, tables, TV unit, rug, lamp, shelving, sideboard. Front = +Z. */
import * as THREE from "three";
import { M, blackGlass, cush, extrudeGeo, latheGeo, pick, put, rb, rc, rcylGeo, strut, type Mat } from "./kit";
import { books, FAB, leg, legs4, pillow, pull, shade, tableLamp, vase } from "./parts";
import { pottedFicus } from "@/lib/scene/vegetation/plants";

const G = () => new THREE.Group();

/* ------------------------------------------------------------------ sofas */
interface SofaOpts { w: number; d: number; seats: number; arms: [boolean, boolean]; chaise?: { w: number; d: number } }
function sofaBody(g: THREE.Group, fab: Mat, o: SofaOpts) {
  const { w, d } = o;
  const legM = M("wood.walnut");
  const legH = 0.11, baseH = 0.2, seatT = 0.17, armW = 0.17, backD = 0.2;
  const x0 = -w / 2 + (o.arms[0] ? armW : 0), x1 = w / 2 - (o.arms[1] ? armW : 0);
  const z0 = -d / 2;
  // base platform
  rb(g, [w - 0.02, baseH, d - 0.02], [0, legH, 0], fab, 0.035);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) leg(g, sx * (w / 2 - 0.08), sz * (d / 2 - 0.08), legH, legM, 0.018, 0.013);
  if (o.seats > 2) for (const sz of [-1, 1]) leg(g, 0, sz * (d / 2 - 0.08), legH, legM, 0.018, 0.013);
  // arms
  const armH = 0.62 - legH;
  if (o.arms[0]) cush(g, [armW, armH, d], [-w / 2 + armW / 2, legH, 0], fab, 0.06, 0.012);
  if (o.arms[1]) cush(g, [armW, armH, d], [w / 2 - armW / 2, legH, 0], fab, 0.06, 0.012);
  // back
  rb(g, [x1 - x0, 0.48, backD], [(x0 + x1) / 2, legH + baseH - 0.02, z0 + backD / 2], fab, 0.05, undefined, 3);
  // seat + back cushions
  const sw = (x1 - x0) / o.seats;
  const sd = d - backD - 0.01;
  for (let i = 0; i < o.seats; i++) {
    const cx = x0 + sw * (i + 0.5);
    cush(g, [sw - 0.012, seatT, sd], [cx, legH + baseH, z0 + backD + sd / 2], fab, 0.055, 0.028);
    const bc = cush(g, [sw - 0.02, 0.44, 0.19], [cx, legH + baseH + seatT - 0.02, z0 + backD + 0.04], fab, 0.07, 0.035);
    bc.rotation.x = -0.17;
  }
}

export function sofa3(c?: string) {
  const g = G();
  const fab = pick(c, "#9C9A96", FAB.grey);
  sofaBody(g, fab, { w: 2.2, d: 0.95, seats: 3, arms: [true, true] });
  const acc = M(FAB.green);
  pillow(g, 0.44, 0.44, [-0.82, 0.47, -0.12], acc, 0.25, 0.32);
  pillow(g, 0.44, 0.44, [0.82, 0.47, -0.12], M(FAB.beige), -0.25, 0.32);
  return g;
}

/** L-sofa with chaise on the right (front-right), 2.8 x 1.65 */
export function lsofa(c?: string) {
  const g = G();
  const fab = pick(c, "#CDBFA8", FAB.beige);
  const w = 2.8, d = 1.65, md = 0.95;
  const legM = M("wood.walnut");
  const legH = 0.11, baseH = 0.2, seatT = 0.17;
  const zBack = -d / 2;
  // main run (left arm only), seats 2 + chaise
  const main = new THREE.Group(); main.position.set(0, 0, zBack + md / 2); g.add(main);
  const chaiseW = 0.92;
  // main base under the full width
  rb(main, [w - 0.02, baseH, md - 0.02], [0, legH, 0], fab, 0.035);
  // chaise base extending forward
  rb(g, [chaiseW, baseH, d - md + 0.02], [w / 2 - chaiseW / 2 - 0.01, legH, zBack + md + (d - md) / 2 - 0.02], fab, 0.035);
  for (const [x, z] of [[-w / 2 + 0.08, zBack + 0.08], [-w / 2 + 0.08, zBack + md - 0.08], [w / 2 - 0.08, zBack + 0.08], [w / 2 - 0.08, d / 2 - 0.08], [w / 2 - chaiseW + 0.08, d / 2 - 0.08], [0, zBack + 0.08], [0, zBack + md - 0.08]] as [number, number][]) {
    leg(g, x, z, legH, legM, 0.018, 0.013);
  }
  const armW = 0.17, armH = 0.62 - legH;
  cush(main, [armW, armH, md], [-w / 2 + armW / 2, legH, 0], fab, 0.06, 0.012);
  // low arm along the chaise's outer side
  cush(g, [armW, armH - 0.1, d], [w / 2 - armW / 2, legH, 0], fab, 0.06, 0.012);
  // back along the whole run
  const bx0 = -w / 2 + armW, bx1 = w / 2 - armW;
  rb(g, [bx1 - bx0, 0.48, 0.2], [(bx0 + bx1) / 2, legH + baseH - 0.02, zBack + 0.1], fab, 0.05, undefined, 3);
  // seat cushions: 2 on the main run + long chaise cushion
  const cx0 = bx0, cx1 = w / 2 - armW - chaiseW + 0.17;
  const sw = (cx1 - cx0) / 2, sd = md - 0.21;
  for (let i = 0; i < 2; i++) {
    const cx = cx0 + sw * (i + 0.5);
    cush(g, [sw - 0.012, seatT, sd], [cx, legH + baseH, zBack + 0.2 + sd / 2], fab, 0.055, 0.028);
    cush(g, [sw - 0.02, 0.44, 0.19], [cx, legH + baseH + seatT - 0.02, zBack + 0.24], fab, 0.07, 0.035).rotation.x = -0.17;
  }
  const chW = chaiseW - armW - 0.012, chX = w / 2 - armW - chW / 2 - 0.006;
  cush(g, [chW, seatT, d - 0.21], [chX, legH + baseH, zBack + 0.2 + (d - 0.21) / 2], fab, 0.055, 0.03);
  cush(g, [chW - 0.01, 0.44, 0.19], [chX, legH + baseH + seatT - 0.02, zBack + 0.24], fab, 0.07, 0.035).rotation.x = -0.17;
  pillow(g, 0.45, 0.45, [-1.0, 0.47, zBack + 0.38], M(FAB.blue), 0.2, 0.3);
  pillow(g, 0.42, 0.42, [-0.62, 0.47, zBack + 0.38], M(FAB.grey), 0.05, 0.3);
  pillow(g, 0.45, 0.45, [chX, 0.47, zBack + 0.38], M(FAB.green), -0.1, 0.3);
  return g;
}

/** lounge armchair: tan leather, walnut legs */
export function armchair(c?: string) {
  const g = G();
  const m = pick(c, "#9A6A44", "leather.tan");
  sofaBody(g, m, { w: 0.86, d: 0.86, seats: 1, arms: [true, true] });
  return g;
}

/** accent tub chair: curved velvet shell, splayed walnut legs */
export function accentChair(c?: string) {
  const g = G();
  const fab = pick(c, "#3E5A47", FAB.green);
  const R = 0.36, t = 0.09, a0 = -0.15 * Math.PI, a1 = 1.15 * Math.PI;
  const shell = extrudeGeo("tubshell", () => {
    const s = new THREE.Shape();
    s.absarc(0, 0, R, a0, a1, false);
    s.absarc(0, 0, R - t, a1, a0, true);
    s.closePath();
    return s;
  }, 0.4, 0.035, 3, 24);
  // shape in XY -> lay it flat (XZ) and stand the extrusion up; back faces -Z
  put(g, shell, fab, [0, 0.5, 0.02], [-Math.PI / 2, 0, 0]);
  // seat disc
  const seat = put(g, rcylGeo(R - t + 0.01, 0.16, 0.05, 32), fab, [0, 0.3, 0.02]);
  seat.scale.set(1, 1, 0.95);
  rc(g, R - 0.04, 0.05, [0, 0.27, 0.02], M("wood.walnut"), 0.01, 28);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    strut(g, [Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3 + 0.02], [Math.cos(a) * 0.2, 0.28, Math.sin(a) * 0.2 + 0.02], 0.014, M("wood.walnut"), 10, 0.02);
  }
  pillow(g, 0.36, 0.3, [0, 0.42, -0.14], M(FAB.beige), 0, 0.25, 0.11);
  return g;
}

/* ------------------------------------------------------------------ tables */
export function coffeeTable(c?: string) {
  const g = G();
  const m = pick(c, "#8A5A33", "wood.teak");
  rb(g, [1.2, 0.045, 0.62], [0, 0.375, 0], m, 0.012);
  rb(g, [1.08, 0.025, 0.5], [0, 0.1, 0], m, 0.008);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rb(g, [0.05, 0.375, 0.05], [sx * 0.55, 0, sz * 0.26], m, 0.01);
  rb(g, [0.3, 0.035, 0.22], [-0.3, 0.42, 0.04], M("fabric.velvet.blue"), 0.004, [0, 0.25, 0]);
  rb(g, [0.26, 0.03, 0.19], [-0.3, 0.455, 0.04], M("fabric.linen.beige"), 0.004, [0, 0.1, 0]);
  vase(g, 0.32, 0.42, -0.05, 0.22, M("ceramic.white"), 1);
  return g;
}

/** round marble-top coffee table on a bronze pedestal */
export function marbleCoffeeTable(c?: string) {
  const g = G();
  const top = pick(c, "#F1EFEC", "tile.marble.statuario");
  put(g, rcylGeo(0.45, 0.035, 0.012, 48), top, [0, 0.37, 0]);
  put(g, latheGeo("ped", [[0, 0], [0.3, 0], [0.3, 0.012], [0.18, 0.05], [0.13, 0.2], [0.16, 0.33], [0.22, 0.37], [0, 0.37]], 40), M("metal.bronze"), [0, 0, 0]);
  vase(g, 0.12, 0.405, -0.08, 0.26, M("ceramic.white"), 0);
  rb(g, [0.24, 0.035, 0.17], [-0.15, 0.405, 0.1], M("fabric.velvet.blue"), 0.004, [0, 0.3, 0]);
  rb(g, [0.2, 0.03, 0.15], [-0.15, 0.44, 0.1], M("fabric.linen.beige"), 0.004, [0, 0.15, 0]);
  return g;
}

/** low TV console (walnut, fluted fronts, black legs) + 65" TV */
export function tvUnit(c?: string) {
  const g = G();
  const m = pick(c, "#5A3D2B", "wood.walnut");
  const blk = M("metal.black");
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rb(g, [0.03, 0.12, 0.03], [sx * 0.82, 0, sz * 0.15], blk, 0.006);
  rb(g, [1.8, 0.42, 0.42], [0, 0.12, 0], m, 0.012);
  // fluted doors: vertical reeds across the front
  for (let i = 0; i < 44; i++) rb(g, [0.03, 0.34, 0.012], [-0.86 + i * 0.04, 0.16, 0.212], m, 0.006);
  rb(g, [1.78, 0.006, 0.005], [0, 0.505, 0.212], M("metal.black"), 0.001);
  // TV: thin panel on a slim stand
  const tvW = 1.45, tvH = 0.83;
  rb(g, [0.32, 0.012, 0.2], [0, 0.54, -0.03], blk, 0.004);
  rb(g, [0.05, 0.12, 0.03], [0, 0.55, -0.06], blk, 0.006);
  rb(g, [tvW, tvH, 0.03], [0, 0.6, -0.06], M("metal.black"), 0.006);
  rb(g, [tvW - 0.02, tvH - 0.02, 0.004], [0, 0.61, -0.043], blackGlass(), 0.001);
  // decor
  vase(g, 0.7, 0.54, 0.05, 0.28, M("ceramic.white"), 0);
  books(g, -0.8, 0.54, 0.12, 0.18, 0.2, 0.22, 7);
  return g;
}

/** wool rug with a border */
export function rug(c?: string) {
  const g = G();
  const m = pick(c, "#C9B9A0", "rug.wool");
  rb(g, [2.4, 0.012, 1.7], [0, 0.0, 0], M("fabric.linen.grey"), 0.004);
  rb(g, [2.24, 0.014, 1.54], [0, 0.0, 0], m, 0.004);
  rb(g, [1.9, 0.015, 1.2], [0, 0.0, 0], M("fabric.linen.grey"), 0.003);
  rb(g, [1.86, 0.016, 1.16], [0, 0.0, 0], m, 0.003);
  g.traverse((o) => { (o as THREE.Mesh).castShadow = false; });
  return g;
}

/** floor lamp: marble base, brass stem, linen drum */
export function floorLamp(c?: string) {
  const g = G();
  const sh = pick(c, "#CDBFA8", "fabric.linen.beige");
  put(g, rcylGeo(0.16, 0.03, 0.008, 32), M("stone.granite.black"), [0, 0, 0]);
  strut(g, [0, 0.03, 0], [0, 1.25, 0], 0.011, M("brass"), 10);
  strut(g, [0, 1.25, 0], [0, 1.32, 0], 0.006, M("brass"), 8);
  shade(g, 0, 1.25, 0, 0.23, 0.19, 0.36, sh);
  return g;
}

/** open bookshelf: oak frame, books and a few objects */
export function bookshelf(c?: string) {
  const g = G();
  const m = pick(c, "#C9A77C", "wood.oak.light");
  const W = 1.0, D = 0.35, H = 1.9, t = 0.025;
  for (const s of [-1, 1]) rb(g, [t, H, D], [s * (W / 2 - t / 2), 0, 0], m, 0.006);
  rb(g, [W, H, 0.012], [0, 0, -D / 2 + 0.006], m, 0.003);
  const ys = [0.05, 0.47, 0.89, 1.31, H - t];
  ys.forEach((y) => rb(g, [W - 2 * t, t, D - 0.015], [0, y, 0.006], m, 0.004));
  rb(g, [W - 2 * t, 0.05, 0.02], [0, 0, D / 2 - 0.02], m, 0.004);
  books(g, -0.45, ys[0] + t, 0.15, 0.62, 0.24, 0.33, 11);
  vase(g, 0.32, ys[0] + t, 0, 0.26, M("paint.terracotta"), 1);
  books(g, -0.12, ys[1] + t, 0.15, 0.57, 0.22, 0.3, 12);
  vase(g, -0.3, ys[1] + t, 0, 0.3, M("ceramic.white"), 0);
  books(g, -0.45, ys[2] + t, 0.15, 0.45, 0.24, 0.33, 13);
  rb(g, [0.18, 0.12, 0.12], [0.28, ys[2] + t, 0.02], M("metal.bronze"), 0.01);
  books(g, -0.45, ys[3] + t, 0.15, 0.9, 0.22, 0.3, 14);
  return g;
}

/** sideboard / crockery console: walnut, 4 fluted doors, brass pulls, black legs */
export function sideboard(c?: string) {
  const g = G();
  const m = pick(c, "#5A3D2B", "wood.walnut");
  const W = 1.8, D = 0.45, legH = 0.16, H = 0.62;
  legs4(g, W - 0.1, D - 0.06, legH, M("metal.black"), 0.03, 0.012, 0.009);
  rb(g, [W, H, D], [0, legH, 0], m, 0.014);
  for (let i = 0; i < 4; i++) {
    const x = -W / 2 + 0.03 + (W - 0.06) * (i + 0.5) / 4;
    const dw = (W - 0.06) / 4 - 0.008;
    rb(g, [dw, H - 0.06, 0.016], [x, legH + 0.03, D / 2], m, 0.004);
    for (let k = 0; k < 9; k++) rb(g, [0.022, H - 0.12, 0.01], [x - dw / 2 + 0.04 + k * ((dw - 0.08) / 8), legH + 0.06, D / 2 + 0.01], m, 0.005);
    pull(g, x + (i % 2 ? -1 : 1) * (dw / 2 - 0.04), legH + H / 2 + 0.03, D / 2 + 0.016, 0.16, M("brass"));
  }
  tableLamp(g, -0.6, legH + H, -0.05, 1.05);
  vase(g, 0.35, legH + H, 0, 0.36, M("paint.terracotta"), 0);
  vase(g, 0.52, legH + H, -0.04, 0.22, M("ceramic.white"), 1);
  return g;
}

/** generic ficus in a terracotta pot (the classic "plant pot") */
export function plantPot(c?: string) {
  return pottedFicus(pick(c, "#B8664A", "paint.terracotta"));
}

