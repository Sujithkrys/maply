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

/** "/app?welcome=1&x=2" -> "/app?x=2" (returning brokers don't get the new-account banner). */
function withoutWelcome(path: string): string {
  const u = new URL(path, "http://x.invalid");
  u.searchParams.delete("welcome");
  return u.pathname + u.search + u.hash;
}

/** Set the name in the local cache now, or as soon as the account has loaded (max 20 s). */
function applyWhenLoaded(patch: { name: string; agency: string }) {
  if (useApp.getState().user) { useApp.getState().updateUser(patch); return; }
  const stop = useApp.subscribe((st) => { if (st.user) { stop(); clearTimeout(timer); st.updateUser(patch); } });
  const timer = setTimeout(stop, 20_000);
}

function PhoneCallback() {
  const t = useT(auth);
  const tb = useT(backend);
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("verifying");
  const [err, setErr] = useState<ErrKey>("phone.failed");
  const [next, setNext] = useState("/app");
  const [target, setTarget] = useState("/app");
  const [from, setFrom] = useState<"signin" | "signup">("signin");
  const [saveErr, setSaveErr] = useState(false);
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
    if (stash?.from === "signup") setFrom("signup");
    const fail = (k: ErrKey) => { setErr(k); setPhase("error"); };

    if (!isPhoneLogin() || !token) {
      // reloaded or opened without a token: someone already signed in just continues
      void supa().auth.getSession().then(({ data }) => (data.session ? router.replace(dest) : fail("phone.failed")));
      return;
    }

    void finishPhoneLogin(token, stash).then((r) => {
      if (!r.ok) { fail(r.error === "used" ? "phone.used" : r.error === "unavailable" ? "phone.unavailable" : "phone.failed"); return; }
      // the welcome banner (30 credits) is for new accounts only, and keeps a deep link if there was one
      const to = r.isNew ? (dest === "/app" || dest.startsWith("/app?") ? "/app?welcome=1" : dest) : withoutWelcome(dest);
      setTarget(to);
      if (r.needsName) { setPhase("name"); return; }
      if (useApp.getState().auth !== "in") useApp.setState({ auth: "loading" });
      router.replace(to);
    });
  }, [router]);

  useEffect(() => { if (phase === "name") nameRef.current?.focus(); }, [phase]);

  const nameErr = name.trim().length >= 2 ? undefined : t("err.name");

  const saveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setShowErr(true);
    if (nameErr) { nameRef.current?.focus(); return; }
    setBusy(true);
    setSaveErr(false);
    const sb = supa();
    const patch = { name: name.trim().slice(0, 120), agency: agency.trim().slice(0, 120) };
    const { data } = await sb.auth.getUser();
    const res = data.user ? await sb.from("profiles").update(patch).eq("id", data.user.id).select("id") : null;
    if (!res || res.error || !res.data?.length) { setBusy(false); setSaveErr(true); return; }
    // the account may still be loading (with the old blank name): apply the name once it is in
    applyWhenLoaded(patch);
    if (useApp.getState().auth !== "in") useApp.setState({ auth: "loading" });
    router.replace(target);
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
          <Link href={from === "signup" ? "/signup" : `/signin${next !== "/app" ? `?next=${encodeURIComponent(next)}` : ""}`} className="btn btn-primary btn-lg btn-block">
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
        {saveErr && <p className={s.formError} role="alert"><span>{tb("phone.saveFailed")}</span></p>}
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
