/**
 * People as architectural scale figures (docs/product/3d-art-direction.md, asset sources): elegant,
 * abstract and faceless, the way studios populate their renders. Smooth lathe torsos and tapered capsule
 * limbs posed with a tiny two-bone IK, real proportions (adults 1.62–1.75 m, a child ~1.1 m), one soft
 * satin tone per figure from a warm-neutral palette with a muted accent for the clothing. They share the
 * entourage satin family with the vehicles so both read as one intentional layer next to the architecture.
 * ≤ 800 triangles per figure. Front = +Z, origin at the floor centre of the footprint.
 */
import * as THREE from "three";
import { latheGeo, put, sphereGeo, type Mat, type V3 } from "./kit";
import { satin } from "./vehicles";

const G = () => new THREE.Group();
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const r3 = (n: number) => Math.round(n * 1000);

/* ------------------------------------------------------------------ parts */
/** tapered capsule from y = 0 (radius ra) to y = len (radius rb), with rounded ends */
function capsuleGeo(len: number, ra: number, rb: number, seg: number) {
  return latheGeo(`pcap|${r3(len)}|${r3(ra)}|${r3(rb)}`, [
    [0, -ra], [ra * 0.74, -ra * 0.68], [ra, 0], [rb, len], [rb * 0.74, len + rb * 0.68], [0, len + rb],
  ], seg);
}
const UP = V(0, 1, 0);
function limb(g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, m: Mat, seg = 7) {
  const d = b.clone().sub(a), len = d.length();
  const me = put(g, capsuleGeo(len, ra, rb, seg), m, [a.x, a.y, a.z]);
  me.quaternion.setFromUnitVectors(UP, d.normalize());
  return me;
}
/** ellipsoid with radii (rx, ry, rz) */
function blob(g: THREE.Object3D, c: THREE.Vector3, r: V3, m: Mat, seg = 10, rotX = 0) {
  return put(g, sphereGeo(seg), m, [c.x, c.y, c.z], [rotX, 0, 0], [r[0] * 2, r[1] * 2, r[2] * 2]);
}
/** two-bone IK: the middle joint for root S reaching target T, bending toward `pole` */
function ik(S: THREE.Vector3, T: THREE.Vector3, l1: number, l2: number, pole: THREE.Vector3) {
  const d = T.clone().sub(S);
  const dist = THREE.MathUtils.clamp(d.length(), Math.abs(l1 - l2) + 1e-3, (l1 + l2) * 0.998);
  const u = d.normalize();
  const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const p = pole.clone().addScaledVector(u, -pole.dot(u));
  if (p.lengthSq() < 1e-8) p.set(0, 0, 1);
  p.normalize();
  return { mid: S.clone().addScaledVector(u, a).addScaledVector(p, h), end: S.clone().addScaledVector(u, dist) };
}

/* ------------------------------------------------------------------ bodies */
interface Body {
  /** hip-joint height when standing straight, leg segments */
  hip: number; hipW: number; thigh: number; shin: number;
  /** shoulder joint above the hip joint, half shoulder width, arm segments */
  sh: number; shW: number; upper: number; fore: number;
  /** torso lathe profile [radius, height above hip joint] and its depth / width ratio */
  torso: [number, number][]; depth: number;
  /** head centre above the hip joint and radii */
  head: number; headR: V3;
  /** limb radii: thigh (hip, knee), shin (knee, ankle), upper arm, forearm, foot */
  rThigh: [number, number]; rShin: [number, number]; rUpper: [number, number]; rFore: [number, number]; rFoot: number; foot: number;
  dress?: boolean; bun?: boolean;
}
/** adult man, 1.75 m */
const MAN: Body = {
  hip: 0.92, hipW: 0.088, thigh: 0.45, shin: 0.43,
  sh: 0.5, shW: 0.178, upper: 0.29, fore: 0.33,
  torso: [[0, -0.085], [0.11, -0.07], [0.158, -0.01], [0.162, 0.07], [0.146, 0.18], [0.162, 0.32], [0.182, 0.45], [0.16, 0.535], [0.07, 0.575], [0.048, 0.64], [0, 0.65]],
  depth: 0.62, head: 0.715, headR: [0.083, 0.113, 0.1],
  rThigh: [0.078, 0.054], rShin: [0.052, 0.036], rUpper: [0.046, 0.037], rFore: [0.036, 0.03], rFoot: 0.036, foot: 0.17,
};
/** adult woman, 1.65 m, in a knee-length dress */
const WOMAN: Body = {
  hip: 0.87, hipW: 0.085, thigh: 0.43, shin: 0.4,
  sh: 0.46, shW: 0.155, upper: 0.27, fore: 0.31,
  torso: [[0, -0.08], [0.11, -0.06], [0.165, 0.0], [0.16, 0.08], [0.128, 0.18], [0.145, 0.3], [0.158, 0.4], [0.14, 0.49], [0.062, 0.53], [0.042, 0.6], [0, 0.61]],
  depth: 0.64, head: 0.67, headR: [0.078, 0.106, 0.095],
  rThigh: [0.074, 0.05], rShin: [0.046, 0.031], rUpper: [0.04, 0.032], rFore: [0.031, 0.026], rFoot: 0.032, foot: 0.15,
  dress: true, bun: true,
};
/** child, ~1.1 m: bigger head, shorter legs */
const CHILD: Body = {
  hip: 0.53, hipW: 0.06, thigh: 0.26, shin: 0.25,
  sh: 0.32, shW: 0.115, upper: 0.18, fore: 0.21,
  torso: [[0, -0.06], [0.08, -0.05], [0.112, 0.0], [0.11, 0.08], [0.104, 0.16], [0.112, 0.26], [0.1, 0.33], [0.045, 0.36], [0.034, 0.4], [0, 0.41]],
  depth: 0.72, head: 0.47, headR: [0.076, 0.094, 0.088],
  rThigh: [0.052, 0.038], rShin: [0.036, 0.027], rUpper: [0.031, 0.026], rFore: [0.026, 0.022], rFoot: 0.026, foot: 0.12,
};

