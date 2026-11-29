/**
 * The neighbourhood around the plot: a 2–5-year-old Hyderabad gated layout. Neighbour houses on every lot row
 * (the plot's own row, the rear row, a far row across the rear street, lots across the main road past the park),
 * a few vacant plots in red laterite, the layout park across the main road, and a three-layer horizon
 * (instanced tree line, hazed silhouette strips, distant apartment towers and a water tower).
 * OWNER: the neighbourhood builder (this file + lib/scene/materials/neighbourhood.ts).
 *
 * Stable entry point:
 *   buildNeighbourhood(k, L, opts)   called once by context() in ./site.ts, after buildStreet()
 * Trees and shrubs go through lib/scene/vegetation (plantTree / shrub / hedgeRow / grassTufts): this file decides
 * where, vegetation decides what they look like. Gate crossovers over the verge use the street's crossover().
 *
 * Neighbour houses (Hyderabad independent houses, simplified surfaces, true silhouettes):
 *   G 15% | G+1 60% | G+2 25%; pastel paints (6 + trim, one material each), slab bands, chajjas over every window,
 *   MS window grills, a cantilevered front balcony (MS grill, solid parapet or glass), a car porch on the drive
 *   side, parapet with coping, a staircase head-room (mumty) with Sintex tanks, solar heaters on some roofs,
 *   a pillared compound wall (rendered, rubble, low wall + grill or precast) with an MS gate, porch lights,
 *   a parked car or two-wheeler, potted plants / tulsi, yard trees (palms behind, gulmohar / mango / ashoka).
 * Hierarchy: the hero reads first. The lot on the hero camera's side stays vacant (a for-sale plot), the other
 * neighbour is G+1 and set back, paints are lighter and less saturated than the hero's finishes, detail drops
 * with distance (LOD 0 near the hero frame, 1 mid, 2 far massing) and Lite pulls every band closer.
 * Deterministic: own seeded streams (rng(L.seed + 3xx)); the shared `rand` is not consumed.
 * World frame: plot centred at the origin, +Z = main road, ground at y = 0.
 */
import * as THREE from "three";
import { faceFrame, rng, type Kit, type Mref, type V3 } from "@/lib/scene/arch/kit";
import { ring, type Rect } from "@/lib/scene/arch/elements";
import { crossover } from "@/lib/scene/arch/street";
import { noteTexture, renderState } from "@/lib/scene/materials";
import { plantTree, type TreeKind } from "@/lib/scene/vegetation/props";
import { flowerBed, grassTufts, hedgeRow, shrub } from "@/lib/scene/vegetation/garden";
import type { ShrubKind } from "@/lib/scene/vegetation/species";
import type { ContextLayout } from "@/lib/scene/arch/site";

export interface NeighbourhoodOpts {
  /** the context's shared random stream (kept for the signature; this builder runs on its own seeded streams) */
  rand: () => number;
  /** neighbour houses (false keeps the lots empty; the park and the horizon stay) */
  neighbours: boolean;
  /** the hero is the empty-plot template: its neighbours are built (never a second bare lot beside it) */
  heroEmpty?: boolean;
}

/* ---------------- props the neighbourhood requests (instantiated by build-plot) ---------------- */
export const NEIGHBOURHOOD_PROP_KINDS = ["saleBoard"] as const;
export type NeighbourhoodPropKind = (typeof NEIGHBOURHOOD_PROP_KINDS)[number];

let boardMat: THREE.Material | null = null;
/** "PLOT FOR SALE" board face (canvas text, sans-serif bold; plain red panel without a DOM) */
function saleBoardMaterial() {
  if (boardMat) return boardMat;
  if (typeof document === "undefined") return (boardMat = new THREE.MeshStandardMaterial({ color: "#B8322A", roughness: 0.7 }));
  const cv = document.createElement("canvas");
  cv.width = 512; cv.height = 320;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#F4F1EA"; g.fillRect(0, 0, 512, 320);
  g.fillStyle = "#B8322A"; g.fillRect(0, 0, 512, 118);
  g.fillStyle = "#FFFFFF"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "700 54px 'DM Sans', Arial, sans-serif";
  g.fillText("PLOT FOR SALE", 256, 62, 470);
  g.fillStyle = "#2B2B2D";
  g.font = "700 44px 'DM Sans', Arial, sans-serif";
  g.fillText("200 SQ YD", 256, 178);
  g.font = "600 34px 'DM Sans', Arial, sans-serif";
  g.fillText("EAST FACING  ·  HMDA", 256, 248);
  g.fillStyle = "#B8322A"; g.fillRect(0, 300, 512, 20);
  const t = new THREE.CanvasTexture(cv);
  noteTexture("canvas.saleBoard", 512 * 320 * 4 * 1.34);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return (boardMat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.65 }));
}
/** a broker's board on two MS posts, face towards +z, 1.2 x 0.75 m panel at 1.1–1.85 m */
function saleBoard(): THREE.Group {
  const g = new THREE.Group();
  g.name = "saleBoard";
  const post = new THREE.MeshStandardMaterial({ color: "#2A2B2D", roughness: 0.5, metalness: 0.2 });
  for (const x of [-0.5, 0.5]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.95, 0.05), post);
    p.position.set(x, 0.975, 0);
    p.castShadow = true;
    g.add(p);
  }
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.79, 0.025), post);
  back.position.set(0, 1.475, -0.02);
  back.castShadow = true;
  g.add(back);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.75), saleBoardMaterial());
  face.position.set(0, 1.475, -0.006);
  face.receiveShadow = true;
  g.add(face);
  return g;
}
export const NEIGHBOURHOOD_PROPS: Record<NeighbourhoodPropKind, (color?: string) => THREE.Group> = {
  saleBoard: () => saleBoard(),
};

/* ---------------- palette (spec §2: desaturated pastels, white trims, dark grills) ---------------- */
const PAINT_BASE = new THREE.Color("#F2EDE4"); // paint.exterior's base colour
/** the tint that lands paint.exterior on an exact sRGB colour */
function paintTint(target: string) {
  const c = new THREE.Color(target);
  c.setRGB(Math.min(1, c.r / PAINT_BASE.r), Math.min(1, c.g / PAINT_BASE.g), Math.min(1, c.b / PAINT_BASE.b));
  return "#" + c.getHexString();
}
const paint = (hexv: string): Mref => ({ id: "paint.exterior", tint: paintTint(hexv) });
/**
 * wall paints: warm, a step darker than the hero's white so it reads first: sand, peach, khaki sage, warm putty,
 * lemon cream, warm stone grey (accent walls, a few whole houses). One draw for all (vertex tints, see Kit).
 */
const PAINTS: Mref[] = ["#D8CAB4", "#DBC5B3", "#CBC8B5", "#D0C2AF", "#D7CDB6", "#C2B7A7"].map(paint);
const ACCENT_I = 5;
const TRIM: Mref = paint("#EAE4D9");
/** Sintex tanks: mostly black, some blue / beige; far roofs get a hazed tone so they never read as black dots */
const TANK = { black: "#2C2D30", blue: "#4A78AE", beige: "#C9BC9F", haze: "#6E7076" };
const FAR_FOLIAGE: Mref = { id: "backdrop.foliage", tint: "#C9D3C4" };
/** tyre-packed laterite: a little darker and smoother than the loose plot surface */
const TRACK: Mref = { id: "soil.laterite", tint: "#C7AE9E" };
const TRACK_FAINT: Mref = { id: "soil.laterite", tint: "#E6DACD" };

/* ---------------- small geometry helpers ---------------- */
const QUAD = new THREE.PlaneGeometry(1, 1);
/** a single-sided rectangle in the current wall frame (u along, v up), facing +w, at depth w */
function quad(k: Kit, m: Mref, u0: number, v0: number, u1: number, v1: number, w: number, cast = m === "metal.black") {
  if (u1 - u0 < 0.005 || v1 - v0 < 0.005) return;
  const T = new THREE.Matrix4().makeTranslation((u0 + u1) / 2, (v0 + v1) / 2, w).multiply(new THREE.Matrix4().makeScale(u1 - u0, v1 - v0, 1));
  k.geo(m, QUAD, T, { cast });
}
/** horizontal quad (top face) in the current frame */
function flat(k: Kit, m: Mref, x0: number, z0: number, x1: number, z1: number, y: number) {
  if (x1 - x0 < 0.02 || z1 - z0 < 0.02) return;
  const T = new THREE.Matrix4().makeTranslation((x0 + x1) / 2, y, (z0 + z1) / 2)
    .multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2)).multiply(new THREE.Matrix4().makeScale(x1 - x0, z1 - z0, 1));
  k.geo(m, QUAD, T, { cast: false });
}
/** request a prop at a local point with a LOCAL yaw (Kit.prop stores the yaw as given; resolve the frame's turn) */
function propAt(k: Kit, kind: "sedan" | "suv" | "scooter" | "motorbike" | "saleBoard", p: V3, yaw: number, color?: string) {
  const a = k.world(p), b = k.world([p[0] + Math.sin(yaw), p[1], p[2] + Math.cos(yaw)]);
  const wy = Math.atan2(b[0] - a[0], b[2] - a[2]);
  const o = k.world([0, 0, 0]), ex = k.world([1, 0, 0]), ez = k.world([0, 0, 1]);
  const det = (ex[0] - o[0]) * (ez[2] - o[2]) - (ex[2] - o[2]) * (ez[0] - o[0]);
  // Kit.prop stores the yaw as given, negated in a mirrored frame: hand it what lands on the world yaw
  k.prop(kind, p, det < 0 ? -wy : wy, 1, color);
}
/** world direction of a local horizontal direction */
function worldDir(k: Kit, d: [number, number]): [number, number] {
  const o = k.world([0, 0, 0]), p = k.world([d[0], 0, d[1]]);
  return [p[0] - o[0], p[2] - o[2]];
}

