"use client";
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { HtmlLabel } from "@/components/studio/render/HtmlLabel";
import { shotFor, type ShotKind } from "@/components/studio/render/camera";
import type { CamPreset, Framing } from "@/components/studio/SceneCanvas";
import type { Vec3 } from "@/lib/scene/types";
import v from "./tour.module.css";

/**
 * In-canvas half of the client tour (mounted through SceneCanvas `overlay`, readOnly only):
 * the cinematic fly-in, eased glides for chips and pins, the idle slow orbit, and the annotation pins.
 * Runs at useFrame priority 1: after the studio CameraRig (0), before the render pass (2).
 */

export type PinKind = "plot" | "facing" | "road" | "setback" | "north" | "door" | "room";
export interface Pin {
  id: string; kind: PinKind; pos: Vec3; title: string; sub?: string;
  /** world XZ direction the pin's arrow points to (facing, north) */
  arrow?: [number, number];
  /** glide: distance from the pin and the lowest elevation (deg) */
  focus: { dist: number; minEl?: number };
}
export interface TourBus {
  /** performance.now() of the last touch / wheel / key on the stage */
  lastTouch: number;
  /** set by the HUD: tour state the layer reports back */
  onIntro: (running: boolean) => void;
  onFrame: (n: number) => void;
  /** dev/review only: pin the intro at this fraction (0..1) for filmstrips */
  seekIntro?: number | null;
  /** dev/review only: last camera pose */
  debug?: { cam?: number[] };
}

type Orbit = THREE.EventDispatcher & {
  target: THREE.Vector3; update: () => void; enabled: boolean;
  addEventListener: (t: string, f: () => void) => void; removeEventListener: (t: string, f: () => void) => void;
};
interface Pose { pos: THREE.Vector3; look: THREE.Vector3; fov: number }
interface Move {
  kind: "intro" | "glide";
  from: Pose; to: Pose; t: number; dur: number;
  /** re-aim the end pose when the framing changes mid-move (chip glides) */
  shot?: ShotKind;
  /** intro: extra sweep (radians) and lift so it starts high and wide */
  sweep?: number;
  t0: number;
  /** wall clock of the first frame of the move: slow devices drop frames instead of slowing the film down */
  start?: number;
}

const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const DEG = Math.PI / 180;

function sph(pos: THREE.Vector3, look: THREE.Vector3) {
  const o = pos.clone().sub(look);
  const r = Math.max(1e-3, o.length());
  return { az: Math.atan2(o.x, o.z), el: Math.asin(Math.max(-1, Math.min(1, o.y / r))), r };
}
function fromSph(look: THREE.Vector3, az: number, el: number, r: number) {
  return new THREE.Vector3(look.x + Math.sin(az) * Math.cos(el) * r, look.y + Math.sin(el) * r, look.z + Math.cos(az) * Math.cos(el) * r);
}
function angLerp(a: number, b: number, t: number) {
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return a + d * t;
}

