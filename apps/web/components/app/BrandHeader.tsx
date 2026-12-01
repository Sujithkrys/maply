"use client";
import { MOCK_BROKER } from "@/lib/mock";
import { useApp } from "@/lib/store";
import { brandLogoUrl } from "@/lib/backend/api";
import b from "./BrandHeader.module.css";

const initials = (s: string) => s.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");

/** Broker branding header for outputs (unit page sheet, settings preview). Uses the branding kit. */
export function BrandHeader({ right }: { right?: React.ReactNode }) {
  const user = useApp((s) => s.user);
  const branding = useApp((s) => s.branding);
  const broker = { ...MOCK_BROKER, ...(user ?? {}) };
  const mark = branding.logoText?.trim() || initials(broker.agency || broker.name);
  const photo = branding.photo?.trim() || initials(broker.name);
  const logoUrl = brandLogoUrl(branding.logoPath);
  return (
    <div className={b.head} style={{ ["--brand" as string]: branding.color || "var(--primary)" }}>
      <div className={b.left}>
        {/* uploaded logo (backend, private storage signed URL) or the letter mark */}
        {logoUrl ? <img className={b.logoImg} src={logoUrl} alt={broker.agency || broker.name} /> : <span className={b.logo}>{mark}</span>}
        <div className={b.text}>
          <b>{broker.agency || broker.name}</b>
          <small>{broker.name} · {branding.whatsapp || broker.phone}{broker.reraAgentNo ? ` · RERA ${broker.reraAgentNo}` : ""}</small>
        </div>
      </div>
      {right ?? <span className={b.photo}>{photo}</span>}
    </div>
  );
}
