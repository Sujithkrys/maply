/**
 * Foliage kit: procedural leaf textures (colour + alpha, drawn once on a canvas), foliage materials
 * derived from the library "leaf.green" (alpha-tested, double-sided, bent normals, wind sway), and a
 * builder that bakes thousands of leaf cards into ONE geometry with per-card colour variation.
 */
import * as THREE from "three";
import { M, cachedGeo, rng } from "@/lib/scene/models/kit";
import { WIND } from "./wind";

export type LeafKind = "neem" | "broad" | "ashoka" | "palm" | "bougain" | "fine" | "monstera" | "snake" | "tulsi" | "hedge";

/* ------------------------------------------------------------------ textures */
type Ctx = CanvasRenderingContext2D;
const texCache = new Map<string, THREE.Texture>();

function makeTex(key: string, W: number, H: number, fill: [number, number, number], draw: (c: Ctx, W: number, H: number) => void, opaque = false) {
  let t = texCache.get(key);
  if (t) return t;
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const c = cv.getContext("2d", { willReadFrequently: true })!;
  draw(c, W, H);
  const img = c.getImageData(0, 0, W, H).data;
  // flip rows (canvas top -> v = 1) and bleed the leaf colour under transparent pixels so mips don't go dark
  const out = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const si = (y * W + x) * 4, di = ((H - 1 - y) * W + x) * 4;
      const a = opaque ? 255 : img[si + 3];
      if (a < 10) { out[di] = fill[0]; out[di + 1] = fill[1]; out[di + 2] = fill[2]; out[di + 3] = 0; }
      else { out[di] = img[si]; out[di + 1] = img[si + 1]; out[di + 2] = img[si + 2]; out[di + 3] = a; }
    }
  }
  const tex = new THREE.DataTexture(out, W, H, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  texCache.set(key, tex);
  return tex;
}