/** muted warm-neutral palette (soft satin) */
const SKIN = "#E9E1D5";
const PAL = {
  sand: "#D6C8B2", oat: "#E4DACA", sage: "#A2AB9B", clay: "#B98E74", slate: "#8E98A4", stone: "#B8AE9F",
  graphite: "#6E6A64", taupe: "#86796B", ink: "#5C6470", cane: "#5E4E40",
} as const;

interface Tones { skin: Mat; top: Mat; bottom: Mat; shoes: Mat }
function tones(top: string, bottom: string, c?: string): Tones {
  if (c) {
    // one chosen colour for the whole figure, clothing a shade deeper
    const deep = "#" + new THREE.Color(c).lerp(new THREE.Color("#3B3833"), 0.3).getHexString();
    const darker = "#" + new THREE.Color(c).lerp(new THREE.Color("#3B3833"), 0.55).getHexString();
    return { skin: satin(c, "soft"), top: satin(c, "soft"), bottom: satin(deep, "soft"), shoes: satin(darker, "soft") };
  }
  return { skin: satin(SKIN, "soft"), top: satin(top, "soft"), bottom: satin(bottom, "soft"), shoes: satin(PAL.graphite, "soft") };
}

/* ------------------------------------------------------------------ posing */
interface Pose {
  /** feet: ankle positions [left (+x), right (-x)]; y is the ankle height (raised for a lifted heel) */
  ankles: [V3, V3];
  /** wrist targets [left, right]; null = relaxed at the side */
  wrists?: [V3 | null, V3 | null];
  /** pelvis offset (x, z) and forward lean of the torso (rad); head nod (rad) */
  px?: number; pz?: number; lean?: number; nod?: number;
  /** pelvis height override (seated) */
  hipY?: number;
  /** knee pole for seated / crouched legs */
  kneeUp?: boolean;
  /** forearm sleeves in the top colour (long sleeves) */
  sleeves?: boolean;
}

