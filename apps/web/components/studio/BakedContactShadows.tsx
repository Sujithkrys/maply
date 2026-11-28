"use client";
/**
 * Contact shadows baked on demand: drei's ContactShadows (frames = 1) with two changes.
 *  - It re-bakes when `bake` changes, without remounting. The studio and the tour re-bake whenever the layout
 *    changes or a detailed model replaces its stand-in; with drei that meant a new key, and every remount
 *    leaked two render targets (drei never disposes them: about 8-16 MB of GPU memory each time).
 *  - It disposes its render targets, geometry and materials when they are replaced or unmounted.
 * Same look as before: depth from an orthographic camera looking up, colourised, blurred twice.
 */
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { HorizontalBlurShader } from "three/examples/jsm/shaders/HorizontalBlurShader.js";
import { VerticalBlurShader } from "three/examples/jsm/shaders/VerticalBlurShader.js";

export interface BakedContactShadowsProps {
  /** any change re-bakes the shadows on the next frame */
  bake: string;
  position?: [number, number, number];
  /** side of the square shadow plane, metres */
  scale: number;
  resolution?: number;
  far?: number;
  blur?: number;
  opacity?: number;
  color?: string;
}

export function BakedContactShadows({ bake, position, scale, resolution = 1024, far = 1.6, blur = 2.4, opacity = 0.5, color = "#000000" }: BakedContactShadowsProps) {
  const scene = useThree((s) => s.scene);
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const group = useRef<THREE.Group>(null);
  const cam = useRef<THREE.OrthographicCamera>(null);
  const todo = useRef(1);

  const r = useMemo(() => {
    const target = new THREE.WebGLRenderTarget(resolution, resolution);
    const targetBlur = new THREE.WebGLRenderTarget(resolution, resolution);
    target.texture.generateMipmaps = targetBlur.texture.generateMipmaps = false;
    const plane = new THREE.PlaneGeometry(scale, scale).rotateX(Math.PI / 2);
    const blurPlane = new THREE.Mesh(plane);
    const depth = new THREE.MeshDepthMaterial();
    depth.depthTest = depth.depthWrite = false;
    depth.onBeforeCompile = (shader) => {
      shader.uniforms = { ...shader.uniforms, ucolor: { value: new THREE.Color(color) } };
      shader.fragmentShader = shader.fragmentShader
        .replace("void main() {", "uniform vec3 ucolor;\nvoid main() {")
        // colourise, multiplied by the falloff so the centre stays darker
        .replace("vec4( vec3( 1.0 - fragCoordZ ), opacity );", "vec4( ucolor * fragCoordZ * 2.0, ( 1.0 - fragCoordZ ) * 1.0 );");
    };
    const hBlur = new THREE.ShaderMaterial({ ...HorizontalBlurShader, uniforms: THREE.UniformsUtils.clone(HorizontalBlurShader.uniforms) });
    const vBlur = new THREE.ShaderMaterial({ ...VerticalBlurShader, uniforms: THREE.UniformsUtils.clone(VerticalBlurShader.uniforms) });
    hBlur.depthTest = vBlur.depthTest = false;
    const shown = new THREE.MeshBasicMaterial({ transparent: true, map: target.texture, depthWrite: false });
    return { target, targetBlur, plane, blurPlane, depth, hBlur, vBlur, shown };
  }, [resolution, scale, color]);

  useEffect(() => () => {
    r.target.dispose(); r.targetBlur.dispose(); r.plane.dispose();
    r.depth.dispose(); r.hBlur.dispose(); r.vBlur.dispose(); r.shown.dispose();
  }, [r]);
  useEffect(() => { r.shown.opacity = opacity; invalidate(); }, [r, opacity, invalidate]);
  // new resources or a new layout: bake again on the next frame
  useEffect(() => { todo.current = 1; invalidate(); }, [r, bake, far, blur, invalidate]);

  const blurOnce = (amount: number, c: THREE.Camera) => {
    const { blurPlane, hBlur, vBlur, target, targetBlur } = r;
    blurPlane.visible = true;
    blurPlane.material = hBlur;
    hBlur.uniforms.tDiffuse.value = target.texture;
    hBlur.uniforms.h.value = amount / 256;
    gl.setRenderTarget(targetBlur);
    gl.render(blurPlane, c);
    blurPlane.material = vBlur;
    vBlur.uniforms.tDiffuse.value = targetBlur.texture;
    vBlur.uniforms.v.value = amount / 256;
    gl.setRenderTarget(target);
    gl.render(blurPlane, c);
    blurPlane.visible = false;
  };

  useFrame(() => {
    const c = cam.current, g = group.current;
    if (!c || !g || todo.current <= 0) return;
    todo.current--;
    const bg = scene.background, ov = scene.overrideMaterial, rt = gl.getRenderTarget();
    g.visible = false;
    scene.background = null;
    scene.overrideMaterial = r.depth;
    gl.setRenderTarget(r.target);
    gl.render(scene, c);
    blurOnce(blur, c);
    blurOnce(blur * 0.4, c);
    gl.setRenderTarget(rt);
    g.visible = true;
    scene.overrideMaterial = ov;
    scene.background = bg;
  });

  return (
    <group ref={group} position={position} rotation-x={Math.PI / 2}>
      <mesh geometry={r.plane} material={r.shown} scale={[1, -1, 1]} rotation={[-Math.PI / 2, 0, 0]} />
      <orthographicCamera ref={cam} args={[-scale / 2, scale / 2, scale / 2, -scale / 2, 0, far]} />
    </group>
  );
}
