"use client";
import { useT } from "@/lib/i18n";
import { backend } from "@/lib/i18n/dict/backend";
import { useToasts } from "@/lib/toast";
import s from "./backend.module.css";

/** Bottom-centre toasts for save/spend/link errors (backend mode). Polite live region, dismissable. */
export function Toaster() {
  const items = useToasts((x) => x.items);
  const dismiss = useToasts((x) => x.dismiss);
  const t = useT(backend);
  return (
    <div className={s.toasts} aria-live="polite" role="status">
      {items.map((x) => (
        <div key={x.id} className={`${s.toast} ${x.kind === "error" ? s.err : ""}`}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            {x.kind === "error"
              ? <><circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.4" /><path d="M8 4.6v4.2M8 11.2v.01" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></>
              : <path d="M3 8.4l3 3 7-7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />}
          </svg>
          <span>{t(x.key, x.vars)}</span>
          <button type="button" className={s.toastX} onClick={() => dismiss(x.id)} aria-label={t("toast.dismiss")}>
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
          </button>
        </div>
      ))}
    </div>
  );
}
