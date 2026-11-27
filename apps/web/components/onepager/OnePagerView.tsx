"use client";
import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { MOCK_BROKER, projectById, unitFromSlug, unitSlug } from "@/lib/mock";
import { useApp, useHydrated } from "@/lib/store";
import { LOCALES, useT, type Locale } from "@/lib/i18n";
import { common } from "@/lib/i18n/dict/common";
import { sheets } from "@/lib/i18n/dict/sheets";
import { serviceById } from "@/lib/services";
import { useRunService } from "@/lib/useRunService";
import { ConfirmSpend } from "@/components/app/ConfirmSpend";
import { ReraMissingBanner, useCompliance } from "@/components/compliance/ComplianceStrip";
import { Icon } from "@/components/map/icons";
import { Sheet, sheetTitle } from "./Sheet";
import { ShareCard, CARD_SIZE, type CardFormat } from "./ShareCard";
import { buildSheet, type Broker } from "./sheetModel";
import { downloadBlob, extFor, shareImage, svgToBlob } from "./raster";
import styles from "./onepager.module.css";

const SHEET_W = 794; // 210mm @ 96dpi
type Format = CardFormat | "a4";

const PRINT_CSS = `
@page { size: A4; margin: 0; }
@media print {
  html, body { height: 297mm !important; overflow: hidden !important; background: #fff !important; }
  body * { visibility: hidden !important; }
  #op-sheet, #op-sheet * { visibility: visible !important; }
  [data-op-stage] { height: auto !important; overflow: visible !important; position: static !important; }
  [data-op-scaler] { transform: none !important; filter: none !important; }
  #op-sheet { position: absolute !important; left: 0 !important; top: 0 !important; width: 210mm !important; height: 297mm !important; min-height: 0 !important;
    box-shadow: none !important; border: 0 !important; border-radius: 0 !important; overflow: hidden !important;
    -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}`;

