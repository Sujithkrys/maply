"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { scanNightLights, type HeroRect, type NightLight, type NightScan } from "@/lib/scene/nightLights";
import { SKY_LAYER } from "./layers";

/**
 * Night practicals for plots (lib/scene/nightLights.ts finds them): every lamp gets a glowing head
 * (billboard halo, blooms in Standard), a warm pool of light on the ground and, on walls, a soft wash;
 * the hero's lit ground-floor windows spill onto the lawn; a few uplights graze the hero's front.
 * All of that is three instanced decal draws (no lights, Lite included). Standard adds a strict budget of
 * real point lights for the nearest fixtures so vertical surfaces (gate pillars, compound wall) pick up
 * warm light too. Decals live on the sky layer: only the main camera sees them (not the contact-shadow,
 * env or shadow cameras).
 */

const FOG_PARS = /* glsl */ `uniform float uNight; uniform float uGain; uniform float uLite; uniform vec3 uFog; varying float vDepth;
// Standard / HD draw into a linear HDR target (tone-mapped later); Lite draws straight onto the display-encoded
// canvas, where adding sRGB-encoded light washes out to grey: there it goes on as display colour, keeping its warmth
vec3 mpOut(vec3 c) { return uLite > 0.5 ? pow(max(c, 0.0), vec3(0.8)) : c; }`;
// uFog = (near, far, strength): pools far down the street fade into the night haze
const FOG_FADE = /* glsl */ `(1.0 - smoothstep(uFog.x, uFog.y, vDepth) * uFog.z)`;

