"use client";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { MOCK_BROKER, projectById, unitFromSlug, unitSlug } from "@/lib/mock";
import { useApp, useHydrated } from "@/lib/store";
import { LOCALES, formatINR, useT, type Locale } from "@/lib/i18n";
import { common } from "@/lib/i18n/dict/common";
import { sheets } from "@/lib/i18n/dict/sheets";
import { serviceById } from "@/lib/services";
import { useRunService } from "@/lib/useRunService";
import { Icon } from "@/components/map/icons";
import { Sheet, sheetTitle, type Broker } from "./Sheet";
import styles from "./onepager.module.css";

const SHEET_W = 794; // 210mm @ 96dpi

const PRINT_CSS = `
@page { size: A4; margin: 0; }
@media print {
  html, body { height: 297mm !important; overflow: hidden !important; background: #fff !important; }
  body * { visibility: hidden !important; }
  #op-sheet, #op-sheet * { visibility: visible !important; }
  [data-op-stage] { height: auto !important; overflow: visible !important; position: static !important; }
  [data-op-scaler] { transform: none !important; filter: none !important; }
  #op-sheet { position: absolute !important; left: 0 !important; top: 0 !important; width: 210mm !important; height: 297mm !important; min-height: 0 !important;
    box-shadow: none !important; border: 0 !important; border-radius: 0 !important; overflow: hidden !important;
    -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}`;

export function OnePagerView({ slug }: { slug: string }) {
  const hydrated = useHydrated();
  const t = useT(sheets);
  const tc = useT(common);
  const locale = useApp((s) => s.locale);
  const setLocale = useApp((s) => s.setLocale);
  const user = useApp((s) => s.user);
  const outputs = useApp((s) => s.outputs);
  const { state, run } = useRunService();

  const unit = unitFromSlug(slug);
  const project = unit ? projectById(unit.projectId) : undefined;

  const stageRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [sheetH, setSheetH] = useState(1123);

  useLayoutEffect(() => {
    const el = stageRef.current, sh = sheetRef.current;
    if (!el || !sh) return;
    const ro = new ResizeObserver(() => {
      setScale(Math.min(1, el.clientWidth / SHEET_W));
      setSheetH(sh.offsetHeight);
    });
    ro.observe(el); ro.observe(sh);
    return () => ro.disconnect();
  }, [hydrated, unit?.id]);

  useEffect(() => {
    if (hydrated && typeof window !== "undefined" && window.location.hash === "#facing") {
      setTimeout(() => document.getElementById("facing")?.scrollIntoView({ behavior: "smooth", block: "center" }), 120);
    }
  }, [hydrated]);

  if (!hydrated) {
    return <div className={styles.page}><div className="skeleton" style={{ width: "min(794px, 100%)", height: 600, margin: "40px auto" }} /></div>;
  }
  if (!unit || !project) {
    return (
      <div className={styles.page}>
        <div className={`panel ${styles.empty}`}>
          <h1 className="h3">{t("nf.title")}</h1>
          <p className="muted">{t("nf.body")}</p>
          <Link href="/app/units" className="btn btn-primary">{t("nf.cta")}</Link>
        </div>
      </div>
    );
  }

  const broker: Broker = user
    ? { name: user.name, agency: user.agency, phone: user.phone, reraAgentNo: user.reraAgentNo }
    : MOCK_BROKER;
  const purchased = outputs.some((o) => o.unitId === unit.id && o.service === "onepager") || state.status === "done";
  const svc = serviceById("onepager");
  const title = sheetTitle(unit, t, tc);
  const slugId = unitSlug(unit.id);

  const share = () => {
    const text = t("op.wa", {
      title, project: project.name, locality: project.locality, price: formatINR(unit.price, locale), rera: project.rera,
      name: broker.name, agency: broker.agency, phone: broker.phone ?? "",
    });
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${window.location.href.split("#")[0]}`)}`, "_blank", "noopener");
  };

  return (
    <div className={styles.page}>
      <style>{PRINT_CSS}</style>
      <div className={`${styles.toolbar} no-print`}>
        <div className={styles.tbLeft}>
          <Link href={`/app/units/${slugId}`} className="btn btn-ghost btn-sm"><Icon name="back" /> {t("op.back")}</Link>
          <div className={styles.tbTitle}>
            <span className="mono-label">{t("op.title")}</span>
            <b>{title}</b>
          </div>
        </div>
        <div className={styles.tbRight}>
          <label className={styles.langPick}>
            <span className="mono-label">{t("op.lang")}</span>
            <select className="input" value={locale} onChange={(e) => setLocale(e.target.value as Locale)}>
              {LOCALES.map((l) => <option key={l.code} value={l.code}>{l.native}</option>)}
            </select>
          </label>
          {purchased ? (
            <>
              <button className="btn btn-outline btn-sm" onClick={share}><Icon name="whatsapp" /> {t("op.whatsapp")}</button>
              <button className="btn btn-primary btn-sm" onClick={() => window.print()} title={t("op.printHint")}><Icon name="print" /> {t("op.print")}</button>
            </>
          ) : (
            <button className="btn btn-primary btn-sm" disabled={state.status === "running"} onClick={() => run("onepager", unit.id)}>
              {t("op.create")} <span className="cr">◆ {svc.credits}</span>
            </button>
          )}
        </div>
      </div>

      {state.status === "done" && (
        <div className={`${styles.notice} no-print`} role="status">
          <b>{t("op.ready")}</b> <span>{t("op.readyBody")}</span>
        </div>
      )}

      <div className={styles.stageOuter}>
        <div ref={stageRef} data-op-stage className={styles.stage} style={{ height: sheetH * scale }}>
          <div ref={sheetRef} data-op-scaler className={`${styles.scaler} ${purchased ? "" : styles.blurred}`}
            style={{ transform: `scale(${scale})` }} aria-hidden={!purchased || undefined}>
            <Sheet unit={unit} project={project} broker={broker} />
          </div>
          {!purchased && (
            <div className={`${styles.lock} no-print`}>
              <div className={`panel ${styles.lockCard}`}>
                <span className={styles.lockIcon}><Icon name="lock" size={18} /></span>
                <h2 className="title">{t("op.lock.title")}</h2>
                <p className="muted ui-sm">{t("op.lock.body")}</p>
                {state.status === "running" || state.log.length > 0 ? (
                  <div className="log" aria-live="polite">
                    <div className="faint">{t("op.creating")}</div>
                    {state.log.map((l, i) => <div key={i}>› {l}</div>)}
                  </div>
                ) : (
                  <button className="btn btn-primary btn-block" onClick={() => run("onepager", unit.id)}>
                    {t("op.create")} <span className="cr">◆ {svc.credits}</span>
                  </button>
                )}
                {state.status === "error" && (
                  <p className={styles.err}>
                    {t("err.credits")} <Link href="/app/credits">{t("err.buy")} →</Link>
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      <p className={`${styles.hint} no-print`}>{tc("label.mock")} · {t("op.printHint")}</p>
    </div>
  );
}
