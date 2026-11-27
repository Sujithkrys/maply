"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useRef, useState } from "react";
import { MOCK_BROKER, projectById, unitFromSlug, unitSlug, type Project, type Unit } from "@/lib/mock";
import { useApp } from "@/lib/store";
import { LayoutSvg, TowerGrid } from "@/components/LayoutSvg";
import { FloorPlanSvg } from "@/components/FloorPlanSvg";
import { Icon } from "@/components/app/icons";
import { statusStyle, useFmt, type Fmt } from "@/components/app/format";
import { Empty, FactsGrid, OutputList, PageHead } from "@/components/app/parts";
import { ServiceRunner } from "@/components/app/ServiceRunner";
import { svgToPng } from "@/components/app/exportPng";
import s from "@/components/app/app.module.css";
import u from "@/components/app/UnitPage.module.css";

export default function UnitPage() {
  const params = useParams<{ unit: string }>();
  const unit = unitFromSlug(String(params.unit));
  const project = unit ? projectById(unit.projectId) : undefined;
  const f = useFmt();
  if (!unit || !project) {
    return (
      <div className={s.page}>
        <Empty icon="layout" title={f.t("up.notFound.title")} body={f.t("up.notFound.body")}
          action={<Link href="/app/units" className="btn btn-primary btn-sm">{f.t("up.back")}</Link>} />
      </div>
    );
  }
  return <UnitView key={unit.id} unit={unit} project={project} f={f} />;
}