const HALO_VERT = /* glsl */ `
attribute vec4 aCol;
varying vec2 vUv; varying vec3 vCol; varying float vDepth;
void main() {
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  // pulled a little towards the camera so the lamp's own housing does not clip the glow
  mv.xyz += normalize(-mv.xyz) * min(aCol.w * 0.35, 0.3);
  mv.xy += position.xy * aCol.w;
  vUv = position.xy * 2.0;
  vCol = aCol.rgb;
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const HALO_FRAG = /* glsl */ `
${FOG_PARS}
varying vec2 vUv; varying vec3 vCol;
void main() {
  float r = length(vUv);
  if (r > 1.0) discard;
  float core = exp(-r * r * 55.0);
  float halo = exp(-r * 5.5) * (1.0 - r);
  vec3 c = vCol * (core * 2.2 + halo * 0.5) * uNight * uGain * ${FOG_FADE};
  gl_FragColor = vec4(mpOut(c), 1.0);
}`;

const POOL_VERT = /* glsl */ `
attribute vec4 aCol;
varying vec2 vUv; varying vec3 vCol; varying float vShape; varying float vDepth; varying vec2 vW;
void main() {
  vUv = uv * 2.0 - 1.0;
  vCol = aCol.rgb; vShape = aCol.w;
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vW = w.xz;
  vec4 mv = viewMatrix * w;
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const POOL_FRAG = /* glsl */ `
${FOG_PARS}
varying vec2 vUv; varying vec3 vCol; varying float vShape; varying vec2 vW;
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
void main() {
  float I;
  if (vShape < 0.5) {
    // a lamp overhead: a bright core and a long soft falloff (roughly cos^3 / d^2), no hard rim
    float r = length(vUv);
    float fall = 1.0 - smoothstep(0.0, 1.0, r);
    I = pow(fall, 1.6) * (0.45 + 0.55 * exp(-r * r * 7.0));
  } else {
    // window spill: from the wall (v = -1) out onto the ground, spreading a little
    float t = 0.5 - vUv.y * 0.5;
    float x = abs(vUv.x) / (0.62 + 0.38 * t);
    I = pow(1.0 - smoothstep(0.0, 1.0, t), 1.5) * (1.0 - smoothstep(0.55, 1.0, x));
  }
  // a little unevenness so pools read as light on a surface, not a flat sticker
  I *= 0.88 + 0.24 * vn(vW * 1.7);
  gl_FragColor = vec4(mpOut(vCol * I * uNight * uGain * ${FOG_FADE}), 1.0);
}`;

const WASH_FRAG = /* glsl */ `
${FOG_PARS}
varying vec2 vUv; varying vec3 vCol; varying float vShape;
void main() {
  float I;
  if (vShape < 0.5) {
    // wall light: soft scallops up and down from the fixture at the centre
    float dy = abs(vUv.y);
    float cone = 1.0 - smoothstep(0.18 + dy * 0.55, 0.3 + dy * 0.75, abs(vUv.x));
    I = cone * exp(-dy * 2.4) * (1.0 - smoothstep(0.75, 1.0, dy));
  } else {
    // uplight grazing the wall from its foot: a narrow hot start, a widening beam with a long soft tail
    float t = vUv.y * 0.5 + 0.5;
    float w = 0.14 + 0.8 * pow(t, 0.7);
    float cone = 1.0 - smoothstep(w * 0.3, w, abs(vUv.x));
    I = cone * (0.28 + 0.72 * exp(-t * 3.2)) * smoothstep(0.0, 0.03, t) * (1.0 - smoothstep(0.7, 1.0, t));
  }
  gl_FragColor = vec4(mpOut(vCol * I * uNight * uGain * ${FOG_FADE}), 1.0);
}`;

function decalMaterial(vert: string, frag: string, uniforms: Record<string, THREE.IUniform>) {
  return new THREE.ShaderMaterial({
    uniforms, vertexShader: vert, fragmentShader: frag,
    transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
}

interface Inst { m: THREE.Matrix4; col: [number, number, number, number] }

/** one instanced draw from a list of (matrix, colour/param) */
function useInstanced(geo: THREE.BufferGeometry, mat: THREE.Material, list: Inst[]) {
  return useMemo(() => {
    if (!list.length) return null;
    const g = geo.clone();
    const a = new Float32Array(list.length * 4);
    list.forEach((it, i) => a.set(it.col, i * 4));
    g.setAttribute("aCol", new THREE.InstancedBufferAttribute(a, 4));
    const me = new THREE.InstancedMesh(g, mat, list.length);
    list.forEach((it, i) => me.setMatrixAt(i, it.m));
    me.instanceMatrix.needsUpdate = true;
    me.frustumCulled = false;
    me.renderOrder = 3;
    me.castShadow = false; me.receiveShadow = false;
    me.raycast = () => null;
    me.layers.set(SKY_LAYER);
    return me;
  }, [geo, mat, list]);
}

const STRENGTH: Record<NightLight["kind"], { pool: number; halo: number; size: number; wash: number }> = {
  street: { pool: 0.85, halo: 0.8, size: 1.3, wash: 0 },
  bollard: { pool: 0.32, halo: 0.55, size: 0.45, wash: 0 },
  wall: { pool: 0.3, halo: 0.42, size: 0.5, wash: 0.4 },
  down: { pool: 0.22, halo: 0.12, size: 0.16, wash: 0 },
  window: { pool: 0.17, halo: 0, size: 0, wash: 0 },
  uplight: { pool: 0.08, halo: 0.35, size: 0.3, wash: 0.45 },
};

const _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _y = new THREE.Vector3(0, 1, 0);
/** rotation about +Y that turns local +Z to a horizontal normal */
const face = (n: THREE.Vector3) => _q.setFromAxisAngle(_y, Math.atan2(n.x, n.z));
const lin = (c: THREE.Color, k: number): [number, number, number] => [c.r * k, c.g * k, c.b * k];

function signature(scene: THREE.Scene) {
  let n = 0, t = 0;
  scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) n++; if (o.userData?.nightLight) t++; });
  return `${n}|${t}`;
}

