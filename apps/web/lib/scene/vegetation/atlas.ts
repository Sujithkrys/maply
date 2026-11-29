/**
 * The vegetation atlas: every leaf spray, flower cluster, grass tuft and far-tree impostor painted once on ONE
 * canvas (2048 x 1024 on Standard, 1024 x 512 on Lite), so every tree, shrub, hedge and tuft in a plot scene
 * shares one foliage material (a handful of draw calls for all the planting).
 *
 * - Sprites are painted procedurally (canvas paths, seeded): no photos, no downloads.
 * - Mipmaps are built on the CPU with coverage-preserving alpha per sprite, so alpha-tested canopies keep their
 *   density at distance instead of thinning to twigs (the classic alpha-test mip problem).
 * - Transparent texels carry the sprite's own mean colour (no dark fringes in the mips).
 * - Impostors (far trees) are painted by projecting the real near-LOD tree (./species.ts) onto the canvas, so a
 *   far tree is the same tree, just flat.
 *
 * Sprite convention: a leaf spray grows from the bottom centre (v = 0) toward the top (v = 1).
 */
import * as THREE from "three";
import { rng } from "@/lib/scene/models/kit";
import { noteTexture } from "@/lib/scene/materials";

export type SpriteId =
  | "neem" | "pongamia" | "mango" | "raintree" | "gulmohar" | "gulmoharFlower" | "bougain" | "hibiscus"
  | "croton" | "ixora" | "duranta" | "ficus" | "wedelia" | "marigold" | "ashoka" | "hedgeSolid"
  | "palm" | "periwinkle" | "grass" | "grassDry" | "mulch"
  | "top.neem" | "top.pongamia" | "top.mango" | "top.raintree"
  | "imp.neem" | "imp.pongamia" | "imp.mango" | "imp.raintree" | "imp.gulmohar" | "imp.palm" | "imp.ashoka"
  | "top.gulmohar" | "top.palm" | "top.ashoka" | "areca" | "tulsi" | "lily";

/** sprite rects in atlas pixels at the Standard size (x, y from the canvas top-left, w, h) */
export const AW = 2048, AH = 1024;
const C = 256;
export const RECTS: Record<SpriteId, [number, number, number, number]> = {
  neem: [0, 0, C, C], pongamia: [C, 0, C, C], mango: [2 * C, 0, C, C], raintree: [3 * C, 0, C, C],
  gulmohar: [4 * C, 0, C, C], gulmoharFlower: [5 * C, 0, C, C], bougain: [6 * C, 0, C, C], hibiscus: [7 * C, 0, C, C],
  croton: [0, C, C, C], ixora: [C, C, C, C], duranta: [2 * C, C, C, C], ficus: [3 * C, C, C, C],
  wedelia: [4 * C, C, C, C], marigold: [5 * C, C, C, C], ashoka: [6 * C, C, C, C], hedgeSolid: [7 * C, C, C, C],
  palm: [0, 2 * C, 4 * C, C], periwinkle: [4 * C, 2 * C, C, C], grass: [5 * C, 2 * C, 128, C], grassDry: [5 * C + 128, 2 * C, 128, C],
  mulch: [6 * C, 2 * C, C, C],
  "top.neem": [7 * C, 2 * C, 128, 128], "top.pongamia": [7 * C + 128, 2 * C, 128, 128],
  "top.mango": [7 * C, 2 * C + 128, 128, 128], "top.raintree": [7 * C + 128, 2 * C + 128, 128, 128],
  "imp.neem": [0, 3 * C, C, C], "imp.pongamia": [C, 3 * C, C, C], "imp.mango": [2 * C, 3 * C, C, C], "imp.raintree": [3 * C, 3 * C, C, C],
  "imp.gulmohar": [4 * C, 3 * C, C, C], "imp.palm": [5 * C, 3 * C, C, C], "imp.ashoka": [6 * C, 3 * C, 128, C],
  "top.gulmohar": [6 * C + 128, 3 * C, 128, 128], "top.palm": [6 * C + 128, 3 * C + 128, 128, 128],
  "top.ashoka": [7 * C, 3 * C, 128, 128], areca: [7 * C + 128, 3 * C, 128, 128],
  tulsi: [7 * C, 3 * C + 128, 128, 128], lily: [7 * C + 128, 3 * C + 128, 128, 128],
};

/** UV rect (u0, v0, u1, v1) of a sprite; v0 = the sprite's bottom edge (texture rows are flipped on upload) */
export function uvRect(s: SpriteId): [number, number, number, number] {
  const [x, y, w, h] = RECTS[s];
  return [x / AW, 1 - (y + h) / AH, (x + w) / AW, 1 - y / AH];
}

/* ------------------------------------------------------------------ painting helpers */
type Ctx = CanvasRenderingContext2D;

/** css colour from HSV (h degrees, s, v 0..1) and alpha */
export function hsv(h: number, s: number, v: number, a = 1) {
  const f = (n: number) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return `rgba(${Math.round(f(5) * 255)},${Math.round(f(3) * 255)},${Math.round(f(1) * 255)},${a})`;
}

