/**
 * Openings: door frames + leaves (open), main door, sliding balcony doors, windows with frames, glass,
 * sills and curtains, and the balcony glass railing with planters.
 */
import * as THREE from "three";
import type { Room } from "@/lib/floorplans";
import type { Finish } from "@/lib/scene/interior/batch";
import { FACE, T_EXT, wallPieces, type Opening } from "@/lib/scene/interior/plan";
import { lineRect, wx, wz, type Ctx } from "@/lib/scene/interior/kit";

const GLASS: Finish = { id: "glass.clear" };
const GROOVE: Finish = { id: "paint.charcoal" };
const SOIL: Finish = { id: "soil" };
const LEAF: Finish = { id: "leaf.green" };

const offs = (o: Opening) => ({
  neg: !o.neg || o.neg.kind === "balcony" ? T_EXT - FACE : FACE,
  pos: !o.pos || o.pos.kind === "balcony" ? T_EXT - FACE : FACE,
});

export function buildOpenings(c: Ctx) {
  for (const o of c.ops) {
    if (o.kind === "door" || o.kind === "entry") door(c, o);
    else if (o.kind === "sliding") sliding(c, o);
    else if (o.kind === "window") windowUnit(c, o);
  }
  railings(c);
}

/* ---------------- doors ---------------- */
function door(c: Ctx, o: Opening) {
  const { neg, pos } = offs(o);
  const s = c.s;
  const frame = o.kind === "entry" ? s.mainDoor : s.doorFrame;
  const head = o.y1, lin = 0.045, arch = 0.07, proud = 0.015;
  // linings (jambs + head) through the wall
  lineRect(c, o.orient, o.c, o.a, o.a + lin, -neg - 0.005, pos + 0.005, 0, head, frame);
  lineRect(c, o.orient, o.c, o.b - lin, o.b, -neg - 0.005, pos + 0.005, 0, head, frame);
  lineRect(c, o.orient, o.c, o.a, o.b, -neg - 0.005, pos + 0.005, head - lin, head, frame);
  // architraves on both faces
  for (const [n0, n1] of [[-neg - proud, -neg], [pos, pos + proud]] as [number, number][]) {
    lineRect(c, o.orient, o.c, o.a - arch + 0.01, o.a + 0.01, n0, n1, 0, head + arch - 0.01, frame);
    lineRect(c, o.orient, o.c, o.b - 0.01, o.b + arch - 0.01, n0, n1, 0, head + arch - 0.01, frame);
    lineRect(c, o.orient, o.c, o.a - arch + 0.01, o.b + arch - 0.01, n0, n1, head - 0.01, head + arch - 0.01, frame);
  }
  // leaf, open ~90 degrees into the room it serves, hinged at the end nearer a corner
  const into: Room | null = o.into;
  if (!into) return;
  const sgn = (o.orient === "h" ? into.y + into.h / 2 : into.x + into.w / 2) > o.c ? 1 : -1;
  const lo = o.orient === "h" ? into.x : into.y, hi = o.orient === "h" ? into.x + into.w : into.y + into.h;
  const hingeA = o.a - lo <= hi - o.b + 1e-6;
  const t = o.kind === "entry" ? 0.045 : 0.035;
  const lw = o.b - o.a - 2 * lin - 0.006;
  const u0 = hingeA ? o.a + lin : o.b - lin - t, u1 = u0 + t;
  const face = sgn > 0 ? pos : neg;
  const n0 = sgn * face, n1 = sgn * (face + lw);
  const leafF = o.kind === "entry" ? s.mainDoor : s.door;
  const lh0 = 0.012, lh1 = head - lin - 0.004;
  lineRect(c, o.orient, o.c, u0, u1, n0, n1, lh0, lh1, leafF, { uvSwap: true, round: 0.004 });
  // grooves (horizontal V-lines) on both faces of the open leaf
  const grooves = o.kind === "entry" ? [0.45, 0.9, 1.35, 1.8] : into.kind === "bath" ? [] : [0.7, 1.4];
  for (const gy of grooves) for (const side of [-1, 1]) {
    const gu = side < 0 ? [u0 - 0.002, u0 + 0.001] : [u1 - 0.001, u1 + 0.002];
    lineRect(c, o.orient, o.c, gu[0], gu[1], n0 + sgn * 0.06, n1 - sgn * 0.06, gy, gy + 0.006, GROOVE, { shadow: false });
  }
  // lever / pull handle near the free edge, both faces
  const hx = n1 - sgn * 0.07;
  for (const side of [-1, 1]) {
    const hu = side < 0 ? [u0 - 0.06, u0] : [u1, u1 + 0.06];
    if (o.kind === "entry") {
      lineRect(c, o.orient, o.c, hu[0] + (side < 0 ? 0.03 : 0), hu[1] - (side < 0 ? 0 : 0.03), hx - 0.012, hx + 0.012, 0.7, 1.5, s.hardware);
    } else {
      lineRect(c, o.orient, o.c, hu[0] + (side < 0 ? 0.01 : 0), hu[1] - (side < 0 ? 0 : 0.01), hx - 0.012, hx + 0.012, 0.98, 1.0, s.hardware);
      lineRect(c, o.orient, o.c, hu[0] + (side < 0 ? 0.01 : 0), hu[1] - (side < 0 ? 0 : 0.01), hx - sgn * 0.12, hx, 0.98, 1.0, s.hardware);
    }
  }
}

