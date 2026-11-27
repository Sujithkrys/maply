"use client";
import { useMemo, useState } from "react";
import type { Unit } from "@/lib/mock";
import { useT } from "@/lib/i18n";
import { studio } from "@/lib/i18n/dict/studio";
import { LIBRARY, LIB_CATEGORIES, type LibCategory } from "@/lib/scene/library";
import type { TemplateDef, TemplateId } from "@/lib/scene/templates";
import type { TemplateFit } from "@/lib/scene/bylaws";
import { LibGlyph, UiIcon } from "./icons";
import styles from "./studio.module.css";

/** Small elevation glyphs for the templates (drawn, not images). */
const TPL_ART: Record<TemplateId, string> = {
  "villa-g1": "M6 34V14h30v20M4 14h34M4 24h34M10 18h8v5h-8zM22 27h6v7h-6zM26 9h8v5",
  "duplex-gable": "M8 34V18h26v16M4 19L21 6l17 13M8 26h26M12 21h6v4h-6zM23 28h5v6h-5z",
  "compact-g": "M8 34V20h26v14M5 20h32M13 24h7v5h-7zM25 26h5v8h-5zM24 17h8",
  "empty-plot": "M5 34V12h32v22M5 34h12M23 34h14M17 34v-6M23 34v-6M9 16l2 2M31 16l2 2",
  "interior-modern": "M4 34h34M6 34V12h30v22M10 28v-4h12v4M10 26h12M28 34V22h6v12",
  "interior-warm": "M4 34h34M6 34V12h30v22M9 34v-7h14v7M8 27h18M29 34v-9h5v9M27 17a3 3 0 1 0 6 0 3 3 0 0 0-6 0",
  "interior-bare": "M4 34h34M6 34V12h30v22M6 12l30 22M36 12L6 34",
};

export function TemplatesPanel({ templates, active, onPick, fits }: { unit: Unit; templates: TemplateDef[]; active: string; onPick: (id: TemplateId) => void; fits?: Partial<Record<TemplateId, TemplateFit | null>> }) {
  const t = useT(studio);
  return (
    <div className={styles.tplList}>
      {templates.map((tp) => (
        <button key={tp.id} className={`${styles.tpl} ${active === tp.id ? styles.tplOn : ""}`} onClick={() => onPick(tp.id)} aria-pressed={active === tp.id}>
          <span className={styles.tplArt}>
            <svg viewBox="0 0 42 38" width="42" height="38" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={TPL_ART[tp.id]} /></svg>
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

export function LibraryPanel({ kind, onAdd }: { kind: "plot" | "flat"; onAdd: (id: string) => void }) {
  const t = useT(studio);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<LibCategory | "all">("all");
  const cats: (LibCategory | "all")[] = useMemo(() => ["all", ...(kind === "plot" ? (["outdoor", "living", "bedroom", "kitchen", "decor"] as LibCategory[]) : LIB_CATEGORIES)], [kind]);
  const items = useMemo(() => {
    const qq = q.trim().toLowerCase();
    const list = LIBRARY.filter((i) => (cat === "all" || i.category === cat) && (!qq || t(`obj.${i.id}`).toLowerCase().includes(qq) || i.id.toLowerCase().includes(qq)));
    // outdoor first on plots, indoor first in flats
    return [...list].sort((a, b) => Number(kind === "plot" ? !a.outdoor : !!a.outdoor) - Number(kind === "plot" ? !b.outdoor : !!b.outdoor));
  }, [q, cat, kind, t]);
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
          {items.map((i) => (
            <button key={i.id} className={styles.tile} onClick={() => onAdd(i.id)} title={t("lib.add", { name: t(`obj.${i.id}`) })}>
              <span className={styles.tileIcon} style={{ color: "var(--text-2)" }}><LibGlyph icon={i.icon} /></span>
              <span className={styles.tileName}>{t(`obj.${i.id}`)}</span>
              <span className={styles.tileSize}>{i.size[0]}×{i.size[1]} m</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