/* ---------------- level of detail ---------------- */
type Lod = 0 | 1 | 2;
const lodBands = () => (renderState().tier === "lite" ? { near: 14, mid: 27 } : { near: 23, mid: 40 });

/* ================================================================================================
 * neighbour house
 * ================================================================================================ */
interface HouseSpec {
  /** storeys above ground: 0 = G, 1 = G+1, 2 = G+2 */
  up: 0 | 1 | 2;
  wall: Mref;
  /** feature colour: accent paint, trim or a second pastel */
  feat: Mref;
  /** extra front setback (m): the hero's own neighbour sits back */
  back: number;
  lod: Lod;
  /** the hero-facing side of this house is in the hero frame: keep it calm (no yard tree on that side) */
  calm?: boolean;
  /** seen over / behind the hero from the hero camera: no back-yard palm or mango (crowns would sit on the
   *  hero's roofline), head-room and tanks on the far side, at most one hazed-tone tank */
  behindHero?: boolean;
  /** a rear / far row house (one tank, set back from the parapet edge, hazed tone) */
  rear?: boolean;
  /** rear row behind the hero: the head-room stands at the far (street) end of the roof */
  mumtyFar?: boolean;
}

interface FaceDef { o: V3; n: "+x" | "-x" | "+z" | "-z"; len: number; local: [number, number] }
function facesOf(R: Rect): FaceDef[] {
  return [
    { o: [R.x0, 0, R.z1], n: "+z", len: R.x1 - R.x0, local: [0, 1] },
    { o: [R.x1, 0, R.z0], n: "-z", len: R.x1 - R.x0, local: [0, -1] },
    { o: [R.x1, 0, R.z1], n: "+x", len: R.z1 - R.z0, local: [1, 0] },
    { o: [R.x0, 0, R.z0], n: "-x", len: R.z1 - R.z0, local: [-1, 0] },
  ];
}

/** window in a wall frame: dark room backing, glass, trim surround, sill, MS grill, chajja (by LOD) */
function windowAt(k: Kit, u: number, y: number, ww: number, wh: number, lod: Lod, grill: boolean, ch: number) {
  if (lod === 0) {
    k.span(TRIM, [u - 0.09, y - 0.09, 0], [u + ww + 0.09, y + wh + 0.09, 0.03]);
    k.span(TRIM, [u - 0.12, y - 0.13, 0], [u + ww + 0.12, y - 0.07, 0.09]);
  }
  const w0 = lod === 0 ? 0.033 : 0.006;
  quad(k, "paint.charcoal", u, y, u + ww, y + wh, w0);
  quad(k, "glass.window", u + 0.02, y + 0.02, u + ww - 0.02, y + wh - 0.02, w0 + 0.008);
  if (lod === 0) {
    // aluminium sliding-window frame: a perimeter, the meeting mullion and a top transom (catches the light)
    const f = 0.035, z = w0 + 0.012;
    quad(k, "paint.white", u, y, u + ww, y + f, z); quad(k, "paint.white", u, y + wh - f, u + ww, y + wh, z);
    quad(k, "paint.white", u, y, u + f, y + wh, z); quad(k, "paint.white", u + ww - f, y, u + ww, y + wh, z);
    if (ww > 0.7) quad(k, "paint.white", u + ww / 2 - 0.02, y, u + ww / 2 + 0.02, y + wh, z);
    if (wh > 1) quad(k, "paint.white", u, y + wh * 0.72, u + ww, y + wh * 0.72 + 0.03, z);
  }
  if (grill) {
    const n = Math.max(3, Math.round(ww / (lod === 0 ? 0.13 : 0.3)));
    for (let i = 1; i < n; i++) { const x = u + (ww * i) / n; quad(k, "metal.black", x - 0.009, y, x + 0.009, y + wh, w0 + 0.03); }
    if (lod === 0) quad(k, "metal.black", u, y + wh * 0.5 - 0.012, u + ww, y + wh * 0.5 + 0.012, w0 + 0.032);
  }
  if (ch > 0 && lod < 2) k.span(TRIM, [u - 0.2, y + wh + 0.12, 0], [u + ww + 0.2, y + wh + 0.2, ch]);
}

/** a Sintex water tank: ribbed cylinder, domed shoulder, lid (bottom at y) */
function tank(k: Kit, x: number, y: number, z: number, r: number, col: string, lod: Lod) {
  const m: Mref = { id: "plastic.tank", tint: col };
  const seg = lod === 0 ? 14 : 9;
  k.cyl(m, [x, y, z], r, r * 2.1, { seg });
  k.cyl(m, [x, y + r * 2.1, z], r, r * 0.35, { seg, ratio: 0.55 });
  if (lod < 2) k.cyl(m, [x, y + r * 2.45, z], r * 0.3, 0.1, { seg: 8 });
}

/** a solar water heater: tilted evacuated-tube rack on a galvanised frame with the tank at the top (local +z = south-ish front) */
function solarHeater(k: Kit, x: number, y: number, z: number, rotY: number) {
  k.at([x, y, z], rotY, () => {
    const len = 2.0, tilt = 0.45;
    k.push(new THREE.Matrix4().makeTranslation(0, 0.25, 0).multiply(new THREE.Matrix4().makeRotationX(-tilt)));
    k.span("paint.charcoal", [-len / 2, 0, 0], [len / 2, 0.06, 1.7], { cast: true });
    k.span("metal.galv", [-len / 2 - 0.04, -0.04, 0], [len / 2 + 0.04, 0.02, 1.72]);
    k.pop();
    k.hcyl(TRIM, [0, 0.25 + Math.sin(tilt) * 1.75 + 0.18, -Math.cos(tilt) * 1.75 + 0.02], 0.24, len + 0.2, 0, { seg: 10 });
    for (const sx of [-1, 1]) k.span("metal.galv", [sx * (len / 2) - 0.03, 0, -1.6], [sx * (len / 2) + 0.03, 0.25 + Math.sin(tilt) * 1.7, -1.54]);
  });
}

interface HouseLayout { front: number; x0: number; x1: number; zf: number; zb: number; pw: number; pd: number; gx: number }
/** footprint of a neighbour house in its lot frame (drawn first, so the caller knows the gate before building) */
function houseLayout(w: number, d: number, back: number, r: () => number): HouseLayout {
  const front = Math.min(d * 0.32, 3.1 + r() * 1.3) + back;
  const sL = 0.9 + r() * 0.5, sR = 0.9 + r() * 0.4;
  const x0 = -w / 2 + sL, x1 = w / 2 - sR;
  const zf = d / 2 - front, zb = Math.max(-d / 2 + 1.3 + r() * 0.6, zf - (9.5 + r() * 3.5));
  const pw = Math.min(3.2, (x1 - x0) * 0.42), pd = Math.min(5.2, (zf - zb) * 0.45);
  return { front, x0, x1, zf, zb, pw, pd, gx: x1 - pw / 2 };
}

/**
 * One neighbour house on its lot, authored in a LOT frame: lot centred at the origin, w across (x), d deep (z),
 * the front (road, gate) at z = +d/2, the drive / porch on +x. The caller sets the frame (turned for lots that
 * face -z, mirrored for variety).
 */
