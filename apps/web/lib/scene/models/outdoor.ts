/** Outdoor hardscape and garden furniture: swing, lights, tank, solar, gate, wall, pergola, bench. */
import * as THREE from "three";
import { M, blackGlass, beam, cush, dye, glow, latheGeo, pick, put, rb, rc, rcylGeo, strut } from "./kit";
import { pillow } from "./parts";
import { tagNightLight } from "@/lib/scene/nightLights";

const G = () => new THREE.Group();

/** garden swing (jhula): teak A-frame, slatted bench seat with cushions, chains */
export function swing(c?: string) {
  const g = G();
  const m = pick(c, "#8A5A33", "wood.teak");
  const W = 2.0, H = 2.15, spread = 0.62;
  for (const s of [-1, 1]) {
    beam(g, [s * 0.95, 0, -spread], [s * 0.95, H, 0], 0.09, m, 0.09, 0.012);
    beam(g, [s * 0.95, 0, spread], [s * 0.95, H, 0], 0.09, m, 0.09, 0.012);
    beam(g, [s * 0.95, 0.55, -spread * 0.75], [s * 0.95, 0.55, spread * 0.75], 0.06, m, 0.05, 0.01);
  }
  beam(g, [-W / 2, H + 0.05, 0], [W / 2, H + 0.05, 0], 0.1, m, 0.12, 0.012);
  // seat (hangs at 0.45)
  const sy = 0.45, sw = 1.3;
  for (let i = 0; i < 5; i++) rb(g, [sw, 0.03, 0.085], [0, sy, -0.2 + i * 0.1], m, 0.008);
  for (let i = 0; i < 4; i++) rb(g, [sw, 0.08, 0.025], [0, sy + 0.1 + i * 0.1, -0.27], m, 0.008, [-0.15, 0, 0]);
  for (const s of [-1, 1]) {
    rb(g, [0.05, 0.08, 0.5], [s * sw / 2, sy - 0.04, 0], m, 0.01);
    rb(g, [0.05, 0.05, 0.48], [s * sw / 2, sy + 0.22, 0.01], m, 0.01);
    rb(g, [0.05, 0.5, 0.05], [s * sw / 2, sy - 0.04, -0.27], m, 0.01);
    for (const dz of [-0.2, 0.2]) strut(g, [s * (sw / 2 - 0.02), sy + 0.2, dz], [s * (sw / 2 - 0.02), H, 0], 0.006, M("metal.black"), 6);
  }
  cush(g, [sw - 0.1, 0.07, 0.46], [0, sy + 0.03, 0.0], M("fabric.linen.beige"), 0.03, 0.015);
  pillow(g, 0.4, 0.38, [-0.35, sy + 0.1, -0.16], M("fabric.velvet.green"), 0.15, 0.3);
  return g;
}

/** street / garden lamp post: tapered black pole, lantern head */
export function lampPost(c?: string) {
  const g = G();
  const m = pick(c, "#1E1F21", "metal.black");
  put(g, latheGeo("lp.base", [[0, 0], [0.13, 0], [0.13, 0.05], [0.09, 0.1], [0.07, 0.35], [0.055, 0.4], [0, 0.4]], 20), m, [0, 0, 0]);
  strut(g, [0, 0.4, 0], [0, 3.6, 0], 0.045, m, 14, 0.032);
  put(g, latheGeo("lp.head", [[0, 0], [0.06, 0], [0.16, 0.06], [0.2, 0.08], [0.06, 0.16], [0, 0.18]], 20), m, [0, 3.85, 0]);
  put(g, latheGeo("lp.glass", [[0.04, 0], [0.12, 0], [0.14, 0.25], [0.04, 0.25]], 20), M("glass.frosted"), [0, 3.6, 0]);
  put(g, latheGeo("lp.bulb", [[0, 0], [0.05, 0.02], [0.06, 0.1], [0.04, 0.18], [0, 0.2]], 12), glow("#FFE0A8", 2.2), [0, 3.62, 0], undefined, undefined, false);
  rc(g, 0.05, 0.03, [0, 3.58, 0], m, 0.006, 16);
  return tagNightLight(g, { kind: "street" });
}

