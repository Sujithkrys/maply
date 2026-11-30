"use client";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { ftIn, roomName, type FlatPlanData, type PlotPlanData } from "@/lib/plansheet";
import type { Room } from "@/lib/floorplans";
import { toDir8, type Side } from "@/lib/vastu";
import type { SheetCtx } from "./Sheet";
import css from "./plansheet.module.css";

/** Width of an element in CSS px (ResizeObserver). Measured before the first paint, so the figure never pops in. */
export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setW(Math.round(el.clientWidth));
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** dimension chain: ticks at each break, value between breaks. horizontal when `y` is given. */
function Chain({ breaks, S, at, horizontal, label, ft }: { breaks: number[]; S: number; at: number; horizontal: boolean; label: (m: number) => string; ft?: boolean; cx?: SheetCtx }) {
  const len = (breaks[breaks.length - 1] - breaks[0]) * S;
  const p = (v: number) => (v - breaks[0]) * S;
  return (
    <g className={css.dim}>
      {horizontal
        ? <line x1={p(breaks[0]) - 6} x2={len + 6} y1={at} y2={at} />
        : <line y1={p(breaks[0]) - 6} y2={len + 6} x1={at} x2={at} />}
      {breaks.map((b, i) => horizontal
        ? <path key={i} d={`M${p(b) - 3.5} ${at + 3.5}L${p(b) + 3.5} ${at - 3.5}M${p(b)} ${at - 7}V${at + 7}`} />
        : <path key={i} d={`M${at - 3.5} ${p(b) + 3.5}L${at + 3.5} ${p(b) - 3.5}M${at - 7} ${p(b)}H${at + 7}`} />)}
      {breaks.slice(1).map((b, i) => {
        const a = breaks[i], mid = (p(a) + p(b)) / 2, seg = b - a;
        if (seg * S < 22) return null;
        const txt = label(seg);
        const sub = ft && seg * S > 52 ? ftIn(seg) : null;
        return horizontal
          ? <g key={i}><text x={mid} y={at - 5} textAnchor="middle" className={css.dimTxt}>{txt}</text>{sub && <text x={mid} y={at + 13} textAnchor="middle" className={css.dimSub}>{sub}</text>}</g>
          : <g key={i} transform={`translate(${at - 5} ${mid}) rotate(-90)`}><text textAnchor="middle" className={css.dimTxt}>{txt}</text>{sub && <text y={18} textAnchor="middle" className={css.dimSub}>{sub}</text>}</g>;
      })}
    </g>
  );
}

/** north needle in a ring; `up` = true bearing of sheet-up. The N stays upright at the needle tip (drafting convention). */
export function NorthArrow({ x, y, up, r = 15 }: { x: number; y: number; up: number; r?: number }) {
  const a = (-up * Math.PI) / 180, tr = r + 6.5;
  return (
    <g transform={`translate(${x} ${y})`} className={css.north}>
      <circle r={r} className={css.northRing} />
      <g transform={`rotate(${-up})`}>
        <path d={`M0 ${-r + 3}L${r * 0.32} ${r * 0.45}L0 ${r * 0.22}Z`} className={css.northFill} />
        <path d={`M0 ${-r + 3}L${-r * 0.32} ${r * 0.45}L0 ${r * 0.22}Z`} className={css.northHalf} />
      </g>
      <text x={(tr * Math.sin(a)).toFixed(1)} y={(-tr * Math.cos(a) + 3).toFixed(1)} textAnchor="middle" className={css.northTxt}>N</text>
    </g>
  );
}

function ScaleBar({ x, y, S, cx }: { x: number; y: number; S: number; cx: SheetCtx }) {
  const steps = S > 30 ? [0, 1, 2, 3, 5] : [0, 1, 2, 5, 10];
  return (
    <g transform={`translate(${x} ${y})`} className={css.scale}>
      {steps.slice(1).map((s, i) => (
        <rect key={s} x={steps[i] * S} y={0} width={(s - steps[i]) * S} height={4} className={i % 2 ? css.scaleOff : css.scaleOn} />
      ))}
      {steps.map((s) => <text key={s} x={s * S} y={15} textAnchor="middle" className={css.dimSub}>{s}</text>)}
      <text x={steps[steps.length - 1] * S + 8} y={5} className={css.dimSub}>{cx.t("u.m")}</text>
    </g>
  );
}