function neighbourHouse(k: Kit, w: number, d: number, S: HouseSpec, Lh: HouseLayout, r: () => number, wallsOn: { left: boolean; right: boolean }) {
  const { lod, up } = S;
  const FL = 3.1, PL = 0.45;
  const { front, x0, x1, zf, zb, pw, pd, gx } = Lh;
  const hw = x1 - x0;
  const levels = up + 1;
  const top = PL + levels * FL;
  const grills = r() < 0.75;
  const ch = 0.42 + r() * 0.15;
  const feature = r();

  /* ---- ground: paved front yard, a concrete apron around the house ---- */
  const yardM: Mref = r() < 0.6 ? "paver.grey" : "concrete.exposed";
  if (S.back > 2) {
    // a deep front yard (the house set far back beside the hero): lawn with a paved drive to the porch
    flat(k, "grass.lawn", -w / 2 + 0.15, zf, w / 2 - 0.15, d / 2 - 0.24, 0.01);
    flat(k, yardM, gx - 1.6, zf, gx + 1.6, d / 2 - 0.24, 0.014);
  } else flat(k, yardM, -w / 2 + 0.15, zf, w / 2 - 0.15, d / 2 - 0.24, 0.012);
  flat(k, "concrete.exposed", Math.max(-w / 2 + 0.15, x0 - 0.8), Math.max(-d / 2 + 0.15, zb - 0.8), Math.min(w / 2 - 0.15, x1 + 0.8), zf, 0.008);

  /* ---- compound wall: pillars, panels by style, MS gate, wicket ---- */
  const style = r();
  const wz = d / 2 - 0.12;
  const gw = 3.0;
  const wk = r() < 0.6 && lod < 2;
  const wkx = gx - gw / 2 - 0.55; // wicket centre
  const pillars = new Set<number>([-w / 2 + 0.17, w / 2 - 0.17, gx - gw / 2 - 0.17, gx + gw / 2 + 0.17]);
  if (wk) pillars.add(wkx - 0.67);
  const openings: [number, number][] = [[gx - gw / 2, gx + gw / 2]];
  if (wk) openings.push([wkx - 0.5, wkx + 0.5]);
  const runs: [number, number][] = [];
  {
    let a = -w / 2 + 0.34;
    const sorted = [...openings].sort((p, q) => p[0] - q[0]);
    for (const [o0, o1] of sorted) { if (o0 - 0.34 - a > 0.2) runs.push([a, o0 - 0.34]); a = o1 + 0.34; }
    if (w / 2 - 0.34 - a > 0.2) runs.push([a, w / 2 - 0.34]);
  }
  const pillarM: Mref = style < 0.3 ? S.feat : TRIM;
  const wallH = style < 0.55 ? 1.35 : 1.25;
  const panel = (a: number, b: number, z: number, axisX: boolean) => {
    const P0: V3 = axisX ? [a, 0, z - 0.1] : [z - 0.1, 0, a], P1 = (h: number): V3 => (axisX ? [b, h, z + 0.1] : [z + 0.1, h, b]);
    if (style < 0.45) {
      // rendered + painted with a trim coping
      k.span(style < 0.2 ? S.wall : TRIM, P0, P1(wallH));
      k.span(TRIM, axisX ? [a, wallH, z - 0.13] : [z - 0.13, wallH, a], axisX ? [b, wallH + 0.06, z + 0.13] : [z + 0.13, wallH + 0.06, b]);
    } else if (style < 0.7) {
      // exposed granite rubble with a rendered coping
      k.span("stone.rubble", P0, P1(1.2));
      k.span(TRIM, axisX ? [a, 1.2, z - 0.14] : [z - 0.14, 1.2, a], axisX ? [b, 1.27, z + 0.14] : [z + 0.14, 1.27, b]);
    } else {
      // low wall + MS grill
      k.span(S.wall, P0, P1(0.6));
      k.span(TRIM, axisX ? [a, 0.6, z - 0.12] : [z - 0.12, 0.6, a], axisX ? [b, 0.65, z + 0.12] : [z + 0.12, 0.65, b]);
      k.span("metal.black", axisX ? [a, 1.45, z - 0.02] : [z - 0.02, 1.45, a], axisX ? [b, 1.49, z + 0.02] : [z + 0.02, 1.49, b]);
      if (lod < 2) {
        const step = lod === 0 ? 0.14 : 0.3;
        for (let u = a + step / 2; u < b; u += step) {
          if (axisX) k.span("metal.black", [u - 0.008, 0.65, z - 0.008], [u + 0.008, 1.45, z + 0.008]);
          else k.span("metal.black", [z - 0.008, 0.65, u - 0.008], [z + 0.008, 1.45, u + 0.008]);
        }
      }
    }
  };
  for (const [a, b] of runs) panel(a, b, wz, true);
  // side walls of the front yard (skipped against the hero's own wall)
  if (lod < 2) for (const sx of [-1, 1] as const) {
    if ((sx < 0 && !wallsOn.left) || (sx > 0 && !wallsOn.right)) continue;
    const x = sx * (w / 2 - 0.12);
    panel(zf - 0.5, wz - 0.12, x, false);
  }
  for (const p of pillars) {
    const c = lod === 0 ? 0.012 : 0;
    k.box(pillarM, [p, 0, wz], [0.34, 1.62, 0.34], { c });
    k.box(TRIM, [p, 1.62, wz], [0.44, 0.07, 0.44], { c });
  }
  // gate leaves (sliding / swing) with a sheet lower half and bars above
  {
    const gm: Mref = r() < 0.75 ? "metal.black" : S.feat;
    const ga = gx - gw / 2, gb = gx + gw / 2;
    if (lod === 2) k.span(gm, [ga, 0.05, wz - 0.03], [gb, 1.45, wz + 0.03]);
    else {
      k.span(gm, [ga, 0.05, wz - 0.025], [gb, 0.75, wz + 0.025]);
      k.span(gm, [ga, 1.41, wz - 0.03], [gb, 1.47, wz + 0.03]);
      k.span(gm, [gx - 0.03, 0.05, wz - 0.03], [gx + 0.03, 1.47, wz + 0.03]);
      const step = lod === 0 ? 0.12 : 0.24;
      k.push(faceFrame([0, 0, wz + 0.026], "+z"));
      for (let u = ga + step / 2; u < gb; u += step) quad(k, gm, u - 0.011, 0.75, u + 0.011, 1.41, 0, true);
      k.pop();
      if (wk) {
        k.span(gm, [wkx - 0.45, 0.05, wz - 0.02], [wkx + 0.45, 0.75, wz + 0.02]);
        k.span(gm, [wkx - 0.45, 1.36, wz - 0.025], [wkx + 0.45, 1.42, wz + 0.025]);
      }
    }
    // pillar lamps at the gate (night: porch-light pools at the neighbours' gates)
    if (lod === 0 && r() < 0.55) {
      for (const p of [gx - gw / 2 - 0.17, gx + gw / 2 + 0.17]) {
        k.box("led.warm", [p, 1.69, wz], [0.16, 0.2, 0.16]);
        k.lamps.push(k.world([p, 1.8, wz]));
      }
    }
  }

  /* ---- massing: ground floor with a car porch on the drive side, upper floors over it ---- */
  const gMain: Rect = { x0, x1: x1 - pw, z0: zb, z1: zf };
  const gRear: Rect = { x0: x1 - pw, x1, z0: zb, z1: zf - pd };
  // plinth under the rooms; the car porch is a low slab with a ramp edge
  k.span(TRIM, [x0 - 0.06, 0, zb - 0.06], [x1 - pw + 0.06, PL, zf + 0.06]);
  k.span(TRIM, [x1 - pw, 0, zb - 0.06], [x1 + 0.06, PL, zf - pd]);
  k.span("concrete.exposed", [x1 - pw + 0.06, 0, zf - pd], [x1 + 0.06, 0.15, zf + 0.06], { cast: false });
  k.span(S.wall, [gMain.x0, PL, gMain.z0], [gMain.x1, PL + FL, gMain.z1]);
  k.span(S.wall, [gRear.x0, PL, gRear.z0], [gRear.x1, PL + FL, gRear.z1]);
  // porch column(s)
  k.box(S.feat, [x1 - 0.18, PL, zf - 0.18], [0.32, FL - 0.15, 0.32], { c: lod === 0 ? 0.012 : 0 });
  // upper floors (a G+2 may set its top floor back for a terrace)
  const setTop = up === 2 && r() < 0.45 ? 2.4 : 0;
  for (let l = 1; l <= up; l++) {
    const zt = l === up ? zf - setTop : zf;
    k.span(S.wall, [x0, PL + l * FL, zb], [x1, PL + (l + 1) * FL, zt]);
  }
  // slab bands at every level (the first one is also the porch roof)
  for (let l = 1; l <= levels; l++) {
    const zt = l === levels && setTop ? zf - setTop : zf;
    k.span(TRIM, [x0 - 0.07, PL + l * FL - 0.12, zb - 0.07], [x1 + 0.07, PL + l * FL + 0.1, zt + 0.07]);
  }
  // terrace(s): parapet with coping, deck
  const roofR: Rect = { x0, x1, z0: zb, z1: setTop ? zf - setTop : zf };
  const parapet = (R: Rect, y: number, sides?: ("n" | "s" | "e" | "w")[]) => {
    ring(k, S.wall, R, y, 0.95, 0.15, 0, sides);
    ring(k, TRIM, { x0: R.x0 - 0.03, x1: R.x1 + 0.03, z0: R.z0 - 0.03, z1: R.z1 + 0.03 }, y + 0.95, 0.06, 0.21, 0, sides);
    flat(k, "concrete.exposed", R.x0 + 0.15, R.z0 + 0.15, R.x1 - 0.15, R.z1 - 0.15, y + 0.012);
  };
  parapet(roofR, top + 0.1);
  if (setTop) parapet({ x0, x1, z0: zf - setTop, z1: zf }, top - FL + 0.1, ["s", "e", "w"]);

  /* ---- front balcony on the upper floors ---- */
  const balc: { u0: number; u1: number; l: number }[] = [];
  const railKind = r();
  for (let l = 1; l <= up; l++) {
    if (l === up && setTop) continue;
    const onPorch = r() < 0.6;
    const bx0 = onPorch ? x1 - pw - 0.6 : x0 + 0.3, bx1 = onPorch ? x1 - 0.05 : x0 + Math.min(hw * 0.6, 4.2);
    const y = PL + l * FL, dep = 1.0 + r() * 0.2;
    balc.push({ u0: bx0 - x0, u1: bx1 - x0, l });
    k.span(TRIM, [bx0, y - 0.16, zf], [bx1, y + 0.02, zf + dep]);
    if (railKind < 0.35 || lod === 2) {
      // solid parapet balcony with a trim cap
      k.span(S.wall, [bx0, y, zf + dep - 0.12], [bx1, y + 1.0, zf + dep]);
      for (const bx of [bx0, bx1 - 0.12]) k.span(S.wall, [bx, y, zf], [bx + 0.12, y + 1.0, zf + dep - 0.12]);
      k.span(TRIM, [bx0 - 0.02, y + 1.0, zf + dep - 0.15], [bx1 + 0.02, y + 1.05, zf + dep + 0.02]);
    } else if (railKind < 0.75) {
      // MS grill railing
      k.span("metal.black", [bx0, y + 0.98, zf + dep - 0.05], [bx1, y + 1.03, zf + dep]);
      for (const bx of [bx0, bx1 - 0.05]) k.span("metal.black", [bx, y + 0.98, zf], [bx + 0.05, y + 1.03, zf + dep]);
      k.push(faceFrame([bx0, 0, zf + dep - 0.03], "+z"));
      const step = lod === 0 ? 0.11 : 0.22;
      for (let u = step; u < bx1 - bx0 - 0.04; u += step) quad(k, "metal.black", u - 0.01, y + 0.02, u + 0.01, y + 0.98, 0, true);
      if (lod === 0) quad(k, "metal.black", 0, y + 0.12, bx1 - bx0, y + 0.16, 0.002, true);
      k.pop();
    } else {
      // glass railing on a low upstand with a steel cap rail
      k.span(S.wall, [bx0, y, zf + dep - 0.12], [bx1, y + 0.25, zf + dep]);
      k.push(faceFrame([bx0, 0, zf + dep - 0.06], "+z"));
      quad(k, "glass.clear", 0.03, y + 0.25, bx1 - bx0 - 0.03, y + 1.0, 0);
      k.pop();
      k.span("metal.brushed", [bx0, y + 1.0, zf + dep - 0.09], [bx1, y + 1.04, zf + dep - 0.03]);
    }
  }
  // the elevation's one gesture: an accent frame around the balcony bay, a full-height fin, or a tiled canopy
  if (lod < 2 && up > 0 && balc.length) {
    const b = balc[balc.length - 1];
    const bx0 = x0 + b.u0, bx1 = x0 + b.u1;
    const yb = PL + FL - 0.12, yt = PL + (b.l + 1) * FL + 0.1;
    if (feature < 0.4) {
      for (const bx of [bx0 - 0.3, bx1]) k.span(S.feat, [bx, yb, zf - 0.02], [bx + 0.3, yt, zf + 1.25]);
      k.span(S.feat, [bx0 - 0.3, yt - 0.3, zf - 0.02], [bx1 + 0.3, yt, zf + 1.25]);
    } else if (feature < 0.65) {
      // plain elevation (no full-height fin: next to the hero it read as part of the hero's own cladding)
    } else if (feature < 0.8) {
      // Mangalore-tile sloped canopy over the top balcony
      const y = PL + (b.l + 1) * FL - 0.25;
      k.push(new THREE.Matrix4().makeTranslation((bx0 + bx1) / 2, y, zf).multiply(new THREE.Matrix4().makeRotationX(0.42)));
      k.span("roof.mangalore", [-(bx1 - bx0) / 2 - 0.25, 0, -0.05], [(bx1 - bx0) / 2 + 0.25, 0.06, 1.5]);
      k.pop();
      k.span(S.feat, [bx0 - 0.25, y - 0.15, zf], [bx1 + 0.25, y + 0.05, zf + 0.12]);
    }
  }

  /* ---- windows, doors, small services on the facades ---- */
  const wdir = (n: [number, number]) => {
    const wd = worldDir(k, n);
    const c = k.world([(x0 + x1) / 2, 0, (zb + zf) / 2]);
    const L = Math.hypot(c[0], c[2]) || 1;
    return wd[1] > 0.5 || (wd[0] * -c[0] + wd[1] * -c[2]) / L > 0.25;
  };
  for (let l = 0; l <= up; l++) {
    const yFloor = PL + l * FL;
    const fl: Rect = l === 0 ? gMain : { x0, x1, z0: zb, z1: l === up && setTop ? zf - setTop : zf };
    for (const f of facesOf(fl)) {
      if (lod > 0 && !wdir(f.local)) continue;
      if (l === 0 && f.n === "+x") continue; // the porch side of the ground floor
      if (lod === 0 && f.n === "-z" && !wdir(f.local)) continue; // the rear of near houses: unseen
      k.push(faceFrame([f.o[0], 0, f.o[2]], f.n));
      const busy: [number, number][] = [];
      if (f.n === "+z" && l > 0) for (const b of balc) if (b.l === l) {
        // French door + a side window onto the balcony
        const du = b.u0 + 0.35;
        quad(k, "paint.charcoal", du, yFloor + 0.05, du + 1.3, yFloor + 2.15, 0.03);
        quad(k, "glass.window", du + 0.03, yFloor + 0.08, du + 1.27, yFloor + 2.12, 0.038);
        if (lod === 0) k.span(TRIM, [du - 0.08, yFloor, 0], [du + 1.38, yFloor + 2.23, 0.025]);
        busy.push([b.u0 - 0.2, b.u1 + 0.2]);
      }
      if (f.n === "+z" && l === 0) {
        // main door near the porch
        const du = f.len - 1.55;
        if (lod < 2) {
          quad(k, "wood.teak", du, PL + 0.02, du + 1.05, PL + 2.15, 0.02);
          k.span(TRIM, [du - 0.1, PL, 0], [du + 1.15, PL + 2.25, 0.018]);
        }
        busy.push([du - 0.4, f.len]);
      }
      const side = f.n === "+x" || f.n === "-x";
      const nW = Math.max(0, Math.floor((f.len - 0.6) / (side ? 3.4 : 2.7)));
      for (let i = 0; i < nW; i++) {
        const ww = side ? (r() < 0.3 ? 0.6 : 1.0 + r() * 0.2) : 1.2 + Math.round(r()) * 0.3;
        const wh = ww < 0.7 ? 0.5 : 1.25;
        const u = (f.len * (i + 0.5)) / nW - ww / 2;
        if (u < 0.35 || u + ww > f.len - 0.35 || busy.some(([a, b]) => u + ww > a && u < b)) continue;
        const y = yFloor + (ww < 0.7 ? 1.65 : 0.95);
        windowAt(k, u, y, ww, wh, lod, grills && ww > 0.7, ww < 0.7 ? 0.25 : ch);
      }
      // AC outdoor unit and a rain-water pipe on near side walls
      if (lod === 0 && side && l === up && r() < 0.5) {
        const u = f.len * (0.25 + r() * 0.5);
        k.span("paint.white", [u, yFloor + 0.35, 0], [u + 0.8, yFloor + 0.9, 0.3]);
        quad(k, "metal.black", u + 0.08, yFloor + 0.42, u + 0.55, yFloor + 0.83, 0.302);
      }
      if (lod === 0 && side && l === 0) k.span(TRIM, [f.len - 0.35, 0, 0], [f.len - 0.27, top + 0.8, 0.08]);
      k.pop();
    }
  }

  /* ---- roof: staircase head-room (mumty) with Sintex tanks, solar heater, clothes line ---- */
  {
    const mw = 2.7, md = 3.4;
    const mx0 = r() < 0.5 ? x0 + 0.2 : x1 - 0.2 - mw;
    // houses behind the hero carry the head-room at their far (street) end, so it sits low behind the parapet
    const mz0 = S.mumtyFar ? Math.max(zb + 0.2, zf - md - 1.2) : zb + 0.2;
    const ym = top + 0.1;
    k.span(S.wall, [mx0, ym, mz0], [mx0 + mw, ym + 2.55, mz0 + md]);
    k.span(TRIM, [mx0 - 0.12, ym + 2.55, mz0 - 0.12], [mx0 + mw + 0.12, ym + 2.7, mz0 + md + 0.12]);
    if (lod < 2) {
      k.push(faceFrame([mx0, 0, mz0 + md], "+z"));
      quad(k, "paint.charcoal", 0.5, ym + 0.02, 1.4, ym + 2.1, 0.006);
      k.span(TRIM, [0.3, ym + 2.15, 0], [1.6, ym + 2.23, 0.45]);
      k.pop();
    }
    // tanks on the head-room slab, set back from its front edge: one on rear / far rows (hazed on far roofs),
    // up to two on near front-row houses; black mostly, 40% blue or beige
    const nT = !S.rear && up >= 1 && r() < 0.3 ? 2 : 1;
    for (let i = 0; i < nT; i++) {
      const q = r();
      const col = q < 0.22 ? TANK.blue : q < 0.4 ? TANK.beige : S.rear && lod > 0 ? TANK.haze : TANK.black;
      tank(k, mx0 + mw / 2 + (nT > 1 ? (i - 0.5) * 1.2 : 0), ym + 2.7, mz0 + md * 0.4, nT > 1 ? 0.48 : 0.52, col, lod);
    }
    if (lod < 2 && r() < 0.36) {
      const sx = mx0 < (x0 + x1) / 2 ? x1 - 1.4 : x0 + 1.4;
      solarHeater(k, sx, top + 0.12, Math.min(zf - 1.2, mz0 + md + 1.9), 0);
    }
    if (lod === 0 && r() < 0.5) {
      const zc = (mz0 + md + roofR.z1) / 2 + 0.6;
      if (roofR.z1 - (mz0 + md) > 2.5) {
        for (const x of [x0 + 0.6, x1 - 0.6]) k.span("metal.galv", [x - 0.025, top + 0.1, zc - 0.025], [x + 0.025, top + 1.9, zc + 0.025]);
        k.span("metal.galv", [x0 + 0.6, top + 1.86, zc - 0.006], [x1 - 0.6, top + 1.874, zc + 0.006], { cast: false });
      }
    }
  }

  /* ---- yard life: a car or a scooter, pots, tulsi, a yard tree, a palm at the back ---- */
  if (lod < 2) {
    const v = r();
    if (v < 0.3 && lod === 0) {
      // the street's vehicle palette (one draw per colour across every vehicle in the scene)
      const cars: [string, "sedan" | "suv"][] = [["#8C9094", "sedan"], ["#8C9094", "suv"], ["#6B3434", "sedan"], ["#2F3C52", "sedan"], ["#5C5F63", "suv"]];
      const [col, kind] = cars[Math.floor(r() * cars.length)];
      propAt(k, kind, [gx, 0.15, zf - pd / 2 + 0.3], r() < 0.5 ? 0 : Math.PI, col);
    } else if (v < 0.8) {
      const cols = ["#8C9094", "#5C5F63", "#6B3434", "#2F3C52", "#5C5F63"];
      const kind = r() < 0.7 ? "scooter" : "motorbike", px = gx - 0.6 + r() * 1.2, pz = zf + 0.9 + r() * 0.8, py = 0.4 + r() * 0.6, pc = cols[Math.floor(r() * cols.length)];
      // Lite: yard two-wheelers only on the near lots (each colour is a draw)
      if (renderState().tier !== "lite" || lod === 0) propAt(k, kind, [px, 0.012, pz], py, pc);
    }
    if (lod === 0) {
      const potX = x1 - pw - 1.9;
      shrub(k, r() < 0.5 ? "croton" : "areca", potX, 0.012, zf + 0.45, 0.6, r() * 6);
      if (r() < 0.35) {
        k.box(S.feat, [x0 + 1.1, 0.012, zf + 1.2], [0.5, 0.75, 0.5], { c: 0.02 });
        shrub(k, "shrub", x0 + 1.1, 0.77, zf + 1.2, 0.42, r() * 6);
      }
    }
    // planting along the inside of the front wall (the corner away from the gate)
    const bedX0 = -w / 2 + 0.35, bedX1 = gx - gw / 2 - (wk ? 1.4 : 0.45);
    if (bedX1 - bedX0 > 1.2) {
      flat(k, "soil", bedX0, wz - 0.9, bedX1, wz - 0.12, 0.016);
      const kinds: ShrubKind[] = ["croton", "ixora", "hibiscus", "duranta"];
      const n = lod === 0 ? Math.max(1, Math.floor((bedX1 - bedX0) / 1.3)) : 1;
      for (let i = 0; i < n; i++) shrub(k, kinds[Math.floor(r() * kinds.length)], bedX0 + ((i + 0.5) * (bedX1 - bedX0)) / n, 0.016, wz - 0.5, 0.75 + r() * 0.3, r() * 6);
      if (r() < 0.45) shrub(k, "bougainvillea", bedX0 + 0.5, 0.016, wz - 0.35, 1.5, r() * 6);
      // a yard tree in the front corner (never on the hero-facing side of the hero's own neighbour)
      const t = r();
      if (!S.calm && t < 0.55) {
        const sp: TreeKind = t < 0.15 ? "gulmohar" : t < 0.3 ? "mango" : t < 0.42 ? "neem" : "pongamia";
        plantTree(k, sp, [bedX0 + 0.9, 0.016, Math.min(wz - 0.9, zf + front * 0.55)], { h: 5.2 + r() * 1.6 });
      } else if (!S.calm && t < 0.7 && bedX1 - bedX0 > 3) {
        // a row of ashoka against the front wall
        for (let x = bedX0 + 0.5; x < bedX1 - 0.3; x += 1.6) plantTree(k, "ashoka", [x, 0.016, wz - 0.55], { h: 5.5 + r() * 1.5 });
      }
    }
    const backPalm = r() < 0.55, palmX = r() < 0.5 ? x0 + 0.4 : x1 - 0.4, palmZ = -d / 2 + 0.9 + r() * 0.5, palmH = 8 + r() * 3, backMango = r() < 0.4, mangoH = 6 + r() * 1.5;
    if (!S.behindHero) {
      if (backPalm && zb > -d / 2 + 1.6) plantTree(k, "palm", [palmX, 0.01, palmZ], { h: palmH });
      else if (backMango && zb > -d / 2 + 1.8) plantTree(k, "mango", [(x0 + x1) / 2, 0.01, -d / 2 + 1.2], { h: mangoH });
    }
  }
  // porch light (a warm ceiling light over the porch): night pools at the neighbours'
  if (lod < 2 && r() < 0.5) {
    k.box("led.warm", [x1 - pw / 2, PL + FL - 0.2, zf - 0.8], [0.25, 0.06, 0.25]);
    k.lamps.push(k.world([x1 - pw / 2, PL + FL - 0.25, zf - 0.8]));
  }
}

