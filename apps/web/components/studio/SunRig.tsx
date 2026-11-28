"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import type { Unit } from "@/lib/mock";
import type { Vec3 } from "@/lib/scene/types";
import { sceneInfo } from "@/lib/scene/templates";
import type { Look } from "./render/look";
import { hdriFor, loadHdri, type Hdri } from "./render/hdri";

/**
 * Sky, haze, sun and image-based light, driven by the sun position (lib/scene/sun.ts) through the
 * time-of-day look (render/look.ts). No files: the environment map is rendered once from a gradient
 * sky dome + soft Lightformers, so glass and metals get real reflections.
 *
 * Visible sky (art direction §3): deep blue zenith to a warm hazy horizon, a few soft procedural
 * clouds, a distant tree-line / hills silhouette so the horizon is never an empty line; at night a
 * deep gradient with a moon glow, stars and a faint warm city glow on the horizon.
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
uniform vec3 zenith; uniform vec3 horizon; uniform vec3 ground; uniform vec3 haze; uniform vec3 far; uniform vec3 cloudCol;
uniform vec3 sunDir; uniform vec3 moonDir; uniform vec3 sunCol; uniform float glow; uniform float disc; uniform float gain;
uniform float night; uniform float clouds; uniform float detail;
uniform sampler2D hdri; uniform float hdriMix; uniform float hdriRot; uniform float hdriGain; uniform float hdriClip;
varying vec3 vDir;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < CLOUD_OCT; i++) { s += a * vnoise(p); p = p * 2.07 + vec2(17.1, 9.3); a *= 0.5; }
  return s / (1.0 - pow(0.5, float(CLOUD_OCT)));
}
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  float hp = max(h, 0.0);
  // a long, soft gradient (photographic sky): the zenith blue builds slowly, a warm haze band hugs the horizon
  vec3 col = h > 0.0 ? mix(horizon, zenith, 1.0 - exp(-hp * 4.5)) : mix(horizon, ground, smoothstep(0.0, 0.12, -h));
  col = mix(col, haze, exp(-abs(h) * 20.0) * 0.8);
  float s = max(dot(d, normalize(sunDir)), 0.0);
  vec3 glowCol = sunCol * (pow(s, 14.0) * 0.22 * glow + pow(s, 3.0) * 0.08 * glow);
  col += glowCol;
#ifdef VISIBLE
  vec2 cxz = normalize(d.xz + 1e-5);
  // night: stars and a moon (hidden by clouds below)
  float starMask = 0.0;
  if (night > 0.05 && h > 0.0) {
    vec3 sd = d * 190.0;
    vec3 cell = floor(sd);
    float r = hash(cell.xy + cell.z * 7.31);
    float pt = smoothstep(0.32, 0.0, length(fract(sd) - 0.5));
    starMask = step(0.996, r) * pt * (0.35 + 0.9 * hash(cell.zx + 3.1)) * smoothstep(0.04, 0.35, h);
    float m = max(dot(d, normalize(moonDir)), 0.0);
    col += vec3(0.55, 0.62, 0.8) * (pow(m, 90.0) * 0.18 + pow(m, 9.0) * 0.05) * night;
    col += vec3(1.0, 0.97, 0.9) * smoothstep(0.99975, 0.99985, m) * 1.6 * night;
    // warm sodium / city glow just above the horizon
    col += vec3(0.30, 0.17, 0.08) * exp(-abs(h) * 16.0) * 0.32 * night;
  }
  // a few soft clouds: lit on the sun side, cooler underneath, thinning towards the horizon
  float ca = 0.0;
  if (h > 0.0 && clouds > 0.0) {
    vec2 uv = d.xz / (h + 0.12) * 2.4;
    float n = fbm(uv + vec2(4.7, 1.9));
    float lo = 0.72 - clouds * 0.34;
    ca = smoothstep(lo, lo + 0.24, n) * smoothstep(0.015, 0.16, h) * 0.9;
    float lit = 0.72 + 0.28 * smoothstep(lo, lo + 0.45, n) + 0.35 * pow(s, 6.0);
    vec3 cc = mix(mix(zenith, horizon, 0.5) * 1.15, cloudCol, 0.7) * lit;
    col = mix(col, cc, ca);
  }
  col += vec3(0.85, 0.9, 1.0) * starMask * night * (1.0 - ca);
  // distant hills and a tree-line on the horizon, faded into the haze (aerial perspective)
  if (detail > 0.5) {
    float hill = 0.008 + 0.016 * vnoise(cxz * 2.3 + 11.0) + 0.004 * vnoise(cxz * 9.0);
    float hillA = smoothstep(hill + 0.0015, hill - 0.0015, h);
    col = mix(col, mix(far, haze, 0.8), hillA);
    float tree = 0.006 + 0.013 * vnoise(cxz * 5.0 + 3.0) + 0.007 * vnoise(cxz * 38.0) + 0.004 * vnoise(cxz * 120.0);
    float treeA = smoothstep(tree + 0.0012, tree - 0.0012, h);
    col = mix(col, mix(far, haze, mix(0.62, 0.42, clamp(h / tree, 0.0, 1.0))), treeA);
  }
  col += sunCol * pow(s, 900.0) * disc;
#else
  // environment: crossfade the procedural dome into the real HDRI (rotated onto our sun, sun clipped,
  // brightness normalised to the look) once it has loaded
  if (hdriMix > 0.0) {
    float az = atan(d.z, d.x) + hdriRot;
    vec2 huv = vec2(az / 6.2831853 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.14159265 + 0.5);
    vec3 hc = min(texture2D(hdri, huv).rgb, vec3(hdriClip)) * hdriGain;
    col = mix(col, hc, hdriMix);
  }
#endif
  col *= gain;
  // dithering against banding in 8-bit output
  col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function useSkyMaterial(visible: boolean, lite: boolean) {
  return useMemo(() => new THREE.ShaderMaterial({
    uniforms: {
      zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, ground: { value: new THREE.Color() }, haze: { value: new THREE.Color() },
      far: { value: new THREE.Color() }, cloudCol: { value: new THREE.Color() },
      sunDir: { value: new THREE.Vector3(0, 1, 0) }, moonDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() },
      glow: { value: 0 }, disc: { value: 0 }, gain: { value: 1 }, night: { value: 0 }, clouds: { value: 0 }, detail: { value: 1 },
      hdri: { value: null }, hdriMix: { value: 0 }, hdriRot: { value: 0 }, hdriGain: { value: 1 }, hdriClip: { value: 8 },
    },
    defines: { CLOUD_OCT: lite ? 3 : 4, ...(visible ? { VISIBLE: 1 } : {}) },
    vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
  }), [visible, lite]);
}
function setSky(m: THREE.ShaderMaterial, look: Look, dir: Vec3, o: { env: boolean; studio?: boolean }) {
  const u = m.uniforms;
  (u.zenith.value as THREE.Color).set(look.zenith);
  (u.horizon.value as THREE.Color).set(look.horizon);
  // flats (dollhouse cut-aways) sit on a warm neutral "studio" floor instead of a horizon
  (u.ground.value as THREE.Color).set(o.env ? look.bounce : o.studio ? (look.night > 0.5 ? "#23252C" : "#E9E3D8") : look.haze);
  (u.haze.value as THREE.Color).set(look.haze);
  (u.far.value as THREE.Color).set(look.far);
  (u.cloudCol.value as THREE.Color).set(look.cloud);
  (u.sunDir.value as THREE.Vector3).set(dir[0], dir[1], dir[2]);
  // the night key comes from the moon: same azimuth, higher in the sky
  (u.moonDir.value as THREE.Vector3).set(dir[0], 0.62, dir[2]).normalize();
  (u.sunCol.value as THREE.Color).set(look.sun);
  u.glow.value = o.env ? 0 : look.glow * (1 - look.night);
  u.disc.value = o.env ? 0 : look.night > 0.5 ? 0 : 3;
  u.gain.value = o.env ? look.envI * look.exposure : 1;
  u.night.value = look.night;
  u.clouds.value = look.clouds;
  u.detail.value = o.studio ? 0 : 1;
}

/** Visible sky: big gradient dome (direction from the camera), drawn first, on layer 1 only. */
function SkyDome({ look, dir, studio, lite }: { look: Look; dir: Vec3; studio: boolean; lite: boolean }) {
  const mat = useSkyMaterial(true, lite);
  const ref = useRef<THREE.Mesh>(null);
  useEffect(() => () => mat.dispose(), [mat]);
  useLayoutEffect(() => setSky(mat, look, dir, { env: false, studio }), [mat, look, dir, studio]);
  // layer 1: seen by the main camera, ignored by contact-shadow / env / shadow cameras
  useLayoutEffect(() => { ref.current?.layers.set(SKY_LAYER); }, []);
  return (
    <mesh ref={ref} material={mat} renderOrder={-10} frustumCulled={false} raycast={() => null}>
      <sphereGeometry args={[420, 48, 24]} />
    </mesh>
  );
}

