"use client";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { formatINR, formatNumber, translate, type Locale } from "@/lib/i18n";
import { common } from "@/lib/i18n/dict/common";
import { distanceKm, MOCK_BROKER, projectById, unitById, type Project, type Unit } from "@/lib/mock";
import { DEMO_LINKS, MOCK_SEED_BRANDING, useApp, type Branding } from "@/lib/store";
import { isBackend } from "@/lib/supabase/env";
import { brandLogoUrl, detectDevice, getShare, recordView as recordViewRemote } from "@/lib/backend/api";
import { LayoutSvg } from "@/components/LayoutSvg";
import { ComplianceStrip } from "@/components/compliance/ComplianceStrip";
import { hasPhone, st, unitLabel, unitsLabel, waUrl } from "./text";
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

/** Everything the Unit Room renders, whichever source it came from (store, get_share, demo). */
interface RoomData {
  token: string;
  unitIds: string[];
  clientName: string;
  clientLocale: Locale;
  broker: { name: string; agency: string; phone?: string; reraAgentNo?: string };
  branding: Branding;
  logoUrl?: string | null;
}

/** View tracking: start once per page load, then flush seconds + sections seen. */
interface Tracker { start: () => void; flush: (seconds: number, sections: string[]) => void }

/**
 * Unit Room: one mobile page per client, in the client's language. Records a view on load and
 * updates it (seconds + sections seen) while open and when the page is hidden or closed.
 * ?preview=1 skips tracking.
 *
 * Mock mode: link + views live in this browser's store.
 * Backend mode: get_share(token) for anyone (no login, any device) and record_view() for the
 * view; the seeded demo tokens (k7p2m9, q4w8z1) are static demo fallbacks that are never recorded.
 */
export function UnitRoom({ token }: { token: string }) {
  return isBackend() ? <BackendRoom token={token} /> : <MockRoom token={token} />;
}

function MockRoom({ token }: { token: string }) {
  const ready = useStoreReady();
  const link = useApp((s) => s.links.find((l) => l.token === token));
  const user = useApp((s) => s.user);
  const branding = useApp((s) => s.branding);
  const recordView = useApp((s) => s.recordView);
  const updateView = useApp((s) => s.updateView);
  const viewTs = useRef<number | null>(null);

  const tracker = useMemo<Tracker>(() => ({
    start: () => {
      // one view per page load (survives React StrictMode's effect re-run)
      if (viewTs.current !== null) return;
      viewTs.current = Date.now();
      recordView(token, { ts: viewTs.current, seconds: 0, sections: [] });
    },
    flush: (seconds, sections) => { if (viewTs.current !== null) updateView(token, viewTs.current, { seconds, sections }); },
  }), [token, recordView, updateView]);

  // depends on the link's identity fields, not the link object: recording a view changes it
  const data = useMemo<RoomData | null>(() => (link ? {
    token, unitIds: link.unitIds, clientName: link.clientName, clientLocale: link.clientLocale,
    broker: { ...MOCK_BROKER, ...(user ?? {}) }, branding,
  } : null),
  [token, link?.unitIds, link?.clientName, link?.clientLocale, user, branding]);

  if (!ready) return <div className={r.loading}><div className="skeleton" style={{ width: 160, height: 14 }} /></div>;
  return <RoomView data={data} tracker={tracker} previewKey="room.preview" sample />;
}

const DEMO = new Map(DEMO_LINKS.map((l) => [l.token, l]));

function BackendRoom({ token }: { token: string }) {
  const [state, setState] = useState<{ phase: "loading" | "ok" | "missing"; data: RoomData | null; demo: boolean }>({ phase: "loading", data: null, demo: false });
  const viewId = useRef<Promise<string | null> | null>(null);

  useEffect(() => {
    let live = true;
    const demo = DEMO.get(token);
    if (demo) {
      setState({ phase: "ok", demo: true, data: { token, unitIds: demo.unitIds, clientName: demo.clientName, clientLocale: demo.clientLocale, broker: MOCK_BROKER, branding: MOCK_SEED_BRANDING } });
      return;
    }
    getShare(token)
      .then((room) => {
        if (!live) return;
        if (!room) { setState({ phase: "missing", data: null, demo: false }); return; }
        const data: RoomData = { token, unitIds: room.unitIds, clientName: room.clientName, clientLocale: room.locale, broker: room.broker, branding: room.branding, logoUrl: brandLogoUrl(room.branding.logoPath) };
        setState({ phase: "ok", data, demo: false });
      })
      .catch(() => { if (live) setState({ phase: "missing", data: null, demo: false }); });
    return () => { live = false; };
  }, [token]);

  const tracker = useMemo<Tracker | null>(() => (state.demo ? null : {
    start: () => {
      if (viewId.current) return; // once per page load
      viewId.current = recordViewRemote(token, { device: detectDevice(), duration_ms: 0, sections: [] }).catch(() => null);
    },
    flush: (seconds, sections) => {
      const p = viewId.current;
      if (!p) return;
      void p.then((id) => (id ? recordViewRemote(token, { view_id: id, duration_ms: seconds * 1000, sections }) : null)).catch(() => { /* best effort */ });
    },
  }), [token, state.demo]);

  if (state.phase === "loading") return <div className={r.loading}><div className="skeleton" style={{ width: 160, height: 14 }} /></div>;
  return <RoomView data={state.data} tracker={tracker} previewKey={state.demo ? "room.demo" : "room.preview.live"} alwaysBanner={state.demo} sample={state.demo} />;
}

