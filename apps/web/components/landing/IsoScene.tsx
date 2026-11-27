"use client";
import { useMemo } from "react";
import type { Project, Rect } from "@/lib/mock";
import { STATUS_COLOR } from "@/lib/mock";

/**
 * A lightweight isometric "3D plot scene" drawn in SVG from the real layout geometry (feet).
 * It previews what the three.js studio builds from templates: the plot, its neighbours,
 * the road in front, a compound wall and a G / G+1 / G+2 concept house, plus library objects
 * (trees, a car). Purely illustrative; callers must show the common "label.ai" text with it.
 */
export interface IsoOptions { floors: 1 | 2 | 3; trees: boolean; car: boolean }

const A = (28 * Math.PI) / 180; // azimuth
const SA = Math.sin(A), CA = Math.cos(A);
const K = 0.56; // vertical squash of the ground plane

type Pt = [number, number];
const proj = (x: number, y: number, z: number): Pt => [x * CA - y * SA, (x * SA + y * CA) * K - z];
const pts = (p: Pt[]) => p.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(" ");
const depth = (x: number, y: number) => x * SA + y * CA;

function clip(r: Rect, w: Rect): Rect | null {
  const x = Math.max(r.x, w.x), y = Math.max(r.y, w.y);
  const x2 = Math.min(r.x + r.w, w.x + w.w), y2 = Math.min(r.y + r.h, w.y + w.h);
  return x2 > x && y2 > y ? { x, y, w: x2 - x, h: y2 - y } : null;
}

interface Box { x: number; y: number; w: number; d: number; z: number; h: number }
type Tone = "house" | "neighbour" | "wall" | "car";

const FACE: Record<Tone, { top: string; front: string; side: string; stroke: string; sw: number; op?: number }> = {
  house: { top: "var(--surface)", front: "color-mix(in srgb, var(--accent) 9%, var(--surface))", side: "color-mix(in srgb, var(--accent) 20%, var(--surface))", stroke: "var(--text)", sw: 0.7 },
  neighbour: { top: "color-mix(in srgb, var(--text) 3%, var(--surface))", front: "color-mix(in srgb, var(--text) 9%, var(--surface))", side: "color-mix(in srgb, var(--text) 16%, var(--surface))", stroke: "color-mix(in srgb, var(--text) 30%, transparent)", sw: 0.5 },
  wall: { top: "var(--surface)", front: "color-mix(in srgb, var(--text) 10%, var(--surface))", side: "color-mix(in srgb, var(--text) 18%, var(--surface))", stroke: "color-mix(in srgb, var(--text) 55%, transparent)", sw: 0.45 },
  car: { top: "color-mix(in srgb, var(--text) 70%, var(--surface))", front: "color-mix(in srgb, var(--text) 55%, var(--surface))", side: "color-mix(in srgb, var(--text) 80%, var(--surface))", stroke: "var(--text)", sw: 0.4 },
};

function BoxShape({ b, tone }: { b: Box; tone: Tone }) {
  const f = FACE[tone];
  const { x, y, w, d, z, h } = b;
  const top = [proj(x, y, z + h), proj(x + w, y, z + h), proj(x + w, y + d, z + h), proj(x, y + d, z + h)];
  const front = [proj(x, y + d, z), proj(x + w, y + d, z), proj(x + w, y + d, z + h), proj(x, y + d, z + h)];
  const side = [proj(x + w, y, z), proj(x + w, y + d, z), proj(x + w, y + d, z + h), proj(x + w, y, z + h)];
  return (
    <g opacity={f.op} stroke={f.stroke} strokeWidth={f.sw} strokeLinejoin="round">
      <polygon points={pts(front)} fill={f.front} />
      <polygon points={pts(side)} fill={f.side} />
      <polygon points={pts(top)} fill={f.top} />
    </g>
  );
}

/** a rectangle drawn on the +Y (front) face plane */
const frontRect = (y: number, x: number, w: number, z: number, h: number) => pts([proj(x, y, z), proj(x + w, y, z), proj(x + w, y, z + h), proj(x, y, z + h)]);
/** a rectangle drawn on the +X (side) face plane */
const sideRect = (x: number, y: number, d: number, z: number, h: number) => pts([proj(x, y, z), proj(x, y + d, z), proj(x, y + d, z + h), proj(x, y, z + h)]);

