"use client";
import { useMemo, useRef, useState } from "react";
import { MY_UNIT_IDS, projectById, unitById, type Unit } from "@/lib/mock";
import { useApp } from "@/lib/store";
import { allInCost, dutyFor, emi, loanFor, type CostLine, type DutyOverrides } from "@/lib/cost";
import { checkCompliance } from "@/lib/compliance";
import { Icon } from "@/components/app/icons";
import { statusStyle, useFmt, useReady, type Fmt } from "@/components/app/format";
import { Empty, PageHead } from "@/components/app/parts";
import { svgToPng } from "@/components/app/exportPng";
import { ComplianceChip } from "@/components/compliance/ComplianceStrip";
import { ShareFlow } from "@/components/share/ShareFlow";
import s from "@/components/app/app.module.css";
import c from "@/components/app/Compare.module.css";

const LINE_KEYS: CostLine["key"][] = ["base", "plc", "floorRise", "club", "corpus", "gst", "stamp", "transfer", "registration"];

export default function ComparePage() {
  const ready = useReady();
  const f = useFmt();
  const { t } = f;
  const ids = useApp((x) => x.compareIds);
  const setCompare = useApp((x) => x.setCompare);
  const shortlist = useApp((x) => x.shortlist) ?? MY_UNIT_IDS;
  const pool = useMemo(() => [...new Set([...shortlist, ...ids])].map(unitById).filter((u): u is Unit => !!u), [shortlist, ids]);
  const units = useMemo(() => ids.map(unitById).filter((u): u is Unit => !!u), [ids]);

  const duty = dutyFor("Telangana");
  const [ov, setOv] = useState<DutyOverrides>({});
  const [rate, setRate] = useState(8.5);
  const [years, setYears] = useState(20);
  const [down, setDown] = useState(20);
  const [sharing, setSharing] = useState(false);
  const [busy, setBusy] = useState(false);
  const pngRef = useRef<HTMLDivElement>(null);

  const costs = useMemo(() => units.map((u) => allInCost(u, ov)), [units, ov]);
  const emis = costs.map((cst) => emi(loanFor(cst, down), rate, years));
  const blocked = units.some((u) => !checkCompliance(projectById(u.projectId)).ok);
  const toggle = (id: string) => setCompare(ids.includes(id) ? ids.filter((x) => x !== id) : ids.length >= 4 ? ids : [...ids, id]);
  const visibleLines = LINE_KEYS.filter((k) => costs.some((cst) => (cst.lines.find((l) => l.key === k)?.amount ?? 0) > 0 || k === "gst"));
  const pctOf = (k: "stampPct" | "transferPct" | "registrationPct") => ov[k] ?? duty[k];

  const download = async () => {
    const svg = pngRef.current?.querySelector("svg");
    if (!svg) return;
    setBusy(true);
    try { await svgToPng(svg, "deal-sheet.png"); } finally { setBusy(false); }
  };

  if (!ready) return <div className={s.skeletonPage}><div className="skeleton" style={{ width: 240, height: 28 }} /></div>;

  return (
    <div className={s.page}>
      <PageHead eyebrow={t("cmp.eyebrow")} title={t("cmp.title")} lead={t("cmp.sub")}
        actions={units.length >= 2 ? <>
          <button className="btn btn-outline" onClick={download} disabled={busy || blocked}><Icon name="download" size={14} />{busy ? t("up.preparing") : t("cmp.download")}</button>
          <button className="btn btn-primary" onClick={() => setSharing(true)} disabled={blocked}><Icon name="link" size={14} />{t("cmp.share")}</button>
        </> : undefined} />

      <section className={s.section}>
        <div className={s.sectionHead}>
          <h2 className={s.sectionTitle}>{t("cmp.pick")}</h2>
          <span className={s.count}>{t("cmp.pickHint", { n: f.num(units.length) })}</span>
        </div>
        <div className={c.pool}>
          {pool.map((u) => {
            const on = ids.includes(u.id);
            return (
              <button key={u.id} className={`chip ${s.chipBtn} ${on ? "on" : ""}`} aria-pressed={on} onClick={() => toggle(u.id)} disabled={!on && ids.length >= 4}>
                {on && <Icon name="check" size={12} />}{f.unitName(u)} <span className={s.chipCount}>{projectById(u.projectId)?.locality}</span>
              </button>
            );
          })}
        </div>
      </section>

      {units.length < 2 ? (
        <Empty icon="layout" title={t("cmp.need2")} body={t("cmp.need2.body")} />
      ) : (
        <>
          <section className={s.section}>
            <h2 className={s.sectionTitle}>{t("cmp.facts")}</h2>
            <div className={c.scroll}>
              <table className={c.table} style={{ ["--cols" as string]: units.length }}>
                <thead>
                  <tr><th />{units.map((u) => <th key={u.id}><b>{f.unitName(u)}</b><small>{projectById(u.projectId)?.name}</small></th>)}</tr>
                </thead>
                <tbody>
                  <Row label={t("th.size")} cells={units.map((u) => f.size(u))} />
                  <Row label={f.tc("unit.area")} cells={units.map((u) => (u.kind === "plot" ? t("fmt.sqyd", { n: f.num(u.areaSqYd ?? 0) }) : t("fmt.sqft", { n: f.num(u.carpetSqft ?? 0) }) + ` ${f.tc("unit.carpet").toLowerCase()}`))} />
                  <Row label={t("th.facing")} cells={units.map((u) => f.facing(u))} />
                  <Row label={t("cmp.row.floorRoad")} cells={units.map((u) => (u.kind === "plot" ? `${t("fmt.ft", { n: f.num(u.roadWidthFt ?? 0) })}${u.corner ? ` · ${f.tc("unit.corner")}` : ""}` : t("fmt.floor", { n: u.floor ?? 0 })))} />
                  <Row label={t("cmp.row.stage")} cells={costs.map((cst) => t(`cmp.stage.${cst.stage}`))} />
                  <tr><th>{t("th.status")}</th>{units.map((u) => <td key={u.id}><span className="status" style={statusStyle(u.status)}>{f.status(u.status)}</span></td>)}</tr>
                  <tr><th>{t("up.approval")}</th>{units.map((u) => { const p = projectById(u.projectId); return <td key={u.id}>{p && <ComplianceChip project={p} />}</td>; })}</tr>
                  <Row label={t("cmp.row.listed")} cells={units.map((u) => f.inr(u.price))} strong />
                </tbody>
              </table>
            </div>
          </section>

          <section className={s.section}>
            <div className={s.sectionHead}>
              <div>
                <h2 className={s.sectionTitle}>{t("cmp.cost")}</h2>
                <p className={s.sectionSub}>{t("cmp.indicative")}</p>
              </div>
            </div>
            <div className={c.scroll}>
              <table className={c.table}>
                <thead><tr><th />{units.map((u) => <th key={u.id}><b>{f.unitName(u)}</b><small>{projectById(u.projectId)?.locality}</small></th>)}</tr></thead>
                <tbody>
                  {visibleLines.map((k) => (
                    <tr key={k}>
                      <th>{t(`cmp.line.${k}`)}{k === "gst" && <small>{t("cmp.gstNote")}</small>}</th>
                      {costs.map((cst, i) => {
                        const ln = cst.lines.find((l) => l.key === k);
                        return <td key={i} className={c.num}>{ln ? (ln.amount ? f.inr(ln.amount) : "—") : "—"}{ln?.pct !== undefined && ln.amount > 0 && <small>{f.num(ln.pct)}%</small>}</td>;
                      })}
                    </tr>
                  ))}
                  <tr className={c.total}><th>{t("cmp.total")}</th>{costs.map((cst, i) => <td key={i} className={c.num}>{f.inr(cst.total)}</td>)}</tr>
                  <tr><th>{t("cmp.loan", { n: f.num(100 - down) })}</th>{costs.map((cst, i) => <td key={i} className={c.num}>{f.inr(Math.round(loanFor(cst, down)))}</td>)}</tr>
                  <tr className={c.emi}><th>{t("cmp.emi")}</th>{emis.map((e, i) => <td key={i} className={c.num}>₹{f.num(Math.round(e))}</td>)}</tr>
                </tbody>
              </table>
            </div>

            <div className={c.controls}>
              <div className={c.panel}>
                <span className="mono-label">{t("cmp.emiTitle")}</span>
                <Slider label={t("cmp.rate")} value={rate} min={6} max={14} step={0.05} fmt={(v) => `${v.toFixed(2)}%`} onChange={setRate} />
                <Slider label={t("cmp.tenure")} value={years} min={5} max={30} step={1} fmt={(v) => t("cmp.years", { n: f.num(v) })} onChange={setYears} />
                <Slider label={t("cmp.down")} value={down} min={10} max={50} step={5} fmt={(v) => `${v}%`} onChange={setDown} />
              </div>
              <div className={c.panel}>
                <span className="mono-label">{t("cmp.duty")}</span>
                <div className={c.duties}>
                  {(["stampPct", "transferPct", "registrationPct"] as const).map((k) => (
                    <label key={k} className={c.duty}>
                      <span>{t(`cmp.${k}`)}</span>
                      <span className={c.pctIn}>
                        <input className="input" type="number" inputMode="decimal" min={0} max={15} step={0.1} value={pctOf(k)}
                          onChange={(e) => { const v = Number(e.target.value); setOv((o) => ({ ...o, [k]: Number.isFinite(v) ? Math.max(0, Math.min(15, v)) : undefined })); }} />
                        <em>%</em>
                      </span>
                    </label>
                  ))}
                </div>
                <p className={c.src}>{t("cmp.dutyNote", { date: f.date(Date.parse(duty.effectiveFrom)), src: duty.source })}</p>
                {Object.keys(ov).length > 0 && <button className={c.reset} onClick={() => setOv({})}>{t("cmp.reset")}</button>}
              </div>
            </div>
            <p className={s.note}><Icon name="info" size={13} />{t("cmp.disclaimer")}</p>
          </section>

          <div ref={pngRef} className={c.offscreen} aria-hidden="true">
            <DealSheetSvg units={units} f={f} costs={costs} emis={emis} rate={rate} years={years} down={down} />
          </div>
        </>
      )}
      {sharing && <ShareFlow unitIds={ids} onClose={() => setSharing(false)} />}
    </div>
  );
}

