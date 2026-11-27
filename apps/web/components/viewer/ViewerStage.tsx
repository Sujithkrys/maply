"use client";
import { useMemo, useRef, type MutableRefObject } from "react";
import type { Unit } from "@/lib/mock";
import { projectById } from "@/lib/mock";
import type { SceneDoc } from "@/lib/scene/types";
import { sunAt, sunDir } from "@/lib/scene/sun";
import type { WalkStop } from "@/lib/scene/fit";
import SceneCanvas, { type CamPreset, type CanvasApi } from "@/components/studio/SceneCanvas";

const NO_CLASH = new Set<string>();
const noop = () => {};

/**
 * Read-only 3D stage for clients: the studio's SceneCanvas (same materials, light, post and HD path)
 * with every editing affordance off. Loaded lazily (next/dynamic, ssr: false) by UnitViewer.
 */
export default function ViewerStage({ unit, doc, lite, hour, month, cam, walk, apiRef }: {
  unit: Unit;
  doc: SceneDoc;
  lite: boolean;
  hour: number;
  month: number;
  cam: { preset: CamPreset; n: number };
  walk: { stops: WalkStop[]; at: WalkStop | null; labelOf: (s: WalkStop) => string; onGo: (s: WalkStop) => void };
  apiRef: MutableRefObject<CanvasApi | null>;
}) {
  const project = projectById(unit.projectId);
  const sun = useMemo(() => {
    const p = sunAt(project?.lat ?? 17.4, project?.lng ?? 78.4, { hour, month });
    return { dir: sunDir(unit, p), alt: p.altDeg };
  }, [project?.lat, project?.lng, hour, month, unit]);
  const compassRef = useRef<HTMLDivElement | null>(null);
  return (
    <SceneCanvas
      unit={unit} doc={doc} selectedId={null} mode="translate" showGrid={false}
      dollhouse={unit.kind === "flat" && cam.preset !== "walk"} cam={cam} lite={lite} recording={false} sun={sun}
      envelope={null} walk={walk} clashIds={NO_CLASH} onSelect={noop} onTransform={noop}
      apiRef={apiRef} compassRef={compassRef} readOnly
    />
  );
}
