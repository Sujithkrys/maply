"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { translate, type Locale } from "@/lib/i18n";
import { common } from "@/lib/i18n/dict/common";
import { share } from "@/lib/i18n/dict/share";
import { studio } from "@/lib/i18n/dict/studio";
import { projectById, type Unit } from "@/lib/mock";
import { useApp } from "@/lib/store";
import { defaultDoc } from "@/lib/scene/templates";
import { firstStop, walkStops, type WalkStop } from "@/lib/scene/fit";
import type { SceneDoc } from "@/lib/scene/types";
import type { CamPreset, CanvasApi } from "@/components/studio/SceneCanvas";
import { detectLowEnd, goldenHour, heroHour, nightHour } from "@/components/studio/render/light";
import { unitLabel } from "@/components/share/text";
import { getPoster, posterKey, setPoster } from "./poster";
import v from "./viewer.module.css";

const Stage = dynamic(() => import("./ViewerStage"), { ssr: false, loading: () => null });

type Mood = "morning" | "golden" | "night";
const raf = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const NO_WALK = { stops: [] as WalkStop[], at: null, labelOf: () => "", onGo: () => {} };

/**
 * Client-facing 3D for the Unit Room (/s/<token>): a premium HD poster of the unit's scene (rendered
 * in this browser with the studio's Render HD path, cached per scene version), and on tap a
 * full-screen read-only viewer with camera presets, time-of-day chips and the compliance labels.
 */
