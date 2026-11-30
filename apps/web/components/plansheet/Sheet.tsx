"use client";
import { formatINR, type Locale } from "@/lib/i18n";
import { SQFT_PER_M2, LOAN, type AreaRow, type PlanSheetData, type SunStudy } from "@/lib/plansheet";
import { hourLabel } from "@/lib/scene/sun";
import { floorsLabel } from "@/lib/scene/bylaws";
import { PROJECT_STAGE } from "@/lib/cost";
import { toDir8 } from "@/lib/vastu";
import { HatchPattern } from "./hatch";
import { FlatPlan, NorthArrow, PlotPlan } from "./PlanFigure";
import css from "./plansheet.module.css";

export type Variant = "drawing" | "blueprint";
export interface SheetCtx {
  d: PlanSheetData;
  L: Locale;
  v: Variant;
  uid: string;
  t: (k: string, vars?: Record<string, string | number>) => string;
  /** locale number with exactly `frac` decimals */
  num: (x: number, frac?: number) => string;
  inr: (x: number) => string;
  monthName: (m: number) => string;
  month: number;
  setMonth: (m: number) => void;
  clientName?: string;
  preparedBy?: string;
  date: string;
  /** ISO date (yyyy-mm-dd) in the sheet's locale */
  fmtDate: (iso: string) => string;
  /** Unit Room preview: plan plus the key figures only */
  compact?: boolean;
}

function Panel({ code, title, meta, area, children }: { code: string; title: string; meta?: React.ReactNode; area: string; children: React.ReactNode }) {
  return (
    <section className={css.panel} data-area={area}>
      <header className={css.ph}>
        <span className={css.pcode}>{code}</span>
        <span className={css.ptitle}>{title}</span>
        {meta && <span className={css.pmeta}>{meta}</span>}
      </header>
      {children}
    </section>
  );
}