const hsl = (h: number, s: number, l: number, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;

/** one leaf blade from (x,y) toward angle a (radians, 0 = up), length L, half-width w */
function blade(c: Ctx, x: number, y: number, a: number, L: number, w: number, fillCol: string, o: { widest?: number; curve?: number; rib?: string; wavy?: number; round?: boolean } = {}) {
  const k = o.widest ?? 0.4, cu = o.curve ?? 0;
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.beginPath();
  c.moveTo(0, 0);
  if (o.wavy) {
    const n = 8;
    for (let i = 1; i <= n; i++) {
      const t = i / n, ww = w * Math.sin(Math.PI * Math.min(1, t / (k * 2))) * (t > k ? 1 - (t - k) / (1 - k) * 0.9 : 1);
      c.lineTo(ww + Math.sin(t * 9) * o.wavy + cu * t * t * L, -t * L);
    }
    for (let i = n; i >= 0; i--) {
      const t = i / n, ww = w * Math.sin(Math.PI * Math.min(1, t / (k * 2))) * (t > k ? 1 - (t - k) / (1 - k) * 0.9 : 1);
      c.lineTo(-ww + Math.sin(t * 9 + 1) * o.wavy + cu * t * t * L, -t * L);
    }
  } else {
    const r = o.round ? 1.25 : 1;
    c.bezierCurveTo(w * 1.1 * r, -L * k * 0.5, w * r + cu * L * 0.4, -L * (k + 0.25), cu * L, -L);
    c.bezierCurveTo(-w * r + cu * L * 0.4, -L * (k + 0.25), -w * 1.1 * r, -L * k * 0.5, 0, 0);
  }
  c.closePath();
  c.fillStyle = fillCol;
  c.fill();
  // midrib
  c.strokeStyle = o.rib ?? "rgba(230,240,200,0.35)";
  c.lineWidth = Math.max(1, w * 0.12);
  c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(cu * L * 0.3, -L * 0.5, cu * L, -L * 0.96); c.stroke();
  c.restore();
}

function stem(c: Ctx, pts: [number, number][], width: number, col: string) {
  c.strokeStyle = col; c.lineWidth = width; c.lineCap = "round";
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.stroke();
}

const TEX: Record<LeafKind, () => THREE.Texture> = {
  /** neem: two pinnate compound leaves, sickle-shaped leaflets */
  neem: () => makeTex("neem", 512, 512, [80, 120, 50], (c, W, H) => {
    const r = rng(11);
    for (const [ang, len] of [[-0.32, 0.92], [0.3, 0.86], [0.02, 0.62]] as [number, number][]) {
      const L = H * len;
      const pairs = 8;
      c.save(); c.translate(W / 2, H); c.rotate(ang);
      for (let i = 0; i < pairs; i++) {
        const t = 0.12 + (i / pairs) * 0.8, y = -t * L;
        const ll = W * (0.15 - i * 0.004), lw = W * 0.032;
        for (const s of [-1, 1]) blade(c, 0, y, s * (0.95 + r() * 0.2), ll, lw, hsl(98 + r() * 14, 40 + r() * 12, 22 + r() * 9), { widest: 0.35, curve: s * 0.14 });
      }
      blade(c, 0, -L * 0.93, 0, W * 0.13, W * 0.03, hsl(100, 42, 27));
      stem(c, [[0, 0], [0, -L * 0.95]], 3, "rgba(70,90,40,0.9)");
      c.restore();
    }
  }),
  /** generic shrub / ficus sprig: ovate leaves around a stem */
  broad: () => makeTex("broad", 512, 512, [70, 110, 45], (c, W, H) => {
    const r = rng(5);
    stem(c, [[W / 2, H], [W / 2 + 6, H * 0.45], [W / 2 - 4, H * 0.12]], 5, "rgba(80,90,40,1)");
    for (let i = 0; i < 9; i++) {
      const t = i / 8, y = H * (0.95 - t * 0.78), s = i % 2 ? 1 : -1;
      blade(c, W / 2, y, s * (0.55 + r() * 0.5) * (1 - t * 0.5), W * (0.3 - t * 0.06), W * 0.1, hsl(100 + r() * 16, 42 + r() * 15, 26 + r() * 12), { widest: 0.45, curve: s * 0.06, round: true });
    }
    blade(c, W / 2 - 4, H * 0.18, 0, W * 0.22, W * 0.08, hsl(98, 48, 34), { round: true });
  }),
  /** ashoka (Polyalthia pendula): long, narrow, wavy-margined leaves */
  ashoka: () => makeTex("ashoka", 256, 512, [50, 90, 40], (c, W, H) => {
    const r = rng(3);
    for (let i = 0; i < 6; i++) {
      blade(c, W / 2 + (r() - 0.5) * 20, H, (r() - 0.5) * 0.55, H * (0.75 + r() * 0.2), W * 0.085, hsl(105 + r() * 15, 55 + r() * 10, 20 + r() * 9), { widest: 0.3, wavy: 2.5, curve: (r() - 0.5) * 0.12 });
    }
  }),
  /** palm frond strip: rachis along U (0 = base, 1 = tip), leaflets both sides angled toward the tip */
  palm: () => makeTex("palm", 1024, 256, [100, 125, 55], (c, W, H) => {
    const r = rng(9);
    c.save(); c.translate(0, H / 2);
    for (let x = W * 0.06; x < W * 0.985; x += 9) {
      const t = x / W;
      const L = H * 0.5 * (t < 0.15 ? 0.55 + t * 3 : 1 - (t - 0.15) * 0.7);
      for (const s of [-1, 1]) {
        // leaflet: thin blade from the rachis, ~40deg toward the tip (s = -1 upper side, +1 lower side)
        const th = 0.62 + r() * 0.22;
        blade(c, x, 0, Math.PI / 2 + s * th, L * (0.85 + r() * 0.15) / Math.sin(th + 0.3), 3.6, hsl(78 + r() * 14, 45 + r() * 15, 30 + r() * 12), { widest: 0.25, curve: 0.04 * s });
      }
    }
    c.restore();
    stem(c, [[0, H / 2], [W, H / 2]], 5, "rgba(170,160,90,1)");
  }),
  /** bougainvillea: small leaves + magenta bract clusters */
  bougain: () => makeTex("bougain", 512, 512, [90, 60, 70], (c, W, H) => {
    const r = rng(21);
    stem(c, [[W / 2, H], [W * 0.46, H * 0.5], [W * 0.55, H * 0.1]], 4, "rgba(90,80,45,1)");
    for (let i = 0; i < 12; i++) {
      const t = i / 11, y = H * (0.95 - t * 0.8), s = i % 2 ? 1 : -1;
      blade(c, W / 2, y, s * (0.7 + r() * 0.6), W * 0.17, W * 0.07, hsl(100 + r() * 14, 45, 25 + r() * 10), { round: true });
    }
    for (let k = 0; k < 6; k++) {
      const cx = W * (0.2 + r() * 0.6), cy = H * (0.06 + r() * 0.5);
      const hue = 318 + r() * 18, l = 45 + r() * 14;
      for (let b = 0; b < 3; b++) blade(c, cx, cy, (b / 3) * Math.PI * 2 + r(), W * 0.1, W * 0.06, hsl(hue, 70, l), { round: true, rib: "rgba(255,220,240,0.35)" });
      c.fillStyle = "rgba(250,240,200,1)"; c.beginPath(); c.arc(cx, cy, 3, 0, 7); c.fill();
    }
  }),
  /** fine small-leaved sprig (hedges: Duranta / Ficus) */
  fine: () => makeTex("fine", 256, 256, [60, 100, 40], (c, W, H) => {
    const r = rng(8);
    for (let i = 0; i < 26; i++) {
      blade(c, W * (0.15 + r() * 0.7), H * (0.2 + r() * 0.8), r() * 6.28, W * (0.16 + r() * 0.08), W * 0.06, hsl(95 + r() * 25, 45 + r() * 15, 24 + r() * 16), { round: true });
    }
  }),
  hedge: () => makeTex("hedge", 256, 256, [50, 90, 35], (c, W, H) => {
    const r = rng(18);
    for (let i = 0; i < 40; i++) {
      blade(c, W * (0.1 + r() * 0.8), H * (0.1 + r() * 0.85), r() * 6.28, W * (0.13 + r() * 0.06), W * 0.05, hsl(100 + r() * 22, 40 + r() * 18, 22 + r() * 16), { round: true });
    }
  }),
  /** tulsi (holy basil): small serrated leaves with a purple tinge */
  tulsi: () => makeTex("tulsi", 256, 256, [70, 90, 50], (c, W, H) => {
    const r = rng(14);
    stem(c, [[W / 2, H], [W / 2, H * 0.1]], 3, "rgba(90,60,70,1)");
    for (let i = 0; i < 14; i++) {
      const t = i / 13, s = i % 2 ? 1 : -1;
      blade(c, W / 2, H * (0.95 - t * 0.8), s * (0.9 + r() * 0.4), W * (0.24 - t * 0.08), W * 0.1, hsl(i > 11 ? 330 : 100 + r() * 15, i > 11 ? 18 : 38 + r() * 15, 26 + r() * 10), { round: true });
    }
  }),
  /**
   * monstera deliciosa (mature split-leaf): broad heart-shaped blade with a deep basal sinus, slightly
   * asymmetric pointed tip, curved lateral veins, deep pinnate splits running in from the margin between
   * the veins and rows of oval fenestrations near the midrib. Glossy deep green, paler veins.
   */
  monstera: () => makeTex("monstera", 512, 512, [34, 72, 36], (c, W, H) => {
    const r = rng(77);
    const cx = W / 2, by = H * 0.985, L = H * 0.97, wMax = W * 0.485;
    // blade half-width along the midrib (t = 0 base of the lobes, 1 tip); petiole attaches at t = 0.16
    const hwAt = (t: number) => wMax * Math.pow(Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.98)), 0.75) * (t > 0.55 ? 1 - Math.pow((t - 0.55) / 0.45, 2.2) * 0.98 : 1);
    const Y = (t: number) => by - t * L;
    const t0 = 0.16; // petiole attachment / sinus apex
    // outline: right margin up to the tip, left margin down, notch to the sinus
    c.beginPath();
    c.moveTo(cx, Y(t0));
    for (let i = 0; i <= 40; i++) { const t = 0.02 + (i / 40) * 0.98; c.lineTo(cx + hwAt(t) * (1 + 0.04 * Math.sin(t * 7)), Y(t) - (t > 0.97 ? 0 : 0)); }
    for (let i = 40; i >= 0; i--) { const t = 0.02 + (i / 40) * 0.98; c.lineTo(cx - hwAt(t) * (1 + 0.03 * Math.sin(t * 6 + 1)), Y(t)); }
    // basal lobes fold in to the sinus
    c.quadraticCurveTo(cx - wMax * 0.18, Y(0.0), cx - 4, Y(t0));
    c.closePath();
    const gr = c.createLinearGradient(cx - wMax, 0, cx + wMax, 0);
    gr.addColorStop(0, hsl(138, 48, 20)); gr.addColorStop(0.45, hsl(132, 50, 27)); gr.addColorStop(0.5, hsl(128, 46, 30)); gr.addColorStop(0.55, hsl(132, 50, 27)); gr.addColorStop(1, hsl(138, 48, 21));
    c.fillStyle = gr; c.fill();
    // gloss sheen toward the upper half
    const sh = c.createRadialGradient(cx + wMax * 0.2, Y(0.6), 10, cx, Y(0.5), wMax * 1.1);
    sh.addColorStop(0, "rgba(170,210,150,0.18)"); sh.addColorStop(1, "rgba(170,210,150,0)");
    c.globalCompositeOperation = "source-atop"; c.fillStyle = sh; c.fillRect(0, 0, W, H);
    // lateral veins: from the midrib, sweeping outward and toward the tip
    const veins: { s: number; t: number; m: [number, number]; q: [number, number]; e: [number, number] }[] = [];
    for (const s of [-1, 1]) {
      const n = 7;
      for (let i = 0; i < n; i++) {
        const t = t0 + 0.02 + (i / (n - 1)) * 0.68 + (r() - 0.5) * 0.02;
        const te = Math.min(0.97, t + 0.13 + i * 0.012);
        const ex = cx + s * hwAt(te) * 1.08, ey = Y(te);
        veins.push({ s, t, m: [cx, Y(t)], q: [cx + s * hwAt(t) * 0.45, Y(t + 0.03)], e: [ex, ey] });
      }
    }
    const at = (v: (typeof veins)[number], u: number): [number, number] => {
      const a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, d = u * u;
      return [a * v.m[0] + b * v.q[0] + d * v.e[0], a * v.m[1] + b * v.q[1] + d * v.e[1]];
    };
    c.globalCompositeOperation = "source-atop";
    for (const v of veins) {
      c.strokeStyle = "rgba(160,205,120,0.38)"; c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(...v.m); c.quadraticCurveTo(...v.q, ...v.e); c.stroke();
    }
    c.strokeStyle = "rgba(185,220,140,0.55)"; c.lineWidth = 5;
    c.beginPath(); c.moveTo(cx, Y(t0)); c.quadraticCurveTo(cx + 4, Y(0.6), cx + wMax * 0.04, Y(0.98)); c.stroke();
    // splits (between neighbouring veins, from beyond the margin in toward the midrib) and fenestrations
    c.globalCompositeOperation = "destination-out";
    c.fillStyle = "#000";
    for (const s of [-1, 1]) {
      const vs = veins.filter((v) => v.s === s);
      for (let i = 0; i < vs.length - 1; i++) {
        const A = vs[i], B = vs[i + 1];
        const mid = (u: number): [number, number] => { const p = at(A, u), q = at(B, u); return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; };
        const gap = (u: number) => { const p = at(A, u), q = at(B, u); return Math.hypot(p[0] - q[0], p[1] - q[1]); };
        // the lowest gaps and the tip stay whole on some leaves; most are split
        const deep = i < 1 ? 0.62 : 0.32 + r() * 0.22;
        const pts: [number, number][] = [];
        const N = 10;
        for (let k = 0; k <= N; k++) { const u = deep + ((1.15 - deep) * k) / N; pts.push(mid(u)); }
        const wid = (k: number) => 1.6 + (k / N) * (k / N) * gap(1) * 0.22;
        c.beginPath();
        pts.forEach((p, k) => { const nx = (pts[Math.min(N, k + 1)][1] - pts[Math.max(0, k - 1)][1]), ny = -(pts[Math.min(N, k + 1)][0] - pts[Math.max(0, k - 1)][0]); const l = Math.hypot(nx, ny) || 1; const x = p[0] + (nx / l) * wid(k), y = p[1] + (ny / l) * wid(k); if (k) c.lineTo(x, y); else c.moveTo(x, y); });
        for (let k = N; k >= 0; k--) { const p = pts[k]; const nx = (pts[Math.min(N, k + 1)][1] - pts[Math.max(0, k - 1)][1]), ny = -(pts[Math.min(N, k + 1)][0] - pts[Math.max(0, k - 1)][0]); const l = Math.hypot(nx, ny) || 1; c.lineTo(p[0] - (nx / l) * wid(k), p[1] - (ny / l) * wid(k)); }
        c.closePath(); c.fill();
        // fenestrations: one or two oval holes nearer the midrib, elongated along the veins
        for (const u of deep > 0.45 ? [0.22, 0.42] : [0.18]) {
          if (r() < 0.15) continue;
          const p = mid(u), q = mid(u + 0.06), g = gap(u);
          c.beginPath();
          c.ellipse(p[0], p[1], Math.max(4, Math.hypot(q[0] - p[0], q[1] - p[1]) * 1.6), Math.max(2.5, g * 0.2), Math.atan2(q[1] - p[1], q[0] - p[0]), 0, Math.PI * 2);
          c.fill();
        }
      }
    }
    c.globalCompositeOperation = "source-over";
  }),
  /** sansevieria blade: dark green with pale cross-bands and golden margins (opaque; geometry gives the outline) */
  snake: () => makeTex("snake", 128, 512, [40, 70, 35], (c, W, H) => {
    const r = rng(4);
    c.fillStyle = hsl(120, 35, 18); c.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 7 + r() * 9) {
      c.strokeStyle = hsl(95, 25, 32 + r() * 10, 0.7); c.lineWidth = 2 + r() * 3;
      c.beginPath(); c.moveTo(0, y);
      for (let x = 0; x <= W; x += 16) c.lineTo(x, y + Math.sin(x * 0.08 + y) * 4);
      c.stroke();
    }
    const g = c.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, "rgba(214,190,80,1)"); g.addColorStop(0.1, "rgba(214,190,80,0)"); g.addColorStop(0.9, "rgba(214,190,80,0)"); g.addColorStop(1, "rgba(214,190,80,1)");
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  }, true),
};

