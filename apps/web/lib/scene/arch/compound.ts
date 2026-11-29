/**
 * The hero plot's own site architecture (spec §4): compound wall with pillars, sliding gate, wicket,
 * gate lights and nameplate, plus small site furniture used by the house templates (bollard lights,
 * sump / borewell lids). Part of the house design: FROZEN for the environment pass (the founder is happy
 * with the building). World frame: plot centred at the origin, +Z = main road, ground at y = 0.
 */
import * as THREE from "three";
import { faceFrame, type Kit, type Mref, type V3 } from "@/lib/scene/arch/kit";
import { wallLight } from "@/lib/scene/arch/elements";
import type { ArchMats } from "@/lib/scene/arch/finish";
import type { MaterialId } from "@/lib/scene/materials";

/** bollard light, 600 mm */
export function bollard(k: Kit, x: number, z: number, body: MaterialId = "metal.black") {
  k.cyl(body, [x, 0, z], 0.07, 0.5, { seg: 12 });
  k.cyl("led.warm", [x, 0.5, z], 0.062, 0.06, { seg: 12 });
  k.cyl(body, [x, 0.56, z], 0.08, 0.05, { seg: 12 });
  k.lamps.push([x, 0.55, z]);
}

/** sump / OHT access: cast-iron lid in a concrete frame, flush with paving */
export function sumpLid(k: Kit, x: number, z: number) {
  k.box("concrete.exposed", [x, 0, z], [0.9, 0.055, 0.9], { cast: false });
  k.box("metal.black", [x, 0.055, z], [0.66, 0.008, 0.66], { cast: false });
  k.cyl("metal.brushed", [x + 0.75, 0, z], 0.08, 0.18, { seg: 10 }); // borewell cap
  k.cyl("metal.black", [x + 0.75, 0.18, z], 0.09, 0.03, { seg: 10 });
}

/** nameplate (granite with brass lettering bars) on a face, local frame */
export function nameplate(k: Kit, u: number, v: number) {
  k.span("stone.granite.black", [u - 0.25, v - 0.16, 0], [u + 0.25, v + 0.16, 0.025], { c: 0.004 });
  const lines = [0.34, 0.22, 0.28];
  lines.forEach((w, i) => k.span("brass", [u - w / 2, v + 0.06 - i * 0.065, 0.025], [u + w / 2, v + 0.085 - i * 0.065, 0.03]));
}

/* ---------------- compound wall & gate ---------------- */
export interface CompoundSpec {
  /** plot interior rect (= plot boundary) */
  W: number; D: number;
  gate: { x: number; w: number };
  /** pedestrian gate centre (front wall), width 1.0 */
  wicket?: number;
  sideRoad: -1 | 0 | 1;
  M: ArchMats;
}

const WT = 0.2;

/** a run of compound wall between two points along one axis, local frame: u along, outward = +w */
function wallRun(k: Kit, len: number, h: number, m: Mref, cap: Mref, pillarEvery: number, feature?: Mref, rail?: MaterialId) {
  if (len < 0.1) return;
  const solid = rail ? Math.min(h, 0.95) : h;
  k.span(m, [0, 0, -WT], [len, solid, 0]);
  if (feature) k.span(feature, [0, 0.12, 0], [len, solid - 0.06, 0.025], { c: 0.004 });
  k.span(cap, [-0.02, solid, -WT - 0.03], [len + 0.02, solid + 0.06, 0.04], { c: 0.008 });
  if (rail) {
    // horizontal flat-bar railing on top of the low wall
    for (let y = solid + 0.16; y < h - 0.02; y += 0.11) k.span(rail, [0, y, -WT / 2 - 0.012], [len, y + 0.05, -WT / 2 + 0.012]);
  }
  const n = Math.max(1, Math.round(len / pillarEvery));
  for (let i = 0; i <= n; i++) {
    const u = (len * i) / n;
    pillar(k, u, h + 0.06, 0.34, m, cap, feature);
  }
}

