"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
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
import { BrandHeader } from "@/components/app/BrandHeader";
import { ComplianceStrip, useCompliance } from "@/components/compliance/ComplianceStrip";
import { ShareFlow } from "@/components/share/ShareFlow";
import { useLocale, useT } from "@/lib/i18n";
import { backend } from "@/lib/i18n/dict/backend";
import { isBackend } from "@/lib/supabase/env";
import s from "@/components/app/app.module.css";
import u from "@/components/app/UnitPage.module.css";

/**
 * Plan sheet card: loaded as its own chunk. Its materials panel reads the 3D finish packs
 * (lib/scene/materials), which pull in three.js; this keeps three.js out of this route's first load.
 */
const PlanSheet = dynamic(() => import("@/components/plansheet/PlanSheet").then((m) => m.PlanSheet), {
  ssr: false,
  // close to the real sheet's height (stacked on phones, a board on desktop) so it does not shift the page when it loads
  loading: () => <div className={`skeleton ${u.plansheetSkel}`} />,
});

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
  const tb = useT(backend);
  const user = useApp((st) => st.user);
  const outputs = useApp((st) => st.outputs).filter((o) => o.unitId === unit.id);
  const broker = { ...MOCK_BROKER, ...(user ?? {}) };
  const slug = unitSlug(unit.id);
  const visual = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const [sharing, setSharing] = useState(false);
  const comp = useCompliance(project);
  const branding = useApp((st) => st.branding);
  const locale = useLocale();

  const facingTxt = t("fmt.facing", { f: f.facing(unit) });
  const title = unit.kind === "plot" ? `${f.unitName(unit)} · ${facingTxt}` : `${f.unitName(unit)} · ${unit.flatType}`;
  const subtitle = `${project.name} · ${project.locality}, ${project.city}`;
  const download = async () => {
    const svg = visual.current?.querySelector("svg");
    if (!svg) return;
    setBusy(true); setErr(false);
    try {
      await svgToPng(svg, `${slug}-${unit.kind === "plot" ? "layout" : "plan"}.png`, {
        lines: [
          `${title} · ${subtitle}`,
          `${t("up.preparedBy", { name: broker.name, agency: broker.agency })} · ${broker.phone ?? ""}`,
          `${t("up.projectRera", { no: project.rera })} · ${t("up.verify", { site: project.reraSite })} · ${t("up.agentRera", { no: broker.reraAgentNo ?? "—" })}`,
          `${t("up.approval")}: ${project.approval} (${t("up.declared")}) · ${tc("unit.facing")}: ${t(unit.kind === "plot" ? "up.facingDef.plot" : "up.facingDef.flat")}`,
        ],
        note: unit.kind === "plot" ? tc("label.indicative") : tc("label.ai"),
      });
    } catch {
      setErr(true);
    } finally {
      setBusy(false);
    }
  };

  const compareIds = useApp((st) => st.compareIds);
  const setCompare = useApp((st) => st.setCompare);
  const addCompare = (id: string) => setCompare(compareIds.includes(id) ? compareIds : [id, ...compareIds].slice(0, 4));

  return (
    <div className={s.page}>
      <PageHead
        back={{ href: "/app/units", label: t("up.back") }}
        eyebrow={t("up.eyebrow")}
        title={title}
        lead={subtitle}
        actions={
          <div className={u.actions}>
            <button className="btn btn-primary" onClick={() => setSharing(true)} disabled={!comp.ok}><Icon name="link" size={14} />{t("up.shareClient")}</button>
            <button className="btn btn-outline" onClick={download} disabled={busy || !comp.ok}><Icon name="download" size={14} />{busy ? t("up.preparing") : t("up.download")}</button>
            <Link className="btn btn-ghost" href="/app/compare" onClick={() => addCompare(unit.id)}><Icon name="layout" size={14} />{t("up.compare")}</Link>
          </div>
        }
      />
      {err && <p className={u.err} role="alert">{t("up.exportFail")}</p>}
      {!comp.ok && <ComplianceStrip project={project} unit={unit} compact />}

      <div className={u.plansheet}>
        <PlanSheet unit={unit} project={project} locale={locale} preparedBy={`${broker.name} · ${broker.agency}`} />
      </div>

      <div className={u.work}>
        <div className={u.main}>
          <article className={u.sheet}>
            <BrandHeader right={
              <div className={u.statusRow}>
                <span className="status" style={statusStyle(unit.status)}>{f.status(unit.status)}</span>
                <span className={u.priceBig}>{f.inr(unit.price)}</span>
              </div>
            } />
            {branding.showDeveloperName && <p className={u.dev}>{t("proj.developer")}: {project.developer}</p>}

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
            <ComplianceStrip project={project} unit={unit} user={broker} />
          </article>
          <p className={u.shareNote}>{isBackend() ? tb("up.shareNote") : t("up.shareNote")} <Link href="/app/settings" className={u.inlineLink}>{t("up.editBrand")}</Link></p>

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
      {sharing && <ShareFlow unitIds={[unit.id]} onClose={() => setSharing(false)} />}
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
