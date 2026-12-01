"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useApp, useSessionReady } from "@/lib/store";
import { isBackend } from "@/lib/supabase/env";
import { ImportOffer } from "@/components/backend/ImportOffer";
import { useT } from "@/lib/i18n";
import { common } from "@/lib/i18n/dict/common";
import { app as appDict } from "@/lib/i18n/dict/app";
import { backend } from "@/lib/i18n/dict/backend";
import { LogoMark } from "@/components/Logo";
import { CreditBadge, LanguageSwitcher, ThemeToggle } from "@/components/Controls";
import styles from "./AppShell.module.css";

const NAV = [
  { href: "/app", key: "nav.dashboard", icon: "M3 3h7v7H3zM14 3h7v4h-7zM14 11h7v10h-7zM3 14h7v7H3z" },
  { href: "/app/projects", key: "nav.projects", icon: "M3 7l9-4 9 4-9 4-9-4zM3 12l9 4 9-4M3 17l9 4 9-4" },
  { href: "/app/units", key: "nav.units", icon: "M4 4h16v16H4zM4 12h16M12 4v16" },
  { href: "/app/links", key: "nav.links", icon: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" },
  { href: "/app/studio", key: "nav.studio", icon: "M12 2l9 5v10l-9 5-9-5V7zM12 12l9-5M12 12v10M12 12L3 7" },
  { href: "/app/outputs", key: "nav.outputs", icon: "M4 4h12l4 4v12H4zM8 12h8M8 16h5" },
  { href: "/app/credits", key: "nav.credits", icon: "M12 3l8 9-8 9-8-9z" },
];

/** Shell for every /app route: auth guard (mock store or Supabase session), sidebar, top bar. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const ready = useSessionReady();
  const user = useApp((s) => s.user);
  const signOut = useApp((s) => s.signOut);
  const router = useRouter();
  const path = usePathname();
  const tCommon = useT(common);
  const tApp = useT(appDict);
  const tBackend = useT(backend);
  const t = (k: string) => (k === "nav.links" ? tApp(k) : tCommon(k));

  useEffect(() => {
    if (ready && !user) router.replace(`/signin?next=${encodeURIComponent(path)}`);
  }, [ready, user, router, path]);

  if (!ready || !user) {
    return <div className={styles.loading}><div className="skeleton" style={{ width: 180, height: 14 }} /></div>;
  }

  const active = (href: string) => (href === "/app" ? path === "/app" : path.startsWith(href));

  return (
    <div className={styles.shell}>
      <aside className={styles.side}>
        <Link href="/app" className={styles.brand}><LogoMark /> maply</Link>
        <nav className={styles.nav}>
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={active(n.href) ? styles.on : undefined}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true"><path d={n.icon} /></svg>
              <span>{t(n.key)}</span>
            </Link>
          ))}
        </nav>
        <div className={styles.sideFoot}>
          <div className={styles.user}>
            <span className={styles.avatar}>{user.name.slice(0, 1)}</span>
            <div><b>{user.name}</b><small>{user.agency || user.email || user.phone}</small></div>
          </div>
          <button className="btn btn-ghost btn-sm btn-block" onClick={() => { void signOut(); router.push("/"); }}>{t("nav.signout")}</button>
        </div>
      </aside>
      <div className={styles.main}>
        <header className={`${styles.top} no-print`}>
          <span className={styles.mobileBrand}><LogoMark size={20} /></span>
          <span className={`mono-label ${styles.mock}`}>{isBackend() ? tBackend("label.sample") : t("label.mock")}</span>
          <div className={styles.topRight}>
            <LanguageSwitcher compact />
            <ThemeToggle />
            <CreditBadge onClick={() => router.push("/app/credits")} />
          </div>
        </header>
        <main className={styles.content}>{isBackend() && <ImportOffer />}{children}</main>
        <nav className={`${styles.tabbar} no-print`}>
          {NAV.slice(0, 5).map((n) => (
            <Link key={n.href} href={n.href} className={active(n.href) ? styles.on : undefined}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true"><path d={n.icon} /></svg>
              <span>{t(n.key)}</span>
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
