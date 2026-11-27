/**
 * Parametric building elements (spec §4). Facade elements are authored in a WALL FRAME:
 * u = along the wall (0 = left end seen from outside), v = up (0 = storey floor), w = outward normal,
 * the wall's outer face at w = 0 and its inner face at w = -t. Use `Kit.push(faceFrame(...))`.
 * All sizes in metres with real Indian residential proportions.
 */
import * as THREE from "three";
import type { Kit, Mref, V3 } from "@/lib/scene/arch/kit";
import type { MaterialId } from "@/lib/scene/materials";

/* ---------------- standard dimensions ---------------- */
export const DIM: Record<"plinth" | "floor" | "slab" | "wall" | "sill" | "lintel" | "parapet" | "parapetT" | "chajja" | "band", number> = {
  plinth: 0.45,
  floor: 3.1,      // floor-to-floor
  slab: 0.15,
  wall: 0.23,      // 9" brick + plaster
  sill: 0.9,
  lintel: 2.1,     // top of doors / windows
  parapet: 1.05,
  parapetT: 0.15,
  chajja: 0.6,
  band: 0.2,
};

export interface Opening {
  /** left edge along the wall (m) */
  u: number;
  w: number;
  /** bottom above storey floor; 0 = door */
  y: number;
  h: number;
}

/* ---------------- walls ---------------- */
/** solid wall panel len×h (thickness t, behind the face) with rectangular openings punched through */
export function wallPanel(k: Kit, m: Mref, len: number, h: number, t: number, openings: Opening[] = []) {
  const ops = openings
    .map((o) => ({ ...o, u: Math.max(0.05, o.u), w: Math.min(o.w, len - 0.05 - Math.max(0.05, o.u)) }))
    .filter((o) => o.w > 0.1)
    .sort((a, b) => a.u - b.u);
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  for (const o of ops.filter((o) => o.y <= 0.001)) {
    s.lineTo(o.u, 0); s.lineTo(o.u, Math.min(h - 0.05, o.h)); s.lineTo(o.u + o.w, Math.min(h - 0.05, o.h)); s.lineTo(o.u + o.w, 0);
  }
  s.lineTo(len, 0); s.lineTo(len, h); s.lineTo(0, h); s.closePath();
  for (const o of ops.filter((o) => o.y > 0.001)) {
    const top = Math.min(h - 0.05, o.y + o.h);
    const p = new THREE.Path();
    p.moveTo(o.u, o.y); p.lineTo(o.u, top); p.lineTo(o.u + o.w, top); p.lineTo(o.u + o.w, o.y); p.closePath();
    s.holes.push(p);
  }
  k.extrude(m, s, t, new THREE.Matrix4().makeTranslation(0, 0, -t));
}

/* ---------------- windows ---------------- */
export interface WindowOpts {
  frame: MaterialId; glass: MaterialId; sill: MaterialId; trim: Mref;
  /** RCC sunshade depth (0 = none) */
  chajja?: number;
  /** vertical mullions count (auto from width when omitted) */
  mullions?: number;
  /** horizontal louvers in front of the glass (frame material, or given material) */
  louvers?: Mref | false;
  /** MS safety grill behind the glass line */
  grill?: MaterialId | false;
  /** sheer curtains seen through the glass */
  curtain?: boolean;
  /** wall thickness for reveals / sill */
  t?: number;
  /** extend the chajja sideways (m) */
  chajjaWing?: number;
}

