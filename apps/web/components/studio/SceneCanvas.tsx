"use client";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type MutableRefObject, type ReactNode, type RefObject } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Grid, OrbitControls, TransformControls } from "@react-three/drei";
import type { Unit } from "@/lib/mock";
import type { SceneDoc, SceneObject, Vec3 } from "@/lib/scene/types";
import { buildTemplate } from "@/lib/scene/build";
import { glbSpecOf, libById } from "@/lib/scene/library";
import { glbHd, glbLoadedOf, glbTextureMB, onGlbChange, preloadGlb, registerGlbWarmer, whenGlbReady } from "@/lib/scene/models/glb";
import { BakedContactShadows } from "./BakedContactShadows";
import { flatGeom, northAngle, plotGeom, sceneInfo } from "@/lib/scene/templates";
import type { Envelope } from "@/lib/scene/bylaws";
import type { WalkStop } from "@/lib/scene/fit";
import { setWind } from "@/lib/scene/vegetation/wind";
import { applyMetricUV, mergeStatic, setMaxAnisotropy, setRenderState, textureMemoryMB, textureReport } from "@/lib/scene/materials";
import { SunRig, SKY_LAYER } from "./SunRig";
import { interiorLook, lookAt } from "./render/look";
import { HtmlLabel } from "./render/HtmlLabel";
import { Pipeline, toneMode, type PipelineHandle } from "./render/Pipeline";
import { ToneMappingMode } from "postprocessing";
import { shotFor, type Shot, type Subject } from "./render/camera";
import { accumulate } from "./render/hd";
import styles from "./studio.module.css";

export type CamPreset = "iso" | "top" | "front" | "orbit" | "walk";
export type PathKind = "orbit" | "flyin";
export interface PathRun {
  kind: PathKind;
  /** output buffer size in px */
  width: number; height: number;
  /** seconds of camera motion, then the end card holds the last pose */
  moveSec: number; totalSec: number;
  onFrame: (src: HTMLCanvasElement, t: number) => void;
  onDone: () => void;
}
export interface HdRequest {
  width: number; height: number;
  /** sub-frames to accumulate (default 32) */
  frames?: number;
  onProgress?: (t: number) => void;
  signal?: { cancelled: boolean };
}
export interface CanvasApi {
  getTarget: () => [number, number];
  /** current frame (Standard look, or Lite) as a canvas; valid until the next frame */
  capture: () => HTMLCanvasElement | null;
  /** premium still: renders off the interactive loop at the given size (works in Lite too) */
  renderHD: (r: HdRequest) => Promise<HTMLCanvasElement | null>;
  record: (run: PathRun) => void;
  cancelRecord: () => void;
}

interface Props {
  unit: Unit;
  doc: SceneDoc;
  selectedId: string | null;
  mode: "translate" | "rotate";
  showGrid: boolean;
  dollhouse: boolean;
  cam: { preset: CamPreset; n: number };
  lite: boolean;
  recording: boolean;
  /** sun direction (scene space) and solar altitude in degrees */
  sun: { dir: Vec3; alt: number };
  envelope: Envelope | null;
  walk: { stops: WalkStop[]; at: WalkStop | null; labelOf: (s: WalkStop) => string; onGo: (s: WalkStop) => void };
  clashIds: Set<string>;
  onSelect: (id: string | null) => void;
  onTransform: (id: string, position: Vec3, rotationY: number) => void;
  apiRef: MutableRefObject<CanvasApi | null>;
  compassRef: RefObject<HTMLDivElement | null>;
  /** HD render running (the editor shows its progress sheet over the canvas) */
  onHdChange?: (busy: boolean) => void;
  /** client viewer: no picking, no gizmos, objects are not clickable */
  readOnly?: boolean;
  /** client viewer (readOnly): extra R3F nodes mounted inside the Canvas (tour camera, annotation pins) */
  overlay?: ReactNode;
  /** client viewer (readOnly): the framing subject the camera presets use, whenever it changes */
  onFramingChange?: (f: Framing) => void;
}

type OrbitLike = THREE.EventDispatcher & {
  target: THREE.Vector3; update: () => void; enabled: boolean; autoRotate: boolean; minDistance: number; maxDistance: number;
  addEventListener: (t: string, f: () => void) => void; removeEventListener: (t: string, f: () => void) => void;
};

const EYE = 1.6;
const WALK_FOV = 55;
/**
 * Eye-level lens for the viewport shape: 55 deg vertical on landscape screens; in portrait (phones) widened so the
 * horizontal view stays near what a square screen shows (a bed with both nightstands, a sofa with its rug), up to
 * 80 deg vertical. At 55 deg a 390 x 844 phone only saw 27 deg across: pillows and the runner, nothing else.
 */
function walkFov(aspect: number) {
  if (aspect >= 1) return WALK_FOV;
  const half = Math.atan(Math.tan((WALK_FOV * Math.PI) / 360) / Math.max(aspect, 0.3));
  return Math.min(80, (half * 360) / Math.PI);
}

export interface Framing { subject: Subject; interior: boolean; lamps?: Vec3[] }
function shotOf(preset: CamPreset, f: Framing, aspect: number): Shot {
  const kind = preset === "top" ? "top" : preset === "front" ? "front" : "iso";
  return shotFor(kind, f.subject, aspect, f.interior);
}