interface BladeOpts { widest?: number; curve?: number; rib?: string | null; wavy?: number; round?: boolean; serrate?: number; tipRound?: boolean; shade?: number }
/** one leaf from (x, y) toward angle a (radians, 0 = up the canvas), length L, half-width w */
function blade(c: Ctx, x: number, y: number, a: number, L: number, w: number, fill: string, o: BladeOpts = {}) {
  const k = o.widest ?? 0.4, cu = o.curve ?? 0;
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.beginPath();
  c.moveTo(0, 0);
  const n = o.serrate || o.wavy ? 14 : 0;
  if (n) {
    const prof = (t: number) => w * Math.pow(Math.sin(Math.PI * Math.min(1, t / (k * 2))), 0.8) * (t > k ? Math.max(0, 1 - (t - k) / (1 - k)) ** (o.tipRound ? 0.6 : 1) : 1);
    for (let i = 1; i <= n; i++) {
      const t = i / n, j = o.serrate ? (i % 2 ? o.serrate : 0) : Math.sin(t * 9) * (o.wavy ?? 0);
      c.lineTo(prof(t) + j + cu * t * t * L, -t * L);
    }
    for (let i = n; i >= 0; i--) {
      const t = i / n, j = o.serrate ? (i % 2 ? o.serrate : 0) : Math.sin(t * 9 + 1) * (o.wavy ?? 0);
      c.lineTo(-prof(t) - j + cu * t * t * L, -t * L);
    }
  } else {
    const r = o.round ? 1.25 : 1;
    c.bezierCurveTo(w * 1.1 * r, -L * k * 0.5, w * r + cu * L * 0.4, -L * (k + 0.25), cu * L, -L);
    c.bezierCurveTo(-w * r + cu * L * 0.4, -L * (k + 0.25), -w * 1.1 * r, -L * k * 0.5, 0, 0);
  }
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  // one half a touch darker: the fold of the midrib catches light on one side only
  if (o.shade !== 0) {
    c.save(); c.clip();
    c.fillStyle = `rgba(0,0,0,${o.shade ?? 0.14})`;
    c.fillRect(0, -L * 1.1, w * 2 + Math.abs(cu * L), L * 1.2);
    c.restore();
  }
  if (o.rib !== null) {
    c.strokeStyle = o.rib ?? "rgba(225,235,190,0.32)";
    c.lineWidth = Math.max(0.8, w * 0.1);
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(cu * L * 0.3, -L * 0.5, cu * L, -L * 0.94); c.stroke();
  }
  c.restore();
}

function stem(c: Ctx, pts: [number, number][], width: number, col: string) {
  c.strokeStyle = col; c.lineWidth = width; c.lineCap = "round"; c.lineJoin = "round";
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  if (pts.length === 3) c.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
  else for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.stroke();
}

/** a pinnate compound leaf along a direction: rachis + paired leaflets (neem, pongamia, gulmohar pinnae) */
function pinnate(c: Ctx, r: () => number, x: number, y: number, a: number, L: number, o: { pairs: number; ll: number; lw: number; hue: [number, number]; sat: [number, number]; val: [number, number]; angle?: number; curve?: number; terminal?: boolean; widest?: number; round?: boolean; rib?: string | null; rachis?: string; shrink?: number; serrate?: number }) {
  c.save(); c.translate(x, y); c.rotate(a);
  const col = () => hsv(o.hue[0] + r() * (o.hue[1] - o.hue[0]), o.sat[0] + r() * (o.sat[1] - o.sat[0]), o.val[0] + r() * (o.val[1] - o.val[0]));
  stem(c, [[0, 0], [L * 0.04, -L * 0.5], [L * (o.curve ?? 0.06), -L]], Math.max(1, L * 0.012), o.rachis ?? "rgba(90,105,55,0.95)");
  for (let i = 0; i < o.pairs; i++) {
    const t = 0.1 + (i / Math.max(1, o.pairs - 1)) * 0.82, yy = -t * L, xx = (o.curve ?? 0.06) * L * t * t;
    const sc = 1 - (o.shrink ?? 0.25) * Math.abs(t - 0.45) * 2;
    for (const s of [-1, 1]) blade(c, xx, yy, s * ((o.angle ?? 1.0) + (r() - 0.5) * 0.25), o.ll * sc, o.lw * sc, col(), { widest: o.widest ?? 0.38, curve: s * 0.1, round: o.round, rib: o.rib, serrate: o.serrate });
  }
  if (o.terminal !== false) blade(c, (o.curve ?? 0.06) * L, -L * 0.94, 0.05, o.ll * 0.9, o.lw * 0.9, col(), { widest: o.widest ?? 0.38, round: o.round, rib: o.rib });
  c.restore();
}

/** small 5-petal flower (top view) */
function flower5(c: Ctx, x: number, y: number, R: number, petal: string, eye: string, rot = 0, n = 5) {
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * Math.PI * 2;
    c.save(); c.translate(x, y); c.rotate(a);
    c.beginPath(); c.ellipse(0, -R * 0.55, R * 0.36, R * 0.55, 0, 0, Math.PI * 2);
    c.fillStyle = petal; c.fill();
    c.restore();
  }
  c.beginPath(); c.arc(x, y, R * 0.18, 0, Math.PI * 2); c.fillStyle = eye; c.fill();
}

