/**
 * GLB assets in the object library: the optimised CC0 Meshy models in public/models/meshy
 * (scripts/optimize-meshy.mjs: metres, front +Z, origin floor centre, WebP textures, quantised +
 * EXT_meshopt_compression geometry). See public/models/meshy/manifest.json and CREDITS.md.
 *
 * Contract with the library (lib/scene/library.ts): build() must stay synchronous. So:
 *   - each file is fetched and parsed ONCE (cached promise); every placed copy is a clone of the parsed
 *     template, which shares its geometry and materials (no per-instance re-parse or upload);
 *   - until the file has loaded, build() returns a Group holding a lightweight proxy (the closest
 *     procedural item, fitted to the same footprint), so placement, wall checks and picking work at once;
 *     when the file arrives the proxy is swapped for the model in every live copy and listeners
 *     (the r3f canvases) re-render and re-bake shadows, so it appears without any interaction;
 *   - once loaded, build() returns the model directly.
 * Loader code (GLTFLoader + MeshoptDecoder from three/examples) is imported lazily on first use, so it is
 * never part of server rendering or the first page bundle.
 *
 * Materials are tuned per asset (`GlbTune`) to sit with the procedural library materials: sane roughness,
 * envMapIntensity 1 like ours, fabric sheen, and an optional "de-bake" that compresses the shading and
 * highlights some generated textures carry in their colour map (the manifest notes flag these).
 */
import * as THREE from "three";

export interface GlbTune {
  /** roughness factor (multiplies the roughness map when the asset has one) */
  rough?: number;
  /** metalness factor (multiplies the metalness map when the asset has one) */
  metal?: number;
  /** envMapIntensity (library materials use 1) */
  env?: number;
  /**
   * De-bake: compress the colour map's luminance toward its mean (1 = untouched, 0.6 = 40 % flatter)
   * and cap baked highlights at `clip` x the mean. Hue and saturation are kept.
   */
  flatten?: number;
  clip?: number;
  /** overall albedo multiplier (calibrate to the library's albedo ranges) */
  gain?: number;
  /** colour multiplier on the base colour (e.g. a warm white so baked pure-white linen reads warm) */
  mul?: string;
  /**
   * Colour calibration for single-material assets: `sat` scales saturation; `deepen` darkens strongly
   * coloured texels (e.g. orange-looking wood becomes a teak mid-brown) while whites and greys
   * (linen, pillows) stay as they are.
   */
  sat?: number;
  deepen?: number;
  /** fabric sheen colour (MeshPhysicalMaterial), as on the library's linen and velvet */
  sheen?: string;
  sheenRough?: number;
  /** the object colour picker may recolour this asset (furniture); plants and brass keep their texture */
  tintable?: boolean;
}

export interface GlbSpec {
  /** file name under /models/meshy/ */
  file: string;
  /** target footprint [w (x), d (z), h] in metres: the model is uniformly scaled to it */
  size: [number, number, number];
  /** extra turn about +Y (radians) applied before fitting so the front faces +Z */
  rotY?: number;
  tune?: GlbTune;
  /**
   * extra procedural parts in item space (metres, floor centre origin), added to the model once: e.g. the
   * lit wicks on the brass lamp. Their materials are never tinted.
   */
  deco?: () => THREE.Object3D;
}

interface Template {
  root: THREE.Group;
  /** linear mean colour of the base colour map (for tinting) */
  mean: THREE.Color;
  /** tinted material variants, keyed by hex */
  tints: Map<string, THREE.Material[]>;
  base: THREE.Material[];
}

const BASE_URL = "/models/meshy/";
const templates = new Map<string, Template>();
const loading = new Map<string, Promise<Template | null>>();
const failed = new Set<string>();
/** live roots still showing a proxy, per file */
const waiting = new Map<string, Set<THREE.Group>>();
const listeners = new Set<() => void>();
let version = 0;
let pending = 0;

function publish() {
  version++;
  if (typeof window !== "undefined") {
    (window as unknown as { __maplyModels?: object }).__maplyModels = { pending, loaded: [...templates.keys()], failed: [...failed], version };
  }
  listeners.forEach((l) => l());
}

/** subscribe to model arrivals (canvases invalidate and re-bake shadows) */
export function onGlbChange(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; }
/** bumps whenever a model arrives or fails (useSyncExternalStore snapshot) */
export const glbVersion = () => version;
export const glbLoaded = (file: string) => templates.has(file);

/** resolves when no model is loading (or after `timeoutMs`): stills wait on it so they never show proxies */
export function whenGlbReady(timeoutMs = 10000): Promise<void> {
  if (pending === 0) return Promise.resolve();
  return new Promise((res) => {
    const t = setTimeout(done, timeoutMs);
    const off = onGlbChange(() => { if (pending === 0) done(); });
    function done() { clearTimeout(t); off(); res(); }
  });
}