/* ------------------------------------------------------------------ flats */

const isSmall = (r: Room, S: number) => S < 30 || r.w * S < 70 || r.h * S < 46;
function roomLabel(r: Room, rooms: Room[], cx: SheetCtx, short: boolean) {
  const nm = roomName(r, rooms);
  const vars = nm.n ? { n: cx.num(nm.n) } : undefined;
  return short ? cx.t(`${nm.key}.short`, vars) : cx.t(nm.key, vars);
}

/**
 * Fit each room name into its room: measure the full name (getComputedTextLength on a hidden text
 * with the same classes), switch to the short name when it is wider than the room minus 6 px, and
 * shrink the label a little (not below 72%) if even the short name does not fit.
 */
function useLabelFit(rooms: Room[], S: number, fs: number, cx: SheetCtx) {
  const measure = useRef<SVGTextElement>(null);
  const [fit, setFit] = useState(() => new Map<string, { short: boolean; k: number }>());
  const run = useCallback(() => {
    const m = measure.current;
    if (!m || !S) return;
    const next = new Map<string, { short: boolean; k: number }>();
    for (const r of rooms) {
      const avail = r.w * S - 6;
      m.setAttribute("class", isSmall(r, S) ? css.roomNameSm : css.roomName);
      m.textContent = roomLabel(r, rooms, cx, false);
      let len = m.getComputedTextLength();
      let short = false, k = 1;
      if (len > avail) {
        short = true;
        m.textContent = roomLabel(r, rooms, cx, true);
        len = m.getComputedTextLength();
        if (len > avail) k = Math.max(0.72, avail / len);
      }
      next.set(r.id, { short, k });
    }
    setFit((prev) => {
      if (prev.size === next.size && [...next].every(([id, v]) => prev.get(id)?.short === v.short && Math.abs((prev.get(id)?.k ?? 1) - v.k) < 0.01)) return prev;
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rooms, S, cx.t, cx.num]);
  useLayoutEffect(() => {
    run();
    let live = true;
    document.fonts?.ready.then(() => { if (live) run(); });
    return () => { live = false; };
  }, [run, fs, cx.L]);
  return { fit, measure };
}

export function FlatPlan({ plan, cx }: { plan: FlatPlanData; cx: SheetCtx }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const bp = cx.v === "blueprint";
  const { fp } = plan;
  const narrow = width > 0 && width < 420;
  // one set of margins for both layers (the blueprint's), so the walls line up under the peel
  const M = narrow ? { l: 56, t: 56, r: 8, b: 86 } : { l: 80, t: 56, r: 20, b: 90 };
  const S = width ? Math.min(52, (width - M.l - M.r) / fp.width) : 0;
  const fs = S < 30 ? 0.86 : 1;
  const W = fp.width * S, D = fp.depth * S;
  const vbW = width, vbH = D + M.t + M.b;
  const bal = fp.rooms.find((r) => r.kind === "balcony");
  const balH = bal ? bal.h : 0;
  const wet = new Set(["bath", "utility", "balcony"]);
  const ex = Math.max(0, (width - M.l - M.r - W) / 2);
  const ox = M.l + ex;
  const n = (x: number, f = 2) => cx.num(x, f);
  const bubX = narrow ? 44 : 66;
  const { fit, measure } = useLabelFit(fp.rooms, S, fs, cx);
  const aria = cx.t("plan.aria.flat", { type: cx.d.unit.flatType ?? "", w: n(fp.width), d: n(fp.depth), dir: cx.t(`dir.${toDir8(plan.up)}`), n: cx.num(fp.rooms.length) });

  return (
    <div ref={ref} className={css.figure}>
      {S > 0 && (
        <svg viewBox={`0 0 ${vbW} ${vbH}`} width={vbW} height={vbH} role="img" aria-label={aria}>
          <defs>
            <pattern id={`${cx.uid}-wet`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="6" className={css.hatchLine} />
            </pattern>
          </defs>
          <g transform={`translate(${ox} ${M.t})`}>
            {/* structural grid (blueprint) */}
            {bp && plan.xBreaks.map((x, i) => (
              <g key={`gx${i}`} className={css.grid}>
                <line x1={x * S} x2={x * S} y1={-34} y2={D + 8} />
                <circle cx={x * S} cy={-42} r={8} className={css.bubble} />
                <text x={x * S} y={-39} textAnchor="middle" className={css.bubbleTxt}>{String.fromCharCode(65 + i)}</text>
              </g>
            ))}
            {bp && plan.yBreaks.map((y, i) => (
              <g key={`gy${i}`} className={css.grid}>
                <line y1={y * S} y2={y * S} x1={-bubX + 8} x2={W + 8} />
                <circle cx={-bubX} cy={y * S} r={8} className={css.bubble} />
                <text x={-bubX} y={y * S + 3} textAnchor="middle" className={css.bubbleTxt}>{i + 1}</text>
              </g>
            ))}
            {/* rooms */}
            {fp.rooms.map((r) => (
              <rect key={r.id} x={r.x * S} y={r.y * S} width={r.w * S} height={r.h * S}
                className={wet.has(r.kind) ? css.roomWet : css.room} fill={wet.has(r.kind) ? `url(#${cx.uid}-wet)` : undefined} />
            ))}
            {/* walls: interior partitions, then the external envelope */}
            {fp.rooms.filter((r) => r.kind !== "balcony").map((r) => (
              <rect key={`w${r.id}`} x={r.x * S} y={r.y * S} width={r.w * S} height={r.h * S} className={css.wallIn} />
            ))}
            <rect x={0} y={balH * S} width={W} height={D - balH * S} className={css.wallOut} />
            {bal && <path d={`M${bal.x * S} ${bal.h * S}V${bal.y * S}H${(bal.x + bal.w) * S}V${bal.h * S}`} className={css.rail} />}
            {bal && <path d={`M${bal.x * S + 3} ${bal.h * S}V${bal.y * S + 3}H${(bal.x + bal.w) * S - 3}V${bal.h * S}`} className={css.railIn} />}
            {/* windows */}
            {(fp.windows ?? []).map((w, i) => {
              const h = w.orient === "h", a = (h ? w.x : w.y) - w.w / 2, b = a + w.w;
              return h ? (
                <g key={`win${i}`}>
                  <line x1={a * S} x2={b * S} y1={w.y * S} y2={w.y * S} className={css.cut} />
                  <path d={`M${a * S} ${w.y * S - 3}H${b * S}M${a * S} ${w.y * S + 3}H${b * S}M${a * S} ${w.y * S}H${b * S}`} className={css.win} />
                </g>
              ) : (
                <g key={`win${i}`}>
                  <line y1={a * S} y2={b * S} x1={w.x * S} x2={w.x * S} className={css.cut} />
                  <path d={`M${w.x * S - 3} ${a * S}V${b * S}M${w.x * S + 3} ${a * S}V${b * S}M${w.x * S} ${a * S}V${b * S}`} className={css.win} />
                </g>
              );
            })}
            {/* doors: cut the wall, then leaf + swing */}
            {[...fp.doors, fp.entry].map((d, i) => {
              const entry = i === fp.doors.length;
              const h = d.orient === "h";
              const a = (h ? d.x : d.y) - d.w / 2, b = a + d.w;
              const cut = h
                ? <line x1={a * S} x2={b * S} y1={d.y * S} y2={d.y * S} className={css.cut} />
                : <line y1={a * S} y2={b * S} x1={d.x * S} x2={d.x * S} className={css.cut} />;
              if (d.arch) {
                return <g key={`d${i}`}>{cut}{h
                  ? <path d={`M${a * S} ${d.y * S - 4}V${d.y * S + 4}M${b * S} ${d.y * S - 4}V${d.y * S + 4}`} className={css.jamb} />
                  : <path d={`M${d.x * S - 4} ${a * S}H${d.x * S + 4}M${d.x * S - 4} ${b * S}H${d.x * S + 4}`} className={css.jamb} />}</g>;
              }
              const dir = !h && d.x >= fp.width - 0.01 ? -1 : 1;
              const R = d.w * S;
              const leaf = h
                ? `M${a * S} ${d.y * S}V${d.y * S + R}`
                : `M${d.x * S} ${a * S}H${d.x * S + dir * R}`;
              const arc = h
                ? `M${b * S} ${d.y * S}A${R} ${R} 0 0 1 ${a * S} ${d.y * S + R}`
                : `M${d.x * S} ${b * S}A${R} ${R} 0 0 ${dir > 0 ? 0 : 1} ${d.x * S + dir * R} ${a * S}`;
              return (
                <g key={`d${i}`} className={entry ? css.entry : undefined}>
                  {cut}
                  <path d={leaf} className={css.leaf} />
                  <path d={arc} className={css.swing} />
                </g>
              );
            })}
            {/* entry marker */}
            {(() => {
              const e = fp.entry;
              const x = e.orient === "v" ? e.x * S + (e.x >= fp.width - 0.01 ? 16 : -16) : e.x * S;
              const y = e.orient === "v" ? e.y * S : e.y * S + 16;
              const rot = e.orient === "v" ? (e.x >= fp.width - 0.01 ? 180 : 0) : 270;
              return (
                <g transform={`translate(${x} ${y}) rotate(${rot})`} className={css.entryMark}>
                  <path d="M-7 -5L3 0L-7 5Z" />
                </g>
              );
            })()}
            {/* labels: paper halo (CSS), short names when the full one does not fit the room */}
            {fp.rooms.map((r) => {
              const small = isSmall(r, S);
              const tiny = r.w * S < 46 || (S < 30 && r.w * S < 56) || r.h * S < 34;
              const cxp = (r.x + r.w / 2) * S, cyp = (r.y + r.h / 2) * S;
              const f = fit.get(r.id) ?? { short: false, k: 1 };
              return (
                <g key={`l${r.id}`} className={css.roomLabel} style={fs !== 1 ? { fontSize: "8.5px" } : undefined}
                  transform={`translate(${cxp} ${cyp})${f.k !== 1 ? ` scale(${f.k.toFixed(3)})` : ""}`}>
                  <text y={tiny ? 3 : -3} textAnchor="middle" className={small ? css.roomNameSm : css.roomName}>{roomLabel(r, fp.rooms, cx, f.short)}</text>
                  {!tiny && !f.short && !(bp && r.w * S < 74) && <text y={11} textAnchor="middle" className={css.roomArea}>
                    {bp ? `${n(r.w)} × ${n(r.h)}` : `${n(r.w * r.h, 1)} ${cx.t("u.m2")}`}
                  </text>}
                </g>
              );
            })}
            <g className={css.roomLabel} style={fs !== 1 ? { fontSize: "8.5px" } : undefined} visibility="hidden" aria-hidden="true">
              <text ref={measure} className={css.roomName} />
            </g>
            {/* dimension chains: room breaks (m) then the overall size with feet-inches */}
            <Chain cx={cx} breaks={plan.xBreaks} S={S} at={D + 22} horizontal label={(m) => n(m)} ft={bp} />
            <Chain cx={cx} breaks={[0, fp.width]} S={S} at={D + 56} horizontal label={(m) => `${n(m)} ${cx.t("u.m")} · ${ftIn(m)}`} />
            <Chain cx={cx} breaks={plan.yBreaks} S={S} at={-22} horizontal={false} label={(m) => n(m)} ft={bp} />
            {/* overall depth: on phones it is in the panel header instead (the plan gains the width) */}
            {!bp && !narrow && <Chain cx={cx} breaks={[0, fp.depth]} S={S} at={-52} horizontal={false} label={(m) => `${n(m)} ${cx.t("u.m")} · ${ftIn(m)}`} />}
          </g>
          <ScaleBar x={ox} y={vbH - 14} S={S} cx={cx} />
          {/* top-left: the top-right corner belongs to the dog-ear */}
          <NorthArrow x={18} y={19} up={plan.up} r={12} />
        </svg>
      )}
      <p className={css.caption}>
        {cx.t("plan.balcony", { dir: cx.t(`dir.${toDir8(plan.up)}`) })} · {cx.t("plan.typical", { type: cx.d.unit.flatType ?? "" })}
        {bp ? ` · ${cx.t("plan.grid")}` : ""}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ plots */

const ROAD_DEPTH_M = 3.4;

export function PlotPlan({ plan, cx }: { plan: PlotPlanData; cx: SheetCtx }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const bp = cx.v === "blueprint";
  const road = (s: Side) => plan.roads.find((r) => r.side === s);
  // chains go on the sides without a road (prefer bottom and left)
  const hChain: Side = road(2) ? (road(0) ? 2 : 0) : 2;
  const vChain: Side = road(3) ? (road(1) ? 3 : 1) : 3;
  // one set of margins for both layers (so the plot lines up under the peel); wide panels may draw taller
  const pad = (s: Side) => (s === 0 ? 14 : 0) + (s === hChain || s === vChain ? 86 : 30);
  const maxH = width >= 480 ? 740 : 560;
  const Sw = width ? (width - 24 - pad(1) - pad(3) - (road(1) ? ROAD_DEPTH_M : 0) * 22 - (road(3) ? ROAD_DEPTH_M : 0) * 22) / plan.W : 0;
  let S = Math.min(width >= 480 ? 44 : 34, Sw);
  const extraY = (road(0) ? ROAD_DEPTH_M : 0) + (road(2) ? ROAD_DEPTH_M : 0);
  S = Math.min(S, (maxH - pad(0) - pad(2)) / (plan.D + extraY));
  const rd = ROAD_DEPTH_M * S;
  const W = plan.W * S, D = plan.D * S;
  const left = pad(3) + (road(3) ? rd : 0), top = pad(0) + (road(0) ? rd : 0);
  const vbH = top + D + (road(2) ? rd : 0) + pad(2);
  const usedW = left + W + (road(1) ? rd : 0) + pad(1);
  const ox = Math.max(0, (width - usedW) / 2) + left;
  const n = (x: number, f = 2) => cx.num(x, f);
  const sb = plan.setback;
  const env = plan.env;
  const main = plan.roads.find((r) => r.main);

  const roadRect = (s: Side) => s === 0 ? { x: -rd * 0.6, y: -rd, w: W + rd * 1.2, h: rd } : s === 2 ? { x: -rd * 0.6, y: D, w: W + rd * 1.2, h: rd } : s === 1 ? { x: W, y: -rd * 0.6, w: rd, h: D + rd * 1.2 } : { x: -rd, y: -rd * 0.6, w: rd, h: D + rd * 1.2 };
  const sideMid = (s: Side, off: number) => s === 0 ? { x: W / 2, y: -off } : s === 2 ? { x: W / 2, y: D + off } : s === 1 ? { x: W + off, y: D / 2 } : { x: -off, y: D / 2 };

  return (
    <div ref={ref} className={css.figure}>
      {S > 0 && (
        <svg viewBox={`0 0 ${width} ${vbH}`} width={width} height={vbH} role="img"
          aria-label={cx.t("plan.aria.plot", { w: cx.num(plan.widthFt), d: cx.num(plan.depthFt), dir: cx.t(`dir.${toDir8(cx.d.sun[0].facadeBearing)}`), a: cx.num(env.w * env.h, 1) })}>
          <defs>
            <pattern id={`${cx.uid}-sb`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="7" className={css.hatchLine} />
            </pattern>
            {bp && <pattern id={`${cx.uid}-sbx`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
              <line x1="0" y1="0" x2="0" y2="7" className={css.hatchLine} />
            </pattern>}
          </defs>
          <g transform={`translate(${ox} ${top})`}>
            {/* roads */}
            {plan.roads.map((r) => {
              const R = roadRect(r.side), vert = r.side === 1 || r.side === 3;
              return (
                <g key={`r${r.side}`} className={css.road}>
                  <rect x={R.x} y={R.y} width={R.w} height={R.h} className={css.roadFill} />
                  {vert
                    ? <line x1={R.x + (r.side === 1 ? R.w : 0)} x2={R.x + (r.side === 1 ? R.w : 0)} y1={R.y} y2={R.y + R.h} className={css.roadEdge} />
                    : <line y1={R.y + (r.side === 2 ? R.h : 0)} y2={R.y + (r.side === 2 ? R.h : 0)} x1={R.x} x2={R.x + R.w} className={css.roadEdge} />}
                  {vert
                    ? <text transform={`translate(${R.x + R.w / 2 + 4} ${R.y + R.h / 2}) rotate(-90)`} textAnchor="middle" className={css.roadTxt}>{cx.t("plan.road", { n: cx.num(r.widthFt) })}{bp ? ` · ${n(r.widthFt * 0.3048)} ${cx.t("u.m")}` : ""}</text>
                    : <text x={R.x + R.w / 2} y={R.y + R.h / 2 + 4} textAnchor="middle" className={css.roadTxt}>{cx.t("plan.road", { n: cx.num(r.widthFt) })}{bp ? ` · ${n(r.widthFt * 0.3048)} ${cx.t("u.m")}` : ""}</text>}
                </g>
              );
            })}
            {/* neighbours */}
            {plan.neighbours.filter((nb) => !road(nb.side) && nb.side !== hChain && nb.side !== vChain).map((nb) => {
              const p = sideMid(nb.side, 13);
              const vert = nb.side === 1 || nb.side === 3;
              return <text key={`n${nb.no}${nb.side}`} transform={`translate(${p.x} ${p.y + (vert ? 0 : 3)})${vert ? " rotate(-90)" : ""}`} textAnchor="middle" className={css.neighbour}>{cx.t("plan.plotNo", { no: nb.no })}</text>;
            })}
            {/* setback band + buildable envelope */}
            <path d={`M0 0H${W}V${D}H0Z M${env.x * S} ${env.y * S}V${(env.y + env.h) * S}H${(env.x + env.w) * S}V${env.y * S}Z`} fillRule="evenodd" fill={`url(#${cx.uid}-sb)`} className={css.setback} />
            {bp && <path d={`M0 0H${W}V${D}H0Z M${env.x * S} ${env.y * S}V${(env.y + env.h) * S}H${(env.x + env.w) * S}V${env.y * S}Z`} fillRule="evenodd" fill={`url(#${cx.uid}-sbx)`} className={css.setback} />}
            <rect x={env.x * S} y={env.y * S} width={env.w * S} height={env.h * S} className={css.env} />
            {bp && Array.from({ length: Math.floor(env.w) }, (_, i) => i + 1).map((i) => <line key={`ex${i}`} x1={(env.x + i) * S} x2={(env.x + i) * S} y1={env.y * S} y2={(env.y + env.h) * S} className={css.metreGrid} />)}
            {bp && Array.from({ length: Math.floor(env.h) }, (_, i) => i + 1).map((i) => <line key={`ey${i}`} y1={(env.y + i) * S} y2={(env.y + i) * S} x1={env.x * S} x2={(env.x + env.w) * S} className={css.metreGrid} />)}
            <rect x={0} y={0} width={W} height={D} className={css.plotLine} />
            <g className={css.envLabel}>
              <text x={(env.x + env.w / 2) * S} y={(env.y + env.h / 2) * S - 12} textAnchor="middle" className={css.roomName}>{cx.t("plan.buildable")}</text>
              <text x={(env.x + env.w / 2) * S} y={(env.y + env.h / 2) * S + 3} textAnchor="middle" className={css.dimTxt}>{n(env.w)} × {n(env.h)} {cx.t("u.m")}</text>
              <text x={(env.x + env.w / 2) * S} y={(env.y + env.h / 2) * S + 16} textAnchor="middle" className={css.roomArea}>{cx.num(env.w * env.h, 1)} {cx.t("u.m2")}</text>
              <text x={(env.x + env.w / 2) * S} y={(env.y + env.h / 2) * S + 28} textAnchor="middle" className={css.roomArea}>{cx.num(Math.round(env.w * env.h * 10.7639))} {cx.t("u.sqft")}</text>
            </g>
            {/* setback clearances */}
            {([0, 1, 2, 3] as Side[]).map((s) => {
              const v = sb[s];
              if (v * S < 9) return null;
              const vert = s === 1 || s === 3;
              const ex0 = env.x * S, ey0 = env.y * S, ex1 = (env.x + env.w) * S, ey1 = (env.y + env.h) * S;
              const p = s === 0 ? { x: ex0 + (ex1 - ex0) * 0.78, a: 0, b: ey0 } : s === 2 ? { x: ex0 + (ex1 - ex0) * 0.78, a: ey1, b: D } : s === 1 ? { y: ey0 + (ey1 - ey0) * 0.8, a: ex1, b: W } : { y: ey0 + (ey1 - ey0) * 0.8, a: 0, b: ex0 };
              return (
                <g key={`sb${s}`} className={css.clear}>
                  {vert
                    ? <><line x1={p.a} x2={p.b} y1={p.y} y2={p.y} /><text x={(p.a + p.b) / 2} y={(p.y ?? 0) - 4} textAnchor="middle" className={css.clearTxt}>{n(v, 1)}</text></>
                    : <><line y1={p.a} y2={p.b} x1={p.x} x2={p.x} /><text x={(p.x ?? 0) + 4} y={(p.a + p.b) / 2 + 3} className={css.clearTxt}>{n(v, 1)}</text></>}
                </g>
              );
            })}
            {/* gate on the main road side */}
            {main && (() => {
              const s = main.side, g = sideMid(s, -1);
              const rot = s === 0 ? 90 : s === 2 ? 270 : s === 1 ? 180 : 0;
              return <g transform={`translate(${g.x + (s === 0 || s === 2 ? W * 0.3 : 0)} ${g.y + (s === 1 || s === 3 ? D * 0.3 : 0)}) rotate(${rot})`} className={css.entryMark}><path d="M-12 -5L-2 0L-12 5Z" /></g>;
            })()}
            {/* chains: setback / buildable / setback, then the plot size in ft and m */}
            {(() => {
              const hb = [0, sb[3], plan.W - sb[1], plan.W].filter((x, i, a) => i === 0 || x - a[i - 1] > 0.01);
              const vb = [0, sb[0], plan.D - sb[2], plan.D].filter((x, i, a) => i === 0 || x - a[i - 1] > 0.01);
              const hAt = hChain === 2 ? D + 22 : -22, hAt2 = hChain === 2 ? D + 52 : -52;
              const vAt = vChain === 3 ? -22 : W + 22, vAt2 = vChain === 3 ? -54 : W + 54;
              const ftTxt = (ftv: number, m: number) => `${cx.num(ftv)}′ · ${n(m)} ${cx.t("u.m")}`;
              return (
                <>
                  <Chain cx={cx} breaks={hb} S={S} at={hAt} horizontal label={(m) => n(m)} ft={bp} />
                  <Chain cx={cx} breaks={[0, plan.W]} S={S} at={hAt2} horizontal label={() => ftTxt(plan.widthFt, plan.W)} />
                  <Chain cx={cx} breaks={vb} S={S} at={vAt} horizontal={false} label={(m) => n(m)} ft={bp} />
                  <Chain cx={cx} breaks={[0, plan.D]} S={S} at={vAt2} horizontal={false} label={() => ftTxt(plan.depthFt, plan.D)} />
                </>
              );
            })()}
          </g>
          <NorthArrow x={20} y={24} up={plan.up} r={13} />
        </svg>
      )}
      <p className={css.caption}>
        {main ? cx.t("plan.front", { dir: cx.t(`dir.${toDir8(cx.d.sun[0].facadeBearing)}`) }) : ""}
        {" · "}{cx.t("plan.setbacks", { f: n(sb[main?.side ?? 0], 1), r: n(sb[((main?.side ?? 0) + 2) % 4 as Side], 1), s: n(sb[((main?.side ?? 0) + 1) % 4 as Side], 1) })}
      </p>
    </div>
  );
}