/** a window unit filling opening o (call inside a wall frame) */
export function windowUnit(k: Kit, o: Opening, W: WindowOpts) {
  const t = W.t ?? DIM.wall;
  const fw = 0.055, fd = 0.07, rec = 0.06; // frame width, depth, recess from face
  const wc = -rec - fd / 2;
  const u0 = o.u, u1 = o.u + o.w, y0 = o.y, y1 = o.y + o.h;
  // outer frame
  k.span(W.frame, [u0, y0, wc - fd / 2], [u1, y0 + fw, wc + fd / 2]);
  k.span(W.frame, [u0, y1 - fw, wc - fd / 2], [u1, y1, wc + fd / 2]);
  k.span(W.frame, [u0, y0 + fw, wc - fd / 2], [u0 + fw, y1 - fw, wc + fd / 2]);
  k.span(W.frame, [u1 - fw, y0 + fw, wc - fd / 2], [u1, y1 - fw, wc + fd / 2]);
  const n = W.mullions ?? Math.max(0, Math.round(o.w / 0.9) - 1);
  for (let i = 1; i <= n; i++) {
    const uc = u0 + (o.w * i) / (n + 1);
    k.span(W.frame, [uc - 0.022, y0 + fw, wc - fd / 2 + 0.005], [uc + 0.022, y1 - fw, wc + fd / 2 - 0.005]);
  }
  if (o.h > 1.6) {
    const yt = y1 - Math.min(0.45, o.h * 0.22);
    k.span(W.frame, [u0 + fw, yt - 0.022, wc - fd / 2 + 0.005], [u1 - fw, yt + 0.022, wc + fd / 2 - 0.005]);
  }
  // glass
  k.span(W.glass, [u0 + fw, y0 + fw, wc - 0.006], [u1 - fw, y1 - fw, wc + 0.006]);
  // sill (projects 50 mm, slight drip) and inner reveal floor
  if (y0 > 0.05) {
    k.span(W.sill, [u0 - 0.05, y0 - 0.04, -t + 0.02], [u1 + 0.05, y0, 0.05], { c: 0.008 });
  }
  if (W.grill) {
    for (let u = u0 + 0.12; u < u1 - 0.06; u += 0.12) k.span(W.grill, [u - 0.006, y0 + fw, wc - fd / 2 - 0.03], [u + 0.006, y1 - fw, wc - fd / 2 - 0.018]);
    for (const yy of [y0 + o.h * 0.33, y0 + o.h * 0.66]) k.span(W.grill, [u0 + fw, yy - 0.012, wc - fd / 2 - 0.035], [u1 - fw, yy + 0.012, wc - fd / 2 - 0.015]);
  }
  if (W.louvers) {
    for (let y = y0 + 0.12; y < y1 - 0.04; y += 0.11) k.span(W.louvers, [u0 + 0.02, y - 0.012, -0.05], [u1 - 0.02, y + 0.012, 0.03]);
  }
  if (W.curtain !== false) {
    const cw = Math.min(0.55, o.w * 0.28);
    for (const [a, b] of [[u0 + 0.02, u0 + 0.02 + cw], [u1 - 0.02 - cw, u1 - 0.02]]) k.span("fabric.linen.beige", [a, y0 - 0.02, -t + 0.03], [b, Math.min(y1 + 0.1, y0 + 2.6), -t + 0.05], { cast: false });
  }
  if (W.chajja) chajja(k, u0 - (W.chajjaWing ?? 0.15), u1 + (W.chajjaWing ?? 0.15), y1 + 0.15, W.chajja, W.trim);
}

/** RCC sunshade: 100 mm slab with a slight thickened lip */
export function chajja(k: Kit, u0: number, u1: number, y: number, depth: number, m: Mref) {
  k.span(m, [u0, y, 0], [u1, y + 0.1, depth], { c: 0.012 });
  k.span(m, [u0, y - 0.04, depth - 0.06], [u1, y, depth], { c: 0.01 });
}

/* ---------------- doors ---------------- */
export interface DoorOpts { leaf: MaterialId; frame: MaterialId; handle?: MaterialId; t?: number; grooves?: "h" | "v"; sidelight?: { glass: MaterialId; w: number } }

/** main door: teak leaf (grooved), frame with architrave, long brass pull handle; opening o (y = 0) */
export function mainDoor(k: Kit, o: Opening, D: DoorOpts) {
  const t = D.t ?? DIM.wall;
  const u0 = o.u, u1 = o.u + o.w, h = o.h;
  const fw = 0.09;
  // architrave (proud of the face) + jambs lining the reveal
  k.span(D.frame, [u0 - 0.06, 0, -0.02], [u0 + fw * 0.5, h + 0.06, 0.035], { c: 0.008 });
  k.span(D.frame, [u1 - fw * 0.5, 0, -0.02], [u1 + 0.06, h + 0.06, 0.035], { c: 0.008 });
  k.span(D.frame, [u0 - 0.06, h, -0.02], [u1 + 0.06, h + 0.12, 0.035], { c: 0.008 });
  k.span(D.frame, [u0, 0, -t], [u0 + 0.04, h, -0.02]);
  k.span(D.frame, [u1 - 0.04, 0, -t], [u1, h, -0.02]);
  let lu0 = u0 + 0.04, lu1 = u1 - 0.04;
  if (D.sidelight) {
    const sw = D.sidelight.w;
    k.span(D.frame, [lu1 - sw - 0.05, 0, -0.16], [lu1 - sw, h, -0.06]);
    k.span(D.sidelight.glass, [lu1 - sw, 0.05, -0.115], [lu1, h - 0.02, -0.105]);
    lu1 -= sw + 0.05;
  }
  const lw = lu1 - lu0;
  const back = -0.16, front = -0.11;
  // dark backing so grooves read as shadow lines
  k.span("paint.charcoal", [lu0, 0.01, back], [lu1, h - 0.01, back + 0.01], { cast: false });
  if ((D.grooves ?? "h") === "h") {
    const n = Math.max(8, Math.round(h / 0.16));
    const ph = (h - 0.02) / n;
    for (let i = 0; i < n; i++) k.span(D.leaf, [lu0, 0.01 + i * ph + 0.004, back + 0.01], [lu1, 0.01 + (i + 1) * ph - 0.004, front], { c: 0.003 });
  } else {
    const n = Math.max(4, Math.round(lw / 0.14));
    const pw = lw / n;
    for (let i = 0; i < n; i++) k.span(D.leaf, [lu0 + i * pw + 0.004, 0.01, back + 0.01], [lu0 + (i + 1) * pw - 0.004, h - 0.01, front], { c: 0.003 });
  }
  // long pull handle with standoffs
  const hu = lu1 - 0.14, m = D.handle ?? "brass";
  k.span(m, [hu - 0.014, 0.55, front + 0.055], [hu + 0.014, 1.65, front + 0.083]);
  for (const y of [0.62, 1.58]) k.span(m, [hu - 0.01, y - 0.01, front], [hu + 0.01, y + 0.01, front + 0.06]);
  // threshold
  k.span("stone.granite.black", [u0 - 0.06, -0.02, -t], [u1 + 0.06, 0.012, 0.06]);
}

