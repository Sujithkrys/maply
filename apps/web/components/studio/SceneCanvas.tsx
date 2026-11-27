"use client";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject, type RefObject } from "react";
import { useApp } from "@/lib/store";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Grid, Html, OrbitControls, TransformControls } from "@react-three/drei";
import type { Unit } from "@/lib/mock";
import type { SceneDoc, SceneObject, Vec3 } from "@/lib/scene/types";
import { buildTemplate } from "@/lib/scene/build";
import { libById } from "@/lib/scene/library";
import { northAngle, plotGeom, sceneInfo } from "@/lib/scene/templates";
import type { Envelope } from "@/lib/scene/bylaws";
import type { WalkStop } from "@/lib/scene/fit";
import type { Mood } from "@/lib/scene/sun";
import { SunRig } from "./SunRig";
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
export interface CanvasApi {
  getTarget: () => [number, number];
  capture: () => HTMLCanvasElement | null;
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
  sun: { dir: Vec3; mood: Mood };
  envelope: Envelope | null;
  walk: { stops: WalkStop[]; at: WalkStop | null; labelOf: (s: WalkStop) => string; onGo: (s: WalkStop) => void };
  clashIds: Set<string>;
  onSelect: (id: string | null) => void;
  onTransform: (id: string, position: Vec3, rotationY: number) => void;
  apiRef: MutableRefObject<CanvasApi | null>;
  compassRef: RefObject<HTMLDivElement | null>;
}

type OrbitLike = THREE.EventDispatcher & {
  target: THREE.Vector3; update: () => void; enabled: boolean; autoRotate: boolean; minDistance: number; maxDistance: number;
  addEventListener: (t: string, f: () => void) => void; removeEventListener: (t: string, f: () => void) => void;
};

const EYE = 1.6;

function camPos(preset: CamPreset, R: number): Vec3 {
  switch (preset) {
    case "top": return [0, R * 1.25, 0.01];
    case "front": return [0, R * 0.22, R * 1.05];
    default: return [R * 0.62, R * 0.58, R * 0.78];
  }
}

