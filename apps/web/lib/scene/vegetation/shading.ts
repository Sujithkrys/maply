/**
 * Runtime materials for the procedural vegetation (./species.ts): ONE foliage material over the vegetation atlas
 * (every leaf card, frond, flower, tuft and far impostor) and ONE bark material (library "bark" + vertex tint).
 * Cached per tier: Lite gets the half-resolution atlas.
 *
 * Foliage shading:
 *  - alpha-tested, double-sided, bent normals (no back-face flip) so a crown lights like a soft volume
 *  - translucency: light from behind glows yellow-green through the leaves (golden hour backlight), and a sky-light
 *    floor keeps the deepest canopy from going black
 *  - wind: the shared WIND uniform (./wind.ts) sways leaves by height; phase from world position so neighbouring
 *    trees never move in lockstep; off for HD stills and recordings (setWind(false))
 */
import * as THREE from "three";
import { M } from "@/lib/scene/models/kit";
import { renderState } from "@/lib/scene/materials";
import { WIND } from "./wind";
import { atlasTexture } from "./atlas";
import { paintImpostor } from "./species";

const NORMAL_NO_FLIP = THREE.ShaderChunk.normal_fragment_begin.replace("normal *= faceDirection;", "");

const TRANSLUCENCY = /* glsl */ `
  {
    vec3 tint = diffuseColor.rgb * vec3( 1.05, 1.15, 0.55 );
  #if NUM_DIR_LIGHTS > 0
    vec3 Ls = directionalLights[ 0 ].direction;
    vec3 toCam = normalize( vViewPosition );
    float behind = saturate( dot( -normal, Ls ) * 0.7 + 0.3 );
    float fwd = pow( saturate( dot( -toCam, Ls ) ), 4.0 );
    reflectedLight.indirectDiffuse += directionalLights[ 0 ].color * tint * ( 0.16 * behind + 0.45 * fwd * behind );
  #endif
    // the canopy floor is a daylight sky term: it fades out at night (grass cards must not glow over the soil)
    reflectedLight.indirectDiffuse = max( reflectedLight.indirectDiffuse, tint * 0.09 * uDay );
  }`;

/** world-space wind: amplitude grows with height above the ground; phase from world xz (per tree / per card) */
const WIND_VERT = /* glsl */ `
  {
    vec4 wp = modelMatrix * vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    wp = modelMatrix * instanceMatrix * vec4( transformed, 1.0 );
  #endif
    float hh = max( 0.0, wp.y - 0.3 ) * 0.0055 * uWindA;
    float ph = dot( wp.xz, vec2( 0.37, 0.29 ) );
    float leaf = dot( wp.xyz, vec3( 2.1, 1.7, 1.3 ) );
    vec3 sway = vec3(
      sin( uWindT * 1.2 + ph ) * 0.8 + sin( uWindT * 2.9 + ph * 2.3 ) * 0.25,
      0.0,
      sin( uWindT * 1.0 + ph * 1.3 + 1.3 ) * 0.5 + cos( uWindT * 2.4 + ph * 1.9 ) * 0.2 ) * hh;
    // small per-card flutter
    sway += vec3( sin( uWindT * 5.3 + leaf ), sin( uWindT * 6.1 + leaf * 1.3 ), cos( uWindT * 4.7 + leaf ) ) * 0.012 * uWindA * min( 1.0, wp.y * 0.4 );
    transformed += ( inverse( mat3( modelMatrix ) ) * sway );
  }`;

const leafCache = new Map<string, THREE.MeshStandardMaterial>();
const isLite = () => renderState().tier === "lite";

/** the shared foliage material (atlas). `lite` defaults to the current render tier. */
export function leafMaterial(lite = isLite()): THREE.MeshStandardMaterial {
  const key = lite ? "lite" : "std";
  let m = leafCache.get(key);
  if (m) return m;
  const base = (M("leaf.green") as THREE.MeshStandardMaterial).clone();
  base.name = "vegetation.leaf";
  base.userData = { derivedFrom: "leaf.green", wind: true, foliage: "atlas" };
  base.map = atlasTexture(paintImpostor, lite);
  base.color = new THREE.Color("#ffffff");
  base.normalMap = null; base.roughnessMap = null; base.aoMap = null; base.metalnessMap = null; base.bumpMap = null;
  base.metalness = 0;
  base.roughness = 0.74;
  base.envMapIntensity = 0.85;
  base.transparent = false; base.opacity = 1; base.depthWrite = true;
  base.alphaTest = 0.42;
  base.side = THREE.DoubleSide;
  base.vertexColors = true;
  base.onBeforeCompile = (sh) => {
    sh.uniforms.uWindT = WIND.time;
    sh.uniforms.uWindA = WIND.amp;
    sh.uniforms.uDay = WIND.day;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uWindT;\nuniform float uWindA;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${WIND_VERT}`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uDay;")
      .replace("#include <normal_fragment_begin>", NORMAL_NO_FLIP)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\n${TRANSLUCENCY}`);
  };
  base.customProgramCacheKey = () => "vegetation.leaf.v2";
  m = base;
  leafCache.set(key, m);
  return m;
}

let barkM: THREE.MeshStandardMaterial | null = null;
/** the shared bark material: library bark texture (metric UVs) x per-vertex species tint */
export function barkMaterial(): THREE.MeshStandardMaterial {
  if (barkM) return barkM;
  const m = (M("bark") as THREE.MeshStandardMaterial).clone();
  m.name = "vegetation.bark";
  m.userData = { derivedFrom: "bark" };
  m.vertexColors = true;
  barkM = m;
  return m;
}

const depthCache = new Map<string, THREE.MeshDepthMaterial>();
/**
 * Shadow-pass material for foliage: the atlas alpha with a stricter cut (0.72 vs 0.42 on screen), so the gaps
 * between leaves survive the shadow map and tree shade on roads and lawns reads dappled, not as a black blot.
 */
export function leafDepthMaterial(lite = isLite()): THREE.MeshDepthMaterial {
  const key = lite ? "lite" : "std";
  let m = depthCache.get(key);
  if (m) return m;
  m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafMaterial(lite).map, alphaTest: 0.8, side: THREE.DoubleSide });
  m.name = "vegetation.leafDepth";
  depthCache.set(key, m);
  return m;
}
