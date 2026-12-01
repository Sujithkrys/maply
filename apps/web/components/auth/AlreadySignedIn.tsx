"use client";
import { useApp, type User } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { auth } from "@/lib/i18n/dict/auth";
import { ArrowRight } from "./icons";
import s from "./auth.module.css";

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "M";

export function AlreadySignedIn({ user, onContinue }: { user: User; onContinue: () => void }) {
  const t = useT(auth);
  const signOut = useApp((st) => st.signOut);
  return (
    <div className={s.already}>
      <div>
        <h1 className={s.heading}>{t("already.title")}</h1>
        <p className={s.sub}>{t("already.sub")}</p>
      </div>
      <div className={s.who}>
        <span className={s.avatar} aria-hidden="true">{initials(user.name)}</span>
        <div>
          <b>{user.name}{user.agency ? ` · ${user.agency}` : ""}</b>
          <small dir="ltr">{user.email || user.phone}</small>
        </div>
      </div>
      <button type="button" className="btn btn-primary btn-lg btn-block" onClick={onContinue} autoFocus>
        {t("already.cta")} <ArrowRight />
      </button>
      <button type="button" className="btn btn-ghost btn-block" onClick={() => void signOut()}>
        {t("already.switch")}
      </button>
    </div>
  );
}
