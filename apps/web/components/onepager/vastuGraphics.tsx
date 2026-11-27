"use client";
import { useId } from "react";
import type { Project, Unit } from "@/lib/mock";
import { STATUS_COLOR } from "@/lib/mock";
import { FLOORPLANS, type RoomKind } from "@/lib/floorplans";
import { VASTU_ZONES, type Side, type VastuResult } from "@/lib/vastu";

/**
 * Vastu drawings as plain SVG (tokens only) so they render in the DOM sheet and rasterise
 * cleanly inside the WhatsApp card / story. All sizes are in SVG user units.
 */

const ELEMENT_FILL: Record<string, string> = {
  water: "var(--plot-booked)", fire: "var(--plot-hold)", earth: "var(--credit)", air: "var(--text-4)", centre: "var(--accent)",
};
const ZONE_ELEMENT: Record<string, keyof typeof ELEMENT_FILL> = {
  N: "water", NNE: "water", NE: "water", ENE: "water", E: "air", ESE: "fire", SE: "fire", SSE: "fire",
  S: "fire", SSW: "earth", SW: "earth", WSW: "earth", W: "air", WNW: "air", NW: "air", NNW: "water",
};

const rad = (d: number) => (d * Math.PI) / 180;
/** distance from the rect centre to its boundary along a sheet angle (0 = up) */
function toEdge(w: number, h: number, a: number) {
  const sx = Math.abs(Math.sin(rad(a))), cy = Math.abs(Math.cos(rad(a)));
  return Math.min(sx > 1e-6 ? w / 2 / sx : Infinity, cy > 1e-6 ? h / 2 / cy : Infinity);
}

/** 16 sectors from the centroid of a w×h rect, rotated so that bearings are true. */
export function ZoneOverlay({ w, h, up, highlight = [], labelSize, opacity = 0.11 }: {
  w: number; h: number; up: number; highlight?: string[]; labelSize?: number; opacity?: number;
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const cx = w / 2, cy = h / 2, R = Math.hypot(w, h);
  const fs = labelSize ?? Math.max(7, Math.min(w, h) / 22);
  return (
    <g>
      <defs><clipPath id={`zc${id}`}><rect width={w} height={h} /></clipPath></defs>
      <g clipPath={`url(#zc${id})`}>
        {VASTU_ZONES.map((z) => {
          const a = z.deg - up;
          const p = (d: number) => `${cx + R * Math.sin(rad(d))} ${cy - R * Math.cos(rad(d))}`;
          const hl = highlight.includes(z.id);
          return (
            <path key={z.id} d={`M${cx} ${cy}L${p(a - 11.25)}L${p(a + 11.25)}Z`}
              fill={ELEMENT_FILL[ZONE_ELEMENT[z.id]]} fillOpacity={hl ? opacity * 2.6 : opacity}
              stroke="var(--text-3)" strokeOpacity=".35" strokeWidth={Math.max(0.5, fs / 14)} />
          );
        })}
      </g>
      {VASTU_ZONES.map((z) => {
        const a = z.deg - up, r = toEdge(w, h, a) * 0.8;
        return (
          <text key={z.id} x={cx + r * Math.sin(rad(a))} y={cy - r * Math.cos(rad(a)) + fs * 0.35} textAnchor="middle"
            fontFamily="var(--font-mono)" fontSize={z.id.length === 1 ? fs * 1.15 : z.id.length === 2 ? fs : fs * 0.82}
            fontWeight={z.id.length === 1 ? 700 : 500} fill={z.id.length === 1 ? "var(--text)" : "var(--text-3)"}>{z.id}</text>
        );
      })}
      <circle cx={cx} cy={cy} r={fs * 0.7} fill="var(--surface)" stroke="var(--text-3)" strokeWidth={fs / 10} />
      <circle cx={cx} cy={cy} r={fs * 0.22} fill="var(--text)" />
    </g>
  );
}

/** 8 pada cells along one side of a w×h rect, drawn just outside it (clockwise numbering). */
export function PadaStrip({ w, h, side, dir, good, door, t: th, brand = "var(--accent)" }: {
  w: number; h: number; side: Side; dir: string; good: number[]; door?: number; t: number; brand?: string;
}) {
  const len = side % 2 === 0 ? w : h;
  const cell = len / 8, fs = Math.min(th * 0.46, cell * 0.34);
  const cells = Array.from({ length: 8 }, (_, i) => {
    const k = i + 1, s0 = i * cell;
    // clockwise: top L→R, right T→B, bottom R→L, left B→T
    const r = side === 0 ? { x: s0, y: -th, w: cell, h: th }
      : side === 1 ? { x: w, y: s0, w: th, h: cell }
      : side === 2 ? { x: w - s0 - cell, y: h, w: cell, h: th }
      : { x: -th, y: h - s0 - cell, w: th, h: cell };
    return { k, r };
  });
  return (
    <g>
      {cells.map(({ k, r }) => {
        const isGood = good.includes(k), isDoor = door === k;
        return (
          <g key={k}>
            <rect x={r.x} y={r.y} width={r.w} height={r.h} fill={isGood ? brand : "var(--surface)"} fillOpacity={isGood ? 0.9 : 1}
              stroke="var(--text-3)" strokeOpacity=".5" strokeWidth={Math.max(0.5, th / 18)} />
            {isDoor && <rect x={r.x + r.w * 0.18} y={r.y + r.h * 0.18} width={r.w * 0.64} height={r.h * 0.64} fill="none" stroke="var(--text)" strokeWidth={Math.max(1, th / 9)} rx={th / 8} />}
            <text x={r.x + r.w / 2} y={r.y + r.h / 2 + fs * 0.36} textAnchor="middle" fontFamily="var(--font-mono)" fontSize={fs}
              fontWeight={isGood || isDoor ? 700 : 500} fill={isGood ? "#fff" : "var(--text-3)"}>{dir}{k}</text>
          </g>
        );
      })}
    </g>
  );
}

/** North arrow for a drawing whose "up" has true bearing `up`. */
export function NorthArrow({ x, y, r, up }: { x: number; y: number; r: number; up: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r} fill="var(--surface)" stroke="var(--border)" strokeWidth={r / 14} />
      <g transform={`rotate(${-up})`}>
        <path d={`M0 ${-r * 0.68} L${r * 0.26} ${r * 0.24} L0 ${r * 0.08} L${-r * 0.26} ${r * 0.24}Z`} fill="var(--text)" />
        <text y={-r * 1.18} textAnchor="middle" fontFamily="var(--font-mono)" fontSize={r * 0.62} fontWeight="700" fill="var(--text)">N</text>
      </g>
    </g>
  );
}

