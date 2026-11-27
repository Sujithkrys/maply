"use client";
import { formatINR, formatNumber } from "@/lib/i18n";
import { Icon } from "./icons";
import { useLandingT } from "./useLandingT";
import s from "./Landing.module.css";
import x from "./ShareSections.module.css";

/* ================= Made for WhatsApp: one template, three formats ================= */
export function WhatsAppSection() {
  const { t, locale } = useLandingT();
  const formats = [
    { k: "card", size: "1080 × 1350", ratio: "4 / 5", def: true },
    { k: "story", size: "1080 × 1920", ratio: "9 / 16" },
    { k: "a4", size: "210 × 297 mm", ratio: "210 / 297" },
  ] as const;
  return (
    <section id="whatsapp" className={s.pad}>
      <div className={s.head} data-reveal>
        <div>
          <span className="eyebrow">{t("wa.eyebrow")}</span>
          <h2 className={`h2 ${s.h2}`}>{t("wa.title")}</h2>
        </div>
        <p className={`lead ${s.leadSm}`}>{t("wa.lead")}</p>
      </div>

      <div className={x.formats} data-reveal>
        {formats.map((f) => (
          <figure key={f.k} className={`${x.format} ${"def" in f && f.def ? x.formatDef : ""}`}>
            <div className={x.stage}>
              <div className={x.sheet} style={{ aspectRatio: f.ratio }}>
                <div className={x.sheetTop}><span className={x.brandDot} /><i /><b className="mono">RERA</b></div>
                <div className={x.sheetPlot}>
                  <svg viewBox="0 0 100 70" preserveAspectRatio="none" aria-hidden="true">
                    <path d="M4 4h92v62H4zM4 26h92M4 48h92M27 4v62M50 4v62M73 4v62" />
                    <rect x="50" y="26" width="23" height="22" />
                  </svg>
                </div>
                <span className={x.sheetTitle}>{t("wa.m.unit")}</span>
                <span className={x.sheetPrice}>{formatINR(3_800_000, locale)} <small>{t("wa.m.price")}</small></span>
                {f.k !== "card" && <span className={x.lines}><i /><i /><i /></span>}
                <span className={x.sheetFoot}><i /><i /></span>
              </div>
            </div>
            <figcaption>
              <span className={x.fTop}>
                <b>{t(`wa.${f.k}`)}</b>
                {"def" in f && f.def && <span className="tag">{t("wa.default")}</span>}
              </span>
              <span className={`mono ${x.fSize}`}>{f.size}</span>
              <span className={x.fUse}>{t(`wa.${f.k}.use`)}</span>
            </figcaption>
          </figure>
        ))}
      </div>

      <div className={x.waRow} data-reveal>
        <span className={x.waBtn} aria-hidden="true">
          <WaGlyph /> {t("wa.send")}
        </span>
        <ul className={x.points}>
          {["wa.p1", "wa.p2", "wa.p3"].map((k) => <li key={k}><Icon name="check" size={14} strokeWidth={2.2} />{t(k)}</li>)}
        </ul>
      </div>
      <p className={x.small}>{formatNumber(1080, locale)} × {formatNumber(1350, locale)} px · ≤ 400 KB</p>
    </section>
  );
}

