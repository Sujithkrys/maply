"use client";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { formatINR, formatNumber, translate, type Locale } from "@/lib/i18n";
import { common } from "@/lib/i18n/dict/common";
import { distanceKm, MOCK_BROKER, projectById, unitById, type Project, type Unit } from "@/lib/mock";
import { useApp } from "@/lib/store";
import { LayoutSvg } from "@/components/LayoutSvg";
import { ComplianceStrip } from "@/components/compliance/ComplianceStrip";
import { st, unitLabel, unitsLabel, waUrl } from "./text";
import { WaIcon } from "./WaIcon";
import { UnitViewer } from "@/components/viewer/UnitViewer";
import { PlanSheet } from "@/components/plansheet/PlanSheet";
import type { TourBroker } from "@/components/viewer/TourViewer";
import r from "./room.module.css";

function useStoreReady() {
  return useSyncExternalStore(
    (cb) => useApp.persist.onFinishHydration(cb),
    () => useApp.persist.hasHydrated(),
    () => false,
  );
}

export const initials = (s: string) => s.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");

/**
 * Unit Room: one mobile page per client, in the client's language. Records a view on load and
 * updates it (seconds + sections seen) when the page is hidden or closed. ?preview=1 skips tracking.
 */
export function UnitRoom({ token }: { token: string }) {
  const ready = useStoreReady();
  const link = useApp((s) => s.links.find((l) => l.token === token));
  const user = useApp((s) => s.user);
  const branding = useApp((s) => s.branding);
  const recordView = useApp((s) => s.recordView);
  const updateView = useApp((s) => s.updateView);
  const rootRef = useRef<HTMLDivElement>(null);
  const viewTs = useRef<number | null>(null);
  const seenRef = useRef(new Set<string>());
  const [preview, setPreview] = useState(false);
  const [tourFirst, setTourFirst] = useState(false);

  const L: Locale = link?.clientLocale ?? "en";
  const t = (k: string, v?: Record<string, string | number>) => st(L, k, v);
  const units = useMemo(() => (link?.unitIds ?? []).map(unitById).filter((u): u is Unit => !!u), [link?.unitIds]);
  const broker = { ...MOCK_BROKER, ...(user ?? {}) };
  const phone = branding.whatsapp || broker.phone || "";

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    setPreview(q.get("preview") === "1");
    // ?tour=1 opens the first unit's 3D tour straight away (e.g. a "see it in 3D" link)
    setTourFirst(q.get("tour") === "1");
  }, []);

  // view tracking (mock: same browser store). Depends on hasLink, not link: recording a view
  // changes the link object and must not re-run this effect.
  const hasLink = !!link && units.length > 0;
  useEffect(() => {
    if (!ready || !hasLink) return;
    if (new URLSearchParams(window.location.search).get("preview") === "1") return;
    // one view per page load (survives React StrictMode's effect re-run)
    if (viewTs.current === null) {
      viewTs.current = Date.now();
      recordView(token, { ts: viewTs.current, seconds: 0, sections: [] });
    }
    const ts = viewTs.current;
    const seen = seenRef.current;
    const flush = () => updateView(token, ts, { seconds: Math.round((Date.now() - ts) / 1000), sections: [...seen] });
    // seen = half of the section on screen, or (sections taller than the screen, e.g. the plan sheet) half the screen filled by it
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting || (e.intersectionRatio < 0.5 && e.intersectionRect.height < window.innerHeight * 0.5)) continue;
        const s = (e.target as HTMLElement).dataset.sec; if (s) seen.add(s);
      }
    }, { threshold: [0, 0.15, 0.3, 0.5] });
    rootRef.current?.querySelectorAll("[data-sec]").forEach((el) => io.observe(el));
    const onHide = () => { if (document.visibilityState === "hidden") flush(); };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    const tick = setInterval(flush, 15000);
    return () => {
      flush();
      io.disconnect();
      clearInterval(tick);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
    };
  }, [ready, hasLink, token, recordView, updateView]);

  if (!ready) return <div className={r.loading}><div className="skeleton" style={{ width: 160, height: 14 }} /></div>;
  if (!link || units.length === 0) {
    return (
      <div className={r.page}>
        <div className={r.missing}>
          <b>{t("room.notFound.title")}</b>
          <p>{t("room.notFound.body")}</p>
        </div>
      </div>
    );
  }

  const brokerInitials = branding.photo?.trim() || initials(broker.name);
  const tourBroker: TourBroker = { name: broker.name, agency: broker.agency, color: branding.color || "#0F766E", mark: brokerInitials, phone };
  const waText = t("room.waText", { name: broker.name.split(" ")[0], units: unitsLabel(link.unitIds, L) });

  return (
    <div ref={rootRef} className={r.page} lang={L} style={{ ["--brand" as string]: branding.color || "var(--primary)" }}>
      {preview && <div className={r.preview}>{t("room.preview")}</div>}
      <header className={r.top}>
        <div className={r.broker}>
          <span className={r.photo}>{brokerInitials}</span>
          <div className={r.brokerText}>
            <span className={r.eyebrow}>{t("room.sharedBy")}</span>
            <b>{broker.name}</b>
            <small>{broker.agency}{broker.reraAgentNo ? ` · ${t("room.agentRera", { no: broker.reraAgentNo })}` : ""}</small>
          </div>
          {branding.logoText && <span className={r.logo}>{branding.logoText}</span>}
        </div>
        <div className={r.hello}>
          <h1>{t("room.for", { name: link.clientName })}</h1>
          <p>{t(units.length === 1 ? "room.units.one" : "room.units.many", { n: formatNumber(units.length, L) })}</p>
        </div>
      </header>

      <main className={r.list}>
        {units.map((u, i) => {
          const p = projectById(u.projectId);
          return p ? <UnitCard key={u.id} unit={u} project={p} L={L} showDev={branding.showDeveloperName} agent={{ reraAgentNo: broker.reraAgentNo, name: broker.name }} broker={tourBroker} openTour={tourFirst && i === 0} clientName={link.clientName} /> : null;
        })}
        <p className={r.dpdp}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM12 14.5a2.5 2.5 0 1 0 0-5a2.5 2.5 0 1 0 0 5z" /></svg>
          {t("room.dpdp")}
        </p>
        <p className={r.made}>{t("room.made")} · {t("room.mock")}</p>
      </main>

      <nav className={r.bar} aria-label={t("room.sharedBy")}>
        <a className={`btn btn-lg ${r.call}`} href={`tel:${phone.replace(/[^\d+]/g, "")}`}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></svg>
          {t("room.call")}
        </a>
        <a className={`btn btn-lg ${r.wa}`} href={waUrl(waText, phone)} target="_blank" rel="noopener noreferrer"><WaIcon />{t("room.wa")}</a>
      </nav>
    </div>
  );
}