/* ================================================================================================
 * vacant plot
 * ================================================================================================ */
interface VacantSpec {
  lod: Lod; board?: boolean; heap?: boolean; fence?: boolean;
  /** local x side (+1 / -1) away from the hero plot */ away?: 1 | -1;
  /** a grown-over lot (the one beside the hero): wild grass and straw, laterite only in the tyre tracks and a
   *  gravel apron at the gate; low and green so the hero's frame stays open without a bare red hole */
  green?: boolean;
}
/** a vacant plot in the LOT frame (front at +z): wild grass over laterite, tyre tracks, boundary stones */
function vacantPlot(k: Kit, w: number, d: number, V: VacantSpec, r: () => number) {
  if (V.green) {
    k.span("ground.field", [-w / 2 + 0.06, -0.02, -d / 2 + 0.06], [w / 2 - 0.06, 0.006, d / 2 - 0.06], { cast: false });
    // the gravel apron where vehicles turn in
    k.span("soil.laterite", [-w * 0.2, -0.02, d / 2 - 1.8], [w * 0.2, 0.009, d / 2 - 0.08], { cast: false });
  } else k.span("soil.laterite", [-w / 2 + 0.06, -0.02, -d / 2 + 0.06], [w / 2 - 0.06, 0.006, d / 2 - 0.06], { cast: false });
  // corner boundary stones (painted white with a red band) and the plot-number stone at the front
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) boundaryStone(k, sx * (w / 2 - 0.16), sz * (d / 2 - 0.16), V.lod > 0);
  if (V.lod < 2) {
    k.box("concrete.exposed", [-w / 2 + 0.9, 0, d / 2 - 0.35], [0.42, 0.5, 0.14], { c: 0.02 });
    k.box("paint.white", [-w / 2 + 0.9, 0.18, d / 2 - 0.277], [0.36, 0.26, 0.004], { cast: false });
    k.box("paint.terracotta", [-w / 2 + 0.9, 0.44, d / 2 - 0.277], [0.36, 0.04, 0.004], { cast: false });
  }
  // tyre tracks: two darker compacted ruts curving in from the road
  if (V.lod < 2) {
    const x0 = (r() - 0.5) * w * 0.3, bend = (r() - 0.5) * 2.4;
    // grown-over lots: short, faint tracks that die out into the grass
    const segs = V.green ? 3 : 6;
    for (const off of [-0.8, 0.8]) for (let i = 0; i < segs; i++) {
      const t0 = (i / segs) * (V.green ? 0.6 : 1), t1 = ((i + 1) / segs) * (V.green ? 0.6 : 1);
      const za = d / 2 - 0.1 - t0 * d * 0.62, zb = d / 2 - 0.1 - t1 * d * 0.62;
      const xa = x0 + off + bend * t0 * t0, xb = x0 + off + bend * t1 * t1;
      const len = Math.hypot(xb - xa, zb - za);
      k.box(V.green ? TRACK_FAINT : TRACK, [(xa + xb) / 2, 0, (za + zb) / 2], [V.green ? 0.24 : 0.3, 0.009, len + 0.02], { rotY: Math.atan2(xb - xa, zb - za), cast: false });
    }
  }
  // wild grass and weeds: along the boundary and in patches
  const tufts = (x0: number, z0: number, x1: number, z1: number, dens: number) =>
    grassTufts(k, { x0, x1, z0, z1 }, 0.006, r, dens, "wild");
  tufts(-w / 2 + 0.1, -d / 2 + 0.1, w / 2 - 0.1, -d / 2 + 1.4, 1);
  tufts(-w / 2 + 0.1, -d / 2 + 1.4, -w / 2 + 1.1, d / 2 - 0.3, 0.8);
  tufts(w / 2 - 1.1, -d / 2 + 1.4, w / 2 - 0.1, d / 2 - 0.3, 0.8);
  // soft edge along the road frontage (no hard line between the lot and the footpath)
  tufts(-w / 2 + 0.1, d / 2 - 0.7, w / 2 - 0.1, d / 2 - 0.1, V.green ? 0.9 : 0.6);
  for (let i = 0; i < (V.green ? 4 : 2); i++) {
    const cx = (r() - 0.5) * (w - 3), cz = (r() - 0.5) * (d - 4), s = 1 + r() * 1.5;
    tufts(cx - s, cz - s * 0.8, cx + s, cz + s * 0.8, V.green ? 0.8 : 0.6);
  }
  if (V.lod < 2) for (let i = 0; i < 3; i++) shrub(k, "shrub", (r() - 0.5) * (w - 1.2), 0.006, -d / 2 + 0.6 + r() * (d - 2), 0.45 + r() * 0.35, r() * 6);
  if (V.board) propAt(k, "saleBoard", [(V.away ?? 1) * (w / 2 - 1.5), 0.006, d / 2 - 0.55], 0);
  if (V.heap && V.lod < 2) {
    // a heap of aggregate (jelly) and stacked bricks: someone is about to build
    const hx = -w / 2 + 2.2, hz = d / 2 - 3.4;
    k.cyl("concrete.exposed", [hx, 0, hz], 1.3, 0.85, { seg: 10, ratio: 0.12 });
    for (let i = 0; i < 3; i++) k.box("brick.red", [hx + 2.2 + i * 1.05, 0, hz + 0.4 - (i % 2) * 0.3], [0.95, 0.72, 0.75], { rotY: (r() - 0.5) * 0.2 });
    k.box("brick.red", [hx + 2.7, 0.72, hz + 0.3], [0.9, 0.36, 0.7], { rotY: 0.1 });
  }
  if (V.fence && V.lod < 2) {
    // precast posts with barbed wire along the front
    const z = d / 2 - 0.2;
    for (let x = -w / 2 + 0.3; x <= w / 2 - 0.3 + 0.01; x += (w - 0.6) / Math.max(1, Math.round((w - 0.6) / 2.5))) k.box("concrete.exposed", [x, 0, z], [0.1, 1.25, 0.1]);
    for (const y of [0.45, 0.8, 1.15]) k.span("metal.galv", [-w / 2 + 0.3, y, z - 0.006], [w / 2 - 0.3, y + 0.012, z + 0.006], { cast: false });
  }
}

