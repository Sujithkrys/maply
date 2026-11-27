"use client";
import type { Project } from "@/lib/mock";
import { STATUS_COLOR } from "@/lib/mock";

/** Small elevation of a tower, one cell per flat coloured by status (thumbnail for project cards). */
export function MiniTower({ project, className }: { project: Project; className?: string }) {
  const T = project.tower;
  if (!T) return null;
  const cw = 14, ch = 7, gap = 2, pad = 8;
  const bw = T.flatsPerFloor * (cw + gap) - gap + pad * 2;
  const bh = T.floors * (ch + gap) - gap + pad * 2;
  const W = bw + 60, H = bh + 26;
  const x0 = (W - bw) / 2, y0 = 12;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} role="img" aria-label={`${project.name}: ${T.name}`}>
      <rect x={x0 - 4} y={y0 - 6} width={bw + 8} height={6} rx={1.5} fill="var(--text-4)" opacity=".5" />
      <rect x={x0} y={y0} width={bw} height={bh} rx={2} fill="var(--surface)" stroke="var(--border)" />
      {project.units.map((u) => {
        const f = u.floor ?? 1;
        const i = Number(u.no.slice(-2)) - 1;
        const x = x0 + pad + i * (cw + gap);
        const y = y0 + pad + (T.floors - f) * (ch + gap);
        return <rect key={u.id} x={x} y={y} width={cw} height={ch} rx={1} fill={STATUS_COLOR[u.status]} fillOpacity={u.status === "available" ? 0.55 : 0.3} />;
      })}
      <line x1={8} x2={W - 8} y1={y0 + bh + 0.5} y2={y0 + bh + 0.5} stroke="var(--text-4)" strokeWidth="1" />
      {Array.from({ length: Math.floor((W - 16) / 8) }, (_, k) => (
        <line key={k} x1={10 + k * 8} x2={6 + k * 8} y1={y0 + bh + 1} y2={y0 + bh + 6} stroke="var(--text-4)" strokeWidth=".6" opacity=".6" />
      ))}
    </svg>
  );
}