/** sliding glass door / french window: thin frames, 2–4 panels, opening o (y = 0) */
export function slidingDoor(k: Kit, o: Opening, frame: MaterialId, glass: MaterialId, t = DIM.wall, curtain = true) {
  const u0 = o.u, u1 = o.u + o.w, h = o.h;
  const n = o.w > 3.2 ? 4 : o.w > 1.6 ? 3 : 2;
  const pw = o.w / n;
  const fw = 0.045;
  k.span(frame, [u0, h - 0.05, -0.16], [u1, h, -0.04]);
  k.span(frame, [u0, 0, -0.16], [u1, 0.03, -0.04]);
  k.span(frame, [u0, 0, -0.16], [u0 + 0.05, h, -0.04]);
  k.span(frame, [u1 - 0.05, 0, -0.16], [u1, h, -0.04]);
  for (let i = 0; i < n; i++) {
    const a = u0 + i * pw, b = a + pw + (i < n - 1 ? 0.03 : 0);
    const wz = i % 2 === 0 ? -0.07 : -0.12;
    k.span(frame, [a, 0.03, wz - 0.02], [a + fw, h - 0.05, wz + 0.02]);
    k.span(frame, [b - fw, 0.03, wz - 0.02], [b, h - 0.05, wz + 0.02]);
    k.span(frame, [a, 0.03, wz - 0.02], [b, 0.03 + 0.07, wz + 0.02]);
    k.span(frame, [a, h - 0.05 - fw, wz - 0.02], [b, h - 0.05, wz + 0.02]);
    k.span(glass, [a + fw, 0.1, wz - 0.005], [b - fw, h - 0.05 - fw, wz + 0.005]);
  }
  if (curtain) {
    const cw = Math.min(0.7, o.w * 0.2);
    for (const [a, b] of [[u0 + 0.05, u0 + 0.05 + cw], [u1 - 0.05 - cw, u1 - 0.05]]) k.span("fabric.linen.beige", [a, 0.02, -t + 0.03], [b, h - 0.02, -t + 0.05], { cast: false });
  }
}

/* ---------------- balconies & railings ---------------- */
export interface RailOpts { kind: "glass" | "ms" | "wood"; infill: MaterialId; rail: MaterialId; h?: number }

/** railing along a straight run in the current frame, from a to b (y = walking level) */
export function railing(k: Kit, a: [number, number], b: [number, number], y: number, R: RailOpts) {
  const h = R.h ?? 1.05;
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
  if (len < 0.05) return;
  const rot = -Math.atan2(dz, dx);
  k.at([a[0], y, a[1]], rot, () => {
    if (R.kind === "glass") {
      k.span(R.rail, [0, 0, -0.035], [len, 0.1, 0.035]);            // base shoe
      k.span(R.infill, [0.02, 0.1, -0.007], [len - 0.02, h - 0.04, 0.007]);
      k.span(R.rail, [0, h - 0.045, -0.025], [len, h, 0.025], { c: 0.006 }); // cap rail
    } else {
      const post = R.kind === "wood" ? 0.07 : 0.04;
      const sp = R.kind === "wood" ? 0.12 : 0.11;
      k.span(R.rail, [0, h - 0.05, -0.03], [len, h, 0.03], { c: 0.006 });
      k.span(R.rail, [0, 0.08, -0.02], [len, 0.12, 0.02]);
      const nPost = Math.max(1, Math.round(len / 1.5));
      for (let i = 0; i <= nPost; i++) { const u = Math.min(len - post / 2, Math.max(post / 2, (len * i) / nPost)); k.span(R.rail, [u - post / 2, 0, -post / 2], [u + post / 2, h - 0.05, post / 2]); }
      const bw = R.kind === "wood" ? 0.04 : 0.016;
      for (let u = sp; u < len - sp / 2; u += sp) k.span(R.infill, [u - bw / 2, 0.12, -bw / 2], [u + bw / 2, h - 0.05, bw / 2]);
    }
  });
}