/** sample = mock mode or a static demo link: the footer says the data is mock; real links say prices are indicative */
function RoomView({ data, tracker, previewKey, alwaysBanner = false, sample = false }: { data: RoomData | null; tracker: Tracker | null; previewKey: string; alwaysBanner?: boolean; sample?: boolean }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const seenRef = useRef(new Set<string>());
  const [preview, setPreview] = useState(false);
  const [tourFirst, setTourFirst] = useState(false);

  const L: Locale = data?.clientLocale ?? "en";
  const t = (k: string, v?: Record<string, string | number>) => st(L, k, v);
  const units = useMemo(() => (data?.unitIds ?? []).map(unitById).filter((u): u is Unit => !!u), [data?.unitIds]);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    setPreview(q.get("preview") === "1");
    // ?tour=1 opens the first unit's 3D tour straight away (e.g. a "see it in 3D" link)
    setTourFirst(q.get("tour") === "1");
  }, []);

  const hasRoom = !!data && units.length > 0;
  useEffect(() => {
    if (!hasRoom || !tracker) return;
    if (new URLSearchParams(window.location.search).get("preview") === "1") return;
    tracker.start();
    const seen = seenRef.current;
    // count only time the page is actually visible (a tab left open in the background is not "viewing")
    let visibleMs = 0;
    let since: number | null = document.visibilityState === "visible" ? performance.now() : null;
    const elapsed = () => visibleMs + (since === null ? 0 : performance.now() - since);
    const flush = () => tracker.flush(Math.round(elapsed() / 1000), [...seen]);
    // seen = half of the section on screen, or (sections taller than the screen, e.g. the plan sheet) half the screen filled by it
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting || (e.intersectionRatio < 0.5 && e.intersectionRect.height < window.innerHeight * 0.5)) continue;
        const s = (e.target as HTMLElement).dataset.sec; if (s) seen.add(s);
      }
    }, { threshold: [0, 0.15, 0.3, 0.5] });
    rootRef.current?.querySelectorAll("[data-sec]").forEach((el) => io.observe(el));
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        if (since !== null) { visibleMs += performance.now() - since; since = null; }
        flush();
      } else if (since === null) {
        since = performance.now();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    // no background flushes: nothing changes while hidden
    const tick = setInterval(() => { if (document.visibilityState === "visible") flush(); }, 15000);
    return () => {
      flush();
      io.disconnect();
      clearInterval(tick);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
    };
  }, [hasRoom, tracker]);

  if (!data || units.length === 0) {
    return (
      <div className={r.page}>
        <div className={r.missing}>
          <b>{t("room.notFound.title")}</b>
          <p>{t("room.notFound.body")}</p>
        </div>
      </div>
    );
  }

  const { broker, branding } = data;
  const phone = [branding.whatsapp, broker.phone].find((p) => hasPhone(p)) ?? "";
  const brokerInitials = branding.photo?.trim() || initials(broker.name);
  const tourBroker: TourBroker = { name: broker.name, agency: broker.agency, color: branding.color || "#0F766E", mark: brokerInitials, phone };
  const waText = t("room.waText", { name: broker.name.split(" ")[0], units: unitsLabel(data.unitIds, L) });

  return (
    <div ref={rootRef} className={r.page} lang={L} style={{ ["--brand" as string]: branding.color || "var(--primary)" }}>
      {(preview || alwaysBanner) && <div className={r.preview}>{t(previewKey)}</div>}
      <header className={r.top}>
        <div className={r.broker}>
          <span className={r.photo}>{brokerInitials}</span>
          <div className={r.brokerText}>
            <span className={r.eyebrow}>{t("room.sharedBy")}</span>
            <b>{broker.name}</b>
            <small>{broker.agency}{broker.reraAgentNo ? ` · ${t("room.agentRera", { no: broker.reraAgentNo })}` : ""}</small>
          </div>
          {/* plain <img>: the public brand-bucket URL (random name, no uid), not an optimisable asset */}
          {data.logoUrl ? <img className={r.logoImg} src={data.logoUrl} alt={broker.agency || broker.name} /> : branding.logoText && <span className={r.logo}>{branding.logoText}</span>}
        </div>
        <div className={r.hello}>
          <h1>{t("room.for", { name: data.clientName })}</h1>
          <p>{t(units.length === 1 ? "room.units.one" : "room.units.many", { n: formatNumber(units.length, L) })}</p>
        </div>
      </header>

      <main className={r.list}>
        {units.map((u, i) => {
          const p = projectById(u.projectId);
          return p ? <UnitCard key={u.id} unit={u} project={p} L={L} showDev={branding.showDeveloperName} agent={{ reraAgentNo: broker.reraAgentNo, name: broker.name }} broker={tourBroker} openTour={tourFirst && i === 0} clientName={data.clientName} /> : null;
        })}
        <p className={r.dpdp}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM12 14.5a2.5 2.5 0 1 0 0-5a2.5 2.5 0 1 0 0 5z" /></svg>
          {t("room.dpdp")}
        </p>
        <p className={r.made}>{t("room.made")} · {t(sample ? "room.mock" : "room.indicative")}</p>
      </main>

      {!hasPhone(phone) ? (
        // a broker with no number yet: no dead tel: / number-less wa.me buttons
        <div className={`${r.bar} ${r.barNote}`} role="note">{t("room.contactSoon")}</div>
      ) : <nav className={r.bar} aria-label={t("room.sharedBy")}>
        <a className={`btn btn-lg ${r.call}`} href={`tel:${phone.replace(/[^\d+]/g, "")}`}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></svg>
          {t("room.call")}
        </a>
        <a className={`btn btn-lg ${r.wa}`} href={waUrl(waText, phone)} target="_blank" rel="noopener noreferrer"><WaIcon />{t("room.wa")}</a>
      </nav>}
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
