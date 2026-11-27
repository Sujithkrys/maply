import type { ShareLink } from "@/lib/store";
import { duration, st } from "@/components/share/text";
import type { Fmt } from "./format";

/** "Viewed 2× · last 26 Nov 18:02 · 3m 32s · looked at: layout, 3D, cost" */
export function viewSummary(link: ShareLink, f: Fmt) {
  const { t, locale } = f;
  if (!link.views.length) return t("lk.notOpened");
  const last = link.views.reduce((a, v) => (v.ts > a.ts ? v : a));
  const secs = link.views.reduce((a, v) => a + v.seconds, 0);
  const secLabels = [...new Set(link.views.flatMap((v) => v.sections))].filter((x) => x !== "compliance" && x !== "facts").map((x) => st(locale, `sec.${x}`));
  return [
    t("lk.viewed", { n: f.num(link.views.length) }),
    t("lk.last", { when: f.dateTime(last.ts) }),
    duration(secs, locale),
    secLabels.length ? t("lk.looked", { s: secLabels.join(", ") }) : null,
  ].filter(Boolean).join(" · ");
}

