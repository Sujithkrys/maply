import { formatNumber, translate, type Locale } from "@/lib/i18n";
import { share } from "@/lib/i18n/dict/share";
import { projectById, unitById, type Unit } from "@/lib/mock";
import type { ShareLink } from "@/lib/store";

/** Client-language text helpers for share links (never use the broker's app locale here). */
export const st = (L: Locale, k: string, v?: Record<string, string | number>) => translate(share, L, k, v);

export const unitLabel = (u: Unit, L: Locale) => st(L, u.kind === "plot" ? "room.plot" : "room.flat", { no: u.no });

export function unitsLabel(ids: string[], L: Locale) {
  const us = ids.map(unitById).filter((u): u is Unit => !!u);
  return us.map((u) => `${unitLabel(u, L)} (${projectById(u.projectId)?.name ?? ""})`).join(", ");
}

export function linkUrl(token: string) {
  const origin = typeof window !== "undefined" ? window.location.origin : "https://maply.app";
  return `${origin}/s/${token}`;
}

/** true when the broker left a number clients can actually call / WhatsApp (not just "+91") */
export const hasPhone = (phone?: string | null) => (phone ?? "").replace(/\D/g, "").length >= 6;

export function waUrl(text: string, phone?: string) {
  const digits = (phone ?? "").replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export function shareText(link: Pick<ShareLink, "token" | "unitIds" | "clientName" | "clientLocale">, broker: string) {
  const L = link.clientLocale;
  const reras = [...new Set(link.unitIds.map((id) => projectById(unitById(id)?.projectId ?? "")?.rera).filter(Boolean))].join(", ");
  return st(L, "wa.share", { client: link.clientName, units: unitsLabel(link.unitIds, L), link: linkUrl(link.token), rera: reras || "—", broker });
}

/** Sections in the order the follow-up should mention them (strongest buying signal first). */
const PRIORITY = ["cost", "map", "facing", "vastu", "plansheet", "layout", "3d", "facts"];

/** Mock "Claude-style" follow-up: a template in the client's language from the sections viewed. */
export function followUpDraft(link: ShareLink, broker: string) {
  const L = link.clientLocale;
  const seen = new Set(link.views.flatMap((v) => v.sections));
  if (seen.has("vastu")) seen.add("facing");
  const picks = PRIORITY.filter((s) => seen.has(s) && s !== "vastu").slice(0, 2);
  const body = link.views.length === 0 || picks.length === 0 ? [st(L, "fu.none")] : picks.map((s) => st(L, `fu.${s}`));
  return [st(L, "fu.hello", { client: link.clientName.split(/[ (&]/)[0] || link.clientName }), ...body, st(L, "fu.close", { broker })].join("\n");
}

/** "3m 32s" */
export function duration(sec: number, L: Locale) {
  const m = Math.floor(sec / 60), s = Math.round(sec % 60);
  return m ? `${formatNumber(m, L)}m ${formatNumber(s, L)}s` : `${formatNumber(s, L)}s`;
}