/**
 * The plot itself, large: 16-zone overlay from its centroid, road bands on the road sides with the
 * 32-pada strip (suggested padas highlighted), dimensions and a north arrow.
 */
export function PlotVastuSvg({ unit, v, roadLabel, brand, className, style }: {
  unit: Unit; v: VastuResult; roadLabel: string; brand?: string; className?: string; style?: React.CSSProperties;
}) {
  const w0 = unit.widthFt ?? unit.rect?.w ?? 30, h0 = unit.depthFt ?? unit.rect?.h ?? 40;
  const S = 220 / Math.max(w0, h0);
  const w = w0 * S, h = h0 * S, strip = 18, road = 26, pad = strip + road + 16;
  const sides = new Set(v.padas.map((p) => p.side));
  const W = w + pad * 2, H = h + pad * 2;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} style={style} role="img" aria-label={`${unit.no}`}>
      <rect width={W} height={H} fill="var(--layout-bg, #EFEBE3)" />
      <g transform={`translate(${pad} ${pad})`}>
        {([0, 1, 2, 3] as Side[]).filter((s) => sides.has(s)).map((s) => {
          const r = s === 0 ? { x: -pad, y: -strip - road, w: W, h: road } : s === 2 ? { x: -pad, y: h + strip, w: W, h: road }
            : s === 1 ? { x: w + strip, y: -pad, w: road, h: H } : { x: -strip - road, y: -pad, w: road, h: H };
          const tx = r.x + r.w / 2, ty = r.y + r.h / 2;
          return (
            <g key={s}>
              <rect {...r} width={r.w} height={r.h} fill="var(--layout-road, #D6CFC0)" />
              <text x={tx} y={ty + 3} textAnchor="middle" fontFamily="var(--font-mono)" fontSize="8" letterSpacing=".6" fill="var(--text-3)"
                transform={s % 2 === 1 ? `rotate(90 ${tx} ${ty})` : undefined}>{roadLabel}</text>
            </g>
          );
        })}
        <rect width={w} height={h} fill="var(--surface)" />
        <ZoneOverlay w={w} h={h} up={v.up} highlight={["NE", "SW"]} />
        <rect width={w} height={h} fill="none" stroke="var(--text)" strokeWidth="2" />
        {v.padas.map((p) => <PadaStrip key={p.side} w={w} h={h} side={p.side} dir={p.dir} good={p.good} t={strip} brand={brand} />)}
        {!sides.has(0) && <text x={w / 2} y={-8} textAnchor="middle" fontFamily="var(--font-mono)" fontSize="9" fill="var(--text-3)">{w0} ft</text>}
        {!sides.has(3) && <text x={-8} y={h / 2} textAnchor="middle" fontFamily="var(--font-mono)" fontSize="9" fill="var(--text-3)" transform={`rotate(-90 ${-8} ${h / 2})`}>{h0} ft</text>}
      </g>
      <NorthArrow x={W - 18} y={20} r={11} up={v.up} />
    </svg>
  );
}

