"use client";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import * as THREE from "three";
import { Canvas, useThree } from "@react-three/fiber";
import { Environment, Lightformer, OrbitControls } from "@react-three/drei";
import { LIBRARY, libById, type LibItem } from "@/lib/scene/library";
import { triCount } from "@/lib/scene/models/kit";
import { setWind } from "@/lib/scene/vegetation/wind";
import { glbVersion, onGlbChange } from "@/lib/scene/models/glb";

interface Placed { it: LibItem; x: number; z: number }

function layout(items: LibItem[], rowW: number): Placed[] {
  const out: Placed[] = [];
  let x = 0, z = 0, rowD = 0;
  for (const it of items) {
    const w = it.size[0] + 0.6, d = it.size[1] + 0.6;
    if (x + w > rowW && x > 0) { x = 0; z += rowD; rowD = 0; }
    out.push({ it, x: x + w / 2, z: z + d / 2 });
    x += w; rowD = Math.max(rowD, d);
  }
  const maxX = Math.max(...out.map((p) => p.x + p.it.size[0] / 2)), maxZ = Math.max(...out.map((p) => p.z + p.it.size[1] / 2));
  for (const p of out) { p.x -= maxX / 2; p.z -= maxZ / 2; }
  return out;
}

function Fit({ placed, view }: { placed: Placed[]; view: string }) {
  const { camera, controls } = useThree() as unknown as { camera: THREE.PerspectiveCamera; controls: { target: THREE.Vector3; update: () => void } | null };
  useEffect(() => {
    const box = new THREE.Box3();
    for (const p of placed) box.union(new THREE.Box3(new THREE.Vector3(p.x - p.it.size[0] / 2, 0, p.z - p.it.size[1] / 2), new THREE.Vector3(p.x + p.it.size[0] / 2, p.it.size[2], p.z + p.it.size[1] / 2)));
    const s = box.getBoundingSphere(new THREE.Sphere());
    const dir = view === "front" ? new THREE.Vector3(0, 0.18, 1) : view === "top" ? new THREE.Vector3(0, 1, 0.02) : view === "side" ? new THREE.Vector3(1, 0.2, 0.05) : view === "back" ? new THREE.Vector3(-0.6, 0.5, -1) : new THREE.Vector3(0.75, 0.62, 1);
    dir.normalize();
    const dist = (s.radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2))) * (view === "iso" ? 0.62 : 0.75);
    camera.position.copy(s.center).addScaledVector(dir, dist);
    camera.near = 0.05; camera.far = dist * 5; camera.updateProjectionMatrix();
    camera.lookAt(s.center);
    if (controls) { controls.target.copy(s.center); controls.update(); }
    (window as unknown as { __libReady?: boolean }).__libReady = true;
  }, [placed, view, camera, controls]);
  return null;
}

export default function Showroom() {
  const [q, setQ] = useState<URLSearchParams | null>(null);
  useEffect(() => { setQ(new URLSearchParams(window.location.search)); }, []);
  const items = useMemo(() => {
    if (!q) return [];
    const ids = q.get("ids")?.split(",").filter(Boolean);
    const cat = q.get("cat");
    return ids ? ids.map((i) => libById(i)).filter(Boolean) as LibItem[] : LIBRARY.filter((i) => !cat || i.category === cat);
  }, [q]);
  const rowW = Number(q?.get("row") ?? 0) || Math.max(4, Math.sqrt(items.reduce((a, i) => a + (i.size[0] + 0.6) * (i.size[1] + 0.6), 0)) * 1.3);
  const placed = useMemo(() => layout(items, rowW), [items, rowW]);
  const view = q?.get("view") ?? "iso";
  const built = useMemo(() => placed.map((p) => p.it.build(q?.get("color") ?? p.it.color)), [placed, q]);
  // photo-real models swap in after load: recount then
  const glbV = useSyncExternalStore(onGlbChange, glbVersion, () => 0);
  useEffect(() => { if (q?.get("wind") === "0") setWind(false); }, [q]);
  useEffect(() => {
    const meshes = (g: THREE.Object3D) => { const out: THREE.Mesh[] = []; g.traverse((o) => { if ((o as THREE.Mesh).isMesh) out.push(o as THREE.Mesh); }); return out; };
    (window as unknown as { __libStats?: unknown }).__libStats = placed.map((p, i) => {
      const ms = meshes(built[i]);
      return { id: p.it.id, tris: triCount(built[i]), draws: ms.length, glb: !!p.it.glb, parts: ms.map((c) => `${(c.material as THREE.Material).name || (c.material as THREE.Material).userData?.derivedFrom || "?"}:${triCount(c)}`) };
    });
  }, [placed, built, glbV]);
  if (!q) return null;
  return (
    <div style={{ position: "fixed", inset: 0, background: "#E9E5DD" }}>
      <Canvas shadows dpr={[1, 1.5]} gl={{ preserveDrawingBuffer: true, toneMapping: THREE.NeutralToneMapping, antialias: true }} camera={{ fov: 32 }}>
        <color attach="background" args={["#E9E5DD"]} />
        <hemisphereLight args={["#FFFFFF", "#B9AE98", 0.55]} />
        <directionalLight castShadow position={[-8, 14, 10]} intensity={2.4} color="#FFF3E2" shadow-mapSize={[4096, 4096]} shadow-camera-left={-25} shadow-camera-right={25} shadow-camera-top={25} shadow-camera-bottom={-25} shadow-bias={-0.0003} shadow-normalBias={0.02} />
        <Environment resolution={256} frames={1}>
          <Lightformer form="rect" intensity={2.2} position={[0, 6, 6]} scale={[12, 4, 1]} color="#FFFFFF" />
          <Lightformer form="rect" intensity={1.2} position={[-8, 3, -2]} rotation={[0, Math.PI / 2, 0]} scale={[8, 3, 1]} color="#EAF2FF" />
          <Lightformer form="rect" intensity={0.8} position={[8, 2, 0]} rotation={[0, -Math.PI / 2, 0]} scale={[8, 3, 1]} color="#FFE8CC" />
          <Lightformer form="rect" intensity={0.6} position={[0, -2, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[30, 30, 1]} color="#D8C9AE" />
          <Lightformer form="rect" intensity={1.0} position={[0, 12, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[30, 30, 1]} color="#CFE0F2" />
        </Environment>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[200, 200]} />
          <meshStandardMaterial color="#DCD6CB" roughness={0.95} />
        </mesh>
        {placed.map((p, i) => (
          <group key={p.it.id} position={[p.x, 0, p.z]}>
            <primitive object={built[i]} />
          </group>
        ))}
        <OrbitControls makeDefault />
        <Fit placed={placed} view={view} />
      </Canvas>
    </div>
  );
}