/* ================================================================================================
 * the park across the main road
 * ================================================================================================ */
function buildPark(k: Kit, L: ContextLayout, parkX: number) {
  const { W, mb, camSide, heroClear } = L;
  const pz0 = mb, pz1 = pz0 + 28;
  const r = rng(L.seed + 311);
  const corridor = (x: number) => Math.abs(x) < W / 2 + 4;
  L.runX((a0, b0) => {
    const a = Math.max(a0, -parkX) + 0.2, b = Math.min(b0, parkX) - 0.2;
    if (b - a < 4) return;
    k.plane("grass.lawn", a, pz0 + 0.3, b, pz1, 0.004);
    // low wall + railing along the road; the entrance sits off-axis (away from the hero camera's side), and in
    // front of the plot the railing drops to a kerb-high upstand: the front camera stands behind it
    const gx = -camSide * (W / 2 + 9);
    const gate0 = gx - 1.2, gate1 = gx + 1.2;
    const cor0 = -W / 2 - 4, cor1 = W / 2 + 4;
    const wallRun = (x0: number, x1: number): void => {
      if (x1 - x0 < 0.3) return;
      if (x0 < cor1 && x1 > cor0) {
        // split around the corridor: a low upstand only in front of the plot
        wallRun(x0, Math.min(x1, cor0)); wallRun(Math.max(x0, cor1), x1);
        const c0 = Math.max(x0, cor0), c1 = Math.min(x1, cor1);
        if (c1 - c0 > 0.3) k.span(TRIM, [c0, 0, pz0 + 0.05], [c1, 0.3, pz0 + 0.25]);
        return;
      }
      k.span(TRIM, [x0, 0, pz0 + 0.05], [x1, 0.55, pz0 + 0.25]);
      k.span(TRIM, [x0, 0.55, pz0], [x1, 0.61, pz0 + 0.3], { c: 0.008 });
      for (let x = x0 + 0.1; x < x1 - 0.1; x += 2.5) k.span("metal.black", [x, 0.61, pz0 + 0.13], [x + 0.05, 1.2, pz0 + 0.18]);
      k.span("metal.black", [x0, 1.15, pz0 + 0.12], [x1, 1.2, pz0 + 0.19]);
      k.span("metal.black", [x0, 0.88, pz0 + 0.14], [x1, 0.91, pz0 + 0.17]);
      k.push(faceFrame([x0, 0, pz0 + 0.19], "+z"));
      for (let u = 0.12; u < x1 - x0 - 0.05; u += 0.14) quad(k, "metal.black", u - 0.01, 0.61, u + 0.01, 1.15, 0, true);
      k.pop();
    };
    if (a < gate0 && b > gate1) {
      wallRun(a, gate0); wallRun(gate1, b);
      for (const x of [gate0 - 0.2, gate1 + 0.2]) { k.box(TRIM, [x, 0, pz0 + 0.15], [0.4, 1.6, 0.4], { c: 0.015 }); k.box(TRIM, [x, 1.6, pz0 + 0.15], [0.5, 0.08, 0.5]); }
      k.span("paver.footpath", [gate0, 0, pz0 - 0.02], [gate1, 0.03, pz0 + 4.2], { cast: false });
    } else wallRun(a, b);
    // hedge inside the railing; opposite the plot it drops to a low flowering border
    const cx0 = -W / 2 - 4, cx1 = W / 2 + 4;
    const hedge = (x0: number, x1: number, h: number) => {
      const segs: [number, number][] = x0 < gate0 && x1 > gate1 ? [[x0, gate0 - 0.6], [gate1 + 0.6, x1]] : [[x0, x1]];
      for (const [s0, s1] of segs) if (s1 - s0 > 0.6) hedgeRow(k, [s0, 0, pz0 + 0.55], [s1, 0, pz0 + 1.2], h, h < 0.6 ? "duranta" : "ficus");
    };
    if (b <= cx0 || a >= cx1) hedge(a + 0.2, b - 0.2, 0.9);
    else {
      if (cx0 - a > 0.5) hedge(a + 0.2, cx0, 0.9);
      if (b - cx1 > 0.5) hedge(cx1, b - 0.2, 0.9);
      hedge(Math.max(a + 0.2, cx0), Math.min(b - 0.2, cx1), 0.45);
    }
    // walking track: a loop of interlocking pavers around the lawn, with a soft murram edge
    const tx0 = a + 3, tx1 = b - 3, tz0 = pz0 + 4.2, tz1 = pz1 - 3, tw = 1.6;
    if (tx1 - tx0 > 6) {
      const seg = (x0: number, z0: number, x1: number, z1: number) => k.span("paver.footpath", [x0, -0.01, z0], [x1, 0.025, z1], { cast: false });
      seg(tx0, tz0, tx1, tz0 + tw); seg(tx0, tz1 - tw, tx1, tz1);
      seg(tx0, tz0 + tw, tx0 + tw, tz1 - tw); seg(tx1 - tw, tz0 + tw, tx1, tz1 - tw);
      // benches and lamp posts along the track (lamps feed the night pools)
      const benches: number[] = [];
      for (let x = tx0 + 5 + r() * 3; x < tx1 - 4; x += 9 + r() * 5) benches.push(x);
      for (const x of benches) {
        const z = tz1 + 0.45;
        k.box("concrete.exposed", [x - 0.65, 0, z], [0.12, 0.42, 0.42]);
        k.box("concrete.exposed", [x + 0.65, 0, z], [0.12, 0.42, 0.42]);
        k.box("wood.teak", [x, 0.42, z], [1.6, 0.05, 0.42], { c: 0.01 });
        k.box("wood.teak", [x, 0.47, z + 0.2], [1.6, 0.35, 0.05], { c: 0.01 });
      }
      for (let x = tx0 + 1; x < tx1; x += 15 + r() * 3) {
        const z = tz0 + tw + 0.3;
        if (heroClear(x, 8, 30)) continue;
        k.cyl("metal.black", [x, 0, z], 0.045, 3.4, { seg: 6 });
        k.box("metal.black", [x, 3.4, z], [0.3, 0.08, 0.3]);
        k.box("led.warm", [x, 3.32, z], [0.24, 0.06, 0.24]);
        k.lamps.push([x, 3.3, z]);
      }
      // flower beds at the entrance
      if (a < gate0 && b > gate1) {
        flowerBed(k, gate0 - 3.4, gate0 - 0.6, pz0 + 1.6, pz0 + 3.0, 0.01, r, 1, "marigold");
        flowerBed(k, gate1 + 0.6, gate1 + 3.4, pz0 + 1.6, pz0 + 3.0, 0.01, r, 1, "mixed");
      }
    }
    // trees: rain trees in the lawn, gulmohar along the track, palms at the corners, neem (outside the hero wedge)
    for (let x = a + 3; x < b - 3; x += 6 + r() * 4) {
      const z = pz0 + 8 + r() * 15;
      const deep = z > pz0 + 17;
      if ((!deep && heroClear(x, 8, 30)) || corridor(x)) continue;
      const t = r();
      const sp: TreeKind = t < 0.3 ? "raintree" : t < 0.55 ? "gulmohar" : t < 0.75 ? "neem" : "pongamia";
      plantTree(k, sp, [x, 0.004, z], { scale: 0.9 + r() * 0.3 });
      if (r() < 0.35) plantTree(k, "palm", [x + 2.6, 0.004, Math.min(pz1 - 1.5, z + 3 + r() * 2)], { h: 8 + r() * 3 });
    }
    for (const x of [a + 1.6, b - 1.6]) if (!heroClear(x, 8, 30) && !corridor(x)) plantTree(k, "palm", [x, 0.004, pz0 + 2.2], { h: 7.5 + r() * 2 });
  });
}

