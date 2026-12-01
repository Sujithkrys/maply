"use client";
import { create } from "zustand";
import { persist, type PersistOptions } from "zustand/middleware";
import { useEffect, useState } from "react";
import type { Locale } from "@/lib/i18n";
import type { SceneDoc } from "@/lib/scene/types";
import { CREDIT_PACKS, type PackId, type ServiceId } from "@/lib/services";
import { MOCK_BROKER } from "@/lib/mock";
import { isBackend } from "@/lib/supabase/env";
import { getSupabase } from "@/lib/supabase/client";
import * as api from "@/lib/backend/api";
import { toastError } from "@/lib/toast";

/**
 * App state + UI cache.
 *
 * Mock mode (no Supabase env, lib/supabase/env.ts): everything lives in localStorage under
 * "maply-mock-v1", exactly like the pilot.
 *
 * Backend mode: Supabase is the source of truth for the signed-in broker. This store is the UI
 * cache: actions update it optimistically and write through to Supabase (debounced for typing),
 * rolling back with a toast when the server refuses. Only device preferences (locale, theme,
 * onboarded, shortlist, compare) persist locally, under "maply-v1"; account data is never kept
 * in localStorage, so a shared phone does not leak one broker's clients to the next.
 * Mock projects/units (lib/mock.ts) stay mock in both modes.
 */
export interface User { name: string; email: string; phone?: string; agency: string; reraAgentNo?: string }
export interface LedgerEntry { id: string; ts: number; delta: number; reason: string }
export interface Output { id: string; unitId: string; service: ServiceId; createdAt: number; credits: number }
/** Broker branding applied to every output (set once in /app/settings). logoPath = object name in the public brand bucket (backend only). */
export interface Branding { color: string; photo?: string; logoText?: string; logoPath?: string; whatsapp?: string; reraExpiry?: string; outputLocale: Locale; showDeveloperName: boolean }
export interface LinkView { ts: number; seconds: number; sections: string[] }
/** A client-facing share link ("Unit Room"): /s/<token>. Mock: views in this browser only. Backend: share_links + link_views. */
export interface ShareLink { token: string; unitIds: string[]; clientName: string; clientLocale: Locale; createdAt: number; views: LinkView[]; note?: string }
/** backend auth phase: "loading" until the first session check (and account load) finishes */
export type AuthPhase = "loading" | "in" | "out";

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
  /** when locale/theme/onboarding were last chosen on THIS device (ms); newer than the profile = push, else pull */
  prefsAt: number;
  /** backend only (mock mode keeps "out" and uses `user`) */
  auth: AuthPhase;
  uid: string | null;

  /** mock auth only; backend auth goes through components/auth (Supabase) + BackendSync */
  signIn: (email: string) => void;
  signUp: (u: Partial<User> & { email: string; name: string }) => void;
  /** everywhere = also end the sessions on the broker's other devices (Settings) */
  signOut: (opts?: { everywhere?: boolean }) => Promise<void>;
  setLocale: (l: Locale) => void;
  setTheme: (t: "light" | "dark") => void;
  /** resolves false if the balance is short (or the server refused); never goes negative */
  spend: (amount: number, reason: string) => Promise<boolean>;
  /** mock only: refunds are server-side (service_role) in backend mode */
  refund: (amount: number, reason: string) => void;
  /** resolves false when the (mock) purchase was refused */
  buyPack: (id: PackId) => Promise<boolean>;
  addOutput: (o: Omit<Output, "id" | "createdAt">) => Output;
  saveScene: (unitId: string, doc: SceneDoc) => void;
  toggleShortlist: (unitId: string, defaults: string[]) => void;
  setBranding: (b: Partial<Branding>) => void;
  /** resolves null when the server refused (backend) */
  createLink: (l: Omit<ShareLink, "token" | "createdAt" | "views">) => Promise<ShareLink | null>;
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

  /** backend: re-read links + views / balance + ledger from Supabase (no-ops in mock mode) */
  refreshLinks: () => Promise<void>;
  refreshCredits: () => Promise<void>;
  /** backend: replace the cache with a freshly loaded account (BackendSync) */
  applyAccount: (a: api.Account) => void;
  /** backend: signed out, drop every account slice from memory */
  resetAccount: () => void;
}