/** low garden post light (450-750 mm): square black body, frosted glow window */
export function lawnLamp(c?: string) {
  const g = G();
  const m = pick(c, "#1E1F21", "metal.black");
  rb(g, [0.14, 0.02, 0.14], [0, 0, 0], m, 0.004);
  rb(g, [0.08, 0.55, 0.08], [0, 0.02, 0], m, 0.008);
  rb(g, [0.1, 0.12, 0.1], [0, 0.57, 0], glow("#FFE3B2", 1.8), 0.004, undefined, 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rb(g, [0.012, 0.12, 0.012], [sx * 0.05, 0.57, sz * 0.05], m, 0.003);
  rb(g, [0.13, 0.03, 0.13], [0, 0.69, 0], m, 0.006);
  rb(g, [0.1, 0.02, 0.1], [0, 0.72, 0], m, 0.006);
  return tagNightLight(g, { kind: "bollard", radius: 1.9 });
}

/** cylindrical bollard light with a louvred glow band */
export function bollard(c?: string) {
  const g = G();
  const m = pick(c, "#5A5C5F", "metal.black");
  rc(g, 0.1, 0.62, [0, 0, 0], m, 0.006, 24);
  rc(g, 0.085, 0.1, [0, 0.62, 0], glow("#FFE3B2", 1.8), 0.002, 24);
  for (let i = 0; i < 3; i++) rc(g, 0.1, 0.012, [0, 0.635 + i * 0.03, 0], m, 0.003, 24);
  put(g, latheGeo("boll.cap", [[0, 0], [0.105, 0], [0.105, 0.02], [0.09, 0.05], [0, 0.06]], 24), m, [0, 0.72, 0]);
  return tagNightLight(g, { kind: "bollard" });
}

/** 1000 L loft tank (Sintex-style): ribbed black body, domed top, lid, on a concrete plinth */
export function waterTank(c?: string) {
  const g = G();
  const m = pick(c, "#26272A", "stone.granite.black");
  const tankM = dye("paint.charcoal", c && c !== "#26272A" ? c : "#26282B");
  rb(g, [1.2, 0.15, 1.2], [0, 0, 0], M("concrete.exposed"), 0.012);
  const pts: [number, number][] = [[0, 0], [0.52, 0], [0.55, 0.02]];
  for (let i = 0; i < 6; i++) { const y = 0.06 + i * 0.17; pts.push([0.555, y], [0.575, y + 0.03], [0.575, y + 0.09], [0.555, y + 0.12]); }
  pts.push([0.555, 1.1], [0.5, 1.2], [0.38, 1.27], [0.2, 1.3], [0.2, 1.3]);
  put(g, latheGeo("tank.body", pts, 40), tankM, [0, 0.15, 0]);
  put(g, latheGeo("tank.lid", [[0, 0], [0.2, 0], [0.21, 0.04], [0.19, 0.08], [0, 0.09]], 28), m, [0, 1.42, 0]);
  // inlet / outlet pipes
  strut(g, [0.4, 1.3, 0.1], [0.62, 1.38, 0.1], 0.025, dye("ceramic.white", "#D8D4CC"), 10);
  strut(g, [0.48, 0.35, -0.2], [0.68, 0.35, -0.2], 0.025, dye("ceramic.white", "#D8D4CC"), 10);
  return g;
}

/** 2-panel rooftop solar array (2 x 1.0 x 1.7 m) on a black steel stand, ~18 deg tilt */
export function solarPanel(c?: string) {
  const g = G();
  const cell = blackGlass(c && c !== "#1F3550" ? c : "#1A2A44");
  const frame = M("metal.brushed"), steel = M("metal.black");
  const tilt = 0.32, pw = 1.0, pl = 1.7;
  for (const x of [-0.95, 0, 0.95]) {
    beam(g, [x, 0, 0.55], [x, 0.35, 0.55], 0.05, steel);
    beam(g, [x, 0, -0.55], [x, 0.9, -0.55], 0.05, steel);
    beam(g, [x, 0.02, 0.55], [x, 0.02, -0.55], 0.045, steel);
  }
  const p = new THREE.Group(); p.position.set(0, 0.66, 0); p.rotation.x = tilt; g.add(p);
  for (const s of [-1, 1]) {
    const x = s * (pw / 2 + 0.01);
    rb(p, [pw, 0.035, pl], [x, 0, 0], frame, 0.004);
    rb(p, [pw - 0.03, 0.004, pl - 0.03], [x, 0.034, 0], cell, 0.001);
    // cell grid (6 x 10)
    for (let i = 1; i < 6; i++) rb(p, [0.003, 0.002, pl - 0.04], [x - pw / 2 + 0.015 + i * ((pw - 0.03) / 6), 0.038, 0], dye("metal.brushed", "#9FA6AE"), 0.0005, undefined, 1);
    for (let k = 1; k < 10; k++) rb(p, [pw - 0.04, 0.002, 0.003], [x, 0.038, -pl / 2 + 0.015 + k * ((pl - 0.03) / 10)], dye("metal.brushed", "#9FA6AE"), 0.0005, undefined, 1);
  }
  return g;
}

/** sliding MS gate (3.6 m) with pattern flats, between plastered pillars with caps and wall lights */
export function gate(c?: string) {
  const g = G();
  const m = pick(c, "#1E1F21", "metal.black");
  const pil = M("plaster.texture");
  const W = 3.2, H = 1.55;
  rb(g, [W, 0.05, 0.06], [0, 0.06, 0], m, 0.006);
  rb(g, [W, 0.05, 0.06], [0, H, 0], m, 0.006);
  for (const s of [-1, 1]) rb(g, [0.06, H, 0.06], [s * (W / 2 - 0.03), 0.06, 0], m, 0.006);
  rb(g, [0.05, H, 0.06], [0, 0.06, 0], m, 0.006);
  // vertical flats with a rhythm, plus a horizontal teak-tone band
  let x = -W / 2 + 0.12, i = 0;
  while (x < W / 2 - 0.1) {
    const w = i % 3 === 0 ? 0.06 : 0.025;
    rb(g, [w, H - 0.05, 0.02], [x, 0.11, 0], m, 0.003);
    x += i % 3 === 2 ? 0.14 : 0.07; i++;
  }
  rb(g, [W - 0.12, 0.18, 0.03], [0, 0.95, 0.02], M("wood.teak"), 0.005);
  rb(g, [0.08, 0.04, 0.06], [-W / 2 + 0.3, 0, 0], m, 0.006);
  // pillars
  for (const s of [-1, 1]) {
    const px = s * (W / 2 + 0.2);
    rb(g, [0.36, 1.85, 0.36], [px, 0, 0], pil, 0.012);
    rb(g, [0.38, 0.12, 0.38], [px, 0, 0], M("stone.sandstone"), 0.01);
    rb(g, [0.44, 0.06, 0.44], [px, 1.85, 0], M("kerb"), 0.01);
    rb(g, [0.36, 0.05, 0.36], [px, 1.91, 0], M("kerb"), 0.01);
    // wall light
    rb(g, [0.12, 0.2, 0.06], [px, 1.45, 0.21], M("metal.black"), 0.01);
    rb(g, [0.08, 0.14, 0.01], [px, 1.48, 0.24], glow("#FFE3B2", 1.6), 0.003);
  }
  return g;
}

/** compound wall, 3 m: plastered with plinth band, pilasters and coping */
export function wallSegment(c?: string) {
  const g = G();
  const m = pick(c, "#E6E0D6", "plaster.texture");
  rb(g, [3.0, 0.15, 0.24], [0, 0, 0], M("stone.sandstone"), 0.006);
  rb(g, [3.0, 1.3, 0.2], [0, 0.15, 0], m, 0.008);
  for (const s of [-1, 1]) rb(g, [0.3, 1.55, 0.3], [s * 1.35, 0, 0], m, 0.01);
  rb(g, [3.06, 0.06, 0.28], [0, 1.45, 0], M("kerb"), 0.008);
  for (const s of [-1, 1]) rb(g, [0.36, 0.07, 0.36], [s * 1.35, 1.55, 0], M("kerb"), 0.01);
  return g;
}

/** 3 x 3 m teak pergola: posts on steel shoes, twin beams, rafters, close slats */
export function pergola(c?: string) {
  const g = G();
  const m = pick(c, "#8A5A33", "wood.teak");
  const blk = M("metal.black");
  const S = 1.4, H = 2.5;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    rb(g, [0.2, 0.15, 0.2], [sx * S, 0, sz * S], blk, 0.006);
    rb(g, [0.14, H - 0.15, 0.14], [sx * S, 0.15, sz * S], m, 0.012);
  }
  for (const s of [-1, 1]) for (const o of [-0.09, 0.09]) rb(g, [3.2, 0.2, 0.05], [0, H - 0.2, s * S + o], m, 0.008);
  for (let i = 0; i < 6; i++) rb(g, [0.06, 0.16, 3.2], [-1.25 + i * 0.5, H, 0], m, 0.008);
  for (let i = 0; i < 16; i++) rb(g, [3.1, 0.04, 0.06], [0, H + 0.16, -1.5 + i * 0.2], m, 0.006);
  // brackets
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) beam(g, [sx * S, H - 0.55, sz * S], [sx * (S - 0.35), H - 0.2, sz * S], 0.06, m, 0.06, 0.008);
  return g;
}

