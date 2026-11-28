/**
 * "Render HD": progressive accumulation renderer for premium stills.
 * Each sub-frame jitters the camera by a sub-pixel (Halton 2,3) and moves the sun inside a small
 * disc, then is averaged on the GPU in a half-float target. The result is a supersampled image with
 * genuinely soft area-light shadows and smooth AO. The look (tone curve, grade, bloom, base vignette)
 * comes from the composer (render/Pipeline.tsx); the final pass only adds a touch more vignette + dither.
 */
import * as THREE from "three";

export interface HdOptions {
  width: number; height: number;
  /** sub-frames to average (24-64) */
  frames: number;
  /** sun disc radius as a fraction of the sun distance (soft shadow size) */
  sunSpread?: number;
  vignette?: number;
  onProgress?: (t: number) => void;
  signal?: { cancelled: boolean };
}
export interface HdContext {
  gl: THREE.WebGLRenderer;
  camera: THREE.PerspectiveCamera;
  /** draw one frame to the canvas with the HD pipeline */
  renderFrame: () => void;
  sun: THREE.DirectionalLight | null;
}

const VERT = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const ACC = /* glsl */ `uniform sampler2D tex; uniform float weight; varying vec2 vUv;
void main() { gl_FragColor = vec4(texture2D(tex, vUv).rgb * weight, weight); }`;
const SHOW = /* glsl */ `uniform sampler2D tex; uniform float vignette; uniform vec2 res; varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec3 c = texture2D(tex, vUv).rgb;
  vec2 q = (vUv - 0.5) * vec2(res.x / max(res.x, res.y), res.y / max(res.x, res.y));
  c *= 1.0 - vignette * smoothstep(0.18, 0.75, dot(q, q) * 2.2);
  c += (hash(vUv * res) - 0.5) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}`;

function halton(i: number, b: number) {
  let f = 1, r = 0;
  while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); }
  return r;
}
const frame = () => new Promise<void>((res) => requestAnimationFrame(() => res()));

export async function accumulate(c: HdContext, o: HdOptions): Promise<HTMLCanvasElement | null> {
  const { gl, camera } = c;
  const W = o.width, H = o.height, N = Math.max(1, o.frames);
  const acc = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const grab = new THREE.FramebufferTexture(W, H);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  const scene = new THREE.Scene();
  scene.add(quad);
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const accMat = new THREE.ShaderMaterial({
    uniforms: { tex: { value: grab }, weight: { value: 1 / N } }, vertexShader: VERT, fragmentShader: ACC,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    depthTest: false, depthWrite: false, toneMapped: false,
  });
  const showMat = new THREE.ShaderMaterial({
    uniforms: { tex: { value: acc.texture }, vignette: { value: o.vignette ?? 0.06 }, res: { value: new THREE.Vector2(W, H) } },
    vertexShader: VERT, fragmentShader: SHOW, depthTest: false, depthWrite: false, toneMapped: false,
  });
  const sun = c.sun;
  const sunPos = sun ? sun.position.clone() : null;
  const target = sun ? sun.target.position.clone() : null;
  const autoClear = gl.autoClear;
  let out: HTMLCanvasElement | null = null;
  try {
    // basis around the sun direction for the area-light jitter
    let ax = new THREE.Vector3(), ay = new THREE.Vector3(), dist = 0;
    if (sun && sunPos && target) {
      const d = sunPos.clone().sub(target);
      dist = d.length();
      d.normalize();
      ax = new THREE.Vector3(0, 1, 0).cross(d).normalize();
      if (ax.lengthSq() < 1e-6) ax.set(1, 0, 0);
      ay = d.clone().cross(ax).normalize();
    }
    const spread = (o.sunSpread ?? 0.022) * dist;
    gl.setRenderTarget(acc);
    gl.setClearColor(0x000000, 0);
    gl.clear(true, false, false);
    for (let i = 0; i < N; i++) {
      if (o.signal?.cancelled) return null;
      const jx = halton(i + 1, 2) - 0.5, jy = halton(i + 1, 3) - 0.5;
      camera.setViewOffset(W, H, jx, jy, W, H);
      if (sun && sunPos && N > 1) {
        // uniform disc sample (golden angle spiral)
        const r = Math.sqrt((i + 0.5) / N) * spread, a = i * 2.39996323;
        sun.position.copy(sunPos).addScaledVector(ax, Math.cos(a) * r).addScaledVector(ay, Math.sin(a) * r);
        sun.updateMatrixWorld();
        sun.shadow.needsUpdate = true;
      }
      gl.setRenderTarget(null);
      c.renderFrame();
      gl.setRenderTarget(null);
      gl.copyFramebufferToTexture(grab);
      gl.setRenderTarget(acc);
      gl.autoClear = false;
      quad.material = accMat;
      gl.render(scene, ortho);
      gl.autoClear = autoClear;
      o.onProgress?.((i + 1) / N);
      if (i % 2 === 1) await frame();
    }
    camera.clearViewOffset();
    gl.setRenderTarget(null);
    quad.material = showMat;
    gl.render(scene, ortho);
    out = document.createElement("canvas");
    out.width = W; out.height = H;
    out.getContext("2d")!.drawImage(gl.domElement, 0, 0, W, H, 0, 0, W, H);
  } finally {
    camera.clearViewOffset();
    gl.autoClear = autoClear;
    gl.setRenderTarget(null);
    if (sun && sunPos) { sun.position.copy(sunPos); sun.updateMatrixWorld(); sun.shadow.needsUpdate = true; }
    acc.dispose(); grab.dispose(); accMat.dispose(); showMat.dispose(); quad.geometry.dispose();
  }
  return out;
}
