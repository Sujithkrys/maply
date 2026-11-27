/**
 * One template, three formats: builds every string the one-pager needs in the OUTPUT locale
 * (never the app locale), so the A4 sheet, WhatsApp card and story stay in sync.
 */
import type { Project, Unit } from "@/lib/mock";
import { STATUS_COLOR } from "@/lib/mock";
import { formatINR, formatNumber, translate, type Locale } from "@/lib/i18n";
import { common } from "@/lib/i18n/dict/common";
import { sheets } from "@/lib/i18n/dict/sheets";
import { vastuFor, type CheckStatus, type VastuResult, type VastuText } from "@/lib/vastu";
import { estimateDrive, fmtKm } from "@/lib/drive";
import type { RoomKind } from "@/lib/floorplans";
import { nearestPois } from "./graphics";

export interface Broker { name: string; agency: string; phone?: string; reraAgentNo?: string; logoText?: string; whatsapp?: string }

export type Tr = (k: string, v?: Record<string, string | number>) => string;

export function translators(locale: Locale) {
  const t: Tr = (k, v) => translate(sheets, locale, k, v);
  const tc: Tr = (k, v) => translate(common, locale, k, v);
  /** 8-way direction name; cardinal falls back to the common dict for locales without dir.* */
  const dir = (d: string) => (sheets[locale]?.[`dir.${d}`] ?? (d.length === 1 ? tc(`facing.${d}`) : t(`dir.${d}`)));
  const vt = (x: VastuText) => {
    const vars: Record<string, string | number> = { ...(x.vars ?? {}) };
    for (const [k, ds] of Object.entries(x.dirs ?? {})) vars[k] = ds.map(dir).join(" + ");
    for (const [k, key] of Object.entries(x.keys ?? {})) vars[k] = t(key);
    return t(x.key, vars);
  };
  const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
  const roomLabel = (kind: RoomKind, id: string) =>
    id === "bd1" ? t("cl.mb") : kind === "bedroom" ? `${cap(t("room.bedroom"))} ${id.slice(2)}` : cap(t(`room.${kind}`));
  return { t, tc, dir, vt, roomLabel };
}

export interface SheetModel {
  locale: Locale;
  title: string;
  eyebrow: string;
  developer?: string;
  facts: [string, string][];
  price: string;
  rate: string;
  statusLabel: string;
  statusColor: string;
  v: VastuResult;
  facingText: string;
  headline: string;
  checks: { id: string; label: string; status: CheckStatus; statusLabel: string; text: string; remedy?: string }[];
  defText: string;
  pois: { name: string; kind: string; kindLabel: string; km: string; min: number; peak: number; straight: string }[];
  family: { parents: string[]; finance: string[]; legal: string[]; docs: string[]; legalNote: string };
  compliance: { ok: boolean; reraLine: string; agentLine: string; approvalLine: string; defText: string; indicative?: string; ai: string };
  broker: Broker;
  waText: string;
}

export function sheetTitleFor(unit: Unit, t: Tr, facing: string) {
  return unit.kind === "plot" ? t("sheet.titlePlot", { no: unit.no, facing }) : t("sheet.titleFlat", { no: unit.no, type: unit.flatType ?? "" });
}

export function buildSheet(unit: Unit, project: Project, broker: Broker, locale: Locale, opts: { showDeveloper?: boolean } = {}): SheetModel {
  const { t, tc, dir, vt } = translators(locale);
  const v = vastuFor(unit, project);
  const fn = (n: number) => formatNumber(n, locale);
  const facingText = unit.kind === "plot" ? v.roadSides.map(dir).join(" + ") : dir(v.facing);
  const title = sheetTitleFor(unit, t, dir(v.facing));
  const rate = unit.kind === "plot"
    ? t("card.rate", { rate: formatINR(Math.round(unit.price / (unit.areaSqYd || 1)), locale) })
    : t("card.rateFt", { rate: formatINR(Math.round(unit.price / (unit.superSqft || 1)), locale) });
  const approvalLine = t("fam.l.approval", { approval: project.approval });

  const facts: [string, string][] = unit.kind === "plot"
    ? [
        [t("f.size"), `${unit.widthFt} × ${unit.depthFt} ft`],
        [t("f.area"), `${fn(unit.areaSqYd ?? 0)} sq yd`],
        [t("f.facing"), facingText],
        [t("f.road"), `${unit.roadWidthFt} ft`],
        [t("f.corner"), v.corner ? t("yes") : t("no")],
      ]
    : [
        [t("f.type"), unit.flatType ?? ""],
        [t("f.floor"), `${unit.floor} / ${project.tower?.floors ?? ""}`],
        [t("f.carpet"), `${fn(unit.carpetSqft ?? 0)} sq ft`],
        [t("f.facing"), facingText],
        [t("cl.bal"), v.balcony ? dir(v.balcony) : "—"],
      ];

  const pois = nearestPois(project, 5).map((p) => {
    const d = estimateDrive(project, p);
    return { name: p.name, kind: p.kind, kindLabel: t(`poi.${p.kind}`), km: fmtKm(d.roadKm), min: d.offPeakMin, peak: d.peakMin, straight: fmtKm(d.straightKm) };
  });

  const docs = unit.kind === "plot" ? ["doc.lp", "doc.title", "doc.ec", "doc.lrs", "doc.bhu"] : ["doc.bp", "doc.title", "doc.ec", "doc.oc", "doc.reraPage"];
  const ok = !!project.rera?.trim();
  const reraLine = ok ? t("card.reraLine", { rera: project.rera, site: project.reraSite }) : t("op.blocked");
  const headline = vt(v.headline);
  const price = formatINR(unit.price, locale);

  return {
    locale, title, eyebrow: `${project.name} · ${project.locality}, ${project.city}`,
    developer: opts.showDeveloper === false ? undefined : `${t("f.developer")}: ${project.developer}`,
    facts, price, rate, statusLabel: tc(`status.${unit.status}`), statusColor: STATUS_COLOR[unit.status],
    v, facingText, headline,
    checks: v.checks.map((c) => ({ id: c.id, label: t(c.labelKey), status: c.status, statusLabel: t(`st.${c.status}`), text: vt(c.text), remedy: c.remedy ? vt(c.remedy) : undefined })),
    defText: t(v.defKey),
    pois,
    family: {
      parents: [headline, t("fam.p.loc", { locality: project.locality, city: project.city, poi: pois[0]?.name ?? "", min: pois[0]?.min ?? "" })],
      finance: [t("fam.f.price", { price, rate }), t("fam.f.allin"), t("fam.f.loan")],
      legal: [approvalLine, ok ? t("fam.l.rera", { rera: project.rera, site: project.reraSite }) : t("op.blocked")],
      docs: docs.map((k) => t(k)),
      legalNote: t("fam.l.note"),
    },
    compliance: {
      ok, reraLine, approvalLine, defText: t(v.defKey),
      agentLine: t("card.agent", { no: broker.reraAgentNo || "—" }),
      indicative: unit.kind === "plot" ? tc("label.indicative") : undefined,
      ai: tc("label.ai"),
    },
    broker,
    waText: t("op.waText", {
      title, project: project.name, locality: project.locality, price, rera: project.rera || "—",
      name: broker.name, agency: broker.agency, phone: broker.whatsapp || broker.phone || "",
    }),
  };
}