/** build one posed figure into g; returns the world-space wrist positions */
function figure(g: THREE.Object3D, b: Body, p: Pose, t: Tones) {
  const px = p.px ?? 0, pz = p.pz ?? 0, lean = p.lean ?? 0;
  const ank = p.ankles.map((a) => V(...a));
  const hips = [V(px + b.hipW, 0, pz), V(px - b.hipW, 0, pz)];
  // pelvis height: as high as both legs reach with a soft knee
  let hipY = p.hipY ?? Infinity;
  if (p.hipY === undefined) {
    const L = (b.thigh + b.shin) * 0.985;
    for (let i = 0; i < 2; i++) {
      const dx = hips[i].x - ank[i].x, dz = hips[i].z - ank[i].z;
      hipY = Math.min(hipY, ank[i].y + Math.sqrt(Math.max(0.01, L * L - dx * dx - dz * dz)));
    }
  }
  hips.forEach((h) => (h.y = hipY));
  const pelvis = V(px, hipY, pz);
  const rot = new THREE.Matrix4().makeRotationX(lean);
  const tp = (x: number, y: number, z = 0) => V(x, y, z).applyMatrix4(rot).add(pelvis);

  // legs + feet
  for (let i = 0; i < 2; i++) {
    const pole = p.kneeUp ? V(0, 1, 0.6) : V(0, 0, 1);
    const { mid: knee, end: ankle } = ik(hips[i], ank[i], b.thigh, b.shin, pole);
    if (!b.dress || p.kneeUp) limb(g, hips[i].clone().add(V(0, 0.02, 0)), knee, b.rThigh[0], b.rThigh[1], t.bottom);
    limb(g, knee, ankle, b.rShin[0], b.rShin[1], b.dress ? t.skin : t.bottom);
    // foot: heel just behind the ankle, toe forward and down to the floor
    const fy = b.rFoot * 0.95;
    const heel = V(ankle.x, Math.max(fy, ankle.y - 0.03), ankle.z - 0.035);
    const toe = V(ankle.x + (i === 0 ? 0.012 : -0.012), fy, ankle.z + b.foot * 0.8);
    limb(g, heel, toe, b.rFoot, b.rFoot * 0.85, t.shoes, 6);
  }
  // torso (lathe, flattened front-to-back), leaned about the hip joint
  const tm = put(g, latheGeo(`ptorso|${b.torso.map(([r, y]) => `${r3(r)},${r3(y)}`).join(";")}`, b.torso, 10), t.top, [pelvis.x, pelvis.y, pelvis.z], [lean, 0, 0], [1, 1, b.depth]);
  tm.castShadow = true;
  if (b.dress) {
    // A-line skirt from the waist to just below the knee
    const hem = -(b.thigh + 0.02);
    put(g, latheGeo(`pdress|${r3(hem)}`, [[0.128, 0.2], [0.16, 0.08], [0.2, -0.12], [0.235, hem + 0.02], [0.225, hem], [0.0, hem + 0.01]], 12), t.top, [pelvis.x, pelvis.y, pelvis.z], [lean * 0.4, 0, 0], [1, 1, 0.8]);
  }
  // head (+ hair bun), slightly nodded
  const head = tp(0, b.head).add(V(0, 0, (p.nod ?? 0) * 0.08));
  blob(g, head, b.headR, t.skin, 10, p.nod ?? 0);
  if (b.bun) blob(g, head.clone().add(V(0, b.headR[1] * 0.55, -b.headR[2] * 0.75)), [0.05, 0.045, 0.045], t.shoes, 7);
  // arms
  const wrists: THREE.Vector3[] = [];
  for (let i = 0; i < 2; i++) {
    const s = i === 0 ? 1 : -1;
    const S = tp(s * b.shW, b.sh);
    const tgt = p.wrists?.[i] ? V(...p.wrists[i]!) : S.clone().add(V(s * 0.06, -(b.upper + b.fore) * 0.96, 0.03));
    const { mid: elbow, end: wrist } = ik(S, tgt, b.upper, b.fore, V(s * 0.35, 0, -1));
    limb(g, S, elbow, b.rUpper[0], b.rUpper[1], t.top, 6);
    limb(g, elbow, wrist, b.rFore[0], b.rFore[1], p.sleeves ? t.top : t.skin, 6);
    wrists.push(wrist);
  }
  return wrists;
}

/** place a figure built by fn at (x, z) facing yaw */
function at(g: THREE.Object3D, x: number, z: number, yaw: number, fn: (h: THREE.Group) => void) {
  const h = G();
  h.position.set(x, 0, z);
  h.rotation.y = yaw;
  fn(h);
  g.add(h);
  return h;
}

/* ------------------------------------------------------------------ library items */
const AH = 0.075; // ankle height

/** a man standing at ease (weight on one leg) */
export function personStanding(c?: string) {
  const g = G();
  figure(g, MAN, {
    ankles: [[0.11, AH, 0.03], [-0.1, AH, -0.05]], px: 0.018, pz: -0.01,
    wrists: [null, [-0.19, 0.86, 0.05]], sleeves: true,
  }, tones(PAL.slate, PAL.graphite, c));
  return g;
}

/** a woman walking (mid-stride) */
export function personWalking(c?: string) {
  const g = G();
  figure(g, WOMAN, {
    ankles: [[0.075, AH, 0.29], [-0.075, AH + 0.05, -0.26]], pz: 0.0, lean: 0.03,
    wrists: [[0.2, 0.74, -0.12], [-0.17, 0.78, 0.17]],
  }, tones(PAL.sand, PAL.graphite, c));
  return g;
}