/* ================================================================================================
 * horizon: near tree line (instanced, impostors past 60 m), hazed silhouette strips, distant towers
 * ================================================================================================ */
/** one segment of a far tree-line silhouette: a vertical strip with crown bumps (and the odd palm), from a to b */
function silhouette(k: Kit, m: Mref, a: [number, number], b: [number, number], hBase: number, r: () => number, o: { palms: boolean; step: number; y0: number }) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const palms: [number, number, number][] = [];
  const s = new THREE.Shape();
  s.moveTo(0, -1.5);
  // the canopy line: rounded crowns (a soft cusp between them, a little cauliflower texture on top), a slow
  // swell over groves, the odd gap where a field opens; continuous across segments (y0 in, last y out)
  let u = 0, prev = o.y0;
  s.lineTo(0, prev);
  while (u < len - 0.01) {
    const gap = r() < 0.08;
    // seen from 100 m+ a canopy is a nearly level line with low, broad lumps (never peaks)
    const cw = gap ? 4 + r() * 5 : 6 + r() * 9, ch = hBase * (gap ? 0.45 : 0.9 + r() * 0.2);
    const u1 = Math.min(len, u + cw);
    const n = Math.max(3, Math.round((u1 - u) / o.step));
    const base = gap ? hBase * 0.4 : hBase * 0.74;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const dome = Math.pow(Math.sin(Math.PI * t), 0.6);
      const y = base + (ch - base) * dome + hBase * 0.035 * Math.pow(Math.abs(Math.sin(3 * Math.PI * t)), 0.7) * dome;
      // ease from the previous crown's end into this one
      s.lineTo(u + (u1 - u) * t, i === 1 ? (y + prev) / 2 : y);
      prev = y;
    }
    // a coconut palm standing proud of the line now and then (its own outline: trunk + a frond star)
    if (o.palms && !gap && r() < 0.16 && u1 < len - 2) palms.push([u1 - 0.2, base, ch + 3.5 + r() * 4]);
    u = u1;
  }
  s.lineTo(len, -1.5);
  s.closePath();
  const shapes: THREE.Shape[] = [s];
  for (const [px, y0, ph] of palms) {
    const t = new THREE.Shape();
    t.moveTo(px - 0.18, y0); t.lineTo(px + 0.18, y0); t.lineTo(px + 0.12, ph - 0.3); t.lineTo(px - 0.12, ph - 0.3); t.closePath();
    const f = new THREE.Shape();
    const n = 7;
    for (let i = 0; i < n * 2; i++) {
      // fronds droop: long arms below the horizontal, short ones on top
      const a = (i / (n * 2)) * Math.PI * 2;
      const rr = i % 2 ? 0.35 : 1.6 + 0.8 * Math.max(0, -Math.sin(a) + 0.3);
      const x = px + Math.cos(a) * rr, y = ph + Math.sin(a) * rr * (Math.sin(a) < 0 ? 0.75 : 0.45);
      if (i === 0) f.moveTo(x, y); else f.lineTo(x, y);
    }
    f.closePath();
    shapes.push(t, f);
  }
  const g = new THREE.ShapeGeometry(shapes, 1);
  const rot = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
  const T = new THREE.Matrix4().makeTranslation(a[0], 0, a[1]).multiply(new THREE.Matrix4().makeRotationY(rot));
  k.geo(m, g, T, { cast: false });
  g.dispose();
  return prev;
}