export const leafTexture = (k: LeafKind) => TEX[k]();

/* ------------------------------------------------------------------ materials */
const matCache = new Map<string, THREE.MeshStandardMaterial>();
const NORMAL_NO_FLIP = THREE.ShaderChunk.normal_fragment_begin.replace("normal *= faceDirection;", "");

/**
 * Leaves are thin: light from behind glows through them (yellow-green), so a backlit canopy reads green and
 * alive instead of going near-black. Transmission from the key (the first directional light = sun / moon):
 * a wrap term for light arriving from behind the leaf plus a forward-scatter lobe when the camera looks
 * towards the sun, and a small floor of sky light so the deepest canopy never drops to black.
 */
const LEAF_TRANSLUCENCY = /* glsl */ `
  {
    vec3 tint = diffuseColor.rgb * vec3( 1.0, 1.12, 0.62 );
  #if NUM_DIR_LIGHTS > 0
    vec3 Ls = directionalLights[ 0 ].direction;
    vec3 toCam = normalize( vViewPosition );
    float behind = saturate( dot( -normal, Ls ) * 0.7 + 0.3 );
    float fwd = pow( saturate( dot( -toCam, Ls ) ), 4.0 );
    reflectedLight.indirectDiffuse += directionalLights[ 0 ].color * tint * ( 0.14 * behind + 0.4 * fwd * behind );
  #endif
    reflectedLight.indirectDiffuse = max( reflectedLight.indirectDiffuse, tint * 0.1 );
  }`;

