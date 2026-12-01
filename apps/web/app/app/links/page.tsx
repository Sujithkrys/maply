"use client";
import { useEffect, useState } from "react";
import { LOCALES, useT } from "@/lib/i18n";
import { backend } from "@/lib/i18n/dict/backend";
import { isBackend } from "@/lib/supabase/env";
import { MOCK_BROKER, unitById, type Unit } from "@/lib/mock";
import { useApp, type ShareLink } from "@/lib/store";
import { Icon } from "@/components/app/icons";
import { useFmt, useReady, type Fmt } from "@/components/app/format";
import { Empty, PageHead } from "@/components/app/parts";
import { ShareFlow, WaIcon } from "@/components/share/ShareFlow";
import { followUpDraft, linkUrl, shareText, waUrl } from "@/components/share/text";
import { viewSummary } from "@/components/app/linkSummary";
import s from "@/components/app/app.module.css";
import l from "@/components/app/Links.module.css";

export default function LinksPage() {
  const ready = useReady();
  const f = useFmt();
  const { t } = f;
  const links = useApp((x) => x.links);
  const refreshLinks = useApp((x) => x.refreshLinks);
  const tb = useT(backend);
  const [open, setOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => { setRefreshing(true); await refreshLinks(); setRefreshing(false); };
  // backend: views arrive from clients' devices, so re-read links + views on open and on focus
  useEffect(() => {
    if (!isBackend()) return;
    void refreshLinks();
    const onFocus = () => void refreshLinks();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refreshLinks]);

  return (
    <div className={s.page}>
      <PageHead eyebrow={t("lk.eyebrow")} title={t("lk.title")} lead={t("lk.sub")}
        actions={<>
          {isBackend() && <button className="btn btn-outline" onClick={refresh} disabled={refreshing} aria-busy={refreshing}><Icon name="clock" size={14} />{tb("lk.refresh")}</button>}
          <button className="btn btn-primary" onClick={() => setOpen(true)}><Icon name="plus" size={14} />{t("lk.new")}</button>
        </>} />
      {!ready ? <div className="skeleton" style={{ height: 120 }} /> : links.length === 0 ? (
        <Empty icon="link" title={t("lk.empty.title")} body={t("lk.empty.body")}
          action={<button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}>{t("lk.new")}</button>} />
      ) : (
        <div className={l.list}>
          {links.map((x) => <LinkCard key={x.token} link={x} f={f} />)}
        </div>
      )}
      <p className={s.note}><Icon name="shield" size={13} />{isBackend() ? tb("lk.dpdp") : t("lk.dpdp")}</p>
      {open && <ShareFlow unitIds={[]} onClose={() => setOpen(false)} />}
    </div>
  );
}

function LinkCard({ link, f }: { link: ShareLink; f: Fmt }) {
  const { t } = f;
  const user = useApp((x) => x.user);
  const deleteLink = useApp((x) => x.deleteLink);
  const broker = user?.name ?? MOCK_BROKER.name;
  const [draft, setDraft] = useState(() => followUpDraft(link, broker));
  const [copied, setCopied] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const units = link.unitIds.map(unitById).filter((u): u is Unit => !!u);
  const lang = LOCALES.find((x) => x.code === link.clientLocale);
  const viewed = link.views.length > 0;

  const copy = async () => {
    try { await navigator.clipboard.writeText(linkUrl(link.token)); } catch { /* blocked */ }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <article className={l.card}>
      <div className={l.head}>
        <span className={`${l.avatar} ${viewed ? l.hot : ""}`}>{link.clientName.slice(0, 1).toUpperCase()}</span>
        <div className={l.who}>
          <b>{link.clientName}</b>
          <small>{lang?.native ?? link.clientLocale} · {t("lk.created", { when: f.date(link.createdAt, { day: "numeric", month: "short" }) })} · /s/{link.token}</small>
        </div>
        <span className={`${l.pill} ${viewed ? l.pillOn : ""}`}>{viewed ? t("lk.viewed", { n: f.num(link.views.length) }) : t("lk.notOpened")}</span>
      </div>
      <div className={l.units}>
        {units.map((u) => <span key={u.id} className={l.unit}>{f.unitName(u)} · {f.size(u)}</span>)}
      </div>
      <p className={`${l.views} ${viewed ? "" : l.muted}`}><Icon name="clock" size={13} />{viewSummary(link, f)}</p>

      <div className={l.draft}>
        <div className={l.draftHead}>
          <span className={l.spark}><Icon name="spark" size={13} /></span>
          <div>
            <b>{t("lk.draft", { lang: lang?.native ?? link.clientLocale })}</b>
            <small>{t(viewed ? "lk.draftSub" : "lk.draftSub.none")}</small>
          </div>
        </div>
        <textarea className={`input ${l.text}`} value={draft} onChange={(e) => setDraft(e.target.value)} rows={4} lang={link.clientLocale} aria-label={t("lk.draft", { lang: lang?.native ?? "" })} />
        <a className={`btn ${l.wa}`} href={waUrl(draft)} target="_blank" rel="noopener noreferrer"><WaIcon size={15} />{t("lk.send")}</a>
      </div>

      <div className={l.actions}>
        <button className="btn btn-outline btn-sm" onClick={copy}><Icon name={copied ? "check" : "link"} size={13} />{copied ? t("lk.copied") : t("lk.copy")}</button>
        <a className="btn btn-outline btn-sm" href={waUrl(shareText(link, broker))} target="_blank" rel="noopener noreferrer"><WaIcon size={13} />{t("lk.wa")}</a>
        <a className="btn btn-ghost btn-sm" href={`/s/${link.token}?preview=1`} target="_blank" rel="noopener noreferrer">{t("lk.preview")}<Icon name="arrowRight" size={13} /></a>
        <button className={`btn btn-ghost btn-sm ${l.del}`} onClick={() => (confirmDel ? deleteLink(link.token) : setConfirmDel(true))} onBlur={() => setConfirmDel(false)}>
          <Icon name="close" size={13} />{confirmDel ? t("lk.confirmDelete") : t("lk.delete")}
        </button>
      </div>
    </article>
  );
}
