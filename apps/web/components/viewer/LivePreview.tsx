"use client";
import { useMemo, useRef, useState } from "react";
import type { Unit } from "@/lib/mock";
import type { SceneDoc } from "@/lib/scene/types";
import type { CanvasApi, Framing } from "@/components/studio/SceneCanvas";
import ViewerStage from "./ViewerStage";
import { TourLayer, type TourBus } from "./TourLayer";
import v from "./viewer.module.css";
import { whenGlbReady } from "@/lib/scene/models/glb";

const NO_WALK = { stops: [], at: null, labelOf: () => "", onGo: () => {} };

/** Lite live canvas inside the card: hero framing, slow orbit, no interaction. Saves a still for next time. */
export default function LivePreview({ unit, doc, hour, month, onShown, onStill, stopAfterStill }: {
  unit: Unit; doc: SceneDoc; hour: number; month: number; onShown: () => void; onStill: (url: string) => void; stopAfterStill: boolean;
}) {
  const apiRef = useRef<CanvasApi | null>(null);
  const [framing, setFraming] = useState<Framing | null>(null);
  const cam = useMemo(() => ({ preset: "iso" as const, n: 0 }), []);
  const done = useRef(false);
  const bus = useRef<TourBus>({ lastTouch: -1e9, onIntro: () => {}, onFrame: () => {} });
  bus.current.onFrame = (n) => {
    if (n < 3 || done.current) return;
    done.current = true;
    onShown();
    // grab a still once the shadows have baked (used while scrolled away and on the next visit)
    // the still waits for photo-real library models (bounded) so it never keeps a stand-in
    setTimeout(() => void whenGlbReady(8000).then(() => setTimeout(() => {
      const c = apiRef.current?.capture();
      try { if (c) onStill(c.toDataURL("image/jpeg", 0.84)); } catch { /* tainted / lost context */ }
    }, 400)), stopAfterStill ? 600 : 1500);
  };
  const isReal = (f: Framing) => (unit.kind === "flat" ? f.subject.h < 2 : Array.isArray(f.lamps));
  const overlay = <TourLayer framing={framing} preset="iso" camN={0} intro={false} introSec={0} pins={[]} showPins={false} glideReq={null} bus={bus} onPin={() => {}} />;
  return (
    <span className={v.live} aria-hidden="true">
      <ViewerStage unit={unit} doc={doc} lite hour={hour} month={month} cam={cam} walk={NO_WALK} apiRef={apiRef} overlay={overlay}
        onFraming={(f) => { if (isReal(f)) setFraming(f); }} />
    </span>
  );
}