/* ---------------- camera presets ---------------- */
function CameraRig({ cam, framing, walkAt, userMoved }: { cam: Props["cam"]; framing: Framing; walkAt: WalkStop | null; userMoved: MutableRefObject<boolean> }) {
  const { camera, controls, invalidate, size } = useThree();
  const anim = useRef<{ to: THREE.Vector3; look: THREE.Vector3; fov: number; t: number } | null>(null);
  const aspect = size.width / Math.max(1, size.height);
  useEffect(() => {
    if (cam.preset === "walk" && walkAt?.eye && walkAt.heading) {
      // designed view (bedrooms): stand at the eye point and face the heading, from wherever the walk came
      // portrait screens take the stop's tall view when it has one (further back, a little more downward)
      const v = aspect < 0.8 && walkAt.tall ? walkAt.tall : { eye: walkAt.eye, heading: walkAt.heading, pitch: walkAt.pitch };
      const [ex, ez] = v.eye, [hx, hz] = v.heading;
      const drop = v.pitch !== undefined ? -Math.tan((v.pitch * Math.PI) / 180) * 0.3 : 0.05;
      anim.current = { to: new THREE.Vector3(ex, EYE, ez), look: new THREE.Vector3(ex + hx * 0.3, EYE - drop, ez + hz * 0.3), fov: walkFov(aspect), t: 0 };
    } else if (cam.preset === "walk" && walkAt) {
      // portrait: look a little further down (the tall frame otherwise shows mostly ceiling)
      const look = new THREE.Vector3(walkAt.x, EYE - (aspect < 0.8 ? 0.08 : 0.05), walkAt.z);
      // keep the heading of the move; coming down from the overview, face the stop's own heading
      // (the walk start looks into the living / dining area) or else the balcony side (+Z)
      const from = new THREE.Vector3(camera.position.x, 0, camera.position.z);
      const dir = new THREE.Vector3(walkAt.x, 0, walkAt.z).sub(from);
      if (dir.lengthSq() < 0.04 || camera.position.y > EYE + 1) {
        if (walkAt.heading) dir.set(walkAt.heading[0], 0, walkAt.heading[1]);
        else dir.set(0, 0, 1);
      }
      dir.normalize();
      anim.current = { to: new THREE.Vector3(walkAt.x - dir.x * 0.3, EYE, walkAt.z - dir.z * 0.3), look, fov: walkFov(aspect), t: 0 };
    } else if (cam.preset !== "walk") {
      const s = shotOf(cam.preset, framing, aspect);
      anim.current = { to: new THREE.Vector3(...s.pos), look: new THREE.Vector3(...s.look), fov: s.fov, t: 0 };
    }
    userMoved.current = false;
    invalidate();
    // camera intentionally read once per move; re-frame when the subject or the viewport shape changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cam.n, cam.preset, framing, walkAt, invalidate, Math.round(aspect * 20)]);
  useEffect(() => {
    const c = controls as unknown as OrbitLike | null;
    if (!c) return;
    const stop = () => { anim.current = null; userMoved.current = true; };
    c.addEventListener("start", stop);
    return () => c.removeEventListener("start", stop);
  }, [controls, userMoved]);
  useFrame((_, dt) => {
    const a = anim.current;
    const c = controls as unknown as OrbitLike | null;
    if (!a || !c) return;
    a.t += dt;
    const k = 1 - Math.pow(0.0015, Math.min(dt, 0.1));
    const R = framing.subject.w + framing.subject.d;
    // free the zoom limits while gliding between the overview and eye level, so the move stays smooth
    const lim = walkAt ? [0.05, 0.6] : [2, R * 6];
    c.minDistance = 0; c.maxDistance = Infinity;
    camera.position.lerp(a.to, k);
    c.target.lerp(a.look, k);
    const pc = camera as THREE.PerspectiveCamera;
    pc.fov += (a.fov - pc.fov) * k;
    pc.updateProjectionMatrix();
    c.update();
    invalidate();
    const done = a.t > 1.6 || (camera.position.distanceTo(a.to) < 0.02 && c.target.distanceTo(a.look) < 0.02 && Math.abs(pc.fov - a.fov) < 0.05);
    if (done) {
      // slow devices may time out mid-glide: land exactly on the shot
      anim.current = null;
      camera.position.copy(a.to); c.target.copy(a.look); pc.fov = a.fov; pc.updateProjectionMatrix(); c.update();
    }
    const dist = camera.position.distanceTo(c.target);
    if (done || (dist >= lim[0] && dist <= lim[1])) { c.minDistance = lim[0]; c.maxDistance = lim[1]; }
  });
  return null;
}

function CompassSync({ compassRef, north }: { compassRef: Props["compassRef"]; north: number }) {
  const { camera, controls } = useThree();
  useFrame(() => {
    const el = compassRef.current;
    const c = controls as unknown as OrbitLike | null;
    if (!el || !c) return;
    const off = camera.position.clone().sub(c.target);
    const az = Math.atan2(off.x, off.z);
    const n = [Math.sin(north), Math.cos(north)];
    const f = [-Math.sin(az), -Math.cos(az)];
    const r = [Math.cos(az), -Math.sin(az)];
    const theta = Math.atan2(n[0] * r[0] + n[1] * r[1], n[0] * f[0] + n[1] * f[1]);
    el.style.transform = `rotate(${theta}rad)`;
  });
  return null;
}

/* ---------------- scripted camera paths for video ---------------- */
type Key = { p: Vec3; l: Vec3 };
const ease = (t: number) => t * t * (3 - 2 * t);
type Run = { run: PathRun; t0: number; keys: Key[]; zoom: number; fov: number };

function pathKeys(kind: PathKind, unit: Unit, R: number, ty: number): Key[] {
  if (kind === "orbit") return [];
  if (unit.kind === "plot") {
    const g = plotGeom(unit);
    return [
      { p: [R * 0.95, R * 1.05, R * 1.2], l: [0, 0, 0] },
      { p: [g.gate.x + 2.2, 1.8, g.D / 2 + g.roadM + 3.5], l: [g.gate.x * 0.4, 2.4, 0] },
      { p: [0, R * 0.22, R * 0.8], l: [0, ty, 0] },
      { p: [-R * 0.5, R * 0.55, R * 0.55], l: [0, ty * 0.6, 0] },
      { p: [0, R * 1.2, 0.01], l: [0, 0, 0] },
    ];
  }
  return [
    { p: [R * 0.9, R * 1.3, R * 1.05], l: [0, 0, 0] },
    { p: [R * 0.62, R * 0.58, R * 0.78], l: [0, 0.4, 0] },
    { p: [0, R * 0.38, R * 0.85], l: [0, 0.4, 0] },
    { p: [-R * 0.6, R * 0.62, R * 0.4], l: [0, 0.4, 0] },
    { p: [0, R * 1.25, 0.01], l: [0, 0, 0] },
  ];
}

function poseAt(kind: PathKind, keys: Key[], R: number, ty: number, t: number): Key {
  if (kind === "orbit") {
    const a0 = Math.atan2(0.62, 0.78);
    const a = a0 + ease(t) * Math.PI * 1.8;
    const r = R * (1.0 - 0.12 * t), h = R * (0.62 - 0.18 * t);
    return { p: [Math.sin(a) * r, h, Math.cos(a) * r], l: [0, ty, 0] };
  }
  const segs = keys.length - 1;
  const x = Math.min(segs - 1e-6, t * segs);
  const i = Math.floor(x), f = ease(x - i);
  const A = keys[i], B = keys[i + 1];
  const L = (a: Vec3, b: Vec3): Vec3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  return { p: L(A.p, B.p), l: L(A.l, B.l) };
}

/** Video: poses the camera before the frame is drawn (priority 1) and hands the frame over after it (priority 3). */
function Director({ runRef, R, ty }: { runRef: MutableRefObject<Run | null>; R: number; ty: number }) {
  const { gl, camera, controls, size, viewport } = useThree();
  const tRef = useRef(0);
  useFrame((state) => {
    const r = runRef.current;
    if (!r) return;
    const c = controls as unknown as OrbitLike | null;
    const cam = camera as THREE.PerspectiveCamera;
    if (r.t0 < 0) {
      r.t0 = state.clock.elapsedTime;
      r.fov = cam.fov;
      if (c) { c.enabled = false; c.autoRotate = false; }
      gl.setPixelRatio(1);
      gl.setSize(r.run.width, r.run.height, false);
      cam.aspect = r.run.width / r.run.height;
      cam.fov = r.run.width < r.run.height ? 50 : 42;
      cam.updateProjectionMatrix();
    }
    const el = state.clock.elapsedTime - r.t0;
    tRef.current = Math.min(1, el / r.run.totalSec);
    const pose = poseAt(r.run.kind, r.keys, R, ty, Math.min(1, el / r.run.moveSec));
    const z = r.zoom;
    camera.position.set(pose.l[0] + (pose.p[0] - pose.l[0]) * z, pose.l[1] + (pose.p[1] - pose.l[1]) * z, pose.l[2] + (pose.p[2] - pose.l[2]) * z);
    camera.lookAt(pose.l[0], pose.l[1], pose.l[2]);
    if (c) c.target.set(pose.l[0], pose.l[1], pose.l[2]);
  }, 1);
  useFrame(() => {
    const r = runRef.current;
    if (!r || r.t0 < 0) return;
    const t = tRef.current;
    r.run.onFrame(gl.domElement, t);
    if (t >= 1) {
      runRef.current = null;
      const cam = camera as THREE.PerspectiveCamera;
      gl.setPixelRatio(viewport.dpr);
      gl.setSize(size.width, size.height, false);
      cam.aspect = size.width / size.height;
      cam.fov = r.fov;
      cam.updateProjectionMatrix();
      const c = controls as unknown as OrbitLike | null;
      if (c) { c.enabled = true; c.update(); }
      setWind(true);
      r.run.onDone();
    }
  }, 3);
  return null;
}

function ApiBridge({ apiRef, unit, R, ty, runRef, pipe, sunRef, lite, setHd, framing, preset, userMoved, night, glbFiles }: {
  /** detailed models this scene shows (comma-separated files) */
  glbFiles: string;
  apiRef: Props["apiRef"]; unit: Unit; R: number; ty: number; runRef: MutableRefObject<Run | null>;
  pipe: MutableRefObject<PipelineHandle | null>; sunRef: MutableRefObject<THREE.DirectionalLight | null>; lite: boolean;
  setHd: (v: boolean) => void; framing: Framing; preset: CamPreset; userMoved: MutableRefObject<boolean>; night: number;
}) {
  const { gl, camera, controls, size, viewport, invalidate, get, setFrameloop } = useThree();
  useEffect(() => {
    const restoreSize = () => {
      const cam = camera as THREE.PerspectiveCamera;
      gl.setPixelRatio(viewport.dpr);
      gl.setSize(size.width, size.height, false);
      cam.aspect = size.width / size.height; cam.updateProjectionMatrix();
    };
    apiRef.current = {
      getTarget: () => {
        const c = controls as unknown as OrbitLike | null;
        return c ? [c.target.x, c.target.z] : [0, 0];
      },
      capture: () => {
        // still frames are deterministic: no foliage sway (restored on the next task)
        setWind(false);
        (pipe.current?.renderNow ?? (() => gl.render(get().scene, camera)))();
        setTimeout(() => setWind(true), 0);
        return gl.domElement;
      },
      renderHD: async (req) => {
        const cam = camera as THREE.PerspectiveCamera;
        const c = controls as unknown as OrbitLike | null;
        // stills never show a stand-in: wait for this scene's photo-real models still loading (bounded),
        // then show their 1024 px colour maps for the still (the live tiers use 512 px)
        const files = glbFiles ? glbFiles.split(",") : [];
        await whenGlbReady(15000, files);
        const sdMaps = await glbHd(files);
        setHd(true);
        setWind(false);
        // wait for the HD composer to mount (Lite has none) and settle
        for (let i = 0; i < 120 && !pipe.current?.composer(); i++) await new Promise((r) => requestAnimationFrame(r));
        for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r));
        const loop = get().frameloop;
        setFrameloop("never");
        const saved = { pos: cam.position.clone(), quat: cam.quaternion.clone(), fov: cam.fov, aspect: cam.aspect, target: c?.target.clone() };
        const sun = sunRef.current;
        const savedSun = sun ? { cast: sun.castShadow, size: sun.shadow.mapSize.x, radius: sun.shadow.radius } : null;
        const maxSide = Math.min(gl.capabilities.maxTextureSize, 8192);
        const k = Math.min(1, maxSide / Math.max(req.width, req.height));
        const W = Math.floor(req.width * k), H = Math.floor(req.height * k);
        try {
          gl.setPixelRatio(1);
          gl.setSize(W, H, false);
          cam.aspect = W / H;
          if (!userMoved.current && preset !== "walk" && preset !== "orbit") {
            const s = shotOf(preset, framing, W / H);
            cam.position.set(...s.pos); cam.fov = s.fov; cam.lookAt(...s.look);
          } else {
            // keep the user's view; widen the lens part-way so a taller/wider frame keeps the subject
            const keepH = 2 * Math.atan(Math.tan((saved.fov * Math.PI) / 360) * (saved.aspect / cam.aspect)) * (180 / Math.PI);
            cam.fov = Math.sqrt(Math.max(saved.fov, keepH) * saved.fov);
          }
          cam.updateProjectionMatrix();
          pipe.current?.resize();
          if (sun) {
            sun.castShadow = true;
            sun.shadow.mapSize.set(4096, 4096);
            sun.shadow.radius = 1.5;
            sun.shadow.map?.dispose();
            (sun.shadow as unknown as { map: THREE.WebGLRenderTarget | null }).map = null;
            sun.shadow.needsUpdate = true;
          }
          setRenderState({ tier: "hd", night });
          gl.shadowMap.autoUpdate = true;
          // warm-up frame compiles the HD shaders (transmission glass, full-res AO)
          pipe.current?.renderNow();
          return await accumulate(
            { gl, camera: cam, sun, renderFrame: () => pipe.current?.renderNow() },
            { width: W, height: H, frames: req.frames ?? 32, onProgress: req.onProgress, signal: req.signal },
          );
        } finally {
          setRenderState({ tier: lite ? "lite" : "standard", night });
          // back to the canvas's own mode (ShadowBake: baked on Lite and in the read-only tour)
          gl.shadowMap.autoUpdate = gl.domElement.dataset.bakedShadows !== "1";
          gl.shadowMap.needsUpdate = true;
          if (sun && savedSun) {
            sun.castShadow = savedSun.cast;
            sun.shadow.mapSize.set(savedSun.size, savedSun.size);
            sun.shadow.radius = savedSun.radius;
            sun.shadow.map?.dispose();
            (sun.shadow as unknown as { map: THREE.WebGLRenderTarget | null }).map = null;
            sun.shadow.needsUpdate = true;
          }
          cam.position.copy(saved.pos); cam.quaternion.copy(saved.quat); cam.fov = saved.fov;
          restoreSize();
          pipe.current?.resize();
          if (c && saved.target) { c.target.copy(saved.target); c.update(); }
          setFrameloop(loop);
          setWind(true);
          setHd(false);
          sdMaps();
          invalidate();
        }
      },
      record: (run) => {
        const zoom = run.width < run.height ? 1.35 : 1.08;
        setWind(false);
        runRef.current = { run, t0: -1, keys: pathKeys(run.kind, unit, R, ty), zoom, fov: 38 };
        invalidate();
      },
      cancelRecord: () => {
        const r = runRef.current;
        if (!r) return;
        runRef.current = null;
        setWind(true);
        const cam = camera as THREE.PerspectiveCamera;
        restoreSize();
        if (r.t0 >= 0) { cam.fov = r.fov; cam.updateProjectionMatrix(); }
        const c = controls as unknown as OrbitLike | null;
        if (c) { c.enabled = true; c.update(); }
      },
    };
  }, [apiRef, gl, camera, controls, unit, R, ty, runRef, size, viewport.dpr, pipe, sunRef, lite, setHd, framing, preset, userMoved, invalidate, get, setFrameloop, night, glbFiles]);
  return null;
}

