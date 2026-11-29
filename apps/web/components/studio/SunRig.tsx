"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import type { Unit } from "@/lib/mock";
import type { Vec3 } from "@/lib/scene/types";
import { plotGeom, sceneInfo } from "@/lib/scene/templates";
import type { Look } from "./render/look";
import { hdriFor, loadHdri, type Hdri } from "./render/hdri";
import { SKY_LAYER } from "./render/layers";
import { NightLights } from "./render/NightLights";

/**
 * Sky, haze, sun and image-based light, driven by the sun position (lib/scene/sun.ts) through the
 * time-of-day look (render/look.ts). No files: the environment map is rendered once from a gradient
 * sky dome + soft Lightformers, so glass and metals get real reflections.
 *
 * Visible sky (art direction §3): deep blue zenith to a warm hazy horizon, a few soft procedural
 * clouds, a distant tree-line / hills silhouette so the horizon is never an empty line; at night a
 * deep gradient with a moon glow, stars and a faint warm city glow on the horizon.
 */
export { SKY_LAYER };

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
  /** the hero house box (night uplights graze its front) */
  subject?: { x: number; z: number; w: number; d: number };
}

const RAD = Math.PI / 180;
/**
 * Night directions, set by the hero framing (render/camera.ts: the 3/4 view from 33 degrees on the hero side)
 * rather than by the ephemeris: readability wins. The moon hangs low in the sky beside the house (in frame on
 * phones and desktops alike, never over the roof); the moonlight comes from high on the camera side so the
 * front and the near side read, with soft shadows falling away from the viewer.
 */
