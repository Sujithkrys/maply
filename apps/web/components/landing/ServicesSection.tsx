"use client";
import { SERVICES } from "@/lib/services";
import { formatNumber } from "@/lib/i18n";
import { Icon } from "./icons";
import { SERVICE_ICON } from "./ProductMock";
import { useLandingT } from "./useLandingT";
import s from "./Landing.module.css";

export function ServicesSection() {
  const { t, tc, locale } = useLandingT();
  return (
    <section id="services" className={s.pad}>
      <div className={s.head} data-reveal>
        <div>
          <span className="eyebrow">{t("services.eyebrow")}</span>
          <h2 className={`h2 ${s.h2}`}>{t("services.title")}</h2>
        </div>
        <p className={`lead ${s.leadSm}`}>{t("services.lead")}</p>
      </div>
      <div className={`hairline-grid ${s.grid3}`} data-reveal>
        {SERVICES.map((svc, i) => {
          const forKey = svc.appliesTo.length > 1 ? "services.for.both" : svc.appliesTo[0] === "plot" ? "services.for.plot" : "services.for.flat";
          return (
            <div key={svc.id} className={s.svc}>
              <div className={s.svcTop}>
                <span className={s.num}>{String(i + 1).padStart(2, "0")}</span>
                <span className={s.ico}><Icon name={SERVICE_ICON[svc.id]} size={16} /></span>
              </div>
              <h3 className="title">{tc(`service.${svc.id}`)}</h3>
              <p>{tc(`service.${svc.id}.desc`)}</p>
              <div className={s.svcFoot}>
                <span className="cr">{tc("credits.n", { n: formatNumber(svc.credits, locale) })}</span>
                <span className="mono-label">{t(forKey)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
