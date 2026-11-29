/**
 * Shader patches for the ground materials (street builder, see ./ground.ts). Hooked in through MaterialDef.fx,
 * applied once per built library material (tinted variants included).
 *
 *  groundFx(opts)  world-space surface variation for large ground areas, so a 2 m texture never reads as tiles:
 *                  - anti-tiling: a second, rotated + shifted sample of the colour map blended by world noise
 *                  - macro tint: slow world-space colour drift (3-12 m)
 *                  - dry patches (lawn / verge straw), bare-soil patches (verge / field / vacant ground)
 *                  - soft mow stripes (lawns), a soil fringe along a band's edge (verges: uv.y = metres from
 *                    the kerb, written by the street sweeps)
 *  decalFx         alpha-blended, depth-tested, non-writing overlay for the road decal atlas (markings, manholes,
 *                  cracks, dust, wheel tracks); polygon offset keeps it off the asphalt.
 * Everything is per-material uniforms on one shared program (one compile for every ground material).
 */
import * as THREE from "three";

export interface GroundFxOpts {
  /** rotated second sample of the colour map (anti-tiling) */
  anti?: boolean;
  /** macro tint: linear multipliers A -> B over a world noise of `scale` metres */
  macro?: { a: [number, number, number]; b: [number, number, number]; scale: number };
  /** dry patches: linear colour multiplier, coverage 0..1, scale (m) */
  dry?: { mul: [number, number, number]; amt: number; scale: number };
  /** bare-soil patches: sRGB albedo, coverage 0..1, scale (m) */
  soil?: { color: string; amt: number; scale: number };
  /** mow stripes: width (m), +- value */
  stripe?: { width: number; amt: number };
  /** soil fringe along uv.y = 0 (metres): width */
  edge?: number;
}

const VERT_HEAD = /* glsl */ `#include <common>
varying vec3 vGW;
varying vec2 vGUv;`;
const VERT_BODY = /* glsl */ `#include <project_vertex>
vGW = (modelMatrix * vec4(transformed, 1.0)).xyz;
vGUv = uv;`;

const FRAG_HEAD = /* glsl */ `#include <common>
varying vec3 vGW;
varying vec2 vGUv;
uniform vec3 gMacA; uniform vec3 gMacB; uniform float gMacS;
uniform vec3 gDry; uniform vec2 gDryP;
uniform vec3 gSoil; uniform vec2 gSoilP;
uniform vec2 gStripe;
uniform float gEdge;
uniform float gAnti;
float gHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float gNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), f.x), mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float gFbm(vec2 p) { return gNoise(p) * 0.55 + gNoise(p * 2.03 + 7.1) * 0.3 + gNoise(p * 4.07 + 3.7) * 0.15; }`;

const FRAG_MAP = /* glsl */ `#ifdef USE_MAP
  vec4 gTa = texture2D( map, vMapUv );
  if (gAnti > 0.5) {
    vec2 gUb = mat2(0.788, -0.616, 0.616, 0.788) * vMapUv + vec2(0.413, 0.271);
    vec4 gTb = texture2D( map, gUb );
    gTa = mix(gTa, gTb, smoothstep(0.36, 0.64, gNoise(vGW.xz * 0.23 + 3.1)));
  }
  diffuseColor *= gTa;
#endif
{
  vec2 gp = vGW.xz;
  diffuseColor.rgb *= mix(gMacA, gMacB, smoothstep(0.28, 0.72, gFbm(gp / gMacS)));
  float gd = smoothstep(0.5, 0.78, gFbm(gp / gDryP.y + 11.7)) * gDryP.x;
  diffuseColor.rgb *= mix(vec3(1.0), gDry, gd);
  if (gStripe.x > 0.0) diffuseColor.rgb *= 1.0 + gStripe.y * clamp(sin(gp.x * 3.14159265 / gStripe.x) * 3.0, -1.0, 1.0);
  float gs = smoothstep(0.6, 0.74, gFbm(gp / gSoilP.y + 23.1)) * gSoilP.x;
  if (gEdge > 0.0) gs = max(gs, 0.85 * smoothstep(gEdge, gEdge * 0.2, vGUv.y + (gNoise(gp * 2.7) - 0.5) * gEdge * 0.9));
  diffuseColor.rgb = mix(diffuseColor.rgb, gSoil * (0.82 + 0.36 * gNoise(gp * 11.0)), gs);
}`;

const ONE: [number, number, number] = [1, 1, 1];

/** world-space ground variation (see the header) */
export function groundFx(o: GroundFxOpts) {
  return (m: THREE.MeshStandardMaterial) => {
    const soil = new THREE.Color(o.soil?.color ?? "#8A5A3C");
    const u = {
      gMacA: { value: new THREE.Vector3(...(o.macro?.a ?? ONE)) },
      gMacB: { value: new THREE.Vector3(...(o.macro?.b ?? ONE)) },
      gMacS: { value: o.macro?.scale ?? 6 },
      gDry: { value: new THREE.Vector3(...(o.dry?.mul ?? ONE)) },
      gDryP: { value: new THREE.Vector2(o.dry?.amt ?? 0, o.dry?.scale ?? 5) },
      gSoil: { value: new THREE.Vector3(soil.r, soil.g, soil.b) },
      gSoilP: { value: new THREE.Vector2(o.soil?.amt ?? 0, o.soil?.scale ?? 4) },
      gStripe: { value: new THREE.Vector2(o.stripe?.width ?? 0, o.stripe?.amt ?? 0) },
      gEdge: { value: o.edge ?? 0 },
      gAnti: { value: o.anti ? 1 : 0 },
    };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", VERT_HEAD).replace("#include <project_vertex>", VERT_BODY);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", FRAG_HEAD).replace("#include <map_fragment>", FRAG_MAP);
    };
    m.customProgramCacheKey = () => "maply-ground-1";
    m.userData.groundFx = true;
  };
}

/** alpha-blended overlay (road decal atlas) */
export function decalFx(m: THREE.MeshStandardMaterial) {
  m.transparent = true;
  m.depthWrite = false;
  m.alphaTest = 0.02;
  m.polygonOffset = true;
  m.polygonOffsetFactor = -2;
  m.polygonOffsetUnits = -4;
}
