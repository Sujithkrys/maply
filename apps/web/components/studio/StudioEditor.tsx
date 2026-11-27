"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { projectById, type Unit } from "@/lib/mock";
import { useApp } from "@/lib/store";
import { useT, formatNumber } from "@/lib/i18n";
import { common } from "@/lib/i18n/dict/common";
import { studio } from "@/lib/i18n/dict/studio";
import type { SceneDoc, SceneObject, Vec3 } from "@/lib/scene/types";
import { applyTemplate, newId, sceneInfo, templateById, templatesFor, type TemplateId } from "@/lib/scene/templates";
import { libById } from "@/lib/scene/library";
import { applyOps, findFreeSpot, parseCommand, type SceneOp } from "@/lib/scene/ai";
import { duskHour, hourLabel, sunAt, sunDir, type SunState } from "@/lib/scene/sun";
import { plotEnvelope, templateFit, type TemplateFit } from "@/lib/scene/bylaws";
import { firstStop, walkStops, wallClashes, type WalkStop } from "@/lib/scene/fit";
import type { CamPreset, CanvasApi, PathKind } from "./SceneCanvas";
import { STILL_SIZE, composePng, downloadUrl, jpegUnder, pickVideoMime, pngBlob, recordSceneVideo, stillRenderSize, type ExportMeta, type StillFormat, type VideoAspect, type VideoJob, type VideoResult } from "./exporters";
import { UiIcon } from "./icons";
import { LibraryPanel, TemplatesPanel } from "./LeftPanels";
import { InspectorPanel, MaterialsPanel } from "./RightPanels";
import { StartCard } from "./StartCard";
import styles from "./studio.module.css";

const SceneCanvas = dynamic(() => import("./SceneCanvas"), {
  ssr: false,
  loading: () => <div className={styles.canvasLoading}><div className="skeleton" style={{ width: 160, height: 12 }} /></div>,
});

interface Hist { past: SceneDoc[]; present: SceneDoc; future: SceneDoc[] }
const LIMIT = 80;
type Tab = "library" | "templates" | "inspect" | "materials";

export function unitTitle(unit: Unit, t: (k: string) => string) {
  return unit.kind === "plot" ? `${t("unit.plot")} ${unit.no}` : `${t("unit.flat")} ${unit.no} · ${unit.flatType}`;
}

export function StudioEditor({ unit }: { unit: Unit }) {
  const saved = useApp((s) => s.scenes[unit.id]);
  if (!saved) return <StartCard unit={unit} />;
  return <Editor unit={unit} initial={saved} />;
}

