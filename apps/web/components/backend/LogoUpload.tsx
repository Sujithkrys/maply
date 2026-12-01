"use client";
import { useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import { backend } from "@/lib/i18n/dict/backend";
import { brandLogoUrl } from "@/lib/backend/api";
import { removeBrandLogo, uploadBrandLogo } from "@/lib/backend/upload";
import { useApp } from "@/lib/store";
import { toastError } from "@/lib/toast";
import s from "./backend.module.css";

const IMAGE_TYPES = "image/png,image/jpeg,image/webp";

/**
 * Settings, backend mode: upload the agency logo to the public 'brand' bucket under a random
 * name (no uid; nobody can list the bucket) and point branding.logo_path at it, so the logo
 * shows on the public Unit Room. Every other upload stays in the private 'uploads' bucket.
 */
export function LogoUpload() {
  const t = useT(backend);
  const logoPath = useApp((x) => x.branding.logoPath);
  const setBranding = useApp((x) => x.setBranding);
  const url = brandLogoUrl(logoPath);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (!IMAGE_TYPES.split(",").includes(file.type)) { toastError("toast.uploadFail"); return; }
    setBusy(true);
    try {
      const prev = useApp.getState().branding.logoPath;
      const name = await uploadBrandLogo(file);
      setBranding({ logoPath: name });
      if (prev && prev !== name) setTimeout(() => void removeBrandLogo(prev), 5000); // after the branding save lands
    } catch {
      toastError("toast.uploadFail");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  const remove = () => {
    const prev = logoPath;
    setBranding({ logoPath: undefined });
    if (prev) setTimeout(() => void removeBrandLogo(prev), 5000);
  };

  return (
    <div className={s.logoRow}>
      {/* plain <img>: public brand-bucket URL */}
      {url && <img className={s.logoImg} src={url} alt={t("logo.alt")} />}
      <input ref={input} className={s.fileInput} type="file" accept={IMAGE_TYPES} onChange={(e) => void onFile(e.target.files?.[0])} tabIndex={-1} aria-hidden="true" />
      <button type="button" className="btn btn-outline btn-sm" onClick={() => input.current?.click()} disabled={busy} aria-busy={busy}>
        {busy ? t("logo.uploading") : logoPath ? t("logo.replace") : t("logo.upload")}
      </button>
      {logoPath && !busy && <button type="button" className="btn btn-ghost btn-sm" onClick={remove}>{t("logo.remove")}</button>}
    </div>
  );
}
