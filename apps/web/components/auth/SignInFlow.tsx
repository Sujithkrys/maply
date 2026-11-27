"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useApp } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { auth } from "@/lib/i18n/dict/auth";
import { MOCK_BROKER } from "@/lib/mock";
import { Logo } from "@/components/Logo";
import { AlreadySignedIn } from "./AlreadySignedIn";
import { Field, describedBy } from "./Field";
import { OtpStep } from "./OtpStep";
import { ArrowRight, GoogleIcon, Spinner } from "./icons";
import { MOCK_DELAY, formatMobile, isEmail, normalizeMobile, safeNext } from "./validate";
import s from "./auth.module.css";

type Method = "email" | "phone";

/** /signin: +91 mobile (default) or email -> 6-digit OTP -> signIn() -> ?next or /app. Uses useSearchParams (wrap in <Suspense>). */
export function SignInFlow() {
  const t = useT(auth);
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const user = useApp((st) => st.user);
  const signIn = useApp((st) => st.signIn);

  const [step, setStep] = useState<"start" | "otp">("start");
  const [method, setMethod] = useState<Method>("phone");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [showErr, setShowErr] = useState(false);
  const [busy, setBusy] = useState<null | "send" | "google">(null);
  const [leaving, setLeaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => { if (step === "start" && !leaving) inputRef.current?.focus(); }, [step, method, leaving]);

  const error = method === "email"
    ? (isEmail(email) ? undefined : t("err.email"))
    : (normalizeMobile(phone) ? undefined : t("err.phone"));
  const shownError = showErr ? error : undefined;

  const finish = (mail: string) => {
    setLeaving(true);
    signIn(mail);
    router.replace(next);
  };

  if (user && !leaving) {
    return (
      <>
        <div className={s.brandRow}><Logo /></div>
        <AlreadySignedIn user={user} onContinue={() => router.replace(next)} />
      </>
    );
  }

  const google = () => {
    setBusy("google");
    timer.current = window.setTimeout(() => finish(MOCK_BROKER.email), MOCK_DELAY.google);
  };

  const sendCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (error) { setShowErr(true); inputRef.current?.focus(); return; }
    setBusy("send");
    timer.current = window.setTimeout(() => { setBusy(null); setStep("otp"); }, MOCK_DELAY.send);
  };

  const dest = method === "email" ? email.trim() : formatMobile(normalizeMobile(phone) ?? "");
  const fieldId = method === "email" ? "signin-email" : "signin-phone";

  return (
    <>
      <div className={s.brandRow}>
        <Logo />
        <span className={s.step}>{t("step", { n: step === "start" ? 1 : 2 })}</span>
      </div>

      {step === "otp" ? (
        <OtpStep
          dest={dest}
          submitLabel={t("otp.verify")}
          onBack={() => { setStep("start"); setShowErr(false); }}
          // mock lookup: a mobile number resolves to the pilot broker's account
          onVerified={() => finish(method === "email" ? email.trim().toLowerCase() : MOCK_BROKER.email)}
        />
      ) : (
        <>
          <h1 className={s.heading}>{t("signin.title")}</h1>
          <p className={s.sub}>{t("signin.sub")}</p>

          <form className={`${s.form} ${s.formTop}`} onSubmit={sendCode} noValidate>
            <div className={s.segWrap}>
              <div className="seg" role="tablist" aria-label={t("tab.label")}>
                {(["phone", "email"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={method === m}
                    className={method === m ? "on" : ""}
                    onClick={() => { setMethod(m); setShowErr(false); }}
                  >
                    {t(`tab.${m}`)}
                  </button>
                ))}
              </div>
            </div>

            {method === "email" ? (
              <Field id={fieldId} label={t("email")} error={shownError}>
                <input
                  ref={inputRef}
                  id={fieldId}
                  className={`input ${s.input}`}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder={t("email.ph")}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onBlur={() => email && setShowErr(true)}
                  aria-invalid={shownError ? true : undefined}
                  aria-describedby={describedBy(fieldId, { error: shownError })}
                  dir="ltr"
                />
              </Field>
            ) : (
              <Field id={fieldId} label={t("phone")} error={shownError}>
                <div className={s.prefixWrap} dir="ltr">
                  <span className={s.prefix}>+91</span>
                  <input
                    ref={inputRef}
                    id={fieldId}
                    className={`input ${s.input}`}
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel-national"
                    placeholder={t("phone.ph")}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    onBlur={() => phone && setShowErr(true)}
                    aria-invalid={shownError ? true : undefined}
                    aria-describedby={describedBy(fieldId, { error: shownError })}
                  />
                </div>
              </Field>
            )}

            <button type="submit" className={`btn btn-primary btn-lg btn-block ${s.submit}`} disabled={busy !== null} aria-busy={busy === "send"}>
              {busy === "send" ? <><Spinner /> {t("sending")}</> : <>{t("continue")} <ArrowRight /></>}
            </button>
          </form>

          <div className={s.divider}>{t("or")}</div>
          <button type="button" className={`btn btn-outline btn-lg btn-block ${s.googleAlt}`} onClick={google} disabled={busy !== null} aria-busy={busy === "google"}>
            {busy === "google" ? <><Spinner /> {t("google.busy")}</> : <><GoogleIcon /> {t("google")}</>}
          </button>

          <p className={s.legal}>{t("legal")}</p>
          <p className={s.switch}>
            {t("signin.new")}
            <Link href="/signup">{t("signin.create")}</Link>
          </p>
        </>
      )}
    </>
  );
}
