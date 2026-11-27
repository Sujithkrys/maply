"use client";
import type { Unit, UnitStatus } from "@/lib/mock";
import { statusStyle, useFmt } from "./format";
import s from "./app.module.css";

const ORDER: UnitStatus[] = ["available", "hold", "booked", "sold"];

export function statusCounts(units: Unit[]) {
  const c: Record<UnitStatus, number> = { available: 0, hold: 0, booked: 0, sold: 0 };
  for (const u of units) c[u.status]++;
  return c;
}

/** Stacked status bar + legend with counts. */
export function StatusSummary({ units, bar = true }: { units: Unit[]; bar?: boolean }) {
  const f = useFmt();
  const c = statusCounts(units);
  const total = units.length || 1;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {bar && (
        <div className={s.statusBar} aria-hidden="true">
          {ORDER.map((k) => c[k] > 0 && <span key={k} style={{ width: `${(c[k] / total) * 100}%`, background: `var(--plot-${k})` }} />)}
        </div>
      )}
      <div className={s.statusLegend}>
        {ORDER.map((k) => (
          <span key={k} className="status" style={statusStyle(k)}>{f.status(k)} <b>{f.num(c[k])}</b></span>
        ))}
      </div>
    </div>
  );
}
