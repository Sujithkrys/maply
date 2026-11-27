"use client";
import { useMemo } from "react";
import { translate, useLocale, type Locale } from "@/lib/i18n";
import { share } from "@/lib/i18n/dict/share";
import { common } from "@/lib/i18n/dict/common";
import { checkCompliance, type ComplianceIssue, type ComplianceResult } from "@/lib/compliance";
import type { Project, Unit } from "@/lib/mock";
import { useApp } from "@/lib/store";
import c from "./compliance.module.css";

/**
 * Compliance for one project as seen by the signed-in broker:
 * ok = false (no project RERA number) means every client export / share must be blocked.
 */
export function useCompliance(project: Project | undefined): ComplianceResult & { issues: ComplianceIssue[] } {
  const user = useApp((s) => s.user);
  const expiry = useApp((s) => s.branding.reraExpiry);
  return useMemo(() => checkCompliance(project, { reraAgentNo: user?.reraAgentNo, reraExpiry: expiry }), [project, user?.reraAgentNo, expiry]);
}

export interface ComplianceStripProps {
  project: Project;
  unit?: Unit;
  /** agent shown on the output; defaults to the signed-in broker */
  user?: { reraAgentNo?: string; name?: string } | null;
  /** one-line footer version (exports, cards) */
  compact?: boolean;
  /** render in this language (output / client language) without touching the app locale */
  locale?: Locale;
  /** add the "artist's impression" label (3D / AI visuals) */
  ai?: boolean;
  /** add the "plot boundaries are indicative" label; default: true for plots */
  indicative?: boolean;
  /** "client" wording for the RERA-missing banner (Unit Room) */
  audience?: "broker" | "client";
  className?: string;
}

/**
 * Compliance block for every client-facing output: project RERA number + Authority website,
 * agent RERA number, approval line ("declared by developer"), facing definition, AI / indicative
 * labels, and a red banner when the project RERA number is missing.
 */
export function ComplianceStrip({ project, unit, user, compact, locale, ai, indicative, audience = "broker", className }: ComplianceStripProps) {
  const appLocale = useLocale();
  const storeUser = useApp((s) => s.user);
  const L = locale ?? appLocale;
  const t = (k: string, v?: Record<string, string | number>) => translate(share, L, k, v);
  const tc = (k: string) => translate(common, L, k);
  const agent = user === undefined ? storeUser : user;
  const res = checkCompliance(project, undefined);
  const a = res.approval;
  const approvalText = a.raw ? a.raw : t("comp.approvalNone");
  const showIndicative = indicative ?? unit?.kind === "plot";
  const facingDef = unit ? t(unit.kind === "plot" ? "comp.facing.plot" : "comp.facing.flat") : null;

  if (compact) {
    return (
      <div className={`${c.compact} ${className ?? ""}`} lang={L}>
        {!res.ok && <ReraMissingBanner locale={L} audience={audience} compact />}
        <p className={c.line}>
          <span>{t("comp.projectRera")} <b>{project.rera || t("comp.notStated")}</b></span>
          {res.reraSite && <span>{t("comp.verify", { site: res.reraSite })}</span>}
          <span>{t("comp.agentRera")} <b>{agent?.reraAgentNo || t("comp.notStated")}</b></span>
          <span>{t("comp.approval")}: <b>{approvalText}</b>{a.raw && <em> ({t("comp.declared")})</em>}</span>
        </p>
        {(facingDef || showIndicative || ai) && (
          <p className={c.fine}>
            {[facingDef, showIndicative ? tc("label.indicative") : null, ai ? tc("label.ai") : null].filter(Boolean).join(" · ")}
          </p>
        )}
      </div>
    );
  }

  return (
    <section className={`${c.strip} ${className ?? ""}`} lang={L} aria-label={t("comp.title")}>
      {!res.ok && <ReraMissingBanner locale={L} audience={audience} />}
      <div className={c.grid}>
        <div className={c.cell}>
          <span className={c.k}>{t("comp.projectRera")}</span>
          <b className={!project.rera ? c.bad : undefined}>{project.rera || t("comp.notStated")}</b>
          {res.reraSite && <small>{t("comp.verify", { site: res.reraSite })}</small>}
        </div>
        <div className={c.cell}>
          <span className={c.k}>{t("comp.agentRera")}</span>
          <b className={!agent?.reraAgentNo ? c.bad : undefined}>{agent?.reraAgentNo || t("comp.notStated")}</b>
          {agent?.name && <small>{agent.name}</small>}
        </div>
        <div className={`${c.cell} ${c.wide}`}>
          <span className={c.k}>{t("comp.approval")}</span>
          <b>{approvalText}</b>
          {a.raw && <small>{t("comp.declared")}{a.authority ? ` · ${a.authority}` : ""}</small>}
          {res.issues.includes("approval.weak") && <small className={c.warn}>{t("comp.approvalWeak")}</small>}
        </div>
        <div className={c.qr} aria-hidden="true">
          <QrMock />
          <span>{t("comp.qr")}</span>
        </div>
      </div>
      {(facingDef || showIndicative || ai) && (
        <ul className={c.labels}>
          {facingDef && <li><Dot />{facingDef}</li>}
          {showIndicative && <li><Dot />{tc("label.indicative")}</li>}
          {ai && <li><Dot />{tc("label.ai")}</li>}
        </ul>
      )}
    </section>
  );
}