/** cantilever balcony in a wall frame: slab from u0..u1, projecting `depth`, top at floor level y */
export function balcony(k: Kit, u0: number, u1: number, y: number, depth: number, slab: Mref, floor: MaterialId, R: RailOpts) {
  k.span(slab, [u0, y - 0.15, 0], [u1, y - 0.01, depth], { c: 0.015 });
  k.span(slab, [u0, y - 0.3, depth - 0.08], [u1, y - 0.01, depth], { c: 0.01 }); // edge band / drip
  k.span(floor, [u0 + 0.02, y - 0.01, 0], [u1 - 0.02, y, depth - 0.04], { cast: false });
  railing(k, [u0 + 0.04, depth - 0.06], [u1 - 0.04, depth - 0.06], y, R);
  railing(k, [u0 + 0.04, 0.02], [u0 + 0.04, depth - 0.06], y, R);
  railing(k, [u1 - 0.04, depth - 0.06], [u1 - 0.04, 0.02], y, R);
}

/* ---------------- horizontal elements (world frame) ---------------- */
export interface Rect { x0: number; x1: number; z0: number; z1: number }
export const rw = (r: Rect) => r.x1 - r.x0;
export const rd = (r: Rect) => r.z1 - r.z0;
export const inset = (r: Rect, d: number): Rect => ({ x0: r.x0 + d, x1: r.x1 - d, z0: r.z0 + d, z1: r.z1 - d });

/** ring of boxes around a rect (bands, parapets): thickness t inward from the rect edge, outward if t < 0 */
export function ring(k: Kit, m: Mref, r: Rect, y: number, h: number, t: number, c = 0, sides: ("n" | "s" | "e" | "w")[] = ["n", "s", "e", "w"]) {
  const o = t < 0 ? -t : 0, i = t < 0 ? 0 : t;
  const R = { x0: r.x0 - o, x1: r.x1 + o, z0: r.z0 - o, z1: r.z1 + o };
  const T = Math.abs(t);
  if (sides.includes("s")) k.span(m, [R.x0, y, R.z1 - T], [R.x1, y + h, R.z1 + (i ? 0 : 0)], { c });
  if (sides.includes("n")) k.span(m, [R.x0, y, R.z0], [R.x1, y + h, R.z0 + T], { c });
  if (sides.includes("w")) k.span(m, [R.x0, y, R.z0 + T], [R.x0 + T, y + h, R.z1 - T], { c });
  if (sides.includes("e")) k.span(m, [R.x1 - T, y, R.z0 + T], [R.x1, y + h, R.z1 - T], { c });
}

/** floor band: slab edge expressed as a projecting band */
export function floorBand(k: Kit, r: Rect, y: number, m: Mref, proj = 0.06, h = DIM.band) {
  k.span(m, [r.x0 - proj, y, r.z0 - proj], [r.x1 + proj, y + h, r.z1 + proj], { c: 0.012 });
}

/** parapet with coping (projecting both sides, drip lip outside) on a rect at height y */
export function parapet(k: Kit, r: Rect, y: number, wall: Mref, coping: Mref, h: number = DIM.parapet, sides?: ("n" | "s" | "e" | "w")[]) {
  const t = DIM.parapetT;
  ring(k, wall, r, y, h - 0.06, t, 0, sides);
  const cr = { x0: r.x0 - 0.04, x1: r.x1 + 0.04, z0: r.z0 - 0.04, z1: r.z1 + 0.04 };
  ring(k, coping, cr, y + h - 0.06, 0.06, t + 0.08, 0.008, sides);
}

/** plinth: 450 mm base band, slightly proud of the walls */
export function plinth(k: Kit, r: Rect, m: Mref, h: number = DIM.plinth) {
  k.span(m, [r.x0 - 0.05, 0, r.z0 - 0.05], [r.x1 + 0.05, h, r.z1 + 0.05], { c: 0.015 });
}

/** steps from ground (y=0) up to top at y = h, running towards +dir in a local frame (u across, w out) */
export function steps(k: Kit, u0: number, u1: number, h: number, m: MaterialId, nosing?: MaterialId, tread = 0.3) {
  const n = Math.max(1, Math.round(h / 0.15));
  const rise = h / n;
  for (let i = 0; i < n; i++) {
    const top = h - i * rise;
    k.span(m, [u0, 0, i * tread], [u1, top, (i + 1) * tread], { c: 0.008 });
    if (nosing) k.span(nosing, [u0, top - 0.02, (i + 1) * tread - 0.03], [u1, top + 0.002, (i + 1) * tread + 0.01]);
  }
  return n * tread;
}

/* ---------------- elevation features (wall frame) ---------------- */
/** wood / composite slat cladding: backing + vertical battens with real depth */
export function slatPanel(k: Kit, u0: number, u1: number, y0: number, y1: number, m: Mref, back: Mref = "paint.charcoal", pitch = 0.1, bw = 0.045) {
  k.span(back, [u0, y0, 0], [u1, y1, 0.02]);
  for (let u = u0 + bw / 2 + 0.01; u <= u1 - bw / 2; u += pitch) k.span(m, [u - bw / 2, y0, 0.02], [u + bw / 2, y1, 0.065]);
}