function Editor({ unit, initial }: { unit: Unit; initial: SceneDoc }) {
  const t = useT(studio);
  const tc = useT(common);
  const locale = useApp((s) => s.locale);
  const credits = useApp((s) => s.credits);
  const saveScene = useApp((s) => s.saveScene);
  const spend = useApp((s) => s.spend);
  const project = projectById(unit.projectId)!;

  const [h, setH] = useState<Hist>({ past: [], present: initial, future: [] });
  const doc = h.present;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<"translate" | "rotate">("translate");
  const [showGrid, setShowGrid] = useState(false);
  const [showCompass, setShowCompass] = useState(true);
  const [dollhouse, setDollhouse] = useState(unit.kind === "flat");
  const [cam, setCam] = useState<{ preset: CamPreset; n: number }>({ preset: "iso", n: 0 });
  const [tab, setTab] = useState<Tab>("library");
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [flash, setFlash] = useState(false);
  const [aiText, setAiText] = useState("");
  const [aiOps, setAiOps] = useState<SceneOp[] | null>(null);
  const [aiMsg, setAiMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const apiRef = useRef<CanvasApi | null>(null);
  const compassRef = useRef<HTMLDivElement | null>(null);
  const info = useMemo(() => sceneInfo(unit, doc.template), [unit, doc.template]);
  const user = useApp((s) => s.user);
  const branding = useApp((s) => s.branding);
  const reraOk = !!project.rera?.trim();

  /* lite mode: auto on low-end devices, user can override (remembered per browser) */
  const [lite, setLite] = useState(() => {
    try { const v = localStorage.getItem(LITE_KEY); if (v === "1" || v === "0") return v === "1"; } catch { /* storage blocked */ }
    return detectLowEnd();
  });
  const toggleLite = () => setLite((v) => { try { localStorage.setItem(LITE_KEY, v ? "0" : "1"); } catch { /* ignore */ } return !v; });

  /* sun and time of day */
  // default to the "hero light": the daytime hour that puts the most sun on the front facade
  const [sun, setSun] = useState<SunState>(() => ({ hour: heroHour(unit, project.lat, project.lng, new Date().getMonth()), month: new Date().getMonth() }));
  const [sunOpen, setSunOpen] = useState(false);
  const sunPos = useMemo(() => sunAt(project.lat, project.lng, sun), [project.lat, project.lng, sun]);
  const sunProps = useMemo(() => ({ dir: sunDir(unit, sunPos), alt: sunPos.altDeg }), [unit, sunPos]);
  const dusk = useMemo(() => duskHour(project.lat, project.lng, sun.month), [project.lat, project.lng, sun.month]);

  /* setback envelope (plots) */
  const envelope = useMemo(() => (unit.kind === "plot" ? plotEnvelope(unit, project) : null), [unit, project]);
  const [showEnv, setShowEnv] = useState(true);
  const fits = useMemo(() => {
    const out: Partial<Record<TemplateId, TemplateFit | null>> = {};
    if (envelope) for (const tp of templatesFor("plot")) out[tp.id] = templateFit(unit, envelope, tp.id);
    return out;
  }, [unit, envelope]);
  const curFit = fits[doc.template as TemplateId] ?? null;

  /* flats: walk-through + furniture fit */
  const stops = useMemo(() => walkStops(unit), [unit]);
  const [walkAt, setWalkAt] = useState<WalkStop | null>(null);
  const clashIds = useMemo(() => wallClashes(unit, doc.objects), [unit, doc.objects]);
  const roomLabel = useCallback((st: WalkStop) => {
    if (st.label === "Master bed") return t("room.master");
    const m = st.label.match(/(\d+)$/);
    if (st.kind === "bedroom" && m) return t("room.bedroomN", { n: m[1] });
    return t(`room.${st.kind}`);
  }, [t]);
  const goWalk = useCallback((st: WalkStop) => { setWalkAt(st); setCam((c) => ({ preset: "walk", n: c.n + 1 })); }, []);

  /* video */
  const videoFmt = useMemo(() => pickVideoMime(), []);
  const [videoOpen, setVideoOpen] = useState(false);
  const [vAspect, setVAspect] = useState<VideoAspect>("9:16");
  const [vPath, setVPath] = useState<PathKind>(unit.kind === "plot" ? "flyin" : "orbit");
  const [vProgress, setVProgress] = useState<number | null>(null);
  const [vResult, setVResult] = useState<VideoResult | null>(null);
  const vJob = useRef<VideoJob | null>(null);
  const vHost = useRef<HTMLDivElement | null>(null);
  useEffect(() => () => { vJob.current?.cancel(); }, []);
  useEffect(() => () => { if (vResult) URL.revokeObjectURL(vResult.url); }, [vResult]);

  /* Render HD stills */
  const [hdOpen, setHdOpen] = useState(false);
  const [hdFmt, setHdFmt] = useState<StillFormat>("card");
  const [hdProg, setHdProg] = useState<number | null>(null);
  const [hdErr, setHdErr] = useState(false);
  const [hdRes, setHdRes] = useState<{ url: string; jpg: Blob | null; jpgUrl: string; w: number; h: number } | null>(null);
  const hdSig = useRef<{ cancelled: boolean } | null>(null);
  useEffect(() => () => { if (hdRes) { URL.revokeObjectURL(hdRes.url); if (hdRes.jpgUrl) URL.revokeObjectURL(hdRes.jpgUrl); } }, [hdRes]);
  useEffect(() => () => { if (hdSig.current) hdSig.current.cancelled = true; }, []);

  /* voice */
  const [listening, setListening] = useState(false);
  const [micOk] = useState(() => typeof window !== "undefined" && !!speechCtor());
  const recRef = useRef<SpeechRec | null>(null);
  const [aiConfirm, setAiConfirm] = useState<SceneOp[] | null>(null);
  const aiInputRef = useRef<HTMLInputElement | null>(null);

  const commit = useCallback((next: SceneDoc | ((d: SceneDoc) => SceneDoc)) => {
    setH((cur) => {
      const n = typeof next === "function" ? next(cur.present) : next;
      if (n === cur.present) return cur;
      return { past: [...cur.past, cur.present].slice(-LIMIT), present: n, future: [] };
    });
  }, []);
  const undo = useCallback(() => setH((c) => (c.past.length ? { past: c.past.slice(0, -1), present: c.past[c.past.length - 1], future: [c.present, ...c.future] } : c)), []);
  const redo = useCallback(() => setH((c) => (c.future.length ? { past: [...c.past, c.present], present: c.future[0], future: c.future.slice(1) } : c)), []);

  // debounced autosave
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const id = setTimeout(() => { saveScene(unit.id, doc); setSavedAt(Date.now()); }, 700);
    return () => clearTimeout(id);
  }, [doc, unit.id, saveScene]);

  const selected = doc.objects.find((o) => o.id === selectedId) ?? null;
  const updateObj = useCallback((id: string, patch: Partial<SceneObject>) => {
    commit((d) => ({ ...d, objects: d.objects.map((o) => (o.id === id ? { ...o, ...patch } : o)) }));
  }, [commit]);
  const onTransform = useCallback((id: string, position: Vec3, rotationY: number) => updateObj(id, { position, rotationY }), [updateObj]);
  const removeObj = useCallback((id: string) => {
    commit((d) => ({ ...d, objects: d.objects.filter((o) => o.id !== id || o.locked) }));
    setSelectedId(null);
  }, [commit]);
  const duplicate = useCallback((id: string) => {
    const o = doc.objects.find((x) => x.id === id);
    if (!o) return;
    const [x, z] = findFreeSpot(doc.objects, o.kind, [o.position[0] + 0.8, o.position[2]], info);
    const copy: SceneObject = { ...o, id: newId(), position: [x, 0, z], locked: false };
    commit((d) => ({ ...d, objects: [...d.objects, copy] }));
    setSelectedId(copy.id);
  }, [doc.objects, info, commit]);
  const addItem = useCallback((kind: string) => {
    const tgt = apiRef.current?.getTarget() ?? [0, 0];
    const item = libById(kind);
    const near: [number, number] = info.kind === "plot" && !item?.outdoor ? (info.anchors.entry ?? tgt) : tgt;
    const [x, z] = findFreeSpot(doc.objects, kind, near, info);
    const o: SceneObject = { id: newId(), kind, position: [x, 0, z], rotationY: 0, scale: 1 };
    commit((d) => ({ ...d, objects: [...d.objects, o] }));
    setSelectedId(o.id);
    setTab("inspect");
  }, [doc.objects, info, commit]);
  // switching template keeps the chosen finish pack and per-slot overrides
  const setTemplate = (id: TemplateId) => {
    commit((d) => { const n = applyTemplate(unit, d, id); return { ...n, finish: d.finish ?? n.finish, slots: d.slots ?? n.slots }; });
    setSelectedId(null);
  };

  // keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable)) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
      if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); return; }
      if (mod && e.key.toLowerCase() === "d" && selectedId) { e.preventDefault(); duplicate(selectedId); return; }
      if (mod) return;
      if (e.key === "w" || e.key === "W") setMode("translate");
      else if (e.key === "e" || e.key === "E") setMode("rotate");
      else if ((e.key === "Delete" || e.key === "Backspace") && selectedId) { e.preventDefault(); removeObj(selectedId); }
      else if (e.key === "Escape") setSelectedId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo, duplicate, removeObj, selectedId]);

  const onSelect = useCallback((id: string | null) => { setSelectedId(id); if (id) setTab("inspect"); }, []);

  const saveNow = () => { saveScene(unit.id, doc); setSavedAt(Date.now()); setFlash(true); setTimeout(() => setFlash(false), 1400); };

  const meta = (): ExportMeta => {
    const name = user?.name || t("exp.broker");
    const phone = branding.whatsapp || user?.phone || "";
    return {
      title: `${project.name} · ${unitTitle(unit, tc)}`,
      place: `${project.locality}, ${project.city}`,
      reraLine: t("exp.rera", { rera: project.rera, site: project.reraSite }),
      approvalLine: t("exp.approval", { approval: project.approval }),
      agentLine: user?.reraAgentNo ? t("exp.agent", { name, no: user.reraAgentNo }) : name,
      brokerName: name, brokerPhone: phone, agency: user?.agency ?? "",
      logoText: branding.logoText || name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase(),
      brandColor: branding.color || "#0F766E",
      aiLabel: tc("label.ai"),
      indicativeLabel: unit.kind === "plot" ? tc("label.indicative") : undefined,
      endTitle: t("exp.end"),
    };
  };

  const exportPng = () => {
    if (!reraOk) return;
    setSelectedId(null);
    setTimeout(() => {
      const src = apiRef.current?.capture();
      if (!src) return;
      const out = composePng(src, meta());
      downloadUrl(out.toDataURL("image/png"), `maply-${unit.id.replace(":", "-")}-3d.png`);
    }, 120);
  };

  const renderHd = async () => {
    const api = apiRef.current;
    if (!api || !reraOk || hdProg !== null) return;
    setSelectedId(null);
    setSunOpen(false);
    setHdErr(false);
    setHdRes(null);
    const m = meta();
    const low = detectLowEnd();
    const size = stillRenderSize(hdFmt, m, low ? 0.6 : 1);
    const sig = { cancelled: false };
    hdSig.current = sig;
    setHdProg(0);
    try {
      // dev hook for review renders on software GL: window.__maplyHdFrames = 4
      const devFrames = (window as unknown as { __maplyHdFrames?: number }).__maplyHdFrames;
      const src = await api.renderHD({ ...size, frames: devFrames || (low ? 16 : 32), onProgress: (p) => setHdProg(p), signal: sig });
      if (!src) { if (!sig.cancelled) setHdErr(true); return; }
      const out = composePng(src, m);
      const png = await pngBlob(out);
      const jpg = await jpegUnder(out, STILL_SIZE[hdFmt].wa);
      if (!png) { setHdErr(true); return; }
      setHdRes({ url: URL.createObjectURL(png), jpg, jpgUrl: jpg ? URL.createObjectURL(jpg) : "", w: out.width, h: out.height });
    } catch (e) {
      console.error(e);
      setHdErr(true);
    } finally {
      hdSig.current = null;
      setHdProg(null);
    }
  };
  const cancelHd = () => { if (hdSig.current) hdSig.current.cancelled = true; };
  const closeHd = () => { cancelHd(); setHdOpen(false); };
  const fileBase = `maply-${unit.id.replace(":", "-")}-${hdFmt}`;
  const shareHd = async () => {
    if (!hdRes?.jpg) return;
    const file = new File([hdRes.jpg], `${fileBase}.jpg`, { type: "image/jpeg" });
    const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
    if (nav.canShare?.({ files: [file] })) { try { await nav.share({ files: [file], title: meta().title }); } catch { /* user cancelled */ } }
    else downloadUrl(hdRes.jpgUrl, `${fileBase}.jpg`);
  };

  const startVideo = () => {
    const api = apiRef.current;
    if (!api || !reraOk) return;
    setSelectedId(null);
    setSunOpen(false);
    if (vResult) { URL.revokeObjectURL(vResult.url); setVResult(null); }
    setVProgress(0);
    vJob.current = recordSceneVideo(api, {
      kind: vPath, aspect: vAspect, meta: meta(),
      preview: (c) => { const h = vHost.current; if (h) { h.innerHTML = ""; c.className = styles.vCanvas; h.appendChild(c); } },
      onProgress: (p) => setVProgress(p),
      onDone: (r) => { vJob.current = null; setVProgress(null); if (r) setVResult(r); },
    });
    if (!vJob.current) setVProgress(null);
  };
  const cancelVideo = () => { vJob.current?.cancel(); vJob.current = null; setVProgress(null); };
  const closeVideo = () => { cancelVideo(); setVideoOpen(false); };

  const applyAi = (ops: SceneOp[]) => {
    if (!spend(1, "service:ai-edit")) { setAiMsg({ kind: "err", text: t("ai.short") }); return; }
    const tgt = apiRef.current?.getTarget() ?? [0, 0];
    commit((d) => applyOps(d, ops, info, tgt));
    setAiMsg({ kind: "ok", text: t("ai.applied", { n: ops.length }) });
    setAiText("");
  };
  const runAi = (raw?: string) => {
    const text = (raw ?? aiText).trim();
    if (!text) return;
    const ops = parseCommand(text);
    setAiOps(ops);
    if (!ops.length) { setAiOpen(true); setAiMsg({ kind: "err", text: t("ai.none") }); return; }
    let ok = false;
    try { ok = localStorage.getItem(AI_OK_KEY) === "1"; } catch { /* ignore */ }
    if (!ok) { setAiConfirm(ops); setAiMsg(null); return; }
    setAiOpen(true);
    applyAi(ops);
  };
  const confirmAi = () => {
    if (!aiConfirm) return;
    try { localStorage.setItem(AI_OK_KEY, "1"); } catch { /* ignore */ }
    const ops = aiConfirm;
    setAiConfirm(null);
    setAiOpen(true);
    applyAi(ops);
  };

  const toggleMic = () => {
    if (listening) { recRef.current?.stop(); return; }
    const Ctor = speechCtor();
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = locale === "te" ? "te-IN" : locale === "hi" ? "hi-IN" : "en-IN";
    r.interimResults = true;
    r.continuous = false;
    r.onresult = (e) => {
      let txt = "";
      for (let i = 0; i < e.results.length; i++) txt += e.results[i][0].transcript;
      setAiText(txt);
    };
    r.onerror = (e) => { setListening(false); if (e.error !== "aborted" && e.error !== "no-speech") setAiMsg({ kind: "err", text: t("ai.micErr") }); };
    r.onend = () => { setListening(false); aiInputRef.current?.focus(); };
    recRef.current = r;
    setAiMsg(null);
    setListening(true);
    try { r.start(); } catch { setListening(false); }
  };
  useEffect(() => () => recRef.current?.abort(), []);

  const chips = useMemo(() => [1, 2, 3, 4, 5, 6].map((i) => t(`chip.${unit.kind}.${i}`)), [t, unit.kind]);

  const time = savedAt ? new Date(savedAt).toLocaleTimeString(locale === "en" ? "en-IN" : locale, { hour: "2-digit", minute: "2-digit" }) : null;
  const camBtns: CamPreset[] = unit.kind === "flat" ? ["iso", "top", "front", "orbit", "walk"] : ["iso", "top", "front", "orbit"];
  const pickCam = (c: CamPreset) => {
    if (c === "walk" && !walkAt) setWalkAt(firstStop(unit, stops));
    setCam((s) => ({ preset: c, n: s.n + 1 }));
  };
  const walking = cam.preset === "walk";
  const recording = vProgress !== null;
  const monthFmt = new Intl.DateTimeFormat(locale === "en" ? "en-IN" : locale, { month: "short" });
  const dir8 = DIR8[Math.round(sunPos.azDeg / 45) % 8];
  const sunUp = sunPos.altDeg > 0;
  const facingBearing = { N: 0, E: 90, S: 180, W: 270 }[unit.facing[0]];
  const sunOnFront = sunUp && Math.abs(((sunPos.azDeg - facingBearing + 540) % 360) - 180) < 60;
  const presets: { id: string; hour: number }[] = [{ id: "7", hour: 7 }, { id: "12", hour: 12 }, { id: "17", hour: 17 }, { id: "dusk", hour: dusk }];

  const left = (
    <>
      <section className={`${styles.section} ${tab === "templates" ? styles.tabOn : ""}`} data-tab="templates">
        <h2 className={styles.secHead}><span className="mono-label">{t("panel.templates")}</span></h2>
        <TemplatesPanel unit={unit} active={doc.template} onPick={setTemplate} templates={templatesFor(unit.kind)} fits={fits} />
      </section>
      <section className={`${styles.section} ${styles.grow} ${tab === "library" ? styles.tabOn : ""}`} data-tab="library">
        <h2 className={styles.secHead}><span className="mono-label">{t("panel.library")}</span></h2>
        <LibraryPanel kind={unit.kind} onAdd={addItem} />
      </section>
    </>
  );

  return (
    <div className={styles.editor}>
      <header className={styles.head}>
        <Link href="/app/studio" className={`btn btn-ghost btn-sm ${styles.backBtn}`}><UiIcon name="back" />{t("back")}</Link>
        <div className={styles.headTitle}>
          <b>{unitTitle(unit, tc)}</b>
          <span className={styles.headSub}>{project.name} · <span className="mono">RERA {project.rera}</span></span>
        </div>
        <div className={styles.headRight}>
          <span className={`caption ${styles.autosave}`} aria-live="polite">{time ? t("tb.autosaved", { time }) : tc(unit.kind === "plot" ? "service.studio3d" : "service.interior3d")}</span>
          <span className="cr" title={tc("credits.n", { n: credits })}>◆ {formatNumber(credits, locale)}</span>
          <button className="btn btn-outline btn-sm" onClick={saveNow}><UiIcon name={flash ? "check" : "save"} /><span className={styles.hideSm}>{flash ? t("tb.saved") : t("tb.save")}</span></button>
          {videoFmt && <button className="btn btn-outline btn-sm" onClick={() => setVideoOpen(true)} disabled={!reraOk} title={t("vid.title")}><UiIcon name="video" /><span className={styles.hideSm}>{t("tb.video")}</span></button>}
          <button className="btn btn-primary btn-sm" onClick={() => setHdOpen(true)} disabled={!reraOk} title={t("tb.renderHint")} aria-label={t("tb.render")}><UiIcon name="image" /><span className={styles.hideSm}>{t("tb.render")}</span></button>
        </div>
      </header>
      {!reraOk && <div className={styles.reraBanner} role="alert"><UiIcon name="warn" size={15} />{t("rera.missing")}</div>}

      <div className={styles.body}>
        <aside className={`${styles.left} ${styles.panel}`}>{left}</aside>

        <div className={styles.stage}>
          <div className={styles.canvasWrap}>
            <SceneCanvas
              unit={unit} doc={doc} selectedId={selectedId} mode={mode} showGrid={showGrid} dollhouse={dollhouse && !walking} cam={cam}
              lite={lite} recording={recording} sun={sunProps} envelope={showEnv ? envelope : null}
              walk={{ stops, at: walkAt, labelOf: roomLabel, onGo: goWalk }} clashIds={clashIds}
              onSelect={onSelect} onTransform={onTransform} apiRef={apiRef} compassRef={compassRef}
            />
          </div>

          <div className={styles.toolbar} role="toolbar">
            <div className={styles.tgroup}>
              <button className={styles.tbtn} onClick={undo} disabled={!h.past.length} title={t("tb.undo")} aria-label={t("tb.undo")}><UiIcon name="undo" /></button>
              <button className={styles.tbtn} onClick={redo} disabled={!h.future.length} title={t("tb.redo")} aria-label={t("tb.redo")}><UiIcon name="redo" /></button>
            </div>
            <div className={styles.tgroup}>
              <button className={`${styles.tbtn} ${mode === "translate" ? styles.ton : ""}`} onClick={() => setMode("translate")} title={t("tb.move")} aria-label={t("tb.move")} aria-pressed={mode === "translate"}><UiIcon name="move" /></button>
              <button className={`${styles.tbtn} ${mode === "rotate" ? styles.ton : ""}`} onClick={() => setMode("rotate")} title={t("tb.rotate")} aria-label={t("tb.rotate")} aria-pressed={mode === "rotate"}><UiIcon name="rotate" /></button>
            </div>
            <div className={styles.tgroup} aria-label={t("tb.cam")}>
              {camBtns.map((c) => (
                <button key={c} className={`${styles.tbtn} ${styles.ttext} ${cam.preset === c ? styles.ton : ""}`} onClick={() => pickCam(c)} aria-pressed={cam.preset === c}>{c === "walk" && <UiIcon name="walk" />}{t(`tb.cam.${c}`)}</button>
              ))}
            </div>
            <div className={styles.tgroup}>
              <button className={`${styles.tbtn} ${showGrid ? styles.ton : ""}`} onClick={() => setShowGrid((v) => !v)} title={t("tb.grid")} aria-label={t("tb.grid")} aria-pressed={showGrid}><UiIcon name="grid" /></button>
              <button className={`${styles.tbtn} ${showCompass ? styles.ton : ""}`} onClick={() => setShowCompass((v) => !v)} title={t("tb.compass")} aria-label={t("tb.compass")} aria-pressed={showCompass}><UiIcon name="compass" /></button>
              {unit.kind === "flat" && (
                <button className={`${styles.tbtn} ${styles.ttext} ${dollhouse ? styles.ton : ""}`} onClick={() => setDollhouse((v) => !v)} aria-pressed={dollhouse} disabled={walking}><UiIcon name="dollhouse" /><span>{t("tb.dollhouse")}</span></button>
              )}
              {envelope && (
                <button className={`${styles.tbtn} ${styles.ttext} ${showEnv ? styles.ton : ""}`} onClick={() => setShowEnv((v) => !v)} aria-pressed={showEnv} title={t("env.title")}><UiIcon name="envelope" /><span>{t("tb.setbacks")}</span></button>
              )}
            </div>
            <div className={styles.tgroup}>
              <button className={`${styles.tbtn} ${styles.ttext} ${sunOpen ? styles.ton : ""}`} onClick={() => setSunOpen((v) => !v)} aria-pressed={sunOpen} aria-expanded={sunOpen} title={t("sun.title")}><UiIcon name="sun" /><span>{hourLabel(sun.hour)}</span></button>
              <button className={`${styles.tbtn} ${styles.ttext} ${lite ? styles.ton : ""}`} onClick={toggleLite} aria-pressed={lite} title={t("tb.liteHint")}><UiIcon name="bolt" /><span>{t("tb.lite")}</span></button>
            </div>
          </div>

          <div className={styles.compass} style={{ display: showCompass ? undefined : "none" }} aria-label={t("tb.compass")}>
            <div ref={compassRef} className={styles.compassNeedle}>
              <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
                <path d="M20 5l5 15h-10z" fill="var(--danger)" />
                <path d="M20 35l-5-15h10z" fill="var(--text-4)" />
              </svg>
              <span>{t("compass.n")}</span>
            </div>
          </div>

          {sunOpen && (
            <div className={styles.sunPanel} role="dialog" aria-label={t("sun.title")}>
              <div className={styles.sunHead}>
                <span className="mono-label">{t("sun.title")}</span>
                <button type="button" className={styles.aiClose} onClick={() => setSunOpen(false)} aria-label={t("close")}><UiIcon name="close" size={14} /></button>
              </div>
              <div className={styles.sunRead}>
                <b className="mono">{hourLabel(sun.hour)}</b>
                <span>{sunUp ? t("sun.readout", { dir: t(`dir.${dir8}`), alt: Math.round(sunPos.altDeg) }) : t("sun.down")}</span>
              </div>
              <input className={styles.sunRange} type="range" min={6} max={19} step={0.25} value={sun.hour} onChange={(e) => setSun((s) => ({ ...s, hour: +e.target.value }))} aria-label={t("sun.time")} />
              <div className={styles.sunScale} aria-hidden="true"><span>6:00</span><span>12:00</span><span>19:00</span></div>
              <div className={styles.sunPresets}>
                {presets.map((pr) => (
                  <button key={pr.id} type="button" className={`${styles.cat} ${Math.abs(sun.hour - pr.hour) < 0.01 ? styles.catOn : ""}`} onClick={() => setSun((s) => ({ ...s, hour: pr.hour }))}>{t(`sun.p.${pr.id}`)}</button>
                ))}
              </div>
              <label className={styles.sunMonth}>
                <span className="mono-label">{t("sun.month")}</span>
                <select value={sun.month} onChange={(e) => setSun((s) => ({ ...s, month: +e.target.value }))}>
                  {Array.from({ length: 12 }, (_, m) => <option key={m} value={m}>{monthFmt.format(new Date(2026, m, 15))}</option>)}
                </select>
              </label>
              {unit.kind === "plot" && sunOnFront && <p className={styles.sunFront}><UiIcon name="sun" size={13} />{t("sun.front", { facing: tc(`facing.${unit.facing[0]}`) })}</p>}
              <p className="caption">{t("sun.note", { place: project.locality })}</p>
            </div>
          )}

          {walking && (
            <div className={styles.walkHint} role="status">
              <b>{walkAt ? roomLabel(walkAt) : ""}</b>
              <span>{t("walk.hint")}</span>
            </div>
          )}

          {lite && <span className={styles.liteTag}>{t("tb.liteOn")}</span>}

          <div className={styles.labels}>
            {clashIds.size > 0 && !recording && (
              <button type="button" className={styles.warnPill} onClick={() => { const id = [...clashIds][0]; setSelectedId(id); setTab("inspect"); }}>
                <UiIcon name="warn" size={13} />{t("fit.walls", { n: clashIds.size })}
              </button>
            )}
            {envelope && showEnv && (
              <span className={styles.envStrip}>
                <b>{t("env.strip", { f: envelope.front, r: envelope.rear, s: Math.max(envelope.left, envelope.right), floors: envelope.maxFloors <= 1 ? "G" : `G+${envelope.maxFloors - 1}`, h: envelope.maxHeight, far: envelope.far, auth: envelope.authority })}</b>
                {curFit && <i className={curFit.fits ? styles.envOk : styles.envBad}>{curFit.fits ? t("env.fitOk", { far: curFit.farUsed.toFixed(2) }) : t("env.fitBad", { issues: curFit.issues.map((i) => t(`fit.issue.${i}`)).join(", ") })}</i>}
                <small>{t("env.note", { date: envelope.asOf })}</small>
              </span>
            )}
            <span>{tc("label.ai")}</span>
            {unit.kind === "plot" && <span>{tc("label.indicative")}</span>}
          </div>

          <form className={styles.ai} onSubmit={(e) => { e.preventDefault(); runAi(); }}>
            {aiOpen && aiOps && (
              <div className={styles.aiPreview}>
                <div className={styles.aiPreviewHead}>
                  <span className="mono-label">{t("ai.preview")}</span>
                  <button type="button" className={styles.aiClose} onClick={() => setAiOpen(false)} aria-label={t("close")}><UiIcon name="chev" size={14} /></button>
                </div>
                <pre className={styles.aiJson}>{JSON.stringify({ ops: aiOps }, null, 2)}</pre>
                <p className={styles.aiNote}>{t("ai.note")}</p>
              </div>
            )}
            {aiConfirm && (
              <div className={styles.aiConfirm} role="dialog" aria-label={t("ai.confirmTitle")}>
                <div>
                  <b>{t("ai.confirmTitle")}</b>
                  <span>{t("ai.confirmBody", { n: aiConfirm.length, before: formatNumber(credits, locale), after: formatNumber(Math.max(0, credits - 1), locale) })}</span>
                </div>
                <div className={styles.aiConfirmBtns}>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAiConfirm(null)}>{t("cancel")}</button>
                  <button type="button" className="btn btn-primary btn-sm" onClick={confirmAi} disabled={credits < 1}>{t("ai.confirm")}</button>
                </div>
              </div>
            )}
            {aiMsg && <div className={`${styles.aiMsg} ${aiMsg.kind === "err" ? styles.aiErr : ""}`} role="status">{aiMsg.text}{aiOps && aiOps.length > 0 && !aiOpen && <button type="button" className={styles.aiLink} onClick={() => setAiOpen(true)}>{t("ai.preview")}</button>}</div>}
            {!aiText && !aiConfirm && !recording && (
              <div className={styles.chips} role="list" aria-label={t("ai.chips")}>
                {chips.map((c) => (
                  <button key={c} type="button" role="listitem" className={styles.chip} onClick={() => { setAiText(c); aiInputRef.current?.focus(); }}>{c}</button>
                ))}
              </div>
            )}
            <div className={`${styles.aiBar} ${listening ? styles.aiListening : ""}`}>
              <span className={styles.aiIcon}><UiIcon name="spark" /></span>
              <label className="sr-only" htmlFor="ai-cmd">{t("ai.label")}</label>
              <input id="ai-cmd" ref={aiInputRef} className={styles.aiInput} value={aiText} onChange={(e) => setAiText(e.target.value)} placeholder={listening ? t("ai.listening") : t("ai.placeholder")} autoComplete="off" />
              {micOk && (
                <button type="button" className={`${styles.micBtn} ${listening ? styles.micOn : ""}`} onClick={toggleMic} aria-pressed={listening} aria-label={listening ? t("ai.micStop") : t("ai.mic")} title={listening ? t("ai.micStop") : t("ai.mic")}>
                  <UiIcon name="mic" />
                </button>
              )}
              <span className={`cr ${styles.hideSm}`}>{t("ai.cost")}</span>
              <button className="btn btn-primary btn-sm" type="submit" disabled={!aiText.trim()}>{t("ai.run")}</button>
            </div>
          </form>
        </div>

        <aside className={`${styles.right} ${styles.panel}`}>
          <section className={`${styles.section} ${tab === "inspect" ? styles.tabOn : ""}`} data-tab="inspect">
            <h2 className={styles.secHead}><span className="mono-label">{t("insp.title")}</span><span className="caption">{t("hud.objects", { n: doc.objects.length })}</span></h2>
            <InspectorPanel obj={selected} clash={!!selected && clashIds.has(selected.id)} onChange={updateObj} onDelete={removeObj} onDuplicate={duplicate} />
          </section>
          <section className={`${styles.section} ${tab === "materials" ? styles.tabOn : ""}`} data-tab="materials">
            <h2 className={styles.secHead}><span className="mono-label">{t("mat.title")}</span></h2>
            <MaterialsPanel
              kind={unit.kind} doc={doc}
              onFinish={(id) => commit((d) => ({ ...d, finish: id, slots: undefined, materials: { ...templateById(d.template).materials } }))}
              onSlot={(slot, id) => commit((d) => {
                const slots = { ...(d.slots ?? {}) };
                if (id) slots[slot] = id; else delete slots[slot];
                return { ...d, slots: Object.keys(slots).length ? slots : undefined };
              })}
            />
          </section>
        </aside>

        <nav className={styles.mtabs} aria-label="Studio panels">
          {(["library", "templates", "inspect", "materials"] as Tab[]).map((k) => (
            <button key={k} className={tab === k ? styles.mtabOn : ""} onClick={() => setTab(k)} aria-pressed={tab === k}>{t(`tab.${k}`)}</button>
          ))}
        </nav>
      </div>

      {hdOpen && (
        <div className={styles.vBackdrop} onClick={(e) => { if (e.target === e.currentTarget && hdProg === null) closeHd(); }}>
          <div className={styles.vSheet} role="dialog" aria-modal="true" aria-labelledby="hd-title">
            <div className={styles.vHead}>
              <div>
                <span className="mono-label">{t("hd.eyebrow")}</span>
                <h2 id="hd-title" className={styles.vTitle}>{t("hd.title")}</h2>
              </div>
              <button type="button" className={styles.aiClose} onClick={closeHd} aria-label={t("close")}><UiIcon name="close" /></button>
            </div>
            {hdProg === null && !hdRes && (
              <>
                <div className={styles.vOpts}>
                  <span className="mono-label">{t("hd.format")}</span>
                  <div className={`${styles.vSeg} ${styles.hdSeg}`}>
                    {(["card", "story", "landscape"] as StillFormat[]).map((f) => (
                      <button key={f} type="button" className={hdFmt === f ? styles.vSegOn : ""} onClick={() => setHdFmt(f)} aria-pressed={hdFmt === f}>
                        <i className={styles.hdRatio} style={{ width: f === "landscape" ? 15 : f === "card" ? 10 : 8, height: f === "landscape" ? 10 : f === "card" ? 12.5 : 14 }} aria-hidden="true" />
                        {t(f === "card" ? "hd.card" : f === "story" ? "hd.story" : "hd.land")}
                      </button>
                    ))}
                  </div>
                </div>
                <p className={styles.vNote}>{t("hd.note", { w: STILL_SIZE[hdFmt].w, h: STILL_SIZE[hdFmt].h })}</p>
                {hdErr && <p className={styles.hdErr} role="alert">{t("hd.fail")}</p>}
                <button type="button" className="btn btn-primary" onClick={renderHd}><UiIcon name="image" />{t("hd.go")}</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={exportPng}><UiIcon name="download" />{t("hd.quick")}</button>
              </>
            )}
            {hdProg !== null && (
              <div className={styles.vProg} role="status">
                <div className={styles.vBar}><i style={{ width: `${Math.round(hdProg * 100)}%` }} /></div>
                <div className={styles.vProgRow}>
                  <span className="caption">{t("hd.rendering", { p: Math.round(hdProg * 100) })}</span>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={cancelHd}>{t("cancel")}</button>
                </div>
              </div>
            )}
            {hdRes && hdProg === null && (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className={styles.hdShot} src={hdRes.jpgUrl || hdRes.url} alt={meta().title} data-hd-png={hdRes.url} />
                <p className="caption">{t("hd.done", { w: hdRes.w, h: hdRes.h })}</p>
                <div className={styles.hdLinks}>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => { URL.revokeObjectURL(hdRes.url); if (hdRes.jpgUrl) URL.revokeObjectURL(hdRes.jpgUrl); setHdRes(null); }}>{t("hd.again")}</button>
                  {hdRes.jpg && <button type="button" className="btn btn-outline btn-sm" onClick={shareHd}><UiIcon name="image" />{t("hd.share")}</button>}
                  {hdRes.jpg && <button type="button" className="btn btn-outline btn-sm" onClick={() => downloadUrl(hdRes.jpgUrl, `${fileBase}-whatsapp.jpg`)}><UiIcon name="download" />{t("hd.wa", { kb: Math.round(hdRes.jpg.size / 1024) })}</button>}
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => downloadUrl(hdRes.url, `${fileBase}.png`)}><UiIcon name="download" />{t("hd.png")}</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {videoOpen && (
        <div className={styles.vBackdrop} onClick={(e) => { if (e.target === e.currentTarget && !recording) closeVideo(); }}>
          <div className={styles.vSheet} role="dialog" aria-modal="true" aria-labelledby="vid-title">
            <div className={styles.vHead}>
              <div>
                <span className="mono-label">{t("vid.eyebrow")}</span>
                <h2 id="vid-title" className={styles.vTitle}>{t("vid.title")}</h2>
              </div>
              <button type="button" className={styles.aiClose} onClick={closeVideo} aria-label={t("close")}><UiIcon name="close" /></button>
            </div>
            {!recording && !vResult && (
              <>
                <div className={styles.vOpts}>
                  <span className="mono-label">{t("vid.format")}</span>
                  <div className={styles.vSeg}>
                    {(["9:16", "1:1"] as VideoAspect[]).map((a) => (
                      <button key={a} type="button" className={vAspect === a ? styles.vSegOn : ""} onClick={() => setVAspect(a)} aria-pressed={vAspect === a}>
                        <i className={a === "9:16" ? styles.vRatioTall : styles.vRatioSq} aria-hidden="true" />{t(a === "9:16" ? "vid.story" : "vid.square")}
                      </button>
                    ))}
                  </div>
                  <span className="mono-label">{t("vid.path")}</span>
                  <div className={styles.vSeg}>
                    {(["flyin", "orbit"] as PathKind[]).map((k) => (
                      <button key={k} type="button" className={vPath === k ? styles.vSegOn : ""} onClick={() => setVPath(k)} aria-pressed={vPath === k}>{t(`vid.${k}`)}</button>
                    ))}
                  </div>
                </div>
                <p className={styles.vNote}>{t(`vid.${vPath}.desc.${unit.kind}`)} {t("vid.endcard")}</p>
                <button type="button" className="btn btn-primary" onClick={startVideo}><UiIcon name="video" />{t("vid.record")}</button>
                <p className="caption">{t("vid.free", { fmt: videoFmt?.ext.toUpperCase() ?? "WEBM" })}</p>
              </>
            )}
            <div className={`${styles.vPreview} ${vAspect === "1:1" ? styles.vPreviewSq : ""}`} ref={vHost} hidden={!recording} />
            {recording && (
              <div className={styles.vProg}>
                <div className={styles.vBar}><i style={{ width: `${Math.round((vProgress ?? 0) * 100)}%` }} /></div>
                <div className={styles.vProgRow}>
                  <span className="caption">{t("vid.recording", { s: Math.ceil(14 * (1 - (vProgress ?? 0))) })}</span>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={cancelVideo}>{t("cancel")}</button>
                </div>
              </div>
            )}
            {vResult && !recording && (
              <>
                <video className={`${styles.vPreview} ${vAspect === "1:1" ? styles.vPreviewSq : ""}`} src={vResult.url} controls playsInline loop autoPlay muted />
                <p className="caption">{t("vid.ready", { mb: (vResult.blob.size / 1048576).toFixed(1), fmt: vResult.ext.toUpperCase() })}</p>
                <div className={styles.vActions}>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => { URL.revokeObjectURL(vResult.url); setVResult(null); }}>{t("vid.again")}</button>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => downloadUrl(vResult.url, `maply-${unit.id.replace(":", "-")}-${vAspect === "9:16" ? "story" : "square"}.${vResult.ext}`)}><UiIcon name="download" />{t("vid.download")}</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- helpers ---------------- */
function heroHour(unit: Unit, lat: number, lng: number, month: number) {
  if (unit.kind !== "plot") return 10;
  let best = 10, score = -Infinity;
  for (const h of [9, 10, 11, 14, 15, 16]) {
    const p = sunAt(lat, lng, { hour: h, month });
    if (p.altDeg < 18) continue;
    const d = sunDir(unit, p); // scene +Z = the road-facing front
    const sc = d[2] - Math.abs(d[0]) * 0.25 + (h === 10 ? 0.05 : 0);
    if (sc > score) { score = sc; best = h; }
  }
  return score > 0.15 ? best : 10;
}
const LITE_KEY = "maply.studio.lite";
const AI_OK_KEY = "maply.studio.aiConfirmed";
const DIR8 = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;

function detectLowEnd() {
  if (typeof navigator === "undefined") return false;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const cores = navigator.hardwareConcurrency;
  return (typeof mem === "number" && mem <= 4) || (typeof cores === "number" && cores > 0 && cores <= 4);
}

interface SpeechRecEvent { results: ArrayLike<ArrayLike<{ transcript: string }>> }
interface SpeechRec {
  lang: string; interimResults: boolean; continuous: boolean;
  start: () => void; stop: () => void; abort: () => void;
  onresult: ((e: SpeechRecEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}
type SpeechCtor = new () => SpeechRec;
function speechCtor(): SpeechCtor | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as { SpeechRecognition?: SpeechCtor; webkitSpeechRecognition?: SpeechCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}
