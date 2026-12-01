"use client";
/**
 * Typed Supabase data access for the broker app. Pure async functions: they never touch the
 * zustand store (lib/store.ts wires them in) and they throw on transport/RLS errors so callers
 * can roll back optimistic updates and toast. Only the publishable key + the user's JWT are
 * used; everything is enforced by RLS and the SECURITY DEFINER RPCs (supabase/migrations).
 */
import type { User as AuthUser } from "@supabase/supabase-js";
import { LOCALES, type Locale } from "@/lib/i18n";
import type { SceneDoc } from "@/lib/scene/types";
import type { PackId, ServiceId } from "@/lib/services";
import { supa } from "@/lib/supabase/client";
import type { Json, Tables } from "@/lib/supabase/database.types";
import { BRAND_BUCKET, isBackend, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, UPLOADS_BUCKET, visibleEmail } from "@/lib/supabase/env";
import type { Branding, LedgerEntry, LinkView, Output, ShareLink, User } from "@/lib/store";

export const asLocale = (x: string | null | undefined, fallback: Locale = "en"): Locale =>
  LOCALES.some((l) => l.code === x) ? (x as Locale) : fallback;

const ms = (iso: string) => Date.parse(iso);
const clip = (s: string | undefined | null, n: number) => (s ?? "").trim().slice(0, n);
const orNull = (s: string | undefined | null) => (s && s.trim() ? s.trim() : null);
/** profiles.phone / branding.whatsapp accept ^[+0-9 ()-]{0,20}$ */
const phoneish = (s: string | undefined | null) => {
  const v = (s ?? "").replace(/[^+0-9 ()-]/g, "").slice(0, 20).trim();
  return v ? v : null;
};

/** branding.logo_path: a bare object name in the public brand bucket ("<32 hex>.<ext>", no uid). */
const isLogoName = (x: string | undefined | null) => !!x && /^[0-9a-f]{32}\.(png|jpg|webp)$/.test(x);

/** Public URL of a logo in the brand bucket, or null (mock mode, none, or an old-style path). */
export function brandLogoUrl(name: string | undefined | null): string | null {
  if (!isBackend() || !isLogoName(name)) return null;
  return `${SUPABASE_URL.replace(/\/+$/, "")}/storage/v1/object/public/${BRAND_BUCKET}/${name}`;
}

export const DEFAULT_BRANDING: Branding = { color: "#0F766E", outputLocale: "en", showDeveloperName: false };

/* ------------------------------------------------------------------------------------------ */
/* mappers                                                                                    */
/* ------------------------------------------------------------------------------------------ */

type ProfileRow = Tables<"profiles">;
type BrandingRow = Tables<"branding">;
type LinkRow = Pick<Tables<"share_links">, "token" | "client_name" | "locale" | "unit_ids" | "note" | "created_at">;
type ViewRow = Pick<Tables<"link_views">, "token" | "ts" | "duration_ms" | "sections">;

export function toUser(p: ProfileRow | null, auth: AuthUser): User {
  const meta = (auth.user_metadata ?? {}) as Record<string, unknown>;
  const metaName = typeof meta.name === "string" ? meta.name : typeof meta.full_name === "string" ? meta.full_name : "";
  return {
    name: p?.name || metaName || visibleEmail(auth.email).split("@")[0] || "",
    email: visibleEmail(auth.email),
    agency: p?.agency ?? (typeof meta.agency === "string" ? meta.agency : ""),
    phone: p?.phone ?? undefined,
    reraAgentNo: p?.rera_agent_no ?? undefined,
  };
}

export function toBranding(b: BrandingRow | null): Branding {
  if (!b) return { ...DEFAULT_BRANDING };
  return {
    color: b.color,
    photo: b.photo ?? undefined,
    logoText: b.logo_text ?? undefined,
    logoPath: b.logo_path ?? undefined,
    whatsapp: b.whatsapp ?? undefined,
    reraExpiry: b.rera_expiry ?? undefined,
    outputLocale: asLocale(b.output_locale),
    showDeveloperName: b.show_developer_name,
  };
}

