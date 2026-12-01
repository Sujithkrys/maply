"use client";
import { useEffect, useRef, useState } from "react";
import { CREDIT_PACKS, SERVICES, type PackId } from "@/lib/services";
import { useApp } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { backend } from "@/lib/i18n/dict/backend";
import { isBackend } from "@/lib/supabase/env";
import { canTestGrant } from "@/lib/backend/api";
import { Cr, Icon, SERVICE_ICON, type IconName } from "@/components/app/icons";
import { useFmt, type Fmt } from "@/components/app/format";
import { Empty, PageHead } from "@/components/app/parts";
import { CreditInr } from "@/components/app/ConfirmSpend";
import s from "@/components/app/app.module.css";
import c from "@/components/app/Credits.module.css";

const FEATURES: Partial<Record<PackId | "try", { k: string; v?: Record<string, string> }[]>> = {
  try: [{ k: "pack.f.all" }, { k: "pack.f.wa" }],
  starter: [{ k: "pack.f.all" }, { k: "pack.f.brand" }, { k: "pack.f.wa" }],
  broker: [{ k: "pack.f.everything", v: { pack: "starter" } }, { k: "pack.f.library" }, { k: "pack.f.tracking" }],
  team: [{ k: "pack.f.everything", v: { pack: "broker" } }, { k: "pack.f.team" }, { k: "pack.f.priority" }],
};
const POLICY: { k: string; icon: IconName }[] = [
  { k: "pol.gst", icon: "info" }, { k: "pol.valid", icon: "clock" }, { k: "pol.refund", icon: "shield" }, { k: "pol.closed", icon: "wallet" },
];

