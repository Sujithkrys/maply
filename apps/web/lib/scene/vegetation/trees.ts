/**
 * Outdoor trees and shrubs: tapered trunks/branches (bark material, real-scale UVs) + leaf cards baked
 * into one geometry per species (lib/scene/vegetation/leaves.ts). Deterministic (seeded) so every copy
 * and every thumbnail matches. Origin at the base, footprint = canopy.
 */
import * as THREE from "three";
import { M, dye, put, rng, sphereGeo } from "@/lib/scene/models/kit";
import { branchGeo, cardsGeometry, clump, foliage, leafTint, randDir, ribbonGeo, withColor, type Card } from "./leaves";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const bark = () => M("bark");

function addBranch(g: THREE.Group, key: string, pts: THREE.Vector3[], r0: number, r1: number, m: THREE.Material = bark(), radial = 7) {
  put(g, branchGeo(key, pts, r0, r1, radial, 4), m, [0, 0, 0]);
}

/* ------------------------------------------------------------------ neem */
export function neemTree(): THREE.Group {
  const g = new THREE.Group();
  const r = rng(101);
  // trunk with a slight lean and a root flare
  const top = V(0.12, 2.3, 0.05);
  addBranch(g, "neem.trunk", [V(0, -0.05, 0), V(0.02, 0.6, 0), V(0.08, 1.5, 0.03), top], 0.24, 0.15, bark(), 9);
  addBranch(g, "neem.flare", [V(0, -0.05, 0), V(0, 0.35, 0)], 0.33, 0.2, bark(), 9);
  const cards: Card[] = [];
  const limbs = 5;
  for (let i = 0; i < limbs; i++) {
    const a = (i / limbs) * Math.PI * 2 + r() * 0.5;
    const reach = 1.05 + r() * 0.5;
    const base = top.clone().add(V(0, -0.25 + r() * 0.35, 0));
    const mid = V(Math.cos(a) * reach * 0.55 + top.x, 3.2 + r() * 0.4, Math.sin(a) * reach * 0.55 + top.z);
    const tip = V(Math.cos(a) * reach + top.x, 4.0 + r() * 0.7, Math.sin(a) * reach + top.z);
    addBranch(g, `neem.limb${i}`, [base, mid, tip], 0.11, 0.045);
    // two sub-branches from the mid point
    for (const s of [-1, 1]) {
      const b = a + s * (0.45 + r() * 0.3);
      const sub = V(mid.x + Math.cos(b) * (0.9 + r() * 0.4), mid.y + 0.9 + r() * 0.6, mid.z + Math.sin(b) * (0.9 + r() * 0.4));
      addBranch(g, `neem.sub${i}${s}`, [mid, mid.clone().lerp(sub, 0.5).add(V(0, 0.15, 0)), sub], 0.05, 0.02, bark(), 5);
      clump(cards, r, sub.clone().add(V(0, 0.25, 0)), V(0.95, 0.7, 0.95), 95, [0.62, 0.62], { droop: 0.35, inner: 0.5 });
    }
    clump(cards, r, tip.clone().add(V(0, 0.2, 0)), V(0.9, 0.65, 0.9), 70, [0.62, 0.62], { droop: 0.35, inner: 0.5 });
  }
  // crown top + fill
  clump(cards, r, V(0.1, 5.6, 0), V(1.2, 0.75, 1.2), 110, [0.62, 0.62], { droop: 0.25, inner: 0.55 });
  clump(cards, r, V(0.1, 4.6, 0), V(1.7, 1.0, 1.7), 90, [0.62, 0.62], { droop: 0.4, inner: 0.4, shell: 0.3 });
  const geo = cardsGeometry(cards, V(0.1, 4.6, 0), 0.6, V(2.2, 1.5, 2.2));
  put(g, geo, foliage("neem", 0.006), [0, 0, 0]);
  return g;
}

