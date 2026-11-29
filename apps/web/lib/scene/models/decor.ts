/** Pooja and decor: mandir, wall art, curtains (plants live in lib/scene/vegetation/plants.ts). */
import * as THREE from "three";
import { M, cachedGeo, dye, extrudeGeo, glow, latheGeo, pick, put, rb, strut } from "./kit";
import { knob } from "./parts";

const G = () => new THREE.Group();

/** carved teak mandir: cabinet base, open shrine with brass back, turned pillars, tiered shikhara top, bells and diyas */
export function poojaUnit(c?: string) {
  const g = G();
  const m = pick(c, "#8A5A33", "wood.teak");
  const brass = M("brass");
  const W = 0.9, D = 0.45;
  // base cabinet: drawer + two doors with raised panels
  rb(g, [W, 0.08, D - 0.04], [0, 0, -0.02], m, 0.008);
  rb(g, [W, 0.7, D], [0, 0.08, 0], m, 0.01);
  rb(g, [W - 0.04, 0.12, 0.015], [0, 0.64, D / 2], m, 0.004);
  knob(g, 0, 0.7, D / 2 + 0.01);
  for (const s of [-1, 1]) {
    rb(g, [W / 2 - 0.03, 0.5, 0.015], [s * (W / 4), 0.11, D / 2], m, 0.004);
    rb(g, [W / 2 - 0.12, 0.38, 0.012], [s * (W / 4), 0.17, D / 2 + 0.01], m, 0.006);
    knob(g, s * 0.04, 0.4, D / 2 + 0.012);
  }
  rb(g, [W + 0.04, 0.035, D + 0.03], [0, 0.78, 0.0], m, 0.008);
  // shrine back (brass sheet with a carved arch frame) and side jaali panels
  rb(g, [W - 0.06, 0.75, 0.02], [0, 0.815, -D / 2 + 0.04], dye("brass", "#C7A048"), 0.003);
  const arch = extrudeGeo("poojaArch", () => {
    const s = new THREE.Shape();
    s.moveTo(-0.38, 0); s.lineTo(0.38, 0); s.lineTo(0.38, 0.72); s.lineTo(-0.38, 0.72); s.closePath();
    const h = new THREE.Path();
    h.moveTo(-0.27, 0.02); h.lineTo(0.27, 0.02); h.lineTo(0.27, 0.45);
    h.quadraticCurveTo(0.27, 0.62, 0, 0.66); h.quadraticCurveTo(-0.27, 0.62, -0.27, 0.45); h.closePath();
    s.holes.push(h);
    return s;
  }, 0.03, 0.006, 2, 16);
  put(g, arch, m, [0, 0.815, -D / 2 + 0.07]);
  for (const s of [-1, 1]) {
    rb(g, [0.025, 0.75, D - 0.1], [s * (W / 2 - 0.02), 0.815, -0.03], m, 0.004);
    // turned pillars
    put(g, latheGeo("pillar", [[0, 0], [0.032, 0], [0.032, 0.04], [0.022, 0.06], [0.02, 0.3], [0.03, 0.34], [0.02, 0.38], [0.02, 0.66], [0.032, 0.7], [0.032, 0.75], [0, 0.75]], 14), m, [s * 0.38, 0.815, D / 2 - 0.06]);
  }
  // canopy + shikhara tiers + kalash
  rb(g, [W + 0.04, 0.05, D + 0.02], [0, 1.565, 0], m, 0.008);
  rb(g, [W - 0.04, 0.05, D - 0.06], [0, 1.615, -0.01], m, 0.008);
  rb(g, [W - 0.2, 0.045, D - 0.14], [0, 1.665, -0.02], m, 0.008);
  put(g, latheGeo("shikhara", [[0.2, 0], [0.19, 0.03], [0.15, 0.06], [0.14, 0.09], [0.1, 0.12], [0.09, 0.15], [0.05, 0.18], [0, 0.2]], 4), m, [0, 1.71, -0.03], [0, Math.PI / 4, 0]);
  put(g, latheGeo("kalash", [[0, 0], [0.02, 0], [0.03, 0.02], [0.018, 0.045], [0.012, 0.05], [0.014, 0.06], [0, 0.08]], 12), brass, [0, 1.9, -0.03]);
  // bells
  for (const s of [-1, 1]) {
    strut(g, [s * 0.22, 1.56, 0.1], [s * 0.22, 1.42, 0.1], 0.003, brass, 6);
    put(g, latheGeo("bell", [[0, 0.07], [0.012, 0.07], [0.02, 0.05], [0.026, 0.01], [0.032, 0], [0.028, 0], [0, 0.005]], 14), brass, [s * 0.22, 1.35, 0.1]);
  }
  // deity (stylised brass figure on a pedestal) + diyas + flowers
  rb(g, [0.24, 0.06, 0.16], [0, 0.815, -0.08], dye("brass", "#C7A048"), 0.01);
  put(g, latheGeo("murti", [[0, 0], [0.07, 0], [0.06, 0.04], [0.045, 0.1], [0.055, 0.15], [0.03, 0.2], [0.035, 0.24], [0.02, 0.27], [0, 0.29]], 18), brass, [0, 0.875, -0.08]);
  for (const s of [-1, 1]) {
    put(g, latheGeo("diya2", [[0, 0], [0.03, 0.005], [0.045, 0.025], [0.04, 0.028], [0.028, 0.012], [0, 0.012]], 16), brass, [s * 0.2, 0.815, 0.08]);
    put(g, latheGeo("flame", [[0, 0], [0.008, 0.012], [0.006, 0.03], [0, 0.045]], 10), glow("#FFB347", 2.4), [s * 0.2, 0.827, 0.08], undefined, undefined, false);
  }
  for (let i = 0; i < 7; i++) put(g, latheGeo("marigold", [[0, 0], [0.018, 0.004], [0.02, 0.015], [0.012, 0.024], [0, 0.026]], 10), dye("paint.terracotta", i % 2 ? "#F2A33A" : "#E8792C"), [-0.12 + i * 0.04, 0.815, 0.16]);
  return g;
}

