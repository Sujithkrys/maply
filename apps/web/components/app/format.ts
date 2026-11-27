"use client";
import { useMemo, useSyncExternalStore, type CSSProperties } from "react";
import { formatINR, formatNumber, useLocale, useT, type Locale } from "@/lib/i18n";
import { common } from "@/lib/i18n/dict/common";
import { app } from "@/lib/i18n/dict/app";
import { projectById, unitSlug, type Project, type Unit, type UnitStatus } from "@/lib/mock";
import { serviceById, type ServiceId } from "@/lib/services";
import { useApp } from "@/lib/store";

const INDIC = ["en", "hi", "te", "ta", "kn", "ml", "mr", "bn", "gu"];
export const localeTag = (l: Locale) => (INDIC.includes(l) ? `${l}-IN` : l);

/** Route for an output of `service` on `unitId` (from SERVICES[].href). */
export const outputHref = (service: ServiceId, unitId: string) => serviceById(service).href.replace("{unit}", unitSlug(unitId));
export const unitHref = (unitId: string) => `/app/units/${unitSlug(unitId)}`;

/** Status pill style: <span className="status" style={statusStyle(s)}> */
export const statusStyle = (s: UnitStatus) => ({ "--c": `var(--plot-${s})` }) as CSSProperties;

/**
 * True once the persisted store has rehydrated. Unlike useHydrated() it is already true on
 * client-side navigations (no skeleton flash), and false during SSR/hydration.
 */
export function useReady() {
  return useSyncExternalStore(
    (cb) => useApp.persist.onFinishHydration(cb),
    () => useApp.persist.hasHydrated(),
    () => false,
  );
}

export interface Fact { label: string; value: string }

/** Locale-aware formatting + unit text helpers shared by every platform page. */
export function useFmt() {
  const t = useT(app);
  const tc = useT(common);
  const locale = useLocale();
  return useMemo(() => {
    const num = (n: number) => formatNumber(n, locale);
    const inr = (n: number) => formatINR(n, locale);
    const date = (ts: number, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) =>
      new Intl.DateTimeFormat(localeTag(locale), opts).format(new Date(ts));
    const dateTime = (ts: number) => date(ts, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
    const unitName = (u: Unit) => t(u.kind === "plot" ? "u.plot" : "u.flat", { no: u.no });
    const facing = (u: Unit) => u.facing.map((f) => tc(`facing.${f}`)).join(" + ");
    const dims = (u: Unit) => t("fmt.dims", { w: num(u.widthFt ?? 0), d: num(u.depthFt ?? 0) });
    /** "30 × 40 ft" for plots, "3BHK · 1,850 sq ft" for flats */
    const size = (u: Unit) => (u.kind === "plot" ? dims(u) : `${u.flatType} · ${t("fmt.sqft", { n: num(u.superSqft ?? 0) })}`);
    /** short secondary line: "133.3 sq yd" / "Floor 12" */
    const sizeSub = (u: Unit) => (u.kind === "plot" ? t("fmt.sqyd", { n: num(u.areaSqYd ?? 0) }) : t("fmt.floor", { n: u.floor ?? 0 }));
    const status = (s: UnitStatus) => tc(`status.${s}`);
    const service = (id: ServiceId) => tc(`service.${id}`);
    const facts = (u: Unit, p: Project | undefined = projectById(u.projectId)): Fact[] =>
      u.kind === "plot"
        ? [
            { label: tc("unit.size"), value: dims(u) },
            { label: tc("unit.area"), value: t("fmt.sqyd", { n: num(u.areaSqYd ?? 0) }) },
            { label: tc("unit.facing"), value: facing(u) },
            { label: tc("unit.road"), value: t("fmt.ft", { n: num(u.roadWidthFt ?? 0) }) },
            { label: tc("unit.corner"), value: tc(u.corner ? "yes" : "no") },
            { label: tc("unit.rera"), value: p?.rera ?? "—" },
          ]
        : [
            { label: tc("unit.type"), value: u.flatType ?? "—" },
            { label: tc("unit.floor"), value: num(u.floor ?? 0) },
            { label: tc("unit.carpet"), value: t("fmt.sqft", { n: num(u.carpetSqft ?? 0) }) },
            { label: tc("unit.super"), value: t("fmt.sqft", { n: num(u.superSqft ?? 0) }) },
            { label: tc("unit.facing"), value: facing(u) },
            { label: tc("unit.rera"), value: p?.rera ?? "—" },
          ];
    /** ledger reason codes -> human text */
    const reason = (r: string): string => {
      if (r.startsWith("refund:")) return t("reason.refund", { what: reason(r.slice(7)) });
      if (r.startsWith("pack:")) return t("reason.pack", { pack: t(`pack.${r.slice(5)}`) });
      if (r === "grant:signup") return t("reason.signup");
      if (r === "service:mixed") return t("reason.mixed");
      if (r.startsWith("service:")) return tc(`service.${r.slice(8)}`);
      return t("reason.other");
    };
    return { t, tc, locale, num, inr, date, dateTime, unitName, facing, dims, size, sizeSub, status, service, facts, reason };
  }, [t, tc, locale]);
}

export type Fmt = ReturnType<typeof useFmt>;
