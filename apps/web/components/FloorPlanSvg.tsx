"use client";
import { FLOORPLANS, type RoomKind } from "@/lib/floorplans";

const FILL: Record<RoomKind, string> = {
  living: "#F3EEE4", dining: "#F3EEE4", foyer: "#F3EEE4", kitchen: "#EDE6F3", bedroom: "#E6EFEA",
  bath: "#E3EDF3", balcony: "#EFEBE3", utility: "#EFEAE2", pooja: "#F6EAD6",
};

/** 2D plan of a flat type. Scale: 1 m = 40 svg units. */
export function FloorPlanSvg({ type, facing, className, style }: { type: "2BHK" | "3BHK"; facing?: string; className?: string; style?: React.CSSProperties }) {
  const fp = FLOORPLANS[type];
  const S = 40, pad = 30;
  const W = fp.width * S + pad * 2, H = fp.depth * S + pad * 2;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} style={style} role="img" aria-label={`${type} floor plan`}>
      <rect width={W} height={H} fill="var(--surface)" />
      <g transform={`translate(${pad} ${pad})`}>
        {fp.rooms.map((r) => (
          <g key={r.id}>
            <rect x={r.x * S} y={r.y * S} width={r.w * S} height={r.h * S} fill={FILL[r.kind]} stroke="#16171A" strokeWidth={r.kind === "balcony" ? 1.5 : 4} />
            <text x={(r.x + r.w / 2) * S} y={(r.y + r.h / 2) * S - 2} textAnchor="middle" fontFamily="var(--font-ui)" fontSize="11" fill="#3B3E44">{r.label}</text>
            {r.w * r.h > 4 && <text x={(r.x + r.w / 2) * S} y={(r.y + r.h / 2) * S + 12} textAnchor="middle" fontFamily="var(--font-mono)" fontSize="8.5" fill="#9A9EA6">{r.w.toFixed(1)} × {r.h.toFixed(1)} m</text>}
          </g>
        ))}
        {[...fp.doors, fp.entry].map((d, i) => (
          d.orient === "h"
            ? <line key={i} x1={(d.x - d.w / 2) * S} y1={d.y * S} x2={(d.x + d.w / 2) * S} y2={d.y * S} stroke={FILL.living} strokeWidth="6" />
            : <line key={i} x1={d.x * S} y1={(d.y - d.w / 2) * S} x2={d.x * S} y2={(d.y + d.w / 2) * S} stroke={i === fp.doors.length ? "var(--accent)" : FILL.living} strokeWidth="6" />
        ))}
      </g>
      {facing && <text x={W / 2} y={18} textAnchor="middle" fontFamily="var(--font-mono)" fontSize="10" fill="var(--text-3)" letterSpacing=".8">▲ {facing.toUpperCase()}</text>}
    </svg>
  );
}
