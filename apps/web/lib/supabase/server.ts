import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { isBackend, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./env";

/**
 * Supabase client for Route Handlers, Server Actions and Server Components. It acts as the
 * signed-in user (JWT from the auth cookies) with the publishable key, so Row Level Security
 * applies exactly as in the browser; there is no secret key anywhere in this app.
 * Returns null in mock mode.
 *
 * Server Components cannot write cookies; a refreshed session is then written by the browser
 * client instead, which is why setAll swallows that error.
 */
export async function getServerSupabase(): Promise<SupabaseClient<Database> | null> {
  if (!isBackend()) return null;
  const store = await cookies();
  return createServerClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          /* called from a Server Component: read-only cookies */
        }
      },
    },
  });
}
