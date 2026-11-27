"use client";
import Link from "next/link";
import { projectById, unitSlug, type Unit } from "@/lib/mock";
import { Icon } from "./icons";
import { ComplianceChip } from "@/components/compliance/ComplianceStrip";
import { statusStyle, unitHref, useFmt } from "./format";
import styles from "./UnitsTable.module.css";

/** Units table (dashboard + My units). Collapses to stacked cards on phones. */
export function UnitsTable({ units, onRemove, selected, onToggleSelect }: { units: Unit[]; onRemove?: (u: Unit) => void; selected?: string[]; onToggleSelect?: (u: Unit) => void }) {
  const f = useFmt();
  const { t } = f;
  return (
    <div className={styles.wrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>{t("th.unit")}</th>
            <th>{t("th.project")}</th>
            <th>{t("th.size")}</th>
            <th>{t("th.facing")}</th>
            <th>{t("th.status")}</th>
            <th className={styles.right}>{t("th.price")}</th>
            <th className={styles.right}><span className="sr-only">{t("th.actions")}</span></th>
          </tr>
        </thead>
        <tbody>
          {units.map((u) => {
            const p = projectById(u.projectId);
            const slug = unitSlug(u.id);
            return (
              <tr key={u.id} className={selected?.includes(u.id) ? styles.sel : undefined}>
                <td className={styles.cUnit}>
                  <div className={styles.unitRow}>
                    {onToggleSelect && (
                      <label className={styles.check}>
                        <input type="checkbox" checked={!!selected?.includes(u.id)} onChange={() => onToggleSelect(u)} aria-label={`${t("act.select")}: ${f.unitName(u)}`} />
                        <span aria-hidden="true" />
                      </label>
                    )}
                    <div className={styles.unit}>
                      <Link href={unitHref(u.id)}>{f.unitName(u)}</Link>
                      <small>{f.sizeSub(u)}</small>
                    </div>
                  </div>
                </td>
                <td className={styles.cProj}>
                  <div className={styles.proj}>
                    <span>{p?.name}</span>
                    <small>{p?.locality}{p && <ComplianceChip project={p} />}</small>
                  </div>
                </td>
                <td className={styles.cSize}><span className={styles.mono}>{f.size(u)}</span></td>
                <td className={styles.cFacing}><span className={styles.mono}>{f.facing(u)}</span></td>
                <td className={styles.cStatus}><span className="status" style={statusStyle(u.status)}>{f.status(u.status)}</span></td>
                <td className={`${styles.cPrice} ${styles.right}`}><span className={styles.price}>{f.inr(u.price)}</span></td>
                <td className={styles.cAct}>
                  <div className={styles.actions}>
                    <Link className="btn btn-outline btn-sm" href={unitHref(u.id)}>{t("act.open")}</Link>
                    <Link className="btn btn-ghost btn-sm" href={`/app/studio/${slug}`}><Icon name="cube" size={14} />{t("act.3d")}</Link>
                    <Link className="btn btn-ghost btn-sm" href={`/app/units/${slug}/onepager`}><Icon name="onepager" size={14} />{t("act.onepager")}</Link>
                    {onRemove && (
                      <button className={`btn btn-ghost btn-sm ${styles.iconBtn}`} onClick={() => onRemove(u)} aria-label={`${t("act.remove")}: ${f.unitName(u)}`} title={t("act.remove")}>
                        <Icon name="close" size={14} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