/* ---------------- template ---------------- */
function disposeMerged(g: THREE.Object3D) {
  // only geometries the studio pipeline created (builder kits may share cached geometries)
  g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.userData.ownGeo) m.geometry.dispose(); });
}

/** subject box for camera framing: the house (+ front yard) for plots, the shell for flats */
function subjectOf(unit: Unit, group: THREE.Group, template: string, dollhouse: boolean): Framing {
  if (unit.kind === "flat") {
    const f = flatGeom(unit);
    return { subject: { x: 0, z: 0, w: f.W, d: f.D, h: dollhouse ? 1.2 : 2.9 }, interior: true };
  }
  const g = plotGeom(unit, template);
  const H = g.house;
  const box = new THREE.Box3();
  const bb = new THREE.Box3(), c = new THREE.Vector3();
  let hl = 0, hr = 0;
  group.updateMatrixWorld(true);
  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    bb.setFromObject(m);
    bb.getCenter(c);
    if (Math.abs(c.x - H.x) < H.w / 2 + 1 && Math.abs(c.z - H.z) < H.d / 2 + 1 && bb.max.y > 0.3) box.union(bb);
    // context next door (merged meshes span both sides, so look at the bounds' extremes)
    if (bb.max.z > -g.D / 2 && bb.min.z < g.D / 2) {
      if (bb.min.x > g.W / 2 + 0.3) hr = Math.max(hr, bb.max.y);
      if (bb.max.x < -g.W / 2 - 0.3) hl = Math.max(hl, bb.max.y);
    }
  });
  const lamps = ((group.userData.lamps as Vec3[] | undefined) ?? []).slice();
  const plot = { x: 0, z: 0, w: g.W, d: g.D };
  if (template === "empty-plot") return { subject: { x: 0, z: 0, w: g.W, d: g.D, h: 1.6, plot }, interior: false, lamps };
  // builders merge by material, so mesh bounds span the whole street: measure the house height
  // with a few vertical rays over its footprint instead
  const ray = new THREE.Raycaster();
  ray.far = 60;
  let top = 0;
  for (const fx of [-0.35, 0, 0.35]) for (const fz of [-0.35, 0, 0.35]) {
    ray.set(new THREE.Vector3(H.x + fx * H.w, 40, H.z + fz * H.d), new THREE.Vector3(0, -1, 0));
    const hit = ray.intersectObject(group, true).find((h) => !((h.object as THREE.Mesh).material as THREE.Material)?.transparent);
    if (hit) top = Math.max(top, hit.point.y);
  }
  if (!top) top = box.isEmpty() ? 7 : Math.min(16, box.max.y);
  // neighbours: the hero camera stands on the side with the lower building next door, so it does not
  // look past a tall block (rays again: merged meshes span both sides)
  const sideH = (sx: number) => {
    let m = 0;
    for (const dx of [1.5, 3, 5]) for (const fz of [-0.3, 0.1, 0.4]) {
      ray.set(new THREE.Vector3(sx * (g.W / 2 + dx), 40, H.z + fz * H.d), new THREE.Vector3(0, -1, 0));
      const hit = ray.intersectObject(group, true)[0];
      if (hit) m = Math.max(m, hit.point.y);
    }
    return m;
  };
  hl = Math.max(hl, sideH(-1)); hr = Math.max(hr, sideH(1));
  // the plot builder knows its context (low lots either side, the corner road): it names the hero side
  const side = (group.userData.heroSide as 1 | -1 | undefined) ?? (hr > hl + 0.8 ? -1 : 1);
  // hero subject = the house itself (spec: it fills ~55-65% of the frame)
  return { subject: { x: H.x, z: H.z, w: H.w, d: H.d, h: Math.min(16, top + 0.3), side, plot }, interior: false, lamps };
}

