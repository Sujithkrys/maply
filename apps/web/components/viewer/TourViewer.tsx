"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { formatNumber, translate, type Locale } from "@/lib/i18n";
import { common } from "@/lib/i18n/dict/common";
import { studio } from "@/lib/i18n/dict/studio";
import { projectById, type Unit } from "@/lib/mock";
import { flatGeom, plotGeom, bearingDir } from "@/lib/scene/templates";
import { walkStartStop, walkStops, type WalkStop } from "@/lib/scene/fit";
import { glbSpecOf } from "@/lib/scene/library";
import { preloadGlb } from "@/lib/scene/models/glb";
import { plotEnvelope } from "@/lib/scene/bylaws";
import type { SceneDoc } from "@/lib/scene/types";
import type { CamPreset, CanvasApi, Framing } from "@/components/studio/SceneCanvas";
import { detectLowEnd } from "@/components/studio/render/light";
import { bestMood, moodHours, type Mood } from "./hours";
import { hasPhone, st, unitLabel, unitsLabel, waUrl } from "@/components/share/text";
import { WaIcon } from "@/components/share/WaIcon";
import { TourLayer, type Pin, type TourBus } from "./TourLayer";
import { Icon, type IconName } from "@/components/landing/icons";
import v from "./tour.module.css";

const loadStage = () => import("./ViewerStage");
const Stage = dynamic(loadStage, { ssr: false, loading: () => null });

export type { Mood };
export type TourCam = Exclude<CamPreset, "orbit">;
export interface TourBroker { name: string; agency?: string; color: string; mark: string; phone: string }
const MOODS: Mood[] = ["morning", "golden", "night"];
const ROOM_ICON: Partial<Record<string, IconName>> = { bedroom: "bed", living: "sofa", dining: "sofa", pooja: "pooja", balcony: "tree" };
const INTRO_SEC = 9;

/** Where Walk begins: in the living room at eye level, looking into the living / dining area (lib/scene/fit.ts). */
const walkStart = walkStartStop;

/** pins a portrait phone shows by default (the rest come with the Labels toggle, or on desktop) */
const ESSENTIAL = new Set<Pin["kind"]>(["plot", "facing"]);
const isPhone = () => typeof window !== "undefined" && Math.min(window.innerWidth, window.innerHeight) < 600;

const DIRS = ["N", "E", "S", "W"] as const;
/** compass name of a world XZ direction for this unit */
function dirName(unit: Unit, d: [number, number], L: Locale) {
  let best: (typeof DIRS)[number] = "N", bd = -2;
  for (const k of DIRS) {
    const b = bearingDir(unit, { N: 0, E: 90, S: 180, W: 270 }[k]);
    const dot = b[0] * d[0] + b[1] * d[1];
    if (dot > bd) { bd = dot; best = k; }
  }
  return translate(common, L, `facing.${best}`);
}