function brandingRow(uid: string, b: Branding) {
  return {
    owner: uid,
    color: /^#[0-9A-Fa-f]{6}$/.test(b.color) ? b.color : DEFAULT_BRANDING.color,
    photo: orNull(clip(b.photo, 3)),
    logo_text: orNull(clip(b.logoText, 6)),
    logo_path: isLogoName(b.logoPath) ? b.logoPath! : null,
    whatsapp: phoneish(b.whatsapp),
    rera_expiry: /^\d{4}-\d{2}-\d{2}$/.test(b.reraExpiry ?? "") ? b.reraExpiry! : null,
    output_locale: b.outputLocale,
    show_developer_name: b.showDeveloperName,
  };
}

const toLedger = (r: Pick<Tables<"credit_ledger">, "id" | "ts" | "delta" | "reason">): LedgerEntry => ({ id: String(r.id), ts: ms(r.ts), delta: r.delta, reason: r.reason });

const toOutput = (r: Pick<Tables<"outputs">, "id" | "unit_id" | "kind" | "created_at" | "credits">): Output => ({
  id: r.id, unitId: r.unit_id, service: r.kind as ServiceId, createdAt: ms(r.created_at), credits: r.credits,
});

const toView = (v: ViewRow): LinkView => ({ ts: ms(v.ts), seconds: Math.round(v.duration_ms / 1000), sections: v.sections ?? [] });

function toLinks(rows: LinkRow[], views: ViewRow[]): ShareLink[] {
  const byToken = new Map<string, LinkView[]>();
  for (const v of views) {
    const list = byToken.get(v.token) ?? [];
    list.push(toView(v));
    byToken.set(v.token, list);
  }
  return rows.map((r) => ({
    token: r.token,
    unitIds: r.unit_ids,
    clientName: r.client_name,
    clientLocale: asLocale(r.locale),
    createdAt: ms(r.created_at),
    note: r.note ?? undefined,
    views: (byToken.get(r.token) ?? []).sort((a, b) => a.ts - b.ts),
  }));
}

function check<T>(res: { data: T; error: { message: string; code?: string } | null }): T {
  if (res.error) throw Object.assign(new Error(res.error.message), { code: res.error.code });
  return res.data;
}

function one<R>(res: { data: R; error: { message: string; code?: string } | null }): NonNullable<R> {
  const d = check(res);
  if (d == null) throw new Error("no row returned");
  return d as NonNullable<R>;
}

/* ------------------------------------------------------------------------------------------ */
/* account load                                                                               */
/* ------------------------------------------------------------------------------------------ */

export interface Account {
  uid: string;
  user: User;
  profile: { locale: Locale; theme: "light" | "dark"; onboarded: boolean; updatedAt: number } | null;
  branding: Branding;
  credits: number;
  ledger: LedgerEntry[];
  outputs: Output[];
  scenes: Record<string, SceneDoc>;
  links: ShareLink[];
}

/** Everything the signed-in broker's UI cache needs, in one round of parallel requests. */
export async function fetchAccount(auth: AuthUser): Promise<Account> {
  const sb = supa();
  // idempotent: +30 once per account (refused for anonymous JWTs)
  await sb.rpc("grant_signup_credits").then((r) => { if (r.error) console.warn("grant_signup_credits:", r.error.message); });

  const [profile, branding, balance, ledger, outputs, scenes, links] = await Promise.all([
    sb.from("profiles").select("*").eq("id", auth.id).maybeSingle().then(check),
    sb.from("branding").select("*").eq("owner", auth.id).maybeSingle().then(check),
    sb.rpc("my_credit_balance").then(check),
    sb.from("credit_ledger").select("id, ts, delta, reason").order("ts", { ascending: false }).order("id", { ascending: false }).limit(200).then(check),
    sb.from("outputs").select("id, unit_id, kind, created_at, credits").order("created_at", { ascending: false }).limit(500).then(check),
    sb.from("scenes").select("unit_id, doc, updated_at").limit(500).then(check),
    fetchLinks(),
  ]);

  const sceneMap: Record<string, SceneDoc> = {};
  for (const s of scenes ?? []) sceneMap[s.unit_id] = { ...(s.doc as unknown as SceneDoc), updatedAt: ms(s.updated_at) };

  return {
    uid: auth.id,
    user: toUser(profile, auth),
    profile: profile ? { locale: asLocale(profile.locale), theme: profile.theme === "dark" ? "dark" : "light", onboarded: profile.onboarded, updatedAt: ms(profile.updated_at) } : null,
    branding: toBranding(branding),
    credits: balance ?? 0,
    ledger: (ledger ?? []).map(toLedger),
    outputs: (outputs ?? []).map(toOutput),
    scenes: sceneMap,
    links,
  };
}

