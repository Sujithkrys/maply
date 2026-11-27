"use client";
import Link from "next/link";
import { PROJECTS } from "@/lib/mock";
import { LayoutSvg } from "@/components/LayoutSvg";
import { MiniTower } from "@/components/app/MiniTower";
import { StatusSummary } from "@/components/app/StatusSummary";
import { Icon } from "@/components/app/icons";
import { useFmt } from "@/components/app/format";
import { PageHead } from "@/components/app/parts";
import { ComplianceChip, ReraMissingBanner } from "@/components/compliance/ComplianceStrip";
import s from "@/components/app/app.module.css";
import p from "@/components/app/Projects.module.css";

export default function ProjectsPage() {
  const f = useFmt();
  const { t } = f;
  return (
    <div className={s.page}>
      <PageHead eyebrow={t("proj.eyebrow")} title={t("proj.title")} lead={t("proj.sub")}
        actions={<span className={s.count}>{t("proj.count", { n: f.num(PROJECTS.length) })}</span>} />

      <div className={p.grid}>
        {PROJECTS.map((pr) => {
          const minPrice = Math.min(...pr.units.map((u) => u.price));
          const rate = pr.kind === "plot"
            ? t("proj.rate.yd", { rate: f.inr(pr.ratePerSqYd ?? 0) })
            : t("proj.rate.ft", { rate: f.inr(pr.ratePerSqft ?? 0) });
          return (
            <Link key={pr.id} href={`/app/projects/${pr.id}`} className={p.card}>
              <div className={`${p.thumb} ${s.layoutTheme}`}>
                {pr.kind === "plot" ? <LayoutSvg project={pr} showLabels={false} /> : <MiniTower project={pr} />}
                <span className={p.kind}><Icon name={pr.kind === "plot" ? "layout" : "building"} size={12} />{t(`proj.kind.${pr.kind}`)}</span>
                <span className={p.units}>{t("proj.units", { n: f.num(pr.units.length) })}</span>
              </div>
              <div className={p.body}>
                <div className={p.titleRow}>
                  <span className={`mono-label ${p.where}`}><Icon name="pin" size={11} />{pr.locality} · {pr.city}</span>
                  <h2 className={p.name}>{pr.name}</h2>
                  <span className={p.dev}>{pr.developer}</span>
                  <ComplianceChip project={pr} />
                </div>
                {!pr.rera && <ReraMissingBanner compact />}
                <div className={p.meta}>
                  <div><span>RERA</span><b>{pr.rera || "—"}</b></div>
                  <div><span>{t("proj.approval")}</span><b>{pr.approval}</b></div>
                </div>
                <StatusSummary units={pr.units} />
                <div className={p.foot}>
                  <span className={p.rate}>
                    {t("proj.from", { price: f.inr(minPrice) })}
                    <small>{rate}{pr.tower ? ` · ${t("proj.tower", { name: pr.tower.name, f: f.num(pr.tower.floors), n: f.num(pr.tower.flatsPerFloor) })}` : ""}</small>
                  </span>
                  <span className={p.go}>{t("proj.open")}<Icon name="arrowRight" size={14} /></span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