/** stone / brick cladding panel slightly proud of the wall with a thin reveal frame */
export function cladPanel(k: Kit, u0: number, u1: number, y0: number, y1: number, m: Mref, proud = 0.03) {
  k.span(m, [u0, y0, 0], [u1, y1, proud], { c: 0.006 });
}

/** fluted vertical fins on a facade */
export function fins(k: Kit, u0: number, u1: number, y0: number, y1: number, m: Mref, depth = 0.3, t = 0.08, pitch = 0.45) {
  const n = Math.max(2, Math.round((u1 - u0) / pitch));
  for (let i = 0; i <= n; i++) {
    const u = u0 + ((u1 - u0) * i) / n;
    k.span(m, [u - t / 2, y0, 0], [u + t / 2, y1, depth], { c: 0.01 });
  }
}

/** CNC jaali screen: panel with a repeating pattern cut through (shape holes) */
export function jaali(k: Kit, u0: number, u1: number, y0: number, y1: number, m: Mref, w = 0.15, t = 0.05, cell = 0.2, pattern: "diamond" | "circle" | "slot" = "diamond") {
  const W = u1 - u0, H = y1 - y0;
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.lineTo(W, 0); s.lineTo(W, H); s.lineTo(0, H); s.closePath();
  const nx = Math.max(1, Math.floor((W - 0.08) / cell)), ny = Math.max(1, Math.floor((H - 0.08) / cell));
  const ox = (W - nx * cell) / 2, oy = (H - ny * cell) / 2;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const cx = ox + (i + 0.5) * cell, cy = oy + (j + 0.5) * cell, r = cell * 0.36;
    const p = new THREE.Path();
    if (pattern === "circle") p.absarc(cx, cy, r, 0, Math.PI * 2, false);
    else if (pattern === "slot") { p.moveTo(cx - r * 0.35, cy - r); p.lineTo(cx + r * 0.35, cy - r); p.lineTo(cx + r * 0.35, cy + r); p.lineTo(cx - r * 0.35, cy + r); p.closePath(); }
    else { p.moveTo(cx, cy - r); p.lineTo(cx + r, cy); p.lineTo(cx, cy + r); p.lineTo(cx - r, cy); p.closePath(); }
    s.holes.push(p);
  }
  k.extrude(m, s, t, new THREE.Matrix4().makeTranslation(u0, y0, w - t), { curveSegments: 3 });
}

/** cantilever "box" frame around an opening area: top, bottom and side bands projecting `depth` */
export function boxFrame(k: Kit, u0: number, u1: number, y0: number, y1: number, depth: number, m: Mref, t = 0.25) {
  k.span(m, [u0, y1 - t, -0.02], [u1, y1, depth], { c: 0.015 });
  k.span(m, [u0, y0, -0.02], [u1, y0 + t, depth], { c: 0.015 });
  k.span(m, [u0, y0 + t, -0.02], [u0 + t, y1 - t, depth], { c: 0.015 });
  k.span(m, [u1 - t, y0 + t, -0.02], [u1, y1 - t, depth], { c: 0.015 });
}

/* ---------------- columns (world/local) ---------------- */
export function column(k: Kit, x: number, z: number, y0: number, h: number, m: Mref, kind: "round" | "square" = "square", size = 0.3, base?: Mref) {
  if (kind === "round") {
    k.cyl(base ?? m, [x, y0, z], size * 0.68, 0.12, { seg: 20 });
    k.cyl(m, [x, y0 + 0.12, z], size / 2, h - 0.24, { seg: 20, ratio: 0.94 });
    k.cyl(base ?? m, [x, y0 + h - 0.12, z], size * 0.62, 0.12, { seg: 20 });
  } else {
    k.box(m, [x, y0, z], [size, h, size], { c: 0.015 });
  }
}

/* ---------------- roofs ---------------- */
/** a planar convex polygon (tri/quad) with along-slope UVs; eave = direction of courses */
function slopeFace(k: Kit, m: Mref, pts: V3[], eaveDir: THREE.Vector3, origin: THREE.Vector3, cast = true) {
  const P = pts.map((p) => new THREE.Vector3(...p));
  const n = new THREE.Vector3().subVectors(P[1], P[0]).cross(new THREE.Vector3().subVectors(P[2], P[0])).normalize();
  const slope = new THREE.Vector3().crossVectors(n, eaveDir).normalize();
  const pos: number[] = [], nor: number[] = [], uv: number[] = [];
  for (let i = 1; i < P.length - 1; i++) for (const p of [P[0], P[i], P[i + 1]]) {
    pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z);
    const d = p.clone().sub(origin);
    uv.push(d.dot(eaveDir), Math.abs(d.dot(slope)));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  k.geo(m, g, undefined, { uv: "keep", cast });
  g.dispose();
}

