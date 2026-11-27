"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { translate, type Locale } from "@/lib/i18n";
import { share } from "@/lib/i18n/dict/share";
import { studio } from "@/lib/i18n/dict/studio";
import type { Unit } from "@/lib/mock";
import { useApp } from "@/lib/store";
import { defaultDoc } from "@/lib/scene/templates";
import type { SceneDoc } from "@/lib/scene/types";
import type { CanvasApi, Framing } from "@/components/studio/SceneCanvas";
import { detectLowEnd } from "@/components/studio/render/light";
import { unitLabel } from "@/components/share/text";
import { getPoster, posterKey, setPoster } from "./poster";
import { moodHours, type TourBroker } from "./TourViewer";
import { TourLayer, type TourBus } from "./TourLayer";
import v from "./viewer.module.css";

const Stage = dynamic(() => import("./ViewerStage"), { ssr: false, loading: () => null });
const Tour = dynamic(() => import("./TourViewer").then((m) => m.TourViewer), { ssr: false, loading: () => null });
const NO_WALK = { stops: [], at: null, labelOf: () => "", onGo: () => {} };

/* one live preview at a time on the page (each is a WebGL context) */
let liveOwner: string | null = null;
const subs = new Set<() => void>();
const claim = (id: string | null) => { if (liveOwner !== id) { liveOwner = id; subs.forEach((f) => f()); } };
const useLiveOwner = () => useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, () => liveOwner, () => null);

/**
 * Unit Room 3D section: a card that is itself a live, slowly turning 3D preview of the unit
 * (Lite quality, only while on screen, one at a time), leading into the full-screen tour.
 * Keeps the view-tracking section id "3d".
 */
export function UnitViewer({ unit, L, broker, autoOpen }: { unit: Unit; L: Locale; broker: TourBroker; autoOpen?: boolean }) {
  const t = useCallback((k: string, vars?: Record<string, string | number>) => translate(share, L, k, vars), [L]);
  const saved = useApp((s) => s.scenes[unit.id]);
  const doc = useMemo<SceneDoc>(() => saved ?? defaultDoc(unit), [saved, unit]);
  const month = useMemo(() => new Date().getMonth(), []);
  const hours = useMemo(() => moodHours(unit, month), [unit, month]);
  const key = posterKey(unit.id, saved?.updatedAt ?? 0, doc.finish, hours.morning);
  const [still, setStill] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [lowEnd] = useState(() => detectLowEnd());
  const [shown, setShown] = useState(false);
  const boxRef = useRef<HTMLButtonElement>(null);
  const owner = useLiveOwner();
  const live = owner === unit.id && !open && !(lowEnd && still);

  useEffect(() => { setStill(getPoster(key)); }, [key]);
  useEffect(() => { if (autoOpen) setOpen(true); }, [autoOpen]);
  // the most visible card owns the live preview
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => {
      for (const e of es) {
        if (e.intersectionRatio >= 0.45) claim(unit.id);
        else if (liveOwner === unit.id && e.intersectionRatio < 0.15) claim(null);
      }
    }, { threshold: [0, 0.15, 0.45, 0.8] });
    io.observe(el);
    return () => { io.disconnect(); if (liveOwner === unit.id) claim(null); };
  }, [unit.id]);

  const onStill = useCallback((url: string) => { setPoster(key, url); setStill(url); }, [key]);
  const finishName = translate(studio, L, `fin.${doc.finish ?? "contemporary"}`);

  return (
    <div className={v.section} data-sec="3d" id={`v3d-${unit.id}`}>
      <button ref={boxRef} type="button" className={v.card} onClick={() => setOpen(true)} aria-label={t("tour.cta")}>
        <span className={v.backdrop} aria-hidden="true" />
        {still && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className={`${v.still} ${live && shown ? v.under : ""}`} src={still} alt={t("v3d.alt", { unit: unitLabel(unit, L) })} />
        )}
        {live && <LivePreview unit={unit} doc={doc} hour={hours.morning} month={month} onShown={() => setShown(true)} onStill={onStill} stopAfterStill={lowEnd} />}
        {!still && !shown && <span className={v.loadingDot} aria-hidden="true" />}
        <span className={v.badge}><i aria-hidden="true" />{t("tour.live")}</span>
        <span className={v.cardFoot}>
          <span className={v.cardText}>
            <b>{t("tour.cta")}</b>
            <small>{t("tour.ctaSub")}</small>
          </span>
          <span className={v.go} aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2.5l8.5 4.75v9.5L12 21.5l-8.5-4.75v-9.5zM12 12l8.5-4.75M12 12v9.5M12 12L3.5 7.25" /></svg>
          </span>
        </span>
      </button>
      <p className={v.fine}>{t("tour.artist")} · {t("v3d.finish", { name: finishName })}</p>
      {open && <Tour unit={unit} doc={doc} L={L} broker={broker} onClose={() => setOpen(false)} />}
    </div>
  );
}

/** Lite live canvas inside the card: hero framing, slow orbit, no interaction. Saves a still for next time. */
function LivePreview({ unit, doc, hour, month, onShown, onStill, stopAfterStill }: {
  unit: Unit; doc: SceneDoc; hour: number; month: number; onShown: () => void; onStill: (url: string) => void; stopAfterStill: boolean;
}) {
  const apiRef = useRef<CanvasApi | null>(null);
  const [framing, setFraming] = useState<Framing | null>(null);
  const cam = useMemo(() => ({ preset: "iso" as const, n: 0 }), []);
  const done = useRef(false);
  const bus = useRef<TourBus>({ lastTouch: -1e9, onIntro: () => {}, onFrame: () => {} });
  bus.current.onFrame = (n) => {
    if (n < 3 || done.current) return;
    done.current = true;
    onShown();
    // grab a still once the shadows have baked (used while scrolled away and on the next visit)
    setTimeout(() => {
      const c = apiRef.current?.capture();
      try { if (c) onStill(c.toDataURL("image/jpeg", 0.84)); } catch { /* tainted / lost context */ }
    }, stopAfterStill ? 600 : 1500);
  };
  const isReal = (f: Framing) => (unit.kind === "flat" ? f.subject.h < 2 : Array.isArray(f.lamps));
  const overlay = <TourLayer framing={framing} preset="iso" camN={0} intro={false} introSec={0} pins={[]} showPins={false} glideReq={null} bus={bus} setback={null} onPin={() => {}} />;
  return (
    <span className={v.live} aria-hidden="true">
      <Stage unit={unit} doc={doc} lite hour={hour} month={month} cam={cam} walk={NO_WALK} apiRef={apiRef} overlay={overlay}
        onFraming={(f) => { if (isReal(f)) setFraming(f); }} />
    </span>
  );
}
