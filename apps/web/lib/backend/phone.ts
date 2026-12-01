"use client";
import { PHONE_EMAIL_CLIENT_ID, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase/env";
import { supa } from "@/lib/supabase/client";

/**
 * Phone sign-in through phone.email (free SMS OTP), backend mode only.
 *
 *   /signin or /signup  --startPhoneLogin()-->  www.phone.email/auth/log-in  (number + OTP)
 *        --> /auth/phone?access_token=...  --finishPhoneLogin()-->  Edge Function phone-login
 *        (asks phone.email who verified, once per token)  --> token_hash --> verifyOtp --> session
 *
 * The browser never decides which number signed in: the Edge Function asks phone.email.
 */

const STASH = "maply.phoneLogin";
export const PHONE_CALLBACK = "/auth/phone";

export interface PhoneStash {
  next: string;
  /** page to send the broker back to if phone sign-in fails */
  from?: "signin" | "signup";
  name?: string;
  agency?: string;
  locale?: string;
  at: number;
}

/** Leave for phone.email's verification page; it comes back to /auth/phone with ?access_token=. */
export function startPhoneLogin(stash: Omit<PhoneStash, "at">): void {
  try {
    sessionStorage.setItem(STASH, JSON.stringify({ ...stash, at: Date.now() }));
  } catch { /* private mode: we fall back to /app and the name step */ }
  const redirect = `${window.location.origin}${PHONE_CALLBACK}`;
  const url = `https://www.phone.email/auth/log-in?client_id=${encodeURIComponent(PHONE_EMAIL_CLIENT_ID)}&redirect_url=${encodeURIComponent(redirect)}`;
  window.location.assign(url);
}

/** What /signin or /signup stored before leaving (dropped after 30 minutes). */
export function takePhoneStash(): PhoneStash | null {
  try {
    const raw = sessionStorage.getItem(STASH);
    sessionStorage.removeItem(STASH);
    if (!raw) return null;
    const v = JSON.parse(raw) as PhoneStash;
    if (!v || typeof v.at !== "number" || Date.now() - v.at > 30 * 60_000) return null;
    return v;
  } catch {
    return null;
  }
}

export type PhoneLoginResult =
  | { ok: true; isNew: boolean; needsName: boolean }
  | { ok: false; error: "used" | "unavailable" | "failed" };

/** Exchange phone.email's access token for a Supabase session (sets the auth cookies). */
export async function finishPhoneLogin(accessToken: string, stash: PhoneStash | null): Promise<PhoneLoginResult> {
  let res: Response;
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/phone-login`, {
      method: "POST",
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        access_token: accessToken,
        name: stash?.name ?? "",
        agency: stash?.agency ?? "",
        locale: stash?.locale ?? "en",
      }),
    });
  } catch {
    return { ok: false, error: "unavailable" };
  }
  const body = (await res.json().catch(() => null)) as { token_hash?: string; is_new?: boolean; needs_name?: boolean; error?: string } | null;
  if (res.status === 409) return { ok: false, error: body?.error === "token_used" ? "used" : "failed" };
  if (res.status >= 500) return { ok: false, error: "unavailable" };
  if (!res.ok || !body?.token_hash) return { ok: false, error: "failed" };

  const { error } = await supa().auth.verifyOtp({ token_hash: body.token_hash, type: "magiclink" });
  if (error) return { ok: false, error: "failed" };
  return { ok: true, isNew: !!body.is_new, needsName: !!body.needs_name };
}
