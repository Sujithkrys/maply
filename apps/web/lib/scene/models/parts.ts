/** Reusable furniture parts (legs, pulls, lamps, pillows, books, decor) built on the kit. */
import * as THREE from "three";
import { M, cush, dye, glow, latheGeo, put, rb, rc, rng, strut, type Mat, type V3 } from "./kit";

/** turned / tapered round leg, bottom at y */
export function leg(g: THREE.Object3D, x: number, z: number, h: number, m: Mat, rTop = 0.022, rBot = 0.014, y = 0, splay: [number, number] = [0, 0]) {
  if (splay[0] || splay[1]) return strut(g, [x + splay[0], y, z + splay[1]], [x, y + h, z], rBot, m, 8, rTop);
  return rc(g, rBot, h, [x, y, z], m, 0.003, 8, rTop);
}
export function legs4(g: THREE.Object3D, w: number, d: number, h: number, m: Mat, inset = 0.06, rTop = 0.022, rBot = 0.014, splay = 0) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) leg(g, sx * (w / 2 - inset), sz * (d / 2 - inset), h, m, rTop, rBot, 0, [sx * splay, sz * splay]);
}

/** bar pull handle; vertical when `vertical` */
export function pull(g: THREE.Object3D, x: number, y: number, z: number, len: number, m: Mat = M("brass"), vertical = true) {
  const half = len / 2;
  const a: V3 = vertical ? [x, y - half, z + 0.025] : [x - half, y, z + 0.025];
  const b: V3 = vertical ? [x, y + half, z + 0.025] : [x + half, y, z + 0.025];
  strut(g, a, b, 0.006, m, 8);
  for (const p of [a, b]) strut(g, [p[0], p[1], z], p, 0.004, m, 6);
}
export function knob(g: THREE.Object3D, x: number, y: number, z: number, m: Mat = M("brass")) {
  put(g, latheGeo("knob", [[0, 0], [0.008, 0], [0.006, 0.012], [0.014, 0.02], [0.012, 0.028], [0, 0.03]], 12), m, [x, y, z], [Math.PI / 2, 0, 0]);
}

/** drum shade (open ring with thickness) + warm bulb glow */
export function shade(g: THREE.Object3D, x: number, y: number, z: number, rBot: number, rTop: number, h: number, m: Mat = M("fabric.linen.beige")) {
  const t = 0.004;
  put(g, latheGeo(`shade|${rBot}|${rTop}|${h}`, [[rBot, 0], [rTop, h], [rTop - t, h], [rBot - t, 0], [rBot, 0]], 28), m, [x, y, z]);
  put(g, latheGeo("bulb", [[0, 0], [0.025, 0.01], [0.035, 0.04], [0.025, 0.07], [0, 0.075]], 12), glow("#FFE3B0", 2.4), [x, y + h * 0.2, z], undefined, undefined, false);
}

/** bedside / console table lamp: ceramic gourd base + linen drum */
export function tableLamp(g: THREE.Object3D, x: number, y: number, z: number, s = 1, base: Mat = M("ceramic.white")) {
  put(g, latheGeo(`lampbase|${s}`, [[0, 0], [0.06 * s, 0], [0.075 * s, 0.05 * s], [0.08 * s, 0.12 * s], [0.06 * s, 0.2 * s], [0.02 * s, 0.24 * s], [0.012 * s, 0.26 * s], [0, 0.26 * s]], 20), base, [x, y, z]);
  strut(g, [x, y + 0.25 * s, z], [x, y + 0.3 * s, z], 0.006, M("brass"), 6);
  shade(g, x, y + 0.27 * s, z, 0.14 * s, 0.11 * s, 0.19 * s);
}

/** throw pillow (soft, square), centre at pos, leaning back by tilt */
export function pillow(g: THREE.Object3D, w: number, h: number, pos: V3, m: Mat, rotY = 0, tilt = 0.25, thick = 0.12) {
  const me = cush(g, [w, h, thick], [0, 0, 0], m, Math.min(w, h) * 0.22, thick * 0.35, undefined, 2);
  me.position.set(pos[0], pos[1] + h / 2, pos[2]);
  me.rotation.set(-tilt, rotY, 0, "YXZ");
  return me;
}

const BOOK_COLS = ["#8C3B2E", "#2E4B5C", "#D8CDB6", "#3A3936", "#A57C45", "#5F6E4E", "#B9A68A", "#6B4A5C", "#EAE3D2"];
/** a run of books on a shelf: x from x0 to x0 + width, standing on y, spine at z (front) */
export function books(g: THREE.Object3D, x0: number, y: number, z: number, width: number, depth: number, maxH: number, seed: number) {
  const r = rng(seed);
  let x = x0;
  while (x < x0 + width - 0.03) {
    const t = 0.02 + r() * 0.03, h = maxH * (0.7 + r() * 0.3);
    if (x + t > x0 + width) break;
    const lean = r() < 0.08 && x + t + 0.08 < x0 + width ? 0.18 : 0;
    const c = BOOK_COLS[Math.floor(r() * BOOK_COLS.length)];
    const me = rb(g, [t, h, depth * (0.8 + r() * 0.2)], [x + t / 2, y, z - depth / 2], dye("fabric.linen.grey", c), 0.003);
    if (lean) { me.rotation.z = -lean; me.position.x += Math.sin(lean) * h * 0.5; }
    x += t + (r() < 0.1 ? 0.06 : 0.002);
  }
}

/** ceramic vase / pot (decor) */
export function vase(g: THREE.Object3D, x: number, y: number, z: number, h = 0.3, m: Mat = M("ceramic.white"), kind = 0) {
  const prof: [number, number][] = kind === 0
    ? [[0, 0], [0.05, 0], [0.09, 0.25], [0.1, 0.45], [0.07, 0.75], [0.04, 0.9], [0.05, 1], [0.042, 1], [0.03, 0.92], [0.0, 0.92]]
    : [[0, 0], [0.12, 0], [0.16, 0.2], [0.17, 0.5], [0.12, 0.85], [0.1, 1], [0.09, 1], [0.0, 0.95]];
  put(g, latheGeo(`vase|${kind}|${h}`, prof.map(([r, yy]) => [r * h, yy * h] as [number, number]), 24), m, [x, y, z]);
}

/** shared fabric defaults */
export const FAB = {
  grey: "fabric.linen.grey" as const,
  beige: "fabric.linen.beige" as const,
  green: "fabric.velvet.green" as const,
  blue: "fabric.velvet.blue" as const,
};
export const whiteLinen = () => dye("fabric.linen.beige", "#F3EFE8");