function buildHorizon(k: Kit, L: ContextLayout) {
  const { EXT, ma, mb, sa, sb, sideRoad, camSide } = L;
  const lite = renderState().tier === "lite";
  const r = rng(L.seed + 331);
  // 1. near tree line, 61–68 m out (vegetation builds these as impostors): mixed avenue species and palms
  const onRoad = (x: number, z: number) => (z > ma - 1.5 && z < mb + 1.5) || (!!sideRoad && x > sa - 1.5 && x < sb + 1.5);
  const step = lite ? 9 : 6;
  for (let x = -EXT + 2; x < EXT - 2; x += step + r() * 3) for (const sz of [-1, 1]) {
    const z = sz * (61 + r() * 7);
    if (!onRoad(x, z)) lineTree(k, x, z, r);
  }
  for (let z = -EXT + 2; z < EXT - 2; z += step + r() * 3) for (const sx of [-1, 1]) {
    const x = sx * (61 + r() * 7);
    if (Math.hypot(x, z) > 61 && !onRoad(x, z)) lineTree(k, x, z, r);
  }
  // the ground carries on past the modelled square (open land fading into the haze)
  const G = 700;
  k.plane("ground.field", -G, -G, G, -EXT, -0.025);
  k.plane("ground.field", -G, EXT, G, G, -0.025);
  k.plane("ground.field", -G, -EXT, -EXT, EXT, -0.025);
  k.plane("ground.field", EXT, -EXT, G, EXT, -0.025);
  // 2. hazed silhouette strips: a near ring ~110 m (two-tone with the far one) and a far ring ~190 m
  const ringStrip = (R: number, n: number, h: number, m: Mref, palms: boolean, step: number) => {
    const a0 = r() * Math.PI * 2;
    const Rs = Array.from({ length: n }, () => R * (0.94 + r() * 0.12));
    let y = h * 0.6;
    for (let i = 0; i < n; i++) {
      const t0 = a0 + (i / n) * Math.PI * 2, t1 = a0 + ((i + 1) / n) * Math.PI * 2;
      const R0 = Rs[i], R1 = Rs[(i + 1) % n];
      y = silhouette(k, m, [Math.sin(t0) * R0, -Math.cos(t0) * R0], [Math.sin(t1) * R1, -Math.cos(t1) * R1], h, r, { palms, step, y0: y });
    }
  };
  ringStrip(110, 18, 11, "backdrop.foliage", !lite, lite ? 1.8 : 1.2);
  if (!lite) ringStrip(190, 20, 13, FAR_FOLIAGE, false, 2);
  // 3. the Hyderabad outskirts: a few G+14 apartment towers and an overhead water tank, far and hazed
  const towers: [number, number][] = [[-72, 560], [-50, 640], [-31, 520], [29, 600], [47, 540], [68, 650], [150, 620], [208, 580]];
  towers.forEach(([deg, R], i) => {
    if (lite && i % 2) return;
    const t = ((deg + (r() - 0.5) * 6) * Math.PI) / 180;
    const x = Math.sin(t) * R * -camSide, z = -Math.cos(t) * R;
    // low enough to sit behind / just above the 110 m tree ring from the hero eye (never pale boxes over roofs)
    const w = 16 + r() * 10, dd = 13 + r() * 6, h = 21 + Math.round(r() * 3) * 3;
    const rot = r() * Math.PI;
    k.at([x, 0, z], rot, () => {
      k.span("backdrop.tower", [-w / 2, -1, -dd / 2], [w / 2, h, dd / 2], { cast: false });
      k.span("backdrop.tower", [-w / 2 - 0.3, h, -dd / 2 - 0.3], [w / 2 + 0.3, h + 1.2, dd / 2 + 0.3], { cast: false });
      k.span("backdrop.tower", [-3, h + 1.2, -2.5], [3, h + 5, 2.5], { cast: false });
      if (r() < 0.6) k.span("backdrop.tower", [-w / 2 - 6, -1, -dd / 2 + 2], [-w / 2, h * 0.86, dd / 2 - 2], { cast: false });
    });
  });
  // overhead water tank (HMWSSB style): a shaft and a drum, off to the side of the hero's backdrop
  {
    const t = (-camSide * 52 * Math.PI) / 180, R = 420;
    const x = Math.sin(t) * R, z = -Math.cos(t) * R;
    k.cyl("backdrop.tower", [x, -1, z], 3.2, 22, { seg: 14, cast: false, ratio: 0.8 });
    k.cyl("backdrop.tower", [x, 21, z], 4.2, 2.5, { seg: 18, cast: false, ratio: 2.1 });
    k.cyl("backdrop.tower", [x, 23.5, z], 8.8, 6, { seg: 18, cast: false });
    k.cyl("backdrop.tower", [x, 29.5, z], 8.8, 2.2, { seg: 18, cast: false, ratio: 0.2 });
  }
}
const LINE_MIX: [TreeKind, number][] = [["neem", 0.24], ["palm", 0.2], ["raintree", 0.14], ["pongamia", 0.16], ["mango", 0.14], ["gulmohar", 0.12]];
function lineTree(k: Kit, x: number, z: number, r: () => number) {
  let t = r(), sp: TreeKind = "neem";
  for (const [s, p] of LINE_MIX) { if (t < p) { sp = s; break; } t -= p; }
  // behind the plot a palm crown at 60 m lands right on the hero's roofline from the hero eye: broadleaf there
  const noPalm = z < 0 && Math.abs(x) < 48;
  if (noPalm && sp === "palm") sp = "neem";
  plantTree(k, sp, [x, 0, z], { scale: 0.95 + r() * 0.45 });
  // clumps: a second tree close by now and then
  if (r() < 0.35) { const p2 = r() < 0.5 && !noPalm; plantTree(k, p2 ? "palm" : "neem", [x + (r() - 0.5) * 4, 0, z + (r() - 0.5) * 3], { scale: 0.85 + r() * 0.4 }); }
}

/* ================================================================================================
 * the neighbourhood
 * ================================================================================================ */
interface Lot { x: number; z: number; face: 1 | -1; row: "front" | "rear" | "far" | "across"; ix: number }

