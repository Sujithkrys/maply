"use client";
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { EffectComposer, N8AO, SMAA, ToneMapping } from "@react-three/postprocessing";
import { BlendFunction, Effect, ToneMappingMode, type EffectComposer as ComposerImpl } from "postprocessing";

/**
 * Render path per quality tier (spec §1):
 *  - lite:     plain render, Neutral tone mapping on the renderer, no post
 *  - standard: N8AO (half res) + SMAA + Neutral tone mapping + subtle grade, via postprocessing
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

const GRADE = /* glsl */ `
uniform float amount;
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = clamp(inputColor.rgb, 0.0, 1.0);
  vec3 g = pow(c, vec3(1.0 / 2.2));
  float l = dot(g, vec3(0.2126, 0.7152, 0.0722));
  // warm highlights, cool shadows
  vec3 tint = mix(vec3(0.975, 0.99, 1.03), vec3(1.025, 1.0, 0.965), smoothstep(0.2, 0.8, l));
  g *= mix(vec3(1.0), tint, amount);
  // gentle S-curve + a touch of saturation (AgX is a little flat)
  g = mix(g, g * g * (3.0 - 2.0 * g), 0.28 * amount);
  float l2 = dot(g, vec3(0.2126, 0.7152, 0.0722));
  g = mix(vec3(l2), g, 1.0 + 0.14 * amount);
  outputColor = vec4(pow(max(g, 0.0), vec3(2.2)), inputColor.a);
}`;
class GradeEffect extends Effect {
  constructor() {
    super("MaplyGrade", GRADE, { blendFunction: BlendFunction.NORMAL, uniforms: new Map([["amount", new THREE.Uniform(1)]]) });
  }
}

/**
 * Khronos PBR Neutral by default: AgX greyed the white facades and the sky in review renders
 * (spec allows Neutral "if AgX looks dull"). `localStorage["maply.tm"] = "agx"` switches back for reviews.
 */
export function toneMode() {
  try { if (localStorage.getItem("maply.tm") === "agx") return ToneMappingMode.AGX; } catch { /* storage blocked */ }
  return ToneMappingMode.NEUTRAL;
}

function debugAo(): 0 | 1 {
  try { return localStorage.getItem("maply.ao") === "1" ? 1 : 0; } catch { return 0; }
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
  const { gl, scene, camera } = useThree();
  const composer = useRef<ComposerImpl>(null);
  const grade = useMemo(() => new GradeEffect(), []);
  useEffect(() => () => grade.dispose(), [grade]);
  const post = tier === "standard" || hd;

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
      {post && (
        <EffectComposer ref={composer} enabled={!hd} renderPriority={2} multisampling={0} frameBufferType={THREE.HalfFloatType}>
          <N8AO
            aoRadius={hd ? aoRadius * 1.1 : aoRadius}
            distanceFalloff={1}
            intensity={hd ? 4.5 : 4}
            aoSamples={hd ? 32 : 12}
            denoiseSamples={hd ? 8 : 4}
            denoiseRadius={hd ? 8 : 12}
            halfRes={!hd}
            depthAwareUpsampling
            renderMode={debugAo()}
          />
          <SMAA />
          <ToneMapping mode={toneMode()} />
          <primitive object={grade} />
        </EffectComposer>
      )}
    </>
  );
}