/* ================= Unit Room: client link with view tracking ================= */
export function UnitRoomSection() {
  const { t } = useLandingT();
  const points = [
    { k: "room.p1", icon: "globe" as const },
    { k: "room.p2", icon: "share" as const },
    { k: "room.p3", icon: "compass" as const },
  ];
  return (
    <section id="unitroom" className={s.pad}>
      <div className={x.roomGrid}>
        <div className={x.roomText} data-reveal>
          <span className="eyebrow">{t("room.eyebrow")}</span>
          <h2 className={`h2 ${s.h2}`}>{t("room.title")}</h2>
          <p className={`lead ${s.leadSm} ${x.roomLead}`}>{t("room.lead")}</p>
          <ul className={x.feat}>
            {points.map((p) => (
              <li key={p.k}>
                <span className={s.ico}><Icon name={p.icon} size={16} /></span>
                <div><b>{t(`${p.k}.t`)}</b><p>{t(`${p.k}.d`)}</p></div>
              </li>
            ))}
          </ul>
        </div>

        <div className={x.roomArt} data-reveal aria-hidden="true">
          <div className={x.phone}>
            <div className={x.notch} />
            <div className={x.pHead}>
              <span className={x.avatar}>RK</span>
              <span className={x.pWho}><b>Ravi Kumar</b><small className="mono">RERA A02400004567</small></span>
            </div>
            <div className={x.pBody}>
              <span className={x.pFor}>{t("room.m.for")}</span>
              <span className={x.pUnits}>{t("room.m.units")}</span>
              <div className={x.pCard}>
                <svg viewBox="0 0 120 64" aria-hidden="true">
                  <path d="M4 4h112v56H4zM4 24h112M4 44h112M32 4v56M60 4v56M88 4v56" />
                  <rect x="60" y="24" width="28" height="20" />
                </svg>
                <span className={x.pBar} /><span className={x.pBar2} />
              </div>
              <div className={`${x.pCard} ${x.pCardSm}`}><span className={x.pBar} /><span className={x.pBar2} /></div>
              <span className={x.pNotice}>{t("room.m.notice")}</span>
            </div>
            <div className={x.pDock}>
              <span className={x.pCall}><Icon name="phone" size={14} />{t("room.m.call")}</span>
              <span className={x.pWa}><WaGlyph size={14} />{t("room.m.wa")}</span>
            </div>
          </div>

          <div className={x.activity}>
            <span className={x.actHd}><i className={x.live} />{t("room.a.title")}</span>
            <b className={x.actWho}>Suresh (Dubai)</b>
            <span className={x.actLine}>{t("room.a.line")}</span>
            <span className={x.actChips}>
              {t("room.a.looked")}
            </span>
            <div className={x.draft}>
              <span className={x.draftHd}><Icon name="spark" size={13} />{t("room.a.draft")}</span>
              <p>{t("room.a.draftText")}</p>
              <span className={x.draftBtn}><WaGlyph size={13} />{t("room.a.send")}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ================= Deal sheet: compare + all-in cost ================= */
const STAMP = 0.075; // Telangana: stamp 5.5% + transfer 1.5% + registration 0.5% (indicative)
function emi(principal: number, ratePa: number, years: number) {
  const r = ratePa / 12, n = years * 12;
  return (principal * r * (1 + r) ** n) / ((1 + r) ** n - 1);
}

export function DealSheetSection() {
  const { t, locale } = useLandingT();
  const cols = [
    { k: "deal.col.plot", sub: "200 sq yd · E", base: 3_800_000, plc: 190_000, gst: 0 },
    { k: "deal.col.flat", sub: "1,650 sft · 12F", base: 12_870_000, plc: 231_000, gst: 0.05 },
  ].map((c) => {
    const pre = c.base + c.plc;
    const gst = pre * c.gst;
    const stamp = pre * STAMP;
    const total = pre + gst + stamp;
    return { ...c, gstAmt: gst, stamp, total, emi: emi(total * 0.8, 0.085, 20) };
  });
  const inr = (n: number) => formatINR(Math.round(n), locale);
  const date = new Intl.DateTimeFormat(locale === "en" ? "en-IN" : `${locale}-IN`, { day: "numeric", month: "short", year: "numeric" }).format(new Date(Date.UTC(2026, 10, 1)));
  const rows: { k: string; v: (c: (typeof cols)[number]) => React.ReactNode; strong?: boolean }[] = [
    { k: "deal.row.base", v: (c) => inr(c.base) },
    { k: "deal.row.plc", v: (c) => inr(c.plc) },
    { k: "deal.row.gst", v: (c) => (c.gst ? `${inr(c.gstAmt)} · 5%` : <span className={x.na}>{t("deal.gst.none")}</span>) },
    { k: "deal.row.stamp", v: (c) => `${inr(c.stamp)} · 7.5%` },
    { k: "deal.row.total", v: (c) => inr(c.total), strong: true },
    { k: "deal.row.emi", v: (c) => <>{inr(c.emi)} <small>{t("deal.month")}</small></> },
  ];
  return (
    <section id="deal" className={s.pad}>
      <div className={x.dealGrid}>
        <div className={x.dealText} data-reveal>
          <span className="eyebrow">{t("deal.eyebrow")}</span>
          <h2 className={`h2 ${s.h2}`}>{t("deal.title")}</h2>
          <p className={`lead ${s.leadSm} ${x.roomLead}`}>{t("deal.lead")}</p>
          <ul className={x.points}>
            {["deal.p1", "deal.p2", "deal.p3"].map((k) => <li key={k}><Icon name="check" size={14} strokeWidth={2.2} />{t(k)}</li>)}
          </ul>
        </div>

        <div className={`panel ${x.dealPanel}`} data-reveal>
          <div className={x.tableWrap}>
            <table className={x.table}>
              <thead>
                <tr>
                  <th scope="col"><span className="sr-only">{t("deal.eyebrow")}</span></th>
                  {cols.map((c) => <th key={c.k} scope="col"><b>{t(c.k)}</b><small className="mono">{c.sub}</small></th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.k} className={r.strong ? x.totalRow : undefined}>
                    <th scope="row">{t(r.k)}</th>
                    {cols.map((c) => <td key={c.k}>{r.v(c)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={x.dealNote}><Icon name="compass" size={13} />{t("deal.note", { date })}</p>
        </div>
      </div>
    </section>
  );
}

function WaGlyph({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2.2a9.7 9.7 0 0 0-8.4 14.6L2.3 21.7l5-1.3A9.7 9.7 0 1 0 12 2.2zm0 17.7c-1.5 0-2.9-.4-4.1-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 1 1 12 19.9zm4.4-6c-.2-.1-1.4-.7-1.7-.8-.2-.1-.4-.1-.5.1l-.8 1c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.5-.4h-.5a.9.9 0 0 0-.7.3 2.8 2.8 0 0 0-.9 2.1c0 1.3.9 2.5 1 2.6.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.4-.6 1.6-1.1.2-.6.2-1 .1-1.1l-.5-.2z" />
    </svg>
  );
}
