"use client";
import { useEffect, useState } from "react";
import { useT, type NsDict } from "@/lib/i18n";
import { studio } from "@/lib/i18n/dict/studio";
import { sceneLibrary } from "@/lib/i18n/dict/scene-library";
import type { SceneDoc, SceneObject } from "@/lib/scene/types";
import { libById } from "@/lib/scene/library";
import { FINISH_PACKS, SLOT_CHOICES, finishPack, materialColor, materialSwatch, slotMaterialId, type FinishPackId, type FinishSlot, type MaterialId } from "@/lib/scene/materials";
import { LibGlyph, UiIcon } from "./icons";
import styles from "./studio.module.css";

function mergeNs(...dicts: NsDict[]): NsDict {
  const out: Record<string, Record<string, string>> = { en: {} };
  for (const d of dicts) for (const [loc, m] of Object.entries(d)) out[loc] = { ...(out[loc] ?? {}), ...(m as Record<string, string>) };
  return out as NsDict;
}
/** studio strings + object library names (new library items live in scene-library) */
const RIGHT_DICT = mergeNs(studio, sceneLibrary);

const OBJ_SWATCHES = ["#F2F0EA", "#D9C8A9", "#B48A62", "#8A5A35", "#5B3E2B", "#8A8F87", "#2F5D62", "#7D93A6", "#A4513A", "#2A2A2A"];
const round1 = (v: number) => Math.round(v * 10) / 10;

export function InspectorPanel({ obj, clash = false, onChange, onDelete, onDuplicate }: {
  obj: SceneObject | null;
  /** the object's footprint crosses a wall (flats) */
  clash?: boolean;
  onChange: (id: string, patch: Partial<SceneObject>) => void;
  onDelete: (id: string) => void;
  onDuplicate: (id: string) => void;
}) {
  const t = useT(RIGHT_DICT);
  if (!obj) {
    return (
      <div className={styles.inspEmpty}>
        <span className={styles.inspEmptyIcon}><UiIcon name="cube" size={22} /></span>
        <p>{t("insp.none")}</p>
        <p className="caption">{t("insp.keys")}</p>
      </div>
    );
  }
  const item = libById(obj.kind);
  const deg = Math.round((((obj.rotationY * 180) / Math.PI) % 360 + 360) % 360);
  const set = (patch: Partial<SceneObject>) => onChange(obj.id, patch);
  return (
    <div className={styles.insp}>
      <div className={styles.inspHead}>
        {item && <span className={styles.tileIcon}><LibGlyph icon={item.icon} size={20} /></span>}
        <div>
          <b>{t(`obj.${obj.kind}`)}</b>
          {item && <small className="mono">{(item.size[0] * obj.scale).toFixed(1)} × {(item.size[1] * obj.scale).toFixed(1)} × {(item.size[2] * obj.scale).toFixed(1)} m</small>}
        </div>
      </div>
      {clash && <p className={styles.warnNote} role="status"><UiIcon name="warn" size={14} />{t("fit.objWarn")}</p>}
      <fieldset className={styles.fields} disabled={obj.locked}>
        <div className={styles.row2}>
          <label className={styles.field}>
            <span className="mono-label">{t("insp.x")}</span>
            <input type="number" step={0.1} value={round1(obj.position[0])} onChange={(e) => set({ position: [round1(+e.target.value || 0), 0, obj.position[2]] })} />
          </label>
          <label className={styles.field}>
            <span className="mono-label">{t("insp.z")}</span>
            <input type="number" step={0.1} value={round1(obj.position[2])} onChange={(e) => set({ position: [obj.position[0], 0, round1(+e.target.value || 0)] })} />
          </label>
        </div>
        <label className={styles.field}>
          <span className={styles.fieldHead}><span className="mono-label">{t("insp.rot")}</span><span className="mono">{deg}°</span></span>
          <input type="range" min={0} max={345} step={15} value={Math.round(deg / 15) * 15 % 360} onChange={(e) => set({ rotationY: (+e.target.value * Math.PI) / 180 })} />
        </label>
        <label className={styles.field}>
          <span className={styles.fieldHead}><span className="mono-label">{t("insp.scale")}</span><span className="mono">{obj.scale.toFixed(2)}×</span></span>
          <input type="range" min={0.5} max={2} step={0.05} value={obj.scale} onChange={(e) => set({ scale: +e.target.value })} />
        </label>
        <div className={styles.field}>
          <span className="mono-label">{t("insp.color")}</span>
          <div className={styles.swatches}>
            <button type="button" className={`${styles.sw} ${styles.swDefault} ${!obj.color ? styles.swOn : ""}`} style={{ background: item?.color }} onClick={() => set({ color: undefined })} title={t("insp.reset")} aria-label={t("insp.reset")} />
            {OBJ_SWATCHES.map((c) => (
              <button type="button" key={c} className={`${styles.sw} ${obj.color === c ? styles.swOn : ""}`} style={{ background: c }} onClick={() => set({ color: c })} aria-label={c} />
            ))}
          </div>
          {item?.glb && <small className="caption">{t("lib.glbColor")}</small>}
        </div>
      </fieldset>
      <div className={styles.inspActions}>
        <button className="btn btn-outline btn-sm" onClick={() => set({ locked: !obj.locked })} aria-pressed={!!obj.locked}><UiIcon name={obj.locked ? "unlock" : "lock"} />{obj.locked ? t("insp.unlock") : t("insp.lock")}</button>
        <button className="btn btn-outline btn-sm" onClick={() => onDuplicate(obj.id)}><UiIcon name="copy" />{t("insp.dup")}</button>
        <button className="btn btn-outline btn-sm btn-danger" onClick={() => onDelete(obj.id)} disabled={obj.locked}><UiIcon name="trash" />{t("insp.del")}</button>
      </div>
    </div>
  );
}

