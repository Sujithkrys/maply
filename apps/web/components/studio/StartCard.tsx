"use client";
import Link from "next/link";
import { useState } from "react";
import { projectById, type Unit } from "@/lib/mock";
import { useApp } from "@/lib/store";
import { useT, formatNumber } from "@/lib/i18n";
import { common } from "@/lib/i18n/dict/common";
import { studio } from "@/lib/i18n/dict/studio";
import { serviceById } from "@/lib/services";
import { useRunService } from "@/lib/useRunService";
import { defaultDoc } from "@/lib/scene/templates";
import { MiniPlan } from "./MiniPlan";
import { UiIcon } from "./icons";
import styles from "./studio.module.css";

export function StartCard({ unit }: { unit: Unit }) {
  const t = useT(studio);
  const tc = useT(common);
  const locale = useApp((s) => s.locale);
  const credits = useApp((s) => s.credits);
  const saveScene = useApp((s) => s.saveScene);
  const outputs = useApp((s) => s.outputs);
  const { state, run } = useRunService();
  const [building, setBuilding] = useState(false);
  const project = projectById(unit.projectId)!;
  const svcId = unit.kind === "plot" ? "studio3d" : "interior3d";
  const svc = serviceById(svcId);
  const owned = outputs.some((o) => o.unitId === unit.id && o.service === svcId);
  const isPlot = unit.kind === "plot";
  const title = isPlot ? `${tc("unit.plot")} ${unit.no}` : `${tc("unit.flat")} ${unit.no}`;

  const build = () => saveScene(unit.id, defaultDoc(unit));
  const create = async () => {
    if (owned) { setBuilding(true); setTimeout(build, 450); return; }
    const out = await run(svcId, unit.id);
    if (out) setTimeout(build, 350);
  };
  const busy = state.status === "running" || state.status === "done" || building;

  return (
    <div className={styles.startWrap}>
      <div className={styles.startCard}>
        <div className={styles.startArt}>
          <MiniPlan unit={unit} large />
          <span className={styles.startArtLabel}>{tc("label.ai")}</span>
        </div>
        <div className={styles.startBody}>
          <Link href="/app/studio" className={`caption ${styles.startBack}`}><UiIcon name="back" size={13} />{t("back")}</Link>
          <span className="eyebrow">{t("start.eyebrow")}</span>
          <h1 className={styles.startTitle}>{t(isPlot ? "start.title.plot" : "start.title.flat")}</h1>
          <p className={styles.startUnit}>{title} · {project.name}<br /><span className="mono caption">RERA {project.rera}</span></p>
          <p className={styles.startText}>
            {isPlot
              ? t("start.body.plot", { w: unit.widthFt ?? 0, d: unit.depthFt ?? 0, facing: tc(`facing.${unit.facing[0]}`) })
              : t("start.body.flat", { type: unit.flatType ?? "" })}
          </p>
          <ul className={styles.startInc}>
            {[isPlot ? "start.inc1" : "start.inc1.flat", isPlot ? "start.inc2" : "start.inc2.flat", "start.inc3", "start.inc4"].map((k) => (
              <li key={k}><UiIcon name="check" size={14} />{t(k)}</li>
            ))}
          </ul>
          {owned && <p className={styles.startOwned}>{t("start.owned")}</p>}
          {state.status === "error" ? (
            <div className={styles.startErr} role="alert">
              <span>{t("start.short", { n: formatNumber(credits, locale) })}</span>
              <Link href="/app/credits" className="btn btn-outline btn-sm">{t("start.buy")}</Link>
            </div>
          ) : null}
          <button className="btn btn-primary btn-lg" onClick={create} disabled={busy}>
            <UiIcon name="cube" />
            {owned ? t("start.free") : t("start.cta", { label: t(isPlot ? "start.title.plot" : "start.title.flat"), n: svc.credits })}
          </button>
          {(state.log.length > 0 || building) && (
            <div className={`log ${styles.startLog}`} aria-live="polite">
              {state.log.map((l, i) => <div key={i} className={l.includes("✓") ? "ok" : undefined}>› {l}</div>)}
              {building && <div className="ok">› scene ready ✓</div>}
            </div>
          )}
          <p className="caption">{t("start.reopen")}</p>
        </div>
      </div>
    </div>
  );
}
