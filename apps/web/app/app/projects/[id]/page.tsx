"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useRef, useState, type MouseEvent } from "react";
import { projectById, STATUS_COLOR, type Facing, type Project, type Unit, type UnitStatus } from "@/lib/mock";
import { LayoutSvg } from "@/components/LayoutSvg";
import { Icon } from "@/components/app/icons";
import { useFmt, type Fmt } from "@/components/app/format";
import { Empty, PageHead } from "@/components/app/parts";
import { StatusSummary } from "@/components/app/StatusSummary";
import { UnitInspector } from "@/components/app/UnitInspector";
import { ComplianceChip, ReraMissingBanner } from "@/components/compliance/ComplianceStrip";
import s from "@/components/app/app.module.css";
import d from "@/components/app/ProjectDetail.module.css";

const STATUSES: UnitStatus[] = ["available", "hold", "booked", "sold"];
const FACINGS: Facing[] = ["N", "S", "E", "W"];

interface Filters { status: UnitStatus[]; facing: Facing | ""; size: string; type: string; fMin: number; fMax: number; q: string }

export default function ProjectPage() {
  const params = useParams<{ id: string }>();
  const project = projectById(String(params.id));
  const f = useFmt();
  if (!project) {
    return (
      <div className={s.page}>
        <Empty icon="layout" title={f.t("up.notFound.title")} body={f.t("up.notFound.body")}
          action={<Link href="/app/projects" className="btn btn-primary btn-sm">{f.t("pd.back")}</Link>} />
      </div>
    );
  }
  return <ProjectView key={project.id} project={project} f={f} />;
}

