"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Unit } from "@/lib/mock";
import { useT, type NsDict } from "@/lib/i18n";
import { studio } from "@/lib/i18n/dict/studio";
import { sceneLibrary } from "@/lib/i18n/dict/scene-library";
import { sceneArch } from "@/lib/i18n/dict/scene-arch";
import { sceneInterior } from "@/lib/i18n/dict/scene-interior";
import { LIBRARY, LIB_CATEGORIES, type LibCategory } from "@/lib/scene/library";
import type { TemplateDef, TemplateId } from "@/lib/scene/templates";
import type { TemplateFit } from "@/lib/scene/bylaws";
import { LibGlyph, UiIcon } from "./icons";
import { showGlbTile, useLibThumbs } from "./LibraryThumbs";
import styles from "./studio.module.css";

/** Merge namespace dicts per locale (later dicts win). */
function mergeNs(...dicts: NsDict[]): NsDict {
  const out: Record<string, Record<string, string>> = { en: {} };
  for (const d of dicts) for (const [loc, m] of Object.entries(d)) out[loc] = { ...(out[loc] ?? {}), ...(m as Record<string, string>) };
  return out as NsDict;
}
/** studio strings + template names (architecture / interior kits) + library names */
const LEFT_DICT = mergeNs(studio, sceneArch, sceneInterior, sceneLibrary);

/** English fallbacks for templates whose names are not in a dict yet */
const TPL_FALLBACK: Record<string, [string, string]> = {
  "urban-g2": ["G+2 urban home", "Stilt parking, vertical fins and a terrace garden for narrow plots."],
  "interior-luxe": ["Luxe marble", "Statuario floors, walnut and bronze accents."],
};

/** Small elevation glyphs for the templates (drawn, not images). */
const TPL_ART: Partial<Record<TemplateId, string>> = {
  "villa-g1": "M6 34V14h30v20M4 14h34M4 24h34M10 18h8v5h-8zM22 27h6v7h-6zM26 9h8v5",
  "duplex-gable": "M8 34V18h26v16M4 19L21 6l17 13M8 26h26M12 21h6v4h-6zM23 28h5v6h-5z",
  "compact-g": "M8 34V20h26v14M5 20h32M13 24h7v5h-7zM25 26h5v8h-5zM24 17h8",
  "empty-plot": "M5 34V12h32v22M5 34h12M23 34h14M17 34v-6M23 34v-6M9 16l2 2M31 16l2 2",
  "interior-modern": "M4 34h34M6 34V12h30v22M10 28v-4h12v4M10 26h12M28 34V22h6v12",
  "interior-warm": "M4 34h34M6 34V12h30v22M9 34v-7h14v7M8 27h18M29 34v-9h5v9M27 17a3 3 0 1 0 6 0 3 3 0 0 0-6 0",
  "interior-bare": "M4 34h34M6 34V12h30v22M6 12l30 22M36 12L6 34",
  "urban-g2": "M12 34V6h18v28M12 14h18M12 22h18M15 34v-6M27 34v-6M15 9h5v3h-5zM22 17h5v3h-5zM16 6V3h10v3M33 34h-21",
  "interior-luxe": "M4 34h34M6 34V12h30v22M9 34v-6h16v6M9 28h16M30 34V20M28 20h4M21 16a3 3 0 1 0 0-.01",
};
const TPL_DEFAULT_ART = "M6 34V14h30v20M4 14h34M14 22h6v6h-6zM24 26h6v8h-6z";

export function TemplatesPanel({ templates, active, onPick, fits }: { unit: Unit; templates: TemplateDef[]; active: string; onPick: (id: TemplateId) => void; fits?: Partial<Record<TemplateId, TemplateFit | null>> }) {
  const tt = useT(LEFT_DICT);
  const t = (key: string, vars?: Record<string, string | number>) => {
    const v = tt(key, vars);
    if (v !== key) return v;
    const m = key.match(/^tpl\.(.+?)(\.desc)?$/);
    if (m && TPL_FALLBACK[m[1]]) return TPL_FALLBACK[m[1]][m[2] ? 1 : 0];
    return v;
  };
  return (
    <div className={styles.tplList}>
      {templates.map((tp) => (
        <button key={tp.id} className={`${styles.tpl} ${active === tp.id ? styles.tplOn : ""}`} onClick={() => onPick(tp.id)} aria-pressed={active === tp.id}>
          <span className={styles.tplArt}>
            <svg viewBox="0 0 42 38" width="42" height="38" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={TPL_ART[tp.id] ?? TPL_DEFAULT_ART} /></svg>
          </span>
          <span className={styles.tplText}>
            <b>{t(`tpl.${tp.id}`)}</b>
            <small>{t(`tpl.${tp.id}.desc`)}</small>
            {fits?.[tp.id] && (() => {
              const f = fits[tp.id]!;
              return (
                <span className={`${styles.fitChip} ${f.fits ? "" : styles.fitBad}`} title={f.fits ? undefined : f.issues.map((i) => t(`fit.issue.${i}`)).join(" · ")}>
                  <UiIcon name={f.fits ? "check" : "warn"} size={12} />
                  {f.fits ? t("fit.fits", { label: f.label }) : t("fit.exceeds", { label: f.label })}
                </span>
              );
            })()}
          </span>
          <span className={styles.tplSw} aria-hidden="true">
            {(["wall", "roof", "accent"] as const).map((k) => <i key={k} style={{ background: tp.materials[k] }} />)}
          </span>
        </button>
      ))}
    </div>
  );
}

