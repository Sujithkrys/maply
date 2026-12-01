"use client";
import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { Field, describedBy } from "@/components/auth/Field";
import { ArrowRight, Spinner } from "@/components/auth/icons";
import { safeNext } from "@/components/auth/validate";
import s from "@/components/auth/auth.module.css";
import { Logo } from "@/components/Logo";
import { finishPhoneLogin, takePhoneStash, type PhoneStash } from "@/lib/backend/phone";
import { useT } from "@/lib/i18n";
import { auth } from "@/lib/i18n/dict/auth";
import { backend } from "@/lib/i18n/dict/backend";
import { useApp } from "@/lib/store";
import { supa } from "@/lib/supabase/client";
import { isPhoneLogin } from "@/lib/supabase/env";

/**
 * phone.email sends the broker back here as /auth/phone?access_token=… after the SMS code.
 * We drop the token from the address bar at once, trade it for a Supabase session through the
 * phone-login Edge Function, ask a first-time broker for their name, then continue to `next`.
 */
type Phase = "verifying" | "name" | "error";
type ErrKey = "phone.failed" | "phone.used" | "phone.unavailable";

function PhoneCallback() {
  const t = useT(auth);
  const tb = useT(backend);
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("verifying");
  const [err, setErr] = useState<ErrKey>("phone.failed");
  const [next, setNext] = useState("/app");
  const [name, setName] = useState("");
  const [agency, setAgency] = useState("");
  const [showErr, setShowErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const started = useRef(false);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (started.current) return; // React strict mode runs effects twice; the token is single-use
    started.current = true;
    const url = new URL(window.location.href);
    const token = url.searchParams.get("access_token") ?? "";
    // never leave the token in history, the address bar or a Referer
    window.history.replaceState(null, "", url.pathname);
    const stash: PhoneStash | null = takePhoneStash();
    const dest = safeNext(stash?.next ?? null, "/app");
    setNext(dest);
    if (!isPhoneLogin() || !token) { setErr("phone.failed"); setPhase("error"); return; }

    void finishPhoneLogin(token, stash).then((r) => {
      if (!r.ok) { setErr(r.error === "used" ? "phone.used" : r.error === "unavailable" ? "phone.unavailable" : "phone.failed"); setPhase("error"); return; }
      if (r.needsName) { setPhase("name"); return; }
      if (useApp.getState().auth !== "in") useApp.setState({ auth: "loading" });
      router.replace(r.isNew ? "/app?welcome=1" : dest);
    });
  }, [router]);

  useEffect(() => { if (phase === "name") nameRef.current?.focus(); }, [phase]);

  const nameErr = name.trim().length >= 2 ? undefined : t("err.name");

  const saveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setShowErr(true);
    if (nameErr) { nameRef.current?.focus(); return; }
    setBusy(true);
    const sb = supa();
    const { data } = await sb.auth.getUser();
    const patch = { name: name.trim().slice(0, 120), agency: agency.trim().slice(0, 120) };
    if (data.user) await sb.from("profiles").update(patch).eq("id", data.user.id);
    // keep the local cache in step if the account has already loaded
    if (useApp.getState().user) useApp.getState().updateUser(patch);
    if (useApp.getState().auth !== "in") useApp.setState({ auth: "loading" });
    router.replace("/app?welcome=1");
  };

  if (phase === "verifying") {
    return (
      <>
        <div className={s.brandRow}><Logo /></div>
        <h1 className={s.heading} role="status" style={{ display: "flex", alignItems: "center", gap: 10 }}><Spinner /> {tb("phone.verifying")}</h1>
      </>
    );
  }

  if (phase === "error") {
    return (
      <>
        <div className={s.brandRow}><Logo /></div>
        <h1 className={s.heading}>{tb(err)}</h1>
        <div className={`${s.form} ${s.formTop}`}>
          <Link href={`/signin${next !== "/app" ? `?next=${encodeURIComponent(next)}` : ""}`} className="btn btn-primary btn-lg btn-block">
            {tb("phone.retry")} <ArrowRight />
          </Link>
        </div>
      </>
    );
  }

  return (
    <>
      <div className={s.brandRow}><Logo /></div>
      <h1 className={s.heading}>{tb("phone.name.title")}</h1>
      <p className={s.sub}>{tb("phone.name.sub")}</p>
      <form className={`${s.form} ${s.formTop}`} onSubmit={saveName} noValidate>
        <Field id="phone-name" label={t("name")} error={showErr ? nameErr : undefined}>
          <input ref={nameRef} id="phone-name" className={`input ${s.input}`} type="text" autoComplete="name" placeholder={t("name.ph")} value={name} maxLength={120}
            onChange={(e) => setName(e.target.value)} onBlur={() => name && setShowErr(true)}
            aria-invalid={showErr && nameErr ? true : undefined} aria-describedby={describedBy("phone-name", { error: showErr ? nameErr : undefined })} />
        </Field>
        <Field id="phone-agency" label={t("agency")} optional={t("optional")}>
          <input id="phone-agency" className={`input ${s.input}`} type="text" autoComplete="organization" placeholder={t("agency.ph")} value={agency} maxLength={120} onChange={(e) => setAgency(e.target.value)} />
        </Field>
        <button type="submit" className={`btn btn-primary btn-lg btn-block ${s.submit}`} disabled={busy} aria-busy={busy}>
          {busy ? <><Spinner /> {tb("phone.name.save")}</> : <>{tb("phone.name.save")} <ArrowRight /></>}
        </button>
      </form>
    </>
  );
}

export default function PhoneCallbackPage() {
  return (
    <AuthFrame titleKey="doc.signin">
      <Suspense fallback={null}>
        <PhoneCallback />
      </Suspense>
    </AuthFrame>
  );
}
