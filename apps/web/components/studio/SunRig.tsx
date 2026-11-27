"use client";
import { useMemo } from "react";
import type { Unit } from "@/lib/mock";
import type { Vec3 } from "@/lib/scene/types";
import { sceneInfo } from "@/lib/scene/templates";
import type { Mood } from "@/lib/scene/sun";

/**
 * Sky, fog and light rig driven by the sun position (lib/scene/sun.ts).
 * Kept on its own so a later render-quality pass can replace the lighting look in one place.
 */
export function SunRig({ unit, R, dir, mood, dark, shadows }: { unit: Unit; R: number; dir: Vec3; mood: Mood; dark: boolean; shadows: boolean }) {
  const L = R * 1.6;
  const pos: Vec3 = [dir[0] * L, dir[1] * L, dir[2] * L];
  return (
    <>
      {/* opaque sky: a transparent canvas let low-alpha pixels show the page through as white slabs */}
      <color attach="background" args={[mood.sky]} />
      <fog attach="fog" args={[mood.sky, R * 2.2, R * 5]} />
      <hemisphereLight args={[dark ? "#E8E4DC" : "#FFFFFF", "#B9AE98", mood.hemiI]} />
      <ambientLight intensity={mood.ambI} />
      <directionalLight
        castShadow={shadows}
        position={pos}
        color={mood.sun}
        intensity={mood.sunI}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-R * 0.9}
        shadow-camera-right={R * 0.9}
        shadow-camera-top={R * 0.9}
        shadow-camera-bottom={-R * 0.9}
        shadow-camera-near={1}
        shadow-camera-far={R * 4}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      {mood.lamps && <Lamps unit={unit} />}
    </>
  );
}

/** Warm practical lights once the sun is down ("dusk with lights on"). */
function Lamps({ unit }: { unit: Unit }) {
  const spots = useMemo(() => {
    const info = sceneInfo(unit);
    return unit.kind === "plot"
      ? ([info.anchors.entry, info.anchors.gate].filter(Boolean) as [number, number][])
      : (info.roomRects ?? []).filter((r) => r.kind === "living" || r.kind === "bedroom" || r.kind === "dining").map((r) => [r.x, r.z] as [number, number]);
  }, [unit]);
  const plot = unit.kind === "plot";
  return (
    <>
      {spots.map(([x, z], i) => (
        <pointLight key={i} position={[x, plot ? 2.6 : 2.4, z]} color="#FFC27A" intensity={plot ? 9 : 4} distance={plot ? 9 : 6} decay={1.6} />
      ))}
    </>
  );
}