/* ---------------- sliding glass door to the balcony ---------------- */
function sliding(c: Ctx, o: Opening) {
  const { neg, pos } = offs(o);
  const F = c.s.windowFrame;
  const mid = (pos - neg) / 2, head = o.y1, p = 0.05;
  const L = o.b - o.a;
  // outer frame
  lineRect(c, o.orient, o.c, o.a, o.a + p, mid - 0.05, mid + 0.05, 0, head, F);
  lineRect(c, o.orient, o.c, o.b - p, o.b, mid - 0.05, mid + 0.05, 0, head, F);
  lineRect(c, o.orient, o.c, o.a, o.b, mid - 0.05, mid + 0.05, head - p, head, F);
  lineRect(c, o.orient, o.c, o.a, o.b, mid - 0.05, mid + 0.05, 0, 0.02, F);
  // two shutters on two tracks; one slid 40% open
  const sw = (L - 2 * p) / 2 + 0.03;
  const panels: [number, number, number][] = [
    [o.a + p, o.a + p + sw, mid - 0.025],
    [o.a + p + sw * 0.6, o.a + p + sw * 1.6, mid + 0.025],
  ];
  for (const [u0, u1, n] of panels) {
    const sp = 0.035;
    lineRect(c, o.orient, o.c, u0, u0 + sp, n - 0.018, n + 0.018, 0.02, head - p, F);
    lineRect(c, o.orient, o.c, u1 - sp, u1, n - 0.018, n + 0.018, 0.02, head - p, F);
    lineRect(c, o.orient, o.c, u0, u1, n - 0.018, n + 0.018, 0.02, 0.1, F);
    lineRect(c, o.orient, o.c, u0, u1, n - 0.018, n + 0.018, head - p - 0.05, head - p, F);
    lineRect(c, o.orient, o.c, u0 + sp, u1 - sp, n - 0.004, n + 0.004, 0.1, head - p - 0.05, GLASS, { shadow: false });
  }
  curtains(c, o, mid);
}

