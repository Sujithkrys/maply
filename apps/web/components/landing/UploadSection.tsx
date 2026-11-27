"use client";
import { useState } from "react";
import { MOCK_BROKER, projectById, unitById } from "@/lib/mock";
import type { ServiceId } from "@/lib/services";
import { formatINR, formatNumber } from "@/lib/i18n";
import { LayoutSvg } from "@/components/LayoutSvg";
import { QrMark, SurveyArt } from "./SurveyArt";
import { useLandingT } from "./useLandingT";
import s from "./Landing.module.css";

const STEPS: ServiceId[] = ["layout", "facing", "studio3d", "onepager"];
const UNIT = unitById("sunrise-meadows:42")!;
const PROJECT = projectById(UNIT.projectId)!;

export function UploadSection() {
  const { t, tc, locale } = useLandingT();
  const [active, setActive] = useState(0);
  const facing = UNIT.facing.map((f) => tc(`facing.${f}`)).join(" + ");

  return (
    <section id="how" className={`${s.pad} ${s.split}`}>
      <div data-reveal>
        <span className="eyebrow">{t("how.eyebrow")}</span>
        <h2 className={`h2 ${s.h2}`}>{t("how.title")}</h2>
        <p className={`lead ${s.leadSm}`}>{t("how.lead")}</p>
        <ol className={s.steps}>
          {STEPS.map((id, i) => (
            <li key={id} className={active === i ? s.on : undefined}>
              <button type="button" onClick={() => setActive(i)} aria-expanded={active === i}>
                <small>{String(i + 1).padStart(2, "0")}</small>
                <span>{tc(`service.${id}`)}</span>
              </button>
              {active === i && <p>{tc(`service.${id}.desc`)}</p>}
            </li>
          ))}
        </ol>
      </div>

      <div className={s.artWrap} data-reveal>
        <div className={s.art}>
          <SurveyArt className={s.artBg} />
          <article className={s.sheetCard}>
            <div className={s.sheetHd}>
              <span>{tc("service.onepager")}</span>
              <span className={s.ready}><i />{t("how.card.ready")}</span>
            </div>
            <h3 className={s.sheetTitle}>{t("how.card.plot", { no: UNIT.no, facing })}</h3>
            <p className={s.sheetSub}>
              {t("how.card.sub", { project: PROJECT.name, locality: PROJECT.locality, area: formatNumber(UNIT.areaSqYd ?? 0, locale), road: UNIT.roadWidthFt ?? 0 })}
            </p>
            <div className={s.sheetMap}>
              <LayoutSvg project={PROJECT} selectedId={UNIT.id} showLabels={false} />
            </div>
            <div className={s.sheetFacts}>
              <span><small>{tc("unit.size")}</small>{UNIT.widthFt} × {UNIT.depthFt} {t("u.ft")}</span>
              <span><small>{tc("unit.facing")}</small>{facing}</span>
              <span><small>{tc("unit.price")}</small>{formatINR(UNIT.price, locale)}</span>
            </div>
            <div className={s.rera}>
              <QrMark size={38} seed={PROJECT.reraSite} />
              <span>
                TG RERA {PROJECT.rera} · {PROJECT.reraSite}<br />
                {t("how.card.agent", { no: MOCK_BROKER.reraAgentNo })} · {MOCK_BROKER.agency} · {MOCK_BROKER.phone}<br />
                {t("how.card.ai")}
              </span>
            </div>
          </article>
        </div>
        <p className={s.artCaption}>{tc("label.indicative")}</p>
      </div>
    </section>
  );
}
