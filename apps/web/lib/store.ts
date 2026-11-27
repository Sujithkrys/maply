"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useEffect, useState } from "react";
import type { Locale } from "@/lib/i18n";
import type { SceneDoc } from "@/lib/scene/types";
import { CREDIT_PACKS, type PackId, type ServiceId } from "@/lib/services";
import { MOCK_BROKER } from "@/lib/mock";

/**
 * Client-side mock backend (localStorage). Replace with real APIs later:
 *  - auth  -> real auth provider
 *  - credits/ledger -> double-entry ledger with holds (docs/research §7.3)
 *  - outputs/scenes -> database + object storage
 */
export interface User { name: string; email: string; phone?: string; agency: string; reraAgentNo?: string }
export interface LedgerEntry { id: string; ts: number; delta: number; reason: string }
export interface Output { id: string; unitId: string; service: ServiceId; createdAt: number; credits: number }
/** Broker branding applied to every output (set once in /app/settings). */
export interface Branding { color: string; photo?: string; logoText?: string; whatsapp?: string; reraExpiry?: string; outputLocale: Locale; showDeveloperName: boolean }
export interface LinkView { ts: number; seconds: number; sections: string[] }
/** A client-facing share link ("Unit Room"): /s/<token>. View tracking is mock (same browser). */
export interface ShareLink { token: string; unitIds: string[]; clientName: string; clientLocale: Locale; createdAt: number; views: LinkView[]; note?: string }

interface AppState {
  user: User | null;
  locale: Locale;
  theme: "light" | "dark";
  credits: number;
  ledger: LedgerEntry[];
  outputs: Output[];
  scenes: Record<string, SceneDoc>;
  shortlist: string[] | null; // null = use MY_UNIT_IDS default
  branding: Branding;
  links: ShareLink[];
  /** set true after the first-run language screen */
  onboarded: boolean;

  signIn: (email: string) => void;
  signUp: (u: Partial<User> & { email: string; name: string }) => void;
  signOut: () => void;
  setLocale: (l: Locale) => void;
  setTheme: (t: "light" | "dark") => void;
  /** returns false if balance is short; never goes negative */
  spend: (amount: number, reason: string) => boolean;
  refund: (amount: number, reason: string) => void;
  buyPack: (id: PackId) => void;
  addOutput: (o: Omit<Output, "id" | "createdAt">) => Output;
  saveScene: (unitId: string, doc: SceneDoc) => void;
  toggleShortlist: (unitId: string, defaults: string[]) => void;
  setBranding: (b: Partial<Branding>) => void;
  createLink: (l: Omit<ShareLink, "token" | "createdAt" | "views">) => ShareLink;
  recordView: (token: string, v: LinkView) => void;
  deleteLink: (token: string) => void;
  setOnboarded: (v: boolean) => void;
  /** update the signed-in broker's profile (Settings) */
  updateUser: (u: Partial<User>) => void;
  /** replace the view recorded at `ts` (Unit Room updates seconds/sections on unload) */
  updateView: (token: string, ts: number, v: Partial<LinkView>) => void;
  /** units chosen for the deal sheet (/app/compare), max 4 */
  compareIds: string[];
  setCompare: (ids: string[]) => void;
}

const uid = () => Math.random().toString(36).slice(2, 10);
const FREE_CREDITS = 30;

