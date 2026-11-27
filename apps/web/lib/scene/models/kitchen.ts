/** Kitchen and dining: modular counter run, fridge, dining table + chairs. */
import * as THREE from "three";
import { M, blackGlass, cush, dye, latheGeo, pick, put, rb, rcylGeo, strut, torusGeo, tubeGeo } from "./kit";
import { leg, pull, vase } from "./parts";

const G = () => new THREE.Group();

/** 2.4 m counter run: shaker-free flat shutters, quartz top, sink + faucet, hob, chimney, wall cabinets, subway backsplash */
export function kitchenCounter(c?: string) {
  const g = G();
  const shut = pick(c, "#A9B49A", "paint.sage");
  const W = 2.4, D = 0.6, H = 0.86;
  const carcass = M("paint.warmWhite");
  rb(g, [W - 0.02, 0.1, D - 0.08], [0, 0, -0.04], M("paint.charcoal"), 0.004);
  rb(g, [W, H - 0.14, D - 0.02], [0, 0.1, -0.01], carcass, 0.004);
  // shutters: 4 doors (sink/hob) + a drawer stack
  const n = 4, sw = W / n;
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + sw * (i + 0.5);
    if (i === 3) {
      for (let k = 0; k < 3; k++) {
        const h = k === 2 ? 0.16 : 0.24, y = 0.11 + (k === 0 ? 0 : k === 1 ? 0.245 : 0.49);
        rb(g, [sw - 0.006, h - 0.006, 0.02], [x, y, D / 2 - 0.01], shut, 0.004);
        pull(g, x, y + h - 0.04, D / 2, 0.22, M("brass"), false);
      }
    } else {
      rb(g, [sw - 0.006, H - 0.18, 0.02], [x, 0.11, D / 2 - 0.01], shut, 0.004);
      pull(g, x + (i % 2 ? -1 : 1) * (sw / 2 - 0.04), H - 0.17, D / 2, 0.2, M("brass"));
    }
  }
  // quartz top
  rb(g, [W + 0.03, 0.04, D + 0.02], [0, H - 0.04, 0.0], M("quartz.white"), 0.006);
  // undermount sink: steel basin visible as a recessed tray + faucet
  rb(g, [0.62, 0.006, 0.42], [-0.6, H - 0.003, 0.0], M("metal.brushed"), 0.002);
  rb(g, [0.56, 0.004, 0.36], [-0.6, H + 0.001, 0.0], dye("metal.brushed", "#8A8D90"), 0.002);
  put(g, tubeGeo([[-0.6, H, -0.24], [-0.6, H + 0.3, -0.24], [-0.6, H + 0.36, -0.16], [-0.6, H + 0.3, -0.08]], 0.012, 10, 20), M("chrome"), [0, 0, 0]);
  put(g, rcylGeo(0.025, 0.04, 0.008, 16), M("chrome"), [-0.6, H, -0.24]);
  strut(g, [-0.52, H + 0.03, -0.24], [-0.47, H + 0.05, -0.24], 0.008, M("chrome"), 8);
  // hob: black glass, four burners
  rb(g, [0.6, 0.008, 0.48], [0.3, H, 0.0], blackGlass(), 0.004);
  for (const [x, z, r] of [[0.16, -0.1, 0.075], [0.44, -0.1, 0.06], [0.16, 0.12, 0.06], [0.44, 0.12, 0.075]] as [number, number, number][]) {
    put(g, torusGeo(r, 0.006, 6, 24), M("metal.black"), [x, H + 0.012, z], [Math.PI / 2, 0, 0]);
    put(g, rcylGeo(r * 0.45, 0.012, 0.003, 16), M("metal.black"), [x, H + 0.008, z]);
  }
  // backsplash
  rb(g, [W, 0.56, 0.012], [0, H, -D / 2 + 0.006], M("tile.wall.subway"), 0.002);
  // chimney hood above the hob
  rb(g, [0.6, 0.08, 0.48], [0.3, 1.52, -0.06], M("metal.brushed"), 0.008);
  put(g, latheGeo("hoodneck", [[0.0, 0], [0.16, 0], [0.12, 0.1], [0.12, 0.62], [0, 0.62]], 4), M("metal.brushed"), [0.3, 1.6, -0.12], [0, Math.PI / 4, 0]);
  // wall cabinets either side of the hood
  for (const [x, w] of [[-0.6, 1.2], [1.0, 0.4]] as [number, number][]) {
    rb(g, [w, 0.7, 0.35], [x, 1.45, -D / 2 + 0.175], carcass, 0.004);
    const nd = Math.max(1, Math.round(w / 0.4));
    for (let k = 0; k < nd; k++) {
      const dx = x - w / 2 + (w / nd) * (k + 0.5);
      rb(g, [w / nd - 0.006, 0.68, 0.02], [dx, 1.46, -D / 2 + 0.35 + 0.01], shut, 0.004);
      pull(g, dx + (k % 2 ? -1 : 1) * (w / nd / 2 - 0.04), 1.5, -D / 2 + 0.36, 0.14, M("brass"));
    }
  }
  // under-cabinet LED strip
  rb(g, [1.2, 0.008, 0.02], [-0.6, 1.442, -0.02], M("led.warm"), 0.002, undefined, 1);
  // a few things on the counter
  vase(g, 1.05, H, -0.18, 0.18, M("ceramic.white"), 1);
  put(g, latheGeo("canister", [[0, 0], [0.05, 0], [0.05, 0.16], [0.052, 0.17], [0.03, 0.18], [0, 0.18]], 16), M("metal.brushed"), [0.92, H, -0.2]);
  rb(g, [0.38, 0.02, 0.26], [-1.0, H, 0.02], M("wood.teak"), 0.008, [0, 0.15, 0]);
  return g;
}

