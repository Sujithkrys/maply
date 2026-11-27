"use client";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import type { Unit } from "@/lib/mock";
import type { Vec3 } from "@/lib/scene/types";
import { sceneInfo } from "@/lib/scene/templates";
import type { Look } from "./render/look";

/**
 * Sky, haze, sun and image-based light, driven by the sun position (lib/scene/sun.ts) through the
 * time-of-day look (render/look.ts). No files: the environment map is rendered once from a gradient
 * sky dome + soft Lightformers, so glass and metals get real reflections.
 */
export const SKY_LAYER = 1;

export interface RigProps {
  unit: Unit;
  /** scene radius used for fog and the sun distance */
  R: number;
  /** shadow focus: centre XZ and half extent (m) */
  focus: { x: number; z: number; half: number };
  dir: Vec3;
  look: Look;
  tier: "lite" | "standard";
  sunRef?: React.RefObject<THREE.DirectionalLight | null>;
  /** night light points from the builder (group.userData.lamps, world xyz) */
  lamps?: Vec3[];
}

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vDir = w.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const SKY_FRAG = /* glsl */ `
uniform vec3 zenith; uniform vec3 horizon; uniform vec3 ground; uniform vec3 haze;
uniform vec3 sunDir; uniform vec3 sunCol; uniform float glow; uniform float disc; uniform float gain;
varying vec3 vDir;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = h > 0.0 ? mix(horizon, zenith, pow(smoothstep(0.0, 1.0, h), 0.45)) : mix(horizon, ground, smoothstep(0.0, 0.12, -h));
  col = mix(col, haze, exp(-abs(h) * 14.0) * 0.7);
  // faint high cloud banding
  float band = sin(d.x * 3.1 + d.z * 1.7 + h * 9.0) * 0.5 + 0.5;
  col *= 1.0 + 0.035 * band * smoothstep(0.05, 0.5, h);
  float s = max(dot(d, normalize(sunDir)), 0.0);
  col += sunCol * (pow(s, 900.0) * disc + pow(s, 14.0) * 0.22 * glow + pow(s, 3.0) * 0.07 * glow);
  col *= gain;
  // dithering against banding in 8-bit output
  col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function useSkyMaterial() {
  return useMemo(() => new THREE.ShaderMaterial({
    uniforms: {
      zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, ground: { value: new THREE.Color() }, haze: { value: new THREE.Color() },
      sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, glow: { value: 0 }, disc: { value: 0 }, gain: { value: 1 },
    },
    vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
  }), []);
}
function setSky(m: THREE.ShaderMaterial, look: Look, dir: Vec3, o: { env: boolean; studio?: boolean }) {
  const u = m.uniforms;
  (u.zenith.value as THREE.Color).set(look.zenith);
  (u.horizon.value as THREE.Color).set(look.horizon);
  // flats (dollhouse cut-aways) sit on a warm neutral "studio" floor instead of a horizon
  (u.ground.value as THREE.Color).set(o.env ? look.bounce : o.studio ? (look.night > 0.5 ? "#2A2C33" : "#E6E2DB") : look.haze);
  (u.haze.value as THREE.Color).set(look.haze);
  (u.sunDir.value as THREE.Vector3).set(dir[0], dir[1], dir[2]);
  (u.sunCol.value as THREE.Color).set(look.sun);
  u.glow.value = o.env ? 0 : look.glow;
  u.disc.value = o.env ? 0 : look.night > 0.5 ? 0 : 3;
  u.gain.value = o.env ? look.envI * look.exposure : 1;
}

/** Visible sky: big gradient dome (direction from the camera), drawn first, on layer 1 only. */
function SkyDome({ look, dir, studio }: { look: Look; dir: Vec3; studio: boolean }) {
  const mat = useSkyMaterial();
  const ref = useRef<THREE.Mesh>(null);
  useLayoutEffect(() => setSky(mat, look, dir, { env: false, studio }), [mat, look, dir, studio]);
  // layer 1: seen by the main camera, ignored by contact-shadow / env / shadow cameras
  useLayoutEffect(() => { ref.current?.layers.set(SKY_LAYER); }, []);
  return (
    <mesh ref={ref} material={mat} renderOrder={-10} frustumCulled={false} raycast={() => null}>
      <sphereGeometry args={[420, 48, 24]} />
    </mesh>
  );
}

/** Sky dome as seen by the environment cube camera (no sun disc, ground = warm bounce). */
function EnvDome({ look, dir }: { look: Look; dir: Vec3 }) {
  const mat = useSkyMaterial();
  useLayoutEffect(() => setSky(mat, look, dir, { env: true }), [mat, look, dir]);
  return (
    <mesh material={mat} scale={50}>
      <sphereGeometry args={[1, 32, 16]} />
    </mesh>
  );
}

/** keep the subject crisp and fade the far context: fog starts just behind the orbit target */
function FogFollow({ R }: { R: number }) {
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, scene, controls }) => {
    const f = scene.fog as THREE.Fog | null;
    if (!f) return;
    const t = (controls as unknown as { target?: THREE.Vector3 } | null)?.target;
    const d = t ? camera.position.distanceTo(t) : v.setFromMatrixPosition(camera.matrixWorld).length();
    f.near = d + R * 0.35;
    f.far = d + R * 2.4;
  });
  return null;
}

export function SunRig({ unit, R, focus, dir, look, tier, sunRef, lamps }: RigProps) {
  const L = Math.max(30, focus.half * 3);
  const pos: Vec3 = [focus.x + dir[0] * L, dir[1] * L, focus.z + dir[2] * L];
  const light = useRef<THREE.DirectionalLight>(null);
  const S = focus.half;
  // Lite keeps sun shadows on a small map; SceneCanvas bakes them (no per-frame shadow pass)
  const shadows = true;
  useLayoutEffect(() => {
    const l = light.current;
    if (!l) return;
    if (sunRef) (sunRef as React.MutableRefObject<THREE.DirectionalLight | null>).current = l;
    l.target.position.set(focus.x, 0, focus.z);
    l.target.updateMatrixWorld();
    const c = l.shadow.camera;
    c.left = -S; c.right = S; c.top = S; c.bottom = -S; c.near = 0.5; c.far = L * 2 + S;
    c.updateProjectionMatrix();
    l.shadow.needsUpdate = true;
  }, [S, L, focus.x, focus.z, sunRef]);
  // direction cue for the key softbox in the environment
  const kd = new THREE.Vector3(dir[0], Math.max(0.25, dir[1]), dir[2]).normalize();
  const night = look.night;
  const ex = look.exposure;
  return (
    <>
      <SkyDome look={look} dir={dir} studio={unit.kind === "flat"} />
      <fog attach="fog" args={[look.haze, R * 2.6, R * 8]} />
      <FogFollow R={R} />
      <hemisphereLight args={[look.hemiSky, look.hemiGround, look.hemiI * ex]} />
      <directionalLight
        ref={light}
        castShadow={shadows}
        position={pos}
        color={look.sun}
        intensity={look.sunI * ex}
        shadow-mapSize={tier === "lite" ? [1024, 1024] : [2048, 2048]}
        shadow-bias={-0.00025}
        shadow-normalBias={0.025}
        shadow-radius={3}
      />
      <Environment resolution={tier === "lite" ? 128 : 256} frames={1} background={false}>
        <EnvDome look={look} dir={dir} />
        {/* key softbox on the sun side + two neutral fills: soft speculars on glass, metal and polished floors */}
        <Lightformer form="rect" intensity={look.keyI * 2.2 * ex} color={look.key} position={[kd.x * 20, kd.y * 20, kd.z * 20]} scale={[16, 9, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={look.keyI * 0.7 * ex} color={look.zenith} position={[-kd.x * 18, 14, -kd.z * 18]} scale={[22, 8, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={look.keyI * 0.5 * ex} color="#FFFFFF" position={[0, 22, 0]} rotation-x={Math.PI / 2} scale={[24, 24, 1]} />
        <Lightformer form="rect" intensity={look.bounceI} color={look.bounce} position={[0, -4, 0]} rotation-x={-Math.PI / 2} scale={[40, 40, 1]} />
        {night > 0.3 && <Lightformer form="ring" intensity={night * 1.2} color="#FFB867" position={[0, 2, 18]} scale={4} target={[0, 0, 0]} />}
      </Environment>
      {night > 0.2 && <Lamps unit={unit} k={night} points={lamps} focus={focus} />}
    </>
  );
}

/** Warm practical lights once the sun is down ("dusk with lights on"). */
function Lamps({ unit, k, points, focus }: { unit: Unit; k: number; points?: Vec3[]; focus: RigProps["focus"] }) {
  // builder fixtures first (wall lights, bollards, gate lamps); a few real lights, nearest the subject
  const fixtures = useMemo(() => (points ?? [])
    .map((p) => ({ p, d: Math.hypot(p[0] - focus.x, p[2] - focus.z) }))
    .sort((a, b) => a.d - b.d).slice(0, 6).map((x) => x.p), [points, focus.x, focus.z]);
  const spots = useMemo(() => {
    const info = sceneInfo(unit);
    return unit.kind === "plot"
      ? ([info.anchors.entry, info.anchors.gate].filter(Boolean) as [number, number][])
      : (info.roomRects ?? []).filter((r) => r.kind === "living" || r.kind === "bedroom" || r.kind === "dining" || r.kind === "kitchen").map((r) => [r.x, r.z] as [number, number]);
  }, [unit]);
  const plot = unit.kind === "plot";
  if (fixtures.length) {
    return (
      <>
        {fixtures.map(([x, y, z], i) => (
          <pointLight key={i} position={[x, y - 0.15, z]} color="#FFB870" intensity={7 * k} distance={6} decay={2} />
        ))}
        {plot && spots.slice(0, 1).map(([x, z], i) => <pointLight key={`e${i}`} position={[x, 2.8, z]} color="#FFB870" intensity={18 * k} distance={10} decay={2} />)}
      </>
    );
  }
  return (
    <>
      {spots.map(([x, z], i) => (
        <pointLight key={i} position={[x, plot ? 2.8 : 2.3, z]} color="#FFB870" intensity={(plot ? 26 : 12) * k} distance={plot ? 12 : 7} decay={2} />
      ))}
    </>
  );
}
