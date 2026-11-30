"use client";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { formatINR, translate, type Locale } from "@/lib/i18n";
import { plansheet } from "@/lib/i18n/dict/plansheet";
import type { Project, Unit } from "@/lib/mock";
import { useApp } from "@/lib/store";
import { nearestSunMonth, planSheetData } from "@/lib/plansheet";
import { Sheet, type SheetCtx, type Variant } from "./Sheet";
import { clipHalf, foldOf, lerpPt, polyAttr, polyClip, rectPoly, reflect, travelToClear, unit as unitVec, type Pt } from "./peel";
import css from "./plansheet.module.css";

const INDIC = ["en", "hi", "te", "ta", "kn", "ml", "mr", "bn", "gu"];
const tagOf = (L: Locale) => (INDIC.includes(L) ? `${L}-IN` : L);
/** fraction of the reach (see onUp) past which a release completes the peel */
const COMMIT = 0.5;
/** a quick flick (px/ms, away from the corner) also completes the peel once it has travelled this share of the reach */
const FLICK_V = 0.55, FLICK_MIN = 0.12;
/** resting dog-ear: fold point distance from the corner along 45 degrees (drawing at rest, on hover, and the corner left in blueprint mode) */
const REST = 64, HOVER = 92, BP_TIP = 44;
const DIAG = unitVec({ x: -1, y: 1 });
/** viewport width from which "Show full sheet" opens the drawing board in a dialog instead of expanding inline */
const BOARD_VW = 1100;

export interface PlanSheetProps {
  unit: Unit;
  project: Project;
  /** language of the sheet (client language on share links) */
  locale: Locale;
  clientName?: string;
  preparedBy?: string;
  className?: string;
  /**
   * Unit Room: show the plan and the key figures only, with "Show full sheet" (inline on phones,
   * a full-width drawing board dialog on desktop).
   */
  compact?: boolean;
}

/**
 * Plan sheet: an architect's drawing sheet on tracing paper (plan, sun study, areas, materials,
 * cost) with a dog-eared corner. Drag the corner to peel the drawing back along a real fold and
 * find the blueprint (the technical view of the same unit) underneath. Tap the corner or use the
 * Drawing / Blueprint switch as fallbacks. Reduced motion: a crossfade, no drag.
 */