const uid = () => Math.random().toString(36).slice(2, 10);
const FREE_CREDITS = 30;
const BACKEND = isBackend();

/** Branding of the mock pilot broker (also used by the static demo links in backend mode). */
export const MOCK_SEED_BRANDING: Branding = { color: "#0F766E", logoText: "RR", whatsapp: "+91 98480 12345", reraExpiry: "2029-03-31", outputLocale: "te", showDeveloperName: false };

/**
 * Demo client links. Mock mode: part of the seeded store. Backend mode: served as STATIC demo
 * fallbacks by the Unit Room (no database rows, no demo account, views not recorded); real
 * tokens are 12 server-generated chars, so these 6-char tokens can never collide.
 */
export const DEMO_LINKS: ShareLink[] = [
  { token: "k7p2m9", unitIds: ["sunrise-meadows:42"], clientName: "Suresh (Dubai)", clientLocale: "te", createdAt: Date.UTC(2026, 10, 25, 9), views: [
    { ts: Date.UTC(2026, 10, 25, 14, 10), seconds: 96, sections: ["layout", "facing", "map"] },
    { ts: Date.UTC(2026, 10, 26, 18, 2), seconds: 212, sections: ["layout", "3d", "cost"] },
  ] },
  { token: "q4w8z1", unitIds: ["kokapet-heights:1201", "kokapet-heights:1503"], clientName: "Anitha & family", clientLocale: "en", createdAt: Date.UTC(2026, 10, 26, 11), views: [] },
];

const MOCK_DATA = {
  credits: 412,
  ledger: [
    { id: "seed1", ts: Date.UTC(2026, 10, 20), delta: 550, reason: "pack:broker" },
    { id: "seed2", ts: Date.UTC(2026, 10, 21), delta: -20, reason: "service:layout" },
    { id: "seed3", ts: Date.UTC(2026, 10, 22), delta: -50, reason: "service:studio3d" },
    { id: "seed4", ts: Date.UTC(2026, 10, 24), delta: -10, reason: "service:onepager" },
    { id: "seed5", ts: Date.UTC(2026, 10, 25), delta: -40, reason: "service:interior3d" },
    { id: "seed6", ts: Date.UTC(2026, 10, 26), delta: -18, reason: "service:mixed" },
  ] as LedgerEntry[],
  outputs: [
    { id: "o1", unitId: "sunrise-meadows:42", service: "layout", createdAt: Date.UTC(2026, 10, 21, 6), credits: 20 },
    { id: "o2", unitId: "sunrise-meadows:42", service: "studio3d", createdAt: Date.UTC(2026, 10, 22, 9), credits: 50 },
    { id: "o3", unitId: "kokapet-heights:1201", service: "onepager", createdAt: Date.UTC(2026, 10, 24, 11), credits: 10 },
    { id: "o4", unitId: "kokapet-heights:1201", service: "interior3d", createdAt: Date.UTC(2026, 10, 25, 7), credits: 40 },
    { id: "o5", unitId: "aranya-greens:14", service: "map", createdAt: Date.UTC(2026, 10, 26, 8), credits: 10 },
  ] as Output[],
  branding: MOCK_SEED_BRANDING,
  links: DEMO_LINKS,
};

const EMPTY_ACCOUNT = {
  user: null as User | null,
  uid: null as string | null,
  credits: 0,
  ledger: [] as LedgerEntry[],
  outputs: [] as Output[],
  scenes: {} as Record<string, SceneDoc>,
  branding: { ...api.DEFAULT_BRANDING } as Branding,
  links: [] as ShareLink[],
};

