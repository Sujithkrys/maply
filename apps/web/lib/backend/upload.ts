"use client";
import { supa } from "@/lib/supabase/client";
import { BRAND_BUCKET, UPLOADS_BUCKET } from "@/lib/supabase/env";

/** Mirrors the 'uploads' bucket settings (supabase/migrations: storage_uploads + quotas). */
export const UPLOAD_TYPES = ["application/pdf", "image/png", "image/jpeg", "image/webp"] as const;
export const UPLOAD_MAX_BYTES = 10 * 1024 * 1024;
/** Mirrors the public 'brand' bucket (logos): images only, 1 MB. */
export const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export const LOGO_MAX_BYTES = 1024 * 1024;

const EXT: Record<string, string> = { "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

export class UploadError extends Error {
  constructor(public reason: "type" | "size" | "auth" | "server", message?: string) {
    super(message ?? reason);
  }
}

/**
 * The file's real type from its first bytes (Storage only checks the declared Content-Type).
 * %PDF-, \x89PNG\r\n\x1a\n, FF D8 FF, RIFF....WEBP; anything else is null.
 */
export async function sniffType(file: Blob): Promise<string | null> {
  const b = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const at = (i: number, ...xs: number[]) => xs.every((x, k) => b[i + k] === x);
  if (at(0, 0x25, 0x50, 0x44, 0x46, 0x2d)) return "application/pdf";
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (at(0, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return "image/webp";
  return null;
}

async function checkFile(file: Blob, types: readonly string[], max: number) {
  if (!types.includes(file.type)) throw new UploadError("type");
  if (file.size > max) throw new UploadError("size");
  if ((await sniffType(file)) !== file.type) throw new UploadError("type", "contents do not match the file type");
}

async function sessionUid() {
  const { data } = await supa().auth.getSession();
  const uid = data.session?.user.id;
  if (!uid) throw new UploadError("auth");
  return uid;
}

/**
 * Upload a private file to uploads/<uid>/<folder>/<name> (layouts later: folder "layouts").
 * Storage RLS only allows the signed-in user's own "<uid>/" prefix (max 500 objects), so the
 * uid comes from the live session, never from the caller. Returns the object path (store it in
 * the row, e.g. outputs.storage_path). Never render these inline on the app origin.
 */
export async function uploadUserFile(file: File | Blob, folder: string, opts: { name?: string; upsert?: boolean } = {}): Promise<string> {
  await checkFile(file, UPLOAD_TYPES, UPLOAD_MAX_BYTES);
  const uid = await sessionUid();
  const safeFolder = folder.replace(/[^a-z0-9/_-]/gi, "").replace(/^\/+|\/+$/g, "") || "files";
  const base = (opts.name ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`).replace(/[^a-z0-9._-]/gi, "");
  const path = `${uid}/${safeFolder}/${base}.${EXT[file.type]}`;
  const { error } = await supa().storage.from(UPLOADS_BUCKET).upload(path, file, { contentType: file.type, upsert: opts.upsert ?? false, cacheControl: "3600" });
  if (error) throw new UploadError("server", error.message);
  return path;
}

/** Best-effort delete of one of the user's own private objects. */
export async function removeUserFile(path: string) {
  try { await supa().storage.from(UPLOADS_BUCKET).remove([path]); } catch { /* ignore */ }
}

/**
 * Upload the agency logo to the PUBLIC 'brand' bucket under a random 128-bit name with no uid
 * in it ("<32 hex>.png"); Storage records the owner. Returns the name for branding.logo_path.
 */
export async function uploadBrandLogo(file: File | Blob): Promise<string> {
  await checkFile(file, LOGO_TYPES, LOGO_MAX_BYTES);
  await sessionUid();
  const rnd = Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, "0")).join("");
  const name = `${rnd}.${EXT[file.type]}`;
  const { error } = await supa().storage.from(BRAND_BUCKET).upload(name, file, { contentType: file.type, upsert: false, cacheControl: "31536000" });
  if (error) throw new UploadError("server", error.message);
  return name;
}

/** Best-effort delete of one of the user's own logos. */
export async function removeBrandLogo(name: string) {
  try { await supa().storage.from(BRAND_BUCKET).remove([name]); } catch { /* ignore */ }
}
