"use client";
import { PHONE_EMAIL_CLIENT_ID, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase/env";
import { supa } from "@/lib/supabase/client";

/**
 * Phone sign-in through phone.email (free SMS OTP), backend mode only.
 *
 *   /signin or /signup  --startPhoneLogin()-->  auth.phone.email popup  (number + OTP)
 *        --postMessage--> /auth/phone?access_token=...  --finishPhoneLogin()-->  Edge Function phone-login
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

const PE_ORIGIN = "https://auth.phone.email";
/** phone.email's web plugin reports success as https://user.phone.email/user_<access_token>.json */
const USER_JSON = /^https:\/\/user\.phone\.email\/user_([A-Za-z0-9._~-]{8,512})\.json$/;

/**
 * Open phone.email's verification popup (its "web plugin" mode, auth_type=8: the only mode this
 * account allows). On success the popup posts { flag_phone: "1", user_json_url } to this window
 * and closes; we take the access token out of that URL and finish on /auth/phone, which trades
 * it for a session through the phone-login Edge Function (the browser's word is never trusted).
 * Returns false when the popup was blocked. onClosed fires if the broker closes it without
 * finishing.
 */
export function startPhoneLogin(stash: Omit<PhoneStash, "at">, onClosed: () => void): boolean {
  try {
    sessionStorage.setItem(STASH, JSON.stringify({ ...stash, at: Date.now() }));
  } catch { /* private mode: we fall back to /app and the name step */ }
  const origin = `${window.location.origin}${window.location.pathname}`;
  const url = `${PE_ORIGIN}/log-in?client_id=${encodeURIComponent(PHONE_EMAIL_CLIENT_ID)}&auth_type=8&origin=${encodeURIComponent(origin)}`;
  const w = 500, h = 560;
  const top = Math.max(0, (window.screen.height - h - 40) / 2), left = Math.max(0, (window.screen.width - w) / 2);
  const popup = window.open(url, "peLoginWindow", `toolbar=0,scrollbars=0,location=0,statusbar=0,menubar=0,resizable=0,width=${w},height=${h},top=${top},left=${left}`);
  if (!popup) return false;

  let done = false;
  const onMessage = (e: MessageEvent) => {
    if (e.origin !== PE_ORIGIN) return;
    const d = e.data as { flag_phone?: unknown; user_json_url?: unknown } | null;
    if (!d || d.flag_phone !== "1" || typeof d.user_json_url !== "string") return;
    const m = USER_JSON.exec(d.user_json_url);
    if (!m) return;
    done = true;
    cleanup();
    window.location.assign(`${PHONE_CALLBACK}?access_token=${encodeURIComponent(m[1])}`);
  };
  // the popup posts its result and then closes itself, so allow a moment before calling it abandoned
  const timer = window.setInterval(() => {
    if (!popup.closed) return;
    window.setTimeout(() => { if (!done) { cleanup(); onClosed(); } }, 1500);
    window.clearInterval(timer);
  }, 500);
  function cleanup() {
    window.removeEventListener("message", onMessage);
    window.clearInterval(timer);
  }
  window.addEventListener("message", onMessage);
  return true;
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