function buildPins(unit: Unit, framing: Framing | null, L: Locale): Pin[] {
  const t = (k: string, vars?: Record<string, string | number>) => st(L, k, vars);
  const n1 = (x: number) => formatNumber(Math.round(x * 10) / 10, L);
  const facing = translate(common, L, `facing.${unit.facing[0]}`);
  const north = bearingDir(unit, 0);
  if (unit.kind === "plot") {
    const g = plotGeom(unit);
    const H = framing?.subject ?? { x: g.house.x, z: g.house.z, h: 7 };
    const reach = Math.max(g.W, g.D);
    const sb = g.setbacks;
    const front = g.D / 2 - sb.front / 2;
    const pins: Pin[] = [
      { id: "plot", kind: "plot", pos: [H.x, H.h + 1.4, H.z], title: t("pin.plot", { no: unit.no }), sub: t("pin.plotSub", { w: formatNumber(unit.widthFt ?? 0, L), d: formatNumber(unit.depthFt ?? 0, L), a: formatNumber(unit.areaSqYd ?? 0, L) }), focus: { dist: reach * 1.9, minEl: 26 } },
      { id: "facing", kind: "facing", pos: [g.wicket ?? -g.gate.x * 0.6, 0.5, front], title: t("pin.facing", { dir: facing }), sub: t("pin.facingSub"), arrow: [0, 1], focus: { dist: reach * 1.1, minEl: 24 } },
      { id: "road", kind: "road", pos: [g.gate.x, 0.25, g.D / 2 + g.roadM * 0.55], title: t("pin.road", { n: formatNumber(unit.roadWidthFt ?? 0, L) }), sub: t("pin.roadSub"), focus: { dist: reach * 1.2, minEl: 22 } },
      { id: "setback", kind: "setback", pos: [g.env.x - g.env.w / 2 - sb.left / 2, 0.35, g.env.z - g.env.d * 0.18], title: t("pin.setback"), sub: t("pin.setbackSub", { f: n1(sb.front), s: n1(Math.min(sb.left, sb.right)), r: n1(sb.rear) }), focus: { dist: reach * 2.3, minEl: 52, at: [g.env.x, 2, g.env.z + sb.front * 0.3] } },
      { id: "north", kind: "north", pos: [north[0] * (reach / 2 + 3), 0.4, north[1] * (reach / 2 + 3)], title: t("pin.north"), arrow: north, focus: { dist: reach * 1.6, minEl: 45 } },
    ];
    return pins;
  }
  const f = flatGeom(unit);
  const y = 1.45;
  const pins: Pin[] = [];
  const balconyDir = dirName(unit, [0, 1], L);
  for (const r of f.plan.rooms) {
    if (r.kind === "bath" || r.kind === "utility" || r.kind === "foyer" || r.w * r.h < 2) continue;
    const [x, z] = f.toWorld(r.x + r.w / 2, r.y + r.h / 2);
    const m = r.label.match(/(\d+)$/);
    const title = r.label === "Master bed" ? translate(studio, L, "room.master")
      : r.kind === "bedroom" && m ? translate(studio, L, "room.bedroomN", { n: m[1] }) : translate(studio, L, `room.${r.kind}`);
    const dims = { w: n1(Math.max(r.w, r.h)), d: n1(Math.min(r.w, r.h)) };
    pins.push({ id: r.id, kind: "room", icon: ROOM_ICON[r.kind] ?? "plan", pos: [x, y, z], title, sub: r.kind === "balcony" ? t("pin.balcony", { ...dims, dir: balconyDir }) : t("pin.room", dims), focus: { dist: Math.max(5.5, Math.hypot(r.w, r.h) * 1.5), minEl: 50 } });
  }
  const [ex, ez] = f.toWorld(f.plan.entry.x, f.plan.entry.y);
  pins.push({ id: "door", kind: "door", pos: [ex, y + 0.25, ez], title: t("pin.door"), sub: t("pin.doorSub", { dir: facing }), focus: { dist: 6, minEl: 45 } });
  return pins;
}

/**
 * The client's live 3D tour (the product of a share link): branded loading screen with real
 * progress, cinematic fly-in, idle orbit, tappable annotation pins, eased camera and time-of-day
 * chips, Call / WhatsApp always in reach. Used full screen by the Unit Room and /dev/viewer.
 */
