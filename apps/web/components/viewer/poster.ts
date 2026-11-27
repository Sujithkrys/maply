/** Poster cache for the client 3D section: memory first, then sessionStorage (data URLs). */
const mem = new Map<string, string>();
const PREFIX = "maply.poster:";

export function posterKey(unitId: string, updatedAt: number, finish: string | undefined, hour: number) {
  return `${unitId}|${updatedAt}|${finish ?? ""}|${hour}`;
}
export function getPoster(key: string): string | null {
  const m = mem.get(key);
  if (m) return m;
  try { const v = sessionStorage.getItem(PREFIX + key); if (v) { mem.set(key, v); return v; } } catch { /* storage blocked */ }
  return null;
}
export function setPoster(key: string, url: string) {
  mem.set(key, url);
  try {
    // keep only the latest few posters in the session (each is ~150-300 KB)
    const keys = Object.keys(sessionStorage).filter((k) => k.startsWith(PREFIX));
    if (keys.length >= 4) keys.slice(0, keys.length - 3).forEach((k) => sessionStorage.removeItem(k));
    sessionStorage.setItem(PREFIX + key, url);
  } catch { /* quota / blocked: memory cache still works */ }
}
