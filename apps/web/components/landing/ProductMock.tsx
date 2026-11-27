"use client";
import { useEffect, useRef, useState } from "react";
import { MOCK_BROKER, MY_UNIT_IDS, PROJECTS, STATUS_COLOR, projectById, unitById, type Unit } from "@/lib/mock";
import { SERVICES, type ServiceId } from "@/lib/services";
import { formatINR, formatNumber } from "@/lib/i18n";
import { LayoutSvg } from "@/components/LayoutSvg";
import { IsoScene } from "./IsoScene";
import { SatelliteSvg } from "./SatelliteSvg";
import { Icon, type IconName } from "./icons";
import { useLandingT } from "./useLandingT";
import s from "./ProductMock.module.css";

type View = "layout" | "satellite" | "3d";
interface LogLine { id: number; k: string; v?: Record<string, string | number>; ok?: boolean; svc?: ServiceId }

export const SERVICE_ICON: Record<ServiceId, IconName> = {
  layout: "layout", facing: "compass", map: "pin", studio3d: "cube", interior3d: "sofa", onepager: "page",
};

const PROJECT = projectById("sunrise-meadows")!;
const FILE = "sunrise-meadows-layout.jpg";
let lineId = 0;

function unitLine(u: Unit): LogLine {
  return { id: ++lineId, k: "mock.log.unit", v: { no: u.no, w: u.widthFt ?? 0, d: u.depthFt ?? 0, area: u.areaSqYd ?? 0 }, ok: true };
}

