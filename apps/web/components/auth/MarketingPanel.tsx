"use client";
import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n";
import { auth } from "@/lib/i18n/dict/auth";
import { common } from "@/lib/i18n/dict/common";
import { MY_UNIT_IDS, STATUS_COLOR, projectById } from "@/lib/mock";
import { SERVICES, type ServiceId } from "@/lib/services";
import { LayoutSvg } from "@/components/LayoutSvg";
import { ServiceIcon } from "./icons";
import s from "./auth.module.css";

const ICON_COLOR: Record<ServiceId, string> = {
  layout: "var(--plot-available)",
  facing: "var(--plot-hold)",
  map: "var(--plot-sold)",
  studio3d: "var(--plot-booked)",
  interior3d: "color-mix(in srgb, var(--accent) 60%, var(--sand-200))",
  onepager: "var(--credit)",
};

const PROJECT = projectById("sunrise-meadows")!;
const CYCLE = MY_UNIT_IDS.filter((id) => id.startsWith(`${PROJECT.id}:`));

/** Right-hand dark panel of the split auth card (always dark, both themes). */
export function MarketingPanel() {
  const t = useT(auth);
  const tc = useT(common);
  const [i, setI] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setI((x) => (x + 1) % CYCLE.length), 2600);
    return () => window.clearInterval(id);
  }, []);

  const unit = PROJECT.units.find((u) => u.id === CYCLE[i]) ?? PROJECT.units[0];

  return (
    <aside className={s.panel} aria-labelledby="auth-panel-title">
      <h2 id="auth-panel-title" className={s.pTitle}>
        {t("panel.title")}
        <span className={s.pFlourish}>{t("panel.flourish")}</span>
      </h2>
      <p className={s.pLead}>{t("panel.lead")}</p>

      <p className={s.pLabel}>{t("panel.count", { n: SERVICES.length })}</p>
      <ul className={s.services}>
        {SERVICES.map((sv) => (
          <li key={sv.id}>
            <span className={s.sIcon} style={{ "--ic": ICON_COLOR[sv.id] } as React.CSSProperties}>
              <ServiceIcon id={sv.id} />
            </span>
            <span>{t(`svc.${sv.id}`)}</span>
          </li>
        ))}
      </ul>
      <span className={s.more}>{t("panel.more")}</span>

      <div className={s.thumb}>
        <div className={s.thumbCard}>
          <div className={s.thumbHead}>
            <span className={s.thumbName}>{PROJECT.name}</span>
            <span className={s.live}>{t("panel.live")}</span>
          </div>
          <div className={s.sheet} aria-hidden="true">
            <LayoutSvg project={PROJECT} selectedId={unit.id} showLabels={false} />
          </div>
          <div className={s.thumbFoot} aria-live="off">
            <span>
              <b>{t("panel.plot", { no: unit.no })}</b>
              <span style={{ color: "var(--sand-500)" }}> · {unit.facing.map((f) => tc(`facing.${f}`)).join(" + ")}</span>
            </span>
            <span className={s.meta}>
              <span className={s.dot} style={{ "--c": STATUS_COLOR[unit.status] } as React.CSSProperties} />
              {tc(`status.${unit.status}`)}
            </span>
          </div>
          <div className={s.thumbFoot}>
            <span className={s.meta} dir="ltr">{tc("unit.rera")} {PROJECT.rera}</span>
            <span className={s.meta}>{PROJECT.reraSite}</span>
          </div>
        </div>
        <p className={s.pCaption}>{tc("label.indicative")}</p>
        <p className={s.pCaption}>{t("panel.pay")}</p>
      </div>
    </aside>
  );
}
