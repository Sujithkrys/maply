"use client";
import { useEffect, useState } from "react";
import { isBackend } from "@/lib/supabase/env";
import { signedUrl } from "./api";

const cache = new Map<string, { url: string; until: number }>();
const TTL = 3600;

/** Signed URL for one of the broker's own private uploads/ objects; null while loading or in mock mode. */
export function useSignedUrl(path: string | undefined | null): string | null {
  const hit = path ? cache.get(path) : undefined;
  const [url, setUrl] = useState<string | null>(hit && hit.until > Date.now() ? hit.url : null);
  useEffect(() => {
    if (!isBackend() || !path) { setUrl(null); return; }
    const c = cache.get(path);
    if (c && c.until > Date.now()) { setUrl(c.url); return; }
    let live = true;
    void signedUrl(path, TTL).then((u) => {
      if (!u) return;
      cache.set(path, { url: u, until: Date.now() + (TTL - 120) * 1000 });
      if (live) setUrl(u);
    });
    return () => { live = false; };
  }, [path]);
  return path ? url : null;
}
