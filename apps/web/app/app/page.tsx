"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { MY_UNIT_IDS, projectById, unitById, type Unit } from "@/lib/mock";
import { SERVICES } from "@/lib/services";
import { useApp } from "@/lib/store";
import { Cr, Icon, SERVICE_ICON } from "@/components/app/icons";
import { unitHref, useFmt, useReady } from "@/components/app/format";
import { Empty, LedgerList, OutputList, PageHead } from "@/components/app/parts";
import { UnitsTable } from "@/components/app/UnitsTable";
import s from "@/components/app/app.module.css";
import d from "@/components/app/Dashboard.module.css";
import { duration, st } from "@/components/share/text";

const WEEK = 7 * 24 * 3600 * 1000;

export default function DashboardPage() {
  const ready = useReady();
  const f = useFmt();
  const { t, tc } = f;
  const user = useApp((st) => st.user);
  const credits = useApp((st) => st.credits);
  const ledger = useApp((st) => st.ledger);
  const outputs = useApp((st) => st.outputs);
  const shortlist = useApp((st) => st.shortlist);
  const links = useApp((st) => st.links);
  const refreshLinks = useApp((st) => st.refreshLinks);
  // backend: client views arrive from other devices; re-read them when the dashboard opens
  useEffect(() => { void refreshLinks(); }, [refreshLinks]);

  const units = useMemo(() => (shortlist ?? MY_UNIT_IDS).map(unitById).filter((u): u is Unit => !!u), [shortlist]);
  const [pick, setPick] = useState<string>("");
  const pickUnit = unitById(pick) ?? units[0];

  // client-only values (URL flag, local time, "this week")
  const [welcome, setWelcome] = useState(false);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setWelcome(new URLSearchParams(window.location.search).get("welcome") === "1");
    setNow(Date.now());
  }, []);

  if (!ready || !user) return <div className={s.skeletonPage}><div className="skeleton" style={{ width: 240, height: 28 }} /><div className="skeleton" style={{ height: 96 }} /></div>;

  const hour = now ? new Date(now).getHours() : 10;
  const greetKey = hour < 12 ? "dash.greet.morning" : hour < 17 ? "dash.greet.afternoon" : "dash.greet.evening";
  const firstName = user.name.split(" ")[0] || user.name;
  const projectsN = new Set(units.map((u) => u.projectId)).size;
  const plotsN = units.filter((u) => u.kind === "plot").length;
  const weekOutputs = now ? outputs.filter((o) => o.createdAt >= now - WEEK) : outputs;
  const weekCredits = weekOutputs.reduce((a, o) => a + o.credits, 0);
  const allViews = links.flatMap((l) => l.views.map((v) => ({ v, l })));
  const weekViews = now ? allViews.filter((x) => x.v.ts >= now - WEEK).length : allViews.length;
  const latest = [...allViews].sort((a, b) => b.v.ts - a.v.ts).slice(0, 5);

  const dismissWelcome = () => {
    setWelcome(false);
    window.history.replaceState(null, "", "/app");
  };

  return (
    <div className={s.page}>
      <PageHead
        eyebrow={t("dash.eyebrow")}
        title={t(greetKey, { name: firstName })}
        lead={t("dash.sub", { n: f.num(units.length), p: f.num(projectsN) })}
        actions={<>
          <Link href="/app/projects" className="btn btn-outline">{t("dash.cta.projects")}</Link>
          <Link href="/app/links" className="btn btn-outline"><Icon name="link" size={13} />{t("dash.cta.links")}</Link>
          <Link href="/app/settings" className="btn btn-ghost">{t("dash.cta.settings")}</Link>
          <Link href="/app/credits" className="btn btn-primary"><Icon name="diamond" size={11} />{t("dash.cta.credits")}</Link>
        </>}
      />

      {welcome && (
        <div className={`${d.banner} reveal`} role="status">
          <span className={d.bannerMark}><Icon name="diamond" size={18} /></span>
          <div className={d.bannerText}>
            <span className={d.bannerTag}>{t("welcome.tag")}</span>
            <b>{t("welcome.title")}</b>
            <p>{t("welcome.body")}</p>
          </div>
          <div className={d.bannerActions}>
            <Link href="/app/projects" className={`btn ${d.bannerBtn}`}>{t("dash.cta.projects")}<Icon name="arrowRight" size={14} /></Link>
            <button className={`btn btn-ghost ${d.bannerClose}`} onClick={dismissWelcome} aria-label={t("welcome.dismiss")}><Icon name="close" size={16} /></button>
          </div>
        </div>
      )}

      <div className={`hairline-grid ${s.kpis}`}>
        <Link href="/app/credits" className={s.kpi}>
          <span className="mono-label">{t("kpi.balance")}</span>
          <span className={s.kpiVal}>{f.num(credits)}</span>
          <span className={s.kpiSub}>{t("kpi.balance.sub")}</span>
        </Link>
        <Link href="/app/units" className={s.kpi}>
          <span className="mono-label">{t("kpi.shortlist")}</span>
          <span className={s.kpiVal}>{f.num(units.length)}</span>
          <span className={s.kpiSub}>{t("kpi.shortlist.sub", { p: f.num(plotsN), f: f.num(units.length - plotsN) })}</span>
        </Link>
        <Link href="/app/outputs" className={s.kpi}>
          <span className="mono-label">{t("kpi.outputs")}</span>
          <span className={s.kpiVal}>{f.num(weekOutputs.length)}</span>
          <span className={s.kpiSub}>{t("kpi.outputs.sub", { n: f.num(weekCredits) })}</span>
        </Link>
        <Link href="/app/links" className={s.kpi}>
          <span className="mono-label">{t("kpi.opens")}</span>
          <span className={s.kpiVal}>{f.num(allViews.length)}</span>
          <span className={`${s.kpiSub} ${weekViews ? s.kpiUp : ""}`}>{t("kpi.opens.real", { n: f.num(weekViews), l: f.num(links.length) })}</span>
        </Link>
      </div>

      <section className={s.section}>
        <div className={s.sectionHead}>
          <div>
            <h2 className={s.sectionTitle}>{t("create.title")}</h2>
            <p className={s.sectionSub}>{t("create.sub")}</p>
          </div>
          {units.length > 0 && (
            <div className={d.pick}>
              <label htmlFor="dash-pick">{t("create.for")}</label>
              <span className={`${s.selectWrap} ${d.grow}`}>
                <select id="dash-pick" className={s.select} value={pickUnit?.id ?? ""} onChange={(e) => setPick(e.target.value)}>
                  {units.map((u) => <option key={u.id} value={u.id}>{f.unitName(u)} · {projectById(u.projectId)?.name}</option>)}
                </select>
                <Icon name="chevronDown" size={14} />
              </span>
            </div>
          )}
        </div>
        <div className={`hairline-grid ${d.services}`}>
          {SERVICES.map((svc) => {
            const ok = !!pickUnit && svc.appliesTo.includes(pickUnit.kind);
            const body = (
              <>
                <div className={d.svcTop}>
                  <span className={d.svcIcon}><Icon name={SERVICE_ICON[svc.id]} size={18} /></span>
                </div>
                <b>{f.service(svc.id)}</b>
                <p>{tc(`service.${svc.id}.desc`)}</p>
                <div className={d.svcFoot}>
                  {ok ? <Cr n={svc.credits} /> : <span className={d.svcOnly}>{t(svc.appliesTo.includes("plot") ? "create.plotsOnly" : "create.flatsOnly")}</span>}
                  {ok && <Icon name="arrowRight" size={15} className={d.svcGo} />}
                </div>
              </>
            );
            return ok && pickUnit
              ? <Link key={svc.id} href={`${unitHref(pickUnit.id)}#svc-${svc.id}`} className={d.svc}>{body}</Link>
              : <div key={svc.id} className={`${d.svc} ${d.svcOff}`} aria-disabled="true">{body}</div>;
          })}
        </div>
      </section>

      <section className={s.section}>
        <div className={s.sectionHead}>
          <div>
            <h2 className={s.sectionTitle}>{t("section.activity")}</h2>
            <p className={s.sectionSub}>{t("section.activity.sub")}</p>
          </div>
          <Link href="/app/links" className={s.sectionLink}>{t("viewAll")} <Icon name="arrowRight" size={13} /></Link>
        </div>
        {latest.length ? (
          <div className={s.list}>
            {latest.map(({ v, l }) => {
              const first = unitById(l.unitIds[0]);
              const secs = v.sections.filter((x) => x !== "compliance" && x !== "facts").map((x) => st(f.locale, `sec.${x}`));
              return (
                <Link key={`${l.token}-${v.ts}`} href="/app/links" className={s.listRow}>
                  <span className={s.svcIcon}><Icon name="clock" size={15} /></span>
                  <span className={s.rowMain}>
                    <b>{t("act.viewed", { name: l.clientName })}</b>
                    <small>{first ? f.unitName(first) : ""}{l.unitIds.length > 1 ? ` +${l.unitIds.length - 1}` : ""} · {duration(v.seconds, f.locale)}{secs.length ? ` · ${secs.join(", ")}` : ""}</small>
                  </span>
                  <span className={s.rowEnd}><span className={s.when}>{f.dateTime(v.ts)}</span><Icon name="arrowRight" size={14} className="faint" /></span>
                </Link>
              );
            })}
          </div>
        ) : (
          <Empty icon="link" title={t("act.empty.title")} body={t("act.empty.body")} action={<Link href="/app/units" className="btn btn-primary btn-sm">{t("mu.title")}</Link>} />
        )}
      </section>

      <section className={s.section}>
        <div className={s.sectionHead}>
          <h2 className={s.sectionTitle}>{t("section.myunits")}</h2>
          {units.length > 0 && <Link href="/app/units" className={s.sectionLink}>{t("viewAll")} <Icon name="arrowRight" size={13} /></Link>}
        </div>
        {units.length
          ? <UnitsTable units={units.slice(0, 6)} />
          : <Empty icon="layout" title={t("empty.units.title")} body={t("empty.units.body")} action={<Link href="/app/projects" className="btn btn-primary btn-sm">{t("dash.cta.projects")}</Link>} />}
      </section>

      <div className={s.cols2}>
        <section className={s.section}>
          <div className={s.sectionHead}>
            <h2 className={s.sectionTitle}>{t("section.recent")}</h2>
            {outputs.length > 0 && <Link href="/app/outputs" className={s.sectionLink}>{t("viewAll")} <Icon name="arrowRight" size={13} /></Link>}
          </div>
          {outputs.length
            ? <OutputList outputs={outputs.slice(0, 5)} />
            : <Empty icon="onepager" title={t("empty.outputs.title")} body={t("empty.outputs.body")} />}
        </section>
        <section className={s.section}>
          <div className={s.sectionHead}>
            <h2 className={s.sectionTitle}>{t("section.ledger")}</h2>
            {ledger.length > 0 && <Link href="/app/credits" className={s.sectionLink}>{t("viewAll")} <Icon name="arrowRight" size={13} /></Link>}
          </div>
          {ledger.length
            ? <LedgerList entries={ledger.slice(0, 5)} />
            : <Empty icon="wallet" title={t("empty.ledger")} />}
        </section>
      </div>
    </div>
  );
}