export const useApp = create<AppState>()(
  persist(
    (set, get) => ({
      user: null,
      locale: "en",
      theme: "light",
      credits: 412,
      ledger: [
        { id: "seed1", ts: Date.UTC(2026, 10, 20), delta: 550, reason: "pack:broker" },
        { id: "seed2", ts: Date.UTC(2026, 10, 21), delta: -20, reason: "service:layout" },
        { id: "seed3", ts: Date.UTC(2026, 10, 22), delta: -50, reason: "service:studio3d" },
        { id: "seed4", ts: Date.UTC(2026, 10, 24), delta: -10, reason: "service:onepager" },
        { id: "seed5", ts: Date.UTC(2026, 10, 25), delta: -40, reason: "service:interior3d" },
        { id: "seed6", ts: Date.UTC(2026, 10, 26), delta: -18, reason: "service:mixed" },
      ],
      outputs: [
        { id: "o1", unitId: "sunrise-meadows:42", service: "layout", createdAt: Date.UTC(2026, 10, 21, 6), credits: 20 },
        { id: "o2", unitId: "sunrise-meadows:42", service: "studio3d", createdAt: Date.UTC(2026, 10, 22, 9), credits: 50 },
        { id: "o3", unitId: "kokapet-heights:1201", service: "onepager", createdAt: Date.UTC(2026, 10, 24, 11), credits: 10 },
        { id: "o4", unitId: "kokapet-heights:1201", service: "interior3d", createdAt: Date.UTC(2026, 10, 25, 7), credits: 40 },
        { id: "o5", unitId: "aranya-greens:14", service: "map", createdAt: Date.UTC(2026, 10, 26, 8), credits: 10 },
      ],
      scenes: {},
      shortlist: null,
      branding: { color: "#0F766E", logoText: "RR", whatsapp: "+91 98480 12345", reraExpiry: "2029-03-31", outputLocale: "te", showDeveloperName: false },
      links: [
        { token: "k7p2m9", unitIds: ["sunrise-meadows:42"], clientName: "Suresh (Dubai)", clientLocale: "te", createdAt: Date.UTC(2026, 10, 25, 9), views: [
          { ts: Date.UTC(2026, 10, 25, 14, 10), seconds: 96, sections: ["layout", "facing", "map"] },
          { ts: Date.UTC(2026, 10, 26, 18, 2), seconds: 212, sections: ["layout", "3d", "cost"] },
        ] },
        { token: "q4w8z1", unitIds: ["kokapet-heights:1201", "kokapet-heights:1503"], clientName: "Anitha & family", clientLocale: "en", createdAt: Date.UTC(2026, 10, 26, 11), views: [] },
      ],
      onboarded: false,

      signIn: (email) => set({ user: { ...MOCK_BROKER, email } }),
      signUp: (u) => set((s) => ({
        user: { agency: u.agency ?? "", ...u },
        credits: s.credits + FREE_CREDITS,
        ledger: [{ id: uid(), ts: Date.now(), delta: FREE_CREDITS, reason: "grant:signup" }, ...s.ledger],
      })),
      signOut: () => set({ user: null }),
      setLocale: (locale) => set({ locale }),
      setTheme: (theme) => set({ theme }),
      spend: (amount, reason) => {
        if (get().credits < amount) return false;
        set((s) => ({ credits: s.credits - amount, ledger: [{ id: uid(), ts: Date.now(), delta: -amount, reason }, ...s.ledger] }));
        return true;
      },
      refund: (amount, reason) => set((s) => ({ credits: s.credits + amount, ledger: [{ id: uid(), ts: Date.now(), delta: amount, reason: `refund:${reason}` }, ...s.ledger] })),
      buyPack: (id) => {
        const p = CREDIT_PACKS.find((x) => x.id === id)!;
        set((s) => ({ credits: s.credits + p.credits, ledger: [{ id: uid(), ts: Date.now(), delta: p.credits, reason: `pack:${id}` }, ...s.ledger] }));
      },
      addOutput: (o) => {
        const out: Output = { ...o, id: uid(), createdAt: Date.now() };
        set((s) => ({ outputs: [out, ...s.outputs] }));
        return out;
      },
      saveScene: (unitId, doc) => set((s) => ({ scenes: { ...s.scenes, [unitId]: { ...doc, updatedAt: Date.now() } } })),
      setBranding: (b) => set((s) => ({ branding: { ...s.branding, ...b } })),
      createLink: (l) => {
        const link: ShareLink = { ...l, token: uid().slice(0, 6), createdAt: Date.now(), views: [] };
        set((s) => ({ links: [link, ...s.links] }));
        return link;
      },
      recordView: (token, v) => set((s) => ({ links: s.links.map((x) => (x.token === token ? { ...x, views: [...x.views, v] } : x)) })),
      deleteLink: (token) => set((s) => ({ links: s.links.filter((x) => x.token !== token) })),
      setOnboarded: (onboarded) => set({ onboarded }),
      updateUser: (u) => set((s) => (s.user ? { user: { ...s.user, ...u } } : {})),
      updateView: (token, ts, v) => set((s) => ({
        links: s.links.map((x) => (x.token === token ? { ...x, views: x.views.map((w) => (w.ts === ts ? { ...w, ...v } : w)) } : x)),
      })),
      compareIds: ["kokapet-heights:1201", "kokapet-heights:1503", "lake-view:704"],
      setCompare: (ids) => set({ compareIds: ids.slice(0, 4) }),
      toggleShortlist: (unitId, defaults) => set((s) => {
        const cur = s.shortlist ?? defaults;
        return { shortlist: cur.includes(unitId) ? cur.filter((x) => x !== unitId) : [...cur, unitId] };
      }),
    }),
    { name: "maply-mock-v1", version: 2, migrate: (p) => p as AppState, merge: (persisted, current) => ({ ...current, ...(persisted as Partial<AppState>) }) },
  ),
);

/** true after the persisted store has rehydrated on the client (avoid SSR mismatches) */
export function useHydrated() {
  const [h, setH] = useState(false);
  useEffect(() => {
    if (useApp.persist.hasHydrated()) setH(true);
    return useApp.persist.onFinishHydration(() => setH(true));
  }, []);
  return h;
}