/* ---------------- windows ---------------- */
function windowUnit(c: Ctx, o: Opening) {
  const { neg, pos } = offs(o);
  const F = c.s.windowFrame;
  const mid = (pos - neg) / 2, p = 0.05, d = 0.045;
  const { y0, y1 } = o;
  lineRect(c, o.orient, o.c, o.a, o.a + p, mid - d, mid + d, y0, y1, F);
  lineRect(c, o.orient, o.c, o.b - p, o.b, mid - d, mid + d, y0, y1, F);
  lineRect(c, o.orient, o.c, o.a, o.b, mid - d, mid + d, y0, y0 + p, F);
  lineRect(c, o.orient, o.c, o.a, o.b, mid - d, mid + d, y1 - p, y1, F);
  const L = o.b - o.a;
  const n = L > 1.3 ? 3 : L > 0.7 ? 2 : 1;
  for (let i = 1; i < n; i++) {
    const u = o.a + (L * i) / n;
    lineRect(c, o.orient, o.c, u - 0.02, u + 0.02, mid - d, mid + d, y0 + p, y1 - p, F);
  }
  lineRect(c, o.orient, o.c, o.a + p, o.b - p, mid - 0.004, mid + 0.004, y0 + p, y1 - p, GLASS, { shadow: false });
  // inner sill (stone) and outer drip sill
  const inner = o.pos && o.pos.kind !== "balcony" ? 1 : -1;
  const innerFace = inner > 0 ? pos : -neg, outerFace = inner > 0 ? -neg : pos;
  lineRect(c, o.orient, o.c, o.a - 0.04, o.b + 0.04, mid, innerFace + inner * 0.035, y0 - 0.025, y0, c.s.sill);
  lineRect(c, o.orient, o.c, o.a - 0.03, o.b + 0.03, mid, outerFace - inner * 0.04, y0 - 0.06, y0 - 0.02, { id: "concrete.exposed" });
  if (y0 < 1.4) curtains(c, o, mid);
}

/* ---------------- curtains (pleated stacks either side + rod) ---------------- */
const pleatCache = new Map<string, THREE.ExtrudeGeometry>();
function pleat(width: number, h: number) {
  const k = `${width.toFixed(2)}|${h.toFixed(3)}`;
  let g = pleatCache.get(k);
  if (!g) {
    const amp = 0.03, period = 0.1, th = 0.012, steps = Math.max(6, Math.round((width / period) * 6));
    const sh = new THREE.Shape();
    const pts: [number, number][] = [];
    for (let i = 0; i <= steps; i++) { const u = (i / steps) * width; pts.push([u, amp * Math.sin((u / period) * Math.PI * 2)]); }
    sh.moveTo(pts[0][0], pts[0][1]);
    for (const [u, v] of pts.slice(1)) sh.lineTo(u, v);
    for (const [u, v] of [...pts].reverse()) sh.lineTo(u, v + th);
    sh.closePath();
    g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: 1 });
    pleatCache.set(k, g);
  }
  return g.clone();
}

function curtains(c: Ctx, o: Opening, mid: number) {
  // curtains only with walls up: cut at the dollhouse section they read as radiators
  if (!c.s.furnished || c.dollhouse) return;
  const room = [o.neg, o.pos].find((r) => r && (r.kind === "living" || r.kind === "bedroom" || r.kind === "dining"));
  if (!room) return;
  const sgn = (o.orient === "h" ? room.y + room.h / 2 : room.x + room.w / 2) > o.c ? 1 : -1;
  const face = sgn > 0 ? offs(o).pos : offs(o).neg;
  void mid;
  const rodY = Math.min(2.32, o.y1 + 0.2), top = Math.min(rodY - 0.03, c.b.cut), bot = 0.025;
  if (top - bot < 0.05) return;
  const n = face + 0.1; // curtain plane distance from wall line
  // rod with finials
  lineRect(c, o.orient, o.c, o.a - 0.42, o.b + 0.42, sgn * (n - 0.012), sgn * (n + 0.012), rodY - 0.012, rodY + 0.012, c.s.hardware);
  for (const [a, b] of [[o.a - 0.4, o.a + 0.08], [o.b - 0.08, o.b + 0.4]] as [number, number][]) {
    const w = b - a;
    const g = pleat(w, top - bot);
    // shape is (u, v) extruded along +Z; rotate so extrusion is +Y, then place
    g.rotateX(-Math.PI / 2); // (u, v, h) -> (u, h, -v)
    g.translate(0, bot, 0);
    const m = new THREE.Matrix4();
    if (o.orient === "h") {
      // u along plan x (world -x), v towards the room (plan sgn*y -> world -sgn*z)
      const wx0 = wx(c, a), wzLine = wz(c, o.c + sgn * n);
      m.set(-1, 0, 0, wx0, 0, 1, 0, 0, 0, 0, sgn, wzLine, 0, 0, 0, 1);
    } else {
      const wz0 = wz(c, a), wxLine = wx(c, o.c + sgn * n);
      m.set(0, 0, sgn, wxLine, 0, 1, 0, 0, -1, 0, 0, wz0, 0, 0, 0, 1);
    }
    // keep a right-handed transform (mirroring would flip triangle winding): mirror the pleat along u instead
    if (m.determinant() < 0) m.multiply(new THREE.Matrix4().makeTranslation(w, 0, 0)).multiply(new THREE.Matrix4().makeScale(-1, 1, 1));
    g.applyMatrix4(m);
    c.b.add(g, c.s.curtain, { uvSwap: true });
  }
}