/* ------------------------------------------------------------------ sprite painters (Standard px) */
type Painter = (c: Ctx, w: number, h: number, r: () => number) => void;

const PAINT: Partial<Record<SpriteId, Painter>> = {
  /** neem: a spray of 4-5 pinnate leaves with sickle-shaped, toothed leaflets, fanning from the twig */
  neem: (c, W, H, r) => {
    stem(c, [[W * 0.5, H], [W * 0.5, H * 0.8], [W * 0.52, H * 0.66]], 3, "rgba(85,80,50,1)");
    for (const [a, len] of [[-0.95, 0.5], [-0.45, 0.66], [0.05, 0.7], [0.5, 0.64], [0.98, 0.48]] as [number, number][]) {
      pinnate(c, r, W * 0.51, H * 0.68, a + (r() - 0.5) * 0.15, H * len, { pairs: 9, ll: W * 0.115, lw: W * 0.028, hue: [84, 100], sat: [0.36, 0.48], val: [0.3, 0.46], angle: 1.05, curve: (r() - 0.5) * 0.15, widest: 0.32, serrate: 0.6 });
    }
  },
  /** pongamia: pinnate leaves with 2-3 pairs of broad, glossy ovate leaflets */
  pongamia: (c, W, H, r) => {
    stem(c, [[W * 0.5, H], [W * 0.48, H * 0.75], [W * 0.5, H * 0.6]], 3, "rgba(95,85,60,1)");
    for (const [a, len] of [[-0.9, 0.48], [-0.3, 0.6], [0.35, 0.58], [0.95, 0.46]] as [number, number][]) {
      pinnate(c, r, W * 0.5, H * 0.62, a + (r() - 0.5) * 0.2, H * len, { pairs: 2, ll: W * 0.2, lw: W * 0.075, hue: [88, 104], sat: [0.38, 0.5], val: [0.26, 0.42], angle: 0.85, round: true, widest: 0.45, shrink: 0.1, rib: "rgba(220,235,190,0.4)" });
    }
    // gloss: a few soft highlights
    c.globalCompositeOperation = "source-atop";
    for (let i = 0; i < 9; i++) { const g = c.createRadialGradient(W * r(), H * r() * 0.7, 2, W * r(), H * r() * 0.7, W * 0.12); g.addColorStop(0, "rgba(235,245,215,0.18)"); g.addColorStop(1, "rgba(235,245,215,0)"); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    c.globalCompositeOperation = "source-over";
  },
  /** mango: bunches of long lanceolate leathery leaves at the twig ends, hanging outward and down, overlapping */
  mango: (c, W, H, r) => {
    for (const [bx, by, n] of [[0.32, 0.42, 9], [0.68, 0.38, 9], [0.5, 0.26, 10]] as [number, number, number][]) {
      stem(c, [[W * 0.5, H], [W * (0.5 + (bx - 0.5) * 0.5), H * 0.7], [W * bx, H * by]], 2.5, "rgba(85,75,50,1)");
      for (let i = 0; i < n; i++) {
        // fan downward / outward, with foreshortened (short, broad) leaves suggesting depth
        const a = Math.PI * (0.35 + r() * 1.3) * (r() < 0.5 ? -1 : 1);
        const fore = 0.45 + r() * 0.55;
        const back = r() < 0.4;
        blade(c, W * bx, H * by, a, H * 0.36 * fore, W * 0.05 * (1.15 - fore * 0.3), hsv(98 + r() * 14, 0.42 + r() * 0.12, (back ? 0.17 : 0.24) + r() * 0.14), { widest: 0.42, curve: (r() - 0.5) * 0.25, rib: "rgba(200,210,160,0.45)", shade: 0.2 });
      }
    }
  },
  /** rain tree: bipinnate leaves, small oblong leaflets in a soft rounded cluster */
  raintree: (c, W, H, r) => {
    stem(c, [[W * 0.5, H], [W * 0.5, H * 0.65]], 3, "rgba(90,80,55,1)");
    for (let k = 0; k < 6; k++) {
      const a = -1.0 + (k / 5) * 2.0 + (r() - 0.5) * 0.15;
      c.save(); c.translate(W * 0.5, H * 0.66); c.rotate(a);
      const L = H * (0.36 + r() * 0.1);
      stem(c, [[0, 0], [0, -L]], 1.5, "rgba(90,100,55,0.9)");
      for (let p = 0; p < 3; p++) {
        const t = 0.35 + p * 0.25;
        for (const s of [-1, 1]) pinnate(c, r, 0, -t * L, s * (0.7 + r() * 0.2), L * 0.4, { pairs: 6, ll: W * 0.04, lw: W * 0.017, hue: [82, 98], sat: [0.34, 0.46], val: [0.32, 0.5], angle: 1.25, widest: 0.5, round: true, rib: null, shrink: 0.2 });
      }
      c.restore();
    }
  },
  /** gulmohar: fine fern-like bipinnate foliage, fresh mid green */
  gulmohar: (c, W, H, r) => paintFern(c, W, H, r, false),
  gulmoharFlower: (c, W, H, r) => paintFern(c, W, H, r, true),
  /** bougainvillea: small leaves on an arching cane, papery magenta bract trios */
  bougain: (c, W, H, r) => {
    stem(c, [[W * 0.5, H], [W * 0.42, H * 0.5], [W * 0.56, H * 0.08]], 3, "rgba(90,78,48,1)");
    for (let i = 0; i < 12; i++) {
      const t = i / 11, y = H * (0.95 - t * 0.82), x = W * (0.5 - Math.sin(t * 3) * 0.06), s = i % 2 ? 1 : -1;
      blade(c, x, y, s * (0.7 + r() * 0.5), W * 0.15, W * 0.065, hsv(92 + r() * 14, 0.5, 0.3 + r() * 0.12), { round: true });
    }
    for (let k = 0; k < 9; k++) {
      const cx = W * (0.18 + r() * 0.64), cy = H * (0.06 + r() * 0.58);
      const hue = 322 + r() * 16, v = 0.68 + r() * 0.22;
      for (let b = 0; b < 3; b++) blade(c, cx, cy, (b / 3) * Math.PI * 2 + r(), W * 0.085, W * 0.06, hsv(hue, 0.66 + r() * 0.12, v), { round: true, rib: "rgba(255,220,240,0.35)", shade: 0.1 });
      c.fillStyle = "rgba(248,240,205,1)"; c.beginPath(); c.arc(cx, cy, 2.2, 0, 7); c.fill();
    }
  },
  /** hibiscus: broad toothed leaves and big red flowers with a long staminal column */
  hibiscus: (c, W, H, r) => {
    stem(c, [[W * 0.5, H], [W * 0.5, H * 0.3]], 3, "rgba(80,85,45,1)");
    for (let i = 0; i < 8; i++) {
      const t = i / 7, s = i % 2 ? 1 : -1;
      blade(c, W * 0.5, H * (0.95 - t * 0.66), s * (0.75 + r() * 0.4), W * (0.26 - t * 0.05), W * 0.12, hsv(96 + r() * 12, 0.55, 0.26 + r() * 0.12), { widest: 0.4, serrate: 1.2, rib: "rgba(205,225,160,0.4)" });
    }
    for (let k = 0; k < 2; k++) {
      const x = W * (0.32 + k * 0.36 + (r() - 0.5) * 0.08), y = H * (0.3 + r() * 0.12), R = W * 0.1;
      flower5(c, x, y, R * 2, hsv(356 + r() * 6, 0.82, 0.78), "rgba(120,10,25,1)", r() * 6);
      stem(c, [[x, y], [x + R * 0.5, y - R * 0.6]], 2, "rgba(250,225,120,1)");
    }
  },
  /** croton: long leathery leaves, variegated yellow / orange / red veins on green */
  croton: (c, W, H, r) => {
    stem(c, [[W * 0.5, H], [W * 0.5, H * 0.45]], 4, "rgba(85,80,45,1)");
    for (let i = 0; i < 9; i++) {
      const a = -1.3 + (i / 8) * 2.6 + (r() - 0.5) * 0.2, L = H * (0.48 + r() * 0.12);
      const base = r();
      const col = base < 0.4 ? hsv(70 + r() * 20, 0.6, 0.35) : base < 0.75 ? hsv(30 + r() * 15, 0.75, 0.6) : hsv(5 + r() * 10, 0.7, 0.45);
      blade(c, W * 0.5, H * 0.55, a, L, W * 0.07, col, { widest: 0.45, curve: Math.sign(a) * 0.08, rib: "rgba(250,215,60,0.95)", tipRound: true });
      // variegation spots
      c.save(); c.translate(W * 0.5, H * 0.55); c.rotate(a);
      for (let s = 0; s < 6; s++) { c.fillStyle = r() < 0.5 ? "rgba(245,200,40,0.8)" : "rgba(220,70,30,0.7)"; c.beginPath(); c.arc((r() - 0.5) * W * 0.06, -L * (0.2 + r() * 0.7), 1.5 + r() * 2.5, 0, 7); c.fill(); }
      c.restore();
    }
  },
  /** ixora: whorled oblong leaves and dense round heads of tiny red-orange flowers */
  ixora: (c, W, H, r) => {
    for (let i = 0; i < 14; i++) blade(c, W * (0.2 + r() * 0.6), H * (0.5 + r() * 0.5), (r() - 0.5) * 2.6, W * 0.2, W * 0.055, hsv(98 + r() * 12, 0.55, 0.24 + r() * 0.12), { widest: 0.45, rib: "rgba(200,220,150,0.4)" });
    for (let k = 0; k < 4; k++) {
      const cx = W * (0.22 + r() * 0.56), cy = H * (0.18 + r() * 0.38), R = W * (0.1 + r() * 0.04);
      const hue = r() < 0.7 ? 2 + r() * 8 : 22 + r() * 10;
      for (let f = 0; f < 34; f++) { const a = r() * 6.28, d = Math.sqrt(r()) * R; flower5(c, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8, W * 0.035, hsv(hue, 0.8, 0.7 + r() * 0.25), "rgba(255,210,120,1)", r() * 6, 4); }
    }
  },
  /** golden duranta: small serrated leaves, lime-gold */
  duranta: (c, W, H, r) => {
    for (let i = 0; i < 70; i++) blade(c, W * (0.08 + r() * 0.84), H * (0.12 + r() * 0.88), r() * 6.28, W * (0.1 + r() * 0.04), W * 0.04, hsv(70 + r() * 12, 0.5 + r() * 0.1, 0.46 + r() * 0.2), { round: true, serrate: 0.5, rib: null });
  },
  /** ficus / murraya hedge: small glossy dark leaves, dense */
  ficus: (c, W, H, r) => {
    for (let i = 0; i < 80; i++) blade(c, W * (0.06 + r() * 0.88), H * (0.1 + r() * 0.9), r() * 6.28, W * (0.09 + r() * 0.04), W * 0.038, hsv(96 + r() * 18, 0.5 + r() * 0.12, 0.2 + r() * 0.18), { round: true, rib: "rgba(200,220,160,0.25)" });
  },
  /** wedelia ground cover: lobed leaves with small yellow daisies */
  wedelia: (c, W, H, r) => {
    for (let i = 0; i < 30; i++) blade(c, W * (0.1 + r() * 0.8), H * (0.25 + r() * 0.75), (r() - 0.5) * 2.4, W * 0.16, W * 0.06, hsv(94 + r() * 12, 0.5, 0.3 + r() * 0.14), { widest: 0.4, serrate: 0.8 });
    for (let k = 0; k < 9; k++) { const x = W * (0.12 + r() * 0.76), y = H * (0.15 + r() * 0.5); flower5(c, x, y, W * 0.05, hsv(48 + r() * 6, 0.85, 0.95), "rgba(170,110,20,1)", r() * 6, 9); }
  },
  /** marigold: feathery leaves with orange and yellow pompoms */
  marigold: (c, W, H, r) => {
    for (let i = 0; i < 9; i++) pinnate(c, r, W * (0.2 + r() * 0.6), H, (r() - 0.5) * 1.6, H * 0.5, { pairs: 5, ll: W * 0.06, lw: W * 0.014, hue: [92, 106], sat: [0.5, 0.6], val: [0.26, 0.38], angle: 1.0, rib: null });
    for (let k = 0; k < 9; k++) {
      const x = W * (0.12 + r() * 0.76), y = H * (0.12 + r() * 0.45), R = W * (0.06 + r() * 0.025), hue = r() < 0.6 ? 30 + r() * 6 : 44 + r() * 6;
      for (let p = 0; p < 26; p++) { const a = r() * 6.28, d = Math.sqrt(r()) * R; c.fillStyle = hsv(hue + (r() - 0.5) * 6, 0.9, 0.75 + r() * 0.25); c.beginPath(); c.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, R * 0.28, R * 0.18, a, 0, 7); c.fill(); }
    }
  },
  /** periwinkle bed: glossy oval leaves with pink and white 5-petal flowers */
  periwinkle: (c, W, H, r) => {
    for (let i = 0; i < 26; i++) blade(c, W * (0.1 + r() * 0.8), H * (0.3 + r() * 0.7), (r() - 0.5) * 2.4, W * 0.13, W * 0.05, hsv(100 + r() * 10, 0.55, 0.26 + r() * 0.12), { round: true });
    for (let k = 0; k < 14; k++) { const x = W * (0.1 + r() * 0.8), y = H * (0.1 + r() * 0.6), pink = r() < 0.65; flower5(c, x, y, W * 0.07, pink ? hsv(330 + r() * 12, 0.55, 0.92) : "rgba(248,246,240,1)", pink ? "rgba(150,20,70,1)" : "rgba(200,40,90,1)", r() * 6); }
  },
  /** Polyalthia pendula: long, narrow, wavy-edged leaves hanging in a dense tier */
  ashoka: (c, W, H, r) => {
    stem(c, [[W * 0.5, H], [W * 0.5, H * 0.05]], 2.5, "rgba(70,70,45,1)");
    for (let i = 0; i < 16; i++) {
      const t = i / 15, s = i % 2 ? 1 : -1;
      blade(c, W * 0.5, H * (0.98 - t * 0.85), s * (0.28 + r() * 0.3), H * (0.42 - t * 0.12), W * 0.04, hsv(98 + r() * 12, 0.42 + r() * 0.12, 0.2 + r() * 0.16), { widest: 0.3, wavy: 1.1, curve: s * 0.05, rib: "rgba(190,210,150,0.35)" });
    }
  },
  /** solid clipped-hedge texture: dense leaves wrapped around the tile edges so it tiles */
  hedgeSolid: (c, W, H, r) => {
    c.fillStyle = hsv(92, 0.42, 0.36); c.fillRect(0, 0, W, H);
    for (let i = 0; i < 300; i++) {
      const x = r() * W, y = r() * H, a = r() * 6.28, col = hsv(86 + r() * 16, 0.32 + r() * 0.12, 0.46 + r() * 0.3);
      for (const dx of [-W, 0, W]) for (const dy of [-H, 0, H]) if (x + dx > -W * 0.15 && x + dx < W * 1.15 && y + dy > -H * 0.15 && y + dy < H * 1.15) blade(c, x + dx, y + dy, a, W * 0.09, W * 0.036, col, { round: true, rib: null, shade: 0.2 });
    }
  },
  /** coconut frond (U along the rachis, 0 = base): leaflets both sides angled toward the tip */
  palm: (c, W, H, r) => {
    c.save(); c.translate(0, H / 2);
    for (let x = W * 0.05; x < W * 0.985; x += 7) {
      const t = x / W;
      const L = H * 0.5 * (t < 0.15 ? 0.55 + t * 3 : 1 - (t - 0.15) * 0.75);
      for (const s of [-1, 1]) {
        const th = 0.6 + r() * 0.25;
        const tip = r() < 0.08 ? 0.6 : 1; // a few torn leaflets
        blade(c, x, 0, Math.PI / 2 + s * th, (L * (0.85 + r() * 0.15) / Math.sin(th + 0.3)) * tip, 3.6, hsv(74 + r() * 14, 0.42 + r() * 0.12, 0.34 + r() * 0.16), { widest: 0.25, curve: 0.04 * s, rib: null, shade: 0.12 });
      }
    }
    c.restore();
    stem(c, [[0, H / 2], [W, H / 2]], 4, "rgba(175,160,95,1)");
  },
  /** grass tuft: blades from the bottom centre, curving out */
  grass: (c, W, H, r) => {
    for (let i = 0; i < 26; i++) {
      const a = (r() - 0.5) * 1.1, L = H * (0.45 + r() * 0.5);
      blade(c, W * (0.5 + (r() - 0.5) * 0.3), H, a, L, W * 0.03, hsv(76 + r() * 18, 0.42 + r() * 0.15, 0.32 + r() * 0.22), { widest: 0.15, curve: a * 0.5, rib: null, shade: 0.1 });
    }
  },
  /** wild grass: straw and green blades with seed heads */
  grassDry: (c, W, H, r) => {
    for (let i = 0; i < 24; i++) {
      const a = (r() - 0.5) * 1.2, L = H * (0.45 + r() * 0.5), dry = r() < 0.55;
      blade(c, W * (0.5 + (r() - 0.5) * 0.3), H, a, L, W * 0.025, dry ? hsv(44 + r() * 10, 0.35 + r() * 0.15, 0.55 + r() * 0.2) : hsv(76 + r() * 14, 0.4, 0.38 + r() * 0.15), { widest: 0.15, curve: a * 0.6, rib: null, shade: 0.1 });
    }
    for (let i = 0; i < 6; i++) { const x = W * (0.25 + r() * 0.5), y = H * (0.05 + r() * 0.25); stem(c, [[W * 0.5, H], [x, y]], 1.2, "rgba(170,150,95,1)"); c.fillStyle = "rgba(190,170,115,1)"; c.beginPath(); c.ellipse(x, y, 3, 9, (x - W / 2) / W, 0, 7); c.fill(); }
  },
  /** mulch / soil circle at a tree base: red-brown laterite with bark chips, irregular edge */
  mulch: (c, W, H, r) => {
    const cx = W / 2, cy = H / 2;
    c.beginPath();
    for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2, rr = W * (0.46 + Math.sin(a * 5 + 1) * 0.015 + (r() - 0.5) * 0.02); c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
    c.fillStyle = hsv(20, 0.48, 0.42); c.fill();
    c.save(); c.clip();
    for (let i = 0; i < 700; i++) { c.fillStyle = r() < 0.5 ? hsv(18 + r() * 10, 0.45, 0.28 + r() * 0.2) : hsv(28 + r() * 10, 0.4, 0.45 + r() * 0.2); c.beginPath(); c.ellipse(r() * W, r() * H, 1 + r() * 3, 1 + r() * 1.5, r() * 6, 0, 7); c.fill(); }
    // a darker damp ring near the trunk
    const g = c.createRadialGradient(cx, cy, 2, cx, cy, W * 0.46); g.addColorStop(0, "rgba(40,20,10,0.35)"); g.addColorStop(0.35, "rgba(40,20,10,0.1)"); g.addColorStop(1, "rgba(40,20,10,0)");
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.restore();
  },
  /** areca palm leaflet spray (small, for clumps) */
  areca: (c, W, H, r) => {
    stem(c, [[W * 0.5, H], [W * 0.5, 0]], 2, "rgba(170,165,80,1)");
    for (let i = 0; i < 14; i++) { const t = i / 13, y = H * (0.95 - t * 0.9); for (const s of [-1, 1]) blade(c, W * 0.5, y, s * (0.75 + r() * 0.2), W * 0.42 * (1 - t * 0.4), 2.2, hsv(72 + r() * 12, 0.5, 0.45 + r() * 0.15), { widest: 0.3, rib: null }); }
  },
  /** tulsi: small purple-tinged leaves */
  tulsi: (c, W, H, r) => {
    for (let i = 0; i < 26; i++) blade(c, W * (0.15 + r() * 0.7), H * (0.2 + r() * 0.8), r() * 6.28, W * 0.16, W * 0.07, i % 6 === 0 ? hsv(320, 0.25, 0.32) : hsv(98 + r() * 12, 0.45, 0.3 + r() * 0.12), { round: true, serrate: 0.5 });
  },
  /** spider lily: strap leaves */
  lily: (c, W, H, r) => {
    for (let i = 0; i < 12; i++) { const a = (r() - 0.5) * 1.6; blade(c, W * 0.5, H, a, H * (0.6 + r() * 0.35), W * 0.05, hsv(100 + r() * 10, 0.5, 0.3 + r() * 0.12), { widest: 0.5, curve: a * 0.4 }); }
  },
};

