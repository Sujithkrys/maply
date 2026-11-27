"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { MY_UNIT_IDS, projectById, unitById, type Unit, type UnitKind } from "@/lib/mock";
import { useApp } from "@/lib/store";
import { Icon } from "@/components/app/icons";
import { useFmt } from "@/components/app/format";
import { Empty, PageHead } from "@/components/app/parts";
import { UnitsTable } from "@/components/app/UnitsTable";
import s from "@/components/app/app.module.css";

type Kind = "all" | UnitKind;

export default function MyUnitsPage() {
  const f = useFmt();
  const { t } = f;
  const shortlist = useApp((st) => st.shortlist);
  const toggle = useApp((st) => st.toggleShortlist);
  const units = useMemo(() => (shortlist ?? MY_UNIT_IDS).map(unitById).filter((u): u is Unit => !!u), [shortlist]);
  const [kind, setKind] = useState<Kind>("all");
  const [q, setQ] = useState("");

  const shown = useMemo(() => {
    const qq = q.trim().toLowerCase();
    return units.filter((u) => {
      if (kind !== "all" && u.kind !== kind) return false;
      if (!qq) return true;
      const p = projectById(u.projectId);
      return [u.no, f.unitName(u), p?.name, p?.locality, u.flatType].some((x) => x?.toLowerCase().includes(qq));
    });
  }, [units, kind, q, f]);

  const counts: Record<Kind, number> = {
    all: units.length,
    plot: units.filter((u) => u.kind === "plot").length,
    flat: units.filter((u) => u.kind === "flat").length,
  };

  return (
    <div className={s.page}>
      <PageHead eyebrow={t("mu.eyebrow")} title={t("mu.title")} lead={t("mu.sub")}
        actions={<Link href="/app/projects" className="btn btn-primary"><Icon name="plus" size={14} />{t("mu.add")}</Link>} />

      {units.length === 0 ? (
        <Empty icon="layout" title={t("empty.units.title")} body={t("empty.units.body")}
          action={<Link href="/app/projects" className="btn btn-primary btn-sm">{t("dash.cta.projects")}</Link>} />
      ) : (
        <section className={s.section}>
          <div className={s.toolbar}>
            <div className="seg" role="group" aria-label={t("mu.kind.all")}>
              {(["all", "plot", "flat"] as Kind[]).map((k) => (
                <button key={k} className={kind === k ? "on" : ""} aria-pressed={kind === k} onClick={() => setKind(k)}>
                  {t(`mu.kind.${k}`)} <span className={s.chipCount}>{f.num(counts[k])}</span>
                </button>
              ))}
            </div>
            <div className={s.search} style={{ marginLeft: "auto" }}>
              <Icon name="search" size={14} />
              <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("mu.search")} aria-label={t("mu.search")} />
            </div>
            <span className={s.count}>{t("mu.count", { n: f.num(shown.length) })}</span>
          </div>
          {shown.length
            ? <UnitsTable units={shown} onRemove={(u) => toggle(u.id, MY_UNIT_IDS)} />
            : <Empty icon="search" title={t("mu.none")} />}
        </section>
      )}
    </div>
  );
}
