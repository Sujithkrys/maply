"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Icon } from "./icons";
import { useLandingT } from "./useLandingT";
import s from "./Landing.module.css";

const GROUPS: { key: string; chips: { key: string; c: string }[] }[] = [
  { key: "hero.group.layouts", chips: [{ key: "chip.layout", c: "var(--plot-available)" }, { key: "chip.facing", c: "var(--plot-hold)" }, { key: "chip.tower", c: "var(--plot-booked)" }] },
  { key: "hero.group.3d", chips: [{ key: "chip.plot3d", c: "var(--accent)" }, { key: "chip.house", c: "var(--text-4)" }, { key: "chip.interior", c: "var(--credit)" }] },
  { key: "hero.group.share", chips: [{ key: "chip.whatsapp", c: "var(--success)" }, { key: "chip.onepager", c: "var(--text)" }, { key: "chip.map", c: "var(--plot-sold)" }] },
];

export function Hero() {
  const { t } = useLandingT();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const go = () => router.push("/signup");

  return (
    <section className={s.hero}>
      <a href="#studio" className={`badge reveal ${s.badge}`}>
        <b>{t("hero.badge.tag")}</b>{t("hero.badge.text")}<Icon name="arrow" size={13} className={s.flip} />
      </a>
      <h1 className={`h1 reveal ${s.heroTitle}`} style={{ animationDelay: "60ms" }}>{t("hero.title")}</h1>
      <p className={`lead reveal ${s.heroLead}`} style={{ animationDelay: "120ms" }}>{t("hero.lead")}</p>

      <form
        className={`reveal ${s.ctaInput} ${drag ? s.dragging : ""}`} style={{ animationDelay: "180ms" }}
        onSubmit={(e) => { e.preventDefault(); go(); }}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); go(); }}
      >
        <button type="button" className={s.attach} aria-label={t("hero.attach")} onClick={() => fileRef.current?.click()}>
          <Icon name="clip" size={16} />
        </button>
        <label htmlFor="hero-layout" className="sr-only">{t("hero.input.label")}</label>
        <input id="hero-layout" type="text" inputMode="url" autoComplete="off" placeholder={t("hero.input.placeholder")} />
        <input ref={fileRef} type="file" accept="application/pdf,image/*" hidden onChange={go} />
        <button type="submit" className="btn btn-primary">{t("hero.cta")}<Icon name="arrow" size={14} className={s.flip} /></button>
      </form>
      <p className={`caption reveal ${s.heroCaption}`} style={{ animationDelay: "220ms" }}>
        {t("hero.caption")} · <span lang="te">తెలుగు</span> &amp; <span lang="hi">हिन्दी</span>
      </p>

      <div className={`reveal ${s.channels}`} style={{ animationDelay: "280ms" }}>
        {GROUPS.map((g) => (
          <div key={g.key}>
            <span className="mono-label">{t(g.key)}</span>
            <div className={s.chipRow}>
              {g.chips.map((c) => <span key={c.key} className="chip"><i className="swatch" style={{ background: c.c }} />{t(c.key)}</span>)}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