export function LibraryPanel({ kind, onAdd, lite = false }: { kind: "plot" | "flat"; onAdd: (id: string) => void; /** Lite tier: GLB items show their procedural stand-in */ lite?: boolean }) {
  const t = useT(LEFT_DICT);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<LibCategory | "all">("all");
  const cats: (LibCategory | "all")[] = useMemo(() => ["all", ...(kind === "plot" ? (["outdoor", "plants", "vehicles", "people", "living", "bedroom", "kitchen", "decor"] as LibCategory[]) : LIB_CATEGORIES)], [kind]);
  const items = useMemo(() => {
    const qq = q.trim().toLowerCase();
    const list = LIBRARY.filter((i) => (cat === "all" || i.category === cat) && (!qq || t(`obj.${i.id}`).toLowerCase().includes(qq) || i.id.toLowerCase().includes(qq) || (i.tags ?? []).some((w) => w.includes(qq))));
    // outdoor first on plots, indoor first in flats
    return [...list].sort((a, b) => Number(kind === "plot" ? !a.outdoor : !!a.outdoor) - Number(kind === "plot" ? !b.outdoor : !!b.outdoor));
  }, [q, cat, kind, t]);
  const thumbs = useLibThumbs(useMemo(() => items.map((i) => i.id), [items]), lite);
  // detailed (GLB) items: fetch the model for the thumbnail only once the tile is actually on screen (a hidden
  // tab or a tile scrolled out of view downloads nothing)
  const glbTiles = useRef<IntersectionObserver | null>(null);
  const tileEls = useRef(new Set<HTMLElement>());
  useEffect(() => {
    if (lite || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((es) => {
      for (const e of es) if (e.isIntersecting) { const id = (e.target as HTMLElement).dataset.glb; if (id) { showGlbTile(id); io.unobserve(e.target); } }
    });
    glbTiles.current = io;
    // tiles mounted before the observer existed
    for (const el of tileEls.current) io.observe(el);
    return () => { io.disconnect(); glbTiles.current = null; };
  }, [lite]);
  const watchGlb = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    tileEls.current.add(el);
    glbTiles.current?.observe(el);
    return () => { tileEls.current.delete(el); glbTiles.current?.unobserve(el); };
  }, []);
  return (
    <div className={styles.lib}>
      <label className={styles.search}>
        <UiIcon name="search" size={15} />
        <span className="sr-only">{t("lib.search")}</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("lib.search")} />
      </label>
      <div className={styles.cats} role="tablist">
        {cats.map((c) => (
          <button key={c} role="tab" aria-selected={cat === c} className={`${styles.cat} ${cat === c ? styles.catOn : ""}`} onClick={() => setCat(c)}>{t(`cat.${c}`)}</button>
        ))}
      </div>
      {items.length === 0 ? (
        <p className={`caption ${styles.empty}`}>{t("lib.empty")}</p>
      ) : (
        <div className={styles.tiles}>
          {items.map((i) => {
            const src = thumbs.get(i.id);
            return (
              <button key={i.id} className={styles.tile} onClick={() => onAdd(i.id)} title={t("lib.add", { name: t(`obj.${i.id}`) })}
                {...(i.glb && !src && !lite ? { "data-glb": i.id, ref: watchGlb } : {})}>
                {src ? (
                  <span className={styles.tileIcon} style={{ width: "100%", height: 66, borderRadius: 8, overflow: "hidden" }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt="" width={66} height={66} draggable={false} style={{ width: 66, height: 66, objectFit: "contain" }} />
                  </span>
                ) : (
                  <span className={styles.tileIcon} style={{ width: "100%", height: 66, borderRadius: 8, color: "var(--text-3)" }} aria-busy="true"><LibGlyph icon={i.icon} size={26} /></span>
                )}
                <span className={styles.tileName}>{t(`obj.${i.id}`)}</span>
                <span className={styles.tileSize}>{i.size[0]}×{i.size[1]} m</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