/** gulmohar foliage (fern-like bipinnate), optionally with flame flower clusters */
function paintFern(c: Ctx, W: number, H: number, r: () => number, flowers: boolean) {
  stem(c, [[W * 0.5, H], [W * 0.5, H * 0.62]], 3, "rgba(110,100,70,1)");
  for (let k = 0; k < 5; k++) {
    const a = -1.1 + (k / 4) * 2.2 + (r() - 0.5) * 0.2;
    c.save(); c.translate(W * 0.5, H * 0.63); c.rotate(a);
    const L = H * (0.5 + r() * 0.1);
    stem(c, [[0, 0], [0, -L]], 1.4, "rgba(100,110,60,0.9)");
    for (let p = 0; p < 6; p++) {
      const t = 0.2 + p * 0.14;
      for (const s of [-1, 1]) pinnate(c, r, 0, -t * L, s * (0.95 + r() * 0.2), L * (0.3 - p * 0.025), { pairs: 9, ll: W * 0.026, lw: W * 0.009, hue: [80, 96], sat: [0.4, 0.52], val: [0.36, 0.52], angle: 1.3, widest: 0.5, rib: null, shrink: 0.1, terminal: false });
    }
    c.restore();
  }
  if (!flowers) return;
  for (let k = 0; k < 6; k++) {
    const cx = W * (0.15 + r() * 0.7), cy = H * (0.08 + r() * 0.5), R = W * (0.08 + r() * 0.04);
    for (let f = 0; f < 9; f++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * R, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      flower5(c, x, y, W * 0.05, hsv(8 + r() * 10, 0.82, 0.82 + r() * 0.15), "rgba(250,200,90,1)", r() * 6);
      // the one streaked "standard" petal
      c.fillStyle = "rgba(250,240,215,0.9)"; c.beginPath(); c.ellipse(x, y - W * 0.025, W * 0.012, W * 0.02, 0, 0, 7); c.fill();
    }
  }
}