function UnitCard({ unit, project, L, showDev, agent, broker, openTour, clientName }: { unit: Unit; project: Project; L: Locale; showDev: boolean; agent: { reraAgentNo?: string; name: string }; broker: TourBroker; openTour: boolean; clientName: string }) {
  const t = (k: string, v?: Record<string, string | number>) => st(L, k, v);
  const tc = (k: string) => translate(common, L, k);
  const n = (x: number) => formatNumber(x, L);
  const facing = unit.facing.map((x) => tc(`facing.${x}`)).join(" + ");
  const facts = unit.kind === "plot"
    ? [
        [tc("unit.size"), t("room.dims", { w: n(unit.widthFt ?? 0), d: n(unit.depthFt ?? 0) })],
        [tc("unit.area"), t("room.sqyd", { n: n(unit.areaSqYd ?? 0) })],
        [tc("unit.facing"), facing],
        [tc("unit.road"), t("room.ft", { n: n(unit.roadWidthFt ?? 0) })],
        [tc("unit.corner"), tc(unit.corner ? "yes" : "no")],
      ]
    : [
        [tc("unit.type"), unit.flatType ?? "—"],
        [tc("unit.floor"), n(unit.floor ?? 0)],
        [tc("unit.carpet"), t("room.sqft", { n: n(unit.carpetSqft ?? 0) })],
        [tc("unit.super"), t("room.sqft", { n: n(unit.superSqft ?? 0) })],
        [tc("unit.facing"), facing],
      ];
  const near = [...project.pois].map((p) => ({ p, km: distanceKm(project, p) })).sort((a, b) => a.km - b.km).slice(0, 3);
  const statusVar = { ["--c" as string]: `var(--plot-${unit.status})` };

  return (
    <article className={r.card}>
      <div className={r.cardHead}>
        <div className={r.cardTitle}>
          <h2>{unitLabel(unit, L)}</h2>
          <p>{project.name} · {project.locality}{showDev ? ` · ${project.developer}` : ""}</p>
        </div>
        <span className="status" style={statusVar}>{tc(`status.${unit.status}`)}</span>
      </div>

      <UnitViewer unit={unit} L={L} broker={broker} autoOpen={openTour} />

      {/* the decision numbers first, then the plan sheet (which replaces the flat's plain floor plan) */}
      <div className={r.price} data-sec="cost">
        <span className={r.k}>{t("room.price")}</span>
        <b>{formatINR(unit.price, L)}</b>
        <small>{t("room.priceNote")}</small>
      </div>

      <dl className={r.facts} data-sec="facts">
        {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
      <p className={r.def}>{t(unit.kind === "plot" ? "comp.facing.plot" : "comp.facing.flat")}</p>

      <div className={r.plansheet} data-sec="plansheet">
        <PlanSheet unit={unit} project={project} locale={L} clientName={clientName} preparedBy={`${broker.name} · ${broker.agency}`} compact />
      </div>

      {unit.kind === "plot" && (
        <div className={r.visual} data-sec="layout">
          <div className={r.layoutTheme}><LayoutSvg project={project} selectedId={unit.id} showLabels={false} /></div>
        </div>
      )}

      <div className={r.block} data-sec="vastu">
        <span className={r.k}>{t("room.vastu")}</span>
        <p className={r.headline}>{t(`vastu.${unit.facing[0]}`)}</p>
        <small>{t("room.vastuNote")}</small>
      </div>

      <div className={r.block} data-sec="map">
        <span className={r.k}>{t("room.nearby")}</span>
        <ul className={r.near}>
          {near.map(({ p, km }) => (
            <li key={p.name}><span>{p.name}</span><b>{t("room.km", { n: (Math.round(km * 1.3 * 10) / 10).toLocaleString(L === "en" ? "en-IN" : `${L}-IN`) })}</b></li>
          ))}
        </ul>
        <small>{t("room.kmNote")}</small>
      </div>

      <div data-sec="compliance">
        <ComplianceStrip project={project} unit={unit} user={agent} locale={L} audience="client" />
      </div>
    </article>
  );
}
