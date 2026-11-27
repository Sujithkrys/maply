"use client";
import Link from "next/link";
import { MY_UNIT_IDS, type Project, type Unit } from "@/lib/mock";
import { useApp } from "@/lib/store";
import { Icon } from "./icons";
import { statusStyle, unitHref, useFmt } from "./format";
import { FactsGrid } from "./parts";
import { ServiceRunner } from "./ServiceRunner";
import d from "./ProjectDetail.module.css";

/** Right-hand inspector (sticky on desktop, bottom sheet on phones) for the selected unit. */
export function UnitInspector({ project, unit, onClose }: { project: Project; unit: Unit | undefined; onClose: () => void }) {
  const f = useFmt();
  const { t, tc } = f;
  const shortlist = useApp((s) => s.shortlist) ?? MY_UNIT_IDS;
  const toggle = useApp((s) => s.toggleShortlist);

  if (!unit) {
    return (
      <aside className={`${d.inspector} ${d.idle}`} aria-label={t("insp.empty.title")}>
        <div className={d.inspEmpty}>
          <span className={d.inspEmptyIcon}><Icon name={project.kind === "plot" ? "layout" : "building"} size={18} /></span>
          <b>{t("insp.empty.title")}</b>
          <p>{t("insp.empty.body")}</p>
        </div>
      </aside>
    );
  }

  const inList = shortlist.includes(unit.id);
  return (
    <>
      <button className={d.sheetBackdrop} aria-label={t("insp.close")} onClick={onClose} />
      <aside className={d.inspector} aria-label={f.unitName(unit)}>
        <div className={d.inspHead}>
          <div className={d.inspTitle}>
            <span className="mono-label">{project.name}</span>
            <h2>{f.unitName(unit)}</h2>
            <span className="status" style={statusStyle(unit.status)}>{f.status(unit.status)}</span>
          </div>
          <button className={`btn btn-ghost btn-sm ${d.close}`} onClick={onClose} aria-label={t("insp.close")}><Icon name="close" size={16} /></button>
        </div>
        <div className={d.inspPrice}>
          <span className="mono-label">{tc("unit.price")}</span>
          <b>{f.inr(unit.price)}</b>
        </div>
        <div className={d.inspActions}>
          <span className={d.inspSub}>{t("insp.facts")}</span>
          <FactsGrid facts={f.facts(unit, project)} />
        </div>
        <div className={d.inspActions}>
          <button className={`btn ${inList ? "btn-outline" : "btn-primary"} btn-block`} onClick={() => toggle(unit.id, MY_UNIT_IDS)}>
            <Icon name={inList ? "check" : "plus"} size={14} />{inList ? t("insp.remove") : t("insp.add")}
          </button>
          <Link href={unitHref(unit.id)} className="btn btn-ghost btn-block">{t("insp.openUnit")}<Icon name="arrowRight" size={14} /></Link>
        </div>
        <div className={d.inspActions}>
          <span className={d.inspSub}>{t("insp.create")}</span>
          <ServiceRunner key={unit.id} unit={unit} />
        </div>
        {unit.kind === "plot" && <p className={d.indicative}><Icon name="info" size={13} />{tc("label.indicative")}</p>}
      </aside>
    </>
  );
}