function Template({ unit, doc, dollhouse, tier, onFraming }: { unit: Unit; doc: SceneDoc; dollhouse: boolean; tier: "lite" | "standard"; onFraming: (f: Framing) => void }) {
  const { template, materials, finish, slots } = doc;
  // rebuild only when the build inputs change by VALUE (doc / materials / unit objects are often
  // re-created with the same content on load, which rebuilt flats 5-12 times). The tier is a build input:
  // the environment picks its LOD bands, Lite drops and texture sizes from it.
  const buildKey = `${unit.id}|${template}|${finish ?? ""}|${JSON.stringify(materials ?? null)}|${JSON.stringify(slots ?? null)}|${dollhouse}|${tier}`;
  const group = useMemo(() => {
    // builders read the tier from the render state: make sure it is this build's tier (HD stills switch it)
    setRenderState({ tier });
    const g = buildTemplate(unit, { template, materials, finish, slots, objects: [], updatedAt: 0 }, { dollhouse });
    mergeStatic(g);
    return g;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildKey]);
  useEffect(() => () => disposeMerged(group), [group]);
  useLayoutEffect(() => { onFraming(subjectOf(unit, group, template, dollhouse)); }, [group, unit, template, dollhouse, onFraming]);
  return <primitive object={group} />;
}