export function OnePagerView({ slug }: { slug: string }) {
  const hydrated = useHydrated();
  const t = useT(sheets);
  const tc = useT(common);
  const user = useApp((s) => s.user);
  const outputs = useApp((s) => s.outputs);
  const branding = useApp((s) => s.branding);
  const { state, run } = useRunService();
  const [confirm, setConfirm] = useState(false);

  const unit = unitFromSlug(slug);
  const project = unit ? projectById(unit.projectId) : undefined;
  const compliance = useCompliance(project);

  const [format, setFormat] = useState<Format>("card");
  const [outLocale, setOutLocale] = useState<Locale | null>(null);
  const loc: Locale = outLocale ?? branding.outputLocale ?? "en";
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<SVGSVGElement>(null);
  const [scale, setScale] = useState(1);
  const [sheetH, setSheetH] = useState(1123);

  const broker: Broker = useMemo(() => {
    const b = user ? { name: user.name, agency: user.agency, phone: user.phone, reraAgentNo: user.reraAgentNo } : MOCK_BROKER;
    return { ...b, logoText: branding.logoText, whatsapp: branding.whatsapp };
  }, [user, branding.logoText, branding.whatsapp]);
  const model = useMemo(
    () => (unit && project ? buildSheet(unit, project, broker, loc, { showDeveloper: branding.showDeveloperName }) : null),
    [unit, project, broker, loc, branding.showDeveloperName],
  );
  const brand = branding.color || "#0F766E";
  const cardFormat: CardFormat = format === "a4" ? "card" : format;

  useLayoutEffect(() => {
    const el = stageRef.current, sh = sheetRef.current;
    if (!el || !sh) return;
    const ro = new ResizeObserver(() => {
      setScale(Math.min(1, el.clientWidth / SHEET_W));
      setSheetH(sh.offsetHeight);
    });
    ro.observe(el); ro.observe(sh);
    return () => ro.disconnect();
  }, [hydrated, unit?.id, format]);

  useEffect(() => {
    if (hydrated && typeof window !== "undefined" && window.location.hash === "#facing") {
      setFormat("a4");
      setTimeout(() => document.getElementById("facing")?.scrollIntoView({ behavior: "smooth", block: "center" }), 160);
    }
  }, [hydrated]);

  const purchased = !!unit && (outputs.some((o) => o.unitId === unit.id && o.service === "onepager") || state.status === "done");
  const canExport = purchased && compliance.ok;

  /* pre-render the image so the share sheet opens inside the tap (keeps the user gesture) */
  useEffect(() => {
    setBlob(null);
    if (!canExport || !model) return;
    let cancelled = false;
    const id = setTimeout(async () => {
      const svg = cardRef.current;
      if (!svg) return;
      try {
        const { w, h } = CARD_SIZE[cardFormat];
        const b = await svgToBlob(svg, w, h);
        if (!cancelled) setBlob(b);
      } catch { /* shown on click */ }
    }, 250);
    return () => { cancelled = true; clearTimeout(id); };
  }, [canExport, model, cardFormat]);

  if (!hydrated) {
    return <div className={styles.page}><div className="skeleton" style={{ width: "min(794px, 100%)", height: 600, margin: "40px auto" }} /></div>;
  }
  if (!unit || !project || !model) {
    return (
      <div className={styles.page}>
        <div className={`panel ${styles.empty}`}>
          <h1 className="h3">{t("nf.title")}</h1>
          <p className="muted">{t("nf.body")}</p>
          <Link href="/app/units" className="btn btn-primary">{t("nf.cta")}</Link>
        </div>
      </div>
    );
  }

  const svc = serviceById("onepager");
  const title = sheetTitle(unit, t, tc);
  const slugId = unitSlug(unit.id);
  const fileBase = `maply-${slugId}-${cardFormat}-${loc}`;

  const getBlob = async () => {
    if (blob) return blob;
    const svg = cardRef.current;
    if (!svg) throw new Error("no card");
    const { w, h } = CARD_SIZE[cardFormat];
    return svgToBlob(svg, w, h);
  };
  const onShare = async () => {
    if (!canExport) return;
    setBusy(true); setMsg(null);
    try {
      const b = await getBlob();
      const text = `${model.waText}\n${window.location.origin}/app/units/${slugId}`;
      await shareImage(b, `${fileBase}.${extFor(b)}`, text);
    } catch { setMsg(t("op.shareFail")); }
    setBusy(false);
  };
  const onDownload = async () => {
    if (!canExport) return;
    setBusy(true); setMsg(null);
    try {
      const b = await getBlob();
      const name = `${fileBase}.${extFor(b)}`;
      downloadBlob(b, name);
      setMsg(t("op.saved", { name, kb: Math.round(b.size / 1024) }));
    } catch { setMsg(t("op.shareFail")); }
    setBusy(false);
  };

  const formats: { id: Format; label: string; dim: string }[] = [
    { id: "card", label: t("op.fmt.card"), dim: t("op.fmt.cardDim") },
    { id: "story", label: t("op.fmt.story"), dim: t("op.fmt.storyDim") },
    { id: "a4", label: t("op.fmt.a4"), dim: t("op.fmt.a4Dim") },
  ];

  const lockOverlay = !purchased && (
    <div className={`${styles.lock} no-print`}>
      <div className={`panel ${styles.lockCard}`}>
        <span className={styles.lockIcon}><Icon name="lock" size={18} /></span>
        <h2 className="title">{t("op.lock.title")}</h2>
        <p className="muted ui-sm">{t("op.lock.body")}</p>
        {state.status === "running" || state.log.length > 0 ? (
          <div className="log" aria-live="polite">
            <div className="faint">{t("op.creating")}</div>
            {state.log.map((l, i) => <div key={i}>› {l}</div>)}
          </div>
        ) : (
          <button className="btn btn-primary btn-block" onClick={() => setConfirm(true)}>
            {t("op.create")} <span className="cr">◆ {svc.credits} ≈ ₹{svc.credits}</span>
          </button>
        )}
        {state.status === "error" && (
          <p className={styles.err}>{t("err.credits")} <Link href="/app/credits">{t("err.buy")} →</Link></p>
        )}
      </div>
    </div>
  );

  return (
    <div className={styles.page}>
      <style>{PRINT_CSS}</style>
      <div className={`${styles.toolbar} no-print`}>
        <div className={styles.tbLeft}>
          <Link href={`/app/units/${slugId}`} className="btn btn-ghost btn-sm"><Icon name="back" /> {t("op.back")}</Link>
          <div className={styles.tbTitle}>
            <span className="mono-label">{t("op.title")}</span>
            <b>{title}</b>
          </div>
        </div>
        <div className={styles.tbRight}>
          {purchased ? (
            <>
              <button className={`btn btn-sm ${styles.waBtn}`} onClick={onShare} disabled={!canExport || busy}>
                <Icon name="whatsapp" /> {busy ? t("op.preparing") : t("op.share")}
              </button>
              {format === "a4"
                ? <button className="btn btn-outline btn-sm" onClick={() => window.print()} disabled={!canExport} title={t("op.printHint")}><Icon name="print" /> {t("op.print")}</button>
                : <button className="btn btn-outline btn-sm" onClick={onDownload} disabled={!canExport || busy}><Icon name="download" /> {t("op.download")}</button>}
            </>
          ) : (
            <button className="btn btn-primary btn-sm" disabled={state.status === "running"} onClick={() => setConfirm(true)}>
              {t("op.create")} <span className="cr">◆ {svc.credits} ≈ ₹{svc.credits}</span>
            </button>
          )}
        </div>
      </div>

      <div className={`${styles.formatBar} no-print`}>
        <div className={styles.langCol}>
          <span className="mono-label">{t("op.format")}</span>
          <div className={styles.fmtSeg} role="group" aria-label={t("op.format")}>
            {formats.map((f) => (
              <button key={f.id} className={styles.fmtBtn} aria-pressed={format === f.id} onClick={() => setFormat(f.id)}>
                {f.label}<small>{f.dim}</small>
              </button>
            ))}
          </div>
        </div>
        <label className={styles.langCol}>
          <span className="mono-label">{t("op.outLang")}</span>
          <select className="input" value={loc} onChange={(e) => setOutLocale(e.target.value as Locale)}>
            {LOCALES.map((l) => <option key={l.code} value={l.code}>{l.native}</option>)}
          </select>
          <span className={styles.langHint}>{t("op.langHint")}</span>
        </label>
      </div>

      {!compliance.ok && (
        <div className={`${styles.blockedWrap} no-print`}><ReraMissingBanner /></div>
      )}
      {state.status === "done" && (
        <div className={`${styles.notice} no-print`} role="status">
          <b>{t("op.ready")}</b> <span>{t("op.readyBody")}</span>
        </div>
      )}

      {format === "a4" ? (
        <div className={styles.stageOuter}>
          <div ref={stageRef} data-op-stage className={styles.stage} style={{ height: sheetH * scale }}>
            <div ref={sheetRef} data-op-scaler className={`${styles.scaler} ${purchased ? "" : styles.blurred}`}
              style={{ transform: `scale(${scale})` }} aria-hidden={!purchased || undefined}>
              <Sheet m={model} unit={unit} project={project} brand={brand} />
            </div>
            {lockOverlay}
          </div>
          {/* the card is still rendered (off-screen) so WhatsApp can share the image from A4 mode */}
          <div aria-hidden="true" style={{ position: "absolute", left: -99999, top: 0, width: 1080 }}>
            <ShareCard m={model} unit={unit} project={project} format="card" brand={brand} svgRef={cardRef} />
          </div>
        </div>
      ) : (
        <div className={styles.cardStage} style={{ maxWidth: format === "story" ? 380 : 460 }}>
          <div className={`${styles.cardFrame} ${purchased ? "" : styles.blurred}`} aria-hidden={!purchased || undefined}>
            <ShareCard m={model} unit={unit} project={project} format={format} brand={brand} svgRef={cardRef} />
          </div>
          {lockOverlay}
        </div>
      )}

      {confirm && (
        <ConfirmSpend title={tc("service.onepager")} detail={tc("service.onepager.desc")} amount={svc.credits}
          onCancel={() => setConfirm(false)} onConfirm={() => { setConfirm(false); run("onepager", unit.id); }} />
      )}
      {msg && <p className={`${styles.shareNote} no-print`} role="status">{msg}</p>}
      <p className={`${styles.hint} no-print`}>{tc("label.mock")} · {format === "a4" ? t("op.printHint") : t("op.langHint")}</p>
    </div>
  );
}
