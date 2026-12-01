"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { LOCALES, useT, type Locale } from "@/lib/i18n";
import { backend } from "@/lib/i18n/dict/backend";
import { isBackend } from "@/lib/supabase/env";
import { LogoUpload } from "@/components/backend/LogoUpload";
import { daysUntil } from "@/lib/compliance";
import { useApp } from "@/lib/store";
import { Icon } from "@/components/app/icons";
import { useFmt, useReady } from "@/components/app/format";
import { PageHead } from "@/components/app/parts";
import { BrandHeader } from "@/components/app/BrandHeader";
import s from "@/components/app/app.module.css";
import k from "@/components/app/Settings.module.css";

const BRAND_PRESETS = ["#0F766E", "#1D4ED8", "#B91C1C", "#7C3AED", "#B45309", "#16171A"];

export default function SettingsPage() {
  const ready = useReady();
  const f = useFmt();
  const { t } = f;
  const user = useApp((x) => x.user);
  const branding = useApp((x) => x.branding);
  const setBranding = useApp((x) => x.setBranding);
  const updateUser = useApp((x) => x.updateUser);
  const tb = useT(backend);
  const signOut = useApp((x) => x.signOut);
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  if (!ready || !user) return <div className={s.skeletonPage}><div className="skeleton" style={{ width: 240, height: 28 }} /></div>;
  const days = daysUntil(branding.reraExpiry);
  // client links use this for their Call / WhatsApp buttons
  const hasContact = !!(branding.whatsapp?.replace(/\D/g, "") || user.phone?.replace(/\D/g, ""));

  return (
    <div className={s.page}>
      <PageHead eyebrow={t("set.eyebrow")} title={t("set.title")} lead={t("set.sub")} />
      <div className={k.work}>
        <div className={k.form}>
          <section className={k.card}>
            <h2 className={k.h}>{t("set.identity")}</h2>
            <div className={k.grid2}>
              <Field label={t("set.name")}><input className="input" value={user.name} onChange={(e) => updateUser({ name: e.target.value })} /></Field>
              <Field label={t("set.agency")}><input className="input" value={user.agency} onChange={(e) => updateUser({ agency: e.target.value })} /></Field>
              <Field label={t("set.logo")} hint={t("set.logo.hint")}><input className="input" value={branding.logoText ?? ""} maxLength={4} onChange={(e) => setBranding({ logoText: e.target.value.toUpperCase() })} /></Field>
              <Field label={t("set.photo")} hint={t("set.photo.hint")}><input className="input" value={branding.photo ?? ""} maxLength={3} placeholder={user.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2)} onChange={(e) => setBranding({ photo: e.target.value.toUpperCase() })} /></Field>
            </div>
            {isBackend() && (
              // not a <label>: it holds buttons and a hidden file input
              <div className={k.field}>
                <span className={k.label}>{tb("logo.alt")}</span>
                <LogoUpload />
                <small className={k.hint}>{tb("logo.hint")}</small>
              </div>
            )}
            <Field label={t("set.color")}>
              <div className={k.swatches} role="radiogroup" aria-label={t("set.color")}>
                {BRAND_PRESETS.map((c) => (
                  <button key={c} role="radio" aria-checked={branding.color === c} className={`${k.sw} ${branding.color === c ? k.on : ""}`} style={{ background: c }} onClick={() => setBranding({ color: c })} aria-label={c}>
                    {branding.color === c && <Icon name="check" size={14} />}
                  </button>
                ))}
              </div>
            </Field>
          </section>

          <section className={k.card}>
            <h2 className={k.h}>{t("set.contact")}</h2>
            <div className={k.grid2}>
              <Field label={t("set.phone")} hint={t("set.phone.hint")}><input className="input" type="tel" inputMode="tel" dir="ltr" value={user.phone ?? ""} onChange={(e) => updateUser({ phone: e.target.value })} placeholder="+91 98480 12345" /></Field>
              <Field label={t("set.wa")} hint={t("set.wa.hint")}><input className="input" type="tel" inputMode="tel" value={branding.whatsapp ?? ""} onChange={(e) => setBranding({ whatsapp: e.target.value })} placeholder="+91 98480 12345" /></Field>
              <Field label={t("set.lang")} hint={t("set.lang.hint")}>
                <span className={s.selectWrap} style={{ width: "100%" }}>
                  <select className={`${s.select} ${k.select}`} value={branding.outputLocale} onChange={(e) => setBranding({ outputLocale: e.target.value as Locale })}>
                    {LOCALES.map((l) => <option key={l.code} value={l.code}>{l.native} · {l.name}</option>)}
                  </select>
                  <Icon name="chevronDown" size={14} />
                </span>
              </Field>
            </div>
            {!hasContact && <p className={k.warn}><Icon name="info" size={14} />{tb("set.contactNeeded")}</p>}
          </section>

          <section className={k.card}>
            <h2 className={k.h}>{t("set.rera")}</h2>
            <div className={k.grid2}>
              <Field label={t("set.reraNo")}><input className="input" value={user.reraAgentNo ?? ""} onChange={(e) => updateUser({ reraAgentNo: e.target.value.toUpperCase() })} placeholder="A024000XXXXX" /></Field>
              <Field label={t("set.reraExpiry")}><input className="input" type="date" value={branding.reraExpiry ?? ""} onChange={(e) => setBranding({ reraExpiry: e.target.value })} /></Field>
            </div>
            {!user.reraAgentNo && <p className={k.warn}><Icon name="info" size={14} />{t("set.reraMissing")}</p>}
            {days !== null && days <= 60 && <p className={`${k.warn} ${days < 0 ? k.bad : ""}`}><Icon name="clock" size={14} />{days < 0 ? t("set.reraExpired") : t("set.reraSoon", { n: f.num(days) })}</p>}
            <label className={k.toggle}>
              <input type="checkbox" checked={branding.showDeveloperName} onChange={(e) => setBranding({ showDeveloperName: e.target.checked })} />
              <span className={k.switch} aria-hidden="true" />
              <span><b>{t("set.dev")}</b><small>{t("set.dev.hint")}</small></span>
            </label>
          </section>
          {isBackend() && (
            <section className={k.card}>
              <h2 className={k.h}>{tb("signout.title")}</h2>
              <div className={k.field}>
                <button type="button" className="btn btn-outline" style={{ alignSelf: "flex-start" }} disabled={leaving} aria-busy={leaving}
                  onClick={async () => { setLeaving(true); await signOut({ everywhere: true }); router.replace("/signin"); }}>
                  {leaving ? tb("signout.all.busy") : tb("signout.all")}
                </button>
                <small className={k.hint}>{tb("signout.all.hint")}</small>
              </div>
            </section>
          )}
          <p className={s.note}><Icon name="check" size={13} />{t("set.saved")}</p>
        </div>

        <aside className={k.previewCol}>
          <span className="mono-label">{t("set.preview")}</span>
          <div className={k.preview}>
            <BrandHeader />
            <div className={k.previewBody}>
              <div className="skeleton" style={{ height: 120, animation: "none" }} />
              <div className={k.previewLines}><span /><span /><span /></div>
            </div>
          </div>
          <p className={s.note}><Icon name="info" size={13} />{t("set.preview.note")}</p>
        </aside>
      </div>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className={k.field}>
      <span className={k.label}>{label}</span>
      {children}
      {hint && <small className={k.hint}>{hint}</small>}
    </label>
  );
}
