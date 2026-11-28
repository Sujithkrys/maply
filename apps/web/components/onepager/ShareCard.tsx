"use client";
import type { Ref } from "react";
import type { Project, Unit } from "@/lib/mock";
import { FLOORPLANS } from "@/lib/floorplans";
import { CARD_FONT, CARD_MONO, fit, measure, wrap } from "./raster";
import { LayoutLayer, NorthArrow, PlanLayer, cropAround } from "./vastuGraphics";
import { translators, type SheetModel } from "./sheetModel";
import styles from "./onepager.module.css";

export type CardFormat = "card" | "story";
export const CARD_SIZE: Record<CardFormat, { w: number; h: number }> = { card: { w: 1080, h: 1350 }, story: { w: 1080, h: 1920 } };

interface TxtProps { x: number; y: number; size: number; weight?: number; fill?: string; anchor?: "start" | "middle" | "end"; mono?: boolean; opacity?: number; children: string }
function Txt({ x, y, size, weight = 400, fill = "var(--text)", anchor = "start", mono, opacity, children }: TxtProps) {
  return <text x={x} y={y} fontSize={size} fontWeight={weight} fill={fill} textAnchor={anchor} fontFamily={mono ? CARD_MONO : CARD_FONT} fillOpacity={opacity}>{children}</text>;
}
function Lines({ x, y, size, lh, lines, weight, fill }: { x: number; y: number; size: number; lh: number; lines: string[]; weight?: number; fill?: string }) {
  return <>{lines.map((l, i) => <Txt key={i} x={x} y={y + i * lh} size={size} weight={weight} fill={fill}>{l}</Txt>)}</>;
}

/**
 * WhatsApp card (1080×1350) and story (1080×1920) from the shared sheet model.
 * Pure SVG with a light "paper" palette so it rasterises identically in light and dark mode.
 */
