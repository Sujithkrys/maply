"use client";
import Link from "next/link";
import { useState } from "react";
import { useT } from "@/lib/i18n";
import { appLog } from "@/lib/i18n/dict/app";
import type { Unit } from "@/lib/mock";
import { SERVICES, serviceById, type ServiceId } from "@/lib/services";
import { useApp } from "@/lib/store";
import { useRunService } from "@/lib/useRunService";
import { Cr, Icon, SERVICE_ICON } from "./icons";
import { outputHref, useFmt } from "./format";
import { ConfirmSpend, CreditInr } from "./ConfirmSpend";
import st from "./ServiceRunner.module.css";

/**
 * Service buttons with credit pills for one unit. Runs the (mock) job, streams the activity log,
 * then links to the result route. Key this component by unit id so state resets per unit.
 */
export function ServiceRunner({ unit, variant = "compact" }: { unit: Unit; variant?: "compact" | "full" }) {
  const f = useFmt();
  const { t, tc } = f;
  const tl = useT(appLog);
  const credits = useApp((s) => s.credits);
  const { state, run } = useRunService();
  const [active, setActive] = useState<ServiceId | null>(null);
  const [ask, setAsk] = useState<ServiceId | null>(null);
  const services = SERVICES.filter((s) => s.appliesTo.includes(unit.kind));
  const running = state.status === "running";

  const start = (id: ServiceId) => {
    setAsk(null);
    setActive(id);
    void run(id, unit.id);
  };

  const line = (raw: string) => {
    const ok = /✓\s*$/.test(raw);
    const base = raw.replace(/\s*✓\s*$/, "");
    return (
      <span>
        {tl(base)}{ok && <span className="ok"> ✓</span>}
      </span>
    );
  };

  return (
    <div className={`${st.runner} ${variant === "full" ? st.full : ""}`}>
      <div className={st.list}>
        {services.map((svc) => (
          <button key={svc.id} id={`svc-${svc.id}`} type="button" disabled={running}
            className={`${st.action} ${active === svc.id && state.status !== "idle" ? st.on : ""}`}
            onClick={() => setAsk(svc.id)}>
            <span className={st.icon}><Icon name={SERVICE_ICON[svc.id]} size={variant === "full" ? 17 : 15} /></span>
            <span className={st.text}>
              <em>{f.service(svc.id)}</em>
              {variant === "full" && <small>{tc(`service.${svc.id}.desc`)}</small>}
            </span>
            {variant === "full" ? <CreditInr n={svc.credits} /> : <Cr n={svc.credits} />}
          </button>
        ))}
      </div>

      {active && state.status !== "idle" && (
        <div className={st.result} aria-live="polite">
          {state.status === "error" ? (
            <div className={st.short}>
              <span>{t("run.short", { n: f.num(serviceById(active).credits), b: f.num(credits) })}</span>
              <Link href="/app/credits" className="btn btn-primary btn-sm">{t("run.topup")}</Link>
            </div>
          ) : (
            <>
              <div className="log">
                {state.log.map((l, i) => <div key={i} className={st.line}>{line(l)}</div>)}
                {running && <div className={`${st.line} ${st.working}`}>{t("run.working")}</div>}
              </div>
              {state.status === "done" && (
                <div className={st.ready}>
                  <span><Icon name="check" size={15} />{t("run.ready", { n: f.num(serviceById(active).credits) })}</span>
                  <Link href={outputHref(active, unit.id)} className="btn btn-primary btn-sm">
                    {t("run.open")} <Icon name="arrowRight" size={13} />
                  </Link>
                </div>
              )}
            </>
          )}
        </div>
      )}
      <p className={st.note}>{t("run.note")}</p>
      {ask && (
        <ConfirmSpend title={f.service(ask)} detail={`${f.unitName(unit)} · ${tc(`service.${ask}.desc`)}`}
          amount={serviceById(ask).credits} onConfirm={() => start(ask)} onCancel={() => setAsk(null)} />
      )}
    </div>
  );
}