function Row({ label, cells, strong }: { label: string; cells: string[]; strong?: boolean }) {
  return <tr className={strong ? c.total : undefined}><th>{label}</th>{cells.map((x, i) => <td key={i}>{x}</td>)}</tr>;
}

function Slider({ label, value, min, max, step, fmt, onChange }: { label: string; value: number; min: number; max: number; step: number; fmt: (v: number) => string; onChange: (v: number) => void }) {
  return (
    <label className={c.slider}>
      <span className={c.sliderTop}><span>{label}</span><b>{fmt(value)}</b></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

/** Off-screen SVG composition used for "Download PNG" (rasterises cleanly). */
function DealSheetSvg({ units, f, costs, emis, rate, years, down }: { units: Unit[]; f: Fmt; costs: ReturnType<typeof allInCost>[]; emis: number[]; rate: number; years: number; down: number }) {
  const { t } = f;
  const branding = useApp((x) => x.branding);
  const user = useApp((x) => x.user);
  const colW = 190, labW = 200, rowH = 26, top = 96;
  const W = labW + colW * units.length + 32;
  const rows: { label: string; cells: string[]; bold?: boolean }[] = [
    { label: t("th.size"), cells: units.map((u) => f.size(u)) },
    { label: t("th.facing"), cells: units.map((u) => f.facing(u)) },
    ...LINE_KEYS.filter((k) => costs.some((cst) => (cst.lines.find((l) => l.key === k)?.amount ?? 0) > 0)).map((k) => ({
      label: t(`cmp.line.${k}`), cells: costs.map((cst) => { const a = cst.lines.find((l) => l.key === k)?.amount ?? 0; return a ? f.inr(a) : "—"; }),
    })),
    { label: t("cmp.total"), cells: costs.map((cst) => f.inr(cst.total)), bold: true },
    { label: t("cmp.emi"), cells: emis.map((e) => `₹${f.num(Math.round(e))}`), bold: true },
  ];
  const H = top + rows.length * rowH + 92;
  const reras = [...new Set(units.map((u) => projectById(u.projectId)?.rera).filter(Boolean))].join(", ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} xmlns="http://www.w3.org/2000/svg">
      <rect width={W} height={H} fill="#FFFFFF" />
      <rect width={W} height="6" fill={branding.color || "#16171A"} />
      <text x="16" y="38" fontFamily="system-ui, sans-serif" fontSize="20" fontWeight="600" fill="#16171A">{t("cmp.title")}</text>
      <text x="16" y="58" fontFamily="ui-monospace, monospace" fontSize="10" fill="#6B7079">{user?.name ?? ""} · {user?.agency ?? ""} · {t("comp.agentRera.png", { no: user?.reraAgentNo ?? "—" })}</text>
      <text x="16" y="74" fontFamily="ui-monospace, monospace" fontSize="10" fill="#6B7079">{t("cmp.emiLine", { rate: rate.toFixed(2), years, down })}</text>
      {units.map((u, i) => (
        <text key={u.id} x={labW + 16 + colW * i} y={top - 6} fontFamily="system-ui, sans-serif" fontSize="12" fontWeight="600" fill="#16171A">{f.unitName(u)} · {projectById(u.projectId)?.locality}</text>
      ))}
      {rows.map((r, ri) => (
        <g key={ri} transform={`translate(0 ${top + ri * rowH})`}>
          <rect x="16" width={W - 32} height={rowH} fill={ri % 2 ? "#FFFFFF" : "#F6F4EF"} />
          <text x="24" y="17" fontFamily="system-ui, sans-serif" fontSize="11" fontWeight={r.bold ? 600 : 400} fill="#3B3E44">{r.label}</text>
          {r.cells.map((cell, ci) => <text key={ci} x={labW + 16 + colW * ci} y="17" fontFamily="ui-monospace, monospace" fontSize="11" fontWeight={r.bold ? 600 : 400} fill="#16171A">{cell}</text>)}
        </g>
      ))}
      <text x="16" y={H - 52} fontFamily="ui-monospace, monospace" fontSize="10" fill="#3B3E44">Project RERA {reras}</text>
      <text x="16" y={H - 34} fontFamily="system-ui, sans-serif" fontSize="10" fill="#6B7079">{t("cmp.disclaimer")}</text>
      <text x="16" y={H - 16} fontFamily="system-ui, sans-serif" fontSize="9" fill="#9A9EA6">{dutyFor("Telangana").source}</text>
    </svg>
  );
}
