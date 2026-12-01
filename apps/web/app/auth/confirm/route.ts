import type { EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { safeNext } from "@/components/auth/validate";
import { getServerSupabase } from "@/lib/supabase/server";

/**
 * Email links (confirm sign-up, password reset, email change) land here as
 *   /auth/confirm?token_hash=<hash>&type=<signup|recovery|email|email_change|invite|magiclink>&next=<path>
 * and are verified on the server with verifyOtp(), which sets the session cookies. Unlike the
 * default PKCE ?code= links, this works on ANY device: the broker can ask for a reset on a
 * laptop and open the email on a phone. Needs the Supabase email templates to link here
 * (README, "Auth dashboard settings").
 */
const TYPES: EmailOtpType[] = ["signup", "recovery", "email", "email_change", "invite", "magiclink"];

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const tokenHash = q.get("token_hash");
  const type = q.get("type") as EmailOtpType | null;
  const origin = req.nextUrl.origin;
  const sb = await getServerSupabase();

  if (!sb || !tokenHash || !/^[A-Za-z0-9_-]{8,200}$/.test(tokenHash) || !type || !TYPES.includes(type)) {
    redirect("/signin?link=invalid");
  }
  const { error } = await sb.auth.verifyOtp({ type, token_hash: tokenHash });
  if (error) redirect("/signin?link=invalid");

  if (type === "recovery") redirect("/signin?reset=1");
  // sign-up confirmations show the dashboard's welcome banner (30 free credits)
  redirect(safeNext(q.get("next"), type === "signup" ? "/app?welcome=1" : "/app", origin));
}
