"use client";
import Link from "next/link";
import { useState } from "react";
import { projectById, unitById } from "@/lib/mock";
import { SERVICES, type ServiceId } from "@/lib/services";
import { useApp } from "@/lib/store";
import { Icon, SERVICE_ICON } from "@/components/app/icons";
import { outputHref, useFmt } from "@/components/app/format";
import { Empty, PageHead } from "@/components/app/parts";
import { CreditInr } from "@/components/app/ConfirmSpend";
import s from "@/components/app/app.module.css";
import o from "@/components/app/Outputs.module.css";

export default function OutputsPage() {
  const f = useFmt();
  const { t } = f;
  const outputs = useApp((st) => st.outputs);
  const [svc, setSvc] = useState<ServiceId | "all">("all");
  const shown = svc === "all" ? outputs : outputs.filter((x) => x.service === svc);
  const count = (id: ServiceId) => outputs.filter((x) => x.service === id).length;

  return (
    <div className={s.page}>
      <PageHead eyebrow={t("out.eyebrow")} title={t("out.title")} lead={t("out.sub")}
        actions={<span className={s.count}>{t("out.count", { n: f.num(outputs.length) })}</span>} />

      {outputs.length === 0 ? (
        <Empty icon="onepager" title={t("empty.outputs.title")} body={t("empty.outputs.body")}
          action={<Link href="/app/units" className="btn btn-primary btn-sm">{t("mu.title")}</Link>} />
      ) : (
        <section className={s.section}>
          <div className={o.chips} role="group" aria-label={t("out.title")}>
            <button className={`chip ${s.chipBtn} ${svc === "all" ? "on" : ""}`} aria-pressed={svc === "all"} onClick={() => setSvc("all")}>
              {t("out.filter.all")} <span className={s.chipCount}>{f.num(outputs.length)}</span>
            </button>
            {SERVICES.map((x) => (
              <button key={x.id} className={`chip ${s.chipBtn} ${svc === x.id ? "on" : ""}`} aria-pressed={svc === x.id} onClick={() => setSvc(x.id)}>
                <Icon name={SERVICE_ICON[x.id]} size={14} />{f.service(x.id)} <span className={s.chipCount}>{f.num(count(x.id))}</span>
              </button>
            ))}
          </div>
          {shown.length === 0 ? <Empty icon={svc === "all" ? "onepager" : SERVICE_ICON[svc]} title={t("out.none")} /> : (
            <div className={o.grid}>
              {shown.map((x) => {
                const unit = unitById(x.unitId);
                const p = unit ? projectById(unit.projectId) : undefined;
                return (
                  <Link key={x.id} href={outputHref(x.service, x.unitId)} className={o.card}>
                    <div className={o.thumb}>
                      {p && <span className={o.svcTag}>{p.locality}</span>}
                      <span className={o.thumbIcon}><Icon name={SERVICE_ICON[x.service]} size={22} /></span>
                      <CreditInr n={x.credits} />
                    </div>
                    <div className={o.body}>
                      <b>{f.service(x.service)}</b>
                      <span>{unit ? f.unitName(unit) : x.unitId}{unit ? ` · ${f.size(unit)}` : ""}</span>
                      <span>{p?.name}{p ? ` · ${p.locality}` : ""}</span>
                    </div>
                    <div className={o.foot}>
                      <span className={o.when}>{f.dateTime(x.createdAt)}</span>
                      <span className={o.open}>{t("act.open")}<Icon name="arrowRight" size={13} /></span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