/** Red "RERA registration not stated" banner. */
export function ReraMissingBanner({ locale, audience = "broker", compact }: { locale?: Locale; audience?: "broker" | "client"; compact?: boolean }) {
  const appLocale = useLocale();
  const L = locale ?? appLocale;
  const t = (k: string) => translate(share, L, k);
  return (
    <div className={`${c.banner} ${compact ? c.bannerSm : ""}`} role="alert" lang={L}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l9.5 17h-19zM12 10v4.5M12 17.4v.1" /></svg>
      <div>
        <b>{t("comp.reraMissing.title")}</b>
        {!compact && <p>{t(audience === "client" ? "comp.reraMissing.client" : "comp.reraMissing.body")}</p>}
      </div>
    </div>
  );
}

/** Small "Approval / RERA" chip for project cards and lists. */
export function ComplianceChip({ project, locale }: { project: Project; locale?: Locale }) {
  const appLocale = useLocale();
  const L = locale ?? appLocale;
  const res = checkCompliance(project);
  const key = !res.ok ? "comp.chip.missing" : res.issues.includes("approval.weak") || res.issues.includes("approval.missing") ? "comp.chip.weak" : "comp.chip.ok";
  const tone = !res.ok ? c.chipBad : key === "comp.chip.weak" ? c.chipWarn : c.chipOk;
  const title = [project.rera ? `RERA ${project.rera}` : null, res.approval.raw || null].filter(Boolean).join(" · ");
  return (
    <span className={`${c.chip} ${tone}`} title={title}>
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {res.ok ? <path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6zM9 12l2 2 4-4" /> : <path d="M12 3l9.5 17h-19zM12 10v4.5M12 17.4v.1" />}
      </svg>
      {translate(share, L, key)}
    </span>
  );
}

function Dot() { return <span className={c.dot} aria-hidden="true" />; }

function QrMock() {
  // deterministic fake QR pattern (the real Authority QR comes from the RERA portal later)
  const cells: [number, number][] = [];
  for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) if (((x * 7 + y * 13 + x * y) % 5) < 2) cells.push([x, y]);
  return (
    <svg width="44" height="44" viewBox="0 0 13 13">
      <rect width="13" height="13" fill="var(--surface)" />
      {[[0, 0], [8, 0], [0, 8]].map(([x, y], i) => (
        <g key={i}><rect x={x + 0.5} y={y + 0.5} width="4" height="4" fill="none" stroke="var(--text)" strokeWidth="1" /><rect x={x + 1.75} y={y + 1.75} width="1.5" height="1.5" fill="var(--text)" /></g>
      ))}
      {cells.filter(([x, y]) => !((x < 5 && y < 5) || (x > 3 && y < 5 && x + 4 > 7) || (x < 5 && y > 3 && y + 4 > 7))).map(([x, y], i) => (
        <rect key={i} x={x + 2} y={y + 2} width="1" height="1" fill="var(--text)" />
      ))}
    </svg>
  );
}
