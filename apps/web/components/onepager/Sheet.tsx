"use client";
import type { Project, Unit } from "@/lib/mock";
import { FloorPlanSvg } from "@/components/FloorPlanSvg";
import { LogoMark } from "@/components/Logo";
import { PoiIcon } from "@/components/map/icons";
import type { Poi } from "@/lib/mock";
import { LayoutZoom, TowerMini } from "./graphics";
import { FlatVastuSvg, PlotVastuSvg } from "./vastuGraphics";
import { translators, type SheetModel, type Tr } from "./sheetModel";
import styles from "./onepager.module.css";

export type { Broker } from "./sheetModel";

/** Title in the current (app) locale, for toolbars. */
export function sheetTitle(unit: Unit, t: Tr, tc: (k: string) => string) {
  return unit.kind === "plot"
    ? t("sheet.titlePlot", { no: unit.no, facing: tc(`facing.${unit.facing[0]}`) })
    : t("sheet.titleFlat", { no: unit.no, type: unit.flatType ?? "" });
}

const STATUS_DOT: Record<string, string> = { good: "var(--plot-available)", neutral: "var(--text-4)", attention: "var(--plot-hold)" };

/** A4 print/PDF format of the one-pager, rendered from the shared sheet model in the output locale. */
export function Sheet({ m, unit, project, brand }: { m: SheetModel; unit: Unit; project: Project; brand: string }) {
  const { t, roomLabel, dir } = translators(m.locale);
  const b = m.broker;
  return (
    <article className={styles.sheet} id="op-sheet" lang={m.locale} style={{ ["--brand" as string]: brand }}>
      <header className={styles.sHead}>
        <div className={styles.headLeft}>
          <span className={styles.logoBadge}>{(b.logoText || b.agency || b.name).slice(0, 3).toUpperCase()}</span>
          <div>
            <div className={styles.agency}>{b.agency || b.name}</div>
            <div className={styles.brokerLine}>
              <span>{b.name}</span>
              {(b.whatsapp || b.phone) && <><i /> <span className="mono">{b.whatsapp || b.phone}</span></>}
              {b.reraAgentNo && <><i /> <span>{t("sheet.agent")} <b className="mono">{b.reraAgentNo}</b></span></>}
            </div>
          </div>
        </div>
        <div className={styles.mark}><LogoMark size={16} /> maply</div>
      </header>

      <section className={styles.sTitle}>
        <div className="mono-label">{m.eyebrow}</div>
        <h1>{m.title}</h1>
        {m.developer && <div className={styles.dev}>{m.developer}</div>}
      </section>

      <section className={styles.sMain}>
        <figure className={styles.visual}>
          <figcaption className="mono-label">{unit.kind === "plot" ? t("sheet.visual.plot") : t("sheet.visual.flat")}</figcaption>
          {unit.kind === "plot"
            ? <LayoutZoom project={project} unit={unit} keyLabel={t("sheet.keyplan")} />
            : (
              <div className={styles.flatVis}>
                {unit.flatType && <FloorPlanSvg type={unit.flatType} facing={m.v.balcony ? dir(m.v.balcony) : undefined} style={{ display: "block", width: "100%", height: "auto" }} />}
                <div className={styles.towerCol}>
                  <TowerMini project={project} unit={unit} />
                  <span className={styles.towerCap}>{t("sheet.position", { f: unit.floor ?? "", n: project.tower?.floors ?? "", tower: project.tower?.name ?? "" })}</span>
                </div>
              </div>
            )}
        </figure>
        <div className={styles.factsCol}>
          <div className="mono-label">{t("sheet.facts")}</div>
          <dl className={styles.facts}>
            {m.facts.map(([k, val]) => <div key={k}><dt>{k}</dt><dd>{val}</dd></div>)}
          </dl>
          <div className={styles.priceBox}>
            <div>
              <div className="mono-label">{t("sheet.price")}</div>
              <div className={styles.price}>{m.price}</div>
              <div className={styles.rate}>{m.rate}</div>
            </div>
            <div className={styles.statusCol}>
              <div className="mono-label">{t("sheet.status")}</div>
              <span className="status" style={{ ["--c" as string]: m.statusColor }}>{m.statusLabel}</span>
            </div>
          </div>
          <p className={styles.note}>{t("sheet.priceNote")}</p>
        </div>
      </section>

      <section id="facing" className={styles.block}>
        <div className={styles.blockHead}>
          <span className="mono-label">{t("sheet.vastu")} · {m.facingText}</span>
          <span className={styles.faintSm}>{m.defText}</span>
        </div>
        <div className={styles.vastu}>
          <div className={styles.overlayCol}>
            {unit.kind === "plot"
              ? <PlotVastuSvg unit={unit} v={m.v} roadLabel={t("leg.road").toUpperCase()} brand={brand} className={styles.overlaySvg} />
              : <FlatVastuSvg unit={unit} v={m.v} roomLabel={roomLabel} brand={brand} className={styles.overlaySvg} />}
            <div className={styles.legend}>
              <span><i style={{ background: brand }} />{t("leg.suggested")}</span>
              {unit.kind === "flat" && <span><i className={styles.doorKey} />{t("leg.door")}</span>}
            </div>
          </div>
          <div className={styles.vastuText}>
            <p className={styles.headline}>{m.headline}</p>
            <ul className={styles.checks}>
              {m.checks.map((c) => (
                <li key={c.id}>
                  <i style={{ background: STATUS_DOT[c.status] }} aria-hidden="true" />
                  <span><b>{c.label}</b> <em className={styles[`st_${c.status}`]}>{c.statusLabel}</em> {c.text}{c.remedy && <span className={styles.remedy}> {c.remedy}</span>}</span>
                </li>
              ))}
            </ul>
            <p className={styles.note}>{t("pada.note")} {t("north.note")} {t("vastu.note")}</p>
          </div>
        </div>
      </section>

      <section className={styles.sGrid}>
        <div className={styles.block}>
          <div className={styles.blockHead}>
            <span className="mono-label">{t("sheet.drive")}</span>
          </div>
          <ol className={styles.pois}>
            {m.pois.map((p, i) => (
              <li key={p.name}>
                <span className={styles.num}>{i + 1}</span>
                <span className={styles.poiName}>
                  <b>{p.name}</b>
                  <small><PoiIcon kind={p.kind as Poi["kind"]} size={11} /> {p.kindLabel} · {t("map.straightSm", { d: p.straight })}</small>
                </span>
                <span className={styles.km}>{t("map.drive", { km: p.km, min: p.min })}<small>{t("map.peak", { min: p.peak })}</small></span>
              </li>
            ))}
          </ol>
          <p className={styles.note}>{t("sheet.driveSmall")}</p>
        </div>

        <div className={styles.block}>
          <div className={styles.blockHead}><span className="mono-label">{t("fam.title")}</span></div>
          <div className={styles.family}>
            <div><b>{t("fam.parents")}</b><p>{m.family.parents[1]}</p></div>
            <div><b>{t("fam.finance")}</b><p>{m.family.finance.join(" ")}</p></div>
            <div>
              <b>{t("fam.legal")}</b>
              <p>{m.family.legal.join(" ")} {t("fam.l.docs")}: {m.family.docs.join(" · ")}.</p>
              <p className={styles.faintSm}>{m.family.legalNote}</p>
            </div>
          </div>
        </div>
      </section>

      <footer className={styles.sFoot}>
        <div className={styles.footGrid}>
          <div>
            <div className="mono-label">{t("sheet.rera")}</div>
            <div className={`${styles.footVal} ${m.compliance.ok ? "" : styles.danger}`}>{project.rera || t("op.blocked")}</div>
            <div className={styles.faintSm}>{t("sheet.verify", { site: project.reraSite })}</div>
          </div>
          <div>
            <div className="mono-label">{t("sheet.agent")}</div>
            <div className={styles.footVal}>{b.reraAgentNo || "—"}</div>
            <div className={styles.faintSm}>{b.agency}</div>
          </div>
        </div>
        <div className={styles.disc}>
          <p>{m.compliance.approvalLine}</p>
          <p>{m.compliance.defText}</p>
          {m.compliance.indicative && <p>{m.compliance.indicative}</p>}
          <p>{m.compliance.ai}</p>
        </div>
        <div className={styles.prepared}><LogoMark size={12} /> {t("sheet.prepared")}</div>
      </footer>
    </article>
  );
}
