"use client";
import { useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useApp } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { auth } from "@/lib/i18n/dict/auth";
import s from "./HelpButton.module.css";

/** Pilot placeholder for the support WhatsApp line (wa.me needs digits only). */
const SUPPORT_WA = "919000012345";

/** Which screen the broker is on, for the pre-filled support message. */
function pageKey(path: string): string {
  const seg = path.replace(/^\/app\/?/, "").split("/").filter(Boolean);
  if (seg[0] === "units" && seg[2] === "map") return "map";
  if (seg[0] === "units" && seg[2] === "onepager") return "onepager";
  const k = seg[0] ?? "dashboard";
  return ["projects", "units", "studio", "outputs", "credits", "links", "compare", "settings"].includes(k) ? k : "dashboard";
}

/**
 * Floating Help (bottom-right, above the mobile tab bar) for /app/* only. Opens a sheet with
 * WhatsApp support (pre-filled with the current screen), a call-back request and 3 short how-tos.
 * Mounted by components/Providers.tsx.
 */
export function HelpButton() {
  const t = useT(auth);
  const path = usePathname() ?? "/app";
  const user = useApp((x) => x.user);
  const [open, setOpen] = useState(false);
  const [callOpen, setCallOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [called, setCalled] = useState<string | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => { if (user?.phone) setPhone(user.phone); }, [user?.phone]);

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    sheetRef.current?.querySelector<HTMLElement>("a, button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); return; }
      if (e.key !== "Tab" || !sheetRef.current) return;
      const f = Array.from(sheetRef.current.querySelectorAll<HTMLElement>("a[href], button:not(:disabled), input, summary"));
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); (prev ?? btnRef.current)?.focus?.(); };
  }, [open]);

  const page = t(`help.page.${pageKey(path)}`);
  const msg = t("help.wa.msg", { page, path });
  const wa = `https://wa.me/${SUPPORT_WA}?text=${encodeURIComponent(msg)}`;
  const phoneOk = phone.replace(/\D/g, "").length >= 10;

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className={`${s.fab} no-print`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" /><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.6M12 17.2v.01" />
        </svg>
        <span>{t("help.open")}</span>
      </button>

      {open && (
        <div className={`${s.layer} no-print`}>
          <button type="button" className={s.scrim} aria-label={t("help.close")} tabIndex={-1} onClick={() => setOpen(false)} />
          <div ref={sheetRef} className={s.sheet} role="dialog" aria-modal="true" aria-labelledby={titleId}>
            <span className={s.grab} aria-hidden="true" />
            <div className={s.hd}>
              <div>
                <h2 id={titleId} className={s.title}>{t("help.title")}</h2>
                <p className={s.sub}>{t("help.sub")}</p>
              </div>
              <button type="button" className={`btn btn-ghost ${s.x}`} aria-label={t("help.close")} onClick={() => setOpen(false)}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </div>

            <a className={`${s.row} ${s.wa}`} href={wa} target="_blank" rel="noopener noreferrer">
              <span className={s.waIcon} aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.2a9.7 9.7 0 0 0-8.4 14.6L2.3 21.7l5-1.3A9.7 9.7 0 1 0 12 2.2zm0 17.7c-1.5 0-2.9-.4-4.1-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 1 1 12 19.9zm4.4-6c-.2-.1-1.4-.7-1.7-.8-.2-.1-.4-.1-.5.1l-.8 1c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.5-.4h-.5a.9.9 0 0 0-.7.3 2.8 2.8 0 0 0-.9 2.1c0 1.3.9 2.5 1 2.6.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.4-.6 1.6-1.1.2-.6.2-1 .1-1.1l-.5-.2z" /></svg>
              </span>
              <span className={s.rowText}><b>{t("help.wa")}</b><small>{t("help.wa.sub")}</small></span>
              <Chev />
            </a>

            {called ? (
              <p className={s.done} role="status">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" /></svg>
                <span>{t("help.call.done", { phone: called })}</span>
              </p>
            ) : callOpen ? (
              <form className={s.callForm} onSubmit={(e) => { e.preventDefault(); if (phoneOk) setCalled(phone.trim()); }}>
                <label className="label" htmlFor="help-phone">{t("help.call.on")}</label>
                <div className={s.callRow}>
                  <input id="help-phone" className="input" type="tel" inputMode="tel" autoComplete="tel" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98480 12345" />
                  <button type="submit" className="btn btn-primary" disabled={!phoneOk}>{t("help.call.send")}</button>
                </div>
              </form>
            ) : (
              <button type="button" className={s.row} onClick={() => setCallOpen(true)}>
                <span className={s.callIcon} aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M5 3.5h3.5l1.7 4.3-2.2 1.4a11 11 0 0 0 6.8 6.8l1.4-2.2 4.3 1.7V19a2 2 0 0 1-2 2A17 17 0 0 1 3 5.5a2 2 0 0 1 2-2z" /></svg>
                </span>
                <span className={s.rowText}><b>{t("help.call")}</b><small>{t("help.call.sub")}</small></span>
                <Chev />
              </button>
            )}

            <span className={s.label}>{t("help.howto")}</span>
            <div className={s.howto}>
              {[1, 2, 3].map((i) => (
                <details key={i}>
                  <summary>
                    <span>{t(`help.h${i}.q`)}</span>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                  </summary>
                  <p>{t(`help.h${i}.a`)}</p>
                </details>
              ))}
            </div>
            <p className={s.mock}>{t("help.mock")}</p>
          </div>
        </div>
      )}
    </>
  );
}

function Chev() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true" className={s.chev}>
      <path d="M6 3l5 5-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