/* ------------------------------------------------------------------ coconut palm */
export function coconutPalm(): THREE.Group {
  const g = new THREE.Group();
  const r = rng(202);
  const T = V(0.55, 7.0, 0.2);
  const trunkM = dye("bark", "#9C8E7C");
  put(g, branchGeo("palm.trunk", [V(0, -0.05, 0), V(0.03, 1.5, 0.01), V(0.18, 3.6, 0.06), V(0.38, 5.6, 0.14), T], 0.2, 0.13, 10, 5, { every: 0.11, amp: 0.07 }), trunkM, [0, 0, 0]);
  put(g, branchGeo("palm.bulb", [V(0, -0.05, 0), V(0.01, 0.45, 0)], 0.27, 0.19, 10, 6), trunkM, [0, 0, 0]);
  // crown shaft + fibrous heart
  put(g, sphereGeo(14), dye("bark", "#6E5A3E"), [T.x, T.y + 0.08, T.z], undefined, [0.42, 0.5, 0.42]);
  // coconuts
  const nutM = dye("leaf.green", "#7C8636");
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + r() * 0.4, d = 0.17 + r() * 0.05;
    put(g, sphereGeo(12), i % 4 === 0 ? dye("leaf.green", "#9A7E3A") : nutM, [T.x + Math.cos(a) * d, T.y - 0.18 - r() * 0.18, T.z + Math.sin(a) * d], undefined, [0.24, 0.27, 0.24]);
  }
  // fronds: arched ribbons with a V-fold, older (lower) fronds droop more and turn yellower
  const fronds = 17;
  const frondGeos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < fronds; i++) {
    const a = i * 2.39996 + r() * 0.2; // golden angle
    const age = (i % 3) / 2; // 0 young (up), 1 old (droopy)
    const L = 3.3 + r() * 0.6 - age * 0.2;
    const elev = 0.95 - age * 0.85 + (r() - 0.5) * 0.2; // initial angle above horizontal
    const dir = V(Math.cos(a), 0, Math.sin(a));
    const pts: THREE.Vector3[] = [];
    let p = T.clone().add(V(0, 0.15, 0)), ang = elev;
    const step = L / 6;
    pts.push(p.clone());
    for (let k = 0; k < 6; k++) {
      ang -= 0.28 + age * 0.12;
      p = p.clone().add(dir.clone().multiplyScalar(Math.cos(ang) * step)).add(V(0, Math.sin(ang) * step, 0));
      pts.push(p);
    }
    const side = V(-dir.z, 0, dir.x);
    const fg = ribbonGeo(pts, side, (t) => 1.25 * Math.min(1, t * 5) * (1 - Math.pow(t, 3) * 0.75), 18, 0.22, (r() - 0.5) * 0.6);
    const c = leafTint(r, 0.9, 1.08).lerp(new THREE.Color(1.15, 1.05, 0.7), age * 0.35);
    frondGeos.push(withColor(fg, c));
  }
  const fm = foliage("palm", 0.004, { bentNormals: false, alphaTest: 0.4 });
  for (const fg of frondGeos) put(g, fg, fm, [0, 0, 0]);
  return g;
}

/* ------------------------------------------------------------------ ashoka (Polyalthia pendula) */
export function ashokaTree(): THREE.Group {
  const g = new THREE.Group();
  const r = rng(303);
  const H = 6.2;
  addBranch(g, "ashoka.trunk", [V(0, -0.05, 0), V(0.02, 2, 0), V(0, 4, 0.02), V(0.01, H - 0.2, 0)], 0.13, 0.025, bark(), 8);
  const cards: Card[] = [];
  const R = (y: number) => {
    const t = THREE.MathUtils.clamp((y - 0.5) / (H - 0.5), 0, 1);
    return 0.72 * Math.pow(Math.max(0, 1 - Math.pow(t, 2.2)), 0.6) * (t < 0.08 ? 0.7 + t * 3.7 : 1) + 0.05;
  };
  for (let y = 0.45; y < H; y += 0.12) {
    const n = 7;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + y * 2.1 + r() * 0.5;
      const out = V(Math.cos(a), 0, Math.sin(a));
      const rad = R(y) * (0.6 + r() * 0.45);
      for (let j = 0; j < 4; j++) {
        const rr = rad * (0.45 + j * 0.2);
        const p = V(out.x * rr, y + 0.2 + r() * 0.12, out.z * rr);
        // hang down and slightly out
        const up = out.clone().multiplyScalar(0.25 + r() * 0.2).add(V((r() - 0.5) * 0.3, -1, (r() - 0.5) * 0.3)).normalize();
        const across = V(-out.z, 0, out.x).add(V(0, (r() - 0.5) * 0.4, 0));
        const col = leafTint(r, 0.75, 1.1).multiplyScalar(0.62 + 0.38 * (rr / Math.max(0.1, R(y))));
        cards.push({ p, up, across, w: 0.3 + r() * 0.06, h: 0.55 + r() * 0.12, col, fold: 0.05 });
      }
    }
  }
  put(g, cardsGeometry(cards, V(0, H / 2, 0), 0.65, V(1, 8, 1)), foliage("ashoka", 0.004), [0, 0, 0]);
  return g;
}