function pillar(k: Kit, u: number, h: number, s: number, m: Mref, cap: Mref, feature?: Mref) {
  k.span(feature ?? m, [u - s / 2, 0, -WT / 2 - s / 2], [u + s / 2, h, -WT / 2 + s / 2], { c: 0.01 });
  k.span(cap, [u - s / 2 - 0.04, h, -WT / 2 - s / 2 - 0.04], [u + s / 2 + 0.04, h + 0.07, -WT / 2 + s / 2 + 0.04], { c: 0.01 });
}

/** sliding MS gate with laser-cut pattern panels; local frame (u along the wall, opening u0..u1). openFrac slides it towards -u */
export function slidingGate(k: Kit, u0: number, u1: number, h: number, m: MaterialId, openFrac = 0.35, pattern: "slots" | "jaali" | "bars" = "jaali") {
  const w = u1 - u0;
  const off = -w * openFrac;
  const z = -WT - 0.06; // runs on the inside of the wall line
  // track
  k.span("metal.brushed", [u0 - w * 0.8, 0, z - 0.02], [u1, 0.02, z + 0.02], { cast: false });
  const a = u0 + off, b = u1 + off;
  const fw = 0.06;
  k.span(m, [a, 0.08, z - 0.025], [b, 0.08 + fw, z + 0.025]);
  k.span(m, [a, h - fw, z - 0.025], [b, h, z + 0.025]);
  k.span(m, [a, 0.08, z - 0.025], [a + fw, h, z + 0.025]);
  k.span(m, [b - fw, 0.08, z - 0.025], [b, h, z + 0.025]);
  // wheels
  for (const u of [a + 0.25, b - 0.25]) k.hcyl("metal.black", [u, 0.06, z], 0.055, 0.04, Math.PI / 2, { seg: 10 });
  const pw = b - a - 2 * fw, ph = h - 0.08 - 2 * fw;
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.lineTo(pw, 0); s.lineTo(pw, ph); s.lineTo(0, ph); s.closePath();
  if (pattern === "bars") {
    for (let x = 0.05; x < pw - 0.05; x += 0.1) { const p = new THREE.Path(); p.moveTo(x, 0.05); p.lineTo(x + 0.06, 0.05); p.lineTo(x + 0.06, ph - 0.05); p.lineTo(x, ph - 0.05); p.closePath(); s.holes.push(p); }
  } else if (pattern === "slots") {
    const rows = Math.floor((ph - 0.08) / 0.16);
    for (let j = 0; j < rows; j++) {
      const y = 0.06 + j * 0.16;
      const stagger = (j % 2) * 0.18;
      for (let x = 0.06 + stagger; x < pw - 0.36; x += 0.36) { const p = new THREE.Path(); p.moveTo(x, y); p.lineTo(x + 0.3, y); p.lineTo(x + 0.3, y + 0.1); p.lineTo(x, y + 0.1); p.closePath(); s.holes.push(p); }
    }
  } else {
    const c = 0.2, nx = Math.floor((pw - 0.06) / c), ny = Math.floor((ph - 0.06) / c);
    const ox = (pw - nx * c) / 2, oy = (ph - ny * c) / 2;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const cx = ox + (i + 0.5) * c, cy = oy + (j + 0.5) * c, r = c * 0.4;
      const p = new THREE.Path();
      // four-petal "kalpavriksha" style cut: an octagon
      for (let q = 0; q < 8; q++) { const t = (q / 8) * Math.PI * 2 + Math.PI / 8; const rr = q % 2 ? r * 0.62 : r; const X = cx + Math.cos(t) * rr, Y = cy + Math.sin(t) * rr; if (q === 0) p.moveTo(X, Y); else p.lineTo(X, Y); }
      p.closePath(); s.holes.push(p);
    }
  }
  k.extrude(m, s, 0.012, new THREE.Matrix4().makeTranslation(a + fw, 0.08 + fw, z - 0.006), { curveSegments: 2 });
}