/**
 * South-Indian standing brass lamp (kuthuvilakku / samai): domed foot, turned stem with knops, three oil
 * tiers with wick spouts getting smaller toward the top, lotus-bud finial. 0.52 m across, 1.05 m tall.
 * Procedural stand-in for the detailed GLB (Lite tier, loading, custom colours).
 */
export function brassLamp(c?: string) {
  const g = G();
  const m = pick(c, "#C9A044", "brass");
  put(g, latheGeo("vil.foot", [[0, 0], [0.2, 0], [0.206, 0.012], [0.196, 0.03], [0.14, 0.05], [0.075, 0.075], [0.045, 0.1], [0, 0.1]], 36), m, [0, 0, 0]);
  put(g, latheGeo("vil.stem", [
    [0, 0.1], [0.036, 0.1], [0.028, 0.2], [0.052, 0.235], [0.028, 0.27], [0.022, 0.45], [0.044, 0.48], [0.022, 0.51],
    [0.018, 0.69], [0.036, 0.715], [0.018, 0.74], [0.014, 0.9], [0, 0.9],
  ], 18), m, [0, 0, 0]);
  const tiers: [number, number, number][] = [[0.27, 0.25, 8], [0.51, 0.19, 7], [0.74, 0.13, 5]];
  for (const [y, r, n] of tiers) {
    put(g, latheGeo(`vil.dish${Math.round(r * 1000)}`, [[0, 0], [r * 0.3, 0], [r * 0.85, 0.03], [r, 0.055], [r * 0.94, 0.06], [r * 0.78, 0.036], [0.02, 0.03], [0, 0.03]], 32), m, [0, y, 0]);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.3;
      const cx = Math.cos(a), cz = Math.sin(a);
      strut(g, [cx * r * 0.9, y + 0.05, cz * r * 0.9], [cx * (r + 0.035), y + 0.085, cz * (r + 0.035)], 0.014, m, 8, 0.005);
      // lit wicks on the top tier, like the diyas on the mandir
      if (y > 0.7) put(g, latheGeo("flame", [[0, 0], [0.008, 0.012], [0.006, 0.03], [0, 0.045]], 10), glow("#FFB347", 2.4), [cx * (r + 0.035), y + 0.088, cz * (r + 0.035)], undefined, undefined, false);
    }
  }
  put(g, latheGeo("vil.top", [[0, 0], [0.024, 0.008], [0.046, 0.05], [0.036, 0.1], [0.012, 0.14], [0, 0.15]], 18), m, [0, 0.9, 0]);
  return g;
}

