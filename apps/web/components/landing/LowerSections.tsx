"use client";
import Link from "next/link";
import { ALL_UNITS, PROJECTS } from "@/lib/mock";
import { CREDIT_PACKS, serviceById } from "@/lib/services";
import { LOCALES, formatINR, formatNumber, translate, type Locale } from "@/lib/i18n";
import { landing } from "@/lib/i18n/dict/landing";
import { useApp } from "@/lib/store";
import { Logo, LogoMark } from "@/components/Logo";
import { Icon, type IconName } from "./icons";
import { useLandingT } from "./useLandingT";
import s from "./Landing.module.css";

/* ---------------- Project library (dark band) ---------------- */
export function LibraryBand() {
  const { t, locale } = useLandingT();
  const ins: { k: string; icon: IconName }[] = [
    { k: "library.in.jpeg", icon: "image" }, { k: "library.in.pdf", icon: "file" }, { k: "library.in.plan", icon: "plan" }, { k: "library.in.pin", icon: "pin" },
  ];
  const outs: { k: string; icon: IconName }[] = [
    { k: "library.out.layout", icon: "layout" }, { k: "library.out.scene", icon: "cube" }, { k: "library.out.card", icon: "share" }, { k: "library.out.map", icon: "compass" },
  ];
  const stats = [
    { v: formatNumber(PROJECTS.length, locale), k: "library.stat.projects" },
    { v: formatNumber(ALL_UNITS.length, locale), k: "library.stat.units" },
    { v: formatNumber(0, locale), k: "library.stat.reuse" },
  ];
  return (
    <section id="library" className={`${s.pad} ${s.dark}`}>
      <div className={s.head} data-reveal>
        <div>
          <span className="eyebrow">{t("library.eyebrow")}</span>
          <h2 className={`h2 ${s.h2}`}>{t("library.title")}</h2>
        </div>
        <p className={`lead ${s.leadSm}`}>{t("library.lead")}</p>
      </div>
      <div className={s.flow} data-reveal>
        <div className={`${s.flowCol} ${s.flowIn}`}>
          <span className={`mono-label ${s.flowLabel}`}>{t("library.takes")}</span>
          {ins.map((x) => <div key={x.k} className={s.flowRow}><span className={s.pillD}><Icon name={x.icon} size={15} />{t(x.k)}</span><i className={s.wire} /></div>)}
        </div>
        <div className={s.hubCol}>
          <div className={s.hub}><LogoMark size={34} /></div>
        </div>
        <div className={`${s.flowCol} ${s.flowOut}`}>
          <span className={`mono-label ${s.flowLabel}`}>{t("library.gives")}</span>
          {outs.map((x) => <div key={x.k} className={s.flowRow}><i className={s.wire} /><span className={s.pillD}><Icon name={x.icon} size={15} />{t(x.k)}</span></div>)}
        </div>
      </div>
      <div className={s.stats} data-reveal>
        {stats.map((x) => <div key={x.k}><b>{x.v}</b><span>{t(x.k)}</span></div>)}
      </div>
    </section>
  );
}

/* ---------------- Languages ---------------- */
const INDIAN: Locale[] = ["hi", "te", "ta", "kn", "ml", "mr", "bn", "gu"];
const INTL: Locale[] = ["en", "es", "fr", "ar"];

