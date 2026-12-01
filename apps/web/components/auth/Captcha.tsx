"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Optional Cloudflare Turnstile captcha for the Supabase auth forms (sign-up, sign-in, reset,
 * resend). Off unless NEXT_PUBLIC_TURNSTILE_SITE_KEY is set; turn it on together with
 * Auth > Bot and Abuse Protection (Turnstile + the secret key) in the Supabase dashboard,
 * because once Supabase requires a captcha every one of these calls must carry a token.
 * Tokens are single use: call reset() after each request.
 */
const SITE_KEY = (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "").trim();
const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

export const captchaEnabled = () => SITE_KEY.length > 0;

interface Turnstile {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id?: string) => void;
  remove: (id: string) => void;
}
declare global { interface Window { turnstile?: Turnstile } }

let loading: Promise<Turnstile> | null = null;
function loadTurnstile(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = SRC;
      s.async = true;
      s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("turnstile missing")));
      s.onerror = () => { loading = null; reject(new Error("turnstile failed to load")); };
      document.head.appendChild(s);
    });
  }
  return loading;
}

/** token = undefined while not enabled (send nothing), null while enabled but not solved yet. */
export function useCaptcha(locale: string) {
  // callback ref: the form (and its slot) may mount after a loading skeleton
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const widget = useRef<string | null>(null);
  const [token, setToken] = useState<string | null | undefined>(SITE_KEY ? null : undefined);

  useEffect(() => {
    if (!SITE_KEY || !el) return;
    let live = true;
    void loadTurnstile().then((ts) => {
      if (!live) return;
      widget.current = ts.render(el, {
        sitekey: SITE_KEY,
        language: locale,
        appearance: "interaction-only",
        callback: (t: string) => setToken(t),
        "expired-callback": () => setToken(null),
        "error-callback": () => setToken(null),
      });
    }).catch(() => { /* the form shows err.captcha on submit */ });
    return () => {
      live = false;
      if (widget.current && window.turnstile) window.turnstile.remove(widget.current);
      widget.current = null;
    };
  }, [el, locale]);

  const reset = useCallback(() => {
    if (!SITE_KEY) return;
    setToken(null);
    if (widget.current && window.turnstile) window.turnstile.reset(widget.current);
  }, []);

  const slot = SITE_KEY ? <div ref={setEl} /> : null;
  return { token, reset, slot, missing: !!SITE_KEY && !token };
}