function CameraRig({ cam, R, targetY, walkAt }: { cam: Props["cam"]; R: number; targetY: number; walkAt: WalkStop | null }) {
  const { camera, controls, invalidate } = useThree();
  const anim = useRef<{ to: THREE.Vector3; look: THREE.Vector3; t: number } | null>(null);
  useEffect(() => {
    if (cam.preset === "walk" && walkAt) {
      const look = new THREE.Vector3(walkAt.x, EYE - 0.05, walkAt.z);
      // keep the heading of the move (or face the balcony side when starting)
      const from = new THREE.Vector3(camera.position.x, 0, camera.position.z);
      const dir = new THREE.Vector3(walkAt.x, 0, walkAt.z).sub(from);
      if (dir.lengthSq() < 0.04 || camera.position.y > EYE + 1) dir.set(0, 0, 1);
      dir.normalize();
      anim.current = { to: new THREE.Vector3(walkAt.x - dir.x * 0.3, EYE, walkAt.z - dir.z * 0.3), look, t: 0 };
    } else if (cam.preset !== "walk") {
      anim.current = { to: new THREE.Vector3(...camPos(cam.preset, R)), look: new THREE.Vector3(0, targetY, 0), t: 0 };
    }
    invalidate();
    // camera intentionally read once per move
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cam.n, cam.preset, R, targetY, walkAt, invalidate]);
  useEffect(() => {
    const c = controls as unknown as OrbitLike | null;
    if (!c) return;
    const stop = () => { anim.current = null; };
    c.addEventListener("start", stop);
    return () => c.removeEventListener("start", stop);
  }, [controls]);
  useFrame((_, dt) => {
    const a = anim.current;
    const c = controls as unknown as OrbitLike | null;
    if (!a || !c) return;
    a.t += dt;
    const k = 1 - Math.pow(0.0015, dt);
    // free the zoom limits while gliding between the overview and eye level, so the move stays smooth
    const lim = walkAt ? [0.05, 0.6] : [2, R * 3];
    c.minDistance = 0; c.maxDistance = Infinity;
    camera.position.lerp(a.to, k);
    c.target.lerp(a.look, k);
    c.update();
    invalidate();
    const done = a.t > 1.6 || (camera.position.distanceTo(a.to) < 0.02 && c.target.distanceTo(a.look) < 0.02);
    if (done) anim.current = null;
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

function Director({ runRef, unit, R, ty }: { runRef: MutableRefObject<{ run: PathRun; t0: number; keys: Key[]; zoom: number } | null>; unit: Unit; R: number; ty: number }) {
  const { gl, scene, camera, controls, size, viewport } = useThree();
  useFrame((state) => {
    const r = runRef.current;
    if (!r) return;
    const c = controls as unknown as OrbitLike | null;
    const cam = camera as THREE.PerspectiveCamera;
    if (r.t0 < 0) {
      r.t0 = state.clock.elapsedTime;
      if (c) { c.enabled = false; c.autoRotate = false; }
      gl.setPixelRatio(1);
      gl.setSize(r.run.width, r.run.height, false);
      cam.aspect = r.run.width / r.run.height;
      cam.fov = r.run.width < r.run.height ? 50 : 42;
      cam.updateProjectionMatrix();
    }
    const el = state.clock.elapsedTime - r.t0;
    const t = Math.min(1, el / r.run.totalSec);
    const pose = poseAt(r.run.kind, r.keys, R, ty, Math.min(1, el / r.run.moveSec));
    const z = r.zoom;
    camera.position.set(pose.l[0] + (pose.p[0] - pose.l[0]) * z, pose.l[1] + (pose.p[1] - pose.l[1]) * z, pose.l[2] + (pose.p[2] - pose.l[2]) * z);
    camera.lookAt(pose.l[0], pose.l[1], pose.l[2]);
    gl.render(scene, camera);
    r.run.onFrame(gl.domElement, t);
    if (t >= 1) {
      runRef.current = null;
      gl.setPixelRatio(viewport.dpr);
      gl.setSize(size.width, size.height, false);
      cam.aspect = size.width / size.height;
      cam.fov = 38;
      cam.updateProjectionMatrix();
      if (c) { c.target.set(pose.l[0], pose.l[1], pose.l[2]); c.enabled = true; c.update(); }
      r.run.onDone();
    }
  }, 1);
  // priority 1 takes over rendering; render normally when not recording
  useFrame(() => { if (!runRef.current) gl.render(scene, camera); }, 2);
  void unit;
  return null;
}

function ApiBridge({ apiRef, unit, R, ty, runRef }: { apiRef: Props["apiRef"]; unit: Unit; R: number; ty: number; runRef: MutableRefObject<{ run: PathRun; t0: number; keys: Key[]; zoom: number } | null> }) {
  const { gl, scene, camera, controls, size, viewport } = useThree();
  useEffect(() => {
    apiRef.current = {
      getTarget: () => {
        const c = controls as unknown as OrbitLike | null;
        return c ? [c.target.x, c.target.z] : [0, 0];
      },
      capture: () => { gl.render(scene, camera); return gl.domElement; },
      record: (run) => {
        const zoom = run.width < run.height ? 1.35 : 1.08;
        runRef.current = { run, t0: -1, keys: pathKeys(run.kind, unit, R, ty), zoom };
      },
      cancelRecord: () => {
        if (!runRef.current) return;
        runRef.current = null;
        const cam = camera as THREE.PerspectiveCamera;
        gl.setPixelRatio(viewport.dpr);
        gl.setSize(size.width, size.height, false);
        cam.aspect = size.width / size.height; cam.fov = 38; cam.updateProjectionMatrix();
        const c = controls as unknown as OrbitLike | null;
        if (c) { c.enabled = true; c.update(); }
      },
    };
  }, [apiRef, gl, scene, camera, controls, unit, R, ty, runRef, size, viewport.dpr]);
  return null;
}

function Template({ unit, doc, dollhouse }: { unit: Unit; doc: SceneDoc; dollhouse: boolean }) {
  const { template, materials } = doc;
  const group = useMemo(() => buildTemplate(unit, { template, materials, objects: [], updatedAt: 0 }, { dollhouse }), [unit, template, materials, dollhouse]);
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

const ObjectNode = memo(function ObjectNode({ o, selected, warn, onPick, register }: {
  o: SceneObject; selected: boolean; warn: boolean; onPick: (id: string) => void; register: (id: string, g: THREE.Group | null) => void;
}) {
  const item = libById(o.kind);
  const built = useMemo(() => item?.build(o.color ?? item.color), [item, o.color]);
  const ref = useCallback((g: THREE.Group | null) => register(o.id, g), [o.id, register]);
  if (!item || !built) return null;
  return (
    <group
      ref={ref}
      position={o.position}
      rotation={[0, o.rotationY, 0]}
      scale={o.scale}
      onClick={(e) => { e.stopPropagation(); onPick(o.id); }}
      onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = "pointer"; }}
      onPointerOut={() => { document.body.style.cursor = ""; }}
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
    <Html position={p} center zIndexRange={[4, 0]} style={{ pointerEvents: "none" }}>
      <span className={styles.envTag}>{text}</span>
    </Html>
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
          <Html position={[0, 0.45, 0]} center zIndexRange={[5, 0]}>
            <button type="button" className={styles.walkTag} onClick={() => walk.onGo(s)}>{walk.labelOf(s)}</button>
          </Html>
        </group>
      ))}
    </group>
  );
}