export function LanguagesSection() {
  const { t, locale, hydrated } = useLandingT();
  const setLocale = useApp((x) => x.setLocale);
  const tile = (code: Locale) => {
    const L = LOCALES.find((l) => l.code === code)!;
    const on = hydrated && locale === code;
    return (
      <button key={code} type="button" className={`${s.langTile} ${on ? s.langOn : ""}`} aria-pressed={on} onClick={() => setLocale(code)}>
        <span className={s.langTop}>
          <span className="mono-label">{L.name}{L.dir === "rtl" ? ` · ${t("lang.rtl")}` : ""}</span>
          {on && <span className="tag">{t("lang.current")}</span>}
        </span>
        <span className={s.langNative} lang={code} dir={L.dir}>{L.native}</span>
        <span className={s.langSample} lang={code} dir={L.dir}>{translate(landing, code, "lang.sample")}</span>
      </button>
    );
  };
  return (
    <section id="languages" className={s.pad}>
      <div className={s.head} data-reveal>
        <div>
          <span className="eyebrow">{t("lang.eyebrow")}</span>
          <h2 className={`h2 ${s.h2}`}>{t("lang.title")}</h2>
        </div>
        <p className={`lead ${s.leadSm}`}>{t("lang.lead")}</p>
      </div>
      <div className={s.langGroup} data-reveal>
        <div className={s.langGroupHd}><span className="mono-label">{t("lang.indian")}</span><span className="caption">{t("lang.try")}</span></div>
        <div className={`hairline-grid ${s.langGrid}`}>{INDIAN.map(tile)}</div>
      </div>
      <div className={s.langGroup} data-reveal>
        <div className={s.langGroupHd}><span className="mono-label">{t("lang.intl")}</span></div>
        <div className={`hairline-grid ${s.langGrid}`}>{INTL.map(tile)}</div>
      </div>
    </section>
  );
}

/* ---------------- Pricing ---------------- */
const PACK_FEATURES: Record<string, string[]> = {
  try: ["pack.f.services", "pack.f.upi", "pack.f.whatsapp"],
  starter: ["pack.f.services", "pack.f.brand", "pack.f.whatsapp"],
  broker: ["pack.f.starter", "pack.f.library", "pack.f.tracking"],
  team: ["pack.f.broker", "pack.f.logins", "pack.f.wallet"],
};

export function PricingSection() {
  const { t, locale } = useLandingT();
  const layoutCr = serviceById("layout").credits, sceneCr = serviceById("studio3d").credits;
  const notes = ["pricing.note.gst", "pricing.note.valid", "pricing.note.refund", "pricing.note.closed"];
  return (
    <section id="pricing" className={s.pad}>
      <div className={s.head} data-reveal>
        <div>
          <span className="eyebrow">{t("pricing.eyebrow")}</span>
          <h2 className={`h2 ${s.h2}`}>{t("pricing.title")}</h2>
        </div>
        <p className={`lead ${s.leadSm}`}>{t("pricing.lead")}</p>
      </div>
      <div className={s.plans} style={{ "--plans": CREDIT_PACKS.length } as React.CSSProperties} data-reveal>
        {CREDIT_PACKS.map((p) => {
          const featured = "featured" in p && p.featured;
          return (
            <div key={p.id} className={`${s.plan} ${featured ? s.featured : ""}`}>
              <div className={s.planHd}>
                <span className="mono-label">{t(`pack.${p.id}`)}</span>
                {featured && <span className="tag">{t("pack.featured")}</span>}
              </div>
              <div className={s.price}>{formatINR(p.priceInr, locale)}<small> {t("pack.per", { n: formatNumber(p.credits, locale) })}</small></div>
              <p className={s.planDesc}>{t(`pack.${p.id}.desc`)}</p>
              <p className={s.planEst}>{t("pack.estimate", { layouts: formatNumber(Math.floor(p.credits / layoutCr), locale), scenes: formatNumber(Math.floor(p.credits / sceneCr), locale) })}</p>
              <Link href="/signup" className={`btn btn-lg ${featured ? "btn-primary" : "btn-outline"}`}>{t("pack.buy")}</Link>
              <ul>
                {(PACK_FEATURES[p.id] ?? []).map((f) => <li key={f}><Icon name="check" size={14} strokeWidth={2.2} />{t(f)}</li>)}
              </ul>
            </div>
          );
        })}
      </div>
      <ul className={s.notes} data-reveal>
        {notes.map((n) => <li key={n}><Icon name="check" size={13} strokeWidth={2.2} />{t(n)}</li>)}
      </ul>
    </section>
  );
}