/**
 * Warm-up before a model is swapped in: a canvas registers a function that compiles the template's shaders
 * and uploads its textures (renderer.compileAsync + initTexture) so the swap does not stall a frame
 * (the tour's intro flight runs at the same time). Swaps wait for it, bounded by WARM_MS.
 */
type Warmer = (root: THREE.Object3D, file: string) => Promise<void>;
const warmers = new Set<Warmer>();
const WARM_MS = 4000;
export function registerGlbWarmer(w: Warmer) { warmers.add(w); return () => { warmers.delete(w); }; }
function warm(t: Template, file: string): Promise<void> {
  if (!warmers.size) return Promise.resolve();
  const all = Promise.all([...warmers].map((w) => w(t.root, file).catch(() => undefined))).then(() => undefined);
  return Promise.race([all, new Promise<void>((res) => setTimeout(res, WARM_MS))]);
}

/** estimated GPU memory of the loaded models' textures (RGBA8 + mips), MB: for the dev stats / budget */
export function glbTextureMB(): number {
  const seen = new Set<THREE.Texture>();
  let bytes = 0;
  for (const t of templates.values()) {
    eachMesh(t.root, (me) => {
      const m = me.material as THREE.MeshStandardMaterial;
      for (const tex of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap, m.aoMap, m.emissiveMap]) {
        if (!tex || seen.has(tex)) continue;
        seen.add(tex);
        const img = tex.image as { width?: number; height?: number } | undefined;
        bytes += (img?.width ?? 0) * (img?.height ?? 0) * 4 * 1.33;
      }
    });
  }
  return bytes / (1024 * 1024);
}

/* ------------------------------------------------------------------ loading */
type Loader = { loadAsync: (url: string) => Promise<{ scene: THREE.Group }> };
let loaderP: Promise<Loader> | null = null;
function loader(): Promise<Loader> {
  if (!loaderP) {
    loaderP = Promise.all([
      import("three/examples/jsm/loaders/GLTFLoader.js"),
      import("three/examples/jsm/libs/meshopt_decoder.module.js"),
    ]).then(async ([{ GLTFLoader }, { MeshoptDecoder }]) => {
      await MeshoptDecoder.ready;
      const l = new GLTFLoader();
      l.setMeshoptDecoder(MeshoptDecoder);
      return l as unknown as Loader;
    });
  }
  return loaderP;
}

/** start loading a model (idempotent). Resolves with null on failure (the proxy then stays). */
export function preloadGlb(spec: GlbSpec): Promise<Template | null> {
  const key = spec.file;
  const have = templates.get(key);
  if (have) return Promise.resolve(have);
  let p = loading.get(key);
  if (p) return p;
  if (typeof window === "undefined") return Promise.resolve(null);
  pending++;
  // build() can run during a React render: notify subscribers after it, never inside it
  queueMicrotask(publish);
  p = loader()
    .then((l) => l.loadAsync(BASE_URL + spec.file))
    .then(async (gltf) => {
      const t = makeTemplate(gltf.scene, spec);
      await warm(t, spec.file);
      templates.set(key, t);
      return t;
    })
    .catch((e) => {
      failed.add(key);
      console.warn(`[maply] model ${spec.file} failed to load; keeping the procedural stand-in`, e);
      return null;
    })
    .then((t) => {
      pending--;
      const roots = waiting.get(key);
      waiting.delete(key);
      if (t && roots) for (const r of roots) swapIn(r, t);
      publish();
      return t;
    });
  loading.set(key, p);
  return p;
}

/* ------------------------------------------------------------------ template */
const LUM = new THREE.Vector3(0.2126, 0.7152, 0.0722);

/** mean linear colour of a texture image (16 x 16 downscale); white when unreadable */
function imageMean(tex: THREE.Texture | null): THREE.Color {
  const out = new THREE.Color(1, 1, 1);
  try {
    const img = tex?.image as (CanvasImageSource & { width: number; height: number }) | undefined;
    if (!img || !img.width || typeof document === "undefined") return out;
    const cv = document.createElement("canvas");
    cv.width = cv.height = 16;
    const cx = cv.getContext("2d", { willReadFrequently: true });
    if (!cx) return out;
    cx.drawImage(img, 0, 0, 16, 16);
    const d = cx.getImageData(0, 0, 16, 16).data;
    const acc = new THREE.Color(0, 0, 0), c = new THREE.Color();
    let n = 0;
    for (let i = 0; i < 256; i++) {
      if (d[i * 4 + 3] < 8) continue;
      c.setRGB(d[i * 4] / 255, d[i * 4 + 1] / 255, d[i * 4 + 2] / 255, THREE.SRGBColorSpace);
      acc.r += c.r; acc.g += c.g; acc.b += c.b; n++;
    }
    if (n) out.setRGB(acc.r / n, acc.g / n, acc.b / n);
  } catch { /* tainted / unsupported: neutral */ }
  return out;
}

