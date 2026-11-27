"use client";
import { useState } from "react";
import { STATUS_COLOR, projectById, unitById, type Unit } from "@/lib/mock";
import { formatINR, formatNumber } from "@/lib/i18n";
import { serviceById } from "@/lib/services";
import { TowerGrid } from "@/components/LayoutSvg";
import { FloorPlanSvg } from "@/components/FloorPlanSvg";
import { Icon } from "./icons";
import { useLandingT } from "./useLandingT";
import s from "./Landing.module.css";

const TOWER = projectById("kokapet-heights")!;

export function UnitsSection() {
  const { t, tc, locale } = useLandingT();
  const [selId, setSelId] = useState("kokapet-heights:1503");
  const u = unitById(selId)!;
  const type = u.flatType ?? "3BHK";
  const facing = u.facing.map((f) => tc(`facing.${f}`)).join(" + ");
  const fmt = (n: number) => formatNumber(n, locale);

  return (
    <section id="units" className={s.pad}>
      <div className={s.head} data-reveal>
        <div>
          <span className="eyebrow">{t("units.eyebrow")}</span>
          <h2 className={`h2 ${s.h2}`}>{t("units.title")}</h2>
        </div>
        <p className={`lead ${s.leadSm}`}>{t("units.lead")}</p>
      </div>

      <div className={`hairline-grid ${s.kinds}`} data-reveal>
        <div>
          <span className={s.ico}><Icon name="layout" size={16} /></span>
          <div><h3 className="title">{t("services.for.plot")}</h3><p>{t("units.plots.body")}</p></div>
        </div>
        <div>
          <span className={s.ico}><Icon name="plan" size={16} /></span>
          <div><h3 className="title">{t("services.for.flat")}</h3><p>{t("units.flats.body")}</p></div>
        </div>
      </div>

      <div className={s.unitPanels} data-reveal>
        {/* availability chart */}
        <div className={`panel ${s.towerPanel}`}>
          <div className={s.panelHd}>
            <div>
              <span className="mono-label">{t("units.tower.title", { tower: TOWER.tower!.name })}</span>
              <p className={s.panelTitle}>{TOWER.name}</p>
            </div>
            <span className="caption">{t("units.tower.hint")}</span>
          </div>
          <div className={s.towerScroll}>
            <TowerGrid project={TOWER} selectedId={selId} onSelect={(x: Unit) => setSelId(x.id)} />
          </div>
          <div className={s.legendRow}>
            {(["available", "hold", "booked", "sold"] as const).map((k) => (
              <span key={k} className="status" style={{ ["--c" as string]: STATUS_COLOR[k] }}>{tc(`status.${k}`)}</span>
            ))}
          </div>
          <dl className={s.flatFacts}>
            <div><dt>{tc("unit.flat")}</dt><dd>{u.no}</dd></div>
            <div><dt>{tc("unit.type")}</dt><dd>{type}</dd></div>
            <div><dt>{tc("unit.floor")}</dt><dd>{fmt(u.floor ?? 0)}</dd></div>
            <div><dt>{tc("unit.carpet")}</dt><dd>{fmt(u.carpetSqft ?? 0)} {t("u.sqft")}</dd></div>
            <div><dt>{tc("unit.super")}</dt><dd>{fmt(u.superSqft ?? 0)} {t("u.sqft")}</dd></div>
            <div><dt>{tc("unit.price")}</dt><dd>{formatINR(u.price, locale)}</dd></div>
            <div className={s.wide}><dt>{tc("unit.rera")}</dt><dd>{TOWER.rera} · {TOWER.reraSite}</dd></div>
          </dl>
        </div>

        {/* plan -> interior */}
        <div className={`panel ${s.planPanel}`}>
          <div className={s.panelHd}>
            <div>
              <span className="mono-label">{t("units.flat", { no: u.no })} · <span className="status" style={{ ["--c" as string]: STATUS_COLOR[u.status] }}>{tc(`status.${u.status}`)}</span></span>
              <p className={s.panelTitle}>{t("units.plan.title", { type, facing })}</p>
            </div>
            <span className="cr">{tc("credits.n", { n: fmt(serviceById("interior3d").credits) })}</span>
          </div>
          <div className={s.planPaper}>
            <FloorPlanSvg type={type} facing={facing} className={s.planSvg} />
          </div>
          <span className="mono-label">{t("units.toInterior")}</span>
          <ol className={s.miniSteps}>
            {["units.step1", "units.step2", "units.step3"].map((k, i) => (
              <li key={k}><small>{String(i + 1).padStart(2, "0")}</small><span>{t(k)}</span></li>
            ))}
          </ol>
          <p className={s.aiNote}><Icon name="spark" size={13} />{tc("label.ai")}</p>
        </div>
      </div>
    </section>
  );
}