/* ---------------- 02 sun ---------------- */
function SunDiagram({ cx, sun, size }: { cx: SheetCtx; sun: SunStudy; size: number }) {
  const up = cx.d.plan.up;
  const R = size / 2 - 20, c = size / 2;
  const at = (az: number, alt: number) => {
    const r = R * (90 - Math.max(0, alt)) / 90, a = ((az - up) * Math.PI) / 180;
    return { x: c + r * Math.sin(a), y: c - r * Math.cos(a) };
  };
  const phi = sun.facadeBearing - up;
  const ang = (deg: number) => { const a = (deg * Math.PI) / 180; return { x: c + R * Math.sin(a), y: c - R * Math.cos(a) }; };
  const a0 = ang(phi - 90), a1 = ang(phi + 90);
  const bp = cx.v === "blueprint";
  // path split into runs (in front of the facade / behind it)
  const runs: { front: boolean; d: string }[] = [];
  for (const s of sun.path) {
    const p = at(s.az, s.alt);
    const last = runs[runs.length - 1];
    if (!last || last.front !== s.front) {
      const prev = last ? last.d.split(" ").slice(-1)[0] : null;
      runs.push({ front: s.front, d: prev ? `M${prev.slice(1)} L${p.x.toFixed(1)},${p.y.toFixed(1)}` : `M${p.x.toFixed(1)},${p.y.toFixed(1)}` });
    } else last.d += ` L${p.x.toFixed(1)},${p.y.toFixed(1)}`;
  }
  const noon = sun.path.reduce((b, s) => (s.alt > b.alt ? s : b), sun.path[0]);
  const np = noon ? at(noon.az, noon.alt) : { x: c, y: c };
  const hours = [6, 9, 12, 15, 18].map((h) => sun.path.find((s) => Math.abs(s.hour - h) < 1 / 24)).filter((s): s is NonNullable<typeof s> => !!s);
  const others = bp ? cx.d.sun.filter((s) => s.month !== sun.month) : [];
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} className={css.sunSvg} role="img" aria-label={cx.t("p.sun")}>
      <path d={`M${a0.x} ${a0.y}A${R} ${R} 0 0 1 ${a1.x} ${a1.y}Z`} className={css.sunZone} />
      <circle cx={c} cy={c} r={R} className={css.sunHorizon} />
      {[30, 60].map((alt) => <circle key={alt} cx={c} cy={c} r={R * (90 - alt) / 90} className={css.sunRing} />)}
      {Array.from({ length: 16 }, (_, i) => i * 22.5).map((b) => {
        const a = ((b - up) * Math.PI) / 180, long = b % 90 === 0;
        return <line key={b} x1={c + R * Math.sin(a)} y1={c - R * Math.cos(a)} x2={c + (R + (long ? 7 : 4)) * Math.sin(a)} y2={c - (R + (long ? 7 : 4)) * Math.cos(a)} className={css.sunTick} />;
      })}
      {others.map((o) => {
        const pts = o.path.map((s) => at(s.az, s.alt)).map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
        return <polyline key={o.month} points={pts} className={css.sunOther} />;
      })}
      {runs.map((r, i) => <path key={i} d={r.d} className={r.front ? css.sunFront : css.sunBack} />)}
      {hours.map((s) => {
        const p = at(s.az, s.alt), dx = p.x - c, dy = p.y - c, l = Math.hypot(dx, dy) || 1;
        return (
          <g key={s.hour}>
            <line x1={p.x - (dy / l) * 3} y1={p.y + (dx / l) * 3} x2={p.x + (dy / l) * 3} y2={p.y - (dx / l) * 3} className={css.sunHourTick} />
            <text x={p.x + (dx / l) * 13 + (dy / l) * 8} y={p.y + (dy / l) * 13 - (dx / l) * 8 + 3} textAnchor="middle" className={css.sunHour}>{Math.round(s.hour)}</text>
          </g>
        );
      })}
      <g transform={`translate(${c} ${c}) rotate(${phi})`}>
        <rect x={-9} y={-9} width={18} height={18} className={css.sunBlock} />
        <line x1={-9} x2={9} y1={-9} y2={-9} className={css.sunFacade} />
      </g>
      {noon && (
        <g transform={`translate(${np.x} ${np.y})`} className={css.sunGlyph}>
          <circle r={4.2} />
          {Array.from({ length: 8 }, (_, i) => i * 45).map((a) => <line key={a} x1={0} y1={-6.5} x2={0} y2={-9} transform={`rotate(${a})`} />)}
        </g>
      )}
      <NorthArrow x={size - 16} y={16} up={up} r={11} />
    </svg>
  );
}

