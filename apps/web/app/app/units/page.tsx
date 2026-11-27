"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { MY_UNIT_IDS, projectById, unitById, type Unit, type UnitKind } from "@/lib/mock";
import { useApp } from "@/lib/store";
import { Icon } from "@/components/app/icons";
import { useFmt } from "@/components/app/format";
import { Empty, PageHead } from "@/components/app/parts";
import { UnitsTable } from "@/components/app/UnitsTable";
import { ShareFlow } from "@/components/share/ShareFlow";
import s from "@/components/app/app.module.css";
import b from "@/components/app/Batch.module.css";

type Kind = "all" | UnitKind;

export default function MyUnitsPage() {
  const f = useFmt();
  const { t } = f;
  const shortlist = useApp((st) => st.shortlist);
  const toggle = useApp((st) => st.toggleShortlist);
  const units = useMemo(() => (shortlist ?? MY_UNIT_IDS).map(unitById).filter((u): u is Unit => !!u), [shortlist]);
  const [kind, setKind] = useState<Kind>("all");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<string[]>([]);
  const [sharing, setSharing] = useState(false);
  const setCompare = useApp((st) => st.setCompare);
  const router = useRouter();
  const toggleSel = (u: Unit) => setSel((cur) => (cur.includes(u.id) ? cur.filter((x) => x !== u.id) : [...cur, u.id]));
  const compare = () => { setCompare(sel.slice(0, 4)); router.push("/app/compare"); };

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
        actions={<>
          <Link href="/app/compare" className="btn btn-outline">{t("batch.compare")}</Link>
          <Link href="/app/projects" className="btn btn-primary"><Icon name="plus" size={14} />{t("mu.add")}</Link>
        </>} />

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
            ? <UnitsTable units={shown} onRemove={(u) => { toggle(u.id, MY_UNIT_IDS); setSel((c) => c.filter((x) => x !== u.id)); }} selected={sel} onToggleSelect={toggleSel} />
            : <Empty icon="search" title={t("mu.none")} />}
        </section>
      )}
      {sel.length > 0 && (
        <div className={b.bar} role="region" aria-label={t("batch.selected", { n: f.num(sel.length) })}>
          <span className={b.count}><b>{f.num(sel.length)}</b> {t("batch.selectedShort")}</span>
          <button className="btn btn-ghost btn-sm" onClick={() => setSel([])}>{t("batch.clear")}</button>
          <span className={b.grow} />
          <button className="btn btn-outline" onClick={compare} disabled={sel.length < 2 || sel.length > 4}>{t("batch.compare")}</button>
          <button className="btn btn-primary" onClick={() => setSharing(true)} disabled={sel.length > 4}><Icon name="link" size={14} />{t("batch.share", { n: f.num(sel.length) })}</button>
          {sel.length > 4 && <span className={b.max}>{t("batch.max")}</span>}
        </div>
      )}
      {sharing && <ShareFlow unitIds={sel} onClose={() => { setSharing(false); }} />}
    </div>
  );
}