export interface RoofOpts { tile: Mref; fascia: MaterialId; soffit: Mref; pitchDeg?: number; overhang?: number; ridge?: Mref }

/** hip roof over rect r with its wall-plate at y; returns the ridge height */
export function hipRoof(k: Kit, r: Rect, y: number, R: RoofOpts) {
  const ov = R.overhang ?? 0.75, pitch = ((R.pitchDeg ?? 26) * Math.PI) / 180;
  const E = { x0: r.x0 - ov, x1: r.x1 + ov, z0: r.z0 - ov, z1: r.z1 + ov };
  const W = E.x1 - E.x0, D = E.z1 - E.z0;
  const alongX = W >= D;
  const half = (alongX ? D : W) / 2;
  const rise = Math.tan(pitch) * half;
  const yr = y + rise;
  const cx = (E.x0 + E.x1) / 2, cz = (E.z0 + E.z1) / 2;
  const ridgeHalf = Math.max(0, (alongX ? W : D) / 2 - half);
  const ra: V3 = alongX ? [cx - ridgeHalf, yr, cz] : [cx, yr, cz - ridgeHalf];
  const rb: V3 = alongX ? [cx + ridgeHalf, yr, cz] : [cx, yr, cz + ridgeHalf];
  const c00: V3 = [E.x0, y, E.z0], c10: V3 = [E.x1, y, E.z0], c11: V3 = [E.x1, y, E.z1], c01: V3 = [E.x0, y, E.z1];
  const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
  const tiles = (pts: V3[], dir: THREE.Vector3, o: V3) => {
    slopeFace(k, R.tile, pts, dir, new THREE.Vector3(...o));
    // underside (soffit) 120 mm below, reversed
    const down = pts.map((p) => [p[0], p[1] - 0.12, p[2]] as V3).reverse();
    slopeFace(k, R.soffit, down, dir.clone().negate(), new THREE.Vector3(...o), false);
  };
  if (alongX) {
    tiles([c01, c11, rb, ra], X, c01);                 // south (+z) slope
    tiles([c10, c00, ra, rb], X.clone().negate(), c10); // north slope
    tiles([c00, c01, ra], Z, c00);                      // west hip
    tiles([c11, c10, rb], Z.clone().negate(), c11);     // east hip
  } else {
    tiles([c11, c10, ra, rb], Z.clone().negate(), c11); // east (+x) slope
    tiles([c00, c01, rb, ra], Z, c00);                  // west slope
    tiles([c01, c11, rb], X, c01);                      // south hip
    tiles([c10, c00, ra], X.clone().negate(), c10);     // north hip
  }
  // fascia boards around the eaves
  const ft = 0.22;
  k.span(R.fascia, [E.x0 - 0.03, y - ft + 0.02, E.z1 - 0.01], [E.x1 + 0.03, y + 0.02, E.z1 + 0.03]);
  k.span(R.fascia, [E.x0 - 0.03, y - ft + 0.02, E.z0 - 0.03], [E.x1 + 0.03, y + 0.02, E.z0 + 0.01]);
  k.span(R.fascia, [E.x0 - 0.03, y - ft + 0.02, E.z0], [E.x0 + 0.01, y + 0.02, E.z1]);
  k.span(R.fascia, [E.x1 - 0.01, y - ft + 0.02, E.z0], [E.x1 + 0.03, y + 0.02, E.z1]);
  // ridge + hip cappings
  const ridge = R.ridge ?? R.tile;
  const cap = (a: V3, b: V3) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const len = A.distanceTo(B);
    if (len < 0.05) return;
    const mid = A.clone().add(B).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), B.clone().sub(A).normalize());
    const T = new THREE.Matrix4().compose(mid.add(new THREE.Vector3(0, 0.05, 0)), q, new THREE.Vector3(1, 1, 1));
    k.push(T);
    k.hcyl(ridge, [0, 0, 0], 0.11, len + 0.1, 0, { seg: 8 });
    k.pop();
  };
  cap(ra, rb);
  for (const [c, e] of [[c00, ra], [c01, ra], [c10, rb], [c11, rb]] as [V3, V3][]) cap(c, e);
  return yr;
}

