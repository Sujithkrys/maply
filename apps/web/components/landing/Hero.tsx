"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Icon } from "./icons";
import { useLandingT } from "./useLandingT";
import s from "./Landing.module.css";

const GROUPS: { key: string; chips: string[] }[] = [
  { key: "hero.group.layouts", chips: ["chip.layout", "chip.facing", "chip.tower"] },
  { key: "hero.group.3d", chips: ["chip.plot3d", "chip.house", "chip.interior"] },
  { key: "hero.group.share", chips: ["chip.whatsapp", "chip.onepager", "chip.map"] },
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
              {g.chips.map((k) => <span key={k} className="chip">{t(k)}</span>)}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
