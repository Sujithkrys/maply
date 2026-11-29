"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { EffectComposer, N8AO, SMAA } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, Effect, ToneMappingMode, type EffectComposer as ComposerImpl } from "postprocessing";
import { renderState } from "@/lib/scene/materials";
import { SKY_LAYER } from "../SunRig";

/**
 * Render path per quality tier (spec §1, art direction §2):
 *  - lite:     plain render; the "Maply look" (filmic tone curve + grade) runs inside every material's
 *              shader as three's CustomToneMapping, so it costs no extra pass; a blended vignette quad
 *  - standard: N8AO (half res) + SMAA + highlight bloom + the same look as one post effect (+ vignette)
 *  - hd:       same composer at full-res high-quality AO, driven frame by frame by render/hd.ts
 * Everything renders at useFrame priority 2 (camera moves at 1, video capture reads at 3).
 */
export interface PipelineHandle {
  /** draw the current frame with the active path (to the canvas) */
  renderNow: () => void;
  /** re-read the renderer size into the composer buffers (after gl.setSize) */
  resize: () => void;
  composer: () => ComposerImpl | null;
}

/* ------------------------------------------------------------------------------------------------
 * The look: tone operator + grade, shared verbatim by both tiers so Lite and Standard match.
 * Input: linear scene-referred colour (exposure applied). Output: linear display colour in [0, 1].
 * Operator (localStorage "maply.tm" = agx | aces | neutral for reviews): Khronos PBR Neutral won
 * the side-by-side (q/look/op): AgX greys warm whites and golden-hour amber, ACES drains the
 * sunset oranges; Neutral keeps albedo hue and saturation and the grade supplies the filmic curve.
 * --------------------------------------------------------------------------------------------- */
type Op = "agx" | "aces" | "neutral";
function opChoice(): Op {
  try {
    const v = localStorage.getItem("maply.tm");
    if (v === "aces" || v === "neutral" || v === "agx") return v;
  } catch { /* storage blocked */ }
  return "neutral";
}

const LOOK_GLSL = (op: Op) => /* glsl */ `
#define MP_OP_${op.toUpperCase()}
const vec3 MP_LW = vec3(0.2126, 0.7152, 0.0722);
const mat3 MP_2020_TO_709 = mat3(vec3(1.6605, -0.1246, -0.0182), vec3(-0.5876, 1.1329, -0.1006), vec3(-0.0728, -0.0083, 1.1187));
const mat3 MP_709_TO_2020 = mat3(vec3(0.6274, 0.0691, 0.0164), vec3(0.3293, 0.9195, 0.0880), vec3(0.0433, 0.0113, 0.8956));
vec3 mpSigmoid(vec3 x) {
  vec3 x2 = x * x; vec3 x4 = x2 * x2;
  return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
}
vec3 mpAgX(vec3 c) {
  const mat3 inset = mat3(vec3(0.856627153315983, 0.137318972929847, 0.11189821299995), vec3(0.0951212405381588, 0.761241990602591, 0.0767994186031903), vec3(0.0482516061458583, 0.101439036467562, 0.811302368396859));
  const mat3 outset = mat3(vec3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826), vec3(-0.11060664309660323, 1.157823702216272, -0.11060664309660294), vec3(-0.016493938717834573, -0.016493938717834257, 1.2519364065950405));
  c = inset * (MP_709_TO_2020 * c);
  c = clamp((log2(max(c, 1e-10)) + 12.47393) / 16.5, 0.0, 1.0);
  c = mpSigmoid(c);
  // look: between Blender's "base" and "punchy" (power 1.35 / sat 1.4 is too crunchy for plaster)
  float l = dot(c, MP_LW);
  c = pow(max(c, 0.0), vec3(1.12));
  c = l + 1.18 * (c - l);
  c = outset * c;
  c = pow(max(c, 0.0), vec3(2.2));
  return clamp(MP_2020_TO_709 * c, 0.0, 1.0);
}
vec3 mpAces(vec3 c) {
  const mat3 i = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 o = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  c = i * (c / 0.6);
  vec3 a = c * (c + 0.0245786) - 0.000090537;
  vec3 b = c * (0.983729 * c + 0.4329510) + 0.238081;
  return clamp(o * (a / b), 0.0, 1.0);
}
vec3 mpNeutral(vec3 c) {
  float x = min(c.r, min(c.g, c.b));
  c -= x < 0.08 ? x - 6.25 * x * x : 0.04;
  float peak = max(c.r, max(c.g, c.b));
  if (peak < 0.76) return c;
  float d = 0.24;
  float np = 1.0 - d * d / (peak + d - 0.76);
  c *= np / peak;
  return mix(c, vec3(np), 1.0 - 1.0 / (0.15 * (peak - np) + 1.0));
}
vec3 mpOp(vec3 c) {
#if defined(MP_OP_ACES)
  return mpAces(c);
#elif defined(MP_OP_NEUTRAL)
  return mpNeutral(c);
#else
  return mpAgX(c);
#endif
}
/** grade in display (gamma) space: warm highlights / cool shadows, S-curve with lifted blacks
 *  and protected highlights, mid-tone saturation. amt 0..1; night 0..1 keeps the night cool. */
vec3 mpGrade(vec3 lin, float amt, float night) {
  vec3 g = pow(clamp(lin, 0.0, 1.0), vec3(1.0 / 2.2));
  float l = dot(g, MP_LW);
  vec3 cool = mix(vec3(0.965, 0.99, 1.045), vec3(0.97, 0.985, 1.06), night);
  vec3 warm = mix(vec3(1.035, 1.0, 0.95), vec3(1.05, 0.99, 0.92), night);
  g *= mix(vec3(1.0), mix(cool, warm, smoothstep(0.18, 0.82, l)), amt);
  // S-curve: contrast in the mids, toe lifted slightly, shoulder kept soft
  vec3 s = g * g * (3.0 - 2.0 * g);
  g = mix(g, s, 0.32 * amt);
  g = mix(g, 0.018 + g * 0.982, amt);
  // saturation, strongest in the mid-tones (foliage, wood, brick), gentle in shadows/highlights
  float l2 = dot(g, MP_LW);
  float mid = 1.0 - abs(l2 * 2.0 - 1.0);
  g = mix(vec3(l2), g, 1.0 + amt * (0.04 + 0.12 * mid));
  return pow(max(g, 0.0), vec3(2.2));
}
vec3 mpLook(vec3 c, float amt, float night) { return mpGrade(mpOp(c), amt, night); }
`;