const ROOM_FILL: Record<RoomKind, string> = {
  living: "#F3EEE4", dining: "#F3EEE4", foyer: "#F3EEE4", kitchen: "#EDE6F3", bedroom: "#E6EFEA",
  bath: "#E3EDF3", balcony: "#EFEBE3", utility: "#EFEAE2", pooja: "#F6EAD6",
};

/** Floor plan rooms as a <g> (1 m = S units), optionally with the zone overlay and door pada strip. */
export function PlanLayer({ unit, v, S, roomLabel, overlay = true, brand }: {
  unit: Unit; v?: VastuResult; S: number; roomLabel: (kind: RoomKind, id: string) => string; overlay?: boolean; brand?: string;
}) {
  if (!unit.flatType) return null;
  const fp = FLOORPLANS[unit.flatType];
  const w = fp.width * S, h = fp.depth * S, fs = S * 0.3;
  const e = fp.entry;
  return (
    <g>
      {fp.rooms.map((r) => (
        <rect key={r.id} x={r.x * S} y={r.y * S} width={r.w * S} height={r.h * S} fill={ROOM_FILL[r.kind]} />
      ))}
      {overlay && v && <ZoneOverlay w={w} h={h} up={v.up} highlight={["NE", "SE", "SW"]} labelSize={fs * 0.9} opacity={0.12} />}
      {fp.rooms.map((r) => (
        <g key={r.id}>
          <rect x={r.x * S} y={r.y * S} width={r.w * S} height={r.h * S} fill="none" stroke="#16171A" strokeWidth={r.kind === "balcony" ? S * 0.04 : S * 0.1} />
          {r.w * r.h > 2 && <text x={(r.x + r.w / 2) * S} y={(r.y + r.h / 2) * S + (overlay ? fs * 1.3 : fs * 0.35)} textAnchor="middle"
            fontFamily="var(--font-ui)" fontSize={fs} fontWeight="500" fill="#3B3E44">{roomLabel(r.kind, r.id)}</text>}
        </g>
      ))}
      {fp.doors.map((d, i) => d.orient === "h"
        ? <line key={i} x1={(d.x - d.w / 2) * S} y1={d.y * S} x2={(d.x + d.w / 2) * S} y2={d.y * S} stroke={ROOM_FILL.living} strokeWidth={S * 0.16} />
        : <line key={i} x1={d.x * S} y1={(d.y - d.w / 2) * S} x2={d.x * S} y2={(d.y + d.w / 2) * S} stroke={ROOM_FILL.living} strokeWidth={S * 0.16} />)}
      {e.orient === "h"
        ? <line x1={(e.x - e.w / 2) * S} y1={e.y * S} x2={(e.x + e.w / 2) * S} y2={e.y * S} stroke={brand ?? "var(--accent)"} strokeWidth={S * 0.2} />
        : <line x1={e.x * S} y1={(e.y - e.w / 2) * S} x2={e.x * S} y2={(e.y + e.w / 2) * S} stroke={brand ?? "var(--accent)"} strokeWidth={S * 0.2} />}
      {overlay && v?.padas.map((p) => <PadaStrip key={p.side} w={w} h={h} side={p.side} dir={p.dir} good={p.good} door={p.door} t={S * 0.55} brand={brand} />)}
    </g>
  );
}

