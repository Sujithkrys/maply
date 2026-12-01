"use client";
import { useEffect, useRef, useState } from "react";
import { useFmt } from "@/components/app/format";
import { useT } from "@/lib/i18n";
import { backend } from "@/lib/i18n/dict/backend";
import * as api from "@/lib/backend/api";
import type { SceneDoc } from "@/lib/scene/types";
import { DEMO_LINKS, MOCK_SEED_BRANDING, useApp, type Branding, type ShareLink } from "@/lib/store";
import { toastError, toastOk } from "@/lib/toast";
import s from "./backend.module.css";

const MOCK_KEY = "maply-mock-v1";
const decidedKey = (uid: string) => `maply-import:${uid}`;
/** browser-wide: once anyone imported or skipped here, nobody else signing in on it is offered the pilot data (shared office phone, DPDP) */
const BROWSER_KEY = "maply-import:browser";
const DEMO = new Set(DEMO_LINKS.map((l) => l.token));
const BRAND_KEYS = ["color", "photo", "logoText", "whatsapp", "reraExpiry", "outputLocale", "showDeveloperName"] as const;

interface Pilot { scenes: Record<string, SceneDoc>; links: ShareLink[]; branding: Branding | null }

/** What the offline pilot (mock mode) left in this browser, minus the seeded demo data. */
function readPilot(): Pilot | null {
  try {
    const raw = localStorage.getItem(MOCK_KEY);
    if (!raw) return null;
    const st = (JSON.parse(raw) as { state?: { scenes?: Record<string, SceneDoc>; links?: ShareLink[]; branding?: Branding } }).state ?? {};
    const scenes = st.scenes && typeof st.scenes === "object" ? st.scenes : {};
    const links = Array.isArray(st.links) ? st.links.filter((l) => l && !DEMO.has(l.token) && Array.isArray(l.unitIds) && l.unitIds.length && l.clientName) : [];
    const b = st.branding;
    const brandingChanged = !!b && BRAND_KEYS.some((k) => (b[k] ?? null) !== (MOCK_SEED_BRANDING[k] ?? null));
    const pilot = { scenes, links, branding: brandingChanged ? b! : null };
    return Object.keys(scenes).length || links.length || pilot.branding ? pilot : null;
  } catch {
    return null;
  }
}

/**
 * Backend mode, first sign-in on a browser that was used for the offline pilot: offer (never
 * force) a one-time import of its scenes, client links and branding, listing the client names
 * first. The first import or skip on this browser closes the offer for every account here
 * (a shared phone must not hand one broker's clients to the next); the pilot data itself is
 * left untouched. Pilot scenes older than the account's saved copy are skipped.
 */
export function ImportOffer() {
  const t = useT(backend);
  const { num } = useFmt();
  const uid = useApp((x) => x.uid);
  const [pilot, setPilot] = useState<Pilot | null>(null);
  const [busy, setBusy] = useState(false);
  /** pilot link tokens already created server-side, so a retry after a partial failure never duplicates them */
  const doneLinks = useRef(new Set<string>());

  useEffect(() => {
    if (!uid) return;
    try { if (localStorage.getItem(BROWSER_KEY) || localStorage.getItem(decidedKey(uid))) return; } catch { return; }
    setPilot(readPilot());
  }, [uid]);

  if (!uid || !pilot) return null;

  const decide = (v: "imported" | "skipped") => {
    try {
      localStorage.setItem(decidedKey(uid), v);
      localStorage.setItem(BROWSER_KEY, `${v}:${Date.now()}`);
    } catch { /* storage blocked: offer again next time */ }
    setPilot(null);
  };

  const run = async () => {
    setBusy(true);
    try {
      // never overwrite a newer copy already saved to the account (fetched fresh, not from cache)
      const newer = await Promise.all(Object.entries(pilot.scenes).map(async ([unitId, doc]) => {
        const server = await api.fetchScene(unitId);
        return !server || (doc.updatedAt ?? 0) > (server.updatedAt ?? 0) ? ([unitId, doc] as const) : null;
      }));
      const take = Object.fromEntries(newer.filter((x): x is readonly [string, SceneDoc] => !!x));
      const sceneJobs = Object.entries(take).map(([unitId, doc]) => api.upsertScene(uid, unitId, doc));
      const linkJobs = pilot.links.filter((l) => !doneLinks.current.has(l.token)).map((l) =>
        api.insertLink({ unitIds: l.unitIds, clientName: l.clientName, clientLocale: l.clientLocale, note: l.note }).then(() => { doneLinks.current.add(l.token); }));
      const results = await Promise.allSettled([...sceneJobs, ...linkJobs]);
      const failed = results.find((r): r is PromiseRejectedResult => r.status === "rejected");
      if (failed) throw failed.reason;
      const st = useApp.getState();
      useApp.setState({ scenes: { ...st.scenes, ...take } });
      if (pilot.branding) {
        const b = pilot.branding;
        st.setBranding({ color: b.color, photo: b.photo, logoText: b.logoText, whatsapp: b.whatsapp, reraExpiry: b.reraExpiry, outputLocale: b.outputLocale, showDeveloperName: b.showDeveloperName });
      }
      await st.refreshLinks();
      toastOk("toast.imported", { n: num(sceneJobs.length + pilot.links.length + (pilot.branding ? 1 : 0)) });
      decide("imported");
    } catch (e) {
      console.warn("[maply] import failed:", e instanceof Error ? e.message : e);
      toastError("toast.importFail");
      setBusy(false);
    }
  };

  return (
    <div className={s.offerWrap}><section className={`${s.offer} reveal`} aria-labelledby="import-title">
      <div>
        <b id="import-title">{t("import.title")}</b>
        <p>{t("import.body", { scenes: num(Object.keys(pilot.scenes).length), links: num(pilot.links.length) })}</p>
        {pilot.links.length > 0 && <small>{t("import.clients", { names: [...new Set(pilot.links.map((l) => l.clientName.trim()))].slice(0, 12).join(", ") })}</small>}
        {pilot.links.length > 0 && <small>{t("import.note")}</small>}
        <small>{t("import.device")}</small>
      </div>
      <div className={s.offerActions}>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => decide("skipped")} disabled={busy}>{t("import.later")}</button>
        <button type="button" className="btn btn-primary btn-sm" onClick={run} disabled={busy} aria-busy={busy}>{busy ? t("import.busy") : t("import.cta")}</button>
      </div>
    </section></div>
  );
}