/* ---------------------------------------------------------------------------------------- */
/* backend write-through helpers                                                             */
/* ---------------------------------------------------------------------------------------- */

/** pending debounced writes, keyed ("profile", "prefs", "branding", "scene:<unit>") */
const pending = new Map<string, { timer: ReturnType<typeof setTimeout>; run: () => Promise<unknown> }>();

/** Postgres 54000 = a per-account quota trigger refused the insert (supabase/migrations: quotas) */
const isLimit = (e: unknown) => !!e && typeof e === "object" && (e as { code?: string }).code === "54000";

function runWrite(key: string, run: () => Promise<unknown>): Promise<unknown> {
  pending.delete(key);
  return run().catch((e: unknown) => {
    console.warn(`[maply] save failed (${key}):`, e instanceof Error ? e.message : e);
    toastError(isLimit(e) ? "toast.limit" : "toast.saveFail");
  });
}

/** debounce a write; the latest call wins and reads fresh state when it fires */
function later(key: string, ms: number, run: () => Promise<unknown>) {
  const prev = pending.get(key);
  if (prev) clearTimeout(prev.timer);
  pending.set(key, { timer: setTimeout(() => runWrite(key, run), ms), run });
}

/** write everything still waiting (tab hidden / closing, sign-out) */
export function flushPendingWrites(): Promise<unknown> {
  const runs = [...pending].map(([key, p]) => { clearTimeout(p.timer); return runWrite(key, p.run); });
  return Promise.allSettled(runs);
}

type Persisted = Pick<AppState, "locale" | "theme" | "onboarded" | "prefsAt" | "shortlist" | "compareIds">;

const persistOptions: PersistOptions<AppState, Partial<AppState>> = BACKEND
  ? {
      name: "maply-v1",
      version: 1,
      partialize: (s): Persisted => ({ locale: s.locale, theme: s.theme, onboarded: s.onboarded, prefsAt: s.prefsAt, shortlist: s.shortlist, compareIds: s.compareIds }),
      merge: (persisted, current) => ({ ...current, ...(persisted as Partial<Persisted>) }),
    }
  : { name: "maply-mock-v1", version: 2, migrate: (p) => p as AppState, merge: (persisted, current) => ({ ...current, ...(persisted as Partial<AppState>) }) };

