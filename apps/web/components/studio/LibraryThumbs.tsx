"use client";
/**
 * Library thumbnails (spec §6): each item is rendered ONCE offscreen with the studio's Standard look
 * (neutral tone mapping, soft key light, image-based fill, contact shadow) on a transparent background,
 * cached as a small data URL (memory + localStorage, versioned) and shown in the Library grid. SVG glyphs
 * stay as the fallback while thumbnails are generated (one per idle slice, requested tiles first).
 * Items with a detailed GLB model wait for it (fetched once, shared with the canvas), and only when their tile is
 * on screen (showGlbTile, from the Library panel): opening the Studio never downloads models the scene does not
 * use just for thumbnails, and once rendered the tile is cached like the others. On the Lite tier those
 * tiles show the procedural stand-in that Lite places (own cache key, nothing is fetched). If a model fails
 * to load, its tile shows the stand-in for this session only (not persisted), so it is retried next visit.
 */
import { useEffect, useMemo, useSyncExternalStore } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { LIBRARY, libById } from "@/lib/scene/library";
import { setWind, windOn } from "@/lib/scene/vegetation/wind";
import { glbLoaded, preloadGlb } from "@/lib/scene/models/glb";

const VERSION = "lt5";
const STORE_KEY = `maply.libthumbs.${VERSION}`;
const PX = 168;

const cache = new Map<string, string>();
const listeners = new Set<() => void>();
let version = 0;
let loaded = false;
/** cache keys: the item id, or `<id>~p` for a GLB item's procedural stand-in (Lite) */
const queue: string[] = [];
/** tiles rendered from a stand-in because the model failed: memory only, never persisted */
const volatile = new Set<string>();
let busy = false;
const PROC = "~p";
const keyOf = (id: string, lite: boolean) => (lite && libById(id)?.glb ? id + PROC : id);
/** GLB items whose tile has been on screen: their model may be fetched for the thumbnail */
const wantGlb = new Set<string>();
/** a thumbnail that would need a model download nobody asked for yet */
const waitsForTile = (k: string) => {
  const spec = k.endsWith(PROC) ? undefined : libById(k)?.glb;
  return !!spec && !glbLoaded(spec.file) && !wantGlb.has(k);
};

interface Rig { renderer: THREE.WebGLRenderer; scene: THREE.Scene; cam: THREE.PerspectiveCamera; key: THREE.DirectionalLight; ground: THREE.Mesh; holder: THREE.Group }
let rig: Rig | null = null;
let idleTimer: ReturnType<typeof setTimeout> | null = null;

function emit() { version++; listeners.forEach((l) => l()); }

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) for (const [k, v] of Object.entries(JSON.parse(raw) as Record<string, string>)) cache.set(k, v);
    // drop older versions
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith("maply.libthumbs.") && k !== STORE_KEY) localStorage.removeItem(k);
    }
  } catch { /* private mode / quota: memory cache only */ }
}
function persist() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(Object.fromEntries([...cache].filter(([k]) => !volatile.has(k))))); } catch { /* quota: keep in memory */ }
}

function makeRig(): Rig | null {
  try {
    const canvas = document.createElement("canvas");
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true, powerPreference: "low-power" });
    renderer.setPixelRatio(1);
    renderer.setSize(PX, PX, false);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    const scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.75;
    pm.dispose();
    scene.add(new THREE.HemisphereLight("#FFFFFF", "#C9BFAE", 0.6));
    const key = new THREE.DirectionalLight("#FFF4E4", 2.2);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.radius = 4;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    scene.add(key, key.target);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.22 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    const holder = new THREE.Group();
    scene.add(holder);
    const cam = new THREE.PerspectiveCamera(28, 1, 0.05, 200);
    return { renderer, scene, cam, key, ground, holder };
  } catch {
    return null;
  }
}

