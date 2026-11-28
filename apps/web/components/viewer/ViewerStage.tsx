"use client";
import { useMemo, useRef, type MutableRefObject, type ReactNode, type RefObject } from "react";
import type { Unit } from "@/lib/mock";
import { projectById } from "@/lib/mock";
import type { SceneDoc } from "@/lib/scene/types";
import { sunAt, sunDir } from "@/lib/scene/sun";
import type { WalkStop } from "@/lib/scene/fit";
import type { Envelope } from "@/lib/scene/bylaws";
import SceneCanvas, { type CamPreset, type CanvasApi, type Framing } from "@/components/studio/SceneCanvas";

const NO_CLASH = new Set<string>();
const noop = () => {};

/**
 * Read-only 3D stage for clients: the studio's SceneCanvas (same materials, light, post and HD path)
 * with every editing affordance off. Loaded lazily (next/dynamic, ssr: false) by UnitViewer.
 */
export default function ViewerStage({ unit, doc, lite, hour, month, cam, walk, apiRef, overlay, onFraming, compassRef: compassIn, envelope = null }: {
  unit: Unit;
  doc: SceneDoc;
  lite: boolean;
  hour: number;
  month: number;
  cam: { preset: CamPreset; n: number };
  walk: { stops: WalkStop[]; at: WalkStop | null; labelOf: (s: WalkStop) => string; onGo: (s: WalkStop) => void };
  apiRef: MutableRefObject<CanvasApi | null>;
  /** tour layer (intro, glides, pins) mounted inside the canvas */
  overlay?: ReactNode;
  onFraming?: (f: Framing) => void;
  /** HUD compass the canvas rotates with the camera */
  compassRef?: RefObject<HTMLDivElement | null>;
  /** setback envelope: hidden by default, shown while the client looks at the Setbacks pin */
  envelope?: Envelope | null;
}) {
  const project = projectById(unit.projectId);
  const sun = useMemo(() => {
    const p = sunAt(project?.lat ?? 17.4, project?.lng ?? 78.4, { hour, month });
    return { dir: sunDir(unit, p), alt: p.altDeg };
  }, [project?.lat, project?.lng, hour, month, unit]);
  const ownCompass = useRef<HTMLDivElement | null>(null);
  const compassRef = compassIn ?? ownCompass;
  return (
    <SceneCanvas
      unit={unit} doc={doc} selectedId={null} mode="translate" showGrid={false}
      dollhouse={unit.kind === "flat" && cam.preset !== "walk"} cam={cam} lite={lite} recording={false} sun={sun}
      envelope={envelope} walk={walk} clashIds={NO_CLASH} onSelect={noop} onTransform={noop}
      apiRef={apiRef} compassRef={compassRef} readOnly overlay={overlay} onFramingChange={onFraming}
    />
  );
}