const lum = (hex: string) => { const c = new THREE.Color(hex); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; };

/**
 * Sky dome as seen by the environment cube camera (no sun disc, ground = warm bounce), crossfading
 * into the real HDRI for the mood once it has loaded. While fading the env cube re-renders every
 * frame (`onFade(true)`); after that it is static again.
 */
function EnvDome({ look, dir, hdri, onFade }: { look: Look; dir: Vec3; hdri: Hdri | null; onFade: (v: boolean) => void }) {
  const mat = useSkyMaterial(false, true);
  const mix = useRef(0);
  const invalidate = useThree((st) => st.invalidate);
  useLayoutEffect(() => {
    setSky(mat, look, dir, { env: true });
    const u = mat.uniforms;
    if (hdri) {
      // normalise the HDRI to the brightness of the procedural dome for this time of day
      const proc = 0.5 * (0.6 * lum(look.zenith) + 0.4 * lum(look.horizon)) + 0.5 * lum(look.bounce);
      u.hdri.value = hdri.tex;
      u.hdriGain.value = (proc / hdri.mean) * 1.1;
      u.hdriClip.value = hdri.mean * 7;
      u.hdriRot.value = hdri.sunAz - Math.atan2(dir[2], dir[0]);
    }
  }, [mat, look, dir, hdri]);
  useEffect(() => {
    if (!hdri) return;
    mix.current = 0;
    mat.uniforms.hdriMix.value = 0;
    onFade(true);
  }, [hdri, mat, onFade]);
  useFrame((_, dt) => {
    if (!hdri || mix.current >= 1) return;
    mix.current = Math.min(1, mix.current + Math.min(dt, 0.05) / 0.8);
    mat.uniforms.hdriMix.value = mix.current * 0.85;
    if (mix.current >= 1) onFade(false);
    else invalidate();
  });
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

export function SunRig({ unit, R, focus, dir: sunDir, look, tier, sunRef, lamps }: RigProps) {
  // dollhouse flats: a low golden sun is blocked by the cut walls and leaves every room in shade, so
  // the key never drops below ~30 degrees there (still low enough for sun patches through windows)
  const dir = useMemo<Vec3>(() => {
    if (unit.kind === "plot" || sunDir[1] >= 0.5) return sunDir;
    const h = Math.hypot(sunDir[0], sunDir[2]) || 1, c = Math.sqrt(1 - 0.25);
    return [(sunDir[0] / h) * c, 0.5, (sunDir[2] / h) * c];
  }, [unit.kind, sunDir]);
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
  const plot = unit.kind === "plot";
  // photographer's fill card: when the sun is behind / beside the road-facing front (+Z), a soft
  // shadowless fill from the street side keeps the facade from going flat. Flats get a faint one.
  const backlit = plot ? THREE.MathUtils.smoothstep(-dir[2], -0.2, 0.45) : 0.35;
  const fillPos = useMemo<Vec3>(() => {
    const v = new THREE.Vector3(-dir[0] * 0.35, 0.55, 1).normalize().multiplyScalar(L);
    return [focus.x + v.x, v.y, focus.z + v.z];
  }, [dir, L, focus.x, focus.z]);
  const fillTarget = useRef<THREE.Object3D>(null);
  const fill = useRef<THREE.DirectionalLight>(null);
  // real HDRI ambient + reflections per mood (lazy, cached); procedural env until it arrives
  const hdriName = hdriFor(plot ? "plot" : "flat", night, look.glow);
  const [hdri, setHdri] = useState<Hdri | null>(null);
  const [fading, setFading] = useState(false);
  useEffect(() => {
    let alive = true;
    loadHdri(hdriName).then((h) => { if (alive && h) setHdri(h); });
    return () => { alive = false; };
  }, [hdriName]);
  const fillI = look.fillI * ex * Math.max(backlit, night > 0.5 ? 1 : 0);
  const fillOn = fillI > 0.01;
  useLayoutEffect(() => {
    const l = fill.current, t = fillTarget.current;
    if (l && t) { l.target = t; t.position.set(focus.x, 1.5, focus.z); t.updateMatrixWorld(); }
  }, [focus.x, focus.z, fillOn]);
  return (
    <>
      <SkyDome look={look} dir={dir} studio={!plot} lite={tier === "lite"} />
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
      <object3D ref={fillTarget} />
      {fillOn && <directionalLight ref={fill} position={fillPos} color={look.fill} intensity={fillI} />}
      <Environment resolution={tier === "lite" ? 128 : 256} frames={fading ? Infinity : 1} background={false}>
        <EnvDome look={look} dir={dir} hdri={hdri} onFade={setFading} />
        {/* key softbox on the sun side + two neutral fills: soft speculars on glass, metal and polished floors */}
        <Lightformer form="rect" intensity={look.keyI * 2.2 * ex} color={look.key} position={[kd.x * 20, kd.y * 20, kd.z * 20]} scale={[16, 9, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={look.keyI * 0.7 * ex} color={look.zenith} position={[-kd.x * 18, 14, -kd.z * 18]} scale={[22, 8, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={look.keyI * 0.45 * ex * (1 - night)} color="#FFFFFF" position={[0, 22, 0]} rotation-x={Math.PI / 2} scale={[24, 24, 1]} />
        <Lightformer form="rect" intensity={look.bounceI} color={look.bounce} position={[0, -4, 0]} rotation-x={-Math.PI / 2} scale={[40, 40, 1]} />
        {night > 0.3 && <Lightformer form="ring" intensity={night * 0.8} color="#FFB867" position={[0, 2, 18]} scale={4} target={[0, 0, 0]} />}
      </Environment>
      {night > 0.2 && <Lamps unit={unit} k={night} points={lamps} focus={focus} lite={tier === "lite"} />}
      {!plot && <InteriorLights night={night} warm={Math.max(0, Math.min(1, (look.glow - 0.5) / 0.35))} lite={tier === "lite"} rebuild={lamps} />}
    </>
  );
}

/**
 * Interior builder lights (userData.interiorLight + userData.baseIntensity, warm 3000K, no shadows):
 * off in Lite (each light costs every fragment on budget phones), boosted after dusk so rooms glow. By full
 * daylight (Morning) they are dimmer and closer to neutral (~4000K): at 3000K they turned morning interiors as
 * amber as golden hour, so the time-of-day chips looked alike. `warm`: 0 in daylight, 1 by golden hour.
 */
const LAMP_WARM = new THREE.Color("#FFC88A"), LAMP_DAY = new THREE.Color("#FFE6CC");
function InteriorLights({ night, warm, lite, rebuild }: { night: number; warm: number; lite: boolean; rebuild?: unknown }) {
  const scene = useThree((st) => st.scene);
  const invalidate = useThree((st) => st.invalidate);
  useEffect(() => {
    const apply = () => {
      scene.traverse((o) => {
        const l = o as THREE.Light;
        if (!l.isLight || !l.userData?.interiorLight) return;
        const base = typeof l.userData.baseIntensity === "number" ? l.userData.baseIntensity : l.intensity;
        l.userData.baseIntensity = base;
        l.visible = !lite;
        const w = Math.max(warm, night);
        l.intensity = base * (1 + 0.8 * night) * (0.6 + 0.4 * w);
        // flames (the mandir's diya glow) keep their colour
        if (!l.userData.flame) l.color.copy(LAMP_DAY).lerp(LAMP_WARM, w);
      });
      invalidate();
    };
    apply();
    const t1 = setTimeout(apply, 300), t2 = setTimeout(apply, 2500);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [scene, night, warm, lite, rebuild, invalidate]);
  return null;
}

/* ---------------------------------------------------------------------------------------------
 * Night practicals. Builder fixtures (wall lights, bollards, downlights) come in as points; lamp
 * posts (scene objects with an emissive bulb) and lit ground-floor windows are found in the scene
 * graph, so warm light spills onto the lawn, the drive and the street without builder changes.
 * --------------------------------------------------------------------------------------------- */
interface Practicals { posts: Vec3[]; windows: Vec3[] }

const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _n = new THREE.Vector3();
function findPracticals(scene: THREE.Scene, focus: RigProps["focus"]): Practicals {
  const posts: Vec3[] = [];
  const win = new Map<string, { area: number; p: THREE.Vector3; n: THREE.Vector3 }>();
  scene.updateMatrixWorld();
  scene.traverse((o) => {
    const me = o as THREE.Mesh;
    if (!me.isMesh || !me.visible || Array.isArray(me.material)) return;
    const m = me.material as THREE.MeshStandardMaterial;
    const id = m.userData?.lib ?? m.userData?.derivedFrom;
    if (id === "led.warm" && m.userData?.derivedFrom && me.geometry.attributes.position) {
      // an emissive bulb up high = a lamp post head
      me.getWorldPosition(_v);
      if (_v.y > 2.4 && !posts.some((p) => Math.hypot(p[0] - _v.x, p[2] - _v.z) < 1.5)) posts.push([_v.x, _v.y - 0.15, _v.z]);
      return;
    }
    if (id !== "glass.window") return;
    // lit windows: cluster the vertical, outward-facing glass triangles of the (merged) window glass
    const pos = me.geometry.attributes.position as THREE.BufferAttribute;
    const idx = me.geometry.index;
    const tri = idx ? idx.count / 3 : pos.count / 3;
    if (tri > 6000) return;
    for (let t = 0; t < tri; t++) {
      const i0 = idx ? idx.getX(t * 3) : t * 3, i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      _a.fromBufferAttribute(pos, i0).applyMatrix4(me.matrixWorld);
      _b.fromBufferAttribute(pos, i1).applyMatrix4(me.matrixWorld);
      _c.fromBufferAttribute(pos, i2).applyMatrix4(me.matrixWorld);
      _n.subVectors(_b, _a).cross(_v.subVectors(_c, _a));
      const area = _n.length() / 2;
      if (area < 0.05) continue;
      _n.normalize();
      if (Math.abs(_n.y) > 0.3) continue;
      const cx = (_a.x + _b.x + _c.x) / 3, cy = (_a.y + _b.y + _c.y) / 3, cz = (_a.z + _b.z + _c.z) / 3;
      if (cy > 3.4 || cy < 0.3) continue; // ground floor only (light reaching the ground)
      // keep the outward face: normal pointing away from the house centre
      if (_n.x * (cx - focus.x) + _n.z * (cz - focus.z) < 0) continue;
      const key = `${Math.round(cx / 1.6)},${Math.round(cz / 1.6)}`;
      const w = win.get(key);
      if (w) { w.area += area; w.p.addScaledVector(new THREE.Vector3(cx, cy, cz), area); }
      else win.set(key, { area, p: new THREE.Vector3(cx, cy, cz).multiplyScalar(area), n: _n.clone() });
    }
  });
  const windows = [...win.values()].filter((w) => w.area > 0.6)
    // prefer big windows on the road-facing front (+Z)
    .sort((a, b) => b.area * (1 + Math.max(0, b.n.z)) - a.area * (1 + Math.max(0, a.n.z)))
    .map((w) => { const p = w.p.multiplyScalar(1 / w.area).addScaledVector(w.n, 1.1); return [p.x, Math.max(1.2, p.y - 0.2), p.z] as Vec3; });
  posts.sort((a, b) => Math.hypot(a[0] - focus.x, a[2] - focus.z) - Math.hypot(b[0] - focus.x, b[2] - focus.z));
  return { posts, windows };
}

/** Warm practical lights once the sun is down ("dusk with lights on"). */
function Lamps({ unit, k, points, focus, lite }: { unit: Unit; k: number; points?: Vec3[]; focus: RigProps["focus"]; lite: boolean }) {
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);
  const [found, setFound] = useState<Practicals>({ posts: [], windows: [] });
  const plot = unit.kind === "plot";
  // scan after the template has been (re)built; again a little later for lazily added objects
  useEffect(() => {
    if (!plot) return;
    const run = () => { setFound(findPracticals(scene, focus)); invalidate(); };
    const t1 = setTimeout(run, 300), t2 = setTimeout(run, 2500);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [scene, focus, points, plot, invalidate]);
  // builder fixtures first (wall lights, bollards, gate lamps); a few real lights, nearest the subject
  const fixtures = useMemo(() => (points ?? [])
    .map((p) => ({ p, d: Math.hypot(p[0] - focus.x, p[2] - focus.z) }))
    .sort((a, b) => a.d - b.d).slice(0, lite ? 2 : 4).map((x) => x.p), [points, focus.x, focus.z, lite]);
  const spots = useMemo(() => {
    const info = sceneInfo(unit);
    return plot
      ? ([info.anchors.entry, info.anchors.gate].filter(Boolean) as [number, number][])
      : (info.roomRects ?? []).filter((r) => r.kind === "living" || r.kind === "bedroom" || r.kind === "dining" || r.kind === "kitchen").map((r) => [r.x, r.z] as [number, number]);
  }, [unit, plot]);
  const warm = "#FFB46A";
  if (!plot) {
    // flats: warm 3000K pools in the main rooms
    return (
      <>
        {spots.slice(0, lite ? 2 : 3).map(([x, z], i) => (
          <pointLight key={i} position={[x, 2.3, z]} color={warm} intensity={9 * k} distance={7} decay={2} />
        ))}
      </>
    );
  }
  const windows = found.windows.slice(0, lite ? 1 : 3);
  const posts = found.posts.slice(0, lite ? 1 : 2);
  return (
    <>
      {fixtures.map(([x, y, z], i) => (
        <pointLight key={`f${i}`} position={[x, y - 0.15, z]} color={warm} intensity={14 * k} distance={7} decay={2} />
      ))}
      {/* window light spilling onto the lawn / drive */}
      {windows.map(([x, y, z], i) => (
        <pointLight key={`w${i}`} position={[x, y, z]} color="#FFB872" intensity={20 * k} distance={8} decay={2} />
      ))}
      {/* lamp posts: a pool of light on the footpath and the road */}
      {posts.map(([x, y, z], i) => (
        <pointLight key={`p${i}`} position={[x, y, z]} color="#FFC07A" intensity={70 * k} distance={16} decay={2} />
      ))}
      {!fixtures.length && spots.slice(0, 1).map(([x, z], i) => <pointLight key={`e${i}`} position={[x, 2.8, z]} color={warm} intensity={22 * k} distance={10} decay={2} />)}
    </>
  );
}
