"use client";
import { useApp } from "@/lib/store";
import { LOCALES, type Locale } from "@/lib/i18n";
import styles from "./Controls.module.css";

export function ThemeToggle() {
  const theme = useApp((s) => s.theme);
  const setTheme = useApp((s) => s.setTheme);
  return (
    <button className="btn btn-ghost btn-sm" aria-label="Toggle theme" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.5" />
        <path d="M8 1.5a6.5 6.5 0 0 1 0 13z" fill="currentColor" />
      </svg>
    </button>
  );
}

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const locale = useApp((s) => s.locale);
  const setLocale = useApp((s) => s.setLocale);
  return (
    <label className={styles.lang}>
      <span className="sr-only">Language</span>
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.3" /><path d="M1.5 8h13M8 1.5c2 2 2 11 0 13M8 1.5c-2 2-2 11 0 13" stroke="currentColor" strokeWidth="1.3" /></svg>
      <select value={locale} onChange={(e) => setLocale(e.target.value as Locale)} aria-label="Language">
        {LOCALES.map((l) => (
          <option key={l.code} value={l.code}>{compact ? l.native : `${l.native} · ${l.name}`}</option>
        ))}
      </select>
    </label>
  );
}

export function CreditBadge({ onClick }: { onClick?: () => void }) {
  const credits = useApp((s) => s.credits);
  return (
    <button className="cr" onClick={onClick} style={{ border: 0, cursor: onClick ? "pointer" : "default" }} aria-label={`${credits} credits`}>
      ◆ {credits}
    </button>
  );
}
