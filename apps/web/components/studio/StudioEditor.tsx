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
import { applyTemplate, newId, sceneInfo, templatesFor, type TemplateId } from "@/lib/scene/templates";
import { libById } from "@/lib/scene/library";
import { applyOps, findFreeSpot, parseCommand, type SceneOp } from "@/lib/scene/ai";
import type { CamPreset, CanvasApi } from "./SceneCanvas";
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
  const setTemplate = (id: TemplateId) => { commit((d) => applyTemplate(unit, d, id)); setSelectedId(null); };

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

  const exportPng = () => {
    setSelectedId(null);
    setTimeout(() => {
      const src = apiRef.current?.capture();
      if (!src) return;
      const css = getComputedStyle(document.documentElement);
      const v = (n: string, f: string) => css.getPropertyValue(n).trim() || f;
      const foot = Math.round(src.height * 0.11) + 24;
      const out = document.createElement("canvas");
      out.width = src.width; out.height = src.height + foot;
      const c = out.getContext("2d")!;
      c.fillStyle = "#F4F1EA";
      c.fillRect(0, 0, out.width, src.height);
      c.drawImage(src, 0, 0);
      c.fillStyle = v("--sand-950", "#110F0E");
      c.fillRect(0, src.height, out.width, foot);
      const s = out.width / 1200;
      const pad = 28 * s;
      c.fillStyle = "#F3F0EC";
      c.font = `600 ${22 * s}px Sora, sans-serif`;
      c.fillText(`${project.name} · ${unitTitle(unit, tc)}`, pad, src.height + foot * 0.38);
      c.font = `400 ${14 * s}px "JetBrains Mono", monospace`;
      c.fillStyle = "rgba(255,255,255,.6)";
      c.fillText(`RERA ${project.rera} · ${project.locality}, ${project.city}`, pad, src.height + foot * 0.62);
      c.font = `400 ${13 * s}px "DM Sans", sans-serif`;
      c.fillText(tc("label.ai"), pad, src.height + foot * 0.84);
      c.textAlign = "right";
      c.font = `600 ${18 * s}px Sora, sans-serif`;
      c.fillStyle = "#F3F0EC";
      c.fillText("maply", out.width - pad, src.height + foot * 0.38);
      const a = document.createElement("a");
      a.download = `maply-${unit.id.replace(":", "-")}-3d.png`;
      a.href = out.toDataURL("image/png");
      a.click();
    }, 120);
  };

  const runAi = () => {
    const text = aiText.trim();
    if (!text) return;
    const ops = parseCommand(text);
    setAiOps(ops);
    setAiOpen(true);
    if (!ops.length) { setAiMsg({ kind: "err", text: t("ai.none") }); return; }
    if (!spend(1, "service:ai-edit")) { setAiMsg({ kind: "err", text: t("ai.short") }); return; }
    const tgt = apiRef.current?.getTarget() ?? [0, 0];
    commit((d) => applyOps(d, ops, info, tgt));
    setAiMsg({ kind: "ok", text: t("ai.applied", { n: ops.length }) });
    setAiText("");
  };

  const time = savedAt ? new Date(savedAt).toLocaleTimeString(locale === "en" ? "en-IN" : locale, { hour: "2-digit", minute: "2-digit" }) : null;
  const camBtns: CamPreset[] = ["iso", "top", "front", "orbit"];

  const left = (
    <>
      <section className={`${styles.section} ${tab === "templates" ? styles.tabOn : ""}`} data-tab="templates">
        <h2 className={styles.secHead}><span className="mono-label">{t("panel.templates")}</span></h2>
        <TemplatesPanel unit={unit} active={doc.template} onPick={setTemplate} templates={templatesFor(unit.kind)} />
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
          <button className="btn btn-primary btn-sm" onClick={exportPng}><UiIcon name="image" /><span className={styles.hideSm}>{t("tb.export")}</span></button>
        </div>
      </header>

      <div className={styles.body}>
        <aside className={`${styles.left} ${styles.panel}`}>{left}</aside>

        <div className={styles.stage}>
          <div className={styles.canvasWrap}>
            <SceneCanvas
              unit={unit} doc={doc} selectedId={selectedId} mode={mode} showGrid={showGrid} dollhouse={dollhouse} cam={cam}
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
                <button key={c} className={`${styles.tbtn} ${styles.ttext} ${cam.preset === c ? styles.ton : ""}`} onClick={() => setCam((s) => ({ preset: c, n: s.n + 1 }))} aria-pressed={cam.preset === c}>{t(`tb.cam.${c}`)}</button>
              ))}
            </div>
            <div className={styles.tgroup}>
              <button className={`${styles.tbtn} ${showGrid ? styles.ton : ""}`} onClick={() => setShowGrid((v) => !v)} title={t("tb.grid")} aria-label={t("tb.grid")} aria-pressed={showGrid}><UiIcon name="grid" /></button>
              <button className={`${styles.tbtn} ${showCompass ? styles.ton : ""}`} onClick={() => setShowCompass((v) => !v)} title={t("tb.compass")} aria-label={t("tb.compass")} aria-pressed={showCompass}><UiIcon name="compass" /></button>
              {unit.kind === "flat" && (
                <button className={`${styles.tbtn} ${styles.ttext} ${dollhouse ? styles.ton : ""}`} onClick={() => setDollhouse((v) => !v)} aria-pressed={dollhouse}><UiIcon name="dollhouse" /><span>{t("tb.dollhouse")}</span></button>
              )}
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

          <div className={styles.labels}>
            <span>{tc("label.ai")}</span>
            {unit.kind === "plot" && <span>{tc("label.indicative")}</span>}
          </div>

          <form className={styles.ai} onSubmit={(e) => { e.preventDefault(); runAi(); }}>
            {aiOpen && aiOps && (
              <div className={styles.aiPreview}>
                <div className={styles.aiPreviewHead}>
                  <span className="mono-label">{t("ai.preview")}</span>
                  <button type="button" className={styles.aiClose} onClick={() => setAiOpen(false)} aria-label="×"><UiIcon name="chev" size={14} /></button>
                </div>
                <pre className={styles.aiJson}>{JSON.stringify({ ops: aiOps }, null, 2)}</pre>
                <p className={styles.aiNote}>{t("ai.note")}</p>
              </div>
            )}
            {aiMsg && <div className={`${styles.aiMsg} ${aiMsg.kind === "err" ? styles.aiErr : ""}`} role="status">{aiMsg.text}{aiOps && !aiOpen && <button type="button" className={styles.aiLink} onClick={() => setAiOpen(true)}>{t("ai.preview")}</button>}</div>}
            <div className={styles.aiBar}>
              <span className={styles.aiIcon}><UiIcon name="spark" /></span>
              <label className="sr-only" htmlFor="ai-cmd">{t("ai.label")}</label>
              <input id="ai-cmd" className={styles.aiInput} value={aiText} onChange={(e) => setAiText(e.target.value)} placeholder={t("ai.placeholder")} autoComplete="off" />
              <span className={`cr ${styles.hideSm}`}>{t("ai.cost")}</span>
              <button className="btn btn-primary btn-sm" type="submit" disabled={!aiText.trim()}>{t("ai.run")}</button>
            </div>
          </form>
        </div>

        <aside className={`${styles.right} ${styles.panel}`}>
          <section className={`${styles.section} ${tab === "inspect" ? styles.tabOn : ""}`} data-tab="inspect">
            <h2 className={styles.secHead}><span className="mono-label">{t("insp.title")}</span><span className="caption">{t("hud.objects", { n: doc.objects.length })}</span></h2>
            <InspectorPanel obj={selected} onChange={updateObj} onDelete={removeObj} onDuplicate={duplicate} />
          </section>
          <section className={`${styles.section} ${tab === "materials" ? styles.tabOn : ""}`} data-tab="materials">
            <h2 className={styles.secHead}><span className="mono-label">{t("mat.title")}</span></h2>
            <MaterialsPanel kind={unit.kind} materials={doc.materials} onChange={(slot, hex) => commit((d) => ({ ...d, materials: { ...d.materials, [slot]: hex } }))} />
          </section>
        </aside>

        <nav className={styles.mtabs} aria-label="Studio panels">
          {(["library", "templates", "inspect", "materials"] as Tab[]).map((k) => (
            <button key={k} className={tab === k ? styles.mtabOn : ""} onClick={() => setTab(k)} aria-pressed={tab === k}>{t(`tab.${k}`)}</button>
          ))}
        </nav>
      </div>
    </div>
  );
}
