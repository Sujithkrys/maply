/**
 * Potted plants (indoor: no wind) and the tulsi kota. Pots are lathed with rounded rims, soil on top,
 * leaves are textured cards / ribbons from leaves.ts.
 */
import * as THREE from "three";
import { M, dye, latheGeo, put, rb, rcylGeo, rng, tubeGeo, type Mat } from "@/lib/scene/models/kit";
import { glow } from "@/lib/scene/models/kit";
import { branchGeo, cardsGeometry, clump, foliage, leafTint, ribbonGeo, withColor, type Card } from "./leaves";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** tapered planter: rTop/rBot, height h, rounded lip, soil 3 cm below the rim */
export function pot(g: THREE.Group, rTop: number, rBot: number, h: number, m: Mat, key: string) {
  const lip = 0.012, wall = 0.012;
  const pts: [number, number][] = [
    [0, 0], [rBot - 0.01, 0], [rBot, 0.01],
    [rTop, h - lip], [rTop - lip * 0.2, h - lip * 0.2], [rTop - lip, h], [rTop - wall - lip * 0.2, h - lip * 0.4], [rTop - wall, h - 0.03],
  ];
  put(g, latheGeo(`pot.${key}`, pts, 32), m, [0, 0, 0]);
  put(g, rcylGeo(rTop - wall, 0.01, 0.004, 24), M("soil"), [0, h - 0.035, 0]);
  return h - 0.03;
}

/* ------------------------------------------------------------------ monstera */
export function monstera(): THREE.Group {
  const g = new THREE.Group();
  const r = rng(707);
  const top = pot(g, 0.21, 0.17, 0.4, M("ceramic.white"), "monstera");
  const stemM = dye("leaf.green", "#5D7A3A");
  const leaves: THREE.BufferGeometry[] = [];
  const n = 11;
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + r() * 0.3;
    const out = V(Math.cos(a), 0, Math.sin(a));
    const reach = 0.22 + r() * 0.25, hgt = 0.35 + r() * 0.45;
    const base = V(out.x * 0.03, top, out.z * 0.03);
    const end = V(out.x * reach, top + hgt, out.z * reach);
    put(g, tubeGeo([[base.x, base.y, base.z], [out.x * reach * 0.3, top + hgt * 0.7, out.z * reach * 0.3], [end.x, end.y, end.z]], 0.008, 6), stemM, [0, 0, 0]);
    // leaf blade: arched, cupped ribbon carrying the whole leaf texture (U across, V along)
    const L = 0.48 + r() * 0.16;
    const tilt = 0.5 + r() * 0.5; // how far the blade leans outward
    const dirOut = out.clone().multiplyScalar(Math.sin(tilt)).add(V(0, Math.cos(tilt), 0)).normalize();
    const pts = [0, 0.33, 0.66, 1].map((t) => end.clone().addScaledVector(dirOut, t * L).add(V(0, -t * t * L * 0.35, 0)));
    const side = V(-out.z, 0, out.x).add(V(0, (r() - 0.5) * 0.3, 0));
    const lg = ribbonGeo(pts, side, () => L * 0.95, 8, 0.12, (r() - 0.5) * 0.4, false);
    leaves.push(withColor(lg, leafTint(r, 0.85, 1.1)));
  }
  const m = foliage("monstera", 0, { bentNormals: false, rough: 0.55 });
  for (const lg of leaves) put(g, lg, m, [0, 0, 0]);
  return g;
}

/* ------------------------------------------------------------------ snake plant */
export function snakePlant(): THREE.Group {
  const g = new THREE.Group();
  const r = rng(808);
  const top = pot(g, 0.15, 0.13, 0.3, M("concrete.exposed"), "snake");
  const m = foliage("snake", 0, { bentNormals: false, rough: 0.5 });
  for (let i = 0; i < 13; i++) {
    const a = i * 2.39996 + r() * 0.5;
    const o = V(Math.cos(a), 0, Math.sin(a));
    const rr = 0.02 + r() * 0.08;
    const H = 0.45 + r() * 0.42;
    const lean = 0.05 + r() * 0.12;
    const b = V(o.x * rr, top - 0.02, o.z * rr);
    const pts = [b, b.clone().add(V(o.x * lean * 0.3, H * 0.5, o.z * lean * 0.3)), b.clone().add(V(o.x * lean, H, o.z * lean))];
    const side = V(-o.z, 0, o.x).applyAxisAngle(V(0, 1, 0), (r() - 0.5) * 1.2);
    const w = 0.055 + r() * 0.025;
    const lg = ribbonGeo(pts, side, (t) => w * (t < 0.12 ? 0.55 + t * 3.7 : 1) * (t > 0.7 ? Math.max(0.02, (1 - t) / 0.3) : 1), 12, 0.18, (r() - 0.5) * 0.9, false);
    put(g, withColor(lg, leafTint(r, 0.85, 1.12)), m, [0, 0, 0]);
  }
  return g;
}