export function TourLayer({ framing, preset, camN, intro, introSec, pins, showPins, glideReq, bus, setback, onPin, activePin = null, hud = false }: {
  framing: Framing | null;
  preset: CamPreset;
  camN: number;
  intro: boolean;
  introSec: number;
  pins: Pin[];
  showPins: boolean;
  glideReq: { id: string; n: number } | null;
  bus: MutableRefObject<TourBus>;
  setback: { x: number; z: number; w: number; d: number } | null;
  onPin: (id: string) => void;
  activePin?: string | null;
  /** full-screen tour with HUD bands: lift the picture so the subject centres in the free area on phones */
  hud?: boolean;
}) {
  const { camera, controls, size, invalidate } = useThree();
  const move = useRef<Move | null>(null);
  const introState = useRef<"wait" | "run" | "done">(intro ? "wait" : "done");
  const idleAmt = useRef(0);
  const frames = useRef(0);
  const aspect = size.width / Math.max(1, size.height);
  const walking = preset === "walk";

  const pose = (): Pose => {
    const c = controls as unknown as Orbit | null;
    const pc = camera as THREE.PerspectiveCamera;
    return { pos: camera.position.clone(), look: c ? c.target.clone() : new THREE.Vector3(), fov: pc.fov };
  };
  const shotPose = (kind: ShotKind, f: Framing): Pose => {
    const s = shotFor(kind, f.subject, aspect, f.interior);
    return { pos: new THREE.Vector3(...s.pos), look: new THREE.Vector3(...s.look), fov: s.fov };
  };
  const setControls = (on: boolean) => { const c = controls as unknown as Orbit | null; if (c) c.enabled = on; };

  // the fly-in starts once the real framing (built scene) is known
  useEffect(() => {
    if (!framing || introState.current !== "wait" || !controls) return;
    const to = shotPose("iso", framing);
    const e = sph(to.pos, to.look);
    const side = framing.subject.side ?? 1;
    const look0 = new THREE.Vector3(framing.subject.x, framing.interior ? 0 : framing.subject.h * 0.15, framing.subject.z);
    const el0 = Math.min(framing.interior ? 82 : 58, e.el / DEG + (framing.interior ? 28 : 34)) * DEG;
    const from: Pose = { pos: fromSph(look0, e.az - side * 1.25, el0, e.r * (framing.interior ? 2.3 : 2.7)), look: look0, fov: to.fov + 6 };
    move.current = { kind: "intro", from, to, t: 0, dur: introSec, t0: performance.now(), sweep: -side * 1.25 };
    introState.current = "run";
    setControls(false);
    const pc = camera as THREE.PerspectiveCamera;
    camera.position.copy(from.pos); camera.lookAt(from.look); pc.fov = from.fov; pc.updateProjectionMatrix();
    bus.current.onIntro(true);
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [framing, controls]);

  // chips: our own eased glide (iso / front / top); walk stays with the studio rig
  const firstN = useRef(camN);
  useEffect(() => {
    if (camN === firstN.current) return;
    if (introState.current === "run") { introState.current = "done"; bus.current.onIntro(false); }
    idleAmt.current = 0;
    if (walking || !framing) { move.current = null; setControls(true); return; }
    const kind: ShotKind = preset === "top" ? "top" : preset === "front" ? "front" : "iso";
    move.current = { kind: "glide", from: pose(), to: shotPose(kind, framing), t: 0, dur: 1.5, shot: kind, t0: performance.now() };
    setControls(true);
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camN]);

  // framing changed mid-glide (dollhouse on/off): re-aim the end pose
  useEffect(() => {
    const m = move.current;
    if (m && m.shot && framing) m.to = shotPose(m.shot, framing);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [framing, aspect]);

  // pin tapped: glide to it, keeping the current heading
  useEffect(() => {
    if (!glideReq) return;
    const pin = pins.find((p) => p.id === glideReq.id);
    if (!pin) return;
    if (introState.current === "run") { introState.current = "done"; bus.current.onIntro(false); }
    const from = pose();
    const look = new THREE.Vector3(...pin.pos);
    look.y = Math.max(0, look.y - 0.6);
    const s = sph(from.pos, from.look);
    const el = Math.min(72, Math.max(pin.focus.minEl ?? 28, s.el / DEG)) * DEG;
    move.current = { kind: "glide", from, to: { pos: fromSph(look, s.az, el, pin.focus.dist), look, fov: Math.min(from.fov, 40) }, t: 0, dur: 1.6, t0: performance.now() };
    idleAmt.current = 0;
    setControls(true);
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [glideReq]);

  // phones: the chips + Call / WhatsApp take ~200 px at the bottom and the header ~90 px at the top, so shift
  // the projection centre up by half the difference (framing maths stay untouched)
  useEffect(() => {
    const pc = camera as THREE.PerspectiveCamera;
    const shift = hud && size.width < 760 && !walking ? Math.round((196 - 92) / 2) : 0;
    if (shift) pc.setViewOffset(size.width, size.height, 0, shift, size.width, size.height);
    else pc.clearViewOffset();
    pc.updateProjectionMatrix();
    invalidate();
    return () => { pc.clearViewOffset(); pc.updateProjectionMatrix(); };
  }, [camera, size.width, size.height, hud, walking, invalidate]);

  // a drag / pinch cancels any glide or idle orbit (the user is in control)
  useEffect(() => {
    const c = controls as unknown as Orbit | null;
    if (!c) return;
    const stop = () => { if (move.current?.kind === "glide") move.current = null; idleAmt.current = 0; };
    c.addEventListener("start", stop);
    return () => c.removeEventListener("start", stop);
  }, [controls]);

  // hand the controls back if the layer goes away mid-intro
  useEffect(() => () => setControls(true), // eslint-disable-line react-hooks/exhaustive-deps
    []);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.1);
    const c = controls as unknown as Orbit | null;
    const pc = camera as THREE.PerspectiveCamera;
    const m = move.current;
    if (m && c) {
      // any touch skips the intro: a quick glide to the hero view, then the user drives
      if (m.kind === "intro" && bus.current.lastTouch > m.t0) {
        move.current = { kind: "glide", from: pose(), to: m.to, t: 0, dur: 0.9, shot: "iso", t0: performance.now() };
        introState.current = "done";
        bus.current.onIntro(false);
        setControls(true);
        invalidate();
        return;
      }
      const now = performance.now();
      // the first frame of a move may follow a long shader compile: start the clock there
      if (m.start == null) m.start = now - dt * 1000;
      m.t = (now - m.start) / 1000;
      if (m.kind === "intro" && bus.current.seekIntro != null) m.t = bus.current.seekIntro * m.dur;
      const k = Math.min(1, m.t / m.dur);
      const e = m.kind === "intro" ? smoother(k) : easeInOut(k);
      const look = m.from.look.clone().lerp(m.to.look, e);
      const a = sph(m.from.pos, m.from.look), b = sph(m.to.pos, m.to.look);
      // intro: the sweep resolves a little earlier than the descent, so the last second is a gentle settle
      const ea = m.kind === "intro" ? smoother(Math.min(1, k * 1.08)) : e;
      const az = angLerp(a.az, b.az, ea);
      const el = a.el + (b.el - a.el) * e;
      const r = Math.exp(Math.log(a.r) + (Math.log(b.r) - Math.log(a.r)) * e);
      camera.position.copy(fromSph(look, az, el, r));
      c.target.copy(look);
      camera.lookAt(look);
      pc.fov = m.from.fov + (m.to.fov - m.from.fov) * e;
      pc.updateProjectionMatrix();
      if (k >= 1) {
        move.current = null;
        camera.position.copy(m.to.pos); c.target.copy(m.to.look); camera.lookAt(m.to.look);
        pc.fov = m.to.fov; pc.updateProjectionMatrix();
        if (m.kind === "intro") { introState.current = "done"; bus.current.onIntro(false); }
        setControls(true);
        c.update();
      }
      invalidate();
      return;
    }
    // idle: after 6 s without touch, a very slow orbit around the target (eases in, stops on touch)
    if (!c || walking || introState.current !== "done") return;
    const quiet = performance.now() - bus.current.lastTouch > 6000;
    idleAmt.current = quiet ? Math.min(1, idleAmt.current + dt / 2.5) : 0;
    if (idleAmt.current > 0) {
      const w = 0.075 * smoother(idleAmt.current) * dt;
      const o = camera.position.clone().sub(c.target);
      o.applyAxisAngle(new THREE.Vector3(0, 1, 0), w);
      camera.position.copy(c.target).add(o);
      camera.lookAt(c.target);
      invalidate();
    }
  }, 1);

  useFrame(() => {
    if (bus.current.debug) bus.current.debug.cam = [camera.position.x, camera.position.y, camera.position.z, (controls as unknown as Orbit | null)?.target.x ?? 0, (controls as unknown as Orbit | null)?.target.z ?? 0];
  }, 3);
  useFrame(() => { frames.current += 1; if (frames.current <= 4) bus.current.onFrame(frames.current); }, 3);

  return (
    <group>
      {showPins && pins.map((p) => <PinLabel key={p.id} pin={p} active={p.id === activePin} onTap={() => onPin(p.id)} />)}
      {showPins && setback && <SetbackLine r={setback} />}
    </group>
  );
}

