"use client";
import { useCallback } from "react";
import { useApp } from "@/lib/store";

/**
 * i18n: each feature owns a namespace file in lib/i18n/dict/<ns>.ts exporting a NsDict.
 * English is required; every other locale is optional per key and falls back to English.
 * Add a language: add it to LOCALES, then add its keys to the namespace files.
 */
export const LOCALES = [
  { code: "en", name: "English", native: "English", dir: "ltr" },
  { code: "hi", name: "Hindi", native: "हिन्दी", dir: "ltr" },
  { code: "te", name: "Telugu", native: "తెలుగు", dir: "ltr" },
  { code: "ta", name: "Tamil", native: "தமிழ்", dir: "ltr" },
  { code: "kn", name: "Kannada", native: "ಕನ್ನಡ", dir: "ltr" },
  { code: "ml", name: "Malayalam", native: "മലയാളം", dir: "ltr" },
  { code: "mr", name: "Marathi", native: "मराठी", dir: "ltr" },
  { code: "bn", name: "Bengali", native: "বাংলা", dir: "ltr" },
  { code: "gu", name: "Gujarati", native: "ગુજરાતી", dir: "ltr" },
  { code: "es", name: "Spanish", native: "Español", dir: "ltr" },
  { code: "fr", name: "French", native: "Français", dir: "ltr" },
  { code: "ar", name: "Arabic", native: "العربية", dir: "rtl" },
] as const;

export type Locale = (typeof LOCALES)[number]["code"];
export type Dict = Record<string, string>;
export type NsDict = { en: Dict } & Partial<Record<Exclude<Locale, "en">, Dict>>;

export function translate(ns: NsDict, locale: Locale, key: string, vars?: Record<string, string | number>): string {
  let s = ns[locale]?.[key] ?? ns.en[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}

/** const t = useT(landingDict); t("hero.title", { n: 3 }) */
export function useT(ns: NsDict) {
  const locale = useApp((s) => s.locale);
  return useCallback((key: string, vars?: Record<string, string | number>) => translate(ns, locale, key, vars), [ns, locale]);
}

export function useLocale() {
  return useApp((s) => s.locale);
}

/** Locale-aware number formatting (Indian grouping for en/hi/te etc.). */
export function formatNumber(n: number, locale: Locale) {
  const tag = ["en", "hi", "te", "ta", "kn", "ml", "mr", "bn", "gu"].includes(locale) ? `${locale}-IN` : locale;
  return new Intl.NumberFormat(tag).format(n);
}

export function formatINR(n: number, locale: Locale) {
  const tag = ["en", "hi", "te", "ta", "kn", "ml", "mr", "bn", "gu"].includes(locale) ? `${locale}-IN` : locale;
  if (n >= 1e7) return `₹${(n / 1e7).toLocaleString(tag, { maximumFractionDigits: 2 })} Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toLocaleString(tag, { maximumFractionDigits: 1 })} L`;
  return new Intl.NumberFormat(tag, { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
}
