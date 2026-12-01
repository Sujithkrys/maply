/**
 * Backend switch. NEXT_PUBLIC_* values are inlined at build time, so they must be read with
 * the literal `process.env.NEXT_PUBLIC_...` expression (no dynamic lookup).
 *
 * Both set   -> Supabase is the source of truth (auth, credits, scenes, links, views).
 * Either one missing/empty -> mock mode: the app runs exactly like the localStorage pilot.
 */
export const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
export const SUPABASE_PUBLISHABLE_KEY = (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "").trim();

const BACKEND = /^https:\/\/[^\s/]+$/.test(SUPABASE_URL.replace(/\/+$/, "")) && SUPABASE_PUBLISHABLE_KEY.length > 0;

/** true when the app talks to Supabase; false = mock mode (no network, localStorage only). */
export function isBackend(): boolean {
  return BACKEND;
}

/** Private storage bucket for broker uploads; every object lives under "<uid>/...". */
export const UPLOADS_BUCKET = "uploads";
/** Public bucket for agency logos: random names, no listing, no uid in the URL. */
export const BRAND_BUCKET = "brand";

/**
 * phone.email "Sign in with Phone" client id (public: it is part of every sign-in URL). When set
 * in backend mode, /signin and /signup offer "Continue with phone"; the Supabase Edge Function
 * phone-login verifies the result with phone.email before creating a session.
 */
export const PHONE_EMAIL_CLIENT_ID = (process.env.NEXT_PUBLIC_PHONE_EMAIL_CLIENT_ID ?? "").trim();

export function isPhoneLogin(): boolean {
  return BACKEND && /^[0-9]{6,32}$/.test(PHONE_EMAIL_CLIENT_ID);
}

/** Phone accounts are keyed by "<digits>@phone.maply.invalid" (never mailed); hide that address in the UI. */
export const PHONE_ACCOUNT_DOMAIN = "phone.maply.invalid";
export function visibleEmail(email: string | null | undefined): string {
  return email && !email.toLowerCase().endsWith(`@${PHONE_ACCOUNT_DOMAIN}`) ? email : "";
}
