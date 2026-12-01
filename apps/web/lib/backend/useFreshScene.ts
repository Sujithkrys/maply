"use client";
import { useEffect, useState } from "react";
import { isBackend } from "@/lib/supabase/env";
import { useApp } from "@/lib/store";
import { fetchScene } from "./api";

/**
 * Studio open: re-read this unit's scene from Supabase (another device may have edited it)
 * before the editor mounts with it. The newer of server and cache wins. Mock mode: ready at once.
 */
export function useFreshScene(unitId: string): boolean {
  const signedIn = useApp((s) => s.auth === "in");
  const [ready, setReady] = useState(!isBackend());
  useEffect(() => {
    if (!isBackend() || !signedIn) { setReady(true); return; }
    let live = true;
    setReady(false);
    fetchScene(unitId)
      .then((doc) => {
        if (!live || !doc) return;
        const cur = useApp.getState().scenes[unitId];
        if (!cur || doc.updatedAt >= cur.updatedAt) useApp.setState((s) => ({ scenes: { ...s.scenes, [unitId]: doc } }));
      })
      .catch((e: unknown) => console.warn("[maply] scene load failed:", e instanceof Error ? e.message : e))
      .finally(() => { if (live) setReady(true); });
    return () => { live = false; };
  }, [unitId, signedIn]);
  return ready;
}