/* ------------------------------------------------------------------ the atlas */
/** paints an impostor / top-view sprite into its rect (provided by ./species.ts: projects the real tree) */
export type ImpostorPainter = (c: Ctx, id: SpriteId, x: number, y: number, w: number, h: number) => void;

let canvas: HTMLCanvasElement | null = null;
const texCache = new Map<string, THREE.DataTexture>();

function paintAtlas(impostors: ImpostorPainter) {
  const cv = document.createElement("canvas");
  cv.width = AW; cv.height = AH;
  const c = cv.getContext("2d", { willReadFrequently: true })!;
  let seed = 1;
  for (const id of Object.keys(RECTS) as SpriteId[]) {
    const [x, y, w, h] = RECTS[id];
    seed++;
    c.save();
    c.beginPath(); c.rect(x, y, w, h); c.clip();
    c.translate(x, y);
    const p = PAINT[id];
    if (p) {
      // painters are authored at 256 px cells: scale to the rect
      const sx = w / (id === "palm" ? 1024 : id === "grass" || id === "grassDry" ? 128 : 256), sy = h / 256;
      c.scale(sx, sy);
      p(c, w / sx, h / sy, rng(seed * 7919));
    }
    c.restore();
  }
  for (const id of Object.keys(RECTS) as SpriteId[]) if (!PAINT[id]) { const [x, y, w, h] = RECTS[id]; impostors(c, id, x, y, w, h); }
  return cv;
}

