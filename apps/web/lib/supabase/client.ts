"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { isBackend, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./env";

export type Supa = SupabaseClient<Database>;

let client: Supa | null = null;

/**
 * Browser Supabase client (session in cookies via @supabase/ssr, auto refresh, PKCE).
 * Returns null in mock mode, so callers must branch on isBackend() / null.
 */
export function getSupabase(): Supa | null {
  if (!isBackend() || typeof window === "undefined") return null;
  if (!client) client = createBrowserClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  return client;
}

/** Same as getSupabase() but throws in mock mode (use only behind an isBackend() check). */
export function supa(): Supa {
  const c = getSupabase();
  if (!c) throw new Error("Supabase is not configured (mock mode)");
  return c;
}