/* ---------------- balcony glass railing + planters ---------------- */
function railings(c: Ctx) {
  const { rails } = wallPieces(c.plan);
  const F = c.s.railing;
  for (const r of rails) {
    // glass sits 40 mm inside the slab edge
    const sgnOut = r.out[0] + r.out[1];
    const n = -sgnOut * 0.05;
    const a = r.a, b = r.b;
    lineRect(c, r.orient, r.c, a, b, n - 0.03, n + 0.03, -0.03, 0.08, F);
    lineRect(c, r.orient, r.c, a + 0.02, b - 0.02, n - 0.006, n + 0.006, 0.08, 1.02, GLASS, { shadow: false, clip: false });
    lineRect(c, r.orient, r.c, a, b, n - 0.028, n + 0.028, 1.02, 1.065, F, { clip: false, round: 0.01 });
  }
  if (!c.s.furnished) return;
  // planters on the long front rail: one at the right end (left end has the swing)
  const front = rails.filter((r) => r.orient === "h").sort((p, q) => q.b - q.a - (p.b - p.a))[0];
  if (!front) return;
  const sgnIn = -(front.out[0] + front.out[1]);
  const room = front.room;
  const pw = Math.min(1.4, (front.b - front.a) * 0.28), pd = 0.36, ph = 0.42;
  const u1 = front.b - 0.08, u0 = u1 - pw;
  const n0 = sgnIn * 0.1, n1 = sgnIn * (0.1 + pd);
  lineRect(c, "h", front.c, u0, u1, n0, n1, -0.025, ph, c.s.planter, { clip: false, round: 0.012 });
  lineRect(c, "h", front.c, u0 + 0.03, u1 - 0.03, n0 + sgnIn * 0.03, n1 - sgnIn * 0.03, ph - 0.04, ph - 0.01, SOIL, { clip: false, shadow: false });
  // planting: alternating low leafy mounds and upright snake-plant blades
  const ico = new THREE.IcosahedronGeometry(1, 1);
  const blade = new THREE.ConeGeometry(0.022, 1, 4, 1);
  const ny = front.c + sgnIn * (0.1 + pd / 2);
  const k = Math.max(3, Math.round(pw / 0.3));
  const put = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx: number, ry: number, rz: number, sx: number, sy: number, sz: number) => {
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
    c.b.add(g, LEAF);
  };
  for (let i = 0; i < k; i++) {
    const u = u0 + 0.14 + ((pw - 0.28) * i) / Math.max(1, k - 1);
    const X = wx(c, u), Z = wz(c, ny);
    if (i % 2 === 0) {
      for (let j = 0; j < 3; j++) {
        const rr = 0.09 + ((i * 3 + j * 5) % 4) * 0.012;
        const ox = (j - 1) * 0.07, oz = ((j * 7) % 3 - 1) * 0.05;
        put(ico.clone(), X + ox, ph + rr * 0.7 + (j === 1 ? 0.05 : 0), Z + oz, i + j, j * 1.7, 0, rr * 1.15, rr * 0.85, rr);
      }
    } else {
      for (let j = 0; j < 7; j++) {
        const a = (j / 7) * Math.PI * 2, h = 0.38 + ((j * 13) % 5) * 0.05;
        put(blade.clone(), X + Math.cos(a) * 0.04, ph + h / 2 - 0.02, Z + Math.sin(a) * 0.04, Math.sin(a) * 0.18, a, Math.cos(a) * 0.18, 1.6, h, 0.6);
      }
    }
  }
  void room;
}
