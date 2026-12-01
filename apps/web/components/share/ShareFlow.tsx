"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { LOCALES, useT, type Locale } from "@/lib/i18n";
import { backend } from "@/lib/i18n/dict/backend";
import { checkCompliance } from "@/lib/compliance";
import { MOCK_BROKER, MY_UNIT_IDS, projectById, unitById, type Unit } from "@/lib/mock";
import { flushPendingWrites, useApp, type ShareLink } from "@/lib/store";
import { Icon } from "@/components/app/icons";
import { useFmt } from "@/components/app/format";
import { ReraMissingBanner } from "@/components/compliance/ComplianceStrip";
import { hasPhone, linkUrl, shareText, waUrl } from "./text";
import { WaIcon } from "./WaIcon";

export { WaIcon };
import sf from "./share.module.css";

const MAX = 4;
/** Client languages offered first (the rest of LOCALES fall back to English strings). */
const CLIENT_LOCALES: Locale[] = ["te", "hi", "en"];

/**
 * "Share with client" flow: pick 1–4 units, client name and language, create a Unit Room link,
 * then copy / WhatsApp / preview it. Blocked when any chosen project has no RERA number.
 */
export function ShareFlow({ unitIds, onClose }: { unitIds: string[]; onClose: () => void }) {
  const f = useFmt();
  const { t } = f;
  const shortlist = useApp((s) => s.shortlist) ?? MY_UNIT_IDS;
  const outputLocale = useApp((s) => s.branding.outputLocale);
  const user = useApp((s) => s.user);
  const createLink = useApp((s) => s.createLink);
  const savedWa = useApp((s) => s.branding.whatsapp);
  const setBranding = useApp((s) => s.setBranding);
  // the client page's Call / WhatsApp buttons need a number: ask once, inline, if there is none
  const [needsWa] = useState(() => !hasPhone(user?.phone) && !hasPhone(savedWa));
  const [wa, setWa] = useState("");
  const [waTouched, setWaTouched] = useState(false);
  const [sel, setSel] = useState<string[]>(unitIds.slice(0, MAX));
  const [name, setName] = useState("");
  const [lang, setLang] = useState<Locale>(CLIENT_LOCALES.includes(outputLocale) ? outputLocale : "en");
  const [made, setMade] = useState<ShareLink | null>(null);
  const [copied, setCopied] = useState(false);
  const [creating, setCreating] = useState(false);
  const tb = useT(backend);
  const nameRef = useRef<HTMLInputElement>(null);

  const pool = useMemo(() => [...new Set([...unitIds, ...shortlist])].map(unitById).filter((u): u is Unit => !!u), [unitIds, shortlist]);
  const blocked = sel.some((id) => !checkCompliance(projectById(unitById(id)?.projectId ?? "")).ok);
  const waOk = !needsWa || (/^[+0-9 ()-]{6,20}$/.test(wa.trim()) && wa.replace(/\D/g, "").length >= 10);
  const canCreate = sel.length > 0 && sel.length <= MAX && name.trim().length > 0 && !blocked && waOk;
  const broker = user?.name ?? MOCK_BROKER.name;

  useEffect(() => {
    nameRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const toggle = (id: string) => setSel((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= MAX ? cur : [...cur, id]));
  const create = async () => {
    if (!canCreate || creating) return;
    setCreating(true);
    if (needsWa) { setBranding({ whatsapp: wa.trim() }); await flushPendingWrites(); }
    // backend: share_links insert; the database generates the token (error -> toast, stay on the form)
    const link = await createLink({ unitIds: sel, clientName: name.trim(), clientLocale: lang });
    setCreating(false);
    if (link) setMade(link);
  };
  const copy = async (url: string) => {
    try { await navigator.clipboard.writeText(url); } catch { /* clipboard blocked */ }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={sf.backdrop} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={sf.sheet} role="dialog" aria-modal="true" aria-labelledby="sf-title">
        <span className={sf.grip} aria-hidden="true" />
        <div className={sf.head}>
          <div>
            <span className="mono-label">{t("sf.eyebrow")}</span>
            <h2 id="sf-title">{made ? t("sf.done.title") : t("sf.title")}</h2>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label={t("sf.close")}><Icon name="close" size={16} /></button>
        </div>

        {made ? (
          <div className={sf.body}>
            <p className={sf.lead}>{t("sf.done.body", { name: made.clientName, lang: LOCALES.find((l) => l.code === made.clientLocale)?.native ?? made.clientLocale })}</p>
            <div className={sf.url}><Icon name="link" size={14} /><span>{linkUrl(made.token)}</span></div>
            <a className={`btn btn-lg btn-block ${sf.wa}`} href={waUrl(shareText(made, broker))} target="_blank" rel="noopener noreferrer">
              <WaIcon />{t("sf.wa")}
            </a>
            <div className={sf.row2}>
              <button className="btn btn-outline btn-lg" onClick={() => copy(linkUrl(made.token))}><Icon name={copied ? "check" : "link"} size={14} />{copied ? t("sf.copied") : t("sf.copy")}</button>
              <a className="btn btn-outline btn-lg" href={`/s/${made.token}?preview=1`} target="_blank" rel="noopener noreferrer"><Icon name="arrowRight" size={14} />{t("sf.preview")}</a>
            </div>
            <Link href="/app/links" className={sf.more} onClick={onClose}>{t("sf.allLinks")} <Icon name="arrowRight" size={13} /></Link>
          </div>
        ) : (
          <div className={sf.body}>
            <div className={sf.field}>
              <span className={sf.label}>{t("sf.units")} <small>{t("sf.unitsHint", { n: f.num(sel.length), max: MAX })}</small></span>
              <div className={sf.units}>
                {pool.map((u) => {
                  const on = sel.includes(u.id);
                  return (
                    <button key={u.id} type="button" className={`${sf.unit} ${on ? sf.on : ""}`} aria-pressed={on} onClick={() => toggle(u.id)} disabled={!on && sel.length >= MAX}>
                      <span className={sf.tick}>{on && <Icon name="check" size={12} />}</span>
                      <span className={sf.unitText}><b>{f.unitName(u)}</b><small>{projectById(u.projectId)?.name} · {f.size(u)}</small></span>
                    </button>
                  );
                })}
              </div>
            </div>
            <label className={sf.field}>
              <span className={sf.label}>{t("sf.client")}</span>
              <input ref={nameRef} className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t("sf.client.ph")} maxLength={60} />
            </label>
            <div className={sf.field}>
              <span className={sf.label}>{t("sf.lang")} <small>{t("sf.lang.hint")}</small></span>
              <div className={sf.langs} role="radiogroup" aria-label={t("sf.lang")}>
                {CLIENT_LOCALES.map((code) => {
                  const l = LOCALES.find((x) => x.code === code)!;
                  return (
                    <button key={code} type="button" role="radio" aria-checked={lang === code} className={`${sf.lang} ${lang === code ? sf.on : ""}`} onClick={() => setLang(code)} lang={code}>
                      <b>{l.native}</b><small>{l.name}</small>
                    </button>
                  );
                })}
              </div>
            </div>
            {needsWa && (
              <label className={sf.field}>
                <span className={sf.label}>{tb("sf.wa.title")} <small>{tb("sf.wa.hint")}</small></span>
                <input className="input" type="tel" inputMode="tel" autoComplete="tel" value={wa} onChange={(e) => setWa(e.target.value)} onBlur={() => setWaTouched(true)}
                  placeholder="+91 98480 12345" maxLength={20} dir="ltr" aria-invalid={waTouched && !waOk ? true : undefined} />
                {waTouched && !waOk && <small className={sf.waErr} role="alert">{tb("sf.wa.err")}</small>}
              </label>
            )}
            {blocked && <ReraMissingBanner />}
            <button className="btn btn-primary btn-lg btn-block" disabled={!canCreate || creating} aria-busy={creating} onClick={create}><Icon name="link" size={14} />{creating ? tb("sf.creating") : t("sf.create")}</button>
            <p className={sf.note}><Icon name="shield" size={13} />{t("sf.dpdp")}</p>
          </div>
        )}
      </div>
    </div>
  );
}