/** gable roof (ridge along X) over rect r at wall-plate y; gable walls in wall material */
export function gableRoof(k: Kit, r: Rect, y: number, R: RoofOpts, gableWall: Mref) {
  const ov = R.overhang ?? 0.6, pitch = ((R.pitchDeg ?? 28) * Math.PI) / 180;
  const E = { x0: r.x0 - ov * 0.7, x1: r.x1 + ov * 0.7, z0: r.z0 - ov, z1: r.z1 + ov };
  const rise = Math.tan(pitch) * (E.z1 - E.z0) / 2;
  const zc = (E.z0 + E.z1) / 2, yr = y + rise;
  const X = new THREE.Vector3(1, 0, 0);
  const face = (pts: V3[], dir: THREE.Vector3, o: V3) => {
    slopeFace(k, R.tile, pts, dir, new THREE.Vector3(...o));
    slopeFace(k, R.soffit, pts.map((p) => [p[0], p[1] - 0.12, p[2]] as V3).reverse(), dir.clone().negate(), new THREE.Vector3(...o), false);
  };
  face([[E.x0, y, E.z1], [E.x1, y, E.z1], [E.x1, yr, zc], [E.x0, yr, zc]], X, [E.x0, y, E.z1]);
  face([[E.x1, y, E.z0], [E.x0, y, E.z0], [E.x0, yr, zc], [E.x1, yr, zc]], X.clone().negate(), [E.x1, y, E.z0]);
  // gable end walls (triangles, extruded)
  const rise2 = Math.tan(pitch) * (r.z1 - r.z0) / 2;
  for (const [x, dir] of [[r.x0, -1], [r.x1, 1]] as [number, number][]) {
    const s = new THREE.Shape();
    s.moveTo(r.z0, 0); s.lineTo(r.z1, 0); s.lineTo((r.z0 + r.z1) / 2, rise2 - 0.05); s.closePath();
    const T = new THREE.Matrix4().makeTranslation(x + (dir < 0 ? DIM.wall : 0), y, 0).multiply(new THREE.Matrix4().makeRotationY(-Math.PI / 2));
    k.extrude(gableWall, s, DIM.wall, T);
  }
  // barge boards + fascia
  const ft = 0.22;
  k.span(R.fascia, [E.x0, y - ft + 0.02, E.z1 - 0.01], [E.x1, y + 0.02, E.z1 + 0.03]);
  k.span(R.fascia, [E.x0, y - ft + 0.02, E.z0 - 0.03], [E.x1, y + 0.02, E.z0 + 0.01]);
  for (const x of [E.x0, E.x1]) for (const [za, zb] of [[E.z0, zc], [E.z1, zc]]) {
    const len = Math.hypot(zb - za, rise);
    k.at([x, (y + yr) / 2 - 0.06, (za + zb) / 2], 0, () => {
      k.push(new THREE.Matrix4().makeRotationX(za < zb ? -pitch : pitch));
      k.box(R.fascia, [0, -ft / 2, 0], [0.05, ft, len + 0.04]);
      k.pop();
    });
  }
  k.push(new THREE.Matrix4().makeTranslation(0, yr + 0.05, zc));
  k.hcyl(R.ridge ?? R.tile, [(E.x0 + E.x1) / 2, 0, 0], 0.11, E.x1 - E.x0 + 0.1, 0, { seg: 8 });
  k.pop();
  return yr;
}

/** lean-to (mono-pitch) tiled canopy, e.g. a verandah roof; high edge against the wall at yHigh */
export function leanTo(k: Kit, x0: number, x1: number, zWall: number, depth: number, yHigh: number, R: RoofOpts) {
  const pitch = ((R.pitchDeg ?? 22) * Math.PI) / 180;
  const yLow = yHigh - Math.tan(pitch) * depth;
  const pts: V3[] = [[x0, yLow, zWall + depth], [x1, yLow, zWall + depth], [x1, yHigh, zWall], [x0, yHigh, zWall]];
  const X = new THREE.Vector3(1, 0, 0);
  slopeFace(k, R.tile, pts, X, new THREE.Vector3(x0, yLow, zWall + depth));
  slopeFace(k, R.soffit, pts.map((p) => [p[0], p[1] - 0.1, p[2]] as V3).reverse(), X.clone().negate(), new THREE.Vector3(x0, yLow, zWall + depth), false);
  k.span(R.fascia, [x0 - 0.02, yLow - 0.2, zWall + depth - 0.02], [x1 + 0.02, yLow + 0.02, zWall + depth + 0.03]);
  for (const x of [x0, x1]) {
    const len = Math.hypot(depth, yHigh - yLow);
    k.at([x, (yLow + yHigh) / 2 - 0.08, zWall + depth / 2], 0, () => {
      k.push(new THREE.Matrix4().makeRotationX(pitch));
      k.box(R.fascia, [0, -0.08, 0], [0.05, 0.16, len]);
      k.pop();
    });
  }
  k.hcyl(R.ridge ?? R.tile, [(x0 + x1) / 2, yHigh + 0.02, zWall + 0.06], 0.09, x1 - x0, 0, { seg: 8 });
  return yLow;
}