/* ---- Lite: the look as three's CustomToneMapping (compiled into each material, zero extra passes) */
let patched: Op | null = null;
function patchToneChunk(op: Op) {
  if (patched === op) return;
  const key = "vec3 CustomToneMapping( vec3 color ) { return color; }";
  const base = (THREE.ShaderChunk as unknown as { __mpBase?: string }).__mpBase ?? THREE.ShaderChunk.tonemapping_pars_fragment;
  (THREE.ShaderChunk as unknown as { __mpBase?: string }).__mpBase = base;
  if (!base.includes(key)) return;
  THREE.ShaderChunk.tonemapping_pars_fragment = base.replace(key, `${LOOK_GLSL(op)}
vec3 CustomToneMapping( vec3 color ) { return mpLook( color * toneMappingExposure, 1.0, 0.0 ); }`);
  patched = op;
}

/* ---- Standard / HD: one effect = tone operator + grade + vignette + dither */
const LOOK_FX = (op: Op) => /* glsl */ `
uniform float amount; uniform float night; uniform float vignette; uniform float exposure;
${LOOK_GLSL(op)}
float mpHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = mpLook(max(inputColor.rgb, 0.0) * exposure, amount, night);
  vec2 q = (uv - 0.5) * vec2(resolution.x / max(resolution.x, resolution.y), resolution.y / max(resolution.x, resolution.y));
  c *= 1.0 - vignette * smoothstep(0.12, 0.62, dot(q, q) * 2.0);
  c += (mpHash(uv * resolution) - 0.5) / 400.0;
  outputColor = vec4(c, inputColor.a);
}`;
class LookEffect extends Effect {
  constructor(op: Op) {
    super("MaplyLook", LOOK_FX(op), {
      blendFunction: BlendFunction.SRC,
      uniforms: new Map<string, THREE.Uniform>([
        ["amount", new THREE.Uniform(1)], ["night", new THREE.Uniform(0)], ["vignette", new THREE.Uniform(0.13)], ["exposure", new THREE.Uniform(1)],
      ]),
    });
  }
}

/** kept for callers that pick the renderer tone mapping: the look is custom on every path now */
export function toneMode() {
  const op = opChoice();
  return op === "aces" ? ToneMappingMode.ACES_FILMIC : op === "neutral" ? ToneMappingMode.NEUTRAL : ToneMappingMode.AGX;
}

function debugAo(): 0 | 1 {
  try { return localStorage.getItem("maply.ao") === "1" ? 1 : 0; } catch { return 0; }
}

