"use client";
import { useId } from "react";
import type { Project } from "@/lib/mock";

/** deterministic 0..1 noise so the preview is stable between server and client */
function r01(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Stylised "satellite" preview for the landing mock: the digitised layout overlaid on
 * a textured ground. No external tiles; the real app uses live map imagery.
 */
export function SatelliteSvg({ project, selectedId, className, title }: { project: Project; selectedId?: string; className?: string; title?: string }) {
  const id = useId().replace(/:/g, "");
  const L = project.layout;
  if (!L) return null;
  const pad = 14;
  const W = L.width + pad * 2, H = L.height + pad * 2;
  const fields = Array.from({ length: 9 }, (_, i) => ({
    x: -40 + r01(i) * (W + 40), y: -40 + r01(i + 20) * (H + 40), w: 120 + r01(i + 40) * 160, h: 80 + r01(i + 60) * 120, t: r01(i + 80),
  }));
  const trees = Array.from({ length: 70 }, (_, i) => {
    const side = i % 4;
    const p = r01(i + 100);
    const q = r01(i + 200) * 12;
    const x = side === 0 ? p * W : side === 1 ? W - q : side === 2 ? p * W : q;
    const y = side === 0 ? q : side === 1 ? p * H : H - q;
    return { x, y, r: 2.5 + r01(i + 300) * 3 };
  });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} role="img" aria-label={title} preserveAspectRatio="xMidYMid slice">
      <defs>
        <filter id={`g${id}`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7" />
          <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .55 0" />
        </filter>
        <pattern id={`f${id}`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
          <rect width="7" height="7" fill="transparent" />
          <line x1="0" y1="0" x2="0" y2="7" stroke="var(--sand-950)" strokeOpacity=".16" strokeWidth="2" />
        </pattern>
      </defs>
      <rect width={W} height={H} fill="color-mix(in srgb, var(--plot-available) 26%, var(--sand-700))" />
      {fields.map((f, i) => (
        <g key={i}>
          <rect x={f.x} y={f.y} width={f.w} height={f.h}
            fill={f.t > 0.5 ? "color-mix(in srgb, var(--plot-available) 38%, var(--sand-700))" : "color-mix(in srgb, var(--credit) 30%, var(--sand-700))"} opacity=".8" />
          <rect x={f.x} y={f.y} width={f.w} height={f.h} fill={`url(#f${id})`} />
        </g>
      ))}
      <g transform={`translate(${pad} ${pad})`}>
        <rect width={L.width} height={L.height} fill="color-mix(in srgb, var(--sand-500) 55%, var(--sand-700))" />
        {L.roads.map((r, i) => <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} fill="color-mix(in srgb, var(--sand-400) 70%, var(--sand-600))" />)}
        {L.amenities.map((a, i) => <rect key={i} x={a.x} y={a.y} width={a.w} height={a.h} fill={a.kind === "clubhouse" ? "color-mix(in srgb, var(--sand-200) 60%, var(--sand-600))" : "color-mix(in srgb, var(--plot-available) 55%, var(--sand-800))"} />)}
        {project.units.map((u) => {
          if (!u.rect) return null;
          const sel = u.id === selectedId;
          const built = u.status === "sold";
          return (
            <g key={u.id}>
              <rect x={u.rect.x} y={u.rect.y} width={u.rect.w} height={u.rect.h}
                fill={sel ? "var(--plot-selected)" : "transparent"} fillOpacity={sel ? 0.55 : 0}
                stroke={sel ? "var(--plot-selected)" : "var(--sand-50)"} strokeOpacity={sel ? 1 : 0.55} strokeWidth={sel ? 2.2 : 0.7} />
              {built && !sel && <rect x={u.rect.x + 4} y={u.rect.y + 6} width={u.rect.w - 8} height={u.rect.h - 14} fill="var(--sand-200)" fillOpacity=".72" />}
            </g>
          );
        })}
      </g>
      {trees.map((t, i) => <circle key={i} cx={t.x} cy={t.y} r={t.r} fill="color-mix(in srgb, var(--plot-available) 45%, var(--sand-900))" />)}
      <rect width={W} height={H} filter={`url(#g${id})`} opacity=".45" style={{ mixBlendMode: "multiply" }} />
    </svg>
  );
}