export function ShareCard({ m, unit, project, format, brand, svgRef }: {
  m: SheetModel; unit: Unit; project: Project; format: CardFormat; brand: string; svgRef?: Ref<SVGSVGElement>;
}) {
  const { t, roomLabel } = translators(m.locale);
  const { w: W, h: H } = CARD_SIZE[format];
  const P = 64, CW = W - P * 2, story = format === "story";
  const b = m.broker;
  const phone = b.whatsapp || b.phone || "";

  // ---- compliance strip (pinned to the bottom) ----
  const defLine = [m.compliance.defText, m.compliance.indicative].filter(Boolean).join(" ");
  const defLines = wrap(defLine, 20, CW, 2);
  const HC = 30 + 34 + 30 + defLines.length * 26 + 22;

  // ---- title block ----
  const titleLines = wrap(m.title, 60, CW, 2, 600);
  const devH = m.developer ? 34 : 0;
  const titleTop = 128 + 58;
  const heroTop = titleTop + 36 + titleLines.length * 68 + devH;

  // ---- fixed blocks below the hero ----
  const cellH = 90, gap = 14;
  const factsH = cellH * 2 + gap;
  const priceH = 104;
  const hlLines = wrap(m.headline, story ? 28 : 26, CW, 2, 500);
  const vastuH = 34 + hlLines.length * (story ? 38 : 34);
  const nearbyH = story ? 132 : 0;
  const famRows = story ? [
    { label: t("fam.parents"), text: m.family.parents[1] },
    { label: t("fam.finance"), text: `${m.family.finance[0]}. ${m.family.finance[1]}` },
    { label: t("fam.legal"), text: `${m.family.legal[0]} ${t("fam.l.docs")}: ${m.family.docs.slice(0, 3).join(", ")}.` },
  ].map((r) => ({ ...r, lines: wrap(r.text, 22, CW - 250, 3) })) : [];
  const famH = story ? 44 + famRows.reduce((s, r) => s + 22 + r.lines.length * 30, 0) : 0;
  const G = 26;
  const below = G + factsH + G + priceH + G + vastuH + (story ? G + nearbyH + G + famH : 0) + G;
  const heroH = Math.max(300, Math.min(story ? 660 : 520, H - HC - heroTop - below));

  let y = heroTop + heroH + G;
  const factsTop = y; y += factsH + G;
  const priceTop = y; y += priceH + G;
  const vastuTop = y; y += vastuH + G;
  const nearbyTop = y; if (story) y += nearbyH + G;
  const famTop = y;

  // ---- hero visual ----
  const fp = unit.flatType ? FLOORPLANS[unit.flatType] : undefined;
  const planS = fp ? Math.min((CW - 220) / fp.width, (heroH - 70) / fp.depth) : 1;
  const heroLabel = unit.kind === "plot" ? t("sheet.visual.plot") : t("sheet.visual.flat");
  const heroLabelW = measure(heroLabel, 20, 600) + 40;

  // ---- facts (5 + project RERA) ----
  const facts: [string, string][] = [...m.facts.slice(0, 5), [t("sheet.rera"), project.rera || "—"]];
  const cw = (CW - gap * 2) / 3;
  const statusW = measure(m.statusLabel, 22, 600) + 44;

  return (
    <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className={styles.paper} role="img" aria-label={m.title}
      style={{ ["--brand" as string]: brand, display: "block", width: "100%", height: "auto" }} lang={m.locale}>
      <rect width={W} height={H} fill="var(--surface)" />

      {/* header: broker brand strip */}
      <rect width={W} height={128} fill={brand} />
      <rect x={P} y={28} width={72} height={72} rx={18} fill="#ffffff" />
      <Txt x={P + 36} y={75} size={28} weight={700} fill={brand} anchor="middle">{(b.logoText || b.agency || b.name).slice(0, 3).toUpperCase()}</Txt>
      <Txt x={P + 96} y={60} size={32} weight={600} fill="#ffffff">{fit(b.agency || b.name, 32, CW - 96 - statusW - 24, 600)}</Txt>
      <Txt x={P + 96} y={98} size={24} fill="#ffffff" opacity={0.88}>{fit(`${b.name}${phone ? ` · ${phone}` : ""}`, 24, CW - 96 - statusW - 24)}</Txt>
      <g transform={`translate(${W - P - statusW} 42)`}>
        <rect width={statusW} height={44} rx={22} fill="#ffffff" />
        <rect x={1.5} y={1.5} width={statusW - 3} height={41} rx={20.5} fill={m.statusColor} fillOpacity={0.16} stroke={m.statusColor} strokeOpacity={0.55} strokeWidth={3} />
        <Txt x={statusW / 2} y={30} size={22} weight={600} anchor="middle" fill={`color-mix(in srgb, ${m.statusColor} 72%, var(--text))`}>{m.statusLabel}</Txt>
      </g>

      {/* title */}
      <Txt x={P} y={titleTop} size={22} mono fill="var(--text-3)">{fit(m.eyebrow, 22, CW, 400, CARD_MONO)}</Txt>
      <Lines x={P} y={titleTop + 70} size={60} lh={68} lines={titleLines} weight={600} />
      {m.developer && <Txt x={P} y={titleTop + 70 + (titleLines.length - 1) * 68 + 40} size={22} fill="var(--text-3)">{fit(m.developer, 22, CW)}</Txt>}

      {/* hero */}
      <defs><clipPath id={`hero-${format}`}><rect x={P} y={heroTop} width={CW} height={heroH} rx={24} /></clipPath></defs>
      <g clipPath={`url(#hero-${format})`}>
        {unit.kind === "plot" && project.layout && unit.rect ? (
          <svg x={P} y={heroTop} width={CW} height={heroH} viewBox={cropAround(project, unit, CW / heroH)} preserveAspectRatio="xMidYMid slice">
            <LayoutLayer project={project} selectedId={unit.id} brand={brand} />
          </svg>
        ) : (
          <>
            <rect x={P} y={heroTop} width={CW} height={heroH} fill="var(--surface-sunken)" />
            {fp && (
              <g transform={`translate(${P + 40 + (CW - 220 - fp.width * planS) / 2} ${heroTop + 52 + (heroH - 70 - fp.depth * planS) / 2})`}>
                <PlanLayer unit={unit} S={planS} roomLabel={roomLabel} overlay={false} brand={brand} />
              </g>
            )}
            {project.tower && unit.floor && (() => {
              const T = project.tower, th = heroH - 120, rowH = th / T.floors, tx = P + CW - 150, ty = heroTop + 70, tw = 96;
              const idx = project.units.filter((u) => u.floor === unit.floor).findIndex((u) => u.id === unit.id);
              return (
                <g>
                  <rect x={tx} y={ty} width={tw} height={th} fill="var(--surface)" stroke="var(--border)" strokeWidth={2} />
                  <rect x={tx} y={ty + (T.floors - unit.floor) * rowH} width={tw} height={rowH} fill={brand} fillOpacity={0.25} />
                  <rect x={tx + (idx * tw) / T.flatsPerFloor + 1} y={ty + (T.floors - unit.floor) * rowH + 1} width={tw / T.flatsPerFloor - 2} height={rowH - 2} fill={brand} />
                  <Txt x={tx + tw / 2} y={ty + th + 32} size={20} anchor="middle" mono fill="var(--text-3)">{`F${unit.floor}/${T.floors}`}</Txt>
                </g>
              );
            })()}
          </>
        )}
      </g>
      <rect x={P} y={heroTop} width={CW} height={heroH} rx={24} fill="none" stroke="var(--border)" strokeWidth={2} />
      <rect x={P + 20} y={heroTop + 20} width={heroLabelW} height={40} rx={20} fill="#ffffff" fillOpacity={0.94} />
      <Txt x={P + 40} y={heroTop + 47} size={20} weight={600}>{heroLabel}</Txt>
      <NorthArrow x={P + CW - 52} y={heroTop + heroH - 52} r={28} up={m.v.up} />

      {/* facts */}
      {facts.map(([k, val], i) => {
        const cx = P + (i % 3) * (cw + gap), cy = factsTop + Math.floor(i / 3) * (cellH + gap);
        return (
          <g key={k}>
            <rect x={cx} y={cy} width={cw} height={cellH} rx={16} fill="var(--surface-sunken)" />
            <Txt x={cx + 22} y={cy + 34} size={20} fill="var(--text-4)">{fit(k, 20, cw - 44)}</Txt>
            <Txt x={cx + 22} y={cy + 72} size={30} weight={600}>{fit(val, 30, cw - 44, 600)}</Txt>
          </g>
        );
      })}

      {/* price + CTA */}
      <rect x={P} y={priceTop} width={CW} height={priceH} rx={22} fill="var(--text)" />
      <Txt x={P + 32} y={priceTop + 56} size={50} weight={600} fill="#ffffff">{m.price}</Txt>
      <Txt x={P + 32} y={priceTop + 88} size={20} fill="#ffffff" opacity={0.72}>{fit(`${t("card.indicative")} · ${m.rate}`, 20, CW - 420)}</Txt>
      <g transform={`translate(${P + CW - 372} ${priceTop + 12})`}>
        <rect width={352} height={80} rx={18} fill={brand} />
        <Txt x={28} y={33} size={19} fill="#ffffff" opacity={0.9}>{fit(t("card.call"), 19, 300)}</Txt>
        <Txt x={28} y={64} size={26} weight={700} fill="#ffffff" mono>{fit(phone, 26, 300, 700, CARD_MONO)}</Txt>
      </g>

      {/* facing & vastu headline */}
      <rect x={P} y={vastuTop + 2} width={6} height={vastuH - 6} rx={3} fill={brand} />
      <Txt x={P + 24} y={vastuTop + 22} size={20} weight={700} fill={brand}>{`${t("card.vastu")} · ${m.facingText}`}</Txt>
      <Lines x={P + 24} y={vastuTop + 22 + (story ? 40 : 36)} size={story ? 28 : 26} lh={story ? 38 : 34} lines={hlLines} weight={500} fill="var(--text-2)" />

      {/* story: nearby with estimated drive */}
      {story && (
        <g>
          <Txt x={P} y={nearbyTop + 20} size={20} weight={700} fill="var(--text-3)">{t("card.nearby")}</Txt>
          {m.pois.slice(0, 3).map((p, i) => {
            const cx = P + i * (cw + gap);
            return (
              <g key={p.name}>
                <rect x={cx} y={nearbyTop + 36} width={cw} height={96} rx={16} fill="none" stroke="var(--border)" strokeWidth={2} />
                <Txt x={cx + 20} y={nearbyTop + 72} size={20} fill="var(--text-3)">{fit(p.name, 20, cw - 40)}</Txt>
                <Txt x={cx + 20} y={nearbyTop + 112} size={30} weight={700}>{t("card.drive", { min: p.min })}</Txt>
                <Txt x={cx + cw - 20} y={nearbyTop + 112} size={20} anchor="end" mono fill="var(--text-4)">{`${p.km} km`}</Txt>
              </g>
            );
          })}
        </g>
      )}

      {/* story: for the family */}
      {story && (
        <g>
          <Txt x={P} y={famTop + 20} size={20} weight={700} fill="var(--text-3)">{t("fam.title")}</Txt>
          {(() => {
            let fy = famTop + 44;
            return famRows.map((r) => {
              const top = fy;
              fy += 22 + r.lines.length * 30;
              return (
                <g key={r.label}>
                  <line x1={P} x2={P + CW} y1={top} y2={top} stroke="var(--border)" strokeWidth={2} />
                  <Txt x={P} y={top + 40} size={22} weight={700} fill={brand}>{fit(r.label, 22, 230, 700)}</Txt>
                  <Lines x={P + 250} y={top + 40} size={22} lh={30} lines={r.lines} fill="var(--text-2)" />
                </g>
              );
            });
          })()}
        </g>
      )}

      {/* compliance strip */}
      <rect x={0} y={H - HC} width={W} height={HC} fill="var(--surface-sunken)" />
      <rect x={0} y={H - HC} width={W} height={3} fill="var(--text)" />
      <Txt x={P} y={H - HC + 46} size={24} weight={700} fill={m.compliance.ok ? "var(--text)" : "var(--danger)"}>{fit(m.compliance.reraLine, 24, CW * 0.62, 700)}</Txt>
      <Txt x={P + CW} y={H - HC + 46} size={24} weight={700} anchor="end">{fit(m.compliance.agentLine, 24, CW * 0.36, 700)}</Txt>
      <Txt x={P} y={H - HC + 80} size={20} fill="var(--text-2)">{fit(m.compliance.approvalLine, 20, CW)}</Txt>
      <Lines x={P} y={H - HC + 112} size={20} lh={26} lines={defLines} fill="var(--text-3)" />
    </svg>
  );
}
