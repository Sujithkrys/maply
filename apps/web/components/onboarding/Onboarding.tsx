"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useApp, useHydrated } from "@/lib/store";
import { LOCALES, translate, type Locale } from "@/lib/i18n";
import { auth } from "@/lib/i18n/dict/auth";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/Controls";
import { safeNext } from "@/components/auth/validate";
import s from "./Onboarding.module.css";

/** Pilot is Hyderabad-first, so Telugu and Hindi lead the grid. */
const ORDER: Locale[] = ["te", "hi", "en", "ta", "kn", "mr", "ml", "bn", "gu", "es", "fr", "ar"];
const SAMPLE = "/app/units/sunrise-meadows~42";

function detectLocale(): Locale {
  if (typeof navigator === "undefined") return "en";
  const prefs = [...(navigator.languages ?? []), navigator.language].filter(Boolean);
  for (const p of prefs) {
    const base = p.toLowerCase().split("-")[0];
    const hit = LOCALES.find((l) => l.code === base);
    if (hit) return hit.code;
  }
  return "en";
}

/**
 * /onboarding: language first (big native-script tiles, pre-selected from navigator.language),
 * then a 3-card "how maply works" carousel. Shown once on first visit to /signup or /app.
 */
export function Onboarding() {
  const hydrated = useHydrated();
  const router = useRouter();
  const params = useSearchParams();
  const user = useApp((x) => x.user);
  const stored = useApp((x) => x.locale);
  const onboarded = useApp((x) => x.onboarded);
  const setLocale = useApp((x) => x.setLocale);
  const setOnboarded = useApp((x) => x.setOnboarded);

  const [step, setStep] = useState<"lang" | "how">("lang");
  const [sel, setSel] = useState<Locale | null>(null);
  const [detected, setDetected] = useState<Locale | null>(null);

  // pre-select once the persisted store is back: a returning visitor keeps their language
  useEffect(() => {
    if (!hydrated || sel) return;
    const d = detectLocale();
    setDetected(d);
    setSel(onboarded || stored !== "en" ? stored : d);
  }, [hydrated, sel, onboarded, stored]);

  const loc: Locale = sel ?? "en";
  const t = useMemo(() => (k: string, v?: Record<string, string | number>) => translate(auth, step === "lang" ? loc : stored, k, v), [loc, stored, step]);
  const L = LOCALES.find((l) => l.code === loc)!;

  useEffect(() => { if (hydrated) document.title = `${t("onb.doc")} · maply`; }, [hydrated, t]);

  const nextParam = safeNext(params.get("next"), user ? "/app" : "/signup");
  const next = nextParam.startsWith("/onboarding") ? "/app" : nextParam;

  const confirm = () => {
    setLocale(loc);
    setOnboarded(true);
    setStep("how");
    window.scrollTo({ top: 0 });
  };

  if (!hydrated || !sel) {
    return <div className={s.page}><div className={s.skel}><div className="skeleton" style={{ width: 120, height: 22 }} /><div className="skeleton" style={{ width: "60%", height: 32 }} /></div></div>;
  }

  return (
    <div className={s.page} lang={step === "lang" ? loc : stored} dir={step === "lang" ? L.dir : LOCALES.find((l) => l.code === stored)?.dir}>
      <header className={s.top}>
        <Logo />
        <div className={s.topRight}>
          <span className={s.stepTag}>{t("onb.step", { n: step === "lang" ? 1 : 2 })}</span>
          <ThemeToggle />
        </div>
      </header>

      {step === "lang" ? (
        <main className={`${s.main} reveal`}>
          <div className={s.head}>
            <span className={s.globe} aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.6 2.6 2.6 15.4 0 18M12 3c-2.6 2.6-2.6 15.4 0 18" /></svg>
            </span>
            <h1 className={s.title}>{t("onb.title")}</h1>
            <p className={s.sub}>{t("onb.sub")}</p>
          </div>

          <div className={s.tiles} role="radiogroup" aria-label={t("onb.title")}>
            {ORDER.map((code) => {
              const l = LOCALES.find((x) => x.code === code)!;
              const on = code === loc;
              return (
                <button
                  key={code}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  className={`${s.tile} ${on ? s.on : ""}`}
                  onClick={() => setSel(code)}
                  onDoubleClick={confirm}
                >
                  <span className={s.native} lang={code} dir={l.dir}>{l.native}</span>
                  <span className={s.eng}>{l.name}</span>
                  {code === detected && <span className={s.detected} lang={code}>{translate(auth, code, "onb.detected")}</span>}
                  <span className={s.tick} aria-hidden="true">
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M2.5 6.2l2.3 2.3 4.7-5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  </span>
                </button>
              );
            })}
          </div>

          <div className={s.dock}>
            <button type="button" className={`btn btn-primary btn-lg btn-block ${s.cta}`} onClick={confirm}>
              {t("onb.continue")} · <span lang={loc}>{L.native}</span>
              <Arrow />
            </button>
          </div>
        </main>
      ) : (
        <HowItWorks t={t} next={next} signedIn={!!user} onBack={() => setStep("lang")} />
      )}
    </div>
  );
}

function Arrow() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true" className={s.dirIcon}>
      <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

type TFn = (k: string, v?: Record<string, string | number>) => string;