/* coverage-preserving mip chain with colour bleeding, per sprite rect */
const CUT = 0.42; // matches the foliage alphaTest
interface Level { data: Uint8Array; width: number; height: number }

function buildLevels(src: Uint8ClampedArray, W: number, H: number): Level[] {
  // level 0: flip rows (canvas top -> texture v = 1) and bleed each sprite's mean colour under transparent texels
  const L0 = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) L0.set(src.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
  const rects = Object.values(RECTS).map(([x, y, w, h]) => [x, H - (y + h), w, h] as [number, number, number, number]);
  for (const [x0, y0, w, h] of rects) {
    let r = 0, g = 0, b = 0, n = 0;
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const i = (y * W + x) * 4; if (L0[i + 3] > 128) { r += L0[i]; g += L0[i + 1]; b += L0[i + 2]; n++; } }
    if (!n) continue;
    r /= n; g /= n; b /= n;
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      const i = (y * W + x) * 4, a = L0[i + 3] / 255;
      if (a < 0.98) { L0[i] = L0[i] * a + r * (1 - a); L0[i + 1] = L0[i + 1] * a + g * (1 - a); L0[i + 2] = L0[i + 2] * a + b * (1 - a); }
    }
  }
  const coverage = (d: Uint8Array, w: number, x0: number, y0: number, rw: number, rh: number, s: number) => {
    let n = 0;
    for (let y = y0; y < y0 + rh; y++) for (let x = x0; x < x0 + rw; x++) if (d[(y * w + x) * 4 + 3] * s > CUT * 255) n++;
    return n / (rw * rh);
  };
  const target = rects.map(([x, y, w, h]) => coverage(L0, W, x, y, w, h, 1));
  const levels: Level[] = [{ data: L0, width: W, height: H }];
  let prev = L0, pw = W, ph = H, f = 1;
  while (pw > 1 || ph > 1) {
    const w = Math.max(1, pw >> 1), h = Math.max(1, ph >> 1);
    const d = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      let r = 0, g = 0, b = 0, a = 0, wsum = 0;
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
        const sx = Math.min(pw - 1, x * 2 + dx), sy = Math.min(ph - 1, y * 2 + dy), i = (sy * pw + sx) * 4;
        // colour weighted by alpha so leaves don't pick up the bled background
        const al = prev[i + 3] + 1;
        r += prev[i] * al; g += prev[i + 1] * al; b += prev[i + 2] * al; a += prev[i + 3]; wsum += al;
      }
      d[o] = r / wsum; d[o + 1] = g / wsum; d[o + 2] = b / wsum; d[o + 3] = a / 4;
    }
    f *= 2;
    // rescale alpha per sprite so the alpha-tested coverage matches level 0
    rects.forEach(([rx, ry, rw0, rh0], k) => {
      const x0 = Math.floor(rx / f), y0 = Math.floor(ry / f), rw = Math.max(1, Math.floor(rw0 / f)), rh = Math.max(1, Math.floor(rh0 / f));
      if (target[k] >= 0.999) { for (let y = y0; y < y0 + rh; y++) for (let x = x0; x < x0 + rw; x++) d[(y * w + x) * 4 + 3] = 255; return; }
      if (rw < 2 || rh < 2 || target[k] <= 0) return;
      let lo = 0.5, hi = 4;
      for (let it = 0; it < 10; it++) { const m = (lo + hi) / 2; if (coverage(d, w, x0, y0, rw, rh, m) < target[k]) lo = m; else hi = m; }
      const s = (lo + hi) / 2;
      for (let y = y0; y < y0 + rh; y++) for (let x = x0; x < x0 + rw; x++) { const i = (y * w + x) * 4 + 3; d[i] = Math.min(255, d[i] * s); }
    });
    levels.push({ data: d, width: w, height: h });
    prev = d; pw = w; ph = h;
  }
  return levels;
}

