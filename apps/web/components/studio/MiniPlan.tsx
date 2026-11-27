import type { Unit } from "@/lib/mock";
import { FLOORPLANS } from "@/lib/floorplans";
import { plotGeom } from "@/lib/scene/templates";

/** Top-down schematic of what the 3D template will build (plot + house footprint, or flat rooms). */
export function MiniPlan({ unit, large = false }: { unit: Unit; large?: boolean }) {
  const size = large ? 260 : 120;
  if (unit.kind === "plot") {
    const g = plotGeom(unit);
    const pad = 2, road = 4;
    const vw = g.W + pad * 2, vh = g.D + pad + road + 1;
    const hx = pad + g.W / 2 + g.house.x - g.house.w / 2;
    const hy = pad + g.D / 2 + g.house.z - g.house.d / 2;
    const gx = pad + g.W / 2 + g.gate.x - g.gate.w / 2;
    return (
      <svg viewBox={`0 0 ${vw} ${vh}`} width="100%" height={size} preserveAspectRatio="xMidYMid meet" role="img" aria-label="plot schematic">
        <rect x={0} y={0} width={vw} height={vh} fill="none" />
        <rect x={pad} y={pad} width={g.W} height={g.D} fill="color-mix(in srgb, var(--plot-available) 16%, transparent)" stroke="var(--text-3)" strokeWidth={0.18} />
        <rect x={hx} y={hy} width={g.house.w} height={g.house.d} fill="var(--surface)" stroke="var(--text)" strokeWidth={0.22} />
        <path d={`M${hx} ${hy}L${hx + g.house.w} ${hy + g.house.d}M${hx + g.house.w} ${hy}L${hx} ${hy + g.house.d}`} stroke="var(--text-4)" strokeWidth={0.08} />
        <rect x={0} y={pad + g.D + 1} width={vw} height={road - 1} fill="var(--text-4)" opacity={0.35} />
        <path d={`M0 ${pad + g.D + 1 + (road - 1) / 2}H${vw}`} stroke="var(--surface)" strokeWidth={0.12} strokeDasharray="1 1" />
        <rect x={gx} y={pad + g.D - 0.15} width={g.gate.w} height={0.3} fill="var(--accent)" />
      </svg>
    );
  }
  const plan = FLOORPLANS[unit.flatType ?? "3BHK"];
  const fill: Record<string, string> = { balcony: "var(--plot-hold)", bath: "var(--text-4)", kitchen: "var(--plot-booked)", pooja: "var(--credit)" };
  return (
    <svg viewBox={`-0.4 -0.4 ${plan.width + 0.8} ${plan.depth + 0.8}`} width="100%" height={size} preserveAspectRatio="xMidYMid meet" role="img" aria-label="floor plan schematic">
      {plan.rooms.map((r) => (
        <rect key={r.id} x={r.x} y={r.y} width={r.w} height={r.h} fill={`color-mix(in srgb, ${fill[r.kind] ?? "var(--accent)"} ${fill[r.kind] ? 18 : 10}%, var(--surface))`} stroke="var(--text-2)" strokeWidth={0.07} />
      ))}
    </svg>
  );
}
