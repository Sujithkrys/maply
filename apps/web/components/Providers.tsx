"use client";
import { useEffect } from "react";
import { useApp, useHydrated } from "@/lib/store";
import { LOCALES } from "@/lib/i18n";

/** Syncs persisted theme + locale onto <html> (data-theme, lang, dir). */
export function Providers({ children }: { children: React.ReactNode }) {
  const hydrated = useHydrated();
  const theme = useApp((s) => s.theme);
  const locale = useApp((s) => s.locale);
  useEffect(() => {
    if (!hydrated) return;
    const el = document.documentElement;
    el.dataset.theme = theme;
    el.lang = locale;
    el.dir = LOCALES.find((l) => l.code === locale)?.dir ?? "ltr";
  }, [hydrated, theme, locale]);
  return <>{children}</>;
}