/**
 * Foliage material: library "leaf.green" + our leaf texture. `wind` = sway amplitude per metre of height
 * (0 for indoor plants). Normals are not flipped on back faces so canopies light like volumes.
 */
export function foliage(kind: LeafKind, wind = 0.006, opts: { rough?: number; alphaTest?: number; bentNormals?: boolean } = {}) {
  const key = `${kind}|${wind}|${opts.rough ?? ""}|${opts.alphaTest ?? ""}|${opts.bentNormals ?? true}`;
  let m = matCache.get(key);
  if (m) return m;
  const base = (M("leaf.green") as THREE.MeshStandardMaterial).clone();
  base.userData = { derivedFrom: "leaf.green" };
  base.map = leafTexture(kind);
  base.color = new THREE.Color("#ffffff");
  base.normalMap = null; base.roughnessMap = null; base.aoMap = null; base.metalnessMap = null; base.bumpMap = null;
  base.metalness = 0;
  base.roughness = opts.rough ?? 0.78;
  base.transparent = false; base.opacity = 1; base.depthWrite = true;
  base.alphaTest = kind === "snake" ? 0 : opts.alphaTest ?? 0.42;
  base.side = THREE.DoubleSide;
  base.vertexColors = true;
  base.userData.wind = wind > 0;
  base.userData.foliage = kind;
  const bent = opts.bentNormals ?? true;
  base.onBeforeCompile = (sh) => {
    if (wind > 0) {
      sh.uniforms.uWindT = WIND.time;
      sh.uniforms.uWindA = WIND.amp;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uWindT;\nuniform float uWindA;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
          {
            float hh = max(0.0, transformed.y - 0.25) * ${wind.toFixed(4)} * uWindA;
            float ph = dot(transformed.xz, vec2(1.7, 1.3));
            transformed.x += hh * (sin(uWindT * 1.25 + ph * 0.35) * 0.8 + sin(uWindT * 3.1 + ph * 2.0) * 0.25);
            transformed.z += hh * (sin(uWindT * 1.05 + ph * 0.45 + 1.3) * 0.5 + cos(uWindT * 2.6 + ph * 1.7) * 0.2);
            transformed.y += hh * 0.25 * sin(uWindT * 3.7 + ph * 3.0);
          }`);
    }
    if (bent) sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_begin>", NORMAL_NO_FLIP);
    sh.fragmentShader = sh.fragmentShader.replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
      ${LEAF_TRANSLUCENCY}`);
  };
  base.customProgramCacheKey = () => `foliage|${wind.toFixed(4)}|${bent}|tl`;
  m = base;
  matCache.set(key, m);
  return m;
}

