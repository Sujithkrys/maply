"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { useApp } from "@/lib/store";
import { Icon } from "./icons";
import { useFmt } from "./format";
import st from "./ConfirmSpend.module.css";

/** 1 credit ≈ ₹1 (lib/services.ts). */
export const CREDIT_INR = 1;

/** "◆50 ≈ ₹50" */
export function CreditInr({ n }: { n: number }) {
  const f = useFmt();
  return (
    <span className={st.pair}>
      <span className="cr"><Icon name="diamond" size={9} /> {f.num(n)}</span>
      <span className={st.inr}>≈ ₹{f.num(n * CREDIT_INR)}</span>
    </span>
  );
}

/**
 * Confirm-before-spend bottom sheet: service name, cost with ₹ equivalent, balance before/after.
 * Render it only while open; Escape / backdrop cancels.
 */
export function ConfirmSpend({ title, detail, amount, onConfirm, onCancel }: {
  title: string; detail?: string; amount: number; onConfirm: () => void; onCancel: () => void;
}) {
  const f = useFmt();
  const { t } = f;
  const balance = useApp((s) => s.credits);
  const after = balance - amount;
  const short = after < 0;
  const ok = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    ok.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onCancel(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div className={st.backdrop} onClick={(e) => { if (e.target === e.currentTarget) onCancel(); }}>
      <div className={st.sheet} role="dialog" aria-modal="true" aria-labelledby="cs-title">
        <span className={st.grip} aria-hidden="true" />
        <span className="mono-label">{t("cs.eyebrow")}</span>
        <h2 id="cs-title" className={st.title}>{title}</h2>
        {detail && <p className={st.detail}>{detail}</p>}
        <div className={st.cost}>
          <span className={st.costVal}><Icon name="diamond" size={16} />{f.num(amount)}</span>
          <span className={st.costInr}>≈ ₹{f.num(amount * CREDIT_INR)}</span>
        </div>
        <dl className={st.rows}>
          <div><dt>{t("cs.before")}</dt><dd>◆ {f.num(balance)} <small>≈ ₹{f.num(balance * CREDIT_INR)}</small></dd></div>
          <div><dt>{t("cs.after")}</dt><dd className={short ? st.neg : undefined}>◆ {f.num(Math.max(after, 0))} <small>≈ ₹{f.num(Math.max(after, 0) * CREDIT_INR)}</small></dd></div>
        </dl>
        {short ? (
          <div className={st.short}>
            <p>{t("run.short", { n: f.num(amount), b: f.num(balance) })}</p>
            <div className={st.actions}>
              <button className="btn btn-ghost btn-lg" onClick={onCancel}>{t("cs.cancel")}</button>
              <Link href="/app/credits" className="btn btn-primary btn-lg">{t("run.topup")}</Link>
            </div>
          </div>
        ) : (
          <div className={st.actions}>
            <button className="btn btn-outline btn-lg" onClick={onCancel}>{t("cs.cancel")}</button>
            <button ref={ok} className="btn btn-primary btn-lg" onClick={onConfirm}>{t("cs.confirm", { n: f.num(amount) })}</button>
          </div>
        )}
        <p className={st.note}><Icon name="shield" size={13} />{t("cs.note")}</p>
      </div>
    </div>
  );
}
