"use client";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject, type RefObject } from "react";
import { useApp } from "@/lib/store";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Grid, OrbitControls, TransformControls } from "@react-three/drei";
import type { Unit } from "@/lib/mock";
import type { SceneDoc, SceneObject, Vec3 } from "@/lib/scene/types";
import { buildTemplate } from "@/lib/scene/build";
import { libById } from "@/lib/scene/library";
import { northAngle, sceneInfo } from "@/lib/scene/templates";

export type CamPreset = "iso" | "top" | "front" | "orbit";
export interface CanvasApi {
  getTarget: () => [number, number];
  capture: () => HTMLCanvasElement | null;
}

interface Props {
  unit: Unit;
  doc: SceneDoc;
  selectedId: string | null;
  mode: "translate" | "rotate";
  showGrid: boolean;
  dollhouse: boolean;
  cam: { preset: CamPreset; n: number };
  onSelect: (id: string | null) => void;
  onTransform: (id: string, position: Vec3, rotationY: number) => void;
  apiRef: MutableRefObject<CanvasApi | null>;
  compassRef: RefObject<HTMLDivElement | null>;
}

type OrbitLike = { target: THREE.Vector3; update: () => void; addEventListener: (t: string, f: () => void) => void; removeEventListener: (t: string, f: () => void) => void };

function camPos(preset: CamPreset, R: number): Vec3 {
  switch (preset) {
    case "top": return [0, R * 1.25, 0.01];
    case "front": return [0, R * 0.22, R * 1.05];
    default: return [R * 0.62, R * 0.58, R * 0.78];
  }
}

function CameraRig({ cam, R, targetY }: { cam: Props["cam"]; R: number; targetY: number }) {
  const { camera, controls } = useThree();
  const anim = useRef<{ to: THREE.Vector3; t: number } | null>(null);
  useEffect(() => {
    anim.current = { to: new THREE.Vector3(...camPos(cam.preset, R)), t: 0 };
  }, [cam.n, cam.preset, R]);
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
    camera.position.lerp(a.to, k);
    c.target.lerp(new THREE.Vector3(0, targetY, 0), k);
    c.update();
    if (a.t > 1.4 || camera.position.distanceTo(a.to) < 0.02) anim.current = null;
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

function ApiBridge({ apiRef }: { apiRef: Props["apiRef"] }) {
  const { gl, scene, camera, controls } = useThree();
  useEffect(() => {
    apiRef.current = {
      getTarget: () => {
        const c = controls as unknown as OrbitLike | null;
        return c ? [c.target.x, c.target.z] : [0, 0];
      },
      capture: () => { gl.render(scene, camera); return gl.domElement; },
    };
  }, [apiRef, gl, scene, camera, controls]);
  return null;
}

function Template({ unit, doc, dollhouse }: { unit: Unit; doc: SceneDoc; dollhouse: boolean }) {
  const { template, materials } = doc;
  const group = useMemo(() => buildTemplate(unit, { template, materials, objects: [], updatedAt: 0 }, { dollhouse }), [unit, template, materials, dollhouse]);
  return <primitive object={group} />;
}

const SEL_COLOR = "#14B8A6";
function SelectionBox({ size, scale }: { size: [number, number, number]; scale: number }) {
  const [w, d, h] = size;
  const geo = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 0.12, h + 0.06, d + 0.12)), [w, d, h]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <group>
      <lineSegments geometry={geo} position={[0, (h + 0.06) / 2, 0]}>
        <lineBasicMaterial color={SEL_COLOR} transparent opacity={0.9} />
      </lineSegments>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
        <planeGeometry args={[w + 0.3 / scale, d + 0.3 / scale]} />
        <meshBasicMaterial color={SEL_COLOR} transparent opacity={0.16} depthWrite={false} />
      </mesh>
    </group>
  );
}

const ObjectNode = memo(function ObjectNode({ o, selected, onPick, register }: {
  o: SceneObject; selected: boolean; onPick: (id: string) => void; register: (id: string, g: THREE.Group | null) => void;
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
      {selected && <SelectionBox size={item.size} scale={o.scale} />}
    </group>
  );
});

export default function SceneCanvas(p: Props) {
  const { unit, doc, selectedId, mode, onSelect, onTransform } = p;
  const info = useMemo(() => sceneInfo(unit, doc.template), [unit, doc.template]);
  // plots need a wider frame (house + wall + road + neighbours); flats are framed by their own bounds
  const R = Math.max(info.bounds.w, info.bounds.d) * (unit.kind === "plot" ? 2 : 1);
  const targetY = unit.kind === "plot" ? 1.6 : 0.4;
  const dark = useApp((st) => st.theme) === "dark";
  const registry = useRef(new Map<string, THREE.Group>());
  const [target, setTarget] = useState<THREE.Group | null>(null);
  const dragAt = useRef(0);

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

  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      gl={{ preserveDrawingBuffer: true, antialias: true, alpha: false }}
      camera={{ fov: 38, near: 0.1, far: 600, position: camPos("iso", R) }}
      onPointerMissed={() => { if (performance.now() - dragAt.current > 250) onSelect(null); }}
      style={{ touchAction: "none" }}
    >
      {/* opaque sky: a transparent canvas let low-alpha pixels show the page through as white slabs */}
      <color attach="background" args={[dark ? "#1C1A17" : "#EEEBE4"]} />
      <fog attach="fog" args={[dark ? "#1C1A17" : "#EEEBE4", R * 2.2, R * 5]} />
      <hemisphereLight args={["#FFFFFF", "#B9AE98", 1.1]} />
      <ambientLight intensity={0.18} />
      <directionalLight
        castShadow
        position={[R * 0.55, R * 1.05, R * 0.45]}
        intensity={2.1}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-R * 0.9}
        shadow-camera-right={R * 0.9}
        shadow-camera-top={R * 0.9}
        shadow-camera-bottom={-R * 0.9}
        shadow-camera-near={1}
        shadow-camera-far={R * 4}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      <Template unit={unit} doc={doc} dollhouse={p.dollhouse} />
      {doc.objects.map((o) => (
        <ObjectNode key={o.id} o={o} selected={o.id === selectedId} onPick={onPick} register={register} />
      ))}
      {target && selected && !selected.locked && (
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
      {p.showGrid && (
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
      <OrbitControls makeDefault enableDamping dampingFactor={0.08} maxPolarAngle={Math.PI / 2 - 0.04} minDistance={2} maxDistance={R * 3} autoRotate={p.cam.preset === "orbit"} autoRotateSpeed={0.7} />
      <CameraRig cam={p.cam} R={R} targetY={targetY} />
      <CompassSync compassRef={p.compassRef} north={northAngle(unit)} />
      <ApiBridge apiRef={p.apiRef} />
    </Canvas>
  );
}
