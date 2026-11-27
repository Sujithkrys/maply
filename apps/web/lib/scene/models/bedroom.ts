/** Bedroom: beds (king, queen, single, bunk), wardrobe, bedside table, dressing table, study, chairs. */
import * as THREE from "three";
import { M, blackGlass, cush, dye, latheGeo, pick, put, rb, rc, rcylGeo, strut, type Mat } from "./kit";
import { FAB, knob, leg, legs4, pillow, pull, tableLamp, vase, whiteLinen } from "./parts";

const G = () => new THREE.Group();

interface BedOpts { W: number; L: number; mw: number; ml: number; frame: Mat; head: "channel" | "slats" | "panel"; headFab?: Mat; duvet: Mat; throwM: Mat; pillows: number; headH: number }
function bed(g: THREE.Group, o: BedOpts) {
  const { W, L, mw, ml } = o;
  const z0 = -L / 2;
  const legH = 0.08;
  // legs + platform
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rb(g, [0.06, legH, 0.06], [sx * (W / 2 - 0.08), 0, sz * (L / 2 - 0.1) + 0.03], M("wood.walnut"), 0.01);
  rb(g, [W, 0.26, L - 0.08], [0, legH, 0.04], o.frame, 0.025);
  // mattress
  const mz = z0 + 0.1 + ml / 2;
  cush(g, [mw, 0.22, ml], [0, legH + 0.24, mz], whiteLinen(), 0.06, 0.012);
  // duvet draped over the foot 60%
  const dl = ml * 0.64, dz = z0 + 0.1 + ml - dl / 2 + 0.03;
  cush(g, [mw + 0.07, 0.28, dl], [0, legH + 0.2, dz], o.duvet, 0.08, 0.025);
  // folded throw across the foot
  cush(g, [mw + 0.1, 0.04, 0.42], [0, legH + 0.48, z0 + 0.1 + ml - 0.32], o.throwM, 0.02, 0.008, undefined, 2);
  // pillows: sleeping pillows flat-ish + decorative cushions upright
  const top = legH + 0.46;
  const n = o.pillows;
  for (let i = 0; i < n; i++) {
    const x = n === 1 ? 0 : (i - (n - 1) / 2) * (mw / n);
    const p = cush(g, [mw / n - 0.06, 0.15, 0.48], [x, top - 0.02, z0 + 0.38], whiteLinen(), 0.07, 0.05);
    p.rotation.x = -0.12;
    pillow(g, Math.min(0.5, mw / n - 0.14), 0.42, [x, top + 0.04, z0 + 0.56], o.throwM, (i - 0.5) * 0.15, 0.28, 0.12);
  }
  // headboard
  const hb = o.headH;
  if (o.head === "channel") {
    rb(g, [W, hb, 0.07], [0, legH, z0 + 0.035], o.frame, 0.02);
    const ch = 8, cw = (W - 0.1) / ch;
    for (let i = 0; i < ch; i++) cush(g, [cw - 0.008, hb - legH - 0.32, 0.07], [-W / 2 + 0.05 + cw * (i + 0.5), legH + 0.3, z0 + 0.09], o.headFab ?? o.frame, 0.03, 0.012, undefined, 2);
  } else if (o.head === "slats") {
    rb(g, [W, hb, 0.05], [0, legH, z0 + 0.025], o.frame, 0.012);
    for (let i = 0; i < 6; i++) rb(g, [W - 0.12, 0.085, 0.025], [0, legH + 0.36 + i * 0.12, z0 + 0.06], o.frame, 0.008);
  } else {
    rb(g, [W, hb, 0.05], [0, legH, z0 + 0.025], o.frame, 0.012);
    rb(g, [W - 0.1, hb - 0.45, 0.02], [0, legH + 0.32, z0 + 0.055], o.headFab ?? o.frame, 0.008);
  }
}

