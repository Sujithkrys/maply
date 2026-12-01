"use client";
import { useEffect } from "react";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
import { fetchAccount } from "@/lib/backend/api";
import { getSupabase } from "@/lib/supabase/client";
import { visibleEmail } from "@/lib/supabase/env";
import { flushPendingWrites, useApp } from "@/lib/store";
import { toastError } from "@/lib/toast";

let loadSeq = 0;

async function load(session: Session | null) {
  const st = useApp.getState();
  if (!session) {
    if (st.auth !== "out") st.resetAccount();
    return;
  }
  const seq = ++loadSeq;
  try {
    const account = await fetchAccount(session.user);
    if (seq !== loadSeq) return; // a newer sign-in/out won the race
    useApp.getState().applyAccount(account);
  } catch (e) {
    if (seq !== loadSeq) return;
    console.warn("[maply] account load failed:", e instanceof Error ? e.message : e);
    toastError("toast.loadFail");
    // still let the broker in with what the session itself knows
    const meta = (session.user.user_metadata ?? {}) as Record<string, unknown>;
    useApp.setState({
      auth: "in",
      uid: session.user.id,
      user: {
        name: typeof meta.name === "string" ? meta.name : visibleEmail(session.user.email).split("@")[0],
        email: visibleEmail(session.user.email),
        agency: typeof meta.agency === "string" ? meta.agency : "",
      },
    });
  }
}

/**
 * Backend mode only (mounted by <Providers />): follows the Supabase session and keeps the
 * zustand cache in step with it. INITIAL_SESSION / SIGNED_IN / USER_UPDATED (re)load the
 * account, SIGNED_OUT clears it; token refreshes change nothing. Debounced edits are flushed
 * when the tab is hidden so closing the app right after typing still saves.
 */
export function BackendSync() {
  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;
    const { data } = sb.auth.onAuthStateChange((event: AuthChangeEvent, session: Session | null) => {
      if (event === "TOKEN_REFRESHED" || event === "MFA_CHALLENGE_VERIFIED") return;
      if (event === "SIGNED_IN" && session && useApp.getState().auth === "in" && useApp.getState().uid === session.user.id) return; // tab refocus
      // never await Supabase calls inside this callback (auth lock); defer instead
      setTimeout(() => void load(event === "SIGNED_OUT" ? null : session), 0);
    });
    const onHide = () => { if (document.visibilityState === "hidden") void flushPendingWrites(); };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onHide);
    return () => {
      data.subscription.unsubscribe();
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onHide);
    };
  }, []);
  return null;
}
