"use client";
import type { Project, Unit } from "@/lib/mock";
import { STATUS_COLOR } from "@/lib/mock";
import { formatINR, formatNumber, useLocale, useT } from "@/lib/i18n";
import { common } from "@/lib/i18n/dict/common";
import { sheets } from "@/lib/i18n/dict/sheets";
import { vastuFor } from "@/lib/vastu";
import { FloorPlanSvg } from "@/components/FloorPlanSvg";
import { LogoMark } from "@/components/Logo";
import { PoiIcon } from "@/components/map/icons";
import { CompassRose, LayoutZoom, LocationSchematic, QrMock, TowerMini, nearestPois } from "./graphics";
import styles from "./onepager.module.css";

export interface Broker { name: string; agency: string; phone?: string; reraAgentNo?: string }

export function sheetTitle(unit: Unit, t: (k: string, v?: Record<string, string | number>) => string, tc: (k: string) => string) {
  return unit.kind === "plot"
    ? t("sheet.titlePlot", { no: unit.no, facing: tc(`facing.${unit.facing[0]}`) })
    : t("sheet.titleFlat", { no: unit.no, type: unit.flatType ?? "" });
}

export function Sheet({ unit, project, broker }: { unit: Unit; project: Project; broker: Broker }) {
  const t = useT(sheets);
  const tc = useT(common);
  const locale = useLocale();
  const v = vastuFor(unit);
  const pois = nearestPois(project, 5);
  const fn = (n: number) => formatNumber(n, locale);
  const dir = (f: string) => tc(`facing.${f}`);
  const facingText = unit.facing.map(dir).join(" + ");

  const facts: [string, string][] = unit.kind === "plot"
    ? [
        [t("f.size"), `${unit.widthFt} × ${unit.depthFt} ft`],
        [t("f.area"), `${fn(unit.areaSqYd ?? 0)} sq yd`],
        [t("f.facing"), facingText],
        [t("f.road"), `${unit.roadWidthFt} ft`],
        [t("f.corner"), v.corner ? t("yes") : t("no")],
        [t("f.approval"), project.approval],
      ]
    : [
        [t("f.type"), unit.flatType ?? ""],
        [t("f.floor"), `${unit.floor} / ${project.tower?.floors ?? ""}`],
        [t("f.carpet"), `${fn(unit.carpetSqft ?? 0)} sq ft`],
        [t("f.super"), `${fn(unit.superSqft ?? 0)} sq ft`],
        [t("f.facing"), facingText],
        [t("f.door"), v.door ? dir(v.door) : "—"],
        [t("f.approval"), project.approval],
      ];

  return (
    <article className={styles.sheet} id="op-sheet" lang={locale}>
      <header className={styles.sHead}>
        <div>
          <div className={styles.agency}>{broker.agency || broker.name}</div>
          <div className={styles.brokerLine}>
            <span>{broker.name}</span>
            {broker.phone && <><i /> <span className="mono">{broker.phone}</span></>}
            {broker.reraAgentNo && <><i /> <span>{t("sheet.agent")} <b className="mono">{broker.reraAgentNo}</b></span></>}
          </div>
        </div>
        <div className={styles.mark}><LogoMark size={16} /> maply</div>
      </header>

      <section className={styles.sTitle}>
        <div className="mono-label">{project.name} · {project.locality}, {project.city}</div>
        <h1>{sheetTitle(unit, t, tc)}</h1>
        <div className={styles.dev}>{t("f.developer")}: {project.developer}</div>
      </section>

      <section className={styles.sMain}>
        <figure className={styles.visual}>
          <figcaption className="mono-label">{unit.kind === "plot" ? t("sheet.visual.plot") : t("sheet.visual.flat")}</figcaption>
          {unit.kind === "plot"
            ? <LayoutZoom project={project} unit={unit} keyLabel={t("sheet.keyplan")} />
            : (
              <div className={styles.flatVis}>
                {unit.flatType && <FloorPlanSvg type={unit.flatType} facing={dir(unit.facing[0])} style={{ display: "block", width: "100%", height: "auto" }} />}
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
            {facts.map(([k, val]) => (
              <div key={k}><dt>{k}</dt><dd>{val}</dd></div>
            ))}
          </dl>
          <div className={styles.priceBox}>
            <div>
              <div className="mono-label">{t("sheet.price")}</div>
              <div className={styles.price}>{formatINR(unit.price, locale)}</div>
            </div>
            <div className={styles.statusCol}>
              <div className="mono-label">{t("sheet.status")}</div>
              <span className="status" style={{ ["--c" as string]: STATUS_COLOR[unit.status] }}>{tc(`status.${unit.status}`)}</span>
            </div>
          </div>
          <p className={styles.note}>{t("sheet.priceNote")}</p>
        </div>
      </section>

      <section className={styles.sGrid}>
        <div id="facing" className={styles.block}>
          <div className={styles.blockHead}>
            <span className="mono-label">{t("sheet.vastu")}</span>
          </div>
          <div className={styles.vastu}>
            <div className={styles.roseWrap}>
              <CompassRose facing={v.facing} roads={v.roadSides} door={v.door}
                zoneTitle={(id) => t(`zone.${id}`)} labels={{ facing: t("sheet.facingArrow"), road: t("sheet.road"), door: t("sheet.door") }} />
              <div className={styles.legend}>
                <span><i style={{ background: "var(--accent)" }} />{t("sheet.facingArrow")}</span>
                {v.roadSides.length > 0 && <span><i style={{ background: "var(--text-4)" }} />{t("sheet.road")}</span>}
                {v.door && <span><i style={{ background: "var(--credit)" }} />{t("sheet.door")}</span>}
              </div>
            </div>
            <div className={styles.vastuText}>
              <div className={styles.score}>
                <b>{fn(v.score)}</b><small>/100</small>
                <span>{t(v.gradeKey)}</span>
              </div>
              <div className={styles.scoreLabel}>{t("sheet.score")}</div>
              <ul className={styles.bullets}>
                {v.points.map((p) => <li key={p.key}>{t(p.key, p.vars)}</li>)}
              </ul>
              <p className={styles.note}>{t("sheet.scoreNote")}</p>
            </div>
          </div>
        </div>

        <div className={styles.block}>
          <div className={styles.blockHead}>
            <span className="mono-label">{t("sheet.location")}</span>
            <span className={styles.faintSm}>{t("sheet.straight")}</span>
          </div>
          <div className={styles.loc}>
            <LocationSchematic project={project} pois={pois} />
            <ol className={styles.pois}>
              {pois.map((p, i) => (
                <li key={p.name}>
                  <span className={styles.num}>{i + 1}</span>
                  <span className={styles.poiName}>
                    <b>{p.name}</b>
                    <small><PoiIcon kind={p.kind} size={11} /> {t(`poi.${p.kind}`)}</small>
                  </span>
                  <span className={styles.km}>{t("sheet.km", { d: p.d.toFixed(1) })}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <footer className={styles.sFoot}>
        <div className={styles.footGrid}>
          <div>
            <div className="mono-label">{t("sheet.rera")}</div>
            <div className={styles.footVal}>{project.rera}</div>
            <div className={styles.faintSm}>{t("sheet.verify", { site: project.reraSite })}</div>
          </div>
          <div>
            <div className="mono-label">{t("sheet.agent")}</div>
            <div className={styles.footVal}>{broker.reraAgentNo || "—"}</div>
            <div className={styles.faintSm}>{broker.agency}</div>
          </div>
          <div className={styles.qr}>
            <QrMock seed={unit.id} size={64} />
            <span>{t("sheet.qr")}</span>
          </div>
        </div>
        <div className={styles.disc}>
          {unit.kind === "plot" && <p>{t("disc.indicative")}</p>}
          <p>{t("disc.ai")}</p>
        </div>
        <div className={styles.prepared}><LogoMark size={12} /> {t("sheet.prepared")}</div>
      </footer>
    </article>
  );
}