export function NightLights({ night, lite, hero, house, rebuild }: { night: number; lite: boolean; hero: HeroRect; house?: HeroRect; rebuild?: unknown }) {
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);
  const [scan, setScan] = useState<NightScan | null>(null);
  const heroKey = `${hero.x},${hero.z},${hero.w},${hero.d}|${house ? `${house.x},${house.z},${house.w},${house.d}` : ""}`;
  // scan after the template has been (re)built, again for lazily added objects, and when lamps are added later
  useEffect(() => {
    let sig = "";
    const run = () => {
      const s = signature(scene);
      if (s === sig) return;
      sig = s;
      const plot = scene.getObjectByName("plot");
      const r = scanNightLights(scene, { site: hero, house }, { plot: !!plot });
      setScan(r);
      invalidate();
    };
    const t1 = setTimeout(run, 350), t2 = setTimeout(run, 2600);
    const iv = setInterval(run, 4000);
    return () => { clearTimeout(t1); clearTimeout(t2); clearInterval(iv); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, heroKey, rebuild, invalidate]);

  const uniforms = useMemo(() => ({
    uNight: { value: 0 }, uGain: { value: 1 }, uLite: { value: 0 }, uFog: { value: new THREE.Vector3(40, 140, 0.9) },
  }), []);
  const mats = useMemo(() => ({
    halo: decalMaterial(HALO_VERT, HALO_FRAG, uniforms),
    pool: decalMaterial(POOL_VERT, POOL_FRAG, uniforms),
    wash: decalMaterial(POOL_VERT, WASH_FRAG, uniforms),
  }), [uniforms]);
  const geos = useMemo(() => {
    const quad = new THREE.PlaneGeometry(1, 1);
    const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    return { quad, flat };
  }, []);
  useEffect(() => () => { mats.halo.dispose(); mats.pool.dispose(); mats.wash.dispose(); geos.quad.dispose(); geos.flat.dispose(); }, [mats, geos]);

  // Standard adds linear light before the tone curve and grade (which lift it a lot); Lite adds display colour
  // straight onto the canvas (mpOut): each gets its own gain so both land at the same brightness
  useLayoutEffect(() => {
    uniforms.uNight.value = THREE.MathUtils.smoothstep(night, 0.2, 0.85);
    uniforms.uGain.value = lite ? 0.66 : 0.3;
    uniforms.uLite.value = lite ? 1 : 0;
    invalidate();
  }, [night, lite, uniforms, invalidate]);
  // fog fades far pools like the rest of the scene
  useFrame(({ scene: sc }) => {
    const f = sc.fog as THREE.Fog | null;
    if (f) (uniforms.uFog.value as THREE.Vector3).set(f.near, f.far, 0.9);
  });

  const lists = useMemo(() => {
    const halos: Inst[] = [], pools: Inst[] = [], washes: Inst[] = [];
    for (const L of scan?.lights ?? []) {
      const S = STRENGTH[L.kind];
      // Lite has no real lights: the fixtures' own washes and pools carry a little more
      const k = L.intensity * (lite && (L.kind === "wall" || L.kind === "street") ? 1.45 : 1);
      if (S.halo > 0) {
        const m = new THREE.Matrix4().makeTranslation(L.pos.x, L.pos.y, L.pos.z);
        halos.push({ m, col: [...lin(L.color, S.halo * k), S.size] });
      }
      if (L.kind === "window" && L.normal) {
        // spill: a soft rectangle from the wall out over the ground
        const depth = Math.min(3.6, 1.6 + L.height * 0.7), wdt = L.width * 1.5 + 0.6;
        face(L.normal);
        _p.set(L.pos.x, L.ground, L.pos.z).addScaledVector(L.normal, depth / 2);
        const m = new THREE.Matrix4().compose(_p, _q, _s.set(wdt, 1, depth));
        pools.push({ m, col: [...lin(L.color, S.pool * k * Math.min(1.6, 0.6 + L.width * L.height * 0.25)), 1] });
      } else if (S.pool > 0) {
        const R = L.radius * (L.kind === "street" ? 1 : Math.min(1.4, 0.6 + (L.pos.y - L.ground) * 0.35));
        // wall lights throw their pool out from the wall
        _p.set(L.pos.x, L.ground, L.pos.z);
        if (L.normal && L.kind === "wall") _p.addScaledVector(L.normal, R * 0.35);
        const m = new THREE.Matrix4().compose(_p, _q.identity(), _s.set(R * 2, 1, R * 2));
        pools.push({ m, col: [...lin(L.color, S.pool * k), 0] });
      }
      if (S.wash > 0 && L.normal) {
        face(L.normal);
        if (L.kind === "uplight") {
          _p.set(L.pos.x, L.ground + L.height / 2, L.pos.z).addScaledVector(L.normal, 0.012);
          const m = new THREE.Matrix4().compose(_p, _q, _s.set(L.width, L.height, 1));
          washes.push({ m, col: [...lin(L.color, S.wash * k), 1] });
        } else {
          // on the wall behind the fixture (wall lights sit ~0.15 m proud of their face)
          _p.copy(L.pos).addScaledVector(L.normal, -0.13);
          const m = new THREE.Matrix4().compose(_p, _q, _s.set(L.width, L.height, 1));
          washes.push({ m, col: [...lin(L.color, S.wash * k), 0] });
        }
      }
    }
    return { halos, pools, washes };
  }, [scan, lite]);

  const halo = useInstanced(geos.quad, mats.halo, lists.halos);
  const pool = useInstanced(geos.flat, mats.pool, lists.pools);
  const wash = useInstanced(geos.quad, mats.wash, lists.washes);
  useEffect(() => () => { halo?.geometry.dispose(); halo?.dispose(); }, [halo]);
  useEffect(() => () => { pool?.geometry.dispose(); pool?.dispose(); }, [pool]);
  useEffect(() => () => { wash?.geometry.dispose(); wash?.dispose(); }, [wash]);

  // real lights (Standard only): the hero's gate / wall fixtures and the nearest street lamp
  const real = useMemo(() => {
    if (lite || !scan) return [];
    const score = (L: NightLight) => {
      const d = Math.hypot(L.pos.x - hero.x, L.pos.z - hero.z);
      const w = L.kind === "street" ? 1.4 : L.kind === "wall" ? 1.2 : L.kind === "down" ? 0.7 : 0;
      return w > 0 ? w + (L.hero ? 0.6 : 0) - d / 25 : -Infinity;
    };
    const cand = scan.lights.filter((L) => score(L) > -Infinity).sort((a, b) => score(b) - score(a));
    const out: NightLight[] = [];
    const street = cand.find((L) => L.kind === "street" && Math.hypot(L.pos.x - hero.x, L.pos.z - hero.z) < 26);
    if (street) out.push(street);
    for (const L of cand) {
      if (out.length >= 3) break;
      if (out.includes(L) || out.some((o) => o.pos.distanceTo(L.pos) < 2.2)) continue;
      out.push(L);
    }
    return out;
  }, [scan, lite, hero.x, hero.z]);
  const k = THREE.MathUtils.smoothstep(night, 0.2, 0.85);

  useEffect(() => {
    if (!scan || process.env.NODE_ENV === "production") return;
    const by: Record<string, number> = {};
    for (const L of scan.lights) by[L.kind] = (by[L.kind] ?? 0) + 1;
    (window as unknown as { __maplyNight?: object }).__maplyNight = { ...by, real: real.length, panes: scan.panes, ms: scan.ms, at: scan.lights.filter((L) => L.kind !== "down" && L.kind !== "window").map((L) => `${L.kind}@${L.pos.x.toFixed(1)},${L.pos.y.toFixed(1)},${L.pos.z.toFixed(1)}${L.normal ? `n${L.normal.x.toFixed(1)},${L.normal.z.toFixed(1)}` : ""} h${L.height.toFixed(1)} g${L.ground.toFixed(2)}`) };
  }, [scan, real]);

  return (
    <>
      {pool && <primitive object={pool} />}
      {wash && <primitive object={wash} />}
      {halo && <primitive object={halo} />}
      {/* a fixed count while mounted (no shader recompiles as the night eases in) */}
      {!lite && [0, 1, 2].map((i) => {
        const L = real[i];
        const p = L ? L.pos.clone().addScaledVector(L.normal ?? new THREE.Vector3(), L.kind === "wall" ? 0.25 : 0) : null;
        // a street lamp's light sits out over the footpath (away from the plot), so its own pole is not lit
        if (p && L!.kind === "street") {
          const ax = p.x - hero.x, az = p.z - hero.z, al = Math.hypot(ax, az) || 1;
          p.x += (ax / al) * 0.8; p.z += (az / al) * 0.8;
        }
        const I = !L ? 0 : L.kind === "street" ? 7 : L.kind === "wall" ? 1.5 : 2.5;
        const D = !L ? 1 : L.kind === "street" ? 15 : 6;
        return <pointLight key={i} position={p ? [p.x, L!.kind === "street" ? p.y + 0.12 : p.y, p.z] : [0, -50, 0]} color={L ? L.color : "#FFC88A"} intensity={I * k} distance={D} decay={2} />;
      })}
    </>
  );
}