function HowItWorks({ t, next, signedIn, onBack }: { t: TFn; next: string; signedIn: boolean; onBack: () => void }) {
  const router = useRouter();
  const track = useRef<HTMLDivElement>(null);
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const cards = Array.from(el.children) as HTMLElement[];
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting && e.intersectionRatio > 0.6) setIdx(cards.indexOf(e.target as HTMLElement));
    }, { root: el, threshold: [0.6] });
    cards.forEach((c) => io.observe(c));
    return () => io.disconnect();
  }, []);

  const go = (i: number) => {
    const el = track.current;
    const card = el?.children[Math.max(0, Math.min(2, i))] as HTMLElement | undefined;
    if (!el || !card) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    card.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest", inline: "start" });
  };

  return (
    <main className={`${s.main} reveal`}>
      <div className={s.head}>
        <h1 className={s.title}>{t("onb.how")}</h1>
        <p className={s.sub}>{t("onb.how.sub")}</p>
      </div>

      <div className={s.carousel} aria-roledescription="carousel">
        <div className={s.track} ref={track}>
          {[1, 2, 3].map((n) => (
            <article key={n} className={s.card} aria-roledescription="slide" aria-label={t("onb.card", { n })}>
              <div className={s.art}><CardArt n={n} /></div>
              <div className={s.cardBody}>
                <span className={s.cardKey}>{t(`onb.c${n}.k`)}</span>
                <h2 className={s.cardTitle}>{t(`onb.c${n}.t`)}</h2>
                <p className={s.cardText}>{t(`onb.c${n}.d`)}</p>
              </div>
            </article>
          ))}
        </div>
        <div className={s.carNav}>
          <button type="button" className={`btn btn-outline ${s.round}`} onClick={() => go(idx - 1)} disabled={idx === 0} aria-label={t("onb.prev")}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" className={s.dirIcon}><path d="M10 3L5 8l5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <div className={s.dots}>
            {[0, 1, 2].map((i) => (
              <button key={i} type="button" className={`${s.dot} ${i === idx ? s.dotOn : ""}`} aria-label={t("onb.card", { n: i + 1 })} aria-current={i === idx ? "step" : undefined} onClick={() => go(i)} />
            ))}
          </div>
          <button type="button" className={`btn btn-outline ${s.round}`} onClick={() => go(idx + 1)} disabled={idx === 2} aria-label={t("onb.next")}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" className={s.dirIcon}><path d="M6 3l5 5-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </div>
      </div>

      <div className={s.dock}>
        <Link href={SAMPLE} className={`btn btn-accent btn-lg btn-block ${s.cta} ${s.tryBtn}`}>
          <span className={s.tryText}><b>{t("onb.try")}</b><small>{t("onb.try.sub")}</small></span>
          <Arrow />
        </Link>
        <button type="button" className="btn btn-outline btn-lg btn-block" onClick={() => router.push(next)}>
          {signedIn || next.startsWith("/app") ? t("onb.toApp") : t("onb.start")}
        </button>
        <button type="button" className={`btn btn-ghost btn-block ${s.back}`} onClick={onBack}>{t("onb.back")}</button>
      </div>
    </main>
  );
}

/** Line-art illustrations in the cadastral style (tokens only, both themes). */
function CardArt({ n }: { n: number }) {
  if (n === 1) {
    return (
      <svg viewBox="0 0 320 180" className={s.svg} aria-hidden="true">
        <rect x="70" y="22" width="120" height="146" rx="8" className={s.paper} />
        <path d="M86 46h88M86 58h60" className={s.ink} />
        <g className={s.grid}>
          <rect x="86" y="74" width="88" height="76" rx="2" />
          <path d="M86 99h88M86 124h88M108 74v76M130 74v76M152 74v76" />
        </g>
        <rect x="130" y="99" width="22" height="25" className={s.hit} />
        <rect x="200" y="58" width="72" height="92" rx="12" className={s.phone} />
        <path d="M214 78h44M214 90h30" className={s.ink} />
        <path d="M222 118l14 14 16-26" className={s.okPath} />
        <path d="M190 112c6 0 8-4 10-8" className={s.arrowPath} />
      </svg>
    );
  }
  if (n === 2) {
    return (
      <svg viewBox="0 0 320 180" className={s.svg} aria-hidden="true">
        <g className={s.grid}>
          <rect x="30" y="30" width="140" height="120" rx="3" />
          <path d="M30 70h140M30 110h140M65 30v120M100 30v120M135 30v120" />
        </g>
        <rect x="100" y="70" width="35" height="40" className={s.hit} />
        <circle cx="117" cy="90" r="5" className={s.dotFill} />
        <path d="M200 120l40-22 40 22-40 22z" className={s.paper} />
        <path d="M200 120v-34l40-22 40 22v34M240 98v44M240 64v34" className={s.ink} />
        <path d="M222 86l18-10 18 10v18l-18 10-18-10z" className={s.hitSoft} />
        <path d="M150 52l14-14M164 38v10M164 38h-10" className={s.arrowPath} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 320 180" className={s.svg} aria-hidden="true">
      <rect x="40" y="26" width="110" height="138" rx="8" className={s.paper} />
      <rect x="52" y="40" width="86" height="64" rx="4" className={s.hitSoft} />
      <path d="M52 116h70M52 128h50M52 146h86" className={s.ink} />
      <rect x="180" y="50" width="104" height="34" rx="17" className={s.bubble} />
      <path d="M196 67h52" className={s.bubbleInk} />
      <rect x="196" y="98" width="88" height="44" rx="10" className={s.paper} />
      <path d="M210 114h40M210 126h26" className={s.ink} />
      <path d="M262 126l5 5 9-11" className={s.okPath} />
      <path d="M150 90c14 0 18-12 28-20" className={s.arrowPath} />
    </svg>
  );
}