export function ProductMock() {
  const { t, tc, locale } = useLandingT();
  const [selId, setSelId] = useState("sunrise-meadows:42");
  const [view, setView] = useState<View>("layout");
  const [credits, setCredits] = useState(412);
  const [running, setRunning] = useState<ServiceId | null>(null);
  const [log, setLog] = useState<LogLine[]>(() => [
    { id: ++lineId, k: "mock.log.read", v: { file: FILE } },
    { id: ++lineId, k: "mock.log.found", v: { plots: PROJECT.units.length, roads: PROJECT.layout!.roads.length }, ok: true },
    { id: ++lineId, k: "mock.log.north", ok: true },
    unitLine(unitById("sunrise-meadows:42")!),
    { id: ++lineId, k: "mock.log.wait" },
  ]);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((x) => window.clearTimeout(x)), []);

  const sel = unitById(selId)!;
  const push = (...lines: LogLine[]) => setLog((l) => [...l, ...lines].slice(-6));

  const select = (u: Unit) => {
    if (u.projectId !== PROJECT.id || running) return;
    setSelId(u.id);
    push(unitLine(u), { id: ++lineId, k: "mock.log.wait" });
  };

  const run = (id: ServiceId, cost: number) => {
    if (running) return;
    setRunning(id);
    setCredits((c) => c - cost);
    push({ id: ++lineId, k: "mock.log.hold", v: { n: cost }, svc: id });
    timers.current.push(window.setTimeout(() => push({ id: ++lineId, k: `mock.log.step.${id}`, v: { n: PROJECT.pois.length } }), 650));
    timers.current.push(window.setTimeout(() => {
      push({ id: ++lineId, k: "mock.log.done", ok: true });
      setRunning(null);
      if (id === "studio3d") setView("3d");
      else if (id === "map") setView("satellite");
      else if (id === "layout") setView("layout");
    }, 1500));
  };

  const fmt = (n: number) => formatNumber(n, locale);
  const kpis = [
    { label: t("mock.units"), value: fmt(MY_UNIT_IDS.length) },
    { label: t("mock.shared"), value: fmt(61), up: "18%" },
    { label: t("mock.opens"), value: fmt(143), up: "9%" },
    { label: t("mock.visits"), value: fmt(9) },
  ];
  const myUnits = MY_UNIT_IDS.slice(0, 5).concat(MY_UNIT_IDS.slice(8, 10)).map((id) => unitById(id)!);
  const plotServices = SERVICES.filter((x) => x.appliesTo.includes("plot"));
  const facing = sel.facing.map((f) => tc(`facing.${f}`)).join(" + ");

  return (
    <div className={s.app} role="group" aria-label={t("mock.aria")}>
      {/* ---------- top bar ---------- */}
      <div className={s.top}>
        <span className={s.ws}><i className={s.wsDot} />{MOCK_BROKER.agency}<Icon name="chevron" size={12} className={s.wsCaret} /></span>
        <div className={s.ticker}>
          <div className={s.track}>
            {[0, 1].map((dup) => (
              <div key={dup} className={s.tickGroup} aria-hidden={dup === 1 || undefined}>
                {kpis.map((k) => (
                  <span key={k.label} className={s.stat}>{k.label} <b>{k.value}</b>{k.up && <span className={s.up}>+{k.up}</span>}</span>
                ))}
              </div>
            ))}
          </div>
        </div>
        <span className="cr" aria-live="polite">{tc("credits.n", { n: fmt(credits) })}</span>
      </div>

      {/* ---------- sidebar ---------- */}
      <aside className={s.side}>
        <span className={`mono-label ${s.grp}`}>{tc("nav.projects")}</span>
        {PROJECTS.map((p) => (
          <span key={p.id} className={`${s.item} ${p.id === PROJECT.id ? s.on : ""}`}>
            <i className={s.dot} style={{ background: p.id === PROJECT.id ? "var(--accent)" : "var(--text-4)" }} />
            <span className={s.ellipsis}>{p.name}</span>
            <small>{fmt(MY_UNIT_IDS.filter((u) => u.startsWith(p.id + ":")).length)}</small>
          </span>
        ))}
        <span className={`mono-label ${s.grp}`}>{tc("nav.units")}</span>
        {myUnits.map((u) => {
          const label = u.kind === "plot" ? `${tc("unit.plot")} ${u.no} · ${u.widthFt}×${u.depthFt}` : `${tc("unit.flat")} ${u.no} · ${u.flatType}`;
          const inner = (
            <>
              <i className={s.dot} style={{ background: STATUS_COLOR[u.status] }} />
              <span className={s.ellipsis}>{label}</span>
              <small>{u.facing.join("")}</small>
            </>
          );
          return u.projectId === PROJECT.id
            ? <button key={u.id} type="button" className={`${s.item} ${u.id === selId ? s.on : ""}`} onClick={() => select(u)}>{inner}</button>
            : <a key={u.id} href="#units" className={s.item}>{inner}</a>;
        })}
        <span className={`mono-label ${s.grp}`}>{tc("nav.outputs")}</span>
        <span className={s.item}><span className={s.ellipsis}>{t("mock.out.layouts")}</span><small>{fmt(9)}</small></span>
        <span className={s.item}><span className={s.ellipsis}>{t("mock.out.scenes")}</span><small>{fmt(3)}</small></span>
        <span className={s.item}><span className={s.ellipsis}>{t("mock.out.onepagers")}</span><small>{fmt(14)}</small></span>
        <div className={s.user}>
          <span className={s.avatar}>{MOCK_BROKER.name.slice(0, 1)}</span>
          <span className={s.userText}><b>{MOCK_BROKER.name}</b><small>RERA {MOCK_BROKER.reraAgentNo}</small></span>
        </div>
      </aside>

      {/* ---------- canvas ---------- */}
      <div className={s.canvas}>
        <div className={s.tools}>
          <div className="seg" role="tablist" aria-label={t("mock.view")}>
            {(["layout", "satellite", "3d"] as View[]).map((v) => (
              <button key={v} type="button" role="tab" aria-selected={view === v} className={view === v ? "on" : undefined} onClick={() => setView(v)}>
                {t(`mock.view.${v}`)}
              </button>
            ))}
          </div>
        </div>
        <div className={s.stage}>
          {view === "layout" && <LayoutSvg project={PROJECT} selectedId={selId} onSelect={select} className={s.svg} />}
          {view === "satellite" && <SatelliteSvg project={PROJECT} selectedId={selId} className={s.svg} title={t("mock.satellite.note")} />}
          {view === "3d" && <IsoScene project={PROJECT} unitId={selId} options={{ floors: 2, trees: true, car: true }} className={`${s.svg} ${s.iso}`} title={t("mock.3d.note")} />}
        </div>
        {view === "layout" && (
          <div className={s.legend}>
            {(["available", "hold", "booked", "sold"] as const).map((k) => (
              <span key={k} className="status" style={{ ["--c" as string]: STATUS_COLOR[k] }}>{tc(`status.${k}`)}</span>
            ))}
          </div>
        )}
        {view !== "layout" && (
          <div className={s.note}>
            <span className="mono-label">{view === "3d" ? t("mock.3d.note") : t("mock.satellite.note")}</span>
            {view === "3d" && <span className={s.noteText}>{tc("label.ai")}</span>}
          </div>
        )}
        {view === "layout" && <span className={s.hint}>{t("mock.hint")}</span>}
      </div>

      {/* ---------- inspector ---------- */}
      <aside className={s.insp}>
        <div>
          <span className="mono-label">{PROJECT.name}</span>
          <div className={s.inspHead}>
            <h4>{tc("unit.plot")} {sel.no}</h4>
            <span className="status" style={{ ["--c" as string]: STATUS_COLOR[sel.status] }}>{tc(`status.${sel.status}`)}</span>
          </div>
        </div>
        <dl className={s.facts}>
          <div><dt>{tc("unit.size")}</dt><dd>{sel.widthFt} × {sel.depthFt} {t("u.ft")}</dd></div>
          <div><dt>{tc("unit.area")}</dt><dd>{fmt(sel.areaSqYd ?? 0)} {t("u.sqyd")}</dd></div>
          <div><dt>{tc("unit.facing")}</dt><dd>{facing}</dd></div>
          <div><dt>{tc("unit.road")}</dt><dd>{sel.roadWidthFt} {t("u.ft")}</dd></div>
          <div><dt>{tc("unit.corner")}</dt><dd>{sel.corner ? tc("yes") : tc("no")}</dd></div>
          <div><dt>{tc("unit.price")}</dt><dd>{formatINR(sel.price, locale)}</dd></div>
          <div className={s.wide}><dt>{tc("unit.rera")}</dt><dd>{PROJECT.rera} · {PROJECT.reraSite}</dd></div>
        </dl>
        <div className={s.actions}>
          <span className="mono-label">{t("mock.services")}</span>
          {plotServices.map((svc) => (
            <button key={svc.id} type="button" className={`${s.action} ${running === svc.id ? s.busy : ""}`} disabled={!!running && running !== svc.id} onClick={() => run(svc.id, svc.credits)}>
              <Icon name={SERVICE_ICON[svc.id]} size={15} className={s.actionIcon} />
              <em>{tc(`service.${svc.id}`)}</em>
              <span className="cr">{fmt(svc.credits)}</span>
            </button>
          ))}
        </div>
        <div>
          <span className="mono-label">{t("mock.log")}</span>
          <div className={`log ${s.log}`} aria-live="polite">
            {log.map((l) => (
              <div key={l.id} className={s.logLine}>
                <span className={s.caret}>›</span>
                <span>{t(l.k, { ...l.v, service: l.svc ? tc(`service.${l.svc}`) : "" })}</span>
                {l.ok && <Icon name="check" size={12} className="ok" strokeWidth={2.2} />}
              </div>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