export function bedKing(c?: string) {
  const g = G();
  const fab = pick(c, "#9C9A96", FAB.grey);
  bed(g, { W: 1.95, L: 2.15, mw: 1.83, ml: 1.98, frame: fab, head: "channel", headFab: fab, duvet: dye(FAB.beige, "#E9E2D6"), throwM: M(FAB.green), pillows: 2, headH: 1.15 });
  return g;
}
export function bedQueen(c?: string) {
  const g = G();
  const wood = pick(c, "#8A5A33", "wood.teak");
  bed(g, { W: 1.66, L: 2.12, mw: 1.52, ml: 1.98, frame: wood, head: "slats", duvet: dye(FAB.beige, "#EFEBE3"), throwM: M("fabric.linen.grey"), pillows: 2, headH: 1.05 });
  return g;
}
export function bedSingle(c?: string) {
  const g = G();
  const wood = pick(c, "#C9A77C", "wood.oak.light");
  bed(g, { W: 1.02, L: 2.05, mw: 0.91, ml: 1.9, frame: wood, head: "panel", headFab: M(FAB.blue), duvet: dye(FAB.blue, "#7D93A6"), throwM: M(FAB.beige), pillows: 1, headH: 0.92 });
  return g;
}

/** bunk bed: oak frame, two decks, ladder and guard rail */
export function bunkBed(c?: string) {
  const g = G();
  const m = pick(c, "#C9A77C", "wood.oak.light");
  const W = 1.02, L = 2.05, H = 1.75, p = 0.06;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rb(g, [p, H, p], [sx * (W / 2 - p / 2), 0, sz * (L / 2 - p / 2)], m, 0.01);
  for (const y of [0.22, 1.12]) {
    for (const sz of [-1, 1]) rb(g, [W - 2 * p, 0.14, 0.035], [0, y, sz * (L / 2 - 0.03)], m, 0.008);
    for (const sx of [-1, 1]) rb(g, [0.035, 0.14, L - 2 * p], [sx * (W / 2 - 0.03), y, 0], m, 0.008);
    cush(g, [0.91, 0.15, 1.9], [0, y + 0.08, 0], whiteLinen(), 0.05, 0.01);
    cush(g, [0.95, 0.06, 1.2], [0, y + 0.2, 0.33], dye(FAB.blue, y > 1 ? "#A9B49A" : "#7D93A6"), 0.03, 0.01);
    const pl = cush(g, [0.6, 0.12, 0.4], [0, y + 0.22, -0.7], whiteLinen(), 0.05, 0.04);
    pl.rotation.x = -0.1;
  }
  // guard rail (top deck), head/foot rails
  for (const sz of [-1, 1]) for (const y of [0.6, 1.5]) rb(g, [W - 2 * p, 0.06, 0.03], [0, y, sz * (L / 2 - 0.03)], m, 0.008);
  rb(g, [0.035, 0.06, 1.4], [-W / 2 + 0.03, 1.55, -0.25], m, 0.008);
  rb(g, [0.035, 0.06, 1.4], [W / 2 - 0.03, 1.55, -0.25], m, 0.008);
  // ladder at the foot-right
  for (const dz of [0.42, 0.82]) rb(g, [0.035, 1.6, 0.05], [W / 2 + 0.02, 0, dz], m, 0.008);
  for (let i = 0; i < 5; i++) strut(g, [W / 2 + 0.02, 0.3 + i * 0.28, 0.42], [W / 2 + 0.02, 0.3 + i * 0.28, 0.82], 0.016, m, 10);
  return g;
}

/** 3-door wardrobe: oak shutters with shadow gaps, long black pulls, a mirror door, recessed plinth */
export function wardrobe(c?: string) {
  const g = G();
  const m = pick(c, "#C9A77C", "wood.oak.light");
  const W = 1.8, D = 0.6, H = 2.1;
  rb(g, [W - 0.04, 0.07, D - 0.06], [0, 0, -0.02], M("paint.charcoal"), 0.004);
  rb(g, [W, H - 0.07, D - 0.03], [0, 0.07, -0.015], dye("paint.warmWhite", "#E7E0D4"), 0.008);
  const dw = (W - 0.008) / 3;
  for (let i = 0; i < 3; i++) {
    const x = -W / 2 + 0.004 + dw * (i + 0.5);
    rb(g, [dw - 0.004, H - 0.08, 0.022], [x, 0.075, D / 2 - 0.011], m, 0.004);
    if (i === 0) rb(g, [dw - 0.12, H - 0.5, 0.004], [x, 0.3, D / 2 + 0.001], M("chrome"), 0.002);
  }
  for (const x of [-dw / 2 - 0.035, -dw / 2 + 0.035, dw / 2 + 0.035]) pull(g, x, 1.05, D / 2, 0.45, M("metal.black"));
  return g;
}