export function nightDirs(side: number) {
  const az = 33 * RAD * side;
  const cx = Math.sin(az), cz = Math.cos(az); // the camera, seen from the house
  const fx = -cx, fz = -cz; // the view
  const rx = -fz, rz = fx; // screen right
  const th = 10 * RAD * side, el = 11.5 * RAD;
  let hx = fx * Math.cos(th) + rx * Math.sin(th), hz = fz * Math.cos(th) + rz * Math.sin(th);
  let l = Math.hypot(hx, hz); hx /= l; hz /= l;
  const moon: Vec3 = [hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)];
  let kx = cx + rx * 0.4 * side, kz = cz + rz * 0.4 * side;
  l = Math.hypot(kx, kz); kx /= l; kz /= l;
  const ke = 40 * RAD;
  const key: Vec3 = [kx * Math.cos(ke), Math.sin(ke), kz * Math.cos(ke)];
  return { moon, key };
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
uniform vec3 sunDir; uniform vec3 sunCol; uniform float glow; uniform float disc; uniform float gain;
uniform float night; uniform float clouds; uniform float detail; uniform vec3 moonPos;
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
  // night: a blue-hour / moonlit sky (never black): indigo zenith, blue mid-sky, a teal-violet city glow low
  // down, stars thickening towards the zenith, a moon with a soft halo
  float starMask = 0.0;
  vec3 mdir = normalize(moonPos);
  float mdist = length(d - mdir); // ~ angle from the moon (radians)
  vec4 moonDisc = vec4(0.0);
  // (golden hour carries a trace of "night" for the window glow: the night sky only starts after sunset)
  float nsky = smoothstep(0.15, 0.6, night);
  if (nsky > 0.0 && h > -0.02) {
    float n = nsky;
    // the city glow: teal right at the tree-line, a violet band above it
    col = mix(col, vec3(0.05, 0.085, 0.11), exp(-hp * 16.0) * 0.55 * n);
    col = mix(col, vec3(0.085, 0.07, 0.15), exp(-abs(hp - 0.09) * 14.0) * 0.32 * n);
    // a faint warm sodium haze hugging the tree-line
    col += vec3(0.30, 0.17, 0.08) * exp(-abs(h) * 30.0) * 0.12 * n;
    vec3 sd = d * 210.0;
    vec3 cell = floor(sd);
    float r = hash(cell.xy + cell.z * 7.31);
    vec3 jit = vec3(hash(cell.yz + 1.3), hash(cell.zx + 2.7), hash(cell.xy + 5.1)) - 0.5;
    float pt = smoothstep(0.26, 0.0, length(fract(sd) - 0.5 - jit * 0.4));
    float dens = mix(0.993, 0.984, smoothstep(0.06, 0.5, h));
    float mag = hash(cell.zx + 3.1);
    starMask = step(dens, r) * pt * (0.4 + 2.4 * mag * mag * mag) * smoothstep(0.025, 0.13, h) * smoothstep(0.05, 0.25, mdist) * n;
    // moon halo (also lifts the sky around it) and the disc with soft maria and limb darkening
    col += vec3(0.42, 0.5, 0.72) * (exp(-mdist / 0.045) * 0.16 + exp(-mdist / 0.2) * 0.05) * n;
    float R = 0.0165;
    if (mdist < R * 1.4) {
      vec3 T = normalize(cross(mdir, vec3(0.0, 1.0, 0.0)));
      vec3 B = cross(T, mdir);
      vec2 q = vec2(dot(d - mdir, T), dot(d - mdir, B)) / R;
      float rr = length(q);
      float maria = vnoise(q * 2.1 + vec2(3.7, 1.2)) * 0.62 + vnoise(q * 5.3 + vec2(1.3, 7.9)) * 0.38;
      float shade = 1.0 - 0.3 * smoothstep(0.42, 0.72, maria);
      float limb = 0.8 + 0.2 * sqrt(max(0.0, 1.0 - rr * rr));
      moonDisc = vec4(vec3(1.0, 0.97, 0.9) * 2.6 * shade * limb, smoothstep(1.0, 0.9, rr) * n);
    }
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
    // moonlit: thin clouds stay clear of the disc, their edges silvered near it
    ca *= 1.0 - nsky * (1.0 - smoothstep(0.03, 0.11, mdist));
    cc += vec3(0.16, 0.19, 0.26) * exp(-mdist / 0.3) * nsky * lit;
    col = mix(col, cc, ca);
  }
  col = mix(col, moonDisc.rgb, moonDisc.a);
  col += vec3(0.85, 0.9, 1.0) * starMask * (1.0 - ca);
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
      sunDir: { value: new THREE.Vector3(0, 1, 0) }, moonPos: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() },
      glow: { value: 0 }, disc: { value: 0 }, gain: { value: 1 }, night: { value: 0 }, clouds: { value: 0 }, detail: { value: 1 },
      hdri: { value: null }, hdriMix: { value: 0 }, hdriRot: { value: 0 }, hdriGain: { value: 1 }, hdriClip: { value: 8 },
    },
    defines: { CLOUD_OCT: lite ? 3 : 4, ...(visible ? { VISIBLE: 1 } : {}) },
    vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
  }), [visible, lite]);
}
function setSky(m: THREE.ShaderMaterial, look: Look, dir: Vec3, o: { env: boolean; studio?: boolean; moon?: Vec3 }) {
  const u = m.uniforms;
  (u.zenith.value as THREE.Color).set(look.zenith);
  (u.horizon.value as THREE.Color).set(look.horizon);
  // flats (dollhouse cut-aways) sit on a warm neutral "studio" floor instead of a horizon
  (u.ground.value as THREE.Color).set(o.env ? look.bounce : o.studio ? (look.night > 0.5 ? "#23252C" : "#E9E3D8") : look.haze);
  (u.haze.value as THREE.Color).set(look.haze);
  (u.far.value as THREE.Color).set(look.far);
  (u.cloudCol.value as THREE.Color).set(look.cloud);
  (u.sunDir.value as THREE.Vector3).set(dir[0], dir[1], dir[2]);
  // the moon (night key direction: SunRig / nightDirs)
  if (o.moon) (u.moonPos.value as THREE.Vector3).set(o.moon[0], o.moon[1], o.moon[2]);
  (u.sunCol.value as THREE.Color).set(look.sun);
  u.glow.value = o.env ? 0 : look.glow * (1 - look.night);
  u.disc.value = o.env ? 0 : look.night > 0.5 ? 0 : 3;
  u.gain.value = o.env ? look.envI * look.exposure : 1;
  u.night.value = look.night;
  u.clouds.value = look.clouds;
  u.detail.value = o.studio ? 0 : 1;
}

/** Visible sky: big gradient dome (direction from the camera), drawn first, on layer 1 only. */
function SkyDome({ look, dir, moon, studio, lite }: { look: Look; dir: Vec3; moon: Vec3; studio: boolean; lite: boolean }) {
  const mat = useSkyMaterial(true, lite);
  const ref = useRef<THREE.Mesh>(null);
  useEffect(() => () => mat.dispose(), [mat]);
  useLayoutEffect(() => setSky(mat, look, dir, { env: false, studio, moon }), [mat, look, dir, moon, studio]);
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
function FogFollow({ R, night }: { R: number; night: number }) {
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, scene, controls }) => {
    const f = scene.fog as THREE.Fog | null;
    if (!f) return;
    const t = (controls as unknown as { target?: THREE.Vector3 } | null)?.target;
    const d = t ? camera.position.distanceTo(t) : v.setFromMatrixPosition(camera.matrixWorld).length();
    // night: the haze closes in a little, so the street fades into the dark beyond the lit plot
    f.near = d + R * (0.35 - 0.12 * night);
    f.far = d + R * (2.4 - 0.9 * night);
  });
  return null;
}

