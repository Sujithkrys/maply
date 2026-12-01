"use client";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useApp, useHydrated, useSessionReady } from "@/lib/store";
import { LOCALES } from "@/lib/i18n";
import { isBackend } from "@/lib/supabase/env";
import { HelpButton } from "@/components/HelpButton";
import { BackendSync } from "@/components/backend/BackendSync";
import { Toaster } from "@/components/backend/Toaster";

const BACKEND = isBackend();

const isApp = (p: string | null) => !!p && (p === "/app" || p.startsWith("/app/"));

/**
 * Syncs persisted theme + locale onto <html> (data-theme, lang, dir), sends signed-in brokers
 * who never picked a language through the language-first /onboarding once (signed-out
 * visitors of /app/* go to /signin; /signup runs onboarding itself), and mounts the Help
 * button on /app/* only (never on the public client page /s/*). Backend mode also mounts the
 * Supabase session sync and the toast area.
 */
export function Providers({ children }: { children: React.ReactNode }) {
  const hydrated = useHydrated();
  const sessionReady = useSessionReady();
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
    // only signed-in brokers: a signed-out visitor of /app goes to /signin (AppShell), which has
    // its own language selector, instead of the two-screen first-run onboarding. Backend: wait
    // for the profile, whose onboarded flag counts too (new device).
    if (sessionReady && inApp && signedIn && !onboarded) router.replace(`/onboarding?next=${encodeURIComponent((path ?? "/app") + window.location.search)}`);
  }, [sessionReady, inApp, signedIn, onboarded, path, router]);

  return (
    <>
      {BACKEND && <BackendSync />}
      {children}
      {BACKEND && <Toaster />}
      {hydrated && inApp && onboarded && signedIn && <HelpButton />}
    </>
  );
}
