"use client";
import { useEffect } from "react";
import { useHydrated } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { auth } from "@/lib/i18n/dict/auth";
import { backend } from "@/lib/i18n/dict/backend";
import { isBackend } from "@/lib/supabase/env";
import { LanguageSwitcher, ThemeToggle } from "@/components/Controls";
import { MarketingPanel } from "./MarketingPanel";
import { Info } from "./icons";
import s from "./auth.module.css";

function FormSkeleton() {
  return (
    <div className={s.skel} aria-hidden="true">
      <div className="skeleton" style={{ width: 96, height: 22 }} />
      <div className="skeleton" style={{ width: "70%", height: 28, marginTop: 18 }} />
      <div className="skeleton" style={{ width: "50%", height: 14 }} />
      <div className="skeleton" style={{ width: "100%", height: 44, marginTop: 18 }} />
      <div className="skeleton" style={{ width: "100%", height: 44 }} />
      <div className="skeleton" style={{ width: "100%", height: 44 }} />
    </div>
  );
}

/**
 * Okara-style split card centred on the oatmeal page: form on the left, dark marketing
 * panel on the right (stacks below on mobile). Content renders after the persisted store
 * has hydrated, so locale/theme/user never cause SSR mismatches.
 */
export function AuthFrame({ titleKey, children }: { titleKey: "doc.signin" | "doc.signup"; children: React.ReactNode }) {
  const hydrated = useHydrated();
  const t = useT(auth);
  const tb = useT(backend);

  useEffect(() => {
    if (hydrated) document.title = `${t(titleKey)} · maply`;
  }, [hydrated, t, titleKey]);

  return (
    <div className={s.page}>
      <div className={s.topbar}>
        {hydrated && <><LanguageSwitcher compact /><ThemeToggle /></>}
      </div>

      <main className={`${s.card} ${hydrated ? "reveal" : ""}`}>
        <span className={s.cross} aria-hidden="true">+</span>
        <span className={s.cross} aria-hidden="true">+</span>
        <span className={s.cross} aria-hidden="true">+</span>
        <span className={s.cross} aria-hidden="true">+</span>
        <section className={s.formSide}>{hydrated ? children : <FormSkeleton />}</section>
        {hydrated ? <MarketingPanel /> : <aside className={s.panel} aria-hidden="true" />}
      </main>

      {hydrated && <p className={s.foot}><Info /><span>{isBackend() ? tb("footer") : t("mock.footer")}</span></p>}
    </div>
  );
}