function SunPanel({ cx }: { cx: SheetCtx }) {
  const sun = cx.d.sun.find((s) => s.month === cx.month) ?? cx.d.sun[0];
  const bp = cx.v === "blueprint";
  const facadeTxt = cx.t(sun.facade === "balcony" ? "sun.on.balcony" : "sun.on.front");
  return (
    <Panel area="sun" code="02" title={cx.t(bp ? "b.sun" : "p.sun")} meta={cx.t("sun.faces", { dir: cx.t(`dir.${sun.facadeDir}`) })}>
      <div className={css.sunWrap}>
        <SunDiagram cx={cx} sun={sun} size={196} />
        <div className={css.sunText}>
          {!bp ? (
            <>
              <p className={css.sunBig}>{cx.num(sun.directHours, 1)}<small>{cx.t("u.h")}</small></p>
              <p className={css.sunCap}>{facadeTxt}</p>
              <p className={css.sunRead}>{cx.t(`sun.read.${cx.d.sunRead}`)}</p>
              <p className={css.sunMeta}>{cx.t("sun.date", { month: cx.monthName(sun.month) })} · {cx.t("sun.day", { a: hourLabel(sun.sunrise), b: hourLabel(sun.sunset) })}</p>
            </>
          ) : (
            <table className={css.sunTable}>
              <thead><tr><th>{cx.t("sun.month")}</th><th>{cx.t("sun.hours")}</th><th>{cx.t("sun.noonShort")}</th></tr></thead>
              <tbody>
                {cx.d.sun.map((s) => (
                  <tr key={s.month} className={s.month === sun.month ? css.on : undefined}>
                    <td>{cx.monthName(s.month)}</td>
                    <td>{cx.num(s.directHours, 1)} {cx.t("u.h")}</td>
                    <td>{cx.num(s.noonAlt)}°</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className={css.months} role="group" aria-label={cx.t("sun.month")}>
            {cx.d.sun.map((s) => (
              <button key={s.month} type="button" className={s.month === sun.month ? css.monthOn : css.month} aria-pressed={s.month === sun.month}
                onClick={() => cx.setMonth(s.month)}>{cx.monthName(s.month)}</button>
            ))}
          </div>
        </div>
      </div>
      <p className={css.note}>{bp ? `${cx.t("sun.noon", { n: cx.num(sun.noonAlt) })} · ${cx.t("sun.rule")} ` : ""}{cx.t("sun.indicative")}</p>
    </Panel>
  );
}

/* ---------------- 03 areas ---------------- */
function AreasPanel({ cx }: { cx: SheetCtx }) {
  const bp = cx.v === "blueprint";
  const { rooms, totals, planM2 } = cx.d.areas;
  const fp = cx.d.plan.kind === "flat" ? cx.d.plan.fp : null;
  const fmtVars = (vars?: AreaRow["vars"]) => vars ? Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, typeof v === "number" ? cx.num(v, k === "far" ? 2 : Number.isInteger(v) ? 0 : 1) : v])) : undefined;
  const row = (r: AreaRow, i: number, dims?: string, cls?: string) => (
    <tr key={`${r.key}${i}`} className={r.strong ? css.strong : cls}>
      <th scope="row"><span>{cx.t(r.key, fmtVars(r.vars))}</span>{dims && <small>{dims}</small>}</th>
      <td>{cx.num(r.m2, bp ? 2 : 1)}</td>
      <td>{cx.num(Math.round(r.m2 * SQFT_PER_M2))}</td>
    </tr>
  );
  const pr = cx.d.plotRules;
  const unit = cx.d.unit;
  return (
    <Panel area="areas" code="03" title={cx.t(bp ? "b.areas" : "p.areas")} meta={`${cx.t("u.m2")} · ${cx.t("u.sqft")}`}>
      {fp && unit.carpetSqft ? <p className={css.areaCap}>{cx.t("area.caption.flat", { type: unit.flatType ?? "", carpet: cx.num(unit.carpetSqft) })}</p> : null}
      <table className={css.areas}>
        <thead className="sr-only"><tr><th>{cx.t("area.room")}</th><th>{cx.t("u.m2")}</th><th>{cx.t("u.sqft")}</th></tr></thead>
        {rooms.length > 0 && (
          <tbody>
            {rooms.map((r, i) => row(r, i, bp && fp ? `${cx.num(fp.rooms[i].w, 2)} × ${cx.num(fp.rooms[i].h, 2)}` : undefined))}
            {bp && planM2 ? row({ key: "area.planTotal", m2: planM2 }, 99, undefined, css.subtotal) : null}
          </tbody>
        )}
        <tbody className={rooms.length > 0 ? css.totals : undefined}>
          {totals.map((r, i) => row(r, i))}
        </tbody>
      </table>
      {pr && cx.d.plan.kind === "plot" && <EnvelopeSection cx={cx} />}
      {pr && (
        <p className={css.areaFacts}>
          <span>{cx.t("area.cover", { n: cx.num(pr.coverPct) })}</span>
          <span>{cx.t("area.height", { m: cx.num(pr.maxHeight), floors: floorsLabel(pr.maxFloors) })}</span>
        </p>
      )}
      <p className={css.note}>
        {pr ? `${cx.t(pr.binding === "floors" ? "area.bind.floors" : "area.bind.far", { floors: floorsLabel(pr.maxFloors) })} ` : ""}
        {cx.t(fp ? "area.note.flat" : "area.note.plot")}
      </p>
    </Panel>
  );
}

/** section through the plot (front to rear): setbacks, buildable depth and the height / floor limit. Indicative. */
function EnvelopeSection({ cx }: { cx: SheetCtx }) {
  const plan = cx.d.plan, pr = cx.d.plotRules;
  if (plan.kind !== "plot" || !pr) return null;
  const main = plan.roads.find((r) => r.main)?.side ?? 0;
  const vertical = main === 0 || main === 2;
  const depth = vertical ? plan.D : plan.W;
  const front = plan.setback[main], rear = plan.setback[((main + 2) % 4) as 0 | 1 | 2 | 3];
  const Wv = 260, Hv = 150, gx = 30, gy = 122;
  const S = Math.min((Wv - gx - 20) / depth, (gy - 22) / pr.maxHeight);
  const x0 = gx, x1 = gx + depth * S, b0 = gx + front * S, b1 = x1 - rear * S;
  const top = gy - pr.maxHeight * S, fh = (pr.maxHeight * S) / pr.maxFloors;
  return (
    <svg viewBox={`0 0 ${Wv} ${Hv}`} className={css.section} role="img" aria-label={cx.t("area.section")}>
      <defs><pattern id={`${cx.uid}-gr`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" className={css.hatchLine} /></pattern></defs>
      <rect x={x0 - 14} y={gy} width={x1 - x0 + 28} height={9} fill={`url(#${cx.uid}-gr)`} />
      <line x1={x0 - 14} x2={x1 + 14} y1={gy} y2={gy} className={css.secGround} />
      <line x1={x0 - 14} x2={x1 + 14} y1={top} y2={top} className={css.secLimit} />
      <text x={x1 + 12} y={top - 4} textAnchor="end" className={css.dimSub}>{cx.num(pr.maxHeight)} {cx.t("u.m")}</text>
      {Array.from({ length: pr.maxFloors }, (_, i) => (
        <rect key={i} x={b0} y={gy - (i + 1) * fh} width={b1 - b0} height={fh} className={css.secFloor} />
      ))}
      {Array.from({ length: pr.maxFloors }, (_, i) => (
        <text key={`t${i}`} x={(b0 + b1) / 2} y={gy - i * fh - fh / 2 + 3} textAnchor="middle" className={css.dimSub}>{i === 0 ? "G" : `+${i}`}</text>
      ))}
      <path d={`M${x0} ${gy}V${gy - 14}M${x1} ${gy}V${gy - 14}`} className={css.secWall} />
      <g className={css.dim}>
        <path d={`M${x0} ${gy + 20}H${x1}M${b0} ${gy + 16}V${gy + 24}M${b1} ${gy + 16}V${gy + 24}M${x0} ${gy + 16}V${gy + 24}M${x1} ${gy + 16}V${gy + 24}`} />
      </g>
      <text x={(x0 + b0) / 2} y={gy + 17} textAnchor="middle" className={css.clearTxt}>{cx.num(front, 1)}</text>
      <text x={(b0 + b1) / 2} y={gy + 17} textAnchor="middle" className={css.dimTxt}>{cx.num(b1 / S - b0 / S, 2)}</text>
      <text x={(b1 + x1) / 2} y={gy + 17} textAnchor="middle" className={css.clearTxt}>{cx.num(rear, 1)}</text>
      <text x={x0 - 6} y={gy - 18} textAnchor="middle" className={css.secRoad}>{cx.t("area.road")}</text>
    </svg>
  );
}

/* ---------------- 04 materials ---------------- */
function MaterialsPanel({ cx }: { cx: SheetCtx }) {
  const bp = cx.v === "blueprint";
  const m = cx.d.materials;
  return (
    <Panel area="materials" code="04" title={cx.t(bp ? "b.materials" : "p.materials")} meta={m.tplKey ? `${cx.t(m.packKey)} · ${cx.t(m.tplKey)}` : cx.t(m.packKey)}>
      <ul className={css.mats}>
        {m.items.map((it) => {
          const pid = `${cx.uid}-m${it.code}`;
          return (
            <li key={it.code}>
              <svg width="54" height="54" viewBox="0 0 54 54" aria-hidden="true" className={css.swatch}>
                <defs><HatchPattern id={pid} hatch={it.hatch} stroke={bp ? "var(--ps-line)" : "rgb(22 23 26 / .55)"} /></defs>
                {!bp && <rect width="54" height="54" fill={it.color} />}
                <rect width="54" height="54" fill={`url(#${pid})`} />
                <rect x=".5" y=".5" width="53" height="53" className={css.swatchEdge} />
              </svg>
              <div className={css.matText}>
                <span className={css.matCode}>{it.code} · {cx.t(it.slotKey)}</span>
                <b>{cx.t(`m.${it.id}`) === `m.${it.id}` ? it.id : cx.t(`m.${it.id}`)}</b>
                {bp && <span className={css.matSpec}>{it.id} · {it.color.toUpperCase()}</span>}
              </div>
            </li>
          );
        })}
      </ul>
      <p className={css.note}>{cx.t(m.saved ? "mat.saved" : "mat.default")}</p>
    </Panel>
  );
}

/* ---------------- 05 cost (drawing) ---------------- */
const SEG = ["price", "charges", "gst", "duties"] as const;
/** the deal sheet's EMI format: full rupees with Indian grouping (₹1,34,018), never compacted */
export const emiTxt = (cx: SheetCtx, emi: number) => `₹${cx.num(Math.round(emi))}`;
const groupLabel = (cx: SheetCtx, key: string) => cx.t(key === "price" && cx.d.unit.kind === "plot" ? "cost.g.price.plot" : `cost.g.${key}`);
function CostPanel({ cx }: { cx: SheetCtx }) {
  const c = cx.d.cost;
  return (
    <Panel area="cost" code="05" title={cx.t("p.cost")}>
      <div className={css.cost}>
        <div className={css.costHead}>
          <span className={css.k}>{cx.t("cost.total")}</span>
          <b className={css.costBig}>{cx.inr(c.total)}</b>
          <span className={css.costSub}>{cx.t("cost.listed", { p: cx.inr(c.listed) })}</span>
        </div>
        <div className={css.costBody}>
          <div className={css.bar} aria-hidden="true">
            {c.groups.map((g) => <span key={g.key} data-seg={SEG.indexOf(g.key)} style={{ flexGrow: g.amount }} />)}
          </div>
          <ul className={css.legend}>
            {c.groups.map((g) => (
              <li key={g.key}>
                <span>{groupLabel(cx, g.key)}</span>
                <b>{cx.inr(g.amount)}</b>
                <em>{cx.num((g.amount / c.total) * 100, 1)}%</em>
                <i data-seg={SEG.indexOf(g.key)} aria-hidden="true" />
              </li>
            ))}
          </ul>
        </div>
        <div className={css.emi}>
          <b>{cx.t("cost.emi", { emi: emiTxt(cx, c.emi) })}</b>
          <span>{cx.t("cost.emiLine", { rate: cx.num(LOAN.rate, 1), years: cx.num(LOAN.years), down: cx.num(LOAN.down) })}</span>
        </div>
      </div>
      <p className={css.note}>{cx.t("cost.indicative")}</p>
    </Panel>
  );
}

/* ---------------- 05 compliance (blueprint) ---------------- */
function CompliancePanel({ cx }: { cx: SheetCtx }) {
  const { compliance: c, unit, project, plotRules: pr, plan } = cx.d;
  const stage = PROJECT_STAGE[unit.projectId] ?? (unit.kind === "plot" ? "plot" : "ready");
  const rows: [string, React.ReactNode][] = [
    [cx.t("comp.rera"), <><b className="mono">{c.rera}</b> <span>{cx.t("comp.verify", { site: c.reraSite })}</span></>],
    [cx.t("comp.approval"), <span className={css.approval}>{c.approval}</span>],
  ];
  if (c.authority) rows.push([cx.t("comp.authority"), c.authority]);
  if (pr && plan.kind === "plot") {
    const main = plan.roads.find((r) => r.main)?.side ?? 0;
    const f = plan.setback[main], r = plan.setback[((main + 2) % 4) as 0 | 1 | 2 | 3], s = plan.setback[((main + 1) % 4) as 0 | 1 | 2 | 3];
    rows.push([cx.t("comp.setbacks"), `${cx.num(f, 1)} / ${cx.num(r, 1)} / ${cx.num(s, 1)} ${cx.t("u.m")}`]);
    rows.push([cx.t("comp.envelope"), `${cx.num(pr.maxHeight)} ${cx.t("u.m")} · ${floorsLabel(pr.maxFloors)} · ${cx.t("comp.far")} ${cx.num(pr.far, 2)}`]);
    rows.push([cx.t("comp.bylaw"), cx.t("comp.bylaw.v", { version: pr.version, date: cx.fmtDate(pr.asOf) })]);
    const src = cx.t(`src.${pr.source}`);
    rows.push([cx.t("comp.src"), src === `src.${pr.source}` ? pr.source : src]);
  } else {
    rows.push([cx.t("comp.position"), cx.t("comp.position.v", { tower: project.tower?.name ?? project.name, n: cx.num(unit.floor ?? 0) })]);
  }
  rows.push([cx.t("comp.stage"), cx.t(`comp.stage.${stage}`)]);
  return (
    <Panel area="cost" code="05" title={cx.t("b.compliance")} meta={c.mock ? cx.t("comp.mock") : undefined}>
      <dl className={css.comp}>
        {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
    </Panel>
  );
}

/* ---------------- title block ---------------- */
function TitleBlock({ cx }: { cx: SheetCtx }) {
  const { unit, project, compliance } = cx.d;
  const unitTxt = unit.kind === "plot"
    ? `${cx.t("plan.plotNo", { no: unit.no })} · ${cx.num(unit.widthFt ?? 0)} × ${cx.num(unit.depthFt ?? 0)} ${cx.t("u.ft")}`
    : `${unit.no} · ${unit.flatType} · ${cx.t("dir." + toDir8(cx.d.plan.up))}`;
  const cells: [string, string, boolean?][] = [
    [cx.t("tb.project"), `${project.name} · ${project.locality}`],
    [cx.t("tb.unit"), unitTxt],
    ...(cx.clientName ? [[cx.t("tb.for"), cx.clientName] as [string, string]] : []),
    ...(cx.preparedBy ? [[cx.t("tb.by"), cx.preparedBy] as [string, string]] : []),
    [cx.t("tb.rera"), compliance.rera, true],
    [cx.t("tb.date"), cx.date],
    [cx.t("tb.sheet"), `${cx.t("ps.sheet")} · ${cx.t(cx.v === "drawing" ? "ps.drawing" : "ps.blueprint")}`, true],
  ];
  return (
    <footer className={css.tb} data-area="tb">
      {cells.map(([k, v, mono]) => (
        <div key={k} className={css.tbCell}>
          <span>{k}</span>
          <b className={mono ? css.tbMono : undefined}>{v}</b>
        </div>
      ))}
      <p className={css.tbNote}>{cx.t("ps.drawn")}</p>
    </footer>
  );
}

/* ---------------- key figures (Unit Room preview) ---------------- */
function KeysPanel({ cx }: { cx: SheetCtx }) {
  const bp = cx.v === "blueprint";
  const { unit, plotRules: pr, cost, compliance } = cx.d;
  const sun = cx.d.sun.find((s) => s.month === cx.month) ?? cx.d.sun[0];
  const cells: { k: string; v: React.ReactNode; sub?: string; mono?: boolean }[] = [];
  cells.push({
    k: cx.t("key.sun", { month: cx.monthName(sun.month) }),
    v: <>{cx.num(sun.directHours, 1)}<small>{cx.t("u.h")}</small></>,
    sub: bp ? cx.t("sun.noon", { n: cx.num(sun.noonAlt) }) : cx.t(`sun.read.${cx.d.sunRead}`),
  });
  if (unit.kind === "plot" && pr) {
    cells.push({
      k: cx.t("key.plot"),
      v: <>{cx.num(unit.areaSqYd ?? Math.round(pr.areaSqm * 1.19599))}<small>{cx.t("u.sqyd")}</small></>,
      sub: `${cx.t("key.build", { floors: floorsLabel(pr.maxFloors) })}: ${cx.num(Math.round(pr.buildableM2 * SQFT_PER_M2))} ${cx.t("u.sqft")}`,
    });
  } else if (unit.carpetSqft) {
    cells.push({
      k: cx.t("key.carpet"),
      v: <>{cx.num(unit.carpetSqft)}<small>{cx.t("u.sqft")}</small></>,
      sub: `${cx.num(unit.carpetSqft / SQFT_PER_M2, 1)} ${cx.t("u.m2")}`,
    });
  }
  if (bp) cells.push({ k: cx.t("key.rera"), v: compliance.rera, sub: cx.t("comp.verify", { site: compliance.reraSite }), mono: true });
  else cells.push({ k: cx.t("key.allin"), v: cx.inr(cost.total), sub: cx.t("key.emi", { emi: emiTxt(cx, cost.emi) }) });
  return (
    <section className={css.panel} data-area="keys">
      <dl className={css.keys}>
        {cells.map((c) => (
          <div key={c.k}>
            <dt>{c.k}</dt>
            <dd className={c.mono ? css.keyMono : undefined}>{c.v}</dd>
            {c.sub && <dd className={css.keySub}>{c.sub}</dd>}
          </div>
        ))}
      </dl>
      <p className={css.note}>{cx.t(bp ? "sun.indicative" : "cost.indicative")}</p>
    </section>
  );
}

/** One sheet of the stack (the drawing on top, the blueprint underneath). */
export function Sheet({ cx }: { cx: SheetCtx }) {
  const { plan, unit } = cx.d;
  const title = plan.kind === "flat" ? cx.t("p.plan.flat", { type: unit.flatType ?? "" }) : cx.t("p.plan.plot");
  const bp = cx.v === "blueprint";
  const meta = plan.kind === "flat"
    ? cx.t("plan.overall", { w: cx.num(plan.fp.width, 2), d: cx.num(plan.fp.depth, 2) })
    : `${cx.num(plan.widthFt)} × ${cx.num(plan.depthFt)} ${cx.t("u.ft")}`;
  return (
    <div className={css.board} data-compact={cx.compact ? "" : undefined}>
      <Panel area="plan" code="01" title={bp ? cx.t("b.plan") : title} meta={meta}>
        {plan.kind === "flat" ? <FlatPlan plan={plan} cx={cx} /> : <PlotPlan plan={plan} cx={cx} />}
      </Panel>
      {cx.compact ? <KeysPanel cx={cx} /> : (
        <>
          <SunPanel cx={cx} />
          <AreasPanel cx={cx} />
          <MaterialsPanel cx={cx} />
          {bp ? <CompliancePanel cx={cx} /> : <CostPanel cx={cx} />}
          <TitleBlock cx={cx} />
        </>
      )}
    </div>
  );
}

export const inrOf = (L: Locale) => (x: number) => formatINR(x, L);