export default function SceneCanvas(p: Props) {
  const { unit, doc, selectedId, mode, onSelect, onTransform, lite } = p;
  const info = useMemo(() => sceneInfo(unit, doc.template), [unit, doc.template]);
  // plots need a wider frame (house + wall + road + neighbours); flats are framed by their own bounds
  const R = Math.max(info.bounds.w, info.bounds.d) * (unit.kind === "plot" ? 2 : 1);
  const targetY = unit.kind === "plot" ? 1.6 : 0.4;
  const dark = useApp((st) => st.theme) === "dark";
  const registry = useRef(new Map<string, THREE.Group>());
  const runRef = useRef<{ run: PathRun; t0: number; keys: Key[]; zoom: number } | null>(null);
  const [target, setTarget] = useState<THREE.Group | null>(null);
  const dragAt = useRef(0);
  const walking = p.cam.preset === "walk";

  const register = useCallback((id: string, g: THREE.Group | null) => {
    if (g) registry.current.set(id, g); else registry.current.delete(id);
  }, []);
  useEffect(() => {
    // wait one tick so the selected node's ref is registered
    const t = setTimeout(() => setTarget(selectedId ? registry.current.get(selectedId) ?? null : null), 0);
    return () => clearTimeout(t);
  }, [selectedId, doc.objects]);
  const selected = doc.objects.find((o) => o.id === selectedId);
  const onPick = useCallback((id: string) => onSelect(id), [onSelect]);

  const commit = () => {
    dragAt.current = performance.now();
    if (!target || !selected) return;
    const snap = (v: number) => Math.round(v * 10) / 10;
    onTransform(selected.id, [snap(target.position.x), 0, snap(target.position.z)], target.rotation.y);
  };

  const shadows = !lite;
  const continuous = p.recording || p.cam.preset === "orbit";

  return (
    <Canvas
      key={lite ? "lite" : "full"}
      shadows={shadows}
      dpr={lite ? [1, 1.25] : [1, 1.75]}
      frameloop={lite && !continuous ? "demand" : "always"}
      gl={{ preserveDrawingBuffer: !lite, antialias: !lite, alpha: false }}
      camera={{ fov: 38, near: 0.05, far: 600, position: camPos("iso", R) }}
      onPointerMissed={() => { if (performance.now() - dragAt.current > 250) onSelect(null); }}
      style={{ touchAction: "none" }}
    >
      <SunRig unit={unit} R={R} dir={p.sun.dir} mood={p.sun.mood} dark={dark} shadows={shadows} />
      <Template unit={unit} doc={doc} dollhouse={p.dollhouse} />
      {doc.objects.map((o) => (
        <ObjectNode key={o.id} o={o} selected={o.id === selectedId} warn={p.clashIds.has(o.id) && !p.recording} onPick={onPick} register={register} />
      ))}
      {p.envelope && !p.recording && <EnvelopeVolume env={p.envelope} />}
      {walking && !p.recording && <WalkSpots walk={p.walk} />}
      {target && selected && !selected.locked && !p.recording && (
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
      {p.showGrid && !p.recording && (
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
      <CameraRig cam={p.cam} R={R} targetY={targetY} walkAt={walking ? p.walk.at : null} />
      <CompassSync compassRef={p.compassRef} north={northAngle(unit)} />
      <Director runRef={runRef} unit={unit} R={R} ty={targetY} />
      <ApiBridge apiRef={p.apiRef} unit={unit} R={R} ty={targetY} runRef={runRef} />
    </Canvas>
  );
}