const SEL_COLOR = "#14B8A6", WARN_COLOR = "#DC2626", ENV_COLOR = "#0F9F94";
function SelectionBox({ size, scale, warn }: { size: [number, number, number]; scale: number; warn: boolean }) {
  const [w, d, h] = size;
  const geo = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 0.12, h + 0.06, d + 0.12)), [w, d, h]);
  useEffect(() => () => geo.dispose(), [geo]);
  const col = warn ? WARN_COLOR : SEL_COLOR;
  return (
    <group>
      <lineSegments geometry={geo} position={[0, (h + 0.06) / 2, 0]}>
        <lineBasicMaterial color={col} transparent opacity={0.9} />
      </lineSegments>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
        <planeGeometry args={[w + 0.3 / scale, d + 0.3 / scale]} />
        <meshBasicMaterial color={col} transparent opacity={0.16} depthWrite={false} />
      </mesh>
    </group>
  );
}

const ObjectNode = memo(function ObjectNode({ o, selected, warn, onPick, register, readOnly, glb }: {
  o: SceneObject; selected: boolean; warn: boolean; onPick: (id: string) => void; register: (id: string, g: THREE.Group | null) => void; readOnly?: boolean;
  /** detailed GLB models allowed (Standard / HD tiers); Lite builds the procedural stand-in and fetches nothing */
  glb: boolean;
}) {
  const item = libById(o.kind);
  const invalidate = useThree((s) => s.invalidate);
  // GLB items: the stand-in shows until the file has loaded, then glb.ts swaps the model in place
  const built = useMemo(() => {
    const b = item?.build(o.color ?? item.color, { glb });
    if (b) { applyMetricUV(b); mergeStatic(b); }
    return b;
  }, [item, o.color, glb]);
  // GLB clones share the cached template's geometry: only pipeline-made geometry (ownGeo) is freed here
  useEffect(() => () => { if (built) disposeMerged(built); }, [built]);
  useEffect(() => { invalidate(); }, [built, invalidate]);
  const ref = useCallback((g: THREE.Group | null) => register(o.id, g), [o.id, register]);
  if (!item || !built) return null;
  return (
    <group
      ref={ref}
      position={o.position}
      rotation={[0, o.rotationY, 0]}
      scale={o.scale}
      onClick={readOnly ? undefined : (e) => { e.stopPropagation(); onPick(o.id); }}
      onPointerOver={readOnly ? undefined : (e) => { e.stopPropagation(); document.body.style.cursor = "pointer"; }}
      onPointerOut={readOnly ? undefined : () => { document.body.style.cursor = ""; }}
    >
      <primitive object={built} />
      {(selected || warn) && <SelectionBox size={item.size} scale={o.scale} warn={warn} />}
    </group>
  );
});