function UnitView({ unit, project, f }: { unit: Unit; project: Project; f: Fmt }) {
  const { t, tc } = f;
  const user = useApp((st) => st.user);
  const outputs = useApp((st) => st.outputs).filter((o) => o.unitId === unit.id);
  const broker = { ...MOCK_BROKER, ...(user ?? {}) };
  const slug = unitSlug(unit.id);
  const visual = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const [copied, setCopied] = useState(false);

  const facingTxt = t("fmt.facing", { f: f.facing(unit) });
  const title = unit.kind === "plot" ? `${f.unitName(unit)} · ${facingTxt}` : `${f.unitName(unit)} · ${unit.flatType}`;
  const subtitle = `${project.name} · ${project.locality}, ${project.city}`;
  const shareLink = `https://maply.app/s/${slug}`;
  const waText = t("up.wa", {
    unit: f.unitName(unit), project: project.name, locality: project.locality,
    facts: `${f.size(unit)}, ${facingTxt}`, price: f.inr(unit.price), rera: project.rera, link: shareLink,
  });

  const download = async () => {
    const svg = visual.current?.querySelector("svg");
    if (!svg) return;
    setBusy(true); setErr(false);
    try {
      await svgToPng(svg, `${slug}-${unit.kind === "plot" ? "layout" : "plan"}.png`, {
        lines: [
          `${title} · ${subtitle}`,
          `${t("up.preparedBy", { name: broker.name, agency: broker.agency })} · ${broker.phone ?? ""}`,
          `${t("up.projectRera", { no: project.rera })} · ${t("up.agentRera", { no: broker.reraAgentNo ?? "—" })} · ${t("up.verify", { site: project.reraSite })}`,
        ],
        note: unit.kind === "plot" ? tc("label.indicative") : undefined,
      });
    } catch {
      setErr(true);
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(shareLink); } catch { /* clipboard blocked: still show mock state */ }
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div className={s.page}>
      <PageHead
        back={{ href: "/app/units", label: t("up.back") }}
        eyebrow={t("up.eyebrow")}
        title={title}
        lead={subtitle}
        actions={
          <div className={u.actions}>
            <button className="btn btn-primary" onClick={download} disabled={busy}><Icon name="download" size={14} />{busy ? t("up.preparing") : t("up.download")}</button>
            <button className="btn btn-outline" onClick={copy}><Icon name={copied ? "check" : "link"} size={14} />{copied ? t("up.copied") : t("up.copy")}</button>
            <a className="btn btn-outline" href={`https://wa.me/?text=${encodeURIComponent(waText)}`} target="_blank" rel="noopener noreferrer"><Icon name="chat" size={14} />{t("up.whatsapp")}</a>
          </div>
        }
      />
      {err && <p className={u.err} role="alert">{t("up.exportFail")}</p>}

      <div className={u.work}>
        <div className={u.main}>
          <article className={u.sheet}>
            <div className={u.sheetTop}>
              <div className={u.broker}>
                <span className={u.brokerMark}>{(broker.agency || broker.name).slice(0, 1)}</span>
                <div>
                  <b>{broker.agency || broker.name}</b>
                  <small>{broker.name} · {broker.phone}</small>
                </div>
              </div>
              <div className={u.statusRow}>
                <span className="status" style={statusStyle(unit.status)}>{f.status(unit.status)}</span>
                <span className={u.priceBig}>{f.inr(unit.price)}</span>
              </div>
            </div>

            {unit.kind === "plot" ? (
              <div ref={visual} className={`${u.visual} ${s.layoutTheme}`}>
                <LayoutSvg project={project} selectedId={unit.id} branded={{ title, subtitle }} />
              </div>
            ) : (
              <FlatVisual unit={unit} project={project} f={f} visualRef={visual} />
            )}

            <div className={u.factsBand}>
              <FactsGrid facts={f.facts(unit, project)} cols={3} />
            </div>
            <div className={u.reraStrip}>
              <span>{t("up.projectRera", { no: "" })}<b>{project.rera}</b></span>
              <span>{t("up.agentRera", { no: "" })}<b>{broker.reraAgentNo ?? "—"}</b></span>
              <span>{t("up.approval")}: <b>{project.approval}</b></span>
              <span>{t("up.verify", { site: project.reraSite })}</span>
            </div>
            <div className={u.labels}>
              {unit.kind === "plot" && <p><Icon name="info" size={13} />{tc("label.indicative")}</p>}
              <p><Icon name="spark" size={13} />{tc("label.ai")}</p>
            </div>
          </article>
          <p className={u.shareNote}>{t("up.shareNote")}</p>

          <div className={u.links}>
            <Link href={`/app/units/${slug}/map`} className={u.linkTile}><Icon name="map" size={16} />{f.service("map")}</Link>
            <Link href={`/app/units/${slug}/onepager`} className={u.linkTile}><Icon name="onepager" size={16} />{f.service("onepager")}</Link>
            <Link href={`/app/studio/${slug}`} className={u.linkTile}><Icon name="cube" size={16} />{f.service(unit.kind === "plot" ? "studio3d" : "interior3d")}</Link>
          </div>
        </div>

        <aside className={u.side}>
          <section className={s.section}>
            <h2 className={s.sectionTitle}>{t("up.services")}</h2>
            <ServiceRunner unit={unit} variant="full" />
          </section>
          <section className={s.section}>
            <h2 className={s.sectionTitle}>{t("up.history")}</h2>
            {outputs.length
              ? <OutputList outputs={outputs} showUnit={false} />
              : <Empty icon="clock" title={t("up.history.empty")} />}
          </section>
        </aside>
      </div>
    </div>
  );
}

function FlatVisual({ unit, project, f, visualRef }: { unit: Unit; project: Project; f: Fmt; visualRef: React.RefObject<HTMLDivElement | null> }) {
  const { t, tc } = f;
  return (
    <div className={u.flatVisual}>
      <div ref={visualRef} className={u.plan}>
        <div className={u.planHead}>
          <span className="mono-label">{t("up.plan", { type: unit.flatType ?? "" })}</span>
          <span className="mono-label">{t("fmt.facing", { f: f.facing(unit) })}</span>
        </div>
        <FloorPlanSvg type={unit.flatType ?? "3BHK"} facing={tc(`facing.${unit.facing[0]}`)} />
      </div>
      <div className={u.towerCol}>
        <span className="mono-label">{t("up.position", { tower: project.tower?.name ?? project.name })} · {t("fmt.floor", { n: unit.floor ?? 0 })}</span>
        <div className={u.towerScroll}>
          <TowerGrid project={project} selectedId={unit.id} />
        </div>
      </div>
    </div>
  );
}