/** framed abstract art: oak frame, linen canvas, arch composition */
export function wallArt(c?: string) {
  const g = G();
  const accent = pick(c, "#A9B49A", "paint.sage");
  const fw = 0.9, fh = 0.65, y = 1.25, z = 0;
  rb(g, [fw, fh, 0.035], [0, y, z], M("wood.oak.light"), 0.005);
  rb(g, [fw - 0.08, fh - 0.08, 0.004], [0, y + 0.04, z + 0.017], M("paint.warmWhite"), 0.001);
  const archShape = (w: number, h: number) => () => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false); s.closePath();
    return s;
  };
  put(g, extrudeGeo("art.a1", archShape(0.22, 0.38), 0.004, 0), accent, [-0.14, y + 0.1, z + 0.021]);
  put(g, extrudeGeo("art.a2", archShape(0.18, 0.3), 0.004, 0), M("paint.terracotta"), [0.08, y + 0.1, z + 0.023]);
  put(g, extrudeGeo("art.circ", () => { const s = new THREE.Shape(); s.absarc(0, 0, 0.06, 0, Math.PI * 2, false); return s; }, 0.004, 0), M("paint.charcoal"), [0.2, y + 0.45, z + 0.022]);
  rb(g, [0.5, 0.006, 0.004], [-0.02, y + 0.098, z + 0.024], M("paint.charcoal"), 0.001);
  return g;
}

/** pleated linen drapes on a black rod (two panels, gathered) */
export function curtain(c?: string) {
  const g = G();
  const m = pick(c, "#CDBFA8", "fabric.linen.beige");
  const H = 2.4, panelW = 0.8;
  const geo = cachedGeo("curtain.panel", () => {
    const cols = 64, rows = 5;
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let j = 0; j <= rows; j++) {
      const t = j / rows; // 0 bottom .. 1 top
      for (let i = 0; i <= cols; i++) {
        const u = i / cols;
        const x = (u - 0.5) * panelW;
        // soft, irregular folds: varying period and depth, deeper toward the hem
        const ph = u * Math.PI * 2 * 5.5 + 0.9 * Math.sin(u * 7.3 + 1.1) + 0.35 * Math.sin(u * 19.0);
        const amp = (0.03 + 0.018 * Math.sin(u * 11.0 + 0.7) ** 2) * (0.75 + (1 - t) * 0.45);
        const z = Math.sin(ph) * amp + Math.sin(u * 23 + t * 3) * 0.003;
        pos.push(x, t * H + (1 - t) * 0.01 * Math.sin(u * 30), z);
        uv.push(x, t * H);
      }
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const a = j * (cols + 1) + i, b = a + cols + 1;
      idx.push(a, a + 1, b + 1, a, b + 1, b);
    }
    const gg = new THREE.BufferGeometry();
    gg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    gg.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    gg.setIndex(idx);
    gg.computeVertexNormals();
    // back face so the panel is solid from both sides
    const back = gg.clone();
    const bi = back.index!.array as unknown as number[];
    const flipped: number[] = [];
    for (let k = 0; k < bi.length; k += 3) flipped.push(bi[k], bi[k + 2], bi[k + 1]);
    back.setIndex(flipped);
    back.translate(0, 0, -0.006);
    back.computeVertexNormals();
    const merged = new THREE.BufferGeometry();
    const p1 = gg.getAttribute("position").array as Float32Array, p2 = back.getAttribute("position").array as Float32Array;
    const n1 = gg.getAttribute("normal").array as Float32Array, n2 = back.getAttribute("normal").array as Float32Array;
    const u1 = gg.getAttribute("uv").array as Float32Array;
    const P = new Float32Array(p1.length * 2); P.set(p1); P.set(p2, p1.length);
    const N = new Float32Array(n1.length * 2); N.set(n1); N.set(n2, n1.length);
    const U = new Float32Array(u1.length * 2); U.set(u1); U.set(u1, u1.length);
    const off = p1.length / 3;
    merged.setAttribute("position", new THREE.BufferAttribute(P, 3));
    merged.setAttribute("normal", new THREE.BufferAttribute(N, 3));
    merged.setAttribute("uv", new THREE.BufferAttribute(U, 2));
    merged.setIndex([...(gg.index!.array as unknown as number[]), ...flipped.map((v) => v + off)]);
    return merged;
  });
  for (const s of [-1, 1]) put(g, geo, m, [s * 0.4, 0.02, 0]);
  const blk = M("metal.black");
  strut(g, [-0.85, 2.47, 0.0], [0.85, 2.47, 0.0], 0.012, blk, 10);
  for (const s of [-1, 1]) {
    put(g, latheGeo("finial", [[0, 0], [0.018, 0.005], [0.022, 0.02], [0.012, 0.035], [0, 0.04]], 12), blk, [s * 0.85, 2.47, 0], [0, 0, -s * Math.PI / 2]);
    strut(g, [s * 0.7, 2.47, 0], [s * 0.7, 2.47, -0.1], 0.008, blk, 6);
  }
  for (let i = 0; i < 16; i++) put(g, latheGeo("ring", [[0.014, 0], [0.018, 0], [0.018, 0.006], [0.014, 0.006]], 10), blk, [-0.76 + i * 0.1, 2.455, 0], [0, 0, Math.PI / 2]);
  return g;
}