export function IsoScene({ project, unitId, options, className, title }: { project: Project; unitId: string; options: IsoOptions; className?: string; title?: string }) {
  const scene = useMemo(() => {
    const L = project.layout;
    const sel = project.units.find((u) => u.id === unitId);
    if (!L || !sel?.rect) return null;
    const r = sel.rect;
    const north = sel.facing[0] !== "S";
    // window: 5 plots wide, the road in front of the plot and the row behind it
    let x0 = r.x - 2 * r.w;
    const ww = 5 * r.w;
    x0 = Math.max(0, Math.min(x0, L.width - ww));
    const win: Rect = north ? { x: x0, y: r.y - 42, w: ww, h: 2 * r.h + 52 } : { x: x0, y: r.y - r.h - 10, w: ww, h: 2 * r.h + 52 };
    // rotate 180° for north-facing plots so the road is always in front of the viewer
    const tx = (rc: Rect): Rect => north
      ? { x: win.x + win.w - (rc.x + rc.w), y: win.y + win.h - (rc.y + rc.h), w: rc.w, h: rc.h }
      : { x: rc.x - win.x, y: rc.y - win.y, w: rc.w, h: rc.h };
    const roads = L.roads.map((rd) => clip(rd, win)).filter(Boolean).map((c) => tx(c!));
    const amen = L.amenities.map((a) => { const c = clip(a, win); return c ? { ...tx(c), kind: a.kind } : null; }).filter(Boolean) as (Rect & { kind: string })[];
    const plots = project.units.flatMap((u) => {
      if (!u.rect) return [];
      const c = clip(u.rect, win);
      if (!c) return [];
      const full = c.w === u.rect.w && c.h === u.rect.h;
      return [{ u, rc: tx(c), full }];
    });
    const sp = tx(r);
    return { win, roads, amen, plots, sp };
  }, [project, unitId]);

  if (!scene) return null;
  const { win, roads, amen, plots, sp } = scene;
  const { floors, trees, car } = options;

  // concept house inside setbacks (front 10 ft, rear 5 ft, sides 3 ft); front = +Y
  const front = sp.y + sp.h;
  const hb: Box = { x: sp.x + 3, y: sp.y + 5, w: sp.w - 6, d: sp.h - 15, z: 0, h: floors * 10 + 1 };
  const H = hb.z + hb.h;

  type Item = { key: string; depth: number; node: React.ReactNode };
  const items: Item[] = [];

  // neighbours: sold / booked plots already have a house
  for (const { u, rc, full } of plots) {
    if (!full || u.id === unitId || (u.status !== "sold" && u.status !== "booked")) continue;
    const nf = Number(u.no) % 3 === 0 ? 2 : 1;
    const b: Box = { x: rc.x + 3, y: rc.y + 5, w: rc.w - 6, d: rc.h - 15, z: 0, h: nf * 10 + 1 };
    items.push({ key: `n${u.id}`, depth: depth(b.x + b.w / 2, b.y + b.d / 2), node: <BoxShape b={b} tone="neighbour" /> });
  }

  // compound wall with a gate gap in the front
  const t = 0.8, wh = 4;
  const walls: Box[] = [
    { x: sp.x, y: sp.y, w: sp.w, d: t, z: 0, h: wh },
    { x: sp.x, y: sp.y, w: t, d: sp.h, z: 0, h: wh },
    { x: sp.x + sp.w - t, y: sp.y, w: t, d: sp.h, z: 0, h: wh },
    { x: sp.x, y: front - t, w: sp.w * 0.45, d: t, z: 0, h: wh },
    { x: sp.x + sp.w * 0.82, y: front - t, w: sp.w * 0.18, d: t, z: 0, h: wh },
  ];
  walls.forEach((b, i) => items.push({ key: `w${i}`, depth: depth(b.x + b.w / 2, b.y + b.d / 2) + (i === 0 ? -40 : 0), node: <BoxShape b={b} tone="wall" /> }));

  // house: body, windows, roof slab, stair headroom
  const fy = hb.y + hb.d, sx = hb.x + hb.w;
  const houseNode = (
    <g>
      <BoxShape b={hb} tone="house" />
      {Array.from({ length: floors }, (_, f) => {
        const z = f * 10 + 3;
        return (
          <g key={f} fill="color-mix(in srgb, var(--accent) 42%, var(--surface))" stroke="var(--text)" strokeWidth=".4">
            {f === 0
              ? <polygon points={frontRect(fy, hb.x + hb.w * 0.58, 3.4, 0, 7.2)} fill="color-mix(in srgb, var(--text) 62%, var(--surface))" />
              : <polygon points={frontRect(fy, hb.x + hb.w * 0.55, hb.w * 0.3, z, 4.2)} />}
            <polygon points={frontRect(fy, hb.x + 2.5, hb.w * 0.3, z, 4.2)} />
            <polygon points={sideRect(sx, hb.y + hb.d * 0.25, hb.d * 0.28, z, 4.2)} />
            <polygon points={sideRect(sx, hb.y + hb.d * 0.64, hb.d * 0.2, z, 4.2)} />
            {f > 0 && <line x1={proj(hb.x, fy, f * 10)[0]} y1={proj(hb.x, fy, f * 10)[1]} x2={proj(sx, fy, f * 10)[0]} y2={proj(sx, fy, f * 10)[1]} stroke="color-mix(in srgb, var(--text) 40%, transparent)" />}
          </g>
        );
      })}
      <BoxShape b={{ x: hb.x - 0.8, y: hb.y - 0.8, w: hb.w + 1.6, d: hb.d + 1.6, z: H, h: 1.1 }} tone="house" />
      {floors > 1 && <BoxShape b={{ x: hb.x + 2, y: hb.y + 2, w: 8, d: 9, z: H + 1.1, h: 7.5 }} tone="house" />}
    </g>
  );
  items.push({ key: "house", depth: depth(hb.x + hb.w / 2, hb.y + hb.d / 2), node: houseNode });

  if (car) {
    const cb: Box = { x: sp.x + sp.w - 3 - 11.5, y: fy + 1.6, w: 11.5, d: 5.6, z: 0.6, h: 2.6 };
    items.push({
      key: "car", depth: depth(cb.x + cb.w / 2, cb.y + cb.d / 2),
      node: <g><BoxShape b={cb} tone="car" /><BoxShape b={{ x: cb.x + 3, y: cb.y + 0.4, w: 5.5, d: 4.8, z: cb.z + cb.h, h: 2.2 }} tone="car" /></g>,
    });
  }
  if (trees) {
    [4.5, 10, 15.5].forEach((dx, i) => {
      const x = sp.x + dx, y = front - 2.4;
      const [bx, by] = proj(x, y, 0), [tx2, ty2] = proj(x, y, 7), [cx, cy] = proj(x, y, 11.5);
      items.push({
        key: `t${i}`, depth: depth(x, y),
        node: (
          <g>
            <ellipse cx={bx} cy={by} rx="4.2" ry="2.1" fill="color-mix(in srgb, var(--text) 14%, transparent)" />
            <line x1={bx} y1={by} x2={tx2} y2={ty2} stroke="var(--sand-600)" strokeWidth="1.3" strokeLinecap="round" />
            <circle cx={cx} cy={cy} r="5" fill="color-mix(in srgb, var(--plot-available) 62%, var(--surface))" stroke="color-mix(in srgb, var(--plot-available) 80%, var(--text))" strokeWidth=".5" />
            <circle cx={cx - 1.5} cy={cy - 1.6} r="2" fill="color-mix(in srgb, var(--plot-available) 30%, var(--surface))" />
          </g>
        ),
      });
    });
  }
  items.sort((a, b) => a.depth - b.depth);

  // view box from the ground corners + tallest point
  const corners = [proj(0, 0, 0), proj(win.w, 0, 0), proj(win.w, win.h, 0), proj(0, win.h, 0), proj(hb.x, hb.y, H + 10)];
  const xs = corners.map((c) => c[0]), ys = corners.map((c) => c[1]);
  const pad = 8;
  const vb = `${Math.min(...xs) - pad} ${Math.min(...ys) - pad} ${Math.max(...xs) - Math.min(...xs) + pad * 2} ${Math.max(...ys) - Math.min(...ys) + pad * 2}`;
  const ground = (rc: Rect) => pts([proj(rc.x, rc.y, 0), proj(rc.x + rc.w, rc.y, 0), proj(rc.x + rc.w, rc.y + rc.h, 0), proj(rc.x, rc.y + rc.h, 0)]);

  return (
    <svg viewBox={vb} className={className} role="img" aria-label={title}>
      <polygon points={ground({ x: 0, y: 0, w: win.w, h: win.h })} fill="var(--layout-bg, var(--sand-300))" />
      {roads.map((rd, i) => <polygon key={`r${i}`} points={ground(rd)} fill="var(--layout-road, var(--sand-400))" />)}
      {amen.map((a, i) => <polygon key={`a${i}`} points={ground(a)} fill="color-mix(in srgb, var(--plot-available) 22%, var(--layout-bg, var(--surface)))" />)}
      {plots.map(({ u, rc }) => {
        const isSel = u.id === unitId;
        return (
          <polygon key={u.id} points={ground(rc)}
            fill={isSel ? "var(--plot-selected)" : STATUS_COLOR[u.status]} fillOpacity={isSel ? 0.3 : 0.2}
            stroke={isSel ? "var(--plot-selected)" : "var(--surface)"} strokeWidth={isSel ? 1 : 0.7} />
        );
      })}
      {/* road centre dashes */}
      {roads.filter((rd) => rd.w > rd.h).map((rd, i) => {
        const a = proj(rd.x + 2, rd.y + rd.h / 2, 0), b = proj(rd.x + rd.w - 2, rd.y + rd.h / 2, 0);
        return <line key={`d${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="var(--surface)" strokeWidth=".7" strokeDasharray="4 4" opacity=".8" />;
      })}
      {items.map((it) => <g key={it.key}>{it.node}</g>)}
    </svg>
  );
}
