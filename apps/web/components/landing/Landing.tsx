"use client";
import { useEffect, useRef } from "react";
import { LandingI18nProvider, useLandingT } from "./useLandingT";
import { LandingNav } from "./LandingNav";
import { Hero } from "./Hero";
import { ProductMock } from "./ProductMock";
import { UploadSection } from "./UploadSection";
import { ServicesSection } from "./ServicesSection";
import { UnitsSection } from "./UnitsSection";
import { StudioSection } from "./StudioSection";
import { DealSheetSection, UnitRoomSection, WhatsAppSection } from "./ShareSections";
import { FaqSection, FinalCta, LandingFooter, LanguagesSection, LibraryBand, PricingSection } from "./LowerSections";
import s from "./Landing.module.css";

/** Public marketing page (not logged in). Everything shown is mock data. */
export function Landing() {
  return (
    <LandingI18nProvider>
      <LandingPage />
    </LandingI18nProvider>
  );
}

/** Scroll reveal: elements with [data-reveal] fade up once. Content stays visible without JS or with reduced motion. */
function useReveal(ref: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const root = ref.current;
    if (!root || !("IntersectionObserver" in window)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const els = Array.from(root.querySelectorAll<HTMLElement>("[data-reveal]"));
    const vh = window.innerHeight;
    for (const el of els) if (el.getBoundingClientRect().top < vh) el.dataset.shown = "";
    root.dataset.io = "1";
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        (e.target as HTMLElement).dataset.shown = "";
        io.unobserve(e.target);
      }
    }, { rootMargin: "0px 0px -8% 0px" });
    for (const el of els) if (!("shown" in el.dataset)) io.observe(el);
    return () => io.disconnect();
  }, [ref]);
}

function LandingPage() {
  const { tc } = useLandingT();
  const ref = useRef<HTMLDivElement>(null);
  useReveal(ref);
  return (
    <div ref={ref} className={s.page}>
      <LandingNav />
      <main className="frame">
        <Hero />
        <div className={s.mockWrap}>
          <ProductMock />
        </div>
        <div className={s.mockNote}>
          <span>{tc("label.indicative")}</span>
          <span>{tc("label.mock")}</span>
        </div>
        <div className="rule" />
        <UploadSection />
        <div className="rule" />
        <ServicesSection />
        <div className="rule" />
        <UnitsSection />
        <div className="rule" />
        <StudioSection />
        <div className="rule" />
        <WhatsAppSection />
        <div className="rule" />
        <UnitRoomSection />
        <div className="rule" />
        <DealSheetSection />
        <LibraryBand />
        <LanguagesSection />
        <div className="rule" />
        <PricingSection />
        <div className="rule" />
        <FaqSection />
        <FinalCta />
        <LandingFooter />
      </main>
    </div>
  );
}