const VIG_VERT = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const VIG_FRAG = /* glsl */ `uniform float strength; uniform vec2 res; varying vec2 vUv;
void main() {
  vec2 q = (vUv - 0.5) * vec2(res.x / max(res.x, res.y), res.y / max(res.x, res.y));
  gl_FragColor = vec4(0.0, 0.0, 0.0, strength * smoothstep(0.12, 0.62, dot(q, q) * 2.0));
}`;
/** Lite vignette: one blended full-screen triangle pair on the sky layer (main camera only) */
function LiteVignette() {
  const { size } = useThree();
  const mat = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { strength: { value: 0.13 }, res: { value: new THREE.Vector2(1, 1) } },
    vertexShader: VIG_VERT, fragmentShader: VIG_FRAG, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false,
  }), []);
  useEffect(() => () => mat.dispose(), [mat]);
  useLayoutEffect(() => { (mat.uniforms.res.value as THREE.Vector2).set(size.width, size.height); }, [mat, size.width, size.height]);
  const ref = useRef<THREE.Mesh>(null);
  useLayoutEffect(() => { ref.current?.layers.set(SKY_LAYER); }, []);
  // a little deeper at night, like Standard (frames the lit house)
  useFrame(() => { mat.uniforms.strength.value = 0.13 + THREE.MathUtils.smoothstep(renderState().night, 0.3, 0.9) * 0.1; });
  return (
    <mesh ref={ref} material={mat} renderOrder={1e6} frustumCulled={false} raycast={() => null}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}

function PlainRender({ active }: { active: boolean }) {
  useFrame(({ gl, scene, camera }) => { if (active) gl.render(scene, camera); }, 2);
  return null;
}

export function Pipeline({ tier, hd, aoRadius, handle }: {
  tier: "lite" | "standard";
  /** HD render in progress: composer mounted with high-quality settings but driven manually */
  hd: boolean;
  aoRadius: number;
  handle: MutableRefObject<PipelineHandle | null>;
}) {
  const { gl, scene, camera, invalidate } = useThree();
  const composer = useRef<ComposerImpl>(null);
  const op = useMemo(() => opChoice(), []);
  const look = useMemo(() => new LookEffect(op), [op]);
  const bloom = useMemo(() => new BloomEffect({ blendFunction: BlendFunction.ADD, mipmapBlur: true, luminanceThreshold: 1.3, luminanceSmoothing: 0.35, intensity: 0.3, radius: 0.72, levels: 5 }), []);
  useEffect(() => () => { look.dispose(); bloom.dispose(); }, [look, bloom]);
  const post = tier === "standard" || hd;

  // the look as the renderer's tone mapping (Lite path; harmless for the composer, which renders to targets)
  useLayoutEffect(() => {
    patchToneChunk(op);
    gl.toneMapping = THREE.CustomToneMapping;
    gl.toneMappingExposure = 1;
    // the canvas is opaque (alpha: false) and the sky dome covers it, but render targets cleared with
    // alpha 1 (contact shadows) showed as a grey slab in Lite: clear with alpha 0
    gl.setClearAlpha(0);
    invalidate();
  }, [gl, op, invalidate]);

  // night-aware grade + bloom (lamps and lit windows bloom after dusk; by day only hot speculars)
  const lastNight = useRef(-1);
  useFrame(() => {
    if (gl.toneMapping !== THREE.CustomToneMapping) gl.toneMapping = THREE.CustomToneMapping;
    const n = renderState().night;
    if (n === lastNight.current) return;
    lastNight.current = n;
    look.uniforms.get("night")!.value = n;
    look.uniforms.get("vignette")!.value = 0.13 + n * 0.1;
    bloom.luminanceMaterial.threshold = 1.3 - n * 0.55;
    bloom.intensity = 0.3 + n * 0.55;
  }, 1);

  useEffect(() => {
    handle.current = {
      renderNow: () => {
        const c = composer.current;
        if (post && c) c.render(0);
        else gl.render(scene, camera);
      },
      resize: () => { const v = gl.getSize(new THREE.Vector2()); composer.current?.setSize(v.x, v.y, false); },
      composer: () => composer.current,
    };
  }, [handle, post, gl, scene, camera]);

  return (
    <>
      <PlainRender active={!post} />
      {!post && <LiteVignette />}
      {post && (
        <EffectComposer ref={composer} enabled={!hd} renderPriority={2} multisampling={0} frameBufferType={THREE.HalfFloatType}>
          <N8AO
            aoRadius={hd ? aoRadius * 1.1 : aoRadius}
            distanceFalloff={1}
            intensity={hd ? 4.2 : 3.6}
            aoSamples={hd ? 32 : 12}
            denoiseSamples={hd ? 8 : 4}
            denoiseRadius={hd ? 8 : 12}
            halfRes={!hd}
            depthAwareUpsampling
            renderMode={debugAo()}
          />
          <SMAA />
          <primitive object={bloom} />
          <primitive object={look} />
        </EffectComposer>
      )}
    </>
  );
}