/* ------------------------------------------------------------------------------------------ */
/* profile + branding                                                                         */
/* ------------------------------------------------------------------------------------------ */

export type ProfilePatch = Partial<Pick<ProfileRow, "name" | "agency" | "phone" | "rera_agent_no" | "locale" | "theme" | "onboarded">>;

export function profilePatchFromUser(u: Partial<User>): ProfilePatch {
  const p: ProfilePatch = {};
  if (u.name !== undefined) p.name = clip(u.name, 120);
  if (u.agency !== undefined) p.agency = clip(u.agency, 120);
  if (u.phone !== undefined) p.phone = phoneish(u.phone);
  if (u.reraAgentNo !== undefined) p.rera_agent_no = orNull(clip(u.reraAgentNo, 40));
  return p;
}

export async function updateProfile(uid: string, patch: ProfilePatch) {
  if (!Object.keys(patch).length) return;
  check(await supa().from("profiles").update(patch).eq("id", uid));
}

export async function saveBranding(uid: string, b: Branding) {
  check(await supa().from("branding").upsert(brandingRow(uid, b), { onConflict: "owner" }));
}

/* ------------------------------------------------------------------------------------------ */
/* credits                                                                                    */
/* ------------------------------------------------------------------------------------------ */

export type SpendResult = { ok: true; balance: number; entryId: string } | { ok: false; balance: number };

/** spend_credits checks the price against credit_prices server-side, so amount must match lib/services.ts. */
export async function spendCredits(amount: number, reason: string): Promise<SpendResult> {
  const r = check(await supa().rpc("spend_credits", { p_amount: amount, p_reason: reason })) as { ok: boolean; balance: number; entry_id?: number };
  return r.ok ? { ok: true, balance: r.balance, entryId: String(r.entry_id) } : { ok: false, balance: r.balance };
}

/** Mock "buy a pack": only allowlisted @maply.test accounts get credits; others resolve { ok: false }. */
export async function testGrant(amount: number, pack: PackId): Promise<{ ok: boolean; balance?: number }> {
  const r = check(await supa().rpc("test_grant_credits", { p_amount: amount, p_reason: `pack:${pack}` })) as { ok: boolean; balance?: number };
  return { ok: !!r.ok, balance: r.balance };
}

/** true for allowlisted test accounts only (the UI shows "payments not live" to everyone else). */
export async function canTestGrant(): Promise<boolean> {
  const { data, error } = await supa().rpc("can_test_grant");
  return !error && data === true;
}

export async function fetchLedger(): Promise<{ credits: number; ledger: LedgerEntry[] }> {
  const sb = supa();
  const [balance, ledger] = await Promise.all([
    sb.rpc("my_credit_balance").then(check),
    sb.from("credit_ledger").select("id, ts, delta, reason").order("ts", { ascending: false }).order("id", { ascending: false }).limit(200).then(check),
  ]);
  return { credits: balance ?? 0, ledger: (ledger ?? []).map(toLedger) };
}

/* ------------------------------------------------------------------------------------------ */
/* outputs + scenes                                                                           */
/* ------------------------------------------------------------------------------------------ */

/** credits is not sent: the database copies the price of the kind (credit_prices) itself. */
export async function insertOutput(o: { unitId: string; service: string }): Promise<Output> {
  const row = one(await supa().from("outputs").insert({ kind: o.service, unit_id: o.unitId }).select("id, unit_id, kind, created_at, credits").single());
  return toOutput(row);
}

export async function fetchScene(unitId: string): Promise<SceneDoc | null> {
  const row = check(await supa().from("scenes").select("doc, updated_at").eq("unit_id", unitId).maybeSingle());
  return row ? { ...(row.doc as unknown as SceneDoc), updatedAt: ms(row.updated_at) } : null;
}