/** de-bake + gain on the colour map, in the shader (one program per setting, shared by all copies) */
function shade(m: THREE.MeshStandardMaterial, tune: GlbTune, meanLum: number) {
  const flat = tune.flatten ?? 1, clip = tune.clip ?? 99, gain = tune.gain ?? 1, sat = tune.sat ?? 1, deepen = tune.deepen ?? 0;
  if (flat === 1 && clip >= 99 && gain === 1 && sat === 1 && deepen === 0) return;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDebake = { value: new THREE.Vector4(meanLum, flat, clip, gain) };
    sh.uniforms.uGrade = { value: new THREE.Vector2(sat, deepen) };
    sh.fragmentShader = sh.fragmentShader
      .replace("void main() {", "uniform vec4 uDebake;\nuniform vec2 uGrade;\nvoid main() {")
      .replace(
        "#include <map_fragment>",
        `#ifdef USE_MAP
          vec4 sampledDiffuseColor = texture2D( map, vMapUv );
          float mlL = dot( sampledDiffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
          float mlT = min( uDebake.x + ( mlL - uDebake.x ) * uDebake.y, uDebake.x * uDebake.z );
          sampledDiffuseColor.rgb *= uDebake.w * max( mlT, 0.0 ) / max( mlL, 1e-4 );
          float mlC = max( sampledDiffuseColor.r, max( sampledDiffuseColor.g, sampledDiffuseColor.b ) ) - min( sampledDiffuseColor.r, min( sampledDiffuseColor.g, sampledDiffuseColor.b ) );
          float mlY = dot( sampledDiffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
          sampledDiffuseColor.rgb = mix( vec3( mlY ), sampledDiffuseColor.rgb, uGrade.x ) * ( 1.0 - uGrade.y * smoothstep( 0.03, 0.3, mlC ) );
          diffuseColor *= sampledDiffuseColor;
        #endif`,
      );
  };
  m.customProgramCacheKey = () => "maply-glb-grade";
}

function tuneMaterial(src: THREE.Material, tune: GlbTune, meanLum: number): THREE.Material {
  const s = src as THREE.MeshStandardMaterial;
  if (!s.isMeshStandardMaterial) return src;
  let m: THREE.MeshStandardMaterial = s;
  if (tune.sheen) {
    // library fabrics are physical with sheen: match them (soft grazing highlight instead of plastic)
    const p = new THREE.MeshPhysicalMaterial({
      color: s.color, map: s.map, normalMap: s.normalMap, normalScale: s.normalScale,
      roughnessMap: s.roughnessMap, metalnessMap: s.metalnessMap, aoMap: s.aoMap,
      roughness: s.roughness, metalness: s.metalness, side: s.side, name: s.name,
    });
    p.sheen = 1;
    p.sheenColor.set(tune.sheen);
    p.sheenRoughness = tune.sheenRough ?? 0.7;
    m = p;
  }
  if (tune.mul) m.color.multiply(new THREE.Color(tune.mul));
  if (tune.rough !== undefined) m.roughness = tune.rough;
  if (tune.metal !== undefined) m.metalness = tune.metal;
  m.envMapIntensity = tune.env ?? 1;
  m.emissiveMap = null;
  m.emissive.set(0x000000);
  for (const t of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap]) if (t) t.anisotropy = 4;
  if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
  m.userData.glb = true;
  shade(m, tune, meanLum);
  m.needsUpdate = true;
  return m;
}

function eachMesh(root: THREE.Object3D, fn: (m: THREE.Mesh) => void) {
  root.traverse((o) => { const me = o as THREE.Mesh; if (me.isMesh) fn(me); });
}