export function PlanSheet({ unit, project, locale: L, clientName, preparedBy, className, compact = false }: PlanSheetProps) {
  const saved = useApp((s) => s.scenes[unit.id]);
  const data = useMemo(() => planSheetData(unit, project, saved), [unit, project, saved]);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [mode, setMode] = useState<Variant>("drawing");
  const [month, setMonth] = useState(() => nearestSunMonth());
  const [date, setDate] = useState("");
  const [reduced, setReduced] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [board, setBoard] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const rootRef = useRef<HTMLElement>(null);

  const t = useCallback((k: string, v?: Record<string, string | number>) => translate(plansheet, L, k, v), [L]);
  const base = useMemo(() => {
    const tag = tagOf(L);
    const nf = new Map<number, Intl.NumberFormat>();
    const num = (x: number, frac = 0) => {
      let f = nf.get(frac);
      if (!f) { f = new Intl.NumberFormat(tag, { minimumFractionDigits: frac, maximumFractionDigits: frac }); nf.set(frac, f); }
      return f.format(x);
    };
    const mf = new Intl.DateTimeFormat(tag, { month: "short" });
    const df = new Intl.DateTimeFormat(tag, { day: "numeric", month: "short", year: "numeric" });
    const fmtDate = (iso: string) => { const d = new Date(`${iso}T00:00:00`); return Number.isNaN(d.getTime()) ? iso : df.format(d); };
    return { num, inr: (x: number) => formatINR(x, L), monthName: (m: number) => mf.format(new Date(2026, m, 15)), fmtDate };
  }, [L]);

  useEffect(() => {
    setDate(new Intl.DateTimeFormat(tagOf(L), { day: "numeric", month: "short", year: "numeric" }).format(new Date()));
  }, [L]);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduced(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const short = compact && !expanded;
  const unitName = unit.kind === "plot" ? t("plan.plotNo", { no: unit.no }) : t("ps.flatNo", { no: unit.no });
  const ctx = (v: Variant): SheetCtx => ({ d: data, L, v, uid: `${uid}${v[0]}`, t, ...base, month, setMonth, clientName, preparedBy, date, compact: short });

  /* ---------------- peel engine (imperative: no React renders while dragging) ---------------- */
  const stageRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const flapRef = useRef<SVGPolygonElement>(null);
  const castRef = useRef<SVGPolygonElement>(null);
  const creaseRef = useRef<SVGLineElement>(null);
  const flapGrad = useRef<SVGLinearGradientElement>(null);
  const castGrad = useRef<SVGLinearGradientElement>(null);
  const size = useRef({ w: 0, h: 0 });
  const P = useRef<Pt | null>(null);
  const modeRef = useRef<Variant>("drawing");
  /** the mode an in-flight animation is heading to (null when idle) */
  const target = useRef<Variant | null>(null);
  const anim = useRef(0);
  type Drag = { id: number; x0: number; y0: number; moved: boolean; off: Pt; p0: Pt; hist: { x: number; y: number; t: number }[] };
  const drag = useRef<Drag | null>(null);
  const hover = useRef(false);
  const reducedRef = useRef(false);
  useEffect(() => { reducedRef.current = reduced; }, [reduced]);

  /** the grabbed corner (top-right, next to the switch, always in view) and the direction a tap peels in */
  const corner = useCallback((): { C: Pt; d: Pt } => {
    const { w } = size.current;
    // narrow sheets turn like a page, wide boards peel diagonally towards the bottom-left
    return { C: { x: w, y: 0 }, d: unitVec(w < 640 ? { x: -1, y: 0.28 } : { x: -1, y: 0.55 }) };
  }, []);
  /** resting dog-ear: always a square 45 degree fold, at every width */
  const restPt = useCallback((len: number) => { const { C } = corner(); return { x: C.x + DIAG.x * len, y: C.y + DIAG.y * len }; }, [corner]);
  const clearPt = useCallback((dir?: Pt) => {
    const { C, d } = corner();
    const u = dir ?? d;
    const L2 = travelToClear(size.current.w, size.current.h, C, u);
    return { x: C.x + u.x * L2, y: C.y + u.y * L2 };
  }, [corner]);

  /** draw the fold for the grabbed corner at p; hideTop keeps the whole drawing clipped away (blueprint mode) */
  const paint = useCallback((p: Pt | null, hideTop = false) => {
    P.current = hideTop ? null : p;
    const top = topRef.current, flap = flapRef.current, cast = castRef.current, crease = creaseRef.current;
    if (!top || !flap || !cast || !crease) return;
    const { w, h } = size.current;
    const { C } = corner();
    const f = p ? foldOf(C, p) : null;
    if (!f || !w) {
      top.style.clipPath = hideTop ? "polygon(0 0, 0 0, 0 0)" : "";
      flap.setAttribute("points", ""); cast.setAttribute("points", "");
      crease.setAttribute("x1", "0"); crease.setAttribute("x2", "0"); crease.setAttribute("y1", "0"); crease.setAttribute("y2", "0");
      return;
    }
    const rect = rectPoly(w, h);
    const kept = clipHalf(rect, f, false);
    const cut = clipHalf(rect, f, true);
    const flapPoly = cut.map((q) => reflect(f, q));
    top.style.clipPath = hideTop ? "polygon(0 0, 0 0, 0 0)" : polyClip(kept);
    flap.setAttribute("points", polyAttr(flapPoly));
    cast.setAttribute("points", polyAttr(cut));
    // crease: the part of the fold line inside the sheet
    const onLine = cut.filter((q) => Math.abs((q.x - f.m.x) * f.n.x + (q.y - f.m.y) * f.n.y) < 0.5);
    if (onLine.length >= 2) {
      crease.setAttribute("x1", onLine[0].x.toFixed(1)); crease.setAttribute("y1", onLine[0].y.toFixed(1));
      crease.setAttribute("x2", onLine[1].x.toFixed(1)); crease.setAttribute("y2", onLine[1].y.toFixed(1));
    }
    // flap shading runs from the crease (x1) towards the flap's free tip (x2); the cast shadow from the crease towards the corner
    const reach = Math.max(18, f.len / 2);
    const g = flapGrad.current, s = castGrad.current;
    if (g) { g.setAttribute("x1", f.m.x.toFixed(1)); g.setAttribute("y1", f.m.y.toFixed(1)); g.setAttribute("x2", (f.m.x - f.n.x * reach).toFixed(1)); g.setAttribute("y2", (f.m.y - f.n.y * reach).toFixed(1)); }
    if (s) { const sr = Math.min(90, 14 + f.len * 0.22); s.setAttribute("x1", f.m.x.toFixed(1)); s.setAttribute("y1", f.m.y.toFixed(1)); s.setAttribute("x2", (f.m.x + f.n.x * sr).toFixed(1)); s.setAttribute("y2", (f.m.y + f.n.y * sr).toFixed(1)); }
  }, [corner]);

  /** the state at rest for the current mode */
  const rest = useCallback(() => {
    if (reducedRef.current) {
      // reduced motion: no curl at all; the corner shows a flat folded-corner glyph (CSS) and the layers crossfade
      paint(null);
      return;
    }
    if (modeRef.current === "blueprint") {
      // the drawing is folded away; leave a small square tracing-paper corner to tap
      paint(restPt(BP_TIP), true);
      return;
    }
    paint(restPt(hover.current ? HOVER : REST));
  }, [paint, restPt]);

  const animateTo = useCallback((to: Pt, ms: number, done?: () => void) => {
    cancelAnimationFrame(anim.current);
    const from = P.current ?? restPt(REST);
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / ms);
      const e = k < 1 ? 1 - Math.pow(1 - k, 3) : 1; // ease-out cubic
      paint(lerpPt(from, to, e));
      if (k < 1) anim.current = requestAnimationFrame(step);
      else done?.();
    };
    anim.current = requestAnimationFrame(step);
  }, [paint, restPt]);

  const commit = useCallback((next: Variant) => {
    target.current = null;
    modeRef.current = next;
    setMode(next);
  }, []);

  const go = useCallback((next: Variant, dir?: Pt) => {
    const heading = target.current ?? modeRef.current;
    if (next === heading) { if (!target.current && !drag.current) rest(); return; }
    if (reducedRef.current || !size.current.w) {
      cancelAnimationFrame(anim.current);
      commit(next);
      requestAnimationFrame(() => rest());
      return;
    }
    if (modeRef.current === "blueprint") {
      // lay the drawing back: start fully folded away (the drawing goes back on top), return to the dog-ear
      P.current = clearPt();
      modeRef.current = "drawing";
      setMode("drawing");
      if (topRef.current) topRef.current.style.clipPath = "polygon(0 0, 0 0, 0 0)";
    }
    // from here on the drawing is the live layer and P is the fold; reversing mid-flight starts from the current P
    target.current = next;
    if (next === "blueprint") animateTo(clearPt(dir), 520, () => { commit("blueprint"); requestAnimationFrame(() => rest()); });
    else animateTo(restPt(hover.current ? HOVER : REST), 560, () => { commit("drawing"); rest(); });
  }, [animateTo, clearPt, commit, rest, restPt]);

  // measure + keep the rest state on resize (an animation in flight finishes at its target)
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      size.current = { w: el.clientWidth, h: el.clientHeight };
      if (drag.current) return;
      if (target.current) { cancelAnimationFrame(anim.current); commit(target.current); }
      rest();
    });
    ro.observe(el);
    return () => { ro.disconnect(); cancelAnimationFrame(anim.current); };
  }, [rest, commit]);
  useEffect(() => { rest(); }, [reduced, rest]);

  const local = (e: React.PointerEvent): Pt => {
    const r = stageRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const onDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (reducedRef.current || target.current || modeRef.current !== "drawing" || e.button > 0) return;
    cancelAnimationFrame(anim.current);
    e.currentTarget.setPointerCapture(e.pointerId);
    const f = local(e);
    // the fold follows the finger from wherever the dog-ear is, without jumping to the finger
    const p0 = P.current ?? restPt(REST);
    drag.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false, off: { x: p0.x - f.x, y: p0.y - f.y }, p0, hist: [{ ...f, t: e.timeStamp }] };
    stageRef.current?.setAttribute("data-dragging", "");
  };
  const onMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const dg = drag.current;
    if (!dg || dg.id !== e.pointerId) return;
    if (!dg.moved && Math.hypot(e.clientX - dg.x0, e.clientY - dg.y0) < 5) return;
    dg.moved = true;
    const { w, h } = size.current;
    const f = local(e);
    dg.hist.push({ ...f, t: e.timeStamp });
    if (dg.hist.length > 6) dg.hist.shift();
    // keep the grabbed corner on the sheet side of its own edges (no folding "outwards")
    const { C } = corner();
    const p = { x: f.x + dg.off.x, y: f.y + dg.off.y };
    paint({ x: Math.min(C.x - 1, Math.max(-w, p.x)), y: Math.max(1, Math.min(h * 1.5, p.y)) });
  };
  const endDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
    const dg = drag.current;
    if (!dg || dg.id !== e.pointerId) return null;
    drag.current = null;
    stageRef.current?.removeAttribute("data-dragging");
    return dg;
  };
  const springBack = () => animateTo(restPt(hover.current ? HOVER : REST), 420);
  const onUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const dg = endDrag(e);
    if (!dg || !dg.moved) return; // a tap: the click handler toggles
    const p = P.current;
    const { C } = corner();
    if (!p) { rest(); return; }
    const dir = unitVec({ x: p.x - C.x, y: p.y - C.y });
    // travel = how far the fold point moved since the grab (not counting where on the dog-ear the finger landed)
    const travel = Math.hypot(p.x - dg.p0.x, p.y - dg.p0.y);
    // "halfway": half the sheet width on a phone page-turn, half the way to the far corner on a board
    const reach = size.current.w < 640 ? size.current.w : travelToClear(size.current.w, size.current.h, C, dir) / 2;
    const a = dg.hist[0], b = dg.hist[dg.hist.length - 1];
    const dt = Math.max(1, b.t - a.t);
    const v = ((b.x - a.x) * dir.x + (b.y - a.y) * dir.y) / dt; // px/ms away from the corner
    const flick = b.t - a.t < 160 && v > FLICK_V && travel / reach >= FLICK_MIN;
    if (travel / reach >= COMMIT || flick) go("blueprint", dir);
    else springBack();
    // swallow the click that follows a drag
    suppressClick.current = true;
    setTimeout(() => { suppressClick.current = false; }, 0);
  };
  /** the OS took the touch (system gesture, call, notification shade): never complete the peel */
  const onCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    const dg = endDrag(e);
    if (dg?.moved) springBack();
  };
  const suppressClick = useRef(false);
  const onCornerClick = () => {
    if (suppressClick.current) return;
    const heading = target.current ?? modeRef.current;
    go(heading === "drawing" ? "blueprint" : "drawing");
  };
  const idle = () => !drag.current && !target.current && modeRef.current === "drawing" && !reducedRef.current;
  const onEnter = (e: React.PointerEvent) => { if (e.pointerType !== "mouse") return; hover.current = true; if (idle()) animateTo(restPt(HOVER), 220); };
  const onLeave = (e: React.PointerEvent) => { if (e.pointerType !== "mouse") return; hover.current = false; if (idle()) animateTo(restPt(REST), 260); };

  /* ---------------- compact (Unit Room): show the full sheet inline on phones, as a board dialog on desktop ---------------- */
  const showMore = () => {
    if (window.innerWidth >= BOARD_VW) { setBoard(true); return; }
    setExpanded(true);
  };
  const showLess = () => {
    setExpanded(false);
    requestAnimationFrame(() => rootRef.current?.scrollIntoView({ block: "start", behavior: reduced ? "auto" : "smooth" }));
  };
  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (board && !d.open) d.showModal();
  }, [board]);

  const isBp = mode === "blueprint";
  const stageId = `${uid}-stage`, hintId = `${uid}-hint`;
  return (
    <section ref={rootRef} className={`${css.root} ${className ?? ""}`} lang={L} aria-label={`${t("ps.eyebrow")} · ${unitName}`}>
      <div className={css.chrome}>
        <div className={css.chromeText}>
          <span className={css.eyebrow}>{t("ps.eyebrow")}</span>
          <span className={css.hint} id={hintId}>{reduced ? t("ps.hint.rm") : t(isBp ? "ps.hint.bp" : "ps.hint")}</span>
        </div>
        <div className={`seg ${css.seg}`} role="group" aria-label={t("ps.view")}>
          <button type="button" className={!isBp ? "on" : undefined} aria-pressed={!isBp} aria-controls={stageId} onClick={() => go("drawing")}>{t("ps.drawing")}</button>
          <button type="button" className={isBp ? "on" : undefined} aria-pressed={isBp} aria-controls={stageId} onClick={() => go("blueprint")}>{t("ps.blueprint")}</button>
        </div>
      </div>

      <div ref={stageRef} id={stageId} className={css.stage} data-mode={mode} data-reduced={reduced ? "" : undefined} data-compact={short ? "" : undefined}>
        <div className={`${css.layer} ${css.blueprint}`} aria-hidden={!isBp} inert={!isBp}>
          <Sheet cx={ctx("blueprint")} />
        </div>
        <div ref={topRef} className={`${css.layer} ${css.drawing}`} aria-hidden={isBp} inert={isBp}>
          <Sheet cx={ctx("drawing")} />
        </div>
        <svg className={css.fx} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-flap`} ref={flapGrad} gradientUnits="userSpaceOnUse">
              <stop offset="0" className={css.flapS0} />
              <stop offset=".1" className={css.flapS1} />
              <stop offset=".55" className={css.flapS2} />
              <stop offset="1" className={css.flapS3} />
            </linearGradient>
            <linearGradient id={`${uid}-cast`} ref={castGrad} gradientUnits="userSpaceOnUse">
              <stop offset="0" className={css.castS0} />
              <stop offset="1" className={css.castS1} />
            </linearGradient>
            <filter id={`${uid}-lift`} x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="2" stdDeviation="5" floodOpacity=".22" />
            </filter>
          </defs>
          <polygon ref={castRef} fill={`url(#${uid}-cast)`} />
          <polygon ref={flapRef} fill={`url(#${uid}-flap)`} className={css.flap} filter={`url(#${uid}-lift)`} />
          <line ref={creaseRef} className={css.crease} />
        </svg>
        <button type="button" className={css.corner}
          aria-label={t(isBp ? "ps.unpeel" : "ps.peel")} aria-controls={stageId} aria-describedby={hintId}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onCancel}
          onPointerEnter={onEnter} onPointerLeave={onLeave} onClick={onCornerClick} />
      </div>

      {compact && (
        <button type="button" className={`btn btn-outline ${css.more}`} onClick={expanded ? showLess : showMore} aria-expanded={expanded || board}>
          {t(expanded ? "ps.less" : "ps.more")}
        </button>
      )}
      {compact && board && (
        <dialog ref={dialogRef} className={css.dialog} aria-label={`${t("ps.board")} · ${unitName}`}
          onClose={() => setBoard(false)} onClick={(e) => { if (e.target === e.currentTarget) dialogRef.current?.close(); }}>
          <div className={css.dialogIn}>
            <div className={css.dialogBar}>
              <b>{unitName} · {project.name}</b>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => dialogRef.current?.close()} autoFocus>{t("ps.close")}</button>
            </div>
            <PlanSheet unit={unit} project={project} locale={L} clientName={clientName} preparedBy={preparedBy} />
          </div>
        </dialog>
      )}
    </section>
  );
}