/* ------------------------------------------------------------------ bougainvillea */
export function bougainvillea(): THREE.Group {
  const g = new THREE.Group();
  const r = rng(404);
  const cards: Card[] = [];
  const caneM = dye("bark", "#6B5A3E");
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + r() * 0.6;
    const reach = 0.55 + r() * 0.3, hgt = 1.1 + r() * 0.6;
    const tip = V(Math.cos(a) * reach, hgt, Math.sin(a) * reach);
    const mid = V(Math.cos(a) * reach * 0.35, hgt * 0.75, Math.sin(a) * reach * 0.35);
    addBranch(g, `boug.cane${i}`, [V(0, 0, 0), mid, tip, tip.clone().add(V(Math.cos(a) * 0.25, -0.25, Math.sin(a) * 0.25))], 0.035, 0.012, caneM, 5);
    clump(cards, r, tip.clone().add(V(0, -0.05, 0)), V(0.5, 0.42, 0.5), 60, [0.36, 0.36], { droop: 0.25, inner: 0.6 });
    clump(cards, r, mid.clone().lerp(tip, 0.5), V(0.4, 0.35, 0.4), 30, [0.34, 0.34], { droop: 0.3, inner: 0.55 });
  }
  clump(cards, r, V(0, 0.8, 0), V(0.75, 0.6, 0.75), 70, [0.36, 0.36], { droop: 0.3, inner: 0.45, shell: 0.35 });
  put(g, cardsGeometry(cards, V(0, 0.9, 0), 0.55, V(0.9, 0.8, 0.9)), foliage("bougain", 0.012), [0, 0, 0]);
  return g;
}

/* ------------------------------------------------------------------ round shrub */
export function roundShrub(): THREE.Group {
  const g = new THREE.Group();
  const r = rng(505);
  const cards: Card[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    addBranch(g, `shrub.stem${i}`, [V(0, 0, 0), V(Math.cos(a) * 0.12, 0.3, Math.sin(a) * 0.12), V(Math.cos(a) * 0.25, 0.55, Math.sin(a) * 0.25)], 0.022, 0.01, bark(), 5);
  }
  // dark core so the bush never looks hollow
  put(g, sphereGeo(12), dye("leaf.green", "#2E4422"), [0, 0.46, 0], undefined, [0.78, 0.6, 0.78]);
  clump(cards, r, V(0, 0.47, 0), V(0.5, 0.42, 0.5), 300, [0.3, 0.3], { droop: 0.2, inner: 0.55, shell: 0.75, upBias: 0.3 });
  put(g, cardsGeometry(cards, V(0, 0.45, 0), 0.6, V(0.5, 0.42, 0.5)), foliage("broad", 0.012), [0, 0, 0]);
  return g;
}

/* ------------------------------------------------------------------ clipped hedge (2 m) */
export function hedge(len = 2.0, h = 1.1, d = 0.6): THREE.Group {
  const g = new THREE.Group();
  const r = rng(606);
  put(g, sphereGeo(10), dye("leaf.green", "#29401F"), [0, h * 0.5, 0], undefined, [len - 0.12, h - 0.1, d - 0.12]);
  const cards: Card[] = [];
  const area = { top: len * d, side: len * h, end: d * h };
  const total = 2 * area.side + area.top + 2 * area.end;
  const n = Math.round(total * 340);
  const nrm = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const pick = r() * total;
    let p: THREE.Vector3;
    if (pick < area.top) { p = V((r() - 0.5) * len, h, (r() - 0.5) * d); nrm.set(0, 1, 0); }
    else if (pick < area.top + 2 * area.side) { const s = r() < 0.5 ? -1 : 1; p = V((r() - 0.5) * len, r() * h, s * d / 2); nrm.set(0, 0, s); }
    else { const s = r() < 0.5 ? -1 : 1; p = V(s * len / 2, r() * h, (r() - 0.5) * d); nrm.set(s, 0, 0); }
    // round the clipped edges
    const ex = Math.max(0, Math.abs(p.x) - (len / 2 - 0.12)) / 0.12, ez = Math.max(0, Math.abs(p.z) - (d / 2 - 0.12)) / 0.12, ey = Math.max(0, p.y - (h - 0.12)) / 0.12;
    p.x -= Math.sign(p.x) * 0.06 * ey * ey; p.z -= Math.sign(p.z) * 0.06 * ey * ey; p.y -= 0.06 * (ex * ex + ez * ez) * (p.y > h - 0.15 ? 1 : 0);
    p.addScaledVector(nrm, (r() - 0.6) * 0.06);
    p.y = Math.max(0.02, p.y);
    const up = nrm.clone().add(randDir(r).multiplyScalar(0.9)).normalize();
    const col = leafTint(r, 0.7, 1.08);
    col.multiplyScalar(0.8 + 0.2 * (p.y / h));
    cards.push({ p, up, across: randDir(r), w: 0.2, h: 0.2, col });
  }
  put(g, cardsGeometry(cards, V(0, h * 0.5, 0), 0.7, V(len * 0.5, h * 0.5, d * 0.5)), foliage("hedge", 0.008), [0, 0, 0]);
  return g;
}
