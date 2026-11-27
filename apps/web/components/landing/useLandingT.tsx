"use client";
import { createContext, useCallback, useContext, useMemo } from "react";
import { useApp, useHydrated } from "@/lib/store";
import { translate, type Locale } from "@/lib/i18n";
import { landing } from "@/lib/i18n/dict/landing";
import { common } from "@/lib/i18n/dict/common";

type TFn = (key: string, vars?: Record<string, string | number>) => string;
interface LandingI18n { t: TFn; tc: TFn; locale: Locale; hydrated: boolean }

const Ctx = createContext<LandingI18n | null>(null);

/**
 * Same lookup as useT(), but the persisted locale is only applied after the store has
 * rehydrated, so the server render (English) and the first client render match.
 */
export function LandingI18nProvider({ children }: { children: React.ReactNode }) {
  const hydrated = useHydrated();
  const stored = useApp((s) => s.locale);
  const locale: Locale = hydrated ? stored : "en";
  const t = useCallback<TFn>((k, v) => translate(landing, locale, k, v), [locale]);
  const tc = useCallback<TFn>((k, v) => translate(common, locale, k, v), [locale]);
  const value = useMemo(() => ({ t, tc, locale, hydrated }), [t, tc, locale, hydrated]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLandingT(): LandingI18n {
  const v = useContext(Ctx);
  if (!v) throw new Error("useLandingT must be used inside <LandingI18nProvider>");
  return v;
}