export const useApp = create<AppState>()(
  persist(
    (set, get) => {
      /** signed-in uid in backend mode, else null (writes are skipped) */
      const me = () => (BACKEND && get().auth === "in" ? get().uid : null);

      const saveProfile = (keys: "profile" | "prefs") => {
        const id = me();
        if (!id) return;
        if (keys === "profile") {
          later("profile", 700, () => { const u = get().user; return u ? api.updateProfile(id, api.profilePatchFromUser(u)) : Promise.resolve(); });
        } else {
          later("prefs", 400, () => api.updateProfile(id, { locale: get().locale, theme: get().theme, onboarded: get().onboarded }));
        }
      };

      return {
        ...(BACKEND ? EMPTY_ACCOUNT : { user: null, uid: null, scenes: {}, ...MOCK_DATA }),
        locale: "en",
        theme: "light",
        shortlist: null,
        onboarded: false,
        prefsAt: 0,
        auth: BACKEND ? "loading" : "out",

        signIn: (email) => set({ user: { ...MOCK_BROKER, email } }),
        signUp: (u) => set((s) => ({
          user: { agency: u.agency ?? "", ...u },
          credits: s.credits + FREE_CREDITS,
          ledger: [{ id: uid(), ts: Date.now(), delta: FREE_CREDITS, reason: "grant:signup" }, ...s.ledger],
        })),
        signOut: async (opts) => {
          if (!BACKEND) { set({ user: null }); return; }
          // send unsaved edits with the current session first, then end it. Default scope is
          // "local": only this device signs out (supabase-js defaults to "global", which would
          // revoke the broker's phone too and drop its unsaved edits at the next refresh).
          const flushed = flushPendingWrites();
          const sb = getSupabase();
          get().resetAccount();
          await flushed
            .then(() => sb?.auth.signOut({ scope: opts?.everywhere ? "global" : "local" }))
            .catch(() => { /* offline: the local session is cleared anyway */ });
        },
        setLocale: (locale) => { set({ locale, prefsAt: Date.now() }); saveProfile("prefs"); },
        setTheme: (theme) => { set({ theme, prefsAt: Date.now() }); saveProfile("prefs"); },

        spend: async (amount, reason) => {
          if (!BACKEND) {
            if (get().credits < amount) return false;
            set((s) => ({ credits: s.credits - amount, ledger: [{ id: uid(), ts: Date.now(), delta: -amount, reason }, ...s.ledger] }));
            return true;
          }
          if (!me() || get().credits < amount) return false;
          const tmp = `tmp-${uid()}`;
          set((s) => ({ credits: s.credits - amount, ledger: [{ id: tmp, ts: Date.now(), delta: -amount, reason }, ...s.ledger] }));
          try {
            const r = await api.spendCredits(amount, reason);
            if (r.ok) {
              set((s) => ({ credits: r.balance, ledger: s.ledger.map((e) => (e.id === tmp ? { ...e, id: r.entryId } : e)) }));
              return true;
            }
            set((s) => ({ credits: r.balance, ledger: s.ledger.filter((e) => e.id !== tmp) }));
            return false;
          } catch (e) {
            console.warn("[maply] spend failed:", e instanceof Error ? e.message : e);
            set((s) => ({ credits: s.credits + amount, ledger: s.ledger.filter((e2) => e2.id !== tmp) }));
            toastError("toast.spendFail");
            return false;
          }
        },
        refund: (amount, reason) => {
          if (BACKEND) return; // refund_credits is service_role only (server routes, later)
          set((s) => ({ credits: s.credits + amount, ledger: [{ id: uid(), ts: Date.now(), delta: amount, reason: `refund:${reason}` }, ...s.ledger] }));
        },
        buyPack: async (id) => {
          const p = CREDIT_PACKS.find((x) => x.id === id)!;
          if (!BACKEND) {
            set((s) => ({ credits: s.credits + p.credits, ledger: [{ id: uid(), ts: Date.now(), delta: p.credits, reason: `pack:${id}` }, ...s.ledger] }));
            return true;
          }
          if (!me()) return false;
          try {
            const r = await api.testGrant(p.credits, id);
            if (!r.ok) return false; // not an allowlisted test account: payments are not live yet
            await get().refreshCredits();
            return true;
          } catch {
            return false;
          }
        },
        addOutput: (o) => {
          const out: Output = { ...o, id: BACKEND ? `tmp-${uid()}` : uid(), createdAt: Date.now() };
          set((s) => ({ outputs: [out, ...s.outputs] }));
          if (me()) {
            api.insertOutput(o)
              .then((row) => set((s) => ({ outputs: s.outputs.map((x) => (x.id === out.id ? row : x)) })))
              .catch((e: unknown) => { set((s) => ({ outputs: s.outputs.filter((x) => x.id !== out.id) })); toastError(isLimit(e) ? "toast.limit" : "toast.saveFail"); });
          }
          return out;
        },
        saveScene: (unitId, doc) => {
          set((s) => ({ scenes: { ...s.scenes, [unitId]: { ...doc, updatedAt: Date.now() } } }));
          const id = me();
          if (id) later(`scene:${unitId}`, 1200, () => { const d = get().scenes[unitId]; return d ? api.upsertScene(id, unitId, d) : Promise.resolve(); });
        },
        setBranding: (b) => {
          set((s) => ({ branding: { ...s.branding, ...b } }));
          const id = me();
          if (id) later("branding", 700, () => api.saveBranding(id, get().branding));
        },
        createLink: async (l) => {
          if (!BACKEND) {
            const link: ShareLink = { ...l, token: uid().slice(0, 6), createdAt: Date.now(), views: [] };
            set((s) => ({ links: [link, ...s.links] }));
            return link;
          }
          if (!me()) return null;
          try {
            const link = await api.insertLink(l);
            set((s) => ({ links: [link, ...s.links.filter((x) => x.token !== link.token)] }));
            return link;
          } catch (e) {
            console.warn("[maply] create link failed:", e instanceof Error ? e.message : e);
            toastError(isLimit(e) ? "toast.limit" : "toast.linkFail");
            return null;
          }
        },
        recordView: (token, v) => set((s) => ({ links: s.links.map((x) => (x.token === token ? { ...x, views: [...x.views, v] } : x)) })),
        deleteLink: (token) => {
          const before = get().links;
          set((s) => ({ links: s.links.filter((x) => x.token !== token) }));
          if (me()) api.deleteLink(token).catch(() => { set({ links: before }); toastError("toast.deleteFail"); });
        },
        setOnboarded: (onboarded) => { set({ onboarded, prefsAt: Date.now() }); saveProfile("prefs"); },
        updateUser: (u) => {
          set((s) => (s.user ? { user: { ...s.user, ...u } } : {}));
          saveProfile("profile");
        },
        updateView: (token, ts, v) => set((s) => ({
          links: s.links.map((x) => (x.token === token ? { ...x, views: x.views.map((w) => (w.ts === ts ? { ...w, ...v } : w)) } : x)),
        })),
        compareIds: ["kokapet-heights:1201", "kokapet-heights:1503", "lake-view:704"],
        setCompare: (ids) => set({ compareIds: ids.slice(0, 4) }),
        toggleShortlist: (unitId, defaults) => set((s) => {
          const cur = s.shortlist ?? defaults;
          return { shortlist: cur.includes(unitId) ? cur.filter((x) => x !== unitId) : [...cur, unitId] };
        }),

        refreshLinks: async () => {
          if (!me()) return;
          try { set({ links: await api.fetchLinks() }); } catch { toastError("toast.loadFail"); }
        },
        refreshCredits: async () => {
          if (!me()) return;
          try { set(await api.fetchLedger()); } catch { toastError("toast.loadFail"); }
        },
        applyAccount: (a) => {
          const s = get();
          const p = a.profile;
          // pull the profile's prefs when it finished onboarding and was saved after this device
          // last chose a language/theme (e.g. a new device); push this device's choices when
          // they are newer (chosen on /signin or /onboarding just now) or the profile is new
          const deviceNewer = s.prefsAt > 0 && (!p?.updatedAt || s.prefsAt > p.updatedAt);
          const fromProfile = !!p && (p.onboarded || s.prefsAt === 0) && !deviceNewer;
          const onboarded = !!p?.onboarded || s.onboarded;
          set({
            auth: "in",
            uid: a.uid,
            user: a.user,
            branding: a.branding,
            credits: a.credits,
            ledger: a.ledger,
            outputs: a.outputs,
            scenes: a.scenes,
            links: a.links,
            locale: fromProfile ? p!.locale : s.locale,
            theme: fromProfile ? p!.theme : s.theme,
            onboarded,
          });
          if (p && (onboarded !== p.onboarded || (!fromProfile && (p.locale !== s.locale || p.theme !== s.theme)))) saveProfile("prefs");
        },
        resetAccount: () => {
          for (const p of pending.values()) clearTimeout(p.timer);
          pending.clear();
          set({ ...EMPTY_ACCOUNT, branding: { ...api.DEFAULT_BRANDING }, auth: "out" });
        },
      };
    },
    persistOptions,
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

/**
 * true once we know who is signed in: mock mode = hydrated; backend mode = hydrated and the
 * first session check + account load finished (so guards never redirect a signed-in broker).
 */
export function useSessionReady() {
  const hydrated = useHydrated();
  const auth = useApp((s) => s.auth);
  return hydrated && (!BACKEND || auth !== "loading");
}