export function TourViewer({ unit, doc, L, broker, initial, onClose, dev, backdrop }: {
  unit: Unit; doc: SceneDoc; L: Locale; broker: TourBroker;
  initial?: { mood?: Mood; cam?: TourCam; lite?: boolean; intro?: boolean; labels?: boolean };
  onClose?: () => void;
  dev?: boolean;
  /** a still of this unit (from the card's live preview): shown softly behind the loading screen */
  backdrop?: string | null;
}) {
  const t = useCallback((k: string, vars?: Record<string, string | number>) => st(L, k, vars), [L]);
  const project = projectById(unit.projectId);
  const month = useMemo(() => new Date().getMonth(), []);
  const hours = useMemo(() => moodHours(unit, month), [unit, month]);
  const [lite] = useState(() => initial?.lite ?? detectLowEnd());
  // open in the best-lit mood for this plot (its front in sun), unless the link asks for one
  const [firstMood] = useState<Mood>(() => initial?.mood ?? bestMood(unit, month));
  const [mood, setMood] = useState<Mood>(firstMood);
  const [hour, setHour] = useState(() => hours[firstMood]);
  const [cam, setCam] = useState<{ preset: CamPreset; n: number }>({ preset: initial?.cam ?? "iso", n: 0 });
  const stops = useMemo(() => walkStops(unit), [unit]);
  const [walkAt, setWalkAt] = useState<WalkStop | null>(() => (initial?.cam === "walk" ? walkStart(unit, stops) : null));
  // portrait phones open a plot with just the plot and facing pins; Labels adds the rest
  const [labels, setLabels] = useState(() => initial?.labels ?? !(unit.kind === "plot" && isPhone()));
  const [framing, setFraming] = useState<Framing | null>(null);
  const [introOn, setIntroOn] = useState(false);
  const [introDone, setIntroDone] = useState(!(initial?.intro ?? true) || initial?.cam === "walk");
  const [stage, setStage] = useState(0); // 0 start · 1 engine · 2 scene · 3 first frame · 4 ready
  const [glide, setGlide] = useState<{ id: string; n: number } | null>(null);
  const [activePin, setActivePin] = useState<string | null>(null);
  const [fs, setFs] = useState(false);
  const [fsOk, setFsOk] = useState(false);
  const [legal, setLegal] = useState(false);
  const apiRef = useRef<CanvasApi | null>(null);
  const compassRef = useRef<HTMLDivElement | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const bus = useRef<TourBus>({ lastTouch: 0, onIntro: () => {}, onFrame: () => {} });
  bus.current.onIntro = (on) => { setIntroOn(on); if (!on) setIntroDone(true); };
  bus.current.onFrame = (n) => setStage((s) => Math.max(s, n >= 3 ? 4 : 3));

  useEffect(() => { loadStage().then(() => setStage((s) => Math.max(s, 1))).catch(() => {}); }, []);
  // detailed furniture (Standard / HD): start fetching while the 3D engine chunk downloads; the canvas
  // shows procedural models until each asset is ready and joins the same in-flight requests
  useEffect(() => {
    if (lite) return;
    for (const o of doc.objects) { const sp = glbSpecOf(o.kind); if (sp) void preloadGlb(sp); }
  }, [lite, doc.objects]);
  useEffect(() => { setFsOk(!!document.fullscreenEnabled); const on = () => setFs(!!document.fullscreenElement); document.addEventListener("fullscreenchange", on); return () => document.removeEventListener("fullscreenchange", on); }, []);

  // eased time of day: the sun travels to the new hour instead of jumping
  const hourRef = useRef(hour);
  hourRef.current = hour;
  useEffect(() => {
    const from = hourRef.current, to = hours[mood];
    if (Math.abs(from - to) < 0.01) return;
    const t0 = performance.now(), dur = 1500;
    let raf = 0, last = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / dur);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      if (now - last > 45 || k >= 1) { last = now; setHour(from + (to - from) * e); }
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [mood, hours]);

  const isReal = useCallback((f: Framing) => (unit.kind === "flat" ? Math.abs(f.subject.w - flatGeom(unit).W) < 1e-6 : Array.isArray(f.lamps)), [unit]);
  const onFraming = useCallback((f: Framing) => { if (isReal(f)) { setFraming(f); setStage((s) => Math.max(s, 2)); } }, [isReal]);

  const labelOf = useCallback((s: WalkStop) => {
    if (s.label === "Master bed") return translate(studio, L, "room.master");
    const m = s.label.match(/(\d+)$/);
    if (s.kind === "bedroom" && m) return translate(studio, L, "room.bedroomN", { n: m[1] });
    return translate(studio, L, `room.${s.kind}`);
  }, [L]);
  const onGo = useCallback((s: WalkStop) => { setWalkAt(s); setCam((c) => ({ preset: "walk", n: c.n + 1 })); }, []);
  const walk = useMemo(() => ({ stops, at: walkAt, labelOf, onGo }), [stops, walkAt, labelOf, onGo]);
  const pick = (p: CamPreset) => {
    touch();
    setActivePin(null);
    if (p === "walk" && !walkAt) setWalkAt(walkStart(unit, stops));
    setCam((c) => ({ preset: p, n: c.n + 1 }));
  };
  const touch = () => { bus.current.lastTouch = performance.now(); };

  const allPins = useMemo(() => buildPins(unit, framing, L), [unit, framing, L]);
  const onPin = useCallback((id: string) => {
    bus.current.lastTouch = performance.now();
    setActivePin(id);
    setGlide((g) => ({ id, n: (g?.n ?? 0) + 1 }));
  }, []);
  const walking = cam.preset === "walk";
  const pins = useMemo(() => (labels ? allPins : allPins.filter((p) => ESSENTIAL.has(p.kind) || p.id === activePin)), [labels, allPins, activePin]);
  const showPins = pins.length > 0 && introDone && !walking && stage >= 3;
  // the setback envelope (translucent buildable volume) only while the Setbacks pin is the active one
  const envelope = useMemo(() => (unit.kind === "plot" && project ? plotEnvelope(unit, project) : null), [unit, project]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { touch(); if (e.key === "Escape" && onClose && !document.fullscreenElement) onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [onClose]);

  // dev / review hooks
  useEffect(() => {
    if (!dev) return;
    const w = window as unknown as Record<string, unknown>;
    w.__viewerReady = stage >= 4;
    w.__viewerIntroDone = introDone;
    w.__viewerShot = () => apiRef.current?.capture()?.toDataURL("image/png") ?? null;
    w.__viewerPin = (id: string) => onPin(id);
    w.__viewerSeek = (k: number | null) => { bus.current.seekIntro = k; };
    bus.current.debug = bus.current.debug ?? {};
    w.__viewerDebug = bus.current.debug;
  }, [dev, stage, introDone, onPin]);

  const toggleFs = () => {
    touch();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else rootRef.current?.requestFullscreen?.().catch(() => {});
  };

  const overlay = (
    <TourLayer framing={framing} preset={cam.preset} camN={cam.n} intro={!introDone} introSec={INTRO_SEC}
      pins={pins} showPins={showPins} glideReq={glide} bus={bus} onPin={onPin} activePin={activePin} hud />
  );
  const presets: TourCam[] = unit.kind === "flat" ? ["iso", "front", "top", "walk"] : ["iso", "front", "top"];
  const first = broker.name.split(" ")[0];
  const wa = waUrl(t("room.waText", { name: first, units: unitsLabel([unit.id], L) }), broker.phone);
  const legalText = `${translate(common, L, "label.ai")}${unit.kind === "plot" ? ` ${translate(common, L, "label.indicative")}` : ""}`;
  const ready = stage >= 4;

  return (
    <div ref={rootRef} className={`${v.tour} ${ready ? v.isReady : ""} ${showPins ? v.pinsOn : ""}`} lang={L}
      role="dialog" aria-modal="true" aria-label={t("v3d.title")} style={{ ["--brand" as string]: broker.color } as CSSProperties}>
      <div className={v.stage} onPointerDown={touch} onWheel={touch} onTouchStart={touch}>
        <Stage unit={unit} doc={doc} lite={lite} hour={hour} month={month} cam={cam} walk={walk} apiRef={apiRef}
          overlay={overlay} onFraming={onFraming} compassRef={compassRef} envelope={activePin === "setback" && !walking ? envelope : null} />
      </div>
      <div className={v.vignette} aria-hidden="true" />

      <header className={v.top}>
        <div className={v.brand}>
          <span className={v.mark} aria-hidden="true">{broker.mark}</span>
          <div className={v.brandText}>
            <b>{unitLabel(unit, L)}<span> · {project?.name}</span></b>
            <small>{t("tour.sharedBy", { name: broker.name })}{broker.agency ? ` · ${broker.agency}` : ""}</small>
          </div>
        </div>
        <div className={v.topBtns}>
          {fsOk && (
            <button type="button" className={v.round} onClick={toggleFs} aria-label={t(fs ? "tour.exitFullscreen" : "tour.fullscreen")}>
              {fs
                ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /></svg>
                : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>}
            </button>
          )}
          {onClose && (
            <button type="button" className={v.round} onClick={onClose} aria-label={t("v3d.close")}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          )}
        </div>
      </header>

      <div className={v.side}>
        <div className={v.compass} title={t("tour.compass")} role="img" aria-label={t("tour.compass")}>
          <div ref={compassRef} className={v.needle}>
            <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
              <path d="M22 13.5l3.6 9H18.4z" fill="var(--brand-hi, #FF6B57)" />
              <path d="M22 34l-3.6-11.5h7.2z" fill="rgb(255 255 255 / .6)" />
              <circle cx="22" cy="22.5" r="1.6" fill="#fff" />
            </svg>
            <b>{L === "en" ? "N" : translate(common, L, "facing.N").slice(0, 1)}</b>
          </div>
        </div>
        <button type="button" className={`${v.pill} ${v.legalPill}`} onClick={() => setLegal((x) => !x)} aria-expanded={legal}>{t("tour.artist")}</button>
      </div>
      {legal && <p className={v.legal} role="note" onClick={() => setLegal(false)}>{legalText}</p>}

      {introOn && <div className={v.skip} role="status">{t("tour.skip")}</div>}

      <div className={v.bottom}>
        <div className={v.row}>
          <div className={v.seg} role="group" aria-label={t("tour.views")}>
            {presets.map((p) => (
              <button key={p} type="button" className={cam.preset === p && !activePin ? v.on : ""} aria-pressed={cam.preset === p} onClick={() => pick(p)}>{t(`v3d.cam.${p}`)}</button>
            ))}
          </div>
          {!walking && (
            <button type="button" className={`${v.toggle} ${labels ? v.on : ""}`} aria-pressed={labels} onClick={() => { touch(); setLabels((x) => !x); }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.3" /></svg>
              {t("tour.labels")}
            </button>
          )}
        </div>
        <div className={v.seg} role="group" aria-label={t("v3d.time")}>
          {MOODS.map((m) => (
            <button key={m} type="button" className={mood === m ? v.on : ""} aria-pressed={mood === m} onClick={() => { touch(); setMood(m); }}>
              <Icon name={m === "night" ? "moon" : "sun"} size={14} strokeWidth={1.9} className={v[`mood_${m}`]} />{t(`v3d.${m}`)}
            </button>
          ))}
        </div>
        {hasPhone(broker.phone) && <nav className={v.cta} aria-label={t("tour.ask", { name: first })}>
          <a className={v.call} href={`tel:${broker.phone.replace(/[^\d+]/g, "")}`}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></svg>
            {t("room.call")}
          </a>
          <a className={v.wa} href={wa} target="_blank" rel="noopener noreferrer"><WaIcon />{t("room.wa")}</a>
        </nav>}
      </div>

      <Loader stage={stage} backdrop={backdrop} broker={broker} title={unitLabel(unit, L)} sub={project ? `${project.name} · ${project.locality}` : ""} t={t} />
      {activePin && showPins && <span className={v.srOnly} role="status">{pins.find((p) => p.id === activePin)?.title}</span>}
    </div>
  );
}

const TARGET = [0.1, 0.42, 0.7, 0.93, 1];
const STEP_KEY = ["tour.step.engine", "tour.step.engine", "tour.step.build", "tour.step.light", "tour.step.ready"];

/** Branded loading screen: progress follows the real milestones (engine, scene, first frame), easing between them. */
function Loader({ stage, backdrop, broker, title, sub, t }: { stage: number; backdrop?: string | null; broker: TourBroker; title: string; sub: string; t: (k: string, v?: Record<string, string | number>) => string }) {
  const bar = useRef<HTMLSpanElement>(null);
  const pct = useRef<HTMLSpanElement>(null);
  const stageRef = useRef(stage);
  stageRef.current = stage;
  const [gone, setGone] = useState(false);
  useEffect(() => {
    let p = 0, raf = 0;
    const tick = () => {
      const s = stageRef.current;
      const floor = TARGET[s], next = TARGET[Math.min(4, s + 1)];
      // jump to the milestone reached, then creep towards the next one (never past it)
      p = Math.max(p, floor);
      if (s < 4) p += (floor + (next - floor) * 0.92 - p) * 0.012;
      const v = Math.min(1, p);
      if (bar.current) bar.current.style.transform = `scaleX(${v})`;
      if (pct.current) pct.current.textContent = `${Math.round(v * 100)}%`;
      if (s < 4 || v < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  useEffect(() => { if (stage >= 4) { const h = setTimeout(() => setGone(true), 1100); return () => clearTimeout(h); } }, [stage]);
  if (gone) return null;
  return (
    <div className={`${v.loader} ${stage >= 4 ? v.loaderOut : ""}`} aria-live="polite">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {backdrop && <img className={v.loaderImg} src={backdrop} alt="" aria-hidden="true" />}
      <div className={v.loaderCard}>
        <span className={v.loaderMark} aria-hidden="true">{broker.mark}</span>
        <small className={v.loaderBy}>{t("tour.sharedBy", { name: broker.name })}</small>
        <h2 className={v.loaderTitle}>{title}</h2>
        {sub && <p className={v.loaderSub}>{sub}</p>}
        <div className={v.loaderBar}><span ref={bar} /></div>
        <div className={v.loaderStep}><span>{stage >= 4 ? t("tour.step.ready") : t("tour.preparing")}</span><span ref={pct} className={v.loaderPct}>0%</span></div>
        <small className={v.loaderSmall}>{t(STEP_KEY[stage])}</small>
      </div>
    </div>
  );
}