export function FlatVastuSvg({ unit, v, roomLabel, brand, className, style }: {
  unit: Unit; v: VastuResult; roomLabel: (kind: RoomKind, id: string) => string; brand?: string; className?: string; style?: React.CSSProperties;
}) {
  if (!unit.flatType) return null;
  const fp = FLOORPLANS[unit.flatType];
  const S = 24, pad = S * 0.55 + 14;
  const W = fp.width * S + pad * 2, H = fp.depth * S + pad * 2 + 10;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} style={style} role="img" aria-label={`${unit.flatType}`}>
      <rect width={W} height={H} fill="var(--surface)" />
      <g transform={`translate(${pad} ${pad + 10})`}>
        <PlanLayer unit={unit} v={v} S={S} roomLabel={roomLabel} brand={brand} />
      </g>
      <NorthArrow x={W - 16} y={18} r={10} up={v.up} />
    </svg>
  );
}

/** Plotted layout drawn as a <g> in feet (for crops inside the card). */
export function LayoutLayer({ project, selectedId, brand }: { project: Project; selectedId: string; brand?: string }) {
  const L = project.layout;
  if (!L) return null;
  return (
    <g>
      <rect x={-200} y={-200} width={L.width + 400} height={L.height + 400} fill="var(--layout-bg, #EFEBE3)" />
      {L.roads.map((r, i) => (
        <g key={i}>
          <rect x={r.x} y={r.y} width={r.w} height={r.h} fill="var(--layout-road, #D6CFC0)" />
          {r.w > r.h
            ? <text x={r.x + 10} y={r.y + r.h / 2 + 3} fontFamily="var(--font-mono)" fontSize="7" fill="var(--text-3)" letterSpacing=".5">{r.label}</text>
            : <text x={r.x + r.w / 2 + 3} y={r.y + 70} fontFamily="var(--font-mono)" fontSize="7" fill="var(--text-3)" letterSpacing=".5" transform={`rotate(90 ${r.x + r.w / 2 + 3} ${r.y + 70})`}>{r.label}</text>}
        </g>
      ))}
      {L.amenities.map((a, i) => (
        <g key={i}>
          <rect x={a.x} y={a.y} width={a.w} height={a.h} fill={a.kind === "clubhouse" ? "#D9D2E9" : a.kind === "water" ? "#CFE3EC" : "#CFE2C6"} stroke="#fff" strokeWidth="1.2" />
          {a.label && <text x={a.x + a.w / 2} y={a.y + a.h / 2 + 3} textAnchor="middle" fontFamily="var(--font-mono)" fontSize="7.5" fill="#55604f">{a.label}</text>}
        </g>
      ))}
      {project.units.map((u) => {
        if (!u.rect) return null;
        const sel = u.id === selectedId;
        return (
          <g key={u.id}>
            <rect x={u.rect.x} y={u.rect.y} width={u.rect.w} height={u.rect.h} fill={sel ? (brand ?? "var(--plot-selected)") : STATUS_COLOR[u.status]}
              fillOpacity={sel ? 0.95 : 0.3} stroke={sel ? "var(--text)" : "#fff"} strokeWidth={sel ? 2 : 1} />
            <text x={u.rect.x + u.rect.w / 2} y={u.rect.y + u.rect.h / 2 + 3.2} textAnchor="middle" fontFamily="var(--font-mono)"
              fontSize={sel ? 11 : 8.5} fontWeight={sel ? 700 : 400} fill={sel ? "#fff" : "var(--text-2)"}>{u.no}</text>
          </g>
        );
      })}
    </g>
  );
}

/** viewBox (feet) around the unit with the target aspect ratio, clamped to the layout. */
export function cropAround(project: Project, unit: Unit, aspect: number) {
  const L = project.layout!, r = unit.rect!;
  let cw = Math.max(r.w * 7, 220), ch = cw / aspect;
  if (ch > L.height + 40) { ch = L.height + 40; cw = ch * aspect; }
  const x = Math.min(Math.max(-20, r.x + r.w / 2 - cw / 2), L.width + 20 - cw);
  const y = Math.min(Math.max(-20, r.y + r.h / 2 - ch / 2), L.height + 20 - ch);
  return `${x} ${y} ${cw} ${ch}`;
}