/** pergola on posts: beams + slats; slats run along X */
export function pergola(k: Kit, r: Rect, y: number, h: number, m: MaterialId, posts = true, slat = 0.25) {
  const pt = 0.12;
  if (posts) for (const [x, z] of [[r.x0, r.z0], [r.x1, r.z0], [r.x0, r.z1], [r.x1, r.z1]]) k.box(m, [x, y, z], [pt, h, pt], { c: 0.01 });
  k.span(m, [r.x0 - 0.15, y + h - 0.2, r.z0 - pt / 2], [r.x1 + 0.15, y + h, r.z0 + pt / 2], { c: 0.01 });
  k.span(m, [r.x0 - 0.15, y + h - 0.2, r.z1 - pt / 2], [r.x1 + 0.15, y + h, r.z1 + pt / 2], { c: 0.01 });
  for (let x = r.x0; x <= r.x1 + 0.01; x += slat) k.span(m, [x - 0.03, y + h, r.z0 - 0.25], [x + 0.03, y + h + 0.15, r.z1 + 0.25], { c: 0.006 });
}

/** solar water heater on a stand: tank + evacuated tube collector, facing local +z */
export function solarHeater(k: Kit, x: number, y: number, z: number, rotY: number) {
  k.at([x, y, z], rotY, () => {
    const L = 1.9;
    for (const u of [-L / 2, L / 2]) {
      k.span("metal.brushed", [u - 0.02, 0, -0.75], [u + 0.02, 1.25, -0.7]);
      k.span("metal.brushed", [u - 0.02, 0, 0.6], [u + 0.02, 0.15, 0.65]);
      k.push(new THREE.Matrix4().makeTranslation(u, 0.7, -0.05).multiply(new THREE.Matrix4().makeRotationX(-0.95)));
      k.box("metal.brushed", [0, -0.02, 0], [0.04, 0.04, 1.55]);
      k.pop();
    }
    k.hcyl("metal.brushed", [0, 1.3, -0.72], 0.24, L + 0.15, 0, { seg: 16 });
    k.push(new THREE.Matrix4().makeTranslation(0, 0.66, -0.05).multiply(new THREE.Matrix4().makeRotationX(-0.95)));
    for (let u = -L / 2 + 0.08; u <= L / 2 - 0.07; u += 0.085) {
      k.push(new THREE.Matrix4().makeRotationX(Math.PI / 2));
      k.cyl("glass.tinted", [u, -0.72, 0], 0.029, 1.4, { seg: 6, cast: true });
      k.pop();
    }
    k.pop();
  });
}

/** stair-head room (mumty) on a roof: walls, slab with overhang, door on the given face */
export function mumty(k: Kit, r: Rect, y: number, wall: Mref, slab: Mref, doorLeaf: MaterialId, frame: MaterialId, doorFace: "+z" | "-z" | "+x" | "-x" = "+z", h = 2.7) {
  k.span(wall, [r.x0, y, r.z0], [r.x1, y + h, r.z1]);
  k.span(slab, [r.x0 - 0.3, y + h, r.z0 - 0.3], [r.x1 + 0.3, y + h + 0.15, r.z1 + 0.3], { c: 0.012 });
  k.span(slab, [r.x0 - 0.3, y + h - 0.1, r.z1 + 0.22], [r.x1 + 0.3, y + h, r.z1 + 0.3]);
  const w = 0.9, dh = 2.1;
  const place = (o: V3, n: "+x" | "-x" | "+z" | "-z", len: number) => {
    const F = new THREE.Matrix4();
    const nv = n === "+x" ? [1, 0, 0] : n === "-x" ? [-1, 0, 0] : n === "+z" ? [0, 0, 1] : [0, 0, -1];
    const up = new THREE.Vector3(0, 1, 0), N = new THREE.Vector3(...nv);
    F.makeBasis(new THREE.Vector3().crossVectors(up, N), up, N).setPosition(...o);
    k.push(F);
    const u = (len - w) / 2;
    k.span(frame, [u - 0.06, 0, -0.01], [u + w + 0.06, dh + 0.06, 0.03]);
    k.span(doorLeaf, [u, 0.01, 0.02], [u + w, dh, 0.06]);
    k.span("brass", [u + w - 0.12, 0.95, 0.06], [u + w - 0.1, 1.15, 0.09]);
    k.pop();
  };
  if (doorFace === "+z") place([r.x0, y, r.z1], "+z", r.x1 - r.x0);
  else if (doorFace === "-z") place([r.x1, y, r.z0], "-z", r.x1 - r.x0);
  else if (doorFace === "+x") place([r.x1, y, r.z1], "+x", r.z1 - r.z0);
  else place([r.x0, y, r.z0], "-x", r.z1 - r.z0);
}

/** small emissive wall light (local frame: on a face at (u, v), w = 0) */
export function wallLight(k: Kit, u: number, v: number, body: MaterialId = "metal.black") {
  k.span(body, [u - 0.06, v - 0.12, 0], [u + 0.06, v + 0.12, 0.08]);
  k.span("led.warm", [u - 0.04, v - 0.13, 0.02], [u + 0.04, v - 0.11, 0.07]);
  k.span("led.warm", [u - 0.04, v + 0.11, 0.02], [u + 0.04, v + 0.13, 0.07]);
  k.lamps.push(k.world([u, v, 0.15]));
}
