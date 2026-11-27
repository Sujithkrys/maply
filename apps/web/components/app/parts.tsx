"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { unitById, projectById } from "@/lib/mock";
import type { LedgerEntry, Output } from "@/lib/store";
import { Cr, Icon, SERVICE_ICON, type IconName } from "./icons";
import { outputHref, useFmt, type Fact } from "./format";
import s from "./app.module.css";

export function Empty({ icon, title, body, action }: { icon: IconName; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className={s.empty}>
      <span className={s.emptyIcon}><Icon name={icon} size={18} /></span>
      <p className={s.emptyTitle}>{title}</p>
      {body && <p className={s.emptyBody}>{body}</p>}
      {action}
    </div>
  );
}

export function PageHead({ eyebrow, title, lead, actions, back }: { eyebrow: string; title: ReactNode; lead?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <header className={s.head}>
      <div className={s.headText}>
        {back && <Link href={back.href} className={s.back}><Icon name="arrowLeft" size={14} />{back.label}</Link>}
        <span className="eyebrow">{eyebrow}</span>
        <h1 className={s.headTitle}>{title}</h1>
        {lead && <p className={s.headLead}>{lead}</p>}
      </div>
      {actions && <div className={s.headActions}>{actions}</div>}
    </header>
  );
}

export function FactsGrid({ facts, cols = 2 }: { facts: Fact[]; cols?: 2 | 3 }) {
  return (
    <div className={`${s.facts} ${cols === 3 ? s.facts3 : ""}`}>
      {facts.map((x) => (
        <div key={x.label}><span>{x.label}</span><b>{x.value}</b></div>
      ))}
    </div>
  );
}

/** Output rows: icon, service, unit · project, date, credits. */
export function OutputList({ outputs, showUnit = true }: { outputs: Output[]; showUnit?: boolean }) {
  const f = useFmt();
  return (
    <div className={s.list}>
      {outputs.map((o) => {
        const u = unitById(o.unitId);
        const p = u ? projectById(u.projectId) : undefined;
        return (
          <Link key={o.id} href={outputHref(o.service, o.unitId)} className={s.listRow}>
            <span className={s.svcIcon}><Icon name={SERVICE_ICON[o.service]} size={16} /></span>
            <span className={s.rowMain}>
              <b>{f.service(o.service)}</b>
              <small>{showUnit && u ? `${f.unitName(u)} · ${p?.name ?? ""}` : f.dateTime(o.createdAt)}</small>
            </span>
            <span className={s.rowEnd}>
              {showUnit && <span className={s.when}>{f.date(o.createdAt, { day: "numeric", month: "short" })}</span>}
              <Cr n={o.credits} />
              <Icon name="arrowRight" size={14} className="faint" />
            </span>
          </Link>
        );
      })}
    </div>
  );
}

export function LedgerList({ entries }: { entries: LedgerEntry[] }) {
  const f = useFmt();
  return (
    <div className={s.list}>
      {entries.map((e) => (
        <div key={e.id} className={s.listRow}>
          <span className={s.svcIcon} style={e.delta > 0 ? { background: "color-mix(in srgb, var(--credit) 15%, var(--surface))", color: "var(--credit)" } : undefined}>
            <Icon name={e.delta > 0 ? "plus" : e.reason.startsWith("service:") && e.reason !== "service:mixed" ? SERVICE_ICON[e.reason.slice(8) as keyof typeof SERVICE_ICON] ?? "diamond" : "diamond"} size={15} />
          </span>
          <span className={s.rowMain}>
            <b>{f.reason(e.reason)}</b>
            <small>{f.dateTime(e.ts)}</small>
          </span>
          <span className={`${s.delta} ${e.delta > 0 ? s.deltaPlus : ""}`}>{e.delta > 0 ? "+" : "−"}{f.num(Math.abs(e.delta))}</span>
        </div>
      ))}
    </div>
  );
}