function ProjectView({ project, f }: { project: Project; f: Fmt }) {
  const { t, tc } = f;
  const floors = project.tower?.floors ?? 1;
  const blank: Filters = { status: [], facing: "", size: "", type: "", fMin: 1, fMax: floors, q: "" };
  const [flt, setFlt] = useState<Filters>(blank);
  const [selId, setSelId] = useState<string | undefined>();
  const selected = project.units.find((u) => u.id === selId);

  const sizes = useMemo(() => [...new Set(project.units.filter((u) => u.widthFt).map((u) => `${u.widthFt}x${u.depthFt}`))], [project]);
  const matches = useMemo(() => {
    const q = flt.q.trim().toLowerCase();
    return new Set(project.units.filter((u) =>
      (!flt.status.length || flt.status.includes(u.status)) &&
      (!flt.facing || u.facing.includes(flt.facing)) &&
      (!flt.size || `${u.widthFt}x${u.depthFt}` === flt.size) &&
      (!flt.type || u.flatType === flt.type) &&
      (u.kind !== "flat" || ((u.floor ?? 0) >= flt.fMin && (u.floor ?? 0) <= flt.fMax)) &&
      (!q || u.no.toLowerCase().startsWith(q)),
    ).map((u) => u.id));
  }, [project, flt]);
  const filtered = matches.size !== project.units.length;

  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setFlt((x) => ({ ...x, [k]: v }));
  const toggleStatus = (st: UnitStatus) => set("status", flt.status.includes(st) ? flt.status.filter((x) => x !== st) : [...flt.status, st]);
  const select = (u: Unit) => setSelId((cur) => (cur === u.id ? undefined : u.id));

  const facts = [
    { k: "RERA", v: project.rera || "—" },
    { k: t("proj.approval"), v: project.approval },
    { k: t("proj.developer"), v: project.developer },
  ];

  return (
    <div className={s.page}>
      <PageHead
        back={{ href: "/app/projects", label: t("pd.back") }}
        eyebrow={`${t(`proj.kind.${project.kind}`)} · ${project.locality}, ${project.city}`}
        title={project.name}
        lead={<span className={d.meta}>{facts.map((x) => <span key={x.k}><em>{x.k}</em><b>{x.v}</b></span>)}</span>}
        actions={<><ComplianceChip project={project} /><span className={s.count}>{t("proj.units", { n: f.num(project.units.length) })}</span></>}
      />
      {!project.rera && <ReraMissingBanner />}

      <div className={d.filters} role="group" aria-label={t("f.status")}>
        <div className={d.group}>
          <span className={d.groupLabel}>{t("f.status")}</span>
          <div className={d.chips}>
            <button className={`chip ${s.chipBtn} ${!flt.status.length ? "on" : ""}`} aria-pressed={!flt.status.length} onClick={() => set("status", [])}>{t("f.all")}</button>
            {STATUSES.map((st) => (
              <button key={st} className={`chip ${s.chipBtn} ${flt.status.includes(st) ? "on" : ""}`} aria-pressed={flt.status.includes(st)} onClick={() => toggleStatus(st)}>
                <span className={d.dot} style={{ background: STATUS_COLOR[st] }} />{f.status(st)}
              </button>
            ))}
          </div>
        </div>
        <span className={d.sep} />
        <div className={d.group}>
          <label className={d.groupLabel} htmlFor="flt-facing">{t("f.facing")}</label>
          <Select id="flt-facing" value={flt.facing} onChange={(v) => set("facing", v as Facing | "")}
            options={[{ v: "", l: t("f.any") }, ...FACINGS.map((x) => ({ v: x, l: tc(`facing.${x}`) }))]} />
        </div>
        {project.kind === "plot" ? (
          <div className={d.group}>
            <label className={d.groupLabel} htmlFor="flt-size">{t("f.size")}</label>
            <Select id="flt-size" value={flt.size} onChange={(v) => set("size", v)}
              options={[{ v: "", l: t("f.any") }, ...sizes.map((x) => { const [w, dd] = x.split("x"); return { v: x, l: t("fmt.dims", { w, d: dd }) }; })]} />
          </div>
        ) : (
          <>
            <div className={d.group}>
              <label className={d.groupLabel} htmlFor="flt-type">{t("f.type")}</label>
              <Select id="flt-type" value={flt.type} onChange={(v) => set("type", v)}
                options={[{ v: "", l: t("f.any") }, { v: "2BHK", l: "2BHK" }, { v: "3BHK", l: "3BHK" }]} />
            </div>
            <div className={d.group}>
              <label className={d.groupLabel} htmlFor="flt-fmin">{t("f.floors")}</label>
              <Select id="flt-fmin" value={String(flt.fMin)} onChange={(v) => set("fMin", Math.min(Number(v), flt.fMax))}
                options={Array.from({ length: floors }, (_, i) => ({ v: String(i + 1), l: String(i + 1) }))} />
              <span className="faint">–</span>
              <Select id="flt-fmax" value={String(flt.fMax)} onChange={(v) => set("fMax", Math.max(Number(v), flt.fMin))}
                options={Array.from({ length: floors }, (_, i) => ({ v: String(i + 1), l: String(i + 1) }))} />
            </div>
          </>
        )}
        <div className={d.filterEnd}>
          <div className={s.search}>
            <Icon name="search" size={14} />
            <input className="input" inputMode="numeric" value={flt.q} onChange={(e) => set("q", e.target.value)} placeholder={t("f.search.ph")} aria-label={t("f.search")} style={{ width: 160 }} />
          </div>
          <span className={s.count} aria-live="polite">{t("f.count", { n: f.num(matches.size), total: f.num(project.units.length) })}</span>
          {filtered && <button className={d.reset} onClick={() => setFlt(blank)}>{t("f.reset")}</button>}
        </div>
      </div>

      <div className={d.work}>
        <section className={d.canvas}>
          <div className={d.canvasHead}>
            <span className={d.hint}>{t(project.kind === "plot" ? "pd.hint.plot" : "pd.hint.flat")}</span>
          </div>
          {project.kind === "plot"
            ? <PlotCanvas project={project} matches={matches} filtered={filtered} selectedId={selId} onSelect={select} f={f} />
            : <TowerCanvas project={project} matches={matches} selectedId={selId} onSelect={select} f={f} />}
          {matches.size === 0 && <p className={d.noMatch}>{t("pd.noMatch")}</p>}
          <div className={d.legend}>
            <StatusSummary units={project.units} bar={false} />
            {project.kind === "plot" && <p className={d.indicative}><Icon name="info" size={13} />{tc("label.indicative")}</p>}
          </div>
        </section>
        <UnitInspector project={project} unit={selected} onClose={() => setSelId(undefined)} />
      </div>
    </div>
  );
}