/** compound wall around the plot with gate, wicket, pillars, lights and nameplate */
export function compound(k: Kit, C: CompoundSpec) {
  const { W, D, M } = C;
  const x0 = -W / 2, x1 = W / 2, z0 = -D / 2, z1 = D / 2;
  const FH = 1.5, SH = 1.8;
  const g0 = C.gate.x - C.gate.w / 2, g1 = C.gate.x + C.gate.w / 2;
  const wk = C.wicket;
  // front (+z): frame origin at (x0, 0, z1) facing +z; u = x - x0
  k.push(faceFrame([x0, 0, z1], "+z"));
  const cuts: [number, number][] = [[g0 - x0 - 0.24, g1 - x0 + 0.24]];
  if (wk !== undefined) cuts.push([wk - x0 - 0.5 - 0.24, wk - x0 + 0.5 + 0.24]);
  cuts.sort((a, b) => a[0] - b[0]);
  let u = 0;
  for (const [a, b] of cuts) { k.at([u, 0, 0], 0, () => wallRun(k, a - u, FH, M.compound, M.cap, 2.6, M.compoundFeature, M.gate)); u = b; }
  k.at([u, 0, 0], 0, () => wallRun(k, W - u, FH, M.compound, M.cap, 2.6, M.compoundFeature, M.gate));
  // gate pillars (bigger), lights, nameplate
  const GP = 0.46, GH = 1.95;
  for (const gu of [g0 - x0 - 0.23, g1 - x0 + 0.23]) {
    pillar(k, gu, GH, GP, M.compound, M.cap, M.compoundFeature);
    k.at([gu, 0, -WT / 2 + GP / 2], 0, () => wallLight(k, 0, 1.55, "metal.black"));
  }
  k.at([g1 - x0 + 0.23, 0, -WT / 2 + 0.23], 0, () => nameplate(k, 0, 1.15));
  slidingGate(k, g0 - x0, g1 - x0, 1.75, M.gate, 0.32, M.gate === "wood.teak" ? "slots" : "jaali");
  if (wk !== undefined) {
    const a = wk - x0 - 0.5, b = wk - x0 + 0.5;
    for (const gu of [a - 0.17, b + 0.17]) pillar(k, gu, GH - 0.1, 0.34, M.compound, M.cap, M.compoundFeature);
    // wicket leaf (hinged, ajar)
    k.at([a, 0, -WT / 2], -0.5, () => {
      k.span(M.gate, [0, 0.08, -0.02], [0.98, 0.14, 0.02]);
      k.span(M.gate, [0, 1.54, -0.02], [0.98, 1.6, 0.02]);
      k.span(M.gate, [0, 0.08, -0.02], [0.05, 1.6, 0.02]);
      k.span(M.gate, [0.93, 0.08, -0.02], [0.98, 1.6, 0.02]);
      for (let u = 0.13; u < 0.9; u += 0.1) k.span(M.gate, [u - 0.015, 0.14, -0.015], [u + 0.015, 1.54, 0.015]);
    });
  }
  k.pop();
  // sides & rear (or front-style when facing a side road)
  const sideRun = (origin: V3, n: "+x" | "-x" | "-z", len: number, road: boolean) => {
    k.push(faceFrame(origin, n));
    wallRun(k, len, road ? FH : SH, M.compound, M.cap, road ? 2.6 : 3.0, road ? M.compoundFeature : undefined, road ? M.gate : undefined);
    k.pop();
  };
  sideRun([x1, 0, z1 - WT], "+x", D - WT, C.sideRoad === 1);
  sideRun([x0, 0, z0], "-x", D - WT, C.sideRoad === -1);
  sideRun([x1 - WT, 0, z0], "-z", W - 2 * WT, false);
}