/** textured swatch tile: the procedural texture preview is generated lazily after mount */
function MatSwatch({ id, on, title, onClick }: { id: MaterialId; on: boolean; title: string; onClick: () => void }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let live = true;
    const h = setTimeout(() => { if (live) setUrl(materialSwatch(id, 64)); }, 0);
    return () => { live = false; clearTimeout(h); };
  }, [id]);
  return (
    <button
      type="button" className={`${styles.sw} ${styles.swLg} ${styles.finSw} ${on ? styles.swOn : ""}`}
      style={{ backgroundColor: materialColor(id), backgroundImage: url ? `url(${url})` : undefined }}
      onClick={onClick} title={title} aria-label={title} aria-pressed={on}
    />
  );
}

const PLOT_SLOTS: FinishSlot[] = ["wall", "accentWall", "cladding", "roof", "floor", "frame", "door", "railing"];
const FLAT_SLOTS: FinishSlot[] = ["wall", "accentWall", "floor", "door", "frame", "railing"];

/** Finish pack picker + per-surface overrides (spec §3). */
export function MaterialsPanel({ kind, doc, onFinish, onSlot }: {
  kind: "plot" | "flat";
  doc: SceneDoc;
  onFinish: (id: FinishPackId) => void;
  /** null clears the override (back to the pack) */
  onSlot: (slot: FinishSlot, id: MaterialId | null) => void;
}) {
  const t = useT(RIGHT_DICT);
  const active = doc.finish ?? "contemporary";
  const pack = finishPack(active);
  const name = (id: MaterialId) => { const k = `m.${id}`; const v = t(k); return v === k ? id.split(".").slice(-1)[0] : v; };
  return (
    <div className={styles.mats}>
      <div className={styles.matRow}>
        <span className={styles.matName}>{t("fin.title")}</span>
        <div className={styles.finPacks} role="radiogroup" aria-label={t("fin.title")}>
          {FINISH_PACKS.map((id) => {
            const p = finishPack(id);
            return (
              <button key={id} type="button" role="radio" aria-checked={active === id} className={`${styles.finPack} ${active === id ? styles.finPackOn : ""}`} onClick={() => onFinish(id)}>
                <span className={styles.finSwatch} aria-hidden="true">
                  {([p.wall, kind === "plot" ? p.cladding : p.accentWall, kind === "plot" ? p.roof : p.floor, p.door] as MaterialId[]).map((m, i) => <i key={i} style={{ background: materialColor(m) }} />)}
                </span>
                <span className={styles.finText}><b>{t(`fin.${id}`)}</b><small>{t(`fin.${id}.d`)}</small></span>
              </button>
            );
          })}
        </div>
      </div>
      <span className={styles.matName}>{t("fin.slots")}</span>
      {(kind === "plot" ? PLOT_SLOTS : FLAT_SLOTS).map((slot) => {
        const cur = slotMaterialId(doc, slot);
        const custom = !!doc.slots?.[slot];
        const choices = SLOT_CHOICES[slot].includes(pack[slot]) ? SLOT_CHOICES[slot] : [pack[slot], ...SLOT_CHOICES[slot]];
        return (
          <div key={slot} className={styles.matRow}>
            <div className={styles.fieldHead}>
              <span className={styles.finSlot}>{t(`slot.${slot}`)}</span>
              <span className="caption">{name(cur)} · {custom ? t("fin.custom") : t("fin.pack")}</span>
            </div>
            <div className={styles.swatches}>
              {choices.map((id) => (
                <MatSwatch key={id} id={id} on={cur === id} title={name(id)} onClick={() => onSlot(slot, id === pack[slot] ? null : id)} />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