/** bedside table: walnut, two drawers, slim legs, table lamp */
export function sideTable(c?: string) {
  const g = G();
  const m = pick(c, "#5A3D2B", "wood.walnut");
  legs4(g, 0.46, 0.38, 0.16, M("metal.black"), 0.03, 0.01, 0.008);
  rb(g, [0.48, 0.36, 0.4], [0, 0.16, 0], m, 0.012);
  for (const y of [0.19, 0.35]) {
    rb(g, [0.44, 0.15, 0.012], [0, y, 0.2], m, 0.004);
    knob(g, 0, y + 0.075, 0.206);
  }
  tableLamp(g, 0.06, 0.52, -0.04, 0.95);
  rb(g, [0.16, 0.025, 0.12], [-0.12, 0.52, 0.06], M(FAB.blue), 0.003, [0, 0.2, 0]);
  return g;
}

/** dressing table with drawers, round mirror and an upholstered stool */
export function dressingTable(c?: string) {
  const g = G();
  const m = pick(c, "#C9A77C", "wood.oak.light");
  const zt = -0.375 + 0.21;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) leg(g, sx * 0.45, zt + sz * 0.16, 0.58, m, 0.02, 0.013);
  rb(g, [1.0, 0.16, 0.42], [0, 0.58, zt], m, 0.01);
  rb(g, [1.02, 0.03, 0.44], [0, 0.74, zt], m, 0.008);
  for (const sx of [-1, 1]) { rb(g, [0.46, 0.12, 0.012], [sx * 0.245, 0.6, zt + 0.21], m, 0.004); pull(g, sx * 0.245, 0.66, zt + 0.216, 0.12, M("brass"), false); }
  // round mirror leaning on the wall
  const my = 0.79 + 0.37;
  put(g, latheGeo("mirrorframe", [[0.33, 0], [0.36, 0], [0.365, 0.02], [0.35, 0.03], [0.33, 0.03]], 48), M("brass"), [0, my, -0.375 + 0.03], [Math.PI / 2, 0, 0]);
  put(g, rcylGeo(0.335, 0.008, 0.002, 48), M("chrome"), [0, my, -0.375 + 0.02], [Math.PI / 2, 0, 0]);
  // the mirror stands on the top, held by a brass foot rail
  rb(g, [0.5, 0.02, 0.06], [0, 0.77, -0.33], M("brass"), 0.006);
  // accessories
  for (const [x, h, k] of [[-0.35, 0.12, 0], [-0.28, 0.09, 1], [-0.22, 0.14, 0]] as [number, number, number][]) vase(g, x, 0.77, zt - 0.05, h, k ? M("brass") : M("glass.frosted"), k);
  rb(g, [0.26, 0.015, 0.16], [0.3, 0.77, zt], M("brass"), 0.004);
  // stool
  put(g, rcylGeo(0.2, 0.12, 0.04, 32), M(FAB.green), [0, 0.36, 0.17]);
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2; strut(g, [Math.cos(a) * 0.17, 0, 0.17 + Math.sin(a) * 0.17], [Math.cos(a) * 0.12, 0.36, 0.17 + Math.sin(a) * 0.12], 0.009, M("brass"), 8); }
  return g;
}

/** study desk: oak top on a black steel frame, laptop, desk lamp */
export function studyDesk(c?: string) {
  const g = G();
  const m = pick(c, "#C9A77C", "wood.oak.light");
  const blk = M("metal.black");
  rb(g, [1.2, 0.03, 0.6], [0, 0.72, 0], m, 0.008);
  for (const sx of [-1, 1]) {
    const x = sx * 0.56;
    rb(g, [0.03, 0.72, 0.03], [x, 0, 0.26], blk, 0.004);
    rb(g, [0.03, 0.72, 0.03], [x, 0, -0.26], blk, 0.004);
    rb(g, [0.03, 0.03, 0.52], [x, 0.03, 0], blk, 0.004);
    rb(g, [0.03, 0.03, 0.52], [x, 0.66, 0], blk, 0.004);
  }
  rb(g, [1.1, 0.25, 0.012], [0, 0.42, -0.26], blk, 0.003);
  // drawer pedestal (right)
  rb(g, [0.38, 0.12, 0.5], [0.33, 0.6, -0.02], m, 0.006);
  pull(g, 0.33, 0.66, 0.235, 0.12, M("brass"), false);
  // laptop
  rb(g, [0.32, 0.012, 0.22], [-0.1, 0.75, 0.05], M("metal.brushed"), 0.004);
  const scr = rb(g, [0.32, 0.21, 0.008], [0, 0, 0], M("metal.brushed"), 0.003);
  scr.position.set(-0.1, 0.762 + 0.1, -0.06); scr.rotation.x = -0.25;
  const disp = rb(g, [0.3, 0.18, 0.002], [0, 0, 0], blackGlass(), 0.001);
  disp.position.set(-0.1, 0.762 + 0.1 + 0.002, -0.054); disp.rotation.x = -0.25;
  // desk lamp: base, two arms, head
  rc(g, 0.07, 0.02, [-0.45, 0.75, -0.15], blk, 0.006, 20);
  strut(g, [-0.45, 0.77, -0.15], [-0.42, 1.12, -0.2], 0.008, blk, 8);
  strut(g, [-0.42, 1.12, -0.2], [-0.3, 1.05, -0.02], 0.007, blk, 8);
  put(g, latheGeo("desklamphead", [[0, 0.1], [0.02, 0.1], [0.06, 0.02], [0.065, 0], [0.06, 0], [0, 0]], 16), blk, [-0.3, 0.97, -0.02]);
  put(g, latheGeo("bulb2", [[0, 0], [0.03, 0], [0, 0.01]], 12), M("led.warm"), [-0.3, 0.965, -0.02], undefined, undefined, false);
  vase(g, 0.45, 0.75, -0.18, 0.12, M("paint.terracotta"), 1);
  return g;
}