function Select({ id, value, onChange, options }: { id: string; value: string; onChange: (v: string) => void; options: { v: string; l: string }[] }) {
  return (
    <span className={s.selectWrap}>
      <select id={id} className={s.select} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
      </select>
      <Icon name="chevronDown" size={14} />
    </span>
  );
}

const PAD = 14; // must match LayoutSvg's non-branded padding

function PlotCanvas({ project, matches, filtered, selectedId, onSelect, f }: { project: Project; matches: Set<string>; filtered: boolean; selectedId?: string; onSelect: (u: Unit) => void; f: Fmt }) {
  const L = project.layout!;
  const W = L.width + PAD * 2, H = L.height + PAD * 2;
  const stage = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<{ u: Unit; x: number; y: number } | null>(null);

  const onMove = (e: MouseEvent) => {
    const el = stage.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W - PAD;
    const y = ((e.clientY - r.top) / r.height) * H - PAD;
    const u = project.units.find((p) => p.rect && x >= p.rect.x && x <= p.rect.x + p.rect.w && y >= p.rect.y && y <= p.rect.y + p.rect.h);
    if (!u || !u.rect) return setHover(null);
    if (hover?.u.id === u.id) return;
    setHover({ u, x: ((u.rect.x + u.rect.w / 2 + PAD) / W) * r.width, y: ((u.rect.y + PAD) / H) * r.height });
  };

  return (
    <div ref={stage} className={`${d.stage} ${s.layoutTheme}`} onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
      <LayoutSvg project={project} selectedId={selectedId} onSelect={onSelect} />
      <svg className={d.overlay} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <g transform={`translate(${PAD} ${PAD})`}>
          {filtered && project.units.map((u) => u.rect && !matches.has(u.id) && u.id !== selectedId && (
            <rect key={u.id} x={u.rect.x} y={u.rect.y} width={u.rect.w} height={u.rect.h} fill="var(--layout-bg)" fillOpacity=".78" />
          ))}
          {hover?.u.rect && hover.u.id !== selectedId && (
            <rect x={hover.u.rect.x + 1} y={hover.u.rect.y + 1} width={hover.u.rect.w - 2} height={hover.u.rect.h - 2} fill="none" stroke="var(--text)" strokeWidth="2" rx="1" />
          )}
        </g>
      </svg>
      {hover && (
        <div className={d.tip} style={{ left: hover.x, top: hover.y }} role="tooltip">
          <b>{f.unitName(hover.u)} · {f.status(hover.u.status)}</b>
          {f.dims(hover.u)} · {f.facing(hover.u)}<br />{f.inr(hover.u.price)}
        </div>
      )}
    </div>
  );
}

function TowerCanvas({ project, matches, selectedId, onSelect, f }: { project: Project; matches: Set<string>; selectedId?: string; onSelect: (u: Unit) => void; f: Fmt }) {
  const T = project.tower!;
  const floors = Array.from({ length: T.floors }, (_, i) => T.floors - i);
  return (
    <div className={d.towerWrap}>
      <div className={d.tower} style={{ gridTemplateColumns: `36px repeat(${T.flatsPerFloor}, minmax(0, 1fr))` }}>
        {floors.map((fl) => (
          <div key={fl} style={{ display: "contents" }}>
            <span className={d.floorNo}>F{String(fl).padStart(2, "0")}</span>
            {project.units.filter((u) => u.floor === fl).map((u) => {
              const sel = u.id === selectedId;
              return (
                <button key={u.id} type="button" onClick={() => onSelect(u)} aria-pressed={sel}
                  title={`${f.unitName(u)} · ${u.flatType} · ${f.facing(u)} · ${f.status(u.status)} · ${f.inr(u.price)}`}
                  className={`${d.flat} ${sel ? d.sel : ""} ${!matches.has(u.id) && !sel ? d.dim : ""}`}
                  style={{ background: `color-mix(in srgb, ${STATUS_COLOR[u.status]} ${u.status === "available" ? 34 : 22}%, var(--surface))` }}>
                  {u.no}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