/* ------------------------------------------------------------------ leaf cards */
export interface Card {
  /** base of the card (where the leaf attaches) */
  p: THREE.Vector3;
  /** direction the leaf grows (card +V) */
  up: THREE.Vector3;
  /** a vector roughly across the card (re-orthogonalised) */
  across: THREE.Vector3;
  w: number;
  h: number;
  /** linear multiplier colour */
  col: THREE.Color;
  /** fold along the midrib (0 = flat), as a fraction of width */
  fold?: number;
}

/**
 * Bake cards into one indexed geometry: 4 or 6 vertices per card, vertex colours, and normals bent
 * toward `centre` -> vertex (so a canopy shades like a soft volume rather than flat speckle).
 */
export function cardsGeometry(cards: Card[], centre: THREE.Vector3 | null, bend = 0.55, centreScale = new THREE.Vector3(1, 1, 1)) {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
  const a = new THREE.Vector3(), n = new THREE.Vector3(), o = new THREE.Vector3(), v = new THREE.Vector3(), u = new THREE.Vector3();
  for (const c of cards) {
    u.copy(c.up).normalize();
    a.copy(c.across).addScaledVector(u, -c.across.dot(u)).normalize();
    n.crossVectors(a, u).normalize();
    const fold = c.fold ?? 0;
    const base = pos.length / 3;
    // columns: left edge, (midrib), right edge
    const cols = fold > 0 ? [-0.5, 0, 0.5] : [-0.5, 0.5];
    for (const row of [0, 1]) {
      for (const cx of cols) {
        v.copy(c.p).addScaledVector(a, cx * c.w).addScaledVector(u, row * c.h);
        if (fold > 0) v.addScaledVector(n, (0.5 - Math.abs(cx)) * c.w * fold);
        pos.push(v.x, v.y, v.z);
        uv.push(cx + 0.5, row);
        let nn = n;
        if (centre) {
          o.copy(v).sub(centre).divide(centreScale).normalize();
          // face toward the outside of the canopy
          const s = n.dot(o) < 0 ? -1 : 1;
          o.lerp(n.clone().multiplyScalar(s), 1 - bend).normalize();
          nn = o;
        }
        nor.push(nn.x, nn.y, nn.z);
        col.push(c.col.r, c.col.g, c.col.b);
      }
    }
    const k = cols.length;
    for (let i = 0; i < k - 1; i++) {
      const b0 = base + i, b1 = base + i + 1, t0 = base + k + i, t1 = base + k + i + 1;
      idx.push(b0, b1, t1, b0, t1, t0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

/** colour jitter around white: lightness * (lo..hi), slight hue warm/cool shift */
export function leafTint(r: () => number, lo = 0.78, hi = 1.12, warm = 0.06) {
  const l = lo + (hi - lo) * r();
  const w = (r() - 0.5) * 2 * warm;
  return new THREE.Color(l * (1 + w), l, l * (1 - w * 1.4));
}

/** a random unit vector (uniform on the sphere) */
export function randDir(r: () => number, out = new THREE.Vector3()) {
  const z = r() * 2 - 1, t = r() * Math.PI * 2, s = Math.sqrt(1 - z * z);
  return out.set(s * Math.cos(t), z, s * Math.sin(t));
}

/**
 * A clump of cards filling an ellipsoid (centre c, radii rad): cards sit near the shell, point outward
 * (with droop), and are darker inside (fake occlusion).
 */
export function clump(cards: Card[], r: () => number, c: THREE.Vector3, rad: THREE.Vector3, n: number, size: [number, number], o: { droop?: number; shell?: number; inner?: number; lo?: number; hi?: number; fold?: number; upBias?: number } = {}) {
  const droop = o.droop ?? 0.3, shell = o.shell ?? 0.55;
  const d = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    randDir(r, d);
    if (o.upBias) d.y = Math.abs(d.y) * o.upBias + d.y * (1 - o.upBias);
    d.normalize();
    const rr = shell + (1 - shell) * Math.cbrt(r());
    const p = new THREE.Vector3(c.x + d.x * rad.x * rr, c.y + d.y * rad.y * rr, c.z + d.z * rad.z * rr);
    const up = d.clone().add(new THREE.Vector3((r() - 0.5) * 0.8, -droop + (r() - 0.5) * 0.6, (r() - 0.5) * 0.8)).normalize();
    const across = randDir(r, new THREE.Vector3());
    const sz = 0.75 + r() * 0.5;
    const t = leafTint(r, o.lo ?? 0.72, o.hi ?? 1.1);
    // inside = darker
    t.multiplyScalar((o.inner ?? 0.55) + (1 - (o.inner ?? 0.55)) * rr);
    // slightly lighter on top (sky light)
    t.multiplyScalar(1 + Math.max(0, d.y) * 0.12);
    cards.push({ p, up, across, w: size[0] * sz, h: size[1] * sz, col: t, fold: o.fold ?? 0.12 });
  }
}

/* ------------------------------------------------------------------ branches */
/**
 * Tapered tube along a Catmull-Rom path, radius r0 -> r1. UVs: U around in metres (circumference),
 * V along length in metres, so the bark texture is real-scale.
 */
export function branchGeo(key: string, pts: THREE.Vector3[], r0: number, r1: number, radial = 8, segPerM = 6, rings?: { every: number; amp: number }) {
  return cachedGeo(`br|${key}`, () => {
    const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
    const len = curve.getLength();
    const segs = Math.max(3, Math.min(48, Math.round(len * segPerM)));
    const frames = curve.computeFrenetFrames(segs, false);
    const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
    const P = new THREE.Vector3(), N = new THREE.Vector3();
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      curve.getPointAt(t, P);
      let rad = r0 + (r1 - r0) * Math.pow(t, 0.8);
      if (rings) rad *= 1 + rings.amp * Math.pow(Math.abs(Math.sin((t * len / rings.every) * Math.PI)), 6);
      for (let j = 0; j <= radial; j++) {
        const ang = (j / radial) * Math.PI * 2;
        N.copy(frames.normals[i]).multiplyScalar(Math.cos(ang)).addScaledVector(frames.binormals[i], Math.sin(ang)).normalize();
        pos.push(P.x + N.x * rad, P.y + N.y * rad, P.z + N.z * rad);
        nor.push(N.x, N.y, N.z);
        uv.push((j / radial) * Math.PI * 2 * Math.max(rad, 0.05), t * len);
      }
    }
    for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j, b = a + radial + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  });
}

/**
 * Ribbon along a path (palm fronds, snake-plant blades): width profile w(t), optional V-fold along the
 * centre. UVs 0..1 (U along the path, V across) to map a single leaf texture.
 */
export function ribbonGeo(pts: THREE.Vector3[], side: THREE.Vector3, width: (t: number) => number, segs = 16, fold = 0, twist = 0, uAlong = true) {
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  const P = new THREE.Vector3(), T = new THREE.Vector3(), S = new THREE.Vector3(), N = new THREE.Vector3(), V = new THREE.Vector3();
  const cols = fold ? [-1, 0, 1] : [-1, 1];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, P); curve.getTangentAt(t, T);
    S.copy(side).addScaledVector(T, -side.dot(T)).normalize();
    if (twist) S.applyAxisAngle(T, twist * t);
    N.crossVectors(T, S).normalize();
    const w = width(t);
    for (const cx of cols) {
      V.copy(P).addScaledVector(S, cx * w * 0.5).addScaledVector(N, (1 - Math.abs(cx)) * w * fold);
      pos.push(V.x, V.y, V.z);
      nor.push(N.x, N.y, N.z);
      if (uAlong) uv.push(t, (cx + 1) / 2); else uv.push((cx + 1) / 2, t);
    }
  }
  const k = cols.length;
  for (let i = 0; i < segs; i++) for (let j = 0; j < k - 1; j++) {
    const a = i * k + j, b = a + k;
    idx.push(a, a + 1, b + 1, a, b + 1, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** add a constant vertex colour (merging with leaf cards needs the same attributes) */
export function withColor(g: THREE.BufferGeometry, c: THREE.Color) {
  const n = g.getAttribute("position").count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return g;
}