function renderThumb(tile: string): string | null {
  const proc = tile.endsWith(PROC);
  const it = libById(proc ? tile.slice(0, -PROC.length) : tile);
  if (!it) return null;
  if (!rig) rig = makeRig();
  if (!rig) return null;
  const { renderer, scene, cam, key, ground, holder } = rig;
  const obj = it.build(it.color, { glb: !proc });
  holder.clear();
  holder.add(obj);
  holder.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const sph = box.getBoundingSphere(new THREE.Sphere());
  const c = sph.center, R = Math.max(sph.radius, 0.05);
  // 3/4 front-right view, slightly above
  const dir = new THREE.Vector3(0.62, 0.5, 1).normalize();
  const dist = (R / Math.sin(THREE.MathUtils.degToRad(cam.fov / 2))) * 0.9;
  cam.position.copy(c).addScaledVector(dir, dist);
  cam.near = dist / 50; cam.far = dist * 4;
  cam.lookAt(c);
  cam.updateProjectionMatrix();
  // key light from front-left-above, shadow frustum around the object
  key.position.set(c.x - R * 1.2, c.y + R * 2.4, c.z + R * 1.6);
  key.target.position.copy(c);
  const sc = key.shadow.camera as THREE.OrthographicCamera;
  sc.left = -R * 1.6; sc.right = R * 1.6; sc.top = R * 1.6; sc.bottom = -R * 1.6; sc.near = 0.01; sc.far = R * 6;
  sc.updateProjectionMatrix();
  ground.scale.set(R * 6, R * 6, 1);
  ground.position.set(c.x, box.min.y + 0.001, c.z);
  const wind = windOn();
  setWind(false);
  renderer.render(scene, cam);
  setWind(wind);
  let url = "";
  try { url = renderer.domElement.toDataURL("image/webp", 0.86); } catch { /* tainted / lost */ }
  if (!url.startsWith("data:image/webp")) url = renderer.domElement.toDataURL("image/png");
  holder.clear();
  return url;
}

function pump() {
  if (busy) return;
  const next = queue.shift();
  if (!next) {
    // all done: free the GPU context
    if (rig) { rig.renderer.dispose(); rig.renderer.forceContextLoss(); rig = null; }
    persist();
    return;
  }
  if (cache.has(next)) { pump(); return; }
  busy = true;
  // photo-real models: thumbnail the model itself, not its stand-in (load first, then render)
  const spec = next.endsWith(PROC) ? undefined : libById(next)?.glb;
  if (spec && !glbLoaded(spec.file)) {
    void preloadGlb(spec).then((t) => {
      busy = false;
      if (t) queue.unshift(next);
      else {
        // failed: show the stand-in now, but keep it out of storage so the model is tried again next visit
        const u = renderThumb(next + PROC);
        if (u) { cache.set(next, u); volatile.add(next); emit(); }
      }
      pump();
    });
    return;
  }
  const run = () => {
    try {
      const url = renderThumb(next);
      if (url) { cache.set(next, url); emit(); }
    } finally {
      busy = false;
      if (cache.size % 8 === 0) persist();
      idleTimer = setTimeout(() => { idleTimer = null; pump(); }, 24);
    }
  };
  const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
  if (ric) ric(run, { timeout: 400 }); else setTimeout(run, 16);
}

/** ask for thumbnails (ids first in the queue) */
export function requestThumbs(ids: string[], lite = false) {
  if (typeof window === "undefined") return;
  load();
  const missing = ids.map((id) => keyOf(id, lite)).filter((k) => !cache.has(k) && !waitsForTile(k));
  if (!missing.length) return;
  for (const id of missing.reverse()) {
    const i = queue.indexOf(id);
    if (i >= 0) queue.splice(i, 1);
    queue.unshift(id);
  }
  // then everything else, so switching categories is instant later
  for (const it of LIBRARY) { const k = keyOf(it.id, lite); if (!cache.has(k) && !queue.includes(k) && !waitsForTile(k)) queue.push(k); }
  if (!busy) { if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; } pump(); }
}

/** a GLB item's tile is on screen: fetch its model (once, shared with the canvas) and render its thumbnail */
export function showGlbTile(id: string, lite = false) {
  if (lite || wantGlb.has(id) || !libById(id)?.glb) return;
  wantGlb.add(id);
  requestThumbs([id], lite);
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const getSnap = () => version;
const getServer = () => 0;

/** current thumbnails by item id (re-renders as they arrive); `lite`: GLB items show their stand-in */
export function useLibThumbs(ids: string[], lite = false): Map<string, string> {
  const v = useSyncExternalStore(subscribe, getSnap, getServer);
  const key = ids.join(",");
  useEffect(() => { requestThumbs(key ? key.split(",") : [], lite); }, [key, lite]);
  return useMemo(() => {
    if (v < 0 || !lite) return cache;
    const out = new Map<string, string>();
    for (const it of LIBRARY) { const u = cache.get(keyOf(it.id, true)); if (u) out.set(it.id, u); }
    return out;
  }, [v, lite]);
}

/** dev / tests: a thumbnail for one id, synchronously (renders if missing) */
export function thumbNow(id: string) {
  load();
  if (!cache.has(id)) { const u = renderThumb(id); if (u) cache.set(id, u); }
  return cache.get(id) ?? null;
}
