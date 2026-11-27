"use client";
import Link from "next/link";
import { MY_UNIT_IDS, projectById, unitById, unitSlug, type Unit } from "@/lib/mock";
import { useApp, useHydrated } from "@/lib/store";
import { useT, formatINR } from "@/lib/i18n";
import { common } from "@/lib/i18n/dict/common";
import { studio } from "@/lib/i18n/dict/studio";
import { serviceById } from "@/lib/services";
import { MiniPlan } from "./MiniPlan";
import { UiIcon } from "./icons";
import styles from "./studio.module.css";

function rel(ts: number, locale: string) {
  const diff = (ts - Date.now()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const abs = Math.abs(diff);
  if (abs < 60) return rtf.format(Math.round(diff), "second");
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  return rtf.format(Math.round(diff / 86400), "day");
}

export function StudioIndex() {
  const t = useT(studio);
  const tc = useT(common);
  const hydrated = useHydrated();
  const shortlist = useApp((s) => s.shortlist) ?? MY_UNIT_IDS;
  const scenes = useApp((s) => s.scenes);
  const locale = useApp((s) => s.locale);
  if (!hydrated) return <div className={styles.index}><div className="skeleton" style={{ height: 220 }} /></div>;
  const units = shortlist.map(unitById).filter(Boolean) as Unit[];
  const groups: { key: string; kind: "plot" | "flat"; list: Unit[] }[] = [
    { key: "idx.plots", kind: "plot", list: units.filter((u) => u.kind === "plot") },
    { key: "idx.flats", kind: "flat", list: units.filter((u) => u.kind === "flat") },
  ];
  return (
    <div className={styles.index}>
      <header className={styles.indexHead}>
        <span className="eyebrow">{t("idx.eyebrow")}</span>
        <h1 className={styles.indexTitle}>{t("idx.title")}</h1>
        <p className={styles.indexSub}>{t("idx.sub")}</p>
        <p className="caption">{tc("label.ai")}</p>
      </header>
      {units.length === 0 && (
        <div className={`card ${styles.indexEmpty}`}>
          <p>{t("idx.empty")}</p>
          <Link href="/app/projects" className="btn btn-outline btn-sm">{tc("nav.projects")}</Link>
        </div>
      )}
      {groups.filter((g) => g.list.length).map((g) => (
        <section key={g.key} className={styles.indexGroup}>
          <h2 className={styles.indexGroupHead}><span className="mono-label">{t(g.key)}</span><span className="caption">{g.list.length}</span></h2>
          <div className={styles.cards}>
            {g.list.map((u) => {
              const p = projectById(u.projectId)!;
              const sc = scenes[u.id];
              const svc = serviceById(u.kind === "plot" ? "studio3d" : "interior3d");
              return (
                <Link key={u.id} href={`/app/studio/${unitSlug(u.id)}`} className={styles.ucard}>
                  <div className={styles.ucardArt}>
                    <MiniPlan unit={u} />
                    <span className={`tag ${styles.ucardTag}`}>{tc(`service.${svc.id}`)}</span>
                  </div>
                  <div className={styles.ucardBody}>
                    <div className={styles.ucardTop}>
                      <b>{u.kind === "plot" ? `${tc("unit.plot")} ${u.no}` : `${tc("unit.flat")} ${u.no}`}</b>
                      <span className="mono caption">{u.kind === "plot" ? `${u.widthFt}×${u.depthFt} ft` : u.flatType} · {tc(`facing.${u.facing[0]}`)}</span>
                    </div>
                    <span className={styles.ucardProj}>{p.name}</span>
                    <div className={styles.ucardFoot}>
                      {sc ? (
                        <span className={styles.ucardSaved}><i />{t("idx.saved", { when: rel(sc.updatedAt, locale) })} · {t("idx.objects", { n: sc.objects.length })}</span>
                      ) : (
                        <span className="caption">{t("idx.none")} · {formatINR(u.price, locale)}</span>
                      )}
                      <span className={styles.ucardCta}>
                        {sc ? t("idx.open") : <span className="cr">◆ {svc.credits}</span>}
                        <UiIcon name="back" size={13} />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
