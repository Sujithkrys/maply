"use client";
import { useT } from "@/lib/i18n";
import { studio } from "@/lib/i18n/dict/studio";
import type { SceneDoc, SceneObject } from "@/lib/scene/types";
import { libById } from "@/lib/scene/library";
import { MATERIAL_PRESETS } from "@/lib/scene/templates";
import { LibGlyph, UiIcon } from "./icons";
import styles from "./studio.module.css";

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
  const t = useT(studio);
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

export function MaterialsPanel({ kind, materials, onChange }: {
  kind: "plot" | "flat";
  materials: SceneDoc["materials"];
  onChange: (slot: keyof SceneDoc["materials"], hex: string) => void;
}) {
  const t = useT(studio);
  const slots = (kind === "plot" ? ["wall", "roof", "floor", "accent"] : ["wall", "floor", "accent"]) as (keyof SceneDoc["materials"])[];
  return (
    <div className={styles.mats}>
      {slots.map((slot) => {
        const current = MATERIAL_PRESETS[slot].find((p) => p.hex.toLowerCase() === materials[slot].toLowerCase());
        return (
          <div key={slot} className={styles.matRow}>
            <div className={styles.fieldHead}>
              <span className={styles.matName}>{t(`mat.${slot}`)}</span>
              <span className="caption">{current ? t(`sw.${current.id}`) : materials[slot].toUpperCase()}</span>
            </div>
            <div className={styles.swatches}>
              {MATERIAL_PRESETS[slot].map((p) => (
                <button key={p.id} className={`${styles.sw} ${styles.swLg} ${current?.id === p.id ? styles.swOn : ""}`} style={{ background: p.hex }} onClick={() => onChange(slot, p.hex)} title={t(`sw.${p.id}`)} aria-label={`${t(`mat.${slot}`)}: ${t(`sw.${p.id}`)}`} aria-pressed={current?.id === p.id} />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
