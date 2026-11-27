"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Logo } from "@/components/Logo";
import { LanguageSwitcher, ThemeToggle } from "@/components/Controls";
import { Icon } from "./icons";
import { useLandingT } from "./useLandingT";
import s from "./Landing.module.css";

const LINKS = [
  { href: "#services", key: "nav.services" },
  { href: "#how", key: "nav.how" },
  { href: "#unitroom", key: "nav.unitroom" },
  { href: "#pricing", key: "nav.pricing" },
  { href: "#faq", key: "nav.faq" },
];

export function LandingNav() {
  const { t } = useLandingT();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    const mq = window.matchMedia("(min-width: 961px)");
    const onMq = () => { if (mq.matches) setOpen(false); };
    window.addEventListener("keydown", onKey);
    mq.addEventListener("change", onMq);
    return () => { window.removeEventListener("keydown", onKey); mq.removeEventListener("change", onMq); };
  }, [open]);

  return (
    <header className={s.top}>
      <nav className={s.nav} aria-label={t("nav.main")}>
        <Logo />
        <div className={s.navLinks}>
          {LINKS.map((l) => <a key={l.href} href={l.href}>{t(l.key)}</a>)}
        </div>
        <div className={s.navRight}>
          <span className={s.hideSm}><LanguageSwitcher compact /></span>
          <ThemeToggle />
          <Link href="/signin" className={`btn btn-ghost ${s.hideSm}`}>{t("nav.signin")}</Link>
          <Link href="/signup" className={`btn btn-primary ${s.navStart}`}>{t("nav.start")}</Link>
          <button type="button" className={`btn btn-ghost btn-sm ${s.menuBtn}`} aria-expanded={open} aria-controls="landing-menu"
            aria-label={open ? t("nav.close") : t("nav.menu")} onClick={() => setOpen((o) => !o)}>
            <Icon name={open ? "close" : "menu"} size={18} />
          </button>
        </div>
      </nav>
      {open && (
        <div id="landing-menu" className={s.sheet}>
          {LINKS.map((l) => <a key={l.href} href={l.href} onClick={() => setOpen(false)}>{t(l.key)}<Icon name="arrow" size={14} className={s.flip} /></a>)}
          <div className={s.sheetRow}>
            <LanguageSwitcher />
            <Link href="/signin" className="btn btn-outline">{t("nav.signin")}</Link>
          </div>
        </div>
      )}
    </header>
  );
}