/** a couple walking side by side, holding hands */
export function coupleWalking(c?: string) {
  const g = G();
  const meet: V3 = [0, 0.83, 0.02];
  at(g, -0.27, 0, 0, (h) => figure(h, MAN, {
    ankles: [[0.085, AH, 0.3], [-0.085, AH + 0.05, -0.28]], lean: 0.03,
    wrists: [[meet[0] + 0.27 - 0.03, meet[1], meet[2]], [-0.2, 0.84, 0.18]], sleeves: true,
  }, tones(PAL.oat, PAL.ink, c)));
  at(g, 0.27, 0, 0, (h) => figure(h, WOMAN, {
    ankles: [[0.075, AH, 0.27], [-0.075, AH + 0.05, -0.25]], lean: 0.03,
    wrists: [[0.18, 0.76, 0.16], [meet[0] - 0.27 + 0.03, meet[1], meet[2]]],
  }, tones(PAL.clay, PAL.stone, c)));
  return g;
}

/** a family: two parents with a child between them, all holding hands */
export function familyGroup(c?: string) {
  const g = G();
  const mL: V3 = [-0.31, 0.81, 0.06], mR: V3 = [0.3, 0.79, 0.06];
  at(g, -0.6, 0, 0, (h) => figure(h, MAN, {
    ankles: [[0.085, AH, 0.24], [-0.085, AH + 0.04, -0.22]], lean: 0.02,
    wrists: [[mL[0] + 0.6, mL[1], mL[2]], [-0.2, 0.84, 0.12]], sleeves: true,
  }, tones(PAL.sage, PAL.graphite, c)));
  at(g, 0.6, 0, 0, (h) => figure(h, WOMAN, {
    ankles: [[0.075, AH, 0.22], [-0.075, AH + 0.04, -0.2]], lean: 0.02,
    wrists: [[0.18, 0.76, 0.12], [mR[0] - 0.6, mR[1], mR[2]]],
  }, tones(PAL.oat, PAL.taupe, c)));
  figure(g, CHILD, {
    ankles: [[0.06, AH * 0.8, 0.17], [-0.06, AH * 0.8 + 0.03, -0.15]],
    wrists: [mR, mL],
  }, tones(PAL.clay, PAL.stone, c));
  return g;
}

/** a child running with a ball */
export function childPlaying(c?: string) {
  const g = G();
  figure(g, CHILD, {
    ankles: [[0.06, AH * 0.8 + 0.06, 0.2], [-0.06, AH * 0.8 + 0.1, -0.2]], lean: 0.12, pz: -0.02,
    wrists: [[0.17, 0.95, 0.12], [-0.2, 0.62, -0.08]],
  }, tones(PAL.sage, PAL.stone, c));
  const ball = c ? satin(c, "soft") : satin(PAL.clay, "soft");
  put(g, sphereGeo(12), ball, [0.12, 0.11, 0.36], undefined, [0.22, 0.22, 0.22]);
  return g;
}

/** an elderly man walking with a stick */
export function elderWithStick(c?: string) {
  const g = G();
  const t = tones(PAL.stone, PAL.taupe, c);
  const w = figure(g, MAN, {
    ankles: [[0.1, AH, 0.16], [-0.1, AH + 0.02, -0.14]], lean: 0.2, nod: 0.25, pz: -0.03,
    wrists: [[0.17, 0.8, 0.08], [-0.2, 0.86, 0.24]], sleeves: true,
  }, t);
  const hand = w[1];
  const cane = c ? satin(new THREE.Color(c).lerp(new THREE.Color("#2E2A25"), 0.6).getStyle(), "soft") : satin(PAL.cane, "soft");
  limb(g, V(hand.x - 0.01, 0.015, hand.z + 0.07), V(hand.x, hand.y - 0.02, hand.z), 0.012, 0.012, cane, 6);
  limb(g, V(hand.x, hand.y - 0.02, hand.z), V(hand.x, hand.y - 0.02, hand.z - 0.09), 0.013, 0.013, cane, 6);
  return g;
}

/** a person seated (benches, swings, steps): seat height 0.45 m, the seat edge at z ≈ +0.1 */
export function personSeated(c?: string) {
  const g = G();
  figure(g, MAN, {
    hipY: 0.53, pz: -0.14, lean: -0.08, kneeUp: true,
    ankles: [[0.12, AH, 0.33], [-0.11, AH, 0.3]],
    wrists: [[0.15, 0.6, 0.15], [-0.15, 0.6, 0.13]],
  }, tones(PAL.sand, PAL.ink, c));
  return g;
}