let levelsCache: Level[] | null = null;

/**
 * The foliage atlas texture. `lite` drops the top mip (1024 x 512, a quarter of the memory).
 * Outside the browser (node tests) a 1 x 1 green texture stands in.
 */
export function atlasTexture(impostors: ImpostorPainter, lite = false): THREE.DataTexture {
  const key = lite ? "lite" : "std";
  let t = texCache.get(key);
  if (t) return t;
  if (typeof document === "undefined") {
    t = new THREE.DataTexture(new Uint8Array([80, 110, 55, 255]), 1, 1, THREE.RGBAFormat);
    t.needsUpdate = true;
    texCache.set(key, t);
    return t;
  }
  if (!levelsCache) {
    const cv = canvas ?? paintAtlas(impostors);
    const img = cv.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, AW, AH).data;
    levelsCache = buildLevels(img, AW, AH);
    if (process.env.NODE_ENV !== "production") {
      // dev / review hook: the painted atlas (window.__vegAtlas.toDataURL())
      canvas = cv;
      (window as unknown as { __vegAtlas?: HTMLCanvasElement }).__vegAtlas = cv;
    }
  }
  const lv = lite ? levelsCache.slice(1) : levelsCache;
  t = new THREE.DataTexture(lv[0].data, lv[0].width, lv[0].height, THREE.RGBAFormat);
  t.mipmaps = lv.map((l) => ({ data: l.data, width: l.width, height: l.height })) as unknown as THREE.DataTexture["mipmaps"];
  // keep only what the textures reference: the CPU chain is rebuilt if the other tier is ever asked for
  // (Lite never holds the 8 MB full-resolution level)
  levelsCache = null;
  atlasBytes.set(key, lv.reduce((b, l) => b + l.data.byteLength, 0));
  noteTexture(`vegetation.atlas:${key}`, atlasBytes.get(key)!);
  t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = false;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 4;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.flipY = false;
  t.needsUpdate = true;
  t.name = `vegetation-atlas-${key}`;
  texCache.set(key, t);
  return t;
}

const atlasBytes = new Map<string, number>();
/** GPU bytes of the vegetation atlas textures created so far (for the texture budget report) */
export function atlasMemoryBytes() { let b = 0; for (const v of atlasBytes.values()) b += v; return b; }

/** debug: the painted atlas canvas (dev tools: document.body.append(window.__vegAtlas())) */
export function atlasCanvas() { return canvas; }