/** generic upholstered side chair (oak legs) */
export function chair(c?: string) {
  const g = G();
  const fab = pick(c, "#3A3A3C", "paint.charcoal");
  const wood = M("wood.oak.light");
  for (const sx of [-1, 1]) {
    leg(g, sx * 0.19, 0.19, 0.44, wood, 0.017, 0.012);
    strut(g, [sx * 0.19, 0, -0.2], [sx * 0.19, 0.88, -0.24], 0.015, wood, 10);
  }
  cush(g, [0.46, 0.07, 0.46], [0, 0.42, 0], fab, 0.03, 0.012);
  const back = cush(g, [0.44, 0.28, 0.05], [0, 0.58, -0.23], fab, 0.022, 0.008);
  back.rotation.x = -0.1;
  return g;
}

/** swivel office chair: 5-star base, gas lift, mesh back, arms */
export function officeChair(c?: string) {
  const g = G();
  const fab = pick(c, "#3A3A3C", "paint.charcoal");
  const chrome = M("chrome"), blk = M("metal.black");
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
    strut(g, [0, 0.09, 0], [Math.cos(a) * 0.3, 0.06, Math.sin(a) * 0.3], 0.018, chrome, 8, 0.012);
    put(g, rcylGeo(0.025, 0.04, 0.012, 12), blk, [Math.cos(a) * 0.3, 0.0, Math.sin(a) * 0.3 + 0.02], [Math.PI / 2, 0, 0]);
  }
  rc(g, 0.04, 0.05, [0, 0.07, 0], blk, 0.01, 16);
  strut(g, [0, 0.1, 0], [0, 0.4, 0], 0.022, chrome, 14);
  rb(g, [0.3, 0.04, 0.3], [0, 0.39, 0], blk, 0.01);
  cush(g, [0.5, 0.08, 0.48], [0, 0.43, 0.02], fab, 0.035, 0.015);
  // back: frame + mesh panel
  strut(g, [0, 0.42, -0.2], [0, 0.6, -0.27], 0.02, blk, 8);
  const back = rb(g, [0.46, 0.55, 0.035], [0, 0, 0], blk, 0.03, undefined, 3);
  back.position.set(0, 0.88, -0.27); back.rotation.x = -0.12;
  const mesh = rb(g, [0.4, 0.48, 0.01], [0, 0, 0], fab, 0.02);
  mesh.position.set(0, 0.88, -0.25); mesh.rotation.x = -0.12;
  for (const sx of [-1, 1]) {
    strut(g, [sx * 0.24, 0.45, 0.02], [sx * 0.25, 0.64, 0.02], 0.012, blk, 8);
    rb(g, [0.06, 0.03, 0.24], [sx * 0.25, 0.63, 0.02], blk, 0.012);
  }
  return g;
}

/** study set: desk + office chair */
export function studySet(c?: string) {
  const g = G();
  const desk = studyDesk(c); desk.position.z = -0.25; g.add(desk);
  const ch = officeChair(); ch.position.set(0.05, 0, 0.3); ch.rotation.y = Math.PI + 0.25; g.add(ch);
  return g;
}

