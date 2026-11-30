import type { Hatch } from "@/lib/plansheet";

/** Drafting hatches for material swatches (SVG patterns, user-space units = px). */
const HATCH: Record<Hatch, { w: number; h: number; d: string; sw?: number }> = {
  paint: { w: 7, h: 7, d: "M-1 8L8 -1", sw: 0.45 },
  concrete: { w: 14, h: 14, d: "M2 3l1.6 1.1M9 2l-1.1 1.5M5 9l1.4-.9M11 10l.9 1.5M3 12l1.3.5M12 5l1.2.3M7 6l.5 1.2", sw: 0.7 },
  brick: { w: 16, h: 8, d: "M0 .25H16M0 4.25H16M4 .25V4.25M12 4.25V8.25", sw: 0.6 },
  stone: { w: 24, h: 14, d: "M0 .25H24M0 7H24M9 .25V7M19 .25V7M4 7V14M14 7V14", sw: 0.6 },
  granite: { w: 5, h: 5, d: "M-1 6L6 -1M-1 -1L6 6", sw: 0.4 },
  slats: { w: 6, h: 10, d: "M1 0V10M3.2 0V10", sw: 0.55 },
  wood: { w: 28, h: 9, d: "M0 .25H28M16 .25V9M0 4.6C7 3.2 12 6 18 4.4S25 3.6 28 4.6", sw: 0.5 },
  tile: { w: 11, h: 11, d: "M0 .25H11M.25 0V11", sw: 0.55 },
  marble: { w: 22, h: 22, d: "M0 .25H22M.25 0V22M3 19C8 14 11 16 14 10S19 6 21 3", sw: 0.5 },
  terrazzo: { w: 15, h: 15, d: "M2 2l2.2.6-.8 1.9zM9.5 4l1.7 1.1-1.5 1zM5 9.5l1.9-.4.3 1.7zM11.5 11l1.1 1.5-1.6.2zM13 1.5l.9.8-1 .5z", sw: 0.6 },
  mangalore: { w: 12, h: 8, d: "M0 8Q3 1.5 6 8Q9 1.5 12 8M-6 4Q-3 -2.5 0 4Q3 -2.5 6 4Q9 -2.5 12 4Q15 -2.5 18 4", sw: 0.55 },
  membrane: { w: 10, h: 5, d: "M0 2.5H10", sw: 0.45 },
  metal: { w: 3.5, h: 10, d: "M1 0V10", sw: 0.35 },
  glass: { w: 16, h: 16, d: "M2 14L14 2M6 15L15 6", sw: 0.6 },
};

export function HatchPattern({ id, hatch, stroke, scale = 1 }: { id: string; hatch: Hatch; stroke: string; scale?: number }) {
  const h = HATCH[hatch];
  return (
    <pattern id={id} width={h.w * scale} height={h.h * scale} patternUnits="userSpaceOnUse">
      <path d={h.d} transform={scale !== 1 ? `scale(${scale})` : undefined} fill={hatch === "terrazzo" ? stroke : "none"} fillOpacity={0.55}
        stroke={stroke} strokeWidth={(h.sw ?? 0.5) / scale} strokeLinecap="round" />
    </pattern>
  );
}