/** Buildable envelope: translucent volume + dashed setback lines on the ground. */
function EnvelopeVolume({ env }: { env: Envelope }) {
  const { rect: r, maxHeight: H } = env;
  const parts = useMemo(() => {
    const box = new THREE.BoxGeometry(r.w, H, r.d);
    const edges = new THREE.EdgesGeometry(box);
    const y = 0.035;
    const x0 = r.x - r.w / 2, x1 = r.x + r.w / 2, z0 = r.z - r.d / 2, z1 = r.z + r.d / 2;
    const pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]].map(([x, z]) => new THREE.Vector3(x, y, z));
    const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const line = new THREE.Line(lineGeo, new THREE.LineDashedMaterial({ color: ENV_COLOR, dashSize: 0.45, gapSize: 0.3 }));
    line.computeLineDistances();
    return { box, edges, line };
  }, [r.x, r.z, r.w, r.d, H]);
  useEffect(() => () => { parts.box.dispose(); parts.edges.dispose(); parts.line.geometry.dispose(); (parts.line.material as THREE.Material).dispose(); }, [parts]);
  const f = (v: number) => `${v.toFixed(1)} m`;
  const x0 = r.x - r.w / 2, x1 = r.x + r.w / 2, z0 = r.z - r.d / 2, z1 = r.z + r.d / 2;
  const lbl = (p: Vec3, text: string) => (
    <HtmlLabel position={p}>
      <span className={styles.envTag}>{text}</span>
    </HtmlLabel>
  );
  return (
    <group raycast={() => null}>
      <mesh geometry={parts.box} position={[r.x, H / 2, r.z]} raycast={() => null} renderOrder={2}>
        <meshBasicMaterial color={ENV_COLOR} transparent opacity={0.07} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <lineSegments geometry={parts.edges} position={[r.x, H / 2, r.z]} raycast={() => null}>
        <lineBasicMaterial color={ENV_COLOR} transparent opacity={0.5} />
      </lineSegments>
      <primitive object={parts.line} />
      {lbl([r.x, 0.1, (z1 + z1 + env.front) / 2], `F ${f(env.front)}`)}
      {lbl([r.x, 0.1, z0 - env.rear / 2], `R ${f(env.rear)}`)}
      {lbl([x0 - env.left / 2, 0.1, r.z], `S ${f(env.left)}`)}
      {lbl([x1 + env.right / 2, 0.1, r.z], `S ${f(env.right)}`)}
      {lbl([x1, H, z1], `${env.maxHeight} m`)}
    </group>
  );
}

function WalkSpots({ walk }: { walk: Props["walk"] }) {
  return (
    <group>
      {walk.stops.filter((s) => s.id !== walk.at?.id).map((s) => (
        <group key={s.id} position={[s.x, 0.03, s.z]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} onClick={(e) => { e.stopPropagation(); walk.onGo(s); }}>
            <circleGeometry args={[0.32, 32]} />
            <meshBasicMaterial color="#FFFFFF" transparent opacity={0.85} depthWrite={false} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} raycast={() => null}>
            <ringGeometry args={[0.2, 0.27, 32]} />
            <meshBasicMaterial color={SEL_COLOR} depthWrite={false} />
          </mesh>
          <HtmlLabel position={[0, 0.45, 0]} interactive zIndex={5}>
            <button type="button" className={styles.walkTag} onPointerDown={(e) => e.stopPropagation()} onClick={() => walk.onGo(s)}>{walk.labelOf(s)}</button>
          </HtmlLabel>
        </group>
      ))}
    </group>
  );
}

/**
 * Lite tier: the sun still casts shadows (1024 map) but they are rendered once and re-baked only
 * when the scene or the sun changes, so they cost nothing per frame on budget phones.
 */
function ShadowBake({ lite, deps }: { lite: boolean; deps: string }) {
  const { gl, invalidate } = useThree();
  useEffect(() => {
    // baked (rendered once per change) on Lite and in the read-only tour: nothing in the shadow pass animates
    // there (foliage shadows are static), so re-rendering the shadow map every frame only costs time
    gl.shadowMap.autoUpdate = !lite;
    gl.domElement.dataset.bakedShadows = lite ? "1" : "0";
    gl.shadowMap.needsUpdate = true;
    invalidate();
    // a second bake once lazily built pieces (textures, env) have settled
    const t = setTimeout(() => { gl.shadowMap.needsUpdate = true; invalidate(); }, 400);
    return () => clearTimeout(t);
  }, [gl, lite, deps, invalidate]);
  return null;
}

/**
 * Photo-real library models arrive after the first frame (lib/scene/models/glb.ts swaps the stand-in in
 * place): draw a new frame and re-bake shadows (Lite bakes them once) so they appear without interaction.
 */
function GlbRefresh({ files }: { files: string }) {
  const { gl, invalidate, camera, scene } = useThree();
  const used = useRef(files);
  used.current = files;
  useEffect(() => onGlbChange((file) => {
    // library thumbnails load other models: only this scene's swaps need a new frame and shadow bake
    if (file && !used.current.split(",").includes(file)) return;
    gl.shadowMap.needsUpdate = true;
    invalidate();
    setTimeout(() => { gl.shadowMap.needsUpdate = true; invalidate(); }, 300);
  }), [gl, invalidate]);
  // before a model is swapped in: compile its programs against this scene's lights (parallel compile where
  // supported) and upload its textures, so the swap does not stall a frame mid-flight
  // (only for models this scene uses: library thumbnails load the others into their own context)
  useEffect(() => registerGlbWarmer(async (root, file) => {
    if (!used.current.split(",").includes(file)) return;
    await gl.compileAsync(root, camera, scene);
    const seen = new Set<THREE.Texture>();
    root.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (!m || !(o as THREE.Mesh).isMesh) return;
      for (const t of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap, m.aoMap]) if (t && !seen.has(t)) { seen.add(t); gl.initTexture(t); }
    });
  }), [gl, camera, scene]);
  return null;
}