/** garden bench: teak slats, black cast frames with arms */
export function bench(c?: string) {
  const g = G();
  const m = pick(c, "#8A5A33", "wood.teak");
  const blk = M("metal.black");
  const W = 1.6;
  for (const s of [-1, 1]) {
    const x = s * 0.72;
    beam(g, [x, 0, 0.22], [x, 0.43, 0.2], 0.04, blk, 0.05);
    beam(g, [x, 0, -0.22], [x, 0.85, -0.3], 0.04, blk, 0.05);
    beam(g, [x, 0.42, 0.24], [x, 0.42, -0.26], 0.04, blk, 0.04);
    beam(g, [x, 0.65, 0.26], [x, 0.65, -0.26], 0.04, blk, 0.05);
    beam(g, [x, 0.43, 0.24], [x, 0.65, 0.26], 0.035, blk, 0.035);
  }
  for (let i = 0; i < 5; i++) rb(g, [W, 0.03, 0.08], [0, 0.44, -0.2 + i * 0.1], m, 0.008);
  for (let i = 0; i < 3; i++) {
    const sl = rb(g, [W, 0.08, 0.025], [0, 0, 0], m, 0.008);
    sl.position.set(0, 0.56 + i * 0.11, -0.25 - i * 0.012); sl.rotation.x = -0.12;
  }
  return g;
}