export function SunRig({ unit, R, focus, dir: sunDir, look, tier, sunRef, lamps, subject }: RigProps) {
  const plotG = useMemo(() => (unit.kind === "plot" ? plotGeom(unit) : null), [unit]);
  const nd = useMemo(() => nightDirs(plotG?.sideRoad || 1), [plotG]);
  // night: the key turns from the (set) sun to the moonlight direction as the sky darkens
  const nightKey = unit.kind === "plot" ? THREE.MathUtils.smoothstep(look.night, 0.3, 0.9) : 0;
  const nk = Math.round(nightKey * 40) / 40;
  // dollhouse flats: a low golden sun is blocked by the cut walls and leaves every room in shade, so
  // the key never drops below ~30 degrees there (still low enough for sun patches through windows)
  const dir = useMemo<Vec3>(() => {
    if (unit.kind === "plot") {
      if (nk <= 0) return sunDir;
      const v = new THREE.Vector3(...sunDir).lerp(new THREE.Vector3(...nd.key), nk).normalize();
      return [v.x, v.y, v.z];
    }
    if (sunDir[1] >= 0.5) return sunDir;
    const h = Math.hypot(sunDir[0], sunDir[2]) || 1, c = Math.sqrt(1 - 0.25);
    return [(sunDir[0] / h) * c, 0.5, (sunDir[2] / h) * c];
  }, [unit.kind, sunDir, nk, nd]);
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
  // night haze is darker than the horizon glow, so far trees and roofs read as silhouettes against it
  const fogN = THREE.MathUtils.smoothstep(night, 0.3, 0.9);
  const fogCol = useMemo(() => (fogN > 0 ? "#" + new THREE.Color(look.haze).lerp(new THREE.Color("#10152A"), fogN * 0.7).getHexString() : look.haze), [look.haze, fogN]);
  const fillOn = fillI > 0.01;
  useLayoutEffect(() => {
    const l = fill.current, t = fillTarget.current;
    if (l && t) { l.target = t; t.position.set(focus.x, 1.5, focus.z); t.updateMatrixWorld(); }
  }, [focus.x, focus.z, fillOn]);
  return (
    <>
      <SkyDome look={look} dir={sunDir} moon={nd.moon} studio={!plot} lite={tier === "lite"} />
      <fog attach="fog" args={[fogCol, R * 2.6, R * 8]} />
      <FogFollow R={R} night={fogN} />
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
      {night > 0.2 && !plot && <FlatLamps unit={unit} k={night} lite={tier === "lite"} />}
      {night > 0.15 && plot && plotG && (
        <NightLights night={night} lite={tier === "lite"} hero={{ x: 0, z: 0, w: plotG.W, d: plotG.D }} house={subject} rebuild={lamps} />
      )}
      {/* Standard plots: NightLights keeps 3 real point lights; hold the same count (dark, parked) by day so the
          scene's light count never changes and nothing recompiles when a client switches to night */}
      {!(night > 0.15) && plot && plotG && tier !== "lite" && [0, 1, 2].map((i) => <pointLight key={`nl${i}`} position={[0, -50, 0]} intensity={0} distance={1} decay={2} />)}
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

/** Flats after dusk: warm 3000K pools in the main rooms (plots use render/NightLights.tsx). */
function FlatLamps({ unit, k, lite }: { unit: Unit; k: number; lite: boolean }) {
  const spots = useMemo(() => (sceneInfo(unit).roomRects ?? [])
    .filter((r) => r.kind === "living" || r.kind === "bedroom" || r.kind === "dining" || r.kind === "kitchen")
    .map((r) => [r.x, r.z] as [number, number]), [unit]);
  return (
    <>
      {spots.slice(0, lite ? 2 : 3).map(([x, z], i) => (
        <pointLight key={i} position={[x, 2.3, z]} color="#FFB46A" intensity={9 * k} distance={7} decay={2} />
      ))}
    </>
  );
}