export async function upsertScene(uid: string, unitId: string, doc: SceneDoc) {
  check(await supa().from("scenes").upsert({ owner: uid, unit_id: unitId, doc: doc as unknown as Json }, { onConflict: "owner,unit_id" }));
}

/* ------------------------------------------------------------------------------------------ */
/* share links + views                                                                        */
/* ------------------------------------------------------------------------------------------ */

export async function fetchLinks(): Promise<ShareLink[]> {
  const sb = supa();
  const [rows, views] = await Promise.all([
    sb.from("share_links").select("token, client_name, locale, unit_ids, note, created_at").eq("revoked", false).order("created_at", { ascending: false }).limit(200).then(check),
    sb.from("link_views").select("token, ts, duration_ms, sections").order("ts", { ascending: false }).limit(2000).then(check),
  ]);
  return toLinks(rows ?? [], views ?? []);
}

/** The token is generated by the database (12 url-safe chars); clients cannot choose it. */
export async function insertLink(l: { unitIds: string[]; clientName: string; clientLocale: Locale; note?: string }): Promise<ShareLink> {
  const row = one(await supa().from("share_links")
    .insert({ unit_ids: l.unitIds.slice(0, 20), client_name: clip(l.clientName, 80), locale: l.clientLocale, note: orNull(clip(l.note, 500)) })
    .select("token, client_name, locale, unit_ids, note, created_at").single());
  return toLinks([row], [])[0];
}

export async function deleteLink(token: string) {
  check(await supa().from("share_links").delete().eq("token", token));
}

/** What the public Unit Room gets from get_share(): no client phone, no note, no owner id. */
export interface SharedRoom {
  token: string;
  clientName: string;
  locale: Locale;
  unitIds: string[];
  broker: { name: string; agency: string; phone?: string; reraAgentNo?: string };
  branding: Branding;
}

export async function getShare(token: string): Promise<SharedRoom | null> {
  const raw = check(await supa().rpc("get_share", { p_token: token })) as null | {
    token: string; client_name: string; locale: string; unit_ids: string[];
    broker: { name: string; agency: string; phone: string | null; rera_agent_no: string | null; branding: BrandingRow | null };
  };
  if (!raw) return null;
  return {
    token: raw.token,
    clientName: raw.client_name,
    locale: asLocale(raw.locale),
    unitIds: raw.unit_ids ?? [],
    broker: { name: raw.broker.name, agency: raw.broker.agency, phone: raw.broker.phone ?? undefined, reraAgentNo: raw.broker.rera_agent_no ?? undefined },
    branding: toBranding(raw.broker.branding),
  };
}

export type Device = "mobile" | "tablet" | "desktop" | "other";

export function detectDevice(): Device {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent;
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua)) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return "tablet";
  if (/Mobi|iPhone|iPod|Android/i.test(ua)) return "mobile";
  return "desktop";
}

/**
 * record_view over plain fetch with keepalive, so the final flush on pagehide still reaches
 * the server after the page is gone. Runs as the anonymous role (publishable key only): the
 * client never needs an account. Returns the view id (start) or null (rate limit, gone link).
 */
export async function recordView(token: string, payload: { view_id?: string; duration_ms?: number; sections?: string[]; device?: Device }): Promise<string | null> {
  const body = JSON.stringify({ p_token: token, p_payload: { ...payload, sections: payload.sections?.filter((s) => /^[a-z0-9-]{1,24}$/.test(s)).slice(0, 20) } });
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/record_view`, {
    method: "POST",
    keepalive: true,
    headers: { apikey: SUPABASE_PUBLISHABLE_KEY, "Content-Type": "application/json", Accept: "application/json" },
    body,
  });
  if (!res.ok) throw new Error(`record_view ${res.status}`);
  const id = (await res.json()) as string | null;
  return typeof id === "string" ? id : null;
}

/** Short-lived URL for one of the signed-in broker's own private uploads (owner-only RLS). */
export async function signedUrl(path: string, seconds = 3600): Promise<string | null> {
  const { data, error } = await supa().storage.from(UPLOADS_BUCKET).createSignedUrl(path, seconds);
  return error ? null : data.signedUrl;
}
