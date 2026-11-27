"use client";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useApp, useHydrated } from "@/lib/store";
import { LOCALES } from "@/lib/i18n";
import { HelpButton } from "@/components/HelpButton";

const isApp = (p: string | null) => !!p && (p === "/app" || p.startsWith("/app/"));

/**
 * Syncs persisted theme + locale onto <html> (data-theme, lang, dir), sends first-time
 * visitors of /app/* through the language-first /onboarding once, and mounts the Help
 * button on /app/* only (never on the public client page /s/*).
 */
export function Providers({ children }: { children: React.ReactNode }) {
  const hydrated = useHydrated();
  const theme = useApp((s) => s.theme);
  const locale = useApp((s) => s.locale);
  const onboarded = useApp((s) => s.onboarded);
  const signedIn = useApp((s) => !!s.user);
  const path = usePathname();
  const router = useRouter();
  const inApp = isApp(path);

  useEffect(() => {
    if (!hydrated) return;
    const el = document.documentElement;
    el.dataset.theme = theme;
    el.lang = locale;
    el.dir = LOCALES.find((l) => l.code === locale)?.dir ?? "ltr";
  }, [hydrated, theme, locale]);

  useEffect(() => {
    if (hydrated && inApp && !onboarded) router.replace(`/onboarding?next=${encodeURIComponent(path ?? "/app")}`);
  }, [hydrated, inApp, onboarded, path, router]);

  return (
    <>
      {children}
      {hydrated && inApp && onboarded && signedIn && <HelpButton />}
    </>
  );
}