/* ------------------------------------------------------------------ areca palm */
export function arecaPalm(): THREE.Group {
  const g = new THREE.Group();
  const r = rng(909);
  const top = pot(g, 0.26, 0.2, 0.42, dye("ceramic.white", "#D9D2C4"), "areca");
  const caneM = dye("leaf.green", "#9AA54E");
  const fm = foliage("palm", 0.003, { bentNormals: false });
  for (let i = 0; i < 9; i++) {
    const a = i * 2.39996 + r() * 0.4;
    const o = V(Math.cos(a), 0, Math.sin(a));
    const H = 0.55 + r() * 0.55, lean = 0.08 + r() * 0.12;
    const b = V(o.x * 0.05, top, o.z * 0.05);
    const t = V(o.x * (0.05 + lean), top + H, o.z * (0.05 + lean));
    put(g, branchGeo(`areca.cane${i}`, [b, b.clone().lerp(t, 0.5), t], 0.012, 0.008, 5, 6), caneM, [0, 0, 0]);
    // arching frond
    const L = 0.75 + r() * 0.35;
    const pts: THREE.Vector3[] = [t];
    let p = t.clone(), ang = 1.15 + r() * 0.2;
    for (let k = 0; k < 5; k++) { ang -= 0.32; p = p.clone().add(o.clone().multiplyScalar(Math.cos(ang) * L / 5)).add(V(0, Math.sin(ang) * L / 5, 0)); pts.push(p); }
    const fg = ribbonGeo(pts, V(-o.z, 0, o.x), (tt) => 0.55 * Math.min(1, tt * 4) * (1 - tt * tt * 0.7), 12, 0.2, (r() - 0.5) * 0.5);
    put(g, withColor(fg, leafTint(r, 0.95, 1.15).lerp(new THREE.Color(1.1, 1.08, 0.8), 0.15)), fm, [0, 0, 0]);
  }
  return g;
}

/* ------------------------------------------------------------------ generic potted plant (ficus) */
export function pottedFicus(potMat: Mat): THREE.Group {
  const g = new THREE.Group();
  const r = rng(1001);
  const top = pot(g, 0.2, 0.15, 0.36, potMat, "ficus");
  put(g, branchGeo("ficus.stem", [V(0, top - 0.02, 0), V(0.02, top + 0.3, 0), V(-0.01, top + 0.55, 0.01)], 0.018, 0.01, 6, 8), M("bark"), [0, 0, 0]);
  const cards: Card[] = [];
  clump(cards, r, V(0, top + 0.5, 0), V(0.27, 0.33, 0.27), 150, [0.22, 0.24], { droop: 0.25, inner: 0.5, shell: 0.45 });
  put(g, cardsGeometry(cards, V(0, top + 0.5, 0), 0.55, V(0.3, 0.35, 0.3)), foliage("broad", 0), [0, 0, 0]);
  return g;
}

/* ------------------------------------------------------------------ tulsi kota */
export function tulsiKota(): THREE.Group {
  const g = new THREE.Group();
  const r = rng(1111);
  const body = M("plaster.texture");
  const trim = M("paint.terracotta");
  // stepped base
  rb(g, [0.62, 0.08, 0.62], [0, 0, 0], body, 0.01);
  rb(g, [0.54, 0.06, 0.54], [0, 0.08, 0], trim, 0.008);
  // pedestal with a front niche (arched opening suggested by a dark inset + arch)
  rb(g, [0.46, 0.58, 0.46], [0, 0.14, 0], body, 0.012);
  rb(g, [0.16, 0.2, 0.02], [0, 0.26, 0.225], dye("paint.charcoal", "#4A3A30"), 0.004);
  put(g, rcylGeo(0.08, 0.02, 0.004, 16), dye("paint.charcoal", "#4A3A30"), [0, 0.46, 0.226], [Math.PI / 2, 0, 0]);
  // diya in the niche
  put(g, latheGeo("diya", [[0, 0], [0.03, 0.005], [0.045, 0.025], [0.04, 0.028], [0.028, 0.012], [0, 0.012]], 16), M("paint.terracotta"), [0, 0.26, 0.205]);
  put(g, latheGeo("flame", [[0, 0], [0.008, 0.012], [0.006, 0.03], [0, 0.045]], 10), glow("#FFB347", 2.2), [0, 0.272, 0.205], undefined, undefined, false);
  // cornice bands
  rb(g, [0.52, 0.04, 0.52], [0, 0.72, 0], trim, 0.008);
  rb(g, [0.5, 0.05, 0.5], [0, 0.76, 0], body, 0.01);
  // planter with corner horns (kota style)
  rb(g, [0.44, 0.2, 0.44], [0, 0.81, 0], body, 0.012);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    put(g, latheGeo("horn", [[0, 0], [0.035, 0], [0.03, 0.05], [0.015, 0.1], [0, 0.12]], 12), trim, [sx * 0.2, 1.01, sz * 0.2]);
  }
  // painted motif on the faces (a simple Om-like circle medallion)
  for (const [x, z, ry] of [[0, 0.231, 0], [0.231, 0, Math.PI / 2], [-0.235, 0, Math.PI / 2], [0, -0.235, 0]] as [number, number, number][]) {
    put(g, rcylGeo(0.055, 0.004, 0.002, 20), trim, [x, 0.91, z], [Math.PI / 2, 0, ry]);
  }
  put(g, rcylGeo(0.19, 0.01, 0.003, 20), M("soil"), [0, 0.99, 0]);
  // tulsi bush
  const cards: Card[] = [];
  put(g, branchGeo("tulsi.stem", [V(0, 0.99, 0), V(0.01, 1.15, 0), V(0, 1.3, 0.01)], 0.012, 0.005, 5, 10), dye("bark", "#5A4552"), [0, 0, 0]);
  clump(cards, r, V(0, 1.2, 0), V(0.19, 0.19, 0.19), 170, [0.15, 0.15], { droop: -0.2, inner: 0.65, shell: 0.0, upBias: 0.6 });
  put(g, cardsGeometry(cards, V(0, 1.18, 0), 0.6, V(0.17, 0.17, 0.17)), foliage("tulsi", 0.01), [0, 0, 0]);
  return g;
}