/** the park, the horizon, and every other lot of the layout around the plot */
export function buildNeighbourhood(k: Kit, L: ContextLayout, o: NeighbourhoodOpts) {
  void o.rand;
  const { W, D, sideRoad, EXT, mb, sa, sb, camSide } = L;
  const parkX = Math.min(EXT - 10, Math.max(26, 2.5 * W + 4));
  // across the road and the horizon: no shadow casting (keeps far geometry out of the shadow pass)
  k.castOff = true;
  buildPark(k, L, parkX);
  buildHorizon(k, L);
  k.castOff = false;
  if (!o.neighbours) return;

  const bands = lodBands();
  const lite = renderState().tier === "lite";
  // Lite: the rows stop sooner, no far row across the rear street, no lots past the park
  const lim = lite ? Math.min(EXT - 7, 42) : EXT - 7;
  // lot centres along x, aligned with the plot; past the side road (corner plots) the lots restart at its edge
  const xsOf = (withHero: boolean): { x: number; ix: number }[] => {
    const out: { x: number; ix: number }[] = [];
    if (withHero) out.push({ x: 0, ix: 0 });
    for (const s of [-1, 1] as const) {
      for (let j = 0; ; j++) {
        const x = sideRoad === s ? (s > 0 ? sb + W / 2 + j * W : sa - W / 2 - j * W) : s * (j + 1) * W;
        if (Math.abs(x) + W / 2 > lim) break;
        out.push({ x, ix: s * (j + 1) });
      }
    }
    return out;
  };
  const lots: Lot[] = [];
  for (const p of xsOf(false)) lots.push({ x: p.x, z: 0, face: 1, row: "front", ix: p.ix });
  for (const p of xsOf(true)) lots.push({ x: p.x, z: -D, face: -1, row: "rear", ix: p.ix });
  const rearStreet = 7.5;
  const farZ = -1.5 * D - rearStreet - D / 2;
  if (!lite) for (const p of xsOf(true)) if (Math.abs(p.ix) <= 4 && farZ - D / 2 > -EXT + 2) lots.push({ x: p.x, z: farZ, face: 1, row: "far", ix: p.ix });
  if (!lite) for (const s of [-1, 1] as const) for (let x = parkX + W / 2; x + W / 2 < lim; x += W) {
    const xx = s * x;
    if (sideRoad && xx > sa - W / 2 - 1 && xx < sb + W / 2 + 1) continue;
    lots.push({ x: xx, z: mb + D / 2, face: -1, row: "across", ix: s * 9 });
  }
  // the rear street the rear row fronts onto (a plain carriageway; its details are out of view)
  L.runX((a, b) => k.plane("asphalt", a, -1.5 * D - rearStreet + 0.6, b, -1.5 * D - 0.6, -0.01));

  // the hero camera's neighbour keeps the frame open: by seed a grown-over green lot (no board, no heap) or a low
  // G house set far back; next to the empty-plot template it is always a built lot. The broker's FOR SALE board
  // and the building heap go to a vacant lot outside the hero frame.
  const r = rng(L.seed + 303);
  const camLot = lots.find((l) => l.row === "front" && Math.sign(l.x) === camSide && Math.abs(l.ix) === 1);
  const camGreen = !o.heroEmpty && r() < 0.5;
  const vacant = new Map<Lot, VacantSpec>();
  if (camLot && camGreen) vacant.set(camLot, { lod: 0, green: true });
  const pickVacant = (cands: Lot[], spec: Omit<VacantSpec, "lod">) => {
    const c = cands.filter((l) => !vacant.has(l));
    if (c.length) vacant.set(c[Math.floor(r() * c.length)], { lod: 0, ...spec });
  };
  pickVacant(lots.filter((l) => l.row === "front" && Math.abs(l.ix) === 3 && !L.heroClear(l.x, 8, 30)), { heap: true, board: true });
  pickVacant(lots.filter((l) => l.row === "rear" && Math.abs(l.ix) >= 2 && Math.abs(l.ix) <= 3), { fence: true });
  pickVacant(lots.filter((l) => l.row === "far" || (l.row === "front" && Math.abs(l.ix) >= 5)), {});

  // gate crossovers already taken by the street (trees, lights, parked cars) on the plot side
  const busyX: number[] = [...k.treeSpots.filter((t) => t[2] > L.ma && t[2] < mb).map((t) => t[0]), ...k.lamps.filter((p) => p[1] > 5 && p[2] > L.ma && p[2] < mb).map((p) => p[0])];
  const cars = k.props.filter((p) => (p.kind === "sedan" || p.kind === "suv") && p.pos[2] > L.ma && p.pos[2] < mb).map((p) => p.pos[0]);

  for (const lot of lots) {
    const lr = rng(L.seed * 31 + Math.round(lot.x * 7) * 131 + Math.round(lot.z * 3) * 17 + 5);
    const dist = Math.hypot(lot.x, lot.z);
    const inFrame = (lot.row === "front" && Math.abs(lot.ix) <= 2) || (lot.row === "rear" && Math.abs(lot.ix) <= 1);
    const lod: Lod = renderState().tier !== "lite" && inFrame ? 0 : dist < bands.near ? 0 : dist < bands.mid ? 1 : 2;
    // only near lots cast shadows (LOD 0 within ~30 m): far lots never enter the shadow pass
    k.castOff = lod > 0 || dist > 30;
    const vs = vacant.get(lot);
    // lot frame: turned to face -z for the rear row / across the road; mirrored on a coin toss (drive side)
    const mirror = lr() < 0.5;
    const T = new THREE.Matrix4().makeTranslation(lot.x, 0, lot.z);
    if (lot.face < 0) T.multiply(new THREE.Matrix4().makeRotationY(Math.PI));
    if (mirror) T.multiply(new THREE.Matrix4().makeScale(-1, 1, 1));
    if (vs) {
      k.push(T);
      const away: 1 | -1 = (lot.x >= 0) !== mirror ? 1 : -1;
      vacantPlot(k, W, D, { ...vs, lod, away: lot.face > 0 ? away : (-away as 1 | -1) }, lr);
      k.pop();
      continue;
    }
    // storeys: G 15% | G+1 60% | G+2 25%; the hero's other neighbour is G+1 and set back; the lot right behind
    // the hero never towers over it
    const heroSide = lot.row === "front" && Math.abs(lot.ix) === 1;
    const camNext = lot === camLot;
    const behind = lot.row === "rear" && lot.ix === 0;
    const q = lr();
    let up: 0 | 1 | 2 = q < 0.15 ? 0 : q < 0.75 ? 1 : 2;
    if (heroSide) up = 1;
    // the camera-side neighbour (when built) is a low G house set far back: the hero's 3/4 view stays open
    if (camNext) up = 0;
    // the rear neighbours behind / diagonally behind the hero never out-top it (G+2s stand further out)
    if (lot.row === "rear" && Math.abs(lot.ix) <= 2 && up === 2) up = 1;
    // and the second lot along the hero's row stays G+1 (a G+2 there towered over the right third of the frame)
    if (lot.row === "front" && Math.abs(lot.ix) === 2 && up === 2) up = 1;
    if (behind && lr() < 0.35) up = 0;
    const pi = Math.floor(lr() * PAINTS.length);
    const wall = PAINTS[pi === ACCENT_I && lr() < 0.6 ? 0 : pi];
    const fq = lr();
    const feat = fq < 0.45 ? PAINTS[ACCENT_I] : fq < 0.75 ? TRIM : PAINTS[(pi + 2) % ACCENT_I];
    // walls against the hero's own compound wall are the hero's: skip that side
    const towardHero = lot.row === "front" && Math.abs(lot.ix) === 1 && !(sideRoad && Math.sign(lot.x) === sideRoad);
    const heroLocalSide = towardHero ? ((lot.x > 0) !== mirror ? "left" : "right") : null;
    const wallsOn = { left: heroLocalSide !== "left", right: heroLocalSide !== "right" };
    // seen over / behind the hero from its camera: the rear lots behind and beside it, and the other front neighbour
    // (front-row lots on the far side of the hero too: their back-yard palms rise right behind its roofline)
    const behindHero = (lot.row === "rear" && Math.abs(lot.ix) <= 3) || lot.row === "far" || (heroSide && !camNext)
      || (lot.row === "front" && Math.sign(lot.x) !== camSide && Math.abs(lot.ix) <= 3);
    const spec: HouseSpec = { up, wall, feat, back: camNext ? 5 : heroSide ? 0.9 : 0, lod, calm: heroSide, behindHero, rear: lot.row !== "front", mumtyFar: behindHero && lot.row === "rear" };
    const lay = houseLayout(W, D, spec.back, lr);
    if (lot.row === "front" && lod < 2) {
      // a driveway crossover over the verge at the gate (the porch side; world side flips with the mirror),
      // unless the street already has a tree, a light or a parked car there
      const gx = lot.x + (mirror ? -1 : 1) * lay.gx;
      const clash = busyX.some((x) => Math.abs(x - gx) < 2.4) || cars.some((x) => Math.abs(x - gx) < 3.2);
      if (!clash) crossover(k, L, gx, 3.6);
    }
    k.push(T);
    neighbourHouse(k, W, D, spec, lay, lr, wallsOn);
    k.pop();
  }
  k.castOff = false;

  // the rear street's avenue: tall rain trees, neem and mango between the rear row and the far row, so canopy
  // breaks the roofline behind the hero (from the hero eye they sit below its roof, beside it they show)
  {
    const rt = rng(L.seed + 341);
    // one row along the rear row's frontage, kept to the stretch that shows behind the hero (mid LOD costs ~2.5k
    // triangles a tree): ~7 trees on Standard, ~4 on Lite
    const z = -1.5 * D - 0.9;
    const lim2 = lite ? 24 : 36;
    for (let x = -lim2 + rt() * 4; x < lim2; x += (lite ? 13 : 10) + rt() * 3) {
      if (!L.clearOf(x)) continue;
      const t = rt();
      const sp: TreeKind = t < 0.35 ? "raintree" : t < 0.7 ? "neem" : t < 0.85 ? "mango" : "pongamia";
      plantTree(k, sp, [x, 0, z], { h: (sp === "raintree" ? 11 : 9) + rt() * 2.5 });
    }
  }
}

/* ---------------- empty plot props ---------------- */
/** survey peg: timber stake with a painted tip */
export function peg(k: Kit, x: number, z: number) {
  k.box("wood.teak", [x, 0, z], [0.05, 0.55, 0.05]);
  k.box("paint.terracotta", [x, 0.55, z], [0.055, 0.08, 0.055]);
}
/** boundary stone: concrete marker, painted white with a red band */
export function boundaryStone(k: Kit, x: number, z: number, plain = false) {
  k.box("concrete.exposed", [x, 0, z], [0.18, 0.55, 0.18], { c: plain ? 0 : 0.015 });
  k.box("paint.white", [x, 0.55, z], [0.185, 0.1, 0.185], { c: plain ? 0 : 0.01 });
  k.box("paint.terracotta", [x, 0.65, z], [0.185, 0.05, 0.185], { c: plain ? 0 : 0.008 });
}
/** survey string line between two pegs at height y */
export function stringLine(k: Kit, a: [number, number], b: [number, number], y = 0.42) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const rot = Math.atan2(b[0] - a[0], b[1] - a[1]);
  k.box("paint.white", [(a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2], [0.008, 0.008, len], { rotY: rot, cast: false });
}

/** kept for callers of the old horizon band: a small clump of real trees (vegetation builds them by distance) */
export function treeBand(k: Kit, x: number, z: number, h: number, r: () => number, tone?: Mref) {
  void tone;
  plantTree(k, r() < 0.3 ? "palm" : "neem", [x, 0, z], { h: Math.max(5, h) });
}