const DEV = process.env.NODE_ENV !== "production";
/** main camera also sees the sky layer; renderer gets tone mapping + texture anisotropy; dev stats on window (dev builds only) */
function Setup({ glbFiles }: { glbFiles: string }) {
  const { camera, gl, scene } = useThree();
  const files = useRef<string[]>([]);
  files.current = glbFiles ? glbFiles.split(",") : [];
  const n = useRef(0);
  const { controls, invalidate } = useThree();
  useEffect(() => {
    if (!DEV) return;
    const w = window as unknown as { __maplyScene?: THREE.Scene; __maplyCam?: object };
    w.__maplyScene = scene;
    // review renders: place the camera precisely (pos, look-at)
    w.__maplyCam = {
      set: (pos: [number, number, number], look: [number, number, number], fov?: number) => {
        const cam = camera as THREE.PerspectiveCamera;
        const c = controls as unknown as OrbitLike | null;
        cam.position.set(...pos);
        if (fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
        if (c) { c.target.set(...look); c.update(); } else cam.lookAt(...look);
        invalidate();
      },
    };
  }, [scene, camera, controls, invalidate]);
  useFrame(() => gl.info.reset(), -10);
  useFrame(() => {
    if (!DEV || ++n.current % 30 !== 1) return;
    const i = gl.info.render;
    (window as unknown as { __maplyStats?: object }).__maplyStats = { calls: i.calls, triangles: i.triangles, textures: gl.info.memory.textures, geometries: gl.info.memory.geometries, textureMB: Math.round((textureMemoryMB() + glbTextureMB(files.current)) * 10) / 10, glbTextureMB: Math.round(glbTextureMB(files.current) * 10) / 10, texReport: textureReport() };
  }, 4);
  useLayoutEffect(() => {
    camera.layers.enable(SKY_LAYER);
    gl.toneMapping = toneMode() === ToneMappingMode.AGX ? THREE.AgXToneMapping : THREE.NeutralToneMapping;
    gl.info.autoReset = false;
    gl.toneMappingExposure = 1;
    setMaxAnisotropy(gl.capabilities.getMaxAnisotropy());
  }, [camera, gl]);
  return null;
}

export default function SceneCanvas(p: Props) {
  const { unit, doc, selectedId, mode, onSelect, onTransform, lite } = p;
  const info = useMemo(() => sceneInfo(unit, doc.template), [unit, doc.template]);
  // plots need a wider frame (house + wall + road + neighbours); flats are framed by their own bounds
  const R = Math.max(info.bounds.w, info.bounds.d) * (unit.kind === "plot" ? 2 : 1);
  const targetY = unit.kind === "plot" ? 1.6 : 0.4;
  const registry = useRef(new Map<string, THREE.Group>());
  const runRef = useRef<Run | null>(null);
  const pipe = useRef<PipelineHandle | null>(null);
  const sunRef = useRef<THREE.DirectionalLight | null>(null);
  const userMoved = useRef(false);
  const [target, setTarget] = useState<THREE.Group | null>(null);
  const [hd, setHdState] = useState(false);
  const onHdChange = p.onHdChange;
  const setHd = useCallback((v: boolean) => { setHdState(v); onHdChange?.(v); }, [onHdChange]);
  const dragAt = useRef(0);
  const walking = p.cam.preset === "walk";
  // flats: the dollhouse and walk keep golden hour's low light but not its amber cast
  const look = useMemo(() => (unit.kind === "flat" ? interiorLook(lookAt(p.sun.alt)) : lookAt(p.sun.alt)), [p.sun.alt, unit.kind]);
  const tier = lite ? "lite" : "standard";
  // set synchronously, before the canvas builds its children: the environment builders read the tier at build
  useMemo(() => setRenderState({ tier, night: look.night }), [tier, look.night]);

  const [framing, setFraming] = useState<Framing>(() => ({ subject: { x: 0, z: 0, w: info.bounds.w * 0.6, d: info.bounds.d * 0.6, h: 6 }, interior: unit.kind === "flat" }));
  const onFraming = useCallback((f: Framing) => setFraming((cur) => (JSON.stringify(cur) === JSON.stringify(f) ? cur : f)), []);
  const onFramingChange = p.onFramingChange;
  useEffect(() => { onFramingChange?.(framing); }, [framing, onFramingChange]);
  const focus = useMemo(() => {
    if (unit.kind === "flat") { const f = flatGeom(unit); return { x: 0, z: 0, half: Math.max(f.W, f.D) / 2 + 1 }; }
    const g = plotGeom(unit);
    return { x: 0, z: 0, half: Math.max(g.W, g.D) / 2 + 5 };
  }, [unit]);

  const register = useCallback((id: string, g: THREE.Group | null) => {
    if (g) registry.current.set(id, g); else registry.current.delete(id);
  }, []);
  useEffect(() => {
    // wait one tick so the selected node's ref is registered
    const t = setTimeout(() => setTarget(selectedId ? registry.current.get(selectedId) ?? null : null), 0);
    return () => clearTimeout(t);
  }, [selectedId, doc.objects]);
  const selected = doc.objects.find((o) => o.id === selectedId);
  const onPick = useCallback((id: string) => { if (!p.readOnly) onSelect(id); }, [onSelect, p.readOnly]);

  const commit = () => {
    dragAt.current = performance.now();
    if (!target || !selected) return;
    const snap = (v: number) => Math.round(v * 10) / 10;
    onTransform(selected.id, [snap(target.position.x), 0, snap(target.position.z)], target.rotation.y);
  };

  // detailed GLB furniture (Standard / HD only): start loading the files this doc uses (build() also starts
  // them; this just does it before the first render). Lite builds the procedural stand-ins and fetches nothing.
  const glbFiles = useMemo(() => (lite ? "" : [...new Set(doc.objects.map((o) => glbSpecOf(o.kind)?.file).filter(Boolean))].sort().join(",")), [lite, doc.objects]);
  useEffect(() => {
    if (lite) return;
    for (const o of doc.objects) { const sp = glbSpecOf(o.kind); if (sp) void preloadGlb(sp); }
  }, [lite, doc.objects]);

  const continuous = p.recording || p.cam.preset === "orbit";
  const clean = p.recording || hd;
  const contactSize = unit.kind === "plot" ? Math.max(plotGeom(unit).W, plotGeom(unit).D) + 2 : Math.max(info.bounds.w, info.bounds.d);
  // contact shadows are baked once per layout, and again when one of this scene's photo-real models replaces
  // its stand-in (not on load starts, nor on models only the library thumbnails use)
  const glbIn = useSyncExternalStore(onGlbChange, () => glbLoadedOf(glbFiles), () => "");
  const contactKey = useMemo(() => `${doc.template}|${doc.objects.map((o) => `${o.id}${o.position.join(",")}${o.rotationY}${o.scale}`).join(";")}|${p.dollhouse}|${doc.finish}|${glbIn}`, [doc.template, doc.objects, p.dollhouse, doc.finish, glbIn]);
  const initial = useMemo(() => shotOf("iso", framing, 1.4), [framing]);

  return (
    <Canvas
      key={lite ? "lite" : "full"}
      shadows="percentage"
      dpr={lite ? [1, 1.25] : [1, 1.75]}
      frameloop={lite && !continuous ? "demand" : "always"}
      gl={{ preserveDrawingBuffer: !lite, antialias: lite, alpha: false, powerPreference: "high-performance", stencil: false }}
      camera={{ fov: initial.fov, near: 0.05, far: 900, position: initial.pos }}
      onPointerMissed={() => { if (!p.readOnly && performance.now() - dragAt.current > 250) onSelect(null); }}
      style={{ touchAction: "none" }}
    >
      <Setup glbFiles={glbFiles} />
      <GlbRefresh files={glbFiles} />
      <SunRig unit={unit} R={R} focus={focus} dir={p.sun.dir} look={look} tier={tier} sunRef={sunRef} lamps={framing.lamps} subject={framing.interior ? undefined : framing.subject} />
      <Template unit={unit} doc={doc} dollhouse={p.dollhouse} tier={tier} onFraming={onFraming} />
      {doc.objects.map((o) => (
        <ObjectNode key={o.id} o={o} selected={o.id === selectedId && !clean && !p.readOnly} warn={p.clashIds.has(o.id) && !clean && !p.readOnly} onPick={onPick} register={register} readOnly={p.readOnly} glb={!lite} />
      ))}
      <ShadowBake lite={lite || !!p.readOnly} deps={contactKey + p.sun.dir.join(",") + (p.readOnly ? `|${look.night}` : "")} />
      <BakedContactShadows bake={contactKey} position={[0, 0.012, 0]} scale={contactSize} resolution={1024} far={unit.kind === "plot" ? 3 : 1.6} blur={2.4} opacity={unit.kind === "plot" ? 0.35 : 0.5} color="#1d1a17" />
      {p.envelope && !clean && <EnvelopeVolume env={p.envelope} />}
      {walking && !clean && <WalkSpots walk={p.walk} />}
      {target && selected && !selected.locked && !clean && !p.readOnly && (
        <TransformControls
          object={target}
          mode={mode}
          showX={mode === "translate"}
          showZ={mode === "translate"}
          showY={mode === "rotate"}
          translationSnap={0.1}
          rotationSnap={Math.PI / 12}
          size={0.85}
          onMouseDown={() => { dragAt.current = performance.now(); }}
          onMouseUp={commit}
        />
      )}
      {p.showGrid && !clean && (
        <Grid
          position={[0, unit.kind === "plot" ? 0.004 : 0.006, 0]}
          args={[R * 2, R * 2]}
          cellSize={1}
          cellThickness={0.6}
          cellColor="#8E877A"
          sectionSize={5}
          sectionThickness={1}
          sectionColor="#0F766E"
          fadeDistance={R * 2.2}
          fadeStrength={1.5}
          infiniteGrid
        />
      )}
      <OrbitControls
        makeDefault enableDamping dampingFactor={0.08}
        maxPolarAngle={walking ? Math.PI - 0.15 : Math.PI / 2 - 0.04}
        minPolarAngle={walking ? 0.15 : 0}
        minDistance={walking ? 0.05 : 2}
        maxDistance={walking ? 0.6 : R * 3}
        enableZoom={!walking}
        enablePan={!walking}
        rotateSpeed={walking ? -0.45 : 1}
        autoRotate={p.cam.preset === "orbit" && !p.recording}
        autoRotateSpeed={0.7}
      />
      <CameraRig cam={p.cam} framing={framing} walkAt={walking ? p.walk.at : null} userMoved={userMoved} />
      <CompassSync compassRef={p.compassRef} north={northAngle(unit)} />
      <Pipeline tier={tier} hd={hd} aoRadius={unit.kind === "plot" ? 2.2 : 0.9} handle={pipe} />
      <Director runRef={runRef} R={R} ty={targetY} />
      {p.readOnly && p.overlay}
      <ApiBridge apiRef={p.apiRef} unit={unit} R={R} ty={targetY} runRef={runRef} pipe={pipe} sunRef={sunRef} lite={lite} setHd={setHd} framing={framing} preset={p.cam.preset} userMoved={userMoved} night={look.night} glbFiles={glbFiles} />
    </Canvas>
  );
}