function makeTemplate(scene: THREE.Group, spec: GlbSpec): Template {
  const tune = spec.tune ?? {};
  // orientation + uniform fit to the library footprint, origin at the floor centre
  const turn = new THREE.Group();
  turn.rotation.y = spec.rotY ?? 0;
  turn.add(scene);
  turn.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(turn);
  const sz = box.getSize(new THREE.Vector3());
  const [w, d, h] = spec.size;
  const ratios = [w / Math.max(sz.x, 1e-3), d / Math.max(sz.z, 1e-3), h / Math.max(sz.y, 1e-3)];
  const k = Math.cbrt(ratios[0] * ratios[1] * ratios[2]);
  const fit = new THREE.Group();
  fit.scale.setScalar(k);
  const c = box.getCenter(new THREE.Vector3());
  fit.position.set(-c.x * k, -box.min.y * k, -c.z * k);
  fit.add(turn);
  const root = new THREE.Group();
  root.add(fit);
  root.name = `glb:${spec.file}`;

  let mean = new THREE.Color(1, 1, 1);
  const base: THREE.Material[] = [];
  const seen = new Map<THREE.Material, THREE.Material>();
  eachMesh(root, (me) => {
    const src = me.material as THREE.Material;
    let m = seen.get(src);
    if (!m) {
      const map = (src as THREE.MeshStandardMaterial).map ?? null;
      if (!base.length) mean = imageMean(map);
      m = tuneMaterial(src, tune, new THREE.Vector3(mean.r, mean.g, mean.b).dot(LUM));
      seen.set(src, m);
      base.push(m);
    }
    me.material = m;
    me.castShadow = true;
    me.receiveShadow = true;
    // shared, finished geometry: the studio pipeline (applyMetricUV / mergeStatic / dispose) leaves it alone
    me.userData.metricUV = true;
    me.userData.noMerge = true;
    me.userData.libShared = true;
    me.geometry.computeBoundingSphere();
  });
  if (spec.deco) {
    const d = spec.deco();
    d.traverse((o) => { o.userData.metricUV = true; o.userData.noMerge = true; o.userData.libShared = true; });
    root.add(d);
  }
  root.updateMatrixWorld(true);
  return { root, mean, tints: new Map(), base };
}

/** material set for a tint (cached: every copy of that colour shares it) */
function materialsFor(t: Template, tint: string | null, tune: GlbTune): THREE.Material[] {
  if (!tint) return t.base;
  let mats = t.tints.get(tint);
  if (!mats) {
    const target = new THREE.Color(tint);
    // divide by the map's mean (and the shader gain) so the surface averages to the chosen colour, keeping
    // the texture detail
    const g = tune.gain ?? 1;
    const col = new THREE.Color(
      Math.min(4, target.r / Math.max(t.mean.r * g, 0.02)),
      Math.min(4, target.g / Math.max(t.mean.g * g, 0.02)),
      Math.min(4, target.b / Math.max(t.mean.b * g, 0.02)),
    );
    const meanLum = new THREE.Vector3(t.mean.r, t.mean.g, t.mean.b).dot(LUM);
    mats = t.base.map((b) => {
      const m = (b as THREE.MeshStandardMaterial).clone();
      m.color.copy(col);
      m.userData = { ...b.userData, tint };
      shade(m, tune, meanLum);
      return m;
    });
    t.tints.set(tint, mats);
  }
  return mats;
}

/** a clone of the template (shared geometry + materials) */
function instance(t: Template, tint: string | null, tune: GlbTune): THREE.Group {
  const g = t.root.clone(true);
  const mats = materialsFor(t, tint, tune);
  if (mats !== t.base) {
    const swap = new Map(t.base.map((b, i) => [b, mats[i]]));
    eachMesh(g, (me) => { me.material = swap.get(me.material as THREE.Material) ?? me.material; });
  }
  g.userData.glbModel = true;
  return g;
}

function swapIn(root: THREE.Group, t: Template) {
  const proxy = root.children.find((c) => c.userData.glbProxy);
  if (proxy) root.remove(proxy);
  root.add(instance(t, (root.userData.glbTint as string | null) ?? null, (root.userData.glbTune as GlbTune) ?? {}));
  root.userData.glbReady = true;
}

/**
 * A placed copy: the model when loaded, else `proxy()` (wrapped and flagged) that is swapped for the
 * model on arrival. `tint` = hex for a recoloured copy (tintable assets only) or null.
 */
export function glbObject(spec: GlbSpec, tint: string | null, proxy: () => THREE.Object3D): THREE.Group {
  const tune = spec.tune ?? {};
  const tt = tune.tintable ? tint : null;
  const root = new THREE.Group();
  root.userData.glbFile = spec.file;
  root.userData.glbTint = tt;
  root.userData.glbTune = tune;
  const t = templates.get(spec.file);
  if (t) {
    root.add(instance(t, tt, tune));
    root.userData.glbReady = true;
    return root;
  }
  const p = proxy();
  p.userData.glbProxy = true;
  p.traverse((o) => { o.userData.noMerge = true; });
  root.add(p);
  if (!failed.has(spec.file) && typeof window !== "undefined") {
    let set = waiting.get(spec.file);
    if (!set) { set = new Set(); waiting.set(spec.file, set); }
    set.add(root);
    void preloadGlb(spec);
  }
  return root;
}

/** stand-in that fills the footprint: `inner` scaled (non-uniformly) from its own size to `size` */
export function fitProxy(inner: THREE.Object3D, from: [number, number, number], size: [number, number, number]): THREE.Group {
  const g = new THREE.Group();
  inner.scale.set(size[0] / from[0], size[2] / from[2], size[1] / from[1]);
  g.add(inner);
  return g;
}