/** double-door fridge: brushed steel, recessed vertical handles */
export function fridge(c?: string) {
  const g = G();
  const m = pick(c, "#B8BABC", "metal.brushed");
  const W = 0.7, D = 0.7, H = 1.8;
  rb(g, [W - 0.04, 0.05, D - 0.06], [0, 0, -0.02], M("metal.black"), 0.004);
  rb(g, [W, H - 0.05, D - 0.05], [0, 0.05, -0.025], m, 0.02, undefined, 3);
  rb(g, [W - 0.004, 0.45, 0.04], [0, H - 0.47, D / 2 - 0.04], m, 0.015, undefined, 3);
  rb(g, [W - 0.004, H - 0.6, 0.04], [0, 0.06, D / 2 - 0.04], m, 0.015, undefined, 3);
  for (const [y, h] of [[H - 0.42, 0.3], [0.9, 0.42]] as [number, number][]) {
    rb(g, [0.025, h, 0.03], [W / 2 - 0.06, y, D / 2 + 0.0], M("metal.black"), 0.01);
  }
  // water dispenser panel
  rb(g, [0.14, 0.22, 0.004], [-0.15, 1.05, D / 2 - 0.018], blackGlass(), 0.003);
  return g;
}

/** dining chair: teak frame, upholstered seat and back */
export function diningChair(c?: string, seat = M("fabric.linen.beige")) {
  const g = G();
  const m = pick(c, "#8A5A33", "wood.teak");
  leg(g, -0.2, 0.19, 0.45, m, 0.018, 0.013);
  leg(g, 0.2, 0.19, 0.45, m, 0.018, 0.013);
  for (const sx of [-1, 1]) strut(g, [sx * 0.2, 0, -0.19], [sx * 0.2, 0.9, -0.23], 0.017, m, 10, 0.016);
  rb(g, [0.44, 0.04, 0.42], [0, 0.42, 0], m, 0.01);
  cush(g, [0.44, 0.06, 0.44], [0, 0.45, 0.01], seat, 0.025, 0.012, undefined, 2);
  const back = cush(g, [0.4, 0.3, 0.05], [0, 0.56, -0.22], seat, 0.02, 0.008, undefined, 2);
  back.rotation.x = -0.1;
  rb(g, [0.42, 0.04, 0.03], [0, 0.86, -0.235], m, 0.012);
  return g;
}

/** 6-seater: 1.8 x 0.9 teak table with rounded edges + 6 chairs, centre runner and bowl */
export function diningTable6(c?: string) {
  const g = G();
  const m = pick(c, "#8A5A33", "wood.teak");
  rb(g, [1.8, 0.04, 0.92], [0, 0.72, 0], m, 0.015);
  rb(g, [1.64, 0.08, 0.76], [0, 0.64, 0], m, 0.006);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rb(g, [0.07, 0.64, 0.07], [sx * 0.8, 0, sz * 0.38], m, 0.012);
  rb(g, [1.2, 0.004, 0.32], [0, 0.76, 0], M("fabric.linen.grey"), 0.001, undefined, 1);
  vase(g, 0, 0.764, 0, 0.12, M("ceramic.white"), 1);
  const ch = (x: number, z: number, ry: number) => { const cg = diningChair(c); cg.position.set(x, 0, z); cg.rotation.y = ry; g.add(cg); };
  for (const x of [-0.55, 0.55]) { ch(x, 0.62, Math.PI); ch(x, -0.62, 0); }
  ch(-1.06, 0, Math.PI / 2); ch(1.06, 0, -Math.PI / 2);
  return g;
}