export default function CreditsPage() {
  const f = useFmt();
  const { t } = f;
  const credits = useApp((st) => st.credits);
  const ledger = useApp((st) => st.ledger);
  const refreshCredits = useApp((st) => st.refreshCredits);
  const [checkout, setCheckout] = useState<PackId | null>(null);
  // backend: the balance + ledger are server truth; re-read them on open (no-op in mock mode)
  useEffect(() => { void refreshCredits(); }, [refreshCredits]);
  // backend: only allowlisted test accounts get the mock checkout; real brokers see "not live yet"
  const [canPay, setCanPay] = useState<boolean>(!isBackend());
  useEffect(() => { if (isBackend()) void canTestGrant().then(setCanPay); }, []);
  const packsRef = useRef<HTMLElement>(null);
  const layoutCost = SERVICES.find((x) => x.id === "layout")!.credits;
  const sceneCost = SERVICES.find((x) => x.id === "studio3d")!.credits;

  return (
    <div className={s.page}>
      <PageHead eyebrow={t("cr.eyebrow")} title={t("cr.title")} lead={t("cr.sub")} />

      <section className={c.hero}>
        <div>
          <span className={c.heroLabel}>{t("cr.balance")}</span>
          <div className={c.heroVal}><Icon name="diamond" size={26} />{f.num(credits)}<small>≈ ₹{f.num(credits)}</small></div>
          <p className={c.heroSub}>{t("cr.approx", { n: f.num(Math.floor(credits / layoutCost)), m: f.num(Math.floor(credits / sceneCost)) })}</p>
        </div>
        <div className={c.heroActions}>
          <button className={`btn ${c.heroBtn}`} onClick={() => packsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}>{t("cr.packs")}<Icon name="arrowRight" size={14} /></button>
        </div>
      </section>

      <section className={s.section} ref={packsRef} style={{ scrollMarginTop: 80 }}>
        <h2 className={s.sectionTitle}>{t("cr.packs")}</h2>
        <div className={c.packs}>
          {CREDIT_PACKS.map((p) => {
            const featured = "featured" in p && p.featured;
            return (
              <div key={p.id} className={`${c.pack} ${featured ? c.featured : ""}`}>
                {featured && <span className={`tag ${c.featTag}`}>{t("pack.featured")}</span>}
                <span className={c.packName}>{t(`pack.${p.id}`)}</span>
                <div className={c.packPrice}>{f.inr(p.priceInr)}</div>
                <div className={c.packCredits}>
                  <Cr n={f.num(p.credits)} />
                  <span>{t("pack.rate", { r: (p.priceInr / p.credits).toFixed(2) })}</span>
                </div>
                <p className={c.packBlurb}>{t(`pack.${p.id}.blurb`)}</p>
                <ul className={c.feat}>
                  {(FEATURES[p.id] ?? []).map((x) => (
                    <li key={x.k}><Icon name="check" size={14} />{t(x.k, x.v ? { pack: t(`pack.${x.v.pack}`) } : undefined)}</li>
                  ))}
                </ul>
                <button className={`btn ${featured ? "btn-primary" : "btn-outline"} btn-block`} onClick={() => setCheckout(p.id)}>
                  {t("pack.buy", { n: f.num(p.credits) })}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <section className={s.section}>
        <h2 className={s.sectionTitle}>{t("pol.title")}</h2>
        <div className={`hairline-grid ${c.policy}`}>
          {POLICY.map((x) => <div key={x.k}><Icon name={x.icon} size={18} />{t(x.k)}</div>)}
        </div>
      </section>

      <div className={s.cols2}>
        <section className={s.section}>
          <h2 className={s.sectionTitle}>{t("lg.title")}</h2>
          {ledger.length === 0 ? <Empty icon="wallet" title={t("empty.ledger")} /> : (
            <div className={c.tableWrap}>
              <table className={c.table}>
                <thead><tr><th>{t("lg.date")}</th><th>{t("lg.reason")}</th><th className={c.num}>{t("lg.amount")}</th></tr></thead>
                <tbody>
                  {ledger.map((e) => (
                    <tr key={e.id}>
                      <td className={c.dateCell}>{f.date(e.ts)}</td>
                      <td>{f.reason(e.reason)}</td>
                      <td className={`${c.num} ${e.delta > 0 ? c.plus : ""}`}>{e.delta > 0 ? "+" : "−"}{f.num(Math.abs(e.delta))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <section className={s.section}>
          <h2 className={s.sectionTitle}>{t("cost.title")}</h2>
          <div className={c.tableWrap}>
            <table className={c.table}>
              <thead><tr><th>{t("cost.service")}</th><th className={c.hideSm}>{t("cost.for")}</th><th className={c.num}>{t("cost.credits")}</th></tr></thead>
              <tbody>
                {SERVICES.map((x) => (
                  <tr key={x.id}>
                    <td><span className={c.svcCell}><Icon name={SERVICE_ICON[x.id]} size={16} />{f.service(x.id)}</span></td>
                    <td className={c.hideSm}>{t(x.appliesTo.length > 1 ? "cost.both" : x.appliesTo[0] === "plot" ? "cost.plot" : "cost.flat")}</td>
                    <td className={c.num}><CreditInr n={x.credits} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {checkout && (canPay ? <Checkout id={checkout} f={f} onClose={() => setCheckout(null)} /> : <PaymentsSoon f={f} onClose={() => setCheckout(null)} />)}
    </div>
  );
}

/** Backend mode, real brokers: no fake UPI/card step, just say payments are not live yet. */
function PaymentsSoon({ f, onClose }: { f: Fmt; onClose: () => void }) {
  const tb = useT(backend);
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className={c.backdrop} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={c.modal} role="dialog" aria-modal="true" aria-labelledby="pay-soon-title">
        <div className={c.modalHead}>
          <h2 id="pay-soon-title">{tb("pay.title")}</h2>
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label={f.t("co.cancel")}><Icon name="close" size={16} /></button>
        </div>
        <p className={c.mock} role="status"><Icon name="info" size={13} />{tb("pay.unavailable")}</p>
        <button ref={first} className="btn btn-primary btn-block" onClick={onClose}>{tb("pay.close")}</button>
      </div>
    </div>
  );
}

function Checkout({ id, f, onClose }: { id: PackId; f: Fmt; onClose: () => void }) {
  const { t } = f;
  const pack = CREDIT_PACKS.find((p) => p.id === id)!;
  const buyPack = useApp((st) => st.buyPack);
  const credits = useApp((st) => st.credits);
  const [method, setMethod] = useState<"upi" | "card">("upi");
  const [phase, setPhase] = useState<"form" | "paying" | "done">("form");
  const [refused, setRefused] = useState(false);
  const tb = useT(backend);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const first = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); if (timer.current) clearTimeout(timer.current); };
  }, [onClose]);

  const pay = () => {
    setPhase("paying");
    setRefused(false);
    timer.current = setTimeout(async () => {
      // backend: only allowlisted test accounts get a mock top-up; everyone else sees "not live yet"
      const ok = await buyPack(id);
      setPhase(ok ? "done" : "form");
      setRefused(!ok);
    }, 1300);
  };

  return (
    <div className={c.backdrop} onClick={(e) => { if (e.target === e.currentTarget && phase !== "paying") onClose(); }}>
      <div className={c.modal} role="dialog" aria-modal="true" aria-labelledby="co-title">
        <div className={c.modalHead}>
          <h2 id="co-title">{phase === "done" ? t("co.success") : t("co.title")}</h2>
          <button ref={first} className="btn btn-ghost btn-sm" onClick={onClose} disabled={phase === "paying"} aria-label={t("co.cancel")}><Icon name="close" size={16} /></button>
        </div>
        {phase === "done" ? (
          <div className={c.success} role="status">
            <span className={c.successMark}><Icon name="check" size={24} /></span>
            <b>{t("co.success")}</b>
            <p>{t("co.success.body", { n: f.num(pack.credits), b: f.num(credits) })}</p>
            <button className="btn btn-primary btn-block" onClick={onClose} style={{ marginTop: 8 }}>{t("co.done")}</button>
          </div>
        ) : (
          <>
            <div className={c.summary}>
              <div><span>{t("co.summary", { pack: t(`pack.${id}`) })}</span><b>{t("pack.creditsN", { n: f.num(pack.credits) })}</b></div>
              <div><span>{t("co.total")}</span><b>{f.inr(pack.priceInr)}</b></div>
            </div>
            <span className="mono-label">{t("co.method")}</span>
            <div className={c.methods} role="radiogroup" aria-label={t("co.method")}>
              <button role="radio" aria-checked={method === "upi"} className={`${c.method} ${method === "upi" ? c.on : ""}`} onClick={() => setMethod("upi")} disabled={phase === "paying"}>
                <Icon name="qr" size={18} /><b>{t("co.upi")}</b><small>{t("co.upi.sub")}</small>
              </button>
              <button role="radio" aria-checked={method === "card"} className={`${c.method} ${method === "card" ? c.on : ""}`} onClick={() => setMethod("card")} disabled={phase === "paying"}>
                <Icon name="card" size={18} /><b>{t("co.card")}</b><small>{t("co.card.sub")}</small>
              </button>
            </div>
            <button className="btn btn-primary btn-lg btn-block" onClick={pay} disabled={phase === "paying"}>
              {phase === "paying" ? t("co.paying") : t("co.pay", { price: f.inr(pack.priceInr) })}
            </button>
            {refused && <p className={c.mock} role="alert"><Icon name="info" size={13} />{tb("pay.unavailable")}</p>}
            <p className={c.mock}><Icon name="info" size={13} />{t("co.mock")}</p>
          </>
        )}
      </div>
    </div>
  );
}