export function UnitViewer({ unit, L }: { unit: Unit; L: Locale }) {
  const t = useCallback((k: string, vars?: Record<string, string | number>) => translate(share, L, k, vars), [L]);
  const saved = useApp((s) => s.scenes[unit.id]);
  const doc = useMemo<SceneDoc>(() => saved ?? defaultDoc(unit), [saved, unit]);
  const project = projectById(unit.projectId);
  const month = useMemo(() => new Date().getMonth(), []);
  const hours = useMemo<Record<Mood, number>>(() => {
    const lat = project?.lat ?? 17.4, lng = project?.lng ?? 78.4;
    const h = heroHour(unit, lat, lng, month);
    return { morning: h < 12 ? h : 9.5, golden: goldenHour(lat, lng, month), night: nightHour(lat, lng, month) };
  }, [project?.lat, project?.lng, unit, month]);
  const [lite] = useState(() => detectLowEnd());
  const key = posterKey(unit.id, saved?.updatedAt ?? 0, doc.finish, hours.morning);
  const [poster, setPosterUrl] = useState<string | null>(() => getPoster(key));
  const [bake, setBake] = useState(false);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLButtonElement>(null);

  useEffect(() => { setPosterUrl(getPoster(key)); setFailed(false); }, [key]);
  // bake the poster when the section comes near the viewport (keeps the first paint light)
  useEffect(() => {
    if (poster || failed) return;
    const el = boxRef.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setBake(true); io.disconnect(); } }, { rootMargin: "400px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [poster, failed]);

  const finishName = translate(studio, L, `fin.${doc.finish ?? "contemporary"}`);
  const onBaked = useCallback((url: string) => { setPoster(key, url); setPosterUrl(url); setBake(false); }, [key]);
  const onFail = useCallback(() => { setFailed(true); setBake(false); }, []);

  return (
    <div className={v.section} data-sec="3d" id={`v3d-${unit.id}`}>
      <div className={v.head}>
        <span className={v.k}>{t("v3d.title")}</span>
        <span className={v.finish}>{t("v3d.finish", { name: finishName })}</span>
      </div>
      <button ref={boxRef} type="button" className={v.poster} onClick={() => setOpen(true)} aria-label={t("v3d.tap")}>
        {poster
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={poster} alt={t("v3d.alt", { unit: unitLabel(unit, L) })} />
          : <span className={v.shimmer}><span>{failed ? t("v3d.posterFail") : t("v3d.preparing")}</span></span>}
        <span className={v.tap}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 2.5l8.5 4.75v9.5L12 21.5l-8.5-4.75v-9.5zM12 12l8.5-4.75M12 12v9.5M12 12L3.5 7.25" /></svg>
          {t("v3d.tap")}
        </span>
      </button>
      <p className={v.fine}>{translate(common, L, "label.ai")}{unit.kind === "plot" ? ` ${translate(common, L, "label.indicative")}` : ""}</p>
      {bake && !poster && !open && <PosterBaker unit={unit} doc={doc} lite={lite} hour={hours.morning} month={month} onDone={onBaked} onFail={onFail} />}
      {open && <Explorer unit={unit} doc={doc} lite={lite} hours={hours} month={month} L={L} finishName={finishName} onClose={() => setOpen(false)} />}
    </div>
  );
}

/** Offscreen stage that renders the HD poster once, then unmounts (frees the WebGL context). */
function PosterBaker({ unit, doc, lite, hour, month, onDone, onFail }: {
  unit: Unit; doc: SceneDoc; lite: boolean; hour: number; month: number; onDone: (url: string) => void; onFail: () => void;
}) {
  const apiRef = useRef<CanvasApi | null>(null);
  const cam = useMemo(() => ({ preset: "iso" as CamPreset, n: 0 }), []);
  useEffect(() => {
    const signal = { cancelled: false };
    (async () => {
      for (let i = 0; i < 600 && !apiRef.current; i++) await raf();
      await wait(700);
      await raf(); await raf();
      const api = apiRef.current;
      if (signal.cancelled) return;
      if (!api) { onFail(); return; }
      const c = await api.renderHD({ width: lite ? 720 : 960, height: lite ? 900 : 1200, frames: lite ? 8 : 16, signal });
      if (signal.cancelled) return;
      if (!c) { onFail(); return; }
      onDone(c.toDataURL("image/jpeg", 0.86));
    })().catch(() => { if (!signal.cancelled) onFail(); });
    return () => { signal.cancelled = true; };
  }, [lite, onDone, onFail]);
  return (
    <div className={v.offscreen} aria-hidden="true">
      <Stage unit={unit} doc={doc} lite={lite} hour={hour} month={month} cam={cam} walk={NO_WALK} apiRef={apiRef} />
    </div>
  );
}

const MOODS: Mood[] = ["morning", "golden", "night"];

function Explorer({ unit, doc, lite, hours, month, L, finishName, onClose }: {
  unit: Unit; doc: SceneDoc; lite: boolean; hours: Record<Mood, number>; month: number; L: Locale; finishName: string; onClose: () => void;
}) {
  const t = (k: string, vars?: Record<string, string | number>) => translate(share, L, k, vars);
  const apiRef = useRef<CanvasApi | null>(null);
  const [mood, setMood] = useState<Mood>("morning");
  const [cam, setCam] = useState<{ preset: CamPreset; n: number }>({ preset: "iso", n: 0 });
  const stops = useMemo(() => walkStops(unit), [unit]);
  const [walkAt, setWalkAt] = useState<WalkStop | null>(null);
  const [hint, setHint] = useState(true);
  const labelOf = useCallback((s: WalkStop) => {
    if (s.label === "Master bed") return translate(studio, L, "room.master");
    const m = s.label.match(/(\d+)$/);
    if (s.kind === "bedroom" && m) return translate(studio, L, "room.bedroomN", { n: m[1] });
    return translate(studio, L, `room.${s.kind}`);
  }, [L]);
  const onGo = useCallback((s: WalkStop) => { setWalkAt(s); setCam((c) => ({ preset: "walk", n: c.n + 1 })); }, []);
  const walk = useMemo(() => ({ stops, at: walkAt, labelOf, onGo }), [stops, walkAt, labelOf, onGo]);
  const pick = (p: CamPreset) => {
    if (p === "walk" && !walkAt) setWalkAt(firstStop(unit, stops));
    setCam((c) => ({ preset: p, n: c.n + 1 }));
  };

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    const h = setTimeout(() => setHint(false), 3500);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); clearTimeout(h); };
  }, [onClose]);

  const presets: CamPreset[] = unit.kind === "flat" ? ["iso", "front", "top", "walk"] : ["iso", "front", "top"];
  return (
    <div className={v.full} role="dialog" aria-modal="true" aria-label={t("v3d.title")}>
      <div className={v.stage} onPointerDown={() => setHint(false)}>
        <Stage unit={unit} doc={doc} lite={lite} hour={hours[mood]} month={month} cam={cam} walk={walk} apiRef={apiRef} />
      </div>
      <header className={v.top}>
        <div className={v.topText}>
          <b>{unitLabel(unit, L)}</b>
          <small>{t("v3d.finish", { name: finishName })}{lite ? ` · ${t("v3d.lite")}` : ""}</small>
        </div>
        <button type="button" className={v.close} onClick={onClose} aria-label={t("v3d.close")}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </header>
      {hint && <div className={v.hint} role="status">{t(cam.preset === "walk" ? "v3d.hintWalk" : "v3d.hint")}</div>}
      <div className={v.bottom}>
        <div className={v.seg} role="group" aria-label={t("v3d.view")}>
          {presets.map((p) => (
            <button key={p} type="button" className={cam.preset === p ? v.on : ""} aria-pressed={cam.preset === p} onClick={() => pick(p)}>{t(`v3d.cam.${p}`)}</button>
          ))}
        </div>
        <div className={v.chips} role="group" aria-label={t("v3d.time")}>
          {MOODS.map((m) => (
            <button key={m} type="button" className={mood === m ? v.on : ""} aria-pressed={mood === m} onClick={() => setMood(m)}>
              <i className={v[`dot_${m}`]} aria-hidden="true" />{t(`v3d.${m}`)}
            </button>
          ))}
        </div>
        <p className={v.fineDark}>{translate(common, L, "label.ai")}{unit.kind === "plot" ? ` ${translate(common, L, "label.indicative")}` : ""}</p>
      </div>
    </div>
  );
}