function PinLabel({ pin, active, onTap }: { pin: Pin; active: boolean; onTap: () => void }) {
  const arrowRef = useRef<SVGSVGElement | null>(null);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const { camera, size } = useThree();
  const a = useMemo(() => new THREE.Vector3(), []);
  const b = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    a.set(...pin.pos).project(camera);
    // keep pins out of the HUD bands (header on top, chips and Call / WhatsApp at the bottom)
    const btn = btnRef.current;
    if (btn) {
      const y = (-a.y * 0.5 + 0.5) * size.height;
      const bottom = size.width < 760 ? 196 : 92, top = size.width < 760 ? 92 : 70;
      const fade = Math.max(0, Math.min(1, (size.height - bottom - y) / 40, (y - top) / 30));
      btn.style.opacity = fade.toFixed(2);
      btn.style.pointerEvents = fade < 0.3 ? "none" : "";
    }
    const el = arrowRef.current;
    if (!el || !pin.arrow) return;
    // map convention (like the compass): up = straight ahead of the camera on the ground, so perspective never flips it
    camera.getWorldDirection(b);
    const fl = Math.hypot(b.x, b.z) || 1, fx = b.x / fl, fz = b.z / fl;
    const [dx, dz] = pin.arrow;
    el.style.transform = `rotate(${Math.atan2(dx * -fz + dz * fx, dx * fx + dz * fz)}rad)`;
  });
  // compact by default; the tapped pin (and the facts that matter most: plot size, room sizes) show their detail
  const detail = active || pin.kind === "plot" || pin.kind === "room";
  return (
    <HtmlLabel position={pin.pos} interactive zIndex={2}>
      <span className={v.pinWrap}>
        <button ref={btnRef} type="button" className={`${v.pin} ${v[`pin_${pin.kind}`] ?? ""} ${active ? v.pinOn : ""}`} onClick={onTap} data-pin={pin.id}
          // OrbitControls listens on the canvas wrapper and captures the pointer, which would swallow the click
          onPointerDown={(e) => e.stopPropagation()}>
          <span className={v.pinDot} aria-hidden="true">
            {pin.arrow
              ? <svg ref={arrowRef} width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l7 18-7-4-7 4z" /></svg>
              : <i />}
          </span>
          <span className={v.pinText}>
            <b>{pin.title}</b>
            {pin.sub && detail && <small>{pin.sub}</small>}
          </span>
        </button>
      </span>
    </HtmlLabel>
  );
}

function SetbackLine({ r }: { r: { x: number; z: number; w: number; d: number } }) {
  const line = useMemo(() => {
    const y = 0.06;
    const x0 = r.x - r.w / 2, x1 = r.x + r.w / 2, z0 = r.z - r.d / 2, z1 = r.z + r.d / 2;
    const g = new THREE.BufferGeometry().setFromPoints([[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]].map(([x, z]) => new THREE.Vector3(x, y, z)));
    const l = new THREE.Line(g, new THREE.LineDashedMaterial({ color: "#FFFFFF", dashSize: 0.5, gapSize: 0.32, transparent: true, opacity: 0.9 }));
    l.computeLineDistances();
    l.raycast = () => null;
    return l;
  }, [r.x, r.z, r.w, r.d]);
  useEffect(() => () => { line.geometry.dispose(); (line.material as THREE.Material).dispose(); }, [line]);
  return <primitive object={line} />;
}
