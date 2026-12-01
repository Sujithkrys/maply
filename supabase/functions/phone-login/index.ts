// phone-login: exchanges a phone.email "Sign in with Phone" access token for a Supabase session.
//
// Flow
//   1. The browser opens phone.email's popup (auth.phone.email/log-in?client_id=…&auth_type=8&origin=…).
//      phone.email sends the OTP SMS and, once verified, posts user_json_url
//      (https://user.phone.email/user_<access_token>.json) back; the page goes to /auth/phone?access_token=….
//   2. The browser POSTs { access_token, name?, agency?, locale? } here.
//   3. We ask phone.email itself who that token belongs to (getuser, bound to OUR client id), so a
//      browser can never claim a number it did not verify.
//   4. Each access token is accepted once (sha256 in public.phone_login_nonces, service role only).
//   5. The broker's account is keyed by the verified number: "<digits>@phone.maply.invalid". The
//      .invalid TLD is reserved (RFC 2606), so no mail can ever be delivered to it and nobody can
//      register that domain to take over accounts through a password-reset email.
//      Each account it creates carries app_metadata.phone_login = the number; any other account at
//      that address is refused (409 account_conflict).
//   6. We mint a one-time magic-link token hash (no email is sent) and return it; the browser calls
//      auth.verifyOtp({ token_hash, type: "magiclink" }) to get its session.
//
// Secrets: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are injected by Supabase. The phone.email
// client id is public (it is in every browser URL); PHONE_EMAIL_CLIENT_ID overrides the default.
import { createClient } from "npm:@supabase/supabase-js@2.119.0";

const CLIENT_ID = Deno.env.get("PHONE_EMAIL_CLIENT_ID") ?? "11918907604504320620";
const EMAIL_DOMAIN = "phone.maply.invalid";
const LOCALES = new Set(["en", "hi", "te", "ta", "kn", "ml", "mr", "bn", "gu"]);

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Max-Age": "86400",
};

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

async function sha256hex(s: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Trimmed single-line text, or "" (control characters removed, length capped). */
function clean(v: unknown, max: number): string {
  if (typeof v !== "string") return "";
  return v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });

  let body: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (raw.length > 8192) return json(413, { error: "too_large" });
    body = JSON.parse(raw);
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("not an object");
  } catch {
    return json(400, { error: "bad_request" });
  }

  const token = typeof body.access_token === "string" ? body.access_token.trim() : "";
  if (!/^[A-Za-z0-9._~+/=-]{8,4096}$/.test(token)) return json(400, { error: "bad_token" });
  const name = clean(body.name, 120);
  const agency = clean(body.agency, 120);
  const locale = typeof body.locale === "string" && LOCALES.has(body.locale) ? body.locale : "en";

  // 1. who verified? (phone.email's own answer, for our client id only)
  let pe: Record<string, unknown> | null = null;
  try {
    const form = new FormData();
    form.append("access_token", token);
    form.append("client_id", CLIENT_ID);
    const r = await fetch("https://eapi.phone.email/getuser", { method: "POST", body: form, signal: AbortSignal.timeout(10_000) });
    pe = await r.json().catch(() => null);
  } catch (e) {
    console.error("getuser failed:", e instanceof Error ? e.message : e);
    return json(502, { error: "verify_unavailable" });
  }
  if (!pe || Number(pe.status) !== 200) {
    // diagnostics only: the status and field names, never the values (no phone numbers in logs)
    console.warn("getuser refused:", pe ? `status=${String(pe.status)} keys=${Object.keys(pe).join(",")}` : "no JSON body");
    return json(401, { error: "not_verified" });
  }
  const cc = String(pe.country_code ?? "").replace(/\D/g, "");
  const no = String(pe.phone_no ?? "").replace(/\D/g, "");
  if (cc.length < 1 || cc.length > 4 || no.length < 6 || no.length > 14) return json(401, { error: "not_verified" });
  const digits = cc + no;
  const e164 = `+${digits}`;
  const email = `${digits}@${EMAIL_DOMAIN}`;

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 2. one sign-in per access token
  const tokenHash = await sha256hex(token);
  const nonce = await admin.from("phone_login_nonces").insert({ token_hash: tokenHash });
  if (nonce.error) {
    if (nonce.error.code === "23505") return json(409, { error: "token_used" });
    console.error("nonce insert:", nonce.error.message);
    return json(500, { error: "server" });
  }

  // 3. find or create the account for this number
  let isNew = false;
  const created = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
    // read by private.handle_new_user (profile + default branding)
    user_metadata: { name, agency, locale, phone: e164, auth_method: "phone" },
    // set only here, with the service role (users cannot write app_metadata): marks the account
    // as owned by this verified number
    app_metadata: { phone_login: e164 },
  });
  if (created.error) {
    const exists = created.error.code === "email_exists" || created.error.status === 422;
    if (!exists) {
      console.error("createUser:", created.error.code, created.error.message);
      return json(500, { error: "server" });
    }
  } else {
    isNew = true;
  }

  // 4. one-time session token (no email is sent by generateLink)
  const link = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (link.error || !link.data?.properties?.hashed_token || !link.data.user) {
    console.error("generateLink:", link.error?.code, link.error?.message);
    return json(500, { error: "server" });
  }
  const uid = link.data.user.id;
  // Only ever sign in to an account this function created for this number. If something else
  // (e.g. an email sign-up, should confirmation ever be switched off) made an account at this
  // address, refuse rather than hand it over.
  if ((link.data.user.app_metadata as Record<string, unknown> | undefined)?.phone_login !== e164) {
    console.error("phone-login: account at", email, "was not created by phone-login; refusing");
    return json(409, { error: "account_conflict" });
  }

  await admin.from("phone_login_nonces").update({ user_id: uid }).eq("token_hash", tokenHash);
  // the verified number is the broker's contact number until they set one in Settings
  const p1 = await admin.from("profiles").update({ phone: e164 }).eq("id", uid).is("phone", null);
  const p2 = await admin.from("branding").update({ whatsapp: e164 }).eq("owner", uid).is("whatsapp", null);
  if (p1.error || p2.error) console.error("contact defaults:", p1.error?.message, p2.error?.message);
  const prof = await admin.from("profiles").select("name").eq("id", uid).maybeSingle();

  return json(200, {
    token_hash: link.data.properties.hashed_token,
    is_new: isNew,
    needs_name: !(prof.data?.name ?? "").trim(),
  });
});
