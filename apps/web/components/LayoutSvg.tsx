"use client";
import type { Project, Unit } from "@/lib/mock";
import { STATUS_COLOR } from "@/lib/mock";

/**
 * Draws a plotted layout from mock geometry (feet). Shared by the project page,
 * unit page, layout presentation and one-pager.
 */
export function LayoutSvg({
  project, selectedId, onSelect, highlightIds, showLabels = true, showStatus = true, branded, className, style,
}: {
  project: Project;
  selectedId?: string;
  onSelect?: (u: Unit) => void;
  highlightIds?: string[];
  showLabels?: boolean;
  showStatus?: boolean;
  /** draw a presentation frame with title and N arrow (layout presentation output) */
  branded?: { title: string; subtitle: string };
  className?: string;
  style?: React.CSSProperties;
}) {
  const L = project.layout;
  if (!L) return null;
  const pad = branded ? 40 : 14;
  const top = branded ? 56 : 0;
  const W = L.width + pad * 2, H = L.height + pad * 2 + top;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} style={style} role="img" aria-label={`${project.name} layout`}>
      <rect width={W} height={H} fill="var(--layout-bg, #EFEBE3)" />
      {branded && (
        <g>
          <text x={pad} y={30} fontFamily="var(--font-display)" fontSize="18" fontWeight="600" fill="var(--text)" letterSpacing="-.4">{branded.title}</text>
          <text x={pad} y={48} fontFamily="var(--font-mono)" fontSize="9.5" fill="var(--text-3)" letterSpacing=".6">{branded.subtitle.toUpperCase()}</text>
        </g>
      )}
      <g transform={`translate(${pad} ${pad + top})`}>
        {L.roads.map((r, i) => (
          <g key={i}>
            <rect x={r.x} y={r.y} width={r.w} height={r.h} fill="var(--layout-road, #D6CFC0)" />
            {showLabels && (r.w > r.h
              ? <text x={r.x + 10} y={r.y + r.h / 2 + 3} fontFamily="var(--font-mono)" fontSize="8" fill="var(--text-3)" letterSpacing=".6">{r.label}</text>
              : <text x={r.x + r.w / 2 + 3} y={r.y + 70} fontFamily="var(--font-mono)" fontSize="8" fill="var(--text-3)" letterSpacing=".6" transform={`rotate(90 ${r.x + r.w / 2 + 3} ${r.y + 70})`}>{r.label}</text>)}
          </g>
        ))}
        {L.amenities.map((a, i) => (
          <g key={i}>
            <rect x={a.x} y={a.y} width={a.w} height={a.h} fill={a.kind === "clubhouse" ? "#D9D2E9" : a.kind === "water" ? "#CFE3EC" : "#CFE2C6"} stroke="#fff" strokeWidth="1.5" />
            {a.label && <text x={a.x + a.w / 2} y={a.y + a.h / 2 + 3} textAnchor="middle" fontFamily="var(--font-mono)" fontSize="8.5" fill="#55604f" letterSpacing=".6">{a.label}</text>}
          </g>
        ))}
        {project.units.map((u) => {
          if (!u.rect) return null;
          const sel = u.id === selectedId;
          const hl = highlightIds?.includes(u.id);
          const fill = sel ? "var(--plot-selected)" : showStatus ? STATUS_COLOR[u.status] : "#ffffff";
          return (
            <g key={u.id} onClick={onSelect ? () => onSelect(u) : undefined} style={{ cursor: onSelect ? "pointer" : undefined }}>
              <rect x={u.rect.x} y={u.rect.y} width={u.rect.w} height={u.rect.h} fill={fill}
                fillOpacity={sel ? 0.9 : showStatus ? 0.34 : 1} stroke={sel ? "var(--plot-selected)" : hl ? "var(--text)" : "#fff"} strokeWidth={sel ? 2.5 : hl ? 2 : 1.2} />
              {showStatus && u.status === "sold" && !sel && <path d={`M${u.rect.x + 3} ${u.rect.y + u.rect.h - 3}L${u.rect.x + u.rect.w - 3} ${u.rect.y + 3}`} stroke="var(--plot-sold)" strokeOpacity=".55" />}
              {showLabels && <text x={u.rect.x + u.rect.w / 2} y={u.rect.y + u.rect.h / 2 + 3.5} textAnchor="middle" fontFamily="var(--font-mono)" fontSize={u.rect.w < 34 ? 9 : 10} fill={sel ? "#fff" : "var(--text-2)"}>{u.no}</text>}
            </g>
          );
        })}
      </g>
      <g transform={`translate(${W - pad - 20} ${pad + top + 22})`}>
        <circle r="18" fill="var(--surface)" stroke="var(--border)" />
        <path d="M0-12 L4.5 4 L0 1 L-4.5 4Z" fill="var(--text)" transform={`rotate(${L.northDeg})`} />
        <text y="-21" textAnchor="middle" fontFamily="var(--font-mono)" fontSize="8" fill="var(--text)">N</text>
      </g>
    </svg>
  );
}

/** Flats: floors x flats grid (top floor first). */
export function TowerGrid({ project, selectedId, onSelect }: { project: Project; selectedId?: string; onSelect?: (u: Unit) => void }) {
  const T = project.tower;
  if (!T) return null;
  const floors = Array.from({ length: T.floors }, (_, i) => T.floors - i);
  return (
    <div style={{ display: "grid", gap: 4, gridTemplateColumns: `44px repeat(${T.flatsPerFloor}, minmax(0, 1fr))`, alignItems: "stretch" }}>
      {floors.map((f) => (
        <div key={f} style={{ display: "contents" }}>
          <span className="mono" style={{ fontSize: 10.5, color: "var(--text-4)", alignSelf: "center" }}>F{String(f).padStart(2, "0")}</span>
          {project.units.filter((u) => u.floor === f).map((u) => {
            const sel = u.id === selectedId;
            return (
              <button key={u.id} onClick={onSelect ? () => onSelect(u) : undefined} title={`${u.no} · ${u.flatType} · ${u.status}`}
                style={{
                  height: 26, borderRadius: 5, border: sel ? "2px solid var(--plot-selected)" : "1px solid var(--border-ui)", cursor: onSelect ? "pointer" : "default",
                  background: sel ? "var(--plot-selected)" : `color-mix(in srgb, ${STATUS_COLOR[u.status]} 30%, var(--surface))`,
                  color: sel ? "#fff" : "var(--text-2)", font: "400 10.5px/1 var(--font-mono)",
                }}>
                {u.no}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