/* ---------------- FAQ ---------------- */
export function FaqSection() {
  const { t } = useLandingT();
  return (
    <section id="faq" className={`${s.pad} ${s.faq}`}>
      <div data-reveal>
        <span className="eyebrow">{t("faq.eyebrow")}</span>
        <h2 className={`h2 ${s.h2}`}>{t("faq.title")}</h2>
        <p className={s.faqLead}>{t("faq.lead")}</p>
        <Link href="/signup" className="btn btn-outline">{t("nav.start")}<Icon name="arrow" size={14} className={s.flip} /></Link>
      </div>
      <div className={s.faqList} data-reveal>
        {[1, 7, 8, 9, 2, 3, 4, 5, 6].map((i) => (
          <details key={i} open={i === 1}>
            <summary>{t(`faq.q${i}`)}<span className={s.faqIcon} aria-hidden="true"><Icon name="plus" size={16} /></span></summary>
            <p>{t(`faq.a${i}`)}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

/* ---------------- Final CTA ---------------- */
export function FinalCta() {
  const { t } = useLandingT();
  return (
    <section className={s.ctaBand}>
      <div className={s.ctaInner} data-reveal>
        <span className={s.ctaMark}><LogoMark size={30} /></span>
        <h2 className={`h2 ${s.ctaTitle}`}>{t("cta.title")}</h2>
        <p className={`lead ${s.ctaLead}`}>{t("cta.lead")}</p>
        <div className={s.ctaBtns}>
          <Link href="/signup" className="btn btn-primary btn-lg">{t("cta.start")}<Icon name="arrow" size={15} className={s.flip} /></Link>
          <Link href="/signin" className="btn btn-outline btn-lg">{t("cta.signin")}</Link>
        </div>
        <p className="caption">{t("hero.caption")}</p>
      </div>
    </section>
  );
}

/* ---------------- Footer ---------------- */
export function LandingFooter() {
  const { t, tc, hydrated } = useLandingT();
  const theme = useApp((x) => x.theme);
  const setTheme = useApp((x) => x.setTheme);
  const cur = hydrated ? theme : "light";
  const cols: { head: string; links: { href: string; label: string }[] }[] = [
    { head: "footer.product", links: [
      { href: "#services", label: t("nav.services") }, { href: "#how", label: t("nav.how") },
      { href: "#studio", label: t("studio.eyebrow") }, { href: "#pricing", label: t("nav.pricing") },
    ] },
    { head: "footer.learn", links: [
      { href: "#faq", label: t("footer.rera") }, { href: "#library", label: t("library.eyebrow") },
      { href: "#languages", label: t("lang.eyebrow") }, { href: "#faq", label: t("nav.faq") },
    ] },
    { head: "footer.account", links: [
      { href: "/signin", label: t("nav.signin") }, { href: "/signup", label: t("nav.start") }, { href: "#pricing", label: tc("credits.buy") },
    ] },
  ];
  return (
    <footer className={`rule ${s.footer}`}>
      <div className={s.footGrid}>
        <div className={s.footBrand}>
          <Logo />
          <p>{tc("brand.tagline")}</p>
          <span className="caption">{tc("label.mock")}</span>
        </div>
        {cols.map((c) => (
          <div key={c.head} className={s.footCol}>
            <span className="mono-label">{t(c.head)}</span>
            {c.links.map((l) => l.href.startsWith("/")
              ? <Link key={l.label} href={l.href}>{l.label}</Link>
              : <a key={l.label} href={l.href}>{l.label}</a>)}
          </div>
        ))}
      </div>
      <div className={s.bottom}>
        <span>{t("footer.legal")}</span>
        <div className="seg" role="group" aria-label={tc("nav.theme")}>
          <button type="button" className={cur === "light" ? "on" : undefined} aria-pressed={cur === "light"} onClick={() => setTheme("light")}><Icon name="sun" size={13} />{t("theme.light")}</button>
          <button type="button" className={cur === "dark" ? "on" : undefined} aria-pressed={cur === "dark"} onClick={() => setTheme("dark")}><Icon name="moon" size={13} />{t("theme.dark")}</button>
        </div>
      </div>
    </footer>
  );
}
